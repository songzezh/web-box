/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-08 UUID / Random ID Generator (FEAT-T-08).
 * Error templates never embed raw user input.
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type { IdGeneratorErrorCode } from "../../utils/idGenerator/index.ts";

export const en = {
  toolLabel: "UUID / Random ID Generator",

  // ID types
  typeUuidV4: "UUID v4",
  typeUuidV7: "UUID v7",
  typeUlid: "ULID",
  typeNanoid: "NanoID",
  typeCustom: "Custom",

  // Output formats
  formatLabel: "Output Format",
  formatPlain: "Plain (1/line)",
  formatJson: "JSON Array",
  formatCsv: "CSV",
  formatCommaSingle: "Comma ('id')",
  formatCommaDouble: 'Comma ("id")',

  // Toolbar controls & actions
  countLabel: "Count",
  countAria: "Batch generation count (1 to 10,000)",
  actionGenerate: "Generate",
  actionClear: "Clear",
  actionCopy: "Copy",
  actionCopied: "Copied",
  actionCopyAll: "Copy All",
  actionExport: "Export {{ext}}",
  actionInspect: "Inspect",
  actionResetAlphabet: "Reset Default",

  // Left pane: options
  optionsTitle: "Parameters",
  uuidCaseLabel: "Letter Case",
  uuidCaseLower: "lowercase",
  uuidCaseUpper: "UPPERCASE",
  uuidHyphensLabel: "Hyphens",
  uuidHyphensOn: "Hyphenated (36)",
  uuidHyphensOff: "Compact (32)",
  uuidWrapperLabel: "Wrapper",
  uuidWrapperNone: "None",
  uuidWrapperUrn: "URN",
  uuidWrapperBraces: "{Braces}",
  monotonicLabel: "Same-ms Monotonic",
  monotonicHint:
    "Strictly increments random payload within the same millisecond to guarantee lexicographic order.",
  ulidSpecNote:
    "26-char Crockford Base32 (48-bit Unix ms timestamp + 80-bit CSPRNG, excludes I / L / O / U).",
  lengthLabel: "ID Length",
  presetLabel: "Alphabet Preset",
  presetAlphanumeric: "Alphanumeric (Base62)",
  presetHex: "Hex (0–9, a–f)",
  presetNumeric: "Numeric (0–9)",
  presetNoLookalike: "No Lookalike (no 0/1/O/I/l)",
  presetCustom: "Custom Alphabet",
  alphabetLabel: "Character Set",
  alphabetPlaceholder: "Enter at least 2 unique characters (max 256)…",
  alphabetUniqueCount: "{{count}} unique chars",
  prefixLabel: "Prefix (optional)",
  suffixLabel: "Suffix (optional)",
  affixPlaceholder: "e.g. usr_",
  suffixPlaceholder: "e.g. _v1",
  csprngBadge: "Web Crypto CSPRNG · In-memory only",

  // Left pane: inspector
  inspectorTitle: "ID Validator & Inspector",
  inspectorPlaceholder: "Paste a UUID (v1–v8) or ULID to validate & decode…",
  inspectorEmptyHint:
    "Paste any UUID (hyphenated, 32-char compact, URN, or {braces}) or 26-char ULID to inspect version, variant, and embedded timestamp.",
  inspectorValid: "Valid",
  inspectorInvalid: "Invalid",
  inspectorKind: "Kind",
  inspectorVersion: "Version",
  inspectorVariant: "Variant",
  inspectorWrapper: "Wrapper",
  inspectorNormalized: "Normalized",
  inspectorTimestampUtc: "Timestamp (UTC)",
  inspectorTimestampLocal: "Timestamp (Local)",
  inspectorTimestampMs: "Unix (ms)",
  inspectorReasonUnrecognized:
    "Unrecognized format. Expected a valid UUID (36/32 hex chars) or 26-char Crockford Base32 ULID.",
  inspectorReasonOverflow:
    "Invalid ULID: first character must be 0–7 (48-bit timestamp overflow).",

  // Right pane: output
  outputTitle: "Generated IDs",
  outputCount: "{{count}} IDs",
  outputCountSingle: "1 ID",
  outputDuration: "{{ms}} ms",
  outputEmptyTitle: "Ready to generate locally",
  outputEmptyHint:
    "Configure options and click Generate (or press Ctrl/Cmd + Enter). Uses browser Web Crypto CSPRNG strictly in memory.",
  outputLargeBatchNotice:
    "Showing formatted text view for {{count}} IDs. Use Copy All or Export to save.",
  uniquenessNote:
    "Order preserved · No deduplication · CSPRNG collision probability is negligible but absolute global uniqueness is not mathematically guaranteed.",

  // Status & errors
  statusErrorTitle: "Generation Stopped",
  csprngUnavailableBanner:
    "Web Crypto CSPRNG (crypto.getRandomValues) is unavailable in this browser context. Generation is disabled to prevent insecure output.",

  // Toasts
  toastCopiedItem: "Copied ID to clipboard",
  toastCopiedAll: "Copied {{count}} IDs to clipboard",
  toastCopyFailed: "Copy failed. You can select and copy the IDs manually.",
  toastDownloaded: "Exported {{filename}}",
  toastDownloadFailed: "Export failed. Please try again.",
  toastCleared: "Cleared results and restored defaults.",

  // Errors (never embed raw user input)
  "err.CAPABILITY_UNAVAILABLE":
    "Browser Web Crypto CSPRNG (crypto.getRandomValues) is unavailable. Generation stopped — insecure fallback is prohibited.",
  "err.INVALID_TYPE": "Selected ID type is not supported.",
  "err.INVALID_COUNT":
    "Count must be a whole integer between {{min}} and {{max}}.",
  "err.COUNT_EXCEEDED":
    "Count exceeds the A-013 safety limit ({{max}} IDs per batch). Reduce count and try again.",
  "err.INVALID_LENGTH":
    "ID length must be a whole integer between {{min}} and {{max}}.",
  "err.LENGTH_OUT_OF_RANGE":
    "ID length must be between {{min}} and {{max}} characters.",
  "err.EMPTY_ALPHABET":
    "Character set cannot be empty. Provide at least 2 unique characters.",
  "err.ALPHABET_TOO_SMALL":
    "Character set must contain at least {{min}} unique characters after deduplication.",
  "err.ALPHABET_TOO_LONG":
    "Character set exceeds the maximum length ({{max}} characters).",
  "err.AFFIX_TOO_LONG":
    "Prefix or suffix exceeds the maximum length ({{max}} characters).",
  "err.INVALID_SURROGATE":
    "Input contains an unpaired UTF-16 surrogate character. Fix the input and try again.",
  "err.ABORTED": "Generation was cancelled.",
  "err.CSPRNG_FAILED":
    "Web Crypto random source failed mid-batch. Partial results were discarded; please retry.",
};

export const zh: typeof en = {
  toolLabel: "UUID / 随机 ID 生成",

  // ID types
  typeUuidV4: "UUID v4",
  typeUuidV7: "UUID v7",
  typeUlid: "ULID",
  typeNanoid: "NanoID",
  typeCustom: "自定义",

  // Output formats
  formatLabel: "输出格式",
  formatPlain: "每行一条",
  formatJson: "JSON 数组",
  formatCsv: "CSV 单列",
  formatCommaSingle: "逗号 ('id')",
  formatCommaDouble: '逗号 ("id")',

  // Toolbar controls & actions
  countLabel: "数量",
  countAria: "批量生成数量（1 至 10,000）",
  actionGenerate: "生成",
  actionClear: "清空",
  actionCopy: "复制",
  actionCopied: "已复制",
  actionCopyAll: "复制全部",
  actionExport: "导出 {{ext}}",
  actionInspect: "解析",
  actionResetAlphabet: "恢复默认",

  // Left pane: options
  optionsTitle: "生成参数",
  uuidCaseLabel: "字母大小写",
  uuidCaseLower: "小写",
  uuidCaseUpper: "大写",
  uuidHyphensLabel: "连字符",
  uuidHyphensOn: "带连字符 (36 位)",
  uuidHyphensOff: "无连字符 (32 位)",
  uuidWrapperLabel: "包裹格式",
  uuidWrapperNone: "无",
  uuidWrapperUrn: "URN",
  uuidWrapperBraces: "{大括号}",
  monotonicLabel: "同毫秒单调递增",
  monotonicHint: "同一毫秒内批量生成时严格递增随机位，确保字典序有序。",
  ulidSpecNote:
    "26 位 Crockford Base32（48 位 Unix 毫秒时间戳 + 80 位 CSPRNG 随机数，排除 I / L / O / U）。",
  lengthLabel: "ID 长度",
  presetLabel: "字符集预设",
  presetAlphanumeric: "字母数字 (Base62)",
  presetHex: "十六进制 (Hex)",
  presetNumeric: "纯数字 (0–9)",
  presetNoLookalike: "无易混淆字符 (排除 0/1/O/I/l)",
  presetCustom: "自定义字符集",
  alphabetLabel: "字符集",
  alphabetPlaceholder: "输入至少 2 个不重复字符（最多 256 个）…",
  alphabetUniqueCount: "去重后 {{count}} 字符",
  prefixLabel: "前缀（可选）",
  suffixLabel: "后缀（可选）",
  affixPlaceholder: "如 usr_",
  suffixPlaceholder: "如 _v1",
  csprngBadge: "Web Crypto CSPRNG · 纯内存",

  // Left pane: inspector
  inspectorTitle: "ID 校验与解析",
  inspectorPlaceholder: "粘贴任意 UUID (v1–v8) 或 ULID 即时校验与解码…",
  inspectorEmptyHint:
    "粘贴带/不带连字符、URN 或大括号包裹的 UUID，或 26 位 ULID，即可识别版本、变体并解码内嵌时间戳。",
  inspectorValid: "合法",
  inspectorInvalid: "无效",
  inspectorKind: "类型",
  inspectorVersion: "版本",
  inspectorVariant: "变体",
  inspectorWrapper: "包裹",
  inspectorNormalized: "标准格式",
  inspectorTimestampUtc: "UTC 时间",
  inspectorTimestampLocal: "本地时间",
  inspectorTimestampMs: "Unix 毫秒",
  inspectorReasonUnrecognized:
    "无法识别的格式。请输入合法 UUID（36/32 位十六进制）或 26 位 Crockford Base32 ULID。",
  inspectorReasonOverflow:
    "无效 ULID：首字符必须为 0–7（48 位时间戳溢出）。",

  // Right pane: output
  outputTitle: "生成结果",
  outputCount: "共 {{count}} 条",
  outputCountSingle: "共 1 条",
  outputDuration: "{{ms}} ms",
  outputEmptyTitle: "就绪 · 纯本地安全生成",
  outputEmptyHint:
    "调整参数后点击「生成」（或按 Ctrl/Cmd + Enter）。全程基于浏览器原生 Web Crypto CSPRNG 在内存中生成。",
  outputLargeBatchNotice:
    "当前共 {{count}} 条，已切换为高性能等宽文本视图；支持一键复制全部或导出文件。",
  uniquenessNote:
    "按生成顺序展示、不排序不去重；CSPRNG 碰撞概率极低，但不承诺数学意义上的绝对全局唯一。",

  // Status & errors
  statusErrorTitle: "生成已中止",
  csprngUnavailableBanner:
    "当前运行环境缺失浏览器密码学安全随机源（crypto.getRandomValues），已停止生成，严禁降级产出伪安全结果。",

  // Toasts
  toastCopiedItem: "已复制单条 ID",
  toastCopiedAll: "已复制全部 {{count}} 条 ID",
  toastCopyFailed: "复制失败，请手动选中结果进行复制。",
  toastDownloaded: "已导出 {{filename}}",
  toastDownloadFailed: "导出失败，请重试。",
  toastCleared: "已清空结果并恢复默认配置。",

  // Errors (never embed raw user input)
  "err.CAPABILITY_UNAVAILABLE":
    "当前运行环境缺失密码学安全随机源（crypto.getRandomValues），已停止生成，绝不降级使用不安全随机源。",
  "err.INVALID_TYPE": "不支持的 ID 生成类型。",
  "err.INVALID_COUNT": "生成数量必须为 {{min}} 至 {{max}} 之间的整数。",
  "err.COUNT_EXCEEDED":
    "生成数量超出 A-013 安全上限（单次最多 {{max}} 条），请减小数量后重试。",
  "err.INVALID_LENGTH": "ID 长度必须为 {{min}} 至 {{max}} 之间的整数。",
  "err.LENGTH_OUT_OF_RANGE": "ID 长度必须在 {{min}} 至 {{max}} 字符之间。",
  "err.EMPTY_ALPHABET": "自定义字符集不能为空，请提供至少 2 个不重复字符。",
  "err.ALPHABET_TOO_SMALL":
    "字符集去重后至少需要 {{min}} 个不重复字符。",
  "err.ALPHABET_TOO_LONG": "字符集长度超出上限（最多 {{max}} 个字符）。",
  "err.AFFIX_TOO_LONG": "前缀或后缀长度超出上限（最多 {{max}} 个字符）。",
  "err.INVALID_SURROGATE":
    "输入包含未配对的 UTF-16 代理项字符，请修正后重试。",
  "err.ABORTED": "生成任务已取消。",
  "err.CSPRNG_FAILED":
    "安全随机源在批量生成中途失败，已丢弃全部部分结果，请重试。",
};

i18n.addResourceBundle("en", "uuidGenerator", en);
i18n.addResourceBundle("zh-CN", "uuidGenerator", zh);

export type UuidGeneratorKey = keyof typeof en;

export function errorCodeToI18nKey(
  code: IdGeneratorErrorCode,
): UuidGeneratorKey {
  return `err.${code}` as UuidGeneratorKey;
}

export function useUuidGeneratorTranslation() {
  const { i18n: instance } = useTranslation();
  const isZh = instance.resolvedLanguage === "zh-CN";
  return {
    isZh,
    t: (key: UuidGeneratorKey, options?: Record<string, unknown>) =>
      String(
        instance.t(key, {
          ns: "uuidGenerator",
          defaultValue: en[key],
          ...options,
        }),
      ),
  };
}
