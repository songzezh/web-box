/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-53 Lorem Ipsum Generator (FEAT-T-53).
 * Error templates never echo raw user input.
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type { LoremErrorCode } from "../../utils/loremIpsum/index.ts";

export const en = {
  toolLabel: "Lorem Ipsum Generator",

  // Units
  unitGroupAria: "Generation unit",
  unitParagraphs: "Paragraphs",
  unitSentences: "Sentences",
  unitWords: "Words",

  // Count
  countLabel: "Count",
  countAria: "Number of units to generate ({{min}} to {{max}})",
  presetCountAria: "Quick count {{count}}",

  // Languages
  languageGroupAria: "Placeholder language",
  langLatin: "Latin",
  langZh: "Chinese",
  langEn: "English",

  // Output formats
  formatGroupAria: "Output format",
  formatPlain: "Plain",
  formatHtml: "HTML <p>",
  formatMarkdown: "Markdown",

  // Secondary options
  startWithLoremLabel: 'Start with "Lorem ipsum..."',
  startWithClassicLabel: "Start with classic opening",
  sentenceLengthLabel: "Sentence",
  paragraphLengthLabel: "Paragraph",
  lengthShort: "Short",
  lengthMedium: "Medium",
  lengthLong: "Long",
  seedLabel: "Seed",
  seedPlaceholder: "Default classic",
  seedAria: "Optional deterministic seed",
  seedClearTitle: "Reset to default seed",

  // Actions
  actionRegenerate: "Shuffle",
  actionRegenerateTitle: "Generate a fresh variation (Ctrl/Cmd + Enter)",
  actionCopy: "Copy",
  actionCopied: "Copied",
  actionExport: "Export",
  actionClear: "Clear",
  actionWrapOn: "Wrap: On",
  actionWrapOff: "Wrap: Off",

  // Output header & stats
  outputTitle: "Generated Placeholder Text",
  statParagraphs: "{{count}} P",
  statSentences: "{{count}} S",
  statWords: "{{count}} W",
  statChars: "{{count}} chars",
  emptyStateTitle: "Output cleared",
  emptyStateHint: "Adjust parameters or click Shuffle to generate placeholder text.",

  // Toasts
  toastCopied: "Placeholder text copied to clipboard",
  toastCopyFailed: "Clipboard copy failed — please select and copy manually",
  toastExported: "Exported {{filename}}",
  toastExportFailed: "File download failed — please retry or copy manually",
  toastCleared: "Output cleared",

  // Footer
  localNotice:
    "100% local self-hosted static corpora · Zero network requests · Zero browser storage persistence · Placeholder text only",

  // Error messages (safe, never echo raw input)
  "err.INVALID_REQUEST": "Invalid generation request.",
  "err.UNKNOWN_OPTION": "Unsupported option field detected.",
  "err.INVALID_UNIT": "Please choose paragraphs, sentences, or words.",
  "err.INVALID_COUNT": "Count must be a positive integer.",
  "err.COUNT_OUT_OF_RANGE": "Count must be an integer between {{min}} and {{max}}.",
  "err.INVALID_LANGUAGE": "Selected placeholder language is not supported.",
  "err.INVALID_FORMAT": "Selected output format is not supported.",
  "err.INVALID_LENGTH_PRESET": "Invalid length preset selected.",
  "err.INVALID_START_WITH_LOREM": "Invalid opening option value.",
  "err.INVALID_SEED": "Seed must be a text string.",
  "err.SEED_TOO_LONG": "Seed cannot exceed {{limit}} characters.",
  "err.CORPUS_UNAVAILABLE": "Local placeholder corpus is unavailable.",
} as const;

export const zh: Record<keyof typeof en, string> = {
  toolLabel: "Lorem Ipsum 生成",

  // Units
  unitGroupAria: "生成单位",
  unitParagraphs: "段落",
  unitSentences: "句子",
  unitWords: "单词",

  // Count
  countLabel: "数量",
  countAria: "生成数量（{{min}} 至 {{max}}）",
  presetCountAria: "快捷数量 {{count}}",

  // Languages
  languageGroupAria: "占位语料语言",
  langLatin: "拉丁文",
  langZh: "中文",
  langEn: "英文",

  // Output formats
  formatGroupAria: "输出格式",
  formatPlain: "纯文本",
  formatHtml: "HTML <p>",
  formatMarkdown: "Markdown",

  // Secondary options
  startWithLoremLabel: '以 "Lorem ipsum..." 开头',
  startWithClassicLabel: "以经典开篇句开头",
  sentenceLengthLabel: "句长",
  paragraphLengthLabel: "段长",
  lengthShort: "短",
  lengthMedium: "中",
  lengthLong: "长",
  seedLabel: "种子",
  seedPlaceholder: "默认经典",
  seedAria: "可选确定性 Seed 种子",
  seedClearTitle: "恢复默认经典种子",

  // Actions
  actionRegenerate: "换一批",
  actionRegenerateTitle: "生成新一版占位文本（Ctrl/Cmd + Enter）",
  actionCopy: "复制",
  actionCopied: "已复制",
  actionExport: "导出",
  actionClear: "清空",
  actionWrapOn: "自动换行：开",
  actionWrapOff: "自动换行：关",

  // Output header & stats
  outputTitle: "生成的占位文本",
  statParagraphs: "{{count}} 段",
  statSentences: "{{count}} 句",
  statWords: "{{count}} 词",
  statChars: "{{count}} 字符",
  emptyStateTitle: "输出已清空",
  emptyStateHint: "调整参数或点击「换一批」即可重新生成占位文本。",

  // Toasts
  toastCopied: "占位文本已复制到剪贴板",
  toastCopyFailed: "复制失败，请手动选中文本复制",
  toastExported: "已导出 {{filename}}",
  toastExportFailed: "导出失败，请重试或手动复制",
  toastCleared: "已清空输出",

  // Footer
  localNotice:
    "100% 浏览器本地自托管静态语料 · 零网络请求 · 零本地存储持久化 · 仅生成排版占位文本",

  // Error messages
  "err.INVALID_REQUEST": "生成请求参数格式非法。",
  "err.UNKNOWN_OPTION": "包含未受支持的配置项。",
  "err.INVALID_UNIT": "生成单位仅支持段落、句子或单词。",
  "err.INVALID_COUNT": "数量必须为正整数。",
  "err.COUNT_OUT_OF_RANGE": "数量必须为 {{min}} 至 {{max}} 之间的整数。",
  "err.INVALID_LANGUAGE": "所选占位语料语言不受支持。",
  "err.INVALID_FORMAT": "所选输出格式不受支持。",
  "err.INVALID_LENGTH_PRESET": "长度预设选项非法。",
  "err.INVALID_START_WITH_LOREM": "开篇选项值非法。",
  "err.INVALID_SEED": "Seed 种子必须为文本字符串。",
  "err.SEED_TOO_LONG": "Seed 种子长度不能超过 {{limit}} 个字符。",
  "err.CORPUS_UNAVAILABLE": "本地自托管语料不可用。",
};

i18n.addResourceBundle("en", "loremIpsum", en);
i18n.addResourceBundle("zh-CN", "loremIpsum", zh);

export type LoremIpsumKey = keyof typeof en;

export function errorCodeToI18nKey(code: LoremErrorCode): LoremIpsumKey {
  return `err.${code}` as LoremIpsumKey;
}

export function useLoremIpsumTranslation() {
  const { i18n: instance } = useTranslation();
  const isZh = instance.resolvedLanguage === "zh-CN";
  return {
    isZh,
    t: (key: LoremIpsumKey, options?: Record<string, unknown>) =>
      String(
        instance.t(key, {
          ns: "loremIpsum",
          defaultValue: en[key],
          ...options,
        }),
      ),
  };
}
