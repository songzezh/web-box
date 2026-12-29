/**
 * @file Comprehensive unit, UI integration, and static privacy/security tests for T-47
 * (ISO 8601 Parser).
 *
 * Covers:
 * - Zero Date.parse() regression: strict invalid calendar rejection, low-year 0001..0099 safety
 * - Format consistency & dialect diagnostics (ISO 8601-1 Strict vs RFC 3339 vs Relaxed Diagnose)
 * - ISO week dates (2020-W53-7, 2026-W53-1 valid; 2025-W53-1 rejected) & ordinal dates (2024-366 vs 2026-366)
 *   cross-checked against T-45 getIsoWeek
 * - Fractional time precision (nanoseconds, fractional hour/minute, misplaced fraction rejection) & leap second :60
 * - Offsets (Z, +05:30, +05:45, -0800, +09, -00:00) & floating time DST Gap rejection / DST Overlap dual candidates
 * - Duration (P1Y2M3DT4H5M6S, P2W, PT0.5S, W-mix rejection, non-final fraction rejection, Y/M variable honesty, anchor math)
 * - Interval (start/end, reversed detection, R/start/duration bounded at 20 occurrences)
 * - Batch parsing (UTF-8 BOM, CRLF/LF/CR, 1-based line numbers, A-013 limits, zero sensitive echo, RFC 4180 CSV & JSON)
 * - UI workbench mount (clean empty state, Clear button guard, error clearing stale output, cross-tool in-memory linking,
 *   zero storage writes) + static security audit (zero Date.parse / eval / new Function / dangerouslySetInnerHTML / console.log)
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
  MAX_BATCH_INPUT_BYTES,
  MAX_BATCH_LINES,
  MAX_INTERVAL_PREVIEW_COUNT,
  MAX_SINGLE_INPUT_CHARS,
  applyDurationToAnchor,
  getIsoWeek,
  getIsoWeeksInYear,
  isValidTimeToolLinkState,
  parseIso8601,
  parseIso8601Batch,
  serializeIso8601BatchCsv,
  serializeIso8601BatchJson,
} from "../src/utils/time/index.ts";

let server;
let Iso8601ParserPage;

before(async () => {
  server = await createServer({
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
  });
  Iso8601ParserPage = (
    await server.ssrLoadModule(
      "/src/features/iso8601-parser/Iso8601ParserPage.tsx",
    )
  ).default;
});

after(async () => {
  await server?.close();
});

test("Zero Date.parse() regression: invalid calendar dates rejected & low years 0001..0099 have zero +1900 bug", () => {
  for (const bad of [
    "2026-02-29",
    "2026-02-30",
    "2026-04-31",
    "2026-13-01",
    "2026-00-01",
    "2026-01-00",
  ]) {
    const res = parseIso8601(bad);
    assert.equal(res.ok, false, `Expected ${bad} to fail`);
    if (!res.ok) assert.equal(res.error.code, "INVALID_CALENDAR_DATE");
  }

  const zeroYear = parseIso8601("0000-01-01");
  assert.equal(zeroYear.ok, false);
  if (!zeroYear.ok) assert.equal(zeroYear.error.code, "YEAR_OUT_OF_RANGE");

  const garbage = parseIso8601("foo 2026-01-01");
  assert.equal(garbage.ok, false);

  // Low-year 0001..0099 safety (no JS Date.UTC +1900 trap)
  const lowYear = parseIso8601("0001-01-01T00:00:00Z");
  assert.equal(lowYear.ok, true);
  if (lowYear.ok) {
    assert.equal(lowYear.instantMs, -62_135_596_800_000);
    assert.equal(lowYear.normalized?.isoExtendedUtc, "0001-01-01T00:00:00Z");
  }

  const year50 = parseIso8601("0050-06-15T12:00:00Z");
  assert.equal(year50.ok, true);
  if (year50.ok) {
    assert.equal(year50.components?.year, 50);
    assert.equal(year50.normalized?.isoExtendedUtc, "0050-06-15T12:00:00Z");
  }

  // SRS-06 candidate test vector: 1970-01-01T00:00:00Z -> UTC epoch 0
  const epoch = parseIso8601("1970-01-01T00:00:00Z");
  assert.equal(epoch.ok, true);
  if (epoch.ok) {
    assert.equal(epoch.instantMs, 0);
    assert.equal(epoch.normalized?.unixSeconds, "0");
    assert.equal(epoch.normalized?.unixMilliseconds, "0");
  }
});

test("Format consistency & dialect diagnostics: ISO 8601 Strict vs RFC 3339 vs Relaxed Diagnose", () => {
  // Basic & extended consistency
  assert.equal(parseIso8601("20261229T164300Z").ok, true);
  assert.equal(parseIso8601("2026-12-29T16:43:00Z").ok, true);

  for (const mixed of [
    "202601-01",
    "2026-0101",
    "2026-01-01T12:3000Z",
    "20260101T12:30:00Z",
    "2026-01-01T12:30:00+0800",
  ]) {
    const res = parseIso8601(mixed, { dialect: "iso8601-strict" });
    assert.equal(res.ok, false, `Expected mixed ${mixed} to fail in strict`);
    if (!res.ok) assert.equal(res.error.code, "MIXED_BASIC_EXTENDED");
  }

  // Space separator, lowercase t/z, -00:00, comma decimal, 24:00:00
  const spaceStrict = parseIso8601("2026-12-29 16:43:00Z", {
    dialect: "iso8601-strict",
  });
  assert.equal(spaceStrict.ok, false);
  if (!spaceStrict.ok) assert.equal(spaceStrict.error.code, "SPACE_SEPARATOR_FORBIDDEN");

  const spaceRfc = parseIso8601("2026-12-29 16:43:00z", { dialect: "rfc3339" });
  assert.equal(spaceRfc.ok, true);

  const negZeroStrict = parseIso8601("2026-12-29T16:43:00-00:00", {
    dialect: "iso8601-strict",
  });
  assert.equal(negZeroStrict.ok, false);
  if (!negZeroStrict.ok) {
    assert.equal(negZeroStrict.error.code, "NEGATIVE_ZERO_OFFSET_FORBIDDEN");
  }

  const negZeroRfc = parseIso8601("2026-12-29T16:43:00-00:00", {
    dialect: "rfc3339",
  });
  assert.equal(negZeroRfc.ok, true);
  if (negZeroRfc.ok) {
    assert.equal(negZeroRfc.components?.offsetKind, "neg-zero");
    assert.ok(negZeroRfc.warnings.includes("UNKNOWN_LOCAL_OFFSET_NEG_ZERO"));
  }

  // Comma decimal allowed in ISO 8601-1, forbidden in RFC 3339
  assert.equal(
    parseIso8601("2026-12-29T16:43:00,5Z", { dialect: "iso8601-strict" }).ok,
    true,
  );
  const commaRfc = parseIso8601("2026-12-29T16:43:00,5Z", {
    dialect: "rfc3339",
  });
  assert.equal(commaRfc.ok, false);
  if (!commaRfc.ok) {
    assert.equal(commaRfc.error.code, "COMMA_FRACTION_FORBIDDEN_IN_RFC3339");
  }

  // 24:00:00 end-of-day
  const eodStrict = parseIso8601("2026-12-29T24:00:00Z", {
    dialect: "iso8601-strict",
  });
  assert.equal(eodStrict.ok, true);
  if (eodStrict.ok) {
    assert.equal(eodStrict.components?.isEndOfDay24, true);
    assert.equal(eodStrict.normalized?.isoExtendedUtc, "2026-12-30T00:00:00Z");
    assert.ok(eodStrict.warnings.includes("END_OF_DAY_24"));
  }

  const eodBad = parseIso8601("2026-12-29T24:00:01Z");
  assert.equal(eodBad.ok, false);
  if (!eodBad.ok) assert.equal(eodBad.error.code, "INVALID_24_HOUR");

  const eodRfc = parseIso8601("2026-12-29T24:00:00Z", { dialect: "rfc3339" });
  assert.equal(eodRfc.ok, false);
  if (!eodRfc.ok) {
    assert.equal(eodRfc.error.code, "END_OF_DAY_24_FORBIDDEN_IN_RFC3339");
  }

  // Relaxed diagnose emits explicit warnings
  const relaxed = parseIso8601("2026-12-29 16:43:00z", {
    dialect: "iso-relaxed-diagnose",
  });
  assert.equal(relaxed.ok, true);
  if (relaxed.ok) {
    assert.ok(relaxed.warnings.includes("DIALECT_SPACE_SEPARATOR"));
    assert.ok(relaxed.warnings.includes("DIALECT_LOWERCASE_Z"));
  }
});

test("ISO week dates & ordinal dates boundaries + T-45 getIsoWeek cross-verification", () => {
  assert.equal(getIsoWeeksInYear(2020), 53);
  assert.equal(getIsoWeeksInYear(2026), 53);
  assert.equal(getIsoWeeksInYear(2025), 52);

  const w2020 = parseIso8601("2020-W53-7");
  assert.equal(w2020.ok, true);
  if (w2020.ok && w2020.dateMeta) {
    assert.equal(w2020.dateMeta.formattedDate, "2021-01-03");
    const back = getIsoWeek(w2020.dateMeta.civilDate);
    assert.equal(back.isoYear, 2020);
    assert.equal(back.isoWeek, 53);
  }

  const w2026 = parseIso8601("2026-W53-1");
  assert.equal(w2026.ok, true);
  if (w2026.ok && w2026.dateMeta) {
    assert.equal(w2026.dateMeta.formattedDate, "2026-12-28");
  }

  const w2025Bad = parseIso8601("2025-W53-1");
  assert.equal(w2025Bad.ok, false);
  if (!w2025Bad.ok) assert.equal(w2025Bad.error.code, "INVALID_ISO_WEEK");

  // Ordinal dates
  const leapOrd = parseIso8601("2024-366");
  assert.equal(leapOrd.ok, true);
  if (leapOrd.ok) assert.equal(leapOrd.dateMeta?.formattedDate, "2024-12-31");

  const commonOrdBad = parseIso8601("2026-366");
  assert.equal(commonOrdBad.ok, false);
  if (!commonOrdBad.ok) assert.equal(commonOrdBad.error.code, "INVALID_ORDINAL_DAY");

  // Reduced precision coverage
  const reducedMonth = parseIso8601("2024-02");
  assert.equal(reducedMonth.ok, true);
  if (reducedMonth.ok) {
    assert.equal(reducedMonth.kind, "reduced-date");
    assert.equal(reducedMonth.components?.coverageStart, "2024-02-01");
    assert.equal(reducedMonth.components?.coverageEnd, "2024-02-29");
  }
});

test("Fractional precision (nanoseconds, fractional hour/minute) & leap second :60 detection", () => {
  const nano = parseIso8601("2026-12-29T12:30:45.123456789Z");
  assert.equal(nano.ok, true);
  if (nano.ok) {
    assert.equal(nano.components?.fractionalRaw, "123456789");
    assert.equal(nano.components?.millisecond, 123);
    assert.equal(nano.components?.precisionTruncatedForJsDate, true);
    assert.ok(nano.warnings.includes("PRECISION_TRUNCATED_FOR_JS_DATE"));
    assert.equal(
      nano.normalized?.isoExtendedUtc,
      "2026-12-29T12:30:45.123456789Z",
    );
  }

  // Fractional hour & minute
  const fracHour = parseIso8601("2026-12-29T12.5Z");
  assert.equal(fracHour.ok, true);
  if (fracHour.ok) {
    assert.equal(fracHour.components?.hour, 12);
    assert.equal(fracHour.components?.minute, 30);
    assert.equal(fracHour.components?.second, 0);
  }

  const fracMin = parseIso8601("2026-12-29T12:30.5Z");
  assert.equal(fracMin.ok, true);
  if (fracMin.ok) {
    assert.equal(fracMin.components?.minute, 30);
    assert.equal(fracMin.components?.second, 30);
  }

  const badFracPos = parseIso8601("2026-12-29T12.5:30Z");
  assert.equal(badFracPos.ok, false);
  if (!badFracPos.ok) {
    assert.equal(badFracPos.error.code, "FRACTION_NOT_ON_LOWEST_COMPONENT");
  }

  // Leap second :60 strictly detected without silent rollover
  const leapSec = parseIso8601("2026-12-31T23:59:60Z");
  assert.equal(leapSec.ok, false);
  if (!leapSec.ok) assert.equal(leapSec.error.code, "LEAP_SECOND_DETECTED");
});

test("Offsets (+05:30, +05:45, -0800, +09, invalid +24:00) & floating time DST Gap / Overlap", () => {
  const ist = parseIso8601("2026-01-01T05:30:00+05:30");
  assert.equal(ist.ok, true);
  if (ist.ok) assert.equal(ist.normalized?.isoExtendedUtc, "2026-01-01T00:00:00Z");

  const npt = parseIso8601("2026-01-01T05:45:00+05:45");
  assert.equal(npt.ok, true);
  if (npt.ok) assert.equal(npt.normalized?.isoExtendedUtc, "2026-01-01T00:00:00Z");

  const basicOff = parseIso8601("20260101T000000-0800");
  assert.equal(basicOff.ok, true);
  if (basicOff.ok) assert.equal(basicOff.normalized?.isoExtendedUtc, "2026-01-01T08:00:00Z");

  const shortOff = parseIso8601("2026-01-01T09:00:00+09");
  assert.equal(shortOff.ok, true);
  if (shortOff.ok) assert.equal(shortOff.normalized?.isoExtendedUtc, "2026-01-01T00:00:00Z");

  for (const badOff of [
    "2026-01-01T00:00:00+24:00",
    "2026-01-01T00:00:00+08:60",
  ]) {
    const res = parseIso8601(badOff);
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.error.code, "INVALID_OFFSET");
  }

  // Floating time default policy: does NOT fabricate an instant
  const floating = parseIso8601("2026-11-01T01:30:00");
  assert.equal(floating.ok, true);
  if (floating.ok) {
    assert.equal(floating.kind, "floating-datetime");
    assert.equal(floating.instantMs, undefined);
    assert.ok(floating.warnings.includes("FLOATING_TIME_NO_INSTANT"));
  }

  // DST Gap in America/New_York (2026-03-08 02:30 does not exist)
  const dstGap = parseIso8601("2026-03-08T02:30:00", {
    missingZonePolicy: "America/New_York",
  });
  assert.equal(dstGap.ok, false);
  if (!dstGap.ok) assert.equal(dstGap.error.code, "DST_GAP_NONEXISTENT_TIME");

  // DST Overlap in America/New_York (2026-11-01 01:30 occurs twice: EDT -04:00 & EST -05:00)
  const dstOverlap = parseIso8601("2026-11-01T01:30:00", {
    missingZonePolicy: "America/New_York",
  });
  assert.equal(dstOverlap.ok, true);
  if (dstOverlap.ok) {
    assert.equal(dstOverlap.dstAmbiguousCandidates?.length, 2);
    assert.ok(dstOverlap.warnings.includes("DST_OVERLAP_AMBIGUOUS"));
    assert.equal(dstOverlap.dstAmbiguousCandidates?.[0].offsetMinutes, -240);
    assert.equal(dstOverlap.dstAmbiguousCandidates?.[1].offsetMinutes, -300);
  }
});

test("Duration & Interval rules: strict validation, variable Y/M honesty, reversed & bounded repeat", () => {
  const durVar = parseIso8601("P1Y2M3DT4H5M6S");
  assert.equal(durVar.ok, true);
  if (durVar.ok && durVar.duration) {
    assert.equal(durVar.duration.hasCalendarVariableUnits, true);
    assert.equal(durVar.duration.exactTotalSeconds, undefined);
    assert.ok(durVar.warnings.includes("DURATION_VARIABLE_CALENDAR_UNITS"));

    // Anchor calculation (month-end clamping: 2026-01-31 + P1M -> 2026-02-28)
    const p1m = parseIso8601("P1M");
    assert.equal(p1m.ok, true);
    if (p1m.ok && p1m.duration) {
      const anchor = parseIso8601("2026-01-31T00:00:00Z");
      assert.equal(anchor.ok, true);
      if (anchor.ok && anchor.instantMs !== undefined) {
        const applied = applyDurationToAnchor(p1m.duration, anchor.instantMs, 1);
        assert.equal(applied.ok, true);
        if (applied.ok) assert.equal(applied.isoUtc, "2026-02-28T00:00:00Z");
      }
    }
  }

  const durFixed = parseIso8601("P2W");
  assert.equal(durFixed.ok, true);
  if (durFixed.ok && durFixed.duration) {
    assert.equal(durFixed.duration.exactTotalSeconds, 14 * 86_400);
  }

  const durFrac = parseIso8601("PT0.5S");
  assert.equal(durFrac.ok, true);
  if (durFrac.ok && durFrac.duration) {
    assert.equal(durFrac.duration.exactTotalSeconds, 0.5);
  }

  // Invalid durations
  assert.equal(parseIso8601("P").ok, false);
  assert.equal(parseIso8601("PT").ok, false);
  const wMix = parseIso8601("P1Y2W");
  assert.equal(wMix.ok, false);
  if (!wMix.ok) assert.equal(wMix.error.code, "DURATION_WEEK_MIXED");

  const fracNotLast = parseIso8601("P1.5DT2H");
  assert.equal(fracNotLast.ok, false);
  if (!fracNotLast.ok) assert.equal(fracNotLast.error.code, "DURATION_FRACTION_NOT_LAST");

  // Reversed interval rejected
  const reversed = parseIso8601("2026-12-31T00:00:00Z/2026-01-01T00:00:00Z");
  assert.equal(reversed.ok, false);
  if (!reversed.ok) assert.equal(reversed.error.code, "REVERSED_INTERVAL");

  // Unbounded repeating interval safely capped at MAX_INTERVAL_PREVIEW_COUNT (20)
  const unbounded = parseIso8601("R/2026-01-01T00:00:00Z/P1D");
  assert.equal(unbounded.ok, true);
  if (unbounded.ok && unbounded.interval) {
    assert.equal(unbounded.interval.previewOccurrences.length, MAX_INTERVAL_PREVIEW_COUNT);
    assert.equal(unbounded.interval.occurrencesTruncated, true);
    assert.ok(unbounded.warnings.includes("INTERVAL_PREVIEW_TRUNCATED"));
  }
});

test("Batch parsing: UTF-8 BOM, CRLF/LF/CR, 1-based lines, A-013 limits, zero secret echo, RFC 4180 CSV & JSON", () => {
  const secretComment = "# CONFIDENTIAL_AUDIT_TOKEN_9981";
  const rawBatch = `\uFEFF${secretComment}\r\n2026-12-29T16:43:00Z\r2026-02-29\n2026-12-29T24:00:00Z`;
  const res = parseIso8601Batch(rawBatch);
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.bomIgnored, true);
    assert.equal(res.processedCount, 3);
    assert.equal(res.validCount, 1);
    assert.equal(res.warningCount, 1);
    assert.equal(res.errorCount, 1);
    assert.equal(res.rows[0].line, 2);
    assert.equal(res.rows[1].line, 3);
    assert.equal(res.rows[1].errorCode, "INVALID_CALENDAR_DATE");
    assert.equal(res.rows[2].line, 4);

    const json = serializeIso8601BatchJson(res);
    assert.ok(!json.includes("CONFIDENTIAL_AUDIT_TOKEN_9981"));

    const csv = serializeIso8601BatchCsv(res);
    assert.equal(csv.charCodeAt(0) === 0xfeff, false, "CSV must have NO UTF-8 BOM");
    assert.equal(csv.includes("\r"), false, "CSV must use unified LF line endings");
    assert.ok(!csv.includes("CONFIDENTIAL_AUDIT_TOKEN_9981"));
  }

  // A-013 limits
  const tooLongSingle = parseIso8601("2".repeat(MAX_SINGLE_INPUT_CHARS + 1));
  assert.equal(tooLongSingle.ok, false);
  if (!tooLongSingle.ok) assert.equal(tooLongSingle.error.code, "INPUT_TOO_LONG");

  const tooManyLines = parseIso8601Batch(
    new Array(MAX_BATCH_LINES + 1).fill("2026-01-01").join("\n"),
  );
  assert.equal(tooManyLines.ok, false);
  if (!tooManyLines.ok) {
    assert.equal(tooManyLines.error.code, "BATCH_LINE_LIMIT_EXCEEDED");
  }

  const tooLargeBatch = parseIso8601Batch("a".repeat(MAX_BATCH_INPUT_BYTES + 1));
  assert.equal(tooLargeBatch.ok, false);
  if (!tooLargeBatch.ok) {
    assert.equal(tooLargeBatch.error.code, "BATCH_TOO_LARGE");
  }

  // TimeToolLinkState backward-compatible extension
  assert.equal(
    isValidTimeToolLinkState({
      instantMs: 0,
      sourceTool: "iso8601-parser",
      startDate: "2026-01-01",
      endDate: "2026-12-31",
    }),
    true,
  );
});

test("UI mount: clean empty initial state, Clear button guard, error clears stale output, zero persistence", async () => {
  const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", {
    url: "http://localhost/#/tools/iso8601-parser",
  });
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  const prevNavigator = globalThis.navigator;
  const prevLocalStorage = globalThis.localStorage;
  const prevSessionStorage = globalThis.sessionStorage;
  const prevMatchMedia = globalThis.matchMedia;

  const mockMatchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
  dom.window.matchMedia = mockMatchMedia;
  globalThis.matchMedia = mockMatchMedia;

  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  Object.defineProperty(globalThis, "navigator", {
    value: dom.window.navigator,
    configurable: true,
  });
  Object.defineProperty(globalThis, "localStorage", {
    value: dom.window.localStorage,
    configurable: true,
  });
  Object.defineProperty(globalThis, "sessionStorage", {
    value: dom.window.sessionStorage,
    configurable: true,
  });

  const { createRoot } = await import("react-dom/client");
  const container = dom.window.document.getElementById("root");
  const root = createRoot(container);

  try {
    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/tools/iso8601-parser"] },
          createElement(
            Routes,
            null,
            createElement(Route, {
              path: "/tools/iso8601-parser",
              element: createElement(Iso8601ParserPage),
            }),
          ),
        ),
      );
    });

    const input = container.querySelector('[data-testid="iso-single-input"]');
    const clearBtn = container.querySelector('[data-testid="iso-clear-btn"]');
    assert.ok(input, "Single input should render");
    assert.equal(input.value, "", "Must start clean empty without auto-filling examples");
    assert.equal(clearBtn.disabled, true, "Clear disabled in pristine initial state");

    // Enter valid ISO string
    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
      dom.window.HTMLInputElement.prototype,
      "value",
    ).set;

    await act(async () => {
      nativeInputValueSetter.call(input, "2026-12-29T16:43:00Z");
      input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });

    assert.ok(
      container.querySelector('[data-testid="iso-single-results"]'),
      "Results workbench should render on valid ISO string",
    );
    assert.equal(clearBtn.disabled, false, "Clear enabled when input exists");

    // Enter invalid date -> stale results MUST be cleared immediately, Clear stays enabled
    await act(async () => {
      nativeInputValueSetter.call(input, "2026-02-29");
      input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });

    assert.equal(
      container.querySelector('[data-testid="iso-single-results"]'),
      null,
      "Stale results must be cleared on error",
    );
    assert.ok(
      container.querySelector('[data-testid="iso-error-banner"]'),
      "Error banner should display on invalid date",
    );
    assert.equal(clearBtn.disabled, false, "Clear button must stay enabled on error");

    // Zero storage writes
    assert.equal(dom.window.localStorage.length, 0);
    assert.equal(dom.window.sessionStorage.length, 0);
  } finally {
    await act(async () => {
      root.unmount();
    });
    globalThis.window = prevWindow;
    globalThis.document = prevDocument;
    Object.defineProperty(globalThis, "navigator", {
      value: prevNavigator,
      configurable: true,
    });
    Object.defineProperty(globalThis, "localStorage", {
      value: prevLocalStorage,
      configurable: true,
    });
    Object.defineProperty(globalThis, "sessionStorage", {
      value: prevSessionStorage,
      configurable: true,
    });
    globalThis.matchMedia = prevMatchMedia;
    dom.window.close();
  }
});

test("Static privacy & security audit: zero Date.parse, eval, new Function, dangerouslySetInnerHTML, storage, or console.log", () => {
  const files = [
    resolve("src/utils/time/iso8601.ts"),
    resolve("src/features/iso8601-parser/Iso8601ParserPage.tsx"),
    resolve("src/features/iso8601-parser/i18n.ts"),
  ];

  const forbiddenPatterns = [
    /\bDate\.parse\s*\(/,
    /\beval\s*\(/,
    /\bnew\s+Function\s*\(/,
    /\bdangerouslySetInnerHTML\b/,
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
    /\bindexedDB\b/,
    /\bconsole\.log\s*\(/,
    /\bfetch\s*\(/,
  ];

  for (const filePath of files) {
    const src = readFileSync(filePath, "utf-8");
    for (const pattern of forbiddenPatterns) {
      assert.equal(
        pattern.test(src),
        false,
        `Forbidden pattern ${pattern} found in ${filePath}`,
      );
    }
  }
});
