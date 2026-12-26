/**
 * @file Core types, A-013 safety limits, and error contracts for T-13 Text Diff (FEAT-T-13).
 *
 * Pure in-memory contracts with zero browser storage or network dependencies.
 */

/** A-013 initial safety limit: maximum UTF-8 bytes per input side (2 MiB). */
export const MAX_DIFF_INPUT_BYTES = 2 * 1024 * 1024;

/** A-013 initial safety limit: maximum combined UTF-8 bytes across both sides (4 MiB). */
export const MAX_DIFF_TOTAL_BYTES = 4 * 1024 * 1024;

/** A-013 initial safety limit: maximum physical lines per input side. */
export const MAX_DIFF_LINES = 10_000;

/** Maximum Myers edit distance before graceful limit rejection to prevent memory spikes. */
export const MAX_DIFF_EDIT_DISTANCE = 12_000;

/** Maximum token count per line for fine-grained inline diff highlighting. */
export const MAX_INLINE_TOKENS = 400;

export const DIFF_TOOL_LIMITS = {
  maxInputBytes: MAX_DIFF_INPUT_BYTES,
  maxTotalBytes: MAX_DIFF_TOTAL_BYTES,
  maxLines: MAX_DIFF_LINES,
  maxEditDistance: MAX_DIFF_EDIT_DISTANCE,
  maxInlineTokens: MAX_INLINE_TOKENS,
} as const;

export interface DiffOptions {
  /** Trim leading/trailing whitespace and collapse consecutive spaces/tabs when comparing. */
  ignoreWhitespace: boolean;
  /** Perform case-insensitive line and inline comparison. */
  ignoreCase: boolean;
  /** Ignore empty lines (or whitespace-only lines when combined with ignoreWhitespace). */
  ignoreEmptyLines: boolean;
}

export const DEFAULT_DIFF_OPTIONS: DiffOptions = {
  ignoreWhitespace: false,
  ignoreCase: false,
  ignoreEmptyLines: false,
};

export interface DiffValidationConfig {
  maxInputBytes?: number;
  maxTotalBytes?: number;
  maxLines?: number;
}

export interface DiffToolCapabilities {
  textEncoder: boolean;
}

export type DiffErrorCode =
  | "EMPTY_BOTH_INPUTS"
  | "INPUT_TOO_LARGE"
  | "TOO_MANY_LINES"
  | "INVALID_RAW_SURROGATE"
  | "INVALID_OPTIONS"
  | "DIFF_TOO_COMPLEX"
  | "CAPABILITY_UNAVAILABLE";

export type DiffInputSide = "left" | "right" | "both";

export interface DiffToolError {
  code: DiffErrorCode;
  side?: DiffInputSide;
  /** 1-based UTF-16 code unit offset for unpaired surrogate diagnostics (no raw content). */
  position?: number;
  actualBytes?: number;
  maxBytes?: number;
  actualLines?: number;
  maxLines?: number;
}

export type DiffLineType = "unchanged" | "added" | "removed";

export interface InlineSegment {
  type: DiffLineType;
  text: string;
}

export interface DiffLine {
  type: DiffLineType;
  /** Original raw line text (without line-ending characters). */
  text: string;
  /** 1-based line number in the Original (left) text, or null for added lines. */
  oldLineNumber: number | null;
  /** 1-based line number in the Modified (right) text, or null for removed lines. */
  newLineNumber: number | null;
  /** Optional fine-grained inline diff segments for paired modified lines. */
  inlineSegments?: InlineSegment[];
  /** 0-based hunk index if this line belongs to a change block, otherwise null. */
  hunkIndex: number | null;
}

export type SplitRowKind = "unchanged" | "modified" | "removed" | "added";

export interface SplitRow {
  kind: SplitRowKind;
  left: DiffLine | null;
  right: DiffLine | null;
  /** 0-based hunk index if this row belongs to a change block, otherwise null. */
  hunkIndex: number | null;
}

export interface DiffHunk {
  /** 0-based hunk index. */
  index: number;
  /** 1-based start line in Original text. */
  oldStart: number;
  /** Number of lines in Original text covered by this change hunk. */
  oldCount: number;
  /** 1-based start line in Modified text. */
  newStart: number;
  /** Number of lines in Modified text covered by this change hunk. */
  newCount: number;
  /** Start row index in `splitRows` for navigation scrolling. */
  splitStartRow: number;
  /** Start line index in `unifiedLines` for navigation scrolling. */
  unifiedStartLine: number;
  /** Change lines belonging to this hunk (removed/added). */
  lines: DiffLine[];
}

export interface DiffSummary {
  addedLines: number;
  removedLines: number;
  unchangedLines: number;
  hunkCount: number;
  isIdentical: boolean;
  leftLineCount: number;
  rightLineCount: number;
  leftUtf8Bytes: number;
  rightUtf8Bytes: number;
}

export interface DiffResult {
  unifiedLines: DiffLine[];
  splitRows: SplitRow[];
  hunks: DiffHunk[];
  summary: DiffSummary;
  options: DiffOptions;
}

export type DiffOutcome =
  | { ok: true; result: DiffResult }
  | { ok: false; error: DiffToolError };

export interface InputMetrics {
  lines: number;
  utf8Bytes: number;
}

export interface UnifiedPatchOptions {
  oldHeader?: string;
  newHeader?: string;
  contextLines?: number;
}
