/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-22 Whitespace & Empty Line Cleaner.
 * All error and status templates are self-contained and never embed raw user input.
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type {
  EmptyLineMode,
  LineEndingMode,
  LineTrimMode,
  TabHandlingMode,
  WhitespaceCleanErrorCode,
} from "../../utils/whitespaceCleaner/index.ts";

export const en = {
  toolLabel: "Whitespace & Empty Line Cleaner",

  // Toolbar controls
  emptyLinesLabel: "Empty Lines",
  lineTrimLabel: "Line Trim",
  toggleWhitespaceOnly: "Blank = Empty",
  toggleWhitespaceOnlyTitle:
    "Treat lines containing only spaces or tabs as empty lines",
  toggleCollapseInline: "Collapse Inline",
  toggleCollapseInlineTitle:
    "Collapse consecutive inline spaces/tabs into a single space",
  toggleNormalizeUnicode: "Unicode Spaces",
  toggleNormalizeUnicodeTitle:
    "Convert full-width spaces (\\u3000), NBSP (\\u00A0), and zero-width spaces",
  toggleTrimEdges: "Trim Edges",
  toggleTrimEdgesTitle:
    "Remove leading and trailing empty lines from the entire document",
  actionMoreOptions: "More",
  actionMoreOptionsTitle: "Tab conversion and output line endings",
  popoverTitle: "Tab & Line Ending Options",
  tabHandlingLabel: "Tab Handling",
  tabSizeLabel: "Tab Width",
  tabSizeOption: "{{size}} spaces",
  eolLabel: "Output EOL",
  actionLoadSample: "Load Example",
  actionImportTxt: "Import .txt",
  actionClear: "Clear",

  // Empty line modes
  "emptyMode.remove-all": "Remove All Empty",
  "emptyMode.collapse": "Collapse Consecutive",
  "emptyMode.keep": "Keep All Empty",

  // Line trim modes
  "trimMode.trim-both": "Trim Both Ends",
  "trimMode.trim-start": "Trim Line Start",
  "trimMode.trim-end": "Trim Line End",
  "trimMode.none": "No Trim",

  // Tab handling modes
  "tabMode.keep": "Keep Original",
  "tabMode.tab-to-spaces": "Tabs → Spaces",
  "tabMode.spaces-to-tab": "Leading Spaces → Tabs",

  // Line ending modes
  "eol.lf": "LF (\\n)",
  "eol.crlf": "CRLF (\\r\\n)",
  "eol.preserve": "Preserve Input",

  // Panes
  inputTitle: "Original Text",
  inputPlaceholder:
    "Paste text or drop a local .txt file here to clean empty lines and normalize whitespace purely in memory…",
  dropHint: "Drop a local text file to load into memory",
  outputTitle: "Cleaned Result",
  outputPlaceholderEmpty:
    "Cleaned text appears here. Original input is never overwritten automatically.",
  actionWordWrap: "Wrap",
  actionWordWrapTooltip: "Toggle soft wrapping (display only)",
  actionApplyToInput: "Use as Input",
  actionApplyToInputTitle:
    "Replace left input with the cleaned result for chained processing",
  actionCopyResult: "Copy",
  actionDownloadTxt: "Download .txt",

  // Stats & footers
  resultSummaryBadge: "{{output}} lines · -{{empty}} empty · -{{chars}} chars",
  metricsInputFooter: "{{lines}} lines · {{chars}} chars · {{bytes}}",
  metricsOutputFooter: "{{lines}} lines · {{modified}} modified · {{bytes}}",
  metricsIdle: "0 lines · 0 B",
  bomStrippedBadge: "UTF-8 BOM stripped",

  // Feedback banner
  statusFailedTitle: "Cleaning Stopped",
  positionBadge: "Pos {{position}}",

  // Toasts
  toastCopied: "Copied cleaned text to clipboard",
  toastCopyFailed: "Copy failed. You can select and copy the text manually.",
  toastDownloaded: "Downloaded {{filename}}",
  toastDownloadFailed: "Download failed. Please try again.",
  toastSampleLoaded: "Sample loaded.",
  toastFileImported: "Loaded {{filename}} into memory ({{size}}).",
  toastAppliedToInput: "Result moved to input for chained processing.",
  toastCleared: "Cleared input, result, and restored default options.",

  // Errors (never embed raw input)
  "err.CAPABILITY_UNAVAILABLE":
    "Required browser text encoding capability (TextEncoder) is unavailable in this environment.",
  "err.INVALID_OPTIONS":
    "Cleaning options are invalid. Reset options or reload the page and try again.",
  "err.INVALID_RAW_SURROGATE":
    "Input contains an unpaired UTF-16 surrogate code unit. Fix the encoding before cleaning.",
  "err.INPUT_TOO_LARGE":
    "Input exceeds the {{maxSize}} local memory safety limit. Split the text into smaller chunks and try again.",
  "err.TOO_MANY_LINES":
    "Input exceeds the {{maxLines}} line safety limit. Split the text into smaller chunks and try again.",
  "err.FILE_READ_FAILED":
    "Unable to read the selected local file. Make sure it is a readable plain text file.",
};

export type WhitespaceCleanerTranslationKey = keyof typeof en;

export const zhCN: Record<WhitespaceCleanerTranslationKey, string> = {
  toolLabel: "去除空行 / 空白整理",

  // Toolbar controls
  emptyLinesLabel: "空行",
  lineTrimLabel: "首尾修剪",
  toggleWhitespaceOnly: "仅空白视为空行",
  toggleWhitespaceOnlyTitle: "将仅含空格或制表符（Tab）的行视为空行",
  toggleCollapseInline: "折叠行内空格",
  toggleCollapseInlineTitle: "将行内连续多个空格/Tab 折叠为单个半角空格",
  toggleNormalizeUnicode: "特殊空格转半角",
  toggleNormalizeUnicodeTitle:
    "将全角空格（\\u3000）、不间断空格（\\u00A0）转为半角空格并清理零宽空格",
  toggleTrimEdges: "去全文首尾空行",
  toggleTrimEdgesTitle: "移除全文开头与结尾的多余空行",
  actionMoreOptions: "更多",
  actionMoreOptionsTitle: "Tab 转换与输出换行符设置",
  popoverTitle: "Tab 与换行符配置",
  tabHandlingLabel: "Tab 转换",
  tabSizeLabel: "Tab 宽度",
  tabSizeOption: "{{size}} 空格",
  eolLabel: "输出换行符",
  actionLoadSample: "加载示例",
  actionImportTxt: "导入 .txt",
  actionClear: "清空",

  // Empty line modes
  "emptyMode.remove-all": "移除全部空行",
  "emptyMode.collapse": "合并连续空行",
  "emptyMode.keep": "保留空行",

  // Line trim modes
  "trimMode.trim-both": "去除首尾",
  "trimMode.trim-start": "仅去行首",
  "trimMode.trim-end": "仅去行尾",
  "trimMode.none": "不修剪",

  // Tab handling modes
  "tabMode.keep": "保持原样",
  "tabMode.tab-to-spaces": "Tab → 空格",
  "tabMode.spaces-to-tab": "行首空格 → Tab",

  // Line ending modes
  "eol.lf": "LF (\\n)",
  "eol.crlf": "CRLF (\\r\\n)",
  "eol.preserve": "保持原换行",

  // Panes
  inputTitle: "原始文本",
  inputPlaceholder:
    "粘贴需要整理的文本，或拖入本地 .txt 文件（纯浏览器内存处理，不上传）…",
  dropHint: "松开以纯内存载入本地文本文件",
  outputTitle: "整理结果",
  outputPlaceholderEmpty:
    "整理后的文本将在此只读展示，绝不自动覆盖左侧原始输入。",
  actionWordWrap: "自动换行",
  actionWordWrapTooltip: "切换软换行显示（仅影响视觉排版）",
  actionApplyToInput: "回填到输入区",
  actionApplyToInputTitle: "将当前整理结果回填至左侧输入区，便于链式二次处理",
  actionCopyResult: "复制结果",
  actionDownloadTxt: "下载 .txt",

  // Stats & footers
  resultSummaryBadge:
    "输出 {{output}} 行 · 移除空行 {{empty}} 行 · 减少 {{chars}} 字符",
  metricsInputFooter: "{{lines}} 行 · {{chars}} 字符 · {{bytes}}",
  metricsOutputFooter: "{{lines}} 行 · 改动 {{modified}} 行 · {{bytes}}",
  metricsIdle: "0 行 · 0 B",
  bomStrippedBadge: "已剥离 UTF-8 BOM",

  // Feedback banner
  statusFailedTitle: "处理已停止",
  positionBadge: "位置 {{position}}",

  // Toasts
  toastCopied: "已复制整理结果到剪贴板",
  toastCopyFailed: "复制失败，请手动选中结果文本复制。",
  toastDownloaded: "已下载 {{filename}}",
  toastDownloadFailed: "下载失败，请重试。",
  toastSampleLoaded: "已加载示例文本。",
  toastFileImported: "已将 {{filename}} 载入内存（{{size}}）。",
  toastAppliedToInput: "已将结果回填到输入区，可继续二次整理。",
  toastCleared: "已清空输入、结果，并恢复默认整理选项。",

  // Errors (never embed raw input)
  "err.CAPABILITY_UNAVAILABLE":
    "当前浏览器环境缺少必需的文本编码能力（TextEncoder），无法执行处理。",
  "err.INVALID_OPTIONS": "空白整理参数无效，请重置选项或刷新页面后重试。",
  "err.INVALID_RAW_SURROGATE":
    "输入包含未配对的 UTF-16 代理项，请修正文本编码后重试。",
  "err.INPUT_TOO_LARGE":
    "输入超出 {{maxSize}} 本地内存安全上限，请拆分文本后重试。",
  "err.TOO_MANY_LINES": "输入超过 {{maxLines}} 行安全上限，请拆分文本后重试。",
  "err.FILE_READ_FAILED": "无法读取所选本地文件，请确认其为可读的纯文本文件。",
};

const NAMESPACE = "whitespaceCleaner";

let resourcesRegistered = false;

function ensureResources(): void {
  if (resourcesRegistered) return;
  if (!i18n.hasResourceBundle("en", NAMESPACE)) {
    i18n.addResourceBundle("en", NAMESPACE, en, true, false);
  }
  if (!i18n.hasResourceBundle("zh-CN", NAMESPACE)) {
    i18n.addResourceBundle("zh-CN", NAMESPACE, zhCN, true, false);
  }
  resourcesRegistered = true;
}

export function useWhitespaceCleanerTranslation() {
  ensureResources();
  return useTranslation(NAMESPACE);
}

export function emptyModeToI18nKey(
  mode: EmptyLineMode,
): WhitespaceCleanerTranslationKey {
  return `emptyMode.${mode}` as WhitespaceCleanerTranslationKey;
}

export function trimModeToI18nKey(
  mode: LineTrimMode,
): WhitespaceCleanerTranslationKey {
  return `trimMode.${mode}` as WhitespaceCleanerTranslationKey;
}

export function tabModeToI18nKey(
  mode: TabHandlingMode,
): WhitespaceCleanerTranslationKey {
  return `tabMode.${mode}` as WhitespaceCleanerTranslationKey;
}

export function eolModeToI18nKey(
  mode: LineEndingMode,
): WhitespaceCleanerTranslationKey {
  return `eol.${mode}` as WhitespaceCleanerTranslationKey;
}

export function errorCodeToI18nKey(
  code: WhitespaceCleanErrorCode | "FILE_READ_FAILED",
): WhitespaceCleanerTranslationKey {
  return `err.${code}` as WhitespaceCleanerTranslationKey;
}
