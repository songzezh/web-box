/**
 * @file Type definitions, limits, and default options for T-14 CSV/JSON Converter (FEAT-T-14).
 *
 * Pure in-memory contract; error objects never embed raw user input or sensitive content.
 */

/** A-013 input byte limit (5 MiB UTF-8 bytes), aligned with T-02 / T-24 / T-34. */
export const MAX_CSV_JSON_INPUT_BYTES = 5 * 1024 * 1024;

/** Maximum logical row count allowed per conversion to prevent memory exhaustion. */
export const MAX_CSV_JSON_ROWS = 100_000;

/** Maximum number of data rows rendered in the UI table preview to prevent DOM jank. */
export const MAX_TABLE_PREVIEW_ROWS = 200;

export const CSV_JSON_LIMITS = {
  maxInputBytes: MAX_CSV_JSON_INPUT_BYTES,
  maxRows: MAX_CSV_JSON_ROWS,
  maxPreviewRows: MAX_TABLE_PREVIEW_ROWS,
} as const;

export type CsvJsonDirection = "csv-to-json" | "json-to-csv";

export type CsvDelimiter = "," | "\t" | ";" | "|";

export type CsvDelimiterOption = "auto" | CsvDelimiter;

export type JsonIndentOption = 2 | 4 | "minify";

export type NestedJsonMode = "flatten" | "stringify";

export type CsvLineEnding = "lf" | "crlf";

export interface CsvToJsonOptions {
  /** Field delimiter or "auto" detection. Default: ",". */
  delimiter?: CsvDelimiterOption;
  /** Treat the first non-empty row as column headers. Default: true. */
  hasHeader?: boolean;
  /** Infer boolean, null, and safe number types from cell strings. Default: false. */
  inferTypes?: boolean;
  /** Skip empty / blank lines (including trailing newline). Default: true. */
  skipEmptyLines?: boolean;
  /** JSON formatting indentation: 2, 4, or "minify". Default: 2. */
  jsonIndent?: JsonIndentOption;
  /** Optional A-013 UTF-8 byte ceiling override (primarily for tests). */
  maxBytes?: number;
  /** Optional max row count override (primarily for tests). */
  maxRows?: number;
  /** Optional preview row cap override. Default: MAX_TABLE_PREVIEW_ROWS. */
  maxPreviewRows?: number;
}

export interface JsonToCsvOptions {
  /** Output field delimiter. Default: ",". */
  delimiter?: CsvDelimiter;
  /** How nested objects are handled: dot-notation flatten or JSON stringify. Default: "flatten". */
  nestedMode?: NestedJsonMode;
  /** Include the header row in output (for object arrays). Default: true. */
  includeHeader?: boolean;
  /** Quote every field unconditionally. Default: false. */
  quoteAll?: boolean;
  /** Output line ending. Default: "lf". */
  lineEnding?: CsvLineEnding;
  /** Optional A-013 UTF-8 byte ceiling override (primarily for tests). */
  maxBytes?: number;
  /** Optional max row count override (primarily for tests). */
  maxRows?: number;
  /** Optional preview row cap override. Default: MAX_TABLE_PREVIEW_ROWS. */
  maxPreviewRows?: number;
}

export const DEFAULT_CSV_TO_JSON_OPTIONS: Required<
  Pick<
    CsvToJsonOptions,
    "delimiter" | "hasHeader" | "inferTypes" | "skipEmptyLines" | "jsonIndent"
  >
> = {
  delimiter: ",",
  hasHeader: true,
  inferTypes: false,
  skipEmptyLines: true,
  jsonIndent: 2,
};

export const DEFAULT_JSON_TO_CSV_OPTIONS: Required<
  Pick<
    JsonToCsvOptions,
    "delimiter" | "nestedMode" | "includeHeader" | "quoteAll" | "lineEnding"
  >
> = {
  delimiter: ",",
  nestedMode: "flatten",
  includeHeader: true,
  quoteAll: false,
  lineEnding: "lf",
};

export type CsvJsonErrorCode =
  | "EMPTY_INPUT"
  | "INPUT_TOO_LARGE"
  | "ROW_LIMIT_EXCEEDED"
  | "INVALID_RAW_SURROGATE"
  | "INVALID_OPTIONS"
  | "UNCLOSED_QUOTE"
  | "INVALID_QUOTE_CHAR"
  | "INVALID_JSON_SYNTAX"
  | "UNSUPPORTED_JSON_ROOT"
  | "EMPTY_JSON_COLLECTION"
  | "RESOURCE_EXHAUSTED";

export type CsvJsonWarningCode =
  | "BOM_STRIPPED"
  | "DUPLICATE_HEADERS_RENAMED"
  | "EMPTY_HEADERS_FILLED"
  | "INCONSISTENT_COLUMN_COUNT"
  | "SINGLE_OBJECT_WRAPPED"
  | "FORMULA_INJECTION_RISK";

export interface CsvJsonWarning {
  code: CsvJsonWarningCode;
  count?: number;
}

/**
 * Structured error without any raw user input or sensitive content.
 * `line` and `column` are 1-based when applicable.
 */
export interface CsvJsonError {
  code: CsvJsonErrorCode;
  line?: number;
  column?: number;
  maxBytes?: number;
  maxRows?: number;
}

export interface TablePreviewData {
  headers: string[];
  rows: string[][];
  totalRows: number;
  totalColumns: number;
  truncated: boolean;
}

export interface CsvJsonSuccess {
  ok: true;
  direction: CsvJsonDirection;
  output: string;
  rowCount: number;
  columnCount: number;
  detectedDelimiter: CsvDelimiter;
  bomStripped: boolean;
  durationMs: number;
  inputBytes: number;
  outputBytes: number;
  warnings: CsvJsonWarning[];
  preview: TablePreviewData;
}

export interface CsvJsonFailure {
  ok: false;
  direction: CsvJsonDirection;
  error: CsvJsonError;
}

export type CsvJsonOutcome = CsvJsonSuccess | CsvJsonFailure;

export interface CsvJsonInputMetrics {
  lines: number;
  bytes: number;
}
