/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-33 Base / Radix Converter.
 * Error messages strictly exclude raw user input to prevent sensitive data leakage.
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type { BaseConverterErrorCode } from "../../utils/baseConverter/index.ts";

export const en = {
  toolLabel: "Base / Radix Converter",

  // Toolbar controls
  caseUpper: "A-Z",
  caseUpperTitle: "Uppercase letters (A–Z)",
  caseLower: "a-z",
  caseLowerTitle: "Lowercase letters (a–z)",
  optionPrefix: "Prefix (0x/0b)",
  optionPrefixHint:
    "Show 0b / 0o / 0x prefix on binary, octal, and hex outputs",
  optionGrouping: "Grouping",
  optionGroupingHint:
    "Group digits for readability (Copy still copies clean ungrouped value)",
  actionLoadSample: "Load Example",
  actionClear: "Clear",
  actionCopy: "Copy",
  actionCopyCleanTitle: "Copy clean value (without grouping separators)",
  actionCopyGrouped: "Grouped",
  actionCopyGroupedTitle: "Copy formatted value with grouping separators",

  // Source input section
  sourceTitle: "Source Input",
  sourceRadixLabel: "From Base",
  customRadixPlaceholder: "2–36",
  customRadixAria: "Custom source radix (2 to 36)",
  customTargetRadixAria: "Custom target radix (2 to 36)",
  inputPlaceholder:
    "Enter an integer in Base {{radix}} (supports +/- sign, matching 0b/0o/0x prefix, _ and space grouping)…",
  inputLengthBadge: "{{current}} / {{max}} chars",

  // Status & feedback
  statusIdle:
    "Pure local BigInt engine (Bases 2–36). Enter an integer above or edit any base card below for live lossless sync.",
  statusValid: "Valid Base {{radix}} integer",
  statusValidGroupingNote: "Copy outputs clean ungrouped value",
  statusErrorTitle: "Invalid Input",
  bitWidthBadge: "{{bits}} bits · {{bytes}} B",
  positionBadge: "Pos {{position}}",
  sourceActiveBadge: "Editing",

  // Base cards
  baseBinName: "Binary",
  baseBinShort: "BIN",
  baseOctName: "Octal",
  baseOctShort: "OCT",
  baseDecName: "Decimal",
  baseDecShort: "DEC",
  baseHexName: "Hexadecimal",
  baseHexShort: "HEX",
  baseCustomName: "Custom Base",
  baseCustomShort: "BASE",
  cardPlaceholder: "Enter or view Base {{radix}} value…",
  digitCount: "{{count}} digits",

  // Toasts
  toastCopied: "Copied to clipboard",
  toastCopiedClean: "Copied clean ungrouped value",
  toastCopiedGrouped: "Copied grouped value",
  toastCopyFailed: "Copy failed. You can select and copy the value manually.",
  toastSampleLoaded: "128-bit BigInt hex example loaded.",
  toastCleared: "Cleared input, outputs, and reset options to defaults.",

  // Errors (never embed raw user input)
  "err.CAPABILITY_UNAVAILABLE":
    "Browser BigInt capability is unavailable. Conversion stopped to avoid floating-point precision loss.",
  "err.EMPTY_INPUT": "Input is empty.",
  "err.INPUT_TOO_LARGE":
    "Input exceeds the maximum allowed length ({{max}} characters). Reduce input length and try again.",
  "err.INVALID_RADIX": "Radix must be an integer between 2 and 36.",
  "err.MULTILINE_NOT_SUPPORTED":
    "Line breaks are not supported. Enter a single integer at a time.",
  "err.DECIMAL_NOT_SUPPORTED":
    "Fractional/decimal points are not supported. Enter a signed or unsigned integer.",
  "err.PREFIX_MISMATCH":
    "Radix prefix (0b / 0o / 0x) does not match the selected Base {{radix}}.",
  "err.MISSING_DIGITS":
    "No digits found after sign or prefix. Enter at least one valid digit.",
  "err.INVALID_CHARACTER":
    "Contains a character outside Base {{radix}} (allowed: 0–9 and A–Z within base range, plus optional _ or spaces).",
  "err.RUNTIME_ERROR":
    "Conversion failed due to local runtime or memory constraints. Try a smaller integer.",
} as const;

export const zhCN: Record<keyof typeof en, string> = {
  toolLabel: "进制转换",

  // Toolbar controls
  caseUpper: "大写 A-Z",
  caseUpperTitle: "输出大写字母（A–Z）",
  caseLower: "小写 a-z",
  caseLowerTitle: "输出小写字母（a–z）",
  optionPrefix: "显示前缀 (0x/0b)",
  optionPrefixHint: "在二/八/十六进制结果前附加 0b / 0o / 0x 前缀",
  optionGrouping: "分组显示",
  optionGroupingHint:
    "按位分组便于阅读（点击「复制」默认复制不含分组符的纯净值）",
  actionLoadSample: "加载示例",
  actionClear: "清空",
  actionCopy: "复制",
  actionCopyCleanTitle: "复制纯净值（不含分组空格或逗号）",
  actionCopyGrouped: "含分组",
  actionCopyGroupedTitle: "复制带分组分隔符的展示值",

  // Source input section
  sourceTitle: "源数值输入",
  sourceRadixLabel: "源进制",
  customRadixPlaceholder: "2–36",
  customRadixAria: "自定义源进制（2 到 36）",
  customTargetRadixAria: "自定义目标进制（2 到 36）",
  inputPlaceholder:
    "输入 {{radix}} 进制整数（支持 +/- 符号、匹配进制的 0b/0o/0x 前缀、_ 与空格分组）…",
  inputLengthBadge: "{{current}} / {{max}} 字符",

  // Status & feedback
  statusIdle:
    "纯本地 BigInt 无损引擎（支持 2–36 进制）。在上方输入整数，或直接编辑下方任意进制卡片即可实时联动。",
  statusValid: "有效 {{radix}} 进制整数",
  statusValidGroupingNote: "点击「复制」将复制纯净值",
  statusErrorTitle: "输入无效",
  bitWidthBadge: "{{bits}} bits · {{bytes}} B",
  positionBadge: "第 {{position}} 位",
  sourceActiveBadge: "当前编辑",

  // Base cards
  baseBinName: "二进制",
  baseBinShort: "BIN",
  baseOctName: "八进制",
  baseOctShort: "OCT",
  baseDecName: "十进制",
  baseDecShort: "DEC",
  baseHexName: "十六进制",
  baseHexShort: "HEX",
  baseCustomName: "自定义进制",
  baseCustomShort: "BASE",
  cardPlaceholder: "输入或查看 {{radix}} 进制结果…",
  digitCount: "{{count}} 位",

  // Toasts
  toastCopied: "已复制到剪贴板",
  toastCopiedClean: "已复制纯净值（无分组符）",
  toastCopiedGrouped: "已复制带分组展示值",
  toastCopyFailed: "复制失败，请手动选中数值进行复制。",
  toastSampleLoaded: "已加载 128 位 BigInt 十六进制示例。",
  toastCleared: "已清空输入与结果，并恢复默认配置。",

  // Errors (never embed raw user input)
  "err.CAPABILITY_UNAVAILABLE":
    "当前浏览器不支持原生 BigInt，已停止转换以避免浮点精度丢失。",
  "err.EMPTY_INPUT": "输入为空。",
  "err.INPUT_TOO_LARGE":
    "输入长度超过允许上限（{{max}} 字符），请缩短输入后重试。",
  "err.INVALID_RADIX": "进制必须为 2 到 36 之间的整数。",
  "err.MULTILINE_NOT_SUPPORTED": "暂不支持多行换行输入，每次请转换单个整数。",
  "err.DECIMAL_NOT_SUPPORTED": "暂不支持小数点，请输入有符号或无符号整数。",
  "err.PREFIX_MISMATCH":
    "进制前缀（0b / 0o / 0x）与当前所选 {{radix}} 进制不匹配。",
  "err.MISSING_DIGITS": "符号或前缀后缺少有效数字，请输入至少一位合法数字。",
  "err.INVALID_CHARACTER":
    "包含超出 {{radix}} 进制允许范围的非法字符（仅允许该进制内的 0–9/A–Z 及可选 _ 或空格分组）。",
  "err.RUNTIME_ERROR": "本地转换因运行时或内存限制失败，请减小输入规模后重试。",
};

const NAMESPACE = "baseConverter";
let registered = false;

export function ensureBaseConverterI18n(): void {
  if (registered) return;
  if (!i18n.hasResourceBundle("en", NAMESPACE)) {
    i18n.addResourceBundle("en", NAMESPACE, en, true, true);
  }
  if (!i18n.hasResourceBundle("zh-CN", NAMESPACE)) {
    i18n.addResourceBundle("zh-CN", NAMESPACE, zhCN, true, true);
  }
  registered = true;
}

export function errorCodeToI18nKey(
  code: BaseConverterErrorCode,
): `err.${BaseConverterErrorCode}` {
  return `err.${code}`;
}

export function useBaseConverterTranslation() {
  ensureBaseConverterI18n();
  return useTranslation(NAMESPACE);
}
