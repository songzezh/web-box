/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-14 CSV/JSON Converter.
 * All error and status messages are self-contained and never embed raw user input.
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type {
  CsvJsonErrorCode,
  CsvJsonWarningCode,
} from "../../utils/csvJson/index.ts";

export const en = {
  toolLabel: "CSV / JSON Converter",

  // Direction segmented switch
  directionLabel: "Conversion Direction",
  dirCsvToJson: "CSV → JSON",
  dirJsonToCsv: "JSON → CSV",

  // Core actions
  actionConvert: "Convert",
  actionSwap: "Swap",
  actionSwapTitle: "Move valid output into input and switch direction",
  actionClear: "Clear",
  actionLoadSample: "Load Example",
  actionImportFile: "Import",
  actionCopyResult: "Copy",
  actionDownloadJson: "Download .json",
  actionDownloadCsv: "Download .csv",
  actionWordWrap: "Wrap",
  actionWordWrapTooltip: "Toggle soft line wrapping (display only)",

  // Mode-specific options
  delimiterLabel: "Delimiter",
  delimiterAuto: "Auto",
  delimiterComma: "Comma (,)",
  delimiterTab: "Tab (TSV)",
  delimiterSemicolon: "Semicolon (;)",
  delimiterPipe: "Pipe (|)",

  optionHeader: "Header",
  optionHeaderTitle: "Treat first row as column headers",
  optionInferTypes: "Infer Types",
  optionInferTypesTitle:
    "Convert booleans, null, and safe numbers to native JSON types",
  jsonIndentLabel: "JSON Indent",
  indent2: "2 Spaces",
  indent4: "4 Spaces",
  indentMinify: "Minify",

  nestedModeLabel: "Nested Objects",
  nestedFlatten: "Flatten (a.b)",
  nestedStringify: "JSON String",
  optionIncludeHeader: "Header Row",
  optionIncludeHeaderTitle: "Include header row in CSV output",
  optionExcelBom: "Excel BOM",
  optionExcelBomTitle:
    "Prepend UTF-8 BOM when downloading CSV so Excel displays Chinese/UTF-8 correctly",

  // Output views
  viewLabel: "Output View",
  viewSource: "Source",
  viewTable: "Table",
  tableEmpty: "Run a conversion to preview structured rows in a table.",
  tableTruncated:
    "Showing first {{shown}} of {{total}} rows for smooth rendering. Copy or download includes all rows.",

  // Panes
  inputTitleCsv: "CSV / TSV Input",
  inputTitleJson: "JSON Input",
  inputPlaceholderCsv:
    "Paste CSV or TSV text here (or drop a .csv / .tsv file), then click Convert or press Ctrl/Cmd + Enter…",
  inputPlaceholderJson:
    "Paste a JSON array of objects, 2D array, or object here (or drop a .json file), then click Convert or press Ctrl/Cmd + Enter…",
  outputTitleJson: "JSON Output (Read-only)",
  outputTitleCsv: "CSV Output (Read-only)",
  outputPlaceholderEmpty:
    "Converted output will appear here. Original input is never overwritten.",
  dropOverlay: "Drop local .csv / .tsv / .json file to load into memory",

  // Metrics
  metricsInput: "{{lines}} lines · {{bytes}}",
  metricsOutput: "{{rows}} rows × {{cols}} cols · {{bytes}}",

  // Status & warnings
  statusProcessing: "Converting locally in browser memory…",
  statusConverted: "Converted {{rows}} rows × {{cols}} cols",
  statusDuration: "{{ms}} ms",
  statusFailedTitle: "Conversion Stopped",
  locationBadge: "Ln {{line}}, Col {{column}}",

  "warn.BOM_STRIPPED": "UTF-8 BOM ignored",
  "warn.DUPLICATE_HEADERS_RENAMED": "{{count}} duplicate header(s) renamed",
  "warn.EMPTY_HEADERS_FILLED": "{{count}} empty header(s) filled",
  "warn.INCONSISTENT_COLUMN_COUNT":
    "{{count}} row(s) had mismatched column counts",
  "warn.SINGLE_OBJECT_WRAPPED": "Single object converted as 1 row",
  "warn.FORMULA_INJECTION_RISK":
    "Contains spreadsheet formula prefix (=, +, -, @); verify before opening in Excel",

  // Toasts
  toastCopied: "Copied to clipboard",
  toastCopyFailed: "Copy failed. You can select and copy the text manually.",
  toastDownloaded: "Downloaded {{filename}}",
  toastDownloadFailed: "Download failed. Please try again.",
  toastSampleLoaded: "Sample loaded. Click Convert to run.",
  toastFileLoaded: "Loaded local file into memory. Click Convert to run.",
  toastSwapped: "Swapped output to input and switched direction.",
  toastCleared: "Cleared input, output, and reset options to defaults.",

  // Errors (never embed user input)
  "err.EMPTY_INPUT": "Input is empty. Provide CSV or JSON text before running.",
  "err.INPUT_TOO_LARGE":
    "Input exceeds the maximum allowed size ({{maxSize}}). Reduce input size and try again.",
  "err.ROW_LIMIT_EXCEEDED":
    "Row count exceeds the maximum allowed limit ({{maxRows}} rows). Split the file and try again.",
  "err.INVALID_RAW_SURROGATE":
    "Input contains an unpaired UTF-16 surrogate code unit. Fix the invalid character before processing.",
  "err.INVALID_OPTIONS": "Invalid conversion configuration options.",
  "err.UNCLOSED_QUOTE":
    "Unclosed double quote in CSV field. Check matching quotes and try again.",
  "err.INVALID_QUOTE_CHAR":
    'Unexpected character or quote in CSV field. Escape literal quotes as "" inside quoted fields.',
  "err.INVALID_JSON_SYNTAX":
    "Invalid JSON syntax. Fix the syntax error at the indicated line/column and try again.",
  "err.UNSUPPORTED_JSON_ROOT":
    "Unsupported JSON structure. Provide a JSON array of objects, a 2D array, or a single plain object.",
  "err.EMPTY_JSON_COLLECTION":
    "JSON collection is empty and contains no rows or columns to convert.",
  "err.RESOURCE_EXHAUSTED":
    "Conversion stopped due to browser memory or runtime limits. Reduce input size and try again.",
  "err.FILE_READ_FAILED":
    "Could not read the selected local file. Verify file permissions and try again.",
};

export const zh: typeof en = {
  toolLabel: "CSV/JSON 转换",

  // Direction segmented switch
  directionLabel: "转换方向",
  dirCsvToJson: "CSV → JSON",
  dirJsonToCsv: "JSON → CSV",

  // Core actions
  actionConvert: "转换",
  actionSwap: "交换",
  actionSwapTitle: "将当前有效结果填回输入区并自动切换方向",
  actionClear: "清空",
  actionLoadSample: "加载示例",
  actionImportFile: "导入文件",
  actionCopyResult: "复制结果",
  actionDownloadJson: "下载 .json",
  actionDownloadCsv: "下载 .csv",
  actionWordWrap: "自动换行",
  actionWordWrapTooltip: "切换软换行（仅影响视图展示，不改动实际文本）",

  // Mode-specific options
  delimiterLabel: "分隔符",
  delimiterAuto: "自动识别",
  delimiterComma: "逗号 (,)",
  delimiterTab: "制表符 (TSV)",
  delimiterSemicolon: "分号 (;)",
  delimiterPipe: "竖线 (|)",

  optionHeader: "首行表头",
  optionHeaderTitle: "将首行作为 JSON 对象键名",
  optionInferTypes: "类型推断",
  optionInferTypesTitle:
    "将 true/false、null 及安全范围数字转为对应 JSON 原生类型",
  jsonIndentLabel: "JSON 缩进",
  indent2: "2 空格",
  indent4: "4 空格",
  indentMinify: "压缩",

  nestedModeLabel: "嵌套处理",
  nestedFlatten: "点号展平",
  nestedStringify: "JSON 字符串",
  optionIncludeHeader: "包含表头",
  optionIncludeHeaderTitle: "在输出的 CSV 顶部包含表头行",
  optionExcelBom: "含 Excel BOM",
  optionExcelBomTitle: "下载 .csv 时写入 UTF-8 BOM，避免 Excel 打开中文乱码",

  // Output views
  viewLabel: "输出视图",
  viewSource: "源码视图",
  viewTable: "表格预览",
  tableEmpty: "执行转换后即可在此以表格形式预览结构化数据。",
  tableTruncated:
    "为保证流畅渲染，表格仅预览前 {{shown}} 行（共 {{total}} 行）；复制与下载包含完整数据。",

  // Panes
  inputTitleCsv: "CSV / TSV 输入",
  inputTitleJson: "JSON 输入",
  inputPlaceholderCsv:
    "在此粘贴 CSV 或 TSV 文本（或拖入本地 .csv / .tsv 文件），点击「转换」或按 Ctrl/Cmd + Enter 执行…",
  inputPlaceholderJson:
    "在此粘贴 JSON 对象数组、二维数组或单个对象（或拖入本地 .json 文件），点击「转换」或按 Ctrl/Cmd + Enter 执行…",
  outputTitleJson: "JSON 结果（只读）",
  outputTitleCsv: "CSV 结果（只读）",
  outputPlaceholderEmpty: "转换结果将在此独立展示，绝不自动覆盖左侧原始输入。",
  dropOverlay: "松开即可纯内存载入本地 .csv / .tsv / .json 文件",

  // Metrics
  metricsInput: "{{lines}} 行 · {{bytes}}",
  metricsOutput: "{{rows}} 行 × {{cols}} 列 · {{bytes}}",

  // Status & warnings
  statusProcessing: "正在浏览器本地内存中转换…",
  statusConverted: "已转换 {{rows}} 行 × {{cols}} 列",
  statusDuration: "耗时 {{ms}} ms",
  statusFailedTitle: "转换已中止",
  locationBadge: "第 {{line}} 行，第 {{column}} 列",

  "warn.BOM_STRIPPED": "已忽略开头 UTF-8 BOM",
  "warn.DUPLICATE_HEADERS_RENAMED": "已自动去重 {{count}} 个重复表头",
  "warn.EMPTY_HEADERS_FILLED": "已自动补齐 {{count}} 个空表头",
  "warn.INCONSISTENT_COLUMN_COUNT": "{{count}} 行列数不一致已自动对齐",
  "warn.SINGLE_OBJECT_WRAPPED": "单个顶层对象已按单行转换",
  "warn.FORMULA_INJECTION_RISK":
    "含表格公式前缀（=、+、-、@），用 Excel 打开导出文件前请核实",

  // Toasts
  toastCopied: "已复制到剪贴板",
  toastCopyFailed: "复制失败，请手动选中文本复制。",
  toastDownloaded: "已下载 {{filename}}",
  toastDownloadFailed: "下载失败，请重试。",
  toastSampleLoaded: "已加载示例，请点击「转换」执行。",
  toastFileLoaded: "已将本地文件载入内存，请点击「转换」执行。",
  toastSwapped: "已将结果填入输入区并切换方向，请点击「转换」执行。",
  toastCleared: "已清空输入、输出与状态，并恢复默认配置。",

  // Errors (never embed user input)
  "err.EMPTY_INPUT": "输入为空，请先提供 CSV 或 JSON 文本后再执行转换。",
  "err.INPUT_TOO_LARGE":
    "输入超出大小上限（{{maxSize}}），请缩减输入内容后重试。",
  "err.ROW_LIMIT_EXCEEDED":
    "行数超出单次转换上限（{{maxRows}} 行），请拆分数据后重试。",
  "err.INVALID_RAW_SURROGATE":
    "输入包含未配对的 UTF-16 代理项，已拒绝处理，请修正原输入后重试。",
  "err.INVALID_OPTIONS": "转换配置参数无效。",
  "err.UNCLOSED_QUOTE": "CSV 字段存在未闭合的双引号，请检查引号配对后重试。",
  "err.INVALID_QUOTE_CHAR":
    'CSV 引号外出现非法字符或未转义双引号，字段内双引号请写作 ""。',
  "err.INVALID_JSON_SYNTAX": "JSON 语法错误，请根据提示的行列位置修正后重试。",
  "err.UNSUPPORTED_JSON_ROOT":
    "不支持的 JSON 顶层结构，请提供对象数组、二维数组或单个普通对象。",
  "err.EMPTY_JSON_COLLECTION": "JSON 集合为空，没有可供转换的行或字段。",
  "err.RESOURCE_EXHAUSTED":
    "处理因浏览器内存或运行资源不足而中止，未输出部分结果；请缩减输入规模后重试。",
  "err.FILE_READ_FAILED": "读取本地文件失败，请检查文件权限后重试。",
};

i18n.addResourceBundle("en", "csvJsonTool", en);
i18n.addResourceBundle("zh-CN", "csvJsonTool", zh);

export type CsvJsonToolKey = keyof typeof en;

export function errorCodeToI18nKey(
  code: CsvJsonErrorCode | "FILE_READ_FAILED",
): CsvJsonToolKey {
  return `err.${code}` as CsvJsonToolKey;
}

export function warningCodeToI18nKey(code: CsvJsonWarningCode): CsvJsonToolKey {
  return `warn.${code}` as CsvJsonToolKey;
}

export function useCsvJsonTranslation() {
  const { i18n: instance } = useTranslation();
  const isZh = instance.resolvedLanguage === "zh-CN";
  return {
    isZh,
    t: (key: CsvJsonToolKey, options?: Record<string, unknown>) =>
      String(
        instance.t(key, {
          ns: "csvJsonTool",
          defaultValue: en[key],
          ...options,
        }),
      ),
  };
}
