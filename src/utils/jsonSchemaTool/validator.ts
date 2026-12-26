/**
 * @file Stage 4: CSP-safe interpretive JSON Schema instance validator (All Errors mode).
 *
 * Supports Draft 2020-12, Draft 2019-09, and Draft-07 core keywords, local `$defs`/`definitions`
 * + `$ref`/`$dynamicRef`, explicit `format` toggle, Unicode code-point string lengths,
 * exact decimal `multipleOf`, deep JSON equality, JSON Pointer -> `{ line, column }` mapping,
 * deterministic error sorting, and runtime step/depth protection.
 *
 * 阶段 4：纯解释型（零动态代码生成）JSON Schema 实例校验器（全量错误收集模式）。
 */
import type { JsonPosition } from "../jsonTool/types.ts";
import { isSupportedFormat, validateFormatValue } from "./formats.ts";
import {
  resolveLocalRef,
  type CompiledSchemaContext,
  type IndexedSchemaResource,
  type SchemaNode,
  type SchemaObject,
} from "./metaValidator.ts";
import { escapeJsonPointerSegment, joinJsonPointer } from "./pointerParser.ts";
import type { SchemaValidationError } from "./types.ts";

export class ValidationResourceError extends Error {
  readonly code: "RESOURCE_EXHAUSTED" | "CIRCULAR_REF";
  readonly schemaPath?: string;

  constructor(
    code: "RESOURCE_EXHAUSTED" | "CIRCULAR_REF",
    schemaPath?: string,
  ) {
    super(code);
    this.code = code;
    this.schemaPath = schemaPath;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getJsonType(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  const t = typeof value;
  if (t === "number") {
    return Number.isInteger(value) ? "integer" : "number";
  }
  return t;
}

function matchesSingleType(value: unknown, expected: string): boolean {
  if (expected === "null") return value === null;
  if (expected === "array") return Array.isArray(value);
  if (expected === "object") return isPlainObject(value);
  if (expected === "boolean") return typeof value === "boolean";
  if (expected === "string") return typeof value === "string";
  if (expected === "integer") {
    return (
      typeof value === "number" &&
      Number.isFinite(value) &&
      Number.isInteger(value)
    );
  }
  if (expected === "number") {
    return typeof value === "number" && Number.isFinite(value);
  }
  return false;
}

/** Count Unicode code points (per JSON Schema spec for minLength/maxLength). */
function countCodePoints(str: string): number {
  let count = 0;
  for (let i = 0; i < str.length; i += 1) {
    const cu = str.charCodeAt(i);
    if (cu >= 0xd800 && cu <= 0xdbff && i + 1 < str.length) {
      const next = str.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        i += 1;
      }
    }
    count += 1;
  }
  return count;
}

/** Exact JSON deep equality (for `const`, `enum`, `uniqueItems`). */
export function deepJsonEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a === "number" && typeof b === "number") {
    return a === b;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
      if (!deepJsonEqual(a[i], b[i])) return false;
    }
    return true;
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;
    for (const key of keysA) {
      if (!Object.prototype.hasOwnProperty.call(b, key)) return false;
      if (!deepJsonEqual(a[key], b[key])) return false;
    }
    return true;
  }
  return false;
}

/**
 * Exact decimal `multipleOf` check using BigInt scaling when both numbers are
 * representable as finite decimal strings, falling back to safe epsilon division.
 */
function isMultipleOf(value: number, divisor: number): boolean {
  if (!Number.isFinite(value) || !Number.isFinite(divisor) || divisor <= 0) {
    return false;
  }
  if (value === 0) return true;

  const toDecimalParts = (
    num: number,
  ): { digits: bigint; scale: number } | null => {
    const str = num.toString().toLowerCase();
    const match = /^(-?)(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/.exec(str);
    if (!match) return null;
    const neg = match[1] === "-";
    const intPart = match[2];
    const fracPart = match[3] ?? "";
    const exp = match[4] ? Number.parseInt(match[4], 10) : 0;
    if (Math.abs(exp) > 300) return null;
    const rawDigits = `${intPart}${fracPart}`;
    const scale = fracPart.length - exp;
    const digits = BigInt(rawDigits) * (neg ? -1n : 1n);
    return { digits, scale };
  };

  const a = toDecimalParts(value);
  const b = toDecimalParts(divisor);
  if (a && b) {
    const maxScale = Math.max(a.scale, b.scale, 0);
    const pow10 = (n: number): bigint => 10n ** BigInt(n);
    const scaledA =
      a.scale <= maxScale ? a.digits * pow10(maxScale - a.scale) : a.digits;
    const scaledB =
      b.scale <= maxScale ? b.digits * pow10(maxScale - b.scale) : b.digits;
    if (scaledB === 0n) return false;
    return scaledA % scaledB === 0n;
  }

  const quotient = value / divisor;
  return Math.abs(quotient - Math.round(quotient)) < 1e-12;
}

function appendSchemaPath(base: string, segment: string | number): string {
  const escaped = escapeJsonPointerSegment(String(segment));
  return base === "#" ? `#/${escaped}` : `${base}/${escaped}`;
}

function compareCodePoints(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

export interface InstanceValidationRunOptions {
  validateFormats: boolean;
  maxErrors: number;
  maxRecursionDepth: number;
  maxValidationSteps: number;
}

export interface InstanceValidationRunResult {
  valid: boolean;
  errors: SchemaValidationError[];
  totalErrors: number;
  errorsTruncated: boolean;
  checkedRules: number;
}

interface ErrorCollector {
  errors: SchemaValidationError[];
  totalErrors: number;
  maxErrors: number;
  silent: boolean;
}

export function validateInstanceAgainstSchema(
  data: unknown,
  dataLocations: Map<string, JsonPosition>,
  compiled: CompiledSchemaContext,
  options: InstanceValidationRunOptions,
): InstanceValidationRunResult {
  const { validateFormats, maxErrors, maxRecursionDepth, maxValidationSteps } =
    options;

  let steps = 0;
  let checkedRules = 0;

  const mainCollector: ErrorCollector = {
    errors: [],
    totalErrors: 0,
    maxErrors,
    silent: false,
  };

  const activeEvalPairs = new Set<string>();

  const pushError = (
    collector: ErrorCollector,
    instancePath: string,
    schemaPath: string,
    resource: IndexedSchemaResource,
    keyword: string,
    messageKey: string,
    fallbackMessage: string,
    messageParams?: Record<string, string | number>,
  ): void => {
    collector.totalErrors += 1;
    if (!collector.silent && collector.errors.length < collector.maxErrors) {
      collector.errors.push({
        instancePath,
        schemaPath,
        schemaResourceId: resource.id || undefined,
        keyword,
        messageKey,
        messageParams,
        message: fallbackMessage,
        location: dataLocations.get(instancePath) ?? dataLocations.get("/"),
      });
    }
  };

  const evaluate = (
    instance: unknown,
    instancePath: string,
    schema: SchemaNode,
    schemaPath: string,
    resource: IndexedSchemaResource,
    collector: ErrorCollector,
    depth: number,
  ): boolean => {
    steps += 1;
    if (steps > maxValidationSteps || depth > maxRecursionDepth) {
      throw new ValidationResourceError("RESOURCE_EXHAUSTED", schemaPath);
    }

    if (typeof schema === "boolean") {
      checkedRules += 1;
      if (schema) return true;
      pushError(
        collector,
        instancePath,
        schemaPath,
        resource,
        "false",
        "vErr.booleanFalse",
        "Value is rejected by boolean schema `false`.",
      );
      return false;
    }

    const pairKey = `${instancePath}\u0000${schemaPath}`;
    if (activeEvalPairs.has(pairKey)) {
      throw new ValidationResourceError("CIRCULAR_REF", schemaPath);
    }
    activeEvalPairs.add(pairKey);

    try {
      return evaluateObjectSchema(
        instance,
        instancePath,
        schema,
        schemaPath,
        resource,
        collector,
        depth,
      );
    } finally {
      activeEvalPairs.delete(pairKey);
    }
  };

  const evaluateObjectSchema = (
    instance: unknown,
    instancePath: string,
    schema: SchemaObject,
    schemaPath: string,
    resource: IndexedSchemaResource,
    collector: ErrorCollector,
    depth: number,
  ): boolean => {
    let valid = true;

    // 1. $ref / $dynamicRef
    if (typeof schema.$ref === "string") {
      checkedRules += 1;
      const resolved = resolveLocalRef(schema.$ref, resource, compiled, false);
      if (resolved.kind === "ok") {
        const refOk = evaluate(
          instance,
          instancePath,
          resolved.target.schema,
          resolved.target.pointer,
          resolved.target.resource,
          collector,
          depth + 1,
        );
        if (!refOk) valid = false;
      }
      // In Draft-07, sibling keywords alongside `$ref` are ignored.
      if (compiled.effectiveDraft === "draft-07") {
        return valid;
      }
    }

    if (typeof schema.$dynamicRef === "string") {
      checkedRules += 1;
      const resolved = resolveLocalRef(
        schema.$dynamicRef,
        resource,
        compiled,
        true,
      );
      if (resolved.kind === "ok") {
        const refOk = evaluate(
          instance,
          instancePath,
          resolved.target.schema,
          resolved.target.pointer,
          resolved.target.resource,
          collector,
          depth + 1,
        );
        if (!refOk) valid = false;
      }
    }

    // 2. type
    if ("type" in schema) {
      checkedRules += 1;
      const expected = schema.type as string | string[];
      const types = Array.isArray(expected) ? expected : [expected];
      const matched = types.some((t) => matchesSingleType(instance, t));
      if (!matched) {
        valid = false;
        const expectedText = types.join(" | ");
        const actualType = getJsonType(instance);
        pushError(
          collector,
          instancePath,
          appendSchemaPath(schemaPath, "type"),
          resource,
          "type",
          "vErr.type",
          `Expected type ${expectedText}, but got ${actualType}.`,
          { expected: expectedText, actual: actualType },
        );
      }
    }

    // 3. const
    if ("const" in schema) {
      checkedRules += 1;
      if (!deepJsonEqual(instance, schema.const)) {
        valid = false;
        pushError(
          collector,
          instancePath,
          appendSchemaPath(schemaPath, "const"),
          resource,
          "const",
          "vErr.const",
          "Value does not match the required constant.",
        );
      }
    }

    // 4. enum
    if (Array.isArray(schema.enum)) {
      checkedRules += 1;
      const matched = schema.enum.some((candidate) =>
        deepJsonEqual(instance, candidate),
      );
      if (!matched) {
        valid = false;
        pushError(
          collector,
          instancePath,
          appendSchemaPath(schemaPath, "enum"),
          resource,
          "enum",
          "vErr.enum",
          `Value must be one of the ${schema.enum.length} allowed enum values.`,
          { count: schema.enum.length },
        );
      }
    }

    // 5. Numeric keywords
    if (typeof instance === "number" && Number.isFinite(instance)) {
      if (typeof schema.minimum === "number") {
        checkedRules += 1;
        if (instance < schema.minimum) {
          valid = false;
          pushError(
            collector,
            instancePath,
            appendSchemaPath(schemaPath, "minimum"),
            resource,
            "minimum",
            "vErr.minimum",
            `Number must be >= ${schema.minimum}.`,
            { limit: schema.minimum },
          );
        }
      }
      if (typeof schema.maximum === "number") {
        checkedRules += 1;
        if (instance > schema.maximum) {
          valid = false;
          pushError(
            collector,
            instancePath,
            appendSchemaPath(schemaPath, "maximum"),
            resource,
            "maximum",
            "vErr.maximum",
            `Number must be <= ${schema.maximum}.`,
            { limit: schema.maximum },
          );
        }
      }
      if (typeof schema.exclusiveMinimum === "number") {
        checkedRules += 1;
        if (instance <= schema.exclusiveMinimum) {
          valid = false;
          pushError(
            collector,
            instancePath,
            appendSchemaPath(schemaPath, "exclusiveMinimum"),
            resource,
            "exclusiveMinimum",
            "vErr.exclusiveMinimum",
            `Number must be > ${schema.exclusiveMinimum}.`,
            { limit: schema.exclusiveMinimum },
          );
        }
      }
      if (typeof schema.exclusiveMaximum === "number") {
        checkedRules += 1;
        if (instance >= schema.exclusiveMaximum) {
          valid = false;
          pushError(
            collector,
            instancePath,
            appendSchemaPath(schemaPath, "exclusiveMaximum"),
            resource,
            "exclusiveMaximum",
            "vErr.exclusiveMaximum",
            `Number must be < ${schema.exclusiveMaximum}.`,
            { limit: schema.exclusiveMaximum },
          );
        }
      }
      if (typeof schema.multipleOf === "number") {
        checkedRules += 1;
        if (!isMultipleOf(instance, schema.multipleOf)) {
          valid = false;
          pushError(
            collector,
            instancePath,
            appendSchemaPath(schemaPath, "multipleOf"),
            resource,
            "multipleOf",
            "vErr.multipleOf",
            `Number must be a multiple of ${schema.multipleOf}.`,
            { divisor: schema.multipleOf },
          );
        }
      }
    }

    // 6. String keywords
    if (typeof instance === "string") {
      if (typeof schema.minLength === "number") {
        checkedRules += 1;
        const cpLen = countCodePoints(instance);
        if (cpLen < schema.minLength) {
          valid = false;
          pushError(
            collector,
            instancePath,
            appendSchemaPath(schemaPath, "minLength"),
            resource,
            "minLength",
            "vErr.minLength",
            `String length (${cpLen}) must be >= ${schema.minLength}.`,
            { limit: schema.minLength, actual: cpLen },
          );
        }
      }
      if (typeof schema.maxLength === "number") {
        checkedRules += 1;
        const cpLen = countCodePoints(instance);
        if (cpLen > schema.maxLength) {
          valid = false;
          pushError(
            collector,
            instancePath,
            appendSchemaPath(schemaPath, "maxLength"),
            resource,
            "maxLength",
            "vErr.maxLength",
            `String length (${cpLen}) must be <= ${schema.maxLength}.`,
            { limit: schema.maxLength, actual: cpLen },
          );
        }
      }
      if (typeof schema.pattern === "string") {
        checkedRules += 1;
        const regex = compiled.compiledRegexes.get(schema.pattern);
        if (regex && !regex.test(instance)) {
          valid = false;
          pushError(
            collector,
            instancePath,
            appendSchemaPath(schemaPath, "pattern"),
            resource,
            "pattern",
            "vErr.pattern",
            `String does not match required pattern /${schema.pattern}/.`,
            { pattern: schema.pattern },
          );
        }
      }
      if (
        validateFormats &&
        typeof schema.format === "string" &&
        isSupportedFormat(schema.format)
      ) {
        checkedRules += 1;
        if (!validateFormatValue(schema.format, instance)) {
          valid = false;
          pushError(
            collector,
            instancePath,
            appendSchemaPath(schemaPath, "format"),
            resource,
            "format",
            "vErr.format",
            `String does not match format "${schema.format}".`,
            { format: schema.format },
          );
        }
      }
    }

    // 7. Array keywords
    if (Array.isArray(instance)) {
      if (typeof schema.minItems === "number") {
        checkedRules += 1;
        if (instance.length < schema.minItems) {
          valid = false;
          pushError(
            collector,
            instancePath,
            appendSchemaPath(schemaPath, "minItems"),
            resource,
            "minItems",
            "vErr.minItems",
            `Array must have at least ${schema.minItems} item(s), got ${instance.length}.`,
            { limit: schema.minItems, actual: instance.length },
          );
        }
      }
      if (typeof schema.maxItems === "number") {
        checkedRules += 1;
        if (instance.length > schema.maxItems) {
          valid = false;
          pushError(
            collector,
            instancePath,
            appendSchemaPath(schemaPath, "maxItems"),
            resource,
            "maxItems",
            "vErr.maxItems",
            `Array must have at most ${schema.maxItems} item(s), got ${instance.length}.`,
            { limit: schema.maxItems, actual: instance.length },
          );
        }
      }
      if (schema.uniqueItems === true) {
        checkedRules += 1;
        let hasDup = false;
        for (let i = 0; i < instance.length && !hasDup; i += 1) {
          for (let j = i + 1; j < instance.length; j += 1) {
            steps += 1;
            if (steps > maxValidationSteps) {
              throw new ValidationResourceError(
                "RESOURCE_EXHAUSTED",
                schemaPath,
              );
            }
            if (deepJsonEqual(instance[i], instance[j])) {
              hasDup = true;
              valid = false;
              pushError(
                collector,
                joinJsonPointer(instancePath, j),
                appendSchemaPath(schemaPath, "uniqueItems"),
                resource,
                "uniqueItems",
                "vErr.uniqueItems",
                `Array item at index ${j} duplicates item at index ${i}.`,
                { firstIndex: i, duplicateIndex: j },
              );
              break;
            }
          }
        }
      }

      // prefixItems (Draft 2020-12)
      let prefixCount = 0;
      if (Array.isArray(schema.prefixItems)) {
        const prefixSchemas = schema.prefixItems as SchemaNode[];
        prefixCount = prefixSchemas.length;
        const limit = Math.min(instance.length, prefixCount);
        for (let i = 0; i < limit; i += 1) {
          const itemOk = evaluate(
            instance[i],
            joinJsonPointer(instancePath, i),
            prefixSchemas[i],
            appendSchemaPath(appendSchemaPath(schemaPath, "prefixItems"), i),
            resource,
            collector,
            depth + 1,
          );
          if (!itemOk) valid = false;
        }
      }

      // items & additionalItems
      if ("items" in schema) {
        if (Array.isArray(schema.items)) {
          const tupleSchemas = schema.items as SchemaNode[];
          const limit = Math.min(instance.length, tupleSchemas.length);
          for (let i = 0; i < limit; i += 1) {
            const itemOk = evaluate(
              instance[i],
              joinJsonPointer(instancePath, i),
              tupleSchemas[i],
              appendSchemaPath(appendSchemaPath(schemaPath, "items"), i),
              resource,
              collector,
              depth + 1,
            );
            if (!itemOk) valid = false;
          }
          if (
            "additionalItems" in schema &&
            instance.length > tupleSchemas.length
          ) {
            const addSchema = schema.additionalItems as SchemaNode;
            for (let i = tupleSchemas.length; i < instance.length; i += 1) {
              const itemOk = evaluate(
                instance[i],
                joinJsonPointer(instancePath, i),
                addSchema,
                appendSchemaPath(schemaPath, "additionalItems"),
                resource,
                collector,
                depth + 1,
              );
              if (!itemOk) valid = false;
            }
          }
        } else {
          const itemSchema = schema.items as SchemaNode;
          for (let i = prefixCount; i < instance.length; i += 1) {
            const itemOk = evaluate(
              instance[i],
              joinJsonPointer(instancePath, i),
              itemSchema,
              appendSchemaPath(schemaPath, "items"),
              resource,
              collector,
              depth + 1,
            );
            if (!itemOk) valid = false;
          }
        }
      }

      // contains + minContains / maxContains
      if ("contains" in schema) {
        checkedRules += 1;
        const containsSchema = schema.contains as SchemaNode;
        const containsPath = appendSchemaPath(schemaPath, "contains");
        let matchCount = 0;
        for (let i = 0; i < instance.length; i += 1) {
          const probeCollector: ErrorCollector = {
            errors: [],
            totalErrors: 0,
            maxErrors: 0,
            silent: true,
          };
          if (
            evaluate(
              instance[i],
              joinJsonPointer(instancePath, i),
              containsSchema,
              containsPath,
              resource,
              probeCollector,
              depth + 1,
            )
          ) {
            matchCount += 1;
          }
        }
        const minC =
          typeof schema.minContains === "number" ? schema.minContains : 1;
        const maxC =
          typeof schema.maxContains === "number"
            ? schema.maxContains
            : undefined;
        if (matchCount < minC) {
          valid = false;
          pushError(
            collector,
            instancePath,
            containsPath,
            resource,
            "contains",
            "vErr.containsMin",
            `Array must contain at least ${minC} matching item(s), found ${matchCount}.`,
            { min: minC, actual: matchCount },
          );
        }
        if (maxC !== undefined && matchCount > maxC) {
          valid = false;
          pushError(
            collector,
            instancePath,
            appendSchemaPath(schemaPath, "maxContains"),
            resource,
            "maxContains",
            "vErr.containsMax",
            `Array must contain at most ${maxC} matching item(s), found ${matchCount}.`,
            { max: maxC, actual: matchCount },
          );
        }
      }
    }

    // 8. Object keywords
    if (isPlainObject(instance)) {
      const instanceKeys = Object.keys(instance);

      if (typeof schema.minProperties === "number") {
        checkedRules += 1;
        if (instanceKeys.length < schema.minProperties) {
          valid = false;
          pushError(
            collector,
            instancePath,
            appendSchemaPath(schemaPath, "minProperties"),
            resource,
            "minProperties",
            "vErr.minProperties",
            `Object must have at least ${schema.minProperties} property(ies), got ${instanceKeys.length}.`,
            { limit: schema.minProperties, actual: instanceKeys.length },
          );
        }
      }

      if (typeof schema.maxProperties === "number") {
        checkedRules += 1;
        if (instanceKeys.length > schema.maxProperties) {
          valid = false;
          pushError(
            collector,
            instancePath,
            appendSchemaPath(schemaPath, "maxProperties"),
            resource,
            "maxProperties",
            "vErr.maxProperties",
            `Object must have at most ${schema.maxProperties} property(ies), got ${instanceKeys.length}.`,
            { limit: schema.maxProperties, actual: instanceKeys.length },
          );
        }
      }

      if (Array.isArray(schema.required)) {
        const reqPath = appendSchemaPath(schemaPath, "required");
        for (const reqProp of schema.required as string[]) {
          checkedRules += 1;
          if (!Object.prototype.hasOwnProperty.call(instance, reqProp)) {
            valid = false;
            // Missing required property points directly to the owning parent object's location!
            pushError(
              collector,
              instancePath,
              reqPath,
              resource,
              "required",
              "vErr.required",
              `Missing required property "${reqProp}".`,
              { property: reqProp },
            );
          }
        }
      }

      const propsObj = isPlainObject(schema.properties)
        ? (schema.properties as Record<string, SchemaNode>)
        : undefined;
      const patternPropsObj = isPlainObject(schema.patternProperties)
        ? (schema.patternProperties as Record<string, SchemaNode>)
        : undefined;

      const matchedKeys = new Set<string>();

      if (propsObj) {
        for (const [propKey, propSchema] of Object.entries(propsObj)) {
          if (Object.prototype.hasOwnProperty.call(instance, propKey)) {
            matchedKeys.add(propKey);
            const propOk = evaluate(
              instance[propKey],
              joinJsonPointer(instancePath, propKey),
              propSchema,
              appendSchemaPath(
                appendSchemaPath(schemaPath, "properties"),
                propKey,
              ),
              resource,
              collector,
              depth + 1,
            );
            if (!propOk) valid = false;
          }
        }
      }

      if (patternPropsObj) {
        for (const [pattern, patSchema] of Object.entries(patternPropsObj)) {
          const regex = compiled.compiledRegexes.get(pattern);
          if (!regex) continue;
          const patSchemaPath = appendSchemaPath(
            appendSchemaPath(schemaPath, "patternProperties"),
            pattern,
          );
          for (const key of instanceKeys) {
            if (regex.test(key)) {
              matchedKeys.add(key);
              const patOk = evaluate(
                instance[key],
                joinJsonPointer(instancePath, key),
                patSchema,
                patSchemaPath,
                resource,
                collector,
                depth + 1,
              );
              if (!patOk) valid = false;
            }
          }
        }
      }

      if ("additionalProperties" in schema) {
        const addSchema = schema.additionalProperties as SchemaNode;
        const addPath = appendSchemaPath(schemaPath, "additionalProperties");
        for (const key of instanceKeys) {
          if (matchedKeys.has(key)) continue;
          checkedRules += 1;
          const childPtr = joinJsonPointer(instancePath, key);
          if (addSchema === false) {
            valid = false;
            pushError(
              collector,
              childPtr,
              addPath,
              resource,
              "additionalProperties",
              "vErr.additionalProperties",
              `Additional property "${key}" is not allowed.`,
              { property: key },
            );
          } else if (addSchema !== true) {
            const addOk = evaluate(
              instance[key],
              childPtr,
              addSchema,
              addPath,
              resource,
              collector,
              depth + 1,
            );
            if (!addOk) valid = false;
          }
        }
      }

      if ("propertyNames" in schema) {
        const pnSchema = schema.propertyNames as SchemaNode;
        const pnPath = appendSchemaPath(schemaPath, "propertyNames");
        for (const key of instanceKeys) {
          const keyOk = evaluate(
            key,
            joinJsonPointer(instancePath, key),
            pnSchema,
            pnPath,
            resource,
            collector,
            depth + 1,
          );
          if (!keyOk) valid = false;
        }
      }

      if (isPlainObject(schema.dependentRequired)) {
        const depReqBase = appendSchemaPath(schemaPath, "dependentRequired");
        for (const [triggerProp, reqList] of Object.entries(
          schema.dependentRequired as Record<string, string[]>,
        )) {
          if (!Object.prototype.hasOwnProperty.call(instance, triggerProp)) {
            continue;
          }
          for (const reqProp of reqList) {
            checkedRules += 1;
            if (!Object.prototype.hasOwnProperty.call(instance, reqProp)) {
              valid = false;
              pushError(
                collector,
                instancePath,
                appendSchemaPath(depReqBase, triggerProp),
                resource,
                "dependentRequired",
                "vErr.dependentRequired",
                `Property "${triggerProp}" requires property "${reqProp}" to be present.`,
                { trigger: triggerProp, required: reqProp },
              );
            }
          }
        }
      }

      if (isPlainObject(schema.dependentSchemas)) {
        const depSchemaBase = appendSchemaPath(schemaPath, "dependentSchemas");
        for (const [triggerProp, depSchema] of Object.entries(
          schema.dependentSchemas as Record<string, SchemaNode>,
        )) {
          if (!Object.prototype.hasOwnProperty.call(instance, triggerProp)) {
            continue;
          }
          const depOk = evaluate(
            instance,
            instancePath,
            depSchema,
            appendSchemaPath(depSchemaBase, triggerProp),
            resource,
            collector,
            depth + 1,
          );
          if (!depOk) valid = false;
        }
      }

      if (isPlainObject(schema.dependencies)) {
        const depBase = appendSchemaPath(schemaPath, "dependencies");
        for (const [triggerProp, depSpec] of Object.entries(
          schema.dependencies as Record<string, string[] | SchemaNode>,
        )) {
          if (!Object.prototype.hasOwnProperty.call(instance, triggerProp)) {
            continue;
          }
          if (Array.isArray(depSpec)) {
            for (const reqProp of depSpec) {
              checkedRules += 1;
              if (!Object.prototype.hasOwnProperty.call(instance, reqProp)) {
                valid = false;
                pushError(
                  collector,
                  instancePath,
                  appendSchemaPath(depBase, triggerProp),
                  resource,
                  "dependencies",
                  "vErr.dependentRequired",
                  `Property "${triggerProp}" requires property "${reqProp}" to be present.`,
                  { trigger: triggerProp, required: reqProp },
                );
              }
            }
          } else {
            const depOk = evaluate(
              instance,
              instancePath,
              depSpec,
              appendSchemaPath(depBase, triggerProp),
              resource,
              collector,
              depth + 1,
            );
            if (!depOk) valid = false;
          }
        }
      }
    }

    // 9. Combinators: allOf, anyOf, oneOf, not
    if (Array.isArray(schema.allOf)) {
      const allOfSchemas = schema.allOf as SchemaNode[];
      const allOfBase = appendSchemaPath(schemaPath, "allOf");
      for (let i = 0; i < allOfSchemas.length; i += 1) {
        const branchOk = evaluate(
          instance,
          instancePath,
          allOfSchemas[i],
          appendSchemaPath(allOfBase, i),
          resource,
          collector,
          depth + 1,
        );
        if (!branchOk) valid = false;
      }
    }

    if (Array.isArray(schema.anyOf)) {
      checkedRules += 1;
      const anyOfSchemas = schema.anyOf as SchemaNode[];
      const anyOfBase = appendSchemaPath(schemaPath, "anyOf");
      let anyPassed = false;
      for (let i = 0; i < anyOfSchemas.length; i += 1) {
        const probeCollector: ErrorCollector = {
          errors: [],
          totalErrors: 0,
          maxErrors: 0,
          silent: true,
        };
        if (
          evaluate(
            instance,
            instancePath,
            anyOfSchemas[i],
            appendSchemaPath(anyOfBase, i),
            resource,
            probeCollector,
            depth + 1,
          )
        ) {
          anyPassed = true;
          break;
        }
      }
      if (!anyPassed) {
        valid = false;
        pushError(
          collector,
          instancePath,
          anyOfBase,
          resource,
          "anyOf",
          "vErr.anyOf",
          `Value did not match any of the ${anyOfSchemas.length} schemas in anyOf.`,
          { count: anyOfSchemas.length },
        );
      }
    }

    if (Array.isArray(schema.oneOf)) {
      checkedRules += 1;
      const oneOfSchemas = schema.oneOf as SchemaNode[];
      const oneOfBase = appendSchemaPath(schemaPath, "oneOf");
      let passedCount = 0;
      for (let i = 0; i < oneOfSchemas.length; i += 1) {
        const probeCollector: ErrorCollector = {
          errors: [],
          totalErrors: 0,
          maxErrors: 0,
          silent: true,
        };
        if (
          evaluate(
            instance,
            instancePath,
            oneOfSchemas[i],
            appendSchemaPath(oneOfBase, i),
            resource,
            probeCollector,
            depth + 1,
          )
        ) {
          passedCount += 1;
        }
      }
      if (passedCount !== 1) {
        valid = false;
        pushError(
          collector,
          instancePath,
          oneOfBase,
          resource,
          "oneOf",
          passedCount === 0 ? "vErr.oneOfNone" : "vErr.oneOfMultiple",
          passedCount === 0
            ? `Value must match exactly 1 schema in oneOf, but matched 0.`
            : `Value must match exactly 1 schema in oneOf, but matched ${passedCount}.`,
          { matched: passedCount, total: oneOfSchemas.length },
        );
      }
    }

    if ("not" in schema) {
      checkedRules += 1;
      const notPath = appendSchemaPath(schemaPath, "not");
      const probeCollector: ErrorCollector = {
        errors: [],
        totalErrors: 0,
        maxErrors: 0,
        silent: true,
      };
      const matched = evaluate(
        instance,
        instancePath,
        schema.not as SchemaNode,
        notPath,
        resource,
        probeCollector,
        depth + 1,
      );
      if (matched) {
        valid = false;
        pushError(
          collector,
          instancePath,
          notPath,
          resource,
          "not",
          "vErr.not",
          'Value must NOT match the schema defined in "not".',
        );
      }
    }

    // 10. Conditional: if / then / else
    if ("if" in schema) {
      checkedRules += 1;
      const ifPath = appendSchemaPath(schemaPath, "if");
      const probeCollector: ErrorCollector = {
        errors: [],
        totalErrors: 0,
        maxErrors: 0,
        silent: true,
      };
      const ifMatched = evaluate(
        instance,
        instancePath,
        schema.if as SchemaNode,
        ifPath,
        resource,
        probeCollector,
        depth + 1,
      );
      if (ifMatched && "then" in schema) {
        const thenOk = evaluate(
          instance,
          instancePath,
          schema.then as SchemaNode,
          appendSchemaPath(schemaPath, "then"),
          resource,
          collector,
          depth + 1,
        );
        if (!thenOk) valid = false;
      } else if (!ifMatched && "else" in schema) {
        const elseOk = evaluate(
          instance,
          instancePath,
          schema.else as SchemaNode,
          appendSchemaPath(schemaPath, "else"),
          resource,
          collector,
          depth + 1,
        );
        if (!elseOk) valid = false;
      }
    }

    return valid;
  };

  const valid = evaluate(
    data,
    "/",
    compiled.rootSchema,
    "#",
    compiled.rootResource,
    mainCollector,
    0,
  );

  // Deterministic sort: instancePath -> schemaPath -> keyword -> message
  mainCollector.errors.sort((a, b) => {
    const byInstance = compareCodePoints(a.instancePath, b.instancePath);
    if (byInstance !== 0) return byInstance;
    const bySchema = compareCodePoints(a.schemaPath, b.schemaPath);
    if (bySchema !== 0) return bySchema;
    const byKeyword = compareCodePoints(a.keyword, b.keyword);
    if (byKeyword !== 0) return byKeyword;
    return compareCodePoints(a.message, b.message);
  });

  return {
    valid,
    errors: mainCollector.errors,
    totalErrors: mainCollector.totalErrors,
    errorsTruncated: mainCollector.totalErrors > mainCollector.errors.length,
    checkedRules,
  };
}
