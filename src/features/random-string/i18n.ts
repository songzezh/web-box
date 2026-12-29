/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-44 Random String Generator (FEAT-T-44).
 * Error templates never embed generated strings, custom alphabets, or pattern text.
 */

import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type {
  CharsetPresetId,
  EntropyLevel,
  RandomStringErrorCode,
} from "../../utils/randomString/index.ts";

export const en = {
  toolLabel: "Random String Generator",

  // Modes
  modeCharset: "Charset",
  modePattern: "Pattern Mask",
  modeBytes: "Byte Token",
  modeGroupAria: "Random string generation mode",

  // Toolbar
  countLabel: "Count",
  countAria: "Batch generation count (1 to 1000)",
  formatLabel: "Format",
  formatAria: "Batch output format",
  formatPlain: "Text",
  formatJson: "JSON",
  formatCsv: "CSV",
  formatQuotedComma: "Quoted CSV",
  actionGenerate: "Generate",
  actionMaskOn: "Masked",
  actionMaskOff: "Mask",
  actionMaskAria: "Toggle privacy mask to hide or reveal generated strings",
  actionClear: "Clear",
  actionCopy: "Copy",
  actionCopied: "Copied",
  actionCopyAll: "Copy All",
  actionExport: "Export {{ext}}",
  actionHighlight: "Syntax Tint",
  actionHighlightAria:
    "Toggle low-saturation color distinction for letters, digits, and symbols",

  // Left pane: headers & badges
  optionsTitle: "Configuration",
  csprngBadge: "Web Crypto CSPRNG · Memory Only",

  // Charset mode
  charsetPresetLabel: "Character Set",
  charsetPoolBadge: "|Σ| = {{size}}",
  presetBase62: "Base62 (A-Za-z0-9)",
  presetHexLower: "Hex Lower (0-9a-f)",
  presetHexUpper: "Hex Upper (0-9A-F)",
  presetBase64url: "Base64URL (A-Za-z0-9_-)",
  presetNoAmbiguous: "No Ambiguous (no 0/O/1/l/I)",
  presetLowercase: "Lowercase (a-z)",
  presetUppercase: "Uppercase (A-Z)",
  presetDigits: "Digits (0-9)",
  presetAsciiPrintable: "ASCII Printable (0x21-0x7E)",
  presetCustom: "Custom Alphabet",

  lengthLabel: "Length",
  lengthAria: "String length in characters (1 to 2048)",
  customAlphabetLabel: "Custom Alphabet (auto-deduplicated by Unicode code point)",
  customAlphabetPlaceholder: "Enter characters (e.g. ABCDEF234567 or 🚀🔥🎯✨)…",
  excludeCharsLabel: "Exclude Characters (optional)",
  excludeCharsPlaceholder: "Characters to remove from pool…",
  dedupeInlineNotice: "Removed {{count}} duplicate code point(s) to keep sampling uniform.",

  rulesTitle: "Sampling & Formatting",
  noDuplicateCharsLabel: "No duplicate characters within a single string",
  uniqueBatchLabel: "Ensure unique results across batch",
  prefixLabel: "Prefix",
  prefixPlaceholder: "e.g. sk_live_",
  suffixLabel: "Suffix",
  suffixPlaceholder: "e.g. _v1",
  groupSizeLabel: "Group Every N Chars",
  groupSizeAria: "Insert separator every N characters (0 disables)",
  groupSeparatorLabel: "Separator",

  // Pattern mode
  patternLabel: "Template Pattern",
  patternPlaceholder: "e.g. KEY-AAAA-####-**** (use \\ to escape)",
  patternTokensLabel: "Insert Placeholder",
  patternPresetsLabel: "Templates",
  patternPresetInvite: "Invite Code",
  patternPresetApiKey: "API Key",
  patternPresetOrder: "Batch ID",
  patternSummary: "Random slots: {{slots}} · Fixed literals: {{literals}}",
  patternInvalidSummary: "Enter at least one valid placeholder (#, a, A, x, X, *, ?).",
  tokenDigit: "# 0-9",
  tokenLower: "a a-z",
  tokenUpper: "A A-Z",
  tokenHexLower: "x hex",
  tokenHexUpper: "X HEX",
  tokenBase62: "* Base62",
  tokenBase64Url: "? Base64URL",
  tokenEscape: "\\ Escape",

  // Bytes mode
  byteLengthLabel: "Byte Length",
  byteLengthAria: "Exact random byte length (1 to 512)",
  byteEncodingLabel: "Encoding",
  byteEncodingHexLower: "hex",
  byteEncodingHexUpper: "HEX",
  byteEncodingBase64: "Base64 (=)",
  byteEncodingBase64Url: "Base64URL (no =)",
  bytePrefixLabel: "Optional Prefix",
  bytePrefixPlaceholder: "e.g. whsec_ or tok_",
  byteBitHint: "{{bytes}} B = {{bits}}-bit CSPRNG entropy",

  // Entropy panel
  entropyTitle: "Theoretical Entropy",
  entropyBitsValue: "{{bits}} bits",
  entropyInvalidValue: "— bits",
  entropyNote: "Pure local theoretical estimate · Fixed affixes, separators, and literals add 0 bits",
  entropyLevelLow: "Lightweight / Test or Short Code Only",
  entropyLevelModerate: "Moderate / Nonce & Business Code",
  entropyLevelSecure: "Cryptographically Secure / API Token & CSRF",
  entropyLevelHigh: "High-Strength Secret / HMAC & Salt",

  // Right pane: results
  resultsTitle: "Generated Output",
  resultsMetaCount: "{{count}} item(s)",
  resultsMetaLength: "{{length}} chars/item",
  resultsEmptyTitle: "Ready to generate",
  resultsEmptyHint:
    "Configure parameters on the left and click Generate (or press Ctrl/Cmd + Enter). Nothing is saved to disk or sent over the network.",
  previewTruncatedBanner:
    "Preview limited to the first {{shown}} of {{total}} items to keep UI responsive. Copy All and Export include all {{total}} items.",

  // Status / warnings
  warnCustomDeduplicated:
    "Automatically removed {{count}} duplicate character(s) from the custom alphabet to prevent sampling bias.",
  warnLowEntropy:
    "Theoretical entropy is {{bits}} bits (< 64 bits). Suitable for short codes or testing only—not recommended for security tokens.",

  // Toasts
  toastCopiedItem: "Copied item to clipboard",
  toastCopiedAll: "Copied {{count}} item(s) to clipboard",
  toastCopyFailed: "Clipboard copy failed. Please select and copy manually.",
  toastExported: "Exported {{filename}} ({{count}} items)",

  // Errors (never echo sensitive input/output)
  errCryptoUnavailable:
    "Web Crypto CSPRNG (crypto.getRandomValues) is unavailable in this environment. Generation is blocked—insecure fallback is prohibited.",
  errCsprngFailed: "Cryptographic random generation failed. Please retry.",
  errInvalidMode: "Unsupported generation mode.",
  errInvalidLength: "Length must be a valid integer.",
  errLengthOutOfRange: "Length must be between {{min}} and {{max}} characters.",
  errInvalidByteLength: "Byte length must be a valid integer.",
  errByteLengthOutOfRange: "Byte length must be between {{min}} and {{max}} bytes.",
  errInvalidBatchCount: "Batch count must be a valid integer.",
  errBatchCountOutOfRange: "Batch count must be between {{min}} and {{max}}.",
  errInvalidCharsetPreset: "Unsupported character set preset.",
  errAlphabetTooLong:
    "Custom alphabet exceeds the {{max}} code-point limit (current: {{actual}}).",
  errAlphabetTooSmall:
    "Effective deduplicated alphabet must contain at least {{min}} distinct characters (current: {{actual}}).",
  errExcludeTooLong: "Exclude list exceeds the {{max}} code-point limit.",
  errUnpairedSurrogate:
    "Input contains an invalid unpaired UTF-16 surrogate code unit.",
  errUniqueLengthExceedsAlphabet:
    "Length ({{length}}) cannot exceed the effective unique alphabet size ({{alphabetSize}}) when single-string deduplication is enabled.",
  errAffixTooLong: "Prefix or suffix exceeds the {{max}} code-point limit.",
  errInvalidGroupSize: "Group size must be an integer between {{min}} and {{max}}.",
  errGroupSeparatorTooLong:
    "Group separator exceeds the {{max}} code-point limit.",
  errPatternEmpty: "Template pattern cannot be empty.",
  errPatternTooLong:
    "Template pattern exceeds the {{max}} code-point limit (current: {{actual}}).",
  errDanglingEscape:
    "Template pattern ends with a dangling backslash (\\). Escape it as \\\\ or remove it.",
  errPatternNoRandomSlots:
    "Template pattern contains 0 random placeholders. Include at least one of #, a, A, x, X, *, or ?.",
  errInvalidByteEncoding: "Unsupported byte encoding format.",
  errInsufficientCombinationSpace:
    "Available unique combination space ({{available}}) is smaller than requested batch count ({{requested}}). Increase length/alphabet or disable batch uniqueness.",
  errUniqueRetryExhausted:
    "Could not find another unique string within {{maxRetries}} retries. Increase length/alphabet or disable batch uniqueness.",
  errInvalidOutputFormat: "Unsupported output format.",
  errAborted: "Generation was cancelled.",
} as const;

export const zhCN: Record<keyof typeof en, string> = {
  toolLabel: "随机字符串生成",

  // Modes
  modeCharset: "字符集",
  modePattern: "模板掩码",
  modeBytes: "字节令牌",
  modeGroupAria: "随机字符串生成模式",

  // Toolbar
  countLabel: "数量",
  countAria: "批量生成数量（1 至 1000）",
  formatLabel: "格式",
  formatAria: "批量输出格式",
  formatPlain: "文本",
  formatJson: "JSON",
  formatCsv: "CSV",
  formatQuotedComma: "引号逗号",
  actionGenerate: "生成",
  actionMaskOn: "已掩码",
  actionMaskOff: "防窥掩码",
  actionMaskAria: "切换防窥掩码，隐藏或显示屏幕中的随机字符串",
  actionClear: "清空",
  actionCopy: "复制",
  actionCopied: "已复制",
  actionCopyAll: "复制全部",
  actionExport: "导出 {{ext}}",
  actionHighlight: "字符高亮",
  actionHighlightAria: "切换低饱和色彩区分字母、数字与符号，便于核对易混淆字符",

  // Left pane: headers & badges
  optionsTitle: "生成配置",
  csprngBadge: "Web Crypto CSPRNG · 纯内存运行",

  // Charset mode
  charsetPresetLabel: "字符集预设",
  charsetPoolBadge: "|Σ| = {{size}}",
  presetBase62: "Base62 (A-Za-z0-9)",
  presetHexLower: "Hex 小写 (0-9a-f)",
  presetHexUpper: "Hex 大写 (0-9A-F)",
  presetBase64url: "Base64URL (A-Za-z0-9_-)",
  presetNoAmbiguous: "无易混淆 (去除 0/O/1/l/I)",
  presetLowercase: "纯小写 (a-z)",
  presetUppercase: "纯大写 (A-Z)",
  presetDigits: "纯数字 (0-9)",
  presetAsciiPrintable: "ASCII 可见符号 (0x21-0x7E)",
  presetCustom: "自定义字符集",

  lengthLabel: "长度",
  lengthAria: "单条字符串长度（1 至 2048）",
  customAlphabetLabel: "自定义字符集（按完整 Unicode 码点自动去重）",
  customAlphabetPlaceholder: "输入候选字符（如 ABCDEF234567 或 🚀🔥🎯✨）…",
  excludeCharsLabel: "排除字符（可选）",
  excludeCharsPlaceholder: "输入需要从字符池剔除的字符…",
  dedupeInlineNotice: "已自动剔除 {{count}} 个重复字符，确保每个字符等概率采样。",

  rulesTitle: "采样与工程包裹",
  noDuplicateCharsLabel: "单串内字符不重复（无放回采样）",
  uniqueBatchLabel: "批量结果不重复",
  prefixLabel: "前缀",
  prefixPlaceholder: "如 sk_live_",
  suffixLabel: "后缀",
  suffixPlaceholder: "如 _v1",
  groupSizeLabel: "每 N 位分段",
  groupSizeAria: "每 N 个字符插入分隔符（0 表示不分段）",
  groupSeparatorLabel: "分隔符",

  // Pattern mode
  patternLabel: "模板掩码表达式",
  patternPlaceholder: "如 KEY-AAAA-####-****（反斜杠 \\ 转义字面量）",
  patternTokensLabel: "快捷插入占位符",
  patternPresetsLabel: "常用模板",
  patternPresetInvite: "邀请码",
  patternPresetApiKey: "API Key",
  patternPresetOrder: "批次号",
  patternSummary: "随机槽位：{{slots}} · 固定字面量：{{literals}}",
  patternInvalidSummary: "请至少包含 1 个有效随机占位符（#、a、A、x、X、*、?）。",
  tokenDigit: "# 数字",
  tokenLower: "a 小写",
  tokenUpper: "A 大写",
  tokenHexLower: "x 小写Hex",
  tokenHexUpper: "X 大写Hex",
  tokenBase62: "* 字母数字",
  tokenBase64Url: "? Base64URL",
  tokenEscape: "\\ 转义",

  // Bytes mode
  byteLengthLabel: "随机字节长度",
  byteLengthAria: "精确随机字节数（1 至 512）",
  byteEncodingLabel: "编码格式",
  byteEncodingHexLower: "hex",
  byteEncodingHexUpper: "HEX",
  byteEncodingBase64: "Base64（含 =）",
  byteEncodingBase64Url: "Base64URL（无 =）",
  bytePrefixLabel: "可选前缀",
  bytePrefixPlaceholder: "如 whsec_ 或 tok_",
  byteBitHint: "{{bytes}} B = {{bits}}-bit 密码学熵",

  // Entropy panel
  entropyTitle: "理论熵值评估",
  entropyBitsValue: "{{bits}} bits",
  entropyInvalidValue: "— bits",
  entropyNote: "纯本地理论估算 · 固定前后缀、分段符与字面量不计入熵值",
  entropyLevelLow: "轻量标识 / 仅限测试或短验证码",
  entropyLevelModerate: "中等熵值 / 适用临时 Nonce 与业务随机码",
  entropyLevelSecure: "密码学安全 / 适用 API Token、会话 ID 与 CSRF",
  entropyLevelHigh: "高强度密钥 / 适用 HMAC Secret、加密盐值与长期凭证",

  // Right pane: results
  resultsTitle: "生成结果",
  resultsMetaCount: "共 {{count}} 条",
  resultsMetaLength: "单条 {{length}} 字符",
  resultsEmptyTitle: "就绪，点击生成",
  resultsEmptyHint:
    "在左侧调整模式与参数后，点击「生成」（或按 Ctrl/Cmd + Enter）。全过程纯本地内存执行，不落盘、不外发。",
  previewTruncatedBanner:
    "界面仅预览前 {{shown}} 条防卡顿，复制全部与导出文件包含全部 {{total}} 条完整数据。",

  // Status / warnings
  warnCustomDeduplicated:
    "自定义字符集已自动剔除 {{count}} 个重复字符，避免概率分布偏斜。",
  warnLowEntropy:
    "当前理论熵值为 {{bits}} bits（< 64 bits），仅适合短码或测试场景，不建议用于安全令牌。",

  // Toasts
  toastCopiedItem: "已复制该条随机字符串",
  toastCopiedAll: "已复制全部 {{count}} 条结果",
  toastCopyFailed: "复制失败，请手动选中复制。",
  toastExported: "已导出 {{filename}}（共 {{count}} 条）",

  // Errors (never echo sensitive input/output)
  errCryptoUnavailable:
    "当前运行环境缺失 Web Crypto CSPRNG（crypto.getRandomValues），已中止生成；严禁降级使用不安全随机源。",
  errCsprngFailed: "密码学随机采样失败，请稍后重试。",
  errInvalidMode: "不支持的生成模式。",
  errInvalidLength: "长度必须为有效整数。",
  errLengthOutOfRange: "长度必须在 {{min}} 至 {{max}} 字符之间。",
  errInvalidByteLength: "字节长度必须为有效整数。",
  errByteLengthOutOfRange: "字节长度必须在 {{min}} 至 {{max}} 字节之间。",
  errInvalidBatchCount: "批量数量必须为有效整数。",
  errBatchCountOutOfRange: "批量数量必须在 {{min}} 至 {{max}} 之间。",
  errInvalidCharsetPreset: "不支持的字符集预设。",
  errAlphabetTooLong:
    "自定义字符集超过 {{max}} 个码点上限（当前：{{actual}}）。",
  errAlphabetTooSmall:
    "去重与排除后的有效字符池至少需要 {{min}} 个不同字符（当前：{{actual}}）。",
  errExcludeTooLong: "排除字符超过 {{max}} 个码点上限。",
  errUnpairedSurrogate: "输入包含非法未配对 UTF-16 代理项字符。",
  errUniqueLengthExceedsAlphabet:
    "开启「单串字符不重复」时，长度（{{length}}）不能超过有效字符池大小（{{alphabetSize}}）。",
  errAffixTooLong: "前缀或后缀超过 {{max}} 个码点上限。",
  errInvalidGroupSize: "分段间隔必须为 {{min}} 至 {{max}} 之间的整数。",
  errGroupSeparatorTooLong: "分段分隔符超过 {{max}} 个码点上限。",
  errPatternEmpty: "模板掩码不能为空。",
  errPatternTooLong: "模板掩码超过 {{max}} 个码点上限（当前：{{actual}}）。",
  errDanglingEscape:
    "模板掩码末尾存在悬空反斜杠（\\），请改为 \\\\ 转义或将其移除。",
  errPatternNoRandomSlots:
    "模板掩码中有效随机槽位为 0，请至少包含一个占位符（#、a、A、x、X、*、?）。",
  errInvalidByteEncoding: "不支持的字节编码格式。",
  errInsufficientCombinationSpace:
    "可用组合空间（{{available}}）不足，无法生成 {{requested}} 条不重复字符串；请增加长度/字符集或关闭批量去重。",
  errUniqueRetryExhausted:
    "单条碰撞重试已超过 {{maxRetries}} 次上限，请增加长度/字符集或关闭批量去重。",
  errInvalidOutputFormat: "不支持的输出格式。",
  errAborted: "生成任务已取消。",
};

const NS = "randomString";

if (!i18n.hasResourceBundle("en", NS)) {
  i18n.addResourceBundle("en", NS, en, true, true);
}
if (!i18n.hasResourceBundle("zh-CN", NS)) {
  i18n.addResourceBundle("zh-CN", NS, zhCN, true, true);
}

export function useRandomStringTranslation() {
  return useTranslation(NS);
}

export function charsetPresetToI18nKey(preset: CharsetPresetId) {
  switch (preset) {
    case "base62":
      return "presetBase62" as const;
    case "hex-lower":
      return "presetHexLower" as const;
    case "hex-upper":
      return "presetHexUpper" as const;
    case "base64url":
      return "presetBase64url" as const;
    case "no-ambiguous":
      return "presetNoAmbiguous" as const;
    case "lowercase":
      return "presetLowercase" as const;
    case "uppercase":
      return "presetUppercase" as const;
    case "digits":
      return "presetDigits" as const;
    case "ascii-printable":
      return "presetAsciiPrintable" as const;
    case "custom":
      return "presetCustom" as const;
  }
}

export function entropyLevelToI18nKey(level: EntropyLevel) {
  switch (level) {
    case "low":
      return "entropyLevelLow" as const;
    case "moderate":
      return "entropyLevelModerate" as const;
    case "secure":
      return "entropyLevelSecure" as const;
    case "high":
      return "entropyLevelHigh" as const;
  }
}

export function errorCodeToI18nKey(
  code: RandomStringErrorCode,
): keyof typeof en {
  switch (code) {
    case "CRYPTO_UNAVAILABLE":
      return "errCryptoUnavailable";
    case "CSPRNG_FAILED":
      return "errCsprngFailed";
    case "INVALID_MODE":
      return "errInvalidMode";
    case "INVALID_LENGTH":
      return "errInvalidLength";
    case "LENGTH_OUT_OF_RANGE":
      return "errLengthOutOfRange";
    case "INVALID_BYTE_LENGTH":
      return "errInvalidByteLength";
    case "BYTE_LENGTH_OUT_OF_RANGE":
      return "errByteLengthOutOfRange";
    case "INVALID_BATCH_COUNT":
      return "errInvalidBatchCount";
    case "BATCH_COUNT_OUT_OF_RANGE":
      return "errBatchCountOutOfRange";
    case "INVALID_CHARSET_PRESET":
      return "errInvalidCharsetPreset";
    case "ALPHABET_TOO_LONG":
      return "errAlphabetTooLong";
    case "ALPHABET_TOO_SMALL":
      return "errAlphabetTooSmall";
    case "EXCLUDE_TOO_LONG":
      return "errExcludeTooLong";
    case "UNPAIRED_SURROGATE":
      return "errUnpairedSurrogate";
    case "UNIQUE_LENGTH_EXCEEDS_ALPHABET":
      return "errUniqueLengthExceedsAlphabet";
    case "AFFIX_TOO_LONG":
      return "errAffixTooLong";
    case "INVALID_GROUP_SIZE":
      return "errInvalidGroupSize";
    case "GROUP_SEPARATOR_TOO_LONG":
      return "errGroupSeparatorTooLong";
    case "PATTERN_EMPTY":
      return "errPatternEmpty";
    case "PATTERN_TOO_LONG":
      return "errPatternTooLong";
    case "DANGLING_ESCAPE":
      return "errDanglingEscape";
    case "PATTERN_NO_RANDOM_SLOTS":
      return "errPatternNoRandomSlots";
    case "INVALID_BYTE_ENCODING":
      return "errInvalidByteEncoding";
    case "INSUFFICIENT_COMBINATION_SPACE":
      return "errInsufficientCombinationSpace";
    case "UNIQUE_RETRY_EXHAUSTED":
      return "errUniqueRetryExhausted";
    case "INVALID_OUTPUT_FORMAT":
      return "errInvalidOutputFormat";
    case "ABORTED":
      return "errAborted";
  }
}
