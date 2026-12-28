/**
 * @file Core types, A-013 configurable limits, A-016 candidate whitelist,
 * error codes, and self-contained result contracts for T-32 NDJSON Converter
 * (FEAT-T-32).
 *
 * T-32 NDJSON 转换纯函数引擎的核心类型、A-013 上限常量、A-016 候选白名单与结果契约。
 */
import type {
  DuplicateKeyWarning,
  JsonErrorCode,
  JsonPosition,
  UnpairedSurrogateWarning,
} from "../jsonTool/index.ts";

export type NdjsonPosition = JsonPosition;

export type NdjsonOperation =
  | "ndjson-to-json"
  | "json-to-ndjson"
  | "normalize-ndjson";

export type NdjsonJsonIndent = 2 | 4 | "minify";

export type NdjsonBlankLinePolicy = "ignore" | "error";

export type NdjsonDownloadExt = "ndjson" | "jsonl";

export type NdjsonTopLevelKind =
  | "object"
  | "array"
  | "string"
  | "number"
  | "boolean"
  | "null";

/**
 * Configurable resource limits aligned with A-013 assumptions (candidate values,
 * pending target-device verification and formal freeze under Q-03).
 */
export const NDJSON_TOOL_LIMITS = {
  /** Maximum input size in UTF-8 bytes (5 MiB default). */
  maxInputBytes: 5 * 1024 * 1024,
  /** Maximum number of NDJSON lines / JSON array records processed in one run. */
  maxRecords: 100_000,
  /** Maximum container nesting depth per record or JSON array document. */
  maxNestingDepth: 128,
  /** Maximum detailed errors or warnings collected per category before truncation. */
  maxDiagnostics: 10_000,
  /** Input length threshold (in UTF-16 code units) for offloading to Web Worker. */
  workerThresholdBytes: 256 * 1024,
  /** Output byte threshold above which UI switches to lightweight plain-text mode. */
  largeOutputBytes: 500 * 1024,
  /** Output line threshold above which UI switches to lightweight plain-text mode. */
  largeOutputLines: 10_000,
} as const;

/**
 * Explicit, testable A-016 candidate whitelist for T-32 options and defaults.
 * Remains candidate (B-class) until Q-03 / Q-06 formal freeze.
 */
export const NDJSON_CANDIDATE_WHITELIST = {
  operations: [
    "ndjson-to-json",
    "json-to-ndjson",
    "normalize-ndjson",
  ] as readonly NdjsonOperation[],
  jsonIndents: [2, 4, "minify"] as readonly NdjsonJsonIndent[],
  blankLinePolicies: ["ignore", "error"] as readonly NdjsonBlankLinePolicy[],
  downloadExtensions: ["ndjson", "jsonl"] as readonly NdjsonDownloadExt[],
  defaultOperation: "ndjson-to-json" as NdjsonOperation,
  defaultJsonIndent: 2 as NdjsonJsonIndent,
  defaultBlankLinePolicy: "ignore" as NdjsonBlankLinePolicy,
  defaultTrailingNewline: true,
  defaultDownloadExt: "ndjson" as NdjsonDownloadExt,
} as const;

export type NdjsonErrorCode =
  | "INVALID_OPTIONS"
  | "INPUT_TOO_LARGE"
  | "EMPTY_INPUT"
  | "NO_RECORDS"
  | "INVALID_RAW_SURROGATE"
  | "TOO_MANY_RECORDS"
  | "MAX_NESTING_DEPTH_EXCEEDED"
  | "TOP_LEVEL_NOT_ARRAY"
  | "NDJSON_LINE_ERRORS"
  | "JSON_SYNTAX_ERROR"
  | "RESOURCE_EXHAUSTED";

export interface NdjsonLineError {
  kind: "syntax" | "blank-line" | "nesting-depth";
  /** 1-based global line number in the full input. */
  line: number;
  /** 1-based global Unicode code-point column in the full input. */
  column: number;
  /** Present when `kind === "syntax"`, reusing T-02 RFC 8259 error codes. */
  jsonErrorCode?: JsonErrorCode;
  /** Present when `kind === "nesting-depth"`. */
  maxDepth?: number;
}

/**
 * Structured error returned on validation/conversion failure.
 * NEVER embeds raw user input text or sensitive value fragments.
 */
export interface NdjsonError {
  code: NdjsonErrorCode;
  /** Primary 1-based global position (for first line error, JSON error, or surrogate). */
  position?: NdjsonPosition;
  /** Present for JSON_SYNTAX_ERROR in json-to-ndjson mode. */
  jsonErrorCode?: JsonErrorCode;
  /**
   * Lower bound of UTF-8 byte length when rejected on fast-path or early abort.
   * Never misrepresents UTF-16 length as exact UTF-8 byte count.
   */
  minBytes?: number;
  /** Exact UTF-8 byte length when fully measured before rejection. */
  actualBytes?: number;
  maxBytes?: number;
  actualRecords?: number;
  maxRecords?: number;
  maxDepth?: number;
  /** Present for TOP_LEVEL_NOT_ARRAY in json-to-ndjson mode. */
  actualTopLevelType?: Exclude<NdjsonTopLevelKind, "array">;
  /** Aggregated line errors for NDJSON_LINE_ERRORS (capped at maxDiagnostics). */
  lineErrors?: NdjsonLineError[];
  totalLineErrors?: number;
  lineErrorsTruncated?: boolean;
}

export interface NdjsonWarningsSummary {
  duplicateKeys: DuplicateKeyWarning[];
  totalDuplicateKeys: number;
  duplicateKeysTruncated: boolean;
  unpairedSurrogates: UnpairedSurrogateWarning[];
  totalUnpairedSurrogates: number;
  unpairedSurrogatesTruncated: boolean;
}

export interface NdjsonTopLevelTypeCounts {
  object: number;
  array: number;
  string: number;
  number: number;
  boolean: number;
  null: number;
}

export interface NdjsonProcessOptions {
  operation: NdjsonOperation;
  indent?: NdjsonJsonIndent;
  blankLinePolicy?: NdjsonBlankLinePolicy;
  trailingNewline?: boolean;
  /** Optional A-013 limit overrides (primarily for boundary testing). */
  maxInputBytes?: number;
  maxRecords?: number;
  maxNestingDepth?: number;
  maxDiagnostics?: number;
}

export interface NdjsonSuccessResult {
  ok: true;
  operation: NdjsonOperation;
  /** Converted output string (always LF line endings, never contains leading BOM). */
  output: string;
  recordCount: number;
  ignoredEmptyLines: number;
  indent: NdjsonJsonIndent;
  blankLinePolicy: NdjsonBlankLinePolicy;
  trailingNewline: boolean;
  inputBytes: number;
  outputBytes: number;
  durationMs: number;
  topLevelTypeCounts: NdjsonTopLevelTypeCounts;
  hasLeadingBom: boolean;
  warnings: NdjsonWarningsSummary;
  warningsTruncated: boolean;
}

export interface NdjsonFailureResult {
  ok: false;
  operation: NdjsonOperation;
  hasLeadingBom: boolean;
  inputBytes?: number;
  durationMs: number;
  error: NdjsonError;
}

export type NdjsonProcessResult = NdjsonSuccessResult | NdjsonFailureResult;
