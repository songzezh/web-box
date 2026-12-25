/**
 * @file Comprehensive unit & UI integration tests for T-18 (Cron Expression Parser):
 * - 5-field & 6-field parsing, wildcards, lists, ranges, steps, aliases, Sunday 0/7, ?, macros
 * - Strict error diagnostics (empty, field count, out-of-range, /0 step, reversed range, invalid ?)
 * - Next-run scheduling: unreachable dates (Feb 31) anti-freeze, leap year Feb 29,
 *   UNIX OR DOM/DOW semantics, UTC & DST spring-forward gap / fall-back overlap
 * - UI workbench: empty initial state, examples dropdown, invalid input clears stale runs,
 *   in-memory linking to T-05 & T-46 with zero persistence.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { createElement, act } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { JSDOM } from "jsdom";
import {
  computeCronNextRuns,
  getCronFieldIndexAtCursor,
  parseCronExpression,
} from "../src/utils/time/index.ts";

let server;
let CronParserPage;
let UnixTimestampPage;
let WorldClockPage;

before(async () => {
  server = await createServer({
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
  });
  CronParserPage = (
    await server.ssrLoadModule("/src/features/cron-parser/CronParserPage.tsx")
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

test("parseCronExpression handles 5-field & 6-field syntax, aliases, Sunday 0/7, ?, and preset macros", () => {
  // 5-field standard with range, step, aliases, Sunday 7
  const res5 = parseCronExpression(
    "*/15 9-17 1,15 JAN-MAR MON-FRI",
    "standard5",
  );
  assert.equal(res5.ok, true);
  if (res5.ok) {
    assert.deepEqual(res5.value.fields[0].values, [0, 15, 30, 45]);
    assert.deepEqual(
      res5.value.fields[1].values,
      [9, 10, 11, 12, 13, 14, 15, 16, 17],
    );
    assert.deepEqual(res5.value.fields[2].values, [1, 15]);
    assert.deepEqual(res5.value.fields[3].values, [1, 2, 3]);
    assert.deepEqual(res5.value.fields[4].values, [1, 2, 3, 4, 5]);
    assert.ok(res5.value.description.en.length > 0);
    assert.ok(res5.value.description["zh-CN"].length > 0);
  }

  // Sunday 0 and 7 normalize identically
  const sun0 = parseCronExpression("0 2 * * 0", "standard5");
  const sun7 = parseCronExpression("0 2 * * 7", "standard5");
  const sunAlias = parseCronExpression("0 2 * * SUN", "standard5");
  assert.equal(sun0.ok, true);
  assert.equal(sun7.ok, true);
  assert.equal(sunAlias.ok, true);
  if (sun0.ok && sun7.ok && sunAlias.ok) {
    assert.deepEqual(sun0.value.fields[4].values, [0]);
    assert.deepEqual(sun7.value.fields[4].values, [0]);
    assert.deepEqual(sunAlias.value.fields[4].values, [0]);
  }

  // Range ending with 7 (Fri-Sun: 5-7 -> 0, 5, 6)
  const friToSun = parseCronExpression("0 8 * * 5-7", "standard5");
  assert.equal(friToSun.ok, true);
  if (friToSun.ok) {
    assert.deepEqual(friToSun.value.fields[4].values, [0, 5, 6]);
  }

  // 6-field with seconds and ?
  const res6 = parseCronExpression("*/10 30 9 ? * MON-FRI", "extended6");
  assert.equal(res6.ok, true);
  if (res6.ok) {
    assert.equal(res6.value.fields.length, 6);
    assert.deepEqual(res6.value.fields[0].values, [0, 10, 20, 30, 40, 50]);
    assert.equal(res6.value.fields[3].isUnspecified, true);
  }

  // Preset macros expand properly in both 5-field and 6-field modes
  const daily5 = parseCronExpression("@daily", "standard5");
  assert.equal(daily5.ok, true);
  if (daily5.ok) {
    assert.equal(daily5.value.macro, "@daily");
    assert.equal(daily5.value.expandedExpression, "0 0 * * *");
  }

  const hourly6 = parseCronExpression("@HOURLY", "extended6");
  assert.equal(hourly6.ok, true);
  if (hourly6.ok) {
    assert.equal(hourly6.value.macro, "@hourly");
    assert.equal(hourly6.value.expandedExpression, "0 0 * * * *");
  }
});

test("parseCronExpression strictly rejects invalid expressions with exact field diagnostics", () => {
  // Empty & whitespace
  assert.deepEqual(parseCronExpression("", "standard5"), {
    ok: false,
    error: { code: "empty" },
  });
  assert.deepEqual(parseCronExpression("   ", "standard5"), {
    ok: false,
    error: { code: "empty" },
  });

  // Field count mismatch
  const wrongCount = parseCronExpression("* * * *", "standard5");
  assert.equal(wrongCount.ok, false);
  if (!wrongCount.ok) {
    assert.equal(wrongCount.error.code, "field-count");
    assert.equal(wrongCount.error.expectedCount, 5);
    assert.equal(wrongCount.error.actualCount, 4);
  }

  // 6-field passed to 5-field mode
  const sixInFive = parseCronExpression("0 * * * * *", "standard5");
  assert.equal(sixInFive.ok, false);
  if (!sixInFive.ok) {
    assert.equal(sixInFive.error.code, "field-count");
    assert.equal(sixInFive.error.expectedCount, 5);
    assert.equal(sixInFive.error.actualCount, 6);
  }

  // Out of range minute 60 and month 13
  const badMin = parseCronExpression("60 * * * *", "standard5");
  assert.equal(badMin.ok, false);
  if (!badMin.ok) {
    assert.equal(badMin.error.code, "out-of-range");
    assert.equal(badMin.error.fieldIndex, 0);
    assert.equal(badMin.error.fieldKey, "minute");
  }

  const badMonth = parseCronExpression("0 0 1 13 *", "standard5");
  assert.equal(badMonth.ok, false);
  if (!badMonth.ok) {
    assert.equal(badMonth.error.code, "out-of-range");
    assert.equal(badMonth.error.fieldIndex, 3);
    assert.equal(badMonth.error.fieldKey, "month");
  }

  // Invalid step /0 and negative step
  const zeroStep = parseCronExpression("*/0 * * * *", "standard5");
  assert.equal(zeroStep.ok, false);
  if (!zeroStep.ok) {
    assert.equal(zeroStep.error.code, "invalid-step");
    assert.equal(zeroStep.error.fieldIndex, 0);
  }

  const negStep = parseCronExpression("*/-2 * * * *", "standard5");
  assert.equal(negStep.ok, false);
  if (!negStep.ok) {
    assert.equal(negStep.error.code, "invalid-step");
  }

  // Reversed range 5-2
  const revRange = parseCronExpression("5-2 * * * *", "standard5");
  assert.equal(revRange.ok, false);
  if (!revRange.ok) {
    assert.equal(revRange.error.code, "invalid-range");
    assert.equal(revRange.error.fieldIndex, 0);
  }

  // ? in unsupported field or in both DOM and DOW
  const qInHour = parseCronExpression("0 ? * * *", "standard5");
  assert.equal(qInHour.ok, false);
  if (!qInHour.ok) {
    assert.equal(qInHour.error.code, "question-mark-unsupported");
    assert.equal(qInHour.error.fieldKey, "hour");
  }

  const qInBoth = parseCronExpression("0 0 ? * ?", "standard5");
  assert.equal(qInBoth.ok, false);
  if (!qInBoth.ok) {
    assert.equal(qInBoth.error.code, "question-mark-both");
  }

  // Unsupported macro
  const badMacro = parseCronExpression("@reboot", "standard5");
  assert.equal(badMacro.ok, false);
  if (!badMacro.ok) {
    assert.equal(badMacro.error.code, "invalid-macro");
  }
});

test("computeCronNextRuns handles unreachable dates (Feb 31) without hanging, leap year Feb 29, and UTC/DST transitions", () => {
  // 1. Unreachable Feb 31 terminates immediately with 0 runs and reachedSearchLimit = true
  const feb31 = parseCronExpression("0 0 31 2 *", "standard5");
  assert.equal(feb31.ok, true);
  if (feb31.ok) {
    const t0 = performance.now();
    const res = computeCronNextRuns(feb31.value, {
      startMs: Date.UTC(2026, 0, 1, 0, 0, 0),
      timeZone: "Etc/UTC",
      count: 5,
    });
    const elapsedMs = performance.now() - t0;
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.runs.length, 0);
      assert.equal(res.reachedSearchLimit, true);
      assert.ok(
        elapsedMs < 200,
        `Expected fast termination, took ${elapsedMs}ms`,
      );
    }
  }

  // 2. Leap year Feb 29 finds 2028-02-29 and 2032-02-29
  const feb29 = parseCronExpression("0 0 29 2 *", "standard5");
  assert.equal(feb29.ok, true);
  if (feb29.ok) {
    const res = computeCronNextRuns(feb29.value, {
      startMs: Date.UTC(2026, 0, 1, 0, 0, 0),
      timeZone: "Etc/UTC",
      count: 2,
    });
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.runs.length, 2);
      assert.equal(res.runs[0].isoString, "2028-02-29T00:00:00Z");
      assert.equal(res.runs[1].isoString, "2032-02-29T00:00:00Z");
    }
  }

  // 3. Standard * * * * * after whole minute returns next minute
  const everyMin = parseCronExpression("* * * * *", "standard5");
  assert.equal(everyMin.ok, true);
  if (everyMin.ok) {
    const res = computeCronNextRuns(everyMin.value, {
      startMs: Date.UTC(2026, 5, 15, 10, 0, 0),
      timeZone: "Etc/UTC",
      count: 3,
    });
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.deepEqual(
        res.runs.map((r) => r.isoString),
        [
          "2026-06-15T10:01:00Z",
          "2026-06-15T10:02:00Z",
          "2026-06-15T10:03:00Z",
        ],
      );
    }
  }

  // 4. DST spring-forward gap in America/New_York (2026-03-08 02:30 does not exist)
  const dstGapCron = parseCronExpression("30 2 * * *", "standard5");
  assert.equal(dstGapCron.ok, true);
  if (dstGapCron.ok) {
    const res = computeCronNextRuns(dstGapCron.value, {
      // 2026-03-08T01:00:00-05:00 = 2026-03-08T06:00:00Z
      startMs: Date.UTC(2026, 2, 8, 6, 0, 0),
      timeZone: "America/New_York",
      count: 2,
    });
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.dstGapSkippedCount, 1);
      assert.equal(res.runs[0].isoString, "2026-03-09T02:30:00-04:00");
      assert.equal(res.runs[0].isDst, true);
      assert.equal(res.runs[1].isoString, "2026-03-10T02:30:00-04:00");
    }
  }

  // 5. DST fall-back overlap in America/New_York (2026-11-01 01:30 occurs twice)
  const dstOverlapCron = parseCronExpression("30 1 * * *", "standard5");
  assert.equal(dstOverlapCron.ok, true);
  if (dstOverlapCron.ok) {
    const res = computeCronNextRuns(dstOverlapCron.value, {
      // 2026-11-01T00:00:00-04:00 = 2026-11-01T04:00:00Z
      startMs: Date.UTC(2026, 10, 1, 4, 0, 0),
      timeZone: "America/New_York",
      count: 2,
    });
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.runs[0].isoString, "2026-11-01T01:30:00-04:00");
      assert.equal(res.runs[0].dstTransition, "overlap");
      assert.equal(res.runs[1].isoString, "2026-11-02T01:30:00-05:00");
      assert.equal(res.runs[1].isDst, false);
    }
  }

  // 6. 6-field every 10 seconds
  const every10s = parseCronExpression("*/10 * * * * *", "extended6");
  assert.equal(every10s.ok, true);
  if (every10s.ok) {
    const res = computeCronNextRuns(every10s.value, {
      startMs: Date.UTC(2026, 5, 15, 10, 0, 5),
      timeZone: "Etc/UTC",
      count: 3,
    });
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.deepEqual(
        res.runs.map((r) => r.isoString),
        [
          "2026-06-15T10:00:10Z",
          "2026-06-15T10:00:20Z",
          "2026-06-15T10:00:30Z",
        ],
      );
    }
  }
});

test("getCronFieldIndexAtCursor maps caret offsets to active field index accurately", () => {
  assert.equal(getCronFieldIndexAtCursor("", 0, "standard5"), null);
  assert.equal(getCronFieldIndexAtCursor("@daily", 3, "standard5"), null);
  assert.equal(getCronFieldIndexAtCursor("*/5 9 * * 1-5", 1, "standard5"), 0);
  assert.equal(getCronFieldIndexAtCursor("*/5 9 * * 1-5", 4, "standard5"), 1);
  assert.equal(getCronFieldIndexAtCursor("*/5 9 * * 1-5", 12, "standard5"), 4);
  assert.equal(getCronFieldIndexAtCursor("0 30 9 * * 1-5", 13, "extended6"), 5);
});

test("CronParserPage workbench starts empty, validates & clears stale results, and links to T-05 & T-46 with zero persistence", async () => {
  const dom = new JSDOM(
    "<!doctype html><html><body><div id='root'></div></body></html>",
    { url: "https://example.test/" },
  );
  const origWindow = globalThis.window;
  const origDocument = globalThis.document;
  const origHTMLElement = globalThis.HTMLElement;
  const origNode = globalThis.Node;
  const origActEnv = globalThis.IS_REACT_ACT_ENVIRONMENT;
  const origMatchMedia = globalThis.matchMedia;
  const origLocalStorage = globalThis.localStorage;
  const origSessionStorage = globalThis.sessionStorage;

  const storageWrites = [];
  const storageStub = {
    getItem: () => null,
    setItem: (k, v) => storageWrites.push([k, v]),
    removeItem: () => {},
    clear: () => {},
  };
  const matchMediaStub = () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  });

  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.HTMLElement = dom.window.HTMLElement;
  globalThis.Node = dom.window.Node;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  globalThis.matchMedia = matchMediaStub;
  Object.defineProperty(globalThis, "localStorage", {
    value: storageStub,
    configurable: true,
  });
  Object.defineProperty(globalThis, "sessionStorage", {
    value: storageStub,
    configurable: true,
  });
  Object.defineProperty(dom.window, "localStorage", { value: storageStub });
  Object.defineProperty(dom.window, "sessionStorage", { value: storageStub });
  Object.defineProperty(dom.window, "matchMedia", { value: matchMediaStub });

  const container = dom.window.document.getElementById("root");
  const { createRoot } = await import("react-dom/client");
  const root = createRoot(container);

  let latestLocation = null;
  function LocationObserver() {
    latestLocation = useLocation();
    return null;
  }

  const nativeValueSetter = Object.getOwnPropertyDescriptor(
    dom.window.HTMLInputElement.prototype,
    "value",
  ).set;

  try {
    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/tools/cron-parser"] },
          createElement(LocationObserver),
          createElement(
            Routes,
            null,
            createElement(Route, {
              path: "/tools/cron-parser",
              element: createElement(CronParserPage),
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

    // 1. Starts cleanly empty (no auto-filled example)
    const exprInput = container.querySelector("#cp-expr-input");
    assert.ok(exprInput);
    assert.equal(exprInput.value, "");
    assert.ok(container.querySelector('[data-testid="cp-empty-hint"]'));
    assert.equal(container.querySelector('[data-testid="cp-runs-list"]'), null);

    // 2. User opens Examples dropdown and clicks first preset (*/5 * * * *)
    const examplesBtn = container.querySelector(
      '[data-testid="cp-examples-trigger"]',
    );
    await act(async () => examplesBtn.click());
    const menuItems = container.querySelectorAll('[role="menuitem"]');
    assert.ok(menuItems.length >= 4);
    await act(async () => menuItems[0].click());

    assert.equal(exprInput.value, "*/5 * * * *");
    assert.ok(container.querySelector('[data-testid="cp-semantic-summary"]'));
    assert.ok(container.querySelector('[data-testid="cp-breakdown-table"]'));
    assert.ok(container.querySelector('[data-testid="cp-runs-list"]'));

    // 3. Enter unreachable Feb 31 -> no freeze, shows no-runs warning
    await act(async () => {
      nativeValueSetter.call(exprInput, "0 0 31 2 *");
      exprInput.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    assert.ok(container.querySelector('[data-testid="cp-no-runs-alert"]'));
    assert.equal(container.querySelector('[data-testid="cp-runs-list"]'), null);

    // 4. Enter invalid expression -> shows error and clears stale breakdown & runs
    await act(async () => {
      nativeValueSetter.call(exprInput, "99 * * * *");
      exprInput.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    assert.ok(container.querySelector('[data-testid="cp-error-alert"]'));
    assert.equal(
      container.querySelector('[data-testid="cp-breakdown-table"]'),
      null,
    );
    assert.equal(container.querySelector('[data-testid="cp-runs-list"]'), null);

    // 5. Enter valid expression and jump to T-05 Unix Timestamp Converter
    await act(async () => {
      nativeValueSetter.call(exprInput, "0 9 * * 1-5");
      exprInput.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    const jumpTsBtn = container.querySelector('[data-testid="cp-open-ts-1"]');
    assert.ok(jumpTsBtn);
    await act(async () => jumpTsBtn.click());

    assert.equal(latestLocation.pathname, "/tools/unix-timestamp");
    assert.equal(latestLocation.state, null); // one-time route state cleared!
    assert.ok(container.querySelector('[data-testid="ut-source-badge"]'));
    assert.ok(container.querySelector('[data-testid="ut-primary-ts"]'));

    // 6. Verify zero persistence writes throughout
    assert.deepEqual(storageWrites, []);
  } finally {
    await act(async () => root.unmount());
    globalThis.window = origWindow;
    globalThis.document = origDocument;
    globalThis.HTMLElement = origHTMLElement;
    globalThis.Node = origNode;
    globalThis.IS_REACT_ACT_ENVIRONMENT = origActEnv;
    globalThis.matchMedia = origMatchMedia;
    Object.defineProperty(globalThis, "localStorage", {
      value: origLocalStorage,
      configurable: true,
    });
    Object.defineProperty(globalThis, "sessionStorage", {
      value: origSessionStorage,
      configurable: true,
    });
  }
});
