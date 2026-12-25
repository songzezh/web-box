/**
 * @file Unit tests for the pure-function time/timezone engine (src/utils/time/)
 * and static global city catalog (src/data/worldClock/cities.ts).
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  formatIso8601InZone,
  formatRelativeDiff,
  formatTimeVariants,
  formatUtcOffset,
  getCityClockSnapshot,
  getDayPeriod,
  getTimeZoneLongName,
  getTimeZoneOffsetMinutes,
  isDstActive,
  isValidTimeZone,
  resolveWallTime,
} from "../src/utils/time/index.ts";
import {
  DEFAULT_BOARD_CITY_IDS,
  WORLD_CLOCK_CITIES,
  searchWorldClockCities,
} from "../src/data/worldClock/cities.ts";

test("validates IANA timezones and computes exact half-hour & 45-minute UTC offsets", () => {
  assert.equal(isValidTimeZone("Etc/UTC"), true);
  assert.equal(isValidTimeZone("Asia/Kolkata"), true);
  assert.equal(isValidTimeZone("Asia/Kathmandu"), true);
  assert.equal(isValidTimeZone("America/New_York"), true);
  assert.equal(isValidTimeZone("Invalid/Zone"), false);
  assert.equal(isValidTimeZone(" Asia/Shanghai "), false);
  assert.equal(isValidTimeZone(""), false);

  const sampleInstant = Date.UTC(2026, 0, 15, 12, 0, 0); // 2026-01-15T12:00:00Z
  assert.equal(getTimeZoneOffsetMinutes(sampleInstant, "Etc/UTC"), 0);
  assert.equal(formatUtcOffset(0), "UTC+00:00");

  // Half-hour zone: India (+05:30 = 330 min)
  const kolkataOffset = getTimeZoneOffsetMinutes(sampleInstant, "Asia/Kolkata");
  assert.equal(kolkataOffset, 330);
  assert.equal(formatUtcOffset(kolkataOffset), "UTC+05:30");

  // Quarter-hour zone: Nepal (+05:45 = 345 min)
  const kathmanduOffset = getTimeZoneOffsetMinutes(
    sampleInstant,
    "Asia/Kathmandu",
  );
  assert.equal(kathmanduOffset, 345);
  assert.equal(formatUtcOffset(kathmanduOffset), "UTC+05:45");
});

test("detects DST accurately across Northern, Southern, and non-DST timezones", () => {
  const winterUtc = Date.UTC(2026, 0, 15, 12, 0, 0); // Jan 15
  const summerUtc = Date.UTC(2026, 6, 15, 12, 0, 0); // Jul 15

  // Northern hemisphere DST (New York, London)
  assert.equal(isDstActive(winterUtc, "America/New_York"), false);
  assert.equal(isDstActive(summerUtc, "America/New_York"), true);
  assert.equal(isDstActive(winterUtc, "Europe/London"), false);
  assert.equal(isDstActive(summerUtc, "Europe/London"), true);

  // Southern hemisphere DST (Sydney: Jan is AEDT +11 DST, Jul is AEST +10 Standard)
  assert.equal(isDstActive(winterUtc, "Australia/Sydney"), true);
  assert.equal(isDstActive(summerUtc, "Australia/Sydney"), false);

  // Non-DST zones
  assert.equal(isDstActive(winterUtc, "Asia/Shanghai"), false);
  assert.equal(isDstActive(summerUtc, "Asia/Shanghai"), false);
  assert.equal(isDstActive(summerUtc, "Asia/Tokyo"), false);
  assert.equal(isDstActive(summerUtc, "Etc/UTC"), false);
});

test("resolveWallTime rejects DST Gap (spring-forward non-existent time)", () => {
  // In America/New_York, clocks spring forward on 2026-03-08 from 02:00 EST -> 03:00 EDT
  const gapResult = resolveWallTime("2026-03-08T02:30:00", "America/New_York");
  assert.equal(gapResult.status, "gap");
  assert.equal(gapResult.timeZone, "America/New_York");
  assert.equal(gapResult.localDateTime, "2026-03-08T02:30:00");
});

test("resolveWallTime returns both sorted candidate offsets for DST Overlap (fall-back ambiguous time)", () => {
  // In America/New_York, clocks fall back on 2026-11-01 at 02:00 EDT -> 01:00 EST
  const overlapResult = resolveWallTime(
    "2026-11-01T01:30:00",
    "America/New_York",
  );
  assert.equal(overlapResult.status, "ambiguous");
  if (overlapResult.status === "ambiguous") {
    assert.equal(overlapResult.candidates.length, 2);
    // Earlier instant: EDT (UTC-04:00, -240 min, isDst = true)
    assert.equal(overlapResult.candidates[0].offsetMinutes, -240);
    assert.equal(overlapResult.candidates[0].formattedOffset, "UTC-04:00");
    assert.equal(overlapResult.candidates[0].isDst, true);
    assert.equal(
      overlapResult.candidates[0].instantMs,
      Date.UTC(2026, 10, 1, 5, 30, 0),
    );
    // Later instant: EST (UTC-05:00, -300 min, isDst = false)
    assert.equal(overlapResult.candidates[1].offsetMinutes, -300);
    assert.equal(overlapResult.candidates[1].formattedOffset, "UTC-05:00");
    assert.equal(overlapResult.candidates[1].isDst, false);
    assert.equal(
      overlapResult.candidates[1].instantMs,
      Date.UTC(2026, 10, 1, 6, 30, 0),
    );
  }
});

test("resolveWallTime handles normal conversion and rejects invalid inputs per T-46 rules", () => {
  const utcOk = resolveWallTime("2026-01-01T12:00:00", "Etc/UTC");
  assert.equal(utcOk.status, "ok");
  if (utcOk.status === "ok") {
    assert.equal(utcOk.instantMs, Date.UTC(2026, 0, 1, 12, 0, 0));
    assert.equal(utcOk.isoString, "2026-01-01T12:00:00Z");
  }

  // Rejects empty, whitespace, explicit Z/offset, invalid calendar date, leap second 60, unknown timezone
  assert.deepEqual(
    resolveWallTime("", "Etc/UTC"),
    { status: "invalid", reason: "empty", timeZone: "Etc/UTC", localDateTime: "" },
  );
  assert.equal(
    resolveWallTime(" 2026-01-01T12:00:00", "Etc/UTC").status,
    "invalid",
  );
  const offsetErr = resolveWallTime("2026-01-01T12:00:00Z", "Etc/UTC");
  assert.equal(offsetErr.status, "invalid");
  if (offsetErr.status === "invalid") {
    assert.equal(offsetErr.reason, "offset-not-allowed");
  }
  assert.equal(
    resolveWallTime("2026-02-29T12:00:00", "Etc/UTC").status,
    "invalid",
  );
  assert.equal(
    resolveWallTime("2026-01-01T12:00:60", "Etc/UTC").status,
    "invalid",
  );
  const badTz = resolveWallTime("2026-01-01T12:00:00", "Mars/Olympus");
  assert.equal(badTz.status, "invalid");
  if (badTz.status === "invalid") {
    assert.equal(badTz.reason, "invalid-timezone");
  }
});

test("computes cross-day delta, relative diff, day periods, and copy formats accurately", () => {
  // 2026-01-15T22:00:00Z => London is 22:00 (Jan 15), Tokyo is 07:00 (Jan 16, +1d), LA is 14:00 (Jan 15, 0d)
  const instantMs = Date.UTC(2026, 0, 15, 22, 0, 0);

  const tokyoVsLondon = getCityClockSnapshot(
    instantMs,
    "Asia/Tokyo",
    "Europe/London",
    "en",
    false,
  );
  assert.equal(tokyoVsLondon.dayDelta, 1);
  assert.equal(tokyoVsLondon.relativeDiffLabel, "+9h");
  assert.equal(tokyoVsLondon.dayPeriod, "morning");
  assert.equal(tokyoVsLondon.formattedTime, "07:00:00");

  // 2026-01-15T01:00:00Z => Tokyo is 10:00 (Jan 15), New York is 20:00 (Jan 14, -1d)
  const earlyInstant = Date.UTC(2026, 0, 15, 1, 0, 0);
  const nyVsTokyo = getCityClockSnapshot(
    earlyInstant,
    "America/New_York",
    "Asia/Tokyo",
    "en",
    false,
  );
  assert.equal(nyVsTokyo.dayDelta, -1);
  assert.equal(nyVsTokyo.relativeDiffLabel, "-14h");
  assert.equal(nyVsTokyo.dayPeriod, "evening");

  // Day period classification
  assert.equal(getDayPeriod(9), "working");
  assert.equal(getDayPeriod(17), "working");
  assert.equal(getDayPeriod(6), "morning");
  assert.equal(getDayPeriod(19), "evening");
  assert.equal(getDayPeriod(23), "night");
  assert.equal(getDayPeriod(2), "night");

  // Relative diff formatting for half & quarter hour zones
  assert.equal(formatRelativeDiff(0), "0h");
  assert.equal(formatRelativeDiff(330), "+5.5h");
  assert.equal(formatRelativeDiff(-330), "-5.5h");
  assert.equal(formatRelativeDiff(345), "+5h 45m");

  // Multi-format serialization
  const variants = formatTimeVariants(instantMs, "Asia/Kolkata", false);
  assert.equal(variants.iso8601, "2026-01-16T03:30:00+05:30");
  assert.equal(variants.unixSeconds, String(Math.floor(instantMs / 1000)));
  assert.equal(variants.unixMilliseconds, String(instantMs));
  assert.equal(formatIso8601InZone(instantMs, "Etc/UTC"), "2026-01-15T22:00:00Z");
});

test("static global city catalog covers all 5 regions, default board, and bilingual keyword search", () => {
  assert.ok(WORLD_CLOCK_CITIES.length >= 25);
  assert.ok(DEFAULT_BOARD_CITY_IDS.length >= 6);
  for (const city of WORLD_CLOCK_CITIES) {
    assert.equal(
      isValidTimeZone(city.timeZone),
      true,
      `Expected valid IANA zone for ${city.id}: ${city.timeZone}`,
    );
    assert.ok(city.zoneName.length > 0 && city.zoneNameEn.length > 0);
    assert.ok(city.majorCities.length > 0 && city.majorCitiesEn.length > 0);
  }
  assert.ok(
    getTimeZoneLongName(Date.UTC(2026, 0, 15, 12), "Etc/UTC", "zh-CN").includes(
      "协调世界时",
    ),
  );
  assert.ok(searchWorldClockCities("中国标准时间").some((c) => c.id === "beijing"));
  assert.ok(searchWorldClockCities("Pacific Time").some((c) => c.id === "san-francisco"));
  assert.ok(searchWorldClockCities("法兰克福").some((c) => c.id === "berlin"));
  assert.ok(searchWorldClockCities("硅谷").some((c) => c.id === "san-francisco"));
  assert.ok(searchWorldClockCities("PST").some((c) => c.id === "san-francisco"));
  assert.ok(searchWorldClockCities("+05:30").some((c) => c.id === "mumbai"));
  assert.ok(searchWorldClockCities("Kathmandu").some((c) => c.id === "kathmandu"));
});
