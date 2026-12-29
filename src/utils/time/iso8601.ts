/**
 * @file Zero-dependency pure-TypeScript ISO 8601 & RFC 3339 parser, dialect
 * diagnostician, token anatomy extractor, normalizer, Duration/Interval engine,
 * and batch report serializer for T-47 (ISO 8601 Parser).
 *
 * Strictly zero native Date string parsing, zero external date libraries,
 * zero DOM/React dependencies, zero console logging, zero persistence, and zero
 * raw-input echoing in error payloads.
 *
 * T-47 ISO 8601 解析纯函数引擎：严格词法/语法校验、方言差异诊断、词元解剖、
 * 纳秒精度保真、浮动时间 IANA/DST 解析、Duration/Interval 与批量报告导出。
 */

import {
  MAX_YEAR,
  MIN_YEAR,
  epochDayToUtcMidnightMs,
  formatCivilDate,
  fromEpochDay,
  getDayOfYear,
  getDaysInMonth,
  getIsoWeek,
  getQuarter,
  getWeekday,
  isLeapYear,
  toEpochDay,
  type CivilDate,
} from "./dateDiff.ts";
import {
  detectLocalTimeZone,
  formatIsoOffset,
  formatUtcOffset,
  getTimeZoneOffsetMinutes,
  getTimeZoneShortName,
  getZonedParts,
  isDstActive,
  isValidTimeZone,
  resolveWallTime,
} from "./engine.ts";
import type { WallTimeCandidate } from "./types.ts";

/** Candidate A-013 / A-016 boundary constants (explicit, inspectable, testable). */
export const MAX_SINGLE_INPUT_CHARS = 512;
export const MAX_BATCH_INPUT_BYTES = 512 * 1024; // 512 KiB
export const MAX_BATCH_LINES = 5000;
export const MAX_FRACTIONAL_DIGITS = 30;
export const MAX_INTERVAL_PREVIEW_COUNT = 20;

export const ISO8601_CANDIDATE_LIMITS = {
  minYear: MIN_YEAR,
  maxYear: MAX_YEAR,
  maxSingleInputChars: MAX_SINGLE_INPUT_CHARS,
  maxBatchInputBytes: MAX_BATCH_INPUT_BYTES,
  maxBatchLines: MAX_BATCH_LINES,
  maxFractionalDigits: MAX_FRACTIONAL_DIGITS,
  maxIntervalPreviewCount: MAX_INTERVAL_PREVIEW_COUNT,
} as const;

export type IsoDialect =
  | "iso8601-strict"
  | "rfc3339"
  | "iso-relaxed-diagnose";

/**
 * Policy for handling floating (offset-less) date-times:
 * - "floating": keep naive, do NOT guess UTC or local instant (default)
 * - "utc": assume UTC (+00:00)
 * - "local": resolve in browser's detected local IANA timezone (with DST Gap/Overlap)
 * - Any valid IANA timezone ID (e.g. "America/New_York", "Asia/Tokyo")
 */
export type MissingZonePolicy = "floating" | "utc" | "local" | (string & {});

export type IsoValueKind =
  | "instant"
  | "floating-datetime"
  | "calendar-date"
  | "week-date"
  | "ordinal-date"
  | "reduced-date"
  | "duration"
  | "interval";

export type IsoFormatStyle = "extended" | "basic" | "mixed" | "neutral";

export type IsoOffsetKind = "z" | "numeric" | "neg-zero" | "none" | "assumed";

export type IsoTokenKind =
  | "year"
  | "month"
  | "day"
  | "week"
  | "weekday"
  | "ordinal"
  | "hour"
  | "minute"
  | "second"
  | "fraction"
  | "offset"
  | "separator"
  | "designator"
  | "duration-value"
  | "duration-unit"
  | "repeat";

export interface IsoToken {
  kind: IsoTokenKind;
  labelKey: string;
  raw: string;
  /** UTF-16 inclusive start index in input */
  start: number;
  /** UTF-16 exclusive end index in input */
  end: number;
}

export type IsoWarningCode =
  | "END_OF_DAY_24"
  | "PRECISION_TRUNCATED_FOR_JS_DATE"
  | "UNKNOWN_LOCAL_OFFSET_NEG_ZERO"
  | "FLOATING_TIME_NO_INSTANT"
  | "ASSUMED_TIMEZONE_APPLIED"
  | "DST_OVERLAP_AMBIGUOUS"
  | "DIALECT_LOWERCASE_T"
  | "DIALECT_SPACE_SEPARATOR"
  | "DIALECT_LOWERCASE_Z"
  | "DIALECT_MIXED_BASIC_EXTENDED"
  | "DIALECT_COMMA_DECIMAL"
  | "DIALECT_SIGNED_DURATION"
  | "DURATION_VARIABLE_CALENDAR_UNITS"
  | "DURATION_FIXED_24H_NO_DST"
  | "INTERVAL_MIXED_OFFSET"
  | "INTERVAL_PREVIEW_TRUNCATED"
  | "BOM_IGNORED";

export type IsoErrorCode =
  | "EMPTY_INPUT"
  | "INPUT_TOO_LONG"
  | "BATCH_TOO_LARGE"
  | "BATCH_LINE_LIMIT_EXCEEDED"
  | "INVALID_RAW_SURROGATE"
  | "LEADING_OR_TRAILING_WHITESPACE"
  | "INVALID_SYNTAX"
  | "YEAR_OUT_OF_RANGE"
  | "INVALID_CALENDAR_DATE"
  | "INVALID_ISO_WEEK"
  | "INVALID_ISO_WEEKDAY"
  | "INVALID_ORDINAL_DAY"
  | "MIXED_BASIC_EXTENDED"
  | "INVALID_TIME_COMPONENT"
  | "INVALID_24_HOUR"
  | "END_OF_DAY_24_FORBIDDEN_IN_RFC3339"
  | "LEAP_SECOND_DETECTED"
  | "FRACTION_NOT_ON_LOWEST_COMPONENT"
  | "FRACTION_TOO_LONG"
  | "INVALID_FRACTION"
  | "COMMA_FRACTION_FORBIDDEN_IN_RFC3339"
  | "INVALID_OFFSET"
  | "NEGATIVE_ZERO_OFFSET_FORBIDDEN"
  | "LOWERCASE_T_FORBIDDEN"
  | "SPACE_SEPARATOR_FORBIDDEN"
  | "LOWERCASE_Z_FORBIDDEN"
  | "RFC3339_REQUIRES_FULL_DATETIME_OFFSET"
  | "RFC3339_FORBIDS_BASIC_OR_ALT_DATE"
  | "RFC3339_FORBIDS_DURATION_OR_INTERVAL"
  | "INVALID_ASSUMED_TIMEZONE"
  | "DST_GAP_NONEXISTENT_TIME"
  | "INVALID_DURATION"
  | "DURATION_WEEK_MIXED"
  | "DURATION_UNIT_ORDER_OR_DUP"
  | "DURATION_FRACTION_NOT_LAST"
  | "INVALID_INTERVAL"
  | "REVERSED_INTERVAL";

export interface IsoParseError {
  code: IsoErrorCode;
  /** UTF-16 inclusive start offset */
  start: number;
  /** UTF-16 exclusive end offset */
  end: number;
  /** 1-based line number */
  line: number;
  /** 1-based column number */
  column: number;
  maxChars?: number;
  maxBytes?: number;
  maxLines?: number;
}

export interface IsoDateMetadata {
  civilDate: CivilDate;
  formattedDate: string;
  epochDay: number;
  /** 0 = Sunday .. 6 = Saturday */
  weekday: number;
  /** 1 = Monday .. 7 = Sunday */
  isoWeekday: number;
  isoYear: number;
  isoWeek: number;
  isoWeeksInYear: 52 | 53;
  dayOfYear: number;
  daysInMonth: number;
  quarter: 1 | 2 | 3 | 4;
  isLeapYear: boolean;
}

export interface IsoDateTimeComponents {
  dateKind: "calendar" | "week" | "ordinal" | "reduced-year" | "reduced-month" | "reduced-week";
  year: number;
  month?: number;
  day?: number;
  isoWeekYear?: number;
  isoWeek?: number;
  isoWeekday?: number;
  ordinalDay?: number;
  hasTime: boolean;
  hour?: number;
  minute?: number;
  second?: number;
  millisecond?: number;
  /** Raw fractional digits without decimal separator, e.g. "123456789" */
  fractionalRaw?: string;
  fractionalSeparator?: "." | ",";
  fractionalUnit?: "hour" | "minute" | "second";
  precisionTruncatedForJsDate: boolean;
  isEndOfDay24: boolean;
  offsetKind: IsoOffsetKind;
  offsetMinutes?: number;
  offsetRaw?: string;
  assumedTimeZone?: string;
  formatStyle: IsoFormatStyle;
  /** Inclusive Gregorian coverage for reduced precision (YYYY, YYYY-MM, YYYY-Www) */
  coverageStart?: string;
  coverageEnd?: string;
}

export interface IsoNormalizedFormats {
  isoExtendedOriginal?: string;
  isoExtendedUtc?: string;
  isoBasic?: string;
  isoBasicUtc?: string;
  rfc3339?: string;
  isoWeekDate?: string;
  isoOrdinalDate?: string;
  unixSeconds?: string;
  unixMilliseconds?: string;
  targetZoneLabel?: string;
  targetZoneReadable?: string;
  targetZoneOffset?: string;
  targetZoneIsDst?: boolean;
}

export interface IsoDurationComponents {
  sign: 1 | -1;
  isWeekForm: boolean;
  years: number;
  months: number;
  weeks: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  fractionalUnit?: "years" | "months" | "weeks" | "days" | "hours" | "minutes" | "seconds";
  fractionalRaw?: string;
  hasCalendarVariableUnits: boolean;
  /** Exact total seconds on pure 24h/day calendar basis (undefined if years or months > 0) */
  exactTotalSeconds?: number;
  normalized: string;
}

export interface IsoIntervalOccurrence {
  index: number;
  startIso: string;
  endIso?: string;
  startInstantMs?: number;
  endInstantMs?: number;
}

export interface IsoIntervalComponents {
  form: "start-end" | "start-duration" | "duration-end";
  repeating: boolean;
  /** null means unbounded R/... */
  repeatCount: number | null;
  start?: IsoParseSuccess;
  end?: IsoParseSuccess;
  duration?: IsoDurationComponents;
  spanMs?: number;
  spanDays?: number;
  previewOccurrences: IsoIntervalOccurrence[];
  occurrencesTruncated: boolean;
  normalized: string;
}

export interface IsoParseSuccess {
  ok: true;
  kind: IsoValueKind;
  dialect: IsoDialect;
  tokens: IsoToken[];
  warnings: IsoWarningCode[];
  components?: IsoDateTimeComponents;
  dateMeta?: IsoDateMetadata;
  /** Exact Unix ms if an absolute instant is defined */
  instantMs?: number;
  /** Present when floating time + IANA zone hits a DST Overlap */
  dstAmbiguousCandidates?: WallTimeCandidate[];
  selectedCandidateIndex?: number;
  normalized?: IsoNormalizedFormats;
  duration?: IsoDurationComponents;
  interval?: IsoIntervalComponents;
}

export interface IsoParseFailure {
  ok: false;
  dialect: IsoDialect;
  error: IsoParseError;
}

export type IsoParseResult = IsoParseSuccess | IsoParseFailure;

export interface IsoParseOptions {
  dialect?: IsoDialect;
  missingZonePolicy?: MissingZonePolicy;
  /** Target IANA timezone for human-readable display output (defaults to local) */
  displayTimeZone?: string;
  /** Candidate index when resolving a DST Overlap (0 or 1) */
  ambiguityCandidateIndex?: number;
  /** Internal: UTF-16 base offset when parsing sub-expressions inside an interval */
  _baseOffset?: number;
}

const MS_PER_DAY = 86_400_000;
const BOM_CODE_UNIT = 0xfeff;
const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

const pad2 = (n: number): string => String(n).padStart(2, "0");
const pad3 = (n: number): string => String(n).padStart(3, "0");
const pad4 = (n: number): string => String(n).padStart(4, "0");

function isDigit(ch: string | undefined): boolean {
  return ch !== undefined && ch >= "0" && ch <= "9";
}

function isAllDigits(str: string): boolean {
  if (str.length === 0) return false;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    if (c < 48 || c > 57) return false;
  }
  return true;
}

function hasUnpairedSurrogate(str: string): number {
  const len = str.length;
  for (let i = 0; i < len; i++) {
    const cu = str.charCodeAt(i);
    if (cu >= 0xd800 && cu <= 0xdbff) {
      if (i + 1 < len) {
        const next = str.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) {
          i += 1;
          continue;
        }
      }
      return i;
    }
    if (cu >= 0xdc00 && cu <= 0xdfff) {
      return i;
    }
  }
  return -1;
}

function fail(
  dialect: IsoDialect,
  code: IsoErrorCode,
  start: number,
  end: number,
  extra?: Partial<IsoParseError>,
): IsoParseFailure {
  const safeStart = Math.max(0, start);
  const safeEnd = Math.max(safeStart, end);
  return {
    ok: false,
    dialect,
    error: {
      code,
      start: safeStart,
      end: safeEnd,
      line: 1,
      column: safeStart + 1,
      ...extra,
    },
  };
}

/**
 * Return the exact number of ISO 8601 weeks (52 or 53) in the given ISO week-numbering year.
 * Dec 28 always lies in the final ISO week of its year.
 */
export function getIsoWeeksInYear(isoYear: number): 52 | 53 {
  const info = getIsoWeek({ year: isoYear, month: 12, day: 28 });
  return info.isoWeek === 53 ? 53 : 52;
}

/**
 * Convert an ISO week date (isoYear, isoWeek 1..53, isoWeekday 1=Mon..7=Sun)
 * to a proleptic Gregorian CivilDate without using JS Date.
 */
export function isoWeekDateToCivilDate(
  isoYear: number,
  isoWeek: number,
  isoWeekday: number,
): CivilDate {
  const jan4Epoch = toEpochDay({ year: isoYear, month: 1, day: 4 });
  const jan4IsoDow = ((getWeekday(jan4Epoch) + 6) % 7) + 1; // 1=Mon..7=Sun
  const week1MonEpoch = jan4Epoch - (jan4IsoDow - 1);
  const targetEpoch = week1MonEpoch + (isoWeek - 1) * 7 + (isoWeekday - 1);
  return fromEpochDay(targetEpoch);
}

/**
 * Convert an ISO ordinal date (year, dayOfYear 1..366) to a proleptic Gregorian CivilDate.
 */
export function ordinalDateToCivilDate(
  year: number,
  dayOfYear: number,
): CivilDate {
  const jan1Epoch = toEpochDay({ year, month: 1, day: 1 });
  return fromEpochDay(jan1Epoch + (dayOfYear - 1));
}

function buildDateMetadata(civilDate: CivilDate): IsoDateMetadata {
  const epochDay = toEpochDay(civilDate);
  const weekday = getWeekday(epochDay);
  const isoWeekday = ((weekday + 6) % 7) + 1;
  const isoWeekInfo = getIsoWeek(civilDate);
  return {
    civilDate,
    formattedDate: formatCivilDate(civilDate),
    epochDay,
    weekday,
    isoWeekday,
    isoYear: isoWeekInfo.isoYear,
    isoWeek: isoWeekInfo.isoWeek,
    isoWeeksInYear: getIsoWeeksInYear(isoWeekInfo.isoYear),
    dayOfYear: getDayOfYear(civilDate),
    daysInMonth: getDaysInMonth(civilDate.year, civilDate.month),
    quarter: getQuarter(civilDate),
    isLeapYear: isLeapYear(civilDate.year),
  };
}

/**
 * Decompose an exact UTC instantMs into proleptic Gregorian UTC parts (safe for years 0001..9999).
 */
function decomposeUtcInstant(instantMs: number): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  millisecond: number;
} {
  const utcEpochDay = Math.floor(instantMs / MS_PER_DAY);
  let rem = instantMs - utcEpochDay * MS_PER_DAY;
  if (rem < 0) rem += MS_PER_DAY;
  const hour = Math.floor(rem / 3_600_000);
  rem -= hour * 3_600_000;
  const minute = Math.floor(rem / 60_000);
  rem -= minute * 60_000;
  const second = Math.floor(rem / 1000);
  const millisecond = Math.trunc(rem - second * 1000);
  const date = fromEpochDay(utcEpochDay);
  return {
    year: date.year,
    month: date.month,
    day: date.day,
    hour,
    minute,
    second,
    millisecond,
  };
}

function formatUtcIsoExtended(
  instantMs: number,
  fractionalRaw?: string,
  includeMsWhenZero = false,
): string {
  const p = decomposeUtcInstant(instantMs);
  let frac = "";
  if (fractionalRaw && fractionalRaw.length > 0) {
    frac = `.${fractionalRaw}`;
  } else if (p.millisecond !== 0 || includeMsWhenZero) {
    frac = `.${pad3(p.millisecond)}`;
  }
  return `${pad4(p.year)}-${pad2(p.month)}-${pad2(p.day)}T${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}${frac}Z`;
}

function formatUtcIsoBasic(instantMs: number, fractionalRaw?: string): string {
  const p = decomposeUtcInstant(instantMs);
  let frac = "";
  if (fractionalRaw && fractionalRaw.length > 0) {
    frac = `.${fractionalRaw}`;
  } else if (p.millisecond !== 0) {
    frac = `.${pad3(p.millisecond)}`;
  }
  return `${pad4(p.year)}${pad2(p.month)}${pad2(p.day)}T${pad2(p.hour)}${pad2(p.minute)}${pad2(p.second)}${frac}Z`;
}

function formatExactUnixSeconds(instantMs: number): string {
  const isNeg = instantMs < 0;
  const abs = Math.abs(Math.trunc(instantMs));
  const whole = Math.floor(abs / 1000);
  const ms = abs % 1000;
  if (ms === 0) {
    return `${isNeg && whole > 0 ? "-" : ""}${whole}`;
  }
  const frac = pad3(ms).replace(/0+$/, "");
  return `${isNeg ? "-" : ""}${whole}.${frac}`;
}

function formatReadableInZone(
  instantMs: number,
  timeZone: string,
): {
  readable: string;
  offset: string;
  isDst: boolean;
  label: string;
} {
  const tz = isValidTimeZone(timeZone) ? timeZone : "Etc/UTC";
  const parts = getZonedParts(instantMs, tz);
  const offsetMinutes = getTimeZoneOffsetMinutes(instantMs, tz);
  const offset = formatUtcOffset(offsetMinutes);
  const shortName = getTimeZoneShortName(instantMs, tz);
  const dst = isDstActive(instantMs, tz);
  const msPart = parts.millisecond > 0 ? `.${pad3(parts.millisecond)}` : "";
  const readable = `${pad4(parts.year)}-${pad2(parts.month)}-${pad2(parts.day)} ${pad2(parts.hour)}:${pad2(parts.minute)}:${pad2(parts.second)}${msPart} (${offset}${shortName && shortName !== offset ? ` ${shortName}` : ""})`;
  return {
    readable,
    offset,
    isDst: dst,
    label: tz,
  };
}

/**
 * Parse a decimal fraction string (digits only) into a floating number in [0, 1).
 * Also detects whether precision exceeds 3 decimal places with non-zero sub-ms digits.
 */
function parseFractionDigits(digits: string): {
  value: number;
  hasSubMillisecondDigits: boolean;
} {
  const value = Number(`0.${digits}`);
  const tail = digits.slice(3);
  const hasSubMillisecondDigits = /[1-9]/.test(tail);
  return { value, hasSubMillisecondDigits };
}

/**
 * Parse an ISO 8601 Duration: [+-]?P([nW] | [nY][nM][nD][T[nH][nM][nS]])
 */
function parseDurationInternal(
  input: string,
  dialect: IsoDialect,
  baseOffset: number,
): IsoParseResult {
  if (dialect === "rfc3339") {
    return fail(
      dialect,
      "RFC3339_FORBIDS_DURATION_OR_INTERVAL",
      baseOffset,
      baseOffset + input.length,
    );
  }

  const tokens: IsoToken[] = [];
  const warnings: IsoWarningCode[] = [];
  let pos = 0;
  let sign: 1 | -1 = 1;

  if (input[pos] === "+" || input[pos] === "-") {
    sign = input[pos] === "-" ? -1 : 1;
    tokens.push({
      kind: "designator",
      labelKey: "tokSign",
      raw: input[pos],
      start: baseOffset + pos,
      end: baseOffset + pos + 1,
    });
    if (dialect === "iso8601-strict") {
      warnings.push("DIALECT_SIGNED_DURATION");
    }
    pos += 1;
  }

  if (input[pos] !== "P") {
    return fail(
      dialect,
      "INVALID_DURATION",
      baseOffset + pos,
      baseOffset + Math.min(input.length, pos + 1),
    );
  }

  tokens.push({
    kind: "designator",
    labelKey: "tokDurationP",
    raw: "P",
    start: baseOffset + pos,
    end: baseOffset + pos + 1,
  });
  pos += 1;

  if (pos >= input.length) {
    return fail(
      dialect,
      "INVALID_DURATION",
      baseOffset,
      baseOffset + input.length,
    );
  }

  let inTime = false;
  let years = 0;
  let months = 0;
  let weeks = 0;
  let days = 0;
  let hours = 0;
  let minutes = 0;
  let seconds = 0;

  let hasAnyComponent = false;
  let hasTimeComponent = false;
  let isWeekForm = false;
  let hasNonWeekComponent = false;
  let sawFraction = false;
  let fractionalUnit: IsoDurationComponents["fractionalUnit"];
  let fractionalRaw: string | undefined;

  const dateOrder: Record<string, number> = { Y: 1, M: 2, D: 3 };
  const timeOrder: Record<string, number> = { H: 1, M: 2, S: 3 };
  let lastDateOrder = 0;
  let lastTimeOrder = 0;

  while (pos < input.length) {
    const ch = input[pos];
    if (ch === "T") {
      if (inTime) {
        return fail(
          dialect,
          "INVALID_DURATION",
          baseOffset + pos,
          baseOffset + pos + 1,
        );
      }
      if (isWeekForm) {
        return fail(
          dialect,
          "DURATION_WEEK_MIXED",
          baseOffset + pos,
          baseOffset + pos + 1,
        );
      }
      if (sawFraction) {
        return fail(
          dialect,
          "DURATION_FRACTION_NOT_LAST",
          baseOffset + pos,
          baseOffset + pos + 1,
        );
      }
      inTime = true;
      tokens.push({
        kind: "separator",
        labelKey: "tokTimeDesignator",
        raw: "T",
        start: baseOffset + pos,
        end: baseOffset + pos + 1,
      });
      pos += 1;
      if (pos >= input.length) {
        // Dangling "PT"
        return fail(
          dialect,
          "INVALID_DURATION",
          baseOffset + pos - 1,
          baseOffset + pos,
        );
      }
      continue;
    }

    if (sawFraction) {
      return fail(
        dialect,
        "DURATION_FRACTION_NOT_LAST",
        baseOffset + pos,
        baseOffset + input.length,
      );
    }

    // Read integer digits
    const numStart = pos;
    while (pos < input.length && isDigit(input[pos])) {
      pos += 1;
    }
    if (pos === numStart) {
      return fail(
        dialect,
        "INVALID_DURATION",
        baseOffset + pos,
        baseOffset + Math.min(input.length, pos + 1),
      );
    }
    const intPart = input.slice(numStart, pos);

    // Optional fraction
    let fracPart: string | undefined;
    if (pos < input.length && (input[pos] === "." || input[pos] === ",")) {
      const sep = input[pos];
      if (sep === "," && dialect === "iso-relaxed-diagnose") {
        warnings.push("DIALECT_COMMA_DECIMAL");
      }
      const fracStart = pos + 1;
      pos = fracStart;
      while (pos < input.length && isDigit(input[pos])) {
        pos += 1;
      }
      fracPart = input.slice(fracStart, pos);
      if (fracPart.length === 0) {
        return fail(
          dialect,
          "INVALID_FRACTION",
          baseOffset + fracStart - 1,
          baseOffset + pos,
        );
      }
      if (fracPart.length > MAX_FRACTIONAL_DIGITS) {
        return fail(
          dialect,
          "FRACTION_TOO_LONG",
          baseOffset + fracStart,
          baseOffset + pos,
        );
      }
      sawFraction = true;
    }

    if (pos >= input.length) {
      return fail(
        dialect,
        "INVALID_DURATION",
        baseOffset + numStart,
        baseOffset + pos,
      );
    }

    const unitStart = pos;
    const unit = input[pos];
    pos += 1;

    const numericValue = Number(
      fracPart ? `${intPart}.${fracPart}` : intPart,
    );
    if (!Number.isFinite(numericValue)) {
      return fail(
        dialect,
        "INVALID_DURATION",
        baseOffset + numStart,
        baseOffset + unitStart,
      );
    }

    tokens.push({
      kind: "duration-value",
      labelKey: "tokDurationNum",
      raw: input.slice(numStart, unitStart),
      start: baseOffset + numStart,
      end: baseOffset + unitStart,
    });

    if (!inTime) {
      if (unit === "W") {
        if (hasNonWeekComponent || isWeekForm) {
          return fail(
            dialect,
            hasNonWeekComponent
              ? "DURATION_WEEK_MIXED"
              : "DURATION_UNIT_ORDER_OR_DUP",
            baseOffset + unitStart,
            baseOffset + pos,
          );
        }
        isWeekForm = true;
        weeks = numericValue;
        if (fracPart) {
          fractionalUnit = "weeks";
          fractionalRaw = fracPart;
        }
        tokens.push({
          kind: "duration-unit",
          labelKey: "tokUnitW",
          raw: unit,
          start: baseOffset + unitStart,
          end: baseOffset + pos,
        });
      } else if (unit in dateOrder) {
        if (isWeekForm) {
          return fail(
            dialect,
            "DURATION_WEEK_MIXED",
            baseOffset + unitStart,
            baseOffset + pos,
          );
        }
        const ord = dateOrder[unit];
        if (ord <= lastDateOrder) {
          return fail(
            dialect,
            "DURATION_UNIT_ORDER_OR_DUP",
            baseOffset + unitStart,
            baseOffset + pos,
          );
        }
        lastDateOrder = ord;
        hasNonWeekComponent = true;
        if (unit === "Y") {
          years = numericValue;
          if (fracPart) {
            fractionalUnit = "years";
            fractionalRaw = fracPart;
          }
          tokens.push({
            kind: "duration-unit",
            labelKey: "tokUnitY",
            raw: unit,
            start: baseOffset + unitStart,
            end: baseOffset + pos,
          });
        } else if (unit === "M") {
          months = numericValue;
          if (fracPart) {
            fractionalUnit = "months";
            fractionalRaw = fracPart;
          }
          tokens.push({
            kind: "duration-unit",
            labelKey: "tokUnitMo",
            raw: unit,
            start: baseOffset + unitStart,
            end: baseOffset + pos,
          });
        } else {
          days = numericValue;
          if (fracPart) {
            fractionalUnit = "days";
            fractionalRaw = fracPart;
          }
          tokens.push({
            kind: "duration-unit",
            labelKey: "tokUnitD",
            raw: unit,
            start: baseOffset + unitStart,
            end: baseOffset + pos,
          });
        }
      } else {
        return fail(
          dialect,
          "INVALID_DURATION",
          baseOffset + unitStart,
          baseOffset + pos,
        );
      }
    } else {
      if (!(unit in timeOrder)) {
        return fail(
          dialect,
          "INVALID_DURATION",
          baseOffset + unitStart,
          baseOffset + pos,
        );
      }
      const ord = timeOrder[unit];
      if (ord <= lastTimeOrder) {
        return fail(
          dialect,
          "DURATION_UNIT_ORDER_OR_DUP",
          baseOffset + unitStart,
          baseOffset + pos,
        );
      }
      lastTimeOrder = ord;
      hasTimeComponent = true;
      if (unit === "H") {
        hours = numericValue;
        if (fracPart) {
          fractionalUnit = "hours";
          fractionalRaw = fracPart;
        }
        tokens.push({
          kind: "duration-unit",
          labelKey: "tokUnitH",
          raw: unit,
          start: baseOffset + unitStart,
          end: baseOffset + pos,
        });
      } else if (unit === "M") {
        minutes = numericValue;
        if (fracPart) {
          fractionalUnit = "minutes";
          fractionalRaw = fracPart;
        }
        tokens.push({
          kind: "duration-unit",
          labelKey: "tokUnitMi",
          raw: unit,
          start: baseOffset + unitStart,
          end: baseOffset + pos,
        });
      } else {
        seconds = numericValue;
        if (fracPart) {
          fractionalUnit = "seconds";
          fractionalRaw = fracPart;
        }
        tokens.push({
          kind: "duration-unit",
          labelKey: "tokUnitS",
          raw: unit,
          start: baseOffset + unitStart,
          end: baseOffset + pos,
        });
      }
    }

    hasAnyComponent = true;
  }

  if (!hasAnyComponent || (inTime && !hasTimeComponent)) {
    return fail(
      dialect,
      "INVALID_DURATION",
      baseOffset,
      baseOffset + input.length,
    );
  }

  const hasCalendarVariableUnits = years !== 0 || months !== 0;
  let exactTotalSeconds: number | undefined;

  if (hasCalendarVariableUnits) {
    warnings.push("DURATION_VARIABLE_CALENDAR_UNITS");
  } else {
    const unsignedSec =
      weeks * 7 * 86_400 +
      days * 86_400 +
      hours * 3_600 +
      minutes * 60 +
      seconds;
    exactTotalSeconds = sign * unsignedSec;
    if (weeks > 0 || days > 0) {
      warnings.push("DURATION_FIXED_24H_NO_DST");
    }
  }

  // Canonical duration string (always '.' decimal separator)
  let normalized = `${sign < 0 ? "-" : ""}P`;
  if (isWeekForm) {
    normalized += `${weeks}W`;
  } else {
    if (years !== 0) normalized += `${years}Y`;
    if (months !== 0) normalized += `${months}M`;
    if (days !== 0) normalized += `${days}D`;
    if (hours !== 0 || minutes !== 0 || seconds !== 0) {
      normalized += "T";
      if (hours !== 0) normalized += `${hours}H`;
      if (minutes !== 0) normalized += `${minutes}M`;
      if (seconds !== 0) normalized += `${seconds}S`;
    }
    if (normalized === "P" || normalized === "-P") {
      normalized += "T0S";
    }
  }

  return {
    ok: true,
    kind: "duration",
    dialect,
    tokens,
    warnings,
    duration: {
      sign,
      isWeekForm,
      years,
      months,
      weeks,
      days,
      hours,
      minutes,
      seconds,
      fractionalUnit,
      fractionalRaw,
      hasCalendarVariableUnits,
      exactTotalSeconds,
      normalized,
    },
  };
}

/**
 * Add a parsed ISO Duration (including calendar years/months with month-end clamping)
 * to a UTC anchor instantMs (safe for years 0001..9999).
 */
export function applyDurationToAnchor(
  duration: IsoDurationComponents,
  anchorInstantMs: number,
  multiplier = 1,
): { ok: true; instantMs: number; isoUtc: string } | { ok: false; code: "YEAR_OUT_OF_RANGE" } {
  const s = duration.sign * multiplier;
  const p = decomposeUtcInstant(anchorInstantMs);

  let year = p.year;
  let month = p.month;
  let day = p.day;

  const totalMonthsDelta = Math.trunc(duration.years * s) * 12 + Math.trunc(duration.months * s);
  if (totalMonthsDelta !== 0) {
    const idx = year * 12 + (month - 1) + totalMonthsDelta;
    year = Math.floor(idx / 12);
    month = idx - year * 12 + 1;
    if (year < MIN_YEAR || year > MAX_YEAR) {
      return { ok: false, code: "YEAR_OUT_OF_RANGE" };
    }
    day = Math.min(day, getDaysInMonth(year, month));
  }

  const baseEpochDay = toEpochDay({ year, month, day });
  const baseMs =
    baseEpochDay * MS_PER_DAY +
    p.hour * 3_600_000 +
    p.minute * 60_000 +
    p.second * 1000 +
    p.millisecond;

  const fixedDeltaMs = Math.round(
    s *
      (duration.weeks * 7 * MS_PER_DAY +
        duration.days * MS_PER_DAY +
        duration.hours * 3_600_000 +
        duration.minutes * 60_000 +
        duration.seconds * 1000),
  );

  const resultMs = baseMs + fixedDeltaMs;
  const resultParts = decomposeUtcInstant(resultMs);
  if (resultParts.year < MIN_YEAR || resultParts.year > MAX_YEAR) {
    return { ok: false, code: "YEAR_OUT_OF_RANGE" };
  }

  return {
    ok: true,
    instantMs: resultMs,
    isoUtc: formatUtcIsoExtended(resultMs),
  };
}

/**
 * Parse an ISO 8601 Interval: start/end, start/duration, duration/end, or R[n]/...
 */
function parseIntervalInternal(
  input: string,
  options: IsoParseOptions,
): IsoParseResult {
  const dialect = options.dialect ?? "iso8601-strict";
  if (dialect === "rfc3339") {
    return fail(
      dialect,
      "RFC3339_FORBIDS_DURATION_OR_INTERVAL",
      0,
      input.length,
    );
  }

  const parts = input.split("/");
  if (parts.length < 2 || parts.length > 3) {
    return fail(dialect, "INVALID_INTERVAL", 0, input.length);
  }

  const tokens: IsoToken[] = [];
  const warnings: IsoWarningCode[] = [];
  let repeating = false;
  let repeatCount: number | null = null;
  let partOffset = 0;
  let idx = 0;

  if (parts.length === 3) {
    const rPart = parts[0];
    if (!rPart.startsWith("R")) {
      return fail(dialect, "INVALID_INTERVAL", 0, rPart.length);
    }
    repeating = true;
    const countStr = rPart.slice(1);
    if (countStr === "") {
      repeatCount = null;
    } else if (!isAllDigits(countStr)) {
      return fail(dialect, "INVALID_INTERVAL", 1, rPart.length);
    } else {
      repeatCount = Number(countStr);
      if (!Number.isSafeInteger(repeatCount) || repeatCount < 0) {
        return fail(dialect, "INVALID_INTERVAL", 1, rPart.length);
      }
    }
    tokens.push({
      kind: "repeat",
      labelKey: "tokRepeat",
      raw: rPart,
      start: 0,
      end: rPart.length,
    });
    tokens.push({
      kind: "separator",
      labelKey: "tokIntervalSlash",
      raw: "/",
      start: rPart.length,
      end: rPart.length + 1,
    });
    partOffset = rPart.length + 1;
    idx = 1;
  }

  const leftStr = parts[idx];
  const leftStart = partOffset;
  const slashPos = leftStart + leftStr.length;
  const rightStr = parts[idx + 1];
  const rightStart = slashPos + 1;

  if (!leftStr || !rightStr) {
    return fail(dialect, "INVALID_INTERVAL", 0, input.length);
  }

  const leftIsDuration = /^[+-]?P/.test(leftStr);
  const rightIsDuration = /^[+-]?P/.test(rightStr);

  if (leftIsDuration && rightIsDuration) {
    return fail(dialect, "INVALID_INTERVAL", 0, input.length);
  }

  const leftRes = parseIso8601(leftStr, {
    ...options,
    _baseOffset: leftStart,
  });
  if (!leftRes.ok) return leftRes;

  const rightRes = parseIso8601(rightStr, {
    ...options,
    _baseOffset: rightStart,
  });
  if (!rightRes.ok) return rightRes;

  tokens.push(...leftRes.tokens);
  tokens.push({
    kind: "separator",
    labelKey: "tokIntervalSlash",
    raw: "/",
    start: slashPos,
    end: slashPos + 1,
  });
  tokens.push(...rightRes.tokens);

  for (const w of leftRes.warnings) {
    if (!warnings.includes(w)) warnings.push(w);
  }
  for (const w of rightRes.warnings) {
    if (!warnings.includes(w)) warnings.push(w);
  }

  const previewOccurrences: IsoIntervalOccurrence[] = [];
  let occurrencesTruncated = false;
  let spanMs: number | undefined;
  let spanDays: number | undefined;
  let form: IsoIntervalComponents["form"];

  if (!leftIsDuration && !rightIsDuration) {
    form = "start-end";
    // Check mixed offset warning
    const leftHasOffset =
      leftRes.components?.offsetKind !== undefined &&
      leftRes.components.offsetKind !== "none";
    const rightHasOffset =
      rightRes.components?.offsetKind !== undefined &&
      rightRes.components.offsetKind !== "none";
    if (
      leftRes.components?.hasTime &&
      rightRes.components?.hasTime &&
      leftHasOffset !== rightHasOffset
    ) {
      warnings.push("INTERVAL_MIXED_OFFSET");
    }

    // Check reversed order
    if (leftRes.instantMs !== undefined && rightRes.instantMs !== undefined) {
      if (rightRes.instantMs < leftRes.instantMs) {
        return fail(dialect, "REVERSED_INTERVAL", rightStart, input.length);
      }
      spanMs = rightRes.instantMs - leftRes.instantMs;
      spanDays = spanMs / MS_PER_DAY;
    } else if (leftRes.dateMeta && rightRes.dateMeta) {
      if (rightRes.dateMeta.epochDay < leftRes.dateMeta.epochDay) {
        return fail(dialect, "REVERSED_INTERVAL", rightStart, input.length);
      }
      spanDays = rightRes.dateMeta.epochDay - leftRes.dateMeta.epochDay;
      spanMs = spanDays * MS_PER_DAY;
    }

    const startIso =
      leftRes.normalized?.isoExtendedOriginal ??
      leftRes.dateMeta?.formattedDate ??
      leftStr;
    const endIso =
      rightRes.normalized?.isoExtendedOriginal ??
      rightRes.dateMeta?.formattedDate ??
      rightStr;

    const totalRuns = repeating ? (repeatCount ?? Infinity) : 1;
    const previewCount = Math.min(totalRuns, MAX_INTERVAL_PREVIEW_COUNT);
    if (totalRuns > MAX_INTERVAL_PREVIEW_COUNT) {
      occurrencesTruncated = true;
      warnings.push("INTERVAL_PREVIEW_TRUNCATED");
    }

    if (spanMs !== undefined && leftRes.instantMs !== undefined) {
      for (let i = 0; i < previewCount; i++) {
        const sMs = leftRes.instantMs + i * spanMs;
        const eMs = sMs + spanMs;
        previewOccurrences.push({
          index: i + 1,
          startIso: formatUtcIsoExtended(sMs),
          endIso: formatUtcIsoExtended(eMs),
          startInstantMs: sMs,
          endInstantMs: eMs,
        });
      }
    } else if (previewCount > 0) {
      previewOccurrences.push({
        index: 1,
        startIso,
        endIso,
        startInstantMs: leftRes.instantMs,
        endInstantMs: rightRes.instantMs,
      });
    }

    return {
      ok: true,
      kind: "interval",
      dialect,
      tokens,
      warnings,
      interval: {
        form,
        repeating,
        repeatCount,
        start: leftRes,
        end: rightRes,
        spanMs,
        spanDays,
        previewOccurrences,
        occurrencesTruncated,
        normalized: `${repeating ? `R${repeatCount ?? ""}/` : ""}${startIso}/${endIso}`,
      },
    };
  }

  if (!leftIsDuration && rightIsDuration && rightRes.duration) {
    form = "start-duration";
    const dur = rightRes.duration;
    const baseMs =
      leftRes.instantMs ??
      (leftRes.dateMeta
        ? epochDayToUtcMidnightMs(leftRes.dateMeta.epochDay)
        : undefined);

    const totalRuns = repeating ? (repeatCount ?? Infinity) : 1;
    const previewCount = Math.min(totalRuns, MAX_INTERVAL_PREVIEW_COUNT);
    if (totalRuns > MAX_INTERVAL_PREVIEW_COUNT) {
      occurrencesTruncated = true;
      warnings.push("INTERVAL_PREVIEW_TRUNCATED");
    }

    if (baseMs !== undefined) {
      for (let i = 0; i < previewCount; i++) {
        const sRes =
          i === 0
            ? { ok: true as const, instantMs: baseMs, isoUtc: formatUtcIsoExtended(baseMs) }
            : applyDurationToAnchor(dur, baseMs, i);
        const eRes = applyDurationToAnchor(dur, baseMs, i + 1);
        if (!sRes.ok || !eRes.ok) break;
        previewOccurrences.push({
          index: i + 1,
          startIso: sRes.isoUtc,
          endIso: eRes.isoUtc,
          startInstantMs: sRes.instantMs,
          endInstantMs: eRes.instantMs,
        });
      }
      if (previewOccurrences.length > 0 && previewOccurrences[0].endInstantMs !== undefined) {
        spanMs = previewOccurrences[0].endInstantMs - baseMs;
        spanDays = spanMs / MS_PER_DAY;
      }
    }

    const startIso =
      leftRes.normalized?.isoExtendedOriginal ??
      leftRes.dateMeta?.formattedDate ??
      leftStr;

    return {
      ok: true,
      kind: "interval",
      dialect,
      tokens,
      warnings,
      interval: {
        form,
        repeating,
        repeatCount,
        start: leftRes,
        duration: dur,
        spanMs,
        spanDays,
        previewOccurrences,
        occurrencesTruncated,
        normalized: `${repeating ? `R${repeatCount ?? ""}/` : ""}${startIso}/${dur.normalized}`,
      },
    };
  }

  // duration/end
  form = "duration-end";
  const dur = leftRes.duration!;
  const endBaseMs =
    rightRes.instantMs ??
    (rightRes.dateMeta
      ? epochDayToUtcMidnightMs(rightRes.dateMeta.epochDay)
      : undefined);

  const totalRuns = repeating ? (repeatCount ?? Infinity) : 1;
  const previewCount = Math.min(totalRuns, MAX_INTERVAL_PREVIEW_COUNT);
  if (totalRuns > MAX_INTERVAL_PREVIEW_COUNT) {
    occurrencesTruncated = true;
    warnings.push("INTERVAL_PREVIEW_TRUNCATED");
  }

  if (endBaseMs !== undefined) {
    for (let i = 0; i < previewCount; i++) {
      const eRes =
        i === 0
          ? { ok: true as const, instantMs: endBaseMs, isoUtc: formatUtcIsoExtended(endBaseMs) }
          : applyDurationToAnchor(dur, endBaseMs, -i);
      const sRes = applyDurationToAnchor(dur, endBaseMs, -(i + 1));
      if (!sRes.ok || !eRes.ok) break;
      previewOccurrences.push({
        index: i + 1,
        startIso: sRes.isoUtc,
        endIso: eRes.isoUtc,
        startInstantMs: sRes.instantMs,
        endInstantMs: eRes.instantMs,
      });
    }
    if (previewOccurrences.length > 0 && previewOccurrences[0].startInstantMs !== undefined) {
      spanMs = endBaseMs - previewOccurrences[0].startInstantMs;
      spanDays = spanMs / MS_PER_DAY;
    }
  }

  const endIso =
    rightRes.normalized?.isoExtendedOriginal ??
    rightRes.dateMeta?.formattedDate ??
    rightStr;

  return {
    ok: true,
    kind: "interval",
    dialect,
    tokens,
    warnings,
    interval: {
      form,
      repeating,
      repeatCount,
      end: rightRes,
      duration: dur,
      spanMs,
      spanDays,
      previewOccurrences,
      occurrencesTruncated,
      normalized: `${repeating ? `R${repeatCount ?? ""}/` : ""}${dur.normalized}/${endIso}`,
    },
  };
}

/**
 * Main pure-TypeScript ISO 8601 / RFC 3339 single-expression parser.
 * Zero native Date string parsing, zero raw input echo in errors.
 */
export function parseIso8601(
  rawInput: string,
  options: IsoParseOptions = {},
): IsoParseResult {
  const dialect: IsoDialect = options.dialect ?? "iso8601-strict";
  const missingZonePolicy: MissingZonePolicy =
    options.missingZonePolicy ?? "floating";
  const baseOffset = options._baseOffset ?? 0;

  if (rawInput.length === 0) {
    return fail(dialect, "EMPTY_INPUT", baseOffset, baseOffset);
  }

  if (rawInput.length > MAX_SINGLE_INPUT_CHARS) {
    return fail(dialect, "INPUT_TOO_LONG", baseOffset, baseOffset + rawInput.length, {
      maxChars: MAX_SINGLE_INPUT_CHARS,
    });
  }

  const badSurrogate = hasUnpairedSurrogate(rawInput);
  if (badSurrogate !== -1) {
    return fail(
      dialect,
      "INVALID_RAW_SURROGATE",
      baseOffset + badSurrogate,
      baseOffset + badSurrogate + 1,
    );
  }

  if (rawInput.trim() !== rawInput) {
    const startWs = rawInput.length - rawInput.trimStart().length;
    const errStart = startWs > 0 ? 0 : rawInput.trimEnd().length;
    const errEnd = startWs > 0 ? startWs : rawInput.length;
    return fail(
      dialect,
      "LEADING_OR_TRAILING_WHITESPACE",
      baseOffset + errStart,
      baseOffset + errEnd,
    );
  }

  // Interval dispatch (only at top level)
  if (baseOffset === 0 && rawInput.includes("/")) {
    return parseIntervalInternal(rawInput, options);
  }

  // Duration dispatch
  if (/^[+-]?P/.test(rawInput)) {
    return parseDurationInternal(rawInput, dialect, baseOffset);
  }

  // Date / DateTime parsing
  const tokens: IsoToken[] = [];
  const warnings: IsoWarningCode[] = [];

  // Locate date-time separator (T, t, or single space)
  let sepIdx = -1;
  let sepChar = "";
  for (let i = 0; i < rawInput.length; i++) {
    const ch = rawInput[i];
    if (ch === "T" || ch === "t" || ch === " ") {
      sepIdx = i;
      sepChar = ch;
      break;
    }
  }

  const datePart = sepIdx === -1 ? rawInput : rawInput.slice(0, sepIdx);
  const timeAndZonePart = sepIdx === -1 ? "" : rawInput.slice(sepIdx + 1);

  if (sepIdx !== -1 && timeAndZonePart.length === 0) {
    return fail(
      dialect,
      "INVALID_SYNTAX",
      baseOffset + sepIdx,
      baseOffset + rawInput.length,
    );
  }

  // Validate separator against dialect
  if (sepIdx !== -1) {
    if (sepChar === "t") {
      if (dialect === "iso8601-strict") {
        return fail(
          dialect,
          "LOWERCASE_T_FORBIDDEN",
          baseOffset + sepIdx,
          baseOffset + sepIdx + 1,
        );
      }
      if (dialect === "iso-relaxed-diagnose") {
        warnings.push("DIALECT_LOWERCASE_T");
      }
    } else if (sepChar === " ") {
      if (dialect === "iso8601-strict") {
        return fail(
          dialect,
          "SPACE_SEPARATOR_FORBIDDEN",
          baseOffset + sepIdx,
          baseOffset + sepIdx + 1,
        );
      }
      if (dialect === "iso-relaxed-diagnose") {
        warnings.push("DIALECT_SPACE_SEPARATOR");
      }
    }
  }

  // --- Parse Date Part ---
  let dateKind: IsoDateTimeComponents["dateKind"];
  let dateStyle: IsoFormatStyle;
  let civilDate: CivilDate | undefined;
  let year = 0;
  let month: number | undefined;
  let day: number | undefined;
  let isoWeekYear: number | undefined;
  let isoWeek: number | undefined;
  let isoWeekday: number | undefined;
  let ordinalDay: number | undefined;
  let coverageStart: string | undefined;
  let coverageEnd: string | undefined;

  // Match supported date shapes strictly without regex backtracking
  let m: RegExpExecArray | null;

  if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart))) {
    // Extended calendar date: YYYY-MM-DD
    dateKind = "calendar";
    dateStyle = "extended";
    year = Number(m[1]);
    month = Number(m[2]);
    day = Number(m[3]);
    tokens.push(
      { kind: "year", labelKey: "tokYear", raw: m[1], start: baseOffset, end: baseOffset + 4 },
      { kind: "separator", labelKey: "tokDash", raw: "-", start: baseOffset + 4, end: baseOffset + 5 },
      { kind: "month", labelKey: "tokMonth", raw: m[2], start: baseOffset + 5, end: baseOffset + 7 },
      { kind: "separator", labelKey: "tokDash", raw: "-", start: baseOffset + 7, end: baseOffset + 8 },
      { kind: "day", labelKey: "tokDay", raw: m[3], start: baseOffset + 8, end: baseOffset + 10 },
    );
  } else if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(datePart))) {
    // Basic calendar date: YYYYMMDD
    dateKind = "calendar";
    dateStyle = "basic";
    year = Number(m[1]);
    month = Number(m[2]);
    day = Number(m[3]);
    tokens.push(
      { kind: "year", labelKey: "tokYear", raw: m[1], start: baseOffset, end: baseOffset + 4 },
      { kind: "month", labelKey: "tokMonth", raw: m[2], start: baseOffset + 4, end: baseOffset + 6 },
      { kind: "day", labelKey: "tokDay", raw: m[3], start: baseOffset + 6, end: baseOffset + 8 },
    );
  } else if (/^\d{6}-\d{2}$|^\d{4}-\d{4}$/.test(datePart)) {
    // Mixed basic/extended date like 202601-01 or 2026-0101
    return fail(
      dialect,
      "MIXED_BASIC_EXTENDED",
      baseOffset,
      baseOffset + datePart.length,
    );
  } else if ((m = /^(\d{4})-W(\d{2})-(\d)$/.exec(datePart))) {
    // Extended ISO week date: YYYY-Www-D
    dateKind = "week";
    dateStyle = "extended";
    isoWeekYear = Number(m[1]);
    isoWeek = Number(m[2]);
    isoWeekday = Number(m[3]);
    tokens.push(
      { kind: "year", labelKey: "tokIsoYear", raw: m[1], start: baseOffset, end: baseOffset + 4 },
      { kind: "separator", labelKey: "tokDash", raw: "-", start: baseOffset + 4, end: baseOffset + 5 },
      { kind: "designator", labelKey: "tokWeekW", raw: "W", start: baseOffset + 5, end: baseOffset + 6 },
      { kind: "week", labelKey: "tokWeek", raw: m[2], start: baseOffset + 6, end: baseOffset + 8 },
      { kind: "separator", labelKey: "tokDash", raw: "-", start: baseOffset + 8, end: baseOffset + 9 },
      { kind: "weekday", labelKey: "tokWeekday", raw: m[3], start: baseOffset + 9, end: baseOffset + 10 },
    );
  } else if ((m = /^(\d{4})W(\d{2})(\d)$/.exec(datePart))) {
    // Basic ISO week date: YYYYWwwD
    dateKind = "week";
    dateStyle = "basic";
    isoWeekYear = Number(m[1]);
    isoWeek = Number(m[2]);
    isoWeekday = Number(m[3]);
    tokens.push(
      { kind: "year", labelKey: "tokIsoYear", raw: m[1], start: baseOffset, end: baseOffset + 4 },
      { kind: "designator", labelKey: "tokWeekW", raw: "W", start: baseOffset + 4, end: baseOffset + 5 },
      { kind: "week", labelKey: "tokWeek", raw: m[2], start: baseOffset + 5, end: baseOffset + 7 },
      { kind: "weekday", labelKey: "tokWeekday", raw: m[3], start: baseOffset + 7, end: baseOffset + 8 },
    );
  } else if ((m = /^(\d{4})-W(\d{2})$/.exec(datePart))) {
    // Extended reduced week date: YYYY-Www
    dateKind = "reduced-week";
    dateStyle = "extended";
    isoWeekYear = Number(m[1]);
    isoWeek = Number(m[2]);
    tokens.push(
      { kind: "year", labelKey: "tokIsoYear", raw: m[1], start: baseOffset, end: baseOffset + 4 },
      { kind: "separator", labelKey: "tokDash", raw: "-", start: baseOffset + 4, end: baseOffset + 5 },
      { kind: "designator", labelKey: "tokWeekW", raw: "W", start: baseOffset + 5, end: baseOffset + 6 },
      { kind: "week", labelKey: "tokWeek", raw: m[2], start: baseOffset + 6, end: baseOffset + 8 },
    );
  } else if ((m = /^(\d{4})W(\d{2})$/.exec(datePart))) {
    // Basic reduced week date: YYYYWww
    dateKind = "reduced-week";
    dateStyle = "basic";
    isoWeekYear = Number(m[1]);
    isoWeek = Number(m[2]);
    tokens.push(
      { kind: "year", labelKey: "tokIsoYear", raw: m[1], start: baseOffset, end: baseOffset + 4 },
      { kind: "designator", labelKey: "tokWeekW", raw: "W", start: baseOffset + 4, end: baseOffset + 5 },
      { kind: "week", labelKey: "tokWeek", raw: m[2], start: baseOffset + 5, end: baseOffset + 7 },
    );
  } else if ((m = /^(\d{4})-(\d{3})$/.exec(datePart))) {
    // Extended ordinal date: YYYY-DDD
    dateKind = "ordinal";
    dateStyle = "extended";
    year = Number(m[1]);
    ordinalDay = Number(m[2]);
    tokens.push(
      { kind: "year", labelKey: "tokYear", raw: m[1], start: baseOffset, end: baseOffset + 4 },
      { kind: "separator", labelKey: "tokDash", raw: "-", start: baseOffset + 4, end: baseOffset + 5 },
      { kind: "ordinal", labelKey: "tokOrdinal", raw: m[2], start: baseOffset + 5, end: baseOffset + 8 },
    );
  } else if ((m = /^(\d{4})(\d{3})$/.exec(datePart))) {
    // Basic ordinal date: YYYYDDD
    dateKind = "ordinal";
    dateStyle = "basic";
    year = Number(m[1]);
    ordinalDay = Number(m[2]);
    tokens.push(
      { kind: "year", labelKey: "tokYear", raw: m[1], start: baseOffset, end: baseOffset + 4 },
      { kind: "ordinal", labelKey: "tokOrdinal", raw: m[2], start: baseOffset + 4, end: baseOffset + 7 },
    );
  } else if ((m = /^(\d{4})-(\d{2})$/.exec(datePart))) {
    // Reduced precision year-month: YYYY-MM
    dateKind = "reduced-month";
    dateStyle = "extended";
    year = Number(m[1]);
    month = Number(m[2]);
    tokens.push(
      { kind: "year", labelKey: "tokYear", raw: m[1], start: baseOffset, end: baseOffset + 4 },
      { kind: "separator", labelKey: "tokDash", raw: "-", start: baseOffset + 4, end: baseOffset + 5 },
      { kind: "month", labelKey: "tokMonth", raw: m[2], start: baseOffset + 5, end: baseOffset + 7 },
    );
  } else if ((m = /^(\d{4})$/.exec(datePart))) {
    // Reduced precision year: YYYY
    dateKind = "reduced-year";
    dateStyle = "neutral";
    year = Number(m[1]);
    tokens.push({
      kind: "year",
      labelKey: "tokYear",
      raw: m[1],
      start: baseOffset,
      end: baseOffset + 4,
    });
  } else {
    return fail(
      dialect,
      "INVALID_SYNTAX",
      baseOffset,
      baseOffset + datePart.length,
    );
  }

  // RFC 3339 date restrictions
  if (dialect === "rfc3339") {
    if (dateKind !== "calendar" || dateStyle !== "extended") {
      return fail(
        dialect,
        "RFC3339_FORBIDS_BASIC_OR_ALT_DATE",
        baseOffset,
        baseOffset + datePart.length,
      );
    }
    if (sepIdx === -1) {
      return fail(
        dialect,
        "RFC3339_REQUIRES_FULL_DATETIME_OFFSET",
        baseOffset,
        baseOffset + rawInput.length,
      );
    }
  }

  // Reduced precision cannot be combined with time
  if (
    (dateKind === "reduced-year" ||
      dateKind === "reduced-month" ||
      dateKind === "reduced-week") &&
    sepIdx !== -1
  ) {
    return fail(
      dialect,
      "INVALID_SYNTAX",
      baseOffset + sepIdx,
      baseOffset + rawInput.length,
    );
  }

  // --- Validate Date Values ---
  if (dateKind === "calendar") {
    if (year < MIN_YEAR || year > MAX_YEAR) {
      return fail(dialect, "YEAR_OUT_OF_RANGE", baseOffset, baseOffset + 4);
    }
    if (month! < 1 || month! > 12) {
      const mTok = tokens.find((t) => t.kind === "month")!;
      return fail(dialect, "INVALID_CALENDAR_DATE", mTok.start, mTok.end);
    }
    const maxDay = getDaysInMonth(year, month!);
    if (day! < 1 || day! > maxDay) {
      const dTok = tokens.find((t) => t.kind === "day")!;
      return fail(dialect, "INVALID_CALENDAR_DATE", dTok.start, dTok.end);
    }
    civilDate = { year, month: month!, day: day! };
  } else if (dateKind === "week" || dateKind === "reduced-week") {
    if (isoWeekYear! < MIN_YEAR || isoWeekYear! > MAX_YEAR) {
      return fail(dialect, "YEAR_OUT_OF_RANGE", baseOffset, baseOffset + 4);
    }
    const maxWeeks = getIsoWeeksInYear(isoWeekYear!);
    if (isoWeek! < 1 || isoWeek! > maxWeeks) {
      const wTok = tokens.find((t) => t.kind === "week")!;
      return fail(dialect, "INVALID_ISO_WEEK", wTok.start, wTok.end);
    }
    if (dateKind === "week") {
      if (isoWeekday! < 1 || isoWeekday! > 7) {
        const wdTok = tokens.find((t) => t.kind === "weekday")!;
        return fail(dialect, "INVALID_ISO_WEEKDAY", wdTok.start, wdTok.end);
      }
      civilDate = isoWeekDateToCivilDate(isoWeekYear!, isoWeek!, isoWeekday!);
      if (civilDate.year < MIN_YEAR || civilDate.year > MAX_YEAR) {
        return fail(
          dialect,
          "YEAR_OUT_OF_RANGE",
          baseOffset,
          baseOffset + datePart.length,
        );
      }
      year = civilDate.year;
      month = civilDate.month;
    } else {
      const mon = isoWeekDateToCivilDate(isoWeekYear!, isoWeek!, 1);
      const sun = isoWeekDateToCivilDate(isoWeekYear!, isoWeek!, 7);
      if (
        mon.year < MIN_YEAR ||
        mon.year > MAX_YEAR ||
        sun.year < MIN_YEAR ||
        sun.year > MAX_YEAR
      ) {
        return fail(
          dialect,
          "YEAR_OUT_OF_RANGE",
          baseOffset,
          baseOffset + datePart.length,
        );
      }
      coverageStart = formatCivilDate(mon);
      coverageEnd = formatCivilDate(sun);
      year = isoWeekYear!;
    }
  } else if (dateKind === "ordinal") {
    if (year < MIN_YEAR || year > MAX_YEAR) {
      return fail(dialect, "YEAR_OUT_OF_RANGE", baseOffset, baseOffset + 4);
    }
    const maxDoy = isLeapYear(year) ? 366 : 365;
    if (ordinalDay! < 1 || ordinalDay! > maxDoy) {
      const oTok = tokens.find((t) => t.kind === "ordinal")!;
      return fail(dialect, "INVALID_ORDINAL_DAY", oTok.start, oTok.end);
    }
    civilDate = ordinalDateToCivilDate(year, ordinalDay!);
    month = civilDate.month;
  } else if (dateKind === "reduced-month") {
    if (year < MIN_YEAR || year > MAX_YEAR) {
      return fail(dialect, "YEAR_OUT_OF_RANGE", baseOffset, baseOffset + 4);
    }
    if (month! < 1 || month! > 12) {
      const mTok = tokens.find((t) => t.kind === "month")!;
      return fail(dialect, "INVALID_CALENDAR_DATE", mTok.start, mTok.end);
    }
    const maxDay = getDaysInMonth(year, month!);
    coverageStart = formatCivilDate({ year, month: month!, day: 1 });
    coverageEnd = formatCivilDate({ year, month: month!, day: maxDay });
  } else if (dateKind === "reduced-year") {
    if (year < MIN_YEAR || year > MAX_YEAR) {
      return fail(dialect, "YEAR_OUT_OF_RANGE", baseOffset, baseOffset + 4);
    }
    coverageStart = formatCivilDate({ year, month: 1, day: 1 });
    coverageEnd = formatCivilDate({ year, month: 12, day: 31 });
  }

  // --- Pure Date / Reduced Date Return (no time part) ---
  if (sepIdx === -1) {
    if (civilDate) {
      const meta = buildDateMetadata(civilDate);
      const kind: IsoValueKind =
        dateKind === "week"
          ? "week-date"
          : dateKind === "ordinal"
            ? "ordinal-date"
            : "calendar-date";
      return {
        ok: true,
        kind,
        dialect,
        tokens,
        warnings,
        components: {
          dateKind,
          year: civilDate.year,
          month: civilDate.month,
          day: civilDate.day,
          isoWeekYear: meta.isoYear,
          isoWeek: meta.isoWeek,
          isoWeekday: meta.isoWeekday,
          ordinalDay: meta.dayOfYear,
          hasTime: false,
          precisionTruncatedForJsDate: false,
          isEndOfDay24: false,
          offsetKind: "none",
          formatStyle: dateStyle,
        },
        dateMeta: meta,
        normalized: {
          isoExtendedOriginal: meta.formattedDate,
          isoBasic: `${pad4(civilDate.year)}${pad2(civilDate.month)}${pad2(civilDate.day)}`,
          isoWeekDate: `${pad4(meta.isoYear)}-W${pad2(meta.isoWeek)}-${meta.isoWeekday}`,
          isoOrdinalDate: `${pad4(civilDate.year)}-${pad3(meta.dayOfYear)}`,
        },
      };
    }

    // Reduced precision date (YYYY, YYYY-MM, YYYY-Www)
    return {
      ok: true,
      kind: "reduced-date",
      dialect,
      tokens,
      warnings,
      components: {
        dateKind,
        year,
        month,
        isoWeekYear,
        isoWeek,
        hasTime: false,
        precisionTruncatedForJsDate: false,
        isEndOfDay24: false,
        offsetKind: "none",
        formatStyle: dateStyle,
        coverageStart,
        coverageEnd,
      },
      normalized: {
        isoExtendedOriginal:
          dateKind === "reduced-year"
            ? pad4(year)
            : dateKind === "reduced-month"
              ? `${pad4(year)}-${pad2(month!)}`
              : `${pad4(isoWeekYear!)}-W${pad2(isoWeek!)}`,
        isoWeekDate:
          dateKind === "reduced-week"
            ? `${pad4(isoWeekYear!)}-W${pad2(isoWeek!)}`
            : undefined,
      },
    };
  }

  // --- Parse DateTime Separator + Time + Offset ---
  tokens.push({
    kind: "separator",
    labelKey: sepChar === " " ? "tokSpaceSep" : "tokTimeDesignator",
    raw: sepChar,
    start: baseOffset + sepIdx,
    end: baseOffset + sepIdx + 1,
  });

  const timeBase = baseOffset + sepIdx + 1;

  // Separate time part from offset part (Z/z or +/-...)
  let offsetIdx = -1;
  for (let i = 0; i < timeAndZonePart.length; i++) {
    const ch = timeAndZonePart[i];
    if (ch === "Z" || ch === "z" || ch === "+" || ch === "-") {
      offsetIdx = i;
      break;
    }
  }

  const timePart =
    offsetIdx === -1 ? timeAndZonePart : timeAndZonePart.slice(0, offsetIdx);
  const offsetPart =
    offsetIdx === -1 ? "" : timeAndZonePart.slice(offsetIdx);

  if (timePart.length === 0) {
    return fail(
      dialect,
      "INVALID_TIME_COMPONENT",
      timeBase,
      baseOffset + rawInput.length,
    );
  }

  // --- Parse Time Part ---
  // Check for misplaced fraction before colon (e.g. 12.5:30 or 12:30.5:00)
  const firstSepDot = timePart.search(/[.,]/);
  if (firstSepDot !== -1) {
    const afterDot = timePart.slice(firstSepDot + 1);
    if (afterDot.includes(":")) {
      return fail(
        dialect,
        "FRACTION_NOT_ON_LOWEST_COMPONENT",
        timeBase + firstSepDot,
        timeBase + timePart.length,
      );
    }
  }

  // Split optional fractional part
  let timeCore = timePart;
  let fractionalRaw: string | undefined;
  let fractionalSeparator: "." | "," | undefined;
  let fracStartRel = -1;

  if (firstSepDot !== -1) {
    fractionalSeparator = timePart[firstSepDot] as "." | ",";
    timeCore = timePart.slice(0, firstSepDot);
    fractionalRaw = timePart.slice(firstSepDot + 1);
    fracStartRel = firstSepDot;

    if (fractionalSeparator === ",") {
      if (dialect === "rfc3339") {
        return fail(
          dialect,
          "COMMA_FRACTION_FORBIDDEN_IN_RFC3339",
          timeBase + firstSepDot,
          timeBase + firstSepDot + 1,
        );
      }
      if (dialect === "iso-relaxed-diagnose") {
        warnings.push("DIALECT_COMMA_DECIMAL");
      }
    }

    if (fractionalRaw.length === 0 || !isAllDigits(fractionalRaw)) {
      return fail(
        dialect,
        "INVALID_FRACTION",
        timeBase + firstSepDot,
        timeBase + timePart.length,
      );
    }
    if (fractionalRaw.length > MAX_FRACTIONAL_DIGITS) {
      return fail(
        dialect,
        "FRACTION_TOO_LONG",
        timeBase + firstSepDot + 1,
        timeBase + timePart.length,
      );
    }
  }

  let timeStyle: IsoFormatStyle;
  let rawHour: number;
  let rawMinute: number | undefined;
  let rawSecond: number | undefined;
  let fractionalUnit: "hour" | "minute" | "second" | undefined;

  let tm: RegExpExecArray | null;
  if ((tm = /^(\d{2}):(\d{2}):(\d{2})$/.exec(timeCore))) {
    timeStyle = "extended";
    rawHour = Number(tm[1]);
    rawMinute = Number(tm[2]);
    rawSecond = Number(tm[3]);
    if (fractionalRaw !== undefined) fractionalUnit = "second";
    tokens.push(
      { kind: "hour", labelKey: "tokHour", raw: tm[1], start: timeBase, end: timeBase + 2 },
      { kind: "separator", labelKey: "tokColon", raw: ":", start: timeBase + 2, end: timeBase + 3 },
      { kind: "minute", labelKey: "tokMinute", raw: tm[2], start: timeBase + 3, end: timeBase + 5 },
      { kind: "separator", labelKey: "tokColon", raw: ":", start: timeBase + 5, end: timeBase + 6 },
      { kind: "second", labelKey: "tokSecond", raw: tm[3], start: timeBase + 6, end: timeBase + 8 },
    );
  } else if ((tm = /^(\d{2}):(\d{2})$/.exec(timeCore))) {
    if (dialect === "rfc3339") {
      return fail(
        dialect,
        "RFC3339_REQUIRES_FULL_DATETIME_OFFSET",
        timeBase,
        timeBase + timeCore.length,
      );
    }
    timeStyle = "extended";
    rawHour = Number(tm[1]);
    rawMinute = Number(tm[2]);
    if (fractionalRaw !== undefined) fractionalUnit = "minute";
    tokens.push(
      { kind: "hour", labelKey: "tokHour", raw: tm[1], start: timeBase, end: timeBase + 2 },
      { kind: "separator", labelKey: "tokColon", raw: ":", start: timeBase + 2, end: timeBase + 3 },
      { kind: "minute", labelKey: "tokMinute", raw: tm[2], start: timeBase + 3, end: timeBase + 5 },
    );
  } else if ((tm = /^(\d{2})(\d{2})(\d{2})$/.exec(timeCore))) {
    if (dialect === "rfc3339") {
      return fail(
        dialect,
        "RFC3339_FORBIDS_BASIC_OR_ALT_DATE",
        timeBase,
        timeBase + timeCore.length,
      );
    }
    timeStyle = "basic";
    rawHour = Number(tm[1]);
    rawMinute = Number(tm[2]);
    rawSecond = Number(tm[3]);
    if (fractionalRaw !== undefined) fractionalUnit = "second";
    tokens.push(
      { kind: "hour", labelKey: "tokHour", raw: tm[1], start: timeBase, end: timeBase + 2 },
      { kind: "minute", labelKey: "tokMinute", raw: tm[2], start: timeBase + 2, end: timeBase + 4 },
      { kind: "second", labelKey: "tokSecond", raw: tm[3], start: timeBase + 4, end: timeBase + 6 },
    );
  } else if ((tm = /^(\d{2})(\d{2})$/.exec(timeCore))) {
    if (dialect === "rfc3339") {
      return fail(
        dialect,
        "RFC3339_FORBIDS_BASIC_OR_ALT_DATE",
        timeBase,
        timeBase + timeCore.length,
      );
    }
    timeStyle = "basic";
    rawHour = Number(tm[1]);
    rawMinute = Number(tm[2]);
    if (fractionalRaw !== undefined) fractionalUnit = "minute";
    tokens.push(
      { kind: "hour", labelKey: "tokHour", raw: tm[1], start: timeBase, end: timeBase + 2 },
      { kind: "minute", labelKey: "tokMinute", raw: tm[2], start: timeBase + 2, end: timeBase + 4 },
    );
  } else if ((tm = /^(\d{2})$/.exec(timeCore))) {
    if (dialect === "rfc3339") {
      return fail(
        dialect,
        "RFC3339_REQUIRES_FULL_DATETIME_OFFSET",
        timeBase,
        timeBase + timeCore.length,
      );
    }
    timeStyle = "neutral";
    rawHour = Number(tm[1]);
    if (fractionalRaw !== undefined) fractionalUnit = "hour";
    tokens.push({
      kind: "hour",
      labelKey: "tokHour",
      raw: tm[1],
      start: timeBase,
      end: timeBase + 2,
    });
  } else if (/^\d{2}:\d{4}$|^\d{4}:\d{2}$/.test(timeCore)) {
    return fail(
      dialect,
      "MIXED_BASIC_EXTENDED",
      timeBase,
      timeBase + timeCore.length,
    );
  } else {
    return fail(
      dialect,
      "INVALID_TIME_COMPONENT",
      timeBase,
      timeBase + timeCore.length,
    );
  }

  if (fractionalRaw !== undefined && fracStartRel !== -1) {
    tokens.push({
      kind: "fraction",
      labelKey: "tokFraction",
      raw: timePart.slice(fracStartRel),
      start: timeBase + fracStartRel,
      end: timeBase + timePart.length,
    });
  }

  // Check date/time basic vs extended consistency
  let overallStyle: IsoFormatStyle =
    dateStyle === "neutral" ? timeStyle : dateStyle;
  if (
    dateStyle !== "neutral" &&
    timeStyle !== "neutral" &&
    dateStyle !== timeStyle
  ) {
    if (dialect === "iso8601-strict") {
      return fail(
        dialect,
        "MIXED_BASIC_EXTENDED",
        timeBase,
        timeBase + timeCore.length,
      );
    }
    overallStyle = "mixed";
    warnings.push("DIALECT_MIXED_BASIC_EXTENDED");
  }

  // Validate hour / minute / second ranges, 24:00:00, and leap second :60
  let isEndOfDay24 = false;
  const fracInfo = fractionalRaw
    ? parseFractionDigits(fractionalRaw)
    : { value: 0, hasSubMillisecondDigits: false };

  if (rawHour === 24) {
    const minOk = (rawMinute ?? 0) === 0;
    const secOk = (rawSecond ?? 0) === 0;
    const fracOk = fracInfo.value === 0;
    if (!minOk || !secOk || !fracOk) {
      return fail(
        dialect,
        "INVALID_24_HOUR",
        timeBase,
        timeBase + timePart.length,
      );
    }
    if (dialect === "rfc3339") {
      return fail(
        dialect,
        "END_OF_DAY_24_FORBIDDEN_IN_RFC3339",
        timeBase,
        timeBase + 2,
      );
    }
    isEndOfDay24 = true;
    warnings.push("END_OF_DAY_24");
  } else if (rawHour < 0 || rawHour > 23) {
    return fail(dialect, "INVALID_TIME_COMPONENT", timeBase, timeBase + 2);
  }

  if (rawMinute !== undefined && (rawMinute < 0 || rawMinute > 59)) {
    const minTok = tokens.find((t) => t.kind === "minute")!;
    return fail(dialect, "INVALID_TIME_COMPONENT", minTok.start, minTok.end);
  }

  if (rawSecond !== undefined) {
    if (rawSecond === 60) {
      const secTok = tokens.find((t) => t.kind === "second")!;
      return fail(dialect, "LEAP_SECOND_DETECTED", secTok.start, secTok.end);
    }
    if (rawSecond < 0 || rawSecond > 59) {
      const secTok = tokens.find((t) => t.kind === "second")!;
      return fail(dialect, "INVALID_TIME_COMPONENT", secTok.start, secTok.end);
    }
  }

  // Compute effective hour, minute, second, millisecond (applying fractional hour/min/sec)
  const effHour = isEndOfDay24 ? 0 : rawHour;
  let effMinute = rawMinute ?? 0;
  let effSecond = rawSecond ?? 0;
  let effMillisecond = 0;
  let precisionTruncatedForJsDate = false;

  if (fractionalRaw !== undefined && !isEndOfDay24) {
    if (fractionalUnit === "second") {
      effMillisecond = Math.floor(fracInfo.value * 1000);
      precisionTruncatedForJsDate = fracInfo.hasSubMillisecondDigits;
    } else if (fractionalUnit === "minute") {
      const totalMs = fracInfo.value * 60_000;
      const floored = Math.floor(totalMs);
      precisionTruncatedForJsDate = Math.abs(totalMs - floored) > 1e-9;
      effSecond = Math.floor(floored / 1000);
      effMillisecond = floored % 1000;
    } else if (fractionalUnit === "hour") {
      const totalMs = fracInfo.value * 3_600_000;
      const floored = Math.floor(totalMs);
      precisionTruncatedForJsDate = Math.abs(totalMs - floored) > 1e-9;
      effMinute = Math.floor(floored / 60_000);
      const rem = floored % 60_000;
      effSecond = Math.floor(rem / 1000);
      effMillisecond = rem % 1000;
    }
  }

  if (precisionTruncatedForJsDate) {
    warnings.push("PRECISION_TRUNCATED_FOR_JS_DATE");
  }

  // --- Parse Offset Part ---
  let offsetKind: IsoOffsetKind = "none";
  let offsetMinutes: number | undefined;
  let offsetRaw: string | undefined;

  if (offsetIdx !== -1) {
    const offBase = timeBase + offsetIdx;
    offsetRaw = offsetPart;

    if (offsetPart === "Z" || offsetPart === "z") {
      if (offsetPart === "z") {
        if (dialect === "iso8601-strict") {
          return fail(dialect, "LOWERCASE_Z_FORBIDDEN", offBase, offBase + 1);
        }
        if (dialect === "iso-relaxed-diagnose") {
          warnings.push("DIALECT_LOWERCASE_Z");
        }
      }
      offsetKind = "z";
      offsetMinutes = 0;
      tokens.push({
        kind: "offset",
        labelKey: "tokUtcZ",
        raw: offsetPart,
        start: offBase,
        end: offBase + 1,
      });
    } else {
      let om: RegExpExecArray | null;
      let offStyle: IsoFormatStyle;
      let offSign: number;
      let offH: number;
      let offM: number;

      if ((om = /^([+-])(\d{2}):(\d{2})$/.exec(offsetPart))) {
        offStyle = "extended";
        offSign = om[1] === "-" ? -1 : 1;
        offH = Number(om[2]);
        offM = Number(om[3]);
      } else if ((om = /^([+-])(\d{2})(\d{2})$/.exec(offsetPart))) {
        if (dialect === "rfc3339") {
          return fail(
            dialect,
            "RFC3339_FORBIDS_BASIC_OR_ALT_DATE",
            offBase,
            offBase + offsetPart.length,
          );
        }
        offStyle = "basic";
        offSign = om[1] === "-" ? -1 : 1;
        offH = Number(om[2]);
        offM = Number(om[3]);
      } else if ((om = /^([+-])(\d{2})$/.exec(offsetPart))) {
        if (dialect === "rfc3339") {
          return fail(
            dialect,
            "RFC3339_REQUIRES_FULL_DATETIME_OFFSET",
            offBase,
            offBase + offsetPart.length,
          );
        }
        offStyle = "neutral";
        offSign = om[1] === "-" ? -1 : 1;
        offH = Number(om[2]);
        offM = 0;
      } else {
        return fail(
          dialect,
          "INVALID_OFFSET",
          offBase,
          offBase + offsetPart.length,
        );
      }

      if (offH > 23 || offM > 59) {
        return fail(
          dialect,
          "INVALID_OFFSET",
          offBase,
          offBase + offsetPart.length,
        );
      }

      // Check offset basic/extended consistency with date/time
      if (
        offStyle !== "neutral" &&
        overallStyle !== "neutral" &&
        overallStyle !== "mixed" &&
        offStyle !== overallStyle
      ) {
        if (dialect === "iso8601-strict") {
          return fail(
            dialect,
            "MIXED_BASIC_EXTENDED",
            offBase,
            offBase + offsetPart.length,
          );
        }
        overallStyle = "mixed";
        if (!warnings.includes("DIALECT_MIXED_BASIC_EXTENDED")) {
          warnings.push("DIALECT_MIXED_BASIC_EXTENDED");
        }
      }

      // Explicit -00:00 handling
      if (offSign === -1 && offH === 0 && offM === 0) {
        if (dialect === "iso8601-strict") {
          return fail(
            dialect,
            "NEGATIVE_ZERO_OFFSET_FORBIDDEN",
            offBase,
            offBase + offsetPart.length,
          );
        }
        offsetKind = "neg-zero";
        offsetMinutes = 0;
        warnings.push("UNKNOWN_LOCAL_OFFSET_NEG_ZERO");
      } else {
        offsetKind = "numeric";
        offsetMinutes = offSign * (offH * 60 + offM);
      }

      tokens.push({
        kind: "offset",
        labelKey:
          offsetKind === "neg-zero" ? "tokNegZeroOffset" : "tokOffset",
        raw: offsetPart,
        start: offBase,
        end: offBase + offsetPart.length,
      });
    }
  } else {
    // No timezone offset (Floating time)
    if (dialect === "rfc3339") {
      return fail(
        dialect,
        "RFC3339_REQUIRES_FULL_DATETIME_OFFSET",
        baseOffset,
        baseOffset + rawInput.length,
      );
    }
  }

  // Compute effective civil date (roll forward 1 day if 24:00:00)
  const baseDateMeta = buildDateMetadata(civilDate!);
  const effectiveEpochDay = isEndOfDay24
    ? baseDateMeta.epochDay + 1
    : baseDateMeta.epochDay;
  const effectiveCivilDate = isEndOfDay24
    ? fromEpochDay(effectiveEpochDay)
    : civilDate!;

  if (effectiveCivilDate.year < MIN_YEAR || effectiveCivilDate.year > MAX_YEAR) {
    return fail(dialect, "YEAR_OUT_OF_RANGE", baseOffset, baseOffset + 4);
  }

  const effectiveDateMeta = isEndOfDay24
    ? buildDateMetadata(effectiveCivilDate)
    : baseDateMeta;

  // --- Resolve Instant (Absolute vs Floating / Assumed IANA Zone) ---
  let instantMs: number | undefined;
  let assumedTimeZone: string | undefined;
  let dstAmbiguousCandidates: WallTimeCandidate[] | undefined;
  let selectedCandidateIndex: number | undefined;

  const displayTz =
    options.displayTimeZone && isValidTimeZone(options.displayTimeZone)
      ? options.displayTimeZone
      : detectLocalTimeZone();

  if (offsetKind !== "none" && offsetMinutes !== undefined) {
    const naiveUtcMs =
      effectiveEpochDay * MS_PER_DAY +
      effHour * 3_600_000 +
      effMinute * 60_000 +
      effSecond * 1000 +
      effMillisecond;
    instantMs = naiveUtcMs - offsetMinutes * 60_000;
  } else if (missingZonePolicy === "floating") {
    warnings.push("FLOATING_TIME_NO_INSTANT");
  } else if (missingZonePolicy === "utc") {
    offsetKind = "assumed";
    offsetMinutes = 0;
    assumedTimeZone = "Etc/UTC";
    warnings.push("ASSUMED_TIMEZONE_APPLIED");
    instantMs =
      effectiveEpochDay * MS_PER_DAY +
      effHour * 3_600_000 +
      effMinute * 60_000 +
      effSecond * 1000 +
      effMillisecond;
  } else {
    const targetTz =
      missingZonePolicy === "local"
        ? detectLocalTimeZone()
        : missingZonePolicy;
    if (!isValidTimeZone(targetTz)) {
      return fail(
        dialect,
        "INVALID_ASSUMED_TIMEZONE",
        baseOffset,
        baseOffset + rawInput.length,
      );
    }
    const wallStr = `${pad4(effectiveCivilDate.year)}-${pad2(effectiveCivilDate.month)}-${pad2(effectiveCivilDate.day)}T${pad2(effHour)}:${pad2(effMinute)}:${pad2(effSecond)}.${pad3(effMillisecond)}`;
    const resolved = resolveWallTime(wallStr, targetTz);
    if (resolved.status === "gap") {
      return fail(
        dialect,
        "DST_GAP_NONEXISTENT_TIME",
        timeBase,
        timeBase + timePart.length,
      );
    }
    if (resolved.status === "invalid") {
      return fail(
        dialect,
        "INVALID_ASSUMED_TIMEZONE",
        baseOffset,
        baseOffset + rawInput.length,
      );
    }
    offsetKind = "assumed";
    assumedTimeZone = targetTz;
    warnings.push("ASSUMED_TIMEZONE_APPLIED");

    if (resolved.status === "ambiguous") {
      dstAmbiguousCandidates = resolved.candidates;
      const idx =
        options.ambiguityCandidateIndex === 1 && resolved.candidates.length > 1
          ? 1
          : 0;
      selectedCandidateIndex = idx;
      const chosen = resolved.candidates[idx];
      instantMs = chosen.instantMs;
      offsetMinutes = chosen.offsetMinutes;
      warnings.push("DST_OVERLAP_AMBIGUOUS");
    } else {
      instantMs = resolved.instantMs;
      offsetMinutes = resolved.offsetMinutes;
    }
  }

  // --- Build Normalized Outputs ---
  const normalizedFrac =
    fractionalUnit === "second" && fractionalRaw
      ? `.${fractionalRaw}`
      : effMillisecond > 0
        ? `.${pad3(effMillisecond)}`
        : "";

  const offsetSuffixExtended =
    offsetKind === "z"
      ? "Z"
      : offsetKind === "neg-zero"
        ? "-00:00"
        : offsetMinutes !== undefined
          ? formatIsoOffset(offsetMinutes, false)
          : "";

  const isoExtendedOriginal = `${pad4(effectiveCivilDate.year)}-${pad2(effectiveCivilDate.month)}-${pad2(effectiveCivilDate.day)}T${pad2(effHour)}:${pad2(effMinute)}:${pad2(effSecond)}${normalizedFrac}${offsetSuffixExtended}`;
  const isoBasic = `${pad4(effectiveCivilDate.year)}${pad2(effectiveCivilDate.month)}${pad2(effectiveCivilDate.day)}T${pad2(effHour)}${pad2(effMinute)}${pad2(effSecond)}${normalizedFrac}${offsetKind === "z" ? "Z" : offsetSuffixExtended.replace(":", "")}`;

  const normalized: IsoNormalizedFormats = {
    isoExtendedOriginal,
    isoBasic,
    isoWeekDate: `${pad4(effectiveDateMeta.isoYear)}-W${pad2(effectiveDateMeta.isoWeek)}-${effectiveDateMeta.isoWeekday}`,
    isoOrdinalDate: `${pad4(effectiveCivilDate.year)}-${pad3(effectiveDateMeta.dayOfYear)}`,
  };

  if (instantMs !== undefined) {
    const utcFracRaw =
      fractionalUnit === "second" ? fractionalRaw : undefined;
    normalized.isoExtendedUtc = formatUtcIsoExtended(instantMs, utcFracRaw);
    normalized.isoBasicUtc = formatUtcIsoBasic(instantMs, utcFracRaw);
    normalized.rfc3339 =
      offsetKind === "neg-zero"
        ? `${pad4(effectiveCivilDate.year)}-${pad2(effectiveCivilDate.month)}-${pad2(effectiveCivilDate.day)}T${pad2(effHour)}:${pad2(effMinute)}:${pad2(effSecond)}${normalizedFrac}-00:00`
        : formatUtcIsoExtended(instantMs, utcFracRaw);
    normalized.unixSeconds = formatExactUnixSeconds(instantMs);
    normalized.unixMilliseconds = String(Math.trunc(instantMs));

    const targetInfo = formatReadableInZone(instantMs, displayTz);
    normalized.targetZoneLabel = targetInfo.label;
    normalized.targetZoneReadable = targetInfo.readable;
    normalized.targetZoneOffset = targetInfo.offset;
    normalized.targetZoneIsDst = targetInfo.isDst;
  }

  return {
    ok: true,
    kind: instantMs !== undefined ? "instant" : "floating-datetime",
    dialect,
    tokens,
    warnings,
    components: {
      dateKind,
      year: effectiveCivilDate.year,
      month: effectiveCivilDate.month,
      day: effectiveCivilDate.day,
      isoWeekYear: effectiveDateMeta.isoYear,
      isoWeek: effectiveDateMeta.isoWeek,
      isoWeekday: effectiveDateMeta.isoWeekday,
      ordinalDay: effectiveDateMeta.dayOfYear,
      hasTime: true,
      hour: effHour,
      minute: effMinute,
      second: effSecond,
      millisecond: effMillisecond,
      fractionalRaw,
      fractionalSeparator,
      fractionalUnit,
      precisionTruncatedForJsDate,
      isEndOfDay24,
      offsetKind,
      offsetMinutes,
      offsetRaw,
      assumedTimeZone,
      formatStyle: overallStyle,
    },
    dateMeta: effectiveDateMeta,
    instantMs,
    dstAmbiguousCandidates,
    selectedCandidateIndex,
    normalized,
  };
}

// ============================================================================
// Batch Multiline Parser & RFC 4180 CSV / JSON Exporters
// ============================================================================

export type IsoBatchRowStatus = "valid" | "warning" | "error";

export interface IsoBatchRow {
  /** 1-based line number in original text */
  line: number;
  status: IsoBatchRowStatus;
  kind?: IsoValueKind;
  normalizedIso?: string;
  utcIso?: string;
  unixMilliseconds?: string;
  offsetRaw?: string;
  warnings: IsoWarningCode[];
  errorCode?: IsoErrorCode;
  /** 1-based column of error within that line */
  errorColumn?: number;
  /** UTF-16 length of error highlight within that line */
  errorLength?: number;
}

export interface IsoBatchSuccess {
  ok: true;
  dialect: IsoDialect;
  bomIgnored: boolean;
  utf8Bytes: number;
  totalLines: number;
  processedCount: number;
  skippedCount: number;
  validCount: number;
  warningCount: number;
  errorCount: number;
  rows: IsoBatchRow[];
}

export interface IsoBatchFailure {
  ok: false;
  dialect: IsoDialect;
  bomIgnored: boolean;
  error: IsoParseError;
}

export type IsoBatchResult = IsoBatchSuccess | IsoBatchFailure;

export interface IsoBatchOptions extends IsoParseOptions {
  ignoreComments?: boolean;
  maxBytes?: number;
  maxLines?: number;
}

function precheckBatchText(
  source: string,
  maxBytes: number,
  dialect: IsoDialect,
):
  | { ok: true; bomIgnored: boolean; utf8Bytes: number }
  | { ok: false; bomIgnored: boolean; error: IsoParseError } {
  const len = source.length;
  const bomIgnored = len > 0 && source.charCodeAt(0) === BOM_CODE_UNIT;
  if (len === 0) {
    return {
      ok: false,
      bomIgnored: false,
      error: { code: "EMPTY_INPUT", start: 0, end: 0, line: 1, column: 1 },
    };
  }
  if (len > maxBytes) {
    return {
      ok: false,
      bomIgnored,
      error: {
        code: "BATCH_TOO_LARGE",
        start: 0,
        end: len,
        line: 1,
        column: 1,
        maxBytes,
      },
    };
  }

  let utf8Bytes = 0;
  let line = 1;
  let column = 1;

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
                code: "BATCH_TOO_LARGE",
                start: 0,
                end: len,
                line,
                column,
                maxBytes,
              },
            };
          }
          i += 2;
          column += 1;
          continue;
        }
      }
      return {
        ok: false,
        bomIgnored,
        error: {
          code: "INVALID_RAW_SURROGATE",
          start: i,
          end: i + 1,
          line,
          column,
        },
      };
    }
    if (cu >= 0xdc00 && cu <= 0xdfff) {
      return {
        ok: false,
        bomIgnored,
        error: {
          code: "INVALID_RAW_SURROGATE",
          start: i,
          end: i + 1,
          line,
          column,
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
          code: "BATCH_TOO_LARGE",
          start: 0,
          end: len,
          line,
          column,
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
              code: "BATCH_TOO_LARGE",
              start: 0,
              end: len,
              line,
              column,
              maxBytes,
            },
          };
        }
        i += 2;
      } else {
        i += 1;
      }
      line += 1;
      column = 1;
    } else if (cu === 0x0a) {
      i += 1;
      line += 1;
      column = 1;
    } else {
      i += 1;
      column += 1;
    }
  }

  void dialect;
  return { ok: true, bomIgnored, utf8Bytes };
}

/**
 * Parse a multiline batch of ISO 8601 strings in memory.
 * Handles leading UTF-8 BOM, CRLF/LF/CR, 1-based line numbers, empty lines,
 * and optional `#` comment lines. Never echoes raw input in error payloads.
 */
export function parseIso8601Batch(
  rawSource: string,
  options: IsoBatchOptions = {},
): IsoBatchResult {
  const dialect = options.dialect ?? "iso8601-strict";
  const maxBytes = options.maxBytes ?? MAX_BATCH_INPUT_BYTES;
  const maxLines = options.maxLines ?? MAX_BATCH_LINES;
  const ignoreComments = options.ignoreComments ?? true;

  const pre = precheckBatchText(rawSource, maxBytes, dialect);
  if (!pre.ok) {
    return { ok: false, dialect, bomIgnored: pre.bomIgnored, error: pre.error };
  }

  const normalizedSource = pre.bomIgnored ? rawSource.slice(1) : rawSource;
  const lines = normalizedSource.split(/\r\n|\r|\n/);

  if (lines.length > maxLines) {
    return {
      ok: false,
      dialect,
      bomIgnored: pre.bomIgnored,
      error: {
        code: "BATCH_LINE_LIMIT_EXCEEDED",
        start: 0,
        end: rawSource.length,
        line: maxLines + 1,
        column: 1,
        maxLines,
      },
    };
  }

  const rows: IsoBatchRow[] = [];
  let skippedCount = 0;
  let validCount = 0;
  let warningCount = 0;
  let errorCount = 0;

  for (let i = 0; i < lines.length; i++) {
    const lineNum = i + 1;
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (trimmed === "" || (ignoreComments && trimmed.startsWith("#"))) {
      skippedCount += 1;
      continue;
    }

    const res = parseIso8601(trimmed, options);
    const leadingSpaces = rawLine.length - rawLine.trimStart().length;

    if (res.ok) {
      const status: IsoBatchRowStatus =
        res.warnings.length > 0 ? "warning" : "valid";
      if (status === "warning") warningCount += 1;
      else validCount += 1;

      const normalizedIso =
        res.normalized?.isoExtendedOriginal ??
        res.duration?.normalized ??
        res.interval?.normalized;

      rows.push({
        line: lineNum,
        status,
        kind: res.kind,
        normalizedIso,
        utcIso: res.normalized?.isoExtendedUtc,
        unixMilliseconds: res.normalized?.unixMilliseconds,
        offsetRaw: res.components?.offsetRaw,
        warnings: res.warnings,
      });
    } else {
      errorCount += 1;
      rows.push({
        line: lineNum,
        status: "error",
        warnings: [],
        errorCode: res.error.code,
        errorColumn: leadingSpaces + res.error.column,
        errorLength: Math.max(1, res.error.end - res.error.start),
      });
    }
  }

  return {
    ok: true,
    dialect,
    bomIgnored: pre.bomIgnored,
    utf8Bytes: pre.utf8Bytes,
    totalLines: lines.length,
    processedCount: rows.length,
    skippedCount,
    validCount,
    warningCount,
    errorCount,
    rows,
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
    !/^[+-]\d{2}(:\d{2})?$/.test(str) &&
    !/^[+-]P/.test(str)
  ) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Serialize batch parse report as formatted JSON (zero raw sensitive text leakage).
 */
export function serializeIso8601BatchJson(result: IsoBatchSuccess): string {
  const payload = {
    dialect: result.dialect,
    bomIgnored: result.bomIgnored,
    summary: {
      totalLines: result.totalLines,
      processedCount: result.processedCount,
      skippedCount: result.skippedCount,
      validCount: result.validCount,
      warningCount: result.warningCount,
      errorCount: result.errorCount,
    },
    rows: result.rows.map((r) => ({
      line: r.line,
      status: r.status,
      ...(r.kind ? { kind: r.kind } : {}),
      ...(r.normalizedIso ? { normalizedIso: r.normalizedIso } : {}),
      ...(r.utcIso ? { utcIso: r.utcIso } : {}),
      ...(r.unixMilliseconds ? { unixMilliseconds: r.unixMilliseconds } : {}),
      ...(r.warnings.length > 0 ? { warnings: r.warnings } : {}),
      ...(r.errorCode
        ? { errorCode: r.errorCode, errorColumn: r.errorColumn }
        : {}),
    })),
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Serialize batch parse report as RFC 4180 CSV with unified LF line endings and NO UTF-8 BOM.
 */
export function serializeIso8601BatchCsv(result: IsoBatchSuccess): string {
  const lines = [
    "line,status,kind,normalized_iso,utc_iso,unix_ms,warnings,error_code,error_column",
  ];
  for (const r of result.rows) {
    lines.push(
      [
        escapeCsvCell(r.line, false),
        escapeCsvCell(r.status),
        escapeCsvCell(r.kind),
        escapeCsvCell(r.normalizedIso),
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
