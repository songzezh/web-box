/**
 * @file Type definitions, safety limits, and validation helpers for T-24
 * Markdown Table / TOC Generator (FEAT-T-24).
 *
 * Pure in-memory, zero persistence, zero external requests.
 */

export type TableAlignment = "none" | "left" | "center" | "right";

export type TableFormatMode = "aligned" | "compact";

export type DelimiterOption = "auto" | "tab" | "comma" | "semicolon";

export type TocListStyle = "-" | "*" | "1.";

export type TocIndentSize = 2 | 4;

export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

export interface TableModel {
  headers: string[];
  alignments: TableAlignment[];
  rows: string[][];
}

export interface TableGenerateOptions {
  format?: TableFormatMode;
  escapeNewlines?: boolean;
}

export interface DelimitedParseOptions {
  delimiter?: DelimiterOption;
  maxBytes?: number;
  maxRows?: number;
  maxCols?: number;
}

export interface MarkdownTableParseOptions {
  maxBytes?: number;
  maxRows?: number;
  maxCols?: number;
}

export interface TocHeading {
  level: HeadingLevel;
  text: string;
  rawText: string;
  slug: string;
  line: number;
}

export interface TocGenerateOptions {
  minLevel?: HeadingLevel;
  maxLevel?: HeadingLevel;
  listStyle?: TocListStyle;
  indentSize?: TocIndentSize;
  includeLinks?: boolean;
  maxBytes?: number;
}

export type MarkdownTableTocErrorCode =
  | "INVALID_INPUT"
  | "EMPTY_INPUT"
  | "INPUT_TOO_LARGE"
  | "UNPAIRED_SURROGATE"
  | "INVALID_TABLE_FORMAT"
  | "TABLE_DIMENSION_LIMIT"
  | "INVALID_HEADING_RANGE";

export interface MarkdownTableTocError {
  code: MarkdownTableTocErrorCode;
  maxBytes?: number;
  actualBytes?: number;
  maxRows?: number;
  maxCols?: number;
  position?: number;
}

export interface TableParseSuccess {
  ok: true;
  model: TableModel;
  detectedDelimiter?: "tab" | "comma" | "semicolon";
  warnings: string[];
}

export interface TableParseFailure {
  ok: false;
  error: MarkdownTableTocError;
}

export type TableParseOutcome = TableParseSuccess | TableParseFailure;

export interface TocGenerateSuccess {
  ok: true;
  markdown: string;
  headings: TocHeading[];
  allHeadingCount: number;
  anchors: string[];
  lineCount: number;
  warnings: string[];
}

export interface TocGenerateFailure {
  ok: false;
  error: MarkdownTableTocError;
}

export type TocGenerateOutcome = TocGenerateSuccess | TocGenerateFailure;

/**
 * A-013 safety caps for pure local browser-memory execution.
 */
export const MAX_MARKDOWN_TABLE_TOC_BYTES = 5 * 1024 * 1024; // 5 MiB
export const MAX_TABLE_ROWS = 500;
export const MAX_TABLE_COLS = 100;

export const MARKDOWN_TABLE_TOC_LIMITS = {
  maxInputBytes: MAX_MARKDOWN_TABLE_TOC_BYTES,
  maxRows: MAX_TABLE_ROWS,
  maxCols: MAX_TABLE_COLS,
} as const;

const utf8Encoder = new TextEncoder();

export function getUtf8ByteLength(text: string): number {
  return utf8Encoder.encode(text).byteLength;
}

/**
 * Find the 0-based index of the first unpaired UTF-16 surrogate, or -1 if valid.
 */
export function findUnpairedSurrogateIndex(text: string): number {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      if (i + 1 >= text.length) return i;
      const next = text.charCodeAt(i + 1);
      if (next < 0xdc00 || next > 0xdfff) return i;
      i++;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return i;
    }
  }
  return -1;
}

/**
 * Validate string input against type, unpaired UTF-16 surrogates, and UTF-8 byte cap.
 */
export function validateTextInput(
  input: unknown,
  maxBytes: number = MAX_MARKDOWN_TABLE_TOC_BYTES,
):
  | { ok: true; text: string; bytes: number }
  | { ok: false; error: MarkdownTableTocError } {
  if (typeof input !== "string") {
    return { ok: false, error: { code: "INVALID_INPUT" } };
  }
  const unpaired = findUnpairedSurrogateIndex(input);
  if (unpaired !== -1) {
    return {
      ok: false,
      error: { code: "UNPAIRED_SURROGATE", position: unpaired + 1 },
    };
  }
  const bytes = getUtf8ByteLength(input);
  if (bytes > maxBytes) {
    return {
      ok: false,
      error: {
        code: "INPUT_TOO_LARGE",
        maxBytes,
        actualBytes: bytes,
      },
    };
  }
  return { ok: true, text: input, bytes };
}

/**
 * Count physical lines (CRLF, LF, CR normalized; trailing newline does not add an extra line).
 */
export function countPhysicalLines(text: string): number {
  if (text.length === 0) return 0;
  const normalized = text.replace(/\r\n?/g, "\n");
  const trimmed = normalized.endsWith("\n")
    ? normalized.slice(0, -1)
    : normalized;
  if (trimmed.length === 0) return normalized.length;
  let lines = 1;
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed.charCodeAt(i) === 10) lines++;
  }
  return lines;
}
