/**
 * @file Strict RFC 4180 CSV/TSV -> JSON conversion engine for T-14 (FEAT-T-14).
 *
 * Features:
 * - Finite state machine supporting quoted fields, escaped quotes (""), embedded
 *   delimiters, and multiline CRLF/LF/CR fields.
 * - Precise 1-based line/column error reporting (zero raw user input in errors).
 * - Multi-delimiter support (comma, tab, semicolon, pipe) + auto-detection.
 * - Header mode (object array with duplicate-header dedup & empty-header fill)
 *   vs headerless mode (2D array).
 * - Optional type inference (boolean, null, safe numbers; preserves leading zeros
 *   and unsafe large integers).
 * - A-013 byte & row limits and capped table preview generation.
 */
import {
  DEFAULT_CSV_TO_JSON_OPTIONS,
  MAX_CSV_JSON_INPUT_BYTES,
  MAX_CSV_JSON_ROWS,
  MAX_TABLE_PREVIEW_ROWS,
  type CsvDelimiter,
  type CsvJsonError,
  type CsvJsonOutcome,
  type CsvJsonWarning,
  type CsvToJsonOptions,
  type TablePreviewData,
} from "./types.ts";
import {
  computeUtf8Bytes,
  isValidDelimiterOption,
  isValidJsonIndent,
  nowMs,
  validateCommonInput,
} from "./validation.ts";

const CANDIDATE_DELIMITERS: readonly CsvDelimiter[] = [",", "\t", ";", "|"];
const STANDARD_NUMBER_RE = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;

/**
 * Auto-detect delimiter by scanning up to the first 10 logical lines
 * while respecting RFC 4180 double-quoted segments.
 */
export function detectCsvDelimiter(text: string): CsvDelimiter {
  const sampleLines: string[] = [];
  let inQuotes = false;
  let lineStart = 0;

  for (let i = 0; i < text.length && sampleLines.length < 10; i += 1) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes && (ch === "\n" || ch === "\r")) {
      const slice = text.slice(lineStart, i);
      if (slice.trim().length > 0) {
        sampleLines.push(slice);
      }
      if (ch === "\r" && text[i + 1] === "\n") {
        i += 1;
      }
      lineStart = i + 1;
    }
  }
  if (sampleLines.length < 10 && lineStart < text.length) {
    const tail = text.slice(lineStart);
    if (tail.trim().length > 0) {
      sampleLines.push(tail);
    }
  }

  if (sampleLines.length === 0) {
    return ",";
  }

  let bestDelimiter: CsvDelimiter = ",";
  let bestScore = -1;

  for (const delim of CANDIDATE_DELIMITERS) {
    const counts: number[] = [];
    for (const line of sampleLines) {
      let count = 0;
      let quoted = false;
      for (let i = 0; i < line.length; i += 1) {
        const ch = line[i];
        if (ch === '"') {
          if (quoted && line[i + 1] === '"') {
            i += 1;
          } else {
            quoted = !quoted;
          }
        } else if (!quoted && ch === delim) {
          count += 1;
        }
      }
      counts.push(count);
    }

    const firstCount = counts[0];
    if (firstCount === 0) {
      continue;
    }

    let consistentLines = 0;
    let totalDelim = 0;
    for (const c of counts) {
      totalDelim += c;
      if (c === firstCount) {
        consistentLines += 1;
      }
    }

    // Prioritize high consistency across lines, then total delimiter count.
    const consistencyRatio = consistentLines / counts.length;
    const score = consistencyRatio * 10_000 + totalDelim;
    if (score > bestScore) {
      bestScore = score;
      bestDelimiter = delim;
    }
  }

  return bestDelimiter;
}

type ParseState = "FIELD_START" | "UNQUOTED" | "QUOTED" | "QUOTE_END";

interface CsvParseOk {
  ok: true;
  rows: string[][];
}

interface CsvParseErr {
  ok: false;
  error: CsvJsonError;
}

/**
 * Strict RFC 4180 finite state machine parser with 1-based line/column tracking.
 */
export function parseCsvRfc4180(
  text: string,
  delimiter: CsvDelimiter,
  options: {
    skipEmptyLines: boolean;
    maxRows: number;
    bomStripped: boolean;
  },
): CsvParseOk | CsvParseErr {
  const { skipEmptyLines, maxRows, bomStripped } = options;
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let fieldChars: string[] = [];
  let state: ParseState = "FIELD_START";

  let line = 1;
  let column = bomStripped ? 2 : 1;
  let quoteStartLine = 1;
  let quoteStartCol = 1;
  let fieldWasQuoted = false;

  const pushRow = (): CsvParseErr | null => {
    const isEmptyLine =
      currentRow.length === 1 && currentRow[0] === "" && !fieldWasQuoted;
    if (!skipEmptyLines || !isEmptyLine) {
      if (rows.length >= maxRows) {
        return {
          ok: false,
          error: {
            code: "ROW_LIMIT_EXCEEDED",
            maxRows,
            line,
            column,
          },
        };
      }
      rows.push(currentRow);
    }
    currentRow = [];
    fieldWasQuoted = false;
    return null;
  };

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const code = text.charCodeAt(i);

    // Handle surrogate pair as a single Unicode column
    const isHighSurrogate = code >= 0xd800 && code <= 0xdbff;
    const token = isHighSurrogate ? text.slice(i, i + 2) : ch;
    if (isHighSurrogate) {
      i += 1;
    }

    const isCr = token === "\r";
    const isLf = token === "\n";
    const isNewline = isCr || isLf;

    if (state === "FIELD_START") {
      if (token === '"') {
        state = "QUOTED";
        fieldWasQuoted = true;
        quoteStartLine = line;
        quoteStartCol = column;
        column += 1;
      } else if (token === delimiter) {
        currentRow.push("");
        column += 1;
      } else if (isNewline) {
        if (isCr && text[i + 1] === "\n") {
          i += 1;
        }
        currentRow.push("");
        const err = pushRow();
        if (err) return err;
        line += 1;
        column = 1;
      } else {
        fieldChars.push(token);
        state = "UNQUOTED";
        column += 1;
      }
    } else if (state === "UNQUOTED") {
      if (token === delimiter) {
        currentRow.push(fieldChars.join(""));
        fieldChars = [];
        state = "FIELD_START";
        column += 1;
      } else if (isNewline) {
        if (isCr && text[i + 1] === "\n") {
          i += 1;
        }
        currentRow.push(fieldChars.join(""));
        fieldChars = [];
        const err = pushRow();
        if (err) return err;
        state = "FIELD_START";
        line += 1;
        column = 1;
      } else if (token === '"') {
        return {
          ok: false,
          error: {
            code: "INVALID_QUOTE_CHAR",
            line,
            column,
          },
        };
      } else {
        fieldChars.push(token);
        column += 1;
      }
    } else if (state === "QUOTED") {
      if (token === '"') {
        state = "QUOTE_END";
        column += 1;
      } else if (isNewline) {
        if (isCr && text[i + 1] === "\n") {
          fieldChars.push("\r\n");
          i += 1;
        } else {
          fieldChars.push(token);
        }
        line += 1;
        column = 1;
      } else {
        fieldChars.push(token);
        column += 1;
      }
    } else {
      // QUOTE_END
      if (token === '"') {
        // Escaped double quote ("") -> literal "
        fieldChars.push('"');
        state = "QUOTED";
        column += 1;
      } else if (token === delimiter) {
        currentRow.push(fieldChars.join(""));
        fieldChars = [];
        state = "FIELD_START";
        column += 1;
      } else if (isNewline) {
        if (isCr && text[i + 1] === "\n") {
          i += 1;
        }
        currentRow.push(fieldChars.join(""));
        fieldChars = [];
        const err = pushRow();
        if (err) return err;
        state = "FIELD_START";
        line += 1;
        column = 1;
      } else {
        return {
          ok: false,
          error: {
            code: "INVALID_QUOTE_CHAR",
            line,
            column,
          },
        };
      }
    }
  }

  // Finalize EOF
  if (state === "QUOTED") {
    return {
      ok: false,
      error: {
        code: "UNCLOSED_QUOTE",
        line: quoteStartLine,
        column: quoteStartCol,
      },
    };
  }

  if (state === "UNQUOTED" || state === "QUOTE_END") {
    currentRow.push(fieldChars.join(""));
    const err = pushRow();
    if (err) return err;
  } else if (currentRow.length > 0) {
    // Trailing delimiter on the last line means one final empty field
    currentRow.push("");
    const err = pushRow();
    if (err) return err;
  }

  return { ok: true, rows };
}

/**
 * Optional scalar type inference.
 * Preserves leading-zero strings (e.g. "00123") and unsafe large integers.
 */
export function inferCellValue(raw: string): unknown {
  if (raw === "") return "";
  if (raw === "true") return true;
  if (raw === "false") return false;
  if (raw === "null") return null;

  if (STANDARD_NUMBER_RE.test(raw)) {
    const num = Number(raw);
    if (!Number.isFinite(num)) {
      return raw;
    }
    const isIntegerLiteral =
      !raw.includes(".") && !raw.includes("e") && !raw.includes("E");
    if (isIntegerLiteral && !Number.isSafeInteger(num)) {
      return raw;
    }
    return num;
  }

  return raw;
}

function makeUniqueHeader(
  baseName: string,
  used: Set<string>,
): { name: string; renamed: boolean } {
  if (!used.has(baseName)) {
    used.add(baseName);
    return { name: baseName, renamed: false };
  }
  let suffix = 2;
  while (used.has(`${baseName}_${suffix}`)) {
    suffix += 1;
  }
  const unique = `${baseName}_${suffix}`;
  used.add(unique);
  return { name: unique, renamed: true };
}

function stringifyJsonOutput(
  value: unknown,
  indent: CsvToJsonOptions["jsonIndent"],
): string {
  if (indent === "minify") {
    return JSON.stringify(value);
  }
  return JSON.stringify(value, null, indent === 4 ? 4 : 2);
}

/**
 * Convert CSV/TSV text into formatted or minified JSON.
 */
export function convertCsvToJson(
  rawInput: string,
  options: CsvToJsonOptions = {},
): CsvJsonOutcome {
  const start = nowMs();

  const delimiterOption =
    options.delimiter ?? DEFAULT_CSV_TO_JSON_OPTIONS.delimiter;
  const hasHeader = options.hasHeader ?? DEFAULT_CSV_TO_JSON_OPTIONS.hasHeader;
  const inferTypes =
    options.inferTypes ?? DEFAULT_CSV_TO_JSON_OPTIONS.inferTypes;
  const skipEmptyLines =
    options.skipEmptyLines ?? DEFAULT_CSV_TO_JSON_OPTIONS.skipEmptyLines;
  const jsonIndent =
    options.jsonIndent ?? DEFAULT_CSV_TO_JSON_OPTIONS.jsonIndent;
  const maxBytes = options.maxBytes ?? MAX_CSV_JSON_INPUT_BYTES;
  const maxRows = options.maxRows ?? MAX_CSV_JSON_ROWS;
  const maxPreviewRows = options.maxPreviewRows ?? MAX_TABLE_PREVIEW_ROWS;

  if (
    !isValidDelimiterOption(delimiterOption) ||
    !isValidJsonIndent(jsonIndent) ||
    typeof hasHeader !== "boolean" ||
    typeof inferTypes !== "boolean" ||
    typeof skipEmptyLines !== "boolean" ||
    !Number.isFinite(maxRows) ||
    maxRows <= 0
  ) {
    return {
      ok: false,
      direction: "csv-to-json",
      error: { code: "INVALID_OPTIONS" },
    };
  }

  const common = validateCommonInput(rawInput, maxBytes);
  if (!common.ok) {
    return {
      ok: false,
      direction: "csv-to-json",
      error: common.error,
    };
  }

  try {
    const detectedDelimiter: CsvDelimiter =
      delimiterOption === "auto"
        ? detectCsvDelimiter(common.text)
        : delimiterOption;

    // Allow header row + maxRows data rows when hasHeader is true
    const parseMaxRows = hasHeader ? maxRows + 1 : maxRows;
    const parsed = parseCsvRfc4180(common.text, detectedDelimiter, {
      skipEmptyLines,
      maxRows: parseMaxRows,
      bomStripped: common.bomStripped,
    });

    if (!parsed.ok) {
      const err =
        parsed.error.code === "ROW_LIMIT_EXCEEDED"
          ? { ...parsed.error, maxRows }
          : parsed.error;
      return {
        ok: false,
        direction: "csv-to-json",
        error: err,
      };
    }

    const allRows = parsed.rows;
    if (allRows.length === 0) {
      return {
        ok: false,
        direction: "csv-to-json",
        error: { code: "EMPTY_INPUT" },
      };
    }

    const warnings: CsvJsonWarning[] = [];
    if (common.bomStripped) {
      warnings.push({ code: "BOM_STRIPPED" });
    }

    if (hasHeader) {
      const rawHeaders = allRows[0];
      const dataRows = allRows.slice(1);
      const usedHeaders = new Set<string>();
      const headers: string[] = [];
      let emptyHeaderCount = 0;
      let duplicateHeaderCount = 0;

      for (let i = 0; i < rawHeaders.length; i += 1) {
        const trimmed = rawHeaders[i].trim();
        let base = trimmed;
        if (base === "") {
          base = `column_${i + 1}`;
          emptyHeaderCount += 1;
        }
        const { name, renamed } = makeUniqueHeader(base, usedHeaders);
        if (renamed) {
          duplicateHeaderCount += 1;
        }
        headers.push(name);
      }

      let inconsistentCount = 0;
      let maxColumns = headers.length;
      for (const row of dataRows) {
        if (row.length !== rawHeaders.length) {
          inconsistentCount += 1;
        }
        if (row.length > maxColumns) {
          maxColumns = row.length;
        }
      }

      // Auto-extend headers if any data row has more columns than header row
      while (headers.length < maxColumns) {
        const idx = headers.length + 1;
        const { name } = makeUniqueHeader(`column_${idx}`, usedHeaders);
        headers.push(name);
      }

      if (emptyHeaderCount > 0) {
        warnings.push({
          code: "EMPTY_HEADERS_FILLED",
          count: emptyHeaderCount,
        });
      }
      if (duplicateHeaderCount > 0) {
        warnings.push({
          code: "DUPLICATE_HEADERS_RENAMED",
          count: duplicateHeaderCount,
        });
      }
      if (inconsistentCount > 0) {
        warnings.push({
          code: "INCONSISTENT_COLUMN_COUNT",
          count: inconsistentCount,
        });
      }

      const objects: Record<string, unknown>[] = [];
      const previewRows: string[][] = [];

      for (let r = 0; r < dataRows.length; r += 1) {
        const row = dataRows[r];
        const obj: Record<string, unknown> = {};
        const previewRow: string[] | null = r < maxPreviewRows ? [] : null;

        for (let c = 0; c < headers.length; c += 1) {
          const rawCell = c < row.length ? row[c] : "";
          const value = inferTypes ? inferCellValue(rawCell) : rawCell;
          obj[headers[c]] = value;
          if (previewRow) {
            previewRow.push(value === null ? "null" : String(value));
          }
        }
        objects.push(obj);
        if (previewRow) {
          previewRows.push(previewRow);
        }
      }

      const output = stringifyJsonOutput(objects, jsonIndent);
      const preview: TablePreviewData = {
        headers,
        rows: previewRows,
        totalRows: dataRows.length,
        totalColumns: headers.length,
        truncated: dataRows.length > maxPreviewRows,
      };

      return {
        ok: true,
        direction: "csv-to-json",
        output,
        rowCount: dataRows.length,
        columnCount: headers.length,
        detectedDelimiter,
        bomStripped: common.bomStripped,
        durationMs: Math.max(0, Math.round((nowMs() - start) * 10) / 10),
        inputBytes: common.inputBytes,
        outputBytes: computeUtf8Bytes(output),
        warnings,
        preview,
      };
    }

    // Headerless mode -> 2D array
    let maxColumns = 0;
    const expectedCols = allRows[0].length;
    let inconsistentCount = 0;
    for (const row of allRows) {
      if (row.length > maxColumns) {
        maxColumns = row.length;
      }
      if (row.length !== expectedCols) {
        inconsistentCount += 1;
      }
    }

    if (inconsistentCount > 0) {
      warnings.push({
        code: "INCONSISTENT_COLUMN_COUNT",
        count: inconsistentCount,
      });
    }

    const matrix: unknown[][] = [];
    const previewRows: string[][] = [];
    for (let r = 0; r < allRows.length; r += 1) {
      const row = allRows[r];
      const outRow: unknown[] = [];
      const previewRow: string[] | null = r < maxPreviewRows ? [] : null;
      for (let c = 0; c < row.length; c += 1) {
        const value = inferTypes ? inferCellValue(row[c]) : row[c];
        outRow.push(value);
        if (previewRow) {
          previewRow.push(value === null ? "null" : String(value));
        }
      }
      if (previewRow) {
        while (previewRow.length < maxColumns) {
          previewRow.push("");
        }
        previewRows.push(previewRow);
      }
      matrix.push(outRow);
    }

    const previewHeaders = Array.from(
      { length: maxColumns },
      (_, idx) => `column_${idx + 1}`,
    );
    const output = stringifyJsonOutput(matrix, jsonIndent);

    return {
      ok: true,
      direction: "csv-to-json",
      output,
      rowCount: allRows.length,
      columnCount: maxColumns,
      detectedDelimiter,
      bomStripped: common.bomStripped,
      durationMs: Math.max(0, Math.round((nowMs() - start) * 10) / 10),
      inputBytes: common.inputBytes,
      outputBytes: computeUtf8Bytes(output),
      warnings,
      preview: {
        headers: previewHeaders,
        rows: previewRows,
        totalRows: allRows.length,
        totalColumns: maxColumns,
        truncated: allRows.length > maxPreviewRows,
      },
    };
  } catch {
    return {
      ok: false,
      direction: "csv-to-json",
      error: { code: "RESOURCE_EXHAUSTED" },
    };
  }
}
