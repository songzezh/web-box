/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-12 Markdown Preview.
 * All status, warning, and error templates are self-contained and never echo raw user input.
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type {
  MarkdownErrorCode,
  MarkdownWarningCode,
} from "../../utils/markdownPreview/index.ts";

export const en = {
  toolLabel: "Markdown Preview",

  // View modes
  viewSplit: "Split",
  viewEdit: "Editor",
  viewPreview: "Preview",

  // Syntax shortcuts
  syntaxHeading: "Heading",
  syntaxBold: "Bold",
  syntaxItalic: "Italic",
  syntaxStrike: "Strikethrough",
  syntaxQuote: "Blockquote",
  syntaxInlineCode: "Inline Code",
  syntaxCodeBlock: "Code Block",
  syntaxLink: "Link",
  syntaxTable: "GFM Table",
  syntaxTaskList: "Task List",

  // Sync scroll
  syncScroll: "Sync Scroll",
  syncScrollTitle: "Synchronize scrolling proportionally between editor and preview (Split view)",

  // Right toolbar actions
  actionSample: "Example",
  actionImportMd: "Import .md",
  actionExportCopy: "Export / Copy",
  actionCopyMd: "Copy Markdown",
  actionCopyHtml: "Copy Rendered HTML",
  actionDownloadMd: "Download .md",
  actionDownloadHtml: "Download Standalone .html",
  actionToc: "TOC",
  actionTocTitle: "Toggle Table of Contents (H1–H4)",
  actionClear: "Clear",

  // Panes
  editorTitle: "Markdown Editor",
  previewTitle: "Safe Preview",
  editorPlaceholder:
    "Write or paste CommonMark / GFM Markdown here, or drag and drop a local .md file…",
  previewPlaceholder:
    "Live sanitized Markdown preview will appear here. Click Example to load a rich GFM sample.",
  dropHint: "Drop a local .md / .markdown / .txt file to load into memory",
  tocTitle: "Table of Contents",
  tocEmpty: "No headings (H1–H4) found",
  tocClose: "Close",
  copyCode: "Copy",
  copiedCode: "Copied",
  codeLangFallback: "text",
  blockedLinkLabel: "Unsafe link blocked",
  blockedExternalImageTitle: "External image blocked (zero external requests)",
  blockedUnsafeImageTitle: "Unsafe image source blocked",

  // Status bar
  statWords: "{{count}} words",
  statChars: "{{count}} chars",
  statLines: "{{count}} lines",
  statReadTime: "~{{minutes}} min read",
  statReadTimeZero: "0 min read",
  statModeLabel: "View: {{mode}}",

  // Security & error notices
  warningPrefix: "Security shield:",
  warningRawHtml: "Raw HTML escaped",
  warningUnsafeLink: "Unsafe link protocol blocked",
  warningUnsafeImage: "Unsafe image blocked",
  warningExternalImage: "External image auto-load blocked",

  errorTitle: "Preview Stopped",
  errorInvalidInput: "Input must be a valid text string.",
  errorInputTooLarge: "Input exceeds the {{max}} safety limit. Reduce document size and try again.",
  errorUnpairedSurrogate: "Input contains an unpaired UTF-16 surrogate at character {{position}}.",
  errorFileReadFailed: "Could not read the selected local file.",

  // Toasts
  toastSampleLoaded: "Loaded GFM Markdown sample.",
  toastCleared: "Editor cleared.",
  toastFileImported: "Loaded {{filename}} into memory ({{size}}).",
  toastCopiedMd: "Copied Markdown source.",
  toastCopiedHtml: "Copied sanitized HTML.",
  toastCopiedCode: "Copied code block.",
  toastCopyFailed: "Copy failed. Please select and copy manually.",
  toastDownloaded: "Downloaded {{filename}}.",
  toastDownloadFailed: "Download failed. Please try again.",
} as const;

export const zhCN: Record<keyof typeof en, string> = {
  toolLabel: "Markdown 预览",

  // View modes
  viewSplit: "分栏",
  viewEdit: "仅编辑",
  viewPreview: "仅预览",

  // Syntax shortcuts
  syntaxHeading: "标题",
  syntaxBold: "粗体",
  syntaxItalic: "斜体",
  syntaxStrike: "删除线",
  syntaxQuote: "引用",
  syntaxInlineCode: "行内代码",
  syntaxCodeBlock: "代码块",
  syntaxLink: "链接",
  syntaxTable: "GFM 表格",
  syntaxTaskList: "任务列表",

  // Sync scroll
  syncScroll: "同步滚动",
  syncScrollTitle: "分栏模式下左右双栏按比例双向同步滚动",

  // Right toolbar actions
  actionSample: "示例",
  actionImportMd: "导入 .md",
  actionExportCopy: "导出 / 复制",
  actionCopyMd: "复制 Markdown 原文",
  actionCopyHtml: "复制渲染后 HTML",
  actionDownloadMd: "下载 .md 文件",
  actionDownloadHtml: "下载独立 .html 文件",
  actionToc: "目录",
  actionTocTitle: "展开或收起当前文档目录大纲（H1–H4）",
  actionClear: "清空",

  // Panes
  editorTitle: "Markdown 编辑区",
  previewTitle: "安全预览区",
  editorPlaceholder:
    "在此输入或粘贴 CommonMark / GFM Markdown 文本，或直接拖入本地 .md 文件…",
  previewPlaceholder:
    "实时净化后的 Markdown 预览将显示在此处。可点击顶部「示例」一键体验完整 GFM 语法。",
  dropHint: "松开即可在内存中载入本地 .md / .markdown / .txt 文件",
  tocTitle: "文档目录",
  tocEmpty: "当前文档暂无 H1–H4 标题",
  tocClose: "关闭",
  copyCode: "复制",
  copiedCode: "已复制",
  codeLangFallback: "text",
  blockedLinkLabel: "已拦截不安全链接",
  blockedExternalImageTitle: "已阻止外链图片自动请求（纯本地零外发）",
  blockedUnsafeImageTitle: "已拦截不安全图片协议",

  // Status bar
  statWords: "{{count}} 词",
  statChars: "{{count}} 字符",
  statLines: "{{count}} 行",
  statReadTime: "约 {{minutes}} 分钟阅读",
  statReadTimeZero: "0 分钟阅读",
  statModeLabel: "视图：{{mode}}",

  // Security & error notices
  warningPrefix: "安全隔离：",
  warningRawHtml: "已转义原始 HTML",
  warningUnsafeLink: "已拦截危险链接协议",
  warningUnsafeImage: "已拦截危险图片源",
  warningExternalImage: "已阻止外链图片自动加载",

  errorTitle: "预览已中止",
  errorInvalidInput: "输入内容必须为有效文本。",
  errorInputTooLarge: "输入体积超过 {{max}} 安全上限，请精简后重试。",
  errorUnpairedSurrogate: "输入在第 {{position}} 个字符处包含未配对的 UTF-16 代理项。",
  errorFileReadFailed: "无法读取所选本地文件。",

  // Toasts
  toastSampleLoaded: "已载入 GFM Markdown 示例。",
  toastCleared: "已清空编辑区。",
  toastFileImported: "已在内存中载入 {{filename}}（{{size}}）。",
  toastCopiedMd: "已复制 Markdown 原文。",
  toastCopiedHtml: "已复制净化后的 HTML。",
  toastCopiedCode: "已复制代码块。",
  toastCopyFailed: "复制失败，请手动选中文本复制。",
  toastDownloaded: "已下载 {{filename}}。",
  toastDownloadFailed: "下载失败，请重试。",
};

const NS = "markdownPreview";

if (!i18n.hasResourceBundle("en", NS)) {
  i18n.addResourceBundle("en", NS, en, true, true);
}
if (!i18n.hasResourceBundle("zh-CN", NS)) {
  i18n.addResourceBundle("zh-CN", NS, zhCN, true, true);
}

export function useMarkdownPreviewTranslation() {
  return useTranslation(NS);
}

export type MarkdownWarningI18nKey =
  | "warningRawHtml"
  | "warningUnsafeLink"
  | "warningUnsafeImage"
  | "warningExternalImage";

export function warningCodeToKey(
  code: MarkdownWarningCode,
): MarkdownWarningI18nKey {
  switch (code) {
    case "RAW_HTML_ESCAPED":
      return "warningRawHtml";
    case "UNSAFE_LINK_BLOCKED":
      return "warningUnsafeLink";
    case "UNSAFE_IMAGE_BLOCKED":
      return "warningUnsafeImage";
    case "EXTERNAL_IMAGE_BLOCKED":
      return "warningExternalImage";
  }
}

export type MarkdownErrorI18nKey =
  | "errorInvalidInput"
  | "errorInputTooLarge"
  | "errorUnpairedSurrogate"
  | "errorFileReadFailed";

export function errorCodeToKey(
  code: MarkdownErrorCode | "FILE_READ_FAILED",
): MarkdownErrorI18nKey {
  switch (code) {
    case "INVALID_INPUT":
      return "errorInvalidInput";
    case "INPUT_TOO_LARGE":
      return "errorInputTooLarge";
    case "UNPAIRED_SURROGATE":
      return "errorUnpairedSurrogate";
    case "FILE_READ_FAILED":
      return "errorFileReadFailed";
  }
}
