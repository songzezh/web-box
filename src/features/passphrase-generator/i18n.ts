/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-41 Passphrase Generator (FEAT-T-41).
 * Error templates never embed generated passphrases, custom wordlist words, or dice roll sequences.
 */

import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type {
  CrackTimeEstimate,
  PassphraseErrorCode,
  StrengthLevel,
} from "../../utils/passphraseGenerator/index.ts";

export const en = {
  toolLabel: "Passphrase Generator",

  // Modes
  modeGenerate: "Generate",
  modeDiceLookup: "Dice Lookup",

  // Wordlists
  wordlistLabel: "Wordlist",
  wordlistEffLarge: "EFF Large (7,776 words)",
  wordlistEffShort1: "EFF Short #1 (1,296 words)",
  wordlistEffShort2: "EFF Short #2 (Unique 3-char)",
  wordlistCustom: "Custom Wordlist",

  // Formats
  formatLabel: "Output Format",
  formatPlain: "Text (1/line)",
  formatJson: "JSON Array",
  formatCsv: "CSV",

  // Toolbar actions
  countLabel: "Count",
  countAria: "Batch generation count (1 to 100)",
  actionGenerate: "Generate",
  actionLookup: "Lookup",
  actionMaskOn: "Mask On",
  actionMaskOff: "Mask",
  actionMaskAria: "Toggle privacy mask to hide or reveal passphrases",
  actionClear: "Clear",
  actionCopy: "Copy",
  actionCopied: "Copied",
  actionCopyAll: "Copy All",
  actionExport: "Export {{ext}}",
  actionHighlight: "Token Tint",
  actionHighlightAria:
    "Toggle low-saturation highlighting for words, separators, and appended characters",
  actionImportTxt: "Import .txt",

  // Left pane: parameters
  optionsTitle: "Parameters",
  diceOptionsTitle: "Physical Dice Lookup",
  csprngBadge: "Web Crypto CSPRNG · Memory Only",
  offlineDiceBadge: "Offline Diceware · Memory Only",
  wordCountLabel: "Word Count",
  wordCountAria: "Number of words per passphrase (3 to 16)",
  wordlistMetaBadge: "|V| = {{count}} · {{bits}} bits/word",

  // Separator & Case
  separatorLabel: "Separator",
  sepHyphen: "Hyphen (-)",
  sepSpace: "Space",
  sepUnderscore: "Underscore (_)",
  sepDot: "Dot (.)",
  sepSlash: "Slash (/)",
  sepNone: "None",
  sepRandomDigit: "Random Digit",
  sepRandomSymbol: "Random Symbol",
  sepCustom: "Custom",
  customSeparatorPlaceholder: "Custom separator (max 8 chars)…",

  caseStyleLabel: "Case Style",
  caseLower: "lowercase",
  caseTitle: "Title Case",
  caseUpper: "UPPERCASE",
  caseCamel: "camelCase",
  caseRandomUpper: "Random Word UPPER (+1 bit/word)",

  // Compliance & security toggles
  rulesTitle: "Security & Compliance",
  noDuplicateWordsLabel: "No duplicate words within each passphrase",
  appendNumberLabel: "Append random digits",
  appendSymbolLabel: "Append random symbols",
  extraCountLabel: "Digits",
  extraSymbolCountLabel: "Symbols",
  posRandomWord: "Random word",
  posEnd: "At end",
  showDiceCodesLabel: "Show EFF dice roll codes beneath each passphrase",

  // Custom wordlist panel
  customWordlistLabel: "Custom Wordlist (in memory only)",
  customWordlistPlaceholder:
    "Paste words separated by newlines, spaces, or commas (min 16 unique words, max 2 MiB)…",
  customIgnoreCaseLabel: "Case-insensitive deduplication",
  customStatsLine:
    "Raw: {{raw}} → Unique |V|: {{unique}} ({{bits}} bits/word)",
  customStatsEmpty: "Paste text or import a local .txt wordlist (never persisted).",
  customLowSizeWarn:
    "Custom wordlist has fewer than 256 unique words. Consider adding more words or increasing word count.",
  customBomNote: "Leading UTF-8 BOM detected and ignored automatically.",

  // Dice lookup mode
  dicePromptTitle: "Enter {{diceCount}}-digit rolls (digits 1–6)",
  dicePromptHint:
    "Roll {{diceCount}} six-sided dice per word and separate groups by space, comma, hyphen, or newline (e.g. {{example}}).",
  diceInputPlaceholder: "e.g. {{example}}",
  diceDetectedGroups: "Detected {{count}} roll groups (max {{max}})",
  dicePrivacyNote:
    "Purely offline O(1) base-6 mapping against self-hosted EFF wordlists.",

  // Strength & entropy breakdown
  strengthTitle: "Theoretical Entropy & Strength",
  strengthBits: "{{bits}} bits",
  strengthBreakdown:
    "Wordlist base {{words}} bits + random extras {{extra}} bits",
  strengthDeterministicNote:
    "Deterministic case styles and fixed separators add 0 bits.",
  strengthSlowHash: "Slow hash (10⁶/s)",
  strengthFastGpu: "Fast GPU (10¹²/s)",
  strengthLocalNote:
    "Pure local mathematical estimate — never queries online breach databases.",
  strengthLowWarning:
    "Total entropy is below 60 bits. Consider using more words or switching to EFF Large (7,776 words).",
  "strength.very-weak": "Very Weak",
  "strength.weak": "Weak",
  "strength.fair": "Fair",
  "strength.strong": "Strong",
  "strength.very-strong": "Very Strong",

  // Crack time units
  "crack.instant": "< 1 sec",
  "crack.seconds": "{{value}} sec",
  "crack.minutes": "{{value}} min",
  "crack.hours": "{{value}} hr",
  "crack.days": "{{value}} days",
  "crack.years": "{{value}} yr",
  "crack.thousand-years": "{{value}}k yr",
  "crack.million-years": "{{value}}M yr",
  "crack.billion-years": "{{value}}B yr",
  "crack.exceeds-universe": "> age of universe",

  // Right pane: output
  outputTitle: "Generated Passphrases",
  outputTitleDice: "Mapped Passphrase",
  outputCount: "{{count}} items",
  outputCountSingle: "1 item",
  outputAvgLen: "Avg {{len}} chars",
  outputEmptyTitle: "Ready to generate locally",
  outputEmptyHint:
    "Configure wordlist and rules, then click Generate (or press Ctrl/Cmd + Enter). Generated strictly in browser memory with Web Crypto CSPRNG.",
  outputDiceEmptyTitle: "Ready for offline Diceware lookup",
  outputDiceEmptyHint:
    "Enter your physical 6-sided dice rolls on the left and click Lookup (or press Ctrl/Cmd + Enter).",
  outputMaskedNotice:
    "Privacy mask is active. Copy and Export still output the real plain passphrases (without dice codes).",
  outputFooterPrivacy:
    "Self-hosted wordlists · Zero persistence · Zero logging · Zero network requests.",
  loadingWordlistStatus: "Loading self-hosted wordlist chunk locally…",

  // Status & errors
  statusErrorTitle: "Action Stopped",
  csprngUnavailableBanner:
    "Browser Web Crypto CSPRNG (crypto.getRandomValues) is unavailable. Automatic generation is disabled to prevent insecure output.",

  // Toasts
  toastCopiedItem: "Copied passphrase to clipboard",
  toastCopiedAll: "Copied {{count}} passphrases to clipboard",
  toastCopyFailed: "Copy failed. You can select and copy the text manually.",
  toastDownloaded: "Exported {{filename}}",
  toastDownloadFailed: "Export failed. Please try again.",
  toastImportedTxt: "Loaded local wordlist file into memory",
  toastImportFailed: "Failed to read local file",
  toastCleared: "Cleared passphrases and restored default parameters.",

  // Structured errors (zero sensitive input echo)
  "err.CRYPTO_UNAVAILABLE":
    "Web Crypto CSPRNG (crypto.getRandomValues) is unavailable in this browser environment.",
  "err.CSPRNG_FAILED":
    "Cryptographic random source failed mid-generation. Partial results were discarded.",
  "err.ABORTED": "Operation was cancelled.",
  "err.INVALID_WORDLIST": "Selected wordlist is invalid.",
  "err.WORDLIST_LOAD_FAILED":
    "Failed to load the bundled wordlist module. Please retry.",
  "err.INVALID_WORD_COUNT":
    "Word count must be an integer between {{min}} and {{max}}.",
  "err.WORD_COUNT_OUT_OF_RANGE":
    "Word count must be between {{min}} and {{max}}.",
  "err.INVALID_COUNT":
    "Batch count must be an integer between {{min}} and {{max}}.",
  "err.COUNT_EXCEEDED":
    "Batch count exceeds the limit of {{max}} passphrases per run.",
  "err.INVALID_CASE_STYLE": "Selected case style is not supported.",
  "err.INVALID_SEPARATOR_MODE": "Selected separator mode is not supported.",
  "err.SEPARATOR_TOO_LONG":
    "Custom separator cannot exceed {{max}} characters.",
  "err.INVALID_EXTRA_DIGITS":
    "Extra digit count must be an integer between {{min}} and {{max}}.",
  "err.INVALID_EXTRA_SYMBOLS":
    "Extra symbol count must be an integer between {{min}} and {{max}}.",
  "err.INVALID_APPEND_POSITION": "Selected append position is invalid.",
  "err.INVALID_SURROGATE":
    "Input contains an unpaired UTF-16 surrogate code unit.",
  "err.WORD_COUNT_EXCEEDS_UNIQUE_POOL":
    "No-duplicate mode requires word count ≤ wordlist size ({{available}} unique words).",
  "err.CUSTOM_WORDLIST_EMPTY":
    "Custom wordlist is empty. Paste words or import a local .txt file first.",
  "err.CUSTOM_WORDLIST_TOO_LARGE":
    "Custom wordlist exceeds the 2 MiB size limit.",
  "err.CUSTOM_WORDLIST_TOO_MANY_WORDS":
    "Custom wordlist exceeds the limit of {{max}} unique words.",
  "err.CUSTOM_WORDLIST_TOO_SMALL":
    "Custom wordlist has only {{available}} unique words; at least {{min}} unique words are required to avoid severe entropy loss.",
  "err.DICE_INPUT_EMPTY":
    "Enter at least one dice roll group before looking up.",
  "err.DICE_GROUPS_EXCEEDED":
    "Dice roll input exceeds the maximum of {{max}} groups.",
  "err.DICE_GROUP_INVALID":
    "Roll group #{{groupIndex}} is invalid: expected exactly {{expectedDigits}} digits from 1 to 6.",
} as const;

export const zhCN: Record<keyof typeof en, string> = {
  toolLabel: "密码短语生成",

  // Modes
  modeGenerate: "自动生成",
  modeDiceLookup: "骰子查词",

  // Wordlists
  wordlistLabel: "词表",
  wordlistEffLarge: "EFF 标准长表 (7,776 词)",
  wordlistEffShort1: "EFF 短词表 #1 (1,296 词)",
  wordlistEffShort2: "EFF 唯一前缀表 #2 (1,296 词)",
  wordlistCustom: "自定义词表",

  // Formats
  formatLabel: "输出格式",
  formatPlain: "文本（每行一条）",
  formatJson: "JSON 数组",
  formatCsv: "CSV",

  // Toolbar actions
  countLabel: "数量",
  countAria: "批量生成条数（1 到 100）",
  actionGenerate: "生成",
  actionLookup: "查词",
  actionMaskOn: "掩码中",
  actionMaskOff: "防窥掩码",
  actionMaskAria: "切换防窥掩码以隐藏或明文显示密码短语",
  actionClear: "清空",
  actionCopy: "复制",
  actionCopied: "已复制",
  actionCopyAll: "复制全部",
  actionExport: "导出 {{ext}}",
  actionHighlight: "单词分隔高亮",
  actionHighlightAria: "切换单词、分隔符与附加字符的低饱和微色区分",
  actionImportTxt: "导入 .txt",

  // Left pane: parameters
  optionsTitle: "生成规则",
  diceOptionsTitle: "物理骰子离线查词",
  csprngBadge: "Web Crypto CSPRNG · 纯内存",
  offlineDiceBadge: "离线 Diceware · 纯内存",
  wordCountLabel: "单词数量",
  wordCountAria: "每条短语包含的单词数（3 到 16）",
  wordlistMetaBadge: "|V| = {{count}} · {{bits}} bits/词",

  // Separator & Case
  separatorLabel: "词间分隔符",
  sepHyphen: "连字符 (-)",
  sepSpace: "空格",
  sepUnderscore: "下划线 (_)",
  sepDot: "点号 (.)",
  sepSlash: "斜杠 (/)",
  sepNone: "无分隔符",
  sepRandomDigit: "随机数字",
  sepRandomSymbol: "随机符号",
  sepCustom: "自定义",
  customSeparatorPlaceholder: "输入自定义分隔符（最多 8 字符）…",

  caseStyleLabel: "大小写模式",
  caseLower: "全小写",
  caseTitle: "首字母大写",
  caseUpper: "全大写",
  caseCamel: "小驼峰",
  caseRandomUpper: "随机单词全大写 (+1 bit/词)",

  // Compliance & security toggles
  rulesTitle: "安全与合规强化",
  noDuplicateWordsLabel: "单条短语内不重复单词（无放回采样）",
  appendNumberLabel: "附加随机数字",
  appendSymbolLabel: "附加随机符号",
  extraCountLabel: "位数",
  extraSymbolCountLabel: "个数",
  posRandomWord: "随机词位",
  posEnd: "短语末尾",
  showDiceCodesLabel: "在每条短语下方展示 EFF 骰子编码",

  // Custom wordlist panel
  customWordlistLabel: "自定义词表（仅驻留内存，不落盘）",
  customWordlistPlaceholder:
    "每行一词，或以空白/逗号分隔粘贴词表（至少 16 个唯一词，最大 2 MiB）…",
  customIgnoreCaseLabel: "去重时忽略大小写",
  customStatsLine:
    "原始 {{raw}} 项 → 有效去重 |V| = {{unique}} 词（{{bits}} bits/词）",
  customStatsEmpty: "粘贴词表或导入本地 .txt 文件（不持久化存储）。",
  customLowSizeWarn:
    "自定义词表有效去重词数少于 256，建议扩充词表或增加单词数量以提升安全性。",
  customBomNote: "已自动剥离开头 UTF-8 BOM（U+FEFF）。",

  // Dice lookup mode
  dicePromptTitle: "输入 {{diceCount}} 位六面骰点数（仅含数字 1–6）",
  dicePromptHint:
    "每词投掷 {{diceCount}} 颗六面骰，多组点数可用空格、逗号、连字符或换行分隔（如 {{example}}）。",
  diceInputPlaceholder: "例如：{{example}}",
  diceDetectedGroups: "已识别 {{count}} 组点数（上限 {{max}} 组）",
  dicePrivacyNote:
    "通过纯数学 6 进制 O(1) 映射离线查表，100% 可人工审计。",

  // Strength & entropy breakdown
  strengthTitle: "分项理论熵值与强度评估",
  strengthBits: "{{bits}} bits",
  strengthBreakdown: "词表基础 {{words}} bits + 随机附加 {{extra}} bits",
  strengthDeterministicNote: "确定性大小写与固定分隔符贡献 0 bits 额外熵。",
  strengthSlowHash: "慢哈希离线 (10⁶/秒)",
  strengthFastGpu: "极端快哈希 GPU (10¹²/秒)",
  strengthLocalNote: "纯本地数学理论估算，绝不联网查询任何泄露库。",
  strengthLowWarning:
    "当前总熵值低于 60 bits，建议增加单词数或切换至 EFF 标准长表（7,776 词）。",
  "strength.very-weak": "极弱",
  "strength.weak": "较弱",
  "strength.fair": "中等",
  "strength.strong": "强",
  "strength.very-strong": "极强",

  // Crack time units
  "crack.instant": "< 1 秒",
  "crack.seconds": "{{value}} 秒",
  "crack.minutes": "{{value}} 分钟",
  "crack.hours": "{{value}} 小时",
  "crack.days": "{{value}} 天",
  "crack.years": "{{value}} 年",
  "crack.thousand-years": "{{value}} 千年",
  "crack.million-years": "{{value}} 百万年",
  "crack.billion-years": "{{value}} 十亿年",
  "crack.exceeds-universe": "超过宇宙年龄",

  // Right pane: output
  outputTitle: "生成的密码短语",
  outputTitleDice: "查词映射结果",
  outputCount: "共 {{count}} 条",
  outputCountSingle: "1 条",
  outputAvgLen: "均长 {{len}} 字符",
  outputEmptyTitle: "就绪，点击本地生成",
  outputEmptyHint:
    "选择词表与规则后点击「生成」（或按 Ctrl/Cmd + Enter）。全程在浏览器本地内存通过 Web Crypto CSPRNG 生成。",
  outputDiceEmptyTitle: "就绪，输入物理骰子点数查词",
  outputDiceEmptyHint:
    "在左侧输入每词对应的六面骰点数后点击「查词」（或按 Ctrl/Cmd + Enter）。",
  outputMaskedNotice:
    "已开启防窥掩码；「复制」与「导出」仍准确输出真实纯密码短语（不含骰子码）。",
  outputFooterPrivacy: "词表自托管 · 零持久化 · 零日志 · 零外发请求。",
  loadingWordlistStatus: "正在本地按需加载自托管词表分片…",

  // Status & errors
  statusErrorTitle: "操作已中止",
  csprngUnavailableBanner:
    "当前运行环境缺失浏览器原生 Web Crypto CSPRNG（crypto.getRandomValues），已禁用自动生成以防止产出伪安全短语。",

  // Toasts
  toastCopiedItem: "已复制密码短语到剪贴板",
  toastCopiedAll: "已复制全部 {{count}} 条密码短语",
  toastCopyFailed: "复制失败，请手动选中文本复制。",
  toastDownloaded: "已导出 {{filename}}",
  toastDownloadFailed: "导出失败，请重试。",
  toastImportedTxt: "已将本地词表文件载入内存",
  toastImportFailed: "读取本地文件失败",
  toastCleared: "已清空密码短语并恢复默认配置。",

  // Structured errors (zero sensitive input echo)
  "err.CRYPTO_UNAVAILABLE":
    "当前浏览器不支持 Web Crypto CSPRNG（crypto.getRandomValues），已安全中止。",
  "err.CSPRNG_FAILED":
    "安全随机源调用异常，已丢弃本次全部部分结果，请重试。",
  "err.ABORTED": "当前操作已取消。",
  "err.INVALID_WORDLIST": "所选词表不在允许白名单中。",
  "err.WORDLIST_LOAD_FAILED": "加载内置自托管词表分片失败，请重试。",
  "err.INVALID_WORD_COUNT":
    "单词数量必须为 {{min}} 到 {{max}} 之间的整数。",
  "err.WORD_COUNT_OUT_OF_RANGE":
    "单词数量超出允许范围（{{min}}～{{max}} 词）。",
  "err.INVALID_COUNT":
    "批量数量必须为 {{min}} 到 {{max}} 之间的整数。",
  "err.COUNT_EXCEEDED": "单次批量生成上限为 {{max}} 条。",
  "err.INVALID_CASE_STYLE": "所选大小写模式不受支持。",
  "err.INVALID_SEPARATOR_MODE": "所选分隔符模式不受支持。",
  "err.SEPARATOR_TOO_LONG": "自定义分隔符长度不能超过 {{max}} 个字符。",
  "err.INVALID_EXTRA_DIGITS":
    "附加随机数字位数必须为 {{min}} 到 {{max}} 之间的整数。",
  "err.INVALID_EXTRA_SYMBOLS":
    "附加随机符号个数必须为 {{min}} 到 {{max}} 之间的整数。",
  "err.INVALID_APPEND_POSITION": "所选附加位置不受支持。",
  "err.INVALID_SURROGATE": "输入包含未配对的 UTF-16 代理项字符，已拒绝处理。",
  "err.WORD_COUNT_EXCEEDS_UNIQUE_POOL":
    "开启不重复单词模式时，单词数量不能超过当前词表规模（共 {{available}} 个唯一词）。",
  "err.CUSTOM_WORDLIST_EMPTY":
    "自定义词表为空，请先粘贴词表或导入本地 .txt 文件。",
  "err.CUSTOM_WORDLIST_TOO_LARGE": "自定义词表超出 2 MiB 大小上限。",
  "err.CUSTOM_WORDLIST_TOO_MANY_WORDS":
    "自定义词表有效去重词数超出 {{max}} 词上限。",
  "err.CUSTOM_WORDLIST_TOO_SMALL":
    "自定义词表去重后仅 {{available}} 个有效词，至少需要 {{min}} 个唯一词以避免严重熵值不足。",
  "err.DICE_INPUT_EMPTY": "请先输入至少一组物理骰子点数。",
  "err.DICE_GROUPS_EXCEEDED": "单次查词最多支持 {{max}} 组骰子点数。",
  "err.DICE_GROUP_INVALID":
    "第 {{groupIndex}} 组骰子点数非法：每组须恰好为 {{expectedDigits}} 位 1–6 数字。",
};

const NAMESPACE = "passphraseGenerator";

if (!i18n.hasResourceBundle("en", NAMESPACE)) {
  i18n.addResourceBundle("en", NAMESPACE, en, true, true);
}
if (!i18n.hasResourceBundle("zh-CN", NAMESPACE)) {
  i18n.addResourceBundle("zh-CN", NAMESPACE, zhCN, true, true);
}

export type PassphraseGeneratorKey = keyof typeof en;

export function usePassphraseGeneratorTranslation() {
  const { i18n: instance } = useTranslation();
  const isZh = instance.resolvedLanguage === "zh-CN";
  return {
    isZh,
    t: (key: PassphraseGeneratorKey, options?: Record<string, unknown>) =>
      String(
        instance.t(key, {
          ns: NAMESPACE,
          defaultValue: en[key],
          ...options,
        }),
      ),
  };
}

export function errorCodeToI18nKey(
  code: PassphraseErrorCode,
): PassphraseGeneratorKey {
  return `err.${code}` as PassphraseGeneratorKey;
}

export function strengthLevelToI18nKey(
  level: StrengthLevel,
): PassphraseGeneratorKey {
  return `strength.${level}` as PassphraseGeneratorKey;
}

export function crackUnitToI18nKey(
  estimate: CrackTimeEstimate,
): PassphraseGeneratorKey {
  return `crack.${estimate.unit}` as PassphraseGeneratorKey;
}
