/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-25 Text Find & Replace.
 * All error and status templates are self-contained and never embed raw user input.
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type {
  FindReplaceErrorCode,
  FindReplaceErrorField,
} from "../../utils/findReplace/index.ts";

export const en = {
  toolLabel: "Text Find & Replace",

  // Toolbar inputs & badges
  findLabel: "Find",
  findPlaceholder: "Find text or pattern…",
  replaceLabel: "Replace",
  replacePlaceholder: "Replace with…",
  matchBadgeCount: "{{count}} matches",
  matchBadgeZero: "0 matches",
  matchBadgeError: "Error",

  // Mode toggles
  toggleRegex: ".*",
  toggleRegexTitle: "Use Regular Expression (ECMAScript Unicode mode)",
  toggleCaseSensitive: "Aa",
  toggleCaseSensitiveTitle: "Match Case (Case-Sensitive)",
  toggleWholeWord: "ab",
  toggleWholeWordTitle: "Match Whole Word",
  toggleMultiline: "m",
  toggleMultilineTitle: "Multiline mode (^ and $ match start/end of each line)",
  toggleDotAll: "s",
  toggleDotAllTitle: "dotAll mode (. matches newline characters)",
  toggleEscapes: "\\n",
  toggleEscapesTitle:
    "Interpret escape sequences (\\n, \\r, \\t, \\\\) in replacement text",
  scopeAll: "All",
  scopeFirst: "First",
  scopeToggleTitle:
    "Switch replacement scope between All matches and First match only",

  // Right toolbar actions
  actionLoadSample: "Load Example",
  actionImportTxt: "Import .txt",
  actionClear: "Clear",

  // Panes
  inputTitle: "Original Text",
  inputPlaceholder:
    "Paste text or drop a local .txt file here for purely in-memory find & replace…",
  dropHint: "Drop a local text file to load into memory",
  outputTitle: "Output & Preview",
  viewResult: "Result",
  viewHighlight: "Highlight",
  outputPlaceholderEmpty:
    "Enter source text and a search term to preview replacements here. Original input is never overwritten automatically.",
  outputPlaceholderEmptyFind:
    "Enter a search term in the Find box above to match and replace.",
  outputPlaceholderEmptySource:
    "Enter or import source text on the left to run find & replace.",
  outputPlaceholderNoMatch:
    "No matches found. Original text is shown unchanged.",

  // Pane actions
  actionWordWrap: "Wrap",
  actionWordWrapTooltip: "Toggle soft wrapping (display only)",
  actionApplyToInput: "Use as Input",
  actionApplyToInputTitle:
    "Fill left input with current replaced text for chained multi-pass replacement",
  actionCopyResult: "Copy",
  actionDownloadTxt: "Download .txt",

  // Stats & footers
  resultSummaryBadge: "{{matches}} matches · {{lines}} lines affected",
  resultSummaryFirstBadge:
    "{{replaced}}/{{matches}} replaced · {{lines}} lines affected",
  highlightTruncatedBadge: "Preview capped at {{limit}} matches",
  deletedMarkerLabel: "Deleted match",
  zeroWidthMarkerLabel: "Zero-width insertion",
  metricsInputFooter: "{{lines}} lines · {{chars}} chars · {{bytes}}",
  metricsOutputFooter: "{{lines}} lines · {{replaced}} replaced · {{bytes}}",
  metricsIdle: "0 lines · 0 B",

  // Feedback banner
  statusFailedTitle: "Find & Replace Stopped",
  positionBadge: "Pos {{position}}",
  fieldSource: "Source text",
  fieldFind: "Find pattern",
  fieldReplacement: "Replacement text",
  fieldOptions: "Options",

  // Toasts
  toastCopied: "Copied result to clipboard",
  toastCopyFailed: "Copy failed. You can select and copy the text manually.",
  toastDownloaded: "Downloaded {{filename}}",
  toastDownloadFailed: "Download failed. Please try again.",
  toastSampleLoaded: "Sample loaded.",
  toastFileImported: "Loaded {{filename}} into memory ({{size}}).",
  toastAppliedToInput:
    "Replaced text moved to input for chained find & replace.",
  toastCleared: "Cleared inputs, output, and restored default options.",

  // Errors (never embed raw user input)
  "err.CAPABILITY_UNAVAILABLE":
    "Required browser API (TextEncoder) is unavailable. Operation stopped without external requests.",
  "err.INVALID_OPTIONS": "Invalid find & replace configuration.",
  "err.INVALID_RAW_SURROGATE":
    "{{field}} contains an unpaired UTF-16 surrogate code unit. Fix the invalid character and try again.",
  "err.INPUT_TOO_LARGE":
    "{{field}} exceeds the maximum allowed size ({{maxSize}}). Reduce input size and try again.",
  "err.INVALID_REGEX": "Invalid regular expression: {{hint}}",
  "err.TOO_MANY_MATCHES":
    "Match count exceeded the safety limit ({{maxMatches}} matches). Narrow your pattern and try again.",
  "err.EXECUTION_TIMEOUT":
    "Regular expression execution exceeded the safety time budget. Simplify the pattern and try again.",
  "err.FILE_READ_FAILED":
    "Failed to read the selected local file. Ensure it is a readable plain-text file.",
};

export const zh: typeof en = {
  toolLabel: "文本查找替换",

  // Toolbar inputs & badges
  findLabel: "查找",
  findPlaceholder: "输入查找文本或正则…",
  replaceLabel: "替换为",
  replacePlaceholder: "输入替换内容（留空则删除匹配）…",
  matchBadgeCount: "{{count}} 处匹配",
  matchBadgeZero: "0 匹配",
  matchBadgeError: "语法错误",

  // Mode toggles
  toggleRegex: ".*",
  toggleRegexTitle: "启用正则表达式模式（ECMAScript Unicode 模式）",
  toggleCaseSensitive: "Aa",
  toggleCaseSensitiveTitle: "区分大小写",
  toggleWholeWord: "ab",
  toggleWholeWordTitle: "全词匹配（英文/数字/下划线边界）",
  toggleMultiline: "m",
  toggleMultilineTitle: "多行模式（^ 与 $ 匹配每行首尾）",
  toggleDotAll: "s",
  toggleDotAllTitle: "dotAll 模式（. 可匹配换行符）",
  toggleEscapes: "\\n",
  toggleEscapesTitle: "解析替换文本中的转义符（\\n、\\r、\\t、\\\\）",
  scopeAll: "全部",
  scopeFirst: "首个",
  scopeToggleTitle: "切换替换范围：替换全部匹配 / 仅替换首个匹配",

  // Right toolbar actions
  actionLoadSample: "加载示例",
  actionImportTxt: "导入 .txt",
  actionClear: "清空",

  // Panes
  inputTitle: "原始文本",
  inputPlaceholder:
    "在此输入、粘贴原始文本，或拖入本地 .txt 文件（纯浏览器内存处理）…",
  dropHint: "松开即可将本地文本文件载入内存",
  outputTitle: "替换结果与预览（只读）",
  viewResult: "替换结果",
  viewHighlight: "高亮预览",
  outputPlaceholderEmpty:
    "输入原始文本与查找词后将在此展示替换结果，绝不自动覆盖左侧原文。",
  outputPlaceholderEmptyFind: "请在上方「查找」框中输入查找内容。",
  outputPlaceholderEmptySource: "请在左侧输入或导入原始文本。",
  outputPlaceholderNoMatch: "未找到匹配项，原文保持不变。",

  // Pane actions
  actionWordWrap: "自动换行",
  actionWordWrapTooltip: "切换视图软换行（不影响复制与下载内容）",
  actionApplyToInput: "回填到输入区",
  actionApplyToInputTitle: "将当前替换结果填入左侧输入区，便于多轮链式查找替换",
  actionCopyResult: "复制结果",
  actionDownloadTxt: "下载 .txt",

  // Stats & footers
  resultSummaryBadge: "匹配 {{matches}} 处 · 影响 {{lines}} 行",
  resultSummaryFirstBadge:
    "已替换 {{replaced}}/{{matches}} 处 · 影响 {{lines}} 行",
  highlightTruncatedBadge: "高亮预览上限 {{limit}} 处（已截断）",
  deletedMarkerLabel: "已删除匹配片段",
  zeroWidthMarkerLabel: "零宽位置插入",
  metricsInputFooter: "{{lines}} 行 · {{chars}} 字符 · {{bytes}}",
  metricsOutputFooter: "{{lines}} 行 · 替换 {{replaced}} 处 · {{bytes}}",
  metricsIdle: "0 行 · 0 B",

  // Feedback banner
  statusFailedTitle: "查找替换已中止",
  positionBadge: "位置 {{position}}",
  fieldSource: "原始文本",
  fieldFind: "查找内容",
  fieldReplacement: "替换内容",
  fieldOptions: "配置项",

  // Toasts
  toastCopied: "已复制结果到剪贴板",
  toastCopyFailed: "复制失败，请手动选中文本复制。",
  toastDownloaded: "已下载 {{filename}}",
  toastDownloadFailed: "下载失败，请重试。",
  toastSampleLoaded: "已加载示例文本。",
  toastFileImported: "已载入本地文件 {{filename}}（{{size}}）。",
  toastAppliedToInput: "已回填到左侧输入区，可继续下一轮查找替换。",
  toastCleared: "已清空输入、查找替换条件与结果，并恢复默认配置。",

  // Errors (never embed raw user input)
  "err.CAPABILITY_UNAVAILABLE":
    "当前浏览器缺少必需的本地能力（TextEncoder），已停止处理且不发起外部请求。",
  "err.INVALID_OPTIONS": "查找替换配置参数无效。",
  "err.INVALID_RAW_SURROGATE":
    "{{field}}包含未配对的 UTF-16 代理项，已拒绝处理，请修正后重试。",
  "err.INPUT_TOO_LARGE":
    "{{field}}超出大小上限（{{maxSize}}），请缩减内容后重试。",
  "err.INVALID_REGEX": "正则表达式语法错误：{{hint}}",
  "err.TOO_MANY_MATCHES":
    "匹配条目超出安全上限（{{maxMatches}} 处），请缩小查找范围后重试。",
  "err.EXECUTION_TIMEOUT": "正则匹配超出安全时间预算，请简化表达式后重试。",
  "err.FILE_READ_FAILED": "本地文件读取失败，请确认文件为可读的纯文本文件。",
};

i18n.addResourceBundle("en", "findReplaceTool", en);
i18n.addResourceBundle("zh-CN", "findReplaceTool", zh);

export type FindReplaceToolKey = keyof typeof en;

export function errorCodeToI18nKey(
  code: FindReplaceErrorCode | "FILE_READ_FAILED",
): FindReplaceToolKey {
  return `err.${code}` as FindReplaceToolKey;
}

export function fieldToI18nKey(
  field?: FindReplaceErrorField,
): FindReplaceToolKey {
  if (field === "find") return "fieldFind";
  if (field === "replacement") return "fieldReplacement";
  if (field === "options") return "fieldOptions";
  return "fieldSource";
}

export function useFindReplaceTranslation() {
  const { i18n: instance } = useTranslation();
  return {
    isZh: instance.resolvedLanguage === "zh-CN",
    t: (key: FindReplaceToolKey, options?: Record<string, unknown>) =>
      String(
        instance.t(key, {
          ns: "findReplaceTool",
          defaultValue: en[key],
          ...options,
        }),
      ),
  };
}
