/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-07 Hash Calculator (FEAT-T-07).
 * Error templates never embed raw user input, secret keys, or file contents.
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type { HashErrorCode } from "../../utils/hashTool/index.ts";

export const en = {
  toolLabel: "Hash Calculator (Local)",

  // Modes
  modeText: "Text Hash",
  modeFile: "File Hash",
  modeHmac: "HMAC",

  // Output format & input encoding
  formatHexLower: "hex",
  formatHexUpper: "HEX",
  formatBase64: "Base64",
  encodingUtf8: "UTF-8",
  encodingHex: "Hex",

  // Toolbar actions
  actionCalculate: "Calculate",
  actionLoadSample: "Load Example",
  actionClear: "Clear",
  actionCancel: "Cancel",
  actionCopy: "Copy",
  actionCopied: "Copied",
  actionCopyAll: "Copy All",
  actionExportSha256: "Export .sha256",
  actionExportTxt: "Export .txt",
  actionSelectFile: "Choose File",
  actionReplaceFile: "Replace File",
  actionShowKey: "Show secret key",
  actionHideKey: "Hide secret key",
  actionClearVerify: "Clear expected hash",

  // Panes
  inputTextTitle: "Input Text",
  inputTextHexTitle: "Input Raw Hex Bytes",
  inputTextPlaceholder:
    'Type or paste UTF-8 text here (or click Calculate to hash empty input "")…',
  inputHexPlaceholder:
    "Paste even-length hexadecimal bytes (e.g. 61 62 63). Optional spaces are ignored…",
  inputHmacMessageTitle: "Message",
  inputHmacMessagePlaceholder:
    "Type or paste the message payload to sign with HMAC…",
  inputHmacKeyLabel: "Secret Key",
  inputHmacKeyPlaceholder: "Enter secret key (never logged, never persisted)…",
  inputHmacKeyHexPlaceholder: "Enter even-length hex key bytes (e.g. 0b0b0b…)…",
  filePaneTitle: "Local File",
  outputPaneTitle: "Digests",

  // File dropzone & metadata
  dropzoneTitle: "Drop a local file here or click to browse",
  dropzoneHint:
    "Computed strictly in local browser memory · Max {{maxSize}} · Never uploaded",
  filePrivacyBadge: "Local memory only · Never uploaded",
  fileMetaName: "File Name",
  fileMetaSize: "File Size",
  fileProgressLabel: "Hashing locally… {{percent}}%",

  // Verify bar
  verifyLabel: "Verify Expected Hash",
  verifyPlaceholder:
    "Paste expected hash (Hex or Base64) to verify in constant time…",
  verifyMatch: "Match ({{algorithms}})",
  verifyMismatch: "Mismatch",
  badgeMatched: "Matched",

  // Algorithm security tiers & engine labels
  tierRecommended: "Recommended",
  tierLegacy: "Weak / Legacy",
  tierChecksum: "Non-crypto Checksum",
  legacyWarningText:
    "MD5 and SHA-1 have known collision weaknesses — compatibility & non-security checks only; never use for password storage or digital signatures.",
  crcWarningTooltip: "Non-cryptographic integrity checksum (IEEE 802.3)",
  legacyWarningTooltip:
    "Compatibility / non-security verification only — do not use for passwords or digital signatures",
  backendWebCrypto: "Web Crypto",
  backendPureTs: "Pure TS",

  // Metrics & Status
  metricsText: "{{chars}} chars · {{bytes}} / {{maxSize}}",
  metricsHex: "{{bytes}} / {{maxSize}}",
  metricsResult: "{{bytes}} · {{ms}} ms",
  statusComputing: "Computing locally in memory…",
  statusFallbackNotice:
    "Web Crypto API is unavailable in this context; computed locally with built-in pure TypeScript fallback.",
  statusErrorTitle: "Computation Stopped",
  emptyResultsHint:
    "Enter text, select a local file, or click Calculate to compute all digests locally.",
  emptyHmacHint:
    "Enter a secret key and message on the left, then click Calculate to compute HMAC signatures.",

  // Toasts
  toastCopied: "Copied {{label}} digest",
  toastCopiedAll: "Copied all digests to clipboard",
  toastCopyFailed: "Copy failed. You can select and copy the digest manually.",
  toastDownloaded: "Exported {{filename}}",
  toastDownloadFailed: "Export failed. Please try again.",
  toastSampleLoaded: "Example loaded.",
  toastCleared: "Cleared all inputs, keys, results, and reset options.",
  toastCancelled: "File hashing cancelled.",

  // Errors (never embed user input or secret keys)
  "err.CAPABILITY_UNAVAILABLE":
    "Required browser encoding APIs (TextEncoder / Uint8Array) are unavailable. Computation stopped without contacting any external service.",
  "err.FILE_API_UNAVAILABLE":
    "Local File reading APIs are unavailable in this browser environment.",
  "err.INPUT_TOO_LARGE":
    "Input exceeds the maximum allowed size ({{maxSize}}). Reduce input size and try again.",
  "err.FILE_TOO_LARGE":
    "Selected file exceeds the maximum allowed size ({{maxSize}}). Choose a smaller file and try again.",
  "err.KEY_TOO_LARGE":
    "Secret key exceeds the maximum allowed size ({{maxSize}}). Shorten the key and try again.",
  "err.EMPTY_KEY":
    "Secret key cannot be empty in HMAC mode. Enter a key and try again.",
  "err.INVALID_RAW_SURROGATE":
    "Input contains an unpaired UTF-16 surrogate code unit (pos {{position}}). Fix the invalid character before hashing.",
  "err.INVALID_KEY_SURROGATE":
    "Secret key contains an unpaired UTF-16 surrogate code unit (pos {{position}}). Fix the key and try again.",
  "err.INVALID_HEX_LENGTH":
    "Hex input must contain an even number of hexadecimal digits (0–9, a–f).",
  "err.INVALID_HEX_CHARACTER":
    "Hex input contains an invalid character at position {{position}}. Only 0–9, a–f, A–F, and whitespace are allowed.",
  "err.INVALID_KEY_HEX_LENGTH":
    "Hex secret key must contain an even number of hexadecimal digits (0–9, a–f).",
  "err.INVALID_KEY_HEX_CHARACTER":
    "Hex secret key contains an invalid character at position {{position}}.",
  "err.ABORTED": "Computation was cancelled.",
  "err.COMPUTE_FAILED":
    "Local hash computation failed unexpectedly. Check input size or browser resources and try again.",
};

export const zh: typeof en = {
  toolLabel: "哈希计算（本地）",

  // Modes
  modeText: "文本哈希",
  modeFile: "文件哈希",
  modeHmac: "HMAC",

  // Output format & input encoding
  formatHexLower: "hex (小写)",
  formatHexUpper: "HEX (大写)",
  formatBase64: "Base64",
  encodingUtf8: "UTF-8",
  encodingHex: "Hex",

  // Toolbar actions
  actionCalculate: "计算",
  actionLoadSample: "加载示例",
  actionClear: "清空",
  actionCancel: "取消计算",
  actionCopy: "复制",
  actionCopied: "已复制",
  actionCopyAll: "复制全部摘要",
  actionExportSha256: "导出 .sha256",
  actionExportTxt: "导出 .txt",
  actionSelectFile: "选择本地文件",
  actionReplaceFile: "重新选择",
  actionShowKey: "显示密钥明文",
  actionHideKey: "隐藏密钥明文",
  actionClearVerify: "清空比对值",

  // Panes
  inputTextTitle: "输入文本",
  inputTextHexTitle: "输入原始 Hex 字节",
  inputTextPlaceholder:
    '在此输入或粘贴 UTF-8 文本（也可直接点击「计算」获取空字符串 "" 的标准摘要）…',
  inputHexPlaceholder:
    "输入偶数位十六进制字节串（如 61 62 63），自动忽略空格与换行…",
  inputHmacMessageTitle: "待签名消息",
  inputHmacMessagePlaceholder: "在此输入或粘贴需要计算 HMAC 签名的消息内容…",
  inputHmacKeyLabel: "密钥 (Secret Key)",
  inputHmacKeyPlaceholder: "输入密钥（纯内存计算，绝不记录日志或持久化）…",
  inputHmacKeyHexPlaceholder: "输入偶数位十六进制密钥（如 0b0b0b…）…",
  filePaneTitle: "本地文件",
  outputPaneTitle: "多算法摘要结果",

  // File dropzone & metadata
  dropzoneTitle: "拖拽本地文件到此处，或点击选择文件",
  dropzoneHint: "文件仅在本地内存计算 · 上限 {{maxSize}} · 绝不上传",
  filePrivacyBadge: "文件仅在本地内存计算，绝不上传",
  fileMetaName: "文件名",
  fileMetaSize: "文件大小",
  fileProgressLabel: "正在本地分片计算… {{percent}}%",

  // Verify bar
  verifyLabel: "哈希值安全比对",
  verifyPlaceholder: "粘贴期望哈希值（Hex 或 Base64）进行恒定时间实时比对…",
  verifyMatch: "匹配成功（已匹配 {{algorithms}}）",
  verifyMismatch: "不匹配",
  badgeMatched: "已匹配",

  // Algorithm security tiers & engine labels
  tierRecommended: "推荐",
  tierLegacy: "弱安全 / 仅兼容",
  tierChecksum: "非密码学校验和",
  legacyWarningText:
    "MD5、SHA-1 存在碰撞风险：仅限兼容性/非安全校验，勿用于密码存储或数字签名。",
  crcWarningTooltip: "非密码学完整性校验和（IEEE 802.3）",
  legacyWarningTooltip: "仅限兼容性/非安全校验，勿用于密码存储或数字签名",
  backendWebCrypto: "Web Crypto",
  backendPureTs: "纯 TS 回退",

  // Metrics & Status
  metricsText: "{{chars}} 字符 · {{bytes}} / {{maxSize}}",
  metricsHex: "{{bytes}} / {{maxSize}}",
  metricsResult: "{{bytes}} · {{ms}} ms",
  statusComputing: "正在浏览器本地内存中计算…",
  statusFallbackNotice:
    "当前上下文不支持 Web Crypto API，已自动切换至内置纯 TypeScript 引擎在本地完成计算。",
  statusErrorTitle: "计算已中止",
  emptyResultsHint:
    "在左侧输入文本、选择本地文件或点击「计算」，即可在本地同步生成全部算法摘要。",
  emptyHmacHint:
    "在左侧输入密钥与消息后点击「计算」，即可在本地生成 HMAC 签名。",

  // Toasts
  toastCopied: "已复制 {{label}} 摘要",
  toastCopiedAll: "已复制全部摘要到剪贴板",
  toastCopyFailed: "复制失败，请手动选中摘要内容进行复制。",
  toastDownloaded: "已导出 {{filename}}",
  toastDownloadFailed: "导出失败，请重试。",
  toastSampleLoaded: "已加载示例数据。",
  toastCleared: "已清空输入、密钥与结果，并恢复默认配置。",
  toastCancelled: "已取消文件哈希计算。",

  // Errors (never embed user input or secret keys)
  "err.CAPABILITY_UNAVAILABLE":
    "当前运行环境缺少必需的本地编码能力（TextEncoder / Uint8Array），已停止计算，不会转用在线服务。",
  "err.FILE_API_UNAVAILABLE":
    "当前浏览器环境不支持本地文件读取 API，无法执行文件哈希计算。",
  "err.INPUT_TOO_LARGE":
    "输入超出大小上限（{{maxSize}}），请缩减输入内容后重试。",
  "err.FILE_TOO_LARGE":
    "所选文件超出大小上限（{{maxSize}}），请选择更小的文件后重试。",
  "err.KEY_TOO_LARGE": "密钥超出大小上限（{{maxSize}}），请缩短密钥后重试。",
  "err.EMPTY_KEY": "HMAC 模式下密钥不能为空，请输入密钥后重试。",
  "err.INVALID_RAW_SURROGATE":
    "输入包含未配对的 UTF-16 代理项（位置 {{position}}），已拒绝计算，请修正原输入后重试。",
  "err.INVALID_KEY_SURROGATE":
    "密钥包含未配对的 UTF-16 代理项（位置 {{position}}），请修正密钥后重试。",
  "err.INVALID_HEX_LENGTH":
    "Hex 输入长度必须为偶数位十六进制字符（0–9、a–f），已拒绝计算。",
  "err.INVALID_HEX_CHARACTER":
    "Hex 输入在位置 {{position}} 包含非法字符，仅允许 0–9、a–f、A–F 及空白符。",
  "err.INVALID_KEY_HEX_LENGTH":
    "Hex 密钥长度必须为偶数位十六进制字符（0–9、a–f），已拒绝计算。",
  "err.INVALID_KEY_HEX_CHARACTER":
    "Hex 密钥在位置 {{position}} 包含非法字符，请检查后重试。",
  "err.ABORTED": "计算已取消。",
  "err.COMPUTE_FAILED":
    "本地哈希计算意外失败，请检查输入规模或浏览器内存后重试。",
};

i18n.addResourceBundle("en", "hashTool", en);
i18n.addResourceBundle("zh-CN", "hashTool", zh);

export type HashToolKey = keyof typeof en;

export function errorCodeToI18nKey(code: HashErrorCode): HashToolKey {
  return `err.${code}` as HashToolKey;
}

export function useHashToolTranslation() {
  const { i18n: instance } = useTranslation();
  const isZh = instance.resolvedLanguage === "zh-CN";
  return {
    isZh,
    t: (key: HashToolKey, options?: Record<string, unknown>) =>
      String(
        instance.t(key, {
          ns: "hashTool",
          defaultValue: en[key],
          ...options,
        }),
      ),
  };
}
