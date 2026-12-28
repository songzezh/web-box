/**
 * @file Public orchestration entry for the 3-stage CSP-safe JSONPath query engine.
 *
 * Pipeline:
 * 0. Input & option precheck (empty check, A-013 UTF-8 byte & expression length caps,
 *    raw unpaired UTF-16 surrogate rejection, leading U+FEFF BOM detection).
 * 1. Strict RFC 8259 JSON parse + RFC 9535 Normalized Path -> `{ line, column }` index.
 * 2. Pure static JSONPath lexer/parser -> AST (exact 1-based expression column errors).
 * 3. Safe AST evaluation (zero eval/new Function, prototype-chain hard block, step budget,
 *    result cap with explicit truncation flag).
 *
 * 三阶段纯本地 JSONPath 查询引擎主入口。
 */
import {
  isHighSurrogate,
  isLowSurrogate,
  precheckJsonInput,
} from "../jsonTool/position.ts";
import { evaluateJsonPath } from "./evaluator.ts";
import { parseJsonWithNormalizedPaths } from "./jsonParser.ts";
import { parseJsonPath } from "./parser.ts";
import {
  JSONPATH_TOOL_LIMITS,
  type JsonOutputFormat,
  type JsonPathMatch,
  type JsonPathQueryOptions,
  type JsonPathQueryResult,
} from "./types.ts";

function nowMs(): number {
  return typeof performance !== "undefined" &&
    typeof performance.now === "function"
    ? performance.now()
    : Date.now();
}

function isPositiveSafeInt(v: unknown): v is number {
  return typeof v === "number" && Number.isSafeInteger(v) && v > 0;
}

/**
 * Validate expression length and reject raw unpaired UTF-16 surrogates with
 * 1-based Unicode code-point column.
 */
function precheckExpression(
  expression: string,
  maxLength: number,
):
  | { ok: true }
  | {
      ok: false;
      code:
        | "EMPTY_EXPRESSION"
        | "EXPRESSION_TOO_LONG"
        | "INVALID_EXPRESSION_RAW_SURROGATE";
      expressionColumn?: number;
      actualLength?: number;
      maxLength?: number;
    } {
  if (expression.length > maxLength) {
    return {
      ok: false,
      code: "EXPRESSION_TOO_LONG",
      actualLength: expression.length,
      maxLength,
    };
  }

  let hasNonWhitespace = false;
  let col = 1;
  for (let i = 0; i < expression.length; ) {
    const cu = expression.charCodeAt(i);
    if (isHighSurrogate(cu)) {
      if (
        i + 1 < expression.length &&
        isLowSurrogate(expression.charCodeAt(i + 1))
      ) {
        hasNonWhitespace = true;
        i += 2;
        col += 1;
        continue;
      }
      return {
        ok: false,
        code: "INVALID_EXPRESSION_RAW_SURROGATE",
        expressionColumn: col,
      };
    }
    if (isLowSurrogate(cu)) {
      return {
        ok: false,
        code: "INVALID_EXPRESSION_RAW_SURROGATE",
        expressionColumn: col,
      };
    }
    if (cu !== 0x20 && cu !== 0x09 && cu !== 0x0a && cu !== 0x0d) {
      hasNonWhitespace = true;
    }
    i += 1;
    col += 1;
  }

  if (!hasNonWhitespace) {
    return { ok: false, code: "EMPTY_EXPRESSION" };
  }

  return { ok: true };
}

/**
 * Execute a 3-stage pure-local JSONPath query against a JSON string.
 */
export function queryJsonPath(
  jsonSource: string,
  expression: string,
  options: JsonPathQueryOptions = {},
): JsonPathQueryResult {
  const maxJsonInputBytes =
    options.maxJsonInputBytes ?? JSONPATH_TOOL_LIMITS.maxJsonInputBytes;
  const maxExpressionLength =
    options.maxExpressionLength ?? JSONPATH_TOOL_LIMITS.maxExpressionLength;
  const maxEvalSteps =
    options.maxEvalSteps ?? JSONPATH_TOOL_LIMITS.maxEvalSteps;
  const maxMatchResults =
    options.maxMatchResults ?? JSONPATH_TOOL_LIMITS.maxMatchResults;
  const maxRegexPatternLength =
    options.maxRegexPatternLength ?? JSONPATH_TOOL_LIMITS.maxRegexPatternLength;
  const maxFilterNestingDepth =
    options.maxFilterNestingDepth ?? JSONPATH_TOOL_LIMITS.maxFilterNestingDepth;

  if (
    typeof jsonSource !== "string" ||
    typeof expression !== "string" ||
    !isPositiveSafeInt(maxJsonInputBytes) ||
    !isPositiveSafeInt(maxExpressionLength) ||
    !isPositiveSafeInt(maxEvalSteps) ||
    !isPositiveSafeInt(maxMatchResults) ||
    !isPositiveSafeInt(maxRegexPatternLength) ||
    !isPositiveSafeInt(maxFilterNestingDepth)
  ) {
    return {
      ok: false,
      bomIgnored: false,
      error: {
        stage: "input",
        code: "INVALID_OPTIONS",
      },
    };
  }

  // Stage 0a: JSON input precheck (reusing T-02 position/byte/BOM/surrogate logic)
  const jsonPre = precheckJsonInput(jsonSource, maxJsonInputBytes);
  if (!jsonPre.ok) {
    if (jsonPre.error.code === "EMPTY_INPUT") {
      return {
        ok: false,
        bomIgnored: false,
        error: { stage: "input", code: "EMPTY_JSON_INPUT" },
      };
    }
    if (jsonPre.error.code === "INPUT_TOO_LARGE") {
      return {
        ok: false,
        bomIgnored: jsonPre.bomIgnored,
        error: {
          stage: "input",
          code: "JSON_INPUT_TOO_LARGE",
          actualBytes: jsonPre.error.actualBytes,
          maxBytes: jsonPre.error.maxBytes,
        },
      };
    }
    return {
      ok: false,
      bomIgnored: jsonPre.bomIgnored,
      error: {
        stage: "input",
        code: "INVALID_JSON_RAW_SURROGATE",
        position: jsonPre.error.position,
      },
    };
  }

  // Check whitespace-only JSON (accounting for optional leading BOM)
  const effectiveStart = jsonPre.bomIgnored ? 1 : 0;
  let jsonHasContent = false;
  for (let i = effectiveStart; i < jsonSource.length; i += 1) {
    const cu = jsonSource.charCodeAt(i);
    if (cu !== 0x20 && cu !== 0x09 && cu !== 0x0a && cu !== 0x0d) {
      jsonHasContent = true;
      break;
    }
  }
  if (!jsonHasContent) {
    return {
      ok: false,
      bomIgnored: jsonPre.bomIgnored,
      error: { stage: "input", code: "EMPTY_JSON_INPUT" },
    };
  }

  // Stage 0b: Expression precheck
  const exprPre = precheckExpression(expression, maxExpressionLength);
  if (!exprPre.ok) {
    return {
      ok: false,
      bomIgnored: jsonPre.bomIgnored,
      error: {
        stage: "input",
        code: exprPre.code,
        expressionColumn: exprPre.expressionColumn,
        actualLength: exprPre.actualLength,
        maxLength: exprPre.maxLength,
      },
    };
  }

  const startMs = nowMs();

  // Stage 1: Strict RFC 8259 JSON parse + Normalized Path location map
  const parsedJson = parseJsonWithNormalizedPaths(
    jsonSource,
    jsonPre.bomIgnored,
  );
  if (!parsedJson.ok) {
    return {
      ok: false,
      bomIgnored: jsonPre.bomIgnored,
      error: {
        stage: "json-syntax",
        code: "JSON_SYNTAX_ERROR",
        jsonErrorCode: parsedJson.error.code,
        position: parsedJson.error.position,
      },
    };
  }

  // Stage 2: JSONPath expression parse
  const parsedExpr = parseJsonPath(expression, maxFilterNestingDepth);
  if (!parsedExpr.ok) {
    return {
      ok: false,
      bomIgnored: jsonPre.bomIgnored,
      error: parsedExpr.error,
    };
  }

  // Stage 3: Safe AST evaluation
  const evaluated = evaluateJsonPath(
    parsedExpr.ast,
    parsedJson.value,
    parsedJson.locations,
    {
      maxEvalSteps,
      maxMatchResults,
      maxRegexPatternLength,
    },
  );
  if (!evaluated.ok) {
    return {
      ok: false,
      bomIgnored: jsonPre.bomIgnored,
      error: evaluated.error,
    };
  }

  const durationMs = Math.max(0, Math.round((nowMs() - startMs) * 100) / 100);

  return {
    ok: true,
    matches: evaluated.matches,
    totalMatched: evaluated.matches.length,
    truncated: evaluated.truncated,
    maxMatchResults,
    durationMs,
    bomIgnored: jsonPre.bomIgnored,
    stepsUsed: evaluated.stepsUsed,
  };
}

/**
 * Format query match values as a JSON string for the "JSON Result" view.
 */
export function formatQueryMatchesAsJson(
  matches: readonly JsonPathMatch[],
  options: { format: JsonOutputFormat; unwrapSingle: boolean },
): string {
  const payload =
    options.unwrapSingle && matches.length === 1
      ? matches[0].value
      : matches.map((m) => m.value);

  const space =
    options.format === "indent4" ? 4 : options.format === "indent2" ? 2 : 0;
  return JSON.stringify(payload, null, space);
}
