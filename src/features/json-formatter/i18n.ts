/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-02 JSON Formatter/Validator/Minifier.
 * All error and warning templates are self-contained and never embed raw user input.
 *
 * T-02 JSON 格式化/校验/压缩工具的路由级双语词典（中 / 英）。
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type { JsonErrorCode } from "../../utils/jsonTool/index.ts";

export const en = {
  // Toolbar actions & labels
  toolLabel: "JSON Formatter / Validator / Minifier",
  actionValidate: "Validate",
  actionFormat: "Format",
  actionMinify: "Minify",
  actionLoadSample: "Load Example",
  actionClear: "Clear",
  actionCopyResult: "Copy Result",
  actionDownloadJson: "Download .json",
  actionWordWrap: "Wrap",
  actionWordWrapTooltip: "Toggle soft word wrapping in output view (display only)",
  indentLabel: "Indent",
  indent2: "2 spaces",
  indent4: "4 spaces",

  // Help popover
  helpTitle: "RFC 8259 Local JSON Tool",
  helpDesc:
    "Strictly validates, formats, and minifies JSON locally in your browser using a self-built RFC 8259 parser — no network uploads, logs, or browser storage persistence.",
  helpFeature1:
    "Lossless preservation: keeps arbitrary-precision numbers, raw string escapes, and original key order (including duplicate keys).",
  helpFeature2:
    "Accurate diagnostics: 1-based line and Unicode code-point column positions, leading BOM detection, duplicate key warnings, and unpaired surrogate checks.",
  helpFeature3:
    "Manual execution: editing input or changing indentation immediately clears previous results to prevent stale output.",
  helpShortcutsTitle: "Shortcuts (in input editor)",
  helpShortcutFormat: "Shift + Alt + F — Format JSON",
  helpShortcutValidate: "Ctrl / Cmd + Enter — Validate JSON",

  // Panes
  inputTitle: "Input JSON",
  inputPlaceholder:
    "Paste or type RFC 8259 JSON here, then click Validate, Format, or Minify…",
  inputMetrics: "{{lines}} lines · {{bytes}}",
  outputTitle: "Output",
  outputPlaceholderEmpty:
    "Formatted or minified output will appear here. Original input is never overwritten.",
  outputPlaceholderValidated:
    "Validation completed. Click Format or Minify to generate transformed output.",
  outputModeFormatted: "Formatted ({{indent}} spaces)",
  outputModeMinified: "Minified",
  outputModeValidated: "Validated",
  outputMetrics: "{{lines}} lines · {{bytes}}",

  // Status & notices
  statusIdle:
    "Ready. Runs 100% locally in your browser with no data upload or local persistence.",
  statusProcessing: "Processing JSON locally…",
  statusValidValidate: "Valid RFC 8259 JSON",
  statusValidFormat: "Formatted ({{indent}} spaces, LF)",
  statusValidMinify: "Minified (literals & order preserved)",
  statusInvalidTitle: "Invalid JSON",
  positionLabel: "Line {{line}}, Col {{column}}",
  cursorPosition: "Ln {{line}}, Col {{column}}",
  jumpToPositionTitle: "Jump to this position in input",
  jumpToPositionAria: "Jump to Line {{line}}, Column {{column}} in input",
  bomIgnoredShort: "Leading BOM (U+FEFF) ignored",
  bomIgnoredNotice:
    "Leading UTF-8 BOM (U+FEFF) was detected and ignored. Positions match the original input (BOM occupies line 1, col 1), and all outputs exclude BOM.",
  warningBadge: "{{count}} warning(s)",
  warningBadgeTruncated: "{{count}} warning(s) (truncated)",
  warningBadgeAria: "Expand and jump to {{count}} warning details below",
  warningsExpand: "Expand",
  warningsCollapse: "Collapse",
  warningsTruncatedBadge: "Capped at {{limit}}",

  // Warnings
  warningsTitle: "Warnings ({{count}})",
  warningsDuplicateSection: "Duplicate object keys ({{total}})",
  warningsSurrogateSection: "Unpaired surrogate escapes ({{total}})",
  warningsTruncatedNotice:
    "Display capped at {{limit}} items; {{total}} total warnings detected.",
  warningDuplicateOccurrence: "Occurrence #{{occurrence}}",
  warningDuplicateFirstLabel: "First:",
  warningDuplicateCurrentLabel: "Duplicate:",
  warningDuplicatePreservedNote: "Both entries and original order are preserved.",
  warningSurrogatePrefix: "Unpaired surrogate escape at",
  warningSurrogateNote:
    "Valid JSON syntax, but may cause interoperability issues across systems; raw escape is preserved.",
  warningsShowMore: "Show more ({{shown}} / {{available}})",

  // Toasts
  toastCopied: "Result copied to clipboard",
  toastCopyFailed:
    "Copy failed. You can select and copy the output text manually.",
  toastDownloaded: "Downloaded {{filename}}",
  toastDownloadFailed:
    "Download failed. You can copy or manually save the output text.",
  toastSampleLoaded:
    "Sample JSON loaded. Click Validate, Format, or Minify to run.",
  toastCleared:
    "Cleared input, output, diagnostics, and reset indent to 2 spaces.",

  // Error code messages (never depend on native JSON.parse text, never leak user input)
  "err.INVALID_OPTIONS": "Invalid processing options were provided.",
  "err.INPUT_TOO_LARGE":
    "Input exceeds the maximum allowed size ({{maxSize}}). Reduce the input size and try again.",
  "err.EMPTY_INPUT": "Input is empty. Provide a JSON value before running.",
  "err.INVALID_RAW_SURROGATE":
    "Input text contains an unpaired UTF-16 surrogate code unit. Fix the invalid character before processing.",
  "err.MISSING_JSON_VALUE":
    "Missing JSON value (input contains only whitespace or BOM).",
  "err.UNEXPECTED_EOF":
    "Unexpected end of input before the JSON value completed.",
  "err.UNEXPECTED_TOKEN":
    "Unexpected character where a valid JSON value was expected.",
  "err.UNEXPECTED_TRAILING_CONTENT":
    "Unexpected trailing content after the top-level JSON value.",
  "err.COMMENTS_NOT_ALLOWED":
    "Comments are not permitted in strict RFC 8259 JSON.",
  "err.SINGLE_QUOTES_NOT_ALLOWED":
    "Single-quoted strings are not permitted in RFC 8259 JSON; use double quotes.",
  "err.TRAILING_COMMA":
    "Trailing commas are not permitted in RFC 8259 JSON objects or arrays.",
  "err.EXPECTED_PROPERTY_KEY":
    "Expected a double-quoted property key string after the comma.",
  "err.EXPECTED_PROPERTY_KEY_OR_OBJECT_END":
    "Expected a double-quoted property key string or closing brace '}'.",
  "err.EXPECTED_COLON": "Expected ':' after the object property key.",
  "err.EXPECTED_COMMA_OR_OBJECT_END":
    "Expected ',' or closing brace '}' after the object member value.",
  "err.EXPECTED_COMMA_OR_ARRAY_END":
    "Expected ',' or closing bracket ']' after the array element.",
  "err.UNTERMINATED_STRING":
    "String literal is missing its closing double quote.",
  "err.UNESCAPED_CONTROL_CHAR":
    "Unescaped control character (such as a raw newline or tab) is not permitted inside a JSON string.",
  "err.INVALID_ESCAPE_SEQUENCE":
    'Invalid escape sequence in string literal (only \\", \\\\, \\/, \\b, \\f, \\n, \\r, \\t, and \\uXXXX are allowed).',
  "err.INVALID_UNICODE_ESCAPE":
    "Invalid \\uXXXX Unicode escape sequence; four hexadecimal digits are required.",
  "err.INVALID_NUMBER_LEADING_ZERO":
    "Leading zeros are not permitted in JSON numbers.",
  "err.INVALID_NUMBER": "Invalid JSON number syntax.",
  "err.INVALID_LITERAL":
    "Invalid JSON literal (only lowercase true, false, and null are allowed).",
  "err.RESOURCE_EXHAUSTED":
    "Processing stopped due to insufficient browser memory or runtime resource limits. Reduce input size or complexity and try again.",
};

export const zh: typeof en = {
  // Toolbar actions & labels
  toolLabel: "JSON 格式化 / 校验 / 压缩",
  actionValidate: "校验",
  actionFormat: "格式化",
  actionMinify: "压缩",
  actionLoadSample: "加载示例",
  actionClear: "清空",
  actionCopyResult: "一键复制结果",
  actionDownloadJson: "下载 .json",
  actionWordWrap: "自动换行",
  actionWordWrapTooltip: "切换结果区视图软换行（不影响复制与下载内容）",
  indentLabel: "缩进",
  indent2: "2 空格",
  indent4: "4 空格",

  // Help popover
  helpTitle: "RFC 8259 纯本地 JSON 工具",
  helpDesc:
    "基于自研 RFC 8259 词法/语法解析器在浏览器本地完成校验、格式化与压缩，不上传数据、不记录日志、不使用本地存储持久化。",
  helpFeature1:
    "字面量与顺序无损保真：完整保留大整数/科学计数法原文、字符串与键原始转义及对象成员原始顺序（含重复键）。",
  helpFeature2:
    "精准定位与诊断：从 1 开始的行号与 Unicode 码点列号，支持开头 BOM 提示、重复键警告与未配对代理项检测。",
  helpFeature3:
    "主动触发与防过期：修改输入或切换缩进后立即清空旧结果，确保页面始终只展示与当前输入一致的输出。",
  helpShortcutsTitle: "快捷键（输入区聚焦时）",
  helpShortcutFormat: "Shift + Alt + F — 格式化 JSON",
  helpShortcutValidate: "Ctrl / Cmd + Enter — 校验 JSON",

  // Panes
  inputTitle: "原始 JSON 输入",
  inputPlaceholder:
    "在此粘贴或输入符合 RFC 8259 标准的 JSON，随后点击「校验」、「格式化」或「压缩」…",
  inputMetrics: "{{lines}} 行 · {{bytes}}",
  outputTitle: "处理结果（只读）",
  outputPlaceholderEmpty:
    "格式化或压缩结果将在此单独展示，绝不覆盖左侧原始输入。",
  outputPlaceholderValidated:
    "已完成语法校验；如需转换文本请点击「格式化」或「压缩」。",
  outputModeFormatted: "已格式化（{{indent}} 空格）",
  outputModeMinified: "已压缩",
  outputModeValidated: "仅校验",
  outputMetrics: "{{lines}} 行 · {{bytes}}",

  // Status & notices
  statusIdle: "就绪。纯本地浏览器执行，不上传输入、不写日志、不默认持久化。",
  statusProcessing: "正在本地处理 JSON…",
  statusValidValidate: "JSON 语法有效（RFC 8259）",
  statusValidFormat: "已按 {{indent}} 空格格式化（LF）",
  statusValidMinify: "已压缩（保留原始字面量与顺序）",
  statusInvalidTitle: "校验未通过",
  positionLabel: "第 {{line}} 行，第 {{column}} 列",
  cursorPosition: "Ln {{line}}, Col {{column}}",
  jumpToPositionTitle: "跳转到输入区对应位置",
  jumpToPositionAria: "跳转到输入区第 {{line}} 行第 {{column}} 列",
  bomIgnoredShort: "已忽略开头 BOM（U+FEFF）",
  bomIgnoredNotice:
    "已忽略输入开头的 UTF-8 BOM（U+FEFF）。行列位置仍按原始输入计算（BOM 占第 1 行第 1 列），所有输出均不包含 BOM。",
  warningBadge: "含 {{count}} 项警告",
  warningBadgeTruncated: "含 {{count}} 项警告（已截断显示）",
  warningBadgeAria: "展开并滚动查看下方共 {{count}} 项详细警告",
  warningsExpand: "展开",
  warningsCollapse: "收起",
  warningsTruncatedBadge: "最多展示 {{limit}} 项",

  // Warnings
  warningsTitle: "警告信息（共 {{count}} 项）",
  warningsDuplicateSection: "重复对象键警告（共 {{total}} 项）",
  warningsSurrogateSection: "未配对代理项转义警告（共 {{total}} 项）",
  warningsTruncatedNotice:
    "已达展示上限（最多展示 {{limit}} 项），其余警告已截断，总计 {{total}} 项。",
  warningDuplicateOccurrence: "第 {{occurrence}} 次出现",
  warningDuplicateFirstLabel: "首次出现：",
  warningDuplicateCurrentLabel: "本次出现：",
  warningDuplicatePreservedNote: "格式化与压缩均保留全部键值与顺序。",
  warningSurrogatePrefix: "未配对代理项转义：",
  warningSurrogateNote:
    "JSON 语法有效，但跨系统可能存在互操作风险；已保留原始转义写法。",
  warningsShowMore: "展开更多（当前显示 {{shown}} / {{available}} 项）",

  // Toasts
  toastCopied: "已复制结果到剪贴板",
  toastCopyFailed: "复制失败，请在右侧结果区手动选中复制。",
  toastDownloaded: "已下载 {{filename}}",
  toastDownloadFailed: "下载失败，可改为一键复制结果文本。",
  toastSampleLoaded: "已加载示例 JSON，请点击「校验」、「格式化」或「压缩」。",
  toastCleared: "已清空输入、结果与诊断信息，并将缩进重置为 2 空格。",

  // Error code messages
  "err.INVALID_OPTIONS": "处理选项无效，请检查当前配置。",
  "err.INPUT_TOO_LARGE":
    "输入超出大小上限（{{maxSize}}），请缩减输入规模后重试。",
  "err.EMPTY_INPUT": "输入为空，请提供 JSON 文本后再执行操作。",
  "err.INVALID_RAW_SURROGATE":
    "输入文本本身包含未配对的 UTF-16 代理项，已拒绝处理，请修正原输入后重试。",
  "err.MISSING_JSON_VALUE": "缺少 JSON 值（输入仅包含空白字符或 BOM）。",
  "err.UNEXPECTED_EOF": "输入提前结束，JSON 值未完整闭合。",
  "err.UNEXPECTED_TOKEN": "遇到意外字符，此处应为合法的 JSON 值。",
  "err.UNEXPECTED_TRAILING_CONTENT": "顶层 JSON 值之后存在多余内容。",
  "err.COMMENTS_NOT_ALLOWED": "标准 RFC 8259 JSON 不允许包含注释。",
  "err.SINGLE_QUOTES_NOT_ALLOWED":
    "标准 RFC 8259 JSON 不允许单引号字符串，请使用双引号。",
  "err.TRAILING_COMMA": "标准 RFC 8259 JSON 对象或数组不允许尾随逗号。",
  "err.EXPECTED_PROPERTY_KEY": "逗号后缺少双引号包裹的对象属性键名。",
  "err.EXPECTED_PROPERTY_KEY_OR_OBJECT_END":
    "此处应为双引号包裹的对象属性键名或结束符 '}'。",
  "err.EXPECTED_COLON": "对象属性键名后缺少冒号 ':'。",
  "err.EXPECTED_COMMA_OR_OBJECT_END":
    "对象成员值之后应为逗号 ',' 或结束符 '}'。",
  "err.EXPECTED_COMMA_OR_ARRAY_END": "数组元素之后应为逗号 ',' 或结束符 ']'。",
  "err.UNTERMINATED_STRING": "字符串字面量未闭合，缺少结束双引号。",
  "err.UNESCAPED_CONTROL_CHAR":
    "JSON 字符串内不允许出现未转义的控制字符（如直接换行或制表符）。",
  "err.INVALID_ESCAPE_SEQUENCE":
    '字符串包含非法转义序列（仅允许 \\"、\\\\、\\/、\\b、\\f、\\n、\\r、\\t 与 \\uXXXX）。',
  "err.INVALID_UNICODE_ESCAPE":
    "非法的 \\uXXXX Unicode 转义序列，须紧跟 4 位十六进制数字。",
  "err.INVALID_NUMBER_LEADING_ZERO": "JSON 数值不允许出现前导零。",
  "err.INVALID_NUMBER": "非法的 JSON 数值格式。",
  "err.INVALID_LITERAL":
    "非法的 JSON 关键字字面量（仅允许小写 true、false、null）。",
  "err.RESOURCE_EXHAUSTED":
    "处理因浏览器内存或运行资源不足而中止，未输出部分结果；请缩减输入规模或复杂度后重试。",
};

i18n.addResourceBundle("en", "jsonFormatter", en);
i18n.addResourceBundle("zh-CN", "jsonFormatter", zh);

export type JsonFormatterKey = keyof typeof en;

export function errorCodeToI18nKey(code: JsonErrorCode): JsonFormatterKey {
  return `err.${code}` as JsonFormatterKey;
}

export function useJsonFormatterTranslation() {
  const { i18n: instance } = useTranslation();
  const isZh = instance.resolvedLanguage === "zh-CN";
  return {
    isZh,
    t: (key: JsonFormatterKey, options?: Record<string, unknown>) =>
      String(
        instance.t(key, {
          ns: "jsonFormatter",
          defaultValue: en[key],
          ...options,
        }),
      ),
  };
}
