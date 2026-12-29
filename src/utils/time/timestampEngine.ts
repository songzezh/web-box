/**
 * @file Pure-function Unix timestamp <-> Date conversion engine (ALG-T-05 + merged ALG-T-48).
 * Strictly honors SDD-T05 & merged T-48 rules:
 * - Single mode: explicit direction ("timestamp-to-date" | "date-to-timestamp"),
 *   explicit unit ("seconds" | "milliseconds") — never guesses unit from digit length,
 *   explicit zone ("UTC" | "local"), rejects leading/trailing whitespace, invalid dates,
 *   leap second 60, and DST gaps; surfaces both candidate offsets for ambiguous local DST overlaps.
 * - Batch mode (merged T-48): multiline conversion with UTF-8 BOM stripping, CRLF/LF/CR splitting,
 *   per-line trimming and isolated error reporting (never treats invalid/blank lines as 0),
 *   explicit seconds/milliseconds default plus opt-in deterministic auto-unit detection
 *   (|value| >= 1e11 => milliseconds, fractional or |value| < 1e11 => seconds),
 *   A-013 candidate limits (512 KiB / 5,000 lines), and RFC 4180 CSV / JSON export.
 *
 * T-05 时间戳与日期转换纯函数引擎（已合并 T-48 批量转换能力），零外部依赖、零持久化。
 */
import {
  detectLocalTimeZone,
  formatIso8601InZone,
  formatUtcOffset,
  getTimeZoneOffsetMinutes,
  getZonedParts,
  isDstActive,
  isValidTimeZone,
  resolveWallTime,
} from "./engine.ts";
import {
  MAX_SAFE_TIME_INSTANT_MS,
  MIN_SAFE_TIME_INSTANT_MS,
} from "./navigationState.ts";
import type { WallTimeCandidate } from "./types.ts";

export type TimestampDirection = "timestamp-to-date" | "date-to-timestamp";
export type TimestampUnit = "seconds" | "milliseconds";
export type TimestampZone = "UTC" | "local";

export interface TimestampConvertInput {
  value: string;
  direction: TimestampDirection;
  unit: TimestampUnit;
  zone: TimestampZone;
  /** Optional explicit IANA timezone override for local mode (defaults to browser local). */
  localTimeZone?: string;
  /** Selected candidate instantMs when resolving a local DST overlap ambiguity. */
  ambiguityChoice?: number;
}

export type TimestampErrorReason =
  | "empty"
  | "whitespace"
  | "invalid-timestamp"
  | "too-many-decimals"
  | "milliseconds-must-be-integer"
  | "out-of-range"
  | "offset-not-allowed"
  | "invalid-datetime"
  | "invalid-timezone"
  | "dst-gap"
  | "invalid-ambiguity-choice";

export interface TimestampBreakdown {
  /** Primary formatted result per DTO-T-05-OUT */
  value: string;
  /** Exact epoch milliseconds (integer) */
  instantMs: number;
  /** Normalized exact decimal seconds string (e.g. "1700000000", "1700000000.125", "-0.5") */
  unixSeconds: string;
  /** Integer milliseconds string */
  unixMilliseconds: string;
  /** ISO-8601 in UTC with 3-digit milliseconds (YYYY-MM-DDTHH:mm:ss.sssZ) */
  isoUtc: string;
  /** ISO-8601 in local timezone with 3-digit milliseconds */
  isoLocal: string;
  /** Human-readable UTC string */
  utcReadable: string;
  /** Human-readable local string */
  localReadable: string;
  /** Resolved local IANA timezone identifier */
  localTimeZone: string;
  /** Formatted local UTC offset (e.g. "UTC+08:00") */
  localOffset: string;
  /** Whether DST is active at this instant in the local timezone */
  isLocalDst: boolean;
  warnings: string[];
}

export type TimestampConvertResult =
  | {
      status: "ok";
      data: TimestampBreakdown;
    }
  | {
      status: "ambiguous";
      localDateTime: string;
      timeZone: string;
      candidates: WallTimeCandidate[];
    }
  | {
      status: "error";
      reason: TimestampErrorReason;
    };

const pad2 = (n: number) => String(n).padStart(2, "0");
const pad3 = (n: number) => String(n).padStart(3, "0");
const pad4 = (n: number) => String(n).padStart(4, "0");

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
 * Format integer epoch milliseconds into a normalized exact decimal seconds string
 * without floating-point rounding drift.
 * Examples: 0 => "0", 1500 => "1.5", -1500 => "-1.5", -500 => "-0.5", 1700000000123 => "1700000000.123".
 */
export function formatExactSecondsFromMs(instantMs: number): string {
  const ms = Math.trunc(instantMs);
  if (ms === 0) return "0";
  const sign = ms < 0 ? "-" : "";
  const abs = Math.abs(ms);
  const whole = Math.floor(abs / 1000);
  const frac = abs % 1000;
  if (frac === 0) return `${sign}${whole}`;
  const fracStr = pad3(frac).replace(/0+$/, "");
  return `${sign}${whole}.${fracStr}`;
}

/**
 * Build a UTC Date instant cleanly even for years 0001–0099 (avoiding Date.UTC's 1900+ mapping).
 */
function buildUtcInstantMs(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  millisecond: number,
): number {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, second, millisecond);
  return date.getTime();
}

/**
 * Format an instant in UTC with 3-digit milliseconds (0001–9999 safe).
 */
export function formatUtcIsoWithMs(instantMs: number): string {
  const d = new Date(instantMs);
  return `${pad4(d.getUTCFullYear())}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}:${pad2(d.getUTCSeconds())}.${pad3(d.getUTCMilliseconds())}Z`;
}

/**
 * Format a wall-clock default string (YYYY-MM-DDTHH:mm:ss) for user-initiated "Now" action.
 */
export function formatNowWallDateTime(
  instantMs: number,
  zone: TimestampZone,
  localTimeZone?: string,
): string {
  if (zone === "UTC") {
    const d = new Date(instantMs);
    return `${pad4(d.getUTCFullYear())}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}:${pad2(d.getUTCSeconds())}`;
  }
  const tz = localTimeZone ?? detectLocalTimeZone();
  const p = getZonedParts(instantMs, tz);
  return `${pad4(p.year)}-${pad2(p.month)}-${pad2(p.day)}T${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`;
}

function buildBreakdown(
  instantMs: number,
  direction: TimestampDirection,
  unit: TimestampUnit,
  zone: TimestampZone,
  localTimeZone: string,
): TimestampBreakdown {
  const isoUtc = formatUtcIsoWithMs(instantMs);
  const isoLocal = formatIso8601InZone(instantMs, localTimeZone, true);
  const localParts = getZonedParts(instantMs, localTimeZone);
  const localOffsetMin = getTimeZoneOffsetMinutes(instantMs, localTimeZone);
  const localOffset = formatUtcOffset(localOffsetMin);

  const utcDate = new Date(instantMs);
  const utcReadable = `${pad4(utcDate.getUTCFullYear())}-${pad2(utcDate.getUTCMonth() + 1)}-${pad2(utcDate.getUTCDate())} ${pad2(utcDate.getUTCHours())}:${pad2(utcDate.getUTCMinutes())}:${pad2(utcDate.getUTCSeconds())}.${pad3(utcDate.getUTCMilliseconds())} (UTC+00:00)`;
  const localReadable = `${pad4(localParts.year)}-${pad2(localParts.month)}-${pad2(localParts.day)} ${pad2(localParts.hour)}:${pad2(localParts.minute)}:${pad2(localParts.second)}.${pad3(localParts.millisecond)} (${localOffset})`;

  const unixSeconds = formatExactSecondsFromMs(instantMs);
  const unixMilliseconds = String(Math.trunc(instantMs));

  const primaryValue =
    direction === "timestamp-to-date"
      ? zone === "UTC"
        ? isoUtc
        : isoLocal
      : unit === "seconds"
        ? unixSeconds
        : unixMilliseconds;

  return {
    value: primaryValue,
    instantMs: Math.trunc(instantMs),
    unixSeconds,
    unixMilliseconds,
    isoUtc,
    isoLocal,
    utcReadable,
    localReadable,
    localTimeZone,
    localOffset,
    isLocalDst: isDstActive(instantMs, localTimeZone),
    warnings: [],
  };
}

/**
 * Strictly parse a timestamp string into integer epoch milliseconds per SDD-T05.
 */
function parseStrictTimestampToMs(
  raw: string,
  unit: TimestampUnit,
):
  | { ok: true; instantMs: number }
  | { ok: false; reason: TimestampErrorReason } {
  if (!raw) return { ok: false, reason: "empty" };
  if (raw.trim() !== raw) return { ok: false, reason: "whitespace" };

  if (unit === "milliseconds") {
    if (/^[+-]?\d+\.\d*$/.test(raw)) {
      return { ok: false, reason: "milliseconds-must-be-integer" };
    }
    if (!/^[+-]?\d+$/.test(raw)) {
      return { ok: false, reason: "invalid-timestamp" };
    }
    try {
      const bigMs = BigInt(raw);
      if (
        bigMs < BigInt(MIN_SAFE_TIME_INSTANT_MS) ||
        bigMs > BigInt(MAX_SAFE_TIME_INSTANT_MS)
      ) {
        return { ok: false, reason: "out-of-range" };
      }
      return { ok: true, instantMs: Number(bigMs) };
    } catch {
      return { ok: false, reason: "invalid-timestamp" };
    }
  }

  // unit === "seconds": allow optional sign, digits, optional decimal with 1..3 digits
  if (/^[+-]?\d+\.\d{4,}$/.test(raw)) {
    return { ok: false, reason: "too-many-decimals" };
  }
  const match = raw.match(/^([+-]?)(\d+)(?:\.(\d{1,3}))?$/);
  if (!match) {
    return { ok: false, reason: "invalid-timestamp" };
  }

  const sign = match[1] === "-" ? -1n : 1n;
  const intPart = BigInt(match[2]);
  const fracPart = match[3] ? BigInt(match[3].padEnd(3, "0")) : 0n;
  const bigMs = sign * (intPart * 1000n + fracPart);

  if (
    bigMs < BigInt(MIN_SAFE_TIME_INSTANT_MS) ||
    bigMs > BigInt(MAX_SAFE_TIME_INSTANT_MS)
  ) {
    return { ok: false, reason: "out-of-range" };
  }

  return { ok: true, instantMs: Number(bigMs) };
}

/**
 * Strictly parse an offset-free ISO wall-clock string YYYY-MM-DDTHH:mm:ss(.sss) per SDD-T05.
 */
function parseStrictT05DateTime(raw: string):
  | {
      ok: true;
      parts: {
        year: number;
        month: number;
        day: number;
        hour: number;
        minute: number;
        second: number;
        millisecond: number;
      };
    }
  | { ok: false; reason: TimestampErrorReason } {
  if (!raw) return { ok: false, reason: "empty" };
  if (raw.trim() !== raw) return { ok: false, reason: "whitespace" };
  if (/(?:[zZ]|[+-]\d{2}:?\d{2})$/.test(raw)) {
    return { ok: false, reason: "offset-not-allowed" };
  }

  const match = raw.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?$/,
  );
  if (!match) return { ok: false, reason: "invalid-datetime" };

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const millisecond =
    match[7] !== undefined ? Number(match[7].padEnd(3, "0")) : 0;

  if (year < 1 || year > 9999) return { ok: false, reason: "out-of-range" };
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
 * Execute T-05 conversion in either direction with full SDD-T05 validation and DST handling.
 */
export function convertUnixTimestamp(
  input: TimestampConvertInput,
): TimestampConvertResult {
  const localTimeZone = input.localTimeZone ?? detectLocalTimeZone();

  if (input.direction === "timestamp-to-date") {
    const parsed = parseStrictTimestampToMs(input.value, input.unit);
    if (!parsed.ok) {
      return { status: "error", reason: parsed.reason };
    }
    return {
      status: "ok",
      data: buildBreakdown(
        parsed.instantMs,
        input.direction,
        input.unit,
        input.zone,
        localTimeZone,
      ),
    };
  }

  // direction === "date-to-timestamp"
  const parsed = parseStrictT05DateTime(input.value);
  if (!parsed.ok) {
    return { status: "error", reason: parsed.reason };
  }

  const { year, month, day, hour, minute, second, millisecond } = parsed.parts;

  if (input.zone === "UTC") {
    const instantMs = buildUtcInstantMs(
      year,
      month,
      day,
      hour,
      minute,
      second,
      millisecond,
    );
    if (
      instantMs < MIN_SAFE_TIME_INSTANT_MS ||
      instantMs > MAX_SAFE_TIME_INSTANT_MS
    ) {
      return { status: "error", reason: "out-of-range" };
    }
    return {
      status: "ok",
      data: buildBreakdown(
        instantMs,
        input.direction,
        input.unit,
        input.zone,
        localTimeZone,
      ),
    };
  }

  // zone === "local"
  const resolved = resolveWallTime(input.value, localTimeZone);
  if (resolved.status === "invalid") {
    const reasonMap: Record<typeof resolved.reason, TimestampErrorReason> = {
      empty: "empty",
      whitespace: "whitespace",
      "offset-not-allowed": "offset-not-allowed",
      "invalid-datetime": "invalid-datetime",
      "invalid-timezone": "invalid-timezone",
    };
    return { status: "error", reason: reasonMap[resolved.reason] };
  }

  if (resolved.status === "gap") {
    return { status: "error", reason: "dst-gap" };
  }

  if (resolved.status === "ambiguous") {
    if (input.ambiguityChoice !== undefined) {
      const matched = resolved.candidates.find(
        (c) => c.instantMs === input.ambiguityChoice,
      );
      if (!matched) {
        return { status: "error", reason: "invalid-ambiguity-choice" };
      }
      return {
        status: "ok",
        data: buildBreakdown(
          matched.instantMs,
          input.direction,
          input.unit,
          input.zone,
          localTimeZone,
        ),
      };
    }
    return {
      status: "ambiguous",
      localDateTime: input.value,
      timeZone: localTimeZone,
      candidates: resolved.candidates,
    };
  }

  return {
    status: "ok",
    data: buildBreakdown(
      resolved.instantMs,
      input.direction,
      input.unit,
      input.zone,
      localTimeZone,
    ),
  };
}

// ============================================================================
// Merged T-48 Batch Timestamp Conversion Engine (ALG-T-48)
// ============================================================================

/** Candidate A-013 max UTF-8 byte size for batch input (512 KiB). */
export const MAX_BATCH_TIMESTAMP_BYTES = 512 * 1024;
/** Candidate A-013 max line count for batch input (5,000 lines). */
export const MAX_BATCH_TIMESTAMP_LINES = 5_000;
/**
 * Explicit deterministic threshold for opt-in "auto" unit detection:
 * - Any valid decimal number with a fractional part -> "seconds"
 * - Integer with |value| >= 10^11 (12+ significant digits, >= 1973-03-03 in ms) -> "milliseconds"
 * - Integer with |value| < 10^11 (1-11 digits, e.g. 0, -1, 1700000000) -> "seconds"
 */
export const AUTO_UNIT_MS_THRESHOLD = 100_000_000_000n;

export const TIMESTAMP_BATCH_CANDIDATE_LIMITS = {
  maxBytes: MAX_BATCH_TIMESTAMP_BYTES,
  maxLines: MAX_BATCH_TIMESTAMP_LINES,
  autoUnitMsThreshold: "100000000000",
} as const;

export type BatchTimestampUnit = TimestampUnit | "auto";
export type BatchTimestampRowStatus = "ok" | "error" | "ambiguous" | "empty";
export type BatchTimestampWarning = "bom-stripped";
export type BatchTimestampFailureReason =
  | "empty"
  | "input-too-large"
  | "too-many-lines"
  | "unpaired-surrogate"
  | "invalid-timezone";

export interface BatchTimestampOptions {
  direction: TimestampDirection;
  unit: BatchTimestampUnit;
  zone: TimestampZone;
  localTimeZone?: string;
  maxLines?: number;
}

export interface BatchTimestampRow {
  /** 1-based line number in the input text. */
  line: number;
  /** Trimmed line content (empty string for blank lines). */
  input: string;
  status: BatchTimestampRowStatus;
  /** Resolved unit used for this row (especially informative in "auto" mode). */
  detectedUnit?: TimestampUnit;
  /** Primary formatted output string when status === "ok". */
  output?: string;
  /** Full multi-format breakdown when status === "ok". */
  breakdown?: TimestampBreakdown;
  /** Safe error reason code when status === "error". */
  errorReason?: TimestampErrorReason;
  /** DST overlap candidates when status === "ambiguous". */
  candidates?: WallTimeCandidate[];
}

export interface BatchTimestampSuccess {
  status: "ok";
  direction: TimestampDirection;
  unit: BatchTimestampUnit;
  zone: TimestampZone;
  localTimeZone: string;
  rows: BatchTimestampRow[];
  totalLines: number;
  okCount: number;
  errorCount: number;
  ambiguousCount: number;
  emptyCount: number;
  warnings: BatchTimestampWarning[];
}

export interface BatchTimestampFailure {
  status: "error";
  reason: BatchTimestampFailureReason;
  limit?: number;
  actual?: number;
}

export type BatchTimestampResult = BatchTimestampSuccess | BatchTimestampFailure;

function hasUnpairedSurrogate(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      if (i + 1 >= text.length) return true;
      const next = text.charCodeAt(i + 1);
      if (next < 0xdc00 || next > 0xdfff) return true;
      i++;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return true;
    }
  }
  return false;
}

function getUtf8ByteLength(text: string): number {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(text).byteLength;
  }
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code < 0x80) {
      bytes += 1;
    } else if (code < 0x800) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      bytes += 4;
      i++;
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

/**
 * Deterministic unit detection for opt-in "auto" batch mode.
 * Returns null if the token is not a syntactically valid signed decimal/integer.
 */
export function detectBatchTimestampUnit(trimmed: string): TimestampUnit | null {
  if (/^[+-]?\d+\.\d+$/.test(trimmed)) {
    return "seconds";
  }
  if (/^[+-]?\d+$/.test(trimmed)) {
    try {
      const magnitude = BigInt(trimmed);
      const absVal = magnitude < 0n ? -magnitude : magnitude;
      return absVal >= AUTO_UNIT_MS_THRESHOLD ? "milliseconds" : "seconds";
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Execute batch multiline timestamp <-> date conversion (merged T-48 capability).
 * Validates global A-013 limits before starting the row loop; reports errors per line
 * without ever treating invalid or blank lines as 0.
 */
export function convertUnixTimestampBatch(
  source: string,
  options: BatchTimestampOptions,
): BatchTimestampResult {
  if (hasUnpairedSurrogate(source)) {
    return { status: "error", reason: "unpaired-surrogate" };
  }

  const byteLength = getUtf8ByteLength(source);
  if (byteLength > MAX_BATCH_TIMESTAMP_BYTES) {
    return {
      status: "error",
      reason: "input-too-large",
      limit: MAX_BATCH_TIMESTAMP_BYTES,
      actual: byteLength,
    };
  }

  const warnings: BatchTimestampWarning[] = [];
  let normalized = source;
  if (normalized.startsWith("\uFEFF")) {
    normalized = normalized.slice(1);
    warnings.push("bom-stripped");
  }

  if (normalized.length === 0) {
    return { status: "error", reason: "empty" };
  }

  const rawLines = normalized.split(/\r\n|\r|\n/);
  const effectiveMaxLines =
    options.maxLines !== undefined &&
    Number.isInteger(options.maxLines) &&
    options.maxLines >= 1 &&
    options.maxLines <= MAX_BATCH_TIMESTAMP_LINES
      ? options.maxLines
      : MAX_BATCH_TIMESTAMP_LINES;

  if (rawLines.length > effectiveMaxLines) {
    return {
      status: "error",
      reason: "too-many-lines",
      limit: effectiveMaxLines,
      actual: rawLines.length,
    };
  }

  const localTimeZone = options.localTimeZone ?? detectLocalTimeZone();
  if (options.zone === "local" && !isValidTimeZone(localTimeZone)) {
    return { status: "error", reason: "invalid-timezone" };
  }

  const rows: BatchTimestampRow[] = [];
  let okCount = 0;
  let errorCount = 0;
  let ambiguousCount = 0;
  let emptyCount = 0;

  for (let i = 0; i < rawLines.length; i++) {
    const lineNum = i + 1;
    const trimmed = rawLines[i].trim();

    if (trimmed === "") {
      emptyCount++;
      rows.push({
        line: lineNum,
        input: "",
        status: "empty",
      });
      continue;
    }

    let resolvedUnit: TimestampUnit;
    if (options.direction === "timestamp-to-date") {
      if (options.unit === "auto") {
        const detected = detectBatchTimestampUnit(trimmed);
        if (detected === null) {
          errorCount++;
          rows.push({
            line: lineNum,
            input: trimmed,
            status: "error",
            errorReason: "invalid-timestamp",
          });
          continue;
        }
        resolvedUnit = detected;
      } else {
        resolvedUnit = options.unit;
      }
    } else {
      resolvedUnit = options.unit === "milliseconds" ? "milliseconds" : "seconds";
    }

    const res = convertUnixTimestamp({
      value: trimmed,
      direction: options.direction,
      unit: resolvedUnit,
      zone: options.zone,
      localTimeZone,
    });

    if (res.status === "ok") {
      okCount++;
      rows.push({
        line: lineNum,
        input: trimmed,
        status: "ok",
        detectedUnit: resolvedUnit,
        output: res.data.value,
        breakdown: res.data,
      });
    } else if (res.status === "ambiguous") {
      ambiguousCount++;
      rows.push({
        line: lineNum,
        input: trimmed,
        status: "ambiguous",
        detectedUnit: resolvedUnit,
        candidates: res.candidates,
      });
    } else {
      errorCount++;
      rows.push({
        line: lineNum,
        input: trimmed,
        status: "error",
        detectedUnit: resolvedUnit,
        errorReason: res.reason,
      });
    }
  }

  return {
    status: "ok",
    direction: options.direction,
    unit: options.unit,
    zone: options.zone,
    localTimeZone,
    rows,
    totalLines: rawLines.length,
    okCount,
    errorCount,
    ambiguousCount,
    emptyCount,
    warnings,
  };
}

function escapeCsvCell(value: string): string {
  if (
    value.includes(",") ||
    value.includes('"') ||
    value.includes("\n") ||
    value.includes("\r")
  ) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

/**
 * Serialize batch timestamp conversion results to RFC 4180 CSV (no BOM, LF line endings).
 */
export function serializeBatchTimestampCsv(
  result: BatchTimestampSuccess,
): string {
  const header = [
    "line",
    "input",
    "status",
    "unit",
    "output",
    "iso_utc",
    "iso_local",
    "unix_seconds",
    "unix_milliseconds",
    "error_reason",
  ].join(",");

  const lines = [header];
  for (const row of result.rows) {
    lines.push(
      [
        String(row.line),
        escapeCsvCell(row.input),
        row.status,
        row.detectedUnit ?? "",
        escapeCsvCell(row.output ?? ""),
        escapeCsvCell(row.breakdown?.isoUtc ?? ""),
        escapeCsvCell(row.breakdown?.isoLocal ?? ""),
        escapeCsvCell(row.breakdown?.unixSeconds ?? ""),
        escapeCsvCell(row.breakdown?.unixMilliseconds ?? ""),
        escapeCsvCell(
          row.errorReason ??
            (row.status === "ambiguous" ? "dst-ambiguous" : ""),
        ),
      ].join(","),
    );
  }
  return lines.join("\n");
}

/**
 * Serialize batch timestamp conversion results to formatted JSON.
 */
export function serializeBatchTimestampJson(
  result: BatchTimestampSuccess,
): string {
  return JSON.stringify(
    {
      direction: result.direction,
      unit: result.unit,
      zone: result.zone,
      localTimeZone: result.localTimeZone,
      summary: {
        totalLines: result.totalLines,
        okCount: result.okCount,
        errorCount: result.errorCount,
        ambiguousCount: result.ambiguousCount,
        emptyCount: result.emptyCount,
      },
      warnings: result.warnings,
      rows: result.rows.map((row) => ({
        line: row.line,
        input: row.input,
        status: row.status,
        ...(row.detectedUnit ? { unit: row.detectedUnit } : {}),
        ...(row.output !== undefined ? { output: row.output } : {}),
        ...(row.breakdown
          ? {
              isoUtc: row.breakdown.isoUtc,
              isoLocal: row.breakdown.isoLocal,
              unixSeconds: row.breakdown.unixSeconds,
              unixMilliseconds: row.breakdown.unixMilliseconds,
            }
          : {}),
        ...(row.errorReason ? { errorReason: row.errorReason } : {}),
        ...(row.candidates
          ? {
              ambiguousOffsets: row.candidates.map((c) => ({
                offset: c.formattedOffset,
                instantMs: c.instantMs,
                isDst: c.isDst,
              })),
            }
          : {}),
      })),
    },
    null,
    2,
  );
}
