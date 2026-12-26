/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-01 Text Statistics & Case Converter.
 * All error and status templates are self-contained and never embed raw user input.
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type {
  TextCaseMode,
  TextToolErrorCode,
} from "../../utils/textTool/index.ts";

export const en = {
  toolLabel: "Text Statistics & Case Converter",

  // Toolbar
  modeSelectLabel: "Conversion Mode",
  groupBasic: "Basic Case",
  groupNaming: "Naming Style",
  actionConvert: "Convert",
  actionLoadSample: "Load Example",
  actionClear: "Clear",

  // Case mode labels
  "mode.upper": "UPPERCASE",
  "mode.lower": "lowercase",
  "mode.title": "Title Case",
  "mode.sentence": "Sentence case",
  "mode.toggle": "tOGGLE cASE",
  "mode.camel": "camelCase",
  "mode.pascal": "PascalCase",
  "mode.snake": "snake_case",
  "mode.screaming-snake": "SCREAMING_SNAKE_CASE",
  "mode.kebab": "kebab-case",

  // Real-time stats strip
  statsBarLabel: "Real-time text statistics",
  statChars: "Characters",
  statCharsSub: "{{noSpace}} no-space",
  statGraphemesHint: "Visual graphemes: {{count}}",
  statBytes: "UTF-8 Bytes",
  statBytesSub: "{{formatted}}",
  statWords: "Words / CJK",
  statWordsSub: "{{cjk}} CJK · {{en}} EN",
  statLines: "Lines",
  statLinesSub: "{{nonEmpty}} non-empty",
  statParagraphs: "Paragraphs",
  statReadingTime: "Est. {{duration}}",
  statReadingZero: "0s read",

  // Panes
  inputTitle: "Original Input",
  inputPlaceholder:
    "Paste or type text here for live statistics, choose a case/naming mode, and click Convert…",
  outputTitle: "Converted Result (Read-only)",
  outputPlaceholderEmpty:
    "Converted output appears here. Original input is never overwritten automatically.",
  actionWordWrap: "Wrap",
  actionWordWrapTooltip: "Toggle soft wrapping (display only)",
  actionApplyToInput: "Apply to Input",
  actionApplyToInputTitle: "Replace left input with the current valid result",
  actionCopyResult: "Copy Result",
  actionDownloadTxt: "Download .txt",

  // Footer metrics
  metricsInputFooter: "{{chars}} chars · {{bytes}} · Ctrl+Enter to convert",
  metricsOutputFooter: "{{chars}} chars · {{bytes}} ({{delta}})",
  metricsIdle: "—",

  // Status banner
  statusProcessing: "Processing locally in browser memory…",
  statusConverted: "Converted to {{mode}}",
  statusFailedTitle: "Operation Stopped",
  positionBadge: "Pos {{position}}",

  // Toasts
  toastCopied: "Copied result to clipboard",
  toastCopyFailed: "Copy failed. You can select and copy the text manually.",
  toastDownloaded: "Downloaded {{filename}}",
  toastDownloadFailed: "Download failed. Please try again.",
  toastSampleLoaded: "Sample loaded. Click Convert to run.",
  toastAppliedToInput:
    "Result applied to input. Choose a mode and click Convert.",
  toastCleared: "Cleared input, result, and reset mode to UPPERCASE.",

  // Errors (never embed user input)
  "err.CAPABILITY_UNAVAILABLE":
    "Required browser API (TextEncoder) is unavailable. Operation stopped without using any external service.",
  "err.INVALID_OPTIONS": "Invalid conversion mode or configuration options.",
  "err.EMPTY_INPUT": "Input is empty. Provide text before running conversion.",
  "err.INPUT_TOO_LARGE":
    "Input exceeds the maximum allowed size ({{maxSize}}). Reduce input size and try again.",
  "err.INVALID_RAW_SURROGATE":
    "Input contains an unpaired UTF-16 surrogate code unit. Fix the invalid character before processing.",
};

export const zh: typeof en = {
  toolLabel: "文本统计与大小写转换",

  // Toolbar
  modeSelectLabel: "转换模式",
  groupBasic: "基础大小写",
  groupNaming: "开发者命名风格",
  actionConvert: "执行转换",
  actionLoadSample: "加载示例",
  actionClear: "清空",

  // Case mode labels
  "mode.upper": "全大写 (UPPERCASE)",
  "mode.lower": "全小写 (lowercase)",
  "mode.title": "单词首字母大写 (Title Case)",
  "mode.sentence": "句首大写 (Sentence case)",
  "mode.toggle": "大小写反转 (tOGGLE cASE)",
  "mode.camel": "小驼峰 (camelCase)",
  "mode.pascal": "大驼峰 (PascalCase)",
  "mode.snake": "蛇形小写 (snake_case)",
  "mode.screaming-snake": "常量蛇形 (SCREAMING_SNAKE_CASE)",
  "mode.kebab": "短横线 (kebab-case)",

  // Real-time stats strip
  statsBarLabel: "实时文本统计指标",
  statChars: "字符数",
  statCharsSub: "不含空白 {{noSpace}}",
  statGraphemesHint: "视觉字素簇：{{count}}",
  statBytes: "UTF-8 字节",
  statBytesSub: "{{formatted}}",
  statWords: "综合字词数",
  statWordsSub: "CJK {{cjk}} · 英文 {{en}}",
  statLines: "行数",
  statLinesSub: "非空 {{nonEmpty}} 行",
  statParagraphs: "段落数",
  statReadingTime: "约 {{duration}} 阅读",
  statReadingZero: "约 0 秒阅读",

  // Panes
  inputTitle: "原始输入",
  inputPlaceholder:
    "在此输入或粘贴文本即可实时查看多维统计；选择转换模式后点击「执行转换」…",
  outputTitle: "转换结果（只读）",
  outputPlaceholderEmpty: "转换结果将在此独立展示，绝不自动覆盖左侧原始输入。",
  actionWordWrap: "自动换行",
  actionWordWrapTooltip: "切换视图软换行（不影响复制与下载内容）",
  actionApplyToInput: "回填至输入区",
  actionApplyToInputTitle: "将当前有效转换结果填入左侧输入区",
  actionCopyResult: "复制结果",
  actionDownloadTxt: "下载 .txt",

  // Footer metrics
  metricsInputFooter: "{{chars}} 字符 · {{bytes}} · Ctrl+Enter 快捷转换",
  metricsOutputFooter: "{{chars}} 字符 · {{bytes}} ({{delta}})",
  metricsIdle: "—",

  // Status banner
  statusProcessing: "正在浏览器本地内存中处理…",
  statusConverted: "已转换为 {{mode}}",
  statusFailedTitle: "操作已中止",
  positionBadge: "位置 {{position}}",

  // Toasts
  toastCopied: "已复制转换结果到剪贴板",
  toastCopyFailed: "复制失败，请手动选中文本复制。",
  toastDownloaded: "已下载 {{filename}}",
  toastDownloadFailed: "下载失败，请重试。",
  toastSampleLoaded: "已加载示例，请点击「执行转换」查看效果。",
  toastAppliedToInput: "已回填至左侧输入区，可继续切换模式转换。",
  toastCleared: "已清空输入、结果与错误状态，并重置为默认全大写模式。",

  // Errors (never embed user input)
  "err.CAPABILITY_UNAVAILABLE":
    "当前运行环境缺少必需的本地能力（TextEncoder），已停止操作，不会转用在线服务。",
  "err.INVALID_OPTIONS": "转换模式或配置参数无效。",
  "err.EMPTY_INPUT": "输入为空，请先输入文本后再执行转换。",
  "err.INPUT_TOO_LARGE":
    "输入超出大小上限（{{maxSize}}），请缩减输入内容后重试。",
  "err.INVALID_RAW_SURROGATE":
    "输入包含未配对的 UTF-16 代理项，已拒绝处理，请修正原输入后重试。",
};

i18n.addResourceBundle("en", "textStatisticsTool", en);
i18n.addResourceBundle("zh-CN", "textStatisticsTool", zh);

export type TextStatisticsToolKey = keyof typeof en;

export function errorCodeToI18nKey(
  code: TextToolErrorCode,
): TextStatisticsToolKey {
  return `err.${code}` as TextStatisticsToolKey;
}

export function modeToI18nKey(mode: TextCaseMode): TextStatisticsToolKey {
  return `mode.${mode}` as TextStatisticsToolKey;
}

export function useTextStatisticsTranslation() {
  const { i18n: instance } = useTranslation();
  const isZh = instance.resolvedLanguage === "zh-CN";
  return {
    isZh,
    t: (key: TextStatisticsToolKey, options?: Record<string, unknown>) =>
      String(
        instance.t(key, {
          ns: "textStatisticsTool",
          defaultValue: en[key],
          ...options,
        }),
      ),
  };
}
