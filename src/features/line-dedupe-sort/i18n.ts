/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-21 Text Line Deduplicate & Sort.
 * All error and status templates are self-contained and never embed raw user input.
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type {
  DedupeMode,
  LineEndingMode,
  LineProcessErrorCode,
  SortMode,
} from "../../utils/lineDedupeSort/index.ts";

export const en = {
  toolLabel: "Text Line Deduplicate & Sort",

  // Toolbar controls
  dedupeLabel: "Dedupe",
  sortLabel: "Sort",
  eolLabel: "EOL",
  toggleCaseSensitive: "Case Sensitive",
  toggleCaseSensitiveTitle:
    "Distinguish uppercase and lowercase when comparing lines",
  toggleTrim: "Trim",
  toggleTrimTitle:
    "Trim leading/trailing whitespace before comparing and outputting lines",
  toggleRemoveEmpty: "Drop Empty",
  toggleRemoveEmptyTitle: "Remove empty and whitespace-only lines",
  toggleAutoRun: "Auto",
  toggleAutoRunTitle:
    "Automatically process deferred input on edits (turn off for huge texts)",
  actionRun: "Run",
  actionLoadSample: "Load Example",
  actionImportTxt: "Import .txt",
  actionClear: "Clear",

  // Dedupe modes
  "dedupe.none": "No Dedupe",
  "dedupe.keep-first": "Keep First",
  "dedupe.keep-last": "Keep Last",
  "dedupe.only-duplicates": "Only Duplicates",
  "dedupe.only-unique": "Only Unique",

  // Sort modes
  "sort.none": "Original Order",
  "sort.lex-asc": "A → Z (Lexical)",
  "sort.lex-desc": "Z → A (Lexical)",
  "sort.natural-asc": "Natural (2 < 10)",
  "sort.natural-desc": "Natural (10 > 2)",
  "sort.length-asc": "Length (Short → Long)",
  "sort.length-desc": "Length (Long → Short)",
  "sort.numeric-asc": "Numeric (Low → High)",
  "sort.numeric-desc": "Numeric (High → Low)",
  "sort.reverse": "Reverse Lines",

  // Line ending modes
  "eol.preserve-lf": "LF (Preserve End)",
  "eol.lf": "LF (\\n)",
  "eol.crlf": "CRLF (\\r\\n)",

  // Panes
  inputTitle: "Original Lines",
  inputPlaceholder:
    "Paste multi-line text or drop a local .txt file here to deduplicate and sort purely in memory…",
  dropHint: "Drop a local text file to load into memory",
  outputTitle: "Processed Result",
  outputPlaceholderEmpty:
    "Processed lines appear here. Original input is never overwritten automatically.",
  actionWordWrap: "Wrap",
  actionWordWrapTooltip: "Toggle soft wrapping (display only)",
  actionApplyToInput: "Use as Input",
  actionApplyToInputTitle:
    "Replace left input with the current result for chained processing",
  actionCopyResult: "Copy",
  actionDownloadTxt: "Download .txt",

  // Stats & footers
  resultSummaryBadge: "{{output}} lines · -{{dupes}} dupes · -{{empty}} empty",
  metricsInputFooter: "{{lines}} lines · {{chars}} chars · {{bytes}}",
  metricsOutputFooter: "{{lines}} lines · {{unique}} unique · {{bytes}}",
  metricsIdle: "0 lines · 0 B",
  bomStrippedBadge: "UTF-8 BOM stripped",

  // Feedback banner
  statusProcessing: "Processing lines locally in browser memory…",
  statusFailedTitle: "Processing Stopped",
  positionBadge: "Pos {{position}}",

  // Toasts
  toastCopied: "Copied result to clipboard",
  toastCopyFailed: "Copy failed. You can select and copy the text manually.",
  toastDownloaded: "Downloaded {{filename}}",
  toastDownloadFailed: "Download failed. Please try again.",
  toastSampleLoaded: "Sample loaded.",
  toastFileImported: "Loaded {{filename}} into memory ({{size}}).",
  toastAppliedToInput: "Result moved to input for chained processing.",
  toastCleared: "Cleared input, result, and restored default options.",

  // Errors (never embed raw input)
  "err.CAPABILITY_UNAVAILABLE":
    "Required browser API (TextEncoder / Intl.Collator) is unavailable. Operation stopped without external requests.",
  "err.INVALID_OPTIONS": "Invalid deduplication or sorting configuration.",
  "err.INVALID_RAW_SURROGATE":
    "Input contains an unpaired UTF-16 surrogate code unit. Fix the invalid character before processing.",
  "err.INPUT_TOO_LARGE":
    "Input exceeds the maximum allowed size ({{maxSize}}). Reduce input size and try again.",
  "err.TOO_MANY_LINES":
    "Input exceeds the maximum allowed line count ({{maxLines}} lines). Split the input and try again.",
  "err.FILE_READ_FAILED":
    "Failed to read the selected local file. Ensure it is a readable plain-text file.",
};

export const zh: typeof en = {
  toolLabel: "文本行去重/排序",

  // Toolbar controls
  dedupeLabel: "去重",
  sortLabel: "排序",
  eolLabel: "换行",
  toggleCaseSensitive: "区分大小写",
  toggleCaseSensitiveTitle: "比较文本行时区分大小写字母",
  toggleTrim: "去除首尾空白",
  toggleTrimTitle: "比较与输出前裁剪每行首尾空白字符",
  toggleRemoveEmpty: "移除空行",
  toggleRemoveEmptyTitle: "移除空行与纯空白行",
  toggleAutoRun: "实时",
  toggleAutoRunTitle:
    "输入或调整配置后延迟自动计算（超大文本可关闭改为手动执行）",
  actionRun: "执行",
  actionLoadSample: "加载示例",
  actionImportTxt: "导入 .txt",
  actionClear: "清空",

  // Dedupe modes
  "dedupe.none": "不去重",
  "dedupe.keep-first": "保留首次出现",
  "dedupe.keep-last": "保留末次出现",
  "dedupe.only-duplicates": "仅提取重复行",
  "dedupe.only-unique": "仅保留唯一行",

  // Sort modes
  "sort.none": "保持原顺序",
  "sort.lex-asc": "字典序升序 (A → Z)",
  "sort.lex-desc": "字典序降序 (Z → A)",
  "sort.natural-asc": "自然排序升序 (2 < 10)",
  "sort.natural-desc": "自然排序降序 (10 > 2)",
  "sort.length-asc": "按行长升序",
  "sort.length-desc": "按行长降序",
  "sort.numeric-asc": "按数值升序",
  "sort.numeric-desc": "按数值降序",
  "sort.reverse": "倒序反转",

  // Line ending modes
  "eol.preserve-lf": "LF (保留末尾换行)",
  "eol.lf": "LF (\\n)",
  "eol.crlf": "CRLF (\\r\\n)",

  // Panes
  inputTitle: "原始文本行",
  inputPlaceholder:
    "在此输入、粘贴多行文本，或直接拖入本地 .txt 文件（纯浏览器内存处理）…",
  dropHint: "松开即可将本地文本文件载入内存",
  outputTitle: "处理结果（只读）",
  outputPlaceholderEmpty: "处理结果将在此独立展示，绝不自动覆盖左侧原始输入。",
  actionWordWrap: "自动换行",
  actionWordWrapTooltip: "切换视图软换行（不影响复制与下载内容）",
  actionApplyToInput: "回填至输入区",
  actionApplyToInputTitle: "将当前处理结果填入左侧输入区，便于二次链式处理",
  actionCopyResult: "复制结果",
  actionDownloadTxt: "下载 .txt",

  // Stats & footers
  resultSummaryBadge: "{{output}} 行 · 去重 {{dupes}} 行 · 清空行 {{empty}} 行",
  metricsInputFooter: "{{lines}} 行 · {{chars}} 字符 · {{bytes}}",
  metricsOutputFooter: "{{lines}} 行 · 唯一 {{unique}} 行 · {{bytes}}",
  metricsIdle: "0 行 · 0 B",
  bomStrippedBadge: "已移除 UTF-8 BOM",

  // Feedback banner
  statusProcessing: "正在浏览器本地内存中处理…",
  statusFailedTitle: "处理已中止",
  positionBadge: "位置 {{position}}",

  // Toasts
  toastCopied: "已复制结果到剪贴板",
  toastCopyFailed: "复制失败，请手动选中文本复制。",
  toastDownloaded: "已下载 {{filename}}",
  toastDownloadFailed: "下载失败，请重试。",
  toastSampleLoaded: "已加载示例文本。",
  toastFileImported: "已载入本地文件 {{filename}}（{{size}}）。",
  toastAppliedToInput: "已回填至左侧输入区，可继续二次处理。",
  toastCleared: "已清空输入、结果与错误状态，并恢复默认配置。",

  // Errors (never embed raw input)
  "err.CAPABILITY_UNAVAILABLE":
    "当前浏览器缺少必需的本地能力（TextEncoder / Intl.Collator），已停止处理且不发起外部请求。",
  "err.INVALID_OPTIONS": "去重或排序配置参数无效。",
  "err.INVALID_RAW_SURROGATE":
    "输入包含未配对的 UTF-16 代理项，已拒绝处理，请修正原输入后重试。",
  "err.INPUT_TOO_LARGE": "输入超出大小上限（{{maxSize}}），请缩减内容后重试。",
  "err.TOO_MANY_LINES":
    "输入超出最大行数上限（{{maxLines}} 行），请拆分内容后重试。",
  "err.FILE_READ_FAILED": "本地文件读取失败，请确认文件为可读的纯文本文件。",
};

i18n.addResourceBundle("en", "lineDedupeSortTool", en);
i18n.addResourceBundle("zh-CN", "lineDedupeSortTool", zh);

export type LineDedupeSortToolKey = keyof typeof en;

export function errorCodeToI18nKey(
  code: LineProcessErrorCode | "FILE_READ_FAILED",
): LineDedupeSortToolKey {
  return `err.${code}` as LineDedupeSortToolKey;
}

export function dedupeModeToI18nKey(mode: DedupeMode): LineDedupeSortToolKey {
  return `dedupe.${mode}` as LineDedupeSortToolKey;
}

export function sortModeToI18nKey(mode: SortMode): LineDedupeSortToolKey {
  return `sort.${mode}` as LineDedupeSortToolKey;
}

export function eolModeToI18nKey(mode: LineEndingMode): LineDedupeSortToolKey {
  return `eol.${mode}` as LineDedupeSortToolKey;
}

export function useLineDedupeSortTranslation() {
  const { i18n: instance } = useTranslation();
  return {
    isZh: instance.resolvedLanguage === "zh-CN",
    t: (key: LineDedupeSortToolKey, options?: Record<string, unknown>) =>
      String(
        instance.t(key, {
          ns: "lineDedupeSortTool",
          defaultValue: en[key],
          ...options,
        }),
      ),
  };
}
