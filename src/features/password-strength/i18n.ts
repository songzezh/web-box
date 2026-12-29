/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-42 Password Strength
 * Evaluator (FEAT-T-42).
 *
 * Security invariant: Error, warning, and suggestion templates NEVER embed
 * raw user passwords, context words, or matched plaintext fragments.
 */

import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type {
  CrackScenarioId,
  CrackTimeEstimate,
  PasswordStrengthErrorCode,
  PasswordWarningCode,
  PatternKind,
  PatternRisk,
  PolicyCheckId,
  StrengthLevel,
  SuggestionCode,
} from "../../utils/passwordStrength/index.ts";

export const en = {
  toolLabel: "Password Strength Evaluator",

  // Policy modes
  policyGroupAria: "Compliance benchmark mode",
  policyNist: "NIST Modern",
  policyEnterprise: "Enterprise Rules",

  // Toolbar actions
  actionMaskOn: "Mask On",
  actionMaskOff: "Mask",
  actionMaskAria:
    "Toggle privacy mask to hide password plaintext in input and pattern breakdown",
  actionSamples: "Load Sample",
  actionSamplesAria: "Load a harmless pedagogical sample password",
  actionClear: "Clear",

  // Pedagogical samples (never auto-loaded)
  sampleFakeComplexLabel: "Fake-Complex Weak",
  sampleFakeComplexDesc: "L33tspeak dictionary + year (looks complex, actually weak)",
  sampleKeyboardLabel: "Keyboard Walk",
  sampleKeyboardDesc: "QWERTY spatial run + ascending digits",
  samplePassphraseLabel: "Strong Passphrase",
  samplePassphraseDesc: "6-word multi-segment passphrase",
  sampleHighEntropyLabel: "High-Entropy Random",
  sampleHighEntropyDesc: "20-char mixed random password",

  // Left pane
  inputPaneTitle: "Password & Context",
  privacyBadge: "100% Local · Memory Only",
  passwordLabel: "Password to Evaluate",
  passwordPlaceholder: "Type or paste a password to diagnose locally…",
  toggleRevealAria: "Show password plaintext",
  toggleHideAria: "Hide password plaintext",
  statCodePoints: "{{count}} chars",
  statUtf8Bytes: "{{bytes}} B UTF-8",
  statUnique: "{{count}} unique",
  statPool: "|Σ| = {{pool}}",

  // Context words
  contextLabel: "Context Exclusion Words (Optional)",
  contextBadge: "{{count}}/{{max}}",
  contextPlaceholder: "Username, email prefix, site or company name (comma/space separated)…",
  contextHelper:
    "In memory only. Words ≥ 3 chars penalize passwords containing personal or site-specific terms.",

  // Composition & policy
  compositionTitle: "Character Composition",
  compUpper: "A–Z",
  compLower: "a–z",
  compDigit: "0–9",
  compSymbol: "Symbols",
  compNonAscii: "Non-ASCII",
  compSpace: "Spaces",

  policyChecklistTitleNist: "NIST SP 800-63B Baseline",
  policyChecklistTitleEnterprise: "Enterprise Complexity Rules",
  policyBadgePass: "Passed",
  policyBadgeFail: "Needs Work",

  "policy.nist-min-length": "Minimum length ≥ 8 characters (required)",
  "policy.nist-recommended-length": "Recommended length ≥ 12 characters",
  "policy.nist-no-weak-patterns": "No high-risk predictable patterns & effective entropy ≥ 40 bits",
  "policy.nist-no-context-words": "Does not contain user context words",
  "policy.nist-unicode-clean": "No edge whitespace or invisible zero-width characters",
  "policy.enterprise-min-length": "Length ≥ 12 characters",
  "policy.enterprise-uppercase": "Contains uppercase letter (A–Z)",
  "policy.enterprise-lowercase": "Contains lowercase letter (a–z)",
  "policy.enterprise-digit": "Contains digit (0–9)",
  "policy.enterprise-symbol": "Contains ASCII symbol",
  "policy.enterprise-no-weak-patterns": "No high-risk weak patterns or context hits",

  leftPrivacyFooter:
    "100% local offline evaluation · No network requests · No storage · No logging.",

  // Right pane
  reportPaneTitle: "Strength Diagnosis",
  rulesVersionTag: "Candidate Rules v1",
  emptyTitle: "Enter a password to diagnose locally",
  emptyHint:
    "Detects leaked dictionary words, L33tspeak substitutions, keyboard walks, repeats, sequences, dates, and context words using optimal DP partitioning—without ever sending data over the network.",
  emptyCrossToolPrefix: "Need a cryptographically strong credential instead?",
  linkT09: "T-09 Password Generator",
  linkT41: "T-41 Passphrase Generator",

  // Summary card
  effectiveEntropyLabel: "Effective Guessing Entropy",
  naiveEntropyLabel: "Theoretical Pool Entropy",
  bitsUnit: "{{bits}} bits",
  guessesLabel: "Est. Search Space ~10^{{log10}}",
  entropyGapWarning:
    "Predictable patterns detected: effective entropy is {{gap}} bits lower than surface character complexity.",

  // Strength levels
  "strength.very-weak": "Very Weak",
  "strength.weak": "Weak",
  "strength.fair": "Fair",
  "strength.strong": "Strong",
  "strength.very-strong": "Very Strong",

  // Crack time table
  crackTableTitle: "Estimated Crack Time (Avg. G / 2)",
  crackColScenario: "Attack Scenario",
  crackColRate: "Assumed Rate",
  crackColTime: "Est. Time",
  "scenario.online-throttled": "Online (Throttled Login)",
  "scenario.online-unthrottled": "Online (Weak Rate Limit)",
  "scenario.offline-slow-hash": "Offline Slow Hash (Argon2 / bcrypt)",
  "scenario.offline-fast-gpu": "Offline Fast Hash (GPU Cluster)",
  "rate.online-throttled": "100 / hr",
  "rate.online-unthrottled": "10 / s",
  "rate.offline-slow-hash": "10⁴ / s",
  "rate.offline-fast-gpu": "10¹⁰ / s",
  crackDisclaimer:
    "Purely local offline mathematical estimate — does not query external breach databases.",

  // Crack time units
  "crack.instant": "< 1 sec",
  "crack.seconds": "{{value}} sec",
  "crack.minutes": "{{value}} min",
  "crack.hours": "{{value}} hr",
  "crack.days": "{{value}} days",
  "crack.months": "{{value}} mo",
  "crack.years": "{{value}} yr",
  "crack.centuries": "{{value}} centuries",
  "crack.million-years": "{{value}}M yr",
  "crack.billion-years": "{{value}}B yr",
  "crack.exceeds-universe": "> age of universe",

  // Pattern breakdown
  patternSectionTitle: "Weak Pattern Breakdown",
  patternMaskedNote: "Privacy mask active — plaintext fragments are hidden from DOM",
  patternSegmentCount: "{{count}} segments",
  patternPosRange: "#{{start}}–{{end}}",
  patternGuessesShort: "~10^{{log10}}",
  "pattern.dictionary": "Dictionary Word",
  "pattern.context": "Context Word",
  "pattern.spatial": "Keyboard Walk",
  "pattern.repeat": "Repetition",
  "pattern.sequence": "Sequence",
  "pattern.date": "Date / Year",
  "pattern.bruteforce": "Unstructured",
  patternTagL33t: "L33tspeak",
  patternTagReversed: "Reversed",
  patternTagQwerty: "QWERTY",
  patternTagNumpad: "Numpad",
  patternTagTurns: "{{turns}} turns",
  patternTagRepeat: "×{{count}}",
  patternTagAsc: "Ascending",
  patternTagDesc: "Descending",
  "risk.high": "High Risk",
  "risk.medium": "Medium",
  "risk.low": "Low Risk",

  // Suggestions
  suggestionsTitle: "Actionable Recommendations",
  "suggestion.USE_LONGER_PASSWORD":
    "Increase length to at least 12–16 characters (or use a 5–6 word random passphrase).",
  "suggestion.AVOID_COMMON_DICTIONARY":
    "Avoid common dictionary words, leaked passwords, or popular Pinyin phrases.",
  "suggestion.AVOID_LEETSPEAK_SUBSTITUTION":
    "Replacing letters with @, 0, 1, or $ in common words offers almost no defense against modern rule-based cracking.",
  "suggestion.AVOID_CONTEXT_WORDS":
    "Remove personal or site-specific terms (username, email, company, service name) from the password.",
  "suggestion.AVOID_KEYBOARD_WALK":
    "Avoid adjacent keyboard walks (e.g., qwerty, 1qaz2wsx, numpad lines) even when shifted.",
  "suggestion.AVOID_REPETITION":
    "Avoid repeated characters or repeated word/digit blocks; repetition adds negligible entropy.",
  "suggestion.AVOID_SEQUENCE":
    "Avoid predictable alphabetical or numeric sequences (ascending, descending, or stepped).",
  "suggestion.AVOID_DATE_YEAR":
    "Avoid calendar dates or four-digit years (birthdays, anniversaries, current year).",
  "suggestion.ADD_CHARACTER_VARIETY":
    "Mix unrelated random characters across multiple character classes (or switch to a longer random passphrase).",
  "suggestion.REMOVE_EDGE_WHITESPACE":
    "Check leading or trailing spaces — accidental copy-paste spaces often cause login failures.",
  "suggestion.REMOVE_ZERO_WIDTH":
    "Invisible zero-width Unicode characters detected; remove them to prevent unexpected login mismatches.",
  "suggestion.STRONG_KEEP_UNIQUE_2FA":
    "Strong local resistance. Never reuse this password across sites, store it in a password manager, and enable 2FA.",

  // Warnings & status
  loadingDictionaryStatus: "Loading self-hosted weak-pattern dictionary chunk locally…",
  statusErrorTitle: "Evaluation Stopped",
  "warn.BCRYPT_72_BYTE_TRUNCATION":
    "UTF-8 byte length exceeds 72 bytes: some legacy bcrypt implementations silently truncate passwords after 72 bytes.",
  "warn.LEADING_OR_TRAILING_WHITESPACE":
    "Leading or trailing whitespace detected (check for accidental copy-paste spaces).",
  "warn.ZERO_WIDTH_CHARACTERS":
    "Invisible zero-width Unicode characters detected (e.g., U+200B / U+FEFF).",
  "warn.PATTERN_ENTROPY_GAP":
    "Effective entropy is significantly lower than surface complexity due to predictable patterns.",

  // Structured errors (zero plaintext echo)
  "err.INPUT_TOO_LONG":
    "Password exceeds the maximum supported length of {{max}} Unicode characters (current: {{actual}}).",
  "err.INVALID_SURROGATE":
    "Input contains an unpaired UTF-16 surrogate code unit and cannot be evaluated.",
  "err.CONTEXT_TOO_MANY_WORDS":
    "Context exclusion list exceeds the maximum of {{max}} words (current: {{actual}}).",
  "err.CONTEXT_WORD_TOO_LONG":
    "A context word exceeds the maximum length of {{max}} characters.",
  "err.CONTEXT_TOO_LARGE":
    "Context exclusion input exceeds the {{max}}-byte UTF-8 limit.",
  "err.DICTIONARY_LOAD_FAILED":
    "Failed to load the local self-hosted dictionary module. Please retry.",

  toastCleared: "Cleared password, context words, and diagnosis state from memory.",
  toastSampleLoaded: "Loaded harmless pedagogical sample locally.",
} as const;

export const zhCN: Record<keyof typeof en, string> = {
  toolLabel: "密码强度评估",

  // Policy modes
  policyGroupAria: "合规评估基准切换",
  policyNist: "NIST 现代标准",
  policyEnterprise: "传统合规规则",

  // Toolbar actions
  actionMaskOn: "掩码中",
  actionMaskOff: "防窥掩码",
  actionMaskAria: "切换防窥掩码，同时隐藏输入框与右侧弱模式拆解中的密码明文",
  actionSamples: "加载示例",
  actionSamplesAria: "加载无害教学样本密码",
  actionClear: "清空",

  // Pedagogical samples
  sampleFakeComplexLabel: "假复杂弱口令",
  sampleFakeComplexDesc: "词典 L33tspeak + 年份（看似复杂，实则极弱）",
  sampleKeyboardLabel: "键盘连击",
  sampleKeyboardDesc: "QWERTY 空间走位 + 递增数字序列",
  samplePassphraseLabel: "强密码短语",
  samplePassphraseDesc: "6 词随机组合密码短语",
  sampleHighEntropyLabel: "高熵随机密码",
  sampleHighEntropyDesc: "20 位无规律混合随机字符",

  // Left pane
  inputPaneTitle: "待评估密码与关联词",
  privacyBadge: "100% 纯本地 · 仅驻留内存",
  passwordLabel: "待评估密码",
  passwordPlaceholder: "输入或粘贴拟设密码进行纯本地离线体检…",
  toggleRevealAria: "显示密码明文",
  toggleHideAria: "隐藏密码明文",
  statCodePoints: "{{count}} 字符",
  statUtf8Bytes: "{{bytes}} B UTF-8",
  statUnique: "{{count}} 去重",
  statPool: "|Σ| = {{pool}}",

  // Context words
  contextLabel: "关联排除词（可选，纯内存）",
  contextBadge: "{{count}}/{{max}}",
  contextPlaceholder: "如用户名、邮箱前缀、站点或公司名（逗号或空格分隔）…",
  contextHelper:
    "仅驻留内存。自动忽略长度 < 3 的短词；若密码包含关联词将按极高风险惩罚。",

  // Composition & policy
  compositionTitle: "字符构成",
  compUpper: "大写 A–Z",
  compLower: "小写 a–z",
  compDigit: "数字 0–9",
  compSymbol: "符号",
  compNonAscii: "非 ASCII",
  compSpace: "空白",

  policyChecklistTitleNist: "NIST SP 800-63B 现代推荐基线",
  policyChecklistTitleEnterprise: "传统企业复杂度规则",
  policyBadgePass: "达标",
  policyBadgeFail: "未达标",

  "policy.nist-min-length": "最低长度 ≥ 8 字符（必需）",
  "policy.nist-recommended-length": "推荐长度 ≥ 12 字符",
  "policy.nist-no-weak-patterns": "无高危可预测弱模式且有效熵 ≥ 40 bits",
  "policy.nist-no-context-words": "未包含个人或站点关联词",
  "policy.nist-unicode-clean": "无首尾空白与不可见零宽字符",
  "policy.enterprise-min-length": "长度 ≥ 12 字符",
  "policy.enterprise-uppercase": "包含大写字母（A–Z）",
  "policy.enterprise-lowercase": "包含小写字母（a–z）",
  "policy.enterprise-digit": "包含数字（0–9）",
  "policy.enterprise-symbol": "包含 ASCII 特殊符号",
  "policy.enterprise-no-weak-patterns": "无高危弱模式或关联词命中",

  leftPrivacyFooter: "100% 纯本地离线评估 · 不联网 · 不存储 · 不记录日志。",

  // Right pane
  reportPaneTitle: "深度强度诊断",
  rulesVersionTag: "候选规则 v1",
  emptyTitle: "输入密码立即开始纯本地体检",
  emptyHint:
    "通过动态规划最优拆解识别常见词典词、L33tspeak 替换、键盘连击、重复、序列、日期及个人关联词，输出真实有效猜测熵与 4 档离线/在线破解耗时推演，全程零外发。",
  emptyCrossToolPrefix: "需要直接生成高安全凭证？前往：",
  linkT09: "T-09 密码生成器",
  linkT41: "T-41 密码短语生成",

  // Summary card
  effectiveEntropyLabel: "有效猜测熵（主指标）",
  naiveEntropyLabel: "理论字符池熵（参考）",
  bitsUnit: "{{bits}} bits",
  guessesLabel: "预估搜索空间 ~10^{{log10}}",
  entropyGapWarning:
    "检测到可预测模式：实际有效熵比表面字符池熵低 {{gap}} bits，表面复杂度存在虚高幻觉。",

  // Strength levels
  "strength.very-weak": "极弱",
  "strength.weak": "较弱",
  "strength.fair": "中等",
  "strength.strong": "强",
  "strength.very-strong": "极强",

  // Crack time table
  crackTableTitle: "多场景破解耗时推演（平均搜索量 G / 2）",
  crackColScenario: "攻击场景",
  crackColRate: "假设速率",
  crackColTime: "预估耗时",
  "scenario.online-throttled": "在线限速登录",
  "scenario.online-unthrottled": "在线弱限流暴力破解",
  "scenario.offline-slow-hash": "离线慢哈希（Argon2 / bcrypt）",
  "scenario.offline-fast-gpu": "离线快哈希 GPU 集群",
  "rate.online-throttled": "100 次/小时",
  "rate.online-unthrottled": "10 次/秒",
  "rate.offline-slow-hash": "10⁴ 次/秒",
  "rate.offline-fast-gpu": "10¹⁰ 次/秒",
  crackDisclaimer:
    "纯本地离线数学推演，不代表联网泄露库核验结果。",

  // Crack time units
  "crack.instant": "< 1 秒",
  "crack.seconds": "{{value}} 秒",
  "crack.minutes": "{{value}} 分钟",
  "crack.hours": "{{value}} 小时",
  "crack.days": "{{value}} 天",
  "crack.months": "{{value}} 个月",
  "crack.years": "{{value}} 年",
  "crack.centuries": "{{value}} 百年",
  "crack.million-years": "{{value}} 百万年",
  "crack.billion-years": "{{value}} 十亿年",
  "crack.exceeds-universe": "超过宇宙年龄",

  // Pattern breakdown
  patternSectionTitle: "弱模式拆解可视化",
  patternMaskedNote: "防窥掩码已开启 — DOM 中已彻底隐藏密码明文片段",
  patternSegmentCount: "共 {{count}} 段",
  patternPosRange: "第 {{start}}–{{end}} 位",
  patternGuessesShort: "~10^{{log10}}",
  "pattern.dictionary": "词典词",
  "pattern.context": "关联词",
  "pattern.spatial": "键盘路径",
  "pattern.repeat": "重复模式",
  "pattern.sequence": "连续序列",
  "pattern.date": "日期 / 年份",
  "pattern.bruteforce": "随机字符",
  patternTagL33t: "L33tspeak",
  patternTagReversed: "逆序",
  patternTagQwerty: "QWERTY",
  patternTagNumpad: "小键盘",
  patternTagTurns: "{{turns}} 拐弯",
  patternTagRepeat: "重复 ×{{count}}",
  patternTagAsc: "递增",
  patternTagDesc: "递减",
  "risk.high": "高危",
  "risk.medium": "中危",
  "risk.low": "安全段",

  // Suggestions
  suggestionsTitle: "可执行改进建议",
  "suggestion.USE_LONGER_PASSWORD":
    "增加密码长度至 12–16 位以上，或改用 5–6 个随机词组成的密码短语。",
  "suggestion.AVOID_COMMON_DICTIONARY":
    "避免使用常见泄露口令、英文高频词或常见拼音短词作为密码主体。",
  "suggestion.AVOID_LEETSPEAK_SUBSTITUTION":
    "仅用 @、0、1、$ 等符号替换常见单词几乎无法抵御现代字典规则攻击。",
  "suggestion.AVOID_CONTEXT_WORDS":
    "请移除与用户名、邮箱前缀、站点或公司名相关的上下文词汇。",
  "suggestion.AVOID_KEYBOARD_WALK":
    "避免相邻键盘路径（如 qwerty、1qaz2wsx、小键盘连线），即使配合 Shift 上档键也极易被猜出。",
  "suggestion.AVOID_REPETITION":
    "避免单字符连击或词块/数字周期重复，重复结构几乎不提供额外抗破解能力。",
  "suggestion.AVOID_SEQUENCE":
    "避免连续字母表或数字序列（递增、递减或等差步长）。",
  "suggestion.AVOID_DATE_YEAR":
    "避免嵌入生日、纪念日或四位年份（如 19980520、2026）。",
  "suggestion.ADD_CHARACTER_VARIETY":
    "混合多种无规律随机字符类型，或切换为更长的真随机密码短语。",
  "suggestion.REMOVE_EDGE_WHITESPACE":
    "检测到首尾空白字符，请核对是否复制粘贴时误带空格导致登录失败。",
  "suggestion.REMOVE_ZERO_WIDTH":
    "检测到不可见零宽 Unicode 字符，建议删除以免在不同站点出现隐性校验异常。",
  "suggestion.STRONG_KEEP_UNIQUE_2FA":
    "当前抗攻击能力表现优秀。切勿跨站复用同一密码，建议配合密码管理器与双因素认证（2FA）。",

  // Warnings & status
  loadingDictionaryStatus: "正在本地按需加载自托管弱口令词典分片…",
  statusErrorTitle: "评估已中止",
  "warn.BCRYPT_72_BYTE_TRUNCATION":
    "当前 UTF-8 字节数超过 72 字节：部分旧版 bcrypt 实现会在 72 字节处静默截断密码。",
  "warn.LEADING_OR_TRAILING_WHITESPACE":
    "检测到首尾存在空白字符（请确认是否为复制粘贴误带空格）。",
  "warn.ZERO_WIDTH_CHARACTERS":
    "检测到不可见零宽字符（如 U+200B / U+FEFF），可能导致跨端登录不一致。",
  "warn.PATTERN_ENTROPY_GAP":
    "检测到可预测弱模式，实际有效熵显著低于表面字符复杂度。",

  // Structured errors (zero plaintext echo)
  "err.INPUT_TOO_LONG":
    "密码长度超出允许上限 {{max}} 个 Unicode 字符（当前 {{actual}} 字符）。",
  "err.INVALID_SURROGATE":
    "输入包含未配对的 UTF-16 代理项字符，已安全拒绝评估。",
  "err.CONTEXT_TOO_MANY_WORDS":
    "关联排除词数量超出上限 {{max}} 个（当前 {{actual}} 个）。",
  "err.CONTEXT_WORD_TOO_LONG":
    "单个关联排除词长度超出 {{max}} 字符上限。",
  "err.CONTEXT_TOO_LARGE":
    "关联排除词总字节数超出 {{max}} 字节 UTF-8 上限。",
  "err.DICTIONARY_LOAD_FAILED":
    "加载本地自托管弱口令词典分片失败，请重试。",

  toastCleared: "已立即清除内存中的密码、关联词与诊断状态。",
  toastSampleLoaded: "已加载无害教学样本（纯本地内存）。",
};

const NAMESPACE = "passwordStrength";

if (!i18n.hasResourceBundle("en", NAMESPACE)) {
  i18n.addResourceBundle("en", NAMESPACE, en, true, true);
}
if (!i18n.hasResourceBundle("zh-CN", NAMESPACE)) {
  i18n.addResourceBundle("zh-CN", NAMESPACE, zhCN, true, true);
}

export type PasswordStrengthKey = keyof typeof en;

export function usePasswordStrengthTranslation() {
  const { i18n: instance } = useTranslation();
  const isZh = instance.resolvedLanguage === "zh-CN";
  return {
    isZh,
    t: (key: PasswordStrengthKey, options?: Record<string, unknown>) =>
      String(
        instance.t(key, {
          ns: NAMESPACE,
          defaultValue: en[key],
          ...options,
        }),
      ),
  };
}

export function strengthLevelKey(level: StrengthLevel): PasswordStrengthKey {
  return `strength.${level}` as PasswordStrengthKey;
}

export function scenarioLabelKey(id: CrackScenarioId): PasswordStrengthKey {
  return `scenario.${id}` as PasswordStrengthKey;
}

export function scenarioRateKey(id: CrackScenarioId): PasswordStrengthKey {
  return `rate.${id}` as PasswordStrengthKey;
}

export function crackUnitKey(est: CrackTimeEstimate): PasswordStrengthKey {
  return `crack.${est.unit}` as PasswordStrengthKey;
}

export function patternKindKey(kind: PatternKind): PasswordStrengthKey {
  return `pattern.${kind}` as PasswordStrengthKey;
}

export function patternRiskKey(risk: PatternRisk): PasswordStrengthKey {
  return `risk.${risk}` as PasswordStrengthKey;
}

export function policyCheckKey(id: PolicyCheckId): PasswordStrengthKey {
  return `policy.${id}` as PasswordStrengthKey;
}

export function warningCodeKey(code: PasswordWarningCode): PasswordStrengthKey {
  return `warn.${code}` as PasswordStrengthKey;
}

export function suggestionCodeKey(code: SuggestionCode): PasswordStrengthKey {
  return `suggestion.${code}` as PasswordStrengthKey;
}

export function errorCodeKey(
  code: PasswordStrengthErrorCode,
): PasswordStrengthKey {
  return `err.${code}` as PasswordStrengthKey;
}
