/**
 * @file Public entry points for the self-contained RFC 8259 JSON processing engine.
 * Combines option validation, A-013 size guard, raw surrogate/BOM precheck, iterative
 * RFC 8259 parsing, lossless formatting/minification, and resource-exhaustion recovery.
 *
 * 自研 RFC 8259 JSON 工具引擎统一入口：参数校验、输入上限与代理项/BOM 前置拦截、
 * 迭代式解析、无损格式化/压缩及资源异常可恢复封装。
 */
import { parseJsonRfc8259 } from "./parser.ts";
import { precheckJsonInput } from "./position.ts";
import { formatJsonAst, minifyJsonAst } from "./serializer.ts";
import {
  JSON_TOOL_LIMITS,
  type JsonIndent,
  type JsonOperation,
  type JsonProcessOptions,
  type JsonProcessResult,
} from "./types.ts";

const VALID_OPERATIONS = new Set<JsonOperation>([
  "validate",
  "format",
  "minify",
]);

function isValidIndent(indent: unknown): indent is JsonIndent {
  return indent === 2 || indent === 4;
}

/**
 * Execute a single JSON operation (`validate` | `format` | `minify`) completely locally.
 * Format and minify always validate first; any failure returns no output.
 */
export function processJson(
  source: string,
  options: JsonProcessOptions,
): JsonProcessResult {
  const operation = options?.operation;
  if (typeof source !== "string" || !VALID_OPERATIONS.has(operation)) {
    return {
      ok: false,
      valid: false,
      operation: VALID_OPERATIONS.has(operation) ? operation : "validate",
      bomIgnored: false,
      error: { code: "INVALID_OPTIONS" },
    };
  }

  const indent: JsonIndent = options.indent === undefined ? 2 : options.indent;
  if (!isValidIndent(indent)) {
    return {
      ok: false,
      valid: false,
      operation,
      bomIgnored: false,
      error: { code: "INVALID_OPTIONS" },
    };
  }

  const maxInputBytes = options.maxInputBytes ?? JSON_TOOL_LIMITS.maxInputBytes;
  const maxDisplayedDuplicateKeyWarnings =
    options.maxDisplayedDuplicateKeyWarnings ??
    JSON_TOOL_LIMITS.maxDisplayedDuplicateKeyWarnings;
  const maxDisplayedSurrogateWarnings =
    options.maxDisplayedSurrogateWarnings ??
    JSON_TOOL_LIMITS.maxDisplayedSurrogateWarnings;

  if (
    !Number.isFinite(maxInputBytes) ||
    maxInputBytes <= 0 ||
    !Number.isInteger(maxDisplayedDuplicateKeyWarnings) ||
    maxDisplayedDuplicateKeyWarnings < 0 ||
    !Number.isInteger(maxDisplayedSurrogateWarnings) ||
    maxDisplayedSurrogateWarnings < 0
  ) {
    return {
      ok: false,
      valid: false,
      operation,
      bomIgnored: false,
      error: { code: "INVALID_OPTIONS" },
    };
  }

  let bomIgnored = false;
  try {
    const precheck = precheckJsonInput(source, maxInputBytes);
    bomIgnored = precheck.bomIgnored;
    if (!precheck.ok) {
      return {
        ok: false,
        valid: false,
        operation,
        bomIgnored,
        error: precheck.error,
      };
    }

    const buildAst = operation !== "validate";
    const parsed = parseJsonRfc8259(source, {
      buildAst,
      hasLeadingBom: bomIgnored,
      maxDisplayedDuplicateKeyWarnings,
      maxDisplayedSurrogateWarnings,
    });

    if (!parsed.ok) {
      return {
        ok: false,
        valid: false,
        operation,
        bomIgnored,
        error: parsed.error,
      };
    }

    let output: string | undefined;
    if (operation === "format" && parsed.ast) {
      output = formatJsonAst(parsed.ast, indent);
    } else if (operation === "minify" && parsed.ast) {
      output = minifyJsonAst(parsed.ast);
    }

    return {
      ok: true,
      valid: true,
      operation,
      output,
      bomIgnored,
      warnings: parsed.warnings,
    };
  } catch {
    // Catch RangeError / OOM / unexpected runtime exhaustion cleanly; never return partial output.
    return {
      ok: false,
      valid: false,
      operation,
      bomIgnored,
      error: { code: "RESOURCE_EXHAUSTED" },
    };
  }
}

export function validateJson(
  source: string,
  limits?: Omit<JsonProcessOptions, "operation" | "indent">,
): JsonProcessResult {
  return processJson(source, { ...limits, operation: "validate" });
}

export function formatJson(
  source: string,
  indent: JsonIndent = 2,
  limits?: Omit<JsonProcessOptions, "operation" | "indent">,
): JsonProcessResult {
  return processJson(source, { ...limits, operation: "format", indent });
}

export function minifyJson(
  source: string,
  limits?: Omit<JsonProcessOptions, "operation" | "indent">,
): JsonProcessResult {
  return processJson(source, { ...limits, operation: "minify" });
}
