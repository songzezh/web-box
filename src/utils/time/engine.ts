/**
 * @file Zero-dependency pure-function timezone, DST, and wall-time engine backed by native Intl.DateTimeFormat.
 * Designed for T-46 (World Clock & Timezone) and reusable by T-05 (Unix Timestamp Converter).
 *
 * 零外部依赖的纯函数时区与夏令时引擎，基于原生 Intl.DateTimeFormat；供 T-46 与后续 T-05 复用。
 */
import type {
  CityClockSnapshot,
  DayPeriod,
  ResolveWallTimeResult,
  SerializedTimeFormats,
  WallDateTimeParts,
  WallTimeCandidate,
} from "./types.ts";

const formatterCache = new Map<string, Intl.DateTimeFormat>();
const validTimeZoneCache = new Map<string, boolean>();

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const pad2 = (value: number): string => String(value).padStart(2, "0");
const pad3 = (value: number): string => String(value).padStart(3, "0");
const pad4 = (value: number): string => String(value).padStart(4, "0");

function getCachedFormatter(
  locale: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  let fmt = formatterCache.get(key);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(locale, options);
    formatterCache.set(key, fmt);
  }
  return fmt;
}

/**
 * Validate whether an IANA timezone identifier is supported by the browser's Intl runtime.
 */
export function isValidTimeZone(timeZone: string): boolean {
  if (
    !timeZone ||
    typeof timeZone !== "string" ||
    timeZone.trim() !== timeZone
  ) {
    return false;
  }
  const cached = validTimeZoneCache.get(timeZone);
  if (cached !== undefined) return cached;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    validTimeZoneCache.set(timeZone, true);
    return true;
  } catch {
    validTimeZoneCache.set(timeZone, false);
    return false;
  }
}

/**
 * Detect the browser runtime's current IANA timezone, falling back to Etc/UTC.
 */
export function detectLocalTimeZone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && isValidTimeZone(tz)) return tz;
  } catch {
    // Fallback below
  }
  return "Etc/UTC";
}

/**
 * Extract structured wall-clock parts for an instant in a target IANA timezone.
 */
export function getZonedParts(
  instantMs: number,
  timeZone: string,
): WallDateTimeParts {
  const date = new Date(instantMs);
  const fmt = getCachedFormatter("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  const rawParts = fmt.formatToParts(date);
  let year = 1970;
  let month = 1;
  let day = 1;
  let hour = 0;
  let minute = 0;
  let second = 0;
  let weekday = 0;

  for (const part of rawParts) {
    if (part.type === "year") year = Number(part.value);
    else if (part.type === "month") month = Number(part.value);
    else if (part.type === "day") day = Number(part.value);
    else if (part.type === "hour") hour = Number(part.value) % 24;
    else if (part.type === "minute") minute = Number(part.value);
    else if (part.type === "second") second = Number(part.value);
    else if (part.type === "weekday") weekday = WEEKDAY_INDEX[part.value] ?? 0;
  }

  const millisecond = ((Math.trunc(instantMs) % 1000) + 1000) % 1000;

  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    millisecond,
    weekday,
  };
}

/**
 * Compute the exact UTC offset in minutes for an instant in the given IANA timezone.
 * Positive for east of UTC (e.g. Asia/Kolkata => +330, Asia/Kathmandu => +345).
 */
export function getTimeZoneOffsetMinutes(
  instantMs: number,
  timeZone: string,
): number {
  const parts = getZonedParts(instantMs, timeZone);
  const zonedAsUtcMs = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  const wholeSecondsMs = Math.floor(instantMs / 1000) * 1000;
  return Math.round((zonedAsUtcMs - wholeSecondsMs) / 60_000);
}

/**
 * Format UTC offset minutes as "UTC+05:30" / "UTC-04:00" / "UTC+00:00".
 */
export function formatUtcOffset(offsetMinutes: number): string {
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMinutes);
  const hours = Math.floor(abs / 60);
  const mins = abs % 60;
  return `UTC${sign}${pad2(hours)}:${pad2(mins)}`;
}

/**
 * Format ISO-8601 offset as "+05:30", "-04:00", or "Z" when UTC is preferred.
 */
export function formatIsoOffset(
  offsetMinutes: number,
  preferZ = false,
): string {
  if (offsetMinutes === 0 && preferZ) return "Z";
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMinutes);
  const hours = Math.floor(abs / 60);
  const mins = abs % 60;
  return `${sign}${pad2(hours)}:${pad2(mins)}`;
}

/**
 * Get localized long timezone name (e.g. "China Standard Time" / "中国标准时间").
 */
export function getTimeZoneLongName(
  instantMs: number,
  timeZone: string,
  locale: "en" | "zh-CN",
): string {
  if (timeZone === "Etc/UTC" || timeZone === "UTC") {
    return locale === "zh-CN" ? "协调世界时 (UTC)" : "Coordinated Universal Time (UTC)";
  }
  try {
    const fmt = getCachedFormatter(locale === "zh-CN" ? "zh-CN" : "en-US", {
      timeZone,
      timeZoneName: "long",
    });
    const tzPart = fmt
      .formatToParts(new Date(instantMs))
      .find((part) => part.type === "timeZoneName");
    if (tzPart?.value) return tzPart.value;
  } catch {
    // Fallback below
  }
  return timeZone;
}

/**
 * Get short timezone abbreviation (e.g., "EDT", "EST", "JST", "UTC", "GMT+5:30").
 */
export function getTimeZoneShortName(
  instantMs: number,
  timeZone: string,
): string {
  if (timeZone === "Etc/UTC" || timeZone === "UTC") return "UTC";
  try {
    const fmt = getCachedFormatter("en-US", {
      timeZone,
      timeZoneName: "short",
    });
    const tzPart = fmt
      .formatToParts(new Date(instantMs))
      .find((part) => part.type === "timeZoneName");
    if (tzPart?.value) return tzPart.value;
  } catch {
    // Fallback below
  }
  return formatUtcOffset(getTimeZoneOffsetMinutes(instantMs, timeZone));
}

/**
 * Detect whether Daylight Saving Time (DST) is active at the given instant in the target timezone.
 * Works accurately for both Northern and Southern hemispheres by comparing Jan 1 and Jul 1 offsets.
 */
export function isDstActive(instantMs: number, timeZone: string): boolean {
  const { year } = getZonedParts(instantMs, timeZone);
  const janOffset = getTimeZoneOffsetMinutes(
    Date.UTC(year, 0, 1, 12, 0, 0),
    timeZone,
  );
  const julOffset = getTimeZoneOffsetMinutes(
    Date.UTC(year, 6, 1, 12, 0, 0),
    timeZone,
  );
  if (janOffset === julOffset) return false;
  const standardOffset = Math.min(janOffset, julOffset);
  const currentOffset = getTimeZoneOffsetMinutes(instantMs, timeZone);
  return currentOffset > standardOffset;
}

/**
 * Classify hour-of-day into working hours (09:00–17:59), morning, evening, or night.
 */
export function getDayPeriod(hour: number): DayPeriod {
  if (hour >= 9 && hour < 18) return "working";
  if (hour >= 6 && hour < 9) return "morning";
  if (hour >= 18 && hour < 22) return "evening";
  return "night";
}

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

/**
 * Strictly parse a wall-clock date/time string without timezone offset:
 * Accepts YYYY-MM-DDTHH:mm, YYYY-MM-DDTHH:mm:ss, YYYY-MM-DDTHH:mm:ss.sss (or space separator).
 * Rejects leading/trailing whitespace, trailing Z/offset, invalid calendar dates, and leap second 60.
 */
export function parseWallDateTime(input: string):
  | { ok: true; parts: Omit<WallDateTimeParts, "weekday"> }
  | {
      ok: false;
      reason:
        | "empty"
        | "whitespace"
        | "offset-not-allowed"
        | "invalid-datetime";
    } {
  if (!input) return { ok: false, reason: "empty" };
  if (input.trim() !== input) return { ok: false, reason: "whitespace" };
  if (/(?:[zZ]|[+-]\d{2}:?\d{2})$/.test(input)) {
    return { ok: false, reason: "offset-not-allowed" };
  }

  const match = input.match(
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/,
  );
  if (!match) return { ok: false, reason: "invalid-datetime" };

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] !== undefined ? Number(match[6]) : 0;
  const millisecond =
    match[7] !== undefined ? Number(match[7].padEnd(3, "0")) : 0;

  if (year < 1 || year > 9999) return { ok: false, reason: "invalid-datetime" };
  if (month < 1 || month > 12) return { ok: false, reason: "invalid-datetime" };
  if (day < 1 || day > daysInMonth(year, month)) {
    return { ok: false, reason: "invalid-datetime" };
  }
  if (hour < 0 || hour > 23) return { ok: false, reason: "invalid-datetime" };
  if (minute < 0 || minute > 59)
    return { ok: false, reason: "invalid-datetime" };
  if (second < 0 || second > 59)
    return { ok: false, reason: "invalid-datetime" };

  return {
    ok: true,
    parts: { year, month, day, hour, minute, second, millisecond },
  };
}

/**
 * Format an instant into an ISO-8601 string with explicit offset (or Z for Etc/UTC).
 */
export function formatIso8601InZone(
  instantMs: number,
  timeZone: string,
  includeMilliseconds = false,
): string {
  const parts = getZonedParts(instantMs, timeZone);
  const offsetMinutes = getTimeZoneOffsetMinutes(instantMs, timeZone);
  const preferZ = timeZone === "Etc/UTC" || timeZone === "UTC";
  const isoOffset = formatIsoOffset(offsetMinutes, preferZ);
  const msSuffix = includeMilliseconds ? `.${pad3(parts.millisecond)}` : "";
  return `${pad4(parts.year)}-${pad2(parts.month)}-${pad2(parts.day)}T${pad2(parts.hour)}:${pad2(parts.minute)}:${pad2(parts.second)}${msSuffix}${isoOffset}`;
}

/**
 * Resolve a wall-clock date/time string in a target IANA timezone (ALG-T-46).
 * Explicitly detects and reports:
 * - DST Gap (non-existent spring-forward time) => status: "gap"
 * - DST Overlap (ambiguous fall-back time) => status: "ambiguous" with both sorted candidates
 */
export function resolveWallTime(
  localDateTime: string,
  timeZone: string,
): ResolveWallTimeResult {
  if (!isValidTimeZone(timeZone)) {
    return {
      status: "invalid",
      reason: "invalid-timezone",
      timeZone,
      localDateTime,
    };
  }

  const parsed = parseWallDateTime(localDateTime);
  if (!parsed.ok) {
    return {
      status: "invalid",
      reason: parsed.reason,
      timeZone,
      localDateTime,
    };
  }

  const { year, month, day, hour, minute, second, millisecond } = parsed.parts;
  const naiveUtcMs = Date.UTC(
    year,
    month - 1,
    day,
    hour,
    minute,
    second,
    millisecond,
  );

  // Probe offsets around naiveUtcMs to capture both pre-transition and post-transition offsets.
  const probeDeltasMs = [
    -24 * 3_600_000,
    -12 * 3_600_000,
    -2 * 3_600_000,
    0,
    2 * 3_600_000,
    12 * 3_600_000,
    24 * 3_600_000,
  ];

  const offsetCandidates = new Set<number>();
  for (const delta of probeDeltasMs) {
    offsetCandidates.add(
      getTimeZoneOffsetMinutes(naiveUtcMs + delta, timeZone),
    );
  }

  const matchedInstants = new Map<number, number>();
  for (const offsetMinutes of offsetCandidates) {
    const candidateMs = naiveUtcMs - offsetMinutes * 60_000;
    const check = getZonedParts(candidateMs, timeZone);
    if (
      check.year === year &&
      check.month === month &&
      check.day === day &&
      check.hour === hour &&
      check.minute === minute &&
      check.second === second &&
      getTimeZoneOffsetMinutes(candidateMs, timeZone) === offsetMinutes
    ) {
      matchedInstants.set(candidateMs, offsetMinutes);
    }
  }

  const sortedEntries = [...matchedInstants.entries()].sort(
    (a, b) => a[0] - b[0],
  );

  if (sortedEntries.length === 0) {
    return {
      status: "gap",
      timeZone,
      localDateTime,
    };
  }

  const preferZ = timeZone === "Etc/UTC" || timeZone === "UTC";

  if (sortedEntries.length === 1) {
    const [instantMs, offsetMinutes] = sortedEntries[0];
    return {
      status: "ok",
      timeZone,
      localDateTime,
      instantMs,
      offsetMinutes,
      formattedOffset: formatUtcOffset(offsetMinutes),
      isoOffset: formatIsoOffset(offsetMinutes, preferZ),
      shortName: getTimeZoneShortName(instantMs, timeZone),
      isDst: isDstActive(instantMs, timeZone),
      isoString: formatIso8601InZone(instantMs, timeZone, false),
    };
  }

  const candidates: WallTimeCandidate[] = sortedEntries.map(
    ([instantMs, offsetMinutes]) => ({
      instantMs,
      offsetMinutes,
      formattedOffset: formatUtcOffset(offsetMinutes),
      isoOffset: formatIsoOffset(offsetMinutes, preferZ),
      shortName: getTimeZoneShortName(instantMs, timeZone),
      isDst: isDstActive(instantMs, timeZone),
      isoString: formatIso8601InZone(instantMs, timeZone, false),
    }),
  );

  return {
    status: "ambiguous",
    timeZone,
    localDateTime,
    candidates,
  };
}

/**
 * Format relative hour/minute difference against the reference timezone.
 * Examples: "0h", "+13h", "-5.5h", "+5h 45m".
 */
export function formatRelativeDiff(diffMinutes: number): string {
  if (diffMinutes === 0) return "0h";
  const sign = diffMinutes > 0 ? "+" : "-";
  const abs = Math.abs(diffMinutes);
  const hours = Math.floor(abs / 60);
  const mins = abs % 60;
  if (mins === 0) return `${sign}${hours}h`;
  if (mins === 30) return `${sign}${hours}.5h`;
  return hours > 0 ? `${sign}${hours}h ${mins}m` : `${sign}${mins}m`;
}

/**
 * Compute calendar day difference (cityDate - baseDate) in whole days.
 */
export function getCalendarDayDelta(
  cityYear: number,
  cityMonth: number,
  cityDay: number,
  baseYear: number,
  baseMonth: number,
  baseDay: number,
): number {
  const cityDayNum = Date.UTC(cityYear, cityMonth - 1, cityDay);
  const baseDayNum = Date.UTC(baseYear, baseMonth - 1, baseDay);
  return Math.round((cityDayNum - baseDayNum) / 86_400_000);
}

/**
 * Build copy-ready local readable, ISO-8601, Unix seconds, and Unix milliseconds strings.
 */
export function formatTimeVariants(
  instantMs: number,
  timeZone: string,
  hour12: boolean,
): SerializedTimeFormats {
  const parts = getZonedParts(instantMs, timeZone);
  const offsetMinutes = getTimeZoneOffsetMinutes(instantMs, timeZone);
  const utcOffset = formatUtcOffset(offsetMinutes);

  let timeText: string;
  if (hour12) {
    const h12 = parts.hour % 12 || 12;
    const suffix = parts.hour < 12 ? "AM" : "PM";
    timeText = `${pad2(h12)}:${pad2(parts.minute)}:${pad2(parts.second)} ${suffix}`;
  } else {
    timeText = `${pad2(parts.hour)}:${pad2(parts.minute)}:${pad2(parts.second)}`;
  }

  return {
    localReadable: `${pad4(parts.year)}-${pad2(parts.month)}-${pad2(parts.day)} ${timeText} (${utcOffset})`,
    iso8601: formatIso8601InZone(instantMs, timeZone, false),
    unixSeconds: String(Math.floor(instantMs / 1000)),
    unixMilliseconds: String(Math.trunc(instantMs)),
  };
}

/**
 * Compute a complete rendering snapshot for a single timezone card relative to a reference timezone.
 */
export function getCityClockSnapshot(
  instantMs: number,
  timeZone: string,
  baseTimeZone: string,
  locale: "en" | "zh-CN",
  hour12: boolean,
): CityClockSnapshot {
  const parts = getZonedParts(instantMs, timeZone);
  const baseParts = getZonedParts(instantMs, baseTimeZone);
  const offsetMinutes = getTimeZoneOffsetMinutes(instantMs, timeZone);
  const baseOffsetMinutes = getTimeZoneOffsetMinutes(instantMs, baseTimeZone);
  const preferZ = timeZone === "Etc/UTC" || timeZone === "UTC";

  const relativeDiffMinutes = offsetMinutes - baseOffsetMinutes;
  const dayDelta = getCalendarDayDelta(
    parts.year,
    parts.month,
    parts.day,
    baseParts.year,
    baseParts.month,
    baseParts.day,
  );

  let formattedTime: string;
  let formattedPeriod: string | undefined;
  if (hour12) {
    const h12 = parts.hour % 12 || 12;
    formattedTime = `${pad2(h12)}:${pad2(parts.minute)}:${pad2(parts.second)}`;
    formattedPeriod = parts.hour < 12 ? "AM" : "PM";
  } else {
    formattedTime = `${pad2(parts.hour)}:${pad2(parts.minute)}:${pad2(parts.second)}`;
  }

  const dateFmt = getCachedFormatter(locale === "zh-CN" ? "zh-CN" : "en-US", {
    timeZone,
    month: "short",
    day: "numeric",
    weekday: "short",
  });

  return {
    timeZone,
    instantMs,
    parts,
    offsetMinutes,
    formattedOffset: formatUtcOffset(offsetMinutes),
    isoOffset: formatIsoOffset(offsetMinutes, preferZ),
    shortName: getTimeZoneShortName(instantMs, timeZone),
    isDst: isDstActive(instantMs, timeZone),
    dayPeriod: getDayPeriod(parts.hour),
    dayDelta,
    relativeDiffMinutes,
    relativeDiffLabel: formatRelativeDiff(relativeDiffMinutes),
    formattedTime,
    formattedPeriod,
    formattedDate: dateFmt.format(new Date(instantMs)),
    dateKey: `${pad4(parts.year)}-${pad2(parts.month)}-${pad2(parts.day)}`,
    minutesSinceMidnight: parts.hour * 60 + parts.minute,
    formats: formatTimeVariants(instantMs, timeZone, hour12),
  };
}
