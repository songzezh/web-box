/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-23 Naming Format Converter.
 * All error and status templates are self-contained and never embed raw user input.
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type { NamingConverterErrorCode } from "../../utils/namingConverter/index.ts";

export const en = {
  toolLabel: "Naming Format Converter",

  // Toolbar
  modeGroupLabel: "View Mode",
  modeAll: "All Formats",
  modeBatch: "Batch",
  targetFormatLabel: "Target",
  optionSplitDigits: "Split Digits",
  optionSplitDigitsTitle:
    "When on, splits letter/digit boundaries (v2Api -> v + 2 + Api). When off, keeps digits attached (v2 + Api).",
  actionLoadSample: "Load Example",
  actionClear: "Clear",

  // Panes
  inputTitle: "Identifier Input",
  inputPlaceholder:
    "Enter one or more identifiers (one per line), e.g. user_profile_v2, XMLHttpRequest, hello-world…",
  allFormatsTitle: "All Naming Formats ({{count}})",
  batchOutputTitle: "Batch Result (Read-only)",
  batchOutputPlaceholder:
    "Converted batch identifiers appear here. Original input is never overwritten automatically.",
  actionWordWrap: "Wrap",
  actionWordWrapTooltip: "Toggle soft wrapping (display only)",
  actionApplyToInput: "Apply to Input",
  actionApplyToInputTitle: "Replace left input with the current batch result",
  actionCopy: "Copy",
  actionCopied: "Copied",
  actionCopyResult: "Copy Result",
  actionDownloadTxt: "Download .txt",

  // Empty & Metrics
  emptyStateTitle: "Ready to convert",
  emptyStateHint:
    "Type or paste identifiers on the left (or click Load Example) to preview all 13 naming styles live.",
  whitespaceOnlyHint:
    "Input contains only whitespace. Enter at least one identifier to convert.",
  inputLineBadge: "{{lines}} lines · {{nonEmpty}} active",
  inputLineSingle: "1 line",
  inputLineEmpty: "0 lines",
  metricsInputFooter: "{{bytes}} · Local in-memory only",
  metricsTokensPreview: "Tokens: {{tokens}}",
  metricsBatchFooter: "{{lines}} lines · {{bytes}}",
  metricsIdle: "—",

  // Status / Error Banner
  statusFailedTitle: "Conversion Stopped",
  positionBadge: "Pos {{position}}",

  // Toasts
  toastCopiedFormat: "Copied {{format}} to clipboard",
  toastCopiedBatch: "Copied batch result to clipboard",
  toastCopyFailed: "Copy failed. You can select and copy the text manually.",
  toastDownloaded: "Downloaded {{filename}}",
  toastDownloadFailed: "Download failed. Please try again.",
  toastSampleLoaded: "Sample identifiers loaded.",
  toastAppliedToInput: "Batch result applied to input.",
  toastCleared: "Cleared input and reset options.",

  // Errors (never embed user input)
  "err.CAPABILITY_UNAVAILABLE":
    "Required browser API (TextEncoder) is unavailable. Operation stopped without using any external service.",
  "err.INVALID_OPTIONS": "Invalid target format or configuration options.",
  "err.EMPTY_INPUT":
    "Input is empty or contains only whitespace. Enter an identifier to convert.",
  "err.INPUT_TOO_LARGE":
    "Input exceeds the maximum allowed size ({{maxSize}}). Reduce input size and try again.",
  "err.TOO_MANY_LINES":
    "Input exceeds the maximum allowed line count ({{maxLines}} lines). Reduce lines and try again.",
  "err.INVALID_RAW_SURROGATE":
    "Input contains an unpaired UTF-16 surrogate code unit. Fix the invalid character before converting.",
};

export const zh: typeof en = {
  toolLabel: "命名格式转换",

  // Toolbar
  modeGroupLabel: "视图模式",
  modeAll: "全格式对照",
  modeBatch: "批量转换",
  targetFormatLabel: "目标格式",
  optionSplitDigits: "数字独立分词",
  optionSplitDigitsTitle:
    "开启后按字母与数字边界切分（v2Api -> v + 2 + Api）；关闭则默认保留数字紧贴（v2 + Api）。",
  actionLoadSample: "加载示例",
  actionClear: "清空",

  // Panes
  inputTitle: "标识符输入",
  inputPlaceholder:
    "在此输入单个或多个标识符（每行一个），例如 user_profile_v2、XMLHttpRequest、hello-world…",
  allFormatsTitle: "全格式实时对照（{{count}} 种）",
  batchOutputTitle: "批量转换结果（只读）",
  batchOutputPlaceholder:
    "批量转换结果将在此独立展示，绝不自动覆盖左侧原始输入。",
  actionWordWrap: "自动换行",
  actionWordWrapTooltip: "切换视图软换行（不影响复制与下载内容）",
  actionApplyToInput: "回填至输入区",
  actionApplyToInputTitle: "将当前批量转换结果填入左侧输入区",
  actionCopy: "复制",
  actionCopied: "已复制",
  actionCopyResult: "复制结果",
  actionDownloadTxt: "下载 .txt",

  // Empty & Metrics
  emptyStateTitle: "等待输入标识符",
  emptyStateHint:
    "在左侧输入或粘贴单行/多行标识符（或点击「加载示例」），即可实时预览全部 13 种编程命名格式。",
  whitespaceOnlyHint: "当前输入仅包含空白字符，请输入有效标识符后再转换。",
  inputLineBadge: "共 {{lines}} 行 · 有效 {{nonEmpty}} 行",
  inputLineSingle: "1 行",
  inputLineEmpty: "0 行",
  metricsInputFooter: "{{bytes}} · 纯本地内存执行",
  metricsTokensPreview: "分词预览：{{tokens}}",
  metricsBatchFooter: "共 {{lines}} 行 · {{bytes}}",
  metricsIdle: "—",

  // Status / Error Banner
  statusFailedTitle: "转换已中止",
  positionBadge: "位置 {{position}}",

  // Toasts
  toastCopiedFormat: "已复制 {{format}} 结果到剪贴板",
  toastCopiedBatch: "已复制批量转换结果到剪贴板",
  toastCopyFailed: "复制失败，请手动选中文本复制。",
  toastDownloaded: "已下载 {{filename}}",
  toastDownloadFailed: "下载失败，请重试。",
  toastSampleLoaded: "已加载示例标识符。",
  toastAppliedToInput: "已回填至左侧输入区。",
  toastCleared: "已清空输入并恢复默认配置。",

  // Errors (never embed user input)
  "err.CAPABILITY_UNAVAILABLE":
    "当前运行环境缺少必需的本地能力（TextEncoder），已停止操作，不会转用在线服务。",
  "err.INVALID_OPTIONS": "目标命名格式或配置参数无效。",
  "err.EMPTY_INPUT": "输入为空或仅包含空白字符，请输入有效标识符。",
  "err.INPUT_TOO_LARGE":
    "输入超出大小上限（{{maxSize}}），请缩减输入内容后重试。",
  "err.TOO_MANY_LINES":
    "输入行数超出上限（最多 {{maxLines}} 行），请分批缩减后重试。",
  "err.INVALID_RAW_SURROGATE":
    "输入包含未配对的 UTF-16 代理项，已拒绝处理，请修正原输入后重试。",
};

i18n.addResourceBundle("en", "namingConverterTool", en);
i18n.addResourceBundle("zh-CN", "namingConverterTool", zh);

export type NamingConverterToolKey = keyof typeof en;

export function errorCodeToI18nKey(
  code: NamingConverterErrorCode,
): NamingConverterToolKey {
  return `err.${code}` as NamingConverterToolKey;
}

export function useNamingConverterTranslation() {
  const { i18n: instance } = useTranslation();
  const isZh = instance.resolvedLanguage === "zh-CN";
  return {
    isZh,
    t: (key: NamingConverterToolKey, options?: Record<string, unknown>) =>
      String(
        instance.t(key, {
          ns: "namingConverterTool",
          defaultValue: en[key],
          ...options,
        }),
      ),
  };
}
