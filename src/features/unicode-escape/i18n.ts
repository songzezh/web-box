/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-34 Unicode Escape / Unescape.
 * All error and status messages are self-contained and never embed raw user input.
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type { UnicodeErrorCode } from "../../utils/unicodeEscape/index.ts";

export const en = {
  toolLabel: "Unicode Escape / Unescape",

  // Toolbar actions
  actionEscape: "Escape",
  actionUnescape: "Unescape",
  actionSwap: "Swap",
  actionSwapTitle: "Move valid output into input",
  actionClear: "Clear",
  actionLoadSample: "Load Example",
  actionImportTxt: "Import .txt",
  actionCopyResult: "Copy Result",
  actionDownloadTxt: "Download .txt",
  actionWordWrap: "Wrap",
  actionWordWrapTooltip: "Toggle soft line wrapping (display only)",

  // Config controls
  formatLabel: "Format",
  formatJsU4: "\\uXXXX",
  formatEs6Brace: "\\u{X…}",
  formatPythonU8: "\\UXXXXXXXX",
  formatCodepoint: "U+XXXX",

  scopeLabel: "Escape Scope",
  scopeNonAscii: "Non-ASCII",
  scopeNonAsciiControl: "Non-ASCII + Control",
  scopeAll: "All Chars",

  hexCaseLabel: "Hex Case",
  hexCaseUpper: "A–F",
  hexCaseLower: "a–f",

  // Panes
  inputTitle: "Input",
  inputPlaceholder:
    "Paste or type text / Unicode escape sequences here (or drop a .txt file), then click Escape or Unescape…",
  outputTitle: "Result (Read-only)",
  outputPlaceholderEmpty:
    "Escaped or unescaped output will appear here. Original input is never overwritten.",
  dropOverlay: "Drop local .txt file to load into memory",

  // Metrics
  metricsDetail: "{{units}} UTF-16 · {{codePoints}} code pts · {{bytes}}",
  metricsOutputDelta:
    "{{units}} UTF-16 · {{codePoints}} code pts · {{bytes}} ({{delta}})",

  // Status & badges
  statusProcessing: "Processing locally in memory…",
  statusEscaped: "Escaped ({{format}}) · {{count}} code pts transformed",
  statusUnescaped: "Unescaped ({{format}}) · {{count}} sequences restored",
  statusFailedTitle: "Processing Stopped",
  locationBadge: "Ln {{line}}, Col {{column}}",
  controlCharsWarning: "Contains Unicode control characters (Cc)",

  // Toasts
  toastCopied: "Copied to clipboard",
  toastCopyFailed: "Copy failed. You can select and copy the text manually.",
  toastDownloaded: "Downloaded {{filename}}",
  toastDownloadFailed: "Download failed. Please try again.",
  toastSampleLoaded: "Sample loaded. Click Escape or Unescape to run.",
  toastFileLoaded:
    "Loaded local file into memory. Click Escape or Unescape to run.",
  toastSwapped: "Moved output into input. Click Escape or Unescape to run.",
  toastCleared: "Cleared input, output, and reset options to defaults.",

  // Errors (never embed user input)
  "err.CAPABILITY_UNAVAILABLE":
    "Required browser Unicode capabilities are unavailable. Operation stopped without using any external service.",
  "err.INVALID_OPTIONS": "Invalid Unicode escape configuration options.",
  "err.EMPTY_INPUT":
    "Input is empty. Provide text or escape sequences before running.",
  "err.INPUT_TOO_LARGE":
    "Input exceeds the maximum allowed size ({{maxSize}}). Reduce input size and try again.",
  "err.INVALID_RAW_SURROGATE":
    "Input contains an unpaired UTF-16 surrogate code unit. Fix the invalid character before processing.",
  "err.INCOMPLETE_ESCAPE_SEQUENCE":
    "Incomplete Unicode escape sequence. Check that all required hex digits or closing braces are present.",
  "err.INVALID_ESCAPE_SEQUENCE":
    "Invalid Unicode escape sequence (non-hexadecimal character or empty braces). Fix the input and try again.",
  "err.CODE_POINT_OUT_OF_RANGE":
    "Unicode code point exceeds the valid maximum U+10FFFF. Fix the out-of-range escape and try again.",
  "err.UNPAIRED_SURROGATE_ESCAPE":
    "Invalid or unpaired UTF-16 surrogate escape (isolated, reversed, or non-adjacent surrogate). Decoding stopped to prevent invalid text.",
  "err.UNSUPPORTED_ESCAPE_SYNTAX":
    "Found \\u{...} brace syntax while in \\uXXXX mode. Switch format to \\u{X…} and try again.",
  "err.RESOURCE_EXHAUSTED":
    "Processing stopped due to insufficient browser memory or runtime limits. Reduce input size and try again.",
  "err.FILE_READ_FAILED":
    "Could not read the selected local file. Verify file permissions and try again.",
};

export const zh: typeof en = {
  toolLabel: "Unicode 转义/反转义",

  // Toolbar actions
  actionEscape: "转义",
  actionUnescape: "反转义",
  actionSwap: "交换",
  actionSwapTitle: "将有效输出结果填入左侧输入区",
  actionClear: "清空",
  actionLoadSample: "加载示例",
  actionImportTxt: "导入 .txt",
  actionCopyResult: "复制结果",
  actionDownloadTxt: "下载 .txt",
  actionWordWrap: "自动换行",
  actionWordWrapTooltip: "切换软换行（仅影响视图展示，不改动实际文本）",

  // Config controls
  formatLabel: "格式",
  formatJsU4: "\\uXXXX",
  formatEs6Brace: "\\u{X…}",
  formatPythonU8: "\\UXXXXXXXX",
  formatCodepoint: "U+XXXX",

  scopeLabel: "转义范围",
  scopeNonAscii: "仅非 ASCII",
  scopeNonAsciiControl: "非 ASCII + 控制字符",
  scopeAll: "全部字符",

  hexCaseLabel: "十六进制大小写",
  hexCaseUpper: "大写 A–F",
  hexCaseLower: "小写 a–f",

  // Panes
  inputTitle: "原始输入",
  inputPlaceholder:
    "在此粘贴或输入文本 / Unicode 转义序列（或拖入本地 .txt 文件），随后点击「转义」或「反转义」…",
  outputTitle: "输出结果（只读）",
  outputPlaceholderEmpty:
    "转义或反转义结果将在此独立展示，绝不覆盖左侧原始输入。",
  dropOverlay: "松开即可纯内存载入本地 .txt 文件",

  // Metrics
  metricsDetail: "{{units}} UTF-16 · {{codePoints}} 码点 · {{bytes}}",
  metricsOutputDelta:
    "{{units}} UTF-16 · {{codePoints}} 码点 · {{bytes}} ({{delta}})",

  // Status & badges
  statusProcessing: "正在浏览器本地内存中处理…",
  statusEscaped: "转义完成（{{format}}）· 已转换 {{count}} 个码点",
  statusUnescaped: "反转义完成（{{format}}）· 已还原 {{count}} 处序列",
  statusFailedTitle: "处理已中止",
  locationBadge: "第 {{line}} 行，第 {{column}} 列",
  controlCharsWarning: "结果包含 Unicode 控制字符 (Cc)",

  // Toasts
  toastCopied: "已复制到剪贴板",
  toastCopyFailed: "复制失败，请手动选中文本复制。",
  toastDownloaded: "已下载 {{filename}}",
  toastDownloadFailed: "下载失败，请重试。",
  toastSampleLoaded: "已加载示例，请点击「转义」或「反转义」执行。",
  toastFileLoaded: "已将本地文件载入内存，请点击「转义」或「反转义」执行。",
  toastSwapped: "已将结果填入左侧输入区，请重新执行操作。",
  toastCleared: "已清空输入、结果与错误状态，并恢复默认配置。",

  // Errors (never embed user input)
  "err.CAPABILITY_UNAVAILABLE":
    "当前运行环境缺少必需的本地 Unicode 能力，已停止操作，不会转用在线服务。",
  "err.INVALID_OPTIONS": "Unicode 转义配置参数无效。",
  "err.EMPTY_INPUT": "输入为空，请提供文本或转义序列后再执行。",
  "err.INPUT_TOO_LARGE":
    "输入超出大小上限（{{maxSize}}），请缩减输入内容后重试。",
  "err.INVALID_RAW_SURROGATE":
    "原始输入包含未配对的 UTF-16 代理项，已拒绝处理，请修正原输入后重试。",
  "err.INCOMPLETE_ESCAPE_SEQUENCE":
    "包含残缺的 Unicode 转义序列（十六进制位数不足或缺少闭合花括号），已拒绝处理。",
  "err.INVALID_ESCAPE_SEQUENCE":
    "包含非法的 Unicode 转义序列（存在非十六进制字符或空花括号），已拒绝处理。",
  "err.CODE_POINT_OUT_OF_RANGE":
    "Unicode 码点超出合法上限 U+10FFFF，已拒绝处理。",
  "err.UNPAIRED_SURROGATE_ESCAPE":
    "包含孤立、倒序或不相邻的 UTF-16 代理项转义，已中止反转义以防止产出非法文本。",
  "err.UNSUPPORTED_ESCAPE_SYNTAX":
    "当前 \\uXXXX 模式不支持 \\u{...} 码点花括号语法，请切换至 \\u{X…} 格式后重试。",
  "err.RESOURCE_EXHAUSTED":
    "处理因浏览器内存或运行资源不足而中止，未输出部分结果；请缩减输入规模后重试。",
  "err.FILE_READ_FAILED": "读取本地文件失败，请检查文件权限后重试。",
};

i18n.addResourceBundle("en", "unicodeEscapeTool", en);
i18n.addResourceBundle("zh-CN", "unicodeEscapeTool", zh);

export type UnicodeEscapeToolKey = keyof typeof en;

export function errorCodeToI18nKey(
  code: UnicodeErrorCode | "FILE_READ_FAILED",
): UnicodeEscapeToolKey {
  return `err.${code}` as UnicodeEscapeToolKey;
}

export function useUnicodeEscapeTranslation() {
  const { i18n: instance } = useTranslation();
  const isZh = instance.resolvedLanguage === "zh-CN";
  return {
    isZh,
    t: (key: UnicodeEscapeToolKey, options?: Record<string, unknown>) =>
      String(
        instance.t(key, {
          ns: "unicodeEscapeTool",
          defaultValue: en[key],
          ...options,
        }),
      ),
  };
}
