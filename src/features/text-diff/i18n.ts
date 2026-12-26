/**
 * @file Bilingual (en / zh-CN) copy for T-13 Text Diff (FEAT-T-13).
 */
import { useTranslation } from "react-i18next";
import type {
  DiffErrorCode,
  DiffInputSide,
} from "../../utils/diffTool/index.ts";

const MESSAGES = {
  en: {
    toolLabel: "Text Diff toolbar",
    viewSplit: "Split",
    viewUnified: "Unified",
    viewGroupLabel: "Diff view mode",
    optIgnoreWhitespace: "Ignore whitespace",
    optIgnoreCase: "Ignore case",
    optIgnoreEmptyLines: "Ignore empty lines",
    optChangesOnly: "Changes only",
    actionSwap: "Swap",
    actionSwapTitle: "Swap Original and Modified text",
    actionLoadSample: "Load Example",
    actionClear: "Clear",
    actionCollapseInputs: "Hide inputs",
    actionExpandInputs: "Show inputs",
    leftTitle: "Original",
    rightTitle: "Modified",
    leftPlaceholder: "Paste or type original text here…",
    rightPlaceholder: "Paste or type modified text here…",
    inputMetrics: "{{lines}} lines · {{bytes}}",
    summaryAdded: "+{{count}} added",
    summaryRemoved: "-{{count}} removed",
    summaryHunks: "{{count}} changes",
    summaryIdentical: "No differences — both texts are identical",
    summaryUpdating: "Updating diff…",
    navPrevHunk: "Prev",
    navNextHunk: "Next",
    navPrevHunkTitle: "Jump to previous change hunk",
    navNextHunkTitle: "Jump to next change hunk",
    navHunkCounter: "{{current}} / {{total}}",
    actionCopyPatch: "Copy Unified Diff",
    actionDownloadPatch: "Download .patch",
    emptyTitle: "Enter text to compare",
    emptyDesc:
      "Paste or type text into Original and Modified above, or click Load Example to inspect a sample diff.",
    identicalTitle: "No differences found",
    identicalDesc: "Both texts match under the current comparison options.",
    collapsedUnchanged: "⋯ {{count}} unchanged lines hidden",
    errorTitle: "Comparison stopped",
    errorEmptyBoth: "Please enter text to compare.",
    errorTooLarge:
      "Input ({{side}}) exceeds the A-013 safety limit ({{maxSize}}). Reduce text size or click Clear.",
    errorTooManyLines:
      "Input ({{side}}) exceeds the A-013 maximum line limit ({{maxLines}} lines). Reduce line count or click Clear.",
    errorSurrogate:
      "Input ({{side}}) contains an unpaired UTF-16 surrogate at code unit {{position}}. Fix the text and retry.",
    errorTooComplex:
      "The difference between the two texts exceeds the safe in-memory edit-distance budget. Compare smaller sections.",
    errorInvalidOptions: "Invalid comparison options.",
    errorCapability: "Required browser TextEncoder capability is unavailable.",
    sideLeft: "Original",
    sideRight: "Modified",
    sideBoth: "Combined",
    toastSampleLoaded: "Example texts loaded",
    toastSwapped: "Swapped Original and Modified",
    toastCleared: "Cleared inputs and reset options",
    toastPatchCopied: "Unified Diff copied to clipboard",
    toastCopyFailed: "Copy failed — clipboard permission unavailable",
    toastPatchDownloaded: "Downloaded {{filename}}",
    toastDownloadFailed: "Download failed",
    diffResultRegion: "Text diff result",
  },
  "zh-CN": {
    toolLabel: "文本 Diff 比较工具栏",
    viewSplit: "并排对比",
    viewUnified: "统一视图",
    viewGroupLabel: "差异视图模式",
    optIgnoreWhitespace: "忽略空白",
    optIgnoreCase: "忽略大小写",
    optIgnoreEmptyLines: "忽略空行",
    optChangesOnly: "仅看差异",
    actionSwap: "交换左右",
    actionSwapTitle: "交换原始文本与修改后文本",
    actionLoadSample: "加载示例",
    actionClear: "清空",
    actionCollapseInputs: "收起输入区",
    actionExpandInputs: "展开输入区",
    leftTitle: "原始文本（Original）",
    rightTitle: "修改后文本（Modified）",
    leftPlaceholder: "在此粘贴或输入原始文本…",
    rightPlaceholder: "在此粘贴或输入修改后文本…",
    inputMetrics: "{{lines}} 行 · {{bytes}}",
    summaryAdded: "+{{count}} 新增",
    summaryRemoved: "-{{count}} 删除",
    summaryHunks: "{{count}} 处变更",
    summaryIdentical: "两段文本完全一致 / 无差异",
    summaryUpdating: "正在计算差异…",
    navPrevHunk: "上一处",
    navNextHunk: "下一处",
    navPrevHunkTitle: "跳转到上一处变更块",
    navNextHunkTitle: "跳转到下一处变更块",
    navHunkCounter: "{{current}} / {{total}}",
    actionCopyPatch: "复制 Unified Diff",
    actionDownloadPatch: "下载 .patch",
    emptyTitle: "请输入需要对比的文本",
    emptyDesc:
      "在上方输入或粘贴「原始文本」与「修改后文本」，或点击「加载示例」快速体验差异对比。",
    identicalTitle: "两段文本完全一致",
    identicalDesc: "在当前比对选项下未检测到任何行级差异。",
    collapsedUnchanged: "⋯ 已折叠 {{count}} 行未变更内容",
    errorTitle: "比对已中止",
    errorEmptyBoth: "请输入需要对比的文本。",
    errorTooLarge:
      "{{side}}文本超出 A-013 安全大小上限（{{maxSize}}），请缩减输入后重试或点击「清空」。",
    errorTooManyLines:
      "{{side}}文本超出 A-013 最大行数上限（{{maxLines}} 行），请分段对比或点击「清空」。",
    errorSurrogate:
      "{{side}}文本在第 {{position}} 个 UTF-16 单元处包含未配对代理项，请修正后重试。",
    errorTooComplex:
      "两段文本差异量超出纯内存安全编辑距离预算，请拆分后分段对比。",
    errorInvalidOptions: "比对选项无效。",
    errorCapability: "当前浏览器缺少必需的 TextEncoder 能力。",
    sideLeft: "原始",
    sideRight: "修改后",
    sideBoth: "双侧合计",
    toastSampleLoaded: "已加载对比示例",
    toastSwapped: "已交换左右文本",
    toastCleared: "已清空输入并重置默认选项",
    toastPatchCopied: "已复制 Unified Diff 补丁",
    toastCopyFailed: "复制失败，剪贴板权限不可用",
    toastPatchDownloaded: "已下载 {{filename}}",
    toastDownloadFailed: "下载失败",
    diffResultRegion: "文本差异对比结果",
  },
} as const;

export type TextDiffMessageKey = keyof (typeof MESSAGES)["en"];

export function errorCodeToI18nKey(code: DiffErrorCode): TextDiffMessageKey {
  switch (code) {
    case "EMPTY_BOTH_INPUTS":
      return "errorEmptyBoth";
    case "INPUT_TOO_LARGE":
      return "errorTooLarge";
    case "TOO_MANY_LINES":
      return "errorTooManyLines";
    case "INVALID_RAW_SURROGATE":
      return "errorSurrogate";
    case "DIFF_TOO_COMPLEX":
      return "errorTooComplex";
    case "CAPABILITY_UNAVAILABLE":
      return "errorCapability";
    default:
      return "errorInvalidOptions";
  }
}

export function sideToI18nKey(side?: DiffInputSide): TextDiffMessageKey {
  if (side === "left") return "sideLeft";
  if (side === "right") return "sideRight";
  return "sideBoth";
}

export function useTextDiffTranslation() {
  const { i18n } = useTranslation();
  const isZh = i18n.resolvedLanguage === "zh-CN";
  const dict = isZh ? MESSAGES["zh-CN"] : MESSAGES.en;

  const t = (
    key: TextDiffMessageKey,
    params?: Record<string, string | number>,
  ): string => {
    let text: string = dict[key];
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        text = text.replaceAll(`{{${k}}}`, String(v));
      }
    }
    return text;
  };

  return { t, isZh };
}
