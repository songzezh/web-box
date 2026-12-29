/**
 * @file Comprehensive unit, UI integration, and static privacy/security tests for T-50
 * (Date Formatter).
 *
 * Covers:
 * - Single-pass longest-match anti-pollution regression (MMMM -> March/May, dddd -> Monday, escapes)
 * - Year-boundary ISO week vs Gregorian year across all 3 dialects (2024-12-30T12:00:00Z -> 2025-W01-1)
 * - UTS #35 confusion warnings (YYYY-MM-dd, yyyy-MM-DD)
 * - 12h / 24h & midnight h23 normalization (00:05:00 -> HH=00, hh=12, A=AM; 12:05:00 -> hh=12, A=PM; 23:59:59.007 -> SSS=007)
 * - Low years 0001..0099 safety (0005-03-07T08:09:04Z -> 0005, zero +1900 bug)
 * - Half/quarter-hour timezones (Asia/Kolkata +05:30, Asia/Kathmandu +05:45) & DST shifts (America/New_York)
 * - Fixed-English HTTP-date (RFC 9110) & RFC 2822 under zh-CN locale
 * - Invalid calendar dates, unclosed escapes, unknown strftime specifiers, A-013 limits, DST Gap & Overlap
 * - Zero raw-input echoing in error payloads
 * - Native Intl.DateTimeFormat builder & snippet generation
 * - Batch formatting (UTF-8 BOM, CRLF/LF/CR, 1-based lines, RFC 4180 LF-only no-BOM formula-safe CSV & JSON)
 * - UI workbench mount (clean empty state, Clear button guard, error clearing stale output, TimeToolLinkState linking,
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
  MAX_FORMATTER_BATCH_BYTES,
  MAX_FORMATTER_BATCH_LINES,
  MAX_FORMATTER_INPUT_CHARS,
  MAX_PATTERN_CHARS,
  buildIntlFormatResult,
  buildStandardFormatsMatrix,
  compileAndFormatPattern,
  createTimeToolLinkState,
  formatDateBatch,
  formatHttpDate,
  formatRfc2822,
  isValidTimeToolLinkState,
  parseDateFormatterStructuredInput,
  parseDateFormatterTextInput,
  serializeDateFormatterBatchCsv,
  serializeDateFormatterBatchJson,
} from "../src/utils/time/index.ts";

let server;
let DateFormatterPage;

before(async () => {
  server = await createServer({
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
  });
  DateFormatterPage = (
    await server.ssrLoadModule(
      "/src/features/date-formatter/DateFormatterPage.tsx",
    )
  ).default;
});

after(async () => {
  await server?.close();
});

test("Single-pass longest-match anti-pollution: March/May/Monday & literal escapes never double-replace", () => {
  // 2026-03-02T10:00:00Z is Monday, March 2, 2026
  const marchMon = Date.UTC(2026, 2, 2, 10, 0, 0);
  const resMarch = compileAndFormatPattern(
    marchMon,
    "[Today is] dddd, MMMM Do, YYYY",
    {
      dialect: "dayjs-moment",
      timeZone: "UTC",
      locale: "en-US",
    },
  );
  assert.equal(resMarch.ok, true);
  if (resMarch.ok) {
    assert.equal(resMarch.formatted, "Today is Monday, March 2nd, 2026");
  }

  // May 4, 2026 (Monday, May)
  const mayMon = Date.UTC(2026, 4, 4, 10, 0, 0);
  const resMay = compileAndFormatPattern(mayMon, "MMMM dddd", {
    dialect: "dayjs-moment",
    timeZone: "UTC",
    locale: "en-US",
  });
  assert.equal(resMay.ok, true);
  if (resMay.ok) {
    assert.equal(resMay.formatted, "May Monday");
  }

  // UTS #35 single-quote escaping including '' -> '
  const resUts = compileAndFormatPattern(
    marchMon,
    "'Today''s date:' yyyy-MM-dd",
    {
      dialect: "unicode-uts35",
      timeZone: "UTC",
      locale: "en-US",
    },
  );
  assert.equal(resUts.ok, true);
  if (resUts.ok) {
    assert.equal(resUts.formatted, "Today's date: 2026-03-02");
  }

  // strftime %% escaping
  const resStrf = compileAndFormatPattern(marchMon, "100%% %Y-%m-%d", {
    dialect: "strftime",
    timeZone: "UTC",
    locale: "en-US",
  });
  assert.equal(resStrf.ok, true);
  if (resStrf.ok) {
    assert.equal(resStrf.formatted, "100% 2026-03-02");
  }
});

test("Year-boundary ISO week vs Gregorian year across all 3 dialects (2024-12-30T12:00:00Z)", () => {
  const instant = Date.UTC(2024, 11, 30, 12, 0, 0);

  // Day.js / Moment: YYYY=2024, GGGG=2025, WW=01
  const dj = compileAndFormatPattern(instant, "YYYY-MM-DD / GGGG-[W]WW-E", {
    dialect: "dayjs-moment",
    timeZone: "UTC",
    locale: "en-US",
  });
  assert.equal(dj.ok, true);
  if (dj.ok) {
    assert.equal(dj.formatted, "2024-12-30 / 2025-W01-1");
  }

  // Unicode UTS #35: yyyy=2024, YYYY=2025 + confusion warning on YYYY-MM-dd
  const utsTrap = compileAndFormatPattern(instant, "YYYY-MM-dd", {
    dialect: "unicode-uts35",
    timeZone: "UTC",
    locale: "en-US",
  });
  assert.equal(utsTrap.ok, true);
  if (utsTrap.ok) {
    assert.equal(utsTrap.formatted, "2025-12-30");
    assert.ok(
      utsTrap.warnings.some((w) => w.code === "UTS35_WEEK_YEAR_CONFUSION"),
    );
  }

  const utsSafe = compileAndFormatPattern(instant, "yyyy-MM-dd", {
    dialect: "unicode-uts35",
    timeZone: "UTC",
    locale: "en-US",
  });
  assert.equal(utsSafe.ok, true);
  if (utsSafe.ok) {
    assert.equal(utsSafe.formatted, "2024-12-30");
    assert.equal(utsSafe.warnings.length, 0);
  }

  // Unicode UTS #35: dd (day of month) vs DD (day of year) + confusion warning on yyyy-MM-DD
  const dec29 = Date.UTC(2026, 11, 29, 12, 0, 0);
  const utsDoy = compileAndFormatPattern(dec29, "yyyy-MM-DD", {
    dialect: "unicode-uts35",
    timeZone: "UTC",
    locale: "en-US",
  });
  assert.equal(utsDoy.ok, true);
  if (utsDoy.ok) {
    assert.equal(utsDoy.formatted, "2026-12-363");
    assert.ok(
      utsDoy.warnings.some((w) => w.code === "UTS35_DAY_OF_YEAR_CONFUSION"),
    );
  }

  // strftime: %Y=2024, %G=2025, %V=01
  const strf = compileAndFormatPattern(instant, "%Y-%m-%d / %G-W%V-%u", {
    dialect: "strftime",
    timeZone: "UTC",
    locale: "en-US",
  });
  assert.equal(strf.ok, true);
  if (strf.ok) {
    assert.equal(strf.formatted, "2024-12-30 / 2025-W01-1");
  }
});

test("12h / 24h midnight & noon boundaries and millisecond zero-padding", () => {
  const midnight = Date.UTC(2026, 0, 2, 0, 5, 0, 0);
  const resMid = compileAndFormatPattern(midnight, "HH:mm:ss | hh:mm A", {
    dialect: "dayjs-moment",
    timeZone: "UTC",
    locale: "en-US",
  });
  assert.equal(resMid.ok, true);
  if (resMid.ok) {
    assert.equal(resMid.formatted, "00:05:00 | 12:05 AM");
  }

  const noon = Date.UTC(2026, 0, 2, 12, 5, 0, 0);
  const resNoon = compileAndFormatPattern(noon, "HH:mm:ss | hh:mm A", {
    dialect: "dayjs-moment",
    timeZone: "UTC",
    locale: "en-US",
  });
  assert.equal(resNoon.ok, true);
  if (resNoon.ok) {
    assert.equal(resNoon.formatted, "12:05:00 | 12:05 PM");
  }

  const endOfDay = Date.UTC(2026, 0, 2, 23, 59, 59, 7);
  const resMs = compileAndFormatPattern(endOfDay, "HH:mm:ss.SSS", {
    dialect: "dayjs-moment",
    timeZone: "UTC",
    locale: "en-US",
  });
  assert.equal(resMs.ok, true);
  if (resMs.ok) {
    assert.equal(resMs.formatted, "23:59:59.007");
  }
});

test("Low-year 0005 safety, half/quarter-hour offsets, DST shifts, and fixed-English HTTP-date/RFC 2822", () => {
  // Low year 0005-03-07T08:09:04Z (no +1900 bug)
  const parsedLow = parseDateFormatterTextInput("0005-03-07T08:09:04Z", "UTC");
  assert.equal(parsedLow.ok, true);
  if (parsedLow.ok) {
    const fmtLow = compileAndFormatPattern(
      parsedLow.instantMs,
      "YYYY-MM-DD HH:mm:ss Z",
      {
        dialect: "dayjs-moment",
        timeZone: "UTC",
        locale: "en-US",
      },
    );
    assert.equal(fmtLow.ok, true);
    if (fmtLow.ok) {
      assert.equal(fmtLow.formatted, "0005-03-07 08:09:04 +00:00");
    }
  }

  // SRS-06 candidate test vector: 2026-01-02 UTC with YYYY-MM-DD -> 2026-01-02
  const jan2 = Date.UTC(2026, 0, 2, 0, 0, 0);
  const srsVec = compileAndFormatPattern(jan2, "YYYY-MM-DD", {
    dialect: "dayjs-moment",
    timeZone: "UTC",
    locale: "en-US",
  });
  assert.equal(srsVec.ok, true);
  if (srsVec.ok) assert.equal(srsVec.formatted, "2026-01-02");

  // Asia/Kolkata (+05:30) and Asia/Kathmandu (+05:45)
  const sample = Date.UTC(2026, 11, 29, 18, 18, 0);
  const kolkata = compileAndFormatPattern(sample, "Z ZZ", {
    dialect: "dayjs-moment",
    timeZone: "Asia/Kolkata",
    locale: "en-US",
  });
  assert.equal(kolkata.ok, true);
  if (kolkata.ok) assert.equal(kolkata.formatted, "+05:30 +0530");

  const kathmandu = compileAndFormatPattern(sample, "Z ZZ", {
    dialect: "dayjs-moment",
    timeZone: "Asia/Kathmandu",
    locale: "en-US",
  });
  assert.equal(kathmandu.ok, true);
  if (kathmandu.ok) assert.equal(kathmandu.formatted, "+05:45 +0545");

  // America/New_York winter (-05:00) vs summer (-04:00)
  const nyWinter = compileAndFormatPattern(
    Date.UTC(2026, 0, 15, 12, 0, 0),
    "Z",
    { dialect: "dayjs-moment", timeZone: "America/New_York", locale: "en-US" },
  );
  assert.equal(nyWinter.ok, true);
  if (nyWinter.ok) {
    assert.equal(nyWinter.formatted, "-05:00");
    assert.equal(nyWinter.parts.isDst, false);
  }

  const nySummer = compileAndFormatPattern(
    Date.UTC(2026, 6, 15, 12, 0, 0),
    "Z",
    { dialect: "dayjs-moment", timeZone: "America/New_York", locale: "en-US" },
  );
  assert.equal(nySummer.ok, true);
  if (nySummer.ok) {
    assert.equal(nySummer.formatted, "-04:00");
    assert.equal(nySummer.parts.isDst, true);
  }

  // HTTP-date & RFC 2822 must remain fixed English even under zh-CN locale
  const matrixZh = buildStandardFormatsMatrix(sample, "Asia/Shanghai", "zh-CN");
  const httpEntry = matrixZh.find((m) => m.id === "http-date");
  const rfc2822Entry = matrixZh.find((m) => m.id === "rfc2822");
  assert.equal(httpEntry?.value, "Tue, 29 Dec 2026 18:18:00 GMT");
  assert.equal(httpEntry?.value, formatHttpDate(sample));
  assert.equal(rfc2822Entry?.value, "Wed, 30 Dec 2026 02:18:00 +0800");
  assert.equal(rfc2822Entry?.value, formatRfc2822(sample, "Asia/Shanghai"));
});

test("Error handling, DST Gap/Overlap, A-013 limits, and zero raw-input echo", () => {
  // Invalid calendar dates
  for (const bad of ["2026-02-29", "2026-04-31"]) {
    const res = parseDateFormatterTextInput(bad, "UTC");
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.error.code, "INVALID_CALENDAR_DATE");
  }

  // Unclosed [ in dayjs-moment
  const unclosedBracket = compileAndFormatPattern(0, "YYYY-[secret_token", {
    dialect: "dayjs-moment",
    timeZone: "UTC",
    locale: "en-US",
  });
  assert.equal(unclosedBracket.ok, false);
  if (!unclosedBracket.ok) {
    assert.equal(unclosedBracket.error.code, "UNCLOSED_ESCAPE_BRACKET");
    assert.equal(unclosedBracket.error.position, 6);
    assert.ok(!JSON.stringify(unclosedBracket.error).includes("secret_token"));
  }

  // Unclosed ' in unicode-uts35
  const unclosedQuote = compileAndFormatPattern(0, "yyyy-'secret_val", {
    dialect: "unicode-uts35",
    timeZone: "UTC",
    locale: "en-US",
  });
  assert.equal(unclosedQuote.ok, false);
  if (!unclosedQuote.ok) {
    assert.equal(unclosedQuote.error.code, "UNCLOSED_ESCAPE_QUOTE");
    assert.equal(unclosedQuote.error.position, 6);
    assert.ok(!JSON.stringify(unclosedQuote.error).includes("secret_val"));
  }

  // Unknown % directive & trailing % in strftime
  const badStrf = compileAndFormatPattern(0, "%Y-%Q", {
    dialect: "strftime",
    timeZone: "UTC",
    locale: "en-US",
  });
  assert.equal(badStrf.ok, false);
  if (!badStrf.ok) {
    assert.equal(badStrf.error.code, "UNSUPPORTED_STRFTIME_SPECIFIER");
    assert.equal(badStrf.error.position, 4);
  }

  const trailingPct = compileAndFormatPattern(0, "%Y-%", {
    dialect: "strftime",
    timeZone: "UTC",
    locale: "en-US",
  });
  assert.equal(trailingPct.ok, false);
  if (!trailingPct.ok) {
    assert.equal(trailingPct.error.code, "TRAILING_PERCENT");
    assert.equal(trailingPct.error.position, 4);
  }

  // Pattern & input length limits
  const tooLongPattern = compileAndFormatPattern(
    0,
    "Y".repeat(MAX_PATTERN_CHARS + 1),
    { dialect: "dayjs-moment", timeZone: "UTC", locale: "en-US" },
  );
  assert.equal(tooLongPattern.ok, false);
  if (!tooLongPattern.ok) {
    assert.equal(tooLongPattern.error.code, "PATTERN_TOO_LONG");
  }

  const tooLongInput = parseDateFormatterTextInput(
    "1".repeat(MAX_FORMATTER_INPUT_CHARS + 1),
    "UTC",
  );
  assert.equal(tooLongInput.ok, false);
  if (!tooLongInput.ok) {
    assert.equal(tooLongInput.error.code, "INPUT_TOO_LONG");
  }

  // DST Gap (America/New_York 2026-03-08T02:30:00)
  const dstGap = parseDateFormatterTextInput(
    "2026-03-08T02:30:00",
    "America/New_York",
  );
  assert.equal(dstGap.ok, false);
  if (!dstGap.ok) assert.equal(dstGap.error.code, "DST_GAP");

  // DST Overlap (America/New_York 2026-11-01T01:30:00)
  const dstOverlap = parseDateFormatterTextInput(
    "2026-11-01T01:30:00",
    "America/New_York",
  );
  assert.equal(dstOverlap.ok, true);
  if (dstOverlap.ok) {
    assert.equal(dstOverlap.dstCandidates?.length, 2);
  }

  // Structured input leap second rejected
  const leapStruct = parseDateFormatterStructuredInput(
    {
      year: 2026,
      month: 12,
      day: 29,
      hour: 23,
      minute: 59,
      second: 60,
      millisecond: 0,
    },
    "UTC",
  );
  assert.equal(leapStruct.ok, false);
  if (!leapStruct.ok)
    assert.equal(leapStruct.error.code, "LEAP_SECOND_UNSUPPORTED");
});

test("Native Intl.DateTimeFormat builder, snippet generator, and Batch mode + RFC 4180 CSV/JSON export", () => {
  const sample = Date.UTC(2026, 11, 29, 18, 18, 0);
  const intlRes = buildIntlFormatResult(sample, {
    locale: "en-US",
    timeZone: "UTC",
    dateStyle: "medium",
    timeStyle: "short",
    hourCycle: "h23",
    calendar: "gregory",
    timeZoneName: "short",
  });
  assert.equal(intlRes.ok, true);
  if (intlRes.ok) {
    assert.ok(intlRes.formatted.includes("2026"));
    assert.ok(intlRes.snippet.includes("new Intl.DateTimeFormat"));
    assert.equal(intlRes.comparisons.length, 5);
    assert.ok(
      intlRes.warnings.some(
        (w) => w.code === "INTL_TIMEZONE_NAME_IGNORED_WITH_STYLE",
      ),
    );
  }

  // Batch with UTF-8 BOM, CRLF/LF/CR, comment line, invalid line, formula-injection pattern
  const batchText =
    "\uFEFF# secret comment line\r\n1798568280\n2026-02-29\r2024-12-30T12:00:00Z";
  const batchRes = formatDateBatch(batchText, {
    mode: "pattern",
    sourceTimeZone: "UTC",
    targetTimeZone: "UTC",
    locale: "en-US",
    dialect: "dayjs-moment",
    pattern: "[=SUM(A1)] YYYY-MM-DD",
    ignoreComments: true,
  });
  assert.equal(batchRes.ok, true);
  if (batchRes.ok) {
    assert.equal(batchRes.bomStripped, true);
    assert.equal(batchRes.okCount, 2);
    assert.equal(batchRes.errorCount, 1);
    assert.equal(batchRes.rows[0].line, 2);
    assert.equal(batchRes.rows[1].line, 3);
    assert.equal(batchRes.rows[1].status, "error");
    assert.equal(batchRes.rows[2].line, 4);

    const csv = serializeDateFormatterBatchCsv(batchRes);
    assert.ok(!csv.startsWith("\uFEFF"), "CSV must not contain UTF-8 BOM");
    assert.ok(!csv.includes("\r\n"), "CSV must use LF-only line endings");
    assert.ok(
      csv.includes("'=SUM(A1)"),
      "CSV must neutralize formula injection",
    );
    assert.ok(
      !csv.includes("secret comment line"),
      "CSV must not leak comments",
    );

    const json = serializeDateFormatterBatchJson(batchRes);
    const parsedJson = JSON.parse(json);
    assert.equal(parsedJson.summary.okCount, 2);
    assert.equal(parsedJson.summary.errorCount, 1);
  }

  // Batch limits
  const tooManyLines = formatDateBatch(
    "0\n".repeat(MAX_FORMATTER_BATCH_LINES + 1),
    {
      mode: "pattern",
      sourceTimeZone: "UTC",
      targetTimeZone: "UTC",
      locale: "en-US",
      dialect: "dayjs-moment",
      pattern: "YYYY",
    },
  );
  assert.equal(tooManyLines.ok, false);
  if (!tooManyLines.ok) {
    assert.equal(tooManyLines.error.code, "BATCH_TOO_MANY_LINES");
  }

  const tooLargeBytes = formatDateBatch(
    "0".repeat(MAX_FORMATTER_BATCH_BYTES + 10),
    {
      mode: "pattern",
      sourceTimeZone: "UTC",
      targetTimeZone: "UTC",
      locale: "en-US",
      dialect: "dayjs-moment",
      pattern: "YYYY",
    },
  );
  assert.equal(tooLargeBytes.ok, false);
  if (!tooLargeBytes.ok) {
    assert.equal(tooLargeBytes.error.code, "BATCH_TOO_LARGE");
  }
});

test("TimeToolLinkState supports date-formatter sourceTool", () => {
  const state = createTimeToolLinkState(
    Date.UTC(2026, 11, 29, 18, 18, 0),
    "date-formatter",
    "Date Formatter",
  );
  assert.equal(isValidTimeToolLinkState(state), true);
  assert.equal(state.sourceTool, "date-formatter");
});

test("UI workbench mounts cleanly in empty state, consumes TimeToolLinkState, and writes zero storage", async () => {
  const dom = new JSDOM(
    "<!doctype html><html><body><div id='root'></div></body></html>",
    { url: "https://example.test/#/tools/date-formatter" },
  );
  const origWindow = globalThis.window;
  const origDocument = globalThis.document;
  const origHTMLElement = globalThis.HTMLElement;
  const origNode = globalThis.Node;
  const origLocalStorage = globalThis.localStorage;
  const origSessionStorage = globalThis.sessionStorage;

  let storageWriteCount = 0;
  const spyStorage = {
    getItem: () => null,
    setItem: () => {
      storageWriteCount += 1;
    },
    removeItem: () => {
      storageWriteCount += 1;
    },
    clear: () => {
      storageWriteCount += 1;
    },
    key: () => null,
    length: 0,
  };

  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.HTMLElement = dom.window.HTMLElement;
  globalThis.Node = dom.window.Node;
  globalThis.localStorage = spyStorage;
  globalThis.sessionStorage = spyStorage;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  globalThis.matchMedia = () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  });

  const { createRoot } = await import("react-dom/client");
  const rootEl = document.getElementById("root");
  const root = createRoot(rootEl);

  try {
    // 1. Mount clean empty state
    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/tools/date-formatter"] },
          createElement(
            Routes,
            null,
            createElement(Route, {
              path: "/tools/date-formatter",
              element: createElement(DateFormatterPage),
            }),
          ),
        ),
      );
    });

    // Clear button should be disabled in initial clean state
    const clearBtn = [...document.querySelectorAll("button")].find(
      (b) =>
        b.textContent?.includes("Clear") || b.textContent?.includes("清空"),
    );
    assert.ok(clearBtn, "Clear button must exist");
    assert.equal(
      clearBtn.disabled,
      true,
      "Clear must be disabled in clean state",
    );

    // No primary output should be rendered yet (never auto-fills examples)
    assert.equal(
      document.querySelector('[data-testid="df-primary-output"]'),
      null,
    );
    assert.equal(
      storageWriteCount,
      0,
      "Zero localStorage/sessionStorage writes",
    );

    await act(async () => {
      root.unmount();
    });

    // 2. Mount with incoming TimeToolLinkState
    const root2 = createRoot(rootEl);
    const linkState = createTimeToolLinkState(
      Date.UTC(2026, 0, 2, 12, 34, 56),
      "unix-timestamp",
      "Unix Timestamp",
    );
    await act(async () => {
      root2.render(
        createElement(
          MemoryRouter,
          {
            initialEntries: [
              { pathname: "/tools/date-formatter", state: linkState },
            ],
          },
          createElement(
            Routes,
            null,
            createElement(Route, {
              path: "/tools/date-formatter",
              element: createElement(DateFormatterPage),
            }),
          ),
        ),
      );
    });

    const primaryOut = document.querySelector(
      '[data-testid="df-primary-output"]',
    );
    assert.ok(primaryOut, "Incoming TimeToolLinkState should render output");
    assert.ok(primaryOut.textContent?.includes("2026-01-02"));
    assert.equal(storageWriteCount, 0, "Zero storage writes after link state");

    await act(async () => {
      root2.unmount();
    });
  } finally {
    globalThis.window = origWindow;
    globalThis.document = origDocument;
    globalThis.HTMLElement = origHTMLElement;
    globalThis.Node = origNode;
    globalThis.localStorage = origLocalStorage;
    globalThis.sessionStorage = origSessionStorage;
    dom.window.close();
  }
});

test("Static privacy & security audit: zero Date.parse / eval / new Function / dangerouslySetInnerHTML / console.log / persistence", () => {
  const files = [
    resolve("src/utils/time/dateFormatter.ts"),
    resolve("src/features/date-formatter/DateFormatterPage.tsx"),
    resolve("src/features/date-formatter/i18n.ts"),
  ];
  const forbiddenPatterns = [
    /Date\.parse\s*\(/,
    /\beval\s*\(/,
    /new\s+Function\s*\(/,
    /dangerouslySetInnerHTML/,
    /console\.log\s*\(/,
    /localStorage\./,
    /sessionStorage\./,
    /indexedDB/,
    /fetch\s*\(/,
  ];

  for (const file of files) {
    const content = readFileSync(file, "utf8");
    for (const pattern of forbiddenPatterns) {
      assert.equal(
        pattern.test(content),
        false,
        `Forbidden pattern ${pattern} found in ${file}`,
      );
    }
  }
});
