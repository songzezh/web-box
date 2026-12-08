/**
 * @file Core types, error codes, warning structures, and configurable limits
 * for the self-contained RFC 8259 JSON engine (T-02 / FEAT-T-02).
 *
 * 自研 RFC 8259 JSON 解析/校验/格式化引擎核心类型、错误码、警告结构与上限配置。
 */

/** 1-based line and Unicode code-point column position in the original input. */
export interface JsonPosition {
  /** 1-based line number (CRLF, LF, and CR each count as one line break). */
  line: number;
  /** 1-based Unicode code-point column number (tab = 1, leading BOM = 1). */
  column: number;
}

export type JsonOperation = "validate" | "format" | "minify";

export type JsonIndent = 2 | 4;

/**
 * Configurable limits aligned with A-013 assumptions and SRS-03 warning display caps.
 *
 * 对齐 A-013 假设与 SRS-03 警告展示上限的配置常量。
 */
export const JSON_TOOL_LIMITS = {
  /** Maximum input size in UTF-8 bytes (5 MiB default, configurable for testing). */
  maxInputBytes: 5 * 1024 * 1024,
  /** Maximum number of duplicate-key warnings returned in detail before truncation. */
  maxDisplayedDuplicateKeyWarnings: 10_000,
  /** Maximum number of unpaired surrogate escape warnings returned in detail before truncation. */
  maxDisplayedSurrogateWarnings: 10_000,
} as const;

export type JsonErrorCode =
  | "INVALID_OPTIONS"
  | "INPUT_TOO_LARGE"
  | "EMPTY_INPUT"
  | "INVALID_RAW_SURROGATE"
  | "MISSING_JSON_VALUE"
  | "UNEXPECTED_EOF"
  | "UNEXPECTED_TOKEN"
  | "UNEXPECTED_TRAILING_CONTENT"
  | "COMMENTS_NOT_ALLOWED"
  | "SINGLE_QUOTES_NOT_ALLOWED"
  | "TRAILING_COMMA"
  | "EXPECTED_PROPERTY_KEY"
  | "EXPECTED_PROPERTY_KEY_OR_OBJECT_END"
  | "EXPECTED_COLON"
  | "EXPECTED_COMMA_OR_OBJECT_END"
  | "EXPECTED_COMMA_OR_ARRAY_END"
  | "UNTERMINATED_STRING"
  | "UNESCAPED_CONTROL_CHAR"
  | "INVALID_ESCAPE_SEQUENCE"
  | "INVALID_UNICODE_ESCAPE"
  | "INVALID_NUMBER_LEADING_ZERO"
  | "INVALID_NUMBER"
  | "INVALID_LITERAL"
  | "RESOURCE_EXHAUSTED";

/**
 * Structured error returned on validation/processing failure.
 * Never embeds raw user input text to prevent leaking sensitive content.
 */
export interface JsonError {
  code: JsonErrorCode;
  position?: JsonPosition;
  /** Present for INPUT_TOO_LARGE to inform the user without exposing input content. */
  actualBytes?: number;
  maxBytes?: number;
}

export interface DuplicateKeyWarning {
  kind: "duplicate-key";
  /** Position of the first occurrence of this key within the same object. */
  firstPosition: JsonPosition;
  /** Position of this duplicate occurrence within the same object. */
  duplicatePosition: JsonPosition;
  /** 2-based occurrence index (2 = second occurrence, 3 = third, etc.). */
  occurrence: number;
}

export interface UnpairedSurrogateWarning {
  kind: "unpaired-surrogate-escape";
  /** Position of the `\uXXXX` escape sequence in the original input. */
  position: JsonPosition;
}

export interface JsonWarningsSummary {
  duplicateKeys: DuplicateKeyWarning[];
  totalDuplicateKeys: number;
  duplicateKeysTruncated: boolean;
  unpairedSurrogates: UnpairedSurrogateWarning[];
  totalUnpairedSurrogates: number;
  unpairedSurrogatesTruncated: boolean;
}

export interface JsonProcessOptions {
  operation: JsonOperation;
  indent?: JsonIndent;
  /** Optional limit overrides (primarily for testing boundary conditions). */
  maxInputBytes?: number;
  maxDisplayedDuplicateKeyWarnings?: number;
  maxDisplayedSurrogateWarnings?: number;
}

export interface JsonSuccessResult {
  ok: true;
  valid: true;
  operation: JsonOperation;
  /** Present for format/minify; undefined for validate. Never contains a leading BOM. */
  output?: string;
  bomIgnored: boolean;
  warnings: JsonWarningsSummary;
}

export interface JsonFailureResult {
  ok: false;
  valid: false;
  operation: JsonOperation;
  bomIgnored: boolean;
  error: JsonError;
}

export type JsonProcessResult = JsonSuccessResult | JsonFailureResult;

/** Lossless AST nodes preserving raw literals and original member order. */
export type JsonAstNode =
  | JsonObjectNode
  | JsonArrayNode
  | JsonStringNode
  | JsonNumberNode
  | JsonLiteralNode;

export interface JsonObjectMember {
  /** Original raw double-quoted key literal from source (escapes preserved). */
  rawKey: string;
  value: JsonAstNode;
}

export interface JsonObjectNode {
  type: "object";
  members: JsonObjectMember[];
}

export interface JsonArrayNode {
  type: "array";
  elements: JsonAstNode[];
}

export interface JsonStringNode {
  type: "string";
  /** Original raw double-quoted string literal from source (escapes preserved). */
  raw: string;
}

export interface JsonNumberNode {
  type: "number";
  /** Original raw number literal from source (precision & format preserved). */
  raw: string;
}

export interface JsonLiteralNode {
  type: "literal";
  raw: "true" | "false" | "null";
}
