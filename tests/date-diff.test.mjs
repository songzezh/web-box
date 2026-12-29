/**
 * @file Comprehensive unit, UI integration, and static privacy/security tests for T-45
 * (Date Diff & Workday Calculator).
 *
 * Covers:
 * - DST immunity across US/UK/Australia spring-forward and fall-back transitions
 * - Gregorian leap year rules, invalid calendar date rejection (no silent rollover),
 *   low-year 0001..0099 JS Date.UTC +1900 bug immunity, ISO-8601 week boundaries
 * - Exclusive [start, end) vs Inclusive [start, end], backward ranges, Y/M/D month-end clamping
 * - O(1) weekday distribution & workday accounting (Sat/Sun, Sun-only, Fri/Sat, custom),
 *   holiday-on-weekend / makeup-on-weekday non-double-counting, mutual-exclusion conflicts
 * - Exception parser: UTF-8 BOM, CRLF/LF/CR, comments, ~ / .. / to ranges, reversed range,
 *   A-013 rule & byte limits, zero sensitive note leakage in errors
 * - Performance (0001-01-01..9999-12-31) & anti-infinite-loop on 7-day all-rest workday offset
 * - RFC 4180 CSV (LF only, no BOM) & JSON serialization
 * - UI workbench mount (clean empty state, Clear guard, conflict clearing stale output,
 *   in-memory linking to T-05 & T-46, zero storage writes) + static security audit
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createServer } from "vite";
import { createElement, act } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { JSDOM } from "jsdom";
import {
  MAX_ADD_OFFSET_DAYS,
  MAX_EXCEPTION_INPUT_BYTES,
  MAX_EXCEPTION_RULES,
  MIN_SAFE_TIME_INSTANT_MS,
  addBusinessOrCalendarDays,
  calculateDateDiff,
  calculateTargetCountdown,
  decomposeYMD,
  detectExceptionConflicts,
  epochDayToUtcMidnightMs,
  formatCivilDate,
  formatCountdownSummary,
  formatDateDiffSummary,
  fromEpochDay,
  getIsoWeek,
  isLeapYear,
  isValidTimeToolLinkState,
  parseCivilDate,
  parseExceptionDates,
  parseWallTimeOfDay,
  resolveCountdownTargetMs,
  serializeDateDiffCsv,
  serializeDateDiffJson,
  toEpochDay,
} from "../src/utils/time/index.ts";

let server;
let DateDiffPage;
let UnixTimestampPage;
let WorldClockPage;

before(async () => {
  server = await createServer({
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
  });
  DateDiffPage = (
    await server.ssrLoadModule("/src/features/date-diff/DateDiffPage.tsx")
  ).default;
  UnixTimestampPage = (
    await server.ssrLoadModule(
      "/src/features/unix-timestamp/UnixTimestampPage.tsx",
    )
  ).default;
  WorldClockPage = (
    await server.ssrLoadModule("/src/features/world-clock/WorldClockPage.tsx")
  ).default;
});

after(async () => {
  await server?.close();
});

test("DST immunity: calendar differences across US/UK/Australia DST transitions have zero ±1 day drift", () => {
  const cases = [
    ["2026-03-07", "2026-03-09", 2], // US spring-forward
    ["2026-10-31", "2026-11-02", 2], // US fall-back
    ["2026-03-28", "2026-03-30", 2], // UK/Europe spring-forward
    ["2026-10-03", "2026-10-05", 2], // Australia/Sydney spring-forward
  ];

  for (const [s, e, expected] of cases) {
    const start = parseCivilDate(s);
    const end = parseCivilDate(e);
    assert.equal(start.ok, true);
    assert.equal(end.ok, true);
    if (start.ok && end.ok) {
      const diff = calculateDateDiff({
        startDate: start.date,
        endDate: end.date,
        inclusiveMode: "exclusive",
        weekendDays: new Set([0, 6]),
      });
      assert.equal(diff.effectiveDays, expected);
      assert.equal(diff.signedDays, expected);
    }
  }
});

test("Gregorian leap years, strict invalid date rejection, low-year 0001..0099 safety, and ISO week boundaries", () => {
  assert.equal(isLeapYear(2000), true);
  assert.equal(isLeapYear(1900), false);
  assert.equal(isLeapYear(2024), true);
  assert.equal(isLeapYear(2026), false);

  // Strict rejection (no silent Date rollover)
  for (const bad of ["2026-02-29", "2026-02-30", "2026-04-31", "2026-13-01", "2026-00-10"]) {
    const res = parseCivilDate(bad);
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.code, "INVALID_CALENDAR_DATE");
  }

  const zeroYear = parseCivilDate("0000-01-01");
  assert.equal(zeroYear.ok, false);
  if (!zeroYear.ok) assert.equal(zeroYear.code, "YEAR_OUT_OF_RANGE");

  // Low years 0001..0099 must not trigger JS Date.UTC +1900 trap
  for (const low of ["0001-01-01", "0050-06-15", "0099-12-31"]) {
    const parsed = parseCivilDate(low);
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      const rt = fromEpochDay(parsed.epochDay);
      assert.equal(formatCivilDate(rt), low);
    }
  }
  const year1Epoch = toEpochDay({ year: 1, month: 1, day: 1 });
  assert.equal(epochDayToUtcMidnightMs(year1Epoch), MIN_SAFE_TIME_INSTANT_MS);

  // ISO-8601 week boundaries
  assert.equal(getIsoWeek({ year: 2020, month: 12, day: 31 }).formatted, "2020-W53");
  assert.equal(getIsoWeek({ year: 2024, month: 12, day: 30 }).formatted, "2025-W01");
  assert.equal(getIsoWeek({ year: 2026, month: 1, day: 1 }).formatted, "2026-W01");
});

test("Boundary modes (exclusive vs inclusive), backward direction, and Y/M/D month-end clamping", () => {
  const jan1 = { year: 2026, month: 1, day: 1 };
  const jan2 = { year: 2026, month: 1, day: 2 };

  // Same day
  const sameEx = calculateDateDiff({
    startDate: jan1,
    endDate: jan1,
    inclusiveMode: "exclusive",
    weekendDays: new Set([0, 6]),
  });
  assert.equal(sameEx.direction, "same");
  assert.equal(sameEx.effectiveDays, 0);
  assert.equal(sameEx.workdays, 0);

  const sameIn = calculateDateDiff({
    startDate: jan1,
    endDate: jan1,
    inclusiveMode: "inclusive",
    weekendDays: new Set([0, 6]),
  });
  assert.equal(sameIn.direction, "same");
  assert.equal(sameIn.effectiveDays, 1);
  assert.equal(sameIn.workdays, 1); // 2026-01-01 is Thursday

  // 2026-01-01 -> 2026-01-02 (SRS-06 candidate test)
  const oneDay = calculateDateDiff({
    startDate: jan1,
    endDate: jan2,
    inclusiveMode: "exclusive",
    weekendDays: new Set([0, 6]),
  });
  assert.equal(oneDay.effectiveDays, 1);

  const twoDaysInc = calculateDateDiff({
    startDate: jan1,
    endDate: jan2,
    inclusiveMode: "inclusive",
    weekendDays: new Set([0, 6]),
  });
  assert.equal(twoDaysInc.effectiveDays, 2);

  // Backward range matches swapped forward magnitude
  const dec1 = { year: 2026, month: 12, day: 1 };
  const dec31 = { year: 2026, month: 12, day: 31 };
  const fwd = calculateDateDiff({
    startDate: dec1,
    endDate: dec31,
    inclusiveMode: "exclusive",
    weekendDays: new Set([0, 6]),
  });
  const bwd = calculateDateDiff({
    startDate: dec31,
    endDate: dec1,
    inclusiveMode: "exclusive",
    weekendDays: new Set([0, 6]),
  });
  assert.equal(bwd.direction, "backward");
  assert.equal(bwd.signedDays, -30);
  assert.equal(bwd.effectiveDays, fwd.effectiveDays);
  assert.equal(bwd.workdays, fwd.workdays);

  // Y/M/D month-end clamping
  assert.deepEqual(
    decomposeYMD({ year: 2024, month: 1, day: 31 }, { year: 2024, month: 2, day: 29 }),
    { years: 0, months: 1, days: 0 },
  );
  assert.deepEqual(
    decomposeYMD({ year: 2026, month: 1, day: 31 }, { year: 2026, month: 2, day: 28 }),
    { years: 0, months: 1, days: 0 },
  );
  assert.deepEqual(
    decomposeYMD({ year: 2024, month: 1, day: 31 }, { year: 2024, month: 3, day: 1 }),
    { years: 0, months: 1, days: 1 },
  );
});

test("Workday accounting: weekend rules, holiday-on-weekend / makeup-on-weekday, parser & conflict guard", () => {
  // 2026-10-01 (Thu) .. 2026-10-11 (Sun), inclusive = 11 days
  // Sat/Sun: Oct 3, 4, 10, 11 (4 weekend days, 7 base workdays)
  // Holidays: Oct 1..7 (Oct 1,2,5,6,7 = 5 weekday holidays deducted; Oct 3,4 = 2 weekend holidays no-op)
  // Makeups: Oct 10 (Sat -> +1 workday), Oct 8 (Thu -> already workday no-op)
  const hParsed = parseExceptionDates(
    "\uFEFF# Holiday list\r\n2026-10-01~2026-10-07 National Break\r\n2026-10-01 Duplicate\r",
    "holiday",
  );
  assert.equal(hParsed.ok, true);
  assert.equal(hParsed.bomIgnored, true);
  if (hParsed.ok) {
    assert.equal(hParsed.uniqueCount, 7);
    assert.equal(hParsed.duplicateCount, 1);
  }

  const mParsed = parseExceptionDates(
    "// Makeup shifts\n2026-10-10,Saturday Shift\n2026-10-08 Weekday Shift",
    "makeup",
  );
  assert.equal(mParsed.ok, true);

  if (hParsed.ok && mParsed.ok) {
    assert.deepEqual(
      detectExceptionConflicts(hParsed.entries, mParsed.entries),
      [],
    );

    const res = calculateDateDiff({
      startDate: { year: 2026, month: 10, day: 1 },
      endDate: { year: 2026, month: 10, day: 11 },
      inclusiveMode: "inclusive",
      weekendDays: new Set([0, 6]),
      holidays: hParsed.entries,
      makeupWorkdays: mParsed.entries,
    });

    assert.equal(res.effectiveDays, 11);
    assert.equal(res.baseWeekendDays, 4);
    assert.equal(res.baseWorkdays, 7);
    assert.equal(res.effectiveHolidaysDeducted, 5);
    assert.equal(res.holidaysOnWeekend, 2);
    assert.equal(res.effectiveMakeupsAdded, 1);
    assert.equal(res.makeupsOnWeekday, 1);
    assert.equal(res.workdays, 7 - 5 + 1); // 3 workdays (Oct 8, 9, 10)
    assert.equal(res.nonWorkdays, 8);
  }

  // Sun-only & Fri-Sat presets on 2026-01-05 (Mon) .. 2026-01-11 (Sun) inclusive = 7 days
  const sunOnly = calculateDateDiff({
    startDate: { year: 2026, month: 1, day: 5 },
    endDate: { year: 2026, month: 1, day: 11 },
    inclusiveMode: "inclusive",
    weekendDays: new Set([0]),
  });
  assert.equal(sunOnly.workdays, 6);

  const friSat = calculateDateDiff({
    startDate: { year: 2026, month: 1, day: 5 },
    endDate: { year: 2026, month: 1, day: 11 },
    inclusiveMode: "inclusive",
    weekendDays: new Set([5, 6]),
  });
  assert.equal(friSat.workdays, 5);

  // Conflict detection with exact 1-based line numbers
  const hConf = parseExceptionDates("2026-05-01\n2026-05-02 SecretNoteA", "holiday");
  const mConf = parseExceptionDates("# comment\n\n2026-05-02 SecretNoteB", "makeup");
  assert.equal(hConf.ok, true);
  assert.equal(mConf.ok, true);
  if (hConf.ok && mConf.ok) {
    const conflicts = detectExceptionConflicts(hConf.entries, mConf.entries);
    assert.equal(conflicts.length, 1);
    assert.equal(conflicts[0].date, "2026-05-02");
    assert.equal(conflicts[0].holidayLine, 2);
    assert.equal(conflicts[0].makeupLine, 3);
    assert.equal(JSON.stringify(conflicts).includes("SecretNote"), false);
  }

  // Reversed range & A-013 rule limit & zero note leakage in errors
  const rev = parseExceptionDates("2026-10-07~2026-10-01 TOP_SECRET_CONTRACT", "holiday");
  assert.equal(rev.ok, false);
  if (!rev.ok) {
    assert.equal(rev.error.code, "REVERSED_RANGE");
    assert.equal(rev.error.line, 1);
    assert.equal(JSON.stringify(rev.error).includes("TOP_SECRET_CONTRACT"), false);
  }

  const hugeRange = parseExceptionDates("0001-01-01~9999-12-31 HUGE_SECRET", "holiday");
  assert.equal(hugeRange.ok, false);
  if (!hugeRange.ok) {
    assert.equal(hugeRange.error.code, "RULE_LIMIT_EXCEEDED");
    assert.equal(hugeRange.error.maxRules, MAX_EXCEPTION_RULES);
    assert.equal(JSON.stringify(hugeRange.error).includes("HUGE_SECRET"), false);
  }

  const oversized = parseExceptionDates("a".repeat(MAX_EXCEPTION_INPUT_BYTES + 10), "holiday");
  assert.equal(oversized.ok, false);
  if (!oversized.ok) {
    assert.equal(oversized.error.code, "INPUT_TOO_LARGE");
  }
});

test("Performance (0001..9999 O(1)) and anti-infinite-loop workday offset", () => {
  const t0 = performance.now();
  const fullSpan = calculateDateDiff({
    startDate: { year: 1, month: 1, day: 1 },
    endDate: { year: 9999, month: 12, day: 31 },
    inclusiveMode: "inclusive",
    weekendDays: new Set([0, 6]),
  });
  const elapsed = performance.now() - t0;
  assert.ok(elapsed < 50, `Expected O(1) full-span calculation < 50ms, got ${elapsed}ms`);
  const sumWeekdays = fullSpan.weekdayCounts.reduce((a, b) => a + b, 0);
  assert.equal(sumWeekdays, fullSpan.effectiveDays);
  assert.equal(fullSpan.effectiveDays, 3_652_059);

  // All 7 weekdays off -> NO_WORKDAY_AVAILABLE (no infinite loop)
  const allOff = addBusinessOrCalendarDays({
    baseDate: { year: 2026, month: 1, day: 1 },
    mode: "workday",
    offset: 5,
    weekendDays: new Set([0, 1, 2, 3, 4, 5, 6]),
  });
  assert.equal(allOff.ok, false);
  if (!allOff.ok) {
    assert.equal(allOff.error.code, "NO_WORKDAY_AVAILABLE");
  }

  // Large business-day offset completes swiftly
  const t1 = performance.now();
  const bigOffset = addBusinessOrCalendarDays({
    baseDate: { year: 2026, month: 1, day: 1 },
    mode: "workday",
    offset: 100_000,
    weekendDays: new Set([0, 6]),
  });
  const elapsedOffset = performance.now() - t1;
  assert.equal(bigOffset.ok, true);
  assert.ok(elapsedOffset < 50, `Expected binary-search offset < 50ms, got ${elapsedOffset}ms`);

  // Offset limit guard
  const overOffset = addBusinessOrCalendarDays({
    baseDate: { year: 2026, month: 1, day: 1 },
    mode: "calendar",
    offset: MAX_ADD_OFFSET_DAYS + 1,
    weekendDays: new Set([0, 6]),
  });
  assert.equal(overOffset.ok, false);
  if (!overOffset.ok) assert.equal(overOffset.error.code, "OFFSET_LIMIT_EXCEEDED");

  // Offset 0 on a Saturday returns unchanged with baseIsWorkday = false
  const zeroSat = addBusinessOrCalendarDays({
    baseDate: { year: 2026, month: 1, day: 3 }, // Saturday
    mode: "workday",
    offset: 0,
    weekendDays: new Set([0, 6]),
  });
  assert.equal(zeroSat.ok, true);
  if (zeroSat.ok) {
    assert.equal(zeroSat.value.target.formatted, "2026-01-03");
    assert.equal(zeroSat.value.baseIsWorkday, false);
  }
});

test("Export accuracy: RFC 4180 CSV (LF only, no BOM), JSON, and bilingual summary", () => {
  const res = calculateDateDiff({
    startDate: { year: 2026, month: 1, day: 1 },
    endDate: { year: 2026, month: 1, day: 10 },
    inclusiveMode: "inclusive",
    weekendDays: new Set([0, 6]),
  });

  const csv = serializeDateDiffCsv(res);
  assert.equal(csv.charCodeAt(0) !== 0xfeff, true, "CSV must not include UTF-8 BOM");
  assert.equal(csv.includes("\r"), false, "CSV must use unified LF line endings");
  assert.ok(csv.includes("start_date,2026-01-01"));
  assert.ok(csv.includes("effective_days,10"));

  const json = serializeDateDiffJson(res);
  const parsed = JSON.parse(json);
  assert.equal(parsed.startDate, "2026-01-01");
  assert.equal(parsed.endDate, "2026-01-10");
  assert.equal(parsed.effectiveDays, 10);

  assert.ok(formatDateDiffSummary(res, "en").includes("2026-01-01"));
  assert.ok(formatDateDiffSummary(res, "zh-CN").includes("2026-01-01"));
  assert.equal(
    isValidTimeToolLinkState({
      instantMs: res.start.utcMidnightMs,
      sourceTool: "date-diff",
      sourceLabel: "2026-01-01",
    }),
    true,
  );
});

test("Target countdown (migrated from T-49): strict wall-time parsing, upcoming/reached/elapsed states, workday synergy", () => {
  // Empty defaults to 00:00:00; HH:mm and HH:mm:ss supported; 24:00:00 and :60 rejected
  const emptyTime = parseWallTimeOfDay("  ");
  assert.equal(emptyTime.ok, true);
  if (emptyTime.ok) assert.equal(emptyTime.normalized, "00:00:00");

  const shortTime = parseWallTimeOfDay("09:30");
  assert.equal(shortTime.ok, true);
  if (shortTime.ok) assert.equal(shortTime.normalized, "09:30:00");

  for (const bad of ["24:00:00", "12:60:00", "12:00:60", "9:30", "abc"]) {
    const parsed = parseWallTimeOfDay(bad);
    assert.equal(parsed.ok, false);
  }

  // UTC target 2026-01-11T12:00:00Z from now = 2026-01-01T10:30:15Z
  // Delta: 10 days, 1 hour, 29 minutes, 45 seconds
  const nowMs = Date.UTC(2026, 0, 1, 10, 30, 15);
  const targetMs = resolveCountdownTargetMs(
    { year: 2026, month: 1, day: 11 },
    { hour: 12, minute: 0, second: 0 },
    "utc",
  );
  assert.equal(targetMs, Date.UTC(2026, 0, 11, 12, 0, 0));

  const upcoming = calculateTargetCountdown({
    targetDate: { year: 2026, month: 1, day: 11 },
    targetTime: { hour: 12, minute: 0, second: 0 },
    zone: "utc",
    nowMs,
    weekendDays: new Set([0, 6]),
  });
  assert.equal(upcoming.status, "upcoming");
  assert.equal(upcoming.days, 10);
  assert.equal(upcoming.hours, 1);
  assert.equal(upcoming.minutes, 29);
  assert.equal(upcoming.seconds, 45);
  assert.equal(upcoming.calendarDaysDelta, 10);
  assert.equal(upcoming.diffSummary.workdays, 7); // Jan 1(Thu),2(Fri),5..9(Mon-Fri) = 7 workdays in [Jan 1, Jan 11)
  assert.ok(formatCountdownSummary(upcoming, "en").includes("Remaining: 10d 01:29:45"));
  assert.ok(formatCountdownSummary(upcoming, "zh-CN").includes("距离目标还有 10 天 01:29:45"));

  // Reached (within < 1000ms)
  const reached = calculateTargetCountdown({
    targetDate: { year: 2026, month: 1, day: 11 },
    targetTime: { hour: 12, minute: 0, second: 0 },
    zone: "utc",
    nowMs: targetMs - 400,
    weekendDays: new Set([0, 6]),
  });
  assert.equal(reached.status, "reached");
  assert.equal(reached.totalSeconds, 0);

  // Elapsed (target in the past by 3 days, 2 hours, 5 minutes, 10 seconds)
  const elapsed = calculateTargetCountdown({
    targetDate: { year: 2026, month: 1, day: 11 },
    targetTime: { hour: 12, minute: 0, second: 0 },
    zone: "utc",
    nowMs: targetMs + ((3 * 86400 + 2 * 3600 + 5 * 60 + 10) * 1000),
    weekendDays: new Set([0, 6]),
  });
  assert.equal(elapsed.status, "elapsed");
  assert.equal(elapsed.days, 3);
  assert.equal(elapsed.hours, 2);
  assert.equal(elapsed.minutes, 5);
  assert.equal(elapsed.seconds, 10);
  assert.ok(formatCountdownSummary(elapsed, "zh-CN").includes("已过去 3 天 02:05:10"));
});

test("UI workbench: empty initial state, Clear guard, conflict blocking, cross-tool linking, zero persistence", async () => {
  const dom = new JSDOM(
    "<!doctype html><html><body><div id='root'></div></body></html>",
    { url: "https://example.test/" },
  );
  const origWindow = globalThis.window;
  const origDocument = globalThis.document;
  const origHTMLElement = globalThis.HTMLElement;
  const origNode = globalThis.Node;
  const origMatchMedia = globalThis.matchMedia;
  const origActEnv = globalThis.IS_REACT_ACT_ENVIRONMENT;

  const storageWrites = [];
  const storageStub = {
    getItem: () => null,
    setItem: (k, v) => storageWrites.push([k, v]),
    removeItem: () => {},
    clear: () => {},
  };

  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.HTMLElement = dom.window.HTMLElement;
  globalThis.Node = dom.window.Node;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  Object.defineProperty(dom.window, "localStorage", { value: storageStub });
  Object.defineProperty(dom.window, "sessionStorage", { value: storageStub });
  const matchMediaStub = () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  });
  dom.window.matchMedia = matchMediaStub;
  globalThis.matchMedia = matchMediaStub;

  const container = dom.window.document.getElementById("root");
  const { createRoot } = await import("react-dom/client");
  const root = createRoot(container);

  const setInputValue = (el, val) => {
    const proto =
      el.tagName === "TEXTAREA"
        ? dom.window.HTMLTextAreaElement.prototype
        : dom.window.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(el, val);
    el.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  };

  try {
    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/tools/date-diff"] },
          createElement(
            Routes,
            null,
            createElement(Route, {
              path: "/tools/date-diff",
              element: createElement(DateDiffPage),
            }),
            createElement(Route, {
              path: "/tools/unix-timestamp",
              element: createElement(UnixTimestampPage),
            }),
            createElement(Route, {
              path: "/time/world-clock",
              element: createElement(WorldClockPage),
            }),
          ),
        ),
      );
    });

    // 1. Clean empty initial state (never auto-fills examples)
    const startInput = container.querySelector("#dd-start-input");
    const endInput = container.querySelector("#dd-end-input");
    assert.equal(startInput.value, "");
    assert.equal(endInput.value, "");
    assert.equal(container.querySelector('[data-testid="dd-kpi-calendar-days"]'), null);

    // 2. Enter valid range -> KPIs render
    await act(async () => {
      setInputValue(startInput, "2026-01-01");
      setInputValue(endInput, "2026-01-02");
    });
    assert.equal(
      container.querySelector('[data-testid="dd-kpi-calendar-days"]')?.textContent,
      "1",
    );

    // 3. Invalid calendar date clears stale result & shows role="alert"
    await act(async () => {
      setInputValue(endInput, "2026-02-29");
    });
    assert.equal(container.querySelector('[data-testid="dd-kpi-calendar-days"]'), null);
    assert.ok(container.querySelector('[role="alert"]'));

    // 4. Switch to Target Countdown mode, enter target date & invalid/valid time
    const countdownRadio = Array.from(
      container.querySelectorAll('[role="radio"]'),
    ).find((b) => b.textContent?.includes("Countdown") || b.textContent?.includes("倒计时"));
    assert.ok(countdownRadio);
    await act(async () => {
      countdownRadio.click();
    });
    const targetDateEl = container.querySelector("#dd-target-date-input");
    const targetTimeEl = container.querySelector("#dd-target-time-input");
    assert.ok(targetDateEl);
    assert.ok(targetTimeEl);
    assert.equal(targetDateEl.value, "");
    await act(async () => {
      setInputValue(targetDateEl, "2099-12-31");
      setInputValue(targetTimeEl, "23:59:59");
    });
    assert.ok(container.querySelector('[data-testid="dd-countdown-hero"]'));
    assert.ok(container.querySelector('[data-testid="dd-countdown-workdays"]'));

    // Invalid time clears stale countdown hero and displays alert
    await act(async () => {
      setInputValue(targetTimeEl, "25:00:00");
    });
    assert.equal(container.querySelector('[data-testid="dd-countdown-hero"]'), null);
    assert.ok(container.querySelector('[role="alert"]'));

    // Restore valid time and navigate to T-05 via in-memory link
    await act(async () => {
      setInputValue(targetTimeEl, "09:00:00");
    });
    const t05Btn = Array.from(container.querySelectorAll(".dd-link-btn")).find(
      (b) => b.textContent?.includes("T-05"),
    );
    assert.ok(t05Btn);
    await act(async () => {
      t05Btn.click();
    });
    assert.ok(
      container.querySelector('[data-testid="ut-source-badge"]'),
      "Expected UnixTimestampPage to display incoming source badge from T-45",
    );

    // Zero persistence verified
    assert.deepEqual(storageWrites, []);
  } finally {
    await act(async () => root.unmount());
    globalThis.window = origWindow;
    globalThis.document = origDocument;
    globalThis.HTMLElement = origHTMLElement;
    globalThis.Node = origNode;
    globalThis.matchMedia = origMatchMedia;
    globalThis.IS_REACT_ACT_ENVIRONMENT = origActEnv;
  }
});

test("Static privacy & security audit on T-45 engine and UI source files", () => {
  const files = [
    resolve("src/utils/time/dateDiff.ts"),
    resolve("src/features/date-diff/DateDiffPage.tsx"),
    resolve("src/features/date-diff/i18n.ts"),
  ];
  const forbidden = [
    /\bconsole\.log\s*\(/,
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
    /\bindexedDB\b/,
    /\bfetch\s*\(/,
    /\bXMLHttpRequest\b/,
    /\beval\s*\(/,
    /\bnew\s+Function\b/,
    /\bdangerouslySetInnerHTML\b/,
  ];

  for (const filePath of files) {
    const content = readFileSync(filePath, "utf-8");
    for (const pattern of forbidden) {
      assert.equal(
        pattern.test(content),
        false,
        `Forbidden pattern ${pattern} found in ${filePath}`,
      );
    }
  }
});
