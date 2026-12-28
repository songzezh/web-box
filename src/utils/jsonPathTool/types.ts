/**
 * @file Core types, error codes, and configurable A-013/A-016 limits for the
 * zero-dependency CSP-safe JSONPath query engine (T-29 / FEAT-T-29).
 *
 * 自研零依赖、无 eval 的安全 JSONPath 查询引擎核心类型、错误码与上限配置。
 */
import type { JsonErrorCode, JsonPosition } from "../jsonTool/types.ts";

/**
 * Configurable resource and safety limits aligned with A-013 assumptions.
 *
 * 对齐 A-013 假设与安全防线的可配置上限常量。
 */
export const JSONPATH_TOOL_LIMITS = {
  /** Maximum JSON input size in UTF-8 bytes (5 MiB default). */
  maxJsonInputBytes: 5 * 1024 * 1024,
  /** Maximum JSONPath expression length in UTF-16 code units. */
  maxExpressionLength: 4096,
  /** Maximum node visits / evaluation steps per query to prevent exponential DoS. */
  maxEvalSteps: 200_000,
  /** Maximum match results returned/displayed before explicit truncation (A-013: 10,000). */
  maxMatchResults: 10_000,
  /** Maximum regex pattern length for built-in match()/search() functions. */
  maxRegexPatternLength: 256,
  /** Maximum filter expression nesting depth. */
  maxFilterNestingDepth: 32,
} as const;

export interface JsonPathQueryOptions {
  /** Optional limit overrides (primarily for testing boundary conditions). */
  maxJsonInputBytes?: number;
  maxExpressionLength?: number;
  maxEvalSteps?: number;
  maxMatchResults?: number;
  maxRegexPatternLength?: number;
  maxFilterNestingDepth?: number;
}

export interface JsonPathMatch {
  /** RFC 9535 Normalized Path, e.g. `$['store']['book'][0]['price']`. */
  path: string;
  /** Matched JSON value. */
  value: unknown;
  /** 1-based `{ line, column }` start position of the value in the original JSON text. */
  location?: JsonPosition;
}

export type JsonPathErrorStage =
  | "input"
  | "json-syntax"
  | "expression-syntax"
  | "evaluation";

export type JsonPathErrorCode =
  // Input & precheck errors
  | "INVALID_OPTIONS"
  | "EMPTY_JSON_INPUT"
  | "EMPTY_EXPRESSION"
  | "JSON_INPUT_TOO_LARGE"
  | "EXPRESSION_TOO_LONG"
  | "INVALID_JSON_RAW_SURROGATE"
  | "INVALID_EXPRESSION_RAW_SURROGATE"
  // Stage 1: JSON syntax error (details in jsonErrorCode)
  | "JSON_SYNTAX_ERROR"
  // Stage 2: JSONPath expression syntax errors
  | "EXPR_MUST_START_WITH_ROOT"
  | "EXPR_UNEXPECTED_TOKEN"
  | "EXPR_UNEXPECTED_EOF"
  | "EXPR_UNTERMINATED_STRING"
  | "EXPR_INVALID_ESCAPE"
  | "EXPR_UNCLOSED_BRACKET"
  | "EXPR_UNCLOSED_PAREN"
  | "EXPR_EMPTY_SELECTOR"
  | "EXPR_INVALID_SLICE"
  | "EXPR_INVALID_NUMBER"
  | "EXPR_INVALID_IDENTIFIER"
  | "EXPR_CURRENT_NODE_OUTSIDE_FILTER"
  | "EXPR_UNSUPPORTED_OPERATOR"
  | "EXPR_UNSUPPORTED_FUNCTION"
  | "EXPR_INVALID_FUNCTION_ARGS"
  | "EXPR_INVALID_FILTER"
  | "EXPR_FILTER_TOO_DEEP"
  // Stage 3: Evaluation & security limits
  | "EVAL_STEP_LIMIT_EXCEEDED"
  | "INVALID_REGEX_PATTERN"
  | "UNSAFE_REGEX_PATTERN";

/**
 * Structured error returned on query failure.
 * Never embeds raw user input text to prevent leaking sensitive content.
 */
export interface JsonPathError {
  stage: JsonPathErrorStage;
  code: JsonPathErrorCode;
  /** Underlying T-02 RFC 8259 error code when `stage === "json-syntax"`. */
  jsonErrorCode?: JsonErrorCode;
  /** 1-based `{ line, column }` in the JSON input when applicable. */
  position?: JsonPosition;
  /** 1-based Unicode code-point column in the JSONPath expression when applicable. */
  expressionColumn?: number;
  actualBytes?: number;
  maxBytes?: number;
  actualLength?: number;
  maxLength?: number;
  maxSteps?: number;
}

export interface JsonPathSuccessResult {
  ok: true;
  matches: JsonPathMatch[];
  /** Number of matched nodes collected (equals `matches.length`). */
  totalMatched: number;
  /** True when the result cap (`maxMatchResults`) was reached and collection stopped early. */
  truncated: boolean;
  maxMatchResults: number;
  durationMs: number;
  bomIgnored: boolean;
  stepsUsed: number;
}

export interface JsonPathFailureResult {
  ok: false;
  bomIgnored: boolean;
  error: JsonPathError;
}

export type JsonPathQueryResult = JsonPathSuccessResult | JsonPathFailureResult;

export type JsonOutputFormat = "indent2" | "indent4" | "minify";

// ============================================================================
// JSONPath AST Types (RFC 9535 core + common safe filter subset)
// ============================================================================

export interface JsonPathQueryAst {
  kind: "query";
  root: "$" | "@";
  segments: JsonPathSegment[];
}

export type JsonPathSegment =
  | {
      kind: "child";
      selectors: JsonPathSelector[];
    }
  | {
      kind: "descendant";
      selectors: JsonPathSelector[];
    };

export type JsonPathSelector =
  | { kind: "name"; name: string }
  | { kind: "wildcard" }
  | { kind: "index"; index: number }
  | { kind: "slice"; start?: number; end?: number; step?: number }
  | { kind: "filter"; expr: FilterExpr };

export type FilterComparisonOp = "==" | "!=" | "<" | "<=" | ">" | ">=";

export type FilterFunctionName = "length" | "count" | "match" | "search";

export type FilterExpr =
  | { kind: "or"; left: FilterExpr; right: FilterExpr }
  | { kind: "and"; left: FilterExpr; right: FilterExpr }
  | { kind: "not"; operand: FilterExpr }
  | {
      kind: "comparison";
      op: FilterComparisonOp;
      left: FilterValueExpr;
      right: FilterValueExpr;
    }
  | { kind: "test-query"; query: JsonPathQueryAst }
  | { kind: "test-function"; fn: FilterFunctionCall };

export type FilterValueExpr =
  | { kind: "literal"; value: string | number | boolean | null }
  | { kind: "query"; query: JsonPathQueryAst }
  | { kind: "function"; fn: FilterFunctionCall };

export interface FilterFunctionCall {
  name: FilterFunctionName;
  args: FilterValueExpr[];
  column: number;
}
