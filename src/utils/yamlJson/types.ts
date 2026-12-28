/**
 * @file Core types, A-013 limits, A-016 option whitelists, error codes, and
 * warning structures for the pure-browser T-26 YAML/JSON bidirectional engine
 * (FEAT-T-26).
 *
 * T-26 YAML/JSON 互转纯函数引擎核心类型、A-013 上限、A-016 配置白名单、
 * 脱敏错误码与诊断警告结构定义。
 */
import type { JsonErrorCode, JsonPosition } from "../jsonTool/index.ts";

export type YamlJsonPosition = JsonPosition;

export type YamlJsonDirection = "yaml-to-json" | "json-to-yaml";

export type JsonIndentOption = 2 | 4 | "minify";

export type YamlIndentOption = 2 | 4;

export type YamlQuoteStrategy = "minimal" | "double";

export type YamlLineWidthOption = 0 | 80;

export type NonStringKeyPolicy = "reject" | "stringify";

export type NonFiniteNumberPolicy = "reject" | "null";

export type DuplicateKeyPolicy = "warn" | "error";

/**
 * Configurable resource & security limits aligned with A-013 and SDD-T26.
 *
 * 对齐 A-013 与 SDD-T26 的输入上限与安全防线常量。
 */
export const YAML_JSON_LIMITS = {
  /** Maximum input size in UTF-8 bytes (5 MiB default, aligned with T-02 / T-14). */
  maxInputBytes: 5 * 1024 * 1024,
  /** Maximum container nesting depth to guard against stack overflow. */
  maxNestingDepth: 128,
  /** Maximum YAML alias resolutions per conversion (anti-Billion Laughs). */
  maxAliasExpansions: 1_000,
  /** Maximum total materialized nodes during YAML AST expansion. */
  maxExpandedNodes: 100_000,
  /** Maximum warning items returned in detail before truncation (aligned with T-02). */
  maxDisplayedWarnings: 10_000,
} as const;

export interface YamlToJsonOptions {
  /** JSON output indentation: 2 spaces (default), 4 spaces, or minified single-line. */
  jsonIndent: JsonIndentOption;
  /** Whether to merge multi-document YAML (`---`) into a JSON array (default false per SDD-T26). */
  multiDocument: boolean;
  /** Handling of non-string scalar keys in YAML mappings (default "reject"). */
  nonStringKeys: NonStringKeyPolicy;
  /** Handling of YAML .nan / .inf / -.inf values (default "reject"). */
  nonFiniteNumbers: NonFiniteNumberPolicy;
  /** Handling of duplicate keys in YAML mappings (default "warn" aligned with T-02). */
  duplicateKeys: DuplicateKeyPolicy;
  /** Optional limit overrides (for testing boundary conditions). */
  maxInputBytes?: number;
  maxNestingDepth?: number;
  maxAliasExpansions?: number;
  maxExpandedNodes?: number;
  maxDisplayedWarnings?: number;
}

export interface JsonToYamlOptions {
  /** YAML output indentation: 2 spaces (default) or 4 spaces. */
  yamlIndent: YamlIndentOption;
  /** String quoting strategy: minimal (default, quotes ambiguous strings) or double. */
  quoteStrategy: YamlQuoteStrategy;
  /** Maximum line width before wrapping: 0 (no wrap, default) or 80 columns. */
  lineWidth: YamlLineWidthOption;
  /** Whether to prepend a YAML document start marker (`---`), default false. */
  documentStartMarker: boolean;
  /** Handling of duplicate keys in JSON objects (default "warn" aligned with T-02). */
  duplicateKeys: DuplicateKeyPolicy;
  /** Optional limit overrides (for testing boundary conditions). */
  maxInputBytes?: number;
  maxNestingDepth?: number;
  maxDisplayedWarnings?: number;
}

export const DEFAULT_YAML_TO_JSON_OPTIONS: Readonly<
  Omit<
    YamlToJsonOptions,
    | "maxInputBytes"
    | "maxNestingDepth"
    | "maxAliasExpansions"
    | "maxExpandedNodes"
    | "maxDisplayedWarnings"
  >
> = {
  jsonIndent: 2,
  multiDocument: false,
  nonStringKeys: "reject",
  nonFiniteNumbers: "reject",
  duplicateKeys: "warn",
};

export const DEFAULT_JSON_TO_YAML_OPTIONS: Readonly<
  Omit<
    JsonToYamlOptions,
    "maxInputBytes" | "maxNestingDepth" | "maxDisplayedWarnings"
  >
> = {
  yamlIndent: 2,
  quoteStrategy: "minimal",
  lineWidth: 0,
  documentStartMarker: false,
  duplicateKeys: "warn",
};

export type YamlJsonErrorCode =
  | "INVALID_OPTIONS"
  | "INPUT_TOO_LARGE"
  | "EMPTY_INPUT"
  | "NO_DATA_CONTENT"
  | "INVALID_RAW_SURROGATE"
  | "YAML_SYNTAX_ERROR"
  | "JSON_SYNTAX_ERROR"
  | "DANGEROUS_TAG_NOT_ALLOWED"
  | "UNSUPPORTED_TAG"
  | "CIRCULAR_ALIAS"
  | "ALIAS_EXPANSION_LIMIT"
  | "MAX_DEPTH_EXCEEDED"
  | "MULTI_DOCUMENT_NOT_ALLOWED"
  | "NON_STRING_KEY_NOT_ALLOWED"
  | "COMPLEX_KEY_NOT_ALLOWED"
  | "NON_FINITE_NUMBER_NOT_ALLOWED"
  | "DUPLICATE_KEY_ERROR"
  | "RESOURCE_EXHAUSTED";

/**
 * Sanitized error object. Never embeds raw user input values or snippets.
 */
export interface YamlJsonError {
  code: YamlJsonErrorCode;
  position?: YamlJsonPosition;
  /** First occurrence position when code === "DUPLICATE_KEY_ERROR". */
  firstPosition?: YamlJsonPosition;
  /** Underlying RFC 8259 error code from T-02 when code === "JSON_SYNTAX_ERROR". */
  jsonErrorCode?: JsonErrorCode;
  /** Present for INPUT_TOO_LARGE. */
  actualBytes?: number;
  maxBytes?: number;
  /** Present for depth/alias/document limits. */
  limit?: number;
  /** Present for MULTI_DOCUMENT_NOT_ALLOWED. */
  documentCount?: number;
}

export interface YamlDuplicateKeyWarning {
  kind: "duplicate-key";
  firstPosition: YamlJsonPosition;
  duplicatePosition: YamlJsonPosition;
  occurrence: number;
}

export interface YamlCommentsRemovedWarning {
  kind: "comments-removed";
  count: number;
}

export interface YamlNonStringKeyWarning {
  kind: "non-string-key-stringified";
  position: YamlJsonPosition;
}

export interface YamlNonFiniteNumberWarning {
  kind: "non-finite-number-converted";
  position: YamlJsonPosition;
}

export interface YamlUnpairedSurrogateWarning {
  kind: "unpaired-surrogate-escape";
  position: YamlJsonPosition;
}

export interface YamlMultiDocumentMergedWarning {
  kind: "multi-document-merged";
  count: number;
}

export type YamlJsonWarning =
  | YamlDuplicateKeyWarning
  | YamlCommentsRemovedWarning
  | YamlNonStringKeyWarning
  | YamlNonFiniteNumberWarning
  | YamlUnpairedSurrogateWarning
  | YamlMultiDocumentMergedWarning;

export interface YamlJsonWarningsSummary {
  items: YamlJsonWarning[];
  total: number;
  truncated: boolean;
  commentsRemoved: number;
  duplicateKeysTotal: number;
}

export interface YamlJsonMetrics {
  inputBytes: number;
  outputBytes: number;
  inputLines: number;
  outputLines: number;
  documentCount: number;
}

export interface YamlJsonSuccessResult {
  ok: true;
  direction: YamlJsonDirection;
  /** Transformed text, always LF newlines and never contains a leading BOM. */
  output: string;
  bomIgnored: boolean;
  warnings: YamlJsonWarningsSummary;
  metrics: YamlJsonMetrics;
}

export interface YamlJsonFailureResult {
  ok: false;
  direction: YamlJsonDirection;
  bomIgnored: boolean;
  error: YamlJsonError;
}

export type YamlJsonOutcome = YamlJsonSuccessResult | YamlJsonFailureResult;
