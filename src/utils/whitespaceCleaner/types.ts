/**
 * @file Domain types, option whitelists, defaults, and A-013 limits for
 * T-22 Whitespace & Empty Line Cleaner (FEAT-T-22).
 */

export type EmptyLineMode =
  | "keep" // Keep all empty lines
  | "remove-all" // Remove all empty lines (default)
  | "collapse"; // Collapse consecutive empty lines into a single empty line

export type LineTrimMode =
  | "none" // Do not trim leading/trailing line whitespace
  | "trim-both" // Trim both leading and trailing whitespace (default)
  | "trim-start" // Trim leading whitespace only
  | "trim-end"; // Trim trailing whitespace only

export type TabHandlingMode =
  | "keep" // Keep tabs and spaces as-is (default)
  | "tab-to-spaces" // Convert tabs to spaces
  | "spaces-to-tab"; // Convert leading indentation spaces to tabs

export type LineEndingMode = "preserve" | "lf" | "crlf";

export type TabSize = 2 | 4;

export interface WhitespaceCleanOptions {
  emptyLineMode: EmptyLineMode;
  /** Treat lines containing only spaces/tabs as empty lines (default: true). */
  treatWhitespaceOnlyAsEmpty: boolean;
  lineTrimMode: LineTrimMode;
  /** Collapse consecutive inline spaces/tabs into a single space (default: false). */
  collapseInlineSpaces: boolean;
  /** Normalize full-width (\u3000), NBSP (\u00A0), and special Unicode spaces (default: false). */
  normalizeUnicodeSpaces: boolean;
  tabHandling: TabHandlingMode;
  /** Tab width for tab/space conversion (default: 4). */
  tabSize: TabSize;
  /** Trim leading and trailing empty lines from the entire document (default: false). */
  trimDocumentEdges: boolean;
  /** Output line ending style (default: "lf"). */
  outputLineEnding: LineEndingMode;
}

export interface WhitespaceCleanLimits {
  maxBytes?: number;
  maxLines?: number;
}

export interface WhitespaceCleanStats {
  inputLineCount: number;
  outputLineCount: number;
  removedEmptyLineCount: number;
  modifiedLineCount: number;
  removedCharCount: number;
  inputByteSize: number;
  outputByteSize: number;
  hadBom: boolean;
  hadTrailingNewline: boolean;
}

export type WhitespaceCleanErrorCode =
  | "CAPABILITY_UNAVAILABLE"
  | "INVALID_OPTIONS"
  | "INVALID_RAW_SURROGATE"
  | "INPUT_TOO_LARGE"
  | "TOO_MANY_LINES";

export interface WhitespaceCleanError {
  code: WhitespaceCleanErrorCode;
  position?: number;
  maxBytes?: number;
  actualBytes?: number;
  maxLines?: number;
  actualLines?: number;
}

export interface WhitespaceToolCapabilities {
  textEncoder: boolean;
}

export type WhitespaceCleanOutcome =
  | {
      ok: true;
      output: string;
      lines: string[];
      stats: WhitespaceCleanStats;
    }
  | {
      ok: false;
      error: WhitespaceCleanError;
    };

/**
 * A-013 ordinary text input cap: 5 MiB UTF-8.
 */
export const MAX_WHITESPACE_INPUT_BYTES = 5 * 1024 * 1024;

/**
 * Maximum physical lines allowed per run to protect browser memory & main-thread latency.
 */
export const MAX_WHITESPACE_LINE_COUNT = 200_000;

export const WHITESPACE_TOOL_LIMITS = {
  maxInputBytes: MAX_WHITESPACE_INPUT_BYTES,
  maxLineCount: MAX_WHITESPACE_LINE_COUNT,
} as const;

export const EMPTY_LINE_MODES: readonly EmptyLineMode[] = [
  "remove-all",
  "collapse",
  "keep",
] as const;

export const LINE_TRIM_MODES: readonly LineTrimMode[] = [
  "trim-both",
  "trim-start",
  "trim-end",
  "none",
] as const;

export const TAB_HANDLING_MODES: readonly TabHandlingMode[] = [
  "keep",
  "tab-to-spaces",
  "spaces-to-tab",
] as const;

export const TAB_SIZES: readonly TabSize[] = [2, 4] as const;

export const LINE_ENDING_MODES: readonly LineEndingMode[] = [
  "lf",
  "crlf",
  "preserve",
] as const;

export const DEFAULT_WHITESPACE_CLEAN_OPTIONS: Readonly<WhitespaceCleanOptions> =
  {
    emptyLineMode: "remove-all",
    treatWhitespaceOnlyAsEmpty: true,
    lineTrimMode: "trim-both",
    collapseInlineSpaces: false,
    normalizeUnicodeSpaces: false,
    tabHandling: "keep",
    tabSize: 4,
    trimDocumentEdges: false,
    outputLineEnding: "lf",
  };
