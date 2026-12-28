/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-27 XML Formatter / Minifier.
 * All error and status templates are self-contained and NEVER embed raw user input.
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type { XmlErrorCode } from "../../utils/xmlTool/index.ts";

export const en = {
  toolLabel: "XML Formatter / Minifier / Validator",
  actionFormat: "Format",
  actionMinify: "Minify",
  actionValidate: "Validate",
  actionClear: "Clear",
  actionLoadSample: "Load Example",
  actionImportFile: "Import .xml",
  actionInputWrap: "Wrap",
  actionInputWrapTooltip: "Toggle soft word wrapping in input editor",
  actionWordWrap: "Wrap",
  actionWordWrapTooltip:
    "Toggle soft word wrapping in output view (display only; does not alter copied or downloaded bytes)",
  actionBackfill: "Fill Input",
  actionBackfillTooltip: "Replace input editor content with current output",
  actionCopyResult: "Copy Result",
  actionDownloadXml: "Download .xml",
  indentLabel: "Indent",
  indent2: "2 spaces",
  indent4: "4 spaces",
  indentCandidateTooltip:
    "Candidate default (2 spaces / 4 spaces, LF); pending formal freeze under Q-03 / A-016",

  // Panes
  inputTitle: "Raw XML Input",
  inputPlaceholder:
    "Paste, type, or drag & drop a local .xml file here, then click Format, Minify, or Validate…",
  inputDropHint: "Drop local .xml file to load into browser memory",
  inputMetrics: "{{bytes}} · {{chars}} chars · {{lines}} lines",
  outputTitle: "Result (Read-only)",
  outputPlaceholderEmpty:
    "Formatted or minified XML will appear here. Original input is never overwritten automatically.",
  outputPlaceholderValidated:
    "XML validation passed. Click Format or Minify to generate transformed output.",
  outputModeFormatted: "Formatted ({{indent}} spaces)",
  outputModeMinified: "Minified",
  outputModeValidated: "Validated",
  outputMetrics: "{{lines}} lines · {{bytes}}",
  outputMinifyRatio: "{{from}} → {{to}} ({{delta}})",
  cursorPosition: "Ln {{line}}, Col {{column}}",
  positionLabel: "Line {{line}}, Col {{column}}",
  jumpToPositionTitle: "Jump to this position in input",
  jumpToPositionAria: "Jump to Line {{line}}, Column {{column}} in input",

  // Status & banners
  statusProcessing: "Processing XML locally…",
  statusValidValidate: "Valid XML 1.0 ({{elements}} elements, depth {{depth}})",
  statusValidFormat: "Formatted ({{indent}} spaces, LF)",
  statusValidMinify: "Minified (mixed content & text preserved)",
  statusErrorSecurity: "Security Blocked",
  statusErrorSyntax: "XML Syntax Error",
  statusErrorLimit: "Limit Exceeded",
  statusErrorEmpty: "Empty Input",
  statusErrorCapability: "Capability Unavailable",
  statusErrorRuntime: "Processing Failed",
  statusFileError: "File Load Failed",
  bomIgnoredShort: "Leading BOM (U+FEFF) ignored",
  bomIgnoredNotice:
    "Leading UTF-8 BOM (U+FEFF) was detected and ignored. Positions match original input (BOM occupies line 1, col 1), and outputs exclude BOM.",
  mixedContentBadge: "Mixed content preserved ({{count}})",
  xmlSpaceBadge: 'xml:space="preserve" ({{count}})',

  // Toasts
  toastCopied: "Result copied to clipboard",
  toastCopyFailed:
    "Copy failed. You can select and copy the output text manually.",
  toastDownloaded: "Downloaded {{filename}}",
  toastDownloadFailed:
    "Download failed. You can copy or manually save the output text.",
  toastSampleLoaded:
    "Sample XML loaded. Click Format, Minify, or Validate to run.",
  toastCleared:
    "Cleared input, output, diagnostics, and reset indent to 2 spaces.",
  toastBackfilled: "Output loaded into input editor.",
  toastFileLoaded: "Loaded local XML file into browser memory.",
  errFileTooLarge:
    "Selected file exceeds the maximum allowed size ({{maxSize}}). Reduce the file size and try again.",
  errFileReadFailed:
    "Failed to read the selected local file. Ensure it is a readable UTF-8 XML file.",

  // Error codes (never leak raw user input)
  "err.INVALID_OPTIONS": "Invalid processing options were provided.",
  "err.CAPABILITY_UNAVAILABLE":
    "Required local browser XML processing capability is unavailable. Processing stopped without using any online service.",
  "err.EMPTY_INPUT": "Input is empty. Provide XML content before running.",
  "err.MISSING_XML_CONTENT":
    "Missing XML content (input contains only whitespace or BOM).",
  "err.INPUT_TOO_LARGE":
    "Input exceeds the A-013 candidate size limit ({{maxSize}}). Reduce the input size and try again.",
  "err.MAX_DEPTH_EXCEEDED":
    "XML nesting depth exceeds the maximum allowed limit ({{maxDepth}} levels).",
  "err.MAX_NODES_EXCEEDED":
    "XML node count exceeds the maximum allowed limit ({{maxNodes}} nodes).",
  "err.MAX_ATTRIBUTES_EXCEEDED":
    "Element attribute count exceeds the maximum allowed limit ({{maxAttributes}} attributes).",
  "err.INVALID_RAW_SURROGATE":
    "Input text contains an unpaired UTF-16 surrogate code unit. Fix the invalid character before processing.",
  "err.INVALID_XML_CHAR":
    "Input contains an illegal XML 1.0 control or non-character code point.",
  "err.XXE_EXTERNAL_ENTITY_BLOCKED":
    "Blocked external entity declaration (XXE SYSTEM/PUBLIC). External entities and network fetches are strictly prohibited.",
  "err.XXE_EXTERNAL_DTD_BLOCKED":
    "Blocked external DTD declaration (DOCTYPE SYSTEM/PUBLIC). External DTD resolution is strictly prohibited.",
  "err.XXE_PARAMETER_ENTITY_BLOCKED":
    "Blocked DTD parameter entity declaration or reference (%name;). External and parameter entities are strictly prohibited.",
  "err.XXE_CUSTOM_ENTITY_BLOCKED":
    "Blocked custom <!ENTITY> declaration to prevent entity expansion (Billion Laughs) DoS. Only XML 1.0 predefined entities and numeric character references are allowed.",
  "err.XXE_EXTERNAL_XINCLUDE_BLOCKED":
    "Blocked XInclude directive with external href reference. External resource inclusion is strictly prohibited.",
  "err.INVALID_XML_DECL":
    "Invalid XML declaration (<?xml ...?> must appear at the very start of the document with valid version/encoding/standalone attributes).",
  "err.INVALID_PI":
    "Invalid or unterminated XML processing instruction (<?target ...?>).",
  "err.INVALID_COMMENT":
    "Invalid or unterminated XML comment (<!-- ... --> cannot contain '--' inside its body).",
  "err.INVALID_CDATA":
    "Invalid or unterminated CDATA section (<![CDATA[...]]> is only allowed inside an element).",
  "err.INVALID_CDATA_END_IN_TEXT":
    "The sequence ']]>' is not allowed inside regular XML text content.",
  "err.INVALID_DOCTYPE":
    "Invalid, duplicate, or misplaced DOCTYPE declaration.",
  "err.UNEXPECTED_CONTENT_OUTSIDE_ROOT":
    "Unexpected non-whitespace text content outside the root XML element.",
  "err.MULTIPLE_ROOT_ELEMENTS":
    "XML 1.0 documents must have exactly one root element; found an extra top-level element.",
  "err.MISSING_ROOT_ELEMENT": "XML document is missing a root element.",
  "err.INVALID_TAG_NAME": "Invalid XML element tag name.",
  "err.UNCLOSED_TAG": "Unclosed XML tag; expected '>' or '/>'.",
  "err.MISMATCHED_CLOSING_TAG":
    "Mismatched or unexpected closing tag; nesting does not match the open element.",
  "err.UNCLOSED_ELEMENT": "Reached end of input with an unclosed XML element.",
  "err.DUPLICATE_ATTRIBUTE":
    "Duplicate attribute name detected on the same XML element.",
  "err.INVALID_ATTRIBUTE_SYNTAX":
    "Invalid attribute syntax (expected whitespace-separated name=\"value\" pairs without raw '<').",
  "err.UNTERMINATED_ATTRIBUTE": "Attribute value is missing its closing quote.",
  "err.UNESCAPED_AMPERSAND":
    "Unescaped '&' character detected; use '&amp;' or a valid character/entity reference.",
  "err.UNDECLARED_ENTITY_REFERENCE":
    "Undeclared or custom entity reference detected; only predefined XML 1.0 entities (&amp;, &lt;, &gt;, &quot;, &apos;) and numeric character references are supported.",
  "err.INVALID_CHAR_REFERENCE":
    "Invalid numeric character reference (&#...; or &#x...;) or illegal XML 1.0 code point.",
  "err.RESOURCE_EXHAUSTED":
    "Processing stopped due to browser memory or runtime resource limits. No partial XML was emitted.",
};

export const zh: typeof en = {
  toolLabel: "XML 格式化 / 压缩 / 校验",
  actionFormat: "格式化",
  actionMinify: "压缩",
  actionValidate: "校验",
  actionClear: "清空",
  actionLoadSample: "加载示例",
  actionImportFile: "导入 .xml",
  actionInputWrap: "软换行",
  actionInputWrapTooltip: "切换输入区视图软换行",
  actionWordWrap: "自动换行",
  actionWordWrapTooltip:
    "切换结果区视图软换行（仅视觉展示，绝不改变复制与下载的字节内容）",
  actionBackfill: "回填至输入区",
  actionBackfillTooltip: "将当前处理结果回填至左侧输入区",
  actionCopyResult: "复制结果",
  actionDownloadXml: "下载 .xml",
  indentLabel: "缩进",
  indent2: "2 空格",
  indent4: "4 空格",
  indentCandidateTooltip:
    "当前为候选默认（2 空格 / 4 空格，LF 换行），待 Q-03 / A-016 正式冻结",

  // Panes
  inputTitle: "原始 XML 输入",
  inputPlaceholder:
    "在此粘贴、输入或拖入本地 .xml 文件，随后点击「格式化」、「压缩」或「校验」…",
  inputDropHint: "松开即可将本地 .xml 文件载入浏览器内存",
  inputMetrics: "{{bytes}} · {{chars}} 字符 · {{lines}} 行",
  outputTitle: "处理结果（只读）",
  outputPlaceholderEmpty:
    "格式化或压缩后的 XML 将在此单独展示，绝不自动覆盖左侧原始输入。",
  outputPlaceholderValidated:
    "XML 校验通过；如需生成转换文本，请点击「格式化」或「压缩」。",
  outputModeFormatted: "已格式化（{{indent}} 空格）",
  outputModeMinified: "已压缩",
  outputModeValidated: "仅校验",
  outputMetrics: "{{lines}} 行 · {{bytes}}",
  outputMinifyRatio: "{{from}} → {{to}} ({{delta}})",
  cursorPosition: "Ln {{line}}, Col {{column}}",
  positionLabel: "第 {{line}} 行，第 {{column}} 列",
  jumpToPositionTitle: "跳转定位到输入区对应行列",
  jumpToPositionAria: "跳转到输入区第 {{line}} 行第 {{column}} 列",

  // Status & banners
  statusProcessing: "正在本地处理 XML…",
  statusValidValidate:
    "XML 1.0 校验通过（{{elements}} 个元素，深度 {{depth}}）",
  statusValidFormat: "已按 {{indent}} 空格格式化（LF）",
  statusValidMinify: "已压缩（已保护混合内容与有效空白）",
  statusErrorSecurity: "安全拦截",
  statusErrorSyntax: "XML 语法错误",
  statusErrorLimit: "超出上限",
  statusErrorEmpty: "输入为空",
  statusErrorCapability: "能力不可用",
  statusErrorRuntime: "处理失败",
  statusFileError: "文件读取失败",
  bomIgnoredShort: "已忽略开头 BOM（U+FEFF）",
  bomIgnoredNotice:
    "已检测到并忽略输入开头的 UTF-8 BOM（U+FEFF）。行列位置仍对应原始输入（BOM 占第 1 行第 1 列），所有输出均不附加 BOM。",
  mixedContentBadge: "已保护混合内容（{{count}} 处）",
  xmlSpaceBadge: 'xml:space="preserve"（{{count}} 处）',

  // Toasts
  toastCopied: "已复制结果到剪贴板",
  toastCopyFailed: "复制失败，请在右侧结果区手动选中复制。",
  toastDownloaded: "已下载 {{filename}}",
  toastDownloadFailed: "下载失败，可改为复制结果文本。",
  toastSampleLoaded: "已加载示例 XML，请点击「格式化」、「压缩」或「校验」。",
  toastCleared: "已清空输入、结果与诊断状态，并将缩进重置为 2 空格。",
  toastBackfilled: "已将处理结果回填至输入区。",
  toastFileLoaded: "已将本地 XML 文件载入浏览器内存。",
  errFileTooLarge:
    "所选文件超出允许上限（{{maxSize}}），请缩减文件大小后重试。",
  errFileReadFailed:
    "读取本地文件失败，请确认文件可读且为 UTF-8 编码的 XML 文本。",

  // Error codes (never leak raw user input)
  "err.INVALID_OPTIONS": "处理选项无效，请检查当前配置。",
  "err.CAPABILITY_UNAVAILABLE":
    "本地浏览器 XML 处理所需能力不可用，已停止操作（绝不调用在线服务替代）。",
  "err.EMPTY_INPUT": "输入为空，请提供 XML 内容后再执行操作。",
  "err.MISSING_XML_CONTENT": "缺少 XML 内容（输入仅包含空白字符或 BOM）。",
  "err.INPUT_TOO_LARGE":
    "输入超出 A-013 候选大小上限（{{maxSize}}），请缩减输入规模后重试。",
  "err.MAX_DEPTH_EXCEEDED":
    "XML 元素嵌套深度超出允许上限（最大 {{maxDepth}} 层）。",
  "err.MAX_NODES_EXCEEDED":
    "XML 节点总数超出允许上限（最大 {{maxNodes}} 个节点）。",
  "err.MAX_ATTRIBUTES_EXCEEDED":
    "单个元素的属性数量超出允许上限（最大 {{maxAttributes}} 个属性）。",
  "err.INVALID_RAW_SURROGATE":
    "输入文本包含未配对的 UTF-16 代理项，已拒绝处理，请修正原输入后重试。",
  "err.INVALID_XML_CHAR": "输入包含 XML 1.0 非法控制字符或非法码点。",
  "err.XXE_EXTERNAL_ENTITY_BLOCKED":
    "已拦截外部实体声明（XXE SYSTEM/PUBLIC）：严禁解析外部实体或发起任何外部网络请求。",
  "err.XXE_EXTERNAL_DTD_BLOCKED":
    "已拦截外部 DTD 声明（DOCTYPE SYSTEM/PUBLIC）：严禁加载外部 DTD 资源。",
  "err.XXE_PARAMETER_ENTITY_BLOCKED":
    "已拦截 DTD 参数实体声明或引用（%name;）：严禁外部与参数实体解析。",
  "err.XXE_CUSTOM_ENTITY_BLOCKED":
    "已拦截自定义 <!ENTITY> 声明以防范实体扩展炸弹（Billion Laughs / DoS）；仅允许 XML 1.0 预定义实体与合法数字字符引用。",
  "err.XXE_EXTERNAL_XINCLUDE_BLOCKED":
    "已拦截携带外部 href 的 XInclude 指令：严禁引入外部资源。",
  "err.INVALID_XML_DECL":
    "非法的 XML 声明（<?xml ...?> 必须位于文档最开头，且仅允许合法的 version/encoding/standalone 属性）。",
  "err.INVALID_PI": "非法或未闭合的 XML 处理指令（<?target ...?>）。",
  "err.INVALID_COMMENT":
    "非法或未闭合的 XML 注释（<!-- ... --> 内部不允许包含 '--'）。",
  "err.INVALID_CDATA":
    "非法或未闭合的 CDATA 区块（<![CDATA[...]]> 仅允许出现在元素内部）。",
  "err.INVALID_CDATA_END_IN_TEXT": "普通 XML 文本内容中不允许出现 ']]>' 序列。",
  "err.INVALID_DOCTYPE": "非法、重复或位置错误的 DOCTYPE 声明。",
  "err.UNEXPECTED_CONTENT_OUTSIDE_ROOT": "根元素之外存在非空白文本内容。",
  "err.MULTIPLE_ROOT_ELEMENTS":
    "XML 1.0 文档只能包含唯一根元素，检测到多余顶层元素。",
  "err.MISSING_ROOT_ELEMENT": "XML 文档缺少根元素。",
  "err.INVALID_TAG_NAME": "非法的 XML 标签名称。",
  "err.UNCLOSED_TAG": "XML 标签未闭合，缺少 '>' 或 '/>'。",
  "err.MISMATCHED_CLOSING_TAG": "结束标签与当前打开的元素不匹配或嵌套错位。",
  "err.UNCLOSED_ELEMENT": "输入提前结束，存在未闭合的 XML 元素。",
  "err.DUPLICATE_ATTRIBUTE": "同一元素上存在重复的属性名。",
  "err.INVALID_ATTRIBUTE_SYNTAX":
    "属性语法错误（属性间需以空白分隔、须带引号包裹，且属性值内不得包含裸 '<'）。",
  "err.UNTERMINATED_ATTRIBUTE": "属性值缺少结束引号。",
  "err.UNESCAPED_AMPERSAND":
    "检测到未转义的裸 '&' 字符，请使用 '&amp;' 或合法字符/实体引用。",
  "err.UNDECLARED_ENTITY_REFERENCE":
    "检测到未声明或自定义实体引用；仅支持 XML 1.0 预定义实体（&amp;、&lt;、&gt;、&quot;、&apos;）及数字字符引用。",
  "err.INVALID_CHAR_REFERENCE":
    "非法的数字字符引用（&#...; 或 &#x...;）或引用了 XML 1.0 非法码点。",
  "err.RESOURCE_EXHAUSTED":
    "因浏览器内存或运行资源受限，处理已安全中止且未输出部分结果。",
};

i18n.addResourceBundle("en", "xmlFormatter", en);
i18n.addResourceBundle("zh-CN", "xmlFormatter", zh);

export type XmlFormatterKey = keyof typeof en;

export function xmlErrorCodeToI18nKey(code: XmlErrorCode): XmlFormatterKey {
  return `err.${code}` as XmlFormatterKey;
}

export function useXmlFormatterTranslation() {
  const { i18n: instance } = useTranslation();
  const isZh = instance.resolvedLanguage === "zh-CN";
  return {
    isZh,
    t: (key: XmlFormatterKey, options?: Record<string, unknown>) =>
      String(
        instance.t(key, {
          ns: "xmlFormatter",
          defaultValue: en[key],
          ...options,
        }),
      ),
  };
}
