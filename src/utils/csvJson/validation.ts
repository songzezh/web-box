/**
 * @file Shared validation, UTF-8 byte counting, BOM handling, surrogate checks,
 * and formula-injection risk detection for T-14 CSV/JSON Converter.
 */
import {
  MAX_CSV_JSON_INPUT_BYTES,
  type CsvDelimiter,
  type CsvDelimiterOption,
  type CsvJsonError,
  type CsvJsonInputMetrics,
  type CsvLineEnding,
  type JsonIndentOption,
  type NestedJsonMode,
} from "./types.ts";

export const UTF8_BOM = "\uFEFF";

const VALID_DELIMITERS = new Set<string>([",", "\t", ";", "|"]);
const VALID_DELIMITER_OPTIONS = new Set<string>(["auto", ",", "\t", ";", "|"]);
const VALID_JSON_INDENTS = new Set<number | string>([2, 4, "minify"]);
const VALID_NESTED_MODES = new Set<string>(["flatten", "stringify"]);
const VALID_LINE_ENDINGS = new Set<string>(["lf", "crlf"]);

export function isValidDelimiter(value: unknown): value is CsvDelimiter {
  return typeof value === "string" && VALID_DELIMITERS.has(value);
}

export function isValidDelimiterOption(
  value: unknown,
): value is CsvDelimiterOption {
  return typeof value === "string" && VALID_DELIMITER_OPTIONS.has(value);
}

export function isValidJsonIndent(value: unknown): value is JsonIndentOption {
  return (
    (typeof value === "number" || typeof value === "string") &&
    VALID_JSON_INDENTS.has(value)
  );
}

export function isValidNestedMode(value: unknown): value is NestedJsonMode {
  return typeof value === "string" && VALID_NESTED_MODES.has(value);
}

export function isValidLineEnding(value: unknown): value is CsvLineEnding {
  return typeof value === "string" && VALID_LINE_ENDINGS.has(value);
}

/**
 * Compute exact UTF-8 byte length of a JS string without allocating a full Uint8Array.
 */
export function computeUtf8Bytes(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code <= 0x7f) {
      bytes += 1;
    } else if (code <= 0x7ff) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        i += 1;
      } else {
        bytes += 3;
      }
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

/**
 * Count logical lines (handling CRLF, LF, CR) and UTF-8 bytes for the status bar.
 */
export function computeCsvJsonInputMetrics(text: string): CsvJsonInputMetrics {
  if (text.length === 0) {
    return { lines: 0, bytes: 0 };
  }
  let lines = 1;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text.charCodeAt(i);
    if (ch === 13) {
      lines += 1;
      if (text.charCodeAt(i + 1) === 10) {
        i += 1;
      }
    } else if (ch === 10) {
      lines += 1;
    }
  }
  return {
    lines,
    bytes: computeUtf8Bytes(text),
  };
}

/**
 * Detect any unpaired UTF-16 surrogate in raw input with 1-based line and column.
 */
export function findInvalidRawSurrogate(
  text: string,
): { line: number; column: number } | null {
  let line = 1;
  let column = 1;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code === 13) {
      if (text.charCodeAt(i + 1) === 10) {
        i += 1;
      }
      line += 1;
      column = 1;
      continue;
    }
    if (code === 10) {
      line += 1;
      column = 1;
      continue;
    }
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        i += 1;
        column += 1;
        continue;
      }
      return { line, column };
    }
    if (code >= 0xdc00 && code <= 0xdfff) {
      return { line, column };
    }
    column += 1;
  }
  return null;
}

export interface CommonValidationOk {
  ok: true;
  text: string;
  bomStripped: boolean;
  inputBytes: number;
}

export interface CommonValidationErr {
  ok: false;
  error: CsvJsonError;
}

/**
 * Run A-013 size guard, raw surrogate guard, BOM stripping, and empty/whitespace check.
 */
export function validateCommonInput(
  raw: string,
  maxBytes: number = MAX_CSV_JSON_INPUT_BYTES,
): CommonValidationOk | CommonValidationErr {
  if (typeof raw !== "string") {
    return { ok: false, error: { code: "INVALID_OPTIONS" } };
  }
  if (!Number.isFinite(maxBytes) || maxBytes <= 0) {
    return { ok: false, error: { code: "INVALID_OPTIONS" } };
  }

  const inputBytes = computeUtf8Bytes(raw);
  if (inputBytes > maxBytes) {
    return {
      ok: false,
      error: {
        code: "INPUT_TOO_LARGE",
        maxBytes,
      },
    };
  }

  const badSurrogate = findInvalidRawSurrogate(raw);
  if (badSurrogate) {
    return {
      ok: false,
      error: {
        code: "INVALID_RAW_SURROGATE",
        line: badSurrogate.line,
        column: badSurrogate.column,
      },
    };
  }

  const bomStripped = raw.length > 0 && raw.charCodeAt(0) === 0xfeff;
  const stripped = bomStripped ? raw.slice(1) : raw;

  if (stripped.trim().length === 0) {
    return {
      ok: false,
      error: { code: "EMPTY_INPUT" },
    };
  }

  return {
    ok: true,
    text: stripped,
    bomStripped,
    inputBytes,
  };
}

/**
 * Detect potential spreadsheet formula injection prefixes (=, +, @, or non-numeric -)
 * for download advisory warnings only (SDD-T14: warn without mutating user data).
 */
const NUMERIC_NEGATIVE_RE = /^-(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;

export function cellHasFormulaRisk(cell: string): boolean {
  if (cell.length === 0) return false;
  const first = cell.charCodeAt(0);
  // '=', '+', '@'
  if (first === 61 || first === 43 || first === 64) {
    return true;
  }
  // '-' unless it is a plain negative number literal
  if (first === 45 && !NUMERIC_NEGATIVE_RE.test(cell)) {
    return true;
  }
  return false;
}

export function rowsHaveFormulaRisk(
  headers: readonly string[],
  rows: readonly (readonly string[])[],
): boolean {
  for (const h of headers) {
    if (cellHasFormulaRisk(h)) return true;
  }
  for (const row of rows) {
    for (const cell of row) {
      if (cellHasFormulaRisk(cell)) return true;
    }
  }
  return false;
}

/**
 * Prepend UTF-8 BOM for Excel compatibility when exporting CSV locally.
 */
export function buildCsvDownloadContent(
  csvText: string,
  includeBom: boolean,
): string {
  return includeBom ? `${UTF8_BOM}${csvText}` : csvText;
}

export function nowMs(): number {
  if (
    typeof performance !== "undefined" &&
    typeof performance.now === "function"
  ) {
    return performance.now();
  }
  return Date.now();
}
