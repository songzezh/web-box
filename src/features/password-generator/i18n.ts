/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-09 Password Generator (FEAT-T-09).
 * Error templates never embed passwords, custom symbols, or excluded characters.
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type {
  PasswordGeneratorErrorCode,
  StrengthLevel,
} from "../../utils/passwordGenerator/index.ts";

export const en = {
  toolLabel: "Password Generator",

  // Modes
  modeRandom: "Random Password",
  modePassphrase: "Passphrase",
  modePin: "PIN Code",

  // Output formats
  formatLabel: "Output Format",
  formatPlain: "Text (1/line)",
  formatJson: "JSON Array",
  formatCsv: "CSV",

  // Toolbar controls & actions
  countLabel: "Count",
  countAria: "Batch generation count (1 to 100)",
  actionGenerate: "Generate",
  actionMaskOn: "Mask On",
  actionMaskOff: "Mask",
  actionMaskAria: "Toggle privacy mask to hide or reveal generated passwords",
  actionClear: "Clear",
  actionCopy: "Copy",
  actionCopied: "Copied",
  actionCopyAll: "Copy All",
  actionExport: "Export {{ext}}",
  actionResetSymbols: "Reset",
  actionHighlight: "Syntax Tint",
  actionHighlightAria:
    "Toggle character class tinting for letters, digits, and symbols",

  // Left pane: parameters
  optionsTitle: "Parameters",
  csprngBadge: "Web Crypto CSPRNG · Memory Only",
  lengthLabel: "Password Length",
  wordCountLabel: "Word Count",
  pinLengthLabel: "PIN Length",
  poolSizeBadge: "Pool |Σ| = {{count}}",
  wordlistSizeBadge: "Wordlist |V| = {{count}}",

  // Character sets
  charsetTitle: "Character Sets",
  charsetUppercase: "Uppercase",
  charsetLowercase: "Lowercase",
  charsetDigits: "Digits",
  charsetSymbols: "Symbols",
  customSymbolsLabel: "Custom Symbols",
  customSymbolsPlaceholder: "Enter symbol characters (max 256)…",
  excludeCharsLabel: "Exclude Characters (optional)",
  excludeCharsPlaceholder: "Characters to exclude, e.g. quotes or slashes…",

  // Constraints
  constraintsTitle: "Rules & Constraints",
  excludeAmbiguousLabel: "Exclude ambiguous characters (0, O, 1, l, I, |, quotes)",
  requireEachSetLabel: "Require at least 1 character from each selected set",
  noDuplicateCharsLabel: "No duplicate characters within each password",
  noDuplicateDigitsLabel: "No duplicate digits (max 10 digits)",

  // Passphrase options
  separatorLabel: "Word Separator",
  sepHyphen: "Hyphen (-)",
  sepUnderscore: "Underscore (_)",
  sepDot: "Dot (.)",
  sepSpace: "Space",
  sepNone: "None",
  capitalizeLabel: "Capitalize first letter of each word",
  includeNumberLabel: "Append random digit (0–9)",

  // Strength & entropy
  strengthTitle: "Theoretical Strength",
  strengthBits: "{{bits}} bits",
  strengthSpace: "Space ≈ 10^{{exp}}",
  strengthLocalNote:
    "Pure local mathematical entropy estimate — never queries online breach databases.",
  strengthLowWarning:
    "Entropy is below 60 bits. Consider increasing length or enabling more character sets.",
  "strength.very-weak": "Very Weak",
  "strength.weak": "Weak",
  "strength.fair": "Fair",
  "strength.strong": "Strong",
  "strength.very-strong": "Very Strong",

  // Right pane: output
  outputTitle: "Generated Passwords",
  outputCount: "{{count}} items",
  outputCountSingle: "1 item",
  outputEmptyTitle: "Ready to generate locally",
  outputEmptyHint:
    "Adjust options and click Generate (or press Ctrl/Cmd + Enter). Generated strictly in browser memory with Web Crypto CSPRNG.",
  outputMaskedNotice:
    "Privacy mask is enabled. Copy and Export still output the real generated passwords.",
  outputFooterPrivacy:
    "Zero persistence · Zero logging · Zero network requests · Cleared on page leave.",

  // Status & errors
  statusErrorTitle: "Generation Stopped",
  csprngUnavailableBanner:
    "Browser Web Crypto CSPRNG (crypto.getRandomValues) is unavailable. Generation is disabled to prevent insecure output.",

  // Toasts
  toastCopiedItem: "Copied password to clipboard",
  toastCopiedAll: "Copied {{count}} passwords to clipboard",
  toastCopyFailed: "Copy failed. You can select and copy the password manually.",
  toastDownloaded: "Exported {{filename}}",
  toastDownloadFailed: "Export failed. Please try again.",
  toastCleared: "Cleared passwords and restored default parameters.",

  // Errors (never embed sensitive input)
  "err.CRYPTO_UNAVAILABLE":
    "Web Crypto CSPRNG (crypto.getRandomValues) is unavailable in this environment. Generation stopped — insecure fallback is prohibited.",
  "err.CSPRNG_FAILED":
    "Web Crypto random source failed during generation. Partial results were discarded; please retry.",
  "err.INVALID_MODE": "Selected generation mode is not supported.",
  "err.INVALID_COUNT":
    "Batch count must be a whole integer between {{min}} and {{max}}.",
  "err.COUNT_EXCEEDED":
    "Batch count exceeds the A-013 safety limit (max {{max}} per batch).",
  "err.INVALID_LENGTH":
    "Length must be a whole integer between {{min}} and {{max}}.",
  "err.LENGTH_OUT_OF_RANGE":
    "Length must be between {{min}} and {{max}}.",
  "err.NO_CHARSET_SELECTED":
    "Select at least one character set before generating.",
  "err.CUSTOM_CHARS_TOO_LONG":
    "Custom symbol or exclusion input exceeds the maximum length ({{max}} characters).",
  "err.INVALID_SURROGATE":
    "Custom character input contains an unpaired UTF-16 surrogate. Fix the input and retry.",
  "err.POOL_TOO_SMALL":
    "Effective character pool must contain at least {{min}} unique characters after exclusions.",
  "err.LENGTH_LESS_THAN_REQUIRED_CATEGORIES":
    "Length must be at least {{required}} when requiring one character from each selected set.",
  "err.LENGTH_EXCEEDS_UNIQUE_POOL":
    "Length cannot exceed the unique character pool size ({{available}}) when duplicate characters are disabled.",
  "err.INVALID_SEPARATOR": "Selected passphrase separator is not supported.",
  "err.ABORTED": "Generation was cancelled.",
};

export const zh: typeof en = {
  toolLabel: "密码生成器",

  // Modes
  modeRandom: "随机密码",
  modePassphrase: "口令短语",
  modePin: "PIN 码",

  // Output formats
  formatLabel: "输出格式",
  formatPlain: "文本",
  formatJson: "JSON",
  formatCsv: "CSV",

  // Toolbar controls & actions
  countLabel: "数量",
  countAria: "批量生成数量（1 至 100）",
  actionGenerate: "生成",
  actionMaskOn: "已掩码",
  actionMaskOff: "防窥掩码",
  actionMaskAria: "切换防窥掩码以隐藏或显示已生成的密码",
  actionClear: "清空",
  actionCopy: "复制",
  actionCopied: "已复制",
  actionCopyAll: "复制全部",
  actionExport: "导出 {{ext}}",
  actionResetSymbols: "恢复默认",
  actionHighlight: "字符高亮",
  actionHighlightAria: "切换字母、数字与符号的低饱和字符高亮",

  // Left pane: parameters
  optionsTitle: "生成配置",
  csprngBadge: "Web Crypto CSPRNG · 纯内存",
  lengthLabel: "密码长度",
  wordCountLabel: "词数",
  pinLengthLabel: "PIN 长度",
  poolSizeBadge: "字符池 |Σ| = {{count}}",
  wordlistSizeBadge: "本地词表 |V| = {{count}}",

  // Character sets
  charsetTitle: "字符集",
  charsetUppercase: "大写字母",
  charsetLowercase: "小写字母",
  charsetDigits: "数字",
  charsetSymbols: "特殊符号",
  customSymbolsLabel: "自定义特殊符号",
  customSymbolsPlaceholder: "编辑特殊符号集合（最多 256 字符）…",
  excludeCharsLabel: "自定义排除字符（可选）",
  excludeCharsPlaceholder: "输入需排除的字符，如引号、反斜杠或空格…",

  // Constraints
  constraintsTitle: "安全与易用规则",
  excludeAmbiguousLabel: "排除易混淆字符（0, O, 1, l, I, |, 引号等）",
  requireEachSetLabel: "每个已选字符类至少包含 1 个字符",
  noDuplicateCharsLabel: "单条密码内字符不重复",
  noDuplicateDigitsLabel: "数字不重复（最多 10 位）",

  // Passphrase options
  separatorLabel: "单词分隔符",
  sepHyphen: "连字符 (-)",
  sepUnderscore: "下划线 (_)",
  sepDot: "点号 (.)",
  sepSpace: "空格",
  sepNone: "无分隔",
  capitalizeLabel: "每个单词首字母大写",
  includeNumberLabel: "末尾附加随机数字（0–9）",

  // Strength & entropy
  strengthTitle: "理论熵值与强度",
  strengthBits: "{{bits}} bits",
  strengthSpace: "组合量级 ≈ 10^{{exp}}",
  strengthLocalNote: "纯本地理论熵估算，绝不联网核验密码泄露库。",
  strengthLowWarning:
    "当前理论熵值低于 60 bits，建议增加长度或启用更多字符集。",
  "strength.very-weak": "极弱",
  "strength.weak": "较弱",
  "strength.fair": "中等",
  "strength.strong": "强",
  "strength.very-strong": "极强",

  // Right pane: output
  outputTitle: "生成结果",
  outputCount: "共 {{count}} 条",
  outputCountSingle: "共 1 条",
  outputEmptyTitle: "就绪 · 纯本地密码学安全生成",
  outputEmptyHint:
    "调整配置后点击「生成」（或按 Ctrl/Cmd + Enter）。全程在浏览器本地内存中通过 Web Crypto CSPRNG 生成。",
  outputMaskedNotice:
    "已开启防窥掩码；点击复制或导出仍可准确获取真实密码且不写入日志。",
  outputFooterPrivacy:
    "纯内存运行 · 零历史持久化 · 零控制台日志 · 零外部请求。",

  // Status & errors
  statusErrorTitle: "生成已中止",
  csprngUnavailableBanner:
    "当前运行环境缺失浏览器原生 Web Crypto CSPRNG（crypto.getRandomValues），已停止生成，严禁降级产出伪安全密码。",

  // Toasts
  toastCopiedItem: "已复制密码到剪贴板",
  toastCopiedAll: "已复制全部 {{count}} 条密码",
  toastCopyFailed: "复制失败，请手动选中密码进行复制。",
  toastDownloaded: "已导出 {{filename}}",
  toastDownloadFailed: "导出失败，请重试。",
  toastCleared: "已清空密码并恢复默认参数。",

  // Errors (never embed sensitive input)
  "err.CRYPTO_UNAVAILABLE":
    "当前环境缺失 Web Crypto CSPRNG（crypto.getRandomValues），已中止生成，绝不降级使用不安全随机源。",
  "err.CSPRNG_FAILED":
    "安全随机源在生成过程中异常，已丢弃全部部分结果，请重试。",
  "err.INVALID_MODE": "不支持的密码生成模式。",
  "err.INVALID_COUNT": "批量数量必须为 {{min}} 至 {{max}} 之间的正整数。",
  "err.COUNT_EXCEEDED":
    "批量数量超出 A-013 安全上限（单次最多 {{max}} 条），请减小数量后重试。",
  "err.INVALID_LENGTH": "长度必须为 {{min}} 至 {{max}} 之间的正整数。",
  "err.LENGTH_OUT_OF_RANGE": "长度必须在 {{min}} 至 {{max}} 之间。",
  "err.NO_CHARSET_SELECTED": "请至少勾选一个字符集后再生成。",
  "err.CUSTOM_CHARS_TOO_LONG":
    "自定义符号或排除字符超出上限（最多 {{max}} 个字符）。",
  "err.INVALID_SURROGATE":
    "自定义字符输入包含未配对的 UTF-16 代理项，请修正后重试。",
  "err.POOL_TOO_SMALL":
    "应用排除规则后有效去重字符池少于 {{min}} 个字符，无法安全生成。",
  "err.LENGTH_LESS_THAN_REQUIRED_CATEGORIES":
    "开启「每类至少包含 1 个字符」时，密码长度不能小于已选字符类数量（{{required}}）。",
  "err.LENGTH_EXCEEDS_UNIQUE_POOL":
    "开启「字符不重复」时，长度不能超过当前去重字符池容量（{{available}}）。",
  "err.INVALID_SEPARATOR": "不支持的口令短语分隔符。",
  "err.ABORTED": "生成操作已取消。",
};

i18n.addResourceBundle("en", "passwordGenerator", en);
i18n.addResourceBundle("zh-CN", "passwordGenerator", zh);

export type PasswordGeneratorKey = keyof typeof en;

export function errorCodeToI18nKey(
  code: PasswordGeneratorErrorCode,
): PasswordGeneratorKey {
  return `err.${code}` as PasswordGeneratorKey;
}

export function strengthLevelToI18nKey(
  level: StrengthLevel,
): PasswordGeneratorKey {
  return `strength.${level}` as PasswordGeneratorKey;
}

export function usePasswordGeneratorTranslation() {
  const { i18n: instance } = useTranslation();
  const isZh = instance.resolvedLanguage === "zh-CN";
  return {
    isZh,
    t: (key: PasswordGeneratorKey, options?: Record<string, unknown>) =>
      String(
        instance.t(key, {
          ns: "passwordGenerator",
          defaultValue: en[key],
          ...options,
        }),
      ),
  };
}
