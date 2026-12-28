/**
 * @file Public barrel export for the T-14 CSV/JSON bidirectional engine (FEAT-T-14).
 */
export {
  convertCsvToJson,
  detectCsvDelimiter,
  inferCellValue,
  parseCsvRfc4180,
} from "./csvToJson.ts";
export {
  convertJsonToCsv,
  escapeCsvCell,
  flattenJsonObject,
} from "./jsonToCsv.ts";
export {
  UTF8_BOM,
  buildCsvDownloadContent,
  cellHasFormulaRisk,
  computeCsvJsonInputMetrics,
  computeUtf8Bytes,
  findInvalidRawSurrogate,
  rowsHaveFormulaRisk,
  validateCommonInput,
} from "./validation.ts";
export {
  CSV_JSON_LIMITS,
  DEFAULT_CSV_TO_JSON_OPTIONS,
  DEFAULT_JSON_TO_CSV_OPTIONS,
  MAX_CSV_JSON_INPUT_BYTES,
  MAX_CSV_JSON_ROWS,
  MAX_TABLE_PREVIEW_ROWS,
  type CsvDelimiter,
  type CsvDelimiterOption,
  type CsvJsonDirection,
  type CsvJsonError,
  type CsvJsonErrorCode,
  type CsvJsonFailure,
  type CsvJsonInputMetrics,
  type CsvJsonOutcome,
  type CsvJsonSuccess,
  type CsvJsonWarning,
  type CsvJsonWarningCode,
  type CsvLineEnding,
  type CsvToJsonOptions,
  type JsonIndentOption,
  type JsonToCsvOptions,
  type NestedJsonMode,
  type TablePreviewData,
} from "./types.ts";
