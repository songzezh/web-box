import { useTranslation } from "react-i18next";

const EN = {
  // Modes & toolbar
  modePattern: "Custom Pattern",
  modeIntl: "Intl Builder",
  modeBatch: "Batch",
  targetZoneLabel: "Target TZ",
  sourceZoneLabel: "Source TZ",
  localeLabel: "Locale",
  dialectLabel: "Dialect",
  zoneLocal: "Local",
  zoneUtc: "UTC",
  localeBrowser: "Browser Default",
  dialectDayjs: "Day.js / Moment",
  dialectUts35: "Unicode UTS #35",
  dialectStrftime: "strftime",
  fillNowBtn: "Now",
  examplesBtn: "Examples",
  clearBtn: "Clear",

  // Examples
  exStandardLog: "Standard Log Timestamp (YYYY-MM-DD HH:mm:ss.SSS Z)",
  exIsoWeekTrap: "Year-Boundary Trap (2024-12-30: UTS #35 YYYY vs yyyy)",
  exEscapedChinese: "Chinese Readable Report with Escaped Literals",
  exHttpRfc2822: "HTTP-date / RFC 2822 & Multi-Locale Comparison",
  exBatchSample: "Batch Mixed ISO & Unix Timestamps",

  // Source input
  sourceModeText: "Text (ISO / Unix)",
  sourceModeStructured: "Structured Fields",
  sourcePlaceholder:
    "Enter ISO 8601 date-time or Unix timestamp (e.g. 2026-12-29T18:18:00Z, 1798568280)",
  patternLabel: "Format Pattern",
  patternPlaceholder:
    "Enter format pattern (e.g. YYYY-MM-DD HH:mm:ss.SSS Z) or click tokens below",
  resetPattern: "Default Pattern",
  locateError: "Locate error",
  dstOverlapTitle: "DST Overlap Detected — Select Offset",
  dstOverlapDesc:
    "This floating wall time occurred twice during Daylight Saving fall-back. Choose the intended occurrence:",

  // Structured fields
  fieldYear: "Year",
  fieldMonth: "Month",
  fieldDay: "Day",
  fieldHour: "Hour",
  fieldMinute: "Min",
  fieldSecond: "Sec",
  fieldMs: "ms",

  // Result card & Anatomy
  resultTitle: "Formatted Output",
  resultEmpty:
    "Enter a date/timestamp above or click Now to preview formatted output.",
  anatomyTitle: "Pattern Anatomy",
  anatomyEmpty:
    "Hover or inspect each token segment once a valid pattern is entered.",
  copyBtn: "Copy",
  copiedToast: "Copied to clipboard",
  copyFailedToast: "Clipboard copy failed",
  applyPatternBtn: "Use pattern",
  openInTimestamp: "Timestamp ↗",
  openInWorldClock: "World Clock ↗",
  openInIso8601: "ISO 8601 ↗",
  linkedFromBanner: "Loaded instant from {{source}} (in-memory)",

  // Status bar
  statusUtc: "UTC",
  statusOffset: "Offset",
  statusLocale: "Locale",
  statusDialect: "Dialect",
  statusDst: "DST",
  kindUnixSeconds: "Unix (s)",
  kindUnixMilliseconds: "Unix (ms)",
  kindIsoInstant: "ISO Instant",
  kindIsoFloating: "ISO Floating",
  kindIsoDate: "ISO Date",
  kindStructured: "Structured",

  // Token groups & descriptions
  tokensPanelTitle: "Token Reference (Click to Insert)",
  groupDate: "Year / Quarter / Month / Day",
  groupTime: "Hour / Minute / Second / ms",
  groupWeek: "Weekday / ISO Week",
  groupZone: "Timezone / Unix / Escape",
  escapeHintDayjs: "Escape literal text with [brackets], e.g. [Year:] YYYY",
  escapeHintUts35:
    "Escape literal text with 'single quotes'; use '' for a literal quote",
  escapeHintStrftime: "Escape a literal percent sign with %%",

  tokYear4: "4-digit Gregorian year",
  tokYear2: "2-digit Gregorian year",
  tokIsoWeekYear4: "4-digit ISO week-year",
  tokIsoWeekYear2: "2-digit ISO week-year",
  tokQuarter: "Quarter (1–4)",
  tokQuarterLabel: "Quarter label (Q1–Q4)",
  tokMonthLong: "Full month name (locale)",
  tokMonthShort: "Short month name (locale)",
  tokMonth2: "2-digit month (01–12)",
  tokMonth1: "Month (1–12)",
  tokDayOfYear3: "3-digit day of year (001–366)",
  tokDayOfYear1: "Day of year (1–366)",
  tokDay2: "2-digit day of month (01–31)",
  tokDay1: "Day of month (1–31)",
  tokDaySpacePad: "Space-padded day of month",
  tokDayOrdinal: "Ordinal day (1st, 2nd, 3rd…)",
  tokWeekdayLong: "Full weekday name (locale)",
  tokWeekdayShort: "Short weekday name (locale)",
  tokWeekdayNarrow: "Narrow weekday name (locale)",
  tokWeekdayNum06: "Weekday number (0=Sun..6=Sat)",
  tokIsoWeekday17: "ISO weekday (1=Mon..7=Sun)",
  tokIsoWeek2: "2-digit ISO week (01–53)",
  tokIsoWeek1: "ISO week (1–53)",
  tokHour24Pad: "24h hour (00–23)",
  tokHour24: "24h hour (0–23)",
  tokHour12Pad: "12h hour (01–12)",
  tokHour12: "12h hour (1–12)",
  tokHour1to24Pad: "Hour 01–24",
  tokHour1to24: "Hour 1–24",
  tokMinute2: "2-digit minute (00–59)",
  tokMinute1: "Minute (0–59)",
  tokSecond2: "2-digit second (00–59)",
  tokSecond1: "Second (0–59)",
  tokMillis3: "3-digit milliseconds (000–999)",
  tokMillis2: "2-digit centiseconds (00–99)",
  tokMillis1: "1-digit deciseconds (0–9)",
  tokMicros6: "6-digit microseconds (JS ms precision)",
  tokDayPeriodUpper: "Day period (AM/PM / locale)",
  tokDayPeriodLower: "Day period lowercase (am/pm)",
  tokOffsetColon: "UTC offset with colon (+08:00)",
  tokOffsetCompact: "UTC offset compact (+0800)",
  tokOffsetShort: "UTC offset hours (+08 / +0530)",
  tokOffsetIsoZ: "UTC offset or Z (+08:00 / Z)",
  tokOffsetCompactZ: "Compact offset or Z (+0800 / Z)",
  tokOffsetShortZ: "Short offset or Z (+08 / Z)",
  tokTzShortName: "Short timezone name",
  tokTzLongName: "Long timezone name",
  tokUnixSeconds: "Unix timestamp (seconds)",
  tokUnixMillis: "Unix timestamp (milliseconds)",
  tokIsoDateShortcut: "ISO date (%Y-%m-%d)",
  tokIsoTimeShortcut: "ISO time (%H:%M:%S)",
  tokEscapedLiteral: "Escaped literal",
  tokEscapedQuote: "Escaped single quote (')",
  tokEscapedPercent: "Escaped percent (%)",
  tokLiteral: "Literal text",

  // Standard formats matrix
  matrixTitle: "Standard Formats Matrix",
  fmtIsoZoned: "ISO 8601 (Target TZ)",
  fmtIsoUtc: "ISO 8601 (UTC Z)",
  fmtRfc3339: "RFC 3339",
  fmtHttpDate: "HTTP-date (RFC 9110)",
  fmtRfc2822: "RFC 2822 (Email)",
  fmtSqlDatetime: "SQL DATETIME",
  fmtSlashDatetime: "Slash Datetime",
  fmtLocaleReadable: "Locale Readable",
  fmtFilenameSafe: "Filename Safe",
  fmtUnixSeconds: "Unix Seconds (s)",
  fmtUnixMillis: "Unix Milliseconds (ms)",
  fixedEnBadge: "Fixed EN",

  // Intl builder
  intlOptionsTitle: "Intl.DateTimeFormat Options",
  intlDateStyle: "dateStyle",
  intlTimeStyle: "timeStyle",
  intlHourCycle: "hourCycle",
  intlCalendar: "calendar",
  intlTimeZoneName: "timeZoneName",
  intlOptNone: "none",
  intlOptAuto: "auto",
  intlCompareTitle: "Multi-Locale Live Comparison",
  intlSnippetTitle: "Zero-Dependency JS / TS Snippet",
  intlTzNameHint:
    "Note: ECMAScript Intl forbids combining timeZoneName with dateStyle/timeStyle; set both styles to none to enable timeZoneName.",

  // Batch mode
  batchInputTitle: "Batch Input (One Timestamp or ISO String per Line)",
  batchPlaceholder:
    "Paste one Unix timestamp or ISO 8601 string per line...\nLines starting with # or // are ignored when enabled.",
  batchFormatWith: "Format With",
  batchUsePattern: "Custom Pattern",
  batchUseIntl: "Intl Options",
  batchIgnoreComments: "Ignore # / // comments",
  batchImportFile: "Import .txt/.csv",
  batchDropHint: "Drop .txt / .csv file here (pure in-memory)",
  batchFilterAll: "All",
  batchFilterOk: "Valid",
  batchFilterAmbiguous: "Ambiguous",
  batchFilterError: "Errors",
  batchCopyAll: "Copy All Valid",
  batchExportJson: "Export JSON",
  batchExportCsv: "Export CSV",
  batchColLine: "Ln",
  batchColStatus: "Status",
  batchColOutput: "Formatted Output / Error",
  batchColUtc: "UTC ISO",
  batchEmptyResult:
    "Enter multiline timestamps or ISO strings on the left to batch format.",
  batchFileTooLarge: "Selected file exceeds the 512 KiB batch limit.",
  batchFileReadFailed: "Failed to read the selected local file.",
  batchCopiedLines: "Copied {{count}} formatted lines",
  batchNothingToCopy: "No valid formatted rows to copy",
  exportSuccessToast: "Report exported",

  // Warnings
  warnUts35WeekYear:
    "UTS #35 Warning: 'YYYY' is ISO week-year, which can differ from Gregorian year 'yyyy' around New Year (e.g. 2024-12-30 -> 2025). Use 'yyyy' for calendar year.",
  warnUts35DayOfYear:
    "UTS #35 Warning: 'DD' is day-of-year (001–366), not day-of-month. Use 'dd' for day of month.",
  warnBomStripped: "UTF-8 BOM was stripped from the beginning of the input.",
  warnOrdinalFallback:
    "Token 'Do' uses English ordinals; non-English locale applied localized fallback.",
  warnStrftimeMicros:
    "Token '%f' padded with 000 because JavaScript Date has millisecond precision.",
  warnSubmsTruncated:
    "Input had sub-millisecond digits; JavaScript Date truncates to millisecond precision.",
  warnIntlTzNameIgnored:
    "timeZoneName is ignored while dateStyle or timeStyle is active (ECMAScript Intl rule).",

  // Errors (ZERO raw input echo!)
  errEmptyInput: "Please enter a date/time or Unix timestamp first.",
  errEmptyPattern: "Format pattern cannot be empty.",
  errInputTooLong: "Input exceeds the maximum length of {{limit}} characters.",
  errPatternTooLong:
    "Pattern exceeds the maximum length of {{limit}} characters.",
  errInvalidTimezone:
    "Selected timezone is not a valid IANA timezone identifier.",
  errInvalidLocale:
    "Selected locale identifier is not supported by this browser.",
  errInvalidInputFormat:
    "Unrecognized date/time or Unix timestamp format. Enter an ISO 8601 string or numeric Unix timestamp.",
  errInvalidCalendarDate:
    "Invalid calendar date (for example, Feb 29 in a non-leap year or Apr 31).",
  errYearOutOfRange:
    "Year is out of the supported Gregorian range (0001–9999).",
  errLeapSecondUnsupported:
    "Leap second (:60) is not supported because JavaScript Date and Unix timestamps cannot represent leap seconds.",
  errDstGap:
    "This local wall time does not exist in the selected source timezone due to a Daylight Saving Time spring-forward gap.",
  errUnclosedBracket:
    "Unclosed escape bracket '[' in pattern at position {{pos}}.",
  errUnclosedQuote:
    "Unclosed escape single quote (') in pattern at position {{pos}}.",
  errTrailingPercent:
    "Incomplete trailing '%' directive at end of strftime pattern (position {{pos}}).",
  errUnsupportedStrftime:
    "Unsupported strftime directive at position {{pos}}. Use %% for a literal percent sign.",
  errBatchEmpty: "Batch input is empty.",
  errBatchTooLarge: "Batch input exceeds the 512 KiB size limit.",
  errBatchTooManyLines:
    "Batch input exceeds the maximum limit of {{limit}} lines.",
} as const;

export type DateFormatterMessageKey = keyof typeof EN;

const ZH_CN: Record<DateFormatterMessageKey, string> = {
  // Modes & toolbar
  modePattern: "自定义模板",
  modeIntl: "Intl 构造器",
  modeBatch: "批量格式化",
  targetZoneLabel: "目标时区",
  sourceZoneLabel: "源时区",
  localeLabel: "语言 Locale",
  dialectLabel: "模板方言",
  zoneLocal: "本地时区",
  zoneUtc: "UTC",
  localeBrowser: "浏览器当前 Locale",
  dialectDayjs: "Day.js / Moment",
  dialectUts35: "Unicode UTS #35",
  dialectStrftime: "strftime",
  fillNowBtn: "填入当前时间",
  examplesBtn: "加载示例",
  clearBtn: "清空",

  // Examples
  exStandardLog: "标准日志时间戳（YYYY-MM-DD HH:mm:ss.SSS Z）",
  exIsoWeekTrap: "跨年 ISO 周边界陷阱（2024-12-30：UTS #35 YYYY vs yyyy）",
  exEscapedChinese: "带字面量转义的中文可读报表模板",
  exHttpRfc2822: "HTTP-date / RFC 2822 与多 Locale 对比",
  exBatchSample: "多行混合 ISO 与 Unix 时间戳批量格式化",

  // Source input
  sourceModeText: "文本解析（ISO / Unix）",
  sourceModeStructured: "结构化日期时间",
  sourcePlaceholder:
    "粘贴 ISO 8601 字符串或 Unix 时间戳（如 2026-12-29T18:18:00Z、1798568280）",
  patternLabel: "格式模板",
  patternPlaceholder:
    "输入格式模板（如 YYYY-MM-DD HH:mm:ss.SSS Z），或点击下方令牌快捷插入",
  resetPattern: "恢复默认模板",
  locateError: "定位错误位置",
  dstOverlapTitle: "检测到夏令时回拨重叠（DST Overlap）— 请选择偏移",
  dstOverlapDesc:
    "该无偏移墙上时间在夏令时回拨期间出现了两次，请点选实际对应的偏移时刻：",

  // Structured fields
  fieldYear: "年",
  fieldMonth: "月",
  fieldDay: "日",
  fieldHour: "时",
  fieldMinute: "分",
  fieldSecond: "秒",
  fieldMs: "毫秒",

  // Result card & Anatomy
  resultTitle: "实时格式化结果",
  resultEmpty:
    "请在上方输入日期/时间戳，或点击「填入当前时间」预览格式化结果。",
  anatomyTitle: "模板词元解剖（Pattern Anatomy）",
  anatomyEmpty: "输入有效模板后，可在此逐段查看每个令牌的原始写法与渲染值。",
  copyBtn: "复制",
  copiedToast: "已复制到剪贴板",
  copyFailedToast: "复制失败，请手动选择复制",
  applyPatternBtn: "套用模板",
  openInTimestamp: "时间戳 ↗",
  openInWorldClock: "世界时钟 ↗",
  openInIso8601: "ISO 8601 ↗",
  linkedFromBanner: "已通过纯内存联动载入来自 {{source}} 的时刻",

  // Status bar
  statusUtc: "UTC 基准",
  statusOffset: "目标偏移",
  statusLocale: "生效 Locale",
  statusDialect: "方言",
  statusDst: "夏令时 DST",
  kindUnixSeconds: "Unix 秒",
  kindUnixMilliseconds: "Unix 毫秒",
  kindIsoInstant: "ISO 精确时刻",
  kindIsoFloating: "ISO 浮动时间",
  kindIsoDate: "ISO 日期",
  kindStructured: "结构化时间",

  // Token groups & descriptions
  tokensPanelTitle: "快捷令牌速查（点击插入光标处）",
  groupDate: "年 / 季 / 月 / 日",
  groupTime: "时 / 分 / 秒 / 毫秒",
  groupWeek: "星期 / ISO 周",
  groupZone: "时区 / 时间戳 / 转义",
  escapeHintDayjs: "使用 [方括号] 转义字面量，例如 [Year:] YYYY",
  escapeHintUts35: "使用 '单引号' 转义字面量；连续两个单引号 '' 输出单个单引号",
  escapeHintStrftime: "使用 %% 输出单个百分号 %",

  tokYear4: "4 位公历年",
  tokYear2: "2 位公历年",
  tokIsoWeekYear4: "4 位 ISO 周年",
  tokIsoWeekYear2: "2 位 ISO 周年",
  tokQuarter: "季度（1–4）",
  tokQuarterLabel: "季度标签（Q1–Q4）",
  tokMonthLong: "月份全称（按 Locale）",
  tokMonthShort: "月份缩写（按 Locale）",
  tokMonth2: "2 位补零月份（01–12）",
  tokMonth1: "月份（1–12）",
  tokDayOfYear3: "3 位年序数日（001–366）",
  tokDayOfYear1: "年序数日（1–366）",
  tokDay2: "2 位补零月内日（01–31）",
  tokDay1: "月内日（1–31）",
  tokDaySpacePad: "空格补齐月内日",
  tokDayOrdinal: "序数日（1st / 2nd / 本地化）",
  tokWeekdayLong: "星期全称（按 Locale）",
  tokWeekdayShort: "星期缩写（按 Locale）",
  tokWeekdayNarrow: "星期窄写（按 Locale）",
  tokWeekdayNum06: "星期序号（0=周日..6=周六）",
  tokIsoWeekday17: "ISO 星期（1=周一..7=周日）",
  tokIsoWeek2: "2 位补零 ISO 周（01–53）",
  tokIsoWeek1: "ISO 周（1–53）",
  tokHour24Pad: "24 小时制（00–23）",
  tokHour24: "24 小时制（0–23）",
  tokHour12Pad: "12 小时制（01–12）",
  tokHour12: "12 小时制（1–12）",
  tokHour1to24Pad: "1–24 小时制补零（01–24）",
  tokHour1to24: "1–24 小时制（1–24）",
  tokMinute2: "2 位补零分钟（00–59）",
  tokMinute1: "分钟（0–59）",
  tokSecond2: "2 位补零秒（00–59）",
  tokSecond1: "秒（0–59）",
  tokMillis3: "3 位毫秒（000–999）",
  tokMillis2: "2 位百分秒（00–99）",
  tokMillis1: "1 位十分秒（0–9）",
  tokMicros6: "6 位微秒（JS 毫秒精度补零）",
  tokDayPeriodUpper: "昼夜标记（AM/PM / 本地化）",
  tokDayPeriodLower: "小写昼夜标记（am/pm）",
  tokOffsetColon: "带冒号 UTC 偏移（+08:00）",
  tokOffsetCompact: "紧凑 UTC 偏移（+0800）",
  tokOffsetShort: "短 UTC 偏移（+08 / +0530）",
  tokOffsetIsoZ: "UTC 偏移或 Z（+08:00 / Z）",
  tokOffsetCompactZ: "紧凑偏移或 Z（+0800 / Z）",
  tokOffsetShortZ: "短偏移或 Z（+08 / Z）",
  tokTzShortName: "时区短名称",
  tokTzLongName: "时区长名称",
  tokUnixSeconds: "Unix 秒级时间戳",
  tokUnixMillis: "Unix 毫秒时间戳",
  tokIsoDateShortcut: "ISO 日期简写（%Y-%m-%d）",
  tokIsoTimeShortcut: "ISO 时间简写（%H:%M:%S）",
  tokEscapedLiteral: "转义字面量",
  tokEscapedQuote: "转义单引号（'）",
  tokEscapedPercent: "转义百分号（%）",
  tokLiteral: "普通字面量",

  // Standard formats matrix
  matrixTitle: "常用标准格式速查矩阵",
  fmtIsoZoned: "ISO 8601（目标时区偏移）",
  fmtIsoUtc: "ISO 8601（UTC Z）",
  fmtRfc3339: "RFC 3339",
  fmtHttpDate: "HTTP-date（RFC 9110）",
  fmtRfc2822: "RFC 2822（邮件头）",
  fmtSqlDatetime: "SQL DATETIME",
  fmtSlashDatetime: "斜杠通用格式",
  fmtLocaleReadable: "本地化可读完整格式",
  fmtFilenameSafe: "文件名安全格式",
  fmtUnixSeconds: "Unix 秒（s）",
  fmtUnixMillis: "Unix 毫秒（ms）",
  fixedEnBadge: "固定英文",

  // Intl builder
  intlOptionsTitle: "原生 Intl.DateTimeFormat 选项配置",
  intlDateStyle: "dateStyle（日期风格）",
  intlTimeStyle: "timeStyle（时间风格）",
  intlHourCycle: "hourCycle（小时制）",
  intlCalendar: "calendar（日历系统）",
  intlTimeZoneName: "timeZoneName（时区名）",
  intlOptNone: "不设置（none）",
  intlOptAuto: "自动（auto）",
  intlCompareTitle: "多 Locale 横向实时对比",
  intlSnippetTitle: "零依赖 JS / TS 代码片段（可直接复制）",
  intlTzNameHint:
    "提示：ECMAScript 规范禁止同时设置 timeZoneName 与 dateStyle/timeStyle；将两者设为「不设置」后即可启用 timeZoneName。",

  // Batch mode
  batchInputTitle: "批量输入（每行一条时间戳或 ISO 8601 字符串）",
  batchPlaceholder:
    "每行粘贴一个 Unix 时间戳或 ISO 8601 字符串...\n开启忽略注释后，以 # 或 // 开头的行将被跳过。",
  batchFormatWith: "批量输出模式",
  batchUsePattern: "按当前模板",
  batchUseIntl: "按 Intl 选项",
  batchIgnoreComments: "忽略 # / // 注释行",
  batchImportFile: "导入 .txt/.csv",
  batchDropHint: "支持拖放 .txt / .csv 文件（纯内存读取）",
  batchFilterAll: "全部",
  batchFilterOk: "成功",
  batchFilterAmbiguous: "重叠歧义",
  batchFilterError: "错误",
  batchCopyAll: "复制全部有效结果",
  batchExportJson: "导出 JSON",
  batchExportCsv: "导出 CSV",
  batchColLine: "行号",
  batchColStatus: "状态",
  batchColOutput: "格式化结果 / 错误说明",
  batchColUtc: "UTC ISO",
  batchEmptyResult: "请在左侧输入多行时间戳或 ISO 字符串以执行批量格式化。",
  batchFileTooLarge: "所选文件超过 512 KiB 批量上限。",
  batchFileReadFailed: "读取本地文件失败。",
  batchCopiedLines: "已复制 {{count}} 条有效格式化结果",
  batchNothingToCopy: "暂无可复制的有效结果",
  exportSuccessToast: "报告已导出",

  // Warnings
  warnUts35WeekYear:
    "UTS #35 易混提示：'YYYY' 表示 ISO 周年，跨年周可能与公历年 'yyyy' 不一致（如 2024-12-30 输出 2025），常规公历年请使用 'yyyy'。",
  warnUts35DayOfYear:
    "UTS #35 易混提示：'DD' 表示年内序数日（001–366），并非月内日；常规月内日期请使用 'dd'。",
  warnBomStripped: "已自动忽略输入开头的 UTF-8 BOM 标记。",
  warnOrdinalFallback:
    "令牌 'Do' 原生为英文序数日，当前非英文 Locale 已采用本地化降级展示。",
  warnStrftimeMicros:
    "令牌 '%f' 后三位补零，因 JavaScript Date 仅支持毫秒精度。",
  warnSubmsTruncated:
    "输入包含亚毫秒小数位，JavaScript Date 已按毫秒精度截断。",
  warnIntlTzNameIgnored:
    "由于已启用 dateStyle 或 timeStyle，按 ECMAScript 规范已忽略 timeZoneName。",

  // Errors (ZERO raw input echo!)
  errEmptyInput: "请先输入日期时间或 Unix 时间戳。",
  errEmptyPattern: "格式模板不能为空。",
  errInputTooLong: "输入超过单条最大长度限制（{{limit}} 字符）。",
  errPatternTooLong: "格式模板超过最大长度限制（{{limit}} 字符）。",
  errInvalidTimezone: "所选时区不是有效的 IANA 时区标识。",
  errInvalidLocale: "当前浏览器不支持所选的 Locale 标识。",
  errInvalidInputFormat:
    "无法识别的日期时间或时间戳格式，请输入合法的 ISO 8601 字符串或十进制 Unix 时间戳。",
  errInvalidCalendarDate:
    "非法公历日期（例如平年 2 月 29 日或 4 月 31 日，禁止静默进位）。",
  errYearOutOfRange: "年份超出支持的公历范围（0001–9999）。",
  errLeapSecondUnsupported:
    "不支持闰秒（:60），因原生 JavaScript Date 与 Unix 时间戳无法表示闰秒。",
  errDstGap: "该本地墙上时间因夏令时拨快跳变（DST Gap）在所选源时区中不存在。",
  errUnclosedBracket: "模板第 {{pos}} 个字符处存在未闭合的转义方括号 '['。",
  errUnclosedQuote: "模板第 {{pos}} 个字符处存在未闭合的转义单引号 (')。",
  errTrailingPercent:
    "strftime 模板末尾第 {{pos}} 个字符处存在孤立的 '%' 指示符。",
  errUnsupportedStrftime:
    "strftime 模板第 {{pos}} 个字符处存在不支持的 '%' 指示符；如需字面百分号请使用 %%。",
  errBatchEmpty: "批量输入内容为空。",
  errBatchTooLarge: "批量输入超过 512 KiB 大小上限。",
  errBatchTooManyLines: "批量输入超过最大行数上限（{{limit}} 行）。",
};

export function useDateFormatterTranslation() {
  const { i18n } = useTranslation();
  const isZh = i18n.language === "zh-CN";
  const dict = isZh ? ZH_CN : EN;

  const label = (
    key: DateFormatterMessageKey,
    vars?: Record<string, string | number>,
  ): string => {
    let text: string = dict[key] ?? EN[key] ?? key;
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        text = text.replace(new RegExp(`\\{\\{${k}\\}\\}`, "g"), String(v));
      }
    }
    return text;
  };

  return { label, isZh };
}
