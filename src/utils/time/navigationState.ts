/**
 * @file Pure in-memory navigation state contract for bidirectional linking between
 * T-05 (Unix Timestamp Converter) and T-46 (World Clock & Timezone).
 * Strictly passed via react-router location.state — zero persistence (no localStorage,
 * sessionStorage, or IndexedDB writes).
 *
 * 时间类工具（T-05 ↔ T-46）纯内存路由联动状态契约与校验函数。
 */

/** 0001-01-01T00:00:00.000Z */
export const MIN_SAFE_TIME_INSTANT_MS = -62_135_596_800_000;
/** 9999-12-31T23:59:59.999Z */
export const MAX_SAFE_TIME_INSTANT_MS = 253_402_300_799_999;

export type TimeToolSourceId =
  | "unix-timestamp"
  | "world-clock"
  | "cron-parser"
  | "date-diff";

export interface TimeToolLinkState {
  /** Unix timestamp in milliseconds (finite number within JS Date & 0001–9999 safe range). */
  instantMs: number;
  /** Originating tool identifier. */
  sourceTool: TimeToolSourceId;
  /** Optional human-readable source label (e.g. city/timezone name or "UTC"). */
  sourceLabel?: string;
}

const VALID_SOURCE_TOOLS = new Set<string>([
  "unix-timestamp",
  "world-clock",
  "cron-parser",
  "date-diff",
]);

/**
 * Validate whether an unknown route location.state value conforms to TimeToolLinkState.
 * Rejects non-objects, NaN/Infinity, out-of-range instants, and unknown sourceTool values.
 */
export function isValidTimeToolLinkState(
  state: unknown,
): state is TimeToolLinkState {
  if (state === null || typeof state !== "object" || Array.isArray(state)) {
    return false;
  }

  const candidate = state as Record<string, unknown>;
  const { instantMs, sourceTool, sourceLabel } = candidate;

  if (
    typeof instantMs !== "number" ||
    !Number.isFinite(instantMs) ||
    instantMs < MIN_SAFE_TIME_INSTANT_MS ||
    instantMs > MAX_SAFE_TIME_INSTANT_MS
  ) {
    return false;
  }

  if (typeof sourceTool !== "string" || !VALID_SOURCE_TOOLS.has(sourceTool)) {
    return false;
  }

  if (
    sourceLabel !== undefined &&
    (typeof sourceLabel !== "string" || sourceLabel.length > 120)
  ) {
    return false;
  }

  return true;
}

/**
 * Build a sanitized TimeToolLinkState payload ready for react-router navigate(..., { state }).
 */
export function createTimeToolLinkState(
  instantMs: number,
  sourceTool: TimeToolSourceId,
  sourceLabel?: string,
): TimeToolLinkState {
  const normalizedMs = Math.trunc(instantMs);
  const trimmedLabel = sourceLabel?.trim();
  return {
    instantMs: normalizedMs,
    sourceTool,
    ...(trimmedLabel ? { sourceLabel: trimmedLabel.slice(0, 120) } : {}),
  };
}
