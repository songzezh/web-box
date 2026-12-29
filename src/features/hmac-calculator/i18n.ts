/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-39 HMAC Calculator (FEAT-T-39).
 * Error templates NEVER embed raw secret keys, message payloads, signatures, or file contents.
 */

import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import type {
  HmacErrorCode,
  HmacWarningCode,
} from "../../utils/hmacTool/index.ts";

export const en = {
  toolLabel: "HMAC Calculator",

  // Input source modes
  modeText: "Text Message",
  modeFile: "Local File",

  // Algorithm selector
  algoAll: "All Algorithms (Compare)",
  algoLegacySuffix: "(Legacy)",

  // Encodings & formats
  encodingUtf8: "UTF-8",
  encodingHex: "Hex",
  encodingBase64: "Base64",
  formatHexLower: "hex",
  formatHexUpper: "HEX",
  formatBase64: "Base64",
  formatBase64Url: "Base64URL",
  lineEndingLf: "LF (\\n)",
  lineEndingCrlf: "CRLF (\\r\\n)",

  // Toolbar actions
  actionCalculate: "Compute HMAC",
  actionLoadSample: "Load Example",
  actionClear: "Clear",
  actionCancel: "Cancel",
  actionCopy: "Copy",
  actionCopied: "Copied",
  actionCopySignature: "Copy Signature",
  actionExportTxt: "Export .txt",
  actionImportTxt: "Import .txt",
  actionSelectFile: "Choose File",
  actionReplaceFile: "Replace File",
  actionGenerateKey: "Generate 32B Random Key",
  actionShowKey: "Show secret key",
  actionHideKey: "Hide secret key",
  actionWrapToggle: "Wrap",
  actionJumpError: "Jump to Ln {{line}}, Col {{column}}",
  actionClearVerify: "Clear expected signature",

  // Sample menu
  sampleRfcTitle: "RFC 4231 Test Case 2 (Jefe)",
  sampleRfcDesc: "Standard HMAC-SHA256 vector with ASCII key & message",
  sampleWebhookTitle: "Webhook JSON Signature",
  sampleWebhookDesc: "Simulated JSON payload with sha256= verification",
  sampleJwtTitle: "JWT HS256 (Base64URL)",
  sampleJwtDesc: "RFC 7515 JWT signing input with unpadded Base64URL output",

  // Panes
  keyPaneTitle: "Secret Key",
  keyPlaceholderUtf8:
    "Enter secret key (pure in-memory, never logged or persisted)…",
  keyPlaceholderHex:
    "Enter even-length hex key (e.g. 0b0b0b0b… or 0x4a656665)…",
  keyPlaceholderBase64: "Enter Base64 / Base64URL encoded key bytes…",
  keyBytesBadge: "{{bytes}} B",
  keyBytesInvalid: "Invalid",

  messagePaneTitle: "Message Payload",
  messagePlaceholderUtf8:
    'Enter or paste message text to sign (empty "" is valid with a non-empty key)…',
  messagePlaceholderHex:
    "Enter even-length hex bytes (spaces, colons, hyphens, and 0x prefix supported)…",
  messagePlaceholderBase64: "Enter Base64 / Base64URL encoded message bytes…",

  filePaneTitle: "Local File Payload",
  dropzoneTitle: "Drop a local file here or click to browse",
  dropzoneHint:
    "File and secret key are computed strictly in local browser memory · Max {{maxSize}} · Never uploaded",
  filePrivacyBadge: "Local memory only · Never uploaded",
  fileMetaName: "File Name",
  fileMetaSize: "File Size",
  fileProgressLabel: "Computing HMAC locally… {{percent}}%",

  outputPaneTitle: "HMAC Signature",
  outputQuickFormats: "All Encodings",
  emptyOutputHint:
    "Enter a secret key and message (or choose a local file), then click Compute HMAC (Ctrl/Cmd + Enter).",

  // Verify panel
  verifyPaneTitle: "Constant-Time Verification (Verify)",
  verifyPlaceholder:
    "Paste expected HMAC signature (hex, HEX, Base64, Base64URL, or sha256=…)",
  verifyMatch: "Signature Matched (constant-time verified)",
  verifyMatchWithAlgos:
    "Signature Matched · {{algorithms}} (constant-time verified)",
  verifyMismatch: "Signature Mismatch",
  verifyInvalid: "Expected signature format or length is invalid",
  verifyPrefixNote: "Ignored prefix {{prefix}}",
  badgeMatched: "Matched",

  // Security tiers & engines
  tierRecommended: "Recommended",
  tierLegacy: "Legacy / Compat Only",
  legacyNotice:
    "Legacy / compatibility only — use HMAC-SHA256 or stronger for new systems.",
  backendWebCrypto: "Web Crypto",
  backendPureTs: "Pure TS",

  // Status & Metrics
  statusReady: "Computed",
  statusComputing: "Computing locally in memory…",
  statusKeyMeta: "Key {{bytes}}",
  statusMsgMeta: "Msg {{bytes}}",
  statusDuration: "{{ms}} ms",
  statusErrorTitle: "Computation Stopped",
  cursorPos: "Ln {{line}}, Col {{column}}",
  metricsText: "{{chars}} chars · {{bytes}} / {{maxSize}} · {{lines}} lines",
  metricsRaw: "{{bytes}} / {{maxSize}}",

  // Warnings
  "warn.LEGACY_ALGORITHM":
    "Legacy algorithm selected — compatibility only; use HMAC-SHA256 or above for new systems.",
  "warn.WEAK_KEY_LENGTH":
    "Key is shorter than 16 bytes (128-bit); use a high-entropy random key in production.",
  "warn.UTF8_BOM_DETECTED":
    "UTF-8 BOM (U+FEFF) detected and preserved verbatim in raw bytes.",
  "warn.WEB_CRYPTO_FALLBACK":
    "Web Crypto unavailable in this context; computed locally via pure TypeScript RFC 2104.",

  // Toasts
  toastCopied: "Copied {{label}} signature",
  toastCopyFailed:
    "Copy failed. You can select and copy the signature manually.",
  toastDownloaded: "Exported {{filename}}",
  toastDownloadFailed: "Export failed. Please try again.",
  toastKeyGenerated: "Generated 32-byte CSPRNG random key ({{encoding}}).",
  toastSampleLoaded: "Loaded example: {{name}}",
  toastImported: "Loaded local text file into memory.",
  toastCleared: "Cleared secret key, message, signature, and reset options.",
  toastCancelled: "File HMAC computation cancelled.",

  // Errors (NEVER embed raw secret keys, messages, or signatures)
  "err.CAPABILITY_UNAVAILABLE":
    "Required browser encoding APIs (TextEncoder / Uint8Array) are unavailable. Computation stopped without contacting any external service.",
  "err.CSPRNG_UNAVAILABLE":
    "Browser CSPRNG (crypto.getRandomValues) is unavailable. Random key generation refused (insecure fallback disabled).",
  "err.FILE_API_UNAVAILABLE":
    "Local File reading APIs are unavailable in this browser environment.",
  "err.EMPTY_SECRET_KEY":
    "Secret key cannot be empty. Enter a key or generate a random 32-byte key to compute HMAC.",
  "err.KEY_TOO_LARGE":
    "Secret key exceeds the maximum allowed size ({{maxSize}}). Shorten the key and try again.",
  "err.MESSAGE_TOO_LARGE":
    "Message exceeds the maximum allowed size ({{maxSize}}). Reduce message size and try again.",
  "err.FILE_TOO_LARGE":
    "Selected file exceeds the maximum allowed size ({{maxSize}}). Choose a smaller file and try again.",
  "err.INVALID_KEY_SURROGATE":
    "Secret key contains an unpaired UTF-16 surrogate at Ln {{line}}, Col {{column}}. Rejected without silent replacement.",
  "err.INVALID_MESSAGE_SURROGATE":
    "Message contains an unpaired UTF-16 surrogate at Ln {{line}}, Col {{column}}. Rejected without silent replacement.",
  "err.INVALID_KEY_HEX_CHARACTER":
    "Secret key contains an invalid Hex character at Ln {{line}}, Col {{column}}. Only 0-9, a-f, A-F, whitespace, ':', '-', and leading '0x' are allowed.",
  "err.INVALID_KEY_HEX_LENGTH":
    "Hex secret key has an odd number of hex digits (ending at Ln {{line}}, Col {{column}}). Provide an even number of digits.",
  "err.INVALID_MESSAGE_HEX_CHARACTER":
    "Message contains an invalid Hex character at Ln {{line}}, Col {{column}}. Only 0-9, a-f, A-F, whitespace, ':', '-', and leading '0x' are allowed.",
  "err.INVALID_MESSAGE_HEX_LENGTH":
    "Hex message has an odd number of hex digits (ending at Ln {{line}}, Col {{column}}). Provide an even number of digits.",
  "err.INVALID_KEY_BASE64_CHARACTER":
    "Secret key contains an invalid Base64/Base64URL character at Ln {{line}}, Col {{column}}.",
  "err.INVALID_KEY_BASE64_LENGTH":
    "Base64 secret key has an invalid unpadded length (mod 4 == 1) near Ln {{line}}, Col {{column}}.",
  "err.INVALID_KEY_BASE64_PADDING":
    "Base64 secret key has invalid '=' padding at Ln {{line}}, Col {{column}}.",
  "err.INVALID_MESSAGE_BASE64_CHARACTER":
    "Message contains an invalid Base64/Base64URL character at Ln {{line}}, Col {{column}}.",
  "err.INVALID_MESSAGE_BASE64_LENGTH":
    "Base64 message has an invalid unpadded length (mod 4 == 1) near Ln {{line}}, Col {{column}}.",
  "err.INVALID_MESSAGE_BASE64_PADDING":
    "Base64 message has invalid '=' padding at Ln {{line}}, Col {{column}}.",
  "err.ABORTED": "Computation was cancelled.",
  "err.COMPUTE_FAILED":
    "HMAC computation failed locally. Check your inputs and try again.",
} as const;

export const zhCN: Record<keyof typeof en, string> = {
  toolLabel: "HMAC 计算",

  // Input source modes
  modeText: "文本消息",
  modeFile: "本地文件",

  // Algorithm selector
  algoAll: "全部算法（对比）",
  algoLegacySuffix: "(兼容)",

  // Encodings & formats
  encodingUtf8: "UTF-8",
  encodingHex: "Hex",
  encodingBase64: "Base64",
  formatHexLower: "hex",
  formatHexUpper: "HEX",
  formatBase64: "Base64",
  formatBase64Url: "Base64URL",
  lineEndingLf: "LF (\\n)",
  lineEndingCrlf: "CRLF (\\r\\n)",

  // Toolbar actions
  actionCalculate: "计算签名",
  actionLoadSample: "加载示例",
  actionClear: "清空",
  actionCancel: "取消计算",
  actionCopy: "复制",
  actionCopied: "已复制",
  actionCopySignature: "复制签名",
  actionExportTxt: "导出 .txt",
  actionImportTxt: "导入 .txt",
  actionSelectFile: "选择文件",
  actionReplaceFile: "重新选择",
  actionGenerateKey: "生成 32B 随机密钥",
  actionShowKey: "显示密钥明文",
  actionHideKey: "隐藏密钥",
  actionWrapToggle: "自动换行",
  actionJumpError: "跳转定位 Ln {{line}}, Col {{column}}",
  actionClearVerify: "清空期望签名",

  // Sample menu
  sampleRfcTitle: "RFC 4231 标准向量 (Jefe)",
  sampleRfcDesc: "标准 HMAC-SHA256 互操作测试向量",
  sampleWebhookTitle: "Webhook JSON 签名验签",
  sampleWebhookDesc: "模拟 JSON 载荷与 sha256= 前缀验签示例",
  sampleJwtTitle: "JWT HS256 (Base64URL)",
  sampleJwtDesc: "RFC 7515 JWT 签名输入与无填充 Base64URL 输出",

  // Panes
  keyPaneTitle: "Secret Key 密钥",
  keyPlaceholderUtf8: "输入密钥（纯本地内存运算，绝不记录日志或持久化）…",
  keyPlaceholderHex: "输入偶数位 Hex 密钥（如 0b0b0b… 或 0x4a656665）…",
  keyPlaceholderBase64: "输入 Base64 / Base64URL 编码密钥字节…",
  keyBytesBadge: "{{bytes}} B",
  keyBytesInvalid: "格式有误",

  messagePaneTitle: "Message 待签名消息",
  messagePlaceholderUtf8:
    '输入或粘贴待签名消息（配合有效密钥时，空消息 "" 也是合法输入）…',
  messagePlaceholderHex:
    "输入偶数位十六进制字节（支持空格、冒号、连字符与可选 0x 前缀）…",
  messagePlaceholderBase64: "输入 Base64 / Base64URL 编码消息字节…",

  filePaneTitle: "本地文件消息",
  dropzoneTitle: "拖拽本地文件到此处，或点击选择文件",
  dropzoneHint:
    "文件与密钥仅在本地浏览器内存中计算 · 单文件上限 {{maxSize}} · 绝不上传",
  filePrivacyBadge: "文件与密钥仅在本地内存计算，绝不上传",
  fileMetaName: "文件名",
  fileMetaSize: "文件大小",
  fileProgressLabel: "本地分片计算中… {{percent}}%",

  outputPaneTitle: "签名输出",
  outputQuickFormats: "多格式一键复制",
  emptyOutputHint:
    "在左侧输入密钥与消息（或选择本地文件），点击「计算签名」或按 Ctrl/Cmd + Enter 立即计算。",

  // Verify panel
  verifyPaneTitle: "恒定时间签名校验（Verify）",
  verifyPlaceholder:
    "粘贴期望 HMAC 签名进行比对（支持 hex / HEX / Base64 / Base64URL 及 sha256= 前缀）…",
  verifyMatch: "签名匹配（已通过恒定时间比对）",
  verifyMatchWithAlgos: "验证通过 · 匹配 {{algorithms}}（恒定时间比对）",
  verifyMismatch: "签名不匹配",
  verifyInvalid: "期望签名格式/长度不合法",
  verifyPrefixNote: "已忽略前缀 {{prefix}}",
  badgeMatched: "已匹配",

  // Security tiers & engines
  tierRecommended: "推荐",
  tierLegacy: "遗留/仅兼容",
  legacyNotice: "遗留/仅限兼容性场景，新建系统请使用 HMAC-SHA256 及以上。",
  backendWebCrypto: "Web Crypto",
  backendPureTs: "Pure TS",

  // Status & Metrics
  statusReady: "计算完成",
  statusComputing: "正在本地内存中计算…",
  statusKeyMeta: "密钥 {{bytes}}",
  statusMsgMeta: "消息 {{bytes}}",
  statusDuration: "{{ms}} ms",
  statusErrorTitle: "计算已中止",
  cursorPos: "Ln {{line}}, Col {{column}}",
  metricsText: "{{chars}} 字符 · {{bytes}} / {{maxSize}} · {{lines}} 行",
  metricsRaw: "{{bytes}} / {{maxSize}}",

  // Warnings
  "warn.LEGACY_ALGORITHM":
    "遗留/仅限兼容性场景，新建系统请使用 HMAC-SHA256 及以上。",
  "warn.WEAK_KEY_LENGTH":
    "有效密钥短于 16 字节（128-bit），生产环境请使用足够熵值的随机密钥。",
  "warn.UTF8_BOM_DETECTED":
    "检测到 UTF-8 BOM（U+FEFF），已按原始字节参与计算。",
  "warn.WEB_CRYPTO_FALLBACK":
    "当前环境 Web Crypto 不可用，已自动回退至内置纯 TypeScript RFC 2104 引擎。",

  // Toasts
  toastCopied: "已复制 {{label}} 签名",
  toastCopyFailed: "复制失败，请手动选中签名进行复制。",
  toastDownloaded: "已导出 {{filename}}",
  toastDownloadFailed: "导出失败，请重试。",
  toastKeyGenerated: "已通过 CSPRNG 生成 32 字节随机密钥（{{encoding}}）。",
  toastSampleLoaded: "已加载示例：{{name}}",
  toastImported: "已将本地文本文件载入内存。",
  toastCleared: "已清空内存中全部密钥、消息、签名与校验状态并恢复默认配置。",
  toastCancelled: "已取消本地文件 HMAC 计算。",

  // Errors (NEVER embed raw secret keys, messages, or signatures)
  "err.CAPABILITY_UNAVAILABLE":
    "当前浏览器缺少必需的编码能力（TextEncoder / Uint8Array），已停止计算且未请求外部服务。",
  "err.CSPRNG_UNAVAILABLE":
    "当前浏览器不支持密码学安全随机源（crypto.getRandomValues），已拒绝生成随机密钥。",
  "err.FILE_API_UNAVAILABLE": "当前浏览器环境不支持本地文件读取 API。",
  "err.EMPTY_SECRET_KEY":
    "密钥不能为空。请输入有效密钥，或点击「生成 32B 随机密钥」后再计算。",
  "err.KEY_TOO_LARGE":
    "密钥超过允许上限（{{maxSize}}），请缩减密钥长度后重试。",
  "err.MESSAGE_TOO_LARGE":
    "消息内容超过允许上限（{{maxSize}}），请缩减输入后重试。",
  "err.FILE_TOO_LARGE":
    "所选文件超过允许上限（{{maxSize}}），请选择更小的文件后重试。",
  "err.INVALID_KEY_SURROGATE":
    "密钥在 Ln {{line}}, Col {{column}} 包含未配对 UTF-16 代理项，已拒绝处理（不做静默替换）。",
  "err.INVALID_MESSAGE_SURROGATE":
    "消息在 Ln {{line}}, Col {{column}} 包含未配对 UTF-16 代理项，已拒绝处理（不做静默替换）。",
  "err.INVALID_KEY_HEX_CHARACTER":
    "密钥在 Ln {{line}}, Col {{column}} 包含非法 Hex 字符（仅允许 0-9、a-f、A-F、空白、:、- 及可选 0x 前缀）。",
  "err.INVALID_KEY_HEX_LENGTH":
    "Hex 密钥位数为奇数（末尾位于 Ln {{line}}, Col {{column}}），请提供偶数位十六进制字符。",
  "err.INVALID_MESSAGE_HEX_CHARACTER":
    "消息在 Ln {{line}}, Col {{column}} 包含非法 Hex 字符（仅允许 0-9、a-f、A-F、空白、:、- 及可选 0x 前缀）。",
  "err.INVALID_MESSAGE_HEX_LENGTH":
    "Hex 消息位数为奇数（末尾位于 Ln {{line}}, Col {{column}}），请提供偶数位十六进制字符。",
  "err.INVALID_KEY_BASE64_CHARACTER":
    "密钥在 Ln {{line}}, Col {{column}} 包含非法 Base64/Base64URL 字符。",
  "err.INVALID_KEY_BASE64_LENGTH":
    "Base64 密钥长度非法（模 4 余 1，位于 Ln {{line}}, Col {{column}} 附近）。",
  "err.INVALID_KEY_BASE64_PADDING":
    "Base64 密钥在 Ln {{line}}, Col {{column}} 包含非法 '=' 填充。",
  "err.INVALID_MESSAGE_BASE64_CHARACTER":
    "消息在 Ln {{line}}, Col {{column}} 包含非法 Base64/Base64URL 字符。",
  "err.INVALID_MESSAGE_BASE64_LENGTH":
    "Base64 消息长度非法（模 4 余 1，位于 Ln {{line}}, Col {{column}} 附近）。",
  "err.INVALID_MESSAGE_BASE64_PADDING":
    "Base64 消息在 Ln {{line}}, Col {{column}} 包含非法 '=' 填充。",
  "err.ABORTED": "计算任务已取消。",
  "err.COMPUTE_FAILED": "本地 HMAC 计算失败，请检查输入后重试。",
};

export type HmacToolKey = keyof typeof en;

export function hmacErrorCodeToKey(code: HmacErrorCode): HmacToolKey {
  return `err.${code}`;
}

export function hmacWarningCodeToKey(code: HmacWarningCode): HmacToolKey {
  return `warn.${code}`;
}

export function useHmacToolTranslation() {
  const { i18n: instance } = useTranslation();
  const isZh = (instance.resolvedLanguage ?? instance.language) === "zh-CN";

  const t = useCallback(
    (key: HmacToolKey, vars?: Record<string, string | number>): string => {
      const dict = isZh ? zhCN : en;
      let text: string = dict[key] ?? en[key] ?? key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          text = text.replaceAll(`{{${k}}}`, String(v));
        }
      }
      return text;
    },
    [isZh],
  );

  return { isZh, t };
}
