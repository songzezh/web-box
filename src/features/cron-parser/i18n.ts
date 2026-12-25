/**
 * @file Bilingual UI copy for Cron Expression Parser (T-18).
 *
 * Cron 表达式解析（T-18）双语界面文案。
 */
import { useCallback } from "react";
import { useTranslation } from "react-i18next";

const EN_MESSAGES = {
  dialectLabel: "Dialect",
  dialect5: "5-Field (Standard)",
  dialect6: "6-Field (Seconds)",
  timezoneLabel: "Timezone",
  tzLocalPrefix: "Local",
  examplesBtn: "Examples",
  clearBtn: "Clear",
  inputLabel: "Cron Expression",
  placeholder5: "e.g. */5 * * * * or 30 9 * * 1-5 or @daily",
  placeholder6: "e.g. */10 * * * * * or 0 30 9 * * 1-5",
  fieldSecond: "Second",
  fieldMinute: "Minute",
  fieldHour: "Hour",
  fieldDayOfMonth: "Day (Month)",
  fieldMonth: "Month",
  fieldDayOfWeek: "Day (Week)",
  macroExpanded: "Expanded from {{macro}}",
  semanticTitle: "Schedule Summary",
  copyExpr: "Copy expression",
  copyDesc: "Copy summary",
  emptyHint:
    "Enter a Cron expression above or pick a preset from Examples to inspect fields and preview upcoming runs.",
  breakdownTitle: "Field Breakdown",
  colField: "Field",
  colToken: "Token",
  colMeaning: "Meaning",
  syntaxTitle: "Syntax Reference",
  syntaxStar: "Any value",
  syntaxComma: "Value list",
  syntaxDash: "Range",
  syntaxSlash: "Step interval",
  syntaxQuestion: "Unspecified (Day/Week)",
  syntaxOrRule:
    "When both Day (Month) and Day (Week) are restricted, dates matching either condition trigger (UNIX OR rule).",
  nextRunsTitle: "Next Trigger Times",
  baseTimeLabel: "Base",
  refreshBase: "Refresh base time",
  countOption: "{{count}} runs",
  dstBadge: "DST",
  dstOverlapBadge: "DST Overlap",
  dstGapNotice:
    "Skipped {{count}} non-existent DST spring-forward time(s) in {{zone}}.",
  noRunsFound:
    "No matching trigger times found within the searchable window (through {{year}}). Check for unreachable calendar dates such as Feb 31.",
  partialRunsFound:
    "Only {{found}} matching trigger time(s) found through {{year}}.",
  copyRun: "Copy ISO time",
  openInTimestamp: "Open in Unix Timestamp",
  openInWorldClock: "Open in World Clock",
  shortTimestamp: "Timestamp",
  shortWorldClock: "World Clock",
  copiedToast: "Copied {{label}}: {{value}}",
  copyFailedToast: "Clipboard unavailable. Copy manually from the result.",
  errEmpty: "Enter a Cron expression first.",
  errTooLong: "Expression exceeds the maximum allowed length (256 characters).",
  errInvalidMacro:
    "Unsupported macro. Supported macros: @yearly, @annually, @monthly, @weekly, @daily, @midnight, @hourly.",
  errFieldCount:
    "Expected {{expected}} fields for the current dialect, but found {{actual}}.",
  errInvalidToken:
    "Field #{{index}} ({{field}}) contains an invalid token or unsupported syntax.",
  errOutOfRange:
    "Field #{{index}} ({{field}}) value is out of range (allowed: {{min}}–{{max}}).",
  errInvalidStep:
    "Field #{{index}} ({{field}}) has an invalid step value (must be a positive integer ≥ 1).",
  errInvalidRange:
    "Field #{{index}} ({{field}}) has an invalid range (start value must be ≤ end value).",
  errQuestionMarkUnsupported:
    "Field #{{index}} ({{field}}) does not support '?'. Only Day (Month) or Day (Week) may use '?'.",
  errQuestionMarkBoth:
    "Day (Month) and Day (Week) cannot both be '?'. Leave one as '*' or specify a value.",
  errInvalidTimeZone: "Selected IANA timezone is unavailable in this browser.",
  exEvery5Min: "Every 5 minutes",
  exWeekdays9am: "Weekdays at 09:00",
  exFirstOfMonth: "1st of month at 00:00",
  exSunday2am: "Sundays at 02:00",
  exDailyMacro: "Daily midnight (@daily)",
  exEvery10Sec: "Every 10 seconds",
  exWeekdays930Sec: "Weekdays at 09:30:00",
  exFirstOfMonthSec: "1st of month at 00:00:00",
  exSunday2amSec: "Sundays at 02:00:00",
} as const;

export type CronParserMessageKey = keyof typeof EN_MESSAGES;

const ZH_MESSAGES: Record<CronParserMessageKey, string> = {
  dialectLabel: "方言",
  dialect5: "5 位标准",
  dialect6: "6 位含秒",
  timezoneLabel: "时区",
  tzLocalPrefix: "本地",
  examplesBtn: "常用示例",
  clearBtn: "清空",
  inputLabel: "Cron 表达式",
  placeholder5: "如 */5 * * * * 或 30 9 * * 1-5 或 @daily",
  placeholder6: "如 */10 * * * * * 或 0 30 9 * * 1-5",
  fieldSecond: "秒",
  fieldMinute: "分",
  fieldHour: "时",
  fieldDayOfMonth: "日",
  fieldMonth: "月",
  fieldDayOfWeek: "周",
  macroExpanded: "由宏 {{macro}} 展开",
  semanticTitle: "语义说明",
  copyExpr: "复制表达式",
  copyDesc: "复制语义",
  emptyHint:
    "在上方输入 Cron 表达式，或点击右上角「常用示例」填入预设，即刻查看字段拆解与未来触发时间推演。",
  breakdownTitle: "逐字段拆解",
  colField: "字段",
  colToken: "原始语法",
  colMeaning: "含义说明",
  syntaxTitle: "语法速查",
  syntaxStar: "任意值",
  syntaxComma: "列表枚举",
  syntaxDash: "闭区间范围",
  syntaxSlash: "步长间隔",
  syntaxQuestion: "不指定（仅日/周）",
  syntaxOrRule:
    "当日（DOM）与周（DOW）同时限定时，满足任一条件即触发（标准 UNIX OR 逻辑）。",
  nextRunsTitle: "未来触发时间",
  baseTimeLabel: "基准",
  refreshBase: "刷新基准时间",
  countOption: "{{count}} 次",
  dstBadge: "DST",
  dstOverlapBadge: "夏令时回拨",
  dstGapNotice: "已自动跳过 {{zone}} 中 {{count}} 个因夏令时拨快不存在的时刻。",
  noRunsFound:
    "在可推演时间范围内无匹配触发时间（已检索至 {{year}} 年），请检查是否存在如 2 月 31 日等不可达日期。",
  partialRunsFound: "在 {{year}} 年及以前仅找到 {{found}} 次匹配触发时间。",
  copyRun: "复制 ISO 时间",
  openInTimestamp: "在时间戳工具中打开",
  openInWorldClock: "在世界时钟中打开",
  shortTimestamp: "时间戳",
  shortWorldClock: "世界时钟",
  copiedToast: "已复制{{label}}：{{value}}",
  copyFailedToast: "剪贴板不可用，请手动选择复制。",
  errEmpty: "请先输入 Cron 表达式。",
  errTooLong: "表达式超出最大允许长度（256 字符）。",
  errInvalidMacro:
    "不支持的预设宏；仅支持 @yearly、@annually、@monthly、@weekly、@daily、@midnight、@hourly。",
  errFieldCount:
    "当前方言需要 {{expected}} 个字段，实际检测到 {{actual}} 个字段。",
  errInvalidToken: "第 {{index}} 字段（{{field}}）包含非法字符或不支持的语法。",
  errOutOfRange:
    "第 {{index}} 字段（{{field}}）数值越界（合法范围：{{min}}–{{max}}）。",
  errInvalidStep:
    "第 {{index}} 字段（{{field}}）步长非法（必须为 ≥ 1 的正整数）。",
  errInvalidRange:
    "第 {{index}} 字段（{{field}}）范围非法（起始值必须小于或等于结束值）。",
  errQuestionMarkUnsupported:
    "第 {{index}} 字段（{{field}}）不支持 '?'，仅「日」或「周」字段可使用 '?'。",
  errQuestionMarkBoth:
    "「日」与「周」字段不能同时为 '?'，请至少保留一个为 '*' 或具体取值。",
  errInvalidTimeZone: "所选 IANA 时区在当前浏览器中不可用。",
  exEvery5Min: "每 5 分钟",
  exWeekdays9am: "工作日早 9 点",
  exFirstOfMonth: "每月 1 日零点",
  exSunday2am: "每周日凌晨 2 点",
  exDailyMacro: "每日零点（@daily）",
  exEvery10Sec: "每 10 秒",
  exWeekdays930Sec: "工作日 09:30:00",
  exFirstOfMonthSec: "每月 1 日零点",
  exSunday2amSec: "每周日凌晨 2 点",
};

export function useCronParserTranslation() {
  const { i18n } = useTranslation();
  const locale: "en" | "zh-CN" =
    i18n.resolvedLanguage === "zh-CN" ? "zh-CN" : "en";

  const label = useCallback(
    (
      key: CronParserMessageKey,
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
