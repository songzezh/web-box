/**
 * @file JSON -> CSV/TSV conversion engine for T-14 (FEAT-T-14).
 *
 * Features:
 * - Supports JSON object arrays ([{...}]), 2D arrays ([[...]]), and single plain
 *   objects (auto-wrapped as a 1-row table with warning).
 * - Rejects invalid JSON (with 1-based line/column via RFC 8259 validator) and
 *   unsupported top-level primitives / mixed collections.
 * - Dynamic header aggregation in first-seen order across heterogeneous objects.
 * - Nested structure handling: dot-notation flattening ("flatten") vs JSON string
 *   serialization ("stringify").
 * - RFC 4180 escaping (delimiter, quote, CR/LF, or quoteAll) and LF/CRLF line endings.
 * - Advisory formula-injection risk warning without mutating data (SDD-T14).
 */
import { validateJson } from "../jsonTool/index.ts";
import {
  DEFAULT_JSON_TO_CSV_OPTIONS,
  MAX_CSV_JSON_INPUT_BYTES,
  MAX_CSV_JSON_ROWS,
  MAX_TABLE_PREVIEW_ROWS,
  type CsvDelimiter,
  type CsvJsonOutcome,
  type CsvJsonWarning,
  type JsonToCsvOptions,
  type NestedJsonMode,
} from "./types.ts";
import {
  computeUtf8Bytes,
  isValidDelimiter,
  isValidLineEnding,
  isValidNestedMode,
  nowMs,
  rowsHaveFormulaRisk,
  validateCommonInput,
} from "./validation.ts";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Format a scalar or composite cell value into its CSV cell string.
 */
function formatCellValue(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return JSON.stringify(value);
}

/**
 * Flatten a plain object using dot-notation paths for nested plain objects.
 * Nested arrays are serialized as compact JSON strings.
 */
export function flattenJsonObject(
  obj: Record<string, unknown>,
  prefix = "",
  target: Record<string, string> = {},
): Record<string, string> {
  for (const key of Object.keys(obj)) {
    const value = obj[key];
    const path = prefix ? `${prefix}.${key}` : key;
    if (isPlainObject(value)) {
      const childKeys = Object.keys(value);
      if (childKeys.length === 0) {
        target[path] = "{}";
      } else {
        flattenJsonObject(value, path, target);
      }
    } else {
      target[path] = formatCellValue(value);
    }
  }
  return target;
}

/**
 * Escape a single CSV cell per RFC 4180.
 */
export function escapeCsvCell(
  cell: string,
  delimiter: CsvDelimiter,
  quoteAll: boolean,
): string {
  const needsQuotes =
    quoteAll ||
    cell.includes(delimiter) ||
    cell.includes('"') ||
    cell.includes("\n") ||
    cell.includes("\r");

  if (!needsQuotes) {
    return cell;
  }
  return `"${cell.replace(/"/g, '""')}"`;
}

function serializeCsvRow(
  cells: readonly string[],
  delimiter: CsvDelimiter,
  quoteAll: boolean,
): string {
  return cells
    .map((c) => escapeCsvCell(c, delimiter, quoteAll))
    .join(delimiter);
}

function convertObjectRows(
  objects: readonly Record<string, unknown>[],
  nestedMode: NestedJsonMode,
): { headers: string[]; rows: string[][] } {
  const headerSet = new Set<string>();
  const headers: string[] = [];
  const flattenedRows: Record<string, string>[] = [];

  for (const obj of objects) {
    let record: Record<string, string>;
    if (nestedMode === "flatten") {
      record = flattenJsonObject(obj);
    } else {
      record = {};
      for (const key of Object.keys(obj)) {
        record[key] = formatCellValue(obj[key]);
      }
    }
    for (const key of Object.keys(record)) {
      if (!headerSet.has(key)) {
        headerSet.add(key);
        headers.push(key);
      }
    }
    flattenedRows.push(record);
  }

  const rows: string[][] = flattenedRows.map((record) =>
    headers.map((h) =>
      Object.prototype.hasOwnProperty.call(record, h) ? record[h] : "",
    ),
  );

  return { headers, rows };
}

/**
 * Convert JSON text into RFC 4180 CSV/TSV text.
 */
export function convertJsonToCsv(
  rawInput: string,
  options: JsonToCsvOptions = {},
): CsvJsonOutcome {
  const start = nowMs();

  const delimiter = options.delimiter ?? DEFAULT_JSON_TO_CSV_OPTIONS.delimiter;
  const nestedMode =
    options.nestedMode ?? DEFAULT_JSON_TO_CSV_OPTIONS.nestedMode;
  const includeHeader =
    options.includeHeader ?? DEFAULT_JSON_TO_CSV_OPTIONS.includeHeader;
  const quoteAll = options.quoteAll ?? DEFAULT_JSON_TO_CSV_OPTIONS.quoteAll;
  const lineEnding =
    options.lineEnding ?? DEFAULT_JSON_TO_CSV_OPTIONS.lineEnding;
  const maxBytes = options.maxBytes ?? MAX_CSV_JSON_INPUT_BYTES;
  const maxRows = options.maxRows ?? MAX_CSV_JSON_ROWS;
  const maxPreviewRows = options.maxPreviewRows ?? MAX_TABLE_PREVIEW_ROWS;

  if (
    !isValidDelimiter(delimiter) ||
    !isValidNestedMode(nestedMode) ||
    !isValidLineEnding(lineEnding) ||
    typeof includeHeader !== "boolean" ||
    typeof quoteAll !== "boolean" ||
    !Number.isFinite(maxRows) ||
    maxRows <= 0
  ) {
    return {
      ok: false,
      direction: "json-to-csv",
      error: { code: "INVALID_OPTIONS" },
    };
  }

  const common = validateCommonInput(rawInput, maxBytes);
  if (!common.ok) {
    return {
      ok: false,
      direction: "json-to-csv",
      error: common.error,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(common.text);
  } catch {
    // Use our deterministic RFC 8259 validator to locate exact 1-based line & column
    const diag = validateJson(rawInput, { maxInputBytes: maxBytes });
    const pos = !diag.ok ? diag.error.position : undefined;
    return {
      ok: false,
      direction: "json-to-csv",
      error: {
        code: "INVALID_JSON_SYNTAX",
        line: pos?.line ?? 1,
        column: pos?.column ?? (common.bomStripped ? 2 : 1),
      },
    };
  }

  try {
    const warnings: CsvJsonWarning[] = [];
    if (common.bomStripped) {
      warnings.push({ code: "BOM_STRIPPED" });
    }

    const eol = lineEnding === "crlf" ? "\r\n" : "\n";

    // Case 1: Single top-level plain object -> wrap as single row with warning
    if (isPlainObject(parsed)) {
      const keys = Object.keys(parsed);
      if (keys.length === 0) {
        return {
          ok: false,
          direction: "json-to-csv",
          error: { code: "EMPTY_JSON_COLLECTION" },
        };
      }
      warnings.push({ code: "SINGLE_OBJECT_WRAPPED" });
      const { headers, rows } = convertObjectRows([parsed], nestedMode);
      const outputLines: string[] = [];
      if (includeHeader) {
        outputLines.push(serializeCsvRow(headers, delimiter, quoteAll));
      }
      for (const row of rows) {
        outputLines.push(serializeCsvRow(row, delimiter, quoteAll));
      }
      if (rowsHaveFormulaRisk(includeHeader ? headers : [], rows)) {
        warnings.push({ code: "FORMULA_INJECTION_RISK" });
      }
      const output = outputLines.join(eol);
      return {
        ok: true,
        direction: "json-to-csv",
        output,
        rowCount: rows.length,
        columnCount: headers.length,
        detectedDelimiter: delimiter,
        bomStripped: common.bomStripped,
        durationMs: Math.max(0, Math.round((nowMs() - start) * 10) / 10),
        inputBytes: common.inputBytes,
        outputBytes: computeUtf8Bytes(output),
        warnings,
        preview: {
          headers,
          rows: rows.slice(0, maxPreviewRows),
          totalRows: rows.length,
          totalColumns: headers.length,
          truncated: rows.length > maxPreviewRows,
        },
      };
    }

    // Case 2: Must be an array
    if (!Array.isArray(parsed)) {
      return {
        ok: false,
        direction: "json-to-csv",
        error: {
          code: "UNSUPPORTED_JSON_ROOT",
          line: 1,
          column: common.bomStripped ? 2 : 1,
        },
      };
    }

    if (parsed.length === 0) {
      return {
        ok: false,
        direction: "json-to-csv",
        error: { code: "EMPTY_JSON_COLLECTION" },
      };
    }

    if (parsed.length > maxRows) {
      return {
        ok: false,
        direction: "json-to-csv",
        error: {
          code: "ROW_LIMIT_EXCEEDED",
          maxRows,
        },
      };
    }

    const allObjects = parsed.every((item) => isPlainObject(item));
    const allArrays = parsed.every((item) => Array.isArray(item));

    if (allObjects) {
      const { headers, rows } = convertObjectRows(
        parsed as Record<string, unknown>[],
        nestedMode,
      );
      if (headers.length === 0) {
        return {
          ok: false,
          direction: "json-to-csv",
          error: { code: "EMPTY_JSON_COLLECTION" },
        };
      }

      const outputLines: string[] = [];
      if (includeHeader) {
        outputLines.push(serializeCsvRow(headers, delimiter, quoteAll));
      }
      for (const row of rows) {
        outputLines.push(serializeCsvRow(row, delimiter, quoteAll));
      }
      if (rowsHaveFormulaRisk(includeHeader ? headers : [], rows)) {
        warnings.push({ code: "FORMULA_INJECTION_RISK" });
      }
      const output = outputLines.join(eol);
      return {
        ok: true,
        direction: "json-to-csv",
        output,
        rowCount: rows.length,
        columnCount: headers.length,
        detectedDelimiter: delimiter,
        bomStripped: common.bomStripped,
        durationMs: Math.max(0, Math.round((nowMs() - start) * 10) / 10),
        inputBytes: common.inputBytes,
        outputBytes: computeUtf8Bytes(output),
        warnings,
        preview: {
          headers,
          rows: rows.slice(0, maxPreviewRows),
          totalRows: rows.length,
          totalColumns: headers.length,
          truncated: rows.length > maxPreviewRows,
        },
      };
    }

    if (allArrays) {
      const matrix = (parsed as unknown[][]).map((row) =>
        row.map((cell) => formatCellValue(cell)),
      );
      let maxCols = 0;
      for (const row of matrix) {
        if (row.length > maxCols) {
          maxCols = row.length;
        }
      }
      const paddedRows = matrix.map((row) => {
        if (row.length === maxCols) return row;
        return [...row, ...Array<string>(maxCols - row.length).fill("")];
      });

      const outputLines = paddedRows.map((row) =>
        serializeCsvRow(row, delimiter, quoteAll),
      );
      if (rowsHaveFormulaRisk([], paddedRows)) {
        warnings.push({ code: "FORMULA_INJECTION_RISK" });
      }
      const output = outputLines.join(eol);

      const previewHeaders =
        includeHeader && paddedRows.length > 0
          ? paddedRows[0]
          : Array.from({ length: maxCols }, (_, i) => `column_${i + 1}`);
      const previewSourceRows =
        includeHeader && paddedRows.length > 0
          ? paddedRows.slice(1)
          : paddedRows;

      return {
        ok: true,
        direction: "json-to-csv",
        output,
        rowCount: paddedRows.length,
        columnCount: maxCols,
        detectedDelimiter: delimiter,
        bomStripped: common.bomStripped,
        durationMs: Math.max(0, Math.round((nowMs() - start) * 10) / 10),
        inputBytes: common.inputBytes,
        outputBytes: computeUtf8Bytes(output),
        warnings,
        preview: {
          headers: previewHeaders,
          rows: previewSourceRows.slice(0, maxPreviewRows),
          totalRows: previewSourceRows.length,
          totalColumns: maxCols,
          truncated: previewSourceRows.length > maxPreviewRows,
        },
      };
    }

    return {
      ok: false,
      direction: "json-to-csv",
      error: {
        code: "UNSUPPORTED_JSON_ROOT",
        line: 1,
        column: common.bomStripped ? 2 : 1,
      },
    };
  } catch {
    return {
      ok: false,
      direction: "json-to-csv",
      error: { code: "RESOURCE_EXHAUSTED" },
    };
  }
}
