/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-26 YAML/JSON Converter.
 * All error and warning templates are strictly sanitized and never embed raw user input.
 *
 * T-26 YAML/JSON 互转工具路由级双语词典（中 / 英）。
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type { JsonErrorCode } from "../../utils/jsonTool/index.ts";
import type { YamlJsonErrorCode } from "../../utils/yamlJson/index.ts";

export const en = {
  toolLabel: "YAML / JSON Converter",

  // Toolbar primary actions
  actionYamlToJson: "YAML → JSON",
  actionJsonToYaml: "JSON → YAML",
  actionClear: "Clear",
  actionLoadSample: "Example",
  sampleStandard: "Standard Config",
  sampleComplex: "Comments & Complex Types",
  sampleJson: "JSON Example",
  actionImportFile: "Import",
  actionImportTooltip:
    "Import local .yaml / .yml / .json file (in-memory only)",

  // YAML -> JSON options
  jsonIndentLabel: "JSON Indent",
  indent2: "2 spaces",
  indent4: "4 spaces",
  indentMinify: "Minify",
  multiDocLabel: "Multi-Doc",
  multiDocTooltip: "Merge multi-document YAML (---) into a JSON array",
  nonStringKeyLabel: "Non-Str Key",
  nonStringKeyReject: "Reject non-str key",
  nonStringKeyStringify: "Stringify key",

  // JSON -> YAML options
  yamlIndentLabel: "YAML Indent",
  quoteLabel: "Quotes",
  quoteMinimal: "Minimal quotes",
  quoteDouble: "Force double quotes",
  lineWidthLabel: "Line Width",
  lineWidthNone: "No wrap",
  lineWidth80: "80 cols",
  docStartLabel: "---",
  docStartTooltip: "Prepend YAML document start marker (---)",

  // Panes
  inputTitleYaml: "Input (YAML)",
  inputTitleJson: "Input (JSON)",
  inputPlaceholderYaml:
    "Paste YAML 1.2 here, drop a .yaml/.yml file, then click YAML → JSON (Ctrl / Cmd + Enter)…",
  inputPlaceholderJson:
    "Paste strict RFC 8259 JSON here, drop a .json file, then click JSON → YAML (Ctrl / Cmd + Enter)…",
  outputTitle: "Output (Read-Only)",
  outputPlaceholderEmpty:
    "Converted output will appear here. Original input is never overwritten.",
  outputModeJson: "JSON ({{indent}})",
  outputModeYaml: "YAML ({{indent}} spaces)",
  paneMetrics: "{{lines}} lines · {{bytes}}",
  cursorPosition: "Ln {{line}}, Col {{column}}",
  actionCopy: "Copy",
  actionCopied: "Copied",
  actionDownloadJson: "Download .json",
  actionDownloadYaml: "Download .yaml",
  actionBackfill: "Use as Input",
  actionBackfillTooltip:
    "Fill the converted output back into the left input editor and switch direction",
  actionWordWrap: "Wrap",
  actionWordWrapTooltip: "Toggle soft word wrapping (display only)",
  dropHint:
    "Drop .yaml, .yml, or .json file here (processed locally in memory)",

  // Status bar
  statusProcessing: "Converting locally…",
  statusSuccessYamlToJson: "Converted YAML → JSON ({{docs}} doc)",
  statusSuccessYamlToJsonMulti: "Converted YAML → JSON ({{docs}} docs merged)",
  statusSuccessJsonToYaml: "Converted JSON → YAML (YAML 1.2 Core Schema)",
  statusErrorTitle: "Conversion Failed",
  positionLabel: "Line {{line}}, Col {{column}}",
  jumpToPositionTitle: "Jump to this position in input",
  jumpToPositionAria: "Jump to Line {{line}}, Column {{column}} in input",
  bomIgnoredShort: "Leading BOM (U+FEFF) ignored",
  warningBadge: "{{count}} warning(s)",
  warningBadgeTruncated: "{{count}} warning(s) (truncated)",
  warningBadgeAria: "Expand and scroll to {{count}} warning details below",

  // Warnings drawer
  warningsTitle: "Warnings ({{count}})",
  warningsExpand: "Expand",
  warningsCollapse: "Collapse",
  warningsTruncatedBadge: "Capped at {{limit}}",
  warningsTruncatedNotice:
    "Display capped at {{limit}} items; {{total}} total warnings detected.",
  warningsShowMore: "Show more ({{shown}} / {{available}})",
  warningCommentsRemoved:
    "Removed {{count}} YAML comment line(s) (JSON does not support comments).",
  warningDuplicateOccurrence: "Duplicate key (occurrence #{{occurrence}})",
  warningDuplicateFirst: "First:",
  warningDuplicateCurrent: "Current:",
  warningNonStringKey: "Non-string YAML key converted to string at",
  warningNonFiniteNumber:
    "Non-finite YAML number (.nan / .inf) converted to null at",
  warningUnpairedSurrogate:
    "Unpaired UTF-16 surrogate escape in JSON string at",
  warningMultiDocMerged:
    "Merged {{count}} YAML documents into a single JSON array.",

  // Toasts
  toastCopied: "Result copied to clipboard",
  toastCopyFailed: "Copy failed. You can select and copy the output manually.",
  toastDownloaded: "Downloaded {{filename}}",
  toastDownloadFailed: "Download failed. Try copying the result instead.",
  toastSampleLoaded:
    "Sample loaded. Click YAML → JSON or JSON → YAML to convert.",
  toastCleared:
    "Cleared input, output, diagnostics, and restored default options.",
  toastFileLoadedYaml:
    "Loaded YAML file into memory. Click YAML → JSON to convert.",
  toastFileLoadedJson:
    "Loaded JSON file into memory. Click JSON → YAML to convert.",
  toastBackfilled: "Output moved to input and direction switched.",

  // Sanitized error messages (never embed raw input)
  "err.INVALID_OPTIONS": "Invalid conversion options were provided.",
  "err.INPUT_TOO_LARGE":
    "Input exceeds the maximum allowed size ({{maxSize}}). Reduce input size and try again.",
  "err.EMPTY_INPUT":
    "Input is empty. Provide YAML or JSON text before converting.",
  "err.NO_DATA_CONTENT":
    "No convertible data detected (input contains only whitespace, BOM, or comments).",
  "err.INVALID_RAW_SURROGATE":
    "Input contains an unpaired UTF-16 surrogate code unit. Fix the invalid character before converting.",
  "err.YAML_SYNTAX_ERROR":
    "Invalid YAML syntax detected. Check indentation, colons, quotes, or brackets at the highlighted position.",
  "err.JSON_SYNTAX_ERROR":
    "Invalid RFC 8259 JSON syntax detected at the highlighted position.",
  "err.DANGEROUS_TAG_NOT_ALLOWED":
    "Blocked dangerous executable YAML tag (such as !!js/function, !!js/regexp, or !!js/undefined) for security.",
  "err.UNSUPPORTED_TAG":
    "Unsupported custom or non-Core Schema YAML tag encountered (only YAML 1.2 Core Schema tags are permitted).",
  "err.CIRCULAR_ALIAS":
    "Circular YAML anchor/alias reference detected and blocked to prevent infinite recursion.",
  "err.ALIAS_EXPANSION_LIMIT":
    "YAML alias expansion exceeded the safety budget ({{limit}}). Reduce repeated alias nesting to prevent resource exhaustion.",
  "err.MAX_DEPTH_EXCEEDED":
    "Nesting depth exceeded the maximum safe limit ({{limit}} levels).",
  "err.MULTI_DOCUMENT_NOT_ALLOWED":
    "Detected {{count}} YAML documents (---). Single document is required by default; enable 'Multi-Doc' to merge into a JSON array.",
  "err.NON_STRING_KEY_NOT_ALLOWED":
    "YAML mapping contains a non-string scalar key (e.g. number, boolean, or null) which cannot losslessly map to JSON. Quote the key or switch Non-Str Key to 'Stringify key'.",
  "err.COMPLEX_KEY_NOT_ALLOWED":
    "YAML mapping contains a complex key (nested map or sequence), which cannot be represented as a JSON object key.",
  "err.NON_FINITE_NUMBER_NOT_ALLOWED":
    "YAML contains .nan, .inf, or -.inf, which JSON does not support (refusing to silently convert to null).",
  "err.DUPLICATE_KEY_ERROR":
    "Duplicate mapping/object key detected under strict mode.",
  "err.RESOURCE_EXHAUSTED":
    "Conversion stopped due to browser memory or runtime resource limits. Reduce input size or complexity and try again.",
  "err.FILE_READ_FAILED":
    "Failed to read the selected local file. Verify file permissions and encoding.",

  // Underlying T-02 RFC 8259 JSON syntax detail messages
  "jsonErr.UNEXPECTED_EOF": "Unexpected end of JSON input.",
  "jsonErr.UNEXPECTED_TOKEN": "Unexpected character in JSON value.",
  "jsonErr.UNEXPECTED_TRAILING_CONTENT":
    "Unexpected trailing content after the top-level JSON value.",
  "jsonErr.COMMENTS_NOT_ALLOWED":
    "Comments are not allowed in strict RFC 8259 JSON.",
  "jsonErr.SINGLE_QUOTES_NOT_ALLOWED":
    "Single-quoted strings are not allowed in RFC 8259 JSON; use double quotes.",
  "jsonErr.TRAILING_COMMA":
    "Trailing commas are not allowed in RFC 8259 JSON objects or arrays.",
  "jsonErr.EXPECTED_PROPERTY_KEY":
    "Expected a double-quoted property key after comma.",
  "jsonErr.EXPECTED_PROPERTY_KEY_OR_OBJECT_END":
    "Expected a double-quoted property key or closing '}'.",
  "jsonErr.EXPECTED_COLON": "Expected ':' after object property key.",
  "jsonErr.EXPECTED_COMMA_OR_OBJECT_END":
    "Expected ',' or closing '}' after object property value.",
  "jsonErr.EXPECTED_COMMA_OR_ARRAY_END":
    "Expected ',' or closing ']' after array element.",
  "jsonErr.UNTERMINATED_STRING": "Unterminated JSON string literal.",
  "jsonErr.UNESCAPED_CONTROL_CHAR":
    "Unescaped control character inside JSON string.",
  "jsonErr.INVALID_ESCAPE_SEQUENCE": "Invalid escape sequence in JSON string.",
  "jsonErr.INVALID_UNICODE_ESCAPE":
    "Invalid \\uXXXX Unicode escape sequence in JSON string.",
  "jsonErr.INVALID_NUMBER_LEADING_ZERO":
    "Leading zeros are not allowed in JSON numbers.",
  "jsonErr.INVALID_NUMBER": "Invalid JSON number syntax.",
  "jsonErr.INVALID_LITERAL":
    "Invalid JSON literal (only lowercase true, false, and null are allowed).",
};

export const zh: typeof en = {
  toolLabel: "YAML/JSON 互转",

  // Toolbar primary actions
  actionYamlToJson: "YAML → JSON",
  actionJsonToYaml: "JSON → YAML",
  actionClear: "清空",
  actionLoadSample: "加载示例",
  sampleStandard: "标准配置",
  sampleComplex: "注释与复杂类型",
  sampleJson: "JSON 示例",
  actionImportFile: "导入文件",
  actionImportTooltip: "纯内存读取本地 .yaml / .yml / .json 文件",

  // YAML -> JSON options
  jsonIndentLabel: "JSON 缩进",
  indent2: "2 空格",
  indent4: "4 空格",
  indentMinify: "压缩",
  multiDocLabel: "多文档",
  multiDocTooltip: "将多文档 YAML（---）合并输出为 JSON 数组",
  nonStringKeyLabel: "非字符串键",
  nonStringKeyReject: "拒绝非字符串键",
  nonStringKeyStringify: "转为字符串键",

  // JSON -> YAML options
  yamlIndentLabel: "YAML 缩进",
  quoteLabel: "引号",
  quoteMinimal: "按需精简",
  quoteDouble: "强制双引号",
  lineWidthLabel: "折行",
  lineWidthNone: "不折行",
  lineWidth80: "80 列",
  docStartLabel: "---",
  docStartTooltip: "在 YAML 输出开头添加文档分隔符 ---",

  // Panes
  inputTitleYaml: "原始输入（YAML）",
  inputTitleJson: "原始输入（JSON）",
  inputPlaceholderYaml:
    "在此粘贴 YAML 1.2 文本，或拖入 .yaml / .yml 文件，点击「YAML → JSON」（Ctrl / Cmd + Enter）…",
  inputPlaceholderJson:
    "在此粘贴标准 RFC 8259 JSON 文本，或拖入 .json 文件，点击「JSON → YAML」（Ctrl / Cmd + Enter）…",
  outputTitle: "转换结果（只读）",
  outputPlaceholderEmpty: "转换结果将在此单独展示，绝不自动覆盖左侧原始输入。",
  outputModeJson: "JSON（{{indent}}）",
  outputModeYaml: "YAML（{{indent}} 空格）",
  paneMetrics: "{{lines}} 行 · {{bytes}}",
  cursorPosition: "Ln {{line}}, Col {{column}}",
  actionCopy: "复制结果",
  actionCopied: "已复制",
  actionDownloadJson: "下载 .json",
  actionDownloadYaml: "下载 .yaml",
  actionBackfill: "回填输入区",
  actionBackfillTooltip:
    "将右侧转换结果回填至左侧输入区并切换方向，便于反向互转",
  actionWordWrap: "软换行",
  actionWordWrapTooltip: "切换视图软换行（不影响复制与下载内容）",
  dropHint: "松开即可在浏览器内存中加载 .yaml / .yml / .json 文件",

  // Status bar
  statusProcessing: "正在本地转换…",
  statusSuccessYamlToJson: "YAML → JSON 转换成功（{{docs}} 个文档）",
  statusSuccessYamlToJsonMulti:
    "YAML → JSON 转换成功（已合并 {{docs}} 个文档）",
  statusSuccessJsonToYaml: "JSON → YAML 转换成功（YAML 1.2 Core Schema）",
  statusErrorTitle: "转换未通过",
  positionLabel: "第 {{line}} 行，第 {{column}} 列",
  jumpToPositionTitle: "跳转到输入区对应位置",
  jumpToPositionAria: "跳转到输入区第 {{line}} 行第 {{column}} 列",
  bomIgnoredShort: "已忽略开头 BOM（U+FEFF）",
  warningBadge: "含 {{count}} 项警告",
  warningBadgeTruncated: "含 {{count}} 项警告（已截断）",
  warningBadgeAria: "展开并滚动查看下方共 {{count}} 项详细警告",

  // Warnings drawer
  warningsTitle: "详细警告（共 {{count}} 项）",
  warningsExpand: "展开",
  warningsCollapse: "收起",
  warningsTruncatedBadge: "最多展示 {{limit}} 项",
  warningsTruncatedNotice:
    "已达展示上限（最多展示 {{limit}} 项），其余警告已截断，总计 {{total}} 项。",
  warningsShowMore: "展开更多（当前显示 {{shown}} / {{available}} 项）",
  warningCommentsRemoved: "已移除 {{count}} 处 YAML 注释（JSON 不支持注释）。",
  warningDuplicateOccurrence: "重复键（第 {{occurrence}} 次出现）",
  warningDuplicateFirst: "首次出现：",
  warningDuplicateCurrent: "本次出现：",
  warningNonStringKey: "非字符串 YAML 键已按配置转为字符串：",
  warningNonFiniteNumber: "非有限数值（.nan / .inf）已转为 null：",
  warningUnpairedSurrogate: "JSON 字符串包含未配对代理项转义：",
  warningMultiDocMerged: "已将 {{count}} 个 YAML 文档合并输出为 JSON 数组。",

  // Toasts
  toastCopied: "已复制结果到剪贴板",
  toastCopyFailed: "复制失败，请在右侧结果区手动选中复制。",
  toastDownloaded: "已下载 {{filename}}",
  toastDownloadFailed: "下载失败，可改为复制结果文本。",
  toastSampleLoaded:
    "已加载示例，请点击「YAML → JSON」或「JSON → YAML」执行转换。",
  toastCleared: "已清空输入、输出与诊断信息，并恢复全部默认配置。",
  toastFileLoadedYaml:
    "已将本地 YAML 文件载入内存，点击「YAML → JSON」执行转换。",
  toastFileLoadedJson:
    "已将本地 JSON 文件载入内存，点击「JSON → YAML」执行转换。",
  toastBackfilled: "已将结果回填至输入区并切换转换方向。",

  // Sanitized error messages
  "err.INVALID_OPTIONS": "转换配置参数无效，请检查当前选项。",
  "err.INPUT_TOO_LARGE":
    "输入超出大小上限（{{maxSize}}），请缩减输入规模后重试。",
  "err.EMPTY_INPUT": "输入为空，请先提供 YAML 或 JSON 文本。",
  "err.NO_DATA_CONTENT":
    "未检测到可转换的数据内容（输入仅包含空白字符、BOM 或 YAML 注释）。",
  "err.INVALID_RAW_SURROGATE":
    "输入文本包含未配对的 UTF-16 代理项，已拒绝处理，请修正后重试。",
  "err.YAML_SYNTAX_ERROR":
    "YAML 语法错误，请检查标注位置附近的缩进、冒号、引号或括号。",
  "err.JSON_SYNTAX_ERROR": "JSON 语法错误（不符合 RFC 8259 标准）。",
  "err.DANGEROUS_TAG_NOT_ALLOWED":
    "已拦截危险可执行 YAML 标签（如 !!js/function、!!js/regexp、!!js/undefined），严禁反序列化任意代码。",
  "err.UNSUPPORTED_TAG":
    "遇到不支持的自定义或非 Core Schema YAML 标签（仅允许 YAML 1.2 Core Schema 标签）。",
  "err.CIRCULAR_ALIAS":
    "检测到 YAML 锚点/别名循环引用，已立即拦截以防止无限递归。",
  "err.ALIAS_EXPANSION_LIMIT":
    "YAML 别名展开超出安全预算上限（{{limit}}），已拦截潜在别名炸弹攻击。",
  "err.MAX_DEPTH_EXCEEDED":
    "数据结构嵌套深度超出安全上限（{{limit}} 层），已停止处理。",
  "err.MULTI_DOCUMENT_NOT_ALLOWED":
    "检测到 {{count}} 个 YAML 文档（---）；默认仅支持单文档转换，可开启工具栏「多文档」开关合并为 JSON 数组。",
  "err.NON_STRING_KEY_NOT_ALLOWED":
    "YAML 映射包含非字符串键（如数字、布尔值或 null），无法无损映射为 JSON；请为键加引号或切换「转为字符串键」。",
  "err.COMPLEX_KEY_NOT_ALLOWED":
    "YAML 映射包含复合键（对象或数组作为键），无法表示为合法 JSON 对象键。",
  "err.NON_FINITE_NUMBER_NOT_ALLOWED":
    "YAML 包含 .nan / .inf / -.inf 等非有限数值，JSON 不支持此类值（已拒绝静默转为 null）。",
  "err.DUPLICATE_KEY_ERROR": "严格模式下不允许出现重复映射/对象键。",
  "err.RESOURCE_EXHAUSTED":
    "处理因浏览器内存或运行时资源不足而中止，未输出部分结果；请缩减输入规模后重试。",
  "err.FILE_READ_FAILED": "读取本地文件失败，请确认文件可读且编码有效。",

  // Underlying T-02 RFC 8259 JSON syntax detail messages
  "jsonErr.UNEXPECTED_EOF": "输入提前结束，JSON 值未完整闭合。",
  "jsonErr.UNEXPECTED_TOKEN": "遇到意外字符，此处应为合法的 JSON 值。",
  "jsonErr.UNEXPECTED_TRAILING_CONTENT": "顶层 JSON 值之后存在多余内容。",
  "jsonErr.COMMENTS_NOT_ALLOWED": "标准 RFC 8259 JSON 不允许包含注释。",
  "jsonErr.SINGLE_QUOTES_NOT_ALLOWED":
    "标准 RFC 8259 JSON 不允许单引号字符串，请使用双引号。",
  "jsonErr.TRAILING_COMMA": "标准 RFC 8259 JSON 对象或数组不允许尾随逗号。",
  "jsonErr.EXPECTED_PROPERTY_KEY": "逗号后缺少双引号包裹的对象属性键名。",
  "jsonErr.EXPECTED_PROPERTY_KEY_OR_OBJECT_END":
    "此处应为双引号包裹的对象属性键名或结束符 '}'。",
  "jsonErr.EXPECTED_COLON": "对象属性键名后缺少冒号 ':'。",
  "jsonErr.EXPECTED_COMMA_OR_OBJECT_END":
    "对象成员值之后应为逗号 ',' 或结束符 '}'。",
  "jsonErr.EXPECTED_COMMA_OR_ARRAY_END":
    "数组元素之后应为逗号 ',' 或结束符 ']'。",
  "jsonErr.UNTERMINATED_STRING": "JSON 字符串字面量未闭合，缺少结束双引号。",
  "jsonErr.UNESCAPED_CONTROL_CHAR":
    "JSON 字符串内不允许出现未转义的控制字符（如直接换行或制表符）。",
  "jsonErr.INVALID_ESCAPE_SEQUENCE": "JSON 字符串包含非法转义序列。",
  "jsonErr.INVALID_UNICODE_ESCAPE":
    "非法的 \\uXXXX Unicode 转义序列，须紧跟 4 位十六进制数字。",
  "jsonErr.INVALID_NUMBER_LEADING_ZERO": "JSON 数值不允许出现前导零。",
  "jsonErr.INVALID_NUMBER": "非法的 JSON 数值格式。",
  "jsonErr.INVALID_LITERAL":
    "非法的 JSON 关键字字面量（仅允许小写 true、false、null）。",
};

i18n.addResourceBundle("en", "yamlJson", en);
i18n.addResourceBundle("zh-CN", "yamlJson", zh);

export type YamlJsonI18nKey = keyof typeof en;

export function errorCodeToI18nKey(
  code: YamlJsonErrorCode | "FILE_READ_FAILED",
): YamlJsonI18nKey {
  return `err.${code}` as YamlJsonI18nKey;
}

export function jsonErrorCodeToI18nKey(
  code?: JsonErrorCode,
): YamlJsonI18nKey | null {
  if (!code) return null;
  const candidate = `jsonErr.${code}` as YamlJsonI18nKey;
  return candidate in en ? candidate : null;
}

export function useYamlJsonTranslation() {
  const { i18n: instance } = useTranslation();
  const isZh = instance.resolvedLanguage === "zh-CN";
  return {
    isZh,
    t: (key: YamlJsonI18nKey, options?: Record<string, unknown>) =>
      String(
        instance.t(key, {
          ns: "yamlJson",
          defaultValue: en[key],
          ...options,
        }),
      ),
  };
}
