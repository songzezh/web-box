import { useTranslation } from "react-i18next";

const EN = {
  // Modes & toolbar
  modeSingle: "Single",
  modeBatch: "Batch",
  dialectLabel: "Dialect",
  dialectStrict: "ISO 8601 Strict",
  dialectRfc3339: "RFC 3339",
  dialectRelaxed: "Relaxed Diagnose",
  missingZoneLabel: "Floating Time",
  zoneFloating: "Keep Floating (No Guess)",
  zoneLocal: "Browser Local",
  zoneUtc: "UTC (+00:00)",
  parseAction: "Parse",
  examplesBtn: "Examples",
  clearBtn: "Clear",

  // Examples
  exNanoInstant: "Full Timestamp (Nanosecond Precision)",
  exWeekOrdinal: "ISO Week Date (2026-W53-1)",
  exFloatingDst: "Floating Time (DST Overlap in New York)",
  exDurationInterval: "Repeating Interval (R3 / Duration)",
  exDialectDiff: "Dialect Mismatch / Space & -00:00",
  exBatchSample: "Multi-line Mixed Log Timestamps",

  // Input & quick actions
  singlePlaceholder:
    "Enter ISO 8601 / RFC 3339 string (e.g. 2026-12-29T16:43:00.123456Z, 2026-W53-1, P1Y2M3DT4H)",
  fillNowUtc: "Now (UTC)",
  fillNowLocal: "Now (Local)",
  tokenAnatomyTitle: "Token Anatomy",
  tokenAnatomyEmpty: "Enter an ISO 8601 expression above to inspect its lexical tokens and normalized formats.",
  locateError: "Locate error",
  jumpToLine: "Jump to Ln {{line}}",

  // Value kinds
  kindInstant: "Exact Instant",
  kindFloating: "Floating Date-Time",
  kindCalendarDate: "Calendar Date",
  kindWeekDate: "ISO Week Date",
  kindOrdinalDate: "ISO Ordinal Date",
  kindReducedDate: "Reduced Precision",
  kindDuration: "Duration",
  kindInterval: "Interval",

  // Token labels
  tokYear: "Year",
  tokIsoYear: "ISO Year",
  tokMonth: "Month",
  tokDay: "Day",
  tokWeekW: "Week Mark",
  tokWeek: "ISO Week",
  tokWeekday: "Weekday",
  tokOrdinal: "Day of Year",
  tokHour: "Hour",
  tokMinute: "Minute",
  tokSecond: "Second",
  tokFraction: "Fraction",
  tokUtcZ: "UTC",
  tokOffset: "Offset",
  tokNegZeroOffset: "Unknown (-00:00)",
  tokDash: "-",
  tokColon: ":",
  tokTimeDesignator: "Time Sep",
  tokSpaceSep: "Space Sep",
  tokSign: "Sign",
  tokDurationP: "Duration",
  tokDurationNum: "Value",
  tokUnitY: "Years",
  tokUnitMo: "Months",
  tokUnitW: "Weeks",
  tokUnitD: "Days",
  tokUnitH: "Hours",
  tokUnitMi: "Minutes",
  tokUnitS: "Seconds",
  tokRepeat: "Repeat",
  tokIntervalSlash: "Interval /",

  // Left panel (Breakdown & diagnostics)
  breakdownTitle: "Structured Fields & Diagnostics",
  fieldKind: "Classification",
  fieldStyle: "Format Style",
  styleExtended: "Extended",
  styleBasic: "Basic",
  styleMixed: "Mixed",
  styleNeutral: "Neutral",
  fieldCivilDate: "Gregorian Date",
  fieldTime: "Wall Time",
  fieldFractionRaw: "Raw Fractional Digits",
  fieldOffset: "Timezone Offset",
  fieldOffsetNone: "None (Floating)",
  fieldOffsetAssumed: "Assumed ({{tz}})",
  fieldIsoWeek: "ISO Week",
  fieldIsoWeeksInYear: "Weeks in ISO Year",
  fieldOrdinal: "Day of Year",
  fieldQuarter: "Quarter",
  fieldLeapYear: "Leap Year",
  fieldDaysInMonth: "Days in Month",
  fieldCoverage: "Calendar Coverage",
  yes: "Yes",
  no: "No",

  // DST Overlap candidate picker
  dstOverlapTitle: "DST Fall-Back Overlap Detected",
  dstOverlapDesc:
    "This floating wall time occurs twice in the assumed timezone. Select which offset to use:",
  dstOptionDst: "DST (Earlier)",
  dstOptionStd: "Standard (Later)",

  // Duration & anchor calculator
  durationTitle: "Duration Components",
  durSign: "Sign",
  durYears: "Years",
  durMonths: "Months",
  durWeeks: "Weeks",
  durDays: "Days",
  durHours: "Hours",
  durMinutes: "Minutes",
  durSeconds: "Seconds",
  durExactSeconds: "Exact Total Seconds (24h/day)",
  durVariableNotice:
    "Contains calendar-variable units (Years/Months). Cannot be converted to exact seconds without an anchor date.",
  anchorCalcTitle: "Apply Duration to Anchor (UTC)",
  anchorPlaceholder: "YYYY-MM-DDTHH:mm:ssZ",
  anchorResultLabel: "Computed Target (UTC)",
  anchorInvalid: "Enter a valid UTC/offset ISO 8601 anchor timestamp.",

  // Interval
  intervalTitle: "Interval Breakdown",
  intervalForm: "Form",
  intervalRepeat: "Repetition",
  intervalRepeatNone: "Single (non-repeating)",
  intervalRepeatUnbounded: "Unbounded (R)",
  intervalRepeatCount: "{{count}} times",
  intervalSpan: "Span",
  intervalPreviewTitle: "Occurrences Preview",
  intervalTruncatedHint: "Preview capped at {{max}} occurrences.",

  // Right panel (Normalized outputs & cross-tool links)
  normalizedTitle: "Normalized Formats & Linking",
  fmtExtendedOriginal: "ISO 8601 Extended",
  fmtExtendedUtc: "ISO 8601 Extended (UTC)",
  fmtBasic: "ISO 8601 Basic",
  fmtBasicUtc: "ISO 8601 Basic (UTC)",
  fmtRfc3339: "RFC 3339",
  fmtWeekDate: "ISO Week Date",
  fmtOrdinalDate: "ISO Ordinal Date",
  fmtUnixSec: "Unix Seconds (s)",
  fmtUnixMs: "Unix Milliseconds (ms)",
  fmtTargetZone: "Target Zone ({{tz}})",
  fmtDurationNorm: "Normalized Duration",
  fmtIntervalNorm: "Normalized Interval",
  copyBtn: "Copy",
  copiedToast: "Copied {{label}}",
  copyFailedToast: "Clipboard copy failed — please copy manually.",
  openInTimestamp: "Timestamp (T-05)",
  openInWorldClock: "World Clock (T-46)",
  openInDateDiff: "Date Diff (T-45)",
  noInstantHint:
    "No timezone offset present. Select an assumed timezone in the toolbar to compute UTC, Unix timestamps, or cross-tool instant links.",

  // Warnings
  warn_END_OF_DAY_24: "24:00:00 end-of-day normalized to next day 00:00:00.",
  warn_PRECISION_TRUNCATED_FOR_JS_DATE:
    "Sub-millisecond fractional digits preserved in raw text; JS Date / Unix ms truncated to milliseconds.",
  warn_UNKNOWN_LOCAL_OFFSET_NEG_ZERO:
    "RFC 3339 -00:00 indicates UTC instant with unknown local offset.",
  warn_FLOATING_TIME_NO_INSTANT:
    "Floating (naive) time has no timezone offset — absolute UTC/Unix instant is not assumed.",
  warn_ASSUMED_TIMEZONE_APPLIED:
    "Assumed timezone policy applied to offset-less floating time.",
  warn_DST_OVERLAP_AMBIGUOUS:
    "DST fall-back overlap: two valid instants exist for this wall time.",
  warn_DIALECT_LOWERCASE_T:
    "Lowercase 't' separator is allowed in RFC 3339 but rejected by strict ISO 8601-1.",
  warn_DIALECT_SPACE_SEPARATOR:
    "Space separator is allowed in RFC 3339 but rejected by strict ISO 8601-1.",
  warn_DIALECT_LOWERCASE_Z:
    "Lowercase 'z' UTC marker is allowed in RFC 3339 but rejected by strict ISO 8601-1.",
  warn_DIALECT_MIXED_BASIC_EXTENDED:
    "Mixed basic and extended formatting within one expression violates strict ISO 8601-1.",
  warn_DIALECT_COMMA_DECIMAL:
    "Comma decimal separator ',' is valid in ISO 8601-1 but forbidden in RFC 3339.",
  warn_DIALECT_SIGNED_DURATION:
    "Leading +/- sign on Duration is an ISO 8601-2 extension.",
  warn_DURATION_VARIABLE_CALENDAR_UNITS:
    "Duration includes Years/Months; exact seconds require an anchor date.",
  warn_DURATION_FIXED_24H_NO_DST:
    "Fixed-unit total seconds computed using pure 24h/day calendar basis (no DST).",
  warn_INTERVAL_MIXED_OFFSET:
    "Interval endpoints mix offset-aware and floating date-times.",
  warn_INTERVAL_PREVIEW_TRUNCATED:
    "Repeating interval preview capped at 20 occurrences.",
  warn_BOM_IGNORED: "Leading UTF-8 BOM (U+FEFF) ignored.",

  // Errors (zero raw input echo!)
  err_EMPTY_INPUT: "Input is empty. Enter an ISO 8601 expression to parse.",
  err_INPUT_TOO_LONG: "Input exceeds the {{max}} character limit.",
  err_BATCH_TOO_LARGE: "Batch input exceeds the 512 KiB size limit.",
  err_BATCH_LINE_LIMIT_EXCEEDED: "Batch input exceeds the {{max}} line limit.",
  err_INVALID_RAW_SURROGATE: "Input contains an unpaired UTF-16 surrogate code unit.",
  err_LEADING_OR_TRAILING_WHITESPACE:
    "Leading or trailing whitespace is not allowed in single-expression mode.",
  err_INVALID_SYNTAX: "Invalid ISO 8601 syntax at the highlighted position.",
  err_YEAR_OUT_OF_RANGE: "Year is outside the supported 0001–9999 Gregorian range.",
  err_INVALID_CALENDAR_DATE:
    "Invalid Gregorian calendar date (non-existent month or day; silent rollover is disabled).",
  err_INVALID_ISO_WEEK:
    "Invalid ISO week number (must be 01–52, or 53 only in 53-week ISO years).",
  err_INVALID_ISO_WEEKDAY: "Invalid ISO weekday (must be 1=Monday through 7=Sunday).",
  err_INVALID_ORDINAL_DAY:
    "Invalid ordinal day of year (must be 001–365, or 001–366 in leap years).",
  err_MIXED_BASIC_EXTENDED:
    "Cannot mix basic (no separators) and extended (hyphen/colon) formats in the same expression.",
  err_INVALID_TIME_COMPONENT: "Invalid time component (hour 00–23, minute/second 00–59).",
  err_INVALID_24_HOUR: "Hour 24 is only valid as exact end-of-day 24:00:00 (zero minutes, seconds, and fraction).",
  err_END_OF_DAY_24_FORBIDDEN_IN_RFC3339:
    "24:00:00 end-of-day is not permitted in RFC 3339.",
  err_LEAP_SECOND_DETECTED:
    "Leap second (:60) detected — JavaScript Date and Unix time cannot represent leap seconds without rollover.",
  err_FRACTION_NOT_ON_LOWEST_COMPONENT:
    "Fractional digits may only appear on the lowest-precision time component.",
  err_FRACTION_TOO_LONG: "Fractional part exceeds the 30-digit limit.",
  err_INVALID_FRACTION: "Invalid fractional digits after decimal separator.",
  err_COMMA_FRACTION_FORBIDDEN_IN_RFC3339:
    "Comma ',' decimal separator is forbidden in RFC 3339 (use '.').",
  err_INVALID_OFFSET: "Invalid timezone offset (hours 00–23, minutes 00–59).",
  err_NEGATIVE_ZERO_OFFSET_FORBIDDEN:
    "-00:00 offset is forbidden in strict ISO 8601-1 (switch to RFC 3339 or Relaxed Diagnose).",
  err_LOWERCASE_T_FORBIDDEN:
    "Lowercase 't' separator is forbidden in strict ISO 8601-1 (use uppercase 'T').",
  err_SPACE_SEPARATOR_FORBIDDEN:
    "Space separator is forbidden in strict ISO 8601-1 (use uppercase 'T' or switch to RFC 3339).",
  err_LOWERCASE_Z_FORBIDDEN:
    "Lowercase 'z' UTC marker is forbidden in strict ISO 8601-1 (use uppercase 'Z').",
  err_RFC3339_REQUIRES_FULL_DATETIME_OFFSET:
    "RFC 3339 requires a full date, time with seconds, and an explicit timezone offset (Z or ±HH:mm).",
  err_RFC3339_FORBIDS_BASIC_OR_ALT_DATE:
    "RFC 3339 only allows extended calendar dates (YYYY-MM-DD) and extended times (HH:mm:ss).",
  err_RFC3339_FORBIDS_DURATION_OR_INTERVAL:
    "Durations and intervals are not part of RFC 3339 (switch to ISO 8601 Strict).",
  err_INVALID_ASSUMED_TIMEZONE: "Selected assumed timezone is not a valid IANA identifier.",
  err_DST_GAP_NONEXISTENT_TIME:
    "Non-existent local wall time (falls inside a spring-forward DST gap in the assumed timezone).",
  err_INVALID_DURATION: "Invalid ISO 8601 Duration syntax.",
  err_DURATION_WEEK_MIXED:
    "Week designator 'W' cannot be mixed with Y/M/D/T units in strict ISO 8601 Duration.",
  err_DURATION_UNIT_ORDER_OR_DUP:
    "Duration units must appear in strict order (Y, M, D, T, H, M, S) without duplicates.",
  err_DURATION_FRACTION_NOT_LAST:
    "Only the final component in a Duration may contain fractional digits.",
  err_INVALID_INTERVAL: "Invalid ISO 8601 Interval syntax.",
  err_REVERSED_INTERVAL: "Interval end is earlier than interval start.",

  // Batch mode
  batchPlaceholder:
    "Paste one ISO 8601 string per line (empty lines & # comments are ignored), or drop a .txt / .csv file here…",
  batchImportBtn: "Import .txt/.csv",
  batchIgnoreComments: "Ignore # comments",
  batchFilterAll: "All",
  batchFilterValid: "Valid",
  batchFilterWarning: "Warnings",
  batchFilterError: "Errors",
  batchExportJson: "Export JSON",
  batchExportCsv: "Export CSV",
  batchColLine: "Ln",
  batchColStatus: "Status",
  batchColKind: "Kind",
  batchColNormalized: "Normalized / Diagnostic",
  batchColUtc: "UTC",
  batchColAction: "Action",
  batchEmptyResults: "No matching rows in batch output.",
  batchStats: "{{lines}} lines · {{valid}} valid · {{warn}} warn · {{err}} error",
  cursorPos: "Ln {{line}}, Col {{col}}",
  importSuccessToast: "Loaded file into memory ({{lines}} lines)",
  importTooLargeToast: "File exceeds the 512 KiB limit.",
  exportSuccessToast: "Exported {{format}} report",
} as const;

export type Iso8601MessageKey = keyof typeof EN;

const ZH: Record<Iso8601MessageKey, string> = {
  // Modes & toolbar
  modeSingle: "单条解析",
  modeBatch: "批量解析",
  dialectLabel: "方言",
  dialectStrict: "ISO 8601 严格",
  dialectRfc3339: "RFC 3339 兼容",
  dialectRelaxed: "宽松诊断",
  missingZoneLabel: "浮动时间基准",
  zoneFloating: "保持浮动（不假设）",
  zoneLocal: "本地时区",
  zoneUtc: "UTC (+00:00)",
  parseAction: "解析",
  examplesBtn: "加载示例",
  clearBtn: "清空",

  // Examples
  exNanoInstant: "标准完整时间戳（含纳秒精度）",
  exWeekOrdinal: "ISO 周日期（2026-W53-1）",
  exFloatingDst: "浮动时间（纽约夏令时回拨重叠）",
  exDurationInterval: "重复间隔与持续时间（R3 / P...）",
  exDialectDiff: "方言差异（空格分隔 + -00:00）",
  exBatchSample: "多行混合日志时间戳批量示例",

  // Input & quick actions
  singlePlaceholder:
    "输入 ISO 8601 / RFC 3339 文本（如 2026-12-29T16:43:00.123456Z、2026-W53-1、P1Y2M3DT4H）",
  fillNowUtc: "当前 UTC",
  fillNowLocal: "当前本地",
  tokenAnatomyTitle: "结构化词元解剖",
  tokenAnatomyEmpty: "在上方输入 ISO 8601 表达式，即可实时解剖词元结构并输出标准规范化格式。",
  locateError: "定位错误字符",
  jumpToLine: "跳转第 {{line}} 行",

  // Value kinds
  kindInstant: "精确时刻",
  kindFloating: "浮动时间",
  kindCalendarDate: "日历日期",
  kindWeekDate: "ISO 周日期",
  kindOrdinalDate: "ISO 序数日期",
  kindReducedDate: "缩减精度日期",
  kindDuration: "持续时间",
  kindInterval: "时间间隔",

  // Token labels
  tokYear: "年",
  tokIsoYear: "ISO 周年",
  tokMonth: "月",
  tokDay: "日",
  tokWeekW: "周标识",
  tokWeek: "ISO 周",
  tokWeekday: "星期",
  tokOrdinal: "年内第几天",
  tokHour: "时",
  tokMinute: "分",
  tokSecond: "秒",
  tokFraction: "小数部分",
  tokUtcZ: "UTC",
  tokOffset: "时区偏移",
  tokNegZeroOffset: "未知偏移 (-00:00)",
  tokDash: "-",
  tokColon: ":",
  tokTimeDesignator: "时间分隔符",
  tokSpaceSep: "空格分隔",
  tokSign: "符号",
  tokDurationP: "时长前缀",
  tokDurationNum: "数值",
  tokUnitY: "年",
  tokUnitMo: "月",
  tokUnitW: "周",
  tokUnitD: "天",
  tokUnitH: "小时",
  tokUnitMi: "分钟",
  tokUnitS: "秒",
  tokRepeat: "重复次数",
  tokIntervalSlash: "间隔 /",

  // Left panel
  breakdownTitle: "结构化字段分解与诊断",
  fieldKind: "识别类型",
  fieldStyle: "书写风格",
  styleExtended: "扩展格式",
  styleBasic: "基础格式",
  styleMixed: "混合格式",
  styleNeutral: "中性格式",
  fieldCivilDate: "公历日期",
  fieldTime: "墙上时间",
  fieldFractionRaw: "原始小数串",
  fieldOffset: "时区偏移",
  fieldOffsetNone: "无（浮动时间）",
  fieldOffsetAssumed: "假设时区（{{tz}}）",
  fieldIsoWeek: "ISO 周日期",
  fieldIsoWeeksInYear: "该 ISO 周年总周数",
  fieldOrdinal: "当年第几天 (DOY)",
  fieldQuarter: "季度",
  fieldLeapYear: "是否闰年",
  fieldDaysInMonth: "当月天数",
  fieldCoverage: "公历覆盖范围",
  yes: "是",
  no: "否",

  // DST Overlap candidate picker
  dstOverlapTitle: "命中夏令时回拨重叠（DST Overlap）",
  dstOverlapDesc:
    "该无偏移墙上时间在所选假设时区出现两次，请点选目标偏移：",
  dstOptionDst: "夏令时（较早时刻）",
  dstOptionStd: "标准时（较晚时刻）",

  // Duration & anchor calculator
  durationTitle: "持续时间分量分解",
  durSign: "方向符号",
  durYears: "年 (Y)",
  durMonths: "月 (M)",
  durWeeks: "周 (W)",
  durDays: "天 (D)",
  durHours: "小时 (H)",
  durMinutes: "分钟 (M)",
  durSeconds: "秒 (S)",
  durExactSeconds: "精确总秒数（24h/天纯日历口径）",
  durVariableNotice:
    "包含日历变动单位（年/月），未绑定锚点日期前无法换算为精确总秒数。",
  anchorCalcTitle: "绑定锚点日期推算目标时刻（UTC）",
  anchorPlaceholder: "YYYY-MM-DDTHH:mm:ssZ",
  anchorResultLabel: "推算目标时刻（UTC）",
  anchorInvalid: "请输入有效的含偏移或 UTC ISO 8601 锚点时刻。",

  // Interval
  intervalTitle: "时间间隔拆解",
  intervalForm: "间隔形式",
  intervalRepeat: "重复规则",
  intervalRepeatNone: "单次（不重复）",
  intervalRepeatUnbounded: "无限重复 (R)",
  intervalRepeatCount: "重复 {{count}} 次",
  intervalSpan: "单次跨度",
  intervalPreviewTitle: "重复展开预览",
  intervalTruncatedHint: "安全预览上限为 {{max}} 条，已截断其余展开项。",

  // Right panel
  normalizedTitle: "多格式规范化输出与联动",
  fmtExtendedOriginal: "ISO 8601 扩展（原始偏移）",
  fmtExtendedUtc: "ISO 8601 扩展（UTC Z）",
  fmtBasic: "ISO 8601 基础格式",
  fmtBasicUtc: "ISO 8601 基础（UTC Z）",
  fmtRfc3339: "RFC 3339 标准格式",
  fmtWeekDate: "ISO 周日期",
  fmtOrdinalDate: "ISO 序数日期",
  fmtUnixSec: "Unix 秒 (s)",
  fmtUnixMs: "Unix 毫秒 (ms)",
  fmtTargetZone: "目标时区（{{tz}}）",
  fmtDurationNorm: "规范化持续时间",
  fmtIntervalNorm: "规范化时间间隔",
  copyBtn: "复制",
  copiedToast: "已复制{{label}}",
  copyFailedToast: "剪贴板复制失败，请手动选择复制。",
  openInTimestamp: "时间戳 (T-05)",
  openInWorldClock: "世界时钟 (T-46)",
  openInDateDiff: "日期差 (T-45)",
  noInstantHint:
    "当前为无偏移浮动时间；如需计算 UTC、Unix 时间戳或跨工具联动，请在顶部选择「浮动时间基准」时区。",

  // Warnings
  warn_END_OF_DAY_24: "日末 24:00:00 已规范换算为次日 00:00:00。",
  warn_PRECISION_TRUNCATED_FOR_JS_DATE:
    "原始小数包含亚毫秒精度（已完整保留）；JS Date / Unix 毫秒已截断至毫秒。",
  warn_UNKNOWN_LOCAL_OFFSET_NEG_ZERO:
    "RFC 3339 的 -00:00 表示 UTC 基准时刻，但原始本地时区偏移未知。",
  warn_FLOATING_TIME_NO_INSTANT:
    "无偏移浮动时间不隐式猜测为 UTC 或本地时刻。",
  warn_ASSUMED_TIMEZONE_APPLIED:
    "已按顶部所选假设时区解析该无偏移浮动时间。",
  warn_DST_OVERLAP_AMBIGUOUS:
    "命中夏令时回拨重叠：该墙上时间对应两个合法绝对时刻。",
  warn_DIALECT_LOWERCASE_T:
    "小写 't' 分隔符符合 RFC 3339，但不符合严格 ISO 8601-1。",
  warn_DIALECT_SPACE_SEPARATOR:
    "空格分隔符符合 RFC 3339，但不符合严格 ISO 8601-1。",
  warn_DIALECT_LOWERCASE_Z:
    "小写 'z' 符合 RFC 3339，但不符合严格 ISO 8601-1。",
  warn_DIALECT_MIXED_BASIC_EXTENDED:
    "同一表达式内混用了基础格式与扩展格式，不符合严格 ISO 8601-1。",
  warn_DIALECT_COMMA_DECIMAL:
    "逗号小数点 ',' 符合 ISO 8601-1，但不符合 RFC 3339。",
  warn_DIALECT_SIGNED_DURATION:
    "带正负号的持续时间属于 ISO 8601-2 扩展语法。",
  warn_DURATION_VARIABLE_CALENDAR_UNITS:
    "持续时间包含年/月变动单位，需绑定锚点日期方可精确换算。",
  warn_DURATION_FIXED_24H_NO_DST:
    "固定单位总秒数按 1 天 = 86,400 秒纯日历口径计算（不含夏令时跳变）。",
  warn_INTERVAL_MIXED_OFFSET:
    "时间间隔起止端点混用了带偏移时刻与无偏移浮动时间。",
  warn_INTERVAL_PREVIEW_TRUNCATED:
    "重复间隔展开预览已按 20 条上限安全截断。",
  warn_BOM_IGNORED: "已自动忽略输入开头的 UTF-8 BOM (U+FEFF)。",

  // Errors (zero raw input echo!)
  err_EMPTY_INPUT: "输入为空，请输入待解析的 ISO 8601 字符串。",
  err_INPUT_TOO_LONG: "单条输入超过 {{max}} 字符上限。",
  err_BATCH_TOO_LARGE: "批量输入超过 512 KiB 体积上限。",
  err_BATCH_LINE_LIMIT_EXCEEDED: "批量输入超过 {{max}} 行上限。",
  err_INVALID_RAW_SURROGATE: "输入包含未配对的 UTF-16 代理项字符。",
  err_LEADING_OR_TRAILING_WHITESPACE:
    "单条模式下不允许首尾空白字符，请移除后再解析。",
  err_INVALID_SYNTAX: "高亮位置存在非法 ISO 8601 语法。",
  err_YEAR_OUT_OF_RANGE: "年份超出当前支持的 0001–9999 公历范围。",
  err_INVALID_CALENDAR_DATE:
    "非法公历日期（月份或当月天数不存在，已禁用静默进位）。",
  err_INVALID_ISO_WEEK:
    "非法 ISO 周数（仅允许 01–52，或仅在真实存在第 53 周的 ISO 周年允许 53）。",
  err_INVALID_ISO_WEEKDAY: "非法 ISO 星期编号（仅允许 1=周一 至 7=周日）。",
  err_INVALID_ORDINAL_DAY:
    "非法年内序数日（平年仅允许 001–365，闰年允许 001–366）。",
  err_MIXED_BASIC_EXTENDED:
    "同一表达式内严禁混用基础格式（无分隔符）与扩展格式（含 - / :）。",
  err_INVALID_TIME_COMPONENT: "非法时间分量（小时 00–23，分/秒 00–59）。",
  err_INVALID_24_HOUR: "小时 24 仅允许作为精确日末 24:00:00（分、秒与小数均须为 0）。",
  err_END_OF_DAY_24_FORBIDDEN_IN_RFC3339:
    "RFC 3339 禁止使用 24:00:00 日末表示。",
  err_LEAP_SECOND_DETECTED:
    "检测到闰秒 (:60)：原生 JS Date 与 Unix 时间戳无法精确表示闰秒，已阻断以防静默进位。",
  err_FRACTION_NOT_ON_LOWEST_COMPONENT:
    "小数部分仅允许出现在最低精度的时间分量上。",
  err_FRACTION_TOO_LONG: "小数位数超过 30 位安全上限。",
  err_INVALID_FRACTION: "小数分隔符后缺少有效数字。",
  err_COMMA_FRACTION_FORBIDDEN_IN_RFC3339:
    "RFC 3339 禁止使用逗号 ',' 作为小数分隔符，请改用 '.'。",
  err_INVALID_OFFSET: "非法时区偏移（小时 00–23，分钟 00–59）。",
  err_NEGATIVE_ZERO_OFFSET_FORBIDDEN:
    "严格 ISO 8601-1 禁止 -00:00 偏移（可切换至「RFC 3339 兼容」或「宽松诊断」查看）。",
  err_LOWERCASE_T_FORBIDDEN:
    "严格 ISO 8601-1 禁止小写 't' 分隔符（请使用大写 'T'）。",
  err_SPACE_SEPARATOR_FORBIDDEN:
    "严格 ISO 8601-1 禁止空格分隔日期与时间（请使用大写 'T' 或切换至 RFC 3339）。",
  err_LOWERCASE_Z_FORBIDDEN:
    "严格 ISO 8601-1 禁止小写 'z'（请使用大写 'Z'）。",
  err_RFC3339_REQUIRES_FULL_DATETIME_OFFSET:
    "RFC 3339 要求必须包含完整日期、精确到秒的时间以及显式时区偏移（Z 或 ±HH:mm）。",
  err_RFC3339_FORBIDS_BASIC_OR_ALT_DATE:
    "RFC 3339 仅允许扩展公历日期（YYYY-MM-DD）与扩展时间（HH:mm:ss）。",
  err_RFC3339_FORBIDS_DURATION_OR_INTERVAL:
    "RFC 3339 不包含持续时间与时间间隔（请切换至「ISO 8601 严格」模式）。",
  err_INVALID_ASSUMED_TIMEZONE: "所选假设时区不是有效的 IANA 时区标识。",
  err_DST_GAP_NONEXISTENT_TIME:
    "所选假设时区在该时刻处于夏令时拨快缺口（DST Gap），该本地墙上时间不存在。",
  err_INVALID_DURATION: "非法 ISO 8601 持续时间（Duration）语法。",
  err_DURATION_WEEK_MIXED:
    "严格 ISO 8601 持续时间中，周单位 'W' 不得与 Y/M/D/T 混用。",
  err_DURATION_UNIT_ORDER_OR_DUP:
    "持续时间单位必须按 Y、M、D、T、H、M、S 严格顺序出现且不得重复。",
  err_DURATION_FRACTION_NOT_LAST:
    "持续时间中仅允许最后一个出现的单位携带小数。",
  err_INVALID_INTERVAL: "非法 ISO 8601 时间间隔（Interval）语法。",
  err_REVERSED_INTERVAL: "时间间隔结束时刻早于开始时刻。",

  // Batch mode
  batchPlaceholder:
    "每行粘贴一条 ISO 8601 文本（空行与 # 注释行自动忽略），或拖放本地 .txt / .csv 文件至此…",
  batchImportBtn: "导入 .txt/.csv",
  batchIgnoreComments: "忽略 # 注释行",
  batchFilterAll: "全部",
  batchFilterValid: "有效",
  batchFilterWarning: "警告",
  batchFilterError: "错误",
  batchExportJson: "导出 JSON",
  batchExportCsv: "导出 CSV",
  batchColLine: "行号",
  batchColStatus: "状态",
  batchColKind: "类型",
  batchColNormalized: "规范化输出 / 错误诊断",
  batchColUtc: "UTC 时刻",
  batchColAction: "操作",
  batchEmptyResults: "当前筛选条件下无匹配记录。",
  batchStats: "共 {{lines}} 行 · 有效 {{valid}} · 警告 {{warn}} · 错误 {{err}}",
  cursorPos: "第 {{line}} 行，第 {{col}} 列",
  importSuccessToast: "已载入内存（共 {{lines}} 行）",
  importTooLargeToast: "文件超过 512 KiB 上限。",
  exportSuccessToast: "已导出 {{format}} 报告",
};

export function useIso8601Translation() {
  const { i18n } = useTranslation();
  const locale = i18n.resolvedLanguage === "zh-CN" ? "zh-CN" : "en";
  const dict = locale === "zh-CN" ? ZH : EN;

  const label = (
    key: Iso8601MessageKey,
    vars?: Record<string, string | number>,
  ): string => {
    let text: string = dict[key] ?? EN[key] ?? key;
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        text = text.replaceAll(`{{${k}}}`, String(v));
      }
    }
    return text;
  };

  return { locale, label };
}
