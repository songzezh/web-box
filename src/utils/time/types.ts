/**
 * @file Shared pure-function time & timezone domain types reusable across time-schedule tools.
 *
 * 时间与时区公共纯函数引擎类型定义，供世界时钟（T-46）及后续时间戳工具（T-05）复用。
 */

export interface WallDateTimeParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  millisecond: number;
  /** 0 = Sunday .. 6 = Saturday */
  weekday: number;
}

export type DayPeriod = "working" | "morning" | "evening" | "night";

export interface WallTimeCandidate {
  instantMs: number;
  offsetMinutes: number;
  formattedOffset: string;
  isoOffset: string;
  shortName: string;
  isDst: boolean;
  isoString: string;
}

export type ResolveWallTimeResult =
  | {
      status: "ok";
      timeZone: string;
      localDateTime: string;
      instantMs: number;
      offsetMinutes: number;
      formattedOffset: string;
      isoOffset: string;
      shortName: string;
      isDst: boolean;
      isoString: string;
    }
  | {
      status: "gap";
      timeZone: string;
      localDateTime: string;
    }
  | {
      status: "ambiguous";
      timeZone: string;
      localDateTime: string;
      candidates: WallTimeCandidate[];
    }
  | {
      status: "invalid";
      reason:
        | "empty"
        | "whitespace"
        | "offset-not-allowed"
        | "invalid-datetime"
        | "invalid-timezone";
      timeZone: string;
      localDateTime: string;
    };

export interface SerializedTimeFormats {
  localReadable: string;
  iso8601: string;
  unixSeconds: string;
  unixMilliseconds: string;
}

export interface CityClockSnapshot {
  timeZone: string;
  instantMs: number;
  parts: WallDateTimeParts;
  offsetMinutes: number;
  formattedOffset: string;
  isoOffset: string;
  shortName: string;
  isDst: boolean;
  dayPeriod: DayPeriod;
  dayDelta: number;
  relativeDiffMinutes: number;
  relativeDiffLabel: string;
  formattedTime: string;
  formattedPeriod?: string;
  formattedDate: string;
  dateKey: string;
  minutesSinceMidnight: number;
  formats: SerializedTimeFormats;
}
