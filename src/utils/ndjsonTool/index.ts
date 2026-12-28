/**
 * @file Public barrel export for the T-32 NDJSON Converter engine (FEAT-T-32).
 *
 * T-32 NDJSON 转换纯函数引擎统一导出入口。
 */
export {
  jsonToNdjson,
  measureNdjsonTextStats,
  ndjsonToJson,
  normalizeNdjson,
  processNdjson,
} from "./engine.ts";
export {
  BOM_CODE_UNIT,
  getCodePointSelectionEnd,
  positionToUtf16Offset,
  utf16OffsetToPosition,
} from "../jsonTool/index.ts";
export {
  NDJSON_CANDIDATE_WHITELIST,
  NDJSON_TOOL_LIMITS,
  type NdjsonBlankLinePolicy,
  type NdjsonDownloadExt,
  type NdjsonError,
  type NdjsonErrorCode,
  type NdjsonFailureResult,
  type NdjsonJsonIndent,
  type NdjsonLineError,
  type NdjsonOperation,
  type NdjsonPosition,
  type NdjsonProcessOptions,
  type NdjsonProcessResult,
  type NdjsonSuccessResult,
  type NdjsonTopLevelKind,
  type NdjsonTopLevelTypeCounts,
  type NdjsonWarningsSummary,
} from "./types.ts";
