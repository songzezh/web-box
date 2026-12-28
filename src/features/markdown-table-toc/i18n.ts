/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-24 Markdown Table / TOC Generator.
 * All status and error messages are self-contained and never echo raw user input.
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type { MarkdownTableTocErrorCode } from "../../utils/markdownTableToc/index.ts";

export const en = {
  toolLabel: "Markdown Table & TOC Generator",

  // Mode switcher
  modeTable: "Table",
  modeToc: "TOC",
  modeSwitcherLabel: "Generator mode",

  // Table toolbar
  formatAligned: "Aligned",
  formatCompact: "Compact",
  formatGroupLabel: "Table format",
  actionImportData: "Import CSV/TSV/MD",
  actionSample: "Example",
  actionReset: "Reset",

  // Table editor pane
  tableEditorTitle: "Visual Table Editor",
  addRow: "Add Row",
  addCol: "Add Col",
  transpose: "Transpose",
  tableDimensions: "{{rows}} rows × {{cols}} cols",
  headerPlaceholder: "Header {{index}}",
  cellPlaceholder: "Cell",
  alignNone: "Default alignment (click to cycle)",
  alignLeft: "Left aligned (click to cycle)",
  alignCenter: "Center aligned (click to cycle)",
  alignRight: "Right aligned (click to cycle)",
  deleteCol: "Delete column {{index}}",
  insertRowBelow: "Insert row below",
  deleteRow: "Delete row {{index}}",
  tableHint: "Tab / Shift+Tab to move · Enter for next row · Paste Excel/TSV directly into any cell",

  // Table output pane
  outputSource: "Markdown Source",
  outputPreview: "Table Preview",
  actionCopy: "Copy",
  actionDownloadMd: "Download .md",

  // Import modal
  importModalTitle: "Import Table Data",
  importTabDelimited: "CSV / TSV",
  importTabMarkdown: "Markdown Table",
  importDelimiterLabel: "Delimiter",
  delimiterAuto: "Auto-detect",
  delimiterTab: "Tab (TSV / Excel)",
  delimiterComma: "Comma (CSV)",
  delimiterSemicolon: "Semicolon (;)",
  importDelimitedPlaceholder:
    "Paste cells copied from Excel / Google Sheets (TSV) or standard CSV text…",
  importMarkdownPlaceholder:
    "Paste an existing GFM Markdown table to edit visually…",
  importCancel: "Cancel",
  importConfirm: "Parse & Load",

  // TOC toolbar
  tocRangeLabel: "Levels",
  tocStyleLabel: "Marker",
  tocIndentLabel: "Indent",
  tocIndent2: "2 spaces",
  tocIndent4: "4 spaces",
  tocLinksToggle: "Links",
  tocLinksTitle: "Toggle standard anchor links [Title](#slug) vs plain outline",
  actionImportMd: "Import .md",
  actionClear: "Clear",

  // TOC panes
  tocInputTitle: "Markdown Source",
  tocInputPlaceholder:
    "Paste Markdown text here or drag & drop a local .md / .txt file (fenced code blocks are automatically skipped)…",
  tocDropHint: "Drop a local .md / .txt file to load into memory",
  tocStatLines: "{{count}} lines",
  tocStatHeadings: "{{count}} headings",
  tocOutputTitle: "Generated TOC",
  tocSummary: "Extracted {{count}} headings (H{{min}}–H{{max}})",
  tocSummaryEmpty: "No matching headings (H{{min}}–H{{max}})",
  actionCopyToc: "Copy TOC",
  actionCopyFullDoc: "Copy Full Doc",
  tocEmptyInputHint:
    "Paste Markdown on the left or click Example to generate a clean Table of Contents.",
  tocNoHeadingsHint:
    "No headings found within H{{min}}–H{{max}}. Try adjusting the level range or adding ATX headings (# ~ ######).",

  // Errors
  errorTitle: "Operation Stopped",
  errorInvalidInput: "Input must be a valid text string.",
  errorEmptyInput: "Please provide non-empty content before parsing.",
  errorInputTooLarge: "Input exceeds the {{max}} safety limit. Reduce input size and try again.",
  errorUnpairedSurrogate:
    "Input contains an unpaired UTF-16 surrogate at character {{position}}.",
  errorInvalidTableFormat:
    "Could not recognize a valid GFM Markdown table (requires header and separator row).",
  errorTableDimensionLimit:
    "Table exceeds the safe editor limit ({{maxRows}} rows × {{maxCols}} columns).",
  errorInvalidHeadingRange: "Minimum heading level cannot exceed maximum heading level.",
  errorFileReadFailed: "Could not read the selected local file.",

  // Toasts
  toastTableSampleLoaded: "Loaded sample table.",
  toastTocSampleLoaded: "Loaded sample Markdown document.",
  toastTableReset: "Table reset to default grid.",
  toastTocCleared: "Markdown source cleared.",
  toastTableImported: "Imported {{rows}} rows × {{cols}} cols.",
  toastTablePastedGrid: "Filled {{rows}} × {{cols}} cells from clipboard.",
  toastTableTransposed: "Transposed table rows and columns.",
  toastFileImported: "Loaded {{filename}} into memory ({{size}}).",
  toastCopiedTable: "Copied Markdown table.",
  toastCopiedToc: "Copied Markdown TOC.",
  toastCopiedFullDoc: "Copied full document with TOC inserted.",
  toastCopyFailed: "Copy failed. Please select and copy manually.",
  toastDownloaded: "Downloaded {{filename}}.",
  toastDownloadFailed: "Download failed. Please try again.",
} as const;

export const zhCN: Record<keyof typeof en, string> = {
  toolLabel: "Markdown 表格 / 目录生成",

  // Mode switcher
  modeTable: "表格生成",
  modeToc: "目录生成",
  modeSwitcherLabel: "生成模式",

  // Table toolbar
  formatAligned: "对齐美化",
  formatCompact: "紧凑",
  formatGroupLabel: "表格格式",
  actionImportData: "粘贴 CSV/TSV/MD",
  actionSample: "示例",
  actionReset: "重置",

  // Table editor pane
  tableEditorTitle: "可视化表格编辑",
  addRow: "添加行",
  addCol: "添加列",
  transpose: "转置行列",
  tableDimensions: "{{rows}} 行 × {{cols}} 列",
  headerPlaceholder: "表头 {{index}}",
  cellPlaceholder: "单元格",
  alignNone: "默认对齐（点击切换）",
  alignLeft: "左对齐（点击切换）",
  alignCenter: "居中对齐（点击切换）",
  alignRight: "右对齐（点击切换）",
  deleteCol: "删除第 {{index}} 列",
  insertRowBelow: "在下方插入行",
  deleteRow: "删除第 {{index}} 行",
  tableHint: "Tab / Shift+Tab 切换单元格 · Enter 跳至下一行 · 支持直接粘贴 Excel/TSV 多行多列数据",

  // Table output pane
  outputSource: "Markdown 源码",
  outputPreview: "表格渲染预览",
  actionCopy: "复制",
  actionDownloadMd: "下载 .md",

  // Import modal
  importModalTitle: "导入表格数据",
  importTabDelimited: "CSV / TSV",
  importTabMarkdown: "Markdown 表格",
  importDelimiterLabel: "分隔符",
  delimiterAuto: "自动识别",
  delimiterTab: "制表符（TSV / Excel）",
  delimiterComma: "逗号（CSV）",
  delimiterSemicolon: "分号（;）",
  importDelimitedPlaceholder:
    "粘贴从 Excel / Google Sheets 复制的 TSV 数据，或标准 CSV 文本…",
  importMarkdownPlaceholder:
    "粘贴已有的 GFM Markdown 表格，反向解析为可视化网格编辑…",
  importCancel: "取消",
  importConfirm: "解析并载入",

  // TOC toolbar
  tocRangeLabel: "层级",
  tocStyleLabel: "符号",
  tocIndentLabel: "缩进",
  tocIndent2: "2 空格",
  tocIndent4: "4 空格",
  tocLinksToggle: "含锚点链接",
  tocLinksTitle: "切换生成标准锚点链接 [标题](#slug) 或纯文本大纲",
  actionImportMd: "导入 .md",
  actionClear: "清空",

  // TOC panes
  tocInputTitle: "Markdown 原文",
  tocInputPlaceholder:
    "在此输入或粘贴 Markdown 原文，或直接拖入本地 .md / .txt 文件（自动跳过代码块内 # 注释）…",
  tocDropHint: "松开即可在内存中载入本地 .md / .txt 文件",
  tocStatLines: "{{count}} 行",
  tocStatHeadings: "{{count}} 个标题",
  tocOutputTitle: "实时 TOC 输出",
  tocSummary: "已提取 {{count}} 个标题，H{{min}}~H{{max}}",
  tocSummaryEmpty: "未检测到 H{{min}}~H{{max}} 标题",
  actionCopyToc: "复制目录",
  actionCopyFullDoc: "复制完整文档",
  tocEmptyInputHint:
    "在左侧粘贴 Markdown 原文或点击顶部「示例」，即可实时提取生成目录。",
  tocNoHeadingsHint:
    "当前原文中未检测到 H{{min}}~H{{max}} 范围内的标题，可调整层级范围或补充 # 标题。",

  // Errors
  errorTitle: "处理已中止",
  errorInvalidInput: "输入内容必须为有效文本。",
  errorEmptyInput: "请先输入或粘贴非空内容。",
  errorInputTooLarge: "输入体积超过 {{max}} 安全上限，请精简后重试。",
  errorUnpairedSurrogate: "输入在第 {{position}} 个字符处包含未配对的 UTF-16 代理项。",
  errorInvalidTableFormat: "未识别到合法的 GFM Markdown 表格（需包含表头行与对齐分隔行）。",
  errorTableDimensionLimit: "表格规模超过安全编辑上限（{{maxRows}} 行 × {{maxCols}} 列）。",
  errorInvalidHeadingRange: "最小标题层级不能大于最大标题层级。",
  errorFileReadFailed: "无法读取所选本地文件。",

  // Toasts
  toastTableSampleLoaded: "已载入示例表格。",
  toastTocSampleLoaded: "已载入示例 Markdown 文档。",
  toastTableReset: "已重置为默认表格。",
  toastTocCleared: "已清空 Markdown 原文。",
  toastTableImported: "已导入 {{rows}} 行 × {{cols}} 列。",
  toastTablePastedGrid: "已自动填充 {{rows}} × {{cols}} 单元格。",
  toastTableTransposed: "已完成行列转置。",
  toastFileImported: "已在内存中载入 {{filename}}（{{size}}）。",
  toastCopiedTable: "已复制 Markdown 表格。",
  toastCopiedToc: "已复制 Markdown 目录。",
  toastCopiedFullDoc: "已复制插入目录后的完整文档。",
  toastCopyFailed: "复制失败，请手动选中文本复制。",
  toastDownloaded: "已下载 {{filename}}。",
  toastDownloadFailed: "下载失败，请重试。",
};

const NS = "markdownTableToc";

if (!i18n.hasResourceBundle("en", NS)) {
  i18n.addResourceBundle("en", NS, en, true, true);
}
if (!i18n.hasResourceBundle("zh-CN", NS)) {
  i18n.addResourceBundle("zh-CN", NS, zhCN, true, true);
}

export function useMarkdownTableTocTranslation() {
  return useTranslation(NS);
}

export type MarkdownTableTocErrorKey =
  | "errorInvalidInput"
  | "errorEmptyInput"
  | "errorInputTooLarge"
  | "errorUnpairedSurrogate"
  | "errorInvalidTableFormat"
  | "errorTableDimensionLimit"
  | "errorInvalidHeadingRange"
  | "errorFileReadFailed";

export function errorCodeToKey(
  code: MarkdownTableTocErrorCode | "FILE_READ_FAILED",
): MarkdownTableTocErrorKey {
  switch (code) {
    case "INVALID_INPUT":
      return "errorInvalidInput";
    case "EMPTY_INPUT":
      return "errorEmptyInput";
    case "INPUT_TOO_LARGE":
      return "errorInputTooLarge";
    case "UNPAIRED_SURROGATE":
      return "errorUnpairedSurrogate";
    case "INVALID_TABLE_FORMAT":
      return "errorInvalidTableFormat";
    case "TABLE_DIMENSION_LIMIT":
      return "errorTableDimensionLimit";
    case "INVALID_HEADING_RANGE":
      return "errorInvalidHeadingRange";
    case "FILE_READ_FAILED":
      return "errorFileReadFailed";
  }
}
