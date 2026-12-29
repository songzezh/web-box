/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-54 User-Agent Parser (FEAT-T-54).
 * Error templates never echo raw user input.
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type {
  UaErrorCode,
  UaWarningCode,
} from "../../utils/userAgent/index.ts";

export const en = {
  toolLabel: "User-Agent Parser",

  // Modes
  modeGroupAria: "Parsing mode",
  modeSingle: "Single UA",
  modeBatch: "Batch Log",

  // Toolbar actions
  actionUseMyUa: "My Browser UA",
  actionUseMyUaTitle: "Load your current browser's navigator.userAgent locally",
  presetPlaceholder: "Load Preset…",
  presetAria: "Load a sample User-Agent preset",
  presetGroupDesktop: "Desktop Browsers",
  presetGroupMobile: "Mobile & In-App",
  presetGroupBot: "Bots & Crawlers",
  presetGroupCli: "CLI & Clients",
  actionLoadBatchSample: "Sample Log",
  actionCopySummary: "Copy Summary",
  actionCopyJson: "Copy JSON",
  actionCopied: "Copied",
  actionExportJson: "Export JSON",
  actionExportCsv: "Export CSV",
  actionClear: "Clear",

  // Input panel
  inputLabelSingle: "User-Agent String",
  inputPlaceholderSingle:
    "Paste a User-Agent header string here, click \"My Browser UA\", or choose a preset…",
  inputLabelBatch: "User-Agent Lines (one per line, up to {{max}} lines)",
  inputPlaceholderBatch:
    "Paste multiple User-Agent strings (one per line) for batch parsing and CSV/JSON export…",
  byteUsage: "{{bytes}} / {{limit}}",
  lineUsage: "{{count}} / {{limit}} lines",

  // Empty state
  emptyTitle: "Ready to parse a User-Agent",
  emptyHint:
    "Paste a User-Agent string above, click \"My Browser UA\", or pick a sample preset. Empty input never reports a fabricated browser version.",
  emptyBatchTitle: "Ready for batch User-Agent analysis",
  emptyBatchHint:
    "Paste one User-Agent per line or click \"Sample Log\" to parse up to 500 entries locally.",

  // Disclaimer & rules version
  rulesVersionLabel: "Rules",
  inferenceBadge: "Inferred heuristic · Not verified device truth",
  confidenceLabel: "Confidence",
  confidenceHigh: "High",
  confidenceMedium: "Medium",
  confidenceLow: "Low",
  confidenceNone: "None",

  // Cards
  cardBrowser: "Browser",
  cardEngine: "Rendering Engine",
  cardOs: "Operating System",
  cardDevice: "Device",
  cardCpu: "CPU & Hints",
  cardBot: "Bot / Automation",

  // Field labels
  fieldName: "Name",
  fieldVersion: "Version",
  fieldMajor: "Major",
  fieldCategory: "Category",
  fieldPlatform: "Platform",
  fieldType: "Type",
  fieldVendor: "Vendor",
  fieldModel: "Model",
  fieldArch: "Architecture",
  fieldFrozenUa: "UA Reduction",
  fieldIsBot: "Detected",
  fieldBotCategory: "Class",
  valueUnknown: "unknown",
  valueYes: "Yes",
  valueNo: "No",
  valueFrozenYes: "Reduced / Frozen",
  valueFrozenNo: "Standard",

  // Category & device labels
  "cat.browser": "Browser",
  "cat.in-app": "In-App WebView",
  "cat.headless": "Headless",
  "cat.bot": "Bot / Crawler",
  "cat.cli": "CLI / HTTP Lib",
  "cat.unknown": "Unknown",

  "dev.desktop": "Desktop",
  "dev.mobile": "Mobile",
  "dev.tablet": "Tablet",
  "dev.bot": "Bot / Crawler",
  "dev.cli": "CLI / Client",
  "dev.tv": "Smart TV",
  "dev.console": "Game Console",
  "dev.wearable": "Wearable",
  "dev.embedded": "Embedded",
  "dev.unknown": "Unknown",

  // Lower inspector tabs
  tabTokens: "Token Anatomy ({{count}})",
  tabJson: "Structured JSON",
  tokenComment: "Comment",
  tokenNoVersion: "No version",
  warningsTitle: "Inference Notes & Caveats",

  // Batch summary & table
  batchTotal: "Total",
  batchParsed: "Parsed",
  batchBots: "Bots / CLI",
  batchFrozen: "Reduced UA",
  batchErrors: "Errors",
  colLine: "#",
  colBrowser: "Browser",
  colOs: "OS",
  colDevice: "Device",
  colConfidence: "Confidence",
  colRaw: "User-Agent",
  colAction: "Inspect",
  actionInspect: "Inspect",

  // Toasts
  toastLoadedMyUa: "Loaded current browser User-Agent locally",
  toastNoNavigatorUa: "Current browser did not expose navigator.userAgent",
  toastLoadedPreset: "Loaded preset: {{name}}",
  toastLoadedBatchSample: "Loaded sample batch log",
  toastCopiedSummary: "Parsed summary copied to clipboard",
  toastCopiedJson: "Structured JSON copied to clipboard",
  toastCopyFailed: "Clipboard copy failed — please select and copy manually",
  toastExported: "Exported {{filename}}",
  toastExportFailed: "File download failed — please retry or copy manually",
  toastCleared: "Cleared input and output",

  // Footer
  localNotice:
    "100% local self-hosted UA rules · Zero network requests · Zero browser storage persistence · Heuristic inference only",

  // Warning codes (safe, no input echoes)
  "warn.INFERRED_NOT_FACT":
    "User-Agent strings can be spoofed or modified; parsed results are heuristic inferences, not verified device facts.",
  "warn.UA_REDUCTION_FROZEN":
    "Chromium User-Agent Reduction detected (e.g. .0.0.0 version or Android 10; K): exact minor version or device model is intentionally frozen.",
  "warn.WINDOWS_10_11_AMBIGUOUS":
    "Windows NT 10.0 is shared by both Windows 10 and Windows 11 in User-Agent strings; distinguishing them requires Client Hints.",
  "warn.MACOS_VERSION_FROZEN":
    "macOS 10.15.7 is intentionally frozen in modern Safari/Chrome User-Agent strings for privacy and compatibility.",
  "warn.IPADOS_DESKTOP_MASK":
    "iPadOS Safari requests desktop sites by default using a Macintosh User-Agent; a Macintosh Safari UA may actually be an iPad.",
  "warn.BOT_OR_AUTOMATION_DETECTED":
    "Crawler, preview bot, or browser automation signature detected.",
  "warn.CLI_OR_LIBRARY_CLIENT":
    "Command-line tool, API client, or HTTP library signature detected rather than an interactive browser.",
  "warn.UNRECOGNIZED_UA_FORMAT":
    "No known browser, OS, or bot signature matched; fields remain marked unknown.",
  "warn.CONTROL_CHARS_NORMALIZED":
    "Embedded line breaks or tab characters were normalized to single spaces before parsing.",
  "warn.TOKENS_TRUNCATED":
    "Token anatomy list was truncated to the first 64 tokens for display safety.",

  // Error codes (safe, never echo raw input)
  "err.INVALID_REQUEST": "Invalid parse request structure.",
  "err.UNKNOWN_OPTION": "Unsupported option field detected.",
  "err.EMPTY_INPUT": "User-Agent input is empty.",
  "err.INVALID_TYPE": "User-Agent input must be a string.",
  "err.INVALID_UNICODE":
    "Input contains an unpaired UTF-16 surrogate character and was rejected.",
  "err.INPUT_TOO_LARGE":
    "Input exceeds the maximum allowed UTF-8 size limit ({{limit}} bytes).",
  "err.BATCH_LINE_LIMIT":
    "Batch input exceeds the maximum limit of {{limit}} non-empty lines.",
  "err.CANCELLED": "Parsing was cancelled before completion.",
};

export const zh: Record<keyof typeof en, string> = {
  toolLabel: "User-Agent 解析",

  // Modes
  modeGroupAria: "解析模式",
  modeSingle: "单条解析",
  modeBatch: "批量日志",

  // Toolbar actions
  actionUseMyUa: "填入本机 UA",
  actionUseMyUaTitle: "在本地读取当前浏览器的 navigator.userAgent",
  presetPlaceholder: "加载示例 UA…",
  presetAria: "选择一条代表性 User-Agent 示例",
  presetGroupDesktop: "桌面浏览器",
  presetGroupMobile: "移动端 / 应用内",
  presetGroupBot: "爬虫与 Bot",
  presetGroupCli: "命令行与客户端",
  actionLoadBatchSample: "加载示例日志",
  actionCopySummary: "复制摘要",
  actionCopyJson: "复制 JSON",
  actionCopied: "已复制",
  actionExportJson: "导出 JSON",
  actionExportCsv: "导出 CSV",
  actionClear: "清空",

  // Input panel
  inputLabelSingle: "User-Agent 字符串",
  inputPlaceholderSingle:
    "在此粘贴 User-Agent 请求头，或点击「填入本机 UA」/ 选择示例…",
  inputLabelBatch: "批量 User-Agent（每行一条，最多 {{max}} 行）",
  inputPlaceholderBatch:
    "粘贴多行 User-Agent（每行一条）进行本地批量解析并导出 CSV / JSON…",
  byteUsage: "{{bytes}} / {{limit}}",
  lineUsage: "{{count}} / {{limit}} 行",

  // Empty state
  emptyTitle: "等待输入 User-Agent",
  emptyHint:
    "粘贴任意 User-Agent 字符串、点击「填入本机 UA」或选择示例。空输入绝不会伪造浏览器版本。",
  emptyBatchTitle: "等待批量 User-Agent 日志",
  emptyBatchHint:
    "每行粘贴一条 User-Agent，或点击「加载示例日志」，纯本地最多解析 500 条。",

  // Disclaimer & rules version
  rulesVersionLabel: "规则版本",
  inferenceBadge: "启发式推断结果 · 非设备真实凭证",
  confidenceLabel: "置信度",
  confidenceHigh: "高",
  confidenceMedium: "中",
  confidenceLow: "低",
  confidenceNone: "无匹配",

  // Cards
  cardBrowser: "浏览器",
  cardEngine: "渲染内核",
  cardOs: "操作系统",
  cardDevice: "设备信息",
  cardCpu: "CPU 与降熵特征",
  cardBot: "爬虫 / 自动化",

  // Field labels
  fieldName: "名称",
  fieldVersion: "版本",
  fieldMajor: "主版本",
  fieldCategory: "类别",
  fieldPlatform: "平台",
  fieldType: "设备类型",
  fieldVendor: "厂商",
  fieldModel: "型号",
  fieldArch: "CPU 架构",
  fieldFrozenUa: "UA 降熵状态",
  fieldIsBot: "命中识别",
  fieldBotCategory: "分类",
  valueUnknown: "unknown",
  valueYes: "是",
  valueNo: "否",
  valueFrozenYes: "已降熵 / 冻结",
  valueFrozenNo: "常规",

  // Category & device labels
  "cat.browser": "标准浏览器",
  "cat.in-app": "应用内 WebView",
  "cat.headless": "无头浏览器",
  "cat.bot": "爬虫 / Bot",
  "cat.cli": "CLI / HTTP 库",
  "cat.unknown": "未知",

  "dev.desktop": "桌面端",
  "dev.mobile": "手机",
  "dev.tablet": "平板",
  "dev.bot": "爬虫 / Bot",
  "dev.cli": "命令行 / 客户端",
  "dev.tv": "智能电视",
  "dev.console": "游戏主机",
  "dev.wearable": "穿戴设备",
  "dev.embedded": "嵌入式设备",
  "dev.unknown": "未知",

  // Lower inspector tabs
  tabTokens: "词元解剖 ({{count}})",
  tabJson: "结构化 JSON",
  tokenComment: "注释段",
  tokenNoVersion: "无版本号",
  warningsTitle: "推断限制与风险提示",

  // Batch summary & table
  batchTotal: "总条数",
  batchParsed: "已解析",
  batchBots: "爬虫 / CLI",
  batchFrozen: "降熵 UA",
  batchErrors: "错误",
  colLine: "行号",
  colBrowser: "浏览器",
  colOs: "操作系统",
  colDevice: "设备",
  colConfidence: "置信度",
  colRaw: "原始 User-Agent",
  colAction: "查看",
  actionInspect: "详情",

  // Toasts
  toastLoadedMyUa: "已在本地填入当前浏览器 User-Agent",
  toastNoNavigatorUa: "当前浏览器未暴露 navigator.userAgent",
  toastLoadedPreset: "已加载示例：{{name}}",
  toastLoadedBatchSample: "已加载批量示例日志",
  toastCopiedSummary: "已复制解析摘要到剪贴板",
  toastCopiedJson: "已复制结构化 JSON 到剪贴板",
  toastCopyFailed: "复制失败，请手动选中复制",
  toastExported: "已导出 {{filename}}",
  toastExportFailed: "导出失败，请重试或手动复制",
  toastCleared: "已清空输入与结果",

  // Footer
  localNotice:
    "100% 浏览器本地自托管规则库 · 零网络请求 · 零本地存储持久化 · 解析结果仅为启发式推断",

  // Warning codes
  "warn.INFERRED_NOT_FACT":
    "User-Agent 可被任意伪造或篡改，解析结果仅为启发式推断，不代表设备真实属性。",
  "warn.UA_REDUCTION_FROZEN":
    "检测到 Chromium UA 降熵特征（如 .0.0.0 版本号或 Android 10; K），次版本号与具体机型已被浏览器刻意冻结。",
  "warn.WINDOWS_10_11_AMBIGUOUS":
    "Windows 10 与 Windows 11 在 User-Agent 中均报告 Windows NT 10.0，无法仅凭 UA 区分，需依赖 Client Hints。",
  "warn.MACOS_VERSION_FROZEN":
    "现代 Safari 与 Chrome 在 macOS 上将版本号固定冻结为 10_15_7 以保护隐私与兼容旧站点。",
  "warn.IPADOS_DESKTOP_MASK":
    "iPadOS Safari 默认以桌面端 Macintosh 标识请求网页，因此该 UA 实际可能来自 iPad。",
  "warn.BOT_OR_AUTOMATION_DETECTED":
    "检测到搜索引擎爬虫、链接预览机器人或浏览器自动化特征。",
  "warn.CLI_OR_LIBRARY_CLIENT":
    "检测到命令行工具、API 调试客户端或 HTTP 请求库特征，而非交互式浏览器。",
  "warn.UNRECOGNIZED_UA_FORMAT":
    "未命中已知浏览器、操作系统或爬虫规则，未识别字段保持标记为 unknown。",
  "warn.CONTROL_CHARS_NORMALIZED":
    "输入中的换行或制表符已在解析前规范化为单个空格。",
  "warn.TOKENS_TRUNCATED":
    "词元解剖列表已安全截断至前 64 个词元。",

  // Error codes
  "err.INVALID_REQUEST": "解析请求参数结构非法。",
  "err.UNKNOWN_OPTION": "检测到未受支持的选项字段。",
  "err.EMPTY_INPUT": "User-Agent 输入为空。",
  "err.INVALID_TYPE": "User-Agent 输入必须为字符串。",
  "err.INVALID_UNICODE": "输入包含未配对的 UTF-16 代理项字符，已拒绝解析。",
  "err.INPUT_TOO_LARGE": "输入超过允许的 UTF-8 字节上限（{{limit}} 字节）。",
  "err.BATCH_LINE_LIMIT": "批量输入超过最大非空行数上限（{{limit}} 行）。",
  "err.CANCELLED": "解析任务在完成前已取消。",
};

i18n.addResourceBundle("en", "userAgentParser", en);
i18n.addResourceBundle("zh-CN", "userAgentParser", zh);

export type UserAgentParserKey = keyof typeof en;

export function errorCodeToI18nKey(code: UaErrorCode): UserAgentParserKey {
  return `err.${code}` as UserAgentParserKey;
}

export function warningCodeToI18nKey(code: UaWarningCode): UserAgentParserKey {
  return `warn.${code}` as UserAgentParserKey;
}

export function useUserAgentParserTranslation() {
  const { i18n: instance } = useTranslation();
  const isZh = instance.resolvedLanguage === "zh-CN";
  return {
    isZh,
    t: (key: UserAgentParserKey, options?: Record<string, unknown>) =>
      String(
        instance.t(key, {
          ns: "userAgentParser",
          defaultValue: en[key],
          ...options,
        }),
      ),
  };
}
