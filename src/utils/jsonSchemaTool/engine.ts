/**
 * @file Public entry point for the 4-stage local JSON Schema validation engine (T-28 / FEAT-T-28).
 *
 * Pipeline:
 * - Precheck: capability check, option validation, empty/whitespace guard, A-013 size limits,
 *   unpaired raw UTF-16 surrogate rejection, leading U+FEFF BOM detection.
 * - Stage 1: Schema RFC 8259 JSON syntax check + duplicate key rejection.
 * - Stage 2: Schema meta-validation (Draft whitelist, remote `$ref` hard-blocking, circular
 *   `$ref` detection, duplicate `$id` check, keyword & regex validation).
 * - Stage 3: Instance JSON RFC 8259 syntax check + JSON Pointer -> `{ line, column }` map.
 * - Stage 4: Instance validation (All Errors mode, format toggle, step/depth budget guard).
 *
 * Strictly pure, zero UI dependencies, zero logging, zero network requests, zero persistence.
 *
 * 四阶段纯本地 JSON Schema 校验引擎统一入口。
 */
import { precheckJsonInput } from "../jsonTool/position.ts";
import { compileAndValidateSchema } from "./metaValidator.ts";
import { parseJsonWithLocations } from "./pointerParser.ts";
import {
  JSON_SCHEMA_TOOL_LIMITS,
  type JsonSchemaDraftSelection,
  type SchemaDiagnosticError,
  type SchemaValidationOptions,
  type SchemaValidationResult,
} from "./types.ts";
import {
  ValidationResourceError,
  validateInstanceAgainstSchema,
} from "./validator.ts";

const VALID_DRAFT_SELECTIONS = new Set<JsonSchemaDraftSelection>([
  "auto",
  "2020-12",
  "2019-09",
  "draft-07",
]);

function nowMs(): number {
  return typeof performance !== "undefined" &&
    typeof performance.now === "function"
    ? performance.now()
    : Date.now();
}

function isBlankOnly(text: string): boolean {
  // Treat leading BOM + JSON whitespace as blank for empty-input messaging
  const stripped =
    text.length > 0 && text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  return stripped.trim().length === 0;
}

function defaultCapabilityCheck(): boolean {
  return (
    typeof RegExp === "function" &&
    typeof Map === "function" &&
    typeof Set === "function"
  );
}

/**
 * Validate a JSON instance string against a JSON Schema string completely locally in memory.
 */
export function validateJsonSchema(
  schemaSource: string,
  dataSource: string,
  options: SchemaValidationOptions = {},
): SchemaValidationResult {
  const startTime = nowMs();
  let schemaBomIgnored = false;
  let dataBomIgnored = false;

  const fail = (error: SchemaDiagnosticError): SchemaValidationResult => ({
    ok: false,
    valid: false,
    stage: error.stage,
    error,
    schemaBomIgnored,
    dataBomIgnored,
    durationMs: Math.max(0, Math.round((nowMs() - startTime) * 100) / 100),
  });

  // 0. Capability & option checks
  const capabilityCheck = options.capabilityCheck ?? defaultCapabilityCheck;
  let capabilityOk = false;
  try {
    capabilityOk = Boolean(capabilityCheck());
  } catch {
    // Capability remains false on runtime error.
  }
  if (!capabilityOk) {
    return fail({
      stage: "precheck",
      code: "CAPABILITY_UNAVAILABLE",
    });
  }

  const draft: JsonSchemaDraftSelection = options.draft ?? "auto";
  const validateFormats = options.validateFormats ?? true;
  const maxErrors = options.maxErrors ?? JSON_SCHEMA_TOOL_LIMITS.maxErrors;
  const maxSchemaBytes =
    options.maxSchemaBytes ?? JSON_SCHEMA_TOOL_LIMITS.maxSchemaBytes;
  const maxDataBytes =
    options.maxDataBytes ?? JSON_SCHEMA_TOOL_LIMITS.maxDataBytes;
  const maxRecursionDepth =
    options.maxRecursionDepth ?? JSON_SCHEMA_TOOL_LIMITS.maxRecursionDepth;
  const maxValidationSteps =
    options.maxValidationSteps ?? JSON_SCHEMA_TOOL_LIMITS.maxValidationSteps;

  if (
    typeof schemaSource !== "string" ||
    typeof dataSource !== "string" ||
    !VALID_DRAFT_SELECTIONS.has(draft) ||
    typeof validateFormats !== "boolean" ||
    !Number.isInteger(maxErrors) ||
    maxErrors < 1 ||
    !Number.isFinite(maxSchemaBytes) ||
    maxSchemaBytes <= 0 ||
    !Number.isFinite(maxDataBytes) ||
    maxDataBytes <= 0 ||
    !Number.isInteger(maxRecursionDepth) ||
    maxRecursionDepth < 1 ||
    !Number.isInteger(maxValidationSteps) ||
    maxValidationSteps < 1
  ) {
    return fail({
      stage: "precheck",
      code: "INVALID_OPTIONS",
    });
  }

  try {
    // 0b. Empty / whitespace-only checks (handle both-empty explicitly)
    const schemaBlank = isBlankOnly(schemaSource);
    const dataBlank = isBlankOnly(dataSource);
    if (schemaBlank && dataBlank) {
      return fail({
        stage: "precheck",
        target: "both",
        code: "BOTH_EMPTY",
      });
    }
    if (schemaBlank) {
      return fail({
        stage: "precheck",
        target: "schema",
        code: "EMPTY_SCHEMA",
      });
    }
    if (dataBlank) {
      return fail({
        stage: "precheck",
        target: "data",
        code: "EMPTY_DATA",
      });
    }

    // 0c. A-013 size limit, raw unpaired surrogate, and leading BOM precheck
    const schemaPre = precheckJsonInput(schemaSource, maxSchemaBytes);
    schemaBomIgnored = schemaPre.bomIgnored;
    if (!schemaPre.ok) {
      if (schemaPre.error.code === "INPUT_TOO_LARGE") {
        return fail({
          stage: "precheck",
          target: "schema",
          code: "SCHEMA_TOO_LARGE",
          actualBytes: schemaPre.error.actualBytes,
          maxBytes: schemaPre.error.maxBytes,
        });
      }
      if (schemaPre.error.code === "INVALID_RAW_SURROGATE") {
        return fail({
          stage: "precheck",
          target: "schema",
          code: "SCHEMA_INVALID_RAW_SURROGATE",
          position: schemaPre.error.position,
        });
      }
      return fail({
        stage: "precheck",
        target: "schema",
        code: "EMPTY_SCHEMA",
      });
    }

    const dataPre = precheckJsonInput(dataSource, maxDataBytes);
    dataBomIgnored = dataPre.bomIgnored;
    if (!dataPre.ok) {
      if (dataPre.error.code === "INPUT_TOO_LARGE") {
        return fail({
          stage: "precheck",
          target: "data",
          code: "DATA_TOO_LARGE",
          actualBytes: dataPre.error.actualBytes,
          maxBytes: dataPre.error.maxBytes,
        });
      }
      if (dataPre.error.code === "INVALID_RAW_SURROGATE") {
        return fail({
          stage: "precheck",
          target: "data",
          code: "DATA_INVALID_RAW_SURROGATE",
          position: dataPre.error.position,
        });
      }
      return fail({
        stage: "precheck",
        target: "data",
        code: "EMPTY_DATA",
      });
    }

    // Stage 1: Schema JSON RFC 8259 syntax validation
    const parsedSchema = parseJsonWithLocations(schemaSource, schemaBomIgnored);
    if (!parsedSchema.ok) {
      return fail({
        stage: "schema-syntax",
        target: "schema",
        code: "SCHEMA_SYNTAX_ERROR",
        syntaxErrorCode: parsedSchema.error.code,
        position: parsedSchema.error.position,
      });
    }
    if (parsedSchema.firstDuplicateKey) {
      return fail({
        stage: "schema-syntax",
        target: "schema",
        code: "SCHEMA_DUPLICATE_KEY",
        position: parsedSchema.firstDuplicateKey.duplicatePosition,
        firstPosition: parsedSchema.firstDuplicateKey.firstPosition,
      });
    }

    // Stage 2: Schema meta-validation & security checks (Draft, remote $ref block, cycles, regex)
    const metaResult = compileAndValidateSchema(
      parsedSchema.value,
      draft,
      parsedSchema.locations,
    );
    if (!metaResult.ok) {
      return fail(metaResult.error);
    }

    // Stage 3: Instance JSON RFC 8259 syntax validation + JSON Pointer -> location map
    const parsedData = parseJsonWithLocations(dataSource, dataBomIgnored);
    if (!parsedData.ok) {
      return fail({
        stage: "data-syntax",
        target: "data",
        code: "DATA_SYNTAX_ERROR",
        syntaxErrorCode: parsedData.error.code,
        position: parsedData.error.position,
      });
    }
    if (parsedData.firstDuplicateKey) {
      return fail({
        stage: "data-syntax",
        target: "data",
        code: "DATA_DUPLICATE_KEY",
        position: parsedData.firstDuplicateKey.duplicatePosition,
        firstPosition: parsedData.firstDuplicateKey.firstPosition,
      });
    }

    // Stage 4: Schema instance validation (All Errors mode)
    const validation = validateInstanceAgainstSchema(
      parsedData.value,
      parsedData.locations,
      metaResult.compiled,
      {
        validateFormats,
        maxErrors,
        maxRecursionDepth,
        maxValidationSteps,
      },
    );

    return {
      ok: true,
      valid: validation.valid,
      effectiveDraft: metaResult.compiled.effectiveDraft,
      draftSource: metaResult.compiled.draftSource,
      validateFormats,
      errors: validation.errors,
      totalErrors: validation.totalErrors,
      errorsTruncated: validation.errorsTruncated,
      maxErrors,
      warnings: metaResult.compiled.warnings,
      schemaBomIgnored,
      dataBomIgnored,
      durationMs: Math.max(0, Math.round((nowMs() - startTime) * 100) / 100),
      checkedRules: validation.checkedRules,
    };
  } catch (err) {
    if (err instanceof ValidationResourceError) {
      return fail({
        stage: "instance-validation",
        code: err.code,
        schemaPath: err.schemaPath,
      });
    }
    return fail({
      stage: "instance-validation",
      code: "RESOURCE_EXHAUSTED",
    });
  }
}
