/**
 * @file Bilingual UI copy for Unix Timestamp Converter (T-05).
 *
 * 时间戳与日期转换（T-05）双语界面文案。
 */
import { useCallback } from "react";
import { useTranslation } from "react-i18next";

const EN_MESSAGES = {
  nowTickerLabel: "Now",
  nowCopySec: "Copy current Unix seconds",
  nowCopyMs: "Copy current Unix milliseconds",
  tsToDateTitle: "Timestamp → Date",
  dateToTsTitle: "Date → Timestamp",
  tsInputLabel: "Unix Timestamp",
  tsPlaceholderSec: "e.g. 1700000000 or 1700000000.123",
  tsPlaceholderMs: "e.g. 1700000000000 or -86400000",
  dateInputLabel: "Wall-Clock Date & Time (no offset)",
  datePlaceholder: "YYYY-MM-DDTHH:mm:ss or .sss",
  unitLabel: "Unit",
  unitSeconds: "Seconds (s)",
  unitMilliseconds: "Milliseconds (ms)",
  zoneLabel: "Zone",
  zoneUtc: "UTC",
  zoneLocal: "Local",
  useNow: "Now",
  clear: "Clear",
  copy: "Copy",
  resultPrimary: "Result",
  viewInWorldClock: "View in World Clock",
  fromWorldClock: "From World Clock",
  fromWorldClockWithLabel: "From World Clock · {{label}}",
  fromCronParser: "From Cron Parser",
  fromCronParserWithLabel: "From Cron Parser · {{label}}",
  fromDateDiff: "From Date Diff",
  fromDateDiffWithLabel: "From Date Diff · {{label}}",
  fromIso8601: "From ISO 8601 Parser",
  fromIso8601WithLabel: "From ISO 8601 Parser · {{label}}",
  rowIsoUtc: "ISO 8601 (UTC)",
  rowIsoLocal: "ISO 8601 (Local)",
  rowUtcReadable: "UTC Readable",
  rowLocalReadable: "Local Readable",
  rowUnixSec: "Unix Seconds",
  rowUnixMs: "Unix Milliseconds",
  rowLocalZone: "Local Zone",
  dstActive: "DST",
  stdTime: "Standard",
  emptyHintTs: "Enter a Unix timestamp above to see UTC and local conversions.",
  emptyHintDate:
    "Enter an offset-free ISO date/time (YYYY-MM-DDTHH:mm:ss) above to convert.",
  errEmpty: "Enter a value first.",
  errWhitespace:
    "Remove leading or trailing spaces; input is not auto-trimmed.",
  errInvalidTimestamp:
    "Invalid timestamp. Enter a signed decimal number (seconds) or integer (milliseconds).",
  errTooManyDecimals:
    "Seconds input supports at most 3 fractional decimal digits (millisecond precision).",
  errMsMustBeInteger: "Milliseconds input must be an integer without decimals.",
  errOutOfRange:
    "Timestamp or date is outside the supported year range (0001–9999).",
  errOffsetNotAllowed:
    "Do not include Z or a numeric offset in the date input; select UTC or Local zone instead.",
  errInvalidDateTime:
    "Invalid date/time. Use strict YYYY-MM-DDTHH:mm:ss (optional .s–.sss), valid calendar date, seconds 00–59.",
  errInvalidTimeZone: "Local timezone rules are unavailable in this browser.",
  errDstGap:
    "This local wall-clock time does not exist due to a Daylight Saving Time spring-forward gap.",
  errInvalidAmbiguityChoice:
    "Selected DST candidate is no longer valid for the current input.",
  dstAmbiguousTitle: "Ambiguous Local DST Overlap",
  dstAmbiguousDesc:
    "{{time}} occurs twice in {{zone}} due to DST fall-back. Select the exact offset:",
  copiedToast: "Copied {{label}}: {{value}}",
  copyFailedToast: "Clipboard unavailable. Copy manually from the result.",
  modeSingle: "Single",
  modeBatch: "Batch",
  modeAriaLabel: "Conversion mode",
  batchInputTitle: "Batch Input",
  batchOutputTitle: "Batch Results",
  batchDirectionLabel: "Direction",
  batchUnitAuto: "Auto (≥1e11 ms)",
  batchPlaceholderTs:
    "One timestamp per line, e.g.\n1700000000\n1700000000125\n-86400\n0",
  batchPlaceholderDate:
    "One offset-free ISO date per line, e.g.\n2026-01-01T00:00:00\n2026-07-15T12:30:45.250",
  batchLoadExample: "Example",
  batchImportFile: "Import",
  batchImportLimitError: "File exceeds the 512 KiB batch limit.",
  batchImportReadError: "Failed to read the selected local file.",
  batchDropHint: "Drop a .txt / .csv / .log file to load locally",
  batchLineStats: "{{lines}} / {{max}} lines",
  batchEmptyHint:
    "Enter one timestamp or date per line on the left to convert in batch (up to 5,000 lines / 512 KiB).",
  batchSummaryTotal: "{{count}} lines",
  batchSummaryOk: "{{count}} valid",
  batchSummaryError: "{{count}} error",
  batchSummaryAmbiguous: "{{count}} DST ambiguous",
  batchSummaryEmpty: "{{count}} blank",
  batchBomWarning: "Leading UTF-8 BOM stripped",
  batchFilterAll: "All",
  batchFilterOk: "Valid",
  batchFilterError: "Errors",
  batchFilterAmbiguous: "Ambiguous",
  batchCopyValid: "Copy Valid",
  batchExportCsv: "CSV",
  batchExportJson: "JSON",
  batchCopiedValidToast: "Copied {{count}} valid result(s).",
  batchExportedToast: "Exported {{format}} ({{count}} rows).",
  batchColLine: "#",
  batchColInput: "Input",
  batchColOutput: "Output / Status",
  batchColActions: "Actions",
  batchStatusBlank: "Blank line (skipped)",
  batchStatusAmbiguous: "DST overlap: {{offsets}} (inspect in Single mode)",
  batchInspectSingle: "Inspect in Single mode",
  batchJumpLineTitle: "Jump to line {{line}}",
  batchPreviewTruncated:
    "Showing first {{shown}} of {{total}} filtered rows for smooth rendering. Copy and CSV/JSON export include all rows.",
  batchShowAllRows: "Show all",
  batchErrTooLarge:
    "Input exceeds the 512 KiB batch size limit ({{actual}} bytes). Split the input and try again.",
  batchErrTooManyLines:
    "Input exceeds the {{limit}}-line batch limit ({{actual}} lines). Reduce the line count and try again.",
  batchErrUnpairedSurrogate:
    "Input contains an unpaired UTF-16 surrogate character and cannot be processed.",
  batchNoMatchingRows: "No rows match the selected filter.",
} as const;

export type UnixTimestampMessageKey = keyof typeof EN_MESSAGES;

const ZH_MESSAGES: Record<UnixTimestampMessageKey, string> = {
  nowTickerLabel: "当前",
  nowCopySec: "复制当前 Unix 秒",
  nowCopyMs: "复制当前 Unix 毫秒",
  tsToDateTitle: "时间戳 → 日期",
  dateToTsTitle: "日期 → 时间戳",
  tsInputLabel: "Unix 时间戳",
  tsPlaceholderSec: "如 1700000000 或 1700000000.123",
  tsPlaceholderMs: "如 1700000000000 或 -86400000",
  dateInputLabel: "无偏移墙上日期时间",
  datePlaceholder: "YYYY-MM-DDTHH:mm:ss（可选 .sss）",
  unitLabel: "单位",
  unitSeconds: "秒 (s)",
  unitMilliseconds: "毫秒 (ms)",
  zoneLabel: "时区",
  zoneUtc: "UTC",
  zoneLocal: "本地",
  useNow: "当前时刻",
  clear: "清空",
  copy: "复制",
  resultPrimary: "转换结果",
  viewInWorldClock: "在世界时钟查看",
  fromWorldClock: "来自世界时钟",
  fromWorldClockWithLabel: "来自世界时钟 · {{label}}",
  fromCronParser: "来自 Cron 解析",
  fromCronParserWithLabel: "来自 Cron 解析 · {{label}}",
  fromDateDiff: "来自日期差计算",
  fromDateDiffWithLabel: "来自日期差计算 · {{label}}",
  fromIso8601: "来自 ISO 8601 解析",
  fromIso8601WithLabel: "来自 ISO 8601 解析 · {{label}}",
  rowIsoUtc: "ISO 8601 (UTC)",
  rowIsoLocal: "ISO 8601 (本地)",
  rowUtcReadable: "UTC 可读格式",
  rowLocalReadable: "本地可读格式",
  rowUnixSec: "Unix 秒",
  rowUnixMs: "Unix 毫秒",
  rowLocalZone: "本地时区",
  dstActive: "夏令时",
  stdTime: "标准时",
  emptyHintTs: "在上方输入 Unix 时间戳，即刻展示 UTC 与本地多格式解析结果。",
  emptyHintDate:
    "在上方输入无偏移 ISO 日期时间（YYYY-MM-DDTHH:mm:ss），即刻换算为时间戳。",
  errEmpty: "请先输入待转换内容。",
  errWhitespace: "输入首尾不能包含空白字符（不静默修剪），请移除后重试。",
  errInvalidTimestamp:
    "时间戳格式非法：秒支持带符号整数或最多 3 位小数，毫秒仅支持带符号整数。",
  errTooManyDecimals: "秒级时间戳最多允许 3 位小数（精确到毫秒）。",
  errMsMustBeInteger: "毫秒级时间戳仅允许整数，不能包含小数点。",
  errOutOfRange: "时刻超出支持的年份范围（0001–9999）。",
  errOffsetNotAllowed:
    "日期输入不能包含 Z 或数字偏移；请通过上方的 UTC / 本地时区选项指定。",
  errInvalidDateTime:
    "日期或时间非法：请严格使用 YYYY-MM-DDTHH:mm:ss（可选 1～3 位毫秒），确保日历日合法且秒数为 00–59。",
  errInvalidTimeZone: "当前浏览器无法获取本地时区规则。",
  errDstGap: "该本地墙上时间处于夏令时拨快跳变缺口，实际不存在，已拒绝转换。",
  errInvalidAmbiguityChoice: "所选夏令时候选偏移已失效，请重新选择。",
  dstAmbiguousTitle: "本地夏令时回拨重复时刻（存在歧义）",
  dstAmbiguousDesc:
    "{{zone}} 在 {{time}} 因夏令时回拨出现两次，请选择具体偏移：",
  copiedToast: "已复制{{label}}：{{value}}",
  copyFailedToast: "剪贴板不可用，请手动选择复制。",
  modeSingle: "单条互转",
  modeBatch: "批量转换",
  modeAriaLabel: "转换模式",
  batchInputTitle: "批量输入",
  batchOutputTitle: "批量结果",
  batchDirectionLabel: "方向",
  batchUnitAuto: "自动 (≥1e11 毫秒)",
  batchPlaceholderTs:
    "每行输入一个时间戳，例如：\n1700000000\n1700000000125\n-86400\n0",
  batchPlaceholderDate:
    "每行输入一个无偏移 ISO 日期时间，例如：\n2026-01-01T00:00:00\n2026-07-15T12:30:45.250",
  batchLoadExample: "载入示例",
  batchImportFile: "导入文件",
  batchImportLimitError: "文件大小超过 512 KiB 批量上限，已拒绝载入。",
  batchImportReadError: "读取本地文件失败，请重试。",
  batchDropHint: "拖放 .txt / .csv / .log 文件至此处本地载入",
  batchLineStats: "{{lines}} / {{max}} 行",
  batchEmptyHint:
    "在左侧每行输入一个时间戳或无偏移日期即可逐行转换（单次上限 5,000 行 / 512 KiB，错误行独立报告且绝不按 0 处理）。",
  batchSummaryTotal: "共 {{count}} 行",
  batchSummaryOk: "成功 {{count}}",
  batchSummaryError: "错误 {{count}}",
  batchSummaryAmbiguous: "夏令时歧义 {{count}}",
  batchSummaryEmpty: "空行 {{count}}",
  batchBomWarning: "已自动忽略开头 UTF-8 BOM",
  batchFilterAll: "全部",
  batchFilterOk: "成功",
  batchFilterError: "错误",
  batchFilterAmbiguous: "歧义",
  batchCopyValid: "复制有效结果",
  batchExportCsv: "导出 CSV",
  batchExportJson: "导出 JSON",
  batchCopiedValidToast: "已复制 {{count}} 条有效转换结果。",
  batchExportedToast: "已导出 {{format}}（共 {{count}} 行）。",
  batchColLine: "行号",
  batchColInput: "输入",
  batchColOutput: "输出 / 状态",
  batchColActions: "操作",
  batchStatusBlank: "空行（已跳过）",
  batchStatusAmbiguous: "夏令时回拨歧义：{{offsets}}（可在单条模式中精确选择）",
  batchInspectSingle: "在单条模式查看",
  batchJumpLineTitle: "定位到第 {{line}} 行",
  batchPreviewTruncated:
    "为保持界面流畅，当前仅展示前 {{shown}} / {{total}} 行；复制与 CSV/JSON 导出始终包含全部结果。",
  batchShowAllRows: "展开全部",
  batchErrTooLarge:
    "批量输入超出 512 KiB 字节上限（当前 {{actual}} 字节），请分批后重试。",
  batchErrTooManyLines:
    "批量输入超出 {{limit}} 行上限（当前 {{actual}} 行），请减少行数后重试。",
  batchErrUnpairedSurrogate: "输入包含未配对的 UTF-16 代理项字符，已拒绝处理。",
  batchNoMatchingRows: "当前筛选条件下无匹配行。",
};

export function useUnixTimestampTranslation() {
  const { i18n } = useTranslation();
  const locale: "en" | "zh-CN" =
    i18n.resolvedLanguage === "zh-CN" ? "zh-CN" : "en";

  const label = useCallback(
    (
      key: UnixTimestampMessageKey,
      vars?: Record<string, string | number>,
    ): string => {
      const dict = locale === "zh-CN" ? ZH_MESSAGES : EN_MESSAGES;
      let text: string = dict[key] ?? EN_MESSAGES[key];
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          text = text.replaceAll(`{{${k}}}`, String(v));
        }
      }
      return text;
    },
    [locale],
  );

  return { locale, label };
}
