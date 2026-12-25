/**
 * @file Zero-dependency pure-function Cron expression parser, bilingual natural-language
 * describer, and timezone/DST-aware next-run scheduler (T-18).
 *
 * Supports:
 * - Standard 5-field UNIX/Vixie Cron: minute hour dayOfMonth month dayOfWeek
 * - Extended 6-field Cron with seconds: second minute hour dayOfMonth month dayOfWeek
 * - Preset macros (@yearly, @annually, @monthly, @weekly, @daily, @midnight, @hourly)
 * - Wildcards (*), unspecified (?), lists (,), ranges (-), steps (/),
 *   month aliases (JAN–DEC), weekday aliases (SUN–SAT), Sunday 0 & 7 normalization
 * - UNIX OR semantics when both dayOfMonth and dayOfWeek are restricted
 * - Fast jump-ahead next-run calculation with native Intl.DateTimeFormat, DST detection,
 *   and strict year/iteration bounds to prevent infinite loops on unreachable dates (e.g. Feb 31).
 *
 * 零依赖纯函数 Cron 表达式解析、双语语义化与时区推演引擎（T-18）。
 */
import {
  formatUtcOffset,
  getTimeZoneOffsetMinutes,
  getTimeZoneShortName,
  getZonedParts,
  isDstActive,
  isValidTimeZone,
  resolveWallTime,
} from "./engine.ts";
import type { WallDateTimeParts } from "./types.ts";

export type CronDialect = "standard5" | "extended6";

export type CronFieldKey =
  | "second"
  | "minute"
  | "hour"
  | "dayOfMonth"
  | "month"
  | "dayOfWeek";

export type CronLocale = "en" | "zh-CN";

export type CronErrorCode =
  | "empty"
  | "too-long"
  | "invalid-macro"
  | "field-count"
  | "invalid-token"
  | "out-of-range"
  | "invalid-step"
  | "invalid-range"
  | "question-mark-unsupported"
  | "question-mark-both"
  | "invalid-timezone";

export interface CronParseError {
  code: CronErrorCode;
  fieldIndex?: number;
  fieldKey?: CronFieldKey;
  min?: number;
  max?: number;
  expectedCount?: number;
  actualCount?: number;
}

export interface CronFieldBreakdown {
  index: number;
  key: CronFieldKey;
  raw: string;
  min: number;
  max: number;
  values: number[];
  isWildcard: boolean;
  isUnspecified: boolean;
  summary: {
    en: string;
    "zh-CN": string;
  };
}

export interface ParsedCron {
  dialect: CronDialect;
  sourceExpression: string;
  expandedExpression: string;
  macro?: string;
  fields: CronFieldBreakdown[];
  description: {
    en: string;
    "zh-CN": string;
  };
}

export type CronParseResult =
  | { ok: true; value: ParsedCron }
  | { ok: false; error: CronParseError };

export interface CronNextRunItem {
  index: number;
  instantMs: number;
  timeZone: string;
  parts: WallDateTimeParts;
  isoString: string;
  localReadable: string;
  offsetMinutes: number;
  formattedOffset: string;
  shortName: string;
  isDst: boolean;
  dstTransition?: "overlap";
}

export interface CronScheduleOptions {
  startMs?: number;
  timeZone: string;
  count?: number;
  maxYears?: number;
  maxIterations?: number;
}

export type CronScheduleResult =
  | {
      ok: true;
      runs: CronNextRunItem[];
      timeZone: string;
      startMs: number;
      reachedSearchLimit: boolean;
      searchedUntilYear: number;
      dstGapSkippedCount: number;
    }
  | {
      ok: false;
      error: CronParseError;
    };

export const MAX_CRON_EXPRESSION_LENGTH = 256;
export const DEFAULT_CRON_SEARCH_YEARS = 8;
export const DEFAULT_CRON_MAX_ITERATIONS = 20_000;

interface FieldSpec {
  key: CronFieldKey;
  min: number;
  max: number;
  allowQuestionMark?: boolean;
  aliases?: Record<string, number>;
  normalizeSunday?: boolean;
}

const MONTH_ALIASES: Record<string, number> = {
  JAN: 1,
  FEB: 2,
  MAR: 3,
  APR: 4,
  MAY: 5,
  JUN: 6,
  JUL: 7,
  AUG: 8,
  SEP: 9,
  OCT: 10,
  NOV: 11,
  DEC: 12,
};

const DOW_ALIASES: Record<string, number> = {
  SUN: 0,
  MON: 1,
  TUE: 2,
  WED: 3,
  THU: 4,
  FRI: 5,
  SAT: 6,
};

const FIELD_SPECS_5: readonly FieldSpec[] = [
  { key: "minute", min: 0, max: 59 },
  { key: "hour", min: 0, max: 23 },
  { key: "dayOfMonth", min: 1, max: 31, allowQuestionMark: true },
  { key: "month", min: 1, max: 12, aliases: MONTH_ALIASES },
  {
    key: "dayOfWeek",
    min: 0,
    max: 7,
    allowQuestionMark: true,
    aliases: DOW_ALIASES,
    normalizeSunday: true,
  },
];

const FIELD_SPECS_6: readonly FieldSpec[] = [
  { key: "second", min: 0, max: 59 },
  ...FIELD_SPECS_5,
];

const MACRO_EXPANSIONS_5: Record<string, string> = {
  "@yearly": "0 0 1 1 *",
  "@annually": "0 0 1 1 *",
  "@monthly": "0 0 1 * *",
  "@weekly": "0 0 * * 0",
  "@daily": "0 0 * * *",
  "@midnight": "0 0 * * *",
  "@hourly": "0 * * * *",
};

const MACRO_EXPANSIONS_6: Record<string, string> = {
  "@yearly": "0 0 0 1 1 *",
  "@annually": "0 0 0 1 1 *",
  "@monthly": "0 0 0 1 * *",
  "@weekly": "0 0 0 * * 0",
  "@daily": "0 0 0 * * *",
  "@midnight": "0 0 0 * * *",
  "@hourly": "0 0 * * * *",
};

export const CRON_FIELD_META: Record<
  CronFieldKey,
  { min: number; max: number; rangeText: string }
> = {
  second: { min: 0, max: 59, rangeText: "0–59" },
  minute: { min: 0, max: 59, rangeText: "0–59" },
  hour: { min: 0, max: 23, rangeText: "0–23" },
  dayOfMonth: { min: 1, max: 31, rangeText: "1–31" },
  month: { min: 1, max: 12, rangeText: "1–12 / JAN–DEC" },
  dayOfWeek: { min: 0, max: 7, rangeText: "0–7 / SUN–SAT" },
};

export function getFieldKeysForDialect(
  dialect: CronDialect,
): readonly CronFieldKey[] {
  return dialect === "extended6"
    ? ["second", "minute", "hour", "dayOfMonth", "month", "dayOfWeek"]
    : ["minute", "hour", "dayOfMonth", "month", "dayOfWeek"];
}

const pad2 = (n: number): string => String(n).padStart(2, "0");
const pad4 = (n: number): string => String(n).padStart(4, "0");

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  const table = [
    31,
    isLeapYear(year) ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  return table[month - 1] ?? 0;
}

const EN_MONTHS = [
  "",
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const ZH_MONTHS = [
  "",
  "1 月",
  "2 月",
  "3 月",
  "4 月",
  "5 月",
  "6 月",
  "7 月",
  "8 月",
  "9 月",
  "10 月",
  "11 月",
  "12 月",
];

const EN_WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const ZH_WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

function parseAtom(
  raw: string,
  spec: FieldSpec,
  fieldIndex: number,
): { ok: true; value: number } | { ok: false; error: CronParseError } {
  if (!raw) {
    return {
      ok: false,
      error: { code: "invalid-token", fieldIndex, fieldKey: spec.key },
    };
  }

  const upper = raw.toUpperCase();
  if (spec.aliases && upper in spec.aliases) {
    return { ok: true, value: spec.aliases[upper] };
  }

  if (!/^\d+$/.test(raw)) {
    return {
      ok: false,
      error: { code: "invalid-token", fieldIndex, fieldKey: spec.key },
    };
  }

  const num = Number(raw);
  if (!Number.isInteger(num) || num < spec.min || num > spec.max) {
    return {
      ok: false,
      error: {
        code: "out-of-range",
        fieldIndex,
        fieldKey: spec.key,
        min: spec.min,
        max: spec.max,
      },
    };
  }

  return { ok: true, value: num };
}

function normalizeValue(value: number, spec: FieldSpec): number {
  if (spec.normalizeSunday && value === 7) return 0;
  return value;
}

function allFieldValues(spec: FieldSpec): number[] {
  const maxVal = spec.normalizeSunday ? 6 : spec.max;
  const result: number[] = [];
  for (let v = spec.min; v <= maxVal; v++) {
    result.push(v);
  }
  return result;
}

function parseField(
  token: string,
  spec: FieldSpec,
  fieldIndex: number,
):
  | {
      ok: true;
      values: number[];
      isWildcard: boolean;
      isUnspecified: boolean;
    }
  | { ok: false; error: CronParseError } {
  if (token === "?") {
    if (!spec.allowQuestionMark) {
      return {
        ok: false,
        error: {
          code: "question-mark-unsupported",
          fieldIndex,
          fieldKey: spec.key,
        },
      };
    }
    return {
      ok: true,
      values: allFieldValues(spec),
      isWildcard: false,
      isUnspecified: true,
    };
  }

  if (token === "*") {
    return {
      ok: true,
      values: allFieldValues(spec),
      isWildcard: true,
      isUnspecified: false,
    };
  }

  const segments = token.split(",");
  const valueSet = new Set<number>();

  for (const segment of segments) {
    if (!segment) {
      return {
        ok: false,
        error: { code: "invalid-token", fieldIndex, fieldKey: spec.key },
      };
    }
    if (segment.includes("?")) {
      return {
        ok: false,
        error: {
          code: spec.allowQuestionMark
            ? "invalid-token"
            : "question-mark-unsupported",
          fieldIndex,
          fieldKey: spec.key,
        },
      };
    }

    const slashParts = segment.split("/");
    if (slashParts.length > 2) {
      return {
        ok: false,
        error: { code: "invalid-step", fieldIndex, fieldKey: spec.key },
      };
    }

    const basePart = slashParts[0];
    let step = 1;
    if (slashParts.length === 2) {
      const rawStep = slashParts[1];
      if (!/^\d+$/.test(rawStep)) {
        return {
          ok: false,
          error: { code: "invalid-step", fieldIndex, fieldKey: spec.key },
        };
      }
      step = Number(rawStep);
      if (!Number.isInteger(step) || step < 1) {
        return {
          ok: false,
          error: { code: "invalid-step", fieldIndex, fieldKey: spec.key },
        };
      }
    }

    const effectiveMax = spec.normalizeSunday ? 6 : spec.max;

    if (basePart === "*") {
      for (let v = spec.min; v <= effectiveMax; v += step) {
        valueSet.add(v);
      }
      continue;
    }

    if (basePart.includes("-")) {
      const rangeParts = basePart.split("-");
      if (rangeParts.length !== 2) {
        return {
          ok: false,
          error: { code: "invalid-range", fieldIndex, fieldKey: spec.key },
        };
      }
      const startParsed = parseAtom(rangeParts[0], spec, fieldIndex);
      if (!startParsed.ok) return startParsed;
      const endParsed = parseAtom(rangeParts[1], spec, fieldIndex);
      if (!endParsed.ok) return endParsed;

      if (startParsed.value > endParsed.value) {
        return {
          ok: false,
          error: {
            code: "invalid-range",
            fieldIndex,
            fieldKey: spec.key,
            min: spec.min,
            max: spec.max,
          },
        };
      }

      for (let v = startParsed.value; v <= endParsed.value; v += step) {
        valueSet.add(normalizeValue(v, spec));
      }
      continue;
    }

    const singleParsed = parseAtom(basePart, spec, fieldIndex);
    if (!singleParsed.ok) return singleParsed;

    if (slashParts.length === 2) {
      const startVal = normalizeValue(singleParsed.value, spec);
      for (let v = startVal; v <= effectiveMax; v += step) {
        valueSet.add(v);
      }
    } else {
      valueSet.add(normalizeValue(singleParsed.value, spec));
    }
  }

  const values = [...valueSet].sort((a, b) => a - b);
  return {
    ok: true,
    values,
    isWildcard: false,
    isUnspecified: false,
  };
}

function formatNumberList(
  values: number[],
  formatter: (v: number) => string,
  locale: CronLocale,
): string {
  if (values.length === 0) return "";
  if (values.length === 1) return formatter(values[0]);

  // Detect contiguous range of length >= 3
  let contiguous = true;
  for (let i = 1; i < values.length; i++) {
    if (values[i] !== values[i - 1] + 1) {
      contiguous = false;
      break;
    }
  }
  if (contiguous && values.length >= 3) {
    const first = formatter(values[0]);
    const last = formatter(values[values.length - 1]);
    return locale === "zh-CN"
      ? `${first}至${last}`
      : `${first} through ${last}`;
  }

  const formatted = values.map(formatter);
  if (locale === "zh-CN") {
    return formatted.join("、");
  }
  if (formatted.length === 2) {
    return `${formatted[0]} and ${formatted[1]}`;
  }
  return `${formatted.slice(0, -1).join(", ")}, and ${formatted[formatted.length - 1]}`;
}

function extractSimpleStep(raw: string): number | null {
  const match = raw.match(/^\*\/(\d+)$/);
  if (!match) return null;
  const n = Number(match[1]);
  return Number.isInteger(n) && n > 1 ? n : null;
}

function summarizeField(
  key: CronFieldKey,
  raw: string,
  values: number[],
  isWildcard: boolean,
  isUnspecified: boolean,
  locale: CronLocale,
): string {
  const isZh = locale === "zh-CN";

  if (isUnspecified) {
    return isZh ? "不指定（?）" : "No specific value (?)";
  }

  const step = extractSimpleStep(raw);

  switch (key) {
    case "second": {
      if (isWildcard) return isZh ? "每秒" : "Every second";
      if (step) return isZh ? `每 ${step} 秒` : `Every ${step} seconds`;
      return isZh
        ? `第 ${formatNumberList(values, (v) => `${v}`, locale)} 秒`
        : `At second ${formatNumberList(values, (v) => `${v}`, locale)}`;
    }
    case "minute": {
      if (isWildcard) return isZh ? "每分钟" : "Every minute";
      if (step) return isZh ? `每 ${step} 分钟` : `Every ${step} minutes`;
      return isZh
        ? `第 ${formatNumberList(values, (v) => `${v}`, locale)} 分`
        : `At minute ${formatNumberList(values, (v) => `${v}`, locale)}`;
    }
    case "hour": {
      if (isWildcard) return isZh ? "每小时" : "Every hour";
      if (step) return isZh ? `每 ${step} 小时` : `Every ${step} hours`;
      return isZh
        ? `${formatNumberList(values, (v) => `${pad2(v)} 时`, locale)}`
        : `Hour ${formatNumberList(values, (v) => pad2(v), locale)}`;
    }
    case "dayOfMonth": {
      if (isWildcard) return isZh ? "每日" : "Every day";
      if (step) return isZh ? `每 ${step} 天` : `Every ${step} days`;
      return isZh
        ? `每月 ${formatNumberList(values, (v) => `${v} 日`, locale)}`
        : `Day ${formatNumberList(values, (v) => String(v), locale)} of month`;
    }
    case "month": {
      if (isWildcard) return isZh ? "每月" : "Every month";
      if (step) return isZh ? `每 ${step} 个月` : `Every ${step} months`;
      return isZh
        ? formatNumberList(values, (v) => ZH_MONTHS[v], locale)
        : formatNumberList(values, (v) => EN_MONTHS[v], locale);
    }
    case "dayOfWeek": {
      if (isWildcard) return isZh ? "每周每天" : "Every day of week";
      if (step)
        return isZh ? `每周每隔 ${step} 天` : `Every ${step} days of week`;
      if (values.length === 5 && values.join(",") === "1,2,3,4,5") {
        return isZh ? "周一至周五（工作日）" : "Monday through Friday";
      }
      if (values.length === 2 && values.join(",") === "0,6") {
        return isZh ? "周六、周日（周末）" : "Saturday and Sunday";
      }
      return isZh
        ? formatNumberList(values, (v) => ZH_WEEKDAYS[v], locale)
        : formatNumberList(values, (v) => EN_WEEKDAYS[v], locale);
    }
  }
}

function buildDescription(
  dialect: CronDialect,
  fields: CronFieldBreakdown[],
  locale: CronLocale,
): string {
  const isZh = locale === "zh-CN";
  const byKey = new Map<CronFieldKey, CronFieldBreakdown>(
    fields.map((f) => [f.key, f]),
  );

  const sec = byKey.get("second");
  const min = byKey.get("minute")!;
  const hour = byKey.get("hour")!;
  const dom = byKey.get("dayOfMonth")!;
  const month = byKey.get("month")!;
  const dow = byKey.get("dayOfWeek")!;

  const domRestricted = !dom.isWildcard && !dom.isUnspecified;
  const dowRestricted = !dow.isWildcard && !dow.isUnspecified;
  const monthRestricted = !month.isWildcard;

  // Time part
  let timePart: string;
  const secStep = sec ? extractSimpleStep(sec.raw) : null;
  const minStep = extractSimpleStep(min.raw);
  const hourStep = extractSimpleStep(hour.raw);

  if (
    dialect === "extended6" &&
    sec &&
    min.isWildcard &&
    hour.isWildcard &&
    (sec.isWildcard || secStep !== null)
  ) {
    timePart = sec.isWildcard
      ? isZh
        ? "每秒"
        : "Every second"
      : isZh
        ? `每 ${secStep} 秒`
        : `Every ${secStep} seconds`;
  } else if (
    (dialect === "standard5" ||
      (sec && sec.values.length === 1 && sec.values[0] === 0)) &&
    min.isWildcard &&
    hour.isWildcard
  ) {
    timePart = isZh ? "每分钟" : "Every minute";
  } else if (
    (dialect === "standard5" ||
      (sec && sec.values.length === 1 && sec.values[0] === 0)) &&
    minStep !== null &&
    hour.isWildcard
  ) {
    timePart = isZh ? `每 ${minStep} 分钟` : `Every ${minStep} minutes`;
  } else if (
    !hour.isWildcard &&
    !min.isWildcard &&
    hour.values.length === 1 &&
    min.values.length === 1 &&
    (dialect === "standard5" ||
      (sec && !sec.isWildcard && sec.values.length === 1))
  ) {
    const hhmm = `${pad2(hour.values[0])}:${pad2(min.values[0])}`;
    const fullTime =
      dialect === "extended6" && sec ? `${hhmm}:${pad2(sec.values[0])}` : hhmm;
    timePart = isZh ? fullTime : `At ${fullTime}`;
  } else if (
    hour.isWildcard &&
    !min.isWildcard &&
    min.values.length === 1 &&
    (dialect === "standard5" ||
      (sec && sec.values.length === 1 && sec.values[0] === 0))
  ) {
    timePart = isZh
      ? `每小时第 ${pad2(min.values[0])} 分`
      : `At minute ${min.values[0]} past every hour`;
  } else if (
    hourStep !== null &&
    !min.isWildcard &&
    min.values.length === 1 &&
    (dialect === "standard5" ||
      (sec && sec.values.length === 1 && sec.values[0] === 0))
  ) {
    timePart = isZh
      ? `每 ${hourStep} 小时（第 ${pad2(min.values[0])} 分）`
      : `Every ${hourStep} hours at minute ${min.values[0]}`;
  } else {
    const pieces: string[] = [];
    if (!hour.isWildcard) {
      pieces.push(hour.summary[locale]);
    } else {
      pieces.push(isZh ? "每小时" : "every hour");
    }
    pieces.push(min.summary[locale]);
    if (sec && !(sec.values.length === 1 && sec.values[0] === 0)) {
      pieces.push(sec.summary[locale]);
    }
    timePart = isZh ? pieces.join(" ") : pieces.join(", ");
  }

  // Date / recurrence part
  const dateParts: string[] = [];
  if (monthRestricted) {
    dateParts.push(
      isZh ? `每年 ${month.summary["zh-CN"]}` : `in ${month.summary.en}`,
    );
  }

  if (domRestricted && dowRestricted) {
    const domStr = dom.summary[locale];
    const dowStr = dow.summary[locale];
    dateParts.push(isZh ? `${domStr}或${dowStr}` : `on ${domStr} or ${dowStr}`);
  } else if (domRestricted) {
    dateParts.push(isZh ? dom.summary["zh-CN"] : `on ${dom.summary.en}`);
  } else if (dowRestricted) {
    dateParts.push(isZh ? `每${dow.summary["zh-CN"]}` : `on ${dow.summary.en}`);
  } else if (!hour.isWildcard && !monthRestricted) {
    dateParts.push(isZh ? "每天" : "every day");
  }

  if (isZh) {
    const prefix = dateParts.join(" ");
    const combined = prefix ? `${prefix} ${timePart}` : timePart;
    return `${combined} 执行`;
  }

  const suffix = dateParts.join(", ");
  return suffix ? `${timePart}, ${suffix}` : timePart;
}

/**
 * Parse and strictly validate a 5-field or 6-field Cron expression (including preset macros).
 */
export function parseCronExpression(
  expression: string,
  dialect: CronDialect = "standard5",
): CronParseResult {
  if (typeof expression !== "string") {
    return { ok: false, error: { code: "empty" } };
  }

  const trimmed = expression.trim();
  if (!trimmed) {
    return { ok: false, error: { code: "empty" } };
  }

  if (trimmed.length > MAX_CRON_EXPRESSION_LENGTH) {
    return { ok: false, error: { code: "too-long" } };
  }

  let macro: string | undefined;
  let expanded = trimmed;

  if (trimmed.startsWith("@")) {
    const lower = trimmed.toLowerCase();
    const map =
      dialect === "extended6" ? MACRO_EXPANSIONS_6 : MACRO_EXPANSIONS_5;
    const target = map[lower];
    if (!target) {
      return { ok: false, error: { code: "invalid-macro" } };
    }
    macro = lower;
    expanded = target;
  }

  const tokens = expanded.split(/\s+/);
  const specs = dialect === "extended6" ? FIELD_SPECS_6 : FIELD_SPECS_5;

  if (tokens.length !== specs.length) {
    return {
      ok: false,
      error: {
        code: "field-count",
        expectedCount: specs.length,
        actualCount: tokens.length,
      },
    };
  }

  const fields: CronFieldBreakdown[] = [];
  for (let i = 0; i < specs.length; i++) {
    const spec = specs[i];
    const token = tokens[i];
    const parsedField = parseField(token, spec, i);
    if (!parsedField.ok) {
      return parsedField;
    }

    fields.push({
      index: i,
      key: spec.key,
      raw: token,
      min: spec.min,
      max: spec.max,
      values: parsedField.values,
      isWildcard: parsedField.isWildcard,
      isUnspecified: parsedField.isUnspecified,
      summary: {
        en: summarizeField(
          spec.key,
          token,
          parsedField.values,
          parsedField.isWildcard,
          parsedField.isUnspecified,
          "en",
        ),
        "zh-CN": summarizeField(
          spec.key,
          token,
          parsedField.values,
          parsedField.isWildcard,
          parsedField.isUnspecified,
          "zh-CN",
        ),
      },
    });
  }

  const domField = fields.find((f) => f.key === "dayOfMonth")!;
  const dowField = fields.find((f) => f.key === "dayOfWeek")!;
  if (domField.isUnspecified && dowField.isUnspecified) {
    return {
      ok: false,
      error: {
        code: "question-mark-both",
        fieldIndex: dowField.index,
        fieldKey: "dayOfWeek",
      },
    };
  }

  const description = {
    en: buildDescription(dialect, fields, "en"),
    "zh-CN": buildDescription(dialect, fields, "zh-CN"),
  };

  return {
    ok: true,
    value: {
      dialect,
      sourceExpression: trimmed,
      expandedExpression: tokens.join(" "),
      ...(macro ? { macro } : {}),
      fields,
      description,
    },
  };
}

function findNextAtOrAbove(
  sortedValues: number[],
  current: number,
): number | null {
  for (let i = 0; i < sortedValues.length; i++) {
    if (sortedValues[i] >= current) return sortedValues[i];
  }
  return null;
}

/**
 * Compute the next N execution times for a parsed Cron expression in a target IANA timezone.
 * Uses hierarchical jump-ahead (year -> month -> day -> hour -> minute -> second)
 * and enforces strict year & iteration caps to guarantee termination on unreachable dates.
 */
export function computeCronNextRuns(
  parsed: ParsedCron,
  options: CronScheduleOptions,
): CronScheduleResult {
  const {
    timeZone,
    startMs = Date.now(),
    count = 10,
    maxYears = DEFAULT_CRON_SEARCH_YEARS,
    maxIterations = DEFAULT_CRON_MAX_ITERATIONS,
  } = options;

  if (!isValidTimeZone(timeZone)) {
    return { ok: false, error: { code: "invalid-timezone" } };
  }

  const clampedCount = Math.max(1, Math.min(50, Math.trunc(count)));
  const byKey = new Map<CronFieldKey, CronFieldBreakdown>(
    parsed.fields.map((f) => [f.key, f]),
  );

  const secValues = byKey.get("second")?.values ?? [0];
  const minValues = byKey.get("minute")!.values;
  const hourValues = byKey.get("hour")!.values;
  const domField = byKey.get("dayOfMonth")!;
  const monthValues = byKey.get("month")!.values;
  const dowField = byKey.get("dayOfWeek")!;

  const domSet = new Set(domField.values);
  const dowSet = new Set(dowField.values);
  const domRestricted = !domField.isWildcard && !domField.isUnspecified;
  const dowRestricted = !dowField.isWildcard && !dowField.isUnspecified;

  const is6Field = parsed.dialect === "extended6";
  const initialCandidateMs = is6Field
    ? Math.floor(startMs / 1000) * 1000 + 1000
    : Math.floor(startMs / 60_000) * 60_000 + 60_000;

  const startParts = getZonedParts(initialCandidateMs, timeZone);
  let y = startParts.year;
  let m = startParts.month;
  let d = startParts.day;
  let H = startParts.hour;
  let M = startParts.minute;
  let S = is6Field ? startParts.second : 0;

  const endYear = Math.min(9999, startParts.year + Math.max(1, maxYears));
  const runs: CronNextRunItem[] = [];
  let lastInstantMs = startMs;
  let iterations = 0;
  let dstGapSkippedCount = 0;
  let reachedSearchLimit = false;

  const advanceDay = () => {
    d += 1;
    H = hourValues[0];
    M = minValues[0];
    S = secValues[0];
    if (d > daysInMonth(y, m)) {
      d = 1;
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    }
  };

  const advanceCursorStep = () => {
    if (is6Field) {
      S += 1;
      if (S <= 59) return;
      S = 0;
    }
    M += 1;
    if (M <= 59) return;
    M = 0;
    H += 1;
    if (H <= 23) return;
    H = 0;
    advanceDay();
  };

  while (runs.length < clampedCount) {
    iterations += 1;
    if (iterations > maxIterations || y > endYear) {
      reachedSearchLimit = true;
      break;
    }

    // 1. Month
    const nextMonth = findNextAtOrAbove(monthValues, m);
    if (nextMonth === null) {
      y += 1;
      m = monthValues[0];
      d = 1;
      H = hourValues[0];
      M = minValues[0];
      S = secValues[0];
      continue;
    }
    if (nextMonth !== m) {
      m = nextMonth;
      d = 1;
      H = hourValues[0];
      M = minValues[0];
      S = secValues[0];
      continue;
    }

    // 2. Day of month & Day of week (UNIX OR rule when both restricted)
    const maxDay = daysInMonth(y, m);
    if (d > maxDay) {
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
      d = 1;
      H = hourValues[0];
      M = minValues[0];
      S = secValues[0];
      continue;
    }

    const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const dayMatches =
      domRestricted && dowRestricted
        ? domSet.has(d) || dowSet.has(weekday)
        : domRestricted
          ? domSet.has(d)
          : dowRestricted
            ? dowSet.has(weekday)
            : true;

    if (!dayMatches) {
      advanceDay();
      continue;
    }

    // 3. Hour
    const nextHour = findNextAtOrAbove(hourValues, H);
    if (nextHour === null) {
      advanceDay();
      continue;
    }
    if (nextHour !== H) {
      H = nextHour;
      M = minValues[0];
      S = secValues[0];
      continue;
    }

    // 4. Minute
    const nextMinute = findNextAtOrAbove(minValues, M);
    if (nextMinute === null) {
      H += 1;
      M = minValues[0];
      S = secValues[0];
      if (H > 23) {
        advanceDay();
      }
      continue;
    }
    if (nextMinute !== M) {
      M = nextMinute;
      S = secValues[0];
      continue;
    }

    // 5. Second
    const nextSecond = findNextAtOrAbove(secValues, S);
    if (nextSecond === null) {
      M += 1;
      S = secValues[0];
      if (M > 59) {
        M = 0;
        H += 1;
        if (H > 23) {
          advanceDay();
        }
      }
      continue;
    }
    if (nextSecond !== S) {
      S = nextSecond;
      continue;
    }

    // 6. Resolve wall-clock timestamp in target IANA timezone (handles DST Gap & Overlap)
    const wallStr = `${pad4(y)}-${pad2(m)}-${pad2(d)}T${pad2(H)}:${pad2(M)}:${pad2(S)}`;
    const resolved = resolveWallTime(wallStr, timeZone);

    if (resolved.status === "gap") {
      dstGapSkippedCount += 1;
      advanceCursorStep();
      continue;
    }

    if (resolved.status === "ok") {
      if (resolved.instantMs > lastInstantMs) {
        const parts = getZonedParts(resolved.instantMs, timeZone);
        runs.push({
          index: runs.length + 1,
          instantMs: resolved.instantMs,
          timeZone,
          parts,
          isoString: resolved.isoString,
          localReadable: `${pad4(parts.year)}-${pad2(parts.month)}-${pad2(parts.day)} ${pad2(parts.hour)}:${pad2(parts.minute)}:${pad2(parts.second)}`,
          offsetMinutes: resolved.offsetMinutes,
          formattedOffset: resolved.formattedOffset,
          shortName: resolved.shortName,
          isDst: resolved.isDst,
        });
        lastInstantMs = resolved.instantMs;
      }
      advanceCursorStep();
      continue;
    }

    if (resolved.status === "ambiguous") {
      // Pick the first candidate strictly after lastInstantMs (avoids double-firing on fall-back)
      const chosen = resolved.candidates.find(
        (c) => c.instantMs > lastInstantMs,
      );
      if (chosen) {
        const parts = getZonedParts(chosen.instantMs, timeZone);
        const offsetMinutes = getTimeZoneOffsetMinutes(
          chosen.instantMs,
          timeZone,
        );
        runs.push({
          index: runs.length + 1,
          instantMs: chosen.instantMs,
          timeZone,
          parts,
          isoString: chosen.isoString,
          localReadable: `${pad4(parts.year)}-${pad2(parts.month)}-${pad2(parts.day)} ${pad2(parts.hour)}:${pad2(parts.minute)}:${pad2(parts.second)}`,
          offsetMinutes,
          formattedOffset: formatUtcOffset(offsetMinutes),
          shortName: getTimeZoneShortName(chosen.instantMs, timeZone),
          isDst: isDstActive(chosen.instantMs, timeZone),
          dstTransition: "overlap",
        });
        lastInstantMs = chosen.instantMs;
      }
      advanceCursorStep();
      continue;
    }

    // Unexpected invalid status fallback
    advanceCursorStep();
  }

  return {
    ok: true,
    runs,
    timeZone,
    startMs,
    reachedSearchLimit,
    searchedUntilYear: endYear,
    dstGapSkippedCount,
  };
}

/**
 * Determine which Cron field index corresponds to a cursor caret position inside an input string.
 * Returns null for empty strings or macro expressions (e.g. @daily).
 */
export function getCronFieldIndexAtCursor(
  expression: string,
  cursorOffset: number,
  dialect: CronDialect,
): number | null {
  const trimmed = expression.trim();
  if (!trimmed || trimmed.startsWith("@")) return null;

  const maxFields = dialect === "extended6" ? 6 : 5;
  const clampedCursor = Math.max(0, Math.min(expression.length, cursorOffset));

  let fieldIndex = 0;
  for (let i = 0; i < expression.length; i++) {
    if (!/\s/.test(expression[i])) {
      const tokenStart = i;
      let tokenEnd = i;
      while (tokenEnd < expression.length && !/\s/.test(expression[tokenEnd])) {
        tokenEnd += 1;
      }
      if (clampedCursor >= tokenStart && clampedCursor <= tokenEnd) {
        return Math.min(fieldIndex, maxFields - 1);
      }
      if (clampedCursor < tokenStart) {
        return Math.min(fieldIndex, maxFields - 1);
      }
      fieldIndex += 1;
      i = tokenEnd - 1;
    }
  }

  return Math.min(Math.max(0, fieldIndex - 1), maxFields - 1);
}

/**
 * Format a human-readable relative time delta (e.g. "in 12m 30s" / "12 分钟后").
 */
export function formatRelativeRunDelta(
  targetMs: number,
  baseMs: number,
  locale: CronLocale,
): string {
  const diffSec = Math.max(0, Math.round((targetMs - baseMs) / 1000));
  const isZh = locale === "zh-CN";

  if (diffSec < 60) {
    return isZh ? `${diffSec} 秒后` : `in ${diffSec}s`;
  }
  const diffMin = Math.floor(diffSec / 60);
  const remSec = diffSec % 60;
  if (diffMin < 60) {
    if (remSec === 0) {
      return isZh ? `${diffMin} 分钟后` : `in ${diffMin}m`;
    }
    return isZh ? `${diffMin} 分 ${remSec} 秒后` : `in ${diffMin}m ${remSec}s`;
  }
  const diffHours = Math.floor(diffMin / 60);
  const remMin = diffMin % 60;
  if (diffHours < 24) {
    if (remMin === 0) {
      return isZh ? `${diffHours} 小时后` : `in ${diffHours}h`;
    }
    return isZh
      ? `${diffHours} 小时 ${remMin} 分后`
      : `in ${diffHours}h ${remMin}m`;
  }
  const diffDays = Math.floor(diffHours / 24);
  const remHours = diffHours % 24;
  if (diffDays < 365) {
    if (remHours === 0) {
      return isZh ? `${diffDays} 天后` : `in ${diffDays}d`;
    }
    return isZh
      ? `${diffDays} 天 ${remHours} 小时后`
      : `in ${diffDays}d ${remHours}h`;
  }
  const diffYears = Math.floor(diffDays / 365);
  const remDays = diffDays % 365;
  if (remDays === 0) {
    return isZh ? `${diffYears} 年后` : `in ${diffYears}y`;
  }
  return isZh
    ? `${diffYears} 年 ${remDays} 天后`
    : `in ${diffYears}y ${remDays}d`;
}
