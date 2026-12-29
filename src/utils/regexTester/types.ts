/**
 * @file Shared types, A-013/A-016 candidate limits, and flag whitelists for
 * T-06 Regular Expression Tester (FEAT-T-06).
 *
 * Pure in-memory contracts; zero persistence, zero logging, zero network calls.
 */

export const MAX_PATTERN_CHARS = 4096;
export const MAX_TEST_INPUT_BYTES = 1 * 1024 * 1024; // 1 MiB
export const MAX_REPLACE_TEMPLATE_CHARS = 4096;
export const MAX_MATCH_COUNT = 5000;
export const MAX_SPLIT_PARTS = 5000;
export const WORKER_EXECUTION_TIMEOUT_MS = 1500;

export const REGEX_TESTER_LIMITS = {
  maxPatternChars: MAX_PATTERN_CHARS,
  maxTestInputBytes: MAX_TEST_INPUT_BYTES,
  maxReplaceTemplateChars: MAX_REPLACE_TEMPLATE_CHARS,
  maxMatchCount: MAX_MATCH_COUNT,
  maxSplitParts: MAX_SPLIT_PARTS,
  workerExecutionTimeoutMs: WORKER_EXECUTION_TIMEOUT_MS,
} as const;

export const REGEX_FLAGS_WHITELIST = [
  "g",
  "i",
  "m",
  "s",
  "u",
  "y",
  "d",
  "v",
] as const;

export type RegexFlag = (typeof REGEX_FLAGS_WHITELIST)[number];

export type RegexTestMode = "match" | "replace" | "split";

export interface RegexFlagsState {
  g: boolean;
  i: boolean;
  m: boolean;
  s: boolean;
  u: boolean;
  y: boolean;
  d: boolean;
  v: boolean;
}

export const DEFAULT_REGEX_FLAGS: Readonly<RegexFlagsState> = Object.freeze({
  g: true,
  i: false,
  m: true,
  s: false,
  u: false,
  y: false,
  d: false,
  v: false,
});

export interface RegexCapabilities {
  supportsD: boolean;
  supportsV: boolean;
  hasWorker: boolean;
}

export type RegexErrorCode =
  | "PATTERN_TOO_LONG"
  | "TEST_INPUT_TOO_LARGE"
  | "REPLACEMENT_TOO_LONG"
  | "INVALID_FLAGS"
  | "UNSUPPORTED_FLAG"
  | "INVALID_REGEX_SYNTAX"
  | "EXECUTION_TIMEOUT"
  | "EXECUTION_ABORTED"
  | "WORKER_UNAVAILABLE"
  | "WORKER_ERROR";

export interface RegexTestError {
  code: RegexErrorCode;
  /** Safe, sanitized technical detail (never includes raw test input). */
  detail?: string;
  limit?: number;
  actual?: number;
  flag?: string;
}

export interface RegexCaptureGroup {
  /** 1-based capturing group index. */
  groupIndex: number;
  /** Named group identifier when declared via (?<name>...). */
  name?: string;
  /** True when the group participated in the match (even if value is ""). */
  participated: boolean;
  /** Captured string value, or null when participated === false. */
  value: string | null;
  /** Optional UTF-16 start offset when `d` (hasIndices) flag is enabled. */
  start?: number;
  /** Optional UTF-16 end offset when `d` (hasIndices) flag is enabled. */
  end?: number;
}

export interface RegexMatchItem {
  /** 0-based sequential match index. */
  index: number;
  /** UTF-16 start code-unit offset in testText. */
  start: number;
  /** UTF-16 exclusive end code-unit offset in testText. */
  end: number;
  /** 1-based start line. */
  line: number;
  /** 1-based Unicode code-point start column. */
  column: number;
  /** 1-based end line. */
  endLine: number;
  /** 1-based Unicode code-point end column. */
  endColumn: number;
  /** Full matched substring (match[0]). */
  text: string;
  /** True when match[0].length === 0. */
  isZeroWidth: boolean;
  /** Ordered 1-based capturing groups. */
  groups: RegexCaptureGroup[];
  /** Named capturing groups map (null indicates non-participating group). */
  namedGroups: Record<string, string | null>;
}

export type HighlightSliceKind =
  | "plain"
  | "match-even"
  | "match-odd"
  | "zero-width-caret";

export interface HighlightSlice {
  kind: HighlightSliceKind;
  text: string;
  start: number;
  end: number;
  matchIndex?: number;
}

export interface SplitPartItem {
  index: number;
  text: string;
  length: number;
  isEmpty: boolean;
  isCapturedSeparator: boolean;
}

export interface RegexTestInput {
  pattern: string;
  flags: string | RegexFlagsState;
  testText: string;
  mode: RegexTestMode;
  replacement?: string;
  interpretEscapes?: boolean;
  limits?: Partial<typeof REGEX_TESTER_LIMITS>;
}

export interface RegexTestSuccessOutput {
  isEmptyPattern: boolean;
  mode: RegexTestMode;
  normalizedFlags: string;
  matches: RegexMatchItem[];
  slices: HighlightSlice[];
  truncated: boolean;
  zeroWidthCount: number;
  groupNames: string[];
  maxGroupIndex: number;
  replacedText?: string;
  replacementCount?: number;
  splitParts?: SplitPartItem[];
  splitTruncated?: boolean;
  elapsedMs: number;
  warnings: string[];
}

export type RegexTestResult =
  | {
      ok: true;
      output: RegexTestSuccessOutput;
    }
  | {
      ok: false;
      error: RegexTestError;
      elapsedMs: number;
    };

export type RedosRiskCode =
  | "NESTED_QUANTIFIER"
  | "OVERLAPPING_ALTERNATION"
  | "ADJACENT_UNBOUNDED_QUANTIFIER";

export interface RedosRiskWarning {
  code: RedosRiskCode;
  start: number;
  end: number;
}

export type ExplainTokenKind =
  | "anchor"
  | "char-class"
  | "shorthand"
  | "unicode-property"
  | "quantifier"
  | "group-open"
  | "group-close"
  | "assertion"
  | "backreference"
  | "alternation"
  | "escape"
  | "literal";

export interface LocalizedText {
  en: string;
  "zh-CN": string;
}

export interface RegexExplainToken {
  id: number;
  raw: string;
  kind: ExplainTokenKind;
  start: number;
  end: number;
  depth: number;
  title: LocalizedText;
  description: LocalizedText;
}

export interface RegexPreset {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  pattern: string;
  flags: Partial<RegexFlagsState>;
  sampleText: string;
  replacement?: string;
}

export type CheatsheetCategoryId =
  | "char-classes"
  | "quantifiers"
  | "anchors"
  | "groups"
  | "flags";

export interface RegexCheatsheetItem {
  id: string;
  category: CheatsheetCategoryId;
  token: string;
  insertSnippet: string;
  label: LocalizedText;
  description: LocalizedText;
}
