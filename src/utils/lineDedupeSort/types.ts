/**
 * @file Domain types, option whitelists, defaults, and A-013 limits for
 * T-21 Text Line Deduplicate & Sort (FEAT-T-21).
 */

export type SortMode =
  | "none"
  | "lex-asc"
  | "lex-desc"
  | "natural-asc"
  | "natural-desc"
  | "length-asc"
  | "length-desc"
  | "numeric-asc"
  | "numeric-desc"
  | "reverse";

export type DedupeMode =
  | "none"
  | "keep-first"
  | "keep-last"
  | "only-duplicates"
  | "only-unique";

export type LineEndingMode = "preserve-lf" | "lf" | "crlf";

export interface LineProcessOptions {
  dedupeMode: DedupeMode;
  sortMode: SortMode;
  /** Whether line comparison is case-sensitive (default: true). */
  caseSensitive: boolean;
  /**
   * Whether leading/trailing whitespace is trimmed.
   * When `trimOutput` is true (default), output lines are also trimmed;
   * when `trimOutput` is false, trimming applies only to comparison keys.
   */
  trimWhitespace: boolean;
  /** Controls whether `trimWhitespace` also trims output lines (default: true). */
  trimOutput?: boolean;
  /** Whether empty lines (and whitespace-only lines by default) are removed. */
  removeEmptyLines: boolean;
  /** When `removeEmptyLines` is true, also remove whitespace-only lines (default: true). */
  removeWhitespaceOnlyLines?: boolean;
  /** Output line ending mode (default: "preserve-lf"). */
  outputLineEnding: LineEndingMode;
}

export interface LineProcessLimits {
  maxBytes?: number;
  maxLines?: number;
}

export interface LineProcessStats {
  inputLineCount: number;
  outputLineCount: number;
  removedDuplicateCount: number;
  removedEmptyCount: number;
  uniqueCount: number;
  inputByteSize: number;
  outputByteSize: number;
  hadBom: boolean;
  hadTrailingNewline: boolean;
}

export type LineProcessErrorCode =
  | "CAPABILITY_UNAVAILABLE"
  | "INVALID_OPTIONS"
  | "INVALID_RAW_SURROGATE"
  | "INPUT_TOO_LARGE"
  | "TOO_MANY_LINES";

export interface LineProcessError {
  code: LineProcessErrorCode;
  position?: number;
  maxBytes?: number;
  actualBytes?: number;
  maxLines?: number;
  actualLines?: number;
}

export interface LineToolCapabilities {
  textEncoder: boolean;
  collator: boolean;
}

export type LineProcessOutcome =
  | {
      ok: true;
      output: string;
      lines: string[];
      stats: LineProcessStats;
    }
  | {
      ok: false;
      error: LineProcessError;
    };

/**
 * A-013 ordinary text input cap: 5 MiB UTF-8.
 */
export const MAX_LINE_INPUT_BYTES = 5 * 1024 * 1024;

/**
 * Maximum physical lines allowed per run to protect browser memory & sorting latency.
 */
export const MAX_LINE_COUNT = 200_000;

export const LINE_TOOL_LIMITS = {
  maxInputBytes: MAX_LINE_INPUT_BYTES,
  maxLineCount: MAX_LINE_COUNT,
} as const;

export const DEDUPE_MODES: readonly DedupeMode[] = [
  "none",
  "keep-first",
  "keep-last",
  "only-duplicates",
  "only-unique",
] as const;

export const SORT_MODES: readonly SortMode[] = [
  "none",
  "lex-asc",
  "lex-desc",
  "natural-asc",
  "natural-desc",
  "length-asc",
  "length-desc",
  "numeric-asc",
  "numeric-desc",
  "reverse",
] as const;

export const LINE_ENDING_MODES: readonly LineEndingMode[] = [
  "preserve-lf",
  "lf",
  "crlf",
] as const;

export const DEFAULT_LINE_PROCESS_OPTIONS: Readonly<LineProcessOptions> = {
  dedupeMode: "keep-first",
  sortMode: "none",
  caseSensitive: true,
  trimWhitespace: false,
  trimOutput: true,
  removeEmptyLines: false,
  removeWhitespaceOnlyLines: true,
  outputLineEnding: "preserve-lf",
};
