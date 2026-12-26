/**
 * @file Data models, configuration options, and safety limits for T-25 Text Find & Replace (FEAT-T-25).
 * Pure TypeScript types and constants with zero external dependencies and zero side effects.
 */

export type ReplaceScope = "all" | "first";

export interface FindReplaceOptions {
  /** Whether to enable regular expression mode (default: false, literal mode per SRS-02). */
  useRegex: boolean;
  /** Whether matching is case-sensitive (default: true per SRS-02). */
  caseSensitive: boolean;
  /** Whether to restrict matches to whole words (default: false). */
  wholeWord: boolean;
  /** Regex multiline mode `m` where ^ and $ match line boundaries (default: false per SRS-02). */
  multiline: boolean;
  /** Regex dotAll mode `s` where `.` matches newlines (default: false per SRS-02). */
  dotAll: boolean;
  /** Whether replacement text interprets escape sequences (\n, \r, \t, \\) (default: false). */
  interpretEscapes: boolean;
  /** Replacement scope: replace all matches or only the first match (default: "all" per SRS-02). */
  replaceScope?: ReplaceScope;
}

export const DEFAULT_FIND_REPLACE_OPTIONS: Required<FindReplaceOptions> = {
  useRegex: false,
  caseSensitive: true,
  wholeWord: false,
  multiline: false,
  dotAll: false,
  interpretEscapes: false,
  replaceScope: "all",
};

/** A-013 initial UTF-8 byte cap per input field (source, find, replacement): 5 MiB. */
export const MAX_FIND_REPLACE_INPUT_BYTES = 5 * 1024 * 1024;

/** Hard upper bound on total match items collected per run to guard browser memory & main thread. */
export const MAX_MATCH_COUNT = 100_000;

/** Display upper bound on highlighted matches in the preview pane (SRS-02: 10,000). */
export const MAX_HIGHLIGHT_MATCHES = 10_000;

/** Default regex execution time budget in milliseconds (SDD-T25: 1s budget). */
export const DEFAULT_EXECUTION_BUDGET_MS = 1_000;

export interface FindReplaceLimits {
  maxInputBytes: number;
  maxMatchCount: number;
  maxHighlightMatches: number;
  executionBudgetMs: number;
}

export const FIND_REPLACE_LIMITS: FindReplaceLimits = {
  maxInputBytes: MAX_FIND_REPLACE_INPUT_BYTES,
  maxMatchCount: MAX_MATCH_COUNT,
  maxHighlightMatches: MAX_HIGHLIGHT_MATCHES,
  executionBudgetMs: DEFAULT_EXECUTION_BUDGET_MS,
};

export interface MatchItem {
  /** 0-based match index. */
  index: number;
  /** UTF-16 start offset in source text. */
  start: number;
  /** UTF-16 end offset in source text. */
  end: number;
  /** 1-based start line number. */
  line: number;
  /** 1-based start column number (UTF-16 offset within line + 1). */
  column: number;
  /** Matched substring from original source text. */
  matchedText: string;
  /** Replacement text generated for this match. */
  replacedText: string;
  /** Whether this match was actually replaced under the active replaceScope. */
  replaced: boolean;
}

export interface FindReplaceStats {
  /** Total number of matches found. */
  matchCount: number;
  /** Number of matches actually replaced. */
  replacedCount: number;
  /** Number of distinct source lines affected by replaced matches. */
  affectedLineCount: number;
  /** Physical line count of the input text. */
  inputLineCount: number;
  /** Physical line count of the output text. */
  outputLineCount: number;
  /** UTF-8 byte size of the input text. */
  inputByteSize: number;
  /** UTF-8 byte size of the output text. */
  outputByteSize: number;
}

export interface InputPreviewMetrics {
  lines: number;
  chars: number;
  bytes: number;
}

export type FindReplaceErrorCode =
  | "CAPABILITY_UNAVAILABLE"
  | "INVALID_OPTIONS"
  | "INVALID_RAW_SURROGATE"
  | "INPUT_TOO_LARGE"
  | "INVALID_REGEX"
  | "TOO_MANY_MATCHES"
  | "EXECUTION_TIMEOUT";

export type FindReplaceErrorField =
  | "source"
  | "find"
  | "replacement"
  | "options";

export interface FindReplaceError {
  code: FindReplaceErrorCode;
  field?: FindReplaceErrorField;
  /** Safe 1-based UTF-16 offset when applicable (never includes raw user text). */
  position?: number;
  /** Configured byte limit when code is INPUT_TOO_LARGE. */
  maxBytes?: number;
  /** Actual byte size when code is INPUT_TOO_LARGE. */
  actualBytes?: number;
  /** Configured match limit when code is TOO_MANY_MATCHES. */
  maxMatches?: number;
  /** Safe sanitized regex syntax error hint (never includes source text). */
  regexHint?: string;
}

export type FindReplaceStatus =
  | "idle"
  | "empty-find"
  | "empty-source"
  | "ready";

export interface FindReplaceSuccess {
  ok: true;
  status: FindReplaceStatus;
  output: string;
  matches: MatchItem[];
  highlightTruncated: boolean;
  stats: FindReplaceStats;
}

export interface FindReplaceFailure {
  ok: false;
  error: FindReplaceError;
}

export type FindReplaceOutcome = FindReplaceSuccess | FindReplaceFailure;

export interface FindReplaceCapabilities {
  textEncoder: boolean;
}
