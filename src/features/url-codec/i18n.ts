/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-04 URL Codec & Parser.
 * All error and status templates are self-contained and never embed raw user input.
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type { UrlToolErrorCode } from "../../utils/urlTool/index.ts";

export const en = {
  toolLabel: "URL Encode / Decode",

  // Views
  viewCodec: "Codec",
  viewParse: "URL Parse",

  // Toolbar actions
  actionEncode: "Encode",
  actionDecode: "Decode",
  actionParse: "Parse URL",
  actionSwap: "Swap",
  actionSwapTitle: "Move valid output into input",
  actionLoadSample: "Load Example",
  actionClear: "Clear",
  actionCopyResult: "Copy Result",
  actionDownloadTxt: "Download .txt",
  actionWordWrap: "Wrap",
  actionWordWrapTooltip: "Toggle soft wrapping in output view (display only)",
  actionCopyValue: "Copy",

  // Mode selector & options
  modeLabel: "Mode",
  modeComponent: "Component",
  modeUri: "Full URI",
  modeForm: "Form (+ space)",
  optionStrictRfc3986: "Strict RFC 3986",
  optionStrictRfc3986Hint:
    "Also escape ! ' ( ) * in Component / Form mode (not applicable in Full URI mode)",

  // Panes
  inputTitle: "Input",
  inputCodecPlaceholder:
    "Paste or type text, query value, or URL here, then click Encode or Decode…",
  inputParsePlaceholder:
    "Paste a complete URL with scheme (e.g. https://example.com/path?a=1&a=2#hash), then click Parse URL…",
  outputTitle: "Result (Read-only)",
  outputPlaceholderEmpty:
    "Encoded or decoded output will appear here. Original input is never overwritten.",
  parseOutputTitle: "URL Components & Query Parameters",
  parsePlaceholderEmpty:
    "Click Parse URL to inspect protocol, host, port, pathname, hash, and ordered query parameters.",

  // Parse view labels
  partProtocol: "Protocol",
  partHost: "Host",
  partPort: "Port",
  partPathname: "Pathname",
  partHash: "Hash",
  partEmpty: "—",
  querySectionTitle: "Query Parameters ({{count}})",
  queryEmpty: "No query parameters found in this URL.",
  queryColIndex: "#",
  queryColKey: "Key",
  queryColRaw: "Raw Encoded",
  queryColDecoded: "Decoded Value",
  queryColAction: "Copy",
  queryDecodeErrorTag: "Decode error",

  // Metrics
  metricsInput: "{{chars}} chars · {{bytes}}",
  metricsOutput: "{{chars}} chars · {{bytes}}",
  metricsOutputDelta: "{{chars}} chars · {{bytes}} ({{delta}})",

  // Status & badges
  statusProcessing: "Processing locally in memory…",
  statusEncoded: "Encoded ({{mode}}{{strict}})",
  statusDecoded: "Decoded ({{mode}})",
  statusParsed: "Parsed URL ({{count}} query parameters)",
  statusFailedTitle: "Processing Stopped",
  badgeComponent: "Component",
  badgeUri: "Full URI",
  badgeForm: "Form (+)",
  badgeStrict: ", Strict RFC 3986",
  positionBadge: "Pos {{position}}",

  // Toasts
  toastCopied: "Copied to clipboard",
  toastCopyFailed: "Copy failed. You can select and copy the text manually.",
  toastDownloaded: "Downloaded {{filename}}",
  toastDownloadFailed: "Download failed. Please try again.",
  toastSampleLoaded: "Sample loaded. Click an action button to run.",
  toastSwapped: "Moved output into input. Click Encode or Decode to run.",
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
    "Input is not a valid complete URL with scheme (e.g. https://example.com). Enter a full URL to parse its structure.",
  "err.RESOURCE_EXHAUSTED":
    "Processing stopped due to insufficient browser memory or runtime limits. Reduce input size and try again.",
};

export const zh: typeof en = {
  toolLabel: "URL 编解码",

  // Views
  viewCodec: "编解码",
  viewParse: "URL 解析",

  // Toolbar actions
  actionEncode: "编码",
  actionDecode: "解码",
  actionParse: "解析 URL",
  actionSwap: "交换",
  actionSwapTitle: "将有效输出结果填入左侧输入区",
  actionLoadSample: "加载示例",
  actionClear: "清空",
  actionCopyResult: "复制结果",
  actionDownloadTxt: "下载 .txt",
  actionWordWrap: "自动换行",
  actionWordWrapTooltip: "切换结果区视图软换行（不影响复制与下载内容）",
  actionCopyValue: "复制",

  // Mode selector & options
  modeLabel: "模式",
  modeComponent: "组件 (Component)",
  modeUri: "完整 URI",
  modeForm: "表单 (+ 空格)",
  optionStrictRfc3986: "严格 RFC 3986",
  optionStrictRfc3986Hint:
    "在组件 / 表单模式下额外转义 ! ' ( ) *（完整 URI 模式保留结构分隔符）",

  // Panes
  inputTitle: "原始输入",
  inputCodecPlaceholder:
    "在此粘贴或输入文本、参数值或 URL，随后点击「编码」或「解码」…",
  inputParsePlaceholder:
    "粘贴包含协议的完整 URL（如 https://example.com/path?a=1&a=2#hash），点击「解析 URL」…",
  outputTitle: "输出结果（只读）",
  outputPlaceholderEmpty:
    "编码或解码结果将在此独立展示，绝不覆盖左侧原始输入。",
  parseOutputTitle: "URL 结构与 Query 参数",
  parsePlaceholderEmpty:
    "点击「解析 URL」后，将在此展示 Protocol、Host、Port、Pathname、Hash 及保留顺序的 Query 参数表。",

  // Parse view labels
  partProtocol: "Protocol",
  partHost: "Host",
  partPort: "Port",
  partPathname: "Pathname",
  partHash: "Hash",
  partEmpty: "—",
  querySectionTitle: "Query 参数列表（{{count}} 项）",
  queryEmpty: "该 URL 不包含 Query 查询参数。",
  queryColIndex: "#",
  queryColKey: "Key",
  queryColRaw: "原始编码值",
  queryColDecoded: "解码后值",
  queryColAction: "操作",
  queryDecodeErrorTag: "解码失败",

  // Metrics
  metricsInput: "{{chars}} 字符 · {{bytes}}",
  metricsOutput: "{{chars}} 字符 · {{bytes}}",
  metricsOutputDelta: "{{chars}} 字符 · {{bytes}} ({{delta}})",

  // Status & badges
  statusProcessing: "正在浏览器本地内存中处理…",
  statusEncoded: "编码完成（{{mode}}{{strict}}）",
  statusDecoded: "解码完成（{{mode}}）",
  statusParsed: "URL 解析完成（共 {{count}} 个 Query 参数）",
  statusFailedTitle: "处理已中止",
  badgeComponent: "组件模式",
  badgeUri: "完整 URI",
  badgeForm: "表单模式 (+)",
  badgeStrict: "，严格 RFC 3986",
  positionBadge: "位置 {{position}}",

  // Toasts
  toastCopied: "已复制到剪贴板",
  toastCopyFailed: "复制失败，请手动选中文本复制。",
  toastDownloaded: "已下载 {{filename}}",
  toastDownloadFailed: "下载失败，请重试。",
  toastSampleLoaded: "已加载示例，请点击操作按钮执行。",
  toastSwapped: "已将结果填入左侧输入区，请选择操作重新执行。",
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
    "输入不是包含协议头的合法完整 URL（例如 https://example.com），无法拆解结构。",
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
