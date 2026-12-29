/**
 * @file Bilingual UI copy for Unix Timestamp Converter (T-05).
 *
 * 时间戳与日期转换（T-05）双语界面文案。
 */
import { useCallback } from "react";
import { useTranslation } from "react-i18next";

const EN_MESSAGES = {
  nowTickerLabel: "Now",
  nowCopySec: "Copy current Unix seconds",
  nowCopyMs: "Copy current Unix milliseconds",
  tsToDateTitle: "Timestamp → Date",
  dateToTsTitle: "Date → Timestamp",
  tsInputLabel: "Unix Timestamp",
  tsPlaceholderSec: "e.g. 1700000000 or 1700000000.123",
  tsPlaceholderMs: "e.g. 1700000000000 or -86400000",
  dateInputLabel: "Wall-Clock Date & Time (no offset)",
  datePlaceholder: "YYYY-MM-DDTHH:mm:ss or .sss",
  unitLabel: "Unit",
  unitSeconds: "Seconds (s)",
  unitMilliseconds: "Milliseconds (ms)",
  zoneLabel: "Zone",
  zoneUtc: "UTC",
  zoneLocal: "Local",
  useNow: "Now",
  clear: "Clear",
  copy: "Copy",
  resultPrimary: "Result",
  viewInWorldClock: "View in World Clock",
  fromWorldClock: "From World Clock",
  fromWorldClockWithLabel: "From World Clock · {{label}}",
  fromCronParser: "From Cron Parser",
  fromCronParserWithLabel: "From Cron Parser · {{label}}",
  fromDateDiff: "From Date Diff",
  fromDateDiffWithLabel: "From Date Diff · {{label}}",
  fromIso8601: "From ISO 8601 Parser",
  fromIso8601WithLabel: "From ISO 8601 Parser · {{label}}",
  rowIsoUtc: "ISO 8601 (UTC)",
  rowIsoLocal: "ISO 8601 (Local)",
  rowUtcReadable: "UTC Readable",
  rowLocalReadable: "Local Readable",
  rowUnixSec: "Unix Seconds",
  rowUnixMs: "Unix Milliseconds",
  rowLocalZone: "Local Zone",
  dstActive: "DST",
  stdTime: "Standard",
  emptyHintTs: "Enter a Unix timestamp above to see UTC and local conversions.",
  emptyHintDate:
    "Enter an offset-free ISO date/time (YYYY-MM-DDTHH:mm:ss) above to convert.",
  errEmpty: "Enter a value first.",
  errWhitespace:
    "Remove leading or trailing spaces; input is not auto-trimmed.",
  errInvalidTimestamp:
    "Invalid timestamp. Enter a signed decimal number (seconds) or integer (milliseconds).",
  errTooManyDecimals:
    "Seconds input supports at most 3 fractional decimal digits (millisecond precision).",
  errMsMustBeInteger: "Milliseconds input must be an integer without decimals.",
  errOutOfRange:
    "Timestamp or date is outside the supported year range (0001–9999).",
  errOffsetNotAllowed:
    "Do not include Z or a numeric offset in the date input; select UTC or Local zone instead.",
  errInvalidDateTime:
    "Invalid date/time. Use strict YYYY-MM-DDTHH:mm:ss (optional .s–.sss), valid calendar date, seconds 00–59.",
  errInvalidTimeZone: "Local timezone rules are unavailable in this browser.",
  errDstGap:
    "This local wall-clock time does not exist due to a Daylight Saving Time spring-forward gap.",
  errInvalidAmbiguityChoice:
    "Selected DST candidate is no longer valid for the current input.",
  dstAmbiguousTitle: "Ambiguous Local DST Overlap",
  dstAmbiguousDesc:
    "{{time}} occurs twice in {{zone}} due to DST fall-back. Select the exact offset:",
  copiedToast: "Copied {{label}}: {{value}}",
  copyFailedToast: "Clipboard unavailable. Copy manually from the result.",
} as const;

export type UnixTimestampMessageKey = keyof typeof EN_MESSAGES;

const ZH_MESSAGES: Record<UnixTimestampMessageKey, string> = {
  nowTickerLabel: "当前",
  nowCopySec: "复制当前 Unix 秒",
  nowCopyMs: "复制当前 Unix 毫秒",
  tsToDateTitle: "时间戳 → 日期",
  dateToTsTitle: "日期 → 时间戳",
  tsInputLabel: "Unix 时间戳",
  tsPlaceholderSec: "如 1700000000 或 1700000000.123",
  tsPlaceholderMs: "如 1700000000000 或 -86400000",
  dateInputLabel: "无偏移墙上日期时间",
  datePlaceholder: "YYYY-MM-DDTHH:mm:ss（可选 .sss）",
  unitLabel: "单位",
  unitSeconds: "秒 (s)",
  unitMilliseconds: "毫秒 (ms)",
  zoneLabel: "时区",
  zoneUtc: "UTC",
  zoneLocal: "本地",
  useNow: "当前时刻",
  clear: "清空",
  copy: "复制",
  resultPrimary: "转换结果",
  viewInWorldClock: "在世界时钟查看",
  fromWorldClock: "来自世界时钟",
  fromWorldClockWithLabel: "来自世界时钟 · {{label}}",
  fromCronParser: "来自 Cron 解析",
  fromCronParserWithLabel: "来自 Cron 解析 · {{label}}",
  fromDateDiff: "来自日期差计算",
  fromDateDiffWithLabel: "来自日期差计算 · {{label}}",
  fromIso8601: "来自 ISO 8601 解析",
  fromIso8601WithLabel: "来自 ISO 8601 解析 · {{label}}",
  rowIsoUtc: "ISO 8601 (UTC)",
  rowIsoLocal: "ISO 8601 (本地)",
  rowUtcReadable: "UTC 可读格式",
  rowLocalReadable: "本地可读格式",
  rowUnixSec: "Unix 秒",
  rowUnixMs: "Unix 毫秒",
  rowLocalZone: "本地时区",
  dstActive: "夏令时",
  stdTime: "标准时",
  emptyHintTs: "在上方输入 Unix 时间戳，即刻展示 UTC 与本地多格式解析结果。",
  emptyHintDate:
    "在上方输入无偏移 ISO 日期时间（YYYY-MM-DDTHH:mm:ss），即刻换算为时间戳。",
  errEmpty: "请先输入待转换内容。",
  errWhitespace: "输入首尾不能包含空白字符（不静默修剪），请移除后重试。",
  errInvalidTimestamp:
    "时间戳格式非法：秒支持带符号整数或最多 3 位小数，毫秒仅支持带符号整数。",
  errTooManyDecimals: "秒级时间戳最多允许 3 位小数（精确到毫秒）。",
  errMsMustBeInteger: "毫秒级时间戳仅允许整数，不能包含小数点。",
  errOutOfRange: "时刻超出支持的年份范围（0001–9999）。",
  errOffsetNotAllowed:
    "日期输入不能包含 Z 或数字偏移；请通过上方的 UTC / 本地时区选项指定。",
  errInvalidDateTime:
    "日期或时间非法：请严格使用 YYYY-MM-DDTHH:mm:ss（可选 1～3 位毫秒），确保日历日合法且秒数为 00–59。",
  errInvalidTimeZone: "当前浏览器无法获取本地时区规则。",
  errDstGap: "该本地墙上时间处于夏令时拨快跳变缺口，实际不存在，已拒绝转换。",
  errInvalidAmbiguityChoice: "所选夏令时候选偏移已失效，请重新选择。",
  dstAmbiguousTitle: "本地夏令时回拨重复时刻（存在歧义）",
  dstAmbiguousDesc:
    "{{zone}} 在 {{time}} 因夏令时回拨出现两次，请选择具体偏移：",
  copiedToast: "已复制{{label}}：{{value}}",
  copyFailedToast: "剪贴板不可用，请手动选择复制。",
};

export function useUnixTimestampTranslation() {
  const { i18n } = useTranslation();
  const locale: "en" | "zh-CN" =
    i18n.resolvedLanguage === "zh-CN" ? "zh-CN" : "en";

  const label = useCallback(
    (
      key: UnixTimestampMessageKey,
      vars?: Record<string, string | number>,
    ): string => {
      const dict = locale === "zh-CN" ? ZH_MESSAGES : EN_MESSAGES;
      let text: string = dict[key] ?? EN_MESSAGES[key];
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          text = text.replaceAll(`{{${k}}}`, String(v));
        }
      }
      return text;
    },
    [locale],
  );

  return { locale, label };
}
