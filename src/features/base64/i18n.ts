/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-03 Base64 Tool.
 * All error and status templates are self-contained and never embed raw user input.
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type { Base64ErrorCode } from "../../utils/base64Tool/index.ts";

export const en = {
  toolLabel: "Base64 Encode / Decode",

  // Modes
  modeText: "Text Codec",
  modeFile: "File Convert",
  fileDirToBase64: "File → Base64",
  fileDirToFile: "Base64 → File",

  // Toolbar actions
  actionEncode: "Encode",
  actionDecode: "Decode",
  actionSwap: "Swap",
  actionSwapTitle: "Move valid text output into input",
  actionLoadSample: "Load Example",
  actionClear: "Clear",
  actionCopyResult: "Copy Result",
  actionDownloadTxt: "Download .txt",
  actionDownloadBinary: "Download File",
  actionDecodeFile: "Decode to File",
  actionWordWrap: "Wrap",
  actionWordWrapTooltip: "Toggle soft wrapping in output view (display only)",
  actionSelectFile: "Choose File",
  actionReplaceFile: "Replace File",

  // Options
  variantLabel: "Variant",
  variantStandard: "Standard",
  variantUrl: "URL-Safe",
  optionNoPadding: "No Padding (=)",
  optionMimeWrap: "76-char Wrap",
  optionDataUri: "Data URI",
  optionPureBase64: "Pure Base64",
  dataUriLockedHint: "Data URI uses Standard Base64 with padding",

  // Panes
  inputTextTitle: "Input",
  inputTextPlaceholder:
    "Paste or type UTF-8 text, Base64, or Data URI here, then click Encode or Decode…",
  inputFileBase64Title: "Base64 / Data URI Input",
  inputFileBase64Placeholder:
    "Paste Base64 or a Data URI (data:<mime>;base64,...) to decode into a downloadable local file…",
  outputTitle: "Result (Read-only)",
  outputPlaceholderEmpty:
    "Encoded or decoded output will appear here. Original input is never overwritten.",
  outputPlaceholderBinary:
    "Decoded bytes are binary (non-UTF-8). Use the Download File button above to save the binary file locally.",
  outputFilePlaceholder:
    "Select or drop a local file on the left to encode it into Base64 or a Data URI in memory.",
  outputDecodedFilePlaceholder:
    "Paste valid Base64 or Data URI on the left and click Decode to File to inspect metadata and download.",

  // File dropzone & cards
  dropzoneTitle: "Drop a local file here or click to browse",
  dropzoneHint:
    "Pure in-memory browser reading · Max {{maxSize}} · Never uploaded",
  fileMetaName: "File Name",
  fileMetaMime: "MIME Type",
  fileMetaSize: "Original Size",
  fileMetaOutputSize: "Encoded Size",
  fileMetaDownloadName: "Download Name",
  fileMetaDecodedSize: "Decoded Size",
  fileMetaDetectedMime: "Detected MIME",
  fileUnknownMime: "application/octet-stream",

  // Metrics
  metricsTextInput: "{{chars}} chars · {{bytes}}",
  metricsOutput: "{{bytes}}",
  metricsOutputRatio: "{{bytes}} ({{ratio}})",

  // Badges & status
  statusProcessing: "Processing locally in memory…",
  statusEncoded: "Encoded ({{variant}}{{padding}}{{wrap}})",
  statusEncodedDataUri: "Encoded as Data URI ({{mime}})",
  statusDecoded: "Decoded as UTF-8 ({{variant}})",
  statusDecodedBinaryFile: "Decoded binary payload ({{size}}, {{mime}})",
  statusFailedTitle: "Processing Stopped",
  badgeStandard: "Standard",
  badgeUrlSafe: "URL-Safe",
  badgeNoPadding: ", no padding",
  badgeMimeWrap: ", 76-char LF",
  badgeDataUri: "Data URI: {{mime}}",
  badgeBomPreserved: "Leading BOM (U+FEFF) preserved",
  positionBadge: "Pos {{position}}",

  // Toasts
  toastCopied: "Result copied to clipboard",
  toastCopyFailed: "Copy failed. You can select and copy the output manually.",
  toastDownloaded: "Downloaded {{filename}}",
  toastDownloadFailed: "Download failed. Please try again.",
  toastSampleLoaded: "Sample loaded. Click Encode or Decode to run.",
  toastSwapped: "Moved output into input. Choose an action to run.",
  toastCleared: "Cleared input, output, and reset options to defaults.",

  // Errors (never embed user input)
  "err.CAPABILITY_UNAVAILABLE":
    "Required browser encoding APIs (TextEncoder / TextDecoder / Uint8Array) are unavailable. Operation stopped without using any external service.",
  "err.INVALID_OPTIONS": "Invalid Base64 configuration options.",
  "err.EMPTY_INPUT":
    "Input is empty. Provide text, Base64, or a local file before running.",
  "err.INPUT_TOO_LARGE":
    "Input exceeds the maximum allowed size ({{maxSize}}). Reduce input size and try again.",
  "err.FILE_TOO_LARGE":
    "Selected file exceeds the maximum allowed size ({{maxSize}}). Choose a smaller file and try again.",
  "err.INVALID_RAW_SURROGATE":
    "Input contains an unpaired UTF-16 surrogate code unit. Fix the invalid character before encoding.",
  "err.MIXED_ALPHABET":
    "Input contains characters from the other Base64 alphabet. Switch between Standard (+, /) and URL-Safe (-, _) or fix the input.",
  "err.INVALID_CHARACTER":
    "Input contains an invalid Base64 character. Check the payload and try again.",
  "err.INVALID_LENGTH":
    "Invalid Base64 length (remaining length mod 4 cannot be 1). Check for missing or extra characters.",
  "err.INVALID_PADDING":
    "Invalid Base64 padding ('='). Check padding placement, count, or enable No Padding / URL-Safe if unpadded.",
  "err.NON_CANONICAL_PADDING_BITS":
    "Non-canonical Base64 encoding: unused trailing bits must be zero per RFC 4648.",
  "err.INVALID_UTF8_BINARY":
    "Decoded result is non-UTF-8 binary data. You can download it directly as a binary file.",
  "err.RESOURCE_EXHAUSTED":
    "Processing stopped due to insufficient browser memory or runtime limits. Reduce input size and try again.",
};

export const zh: typeof en = {
  toolLabel: "Base64 编解码",

  // Modes
  modeText: "文本编解码",
  modeFile: "文件互转",
  fileDirToBase64: "文件 → Base64",
  fileDirToFile: "Base64 → 文件下载",

  // Toolbar actions
  actionEncode: "编码",
  actionDecode: "解码",
  actionSwap: "交换",
  actionSwapTitle: "将有效文本结果填入左侧输入区",
  actionLoadSample: "加载示例",
  actionClear: "清空",
  actionCopyResult: "复制结果",
  actionDownloadTxt: "下载 .txt",
  actionDownloadBinary: "下载二进制文件",
  actionDecodeFile: "解码为文件",
  actionWordWrap: "自动换行",
  actionWordWrapTooltip: "切换结果区视图软换行（不影响复制与下载内容）",
  actionSelectFile: "选择本地文件",
  actionReplaceFile: "更换文件",

  // Options
  variantLabel: "变体",
  variantStandard: "标准",
  variantUrl: "URL-Safe",
  optionNoPadding: "无填充 (=)",
  optionMimeWrap: "76 字符换行",
  optionDataUri: "Data URI",
  optionPureBase64: "纯 Base64",
  dataUriLockedHint: "Data URI 固定使用标准 Base64 并保留填充",

  // Panes
  inputTextTitle: "原始输入",
  inputTextPlaceholder:
    "在此粘贴或输入 UTF-8 文本、Base64 字符串或 Data URI，随后点击「编码」或「解码」…",
  inputFileBase64Title: "Base64 / Data URI 输入",
  inputFileBase64Placeholder:
    "粘贴合法 Base64 或 Data URI（data:<mime>;base64,...），解码并还原下载为本地文件…",
  outputTitle: "输出结果（只读）",
  outputPlaceholderEmpty:
    "编码或解码结果将在此独立展示，绝不覆盖左侧原始输入。",
  outputPlaceholderBinary:
    "解码结果为非 UTF-8 二进制数据，请点击上方「下载二进制文件」按钮保存到本地。",
  outputFilePlaceholder:
    "在左侧拖拽或选择本地文件，即可在浏览器内存中编码为纯 Base64 或 Data URI。",
  outputDecodedFilePlaceholder:
    "在左侧粘贴 Base64 或 Data URI 后点击「解码为文件」，即可查看元数据并下载还原文件。",

  // File dropzone & cards
  dropzoneTitle: "拖拽本地文件到此处，或点击选择文件",
  dropzoneHint: "纯浏览器内存读取 · 上限 {{maxSize}} · 严禁上传服务器",
  fileMetaName: "文件名",
  fileMetaMime: "MIME 类型",
  fileMetaSize: "原始大小",
  fileMetaOutputSize: "编码后体积",
  fileMetaDownloadName: "下载文件名",
  fileMetaDecodedSize: "还原后大小",
  fileMetaDetectedMime: "识别 MIME",
  fileUnknownMime: "application/octet-stream",

  // Metrics
  metricsTextInput: "{{chars}} 字符 · {{bytes}}",
  metricsOutput: "{{bytes}}",
  metricsOutputRatio: "{{bytes}} ({{ratio}})",

  // Badges & status
  statusProcessing: "正在浏览器本地内存中处理…",
  statusEncoded: "编码完成（{{variant}}{{padding}}{{wrap}}）",
  statusEncodedDataUri: "已编码为 Data URI（{{mime}}）",
  statusDecoded: "UTF-8 解码完成（{{variant}}）",
  statusDecodedBinaryFile: "二进制负载解码完成（{{size}}，{{mime}}）",
  statusFailedTitle: "处理已中止",
  badgeStandard: "标准",
  badgeUrlSafe: "URL-Safe",
  badgeNoPadding: "，无填充",
  badgeMimeWrap: "，76 字符换行",
  badgeDataUri: "Data URI：{{mime}}",
  badgeBomPreserved: "已保留开头 BOM（U+FEFF）",
  positionBadge: "位置 {{position}}",

  // Toasts
  toastCopied: "已复制结果到剪贴板",
  toastCopyFailed: "复制失败，请在右侧结果区手动选中复制。",
  toastDownloaded: "已下载 {{filename}}",
  toastDownloadFailed: "下载失败，请重试。",
  toastSampleLoaded: "已加载示例文本，请点击「编码」或「解码」。",
  toastSwapped: "已将结果填入输入区，请选择操作重新执行。",
  toastCleared: "已清空输入、结果与错误状态，并恢复默认配置。",

  // Errors (never embed user input)
  "err.CAPABILITY_UNAVAILABLE":
    "当前运行环境缺少必需的本地编解码能力（TextEncoder / TextDecoder / Uint8Array），已停止操作，不会转用在线服务。",
  "err.INVALID_OPTIONS": "Base64 编解码配置参数无效。",
  "err.EMPTY_INPUT": "输入为空，请提供文本、Base64 内容或本地文件后再执行。",
  "err.INPUT_TOO_LARGE":
    "输入超出大小上限（{{maxSize}}），请缩减输入内容后重试。",
  "err.FILE_TOO_LARGE":
    "所选文件超出大小上限（{{maxSize}}），请选择更小的文件后重试。",
  "err.INVALID_RAW_SURROGATE":
    "输入包含未配对的 UTF-16 代理项，已拒绝编码，请修正原输入后重试。",
  "err.MIXED_ALPHABET":
    "输入包含另一 Base64 变体的专用字符，请切换「标准 (+, /)」与「URL-Safe (-, _)」变体或检查输入。",
  "err.INVALID_CHARACTER":
    "输入包含非法 Base64 字符，已拒绝解码（不静默跳过）。",
  "err.INVALID_LENGTH":
    "Base64 长度非法（有效字符数模 4 不能为 1），请检查是否缺失或多余字符。",
  "err.INVALID_PADDING":
    "Base64 填充（=）数量或位置错误；若为无填充格式，请勾选「无填充 (=)」或切换至 URL-Safe 变体。",
  "err.NON_CANONICAL_PADDING_BITS":
    "非规范 Base64 编码：按 RFC 4648 要求，末尾未使用的填充位必须为零。",
  "err.INVALID_UTF8_BINARY":
    "解码结果为非 UTF-8 二进制数据，可选择直接下载为二进制文件。",
  "err.RESOURCE_EXHAUSTED":
    "处理因浏览器内存或运行资源不足而中止，未输出部分结果；请缩减输入规模后重试。",
};

i18n.addResourceBundle("en", "base64Tool", en);
i18n.addResourceBundle("zh-CN", "base64Tool", zh);

export type Base64ToolKey = keyof typeof en;

export function errorCodeToI18nKey(code: Base64ErrorCode): Base64ToolKey {
  return `err.${code}` as Base64ToolKey;
}

export function useBase64Translation() {
  const { i18n: instance } = useTranslation();
  const isZh = instance.resolvedLanguage === "zh-CN";
  return {
    isZh,
    t: (key: Base64ToolKey, options?: Record<string, unknown>) =>
      String(
        instance.t(key, {
          ns: "base64Tool",
          defaultValue: en[key],
          ...options,
        }),
      ),
  };
}
