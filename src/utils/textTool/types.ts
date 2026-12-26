/**
 * @file Core domain types, A-013 limits, and error contracts for T-01 Text Statistics
 * & Case Converter (FEAT-T-01).
 * Purely in-memory, zero persistence, zero logging of user input/output.
 */

export type BasicCaseMode = "upper" | "lower" | "title" | "sentence" | "toggle";

export type NamingCaseMode =
  | "camel"
  | "pascal"
  | "snake"
  | "screaming-snake"
  | "kebab";

export type TextCaseMode = BasicCaseMode | NamingCaseMode;

export type TextCaseGroup = "basic" | "naming";

export interface TextCaseModeDescriptor {
  id: TextCaseMode;
  group: TextCaseGroup;
  preview: string;
}

export const TEXT_CASE_MODES: readonly TextCaseModeDescriptor[] = [
  { id: "upper", group: "basic", preview: "UPPERCASE" },
  { id: "lower", group: "basic", preview: "lowercase" },
  { id: "title", group: "basic", preview: "Title Case" },
  { id: "sentence", group: "basic", preview: "Sentence case" },
  { id: "toggle", group: "basic", preview: "tOGGLE cASE" },
  { id: "camel", group: "naming", preview: "camelCase" },
  { id: "pascal", group: "naming", preview: "PascalCase" },
  { id: "snake", group: "naming", preview: "snake_case" },
  { id: "screaming-snake", group: "naming", preview: "SCREAMING_SNAKE_CASE" },
  { id: "kebab", group: "naming", preview: "kebab-case" },
] as const;

export const DEFAULT_TEXT_CASE_MODE: TextCaseMode = "upper";

export type TextToolErrorCode =
  | "CAPABILITY_UNAVAILABLE"
  | "INVALID_OPTIONS"
  | "EMPTY_INPUT"
  | "INPUT_TOO_LARGE"
  | "INVALID_RAW_SURROGATE";

/**
 * A-013 assumption limit (subject to target-device verification).
 */
export const MAX_TEXT_INPUT_BYTES = 5 * 1024 * 1024; // 5 MiB UTF-8 text input

export const TEXT_TOOL_LIMITS = {
  maxInputBytes: MAX_TEXT_INPUT_BYTES,
} as const;

export interface TextToolCapabilities {
  textEncoder: boolean;
  graphemeSegmenter: boolean;
}

export interface TextToolOptions {
  maxBytes?: number;
}

export interface TextToolError {
  code: TextToolErrorCode;
  /** 1-based UTF-16 code-unit position when safely locatable (never embeds user input). */
  position?: number;
  /** Safe numeric byte limit for INPUT_TOO_LARGE. */
  maxBytes?: number;
  /** Safe detected byte count for INPUT_TOO_LARGE. */
  actualBytes?: number;
}

export interface TextStats {
  /** Unicode code points including whitespace (surrogate pairs count as 1). */
  charsWithSpaces: number;
  /** Unicode code points excluding whitespace. */
  charsWithoutSpaces: number;
  /** Visual extended grapheme clusters (Intl.Segmenter when available; falls back to code points). */
  graphemes: number;
  /** UTF-8 encoded byte length (no BOM, no Unicode normalization). */
  utf8Bytes: number;
  /** CJK characters (Han, Hiragana, Katakana, Hangul). */
  cjkChars: number;
  /** Non-CJK alphanumeric words (English/Latin/numeric tokens). */
  englishWords: number;
  /** Combined word count: cjkChars + englishWords. */
  totalWords: number;
  /** Physical lines (CRLF/LF/CR normalized, trailing newline does not add an extra line). */
  totalLines: number;
  /** Lines containing at least one non-whitespace character. */
  nonEmptyLines: number;
  /** Contiguous blocks of non-empty lines. */
  paragraphs: number;
  /** Estimated reading time in seconds (mixed CJK 300/min + Latin 200/min). */
  readingTimeSeconds: number;
}

export interface TextStatsSuccess {
  ok: true;
  stats: TextStats;
}

export interface TextCaseSuccess {
  ok: true;
  mode: TextCaseMode;
  output: string;
  inputChars: number;
  outputChars: number;
  inputBytes: number;
  outputBytes: number;
}

export interface TextToolFailure {
  ok: false;
  error: TextToolError;
}

export type TextStatsOutcome = TextStatsSuccess | TextToolFailure;
export type TextCaseOutcome = TextCaseSuccess | TextToolFailure;
