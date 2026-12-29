/**
 * @file Multi-format safe serializers (JSON, JSONL, RFC 4180 CSV, SQL INSERT) for T-19.
 *
 * Output invariants:
 * - Uniform LF (`\n`) line endings, zero UTF-8 BOM.
 * - SQL output is strictly plain-text INSERT statements (never executed).
 * - CSV strictly obeys RFC 4180 quoting and double-quote escaping.
 */

import type {
  CsvFormatOptions,
  ExportFileMeta,
  FormatOptions,
  JsonFormatOptions,
  OutputFormat,
  SqlFormatOptions,
  SqlQuoteStyle,
} from "./types.ts";

function serializeJson(
  rows: readonly Record<string, unknown>[],
  options: JsonFormatOptions,
): string {
  return JSON.stringify(rows, null, options.pretty ? 2 : 0);
}

function serializeJsonl(rows: readonly Record<string, unknown>[]): string {
  return rows.map((row) => JSON.stringify(row)).join("\n");
}

function escapeCsvCell(value: unknown, delimiter: string): string {
  if (value === null || value === undefined) {
    return "";
  }
  const str = String(value);
  const needsQuotes =
    str.includes(delimiter) ||
    str.includes('"') ||
    str.includes("\n") ||
    str.includes("\r");
  if (!needsQuotes) {
    return str;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function serializeCsv(
  rows: readonly Record<string, unknown>[],
  columns: readonly string[],
  options: CsvFormatOptions,
): string {
  const { includeHeader, delimiter } = options;
  const lines: string[] = [];

  if (includeHeader) {
    lines.push(
      columns.map((col) => escapeCsvCell(col, delimiter)).join(delimiter),
    );
  }

  for (const row of rows) {
    lines.push(
      columns.map((col) => escapeCsvCell(row[col], delimiter)).join(delimiter),
    );
  }

  return lines.join("\n");
}

function quoteSqlIdentifier(identifier: string, style: SqlQuoteStyle): string {
  if (style === "none") {
    return identifier;
  }
  if (style === "mysql") {
    return `\`${identifier.replace(/`/g, "``")}\``;
  }
  // ANSI double-quote
  return `"${identifier.replace(/"/g, '""')}"`;
}

function formatSqlValue(value: unknown): string {
  if (value === null || value === undefined) {
    return "NULL";
  }
  if (typeof value === "boolean") {
    return value ? "TRUE" : "FALSE";
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "NULL";
  }
  // Escape single quotes as '' and normalize control newlines/null bytes to keep SQL statements intact
  const escaped = String(value)
    .replace(/\0/g, "")
    .replace(/\r\n/g, "\\n")
    .replace(/\r/g, "\\n")
    .replace(/\n/g, "\\n")
    .replace(/'/g, "''");
  return `'${escaped}'`;
}

function serializeSql(
  rows: readonly Record<string, unknown>[],
  columns: readonly string[],
  options: SqlFormatOptions,
): string {
  if (rows.length === 0) {
    return "";
  }
  const tableExpr = quoteSqlIdentifier(
    options.tableName.trim(),
    options.quoteStyle,
  );
  const colsExpr = columns
    .map((col) => quoteSqlIdentifier(col, options.quoteStyle))
    .join(", ");
  const batchSize = Math.max(1, options.batchSize);
  const statements: string[] = [];

  for (let i = 0; i < rows.length; i += batchSize) {
    const chunk = rows.slice(i, i + batchSize);
    const valueTuples = chunk.map(
      (row) =>
        `  (${columns.map((col) => formatSqlValue(row[col])).join(", ")})`,
    );
    if (chunk.length === 1) {
      statements.push(
        `INSERT INTO ${tableExpr} (${colsExpr}) VALUES (${columns
          .map((col) => formatSqlValue(chunk[0][col]))
          .join(", ")});`,
      );
    } else {
      statements.push(
        `INSERT INTO ${tableExpr} (${colsExpr}) VALUES\n${valueTuples.join(",\n")};`,
      );
    }
  }

  return statements.join("\n\n");
}

/**
 * Serialize generated rows into JSON, JSONL, RFC 4180 CSV, or SQL INSERT text.
 */
export function serializeRows(
  rows: readonly Record<string, unknown>[],
  columns: readonly string[],
  format: OutputFormat,
  options: FormatOptions,
): string {
  switch (format) {
    case "json":
      return serializeJson(rows, options.json);
    case "jsonl":
      return serializeJsonl(rows);
    case "csv":
      return serializeCsv(rows, columns, options.csv);
    case "sql":
      return serializeSql(rows, columns, options.sql);
  }
}

export function buildExportFileMeta(format: OutputFormat): ExportFileMeta {
  switch (format) {
    case "json":
      return {
        extension: ".json",
        mimeType: "application/json;charset=utf-8",
        filename: "random-data.json",
      };
    case "jsonl":
      return {
        extension: ".jsonl",
        mimeType: "application/x-ndjson;charset=utf-8",
        filename: "random-data.jsonl",
      };
    case "csv":
      return {
        extension: ".csv",
        mimeType: "text/csv;charset=utf-8",
        filename: "random-data.csv",
      };
    case "sql":
      return {
        extension: ".sql",
        mimeType: "text/plain;charset=utf-8",
        filename: "random-data.sql",
      };
  }
}
