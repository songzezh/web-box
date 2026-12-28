/**
 * @file Bilingual i18n bundle for T-32 NDJSON Converter (FEAT-T-32).
 * All error and warning templates are strictly sanitized and never embed raw input.
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n/index";
import type { JsonErrorCode } from "../../utils/jsonTool/index.ts";

export const en = {
  // Primary toolbar actions
  actionNdjsonToJson: "NDJSON → JSON",
  actionJsonToNdjson: "JSON → NDJSON",
  actionNormalize: "Normalize NDJSON",
  actionClear: "Clear",
  actionProcessing: "Processing…",

  // Options & controls
  indentLabel: "Indent",
  indent2: "2 spaces",
  indent4: "4 spaces",
  indentMinify: "Minify",
  optionsButton: "Options",
  optionsTitle: "Conversion Options",
  blankLineLabel: "Blank lines (NDJSON)",
  blankLineIgnore: "Ignore blank lines",
  blankLineError: "Strict error on blank lines",
  trailingNewlineLabel: "Trailing LF newline (NDJSON output)",
  downloadExtLabel: "NDJSON download extension",
  sampleButton: "Sample",
  sampleNdjsonLogs: "NDJSON Log Events",
  sampleJsonArray: "Nested JSON Array",
  importFile: "Import",
  importFileAria: "Import local .ndjson, .jsonl, or .json file",

  // Panes & metrics
  inputTitle: "Input",
  outputTitle: "Output",
  inputPlaceholder:
    'Paste NDJSON (one JSON value per line) or a JSON array [...], or drop a local .ndjson / .jsonl / .json file…',
  outputPlaceholder:
    "Converted or normalized result will appear here (read-only). Original input is never overwritten.",
  statsLines: "{{count}} lines",
  statsRecords: "{{count}} records",
  cursorLabel: "Ln {{line}}, Col {{column}}",
  wordWrap: "Wrap",
  copyOutput: "Copy",
  copiedOutput: "Copied",
  downloadOutput: "Download",
  applyToInput: "Use as Input",
  dropHint: "Drop local .ndjson / .jsonl / .json file here (in-memory only)",
  largeOutputBadge: "Plain text mode",

  // Feedback & status banners
  statusSuccessNdjsonToJson: "Converted NDJSON → JSON Array",
  statusSuccessJsonToNdjson: "Converted JSON Array → NDJSON",
  statusSuccessNormalize: "Normalized NDJSON",
  statusEmptyArray: "Array is empty — 0 records generated",
  statusSummaryRecords: "{{count}} records",
  statusSummaryIgnoredBlanks: "{{count}} blank lines ignored",
  statusSummaryDuration: "{{ms}} ms",
  statusSnapshotIndent2: "2 spaces",
  statusSnapshotIndent4: "4 spaces",
  statusSnapshotMinify: "Minified",
  statusSnapshotTrailingLf: "Trailing LF",
  statusSnapshotNoTrailingLf: "No trailing LF",
  bomIgnoredBadge: "Leading UTF-8 BOM ignored",
  warningsBadge: "{{count}} warnings",
  warningsBadgeTruncated: "{{count}} warnings (truncated)",
  errorTitle: "Conversion failed",
  lineErrorsSummary:
    "{{count}} line errors found in NDJSON input. Fix errors before converting (no partial output generated).",
  lineErrorsSummaryTruncated:
    "{{count}} line errors found (showing first {{shown}}). Fix errors before converting.",

  // Diagnostics drawer
  diagnosticsErrorsTitle: "NDJSON Line Errors ({{count}})",
  diagnosticsWarningsTitle: "Warnings ({{count}})",
  diagnosticsDuplicateKeysSection: "Duplicate object keys ({{count}})",
  diagnosticsSurrogatesSection: "Unpaired UTF-16 surrogate escapes ({{count}})",
  diagnosticsTruncatedPill: "Truncated",
  diagnosticsExpand: "Expand",
  diagnosticsCollapse: "Collapse",
  diagnosticsShowMore: "Show more ({{remaining}} remaining)",
  diagnosticsLineLabel: "Line {{line}}, Col {{column}}",
  diagnosticsBlankLineError: "Blank line rejected under strict blank-line policy.",
  diagnosticsDepthLineError: "Record exceeds maximum nesting depth ({{max}}).",
  diagnosticsDuplicateOccurrence: "Occurrence #{{occurrence}}",
  diagnosticsDuplicateFirst: "First:",
  diagnosticsDuplicateCurrent: "Duplicate:",
  diagnosticsSurrogateNote:
    "Unpaired UTF-16 surrogate escape (\\uXXXX) preserved verbatim.",
  jumpToPositionTitle: "Jump to line {{line}}, column {{column}} in input",

  // Top-level sanitized error messages
  errInvalidOptions: "Invalid conversion options provided.",
  errEmptyInput: "Input is empty. Paste NDJSON or a JSON array to begin.",
  errNoRecords: "No valid JSON records detected (input contains only whitespace or BOM).",
  errInputTooLarge:
    "Input exceeds the {{max}} UTF-8 byte limit (at least {{actual}}). Reduce input size and retry.",
  errInvalidRawSurrogate:
    "Input contains an unpaired raw UTF-16 surrogate at line {{line}}, column {{column}}.",
  errTooManyRecords:
    "Input exceeds the maximum limit of {{max}} records. Reduce record count and retry.",
  errMaxNestingDepth:
    "Input exceeds the maximum nesting depth of {{max}} levels.",
  errTopLevelNotArray:
    "Top-level JSON value must be an array [...] to convert to NDJSON (detected: {{type}}).",
  errResourceExhausted:
    "Processing stopped due to browser memory or recursion limits. Try a smaller input.",
  topLevelTypeObject: "object",
  topLevelTypeString: "string",
  topLevelTypeNumber: "number",
  topLevelTypeBoolean: "boolean",
  topLevelTypeNull: "null",

  // Reused RFC 8259 JSON syntax error descriptions (sanitized)
  jsonErrMissingValue: "Expected a valid JSON value.",
  jsonErrUnexpectedEof: "Unexpected end of JSON input.",
  jsonErrUnexpectedToken: "Unexpected character or token in JSON.",
  jsonErrTrailingContent: "Unexpected trailing content after JSON value.",
  jsonErrCommentsNotAllowed: "Comments are not allowed in RFC 8259 JSON.",
  jsonErrSingleQuotesNotAllowed: "Single quotes are not allowed; use double quotes.",
  jsonErrTrailingComma: "Trailing commas are not allowed in RFC 8259 JSON.",
  jsonErrExpectedPropertyKey: "Expected a double-quoted property key.",
  jsonErrExpectedPropertyKeyOrEnd: "Expected a property key or closing brace '}'.",
  jsonErrExpectedColon: "Expected ':' after object property key.",
  jsonErrExpectedCommaOrObjectEnd: "Expected ',' or '}' in object.",
  jsonErrExpectedCommaOrArrayEnd: "Expected ',' or ']' in array.",
  jsonErrUnterminatedString: "Unterminated string literal.",
  jsonErrUnescapedControlChar: "Unescaped control character in string.",
  jsonErrInvalidEscape: "Invalid escape sequence in string.",
  jsonErrInvalidUnicodeEscape: "Invalid \\uXXXX Unicode escape sequence.",
  jsonErrLeadingZero: "Leading zeros are not allowed in JSON numbers.",
  jsonErrInvalidNumber: "Malformed JSON number literal.",
  jsonErrInvalidLiteral: "Invalid literal (expected true, false, or null).",

  // Toasts
  toastCopied: "Output copied to clipboard.",
  toastCopyFailed: "Copy failed. Please select and copy manually.",
  toastDownloaded: "Downloaded {{filename}}.",
  toastDownloadFailed: "Download failed. Please retry or copy manually.",
  toastAppliedToInput: "Output moved to input editor.",
  toastFileLoadedNdjson:
    "Loaded {{filename}} in memory. Suggested action: NDJSON → JSON.",
  toastFileLoadedJson:
    "Loaded {{filename}} in memory. Suggested action: JSON → NDJSON.",
  toastFileLoadedGeneric: "Loaded {{filename}} in memory.",
  toastFileTooLarge:
    "File exceeds the {{max}} limit and was not loaded.",
  toastFileReadFailed: "Failed to read local file.",
} as const;

export type NdjsonConverterKey = keyof typeof en;

export const zhCN: Record<NdjsonConverterKey, string> = {
  // Primary toolbar actions
  actionNdjsonToJson: "NDJSON → JSON",
  actionJsonToNdjson: "JSON → NDJSON",
  actionNormalize: "规范化 NDJSON",
  actionClear: "清空",
  actionProcessing: "处理中…",

  // Options & controls
  indentLabel: "缩进",
  indent2: "2 空格",
  indent4: "4 空格",
  indentMinify: "压缩",
  optionsButton: "选项",
  optionsTitle: "转换选项",
  blankLineLabel: "空行策略（NDJSON）",
  blankLineIgnore: "忽略空行",
  blankLineError: "严格报错",
  trailingNewlineLabel: "末尾保留 LF 换行（NDJSON 输出）",
  downloadExtLabel: "NDJSON 下载扩展名",
  sampleButton: "示例",
  sampleNdjsonLogs: "NDJSON 日志事件示例",
  sampleJsonArray: "嵌套 JSON 数组示例",
  importFile: "导入",
  importFileAria: "导入本地 .ndjson、.jsonl 或 .json 文件",

  // Panes & metrics
  inputTitle: "原始输入",
  outputTitle: "转换结果",
  inputPlaceholder:
    "粘贴 NDJSON（每行一条 JSON 记录）或 JSON 数组 [...]，或直接拖入本地 .ndjson / .jsonl / .json 文件…",
  outputPlaceholder:
    "转换或规范化后的结果将在此只读展示，不会覆盖原始输入。",
  statsLines: "{{count}} 行",
  statsRecords: "{{count}} 条记录",
  cursorLabel: "Ln {{line}}, Col {{column}}",
  wordWrap: "软换行",
  copyOutput: "复制",
  copiedOutput: "已复制",
  downloadOutput: "下载",
  applyToInput: "回填输入",
  dropHint: "松开即可纯内存载入本地 .ndjson / .jsonl / .json 文件",
  largeOutputBadge: "纯文本轻量模式",

  // Feedback & status banners
  statusSuccessNdjsonToJson: "已完成 NDJSON → JSON 数组",
  statusSuccessJsonToNdjson: "已完成 JSON 数组 → NDJSON",
  statusSuccessNormalize: "已完成 NDJSON 规范化校验",
  statusEmptyArray: "数组为空，已生成 0 条记录",
  statusSummaryRecords: "共 {{count}} 条记录",
  statusSummaryIgnoredBlanks: "已忽略 {{count}} 个空行",
  statusSummaryDuration: "{{ms}} ms",
  statusSnapshotIndent2: "2 空格",
  statusSnapshotIndent4: "4 空格",
  statusSnapshotMinify: "压缩",
  statusSnapshotTrailingLf: "含末尾换行",
  statusSnapshotNoTrailingLf: "无末尾换行",
  bomIgnoredBadge: "已忽略开头 BOM",
  warningsBadge: "含 {{count}} 项警告",
  warningsBadgeTruncated: "含 {{count}} 项警告（已截断）",
  errorTitle: "转换失败",
  lineErrorsSummary:
    "NDJSON 输入共发现 {{count}} 处行错误，已停止转换（不输出残缺数组）。",
  lineErrorsSummaryTruncated:
    "NDJSON 输入共发现 {{count}} 处行错误（仅展示前 {{shown}} 项），已停止转换。",

  // Diagnostics drawer
  diagnosticsErrorsTitle: "NDJSON 错误明细（{{count}}）",
  diagnosticsWarningsTitle: "诊断警告明细（{{count}}）",
  diagnosticsDuplicateKeysSection: "重复对象键警告（{{count}}）",
  diagnosticsSurrogatesSection: "未配对 UTF-16 代理项转义警告（{{count}}）",
  diagnosticsTruncatedPill: "已截断",
  diagnosticsExpand: "展开",
  diagnosticsCollapse: "收起",
  diagnosticsShowMore: "加载更多（剩余 {{remaining}} 项）",
  diagnosticsLineLabel: "第 {{line}} 行，第 {{column}} 列",
  diagnosticsBlankLineError: "严格空行策略下不允许出现空行。",
  diagnosticsDepthLineError: "单条记录超过最大嵌套深度上限（{{max}} 层）。",
  diagnosticsDuplicateOccurrence: "第 {{occurrence}} 次出现",
  diagnosticsDuplicateFirst: "首次：",
  diagnosticsDuplicateCurrent: "本次：",
  diagnosticsSurrogateNote:
    "字符串内包含未配对 UTF-16 代理项转义（\\uXXXX），已按原样保留。",
  jumpToPositionTitle: "跳转至输入区第 {{line}} 行、第 {{column}} 列",

  // Top-level sanitized error messages
  errInvalidOptions: "转换选项参数无效。",
  errEmptyInput: "输入为空，请先粘贴 NDJSON 或 JSON 数组。",
  errNoRecords: "未检测到有效 JSON 记录（输入仅含空白字符或开头 BOM）。",
  errInputTooLarge:
    "输入超过 {{max}} UTF-8 字节上限（至少 {{actual}}），请缩减内容后重试。",
  errInvalidRawSurrogate:
    "输入在第 {{line}} 行、第 {{column}} 列包含未配对的原始 UTF-16 代理项。",
  errTooManyRecords:
    "记录条数超过单次上限（{{max}} 条），请拆分输入后重试。",
  errMaxNestingDepth: "JSON 嵌套深度超过上限（{{max}} 层）。",
  errTopLevelNotArray:
    "顶层必须为 JSON 数组 [...] 才能转换为 NDJSON（当前顶层类型：{{type}}）。",
  errResourceExhausted:
    "触发浏览器内存或运行时资源保护，已安全停止，请缩减输入后重试。",
  topLevelTypeObject: "对象 {}",
  topLevelTypeString: "字符串",
  topLevelTypeNumber: "数字",
  topLevelTypeBoolean: "布尔值",
  topLevelTypeNull: "null",

  // Reused RFC 8259 JSON syntax error descriptions (sanitized)
  jsonErrMissingValue: "缺少合法的 JSON 值。",
  jsonErrUnexpectedEof: "JSON 输入意外结束。",
  jsonErrUnexpectedToken: "存在非法的字符或标记。",
  jsonErrTrailingContent: "JSON 值后存在多余的非空白内容。",
  jsonErrCommentsNotAllowed: "RFC 8259 JSON 不支持注释（// 或 /* */）。",
  jsonErrSingleQuotesNotAllowed: "JSON 不支持单引号，请使用双引号。",
  jsonErrTrailingComma: "RFC 8259 JSON 不允许尾随逗号。",
  jsonErrExpectedPropertyKey: "对象属性名必须为双引号字符串。",
  jsonErrExpectedPropertyKeyOrEnd: "此处需要双引号属性名或对象结束符 '}'。",
  jsonErrExpectedColon: "对象属性名后缺少冒号 ':'。",
  jsonErrExpectedCommaOrObjectEnd: "对象成员后需要逗号 ',' 或结束符 '}'。",
  jsonErrExpectedCommaOrArrayEnd: "数组元素后需要逗号 ',' 或结束符 ']'。",
  jsonErrUnterminatedString: "字符串未闭合。",
  jsonErrUnescapedControlChar: "字符串内包含未转义的控制字符。",
  jsonErrInvalidEscape: "字符串内包含非法转义序列。",
  jsonErrInvalidUnicodeEscape: "非法的 \\uXXXX Unicode 转义序列。",
  jsonErrLeadingZero: "JSON 数字不允许前导零。",
  jsonErrInvalidNumber: "JSON 数字格式非法。",
  jsonErrInvalidLiteral: "非法字面量（仅允许 true、false 或 null）。",

  // Toasts
  toastCopied: "结果已复制到剪贴板。",
  toastCopyFailed: "复制失败，请手动选中文本复制。",
  toastDownloaded: "已下载 {{filename}}。",
  toastDownloadFailed: "下载失败，请重试或手动复制。",
  toastAppliedToInput: "已将输出回填至左侧输入区。",
  toastFileLoadedNdjson:
    "已纯内存载入 {{filename}}，建议执行「NDJSON → JSON」。",
  toastFileLoadedJson:
    "已纯内存载入 {{filename}}，建议执行「JSON → NDJSON」。",
  toastFileLoadedGeneric: "已纯内存载入 {{filename}}。",
  toastFileTooLarge: "文件大小超过 {{max}} 上限，未载入。",
  toastFileReadFailed: "读取本地文件失败。",
};

const NAMESPACE = "ndjsonConverter";

if (!i18n.hasResourceBundle("en", NAMESPACE)) {
  i18n.addResourceBundle("en", NAMESPACE, en, true, true);
}
if (!i18n.hasResourceBundle("zh-CN", NAMESPACE)) {
  i18n.addResourceBundle("zh-CN", NAMESPACE, zhCN, true, true);
}

export function useNdjsonConverterTranslation() {
  return useTranslation(NAMESPACE);
}

export type NdjsonJsonErrorI18nKey =
  | "jsonErrMissingValue"
  | "jsonErrUnexpectedEof"
  | "jsonErrUnexpectedToken"
  | "jsonErrTrailingContent"
  | "jsonErrCommentsNotAllowed"
  | "jsonErrSingleQuotesNotAllowed"
  | "jsonErrTrailingComma"
  | "jsonErrExpectedPropertyKey"
  | "jsonErrExpectedPropertyKeyOrEnd"
  | "jsonErrExpectedColon"
  | "jsonErrExpectedCommaOrObjectEnd"
  | "jsonErrExpectedCommaOrArrayEnd"
  | "jsonErrUnterminatedString"
  | "jsonErrUnescapedControlChar"
  | "jsonErrInvalidEscape"
  | "jsonErrInvalidUnicodeEscape"
  | "jsonErrLeadingZero"
  | "jsonErrInvalidNumber"
  | "jsonErrInvalidLiteral";

export function jsonErrorCodeToNdjsonKey(
  code?: JsonErrorCode,
): NdjsonJsonErrorI18nKey {
  switch (code) {
    case "MISSING_JSON_VALUE":
      return "jsonErrMissingValue";
    case "UNEXPECTED_EOF":
      return "jsonErrUnexpectedEof";
    case "UNEXPECTED_TRAILING_CONTENT":
      return "jsonErrTrailingContent";
    case "COMMENTS_NOT_ALLOWED":
      return "jsonErrCommentsNotAllowed";
    case "SINGLE_QUOTES_NOT_ALLOWED":
      return "jsonErrSingleQuotesNotAllowed";
    case "TRAILING_COMMA":
      return "jsonErrTrailingComma";
    case "EXPECTED_PROPERTY_KEY":
      return "jsonErrExpectedPropertyKey";
    case "EXPECTED_PROPERTY_KEY_OR_OBJECT_END":
      return "jsonErrExpectedPropertyKeyOrEnd";
    case "EXPECTED_COLON":
      return "jsonErrExpectedColon";
    case "EXPECTED_COMMA_OR_OBJECT_END":
      return "jsonErrExpectedCommaOrObjectEnd";
    case "EXPECTED_COMMA_OR_ARRAY_END":
      return "jsonErrExpectedCommaOrArrayEnd";
    case "UNTERMINATED_STRING":
      return "jsonErrUnterminatedString";
    case "UNESCAPED_CONTROL_CHAR":
      return "jsonErrUnescapedControlChar";
    case "INVALID_ESCAPE_SEQUENCE":
      return "jsonErrInvalidEscape";
    case "INVALID_UNICODE_ESCAPE":
      return "jsonErrInvalidUnicodeEscape";
    case "INVALID_NUMBER_LEADING_ZERO":
      return "jsonErrLeadingZero";
    case "INVALID_NUMBER":
      return "jsonErrInvalidNumber";
    case "INVALID_LITERAL":
      return "jsonErrInvalidLiteral";
    default:
      return "jsonErrUnexpectedToken";
  }
}
