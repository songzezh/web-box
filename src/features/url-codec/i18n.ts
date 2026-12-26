/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-04 URL Codec & Parser.
 * All error and status templates are self-contained and never embed raw user input.
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type { UrlToolErrorCode } from "../../utils/urlTool/index.ts";

export const en = {
  toolLabel: "URL Encode / Decode & Parser",

  // Views
  viewCodec: "Codec",
  viewParse: "Param Parser",

  // Toolbar actions
  actionEncode: "Encode",
  actionDecode: "Decode",
  actionParse: "Parse",
  actionSwap: "Swap",
  actionSwapTitle: "Move valid output into input",
  actionGoToParse: "Parse Params",
  actionGoToParseTitle:
    "Send valid output to input and switch to Param Parser mode",
  actionLoadSample: "Load Example",
  actionClear: "Clear",
  actionCopyResult: "Copy Result",
  actionCopyRawUrl: "Copy Raw URL",
  actionDownloadTxt: "Download .txt",
  actionWordWrap: "Wrap",
  actionWordWrapTooltip: "Toggle soft wrapping in output view (display only)",
  actionCopyValue: "Copy",
  actionDeleteRow: "Delete",
  actionAddParam: "Add Parameter",
  actionShowRaw: "Show Raw",
  actionCopyRebuilt: "Copy Rebuilt URL",
  actionApplyRebuilt: "Apply to Input",
  actionCopyJson: "Copy JSON",
  actionDownloadJson: "Download .json",
  actionTogglePasswordShow: "Show password",
  actionTogglePasswordHide: "Hide password",

  // Mode selector & options
  modeLabel: "Mode",
  modeComponent: "Component",
  modeUri: "Full URI",
  modeForm: "Form (+ space)",
  optionStrictRfc3986: "Strict RFC 3986",
  optionStrictRfc3986Hint:
    "Also escape ! ' ( ) * in Component / Form mode (not applicable in Full URI mode)",
  optionPlusAsSpace: "+ as space",
  optionPlusAsSpaceHint:
    "Decode '+' as space and encode spaces as '+' (Form rule). Turn off for strict RFC 3986 (%20)",
  parseResultViewLabel: "Parser Result View",
  parseViewTable: "Table",
  parseViewJson: "JSON",

  // Panes
  inputTitle: "Input",
  inputUrlTitle: "URL / Query Input",
  inputCodecPlaceholder:
    "Paste or type text, query value, or URL here, then click Encode or Decode…",
  inputParsePlaceholder:
    "Paste a full URL (https://…), relative path (/api/search?q=1), pure query (?a=1&b=2 or a=1&b=2), or hash route (#/page?id=1), then click Parse…",
  outputTitle: "Result (Read-only)",
  outputPlaceholderEmpty:
    "Encoded or decoded output will appear here. Original input is never overwritten.",
  parseOutputTitle: "URL Components & Parameters",
  parsePlaceholderEmpty:
    "Click Parse to inspect URL components, edit ordered Query / Hash parameters, rebuild URLs losslessly, or export JSON.",

  // Input kind badges
  kindFullUrl: "Full URL",
  kindRelativeUrl: "Relative Path",
  kindQueryString: "Query String",

  // Parse view labels
  componentsTitle: "URL Components",
  partProtocol: "Protocol",
  partOrigin: "Origin",
  partHost: "Host",
  partHostname: "Hostname",
  partPort: "Port",
  partUsername: "Username",
  partPassword: "Password",
  partPathname: "Pathname",
  partPathSegments: "Segments",
  partHash: "Hash",
  partEmpty: "—",
  querySectionTitle: "Query Parameters ({{enabled}}/{{total}})",
  hashQuerySectionTitle: "Hash Route Parameters ({{enabled}}/{{total}})",
  queryEmpty: "No query parameters found. Click + Add Parameter to create one.",
  queryColEnable: "On",
  queryColKey: "Key",
  queryColValue: "Value",
  queryColRaw: "Raw Encoded",
  queryColAction: "Actions",
  queryKeyPlaceholder: "key",
  queryValuePlaceholder: "value",
  queryRawPrefix: "raw:",
  rebuiltTitle: "Reconstructed URL Preview",
  rebuiltEmpty: "(Empty)",
  jsonTitle: "Query Parameters JSON",
  hashJsonTitle: "Hash Route Parameters JSON",
  jsonPlaceholderEmpty: "Parse a URL or query string to view structured JSON.",

  // Metrics
  metricsInput: "{{chars}} chars · {{bytes}}",
  metricsOutput: "{{chars}} chars · {{bytes}}",
  metricsOutputDelta: "{{chars}} chars · {{bytes}} ({{delta}})",

  // Status & badges
  statusProcessing: "Processing locally in memory…",
  statusEncoded: "Encoded ({{mode}}{{strict}})",
  statusDecoded: "Decoded ({{mode}})",
  statusParsed: "Parsed {{kind}} ({{count}} query params)",
  statusParsedWithHash:
    "Parsed {{kind}} ({{count}} query · {{hashCount}} hash params)",
  statusFailedTitle: "Processing Stopped",
  badgeComponent: "Component",
  badgeUri: "Full URI",
  badgeForm: "Form (+)",
  badgeStrict: ", Strict RFC 3986",
  positionBadge: "Pos {{position}}",
  paramLocationBadge: "{{scope}} #{{index}} ({{part}})",
  scopeQuery: "Query",
  scopeHash: "Hash",
  partKey: "Key",
  partValue: "Value",

  // Toasts
  toastCopied: "Copied to clipboard",
  toastCopyFailed: "Copy failed. You can select and copy the text manually.",
  toastDownloaded: "Downloaded {{filename}}",
  toastDownloadFailed: "Download failed. Please try again.",
  toastSampleLoaded: "Sample loaded. Click an action button to run.",
  toastSwapped: "Moved output into input. Click Encode or Decode to run.",
  toastSentToParser: "Sent output to Param Parser.",
  toastAppliedRebuilt: "Applied reconstructed URL to input.",
  toastCleared: "Cleared input, output, and reset options to defaults.",

  // Errors (never embed user input)
  "err.CAPABILITY_UNAVAILABLE":
    "Required browser APIs (TextEncoder / TextDecoder / URL) are unavailable. Operation stopped without using any external service.",
  "err.INVALID_OPTIONS": "Invalid URL codec configuration options.",
  "err.EMPTY_INPUT": "Input is empty. Provide text or a URL before running.",
  "err.INPUT_TOO_LARGE":
    "Input exceeds the maximum allowed size ({{maxSize}}). Reduce input size and try again.",
  "err.INVALID_RAW_SURROGATE":
    "Input contains an unpaired UTF-16 surrogate code unit. Fix the invalid character before processing.",
  "err.INCOMPLETE_PERCENT_ENCODING":
    "Incomplete percent-encoding sequence (fewer than 2 hex digits after '%'). Fix the input and try again.",
  "err.INVALID_PERCENT_ENCODING":
    "Invalid percent-encoding sequence (non-hexadecimal characters after '%'). Fix the input and try again.",
  "err.INVALID_UTF8_SEQUENCE":
    "Contains an invalid or truncated UTF-8 percent-encoded byte sequence. Decoding stopped to prevent garbled output.",
  "err.INVALID_URL":
    "Input has a malformed URL syntax. Fix the scheme/host or enter a valid relative path / query string.",
  "err.RESOURCE_EXHAUSTED":
    "Processing stopped due to insufficient browser memory or runtime limits. Reduce input size and try again.",
};

export const zh: typeof en = {
  toolLabel: "URL 编解码与参数解析",

  // Views
  viewCodec: "编解码",
  viewParse: "参数解析",

  // Toolbar actions
  actionEncode: "编码",
  actionDecode: "解码",
  actionParse: "解析",
  actionSwap: "交换",
  actionSwapTitle: "将有效输出结果填入左侧输入区",
  actionGoToParse: "去解析参数",
  actionGoToParseTitle: "将当前有效输出填入输入区并切至参数解析模式",
  actionLoadSample: "加载示例",
  actionClear: "清空",
  actionCopyResult: "复制结果",
  actionCopyRawUrl: "复制原 URL",
  actionDownloadTxt: "下载 .txt",
  actionWordWrap: "自动换行",
  actionWordWrapTooltip: "切换结果区视图软换行（不影响复制与下载内容）",
  actionCopyValue: "复制",
  actionDeleteRow: "删除",
  actionAddParam: "添加参数",
  actionShowRaw: "显示原始编码",
  actionCopyRebuilt: "复制重构 URL",
  actionApplyRebuilt: "回填至输入框",
  actionCopyJson: "复制 JSON",
  actionDownloadJson: "下载 .json",
  actionTogglePasswordShow: "显示密码",
  actionTogglePasswordHide: "隐藏密码",

  // Mode selector & options
  modeLabel: "模式",
  modeComponent: "组件 (Component)",
  modeUri: "完整 URI",
  modeForm: "表单 (+ 空格)",
  optionStrictRfc3986: "严格 RFC 3986",
  optionStrictRfc3986Hint:
    "在组件 / 表单模式下额外转义 ! ' ( ) *（完整 URI 模式保留结构分隔符）",
  optionPlusAsSpace: "+ 转空格",
  optionPlusAsSpaceHint:
    "按表单规则将 + 解码为空格并将空格编码为 +；关闭后按严格 RFC 3986 保留 +（空格编码为 %20）",
  parseResultViewLabel: "解析结果视图",
  parseViewTable: "参数表格",
  parseViewJson: "JSON 视图",

  // Panes
  inputTitle: "原始输入",
  inputUrlTitle: "URL / Query 输入",
  inputCodecPlaceholder:
    "在此粘贴或输入文本、参数值或 URL，随后点击「编码」或「解码」…",
  inputParsePlaceholder:
    "粘贴完整 URL（https://…）、相对路径（/api/search?q=1）、纯 Query（?a=1&b=2 或 a=1&b=2）或 Hash 路由（#/page?id=1），点击「解析」…",
  outputTitle: "输出结果（只读）",
  outputPlaceholderEmpty:
    "编码或解码结果将在此独立展示，绝不覆盖左侧原始输入。",
  parseOutputTitle: "URL 结构与参数工作台",
  parsePlaceholderEmpty:
    "点击「解析」即可拆解 URL 成分、可视化增删改 Query / Hash 参数、实时无损重构 URL 并导出 JSON。",

  // Input kind badges
  kindFullUrl: "完整 URL",
  kindRelativeUrl: "相对路径",
  kindQueryString: "纯 Query",

  // Parse view labels
  componentsTitle: "URL 结构成分",
  partProtocol: "Protocol",
  partOrigin: "Origin",
  partHost: "Host",
  partHostname: "Hostname",
  partPort: "Port",
  partUsername: "Username",
  partPassword: "Password",
  partPathname: "Pathname",
  partPathSegments: "路径分段",
  partHash: "Hash",
  partEmpty: "—",
  querySectionTitle: "Query 参数（已启用 {{enabled}} / 共 {{total}} 项）",
  hashQuerySectionTitle: "Hash 查询参数（已启用 {{enabled}} / 共 {{total}} 项）",
  queryEmpty: "当前无 Query 参数，点击下方「添加参数」可新增。",
  queryColEnable: "启用",
  queryColKey: "Key",
  queryColValue: "Value",
  queryColRaw: "原始编码",
  queryColAction: "操作",
  queryKeyPlaceholder: "参数名",
  queryValuePlaceholder: "参数值",
  queryRawPrefix: "原始:",
  rebuiltTitle: "重构 URL 实时预览",
  rebuiltEmpty: "（空）",
  jsonTitle: "Query 参数 JSON",
  hashJsonTitle: "Hash 查询参数 JSON",
  jsonPlaceholderEmpty: "解析 URL 或 Query 字符串后将在此展示格式化 JSON。",

  // Metrics
  metricsInput: "{{chars}} 字符 · {{bytes}}",
  metricsOutput: "{{chars}} 字符 · {{bytes}}",
  metricsOutputDelta: "{{chars}} 字符 · {{bytes}} ({{delta}})",

  // Status & badges
  statusProcessing: "正在浏览器本地内存中处理…",
  statusEncoded: "编码完成（{{mode}}{{strict}}）",
  statusDecoded: "解码完成（{{mode}}）",
  statusParsed: "解析完成（{{kind}}，共 {{count}} 个 Query 参数）",
  statusParsedWithHash:
    "解析完成（{{kind}}，{{count}} 个 Query · {{hashCount}} 个 Hash 参数）",
  statusFailedTitle: "处理已中止",
  badgeComponent: "组件模式",
  badgeUri: "完整 URI",
  badgeForm: "表单模式 (+)",
  badgeStrict: "，严格 RFC 3986",
  positionBadge: "位置 {{position}}",
  paramLocationBadge: "{{scope}} 第 {{index}} 项 ({{part}})",
  scopeQuery: "Query",
  scopeHash: "Hash",
  partKey: "Key",
  partValue: "Value",

  // Toasts
  toastCopied: "已复制到剪贴板",
  toastCopyFailed: "复制失败，请手动选中文本复制。",
  toastDownloaded: "已下载 {{filename}}",
  toastDownloadFailed: "下载失败，请重试。",
  toastSampleLoaded: "已加载示例，请点击操作按钮执行。",
  toastSwapped: "已将结果填入左侧输入区，请选择操作重新执行。",
  toastSentToParser: "已将结果送入参数解析模式。",
  toastAppliedRebuilt: "已将重构 URL 回填至输入框并重新解析。",
  toastCleared: "已清空输入、结果与错误状态，并恢复默认配置。",

  // Errors (never embed user input)
  "err.CAPABILITY_UNAVAILABLE":
    "当前运行环境缺少必需的本地能力（TextEncoder / TextDecoder / URL），已停止操作，不会转用在线服务。",
  "err.INVALID_OPTIONS": "URL 编解码配置参数无效。",
  "err.EMPTY_INPUT": "输入为空，请提供文本或 URL 后再执行。",
  "err.INPUT_TOO_LARGE":
    "输入超出大小上限（{{maxSize}}），请缩减输入内容后重试。",
  "err.INVALID_RAW_SURROGATE":
    "输入包含未配对的 UTF-16 代理项，已拒绝处理，请修正原输入后重试。",
  "err.INCOMPLETE_PERCENT_ENCODING":
    "包含不完整的百分号编码序列（% 后不足两位十六进制字符），已拒绝处理。",
  "err.INVALID_PERCENT_ENCODING":
    "包含非法的百分号编码序列（% 后存在非十六进制字符），已拒绝处理。",
  "err.INVALID_UTF8_SEQUENCE":
    "包含无效的 UTF-8 百分号字节序列，已中止解码以防止产生乱码。",
  "err.INVALID_URL":
    "URL 语法不合法，请检查协议/主机格式，或输入合法的相对路径 / Query 字符串。",
  "err.RESOURCE_EXHAUSTED":
    "处理因浏览器内存或运行资源不足而中止，未输出部分结果；请缩减输入规模后重试。",
};

i18n.addResourceBundle("en", "urlCodecTool", en);
i18n.addResourceBundle("zh-CN", "urlCodecTool", zh);

export type UrlCodecToolKey = keyof typeof en;

export function errorCodeToI18nKey(code: UrlToolErrorCode): UrlCodecToolKey {
  return `err.${code}` as UrlCodecToolKey;
}

export function useUrlCodecTranslation() {
  const { i18n: instance } = useTranslation();
  const isZh = instance.resolvedLanguage === "zh-CN";
  return {
    isZh,
    t: (key: UrlCodecToolKey, options?: Record<string, unknown>) =>
      String(
        instance.t(key, {
          ns: "urlCodecTool",
          defaultValue: en[key],
          ...options,
        }),
      ),
  };
}
