/**
 * @file Scoped bilingual copy dictionary for T-35 HTML Entity Encode / Decode.
 * Error and warning messages never echo sensitive user input.
 */
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import type { HtmlEntityErrorCode } from "../../utils/htmlEntity/index.ts";

const MESSAGES = {
  en: {
    "toolbar.encode": "Encode",
    "toolbar.decode": "Decode",
    "toolbar.swap": "Swap",
    "toolbar.swapTitle": "Swap output back into input",
    "toolbar.clear": "Clear",
    "toolbar.formatGroup": "Entity Output Format",
    "toolbar.formatNamed": "Named",
    "toolbar.formatDecimal": "Decimal",
    "toolbar.formatHex": "Hex",
    "toolbar.scopeAria": "Encoding Scope",
    "toolbar.scopeSpecial": "Special 5 (& < > \" ')",
    "toolbar.scopeNonAscii": "Non-ASCII + Special",
    "toolbar.scopeAll": "All Characters",
    "toolbar.advanced": "Options",
    "toolbar.advancedTitle": "Advanced Encode / Decode Options (A-016)",
    "toolbar.samples": "Examples",
    "advanced.aposStyle": "Apostrophe (') in Named Mode",
    "advanced.aposNumeric": "&#39; (HTML4 / HTML5 / XML)",
    "advanced.aposNamed": "&apos; (HTML5 / XML)",
    "advanced.namedFallback": "Fallback When No Named Entity",
    "advanced.fallbackDecimal": "Decimal (&#20013;)",
    "advanced.fallbackHex": "Hex (&#x4E2D;)",
    "advanced.hexCase": "Hexadecimal Letter Case",
    "advanced.hexUpper": "Uppercase (&#x4E2D;)",
    "advanced.hexLower": "Lowercase (&#x4e2d;)",
    "advanced.skipExisting": "Skip existing valid entities (avoid double-encoding)",
    "advanced.preserveNewlines": "Preserve line breaks in All Characters mode",
    "advanced.unknownNamed": "Unknown Named Entities on Decode",
    "advanced.unknownPreserve": "Preserve & warn (default)",
    "advanced.unknownStrict": "Strict error & block",
    "advanced.whitelistHint":
      "WHATWG HTML5 table (2,125 semicolon-terminated entries; snapshot pending formal freeze). No Windows-1252 C1 remapping; zero DOM APIs.",
    "sample.encodeLabel": "HTML + Quotes + CJK + Emoji",
    "sample.encodeDesc": "Encode special chars, Chinese, 🚀 & ©",
    "sample.decodeLabel": "Mixed Named / Numeric / Double-Escaped",
    "sample.decodeDesc": "Single-pass decode (&amp;lt; → &lt;)",
    "pane.input": "Input",
    "pane.output": "Output (Plain Text)",
    "pane.cursor": "Ln {{line}}, Col {{column}}",
    "pane.import": "Import",
    "pane.importTitle": "Load a local .txt / .html / .htm file in memory",
    "pane.wrap": "Wrap",
    "pane.wrapTitle": "Toggle visual line wrap (does not alter text)",
    "pane.backfill": "Use as Input",
    "pane.copy": "Copy",
    "pane.copied": "Copied",
    "pane.download": "Download .txt",
    "pane.inputPlaceholder":
      "Paste or type text / HTML entities here, or drag & drop a local .txt / .html file…",
    "pane.outputPlaceholder":
      "Click Encode or Decode (or press Ctrl/Cmd + Enter) to view plain-text output here.",
    "pane.dropHint": "Drop local .txt / .html file to load in memory",
    "stats.chars": "{{count}} UTF-16",
    "stats.codePoints": "{{count}} chars",
    "stats.bytes": "{{size}}",
    "stats.lines": "{{count}} lines",
    "status.encoded": "Encoded",
    "status.decoded": "Decoded",
    "status.converted": "{{count}} converted",
    "status.skipped": "{{count}} existing skipped",
    "status.duration": "{{ms}} ms",
    "status.processing": "Processing locally…",
    "status.jump": "Jump to Ln {{line}}, Col {{column}}",
    "warning.bom": "Leading UTF-8 BOM ignored (output has no BOM)",
    "warning.controlChars":
      "Decoded text contains Unicode control characters (Cc); preserved verbatim on copy/download.",
    "warning.unknownCount": "{{count}} unknown named entity preserved",
    "warning.toggleDetails": "Details",
    "warning.itemUnknown": "Unknown named entity at Ln {{line}}, Col {{column}}",
    "toast.copied": "Result copied to clipboard",
    "toast.copyFailed": "Clipboard access denied — select and copy manually",
    "toast.downloaded": "Downloaded as .txt",
    "toast.downloadFailed": "Failed to export file",
    "toast.fileLoaded": "Local file loaded in memory",
    "toast.sampleLoaded": "Example loaded",
    "error.EMPTY_INPUT": "Input is empty. Enter text or HTML entities to process.",
    "error.INPUT_TOO_LARGE":
      "Input exceeds the {{max}} UTF-8 byte safety limit (A-013).",
    "error.INVALID_RAW_SURROGATE":
      "Input contains an unpaired UTF-16 surrogate at Ln {{line}}, Col {{column}}.",
    "error.CAPABILITY_UNAVAILABLE":
      "Required local text encoding capability or entity table is unavailable in this environment.",
    "error.EMPTY_NUMERIC_ENTITY":
      "Empty numeric character reference (e.g. &#; or &#x;) at Ln {{line}}, Col {{column}}.",
    "error.INVALID_NUMERIC_ENTITY":
      "Malformed numeric character reference at Ln {{line}}, Col {{column}}.",
    "error.NULL_CHAR_ENTITY":
      "Null character reference (&#0; / &#x0;) is not allowed at Ln {{line}}, Col {{column}}.",
    "error.SURROGATE_CHAR_ENTITY":
      "UTF-16 surrogate code point (U+D800–U+DFFF) is not allowed at Ln {{line}}, Col {{column}}.",
    "error.CODEPOINT_OUT_OF_RANGE":
      "Numeric character reference exceeds maximum Unicode code point (U+10FFFF) at Ln {{line}}, Col {{column}}.",
    "error.UNKNOWN_NAMED_ENTITY":
      "Unknown HTML named entity in strict mode at Ln {{line}}, Col {{column}}.",
    "error.RUNTIME_ERROR":
      "Processing failed due to an unexpected local runtime or memory error.",
    "error.FILE_READ_FAILED": "Failed to read the selected local file.",
  },
  "zh-CN": {
    "toolbar.encode": "编码",
    "toolbar.decode": "解码",
    "toolbar.swap": "交换",
    "toolbar.swapTitle": "将输出结果交换回输入区",
    "toolbar.clear": "清空",
    "toolbar.formatGroup": "实体输出形式",
    "toolbar.formatNamed": "命名实体",
    "toolbar.formatDecimal": "十进制",
    "toolbar.formatHex": "十六进制",
    "toolbar.scopeAria": "编码范围",
    "toolbar.scopeSpecial": "仅特殊字符",
    "toolbar.scopeNonAscii": "非 ASCII",
    "toolbar.scopeAll": "全部字符",
    "toolbar.advanced": "高级选项",
    "toolbar.advancedTitle": "高级编解码选项（A-016 白名单）",
    "toolbar.samples": "加载示例",
    "advanced.aposStyle": "命名模式下单引号（'）形式",
    "advanced.aposNumeric": "&#39;（兼容 HTML4 / HTML5 / XML）",
    "advanced.aposNamed": "&apos;（HTML5 / XML）",
    "advanced.namedFallback": "无命名实体时的数字回退",
    "advanced.fallbackDecimal": "十进制（&#20013;）",
    "advanced.fallbackHex": "十六进制（&#x4E2D;）",
    "advanced.hexCase": "十六进制字母大小写",
    "advanced.hexUpper": "大写（&#x4E2D;）",
    "advanced.hexLower": "小写（&#x4e2d;）",
    "advanced.skipExisting": "避免重复编码（跳过已合法的实体）",
    "advanced.preserveNewlines": "全部字符编码时保留换行符",
    "advanced.unknownNamed": "解码遇到未知命名实体",
    "advanced.unknownPreserve": "保留原文并记录警告（默认）",
    "advanced.unknownStrict": "严格模式（报错阻断）",
    "advanced.whitelistHint":
      "内置 WHATWG HTML5 命名实体表（2,125 项带分号实体，快照待正式冻结）；不做 Windows-1252 C1 映射，零 DOM 解析。",
    "sample.encodeLabel": "待编码 HTML + 引号 + 中文 + Emoji",
    "sample.encodeDesc": "包含特殊字符、中文、🚀 与 ©",
    "sample.decodeLabel": "待解码混合实体 + 二次转义",
    "sample.decodeDesc": "单遍解码验证 &amp;lt; → &lt;",
    "pane.input": "原始输入",
    "pane.output": "输出结果（纯文本）",
    "pane.cursor": "Ln {{line}}, Col {{column}}",
    "pane.import": "导入文件",
    "pane.importTitle": "纯内存导入本地 .txt / .html / .htm 文件",
    "pane.wrap": "自动换行",
    "pane.wrapTitle": "切换视图级自动换行（不改变复制/下载内容）",
    "pane.backfill": "回填至输入区",
    "pane.copy": "复制结果",
    "pane.copied": "已复制",
    "pane.download": "下载 .txt",
    "pane.inputPlaceholder":
      "在此粘贴或输入文本 / HTML 实体，或拖放本地 .txt / .html 文件…",
    "pane.outputPlaceholder":
      "点击「编码」或「解码」（或按 Ctrl/Cmd + Enter）后，纯文本结果将显示在此处。",
    "pane.dropHint": "松开以纯内存载入本地 .txt / .html 文件",
    "stats.chars": "{{count}} UTF-16",
    "stats.codePoints": "{{count}} 码点",
    "stats.bytes": "{{size}}",
    "stats.lines": "{{count}} 行",
    "status.encoded": "编码完成",
    "status.decoded": "解码完成",
    "status.converted": "转换 {{count}} 项",
    "status.skipped": "跳过已有实体 {{count}} 项",
    "status.duration": "{{ms}} ms",
    "status.processing": "正在本地处理…",
    "status.jump": "跳转定位 Ln {{line}}, Col {{column}}",
    "warning.bom": "已忽略开头 UTF-8 BOM（输出不带 BOM）",
    "warning.controlChars":
      "解码结果包含 Unicode 控制字符（Cc），复制与下载均完整保留原样。",
    "warning.unknownCount": "保留 {{count}} 处未知命名实体",
    "warning.toggleDetails": "查看位置",
    "warning.itemUnknown": "未知命名实体（Ln {{line}}, Col {{column}}）",
    "toast.copied": "结果已复制到剪贴板",
    "toast.copyFailed": "剪贴板访问失败，请手动选中复制",
    "toast.downloaded": "已导出为 .txt 文件",
    "toast.downloadFailed": "文件导出失败",
    "toast.fileLoaded": "本地文件已载入内存",
    "toast.sampleLoaded": "已载入示例",
    "error.EMPTY_INPUT": "输入为空，请输入待编码或待解码内容。",
    "error.INPUT_TOO_LARGE": "输入超出 {{max}} UTF-8 字节安全上限（A-013）。",
    "error.INVALID_RAW_SURROGATE":
      "输入在第 {{line}} 行第 {{column}} 列包含未配对的 UTF-16 代理项。",
    "error.CAPABILITY_UNAVAILABLE":
      "当前环境缺少必需的本地编码能力或实体表，已停止处理。",
    "error.EMPTY_NUMERIC_ENTITY":
      "第 {{line}} 行第 {{column}} 列存在空数字字符引用（如 &#; 或 &#x;）。",
    "error.INVALID_NUMERIC_ENTITY":
      "第 {{line}} 行第 {{column}} 列存在非法数字字符引用。",
    "error.NULL_CHAR_ENTITY":
      "第 {{line}} 行第 {{column}} 列包含不允许的空字符引用（&#0; / &#x0;）。",
    "error.SURROGATE_CHAR_ENTITY":
      "第 {{line}} 行第 {{column}} 列包含不允许的 UTF-16 代理项码点（U+D800–U+DFFF）。",
    "error.CODEPOINT_OUT_OF_RANGE":
      "第 {{line}} 行第 {{column}} 列的数字实体超出 Unicode 有效码点范围（U+10FFFF）。",
    "error.UNKNOWN_NAMED_ENTITY":
      "严格模式下第 {{line}} 行第 {{column}} 列存在未知 HTML 命名实体。",
    "error.RUNTIME_ERROR": "本地处理发生意外异常或资源不足，已中止操作。",
    "error.FILE_READ_FAILED": "读取本地文件失败，请重试。",
  },
} as const;

export type HtmlEntityI18nKey = keyof (typeof MESSAGES)["en"];

export function htmlEntityErrorCodeToKey(
  code: HtmlEntityErrorCode | "FILE_READ_FAILED",
): HtmlEntityI18nKey {
  return `error.${code}` as HtmlEntityI18nKey;
}

export function useHtmlEntityTranslation() {
  const { i18n } = useTranslation();
  const locale = i18n.resolvedLanguage === "zh-CN" ? "zh-CN" : "en";

  const t = useCallback(
    (key: HtmlEntityI18nKey, vars?: Record<string, string | number>): string => {
      const template: string = MESSAGES[locale][key] ?? MESSAGES.en[key];
      if (!vars) return template;
      return template.replace(/\{\{(\w+)\}\}/g, (_match, name: string) =>
        vars[name] !== undefined ? String(vars[name]) : "",
      );
    },
    [locale],
  );

  return { t, locale };
}
