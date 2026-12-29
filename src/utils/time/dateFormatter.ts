/**
 * @file Zero-dependency pure-TypeScript date formatting engine for T-50 (Date Formatter).
 *
 * Strictly honors SRS-06 (FR-118 / FR-119), FDS-06, and SDD-T50:
 * - Zero native Date string parsing of user input
 * - Zero chained String.prototype.replace formatting (strict single-pass longest-match lexer)
 * - Zero external date libraries (Moment / Day.js / date-fns / Luxon)
 * - Zero DOM/React dependencies, zero console logging, zero persistence, zero raw-input echoing in errors
 * - Reuses shared pure time infrastructure: engine.ts, dateDiff.ts, iso8601.ts, timestampEngine.ts, navigationState.ts
 *
 * T-50 日期格式化纯函数引擎：三大模板方言单趟最长匹配词法扫描、转义与易混令牌诊断、
 * 精确时区与多 Locale 渲染、标准格式速查矩阵、原生 Intl.DateTimeFormat 构造器与批量报告导出。
 */

import {
  MAX_YEAR,
  MIN_YEAR,
  fromEpochDay,
  getDayOfYear,
  getDaysInMonth,
  getIsoWeek,
  getQuarter,
  getWeekday,
  toEpochDay,
} from "./dateDiff.ts";
import {
  detectLocalTimeZone,
  formatIsoOffset,
  getTimeZoneLongName,
  getTimeZoneShortName,
  isDstActive,
  isValidTimeZone,
  resolveWallTime,
} from "./engine.ts";
import { parseIso8601 } from "./iso8601.ts";
import {
  MAX_SAFE_TIME_INSTANT_MS,
  MIN_SAFE_TIME_INSTANT_MS,
} from "./navigationState.ts";
import {
  convertUnixTimestamp,
  detectBatchTimestampUnit,
} from "./timestampEngine.ts";
import type { WallTimeCandidate } from "./types.ts";

// ---------------------------------------------------------------------------
// Candidate A-013 / A-016 Boundary Constants & Whitelists
// ---------------------------------------------------------------------------

export const DATE_FORMATTER_MIN_YEAR = MIN_YEAR;
export const DATE_FORMATTER_MAX_YEAR = MAX_YEAR;
export const MAX_PATTERN_CHARS = 256;
export const MAX_FORMATTER_INPUT_CHARS = 512;
export const MAX_FORMATTER_BATCH_BYTES = 512 * 1024; // 512 KiB
export const MAX_FORMATTER_BATCH_LINES = 5000;

export const DATE_FORMATTER_CANDIDATE_LIMITS = {
  minYear: DATE_FORMATTER_MIN_YEAR,
  maxYear: DATE_FORMATTER_MAX_YEAR,
  maxPatternChars: MAX_PATTERN_CHARS,
  maxSingleInputChars: MAX_FORMATTER_INPUT_CHARS,
  maxBatchInputBytes: MAX_FORMATTER_BATCH_BYTES,
  maxBatchLines: MAX_FORMATTER_BATCH_LINES,
} as const;

export const FORMAT_DIALECTS = [
  "dayjs-moment",
  "unicode-uts35",
  "strftime",
] as const;

export type FormatDialect = (typeof FORMAT_DIALECTS)[number];

export const FORMAT_LOCALES = [
  "browser",
  "zh-CN",
  "zh-TW",
  "en-US",
  "en-GB",
  "ja-JP",
  "ko-KR",
  "de-DE",
  "fr-FR",
  "es-ES",
  "ar-SA",
] as const;

export type FormatLocaleOption = (typeof FORMAT_LOCALES)[number];

export const DEFAULT_PATTERNS_BY_DIALECT: Record<FormatDialect, string> = {
  "dayjs-moment": "YYYY-MM-DD HH:mm:ss.SSS Z",
  "unicode-uts35": "yyyy-MM-dd HH:mm:ss.SSS XXX",
  strftime: "%Y-%m-%d %H:%M:%S %z",
};

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type DateFormatterErrorCode =
  | "EMPTY_INPUT"
  | "EMPTY_PATTERN"
  | "INPUT_TOO_LONG"
  | "PATTERN_TOO_LONG"
  | "INVALID_TIMEZONE"
  | "INVALID_LOCALE"
  | "INVALID_INPUT_FORMAT"
  | "INVALID_CALENDAR_DATE"
  | "YEAR_OUT_OF_RANGE"
  | "LEAP_SECOND_UNSUPPORTED"
  | "DST_GAP"
  | "UNCLOSED_ESCAPE_BRACKET"
  | "UNCLOSED_ESCAPE_QUOTE"
  | "TRAILING_PERCENT"
  | "UNSUPPORTED_STRFTIME_SPECIFIER"
  | "BATCH_EMPTY"
  | "BATCH_TOO_LARGE"
  | "BATCH_TOO_MANY_LINES";

export type DateFormatterWarningCode =
  | "UTS35_WEEK_YEAR_CONFUSION"
  | "UTS35_DAY_OF_YEAR_CONFUSION"
  | "BOM_STRIPPED"
  | "ORDINAL_NON_ENGLISH_FALLBACK"
  | "STRFTIME_MICROSECOND_JS_MS_PRECISION"
  | "SUBMILLISECOND_TRUNCATED"
  | "INTL_TIMEZONE_NAME_IGNORED_WITH_STYLE";

export interface DateFormatterError {
  code: DateFormatterErrorCode;
  /** 1-based start position (UTF-16 index + 1) when applicable */
  position?: number;
  /** 0-based start offset in pattern or input */
  start?: number;
  /** 0-based exclusive end offset in pattern or input */
  end?: number;
  /** Which field caused the error */
  field: "input" | "pattern" | "timezone" | "locale" | "batch";
  /** Safe numeric limit value when applicable (never raw user input) */
  limit?: number;
}

export interface DateFormatterWarning {
  code: DateFormatterWarningCode;
  start?: number;
  end?: number;
  token?: string;
}

export type SegmentKind = "token" | "literal" | "escaped";

export interface FormatSegment {
  kind: SegmentKind;
  raw: string;
  rendered: string;
  descriptionKey: string;
  start: number;
  end: number;
}

export type DetectedSourceKind =
  | "unix-seconds"
  | "unix-milliseconds"
  | "iso8601-instant"
  | "iso8601-floating"
  | "iso8601-date"
  | "structured";

export interface ParsedSourceSuccess {
  ok: true;
  instantMs: number;
  detectedKind: DetectedSourceKind;
  resolvedSourceTimeZone: string;
  fractionalRaw?: string;
  dstCandidates?: WallTimeCandidate[];
  selectedCandidateIndex?: number;
  warnings: DateFormatterWarning[];
}

export interface ParsedSourceFailure {
  ok: false;
  error: DateFormatterError;
}

export type ParsedSourceResult = ParsedSourceSuccess | ParsedSourceFailure;

export interface StructuredDateInput {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  millisecond: number;
}

export interface ZonedDateParts {
  instantMs: number;
  timeZone: string;
  locale: string;
  year: number;
  month: number;
  day: number;
  hour: number;
  hour12: number;
  isPm: boolean;
  minute: number;
  second: number;
  millisecond: number;
  /** 0 = Sunday .. 6 = Saturday */
  weekday: number;
  /** 1 = Monday .. 7 = Sunday */
  isoWeekday: number;
  quarter: number;
  dayOfYear: number;
  isoWeekYear: number;
  isoWeek: number;
  offsetMinutes: number;
  isDst: boolean;
  monthLong: string;
  monthShort: string;
  monthNarrow: string;
  weekdayLong: string;
  weekdayShort: string;
  weekdayNarrow: string;
  dayPeriod: string;
  tzShortName: string;
  tzLongName: string;
}

export interface PatternFormatOptions {
  dialect: FormatDialect;
  timeZone: string;
  locale: string;
  fractionalRaw?: string;
}

export interface PatternFormatSuccess {
  ok: true;
  formatted: string;
  segments: FormatSegment[];
  warnings: DateFormatterWarning[];
  parts: ZonedDateParts;
}

export interface PatternFormatFailure {
  ok: false;
  error: DateFormatterError;
}

export type PatternFormatResult = PatternFormatSuccess | PatternFormatFailure;

export type TokenGroupId = "date" | "time" | "week" | "zone";

export interface DialectTokenSpec {
  token: string;
  group: TokenGroupId;
  descriptionKey: string;
  examplePattern?: string;
}

export interface StandardFormatEntry {
  id:
    | "iso8601-zoned"
    | "iso8601-utc"
    | "rfc3339"
    | "http-date"
    | "rfc2822"
    | "sql-datetime"
    | "slash-datetime"
    | "locale-readable"
    | "filename-safe"
    | "unix-seconds"
    | "unix-milliseconds";
  value: string;
  /** Optional pattern in dayjs-moment / uts35 / strftime for "Apply as pattern" */
  applicablePattern?: Record<FormatDialect, string>;
  fixedEnglish?: boolean;
}

export type IntlStyleOption = "none" | "full" | "long" | "medium" | "short";
export type IntlHourCycleOption = "auto" | "h12" | "h23" | "h24";
export type IntlCalendarOption =
  | "auto"
  | "gregory"
  | "chinese"
  | "japanese"
  | "roc"
  | "islamic";
export type IntlTimeZoneNameOption =
  | "none"
  | "short"
  | "long"
  | "shortOffset"
  | "longOffset";

export interface IntlBuilderOptions {
  locale: string;
  timeZone: string;
  dateStyle: IntlStyleOption;
  timeStyle: IntlStyleOption;
  hourCycle: IntlHourCycleOption;
  calendar: IntlCalendarOption;
  timeZoneName: IntlTimeZoneNameOption;
}

export interface IntlBuilderResult {
  ok: true;
  formatted: string;
  resolvedLocale: string;
  resolvedOptions: Intl.DateTimeFormatOptions;
  snippet: string;
  comparisons: Array<{ locale: string; formatted: string }>;
  warnings: DateFormatterWarning[];
}

export interface IntlBuilderFailure {
  ok: false;
  error: DateFormatterError;
}

export type IntlBuilderOutcome = IntlBuilderResult | IntlBuilderFailure;

export type DateFormatterBatchRowStatus = "ok" | "error" | "ambiguous";

export interface DateFormatterBatchRow {
  line: number;
  status: DateFormatterBatchRowStatus;
  detectedKind?: DetectedSourceKind;
  formatted?: string;
  utcIso?: string;
  unixMilliseconds?: number;
  warnings: DateFormatterWarningCode[];
  errorCode?: DateFormatterErrorCode;
  errorColumn?: number;
}

export interface DateFormatterBatchOptions {
  mode: "pattern" | "intl";
  sourceTimeZone: string;
  targetTimeZone: string;
  locale: string;
  dialect: FormatDialect;
  pattern: string;
  intlOptions?: IntlBuilderOptions;
  ignoreComments?: boolean;
}

export interface DateFormatterBatchSuccess {
  ok: true;
  rows: DateFormatterBatchRow[];
  totalLines: number;
  processedLines: number;
  okCount: number;
  ambiguousCount: number;
  errorCount: number;
  skippedCount: number;
  bomStripped: boolean;
  warnings: DateFormatterWarning[];
}

export interface DateFormatterBatchFailure {
  ok: false;
  error: DateFormatterError;
}

export type DateFormatterBatchResult =
  | DateFormatterBatchSuccess
  | DateFormatterBatchFailure;

// ---------------------------------------------------------------------------
// Internal Helpers & Caches
// ---------------------------------------------------------------------------

const MS_PER_DAY = 86_400_000;
const EN_WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const EN_MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const intlFormatterCache = new Map<string, Intl.DateTimeFormat>();
const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

const pad2 = (n: number): string => String(Math.trunc(n)).padStart(2, "0");
const pad3 = (n: number): string => String(Math.trunc(n)).padStart(3, "0");
const pad4 = (n: number): string => String(Math.trunc(n)).padStart(4, "0");

function getCachedIntlFormatter(
  locale: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  let fmt = intlFormatterCache.get(key);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(locale, options);
    intlFormatterCache.set(key, fmt);
  }
  return fmt;
}

export function detectBrowserLocale(): string {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().locale;
    if (resolved && typeof resolved === "string") return resolved;
  } catch {
    // Fallback below
  }
  return "en-US";
}

export function resolveLocaleOption(option: string): string {
  if (option === "browser" || !option) {
    return detectBrowserLocale();
  }
  return option;
}

export function isValidLocale(locale: string): boolean {
  if (!locale || typeof locale !== "string" || locale.trim() !== locale) {
    return false;
  }
  try {
    Intl.getCanonicalLocales(locale);
    new Intl.DateTimeFormat(locale);
    return true;
  } catch {
    return false;
  }
}

export function resolveTimeZoneOption(tz: string): string {
  if (tz === "local") return detectLocalTimeZone();
  if (tz === "UTC") return "Etc/UTC";
  return tz;
}

function isUtcZone(tz: string): boolean {
  return tz === "UTC" || tz === "Etc/UTC" || tz === "GMT" || tz === "Etc/GMT";
}

function getEnglishOrdinal(day: number): string {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

function formatOffsetCompact(offsetMinutes: number): string {
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMinutes);
  return `${sign}${pad2(Math.floor(abs / 60))}${pad2(abs % 60)}`;
}

function formatOffsetShortHours(offsetMinutes: number): string {
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMinutes);
  const hours = Math.floor(abs / 60);
  const mins = abs % 60;
  return mins === 0
    ? `${sign}${pad2(hours)}`
    : `${sign}${pad2(hours)}${pad2(mins)}`;
}

function getUtf8ByteLength(text: string): number {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(text).length;
  }
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code <= 0x7f) bytes += 1;
    else if (code <= 0x7ff) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i += 1;
    } else bytes += 3;
  }
  return bytes;
}

// ---------------------------------------------------------------------------
// Exact Target Timezone Parts Extraction (Low-Year & Midnight h23 Safe)
// ---------------------------------------------------------------------------

/**
 * Extract exact wall-clock, Gregorian, ISO-week, offset, and localized parts for an instant
 * in a target IANA timezone and locale.
 * - Immune to JS Date.UTC(0..99) +1900 trap
 * - Explicitly normalizes midnight hour === 24 -> 0
 */
export function extractZonedDateParts(
  instantMs: number,
  targetTimeZone: string,
  localeOption: string,
): ZonedDateParts {
  const resolvedTz = resolveTimeZoneOption(targetTimeZone);
  const resolvedLocale = resolveLocaleOption(localeOption);
  const truncatedMs = Math.trunc(instantMs);
  const millisecond = ((truncatedMs % 1000) + 1000) % 1000;

  let year: number;
  let month: number;
  let day: number;
  let hour: number;
  let minute: number;
  let second: number;
  let offsetMinutes: number;
  let isDst: boolean;

  if (isUtcZone(resolvedTz)) {
    const epochDay = Math.floor(truncatedMs / MS_PER_DAY);
    const civil = fromEpochDay(epochDay);
    let rem = truncatedMs - epochDay * MS_PER_DAY;
    hour = Math.floor(rem / 3_600_000);
    rem -= hour * 3_600_000;
    minute = Math.floor(rem / 60_000);
    rem -= minute * 60_000;
    second = Math.floor(rem / 1000);
    year = civil.year;
    month = civil.month;
    day = civil.day;
    offsetMinutes = 0;
    isDst = false;
  } else {
    const date = new Date(truncatedMs);
    const fmt = getCachedIntlFormatter("en-US", {
      timeZone: resolvedTz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    const rawParts = fmt.formatToParts(date);
    year = 1970;
    month = 1;
    day = 1;
    hour = 0;
    minute = 0;
    second = 0;
    for (const part of rawParts) {
      if (part.type === "year") year = Number(part.value);
      else if (part.type === "month") month = Number(part.value);
      else if (part.type === "day") day = Number(part.value);
      else if (part.type === "hour") {
        const parsedHour = Number(part.value);
        // Defensive midnight 24 -> 0 normalization
        hour = parsedHour === 24 ? 0 : parsedHour % 24;
      } else if (part.type === "minute") minute = Number(part.value);
      else if (part.type === "second") second = Number(part.value);
    }

    // Pure Gregorian epoch-day math prevents JS Date.UTC(0..99) +1900 trap
    const zonedAsUtcMs =
      toEpochDay({ year, month, day }) * MS_PER_DAY +
      hour * 3_600_000 +
      minute * 60_000 +
      second * 1000;
    const wholeSecondsMs = Math.floor(truncatedMs / 1000) * 1000;
    offsetMinutes = Math.round((zonedAsUtcMs - wholeSecondsMs) / 60_000);
    isDst = year >= 1900 ? isDstActive(truncatedMs, resolvedTz) : false;
  }

  const civilDate = { year, month, day };
  const epochDay = toEpochDay(civilDate);
  const weekday = getWeekday(epochDay); // 0=Sun..6=Sat
  const isoWeekday = ((weekday + 6) % 7) + 1; // 1=Mon..7=Sun
  const quarter = getQuarter(civilDate);
  const dayOfYear = getDayOfYear(civilDate);
  const isoWeekInfo = getIsoWeek(civilDate);
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  const isPm = hour >= 12;

  // Localized month/weekday/dayPeriod/timezone names via Intl.DateTimeFormat
  // Construct a safe modern-year reference date for localized month/weekday when year < 100
  // so ICU historical calendar quirks never corrupt localized names.
  const dateObj = new Date(truncatedMs);
  const safeIntlDate =
    year >= 1970 && year <= 2100
      ? dateObj
      : new Date(
          toEpochDay({ year: 2024, month, day: Math.min(day, 28) }) *
            MS_PER_DAY +
            hour * 3_600_000 +
            minute * 60_000 +
            second * 1000,
        );
  const safeNameTz = year >= 1970 && year <= 2100 ? resolvedTz : "Etc/UTC";

  // For weekday on low years, pick a 2024 date with the exact same weekday (2024-01-07 is Sunday)
  const safeWeekdayDate =
    year >= 1970 && year <= 2100
      ? dateObj
      : new Date(
          toEpochDay({ year: 2024, month: 1, day: 7 + weekday }) * MS_PER_DAY +
            12 * 3_600_000,
        );

  const monthLong = extractPart(
    resolvedLocale,
    safeNameTz,
    safeIntlDate,
    {
      month: "long",
    },
    "month",
    EN_MONTHS_SHORT[month - 1],
  );
  const monthShort = extractPart(
    resolvedLocale,
    safeNameTz,
    safeIntlDate,
    {
      month: "short",
    },
    "month",
    EN_MONTHS_SHORT[month - 1],
  );
  const monthNarrow = extractPart(
    resolvedLocale,
    safeNameTz,
    safeIntlDate,
    {
      month: "narrow",
    },
    "month",
    EN_MONTHS_SHORT[month - 1][0],
  );

  const weekdayLong = extractPart(
    resolvedLocale,
    safeNameTz,
    safeWeekdayDate,
    { weekday: "long" },
    "weekday",
    EN_WEEKDAYS_SHORT[weekday],
  );
  const weekdayShort = extractPart(
    resolvedLocale,
    safeNameTz,
    safeWeekdayDate,
    { weekday: "short" },
    "weekday",
    EN_WEEKDAYS_SHORT[weekday],
  );
  const weekdayNarrow = extractPart(
    resolvedLocale,
    safeNameTz,
    safeWeekdayDate,
    { weekday: "narrow" },
    "weekday",
    EN_WEEKDAYS_SHORT[weekday][0],
  );

  const dayPeriod = extractPart(
    resolvedLocale,
    safeNameTz,
    safeIntlDate,
    { hour: "numeric", hour12: true },
    "dayPeriod",
    isPm ? "PM" : "AM",
  );

  let tzShortName: string;
  let tzLongName: string;
  if (isUtcZone(resolvedTz)) {
    tzShortName = "UTC";
    tzLongName = resolvedLocale.toLowerCase().startsWith("zh")
      ? "协调世界时 (UTC)"
      : "Coordinated Universal Time";
  } else {
    tzShortName = extractPart(
      resolvedLocale,
      resolvedTz,
      dateObj,
      { timeZoneName: "short" },
      "timeZoneName",
      getTimeZoneShortName(truncatedMs, resolvedTz),
    );
    tzLongName = extractPart(
      resolvedLocale,
      resolvedTz,
      dateObj,
      { timeZoneName: "long" },
      "timeZoneName",
      getTimeZoneLongName(
        truncatedMs,
        resolvedTz,
        resolvedLocale.toLowerCase().startsWith("zh") ? "zh-CN" : "en",
      ),
    );
  }

  return {
    instantMs: truncatedMs,
    timeZone: resolvedTz,
    locale: resolvedLocale,
    year,
    month,
    day,
    hour,
    hour12,
    isPm,
    minute,
    second,
    millisecond,
    weekday,
    isoWeekday,
    quarter,
    dayOfYear,
    isoWeekYear: isoWeekInfo.isoYear,
    isoWeek: isoWeekInfo.isoWeek,
    offsetMinutes,
    isDst,
    monthLong,
    monthShort,
    monthNarrow,
    weekdayLong,
    weekdayShort,
    weekdayNarrow,
    dayPeriod,
    tzShortName,
    tzLongName,
  };
}

function extractPart(
  locale: string,
  timeZone: string,
  date: Date,
  options: Intl.DateTimeFormatOptions,
  partType: Intl.DateTimeFormatPartTypes,
  fallback: string,
): string {
  try {
    const fmt = getCachedIntlFormatter(locale, { ...options, timeZone });
    const found = fmt.formatToParts(date).find((p) => p.type === partType);
    if (found?.value) return found.value;
  } catch {
    // Fallback below
  }
  return fallback;
}

// ---------------------------------------------------------------------------
// Multi-Source Input Parsing (Zero native Date string parsing)
// ---------------------------------------------------------------------------

const NUMERIC_TIMESTAMP_RE = /^-?\d+(?:\.\d+)?$/;

/**
 * Strictly parse user text input (Unix timestamp or ISO 8601 / RFC 3339 string)
 * without using native Date string parsing.
 */
export function parseDateFormatterTextInput(
  rawInput: string,
  sourceTimeZone: string,
  ambiguityChoiceIndex = 0,
): ParsedSourceResult {
  const warnings: DateFormatterWarning[] = [];
  let text = rawInput;

  if (text.startsWith("\uFEFF")) {
    text = text.slice(1);
    warnings.push({ code: "BOM_STRIPPED" });
  }

  if (text.length === 0 || text.trim().length === 0) {
    return { ok: false, error: { code: "EMPTY_INPUT", field: "input" } };
  }

  if (text.length > MAX_FORMATTER_INPUT_CHARS) {
    return {
      ok: false,
      error: {
        code: "INPUT_TOO_LONG",
        field: "input",
        limit: MAX_FORMATTER_INPUT_CHARS,
      },
    };
  }

  const resolvedSourceTz = resolveTimeZoneOption(sourceTimeZone);
  if (!isValidTimeZone(resolvedSourceTz)) {
    return {
      ok: false,
      error: { code: "INVALID_TIMEZONE", field: "timezone" },
    };
  }

  const trimmed = text.trim();

  // 1. Numeric Unix timestamp (seconds or milliseconds)
  if (NUMERIC_TIMESTAMP_RE.test(trimmed)) {
    const unit = detectBatchTimestampUnit(trimmed);
    if (!unit) {
      return {
        ok: false,
        error: { code: "INVALID_INPUT_FORMAT", field: "input" },
      };
    }
    const tsResult = convertUnixTimestamp({
      value: trimmed,
      direction: "timestamp-to-date",
      unit,
      zone: "UTC",
    });

    if (tsResult.status !== "ok") {
      if (tsResult.status === "error" && tsResult.reason === "out-of-range") {
        return {
          ok: false,
          error: { code: "YEAR_OUT_OF_RANGE", field: "input" },
        };
      }
      return {
        ok: false,
        error: { code: "INVALID_INPUT_FORMAT", field: "input" },
      };
    }

    const instantMs = tsResult.data.instantMs;
    if (
      instantMs < MIN_SAFE_TIME_INSTANT_MS ||
      instantMs > MAX_SAFE_TIME_INSTANT_MS
    ) {
      return {
        ok: false,
        error: { code: "YEAR_OUT_OF_RANGE", field: "input" },
      };
    }

    return {
      ok: true,
      instantMs,
      detectedKind:
        unit === "milliseconds" ? "unix-milliseconds" : "unix-seconds",
      resolvedSourceTimeZone: "Etc/UTC",
      warnings,
    };
  }

  // 2. ISO 8601 / RFC 3339 / Wall Date-Time via T-47 pure parser
  const isoRes = parseIso8601(trimmed, {
    dialect: "iso-relaxed-diagnose",
    missingZonePolicy: isUtcZone(resolvedSourceTz) ? "utc" : resolvedSourceTz,
    ambiguityCandidateIndex: ambiguityChoiceIndex,
  });

  if (!isoRes.ok) {
    const errCode = mapIsoErrorCode(isoRes.error.code);
    return {
      ok: false,
      error: {
        code: errCode,
        field: "input",
        position: isoRes.error.start + 1,
        start: isoRes.error.start,
        end: isoRes.error.end,
      },
    };
  }

  if (
    isoRes.kind === "duration" ||
    isoRes.kind === "interval" ||
    isoRes.kind === "reduced-date"
  ) {
    return {
      ok: false,
      error: { code: "INVALID_INPUT_FORMAT", field: "input" },
    };
  }

  // Sub-millisecond warning propagation
  if (isoRes.warnings.includes("PRECISION_TRUNCATED_FOR_JS_DATE")) {
    warnings.push({ code: "SUBMILLISECOND_TRUNCATED" });
  }

  // If date-only (calendar/week/ordinal), resolve midnight 00:00:00 in sourceTimeZone
  if (isoRes.instantMs === undefined && isoRes.dateMeta) {
    const { year, month, day } = isoRes.dateMeta.civilDate;
    const structRes = parseDateFormatterStructuredInput(
      { year, month, day, hour: 0, minute: 0, second: 0, millisecond: 0 },
      resolvedSourceTz,
      ambiguityChoiceIndex,
    );
    if (!structRes.ok) return structRes;
    return {
      ...structRes,
      detectedKind: "iso8601-date",
      warnings: [...warnings, ...structRes.warnings],
    };
  }

  if (isoRes.instantMs === undefined) {
    return {
      ok: false,
      error: { code: "INVALID_INPUT_FORMAT", field: "input" },
    };
  }

  return {
    ok: true,
    instantMs: isoRes.instantMs,
    detectedKind:
      isoRes.kind === "floating-datetime"
        ? "iso8601-floating"
        : "iso8601-instant",
    resolvedSourceTimeZone: resolvedSourceTz,
    fractionalRaw: isoRes.components?.fractionalRaw,
    dstCandidates: isoRes.dstAmbiguousCandidates,
    selectedCandidateIndex: isoRes.dstAmbiguousCandidates
      ? Math.min(
          Math.max(0, ambiguityChoiceIndex),
          isoRes.dstAmbiguousCandidates.length - 1,
        )
      : undefined,
    warnings,
  };
}

function mapIsoErrorCode(isoCode: string): DateFormatterErrorCode {
  switch (isoCode) {
    case "INVALID_CALENDAR_DATE":
    case "INVALID_WEEK_DATE":
    case "INVALID_ORDINAL_DATE":
      return "INVALID_CALENDAR_DATE";
    case "YEAR_OUT_OF_RANGE":
      return "YEAR_OUT_OF_RANGE";
    case "LEAP_SECOND_DETECTED":
    case "LEAP_SECOND_UNSUPPORTED":
      return "LEAP_SECOND_UNSUPPORTED";
    case "DST_GAP_NONEXISTENT_TIME":
    case "DST_GAP":
      return "DST_GAP";
    case "INPUT_TOO_LONG":
      return "INPUT_TOO_LONG";
    default:
      return "INVALID_INPUT_FORMAT";
  }
}

/**
 * Strictly parse structured numeric date-time fields in a source timezone,
 * handling low years (0001..0099) safely and detecting DST Gap / Overlap.
 */
export function parseDateFormatterStructuredInput(
  input: StructuredDateInput,
  sourceTimeZone: string,
  ambiguityChoiceIndex = 0,
): ParsedSourceResult {
  const { year, month, day, hour, minute, second, millisecond } = input;
  if (
    !Number.isInteger(year) ||
    year < DATE_FORMATTER_MIN_YEAR ||
    year > DATE_FORMATTER_MAX_YEAR
  ) {
    return {
      ok: false,
      error: { code: "YEAR_OUT_OF_RANGE", field: "input" },
    };
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    return {
      ok: false,
      error: { code: "INVALID_CALENDAR_DATE", field: "input" },
    };
  }
  if (!Number.isInteger(day) || day < 1 || day > getDaysInMonth(year, month)) {
    return {
      ok: false,
      error: { code: "INVALID_CALENDAR_DATE", field: "input" },
    };
  }
  if (
    !Number.isInteger(hour) ||
    hour < 0 ||
    hour > 23 ||
    !Number.isInteger(minute) ||
    minute < 0 ||
    minute > 59 ||
    !Number.isInteger(millisecond) ||
    millisecond < 0 ||
    millisecond > 999
  ) {
    return {
      ok: false,
      error: { code: "INVALID_INPUT_FORMAT", field: "input" },
    };
  }
  if (second === 60) {
    return {
      ok: false,
      error: { code: "LEAP_SECOND_UNSUPPORTED", field: "input" },
    };
  }
  if (!Number.isInteger(second) || second < 0 || second > 59) {
    return {
      ok: false,
      error: { code: "INVALID_INPUT_FORMAT", field: "input" },
    };
  }

  const resolvedTz = resolveTimeZoneOption(sourceTimeZone);
  if (!isValidTimeZone(resolvedTz)) {
    return {
      ok: false,
      error: { code: "INVALID_TIMEZONE", field: "timezone" },
    };
  }

  // Pure Gregorian UTC math (immune to JS Date.UTC(0..99) +1900 trap)
  if (isUtcZone(resolvedTz) || year < 100) {
    const instantMs =
      toEpochDay({ year, month, day }) * MS_PER_DAY +
      hour * 3_600_000 +
      minute * 60_000 +
      second * 1000 +
      millisecond;
    return {
      ok: true,
      instantMs,
      detectedKind: "structured",
      resolvedSourceTimeZone: isUtcZone(resolvedTz) ? "Etc/UTC" : resolvedTz,
      warnings: [],
    };
  }

  const wallStr = `${pad4(year)}-${pad2(month)}-${pad2(day)}T${pad2(hour)}:${pad2(minute)}:${pad2(second)}.${pad3(millisecond)}`;
  const resolved = resolveWallTime(wallStr, resolvedTz);
  if (resolved.status === "gap") {
    return { ok: false, error: { code: "DST_GAP", field: "input" } };
  }
  if (resolved.status === "invalid") {
    return {
      ok: false,
      error: { code: "INVALID_INPUT_FORMAT", field: "input" },
    };
  }
  if (resolved.status === "ambiguous") {
    const idx = Math.min(
      Math.max(0, ambiguityChoiceIndex),
      resolved.candidates.length - 1,
    );
    return {
      ok: true,
      instantMs: resolved.candidates[idx].instantMs,
      detectedKind: "structured",
      resolvedSourceTimeZone: resolvedTz,
      dstCandidates: resolved.candidates,
      selectedCandidateIndex: idx,
      warnings: [],
    };
  }

  return {
    ok: true,
    instantMs: resolved.instantMs,
    detectedKind: "structured",
    resolvedSourceTimeZone: resolvedTz,
    warnings: [],
  };
}

// ---------------------------------------------------------------------------
// Dialect Token Definitions (Sorted Longest-First for Single-Pass Lexing)
// ---------------------------------------------------------------------------

interface InternalTokenRule extends DialectTokenSpec {
  render: (
    parts: ZonedDateParts,
    warnings: DateFormatterWarning[],
    start: number,
    end: number,
    fractionalRaw?: string,
  ) => string;
}

const DAYJS_MOMENT_RULES: readonly InternalTokenRule[] = [
  // Year / ISO Week Year
  {
    token: "YYYY",
    group: "date",
    descriptionKey: "tokYear4",
    render: (p) => pad4(p.year),
  },
  {
    token: "GGGG",
    group: "week",
    descriptionKey: "tokIsoWeekYear4",
    render: (p) => pad4(p.isoWeekYear),
  },
  {
    token: "YY",
    group: "date",
    descriptionKey: "tokYear2",
    render: (p) => pad2(p.year % 100),
  },
  // Quarter
  {
    token: "Q",
    group: "date",
    descriptionKey: "tokQuarter",
    render: (p) => String(p.quarter),
  },
  // Month
  {
    token: "MMMM",
    group: "date",
    descriptionKey: "tokMonthLong",
    render: (p) => p.monthLong,
  },
  {
    token: "MMM",
    group: "date",
    descriptionKey: "tokMonthShort",
    render: (p) => p.monthShort,
  },
  {
    token: "MM",
    group: "date",
    descriptionKey: "tokMonth2",
    render: (p) => pad2(p.month),
  },
  {
    token: "M",
    group: "date",
    descriptionKey: "tokMonth1",
    render: (p) => String(p.month),
  },
  // Day of Year & Day of Month
  {
    token: "DDDD",
    group: "date",
    descriptionKey: "tokDayOfYear3",
    render: (p) => pad3(p.dayOfYear),
  },
  {
    token: "DDD",
    group: "date",
    descriptionKey: "tokDayOfYear1",
    render: (p) => String(p.dayOfYear),
  },
  {
    token: "DD",
    group: "date",
    descriptionKey: "tokDay2",
    render: (p) => pad2(p.day),
  },
  {
    token: "Do",
    group: "date",
    descriptionKey: "tokDayOrdinal",
    render: (p, warnings, start, end) => {
      const lang = p.locale.toLowerCase();
      if (lang.startsWith("en")) return getEnglishOrdinal(p.day);
      warnings.push({
        code: "ORDINAL_NON_ENGLISH_FALLBACK",
        start,
        end,
        token: "Do",
      });
      if (lang.startsWith("zh") || lang.startsWith("ja")) return `${p.day}日`;
      if (lang.startsWith("ko")) return `${p.day}일`;
      return getEnglishOrdinal(p.day);
    },
  },
  {
    token: "D",
    group: "date",
    descriptionKey: "tokDay1",
    render: (p) => String(p.day),
  },
  // Weekday & ISO Week
  {
    token: "dddd",
    group: "week",
    descriptionKey: "tokWeekdayLong",
    render: (p) => p.weekdayLong,
  },
  {
    token: "ddd",
    group: "week",
    descriptionKey: "tokWeekdayShort",
    render: (p) => p.weekdayShort,
  },
  {
    token: "dd",
    group: "week",
    descriptionKey: "tokWeekdayNarrow",
    render: (p) => p.weekdayNarrow,
  },
  {
    token: "d",
    group: "week",
    descriptionKey: "tokWeekdayNum06",
    render: (p) => String(p.weekday),
  },
  {
    token: "E",
    group: "week",
    descriptionKey: "tokIsoWeekday17",
    render: (p) => String(p.isoWeekday),
  },
  {
    token: "WW",
    group: "week",
    descriptionKey: "tokIsoWeek2",
    render: (p) => pad2(p.isoWeek),
  },
  {
    token: "W",
    group: "week",
    descriptionKey: "tokIsoWeek1",
    render: (p) => String(p.isoWeek),
  },
  // Time
  {
    token: "HH",
    group: "time",
    descriptionKey: "tokHour24Pad",
    render: (p) => pad2(p.hour),
  },
  {
    token: "H",
    group: "time",
    descriptionKey: "tokHour24",
    render: (p) => String(p.hour),
  },
  {
    token: "hh",
    group: "time",
    descriptionKey: "tokHour12Pad",
    render: (p) => pad2(p.hour12),
  },
  {
    token: "h",
    group: "time",
    descriptionKey: "tokHour12",
    render: (p) => String(p.hour12),
  },
  {
    token: "mm",
    group: "time",
    descriptionKey: "tokMinute2",
    render: (p) => pad2(p.minute),
  },
  {
    token: "m",
    group: "time",
    descriptionKey: "tokMinute1",
    render: (p) => String(p.minute),
  },
  {
    token: "ss",
    group: "time",
    descriptionKey: "tokSecond2",
    render: (p) => pad2(p.second),
  },
  {
    token: "s",
    group: "time",
    descriptionKey: "tokSecond1",
    render: (p) => String(p.second),
  },
  {
    token: "SSS",
    group: "time",
    descriptionKey: "tokMillis3",
    render: (p) => pad3(p.millisecond),
  },
  {
    token: "SS",
    group: "time",
    descriptionKey: "tokMillis2",
    render: (p) => pad2(Math.floor(p.millisecond / 10)),
  },
  {
    token: "S",
    group: "time",
    descriptionKey: "tokMillis1",
    render: (p) => String(Math.floor(p.millisecond / 100)),
  },
  {
    token: "A",
    group: "time",
    descriptionKey: "tokDayPeriodUpper",
    render: (p) =>
      p.locale.toLowerCase().startsWith("en")
        ? p.isPm
          ? "PM"
          : "AM"
        : p.dayPeriod,
  },
  {
    token: "a",
    group: "time",
    descriptionKey: "tokDayPeriodLower",
    render: (p) =>
      p.locale.toLowerCase().startsWith("en")
        ? p.isPm
          ? "pm"
          : "am"
        : p.dayPeriod,
  },
  // Zone & Unix Timestamps
  {
    token: "ZZ",
    group: "zone",
    descriptionKey: "tokOffsetCompact",
    render: (p) => formatOffsetCompact(p.offsetMinutes),
  },
  {
    token: "Z",
    group: "zone",
    descriptionKey: "tokOffsetColon",
    render: (p) => formatIsoOffset(p.offsetMinutes, false),
  },
  {
    token: "z",
    group: "zone",
    descriptionKey: "tokTzShortName",
    render: (p) => p.tzShortName,
  },
  {
    token: "X",
    group: "zone",
    descriptionKey: "tokUnixSeconds",
    render: (p) => String(Math.floor(p.instantMs / 1000)),
  },
  {
    token: "x",
    group: "zone",
    descriptionKey: "tokUnixMillis",
    render: (p) => String(p.instantMs),
  },
];

const UNICODE_UTS35_RULES: readonly InternalTokenRule[] = [
  // Year vs ISO Week-Year (critical distinction!)
  {
    token: "yyyy",
    group: "date",
    descriptionKey: "tokYear4",
    render: (p) => pad4(p.year),
  },
  {
    token: "yy",
    group: "date",
    descriptionKey: "tokYear2",
    render: (p) => pad2(p.year % 100),
  },
  {
    token: "YYYY",
    group: "week",
    descriptionKey: "tokIsoWeekYear4",
    render: (p) => pad4(p.isoWeekYear),
  },
  {
    token: "YY",
    group: "week",
    descriptionKey: "tokIsoWeekYear2",
    render: (p) => pad2(p.isoWeekYear % 100),
  },
  // Quarter
  {
    token: "QQQ",
    group: "date",
    descriptionKey: "tokQuarterLabel",
    render: (p) => `Q${p.quarter}`,
  },
  {
    token: "Q",
    group: "date",
    descriptionKey: "tokQuarter",
    render: (p) => String(p.quarter),
  },
  // Month
  {
    token: "MMMM",
    group: "date",
    descriptionKey: "tokMonthLong",
    render: (p) => p.monthLong,
  },
  {
    token: "MMM",
    group: "date",
    descriptionKey: "tokMonthShort",
    render: (p) => p.monthShort,
  },
  {
    token: "MM",
    group: "date",
    descriptionKey: "tokMonth2",
    render: (p) => pad2(p.month),
  },
  {
    token: "M",
    group: "date",
    descriptionKey: "tokMonth1",
    render: (p) => String(p.month),
  },
  // Day of month vs Day of year (critical distinction!)
  {
    token: "dd",
    group: "date",
    descriptionKey: "tokDay2",
    render: (p) => pad2(p.day),
  },
  {
    token: "d",
    group: "date",
    descriptionKey: "tokDay1",
    render: (p) => String(p.day),
  },
  {
    token: "DD",
    group: "date",
    descriptionKey: "tokDayOfYear3",
    render: (p) => pad3(p.dayOfYear),
  },
  {
    token: "D",
    group: "date",
    descriptionKey: "tokDayOfYear1",
    render: (p) => String(p.dayOfYear),
  },
  // Weekday & ISO Week
  {
    token: "EEEE",
    group: "week",
    descriptionKey: "tokWeekdayLong",
    render: (p) => p.weekdayLong,
  },
  {
    token: "EEE",
    group: "week",
    descriptionKey: "tokWeekdayShort",
    render: (p) => p.weekdayShort,
  },
  {
    token: "EE",
    group: "week",
    descriptionKey: "tokWeekdayShort",
    render: (p) => p.weekdayShort,
  },
  {
    token: "E",
    group: "week",
    descriptionKey: "tokWeekdayShort",
    render: (p) => p.weekdayShort,
  },
  {
    token: "ww",
    group: "week",
    descriptionKey: "tokIsoWeek2",
    render: (p) => pad2(p.isoWeek),
  },
  {
    token: "w",
    group: "week",
    descriptionKey: "tokIsoWeek1",
    render: (p) => String(p.isoWeek),
  },
  // Time
  {
    token: "HH",
    group: "time",
    descriptionKey: "tokHour24Pad",
    render: (p) => pad2(p.hour),
  },
  {
    token: "H",
    group: "time",
    descriptionKey: "tokHour24",
    render: (p) => String(p.hour),
  },
  {
    token: "hh",
    group: "time",
    descriptionKey: "tokHour12Pad",
    render: (p) => pad2(p.hour12),
  },
  {
    token: "h",
    group: "time",
    descriptionKey: "tokHour12",
    render: (p) => String(p.hour12),
  },
  {
    token: "kk",
    group: "time",
    descriptionKey: "tokHour1to24Pad",
    render: (p) => pad2(p.hour === 0 ? 24 : p.hour),
  },
  {
    token: "k",
    group: "time",
    descriptionKey: "tokHour1to24",
    render: (p) => String(p.hour === 0 ? 24 : p.hour),
  },
  {
    token: "mm",
    group: "time",
    descriptionKey: "tokMinute2",
    render: (p) => pad2(p.minute),
  },
  {
    token: "m",
    group: "time",
    descriptionKey: "tokMinute1",
    render: (p) => String(p.minute),
  },
  {
    token: "ss",
    group: "time",
    descriptionKey: "tokSecond2",
    render: (p) => pad2(p.second),
  },
  {
    token: "s",
    group: "time",
    descriptionKey: "tokSecond1",
    render: (p) => String(p.second),
  },
  {
    token: "SSS",
    group: "time",
    descriptionKey: "tokMillis3",
    render: (p) => pad3(p.millisecond),
  },
  {
    token: "SS",
    group: "time",
    descriptionKey: "tokMillis2",
    render: (p) => pad2(Math.floor(p.millisecond / 10)),
  },
  {
    token: "S",
    group: "time",
    descriptionKey: "tokMillis1",
    render: (p) => String(Math.floor(p.millisecond / 100)),
  },
  {
    token: "a",
    group: "time",
    descriptionKey: "tokDayPeriodUpper",
    render: (p) =>
      p.locale.toLowerCase().startsWith("en")
        ? p.isPm
          ? "PM"
          : "AM"
        : p.dayPeriod,
  },
  // Timezone offsets & names
  {
    token: "zzzz",
    group: "zone",
    descriptionKey: "tokTzLongName",
    render: (p) => p.tzLongName,
  },
  {
    token: "z",
    group: "zone",
    descriptionKey: "tokTzShortName",
    render: (p) => p.tzShortName,
  },
  {
    token: "XXX",
    group: "zone",
    descriptionKey: "tokOffsetIsoZ",
    render: (p) => formatIsoOffset(p.offsetMinutes, true),
  },
  {
    token: "XX",
    group: "zone",
    descriptionKey: "tokOffsetCompactZ",
    render: (p) =>
      p.offsetMinutes === 0 ? "Z" : formatOffsetCompact(p.offsetMinutes),
  },
  {
    token: "X",
    group: "zone",
    descriptionKey: "tokOffsetShortZ",
    render: (p) =>
      p.offsetMinutes === 0 ? "Z" : formatOffsetShortHours(p.offsetMinutes),
  },
  {
    token: "xxx",
    group: "zone",
    descriptionKey: "tokOffsetColon",
    render: (p) => formatIsoOffset(p.offsetMinutes, false),
  },
  {
    token: "xx",
    group: "zone",
    descriptionKey: "tokOffsetCompact",
    render: (p) => formatOffsetCompact(p.offsetMinutes),
  },
  {
    token: "x",
    group: "zone",
    descriptionKey: "tokOffsetShort",
    render: (p) => formatOffsetShortHours(p.offsetMinutes),
  },
];

const STRFTIME_RULES: readonly InternalTokenRule[] = [
  {
    token: "%Y",
    group: "date",
    descriptionKey: "tokYear4",
    render: (p) => pad4(p.year),
  },
  {
    token: "%y",
    group: "date",
    descriptionKey: "tokYear2",
    render: (p) => pad2(p.year % 100),
  },
  {
    token: "%G",
    group: "week",
    descriptionKey: "tokIsoWeekYear4",
    render: (p) => pad4(p.isoWeekYear),
  },
  {
    token: "%m",
    group: "date",
    descriptionKey: "tokMonth2",
    render: (p) => pad2(p.month),
  },
  {
    token: "%B",
    group: "date",
    descriptionKey: "tokMonthLong",
    render: (p) => p.monthLong,
  },
  {
    token: "%b",
    group: "date",
    descriptionKey: "tokMonthShort",
    render: (p) => p.monthShort,
  },
  {
    token: "%d",
    group: "date",
    descriptionKey: "tokDay2",
    render: (p) => pad2(p.day),
  },
  {
    token: "%e",
    group: "date",
    descriptionKey: "tokDaySpacePad",
    render: (p) => String(p.day).padStart(2, " "),
  },
  {
    token: "%j",
    group: "date",
    descriptionKey: "tokDayOfYear3",
    render: (p) => pad3(p.dayOfYear),
  },
  {
    token: "%F",
    group: "date",
    descriptionKey: "tokIsoDateShortcut",
    render: (p) => `${pad4(p.year)}-${pad2(p.month)}-${pad2(p.day)}`,
  },
  {
    token: "%H",
    group: "time",
    descriptionKey: "tokHour24Pad",
    render: (p) => pad2(p.hour),
  },
  {
    token: "%I",
    group: "time",
    descriptionKey: "tokHour12Pad",
    render: (p) => pad2(p.hour12),
  },
  {
    token: "%M",
    group: "time",
    descriptionKey: "tokMinute2",
    render: (p) => pad2(p.minute),
  },
  {
    token: "%S",
    group: "time",
    descriptionKey: "tokSecond2",
    render: (p) => pad2(p.second),
  },
  {
    token: "%f",
    group: "time",
    descriptionKey: "tokMicros6",
    render: (p, warnings, start, end, fractionalRaw) => {
      if (fractionalRaw && fractionalRaw.length >= 6) {
        return fractionalRaw.slice(0, 6);
      }
      warnings.push({
        code: "STRFTIME_MICROSECOND_JS_MS_PRECISION",
        start,
        end,
        token: "%f",
      });
      return `${pad3(p.millisecond)}000`;
    },
  },
  {
    token: "%p",
    group: "time",
    descriptionKey: "tokDayPeriodUpper",
    render: (p) =>
      p.locale.toLowerCase().startsWith("en")
        ? p.isPm
          ? "PM"
          : "AM"
        : p.dayPeriod,
  },
  {
    token: "%T",
    group: "time",
    descriptionKey: "tokIsoTimeShortcut",
    render: (p) => `${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`,
  },
  {
    token: "%A",
    group: "week",
    descriptionKey: "tokWeekdayLong",
    render: (p) => p.weekdayLong,
  },
  {
    token: "%a",
    group: "week",
    descriptionKey: "tokWeekdayShort",
    render: (p) => p.weekdayShort,
  },
  {
    token: "%u",
    group: "week",
    descriptionKey: "tokIsoWeekday17",
    render: (p) => String(p.isoWeekday),
  },
  {
    token: "%w",
    group: "week",
    descriptionKey: "tokWeekdayNum06",
    render: (p) => String(p.weekday),
  },
  {
    token: "%V",
    group: "week",
    descriptionKey: "tokIsoWeek2",
    render: (p) => pad2(p.isoWeek),
  },
  {
    token: "%z",
    group: "zone",
    descriptionKey: "tokOffsetCompact",
    render: (p) => formatOffsetCompact(p.offsetMinutes),
  },
  {
    token: "%Z",
    group: "zone",
    descriptionKey: "tokTzShortName",
    render: (p) => p.tzShortName,
  },
  {
    token: "%s",
    group: "zone",
    descriptionKey: "tokUnixSeconds",
    render: (p) => String(Math.floor(p.instantMs / 1000)),
  },
];

// Pre-sort longest-first for greedy single-pass matching
const SORTED_DAYJS_RULES = [...DAYJS_MOMENT_RULES].sort(
  (a, b) => b.token.length - a.token.length,
);
const SORTED_UTS35_RULES = [...UNICODE_UTS35_RULES].sort(
  (a, b) => b.token.length - a.token.length,
);
const STRFTIME_MAP = new Map<string, InternalTokenRule>(
  STRFTIME_RULES.map((r) => [r.token, r]),
);

/**
 * Expose token reference catalog for UI quick-insert panels.
 */
export function getDialectTokenCatalog(
  dialect: FormatDialect,
): readonly DialectTokenSpec[] {
  if (dialect === "dayjs-moment") return DAYJS_MOMENT_RULES;
  if (dialect === "unicode-uts35") return UNICODE_UTS35_RULES;
  return STRFTIME_RULES;
}

// ---------------------------------------------------------------------------
// Single-Pass Longest-Match Pattern Compiler & Formatter
// ---------------------------------------------------------------------------

/**
 * Compile and format a date pattern in a single left-to-right longest-match pass.
 * Strictly avoids chained String.prototype.replace() so rendered tokens (e.g. "March",
 * "Monday") can NEVER be re-scanned or corrupted by shorter tokens ("M", "d").
 */
export function compileAndFormatPattern(
  instantMs: number,
  pattern: string,
  options: PatternFormatOptions,
): PatternFormatResult {
  if (pattern.length === 0) {
    return { ok: false, error: { code: "EMPTY_PATTERN", field: "pattern" } };
  }
  if (pattern.length > MAX_PATTERN_CHARS) {
    return {
      ok: false,
      error: {
        code: "PATTERN_TOO_LONG",
        field: "pattern",
        limit: MAX_PATTERN_CHARS,
      },
    };
  }

  const resolvedTz = resolveTimeZoneOption(options.timeZone);
  if (!isValidTimeZone(resolvedTz)) {
    return {
      ok: false,
      error: { code: "INVALID_TIMEZONE", field: "timezone" },
    };
  }

  const resolvedLocale = resolveLocaleOption(options.locale);
  if (!isValidLocale(resolvedLocale)) {
    return {
      ok: false,
      error: { code: "INVALID_LOCALE", field: "locale" },
    };
  }

  const parts = extractZonedDateParts(instantMs, resolvedTz, resolvedLocale);
  const segments: FormatSegment[] = [];
  const warnings: DateFormatterWarning[] = [];

  if (options.dialect === "dayjs-moment") {
    let i = 0;
    while (i < pattern.length) {
      if (pattern[i] === "[") {
        const closeIdx = pattern.indexOf("]", i + 1);
        if (closeIdx === -1) {
          return {
            ok: false,
            error: {
              code: "UNCLOSED_ESCAPE_BRACKET",
              field: "pattern",
              position: i + 1,
              start: i,
              end: i + 1,
            },
          };
        }
        const raw = pattern.slice(i, closeIdx + 1);
        const rendered = pattern.slice(i + 1, closeIdx);
        segments.push({
          kind: "escaped",
          raw,
          rendered,
          descriptionKey: "tokEscapedLiteral",
          start: i,
          end: closeIdx + 1,
        });
        i = closeIdx + 1;
        continue;
      }

      const matched = findLongestRule(pattern, i, SORTED_DAYJS_RULES);
      if (matched) {
        const end = i + matched.token.length;
        const rendered = matched.render(
          parts,
          warnings,
          i,
          end,
          options.fractionalRaw,
        );
        segments.push({
          kind: "token",
          raw: matched.token,
          rendered,
          descriptionKey: matched.descriptionKey,
          start: i,
          end,
        });
        i = end;
      } else {
        pushLiteralChar(segments, pattern[i], i);
        i += 1;
      }
    }
  } else if (options.dialect === "unicode-uts35") {
    let i = 0;
    while (i < pattern.length) {
      if (pattern[i] === "'") {
        if (i + 1 < pattern.length && pattern[i + 1] === "'") {
          segments.push({
            kind: "escaped",
            raw: "''",
            rendered: "'",
            descriptionKey: "tokEscapedQuote",
            start: i,
            end: i + 2,
          });
          i += 2;
          continue;
        }
        // Scan until closing single quote (handling '' inside quoted literal)
        let j = i + 1;
        let rendered = "";
        let closed = false;
        while (j < pattern.length) {
          if (pattern[j] === "'") {
            if (j + 1 < pattern.length && pattern[j + 1] === "'") {
              rendered += "'";
              j += 2;
              continue;
            }
            closed = true;
            j += 1;
            break;
          }
          rendered += pattern[j];
          j += 1;
        }
        if (!closed) {
          return {
            ok: false,
            error: {
              code: "UNCLOSED_ESCAPE_QUOTE",
              field: "pattern",
              position: i + 1,
              start: i,
              end: i + 1,
            },
          };
        }
        segments.push({
          kind: "escaped",
          raw: pattern.slice(i, j),
          rendered,
          descriptionKey: "tokEscapedLiteral",
          start: i,
          end: j,
        });
        i = j;
        continue;
      }

      const matched = findLongestRule(pattern, i, SORTED_UTS35_RULES);
      if (matched) {
        const end = i + matched.token.length;
        const rendered = matched.render(
          parts,
          warnings,
          i,
          end,
          options.fractionalRaw,
        );
        segments.push({
          kind: "token",
          raw: matched.token,
          rendered,
          descriptionKey: matched.descriptionKey,
          start: i,
          end,
        });
        i = end;
      } else {
        pushLiteralChar(segments, pattern[i], i);
        i += 1;
      }
    }

    // Emit proactive UTS #35 confusion warnings (YYYY vs yyyy, DD vs dd)
    detectUts35ConfusionWarnings(segments, warnings);
  } else {
    // strftime dialect
    let i = 0;
    while (i < pattern.length) {
      if (pattern[i] === "%") {
        if (i + 1 >= pattern.length) {
          return {
            ok: false,
            error: {
              code: "TRAILING_PERCENT",
              field: "pattern",
              position: i + 1,
              start: i,
              end: i + 1,
            },
          };
        }
        if (pattern[i + 1] === "%") {
          segments.push({
            kind: "escaped",
            raw: "%%",
            rendered: "%",
            descriptionKey: "tokEscapedPercent",
            start: i,
            end: i + 2,
          });
          i += 2;
          continue;
        }
        const spec = pattern.slice(i, i + 2);
        const rule = STRFTIME_MAP.get(spec);
        if (!rule) {
          return {
            ok: false,
            error: {
              code: "UNSUPPORTED_STRFTIME_SPECIFIER",
              field: "pattern",
              position: i + 1,
              start: i,
              end: i + 2,
            },
          };
        }
        const end = i + 2;
        const rendered = rule.render(
          parts,
          warnings,
          i,
          end,
          options.fractionalRaw,
        );
        segments.push({
          kind: "token",
          raw: spec,
          rendered,
          descriptionKey: rule.descriptionKey,
          start: i,
          end,
        });
        i = end;
      } else {
        pushLiteralChar(segments, pattern[i], i);
        i += 1;
      }
    }
  }

  const formatted = segments.map((s) => s.rendered).join("");
  return {
    ok: true,
    formatted,
    segments,
    warnings,
    parts,
  };
}

function findLongestRule(
  pattern: string,
  index: number,
  sortedRules: readonly InternalTokenRule[],
): InternalTokenRule | undefined {
  for (const rule of sortedRules) {
    if (pattern.startsWith(rule.token, index)) {
      return rule;
    }
  }
  return undefined;
}

function pushLiteralChar(
  segments: FormatSegment[],
  ch: string,
  index: number,
): void {
  const prev = segments[segments.length - 1];
  if (prev && prev.kind === "literal" && prev.end === index) {
    prev.raw += ch;
    prev.rendered += ch;
    prev.end = index + 1;
  } else {
    segments.push({
      kind: "literal",
      raw: ch,
      rendered: ch,
      descriptionKey: "tokLiteral",
      start: index,
      end: index + 1,
    });
  }
}

function detectUts35ConfusionWarnings(
  segments: FormatSegment[],
  warnings: DateFormatterWarning[],
): void {
  const tokens = segments.filter((s) => s.kind === "token");
  const hasMonth = tokens.some(
    (t) =>
      t.raw === "M" || t.raw === "MM" || t.raw === "MMM" || t.raw === "MMMM",
  );
  const hasMonthDay = tokens.some((t) => t.raw === "d" || t.raw === "dd");
  const hasIsoWeek = tokens.some((t) => t.raw === "w" || t.raw === "ww");
  const hasCivilYear = tokens.some((t) => t.raw === "yyyy" || t.raw === "yy");

  for (const t of tokens) {
    if (
      (t.raw === "YYYY" || t.raw === "YY") &&
      (hasMonth || hasMonthDay) &&
      !hasIsoWeek
    ) {
      warnings.push({
        code: "UTS35_WEEK_YEAR_CONFUSION",
        start: t.start,
        end: t.end,
        token: t.raw,
      });
    }
    if (
      (t.raw === "DD" || t.raw === "D") &&
      hasMonth &&
      (hasCivilYear || tokens.some((x) => x.raw === "YYYY"))
    ) {
      warnings.push({
        code: "UTS35_DAY_OF_YEAR_CONFUSION",
        start: t.start,
        end: t.end,
        token: t.raw,
      });
    }
  }
}

// ---------------------------------------------------------------------------
// Standard Formats Cheat-Sheet Matrix
// ---------------------------------------------------------------------------

/**
 * Format HTTP-date (RFC 9110 IMF-fixdate): ALWAYS English & GMT.
 * Example: "Tue, 29 Dec 2026 18:18:00 GMT"
 */
export function formatHttpDate(instantMs: number): string {
  const utc = extractZonedDateParts(instantMs, "Etc/UTC", "en-US");
  const wk = EN_WEEKDAYS_SHORT[utc.weekday];
  const mo = EN_MONTHS_SHORT[utc.month - 1];
  return `${wk}, ${pad2(utc.day)} ${mo} ${pad4(utc.year)} ${pad2(utc.hour)}:${pad2(utc.minute)}:${pad2(utc.second)} GMT`;
}

/**
 * Format RFC 2822 email date: ALWAYS English weekday & month + numeric ±HHMM offset.
 * Example: "Tue, 29 Dec 2026 18:18:00 +0800"
 */
export function formatRfc2822(
  instantMs: number,
  targetTimeZone: string,
): string {
  const parts = extractZonedDateParts(instantMs, targetTimeZone, "en-US");
  const wk = EN_WEEKDAYS_SHORT[parts.weekday];
  const mo = EN_MONTHS_SHORT[parts.month - 1];
  const offset = formatOffsetCompact(parts.offsetMinutes);
  return `${wk}, ${pad2(parts.day)} ${mo} ${pad4(parts.year)} ${pad2(parts.hour)}:${pad2(parts.minute)}:${pad2(parts.second)} ${offset}`;
}

/**
 * Build the complete Standard Formats Matrix for the given instant, timezone, and locale.
 */
export function buildStandardFormatsMatrix(
  instantMs: number,
  targetTimeZone: string,
  localeOption: string,
): StandardFormatEntry[] {
  const resolvedTz = resolveTimeZoneOption(targetTimeZone);
  const resolvedLocale = resolveLocaleOption(localeOption);
  const p = extractZonedDateParts(instantMs, resolvedTz, resolvedLocale);
  const utc = extractZonedDateParts(instantMs, "Etc/UTC", "en-US");

  const zonedIsoOffset = formatIsoOffset(
    p.offsetMinutes,
    isUtcZone(resolvedTz),
  );
  const iso8601Zoned = `${pad4(p.year)}-${pad2(p.month)}-${pad2(p.day)}T${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}.${pad3(p.millisecond)}${zonedIsoOffset}`;
  const iso8601Utc = `${pad4(utc.year)}-${pad2(utc.month)}-${pad2(utc.day)}T${pad2(utc.hour)}:${pad2(utc.minute)}:${pad2(utc.second)}.${pad3(utc.millisecond)}Z`;
  const rfc3339 = `${pad4(p.year)}-${pad2(p.month)}-${pad2(p.day)}T${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}${zonedIsoOffset}`;
  const sqlDatetime = `${pad4(p.year)}-${pad2(p.month)}-${pad2(p.day)} ${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`;
  const slashDatetime = `${pad4(p.year)}/${pad2(p.month)}/${pad2(p.day)} ${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`;
  const filenameSafe = `${pad4(p.year)}${pad2(p.month)}${pad2(p.day)}_${pad2(p.hour)}${pad2(p.minute)}${pad2(p.second)}`;

  let localeReadable: string;
  if (resolvedLocale.toLowerCase().startsWith("zh")) {
    localeReadable = `${pad4(p.year)}年${pad2(p.month)}月${pad2(p.day)}日 ${p.weekdayLong} ${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`;
  } else {
    try {
      const fmt = getCachedIntlFormatter(resolvedLocale, {
        timeZone: resolvedTz,
        dateStyle: "full",
        timeStyle: "medium",
      });
      localeReadable = fmt.format(new Date(instantMs));
    } catch {
      localeReadable = sqlDatetime;
    }
  }

  return [
    {
      id: "iso8601-zoned",
      value: iso8601Zoned,
      applicablePattern: {
        "dayjs-moment": "YYYY-MM-DD[T]HH:mm:ss.SSSZ",
        "unicode-uts35": "yyyy-MM-dd'T'HH:mm:ss.SSSXXX",
        strftime: "%Y-%m-%dT%H:%M:%S%z",
      },
    },
    {
      id: "iso8601-utc",
      value: iso8601Utc,
    },
    {
      id: "rfc3339",
      value: rfc3339,
      applicablePattern: {
        "dayjs-moment": "YYYY-MM-DD[T]HH:mm:ssZ",
        "unicode-uts35": "yyyy-MM-dd'T'HH:mm:ssXXX",
        strftime: "%Y-%m-%dT%H:%M:%S%z",
      },
    },
    {
      id: "http-date",
      value: formatHttpDate(instantMs),
      fixedEnglish: true,
    },
    {
      id: "rfc2822",
      value: formatRfc2822(instantMs, resolvedTz),
      fixedEnglish: true,
    },
    {
      id: "sql-datetime",
      value: sqlDatetime,
      applicablePattern: {
        "dayjs-moment": "YYYY-MM-DD HH:mm:ss",
        "unicode-uts35": "yyyy-MM-dd HH:mm:ss",
        strftime: "%Y-%m-%d %H:%M:%S",
      },
    },
    {
      id: "slash-datetime",
      value: slashDatetime,
      applicablePattern: {
        "dayjs-moment": "YYYY/MM/DD HH:mm:ss",
        "unicode-uts35": "yyyy/MM/dd HH:mm:ss",
        strftime: "%Y/%m/%d %H:%M:%S",
      },
    },
    {
      id: "locale-readable",
      value: localeReadable,
      applicablePattern: {
        "dayjs-moment": "YYYY年MM月DD日 dddd HH:mm:ss",
        "unicode-uts35": "yyyy年MM月dd日 EEEE HH:mm:ss",
        strftime: "%Y年%m月%d日 %A %H:%M:%S",
      },
    },
    {
      id: "filename-safe",
      value: filenameSafe,
      applicablePattern: {
        "dayjs-moment": "YYYYMMDD_HHmmss",
        "unicode-uts35": "yyyyMMdd_HHmmss",
        strftime: "%Y%m%d_%H%M%S",
      },
    },
    {
      id: "unix-seconds",
      value: String(Math.floor(instantMs / 1000)),
      applicablePattern: {
        "dayjs-moment": "X",
        "unicode-uts35": "yyyy-MM-dd HH:mm:ss",
        strftime: "%s",
      },
    },
    {
      id: "unix-milliseconds",
      value: String(Math.trunc(instantMs)),
      applicablePattern: {
        "dayjs-moment": "x",
        "unicode-uts35": "yyyy-MM-dd HH:mm:ss.SSS",
        strftime: "%s",
      },
    },
  ];
}

// ---------------------------------------------------------------------------
// Native Intl.DateTimeFormat Builder & Code Snippet Generator
// ---------------------------------------------------------------------------

const COMPARISON_LOCALES = [
  "zh-CN",
  "en-US",
  "en-GB",
  "ja-JP",
  "de-DE",
] as const;

export function getSupportedCalendars(): IntlCalendarOption[] {
  const candidates: IntlCalendarOption[] = [
    "auto",
    "gregory",
    "chinese",
    "japanese",
    "roc",
    "islamic",
  ];
  return candidates.filter((cal) => {
    if (cal === "auto") return true;
    try {
      new Intl.DateTimeFormat("en-US", { calendar: cal });
      return true;
    } catch {
      return false;
    }
  });
}

export function buildIntlFormatResult(
  instantMs: number,
  options: IntlBuilderOptions,
): IntlBuilderOutcome {
  const resolvedTz = resolveTimeZoneOption(options.timeZone);
  if (!isValidTimeZone(resolvedTz)) {
    return {
      ok: false,
      error: { code: "INVALID_TIMEZONE", field: "timezone" },
    };
  }
  const resolvedLocale = resolveLocaleOption(options.locale);
  if (!isValidLocale(resolvedLocale)) {
    return {
      ok: false,
      error: { code: "INVALID_LOCALE", field: "locale" },
    };
  }

  const warnings: DateFormatterWarning[] = [];
  const intlOpts: Intl.DateTimeFormatOptions = {
    timeZone: resolvedTz,
  };

  const hasDateStyle = options.dateStyle !== "none";
  const hasTimeStyle = options.timeStyle !== "none";

  if (hasDateStyle)
    intlOpts.dateStyle = options.dateStyle as
      | "full"
      | "long"
      | "medium"
      | "short";
  if (hasTimeStyle)
    intlOpts.timeStyle = options.timeStyle as
      | "full"
      | "long"
      | "medium"
      | "short";

  if (options.hourCycle !== "auto") {
    intlOpts.hourCycle = options.hourCycle;
  }
  if (options.calendar !== "auto") {
    intlOpts.calendar = options.calendar;
  }

  // ECMAScript Intl spec forbids combining timeZoneName with dateStyle or timeStyle
  if (options.timeZoneName !== "none") {
    if (hasDateStyle || hasTimeStyle) {
      warnings.push({ code: "INTL_TIMEZONE_NAME_IGNORED_WITH_STYLE" });
    } else {
      intlOpts.year = "numeric";
      intlOpts.month = "2-digit";
      intlOpts.day = "2-digit";
      intlOpts.hour = "2-digit";
      intlOpts.minute = "2-digit";
      intlOpts.second = "2-digit";
      intlOpts.timeZoneName = options.timeZoneName;
    }
  } else if (!hasDateStyle && !hasTimeStyle) {
    // Provide clean numeric defaults when both styles and timeZoneName are none
    intlOpts.year = "numeric";
    intlOpts.month = "2-digit";
    intlOpts.day = "2-digit";
    intlOpts.hour = "2-digit";
    intlOpts.minute = "2-digit";
    intlOpts.second = "2-digit";
  }

  const dateObj = new Date(instantMs);
  const formatted = getCachedIntlFormatter(resolvedLocale, intlOpts).format(
    dateObj,
  );

  const comparisons = COMPARISON_LOCALES.map((loc) => ({
    locale: loc,
    formatted: getCachedIntlFormatter(loc, intlOpts).format(dateObj),
  }));

  const snippet = generateIntlSnippet(resolvedLocale, intlOpts, instantMs);

  return {
    ok: true,
    formatted,
    resolvedLocale,
    resolvedOptions: intlOpts,
    snippet,
    comparisons,
    warnings,
  };
}

export function generateIntlSnippet(
  locale: string,
  options: Intl.DateTimeFormatOptions,
  instantMs: number,
): string {
  const optsJson = JSON.stringify(options, null, 2);
  const isoComment = formatUtcIsoSafe(instantMs);
  return [
    `// Zero-dependency native Intl.DateTimeFormat (${isoComment})`,
    `const formatter = new Intl.DateTimeFormat(${JSON.stringify(locale)}, ${optsJson});`,
    `const formatted = formatter.format(new Date(${Math.trunc(instantMs)}));`,
  ].join("\n");
}

function formatUtcIsoSafe(instantMs: number): string {
  const utc = extractZonedDateParts(instantMs, "Etc/UTC", "en-US");
  return `${pad4(utc.year)}-${pad2(utc.month)}-${pad2(utc.day)}T${pad2(utc.hour)}:${pad2(utc.minute)}:${pad2(utc.second)}.${pad3(utc.millisecond)}Z`;
}

// ---------------------------------------------------------------------------
// Batch Multiline Formatter & RFC 4180 CSV / JSON Export
// ---------------------------------------------------------------------------

export function formatDateBatch(
  rawText: string,
  options: DateFormatterBatchOptions,
): DateFormatterBatchResult {
  if (!rawText || rawText.trim().length === 0) {
    return { ok: false, error: { code: "BATCH_EMPTY", field: "batch" } };
  }

  const bytes = getUtf8ByteLength(rawText);
  if (bytes > MAX_FORMATTER_BATCH_BYTES) {
    return {
      ok: false,
      error: {
        code: "BATCH_TOO_LARGE",
        field: "batch",
        limit: MAX_FORMATTER_BATCH_BYTES,
      },
    };
  }

  const warnings: DateFormatterWarning[] = [];
  let text = rawText;
  let bomStripped = false;
  if (text.startsWith("\uFEFF")) {
    text = text.slice(1);
    bomStripped = true;
    warnings.push({ code: "BOM_STRIPPED" });
  }

  // Pre-validate timezone, locale, and pattern before iterating rows
  const resolvedTargetTz = resolveTimeZoneOption(options.targetTimeZone);
  if (!isValidTimeZone(resolvedTargetTz)) {
    return {
      ok: false,
      error: { code: "INVALID_TIMEZONE", field: "timezone" },
    };
  }
  const resolvedLocale = resolveLocaleOption(options.locale);
  if (!isValidLocale(resolvedLocale)) {
    return {
      ok: false,
      error: { code: "INVALID_LOCALE", field: "locale" },
    };
  }

  if (options.mode === "pattern") {
    const patternCheck = compileAndFormatPattern(0, options.pattern, {
      dialect: options.dialect,
      timeZone: resolvedTargetTz,
      locale: resolvedLocale,
    });
    if (!patternCheck.ok) {
      return { ok: false, error: patternCheck.error };
    }
    for (const w of patternCheck.warnings) {
      if (!warnings.some((x) => x.code === w.code)) {
        warnings.push(w);
      }
    }
  }

  const rawLines = text.split(/\r\n|\n|\r/);
  if (rawLines.length > MAX_FORMATTER_BATCH_LINES) {
    return {
      ok: false,
      error: {
        code: "BATCH_TOO_MANY_LINES",
        field: "batch",
        limit: MAX_FORMATTER_BATCH_LINES,
      },
    };
  }

  const ignoreComments = options.ignoreComments ?? true;
  const rows: DateFormatterBatchRow[] = [];
  let okCount = 0;
  let ambiguousCount = 0;
  let errorCount = 0;
  let skippedCount = 0;

  for (let i = 0; i < rawLines.length; i++) {
    const lineNo = i + 1;
    const trimmed = rawLines[i].trim();
    if (
      trimmed.length === 0 ||
      (ignoreComments && (trimmed.startsWith("#") || trimmed.startsWith("//")))
    ) {
      skippedCount += 1;
      continue;
    }

    const parsed = parseDateFormatterTextInput(
      trimmed,
      options.sourceTimeZone,
      0,
    );

    if (!parsed.ok) {
      errorCount += 1;
      rows.push({
        line: lineNo,
        status: "error",
        warnings: [],
        errorCode: parsed.error.code,
        errorColumn: parsed.error.position,
      });
      continue;
    }

    let formattedText: string;
    const rowWarnings = parsed.warnings.map((w) => w.code);

    if (options.mode === "intl" && options.intlOptions) {
      const intlRes = buildIntlFormatResult(
        parsed.instantMs,
        options.intlOptions,
      );
      if (!intlRes.ok) {
        errorCount += 1;
        rows.push({
          line: lineNo,
          status: "error",
          warnings: rowWarnings,
          errorCode: intlRes.error.code,
        });
        continue;
      }
      formattedText = intlRes.formatted;
    } else {
      const fmtRes = compileAndFormatPattern(
        parsed.instantMs,
        options.pattern,
        {
          dialect: options.dialect,
          timeZone: resolvedTargetTz,
          locale: resolvedLocale,
          fractionalRaw: parsed.fractionalRaw,
        },
      );
      if (!fmtRes.ok) {
        errorCount += 1;
        rows.push({
          line: lineNo,
          status: "error",
          warnings: rowWarnings,
          errorCode: fmtRes.error.code,
          errorColumn: fmtRes.error.position,
        });
        continue;
      }
      formattedText = fmtRes.formatted;
      for (const w of fmtRes.warnings) {
        if (!rowWarnings.includes(w.code)) rowWarnings.push(w.code);
      }
    }

    const isAmbiguous = Boolean(
      parsed.dstCandidates && parsed.dstCandidates.length > 1,
    );
    if (isAmbiguous) ambiguousCount += 1;
    else okCount += 1;

    rows.push({
      line: lineNo,
      status: isAmbiguous ? "ambiguous" : "ok",
      detectedKind: parsed.detectedKind,
      formatted: formattedText,
      utcIso: formatUtcIsoSafe(parsed.instantMs),
      unixMilliseconds: parsed.instantMs,
      warnings: rowWarnings,
    });
  }

  return {
    ok: true,
    rows,
    totalLines: rawLines.length,
    processedLines: rows.length,
    okCount,
    ambiguousCount,
    errorCount,
    skippedCount,
    bomStripped,
    warnings,
  };
}

function escapeCsvCell(
  value: string | number | boolean | undefined,
  neutralizeFormula = true,
): string {
  if (value === undefined) return "";
  let str = String(value);
  if (
    neutralizeFormula &&
    str.length > 0 &&
    FORMULA_PREFIX_RE.test(str) &&
    !/^-\d+(\.\d+)?$/.test(str) &&
    !/^[+-]\d{2}(:\d{2})?$/.test(str)
  ) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Serialize batch formatting report as JSON (zero raw sensitive text leakage).
 */
export function serializeDateFormatterBatchJson(
  result: DateFormatterBatchSuccess,
): string {
  return JSON.stringify(
    {
      summary: {
        totalLines: result.totalLines,
        processedLines: result.processedLines,
        okCount: result.okCount,
        ambiguousCount: result.ambiguousCount,
        errorCount: result.errorCount,
        skippedCount: result.skippedCount,
        bomStripped: result.bomStripped,
      },
      rows: result.rows.map((r) => ({
        line: r.line,
        status: r.status,
        detectedKind: r.detectedKind ?? null,
        formatted: r.formatted ?? null,
        utcIso: r.utcIso ?? null,
        unixMilliseconds: r.unixMilliseconds ?? null,
        warnings: r.warnings,
        errorCode: r.errorCode ?? null,
        errorColumn: r.errorColumn ?? null,
      })),
    },
    null,
    2,
  );
}

/**
 * Serialize batch formatting report as RFC 4180 CSV (LF-only, NO UTF-8 BOM, formula-safe).
 */
export function serializeDateFormatterBatchCsv(
  result: DateFormatterBatchSuccess,
): string {
  const lines = [
    "line,status,detected_kind,formatted,utc_iso,unix_ms,warnings,error_code,error_column",
  ];
  for (const r of result.rows) {
    lines.push(
      [
        escapeCsvCell(r.line, false),
        escapeCsvCell(r.status),
        escapeCsvCell(r.detectedKind),
        escapeCsvCell(r.formatted),
        escapeCsvCell(r.utcIso),
        escapeCsvCell(r.unixMilliseconds, false),
        escapeCsvCell(r.warnings.join(";")),
        escapeCsvCell(r.errorCode),
        escapeCsvCell(r.errorColumn, false),
      ].join(","),
    );
  }
  return lines.join("\n");
}
