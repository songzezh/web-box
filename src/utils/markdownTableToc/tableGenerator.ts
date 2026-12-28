/**
 * @file Pure TypeScript Markdown Table engine for T-24 (FEAT-T-24).
 *
 * Capabilities:
 * - CJK/East Asian wide character display width calculation for clean aligned output.
 * - Safe escaping of pipe characters (`|` -> `\|`) and multi-line newlines (`<br>`).
 * - Aligned (`aligned`) and compact (`compact`) GFM Markdown table serialization.
 * - RFC 4180 CSV and Excel/Sheets TSV parsing (`parseDelimitedText`).
 * - Reverse GFM Markdown table parsing (`parseMarkdownTable`) with alignment & unescape recovery.
 */
import {
  MAX_MARKDOWN_TABLE_TOC_BYTES,
  MAX_TABLE_COLS,
  MAX_TABLE_ROWS,
  validateTextInput,
  type DelimitedParseOptions,
  type MarkdownTableParseOptions,
  type TableAlignment,
  type TableGenerateOptions,
  type TableModel,
  type TableParseOutcome,
} from "./types.ts";

/**
 * Determine if a Unicode code point is rendered as double-width (East Asian Wide / Fullwidth / Emoji).
 */
export function isFullWidthCodePoint(codePoint: number): boolean {
  if (Number.isNaN(codePoint) || codePoint < 0x1100) return false;
  return (
    codePoint <= 0x115f || // Hangul Jamo init. consonants
    codePoint === 0x2329 ||
    codePoint === 0x232a ||
    (codePoint >= 0x2e80 && codePoint <= 0x303e && codePoint !== 0x303f) || // CJK Radicals .. CJK Symbols
    (codePoint >= 0x3040 && codePoint <= 0xa4cf) || // Hiragana, Katakana, Bopomofo, CJK Unified Ideographs, Yi
    (codePoint >= 0xac00 && codePoint <= 0xd7a3) || // Hangul Syllables
    (codePoint >= 0xf900 && codePoint <= 0xfaff) || // CJK Compatibility Ideographs
    (codePoint >= 0xfe10 && codePoint <= 0xfe19) || // Vertical Forms
    (codePoint >= 0xfe30 && codePoint <= 0xfe6f) || // CJK Compatibility Forms
    (codePoint >= 0xff00 && codePoint <= 0xff60) || // Fullwidth Forms
    (codePoint >= 0xffe0 && codePoint <= 0xffe6) || // Fullwidth Symbol Variants
    (codePoint >= 0x1f300 && codePoint <= 0x1f64f) || // Misc Symbols and Pictographs / Emoticons
    (codePoint >= 0x1f680 && codePoint <= 0x1f6ff) || // Transport and Map Symbols
    (codePoint >= 0x1f900 && codePoint <= 0x1f9ff) || // Supplemental Symbols and Pictographs
    (codePoint >= 0x20000 && codePoint <= 0x3fffd) // CJK Extension B..G
  );
}

/**
 * Compute terminal/monospace display width of a string (CJK/wide chars count as 2, combining marks as 0).
 */
export function getDisplayWidth(text: string): number {
  let width = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp === undefined) continue;
    // Skip zero-width joiners and combining diacritical marks
    if (
      cp === 0x200d ||
      cp === 0xfe0e ||
      cp === 0xfe0f ||
      (cp >= 0x0300 && cp <= 0x036f)
    ) {
      continue;
    }
    width += isFullWidthCodePoint(cp) ? 2 : 1;
  }
  return width;
}

/**
 * Escape a raw cell value for safe inclusion inside a GFM Markdown table cell.
 * Escapes unescaped pipes `|` to `\|` and normalizes line breaks to `<br>` (or space).
 */
export function escapeTableCell(
  value: string,
  escapeNewlines: boolean = true,
): string {
  const normalized = value.replace(/\r\n?/g, "\n");
  const withNewlines = escapeNewlines
    ? normalized.replace(/\n/g, "<br>")
    : normalized.replace(/\n/g, " ");
  // Escape pipes that are not already escaped by an odd number of backslashes
  return withNewlines.replace(/(^|[^\\])((?:\\\\)*)\|/g, "$1$2\\|");
}

/**
 * Unescape a GFM Markdown table cell back into editable plain text.
 */
export function unescapeTableCell(value: string): string {
  return value.replace(/\\\|/g, "|").replace(/<br\s*\/?>/gi, "\n");
}

/**
 * Normalize a TableModel so headers, alignments, and every row share the exact same column count.
 */
export function normalizeTableModel(model: TableModel): TableModel {
  const colCount = Math.max(
    1,
    model.headers.length,
    model.alignments.length,
    ...model.rows.map((r) => r.length),
  );

  const headers = Array.from(
    { length: colCount },
    (_, i) => model.headers[i] ?? "",
  );
  const alignments: TableAlignment[] = Array.from(
    { length: colCount },
    (_, i) => model.alignments[i] ?? "none",
  );
  const rows = model.rows.map((row) =>
    Array.from({ length: colCount }, (_, i) => row[i] ?? ""),
  );

  return { headers, alignments, rows };
}

function padCell(
  text: string,
  targetWidth: number,
  alignment: TableAlignment,
): string {
  const currentWidth = getDisplayWidth(text);
  const diff = Math.max(0, targetWidth - currentWidth);
  if (diff === 0) return text;
  if (alignment === "right") {
    return " ".repeat(diff) + text;
  }
  if (alignment === "center") {
    const leftPad = Math.floor(diff / 2);
    const rightPad = diff - leftPad;
    return " ".repeat(leftPad) + text + " ".repeat(rightPad);
  }
  return text + " ".repeat(diff);
}

function buildSeparatorCell(
  alignment: TableAlignment,
  width: number,
  compact: boolean,
): string {
  if (compact) {
    switch (alignment) {
      case "left":
        return ":---";
      case "center":
        return ":---:";
      case "right":
        return "---:";
      case "none":
        return "---";
    }
  }

  switch (alignment) {
    case "left":
      return `:${"-".repeat(Math.max(3, width - 1))}`;
    case "center":
      return `:${"-".repeat(Math.max(3, width - 2))}:`;
    case "right":
      return `${"-".repeat(Math.max(3, width - 1))}:`;
    case "none":
      return "-".repeat(Math.max(3, width));
  }
}

/**
 * Serialize a TableModel into GFM Markdown table syntax.
 */
export function generateMarkdownTable(
  rawModel: TableModel,
  options: TableGenerateOptions = {},
): string {
  const format = options.format ?? "aligned";
  const escapeNewlines = options.escapeNewlines ?? true;
  const model = normalizeTableModel(rawModel);
  const colCount = model.headers.length;

  const escapedHeaders = model.headers.map((cell) =>
    escapeTableCell(cell, escapeNewlines),
  );
  const escapedRows = model.rows.map((row) =>
    row.map((cell) => escapeTableCell(cell, escapeNewlines)),
  );

  if (format === "compact") {
    const headerLine = `|${escapedHeaders.join("|")}|`;
    const sepLine = `|${model.alignments
      .map((align) => buildSeparatorCell(align, 3, true))
      .join("|")}|`;
    const bodyLines = escapedRows.map((row) => `|${row.join("|")}|`);
    return [headerLine, sepLine, ...bodyLines].join("\n");
  }

  // Compute column display widths (minimum width accommodates alignment markers)
  const colWidths = Array.from({ length: colCount }, (_, colIndex) => {
    const align = model.alignments[colIndex];
    const minSepWidth = align === "center" ? 5 : align === "none" ? 3 : 4;
    let maxW = Math.max(minSepWidth, getDisplayWidth(escapedHeaders[colIndex]));
    for (const row of escapedRows) {
      const w = getDisplayWidth(row[colIndex]);
      if (w > maxW) maxW = w;
    }
    return maxW;
  });

  const formatRow = (cells: string[]): string =>
    `| ${cells
      .map((cell, i) => padCell(cell, colWidths[i], model.alignments[i]))
      .join(" | ")} |`;

  const headerLine = formatRow(escapedHeaders);
  const sepLine = `| ${model.alignments
    .map((align, i) => buildSeparatorCell(align, colWidths[i], false))
    .join(" | ")} |`;
  const bodyLines = escapedRows.map(formatRow);

  return [headerLine, sepLine, ...bodyLines].join("\n");
}

/**
 * Transpose headers and body rows (rows become columns, columns become rows).
 */
export function transposeTableModel(rawModel: TableModel): TableModel {
  const model = normalizeTableModel(rawModel);
  const matrix: string[][] = [model.headers, ...model.rows];
  const rowCount = matrix.length;
  const colCount = model.headers.length;

  const transposed: string[][] = Array.from({ length: colCount }, (_, c) =>
    Array.from({ length: rowCount }, (_, r) => matrix[r][c] ?? ""),
  );

  const [newHeaders = [""], ...newRows] = transposed;
  return {
    headers: newHeaders,
    alignments: newHeaders.map(() => "none"),
    rows: newRows,
  };
}

/**
 * Create a clean default empty table model with specified dimensions.
 */
export function createEmptyTableModel(
  cols: number = 3,
  bodyRows: number = 2,
): TableModel {
  const safeCols = Math.max(1, Math.min(cols, MAX_TABLE_COLS));
  const safeRows = Math.max(0, Math.min(bodyRows, MAX_TABLE_ROWS));
  return {
    headers: Array.from({ length: safeCols }, (_, i) => `Column ${i + 1}`),
    alignments: Array.from({ length: safeCols }, () => "none"),
    rows: Array.from({ length: safeRows }, () =>
      Array.from({ length: safeCols }, () => ""),
    ),
  };
}

/**
 * Detect the most likely delimiter in delimited text (tab, comma, or semicolon).
 */
function detectDelimiter(text: string): "tab" | "comma" | "semicolon" {
  const sampleLines = text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .filter((l) => l.trim().length > 0)
    .slice(0, 10);

  const countOutsideQuotes = (line: string, ch: string): number => {
    let inQuotes = false;
    let count = 0;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') {
        if (inQuotes && line[i + 1] === '"') {
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (!inQuotes && c === ch) {
        count++;
      }
    }
    return count;
  };

  let tabTotal = 0;
  let commaTotal = 0;
  let semiTotal = 0;

  for (const line of sampleLines) {
    tabTotal += countOutsideQuotes(line, "\t");
    commaTotal += countOutsideQuotes(line, ",");
    semiTotal += countOutsideQuotes(line, ";");
  }

  if (tabTotal > 0 && tabTotal >= commaTotal && tabTotal >= semiTotal) {
    return "tab";
  }
  if (semiTotal > commaTotal && semiTotal > 0) {
    return "semicolon";
  }
  return "comma";
}

function delimiterChar(kind: "tab" | "comma" | "semicolon"): string {
  if (kind === "tab") return "\t";
  if (kind === "semicolon") return ";";
  return ",";
}

/**
 * RFC 4180 compliant character-by-character parser for CSV / TSV / semicolon-delimited text.
 */
function parseDelimitedGrid(text: string, sep: string): string[][] {
  const normalized = text.replace(/\r\n?/g, "\n");
  const grid: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  let i = 0;

  while (i < normalized.length) {
    const ch = normalized[i];

    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          cell += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      cell += ch;
      i++;
      continue;
    }

    if (ch === '"' && cell.length === 0) {
      inQuotes = true;
      i++;
      continue;
    }

    if (ch === sep) {
      row.push(cell);
      cell = "";
      i++;
      continue;
    }

    if (ch === "\n") {
      row.push(cell);
      grid.push(row);
      row = [];
      cell = "";
      i++;
      continue;
    }

    cell += ch;
    i++;
  }

  // Push final row unless text ended with a trailing newline and produced an empty phantom row
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    grid.push(row);
  }

  // Trim completely empty trailing lines
  while (
    grid.length > 0 &&
    grid[grid.length - 1].every((c) => c.trim().length === 0)
  ) {
    grid.pop();
  }

  return grid;
}

/**
 * Parse TSV (Excel / Google Sheets copy-paste) or CSV text into a normalized TableModel.
 */
export function parseDelimitedText(
  input: unknown,
  options: DelimitedParseOptions = {},
): TableParseOutcome {
  const maxBytes = options.maxBytes ?? MAX_MARKDOWN_TABLE_TOC_BYTES;
  const maxRows = options.maxRows ?? MAX_TABLE_ROWS;
  const maxCols = options.maxCols ?? MAX_TABLE_COLS;

  const validated = validateTextInput(input, maxBytes);
  if (!validated.ok) return validated;

  // Strip optional UTF-8 BOM
  const raw = validated.text.startsWith("\uFEFF")
    ? validated.text.slice(1)
    : validated.text;

  if (raw.trim().length === 0) {
    return { ok: false, error: { code: "EMPTY_INPUT" } };
  }

  const chosenDelimiter =
    options.delimiter && options.delimiter !== "auto"
      ? options.delimiter
      : detectDelimiter(raw);

  const grid = parseDelimitedGrid(raw, delimiterChar(chosenDelimiter));
  if (grid.length === 0) {
    return { ok: false, error: { code: "EMPTY_INPUT" } };
  }

  const colCount = Math.max(...grid.map((r) => r.length));
  if (grid.length - 1 > maxRows || colCount > maxCols) {
    return {
      ok: false,
      error: {
        code: "TABLE_DIMENSION_LIMIT",
        maxRows,
        maxCols,
      },
    };
  }

  const [headerRow, ...bodyRows] = grid;
  const model = normalizeTableModel({
    headers: headerRow.map((c) => c.trim()),
    alignments: Array.from({ length: colCount }, () => "none"),
    rows: bodyRows.map((r) => r.map((c) => c.trim())),
  });

  return {
    ok: true,
    model,
    detectedDelimiter: chosenDelimiter,
    warnings: [],
  };
}

/**
 * Split a Markdown table row into cell strings, respecting escaped pipes `\|`.
 */
function splitMarkdownTableRow(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith("|")) {
    trimmed = trimmed.slice(1);
  }
  if (trimmed.endsWith("|") && !trimmed.endsWith("\\|")) {
    trimmed = trimmed.slice(0, -1);
  }

  const cells: string[] = [];
  let current = "";
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === "\\" && trimmed[i + 1] === "|") {
      current += "\\|";
      i++;
      continue;
    }
    if (ch === "|") {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

function parseAlignmentCell(cell: string): TableAlignment | null {
  const trimmed = cell.trim();
  if (!/^:?-{1,}:?$/.test(trimmed)) return null;
  const left = trimmed.startsWith(":");
  const right = trimmed.endsWith(":");
  if (left && right) return "center";
  if (left) return "left";
  if (right) return "right";
  return "none";
}

/**
 * Reverse-parse an existing GFM Markdown table into a visual TableModel
 * (preserving column alignments, unescaping `\|` and `<br>`).
 */
export function parseMarkdownTable(
  input: unknown,
  options: MarkdownTableParseOptions = {},
): TableParseOutcome {
  const maxBytes = options.maxBytes ?? MAX_MARKDOWN_TABLE_TOC_BYTES;
  const maxRows = options.maxRows ?? MAX_TABLE_ROWS;
  const maxCols = options.maxCols ?? MAX_TABLE_COLS;

  const validated = validateTextInput(input, maxBytes);
  if (!validated.ok) return validated;

  const lines = validated.text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { ok: false, error: { code: "EMPTY_INPUT" } };
  }

  if (lines.length < 2) {
    return { ok: false, error: { code: "INVALID_TABLE_FORMAT" } };
  }

  // Find the separator line (usually index 1, but tolerate leading non-table text if user pasted extra lines)
  let sepIndex = -1;
  let alignments: TableAlignment[] = [];

  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].includes("-")) continue;
    const sepCells = splitMarkdownTableRow(lines[i]);
    if (sepCells.length === 0) continue;
    const parsedAligns: TableAlignment[] = [];
    let valid = true;
    for (const sc of sepCells) {
      const a = parseAlignmentCell(sc);
      if (a === null) {
        valid = false;
        break;
      }
      parsedAligns.push(a);
    }
    if (valid) {
      sepIndex = i;
      alignments = parsedAligns;
      break;
    }
  }

  if (sepIndex < 1) {
    return { ok: false, error: { code: "INVALID_TABLE_FORMAT" } };
  }

  const headerLine = lines[sepIndex - 1];
  if (!headerLine.includes("|") && alignments.length > 1) {
    return { ok: false, error: { code: "INVALID_TABLE_FORMAT" } };
  }

  const rawHeaders = splitMarkdownTableRow(headerLine).map(unescapeTableCell);
  const rawBodyRows: string[][] = [];

  for (let i = sepIndex + 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line.includes("|") && alignments.length > 1) break;
    rawBodyRows.push(splitMarkdownTableRow(line).map(unescapeTableCell));
  }

  const colCount = Math.max(
    rawHeaders.length,
    alignments.length,
    ...rawBodyRows.map((r) => r.length),
  );

  if (rawBodyRows.length > maxRows || colCount > maxCols) {
    return {
      ok: false,
      error: {
        code: "TABLE_DIMENSION_LIMIT",
        maxRows,
        maxCols,
      },
    };
  }

  const model = normalizeTableModel({
    headers: rawHeaders,
    alignments,
    rows: rawBodyRows,
  });

  return {
    ok: true,
    model,
    warnings: [],
  };
}
