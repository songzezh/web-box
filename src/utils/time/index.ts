/**
 * @file Barrel export for the shared pure-function time & timezone engine.
 *
 * 时间与时区公共纯函数引擎统一导出。
 */
export type {
  CityClockSnapshot,
  DayPeriod,
  ResolveWallTimeResult,
  SerializedTimeFormats,
  WallDateTimeParts,
  WallTimeCandidate,
} from "./types.ts";

export {
  detectLocalTimeZone,
  formatIso8601InZone,
  formatIsoOffset,
  formatRelativeDiff,
  formatTimeVariants,
  formatUtcOffset,
  getCalendarDayDelta,
  getCityClockSnapshot,
  getDayPeriod,
  getTimeZoneLongName,
  getTimeZoneOffsetMinutes,
  getTimeZoneShortName,
  getZonedParts,
  isDstActive,
  isValidTimeZone,
  parseWallDateTime,
  resolveWallTime,
} from "./engine.ts";

export type {
  TimeToolLinkState,
  TimeToolSourceId,
} from "./navigationState.ts";

export {
  MAX_SAFE_TIME_INSTANT_MS,
  MIN_SAFE_TIME_INSTANT_MS,
  createTimeToolLinkState,
  isValidTimeToolLinkState,
} from "./navigationState.ts";

export type {
  TimestampBreakdown,
  TimestampConvertInput,
  TimestampConvertResult,
  TimestampDirection,
  TimestampErrorReason,
  TimestampUnit,
  TimestampZone,
} from "./timestampEngine.ts";

export {
  convertUnixTimestamp,
  formatExactSecondsFromMs,
  formatNowWallDateTime,
  formatUtcIsoWithMs,
} from "./timestampEngine.ts";
