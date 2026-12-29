/**
 * @file Bilingual UI copy for World Clock & Timezone (T-46).
 *
 * 世界时钟与时区（T-46）双语界面文案。
 */
import { useCallback } from "react";
import { useTranslation } from "react-i18next";

const EN_MESSAGES = {
  modeLive: "Live",
  modeConvert: "Convert",
  regionBoard: "Board",
  regionAll: "All",
  regionUtc: "UTC",
  regionApac: "APAC",
  regionEurope: "Europe",
  regionAmericas: "Americas",
  regionMea: "MEA",
  searchPlaceholder: "Search timezone, city, IANA, PST/JST…",
  searchEmpty:
    "No matching cities. Type a valid IANA zone (e.g. Pacific/Honolulu) to add.",
  addCustomZone: "Add IANA zone: {{zone}}",
  alreadyOnBoard: "Pinned",
  addToBoard: "Add",
  baseLabel: "Base",
  format24h: "24h",
  format12h: "12h",
  scrubberLabel: "24h timeline scrubber (15-min steps)",
  backToNow: "Now",
  exactConvertToggle: "Exact Time",
  exactSourceZone: "Source IANA Zone",
  exactDateTime: "Wall-Clock Date & Time (no offset)",
  exactPlaceholder: "YYYY-MM-DDTHH:mm:ss",
  exactApply: "Convert",
  exactReset: "Reset",
  dstGapTitle: "Non-existent DST Gap Time",
  dstGapDesc:
    "{{time}} does not exist in {{zone}} because clocks spring forward across this hour. Choose a valid time outside the gap.",
  dstAmbiguousTitle: "Ambiguous DST Overlap Time",
  dstAmbiguousDesc:
    "{{time}} occurs twice in {{zone}} due to DST fall-back. Select the exact offset to project:",
  dstCandidateDst: "DST",
  dstCandidateStd: "Standard",
  errEmpty: "Enter a wall-clock date and time first.",
  errWhitespace: "Remove leading or trailing spaces from the date/time input.",
  errOffsetNotAllowed:
    "Do not include Z or a numeric offset in wall-clock input; select the source IANA timezone instead.",
  errInvalidDateTime:
    "Invalid date or time. Use YYYY-MM-DDTHH:mm or YYYY-MM-DDTHH:mm:ss (valid calendar date, seconds 00–59).",
  errInvalidTimeZone: "Unknown or unsupported IANA timezone identifier.",
  dstBadge: "DST",
  baseBadge: "Base",
  localBadge: "Local",
  periodWorking: "Working",
  periodMorning: "Morning",
  periodEvening: "Evening",
  periodNight: "Night",
  dayToday: "Today",
  setAsBase: "Set as base",
  removeFromBoard: "Remove from board",
  pinToBoard: "Pin to board",
  copyLocal: "Local",
  copyIso: "ISO",
  copyUnixSec: "Unix s",
  copyUnixMs: "Unix ms",
  copiedToast: "Copied {{label}}: {{value}}",
  copyFailedToast: "Clipboard unavailable. Copy manually from the card.",
  addedCityToast: "Added {{city}} to board",
  removedCityToast: "Removed {{city}} from board",
  baseChangedToast: "Base timezone set to {{city}}",
  timelineHintLive: "Live · Drag slider to plan meetings across timezones",
  timelineHintConvert: "Converted · Showing projected time across all cities",
  workingHoursLabel: "09:00–18:00",
  fromTimestampTool: "From Unix Timestamp",
  fromCronTool: "From Cron Parser",
  fromDateDiffTool: "From Date Diff",
  fromIso8601Tool: "From ISO 8601 Parser",
  openInTimestamp: "Open in Unix Timestamp",
} as const;

export type WorldClockMessageKey = keyof typeof EN_MESSAGES;

const ZH_MESSAGES: Record<WorldClockMessageKey, string> = {
  modeLive: "实时看板",
  modeConvert: "时区换算",
  regionBoard: "看板",
  regionAll: "全部",
  regionUtc: "UTC",
  regionApac: "亚太",
  regionEurope: "欧洲",
  regionAmericas: "美洲",
  regionMea: "中东与非洲",
  searchPlaceholder: "搜索时区名称、城市、IANA、PST/硅谷…",
  searchEmpty:
    "未找到内置城市，可直接输入合法 IANA 时区（如 Pacific/Honolulu）添加。",
  addCustomZone: "添加 IANA 时区：{{zone}}",
  alreadyOnBoard: "已在看板",
  addToBoard: "添加",
  baseLabel: "基准",
  format24h: "24h",
  format12h: "12h",
  scrubberLabel: "24 小时时间轴换算（15 分钟步进）",
  backToNow: "回到实时",
  exactConvertToggle: "精确时刻",
  exactSourceZone: "源 IANA 时区",
  exactDateTime: "墙上日期时间（不含偏移）",
  exactPlaceholder: "YYYY-MM-DDTHH:mm:ss",
  exactApply: "执行换算",
  exactReset: "重置",
  dstGapTitle: "夏令时跳变缺口（不存在的时刻）",
  dstGapDesc:
    "{{zone}} 在 {{time}} 处于夏令时拨快跳变区间，该本地时刻不存在，已拒绝换算。请调整输入时间。",
  dstAmbiguousTitle: "夏令时回拨重复时刻（存在歧义）",
  dstAmbiguousDesc:
    "{{zone}} 在 {{time}} 因夏令时回拨出现两次，请选择具体偏移后再投影至看板：",
  dstCandidateDst: "夏令时",
  dstCandidateStd: "标准时",
  errEmpty: "请先输入日期与时间。",
  errWhitespace: "输入首尾不能包含空白字符，请移除后重试。",
  errOffsetNotAllowed:
    "墙上时间输入请勿携带 Z 或数字偏移，请通过源 IANA 时区指定。",
  errInvalidDateTime:
    "日期或时间格式非法，请使用 YYYY-MM-DDTHH:mm 或 YYYY-MM-DDTHH:mm:ss（合法日历日，秒数 00–59）。",
  errInvalidTimeZone: "未知或浏览器不支持的 IANA 时区标识。",
  dstBadge: "DST",
  baseBadge: "基准",
  localBadge: "本地",
  periodWorking: "工作时段",
  periodMorning: "清晨",
  periodEvening: "傍晚",
  periodNight: "夜间",
  dayToday: "今天",
  setAsBase: "设为基准",
  removeFromBoard: "移出看板",
  pinToBoard: "加入看板",
  copyLocal: "本地",
  copyIso: "ISO",
  copyUnixSec: "Unix 秒",
  copyUnixMs: "Unix 毫秒",
  copiedToast: "已复制{{label}}：{{value}}",
  copyFailedToast: "剪贴板不可用，请手动选择复制。",
  addedCityToast: "已将 {{city}} 加入看板",
  removedCityToast: "已将 {{city}} 移出看板",
  baseChangedToast: "基准时区已切换为 {{city}}",
  timelineHintLive: "实时走表 · 拖动时间轴可规划跨时区会议",
  timelineHintConvert: "换算态 · 所有城市已同步推演至目标时刻",
  workingHoursLabel: "09:00–18:00",
  fromTimestampTool: "来自时间戳工具",
  fromCronTool: "来自 Cron 解析",
  fromDateDiffTool: "来自日期差计算",
  fromIso8601Tool: "来自 ISO 8601 解析",
  openInTimestamp: "在时间戳工具打开",
};

export function useWorldClockTranslation() {
  const { i18n } = useTranslation();
  const locale: "en" | "zh-CN" =
    i18n.resolvedLanguage === "zh-CN" ? "zh-CN" : "en";

  const label = useCallback(
    (
      key: WorldClockMessageKey,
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
