/**
 * @file Pure-function Gregorian civil-date difference, workday accounting,
 * custom holiday/makeup-workday parser, business-day offset calculator,
 * and report serializers for T-45 (Date Diff & Workday Calculator).
 *
 * Strictly zero external date libraries, zero DOM/React dependencies,
 * zero network calls, zero persistence, and zero DST drift (pure integer
 * epoch-day arithmetic via Howard Hinnant's civil calendar algorithm,
 * supporting ISO 8601 years 0001–9999 without JS Date 0..99 +1900 bugs).
 *
 * T-45 日期差与工作日计算纯函数引擎：纯公历整数日运算、DST 免疫、O(1) 工作日与星期分布核算。
 */

export interface CivilDate {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

export interface IsoWeekInfo {
  isoYear: number;
  isoWeek: number;
  formatted: string; // e.g. "2020-W53"
}

export interface CivilDateMeta {
  date: CivilDate;
  formatted: string; // "YYYY-MM-DD"
  epochDay: number;
  utcMidnightMs: number;
  /** 0 = Sunday .. 6 = Saturday */
  weekday: number;
  isoWeek: IsoWeekInfo;
  dayOfYear: number; // 1..366
  quarter: 1 | 2 | 3 | 4;
  isLeapYear: boolean;
}

export type InclusiveMode = "exclusive" | "inclusive";
export type DiffDirection = "forward" | "same" | "backward";
export type OffsetUnitMode = "workday" | "calendar";
export type ExceptionListKind = "holiday" | "makeup";
export type CountdownZone = "local" | "utc";
export type CountdownStatus = "upcoming" | "reached" | "elapsed";

export interface WallTimeOfDay {
  hour: number; // 0..23
  minute: number; // 0..59
  second: number; // 0..59
}

export type ParseWallTimeResult =
  | { ok: true; time: WallTimeOfDay; normalized: string }
  | { ok: false; code: "INVALID_TIME_FORMAT" };

export type DateDiffErrorCode =
  | "EMPTY_INPUT"
  | "INVALID_FORMAT"
  | "INVALID_CALENDAR_DATE"
  | "INVALID_TIME_FORMAT"
  | "YEAR_OUT_OF_RANGE"
  | "INPUT_TOO_LARGE"
  | "INVALID_RAW_SURROGATE"
  | "REVERSED_RANGE"
  | "RULE_LIMIT_EXCEEDED"
  | "EXCEPTION_CONFLICT"
  | "INVALID_OFFSET"
  | "OFFSET_LIMIT_EXCEEDED"
  | "NO_WORKDAY_AVAILABLE";

export interface DateDiffError {
  code: DateDiffErrorCode;
  field?:
    | "start"
    | "end"
    | "base"
    | "offset"
    | "target"
    | "targetTime"
    | "holiday"
    | "makeup";
  line?: number;
  maxBytes?: number;
  actualBytes?: number;
  maxRules?: number;
  maxOffset?: number;
  conflicts?: ExceptionConflictItem[];
}

export interface ExceptionDateEntry {
  epochDay: number;
  date: string; // "YYYY-MM-DD"
  line: number; // 1-based line number of first occurrence
  note?: string; // In-memory metadata only; never echoed in errors
}

export interface ExceptionConflictItem {
  epochDay: number;
  date: string;
  holidayLine: number;
  makeupLine: number;
}

export interface ParseExceptionDatesSuccess {
  ok: true;
  entries: Map<number, ExceptionDateEntry>;
  uniqueCount: number;
  duplicateCount: number;
  bomIgnored: boolean;
  utf8Bytes: number;
}

export interface ParseExceptionDatesFailure {
  ok: false;
  error: DateDiffError;
  bomIgnored: boolean;
}

export type ParseExceptionDatesResult =
  | ParseExceptionDatesSuccess
  | ParseExceptionDatesFailure;

export type MatchedExceptionStatus =
  | "holiday-deducted"
  | "holiday-on-weekend"
  | "makeup-added"
  | "makeup-on-weekday";

export interface MatchedExceptionItem {
  epochDay: number;
  date: string;
  weekday: number;
  kind: ExceptionListKind;
  status: MatchedExceptionStatus;
  line: number;
  note?: string;
}

export interface YmdDecomposition {
  years: number;
  months: number;
  days: number;
}

export interface DateDiffInput {
  startDate: CivilDate;
  endDate: CivilDate;
  inclusiveMode: InclusiveMode;
  weekendDays: ReadonlySet<number>;
  holidays?: ReadonlyMap<number, ExceptionDateEntry> | ReadonlySet<number>;
  makeupWorkdays?:
    | ReadonlyMap<number, ExceptionDateEntry>
    | ReadonlySet<number>;
}

export interface DateDiffResult {
  start: CivilDateMeta;
  end: CivilDateMeta;
  inclusiveMode: InclusiveMode;
  direction: DiffDirection;
  weekendDays: number[];
  /** Raw calendar gap (hi - lo), always >= 0 */
  rawSpanDays: number;
  /** Effective counted days in the chosen inclusiveMode (always >= 0) */
  effectiveDays: number;
  /** Signed effective days (negative when endDate < startDate) */
  signedDays: number;
  weeks: number;
  remainingDays: number;
  /** Calendar span decomposition from min(start, end) to max(start, end) with month-end clamping */
  ymd: YmdDecomposition;
  /** Pure 24h/day calendar equivalents (DST-free) */
  equivalentHours: number;
  equivalentMinutes: number;
  equivalentSeconds: number;
  /** Index 0 = Sunday .. 6 = Saturday */
  weekdayCounts: [number, number, number, number, number, number, number];
  baseWeekendDays: number;
  baseWorkdays: number;
  holidaysInRange: number;
  effectiveHolidaysDeducted: number;
  holidaysOnWeekend: number;
  makeupsInRange: number;
  effectiveMakeupsAdded: number;
  makeupsOnWeekday: number;
  workdays: number;
  nonWorkdays: number;
  /** Percentage 0..100 */
  workdayRatio: number;
  matchedExceptions: MatchedExceptionItem[];
  totalMatchedExceptions: number;
  exceptionDetailsTruncated: boolean;
}

export interface DateOffsetInput {
  baseDate: CivilDate;
  mode: OffsetUnitMode;
  offset: number;
  weekendDays: ReadonlySet<number>;
  holidays?: ReadonlyMap<number, ExceptionDateEntry> | ReadonlySet<number>;
  makeupWorkdays?:
    | ReadonlyMap<number, ExceptionDateEntry>
    | ReadonlySet<number>;
}

export interface DateOffsetResult {
  base: CivilDateMeta;
  target: CivilDateMeta;
  mode: OffsetUnitMode;
  offset: number;
  baseIsWorkday: boolean;
  calendarSpanDays: number;
  signedCalendarSpanDays: number;
  weekendDays: number[];
  skippedNonWorkdays: number;
  matchedExceptions: MatchedExceptionItem[];
  totalMatchedExceptions: number;
  exceptionDetailsTruncated: boolean;
}

export type DateOffsetOutcome =
  | { ok: true; value: DateOffsetResult }
  | { ok: false; error: DateDiffError };

export interface CountdownInput {
  targetDate: CivilDate;
  targetTime?: WallTimeOfDay;
  zone: CountdownZone;
  nowMs: number;
  inclusiveMode?: InclusiveMode;
  /** Optional civil date override for "today" in deterministic tests. */
  todayDate?: CivilDate;
  weekendDays: ReadonlySet<number>;
  holidays?: ReadonlyMap<number, ExceptionDateEntry> | ReadonlySet<number>;
  makeupWorkdays?:
    | ReadonlyMap<number, ExceptionDateEntry>
    | ReadonlySet<number>;
}

export interface CountdownResult {
  target: CivilDateMeta;
  targetTimeNormalized: string; // "HH:mm:ss"
  zone: CountdownZone;
  targetInstantMs: number;
  nowMs: number;
  /** Signed milliseconds: targetInstantMs - nowMs */
  signedDeltaMs: number;
  /** Non-negative milliseconds */
  absDeltaMs: number;
  status: CountdownStatus;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalHours: number;
  totalMinutes: number;
  totalSeconds: number;
  today: CivilDateMeta;
  calendarDaysDelta: number;
  diffSummary: DateDiffResult;
}

/** Candidate A-013 boundary constants (explicit, inspectable, testable). */
export const MIN_YEAR = 1;
export const MAX_YEAR = 9999;
export const MAX_EXCEPTION_INPUT_BYTES = 512 * 1024; // 512 KiB
export const MAX_EXCEPTION_RULES = 2000;
export const MAX_ADD_OFFSET_DAYS = 1_000_000;
export const MAX_DETAIL_LIST_ITEMS = 500;

export const DATE_DIFF_CANDIDATE_LIMITS = {
  minYear: MIN_YEAR,
  maxYear: MAX_YEAR,
  maxExceptionInputBytes: MAX_EXCEPTION_INPUT_BYTES,
  maxExceptionRules: MAX_EXCEPTION_RULES,
  maxAddOffsetDays: MAX_ADD_OFFSET_DAYS,
  maxDetailListItems: MAX_DETAIL_LIST_ITEMS,
} as const;

const MS_PER_DAY = 86_400_000;
const BOM_CODE_UNIT = 0xfeff;
const DAYS_IN_MONTH_COMMON = [
  31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
] as const;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInMonth(year: number, month: number): number {
  if (month < 1 || month > 12 || !Number.isInteger(month)) return 0;
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return DAYS_IN_MONTH_COMMON[month - 1];
}

export function isValidCivilDate(date: CivilDate): boolean {
  if (
    !Number.isInteger(date.year) ||
    !Number.isInteger(date.month) ||
    !Number.isInteger(date.day)
  ) {
    return false;
  }
  if (date.year < MIN_YEAR || date.year > MAX_YEAR) return false;
  if (date.month < 1 || date.month > 12) return false;
  const maxDay = getDaysInMonth(date.year, date.month);
  return date.day >= 1 && date.day <= maxDay;
}

export function formatCivilDate(date: CivilDate): string {
  return `${String(date.year).padStart(4, "0")}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`;
}

/**
 * Convert a proleptic Gregorian CivilDate to integer days since 1970-01-01 (epochDay = 0).
 * Uses Howard Hinnant's pure integer algorithm — completely immune to DST and JS Date 0..99 +1900 bug.
 */
export function toEpochDay(date: CivilDate): number {
  const y = date.month <= 2 ? date.year - 1 : date.year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400; // [0, 399]
  const doy =
    Math.floor((153 * (date.month + (date.month > 2 ? -3 : 9)) + 2) / 5) +
    date.day -
    1; // [0, 365]
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy; // [0, 146096]
  return era * 146097 + doe - 719468;
}

/**
 * Convert integer days since 1970-01-01 back to a proleptic Gregorian CivilDate.
 */
export function fromEpochDay(epochDay: number): CivilDate {
  const z = Math.trunc(epochDay) + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097; // [0, 146096]
  const yoe = Math.floor(
    (doe -
      Math.floor(doe / 1460) +
      Math.floor(doe / 36524) -
      Math.floor(doe / 146096)) /
      365,
  ); // [0, 399]
  const y = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100)); // [0, 365]
  const mp = Math.floor((5 * doy + 2) / 153); // [0, 11]
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1; // [1, 31]
  const month = mp + (mp < 10 ? 3 : -9); // [1, 12]
  const year = month <= 2 ? y + 1 : y;
  return { year, month, day };
}

export const MIN_EPOCH_DAY = toEpochDay({ year: MIN_YEAR, month: 1, day: 1 });
export const MAX_EPOCH_DAY = toEpochDay({ year: MAX_YEAR, month: 12, day: 31 });

export function epochDayToUtcMidnightMs(epochDay: number): number {
  return Math.trunc(epochDay) * MS_PER_DAY;
}

/**
 * Return weekday for an epochDay: 0 = Sunday .. 6 = Saturday.
 * Safe for negative epochDays (dates before 1970-01-01).
 */
export function getWeekday(epochDay: number): number {
  return (((Math.trunc(epochDay) + 4) % 7) + 7) % 7;
}

export function getDayOfYear(date: CivilDate): number {
  return (
    toEpochDay(date) - toEpochDay({ year: date.year, month: 1, day: 1 }) + 1
  );
}

export function getQuarter(date: CivilDate): 1 | 2 | 3 | 4 {
  return (Math.floor((date.month - 1) / 3) + 1) as 1 | 2 | 3 | 4;
}

/**
 * Compute ISO-8601 week number and week-numbering year purely from epochDay.
 */
export function getIsoWeek(date: CivilDate): IsoWeekInfo {
  const epoch = toEpochDay(date);
  const isoDow = ((getWeekday(epoch) + 6) % 7) + 1; // Mon=1 .. Sun=7
  const thursdayEpoch = epoch + (4 - isoDow);
  const thursdayDate = fromEpochDay(thursdayEpoch);
  const isoYear = thursdayDate.year;
  const jan1Epoch = toEpochDay({ year: isoYear, month: 1, day: 1 });
  const isoWeek = Math.floor((thursdayEpoch - jan1Epoch) / 7) + 1;
  return {
    isoYear,
    isoWeek,
    formatted: `${String(isoYear).padStart(4, "0")}-W${String(isoWeek).padStart(2, "0")}`,
  };
}

export function getCivilDateMeta(date: CivilDate): CivilDateMeta {
  const epochDay = toEpochDay(date);
  return {
    date,
    formatted: formatCivilDate(date),
    epochDay,
    utcMidnightMs: epochDayToUtcMidnightMs(epochDay),
    weekday: getWeekday(epochDay),
    isoWeek: getIsoWeek(date),
    dayOfYear: getDayOfYear(date),
    quarter: getQuarter(date),
    isLeapYear: isLeapYear(date.year),
  };
}

export function getTodayLocalCivilDate(now: Date = new Date()): CivilDate {
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  };
}

export function getTodayUtcCivilDate(now: Date = new Date()): CivilDate {
  return {
    year: now.getUTCFullYear(),
    month: now.getUTCMonth() + 1,
    day: now.getUTCDate(),
  };
}

const WALL_TIME_REGEX = /^(\d{2}):(\d{2})(?::(\d{2}))?$/;

/**
 * Strictly parse optional 24-hour wall time (`HH:mm` or `HH:mm:ss`).
 * Empty/whitespace defaults to `00:00:00`. Rejects `24:00:00` and `:60`.
 */
export function parseWallTimeOfDay(raw: string): ParseWallTimeResult {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return {
      ok: true,
      time: { hour: 0, minute: 0, second: 0 },
      normalized: "00:00:00",
    };
  }
  const match = WALL_TIME_REGEX.exec(trimmed);
  if (!match) {
    return { ok: false, code: "INVALID_TIME_FORMAT" };
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const second = match[3] !== undefined ? Number(match[3]) : 0;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) {
    return { ok: false, code: "INVALID_TIME_FORMAT" };
  }
  return {
    ok: true,
    time: { hour, minute, second },
    normalized: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:${String(second).padStart(2, "0")}`,
  };
}

/**
 * Resolve a target CivilDate + WallTimeOfDay to epoch milliseconds in UTC or Local time.
 * Uses `toEpochDay` (UTC) or `Date#setFullYear` (Local) to avoid JS 0..99 +1900 bugs.
 */
export function resolveCountdownTargetMs(
  date: CivilDate,
  time: WallTimeOfDay,
  zone: CountdownZone,
): number {
  const timeOffsetMs =
    (time.hour * 3600 + time.minute * 60 + time.second) * 1000;
  if (zone === "utc") {
    return epochDayToUtcMidnightMs(toEpochDay(date)) + timeOffsetMs;
  }
  const local = new Date(0);
  local.setFullYear(date.year, date.month - 1, date.day);
  local.setHours(time.hour, time.minute, time.second, 0);
  return local.getTime();
}

/**
 * Compute a stateless wall-clock target-date countdown (or elapsed duration if past)
 * paired with T-45 workday & calendar-day accounting.
 * Pure function: recalculates directly from `targetInstantMs - nowMs` with zero drift.
 */
export function calculateTargetCountdown(
  input: CountdownInput,
): CountdownResult {
  const targetTime: WallTimeOfDay = input.targetTime ?? {
    hour: 0,
    minute: 0,
    second: 0,
  };
  const targetTimeNormalized = `${String(targetTime.hour).padStart(2, "0")}:${String(targetTime.minute).padStart(2, "0")}:${String(targetTime.second).padStart(2, "0")}`;
  const targetInstantMs = resolveCountdownTargetMs(
    input.targetDate,
    targetTime,
    input.zone,
  );
  const signedDeltaMs = targetInstantMs - input.nowMs;
  const absDeltaMs = Math.abs(signedDeltaMs);

  let status: CountdownStatus;
  if (absDeltaMs < 1000) {
    status = "reached";
  } else if (signedDeltaMs > 0) {
    status = "upcoming";
  } else {
    status = "elapsed";
  }

  const totalSeconds = status === "reached" ? 0 : Math.floor(absDeltaMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const totalHours = Math.floor(totalSeconds / 3600);
  const totalMinutes = Math.floor(totalSeconds / 60);

  const nowDateObj = new Date(input.nowMs);
  const todayCivil =
    input.todayDate ??
    (input.zone === "utc"
      ? getTodayUtcCivilDate(nowDateObj)
      : getTodayLocalCivilDate(nowDateObj));

  const diffSummary = calculateDateDiff({
    startDate: todayCivil,
    endDate: input.targetDate,
    inclusiveMode: input.inclusiveMode ?? "exclusive",
    weekendDays: input.weekendDays,
    holidays: input.holidays,
    makeupWorkdays: input.makeupWorkdays,
  });

  return {
    target: diffSummary.end,
    targetTimeNormalized,
    zone: input.zone,
    targetInstantMs,
    nowMs: input.nowMs,
    signedDeltaMs,
    absDeltaMs,
    status,
    days,
    hours,
    minutes,
    seconds,
    totalHours,
    totalMinutes,
    totalSeconds,
    today: diffSummary.start,
    calendarDaysDelta: diffSummary.end.epochDay - diffSummary.start.epochDay,
    diffSummary,
  };
}

/**
 * Format a human-readable bilingual plain-text summary for Target Countdown mode.
 */
export function formatCountdownSummary(
  result: CountdownResult,
  locale: "en" | "zh-CN",
): string {
  const pad2 = (n: number) => String(n).padStart(2, "0");
  const hms = `${pad2(result.hours)}:${pad2(result.minutes)}:${pad2(result.seconds)}`;
  const zoneLabel = result.zone === "utc" ? "UTC" : locale === "zh-CN" ? "本地时区" : "Local";

  if (locale === "zh-CN") {
    const statusText =
      result.status === "upcoming"
        ? `距离目标还有 ${result.days} 天 ${hms}`
        : result.status === "reached"
          ? "已到达目标时刻"
          : `已过去 ${result.days} 天 ${hms}`;
    return [
      `目标时刻：${result.target.formatted} ${result.targetTimeNormalized}（${zoneLabel}）`,
      `实时状态：${statusText}`,
      `总计等价：${result.totalHours} 小时 / ${result.totalMinutes} 分钟 / ${result.totalSeconds} 秒`,
      `日期与工作日（${result.today.formatted} → ${result.target.formatted}）：自然日 ${result.diffSummary.signedDays} 天，工作日 ${result.diffSummary.workdays} 天，非工作日 ${result.diffSummary.nonWorkdays} 天`,
    ].join("\n");
  }

  const statusText =
    result.status === "upcoming"
      ? `Remaining: ${result.days}d ${hms}`
      : result.status === "reached"
        ? "Target reached"
        : `Elapsed: ${result.days}d ${hms}`;
  return [
    `Target: ${result.target.formatted} ${result.targetTimeNormalized} (${zoneLabel})`,
    `Status: ${statusText}`,
    `Total Equivalent: ${result.totalHours} h / ${result.totalMinutes} min / ${result.totalSeconds} s`,
    `Calendar & Workdays (${result.today.formatted} -> ${result.target.formatted}): ${result.diffSummary.signedDays} calendar days, ${result.diffSummary.workdays} workdays, ${result.diffSummary.nonWorkdays} non-workdays`,
  ].join("\n");
}

export type ParseCivilDateResult =
  | {
      ok: true;
      date: CivilDate;
      normalized: string;
      epochDay: number;
      separatorNormalized: boolean;
    }
  | {
      ok: false;
      code:
        | "EMPTY_INPUT"
        | "INVALID_FORMAT"
        | "YEAR_OUT_OF_RANGE"
        | "INVALID_CALENDAR_DATE";
    };

const CIVIL_DATE_REGEX = /^(\d{4})([-/.])(\d{2})\2(\d{2})$/;

/**
 * Strictly parse YYYY-MM-DD (also accepting consistent `/` or `.` separators).
 * Rejects silent rollover dates (e.g. 2026-02-29, 2026-04-31, 2026-13-01) and year 0000.
 */
export function parseCivilDate(raw: string): ParseCivilDateResult {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return { ok: false, code: "EMPTY_INPUT" };
  }
  const match = CIVIL_DATE_REGEX.exec(trimmed);
  if (!match) {
    return { ok: false, code: "INVALID_FORMAT" };
  }
  const year = Number(match[1]);
  const sep = match[2];
  const month = Number(match[3]);
  const day = Number(match[4]);

  if (year < MIN_YEAR || year > MAX_YEAR) {
    return { ok: false, code: "YEAR_OUT_OF_RANGE" };
  }
  if (month < 1 || month > 12) {
    return { ok: false, code: "INVALID_CALENDAR_DATE" };
  }
  const maxDay = getDaysInMonth(year, month);
  if (day < 1 || day > maxDay) {
    return { ok: false, code: "INVALID_CALENDAR_DATE" };
  }
  const date: CivilDate = { year, month, day };
  return {
    ok: true,
    date,
    normalized: formatCivilDate(date),
    epochDay: toEpochDay(date),
    separatorNormalized: sep !== "-",
  };
}

function precheckExceptionText(
  source: string,
  maxBytes: number,
  field: ExceptionListKind,
):
  | { ok: true; bomIgnored: boolean; utf8Bytes: number }
  | { ok: false; bomIgnored: boolean; error: DateDiffError } {
  const len = source.length;
  const bomIgnored = len > 0 && source.charCodeAt(0) === BOM_CODE_UNIT;
  if (len === 0) {
    return { ok: true, bomIgnored: false, utf8Bytes: 0 };
  }
  if (len > maxBytes) {
    return {
      ok: false,
      bomIgnored,
      error: {
        code: "INPUT_TOO_LARGE",
        field,
        actualBytes: len,
        maxBytes,
      },
    };
  }

  let utf8Bytes = 0;
  let line = 1;
  for (let i = 0; i < len; ) {
    const cu = source.charCodeAt(i);
    if (cu >= 0xd800 && cu <= 0xdbff) {
      if (i + 1 < len) {
        const next = source.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) {
          utf8Bytes += 4;
          if (utf8Bytes > maxBytes) {
            return {
              ok: false,
              bomIgnored,
              error: {
                code: "INPUT_TOO_LARGE",
                field,
                actualBytes: utf8Bytes,
                maxBytes,
              },
            };
          }
          i += 2;
          continue;
        }
      }
      return {
        ok: false,
        bomIgnored,
        error: {
          code: "INVALID_RAW_SURROGATE",
          field,
          line,
        },
      };
    }
    if (cu >= 0xdc00 && cu <= 0xdfff) {
      return {
        ok: false,
        bomIgnored,
        error: {
          code: "INVALID_RAW_SURROGATE",
          field,
          line,
        },
      };
    }

    if (cu <= 0x7f) utf8Bytes += 1;
    else if (cu <= 0x7ff) utf8Bytes += 2;
    else utf8Bytes += 3;

    if (utf8Bytes > maxBytes) {
      return {
        ok: false,
        bomIgnored,
        error: {
          code: "INPUT_TOO_LARGE",
          field,
          actualBytes: utf8Bytes,
          maxBytes,
        },
      };
    }

    if (cu === 0x0d) {
      if (i + 1 < len && source.charCodeAt(i + 1) === 0x0a) {
        utf8Bytes += 1;
        if (utf8Bytes > maxBytes) {
          return {
            ok: false,
            bomIgnored,
            error: {
              code: "INPUT_TOO_LARGE",
              field,
              actualBytes: utf8Bytes,
              maxBytes,
            },
          };
        }
        i += 2;
      } else {
        i += 1;
      }
      line += 1;
    } else if (cu === 0x0a) {
      i += 1;
      line += 1;
    } else {
      i += 1;
    }
  }

  return { ok: true, bomIgnored, utf8Bytes };
}

const RANGE_LINE_REGEX =
  /^(\d{4}[-/.]\d{2}[-/.]\d{2})\s*(?:~|\.\.|\bto\b)\s*(\d{4}[-/.]\d{2}[-/.]\d{2})(?:[\s,;\t]+(.*))?$/i;
const SINGLE_LINE_REGEX = /^(\d{4}[-/.]\d{2}[-/.]\d{2})(?:[\s,;\t]+(.*))?$/;

/**
 * Parse a multiline custom holiday or makeup-workday text list purely in memory.
 * Supports:
 * - Leading UTF-8 BOM (stripped and flagged) and CRLF / LF / CR line endings
 * - Empty lines and `#` / `//` comment lines
 * - Single dates: `2026-10-01` or `2026-10-01,Note` / `2026-10-01 Note`
 * - Closed ranges: `2026-10-01~2026-10-07`, `2026-10-01..2026-10-07`, `2026-10-01 to 2026-10-07`
 * Errors report exact 1-based line numbers and NEVER echo sensitive note text.
 */
export function parseExceptionDates(
  raw: string,
  kind: ExceptionListKind = "holiday",
  options?: { maxBytes?: number; maxRules?: number },
): ParseExceptionDatesResult {
  const maxBytes = options?.maxBytes ?? MAX_EXCEPTION_INPUT_BYTES;
  const maxRules = options?.maxRules ?? MAX_EXCEPTION_RULES;

  const pre = precheckExceptionText(raw, maxBytes, kind);
  if (!pre.ok) {
    return { ok: false, bomIgnored: pre.bomIgnored, error: pre.error };
  }

  const normalizedSource = pre.bomIgnored ? raw.slice(1) : raw;
  const lines = normalizedSource.split(/\r\n|\r|\n/);

  const entries = new Map<number, ExceptionDateEntry>();
  let duplicateCount = 0;

  for (let idx = 0; idx < lines.length; idx++) {
    const lineNum = idx + 1;
    const trimmed = lines[idx].trim();
    if (trimmed === "" || trimmed.startsWith("#") || trimmed.startsWith("//")) {
      continue;
    }

    const rangeMatch = RANGE_LINE_REGEX.exec(trimmed);
    if (rangeMatch) {
      const startParsed = parseCivilDate(rangeMatch[1]);
      if (!startParsed.ok) {
        return {
          ok: false,
          bomIgnored: pre.bomIgnored,
          error: { code: startParsed.code, field: kind, line: lineNum },
        };
      }
      const endParsed = parseCivilDate(rangeMatch[2]);
      if (!endParsed.ok) {
        return {
          ok: false,
          bomIgnored: pre.bomIgnored,
          error: { code: endParsed.code, field: kind, line: lineNum },
        };
      }
      if (startParsed.epochDay > endParsed.epochDay) {
        return {
          ok: false,
          bomIgnored: pre.bomIgnored,
          error: { code: "REVERSED_RANGE", field: kind, line: lineNum },
        };
      }
      const span = endParsed.epochDay - startParsed.epochDay + 1;
      if (span > maxRules) {
        return {
          ok: false,
          bomIgnored: pre.bomIgnored,
          error: {
            code: "RULE_LIMIT_EXCEEDED",
            field: kind,
            line: lineNum,
            maxRules,
          },
        };
      }
      const noteText = rangeMatch[3]?.trim();
      for (let d = startParsed.epochDay; d <= endParsed.epochDay; d++) {
        if (entries.has(d)) {
          duplicateCount += 1;
        } else {
          if (entries.size >= maxRules) {
            return {
              ok: false,
              bomIgnored: pre.bomIgnored,
              error: {
                code: "RULE_LIMIT_EXCEEDED",
                field: kind,
                line: lineNum,
                maxRules,
              },
            };
          }
          entries.set(d, {
            epochDay: d,
            date: formatCivilDate(fromEpochDay(d)),
            line: lineNum,
            ...(noteText ? { note: noteText } : {}),
          });
        }
      }
      continue;
    }

    const singleMatch = SINGLE_LINE_REGEX.exec(trimmed);
    if (singleMatch) {
      const parsed = parseCivilDate(singleMatch[1]);
      if (!parsed.ok) {
        return {
          ok: false,
          bomIgnored: pre.bomIgnored,
          error: { code: parsed.code, field: kind, line: lineNum },
        };
      }
      const noteText = singleMatch[2]?.trim();
      if (entries.has(parsed.epochDay)) {
        duplicateCount += 1;
      } else {
        if (entries.size >= maxRules) {
          return {
            ok: false,
            bomIgnored: pre.bomIgnored,
            error: {
              code: "RULE_LIMIT_EXCEEDED",
              field: kind,
              line: lineNum,
              maxRules,
            },
          };
        }
        entries.set(parsed.epochDay, {
          epochDay: parsed.epochDay,
          date: parsed.normalized,
          line: lineNum,
          ...(noteText ? { note: noteText } : {}),
        });
      }
      continue;
    }

    return {
      ok: false,
      bomIgnored: pre.bomIgnored,
      error: { code: "INVALID_FORMAT", field: kind, line: lineNum },
    };
  }

  return {
    ok: true,
    entries,
    uniqueCount: entries.size,
    duplicateCount,
    bomIgnored: pre.bomIgnored,
    utf8Bytes: pre.utf8Bytes,
  };
}

/**
 * Detect mutual-exclusion conflicts where the same calendar date appears in both
 * custom holidays and makeup workdays.
 */
export function detectExceptionConflicts(
  holidays: ReadonlyMap<number, ExceptionDateEntry>,
  makeups: ReadonlyMap<number, ExceptionDateEntry>,
): ExceptionConflictItem[] {
  const conflicts: ExceptionConflictItem[] = [];
  if (holidays.size === 0 || makeups.size === 0) return conflicts;

  const [smaller, larger, smallerIsHoliday] =
    holidays.size <= makeups.size
      ? [holidays, makeups, true]
      : [makeups, holidays, false];

  for (const [epochDay, entry] of smaller) {
    const other = larger.get(epochDay);
    if (other) {
      conflicts.push({
        epochDay,
        date: entry.date,
        holidayLine: smallerIsHoliday ? entry.line : other.line,
        makeupLine: smallerIsHoliday ? other.line : entry.line,
      });
    }
  }
  conflicts.sort((a, b) => a.epochDay - b.epochDay);
  return conflicts;
}

function addCalendarMonthsClamped(
  base: CivilDate,
  addMonths: number,
): CivilDate {
  const totalMonthIndex = base.year * 12 + (base.month - 1) + addMonths;
  const year = Math.floor(totalMonthIndex / 12);
  const month = totalMonthIndex - year * 12 + 1;
  const day = Math.min(base.day, getDaysInMonth(year, month));
  return { year, month, day };
}

/**
 * Decompose the calendar span from `loDate` to `hiDate` (`loDate <= hiDate`) into
 * non-negative `{ years, months, days }` using month-end clamping.
 * Guarantee: `addCalendarMonthsClamped(loDate, years*12 + months) + days === hiDate`.
 */
export function decomposeYMD(
  loDate: CivilDate,
  hiDate: CivilDate,
): YmdDecomposition {
  const loEpoch = toEpochDay(loDate);
  const hiEpoch = toEpochDay(hiDate);
  if (loEpoch >= hiEpoch) {
    return { years: 0, months: 0, days: 0 };
  }

  let totalMonths =
    (hiDate.year - loDate.year) * 12 + (hiDate.month - loDate.month);
  let anchor = addCalendarMonthsClamped(loDate, totalMonths);
  if (toEpochDay(anchor) > hiEpoch) {
    totalMonths -= 1;
    anchor = addCalendarMonthsClamped(loDate, totalMonths);
  }
  const days = hiEpoch - toEpochDay(anchor);
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  return { years, months, days };
}

function normalizeExceptionMap(
  input?: ReadonlyMap<number, ExceptionDateEntry> | ReadonlySet<number>,
): Map<number, ExceptionDateEntry> {
  const map = new Map<number, ExceptionDateEntry>();
  if (!input) return map;
  if ("get" in input) {
    for (const [k, v] of input) {
      map.set(k, v);
    }
  } else {
    for (const epochDay of input) {
      map.set(epochDay, {
        epochDay,
        date: formatCivilDate(fromEpochDay(epochDay)),
        line: 0,
      });
    }
  }
  return map;
}

/**
 * O(1) weekday & workday calculator with O(K) custom holiday/makeup adjustment.
 */
export function calculateDateDiff(input: DateDiffInput): DateDiffResult {
  const startMeta = getCivilDateMeta(input.startDate);
  const endMeta = getCivilDateMeta(input.endDate);

  const direction: DiffDirection =
    startMeta.epochDay < endMeta.epochDay
      ? "forward"
      : startMeta.epochDay > endMeta.epochDay
        ? "backward"
        : "same";

  const loMeta = direction === "backward" ? endMeta : startMeta;
  const hiMeta = direction === "backward" ? startMeta : endMeta;

  const rawSpanDays = hiMeta.epochDay - loMeta.epochDay;
  const effectiveDays =
    input.inclusiveMode === "inclusive" ? rawSpanDays + 1 : rawSpanDays;
  const signedDays = direction === "backward" ? -effectiveDays : effectiveDays;

  const weeks = Math.floor(effectiveDays / 7);
  const remainingDays = effectiveDays % 7;
  const ymd = decomposeYMD(loMeta.date, hiMeta.date);

  const weekdayCounts: [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ] = [0, 0, 0, 0, 0, 0, 0];
  let baseWeekendDays = 0;
  let baseWorkdays = 0;

  let holidaysInRange = 0;
  let effectiveHolidaysDeducted = 0;
  let holidaysOnWeekend = 0;
  let makeupsInRange = 0;
  let effectiveMakeupsAdded = 0;
  let makeupsOnWeekday = 0;
  const allMatched: MatchedExceptionItem[] = [];

  if (effectiveDays > 0) {
    const rangeStart = loMeta.epochDay;
    const rangeEnd =
      input.inclusiveMode === "inclusive"
        ? hiMeta.epochDay
        : hiMeta.epochDay - 1;

    const fullWeeks = Math.floor(effectiveDays / 7);
    const rem = effectiveDays % 7;
    const startDow = getWeekday(rangeStart);

    for (let d = 0; d < 7; d++) {
      weekdayCounts[d] = fullWeeks;
    }
    for (let i = 0; i < rem; i++) {
      weekdayCounts[(startDow + i) % 7] += 1;
    }

    for (let d = 0; d < 7; d++) {
      if (input.weekendDays.has(d)) {
        baseWeekendDays += weekdayCounts[d];
      }
    }
    baseWorkdays = effectiveDays - baseWeekendDays;

    const holidaysMap = normalizeExceptionMap(input.holidays);
    const makeupsMap = normalizeExceptionMap(input.makeupWorkdays);

    for (const [epochDay, entry] of holidaysMap) {
      if (epochDay < rangeStart || epochDay > rangeEnd) continue;
      holidaysInRange += 1;
      const dow = getWeekday(epochDay);
      const isWeekend = input.weekendDays.has(dow);
      if (!isWeekend) {
        effectiveHolidaysDeducted += 1;
        allMatched.push({
          epochDay,
          date: entry.date,
          weekday: dow,
          kind: "holiday",
          status: "holiday-deducted",
          line: entry.line,
          note: entry.note,
        });
      } else {
        holidaysOnWeekend += 1;
        allMatched.push({
          epochDay,
          date: entry.date,
          weekday: dow,
          kind: "holiday",
          status: "holiday-on-weekend",
          line: entry.line,
          note: entry.note,
        });
      }
    }

    for (const [epochDay, entry] of makeupsMap) {
      if (epochDay < rangeStart || epochDay > rangeEnd) continue;
      makeupsInRange += 1;
      const dow = getWeekday(epochDay);
      const isWeekend = input.weekendDays.has(dow);
      if (isWeekend) {
        effectiveMakeupsAdded += 1;
        allMatched.push({
          epochDay,
          date: entry.date,
          weekday: dow,
          kind: "makeup",
          status: "makeup-added",
          line: entry.line,
          note: entry.note,
        });
      } else {
        makeupsOnWeekday += 1;
        allMatched.push({
          epochDay,
          date: entry.date,
          weekday: dow,
          kind: "makeup",
          status: "makeup-on-weekday",
          line: entry.line,
          note: entry.note,
        });
      }
    }
  }

  allMatched.sort((a, b) => a.epochDay - b.epochDay);
  const totalMatchedExceptions = allMatched.length;
  const exceptionDetailsTruncated =
    totalMatchedExceptions > MAX_DETAIL_LIST_ITEMS;
  const matchedExceptions = exceptionDetailsTruncated
    ? allMatched.slice(0, MAX_DETAIL_LIST_ITEMS)
    : allMatched;

  const workdays =
    baseWorkdays - effectiveHolidaysDeducted + effectiveMakeupsAdded;
  const nonWorkdays = effectiveDays - workdays;
  const workdayRatio = effectiveDays > 0 ? (workdays / effectiveDays) * 100 : 0;

  return {
    start: startMeta,
    end: endMeta,
    inclusiveMode: input.inclusiveMode,
    direction,
    weekendDays: Array.from(input.weekendDays).sort((a, b) => a - b),
    rawSpanDays,
    effectiveDays,
    signedDays,
    weeks,
    remainingDays,
    ymd,
    equivalentHours: effectiveDays * 24,
    equivalentMinutes: effectiveDays * 1440,
    equivalentSeconds: effectiveDays * 86400,
    weekdayCounts,
    baseWeekendDays,
    baseWorkdays,
    holidaysInRange,
    effectiveHolidaysDeducted,
    holidaysOnWeekend,
    makeupsInRange,
    effectiveMakeupsAdded,
    makeupsOnWeekday,
    workdays,
    nonWorkdays,
    workdayRatio,
    matchedExceptions,
    totalMatchedExceptions,
    exceptionDetailsTruncated,
  };
}

/** Count how many elements in a sorted number array lie in closed interval [lo, hi]. */
function countInSortedRange(sorted: number[], lo: number, hi: number): number {
  if (sorted.length === 0 || lo > hi) return 0;
  // Lower bound for lo
  let l = 0;
  let r = sorted.length;
  while (l < r) {
    const m = (l + r) >>> 1;
    if (sorted[m] < lo) l = m + 1;
    else r = m;
  }
  const startIdx = l;

  // Upper bound for hi
  l = startIdx;
  r = sorted.length;
  while (l < r) {
    const m = (l + r) >>> 1;
    if (sorted[m] <= hi) l = m + 1;
    else r = m;
  }
  return l - startIdx;
}

/** O(1) count of base workdays in closed interval [lo, hi]. */
function countBaseWorkdaysInClosedRange(
  lo: number,
  hi: number,
  weekendDays: ReadonlySet<number>,
): number {
  if (lo > hi) return 0;
  const len = hi - lo + 1;
  const fullWeeks = Math.floor(len / 7);
  const rem = len % 7;
  const workdaysPerWeek = 7 - weekendDays.size;
  let total = fullWeeks * workdaysPerWeek;
  const startDow = getWeekday(lo);
  for (let i = 0; i < rem; i++) {
    if (!weekendDays.has((startDow + i) % 7)) {
      total += 1;
    }
  }
  return total;
}

/**
 * Add or subtract calendar days or business days from a base civil date.
 * Uses binary search over O(1) + O(log K) workday counting so large offsets
 * (up to ±1,000,000) complete in sub-millisecond time with zero infinite-loop risk.
 */
export function addBusinessOrCalendarDays(
  input: DateOffsetInput,
): DateOffsetOutcome {
  if (!Number.isInteger(input.offset)) {
    return {
      ok: false,
      error: { code: "INVALID_OFFSET", field: "offset" },
    };
  }
  if (Math.abs(input.offset) > MAX_ADD_OFFSET_DAYS) {
    return {
      ok: false,
      error: {
        code: "OFFSET_LIMIT_EXCEEDED",
        field: "offset",
        maxOffset: MAX_ADD_OFFSET_DAYS,
      },
    };
  }

  const baseMeta = getCivilDateMeta(input.baseDate);
  const holidaysMap = normalizeExceptionMap(input.holidays);
  const makeupsMap = normalizeExceptionMap(input.makeupWorkdays);

  const isWorkdayEpoch = (epoch: number): boolean => {
    if (holidaysMap.has(epoch)) return false;
    if (makeupsMap.has(epoch)) return true;
    return !input.weekendDays.has(getWeekday(epoch));
  };

  const baseIsWorkday = isWorkdayEpoch(baseMeta.epochDay);

  if (input.mode === "calendar") {
    const targetEpoch = baseMeta.epochDay + input.offset;
    if (targetEpoch < MIN_EPOCH_DAY || targetEpoch > MAX_EPOCH_DAY) {
      return {
        ok: false,
        error: { code: "YEAR_OUT_OF_RANGE", field: "offset" },
      };
    }
    const targetMeta = getCivilDateMeta(fromEpochDay(targetEpoch));
    const span = Math.abs(input.offset);
    return {
      ok: true,
      value: {
        base: baseMeta,
        target: targetMeta,
        mode: "calendar",
        offset: input.offset,
        baseIsWorkday,
        calendarSpanDays: span,
        signedCalendarSpanDays: input.offset,
        weekendDays: Array.from(input.weekendDays).sort((a, b) => a - b),
        skippedNonWorkdays: 0,
        matchedExceptions: [],
        totalMatchedExceptions: 0,
        exceptionDetailsTruncated: false,
      },
    };
  }

  // Workday offset mode
  if (input.offset === 0) {
    return {
      ok: true,
      value: {
        base: baseMeta,
        target: baseMeta,
        mode: "workday",
        offset: 0,
        baseIsWorkday,
        calendarSpanDays: 0,
        signedCalendarSpanDays: 0,
        weekendDays: Array.from(input.weekendDays).sort((a, b) => a - b),
        skippedNonWorkdays: 0,
        matchedExceptions: [],
        totalMatchedExceptions: 0,
        exceptionDetailsTruncated: false,
      },
    };
  }

  // Pre-collect sorted effective holiday & makeup epochDays
  const effectiveHolidayEpochs: number[] = [];
  for (const epoch of holidaysMap.keys()) {
    if (!input.weekendDays.has(getWeekday(epoch))) {
      effectiveHolidayEpochs.push(epoch);
    }
  }
  effectiveHolidayEpochs.sort((a, b) => a - b);

  const effectiveMakeupEpochs: number[] = [];
  for (const epoch of makeupsMap.keys()) {
    if (input.weekendDays.has(getWeekday(epoch)) && !holidaysMap.has(epoch)) {
      effectiveMakeupEpochs.push(epoch);
    }
  }
  effectiveMakeupEpochs.sort((a, b) => a - b);

  const countWorkdaysInClosed = (lo: number, hi: number): number => {
    if (lo > hi) return 0;
    const base = countBaseWorkdaysInClosedRange(lo, hi, input.weekendDays);
    const deducted = countInSortedRange(effectiveHolidayEpochs, lo, hi);
    const added = countInSortedRange(effectiveMakeupEpochs, lo, hi);
    return base - deducted + added;
  };

  const targetSteps = Math.abs(input.offset);
  const allDaysOff = input.weekendDays.size >= 7;

  let targetEpoch: number;

  if (input.offset > 0) {
    const startSearch = baseMeta.epochDay + 1;
    if (startSearch > MAX_EPOCH_DAY) {
      return {
        ok: false,
        error: { code: "YEAR_OUT_OF_RANGE", field: "offset" },
      };
    }
    const maxAvailable = countWorkdaysInClosed(startSearch, MAX_EPOCH_DAY);
    if (maxAvailable < targetSteps) {
      return {
        ok: false,
        error: {
          code: allDaysOff ? "NO_WORKDAY_AVAILABLE" : "YEAR_OUT_OF_RANGE",
          field: "offset",
        },
      };
    }
    let lo = startSearch;
    let hi = MAX_EPOCH_DAY;
    while (lo < hi) {
      const mid = lo + Math.floor((hi - lo) / 2);
      if (countWorkdaysInClosed(startSearch, mid) >= targetSteps) {
        hi = mid;
      } else {
        lo = mid + 1;
      }
    }
    targetEpoch = lo;
  } else {
    const endSearch = baseMeta.epochDay - 1;
    if (endSearch < MIN_EPOCH_DAY) {
      return {
        ok: false,
        error: { code: "YEAR_OUT_OF_RANGE", field: "offset" },
      };
    }
    const maxAvailable = countWorkdaysInClosed(MIN_EPOCH_DAY, endSearch);
    if (maxAvailable < targetSteps) {
      return {
        ok: false,
        error: {
          code: allDaysOff ? "NO_WORKDAY_AVAILABLE" : "YEAR_OUT_OF_RANGE",
          field: "offset",
        },
      };
    }
    let lo = MIN_EPOCH_DAY;
    let hi = endSearch;
    while (lo < hi) {
      const mid = lo + Math.ceil((hi - lo) / 2);
      if (countWorkdaysInClosed(mid, endSearch) >= targetSteps) {
        lo = mid;
      } else {
        hi = mid - 1;
      }
    }
    targetEpoch = lo;
  }

  const targetMeta = getCivilDateMeta(fromEpochDay(targetEpoch));
  const signedCalendarSpanDays = targetEpoch - baseMeta.epochDay;
  const calendarSpanDays = Math.abs(signedCalendarSpanDays);
  const skippedNonWorkdays = Math.max(0, calendarSpanDays - targetSteps);

  // Collect matched exceptions traversed between (base, target] or [target, base)
  const rangeLo = input.offset > 0 ? baseMeta.epochDay + 1 : targetEpoch;
  const rangeHi = input.offset > 0 ? targetEpoch : baseMeta.epochDay - 1;

  const matched: MatchedExceptionItem[] = [];
  for (const [epochDay, entry] of holidaysMap) {
    if (epochDay < rangeLo || epochDay > rangeHi) continue;
    const dow = getWeekday(epochDay);
    const isWeekend = input.weekendDays.has(dow);
    matched.push({
      epochDay,
      date: entry.date,
      weekday: dow,
      kind: "holiday",
      status: isWeekend ? "holiday-on-weekend" : "holiday-deducted",
      line: entry.line,
      note: entry.note,
    });
  }
  for (const [epochDay, entry] of makeupsMap) {
    if (epochDay < rangeLo || epochDay > rangeHi) continue;
    const dow = getWeekday(epochDay);
    const isWeekend = input.weekendDays.has(dow);
    matched.push({
      epochDay,
      date: entry.date,
      weekday: dow,
      kind: "makeup",
      status: isWeekend ? "makeup-added" : "makeup-on-weekday",
      line: entry.line,
      note: entry.note,
    });
  }
  matched.sort((a, b) => a.epochDay - b.epochDay);
  const totalMatchedExceptions = matched.length;
  const exceptionDetailsTruncated =
    totalMatchedExceptions > MAX_DETAIL_LIST_ITEMS;

  return {
    ok: true,
    value: {
      base: baseMeta,
      target: targetMeta,
      mode: "workday",
      offset: input.offset,
      baseIsWorkday,
      calendarSpanDays,
      signedCalendarSpanDays,
      weekendDays: Array.from(input.weekendDays).sort((a, b) => a - b),
      skippedNonWorkdays,
      matchedExceptions: exceptionDetailsTruncated
        ? matched.slice(0, MAX_DETAIL_LIST_ITEMS)
        : matched,
      totalMatchedExceptions,
      exceptionDetailsTruncated,
    },
  };
}

/**
 * Format a human-readable bilingual plain-text summary report.
 */
export function formatDateDiffSummary(
  result: DateDiffResult,
  locale: "en" | "zh-CN",
): string {
  const modeText =
    locale === "zh-CN"
      ? result.inclusiveMode === "inclusive"
        ? "含起止日 [start, end]"
        : "排除结束日 [start, end)"
      : result.inclusiveMode === "inclusive"
        ? "Inclusive [start, end]"
        : "Exclusive [start, end)";

  if (locale === "zh-CN") {
    const dirText =
      result.direction === "backward"
        ? "反向（结束早于开始）"
        : result.direction === "same"
          ? "同日"
          : "正序";
    return [
      `起止日期：${result.start.formatted} → ${result.end.formatted}（${dirText}）`,
      `统计口径：${modeText}`,
      `自然日差：${result.signedDays} 天（绝对值 ${result.effectiveDays} 天 / ${result.weeks} 周 ${result.remainingDays} 天）`,
      `日历跨度（月末对齐）：${result.ymd.years} 年 ${result.ymd.months} 月 ${result.ymd.days} 天`,
      `工作日：${result.workdays} 天（${result.workdayRatio.toFixed(2)}%）`,
      `非工作日：${result.nonWorkdays} 天（常规周末 ${result.baseWeekendDays} 天，节假日净扣减 ${result.effectiveHolidaysDeducted} 天，补班净增加 ${result.effectiveMakeupsAdded} 天）`,
      `纯日历等价时长（24h/天，不含 DST）：${result.equivalentHours} 小时 / ${result.equivalentMinutes} 分钟 / ${result.equivalentSeconds} 秒`,
    ].join("\n");
  }

  const dirText =
    result.direction === "backward"
      ? "Backward (end before start)"
      : result.direction === "same"
        ? "Same day"
        : "Forward";
  return [
    `Date Range: ${result.start.formatted} -> ${result.end.formatted} (${dirText})`,
    `Boundary Mode: ${modeText}`,
    `Calendar Days: ${result.signedDays} days (abs ${result.effectiveDays} days / ${result.weeks}w ${result.remainingDays}d)`,
    `Calendar Span (Month-End Clamped): ${result.ymd.years}y ${result.ymd.months}m ${result.ymd.days}d`,
    `Workdays: ${result.workdays} (${result.workdayRatio.toFixed(2)}%)`,
    `Non-Workdays: ${result.nonWorkdays} (base weekends: ${result.baseWeekendDays}, holidays deducted: ${result.effectiveHolidaysDeducted}, makeups added: ${result.effectiveMakeupsAdded})`,
    `Calendar Equivalent (24h/day, DST-free): ${result.equivalentHours} h / ${result.equivalentMinutes} min / ${result.equivalentSeconds} s`,
  ].join("\n");
}

/**
 * Serialize DateDiffResult as a structured JSON string (2-space indent, LF).
 */
export function serializeDateDiffJson(result: DateDiffResult): string {
  return JSON.stringify(
    {
      startDate: result.start.formatted,
      endDate: result.end.formatted,
      direction: result.direction,
      inclusiveMode: result.inclusiveMode,
      weekendDays: result.weekendDays,
      effectiveDays: result.effectiveDays,
      signedDays: result.signedDays,
      rawSpanDays: result.rawSpanDays,
      weeks: result.weeks,
      remainingDays: result.remainingDays,
      calendarSpanYmd: result.ymd,
      workdays: result.workdays,
      nonWorkdays: result.nonWorkdays,
      workdayRatioPercent: Number(result.workdayRatio.toFixed(2)),
      breakdown: {
        baseWorkdays: result.baseWorkdays,
        baseWeekendDays: result.baseWeekendDays,
        holidaysInRange: result.holidaysInRange,
        effectiveHolidaysDeducted: result.effectiveHolidaysDeducted,
        holidaysOnWeekend: result.holidaysOnWeekend,
        makeupsInRange: result.makeupsInRange,
        effectiveMakeupsAdded: result.effectiveMakeupsAdded,
        makeupsOnWeekday: result.makeupsOnWeekday,
      },
      calendarEquivalents24h: {
        hours: result.equivalentHours,
        minutes: result.equivalentMinutes,
        seconds: result.equivalentSeconds,
      },
      weekdayCounts: {
        sun: result.weekdayCounts[0],
        mon: result.weekdayCounts[1],
        tue: result.weekdayCounts[2],
        wed: result.weekdayCounts[3],
        thu: result.weekdayCounts[4],
        fri: result.weekdayCounts[5],
        sat: result.weekdayCounts[6],
      },
      startMeta: {
        weekday: result.start.weekday,
        isoWeek: result.start.isoWeek.formatted,
        dayOfYear: result.start.dayOfYear,
        quarter: result.start.quarter,
        isLeapYear: result.start.isLeapYear,
      },
      endMeta: {
        weekday: result.end.weekday,
        isoWeek: result.end.isoWeek.formatted,
        dayOfYear: result.end.dayOfYear,
        quarter: result.end.quarter,
        isLeapYear: result.end.isLeapYear,
      },
      matchedExceptions: result.matchedExceptions.map((item) => ({
        date: item.date,
        kind: item.kind,
        status: item.status,
      })),
      totalMatchedExceptions: result.totalMatchedExceptions,
      exceptionDetailsTruncated: result.exceptionDetailsTruncated,
    },
    null,
    2,
  );
}

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

function escapeCsvCell(
  value: string | number | boolean,
  neutralizeFormula = false,
): string {
  let str = String(value);
  if (neutralizeFormula && str.length > 0 && FORMULA_PREFIX_RE.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Serialize DateDiffResult as RFC 4180 CSV with unified LF line endings and NO UTF-8 BOM.
 */
export function serializeDateDiffCsv(result: DateDiffResult): string {
  const rows: [string, string | number | boolean][] = [
    ["start_date", result.start.formatted],
    ["end_date", result.end.formatted],
    ["direction", result.direction],
    ["inclusive_mode", result.inclusiveMode],
    ["weekend_days", result.weekendDays.join(";")],
    ["effective_days", result.effectiveDays],
    ["signed_days", result.signedDays],
    ["weeks", result.weeks],
    ["remaining_days", result.remainingDays],
    ["ymd_years", result.ymd.years],
    ["ymd_months", result.ymd.months],
    ["ymd_days", result.ymd.days],
    ["workdays", result.workdays],
    ["non_workdays", result.nonWorkdays],
    ["workday_ratio_percent", result.workdayRatio.toFixed(2)],
    ["base_workdays", result.baseWorkdays],
    ["base_weekend_days", result.baseWeekendDays],
    ["effective_holidays_deducted", result.effectiveHolidaysDeducted],
    ["holidays_on_weekend", result.holidaysOnWeekend],
    ["effective_makeups_added", result.effectiveMakeupsAdded],
    ["makeups_on_weekday", result.makeupsOnWeekday],
    ["equivalent_hours_24h", result.equivalentHours],
    ["equivalent_minutes_24h", result.equivalentMinutes],
    ["equivalent_seconds_24h", result.equivalentSeconds],
    ["start_iso_week", result.start.isoWeek.formatted],
    ["end_iso_week", result.end.isoWeek.formatted],
  ];

  const lines = ["metric,value"];
  for (const [key, val] of rows) {
    lines.push(`${escapeCsvCell(key)},${escapeCsvCell(val)}`);
  }

  if (result.matchedExceptions.length > 0) {
    lines.push("");
    lines.push("exception_date,kind,status");
    for (const item of result.matchedExceptions) {
      lines.push(
        `${escapeCsvCell(item.date)},${escapeCsvCell(item.kind)},${escapeCsvCell(item.status)}`,
      );
    }
  }

  return lines.join("\n");
}
