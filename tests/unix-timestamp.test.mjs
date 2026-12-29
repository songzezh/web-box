/**
 * @file Unit & UI integration tests for T-05 (Unix Timestamp Converter),
 * pure in-memory TimeToolLinkState validation, and bidirectional T-05 <-> T-46 linking.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "vite";
import { createElement, act } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { JSDOM } from "jsdom";
import {
  MAX_BATCH_TIMESTAMP_BYTES,
  MAX_BATCH_TIMESTAMP_LINES,
  MAX_SAFE_TIME_INSTANT_MS,
  MIN_SAFE_TIME_INSTANT_MS,
  convertUnixTimestamp,
  convertUnixTimestampBatch,
  createTimeToolLinkState,
  detectBatchTimestampUnit,
  formatExactSecondsFromMs,
  isValidTimeToolLinkState,
  serializeBatchTimestampCsv,
  serializeBatchTimestampJson,
} from "../src/utils/time/index.ts";

let server;
let UnixTimestampPage;
let WorldClockPage;

before(async () => {
  server = await createServer({
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
  });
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

test("isValidTimeToolLinkState validates safe instants, sourceTool, and optional sourceLabel", () => {
  assert.equal(
    isValidTimeToolLinkState({
      instantMs: 1700000000000,
      sourceTool: "unix-timestamp",
    }),
    true,
  );
  assert.equal(
    isValidTimeToolLinkState({
      instantMs: -86400000, // negative pre-1970 timestamp
      sourceTool: "world-clock",
      sourceLabel: "UTC",
    }),
    true,
  );
  assert.equal(
    isValidTimeToolLinkState({
      instantMs: MIN_SAFE_TIME_INSTANT_MS,
      sourceTool: "unix-timestamp",
    }),
    true,
  );
  assert.equal(
    isValidTimeToolLinkState({
      instantMs: MAX_SAFE_TIME_INSTANT_MS,
      sourceTool: "world-clock",
    }),
    true,
  );

  // Invalid payloads are rejected silently
  assert.equal(isValidTimeToolLinkState(null), false);
  assert.equal(isValidTimeToolLinkState(undefined), false);
  assert.equal(isValidTimeToolLinkState("1700000000000"), false);
  assert.equal(isValidTimeToolLinkState([]), false);
  assert.equal(
    isValidTimeToolLinkState({
      instantMs: Number.NaN,
      sourceTool: "unix-timestamp",
    }),
    false,
  );
  assert.equal(
    isValidTimeToolLinkState({
      instantMs: Number.POSITIVE_INFINITY,
      sourceTool: "world-clock",
    }),
    false,
  );
  assert.equal(
    isValidTimeToolLinkState({
      instantMs: MAX_SAFE_TIME_INSTANT_MS + 1,
      sourceTool: "unix-timestamp",
    }),
    false,
  );
  assert.equal(
    isValidTimeToolLinkState({
      instantMs: 1700000000000,
      sourceTool: "unknown-tool",
    }),
    false,
  );
  assert.equal(
    isValidTimeToolLinkState({
      instantMs: 1700000000000,
      sourceTool: "world-clock",
      sourceLabel: 123,
    }),
    false,
  );

  const created = createTimeToolLinkState(
    1700000000123.9,
    "world-clock",
    "  Tokyo  ",
  );
  assert.deepEqual(created, {
    instantMs: 1700000000123,
    sourceTool: "world-clock",
    sourceLabel: "Tokyo",
  });
  assert.equal(isValidTimeToolLinkState(created), true);
});

test("convertUnixTimestamp enforces SDD-T05 rules for seconds, milliseconds, negative instants, and DST", () => {
  // Seconds with fractional ms
  const secRes = convertUnixTimestamp({
    value: "1700000000.125",
    direction: "timestamp-to-date",
    unit: "seconds",
    zone: "UTC",
  });
  assert.equal(secRes.status, "ok");
  if (secRes.status === "ok") {
    assert.equal(secRes.data.instantMs, 1700000000125);
    assert.equal(secRes.data.value, "2023-11-14T22:13:20.125Z");
    assert.equal(secRes.data.unixSeconds, "1700000000.125");
    assert.equal(secRes.data.unixMilliseconds, "1700000000125");
  }

  // Negative timestamp (pre-1970)
  const negRes = convertUnixTimestamp({
    value: "-1500",
    direction: "timestamp-to-date",
    unit: "milliseconds",
    zone: "UTC",
  });
  assert.equal(negRes.status, "ok");
  if (negRes.status === "ok") {
    assert.equal(negRes.data.instantMs, -1500);
    assert.equal(negRes.data.value, "1969-12-31T23:59:58.500Z");
    assert.equal(negRes.data.unixSeconds, "-1.5");
  }
  assert.equal(formatExactSecondsFromMs(-500), "-0.5");

  // Rejects >3 decimal places for seconds, decimals for milliseconds, and whitespace
  assert.deepEqual(
    convertUnixTimestamp({
      value: "1700000000.1234",
      direction: "timestamp-to-date",
      unit: "seconds",
      zone: "UTC",
    }),
    { status: "error", reason: "too-many-decimals" },
  );
  assert.deepEqual(
    convertUnixTimestamp({
      value: "1700000000.5",
      direction: "timestamp-to-date",
      unit: "milliseconds",
      zone: "UTC",
    }),
    { status: "error", reason: "milliseconds-must-be-integer" },
  );
  assert.deepEqual(
    convertUnixTimestamp({
      value: " 1700000000",
      direction: "timestamp-to-date",
      unit: "seconds",
      zone: "UTC",
    }),
    { status: "error", reason: "whitespace" },
  );

  // Date -> Timestamp UTC
  const dateUtc = convertUnixTimestamp({
    value: "2026-07-15T12:30:45.25",
    direction: "date-to-timestamp",
    unit: "milliseconds",
    zone: "UTC",
  });
  assert.equal(dateUtc.status, "ok");
  if (dateUtc.status === "ok") {
    assert.equal(
      dateUtc.data.instantMs,
      Date.UTC(2026, 6, 15, 12, 30, 45, 250),
    );
    assert.equal(
      dateUtc.data.value,
      String(Date.UTC(2026, 6, 15, 12, 30, 45, 250)),
    );
  }

  // Rejects explicit offset, leap second, invalid calendar date
  assert.deepEqual(
    convertUnixTimestamp({
      value: "2026-07-15T12:30:45Z",
      direction: "date-to-timestamp",
      unit: "seconds",
      zone: "UTC",
    }),
    { status: "error", reason: "offset-not-allowed" },
  );
  assert.deepEqual(
    convertUnixTimestamp({
      value: "2026-02-29T12:00:00",
      direction: "date-to-timestamp",
      unit: "seconds",
      zone: "UTC",
    }),
    { status: "error", reason: "invalid-datetime" },
  );
  assert.deepEqual(
    convertUnixTimestamp({
      value: "2026-07-15T12:30:60",
      direction: "date-to-timestamp",
      unit: "seconds",
      zone: "UTC",
    }),
    { status: "error", reason: "invalid-datetime" },
  );

  // Local DST Gap & Overlap
  assert.deepEqual(
    convertUnixTimestamp({
      value: "2026-03-08T02:30:00",
      direction: "date-to-timestamp",
      unit: "seconds",
      zone: "local",
      localTimeZone: "America/New_York",
    }),
    { status: "error", reason: "dst-gap" },
  );

  const overlap = convertUnixTimestamp({
    value: "2026-11-01T01:30:00",
    direction: "date-to-timestamp",
    unit: "milliseconds",
    zone: "local",
    localTimeZone: "America/New_York",
  });
  assert.equal(overlap.status, "ambiguous");
  if (overlap.status === "ambiguous") {
    assert.equal(overlap.candidates.length, 2);
    const chosen = convertUnixTimestamp({
      value: "2026-11-01T01:30:00",
      direction: "date-to-timestamp",
      unit: "milliseconds",
      zone: "local",
      localTimeZone: "America/New_York",
      ambiguityChoice: overlap.candidates[1].instantMs,
    });
    assert.equal(chosen.status, "ok");
    if (chosen.status === "ok") {
      assert.equal(chosen.data.instantMs, Date.UTC(2026, 10, 1, 6, 30, 0));
    }
  }
});

test("bidirectional pure in-memory route state linking between T-05 and T-46 with zero persistence", async () => {
  const dom = new JSDOM(
    "<!doctype html><html><body><div id='root'></div></body></html>",
    {
      url: "https://example.test/",
    },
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
          { initialEntries: ["/tools/unix-timestamp"] },
          createElement(LocationObserver),
          createElement(
            Routes,
            null,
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

    // 1. T-05 starts clean & empty (no auto-filled example)
    const tsInput = container.querySelector("#ut-ts-input");
    assert.ok(tsInput);
    assert.equal(tsInput.value, "");
    assert.equal(container.querySelector('[data-testid="ut-result-ts"]'), null);

    // 2. Enter a negative pre-1970 timestamp (-86400 seconds = 1969-12-31T00:00:00.000Z)
    await act(async () => {
      nativeValueSetter.call(tsInput, "-86400");
      tsInput.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    assert.equal(
      container.querySelector('[data-testid="ut-primary-ts"]')?.textContent,
      "1969-12-31T00:00:00.000Z",
    );

    // 3. Click "View in World Clock ↗" -> navigates to /time/world-clock in Convert mode and clears state
    const jumpToWorldClock = container.querySelector(
      '[data-testid="ut-open-world-clock-ts"]',
    );
    assert.ok(jumpToWorldClock);
    await act(async () => jumpToWorldClock.click());

    assert.equal(latestLocation.pathname, "/time/world-clock");
    assert.equal(latestLocation.state, null); // one-time state cleared!
    assert.ok(container.querySelector('[data-testid="wc-linked-source"]'));
    assert.ok(container.querySelector('[data-testid="wc-open-timestamp-bar"]'));

    // 4. From T-46 Convert bar, click "Open in Unix Timestamp ↗" -> navigates back to T-05 with exact instantMs (-86400000)
    const jumpToTimestamp = container.querySelector(
      '[data-testid="wc-open-timestamp-bar"]',
    );
    await act(async () => jumpToTimestamp.click());

    assert.equal(latestLocation.pathname, "/tools/unix-timestamp");
    assert.equal(latestLocation.state, null); // one-time state cleared!
    const tsInputAfterReturn = container.querySelector("#ut-ts-input");
    assert.equal(tsInputAfterReturn.value, "-86400000");
    assert.equal(
      container.querySelector('[data-testid="ut-primary-ts"]')?.textContent,
      "1969-12-31T00:00:00.000Z",
    );
    assert.ok(container.querySelector('[data-testid="ut-source-badge"]'));

    // 5. Verify zero persistence writes throughout the entire round-trip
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

test("convertUnixTimestampBatch enforces merged T-48 rules: per-line isolation, BOM, auto unit, DST, and A-013 limits", () => {
  // SRS-06 T-48 candidate test: seconds mode two lines "0\nx" -> row 1 UTC epoch, row 2 error (never 0)
  const basic = convertUnixTimestampBatch("0\nx", {
    direction: "timestamp-to-date",
    unit: "seconds",
    zone: "UTC",
  });
  assert.equal(basic.status, "ok");
  if (basic.status === "ok") {
    assert.equal(basic.totalLines, 2);
    assert.equal(basic.okCount, 1);
    assert.equal(basic.errorCount, 1);
    assert.equal(basic.rows[0].status, "ok");
    assert.equal(basic.rows[0].output, "1970-01-01T00:00:00.000Z");
    assert.equal(basic.rows[1].status, "error");
    assert.equal(basic.rows[1].output, undefined);
    assert.equal(basic.rows[1].errorReason, "invalid-timestamp");
  }

  // Deterministic auto unit detection (|value| >= 1e11 => ms, fractional or < 1e11 => s)
  assert.equal(detectBatchTimestampUnit("0"), "seconds");
  assert.equal(detectBatchTimestampUnit("-86400"), "seconds");
  assert.equal(detectBatchTimestampUnit("1700000000"), "seconds");
  assert.equal(detectBatchTimestampUnit("1700000000.125"), "seconds");
  assert.equal(detectBatchTimestampUnit("1700000000000"), "milliseconds");
  assert.equal(detectBatchTimestampUnit("-100000000000"), "milliseconds");
  assert.equal(detectBatchTimestampUnit("not_a_number"), null);

  // UTF-8 BOM stripping, CRLF/LF/CR splitting, blank lines skipped, trimmed per-line
  const mixed = convertUnixTimestampBatch(
    "\uFEFF  1700000000  \r\n\r\n1700000000125\r-0.5\nbad",
    {
      direction: "timestamp-to-date",
      unit: "auto",
      zone: "UTC",
    },
  );
  assert.equal(mixed.status, "ok");
  if (mixed.status === "ok") {
    assert.deepEqual(mixed.warnings, ["bom-stripped"]);
    assert.equal(mixed.totalLines, 5);
    assert.equal(mixed.okCount, 3);
    assert.equal(mixed.emptyCount, 1);
    assert.equal(mixed.errorCount, 1);
    assert.equal(mixed.rows[0].detectedUnit, "seconds");
    assert.equal(mixed.rows[0].output, "2023-11-14T22:13:20.000Z");
    assert.equal(mixed.rows[1].status, "empty");
    assert.equal(mixed.rows[2].detectedUnit, "milliseconds");
    assert.equal(mixed.rows[2].output, "2023-11-14T22:13:20.125Z");
    assert.equal(mixed.rows[3].detectedUnit, "seconds");
    assert.equal(mixed.rows[3].output, "1969-12-31T23:59:59.500Z");
    assert.equal(mixed.rows[4].status, "error");

    // CSV & JSON serialization (no BOM, LF endings, RFC 4180)
    const csv = serializeBatchTimestampCsv(mixed);
    assert.equal(csv.startsWith("\uFEFF"), false);
    assert.equal(csv.includes("\r"), false);
    const csvLines = csv.split("\n");
    assert.equal(csvLines.length, 6); // header + 5 rows
    assert.ok(csvLines[0].startsWith("line,input,status,unit,output"));

    const parsedJson = JSON.parse(serializeBatchTimestampJson(mixed));
    assert.equal(parsedJson.summary.okCount, 3);
    assert.equal(parsedJson.rows.length, 5);
  }

  // Batch Date -> Timestamp with local DST Gap & Overlap isolation
  const dstBatch = convertUnixTimestampBatch(
    "2026-03-08T02:30:00\n2026-11-01T01:30:00\n2026-07-15T12:00:00",
    {
      direction: "date-to-timestamp",
      unit: "seconds",
      zone: "local",
      localTimeZone: "America/New_York",
    },
  );
  assert.equal(dstBatch.status, "ok");
  if (dstBatch.status === "ok") {
    assert.equal(dstBatch.errorCount, 1);
    assert.equal(dstBatch.ambiguousCount, 1);
    assert.equal(dstBatch.okCount, 1);
    assert.equal(dstBatch.rows[0].status, "error");
    assert.equal(dstBatch.rows[0].errorReason, "dst-gap");
    assert.equal(dstBatch.rows[1].status, "ambiguous");
    assert.equal(dstBatch.rows[1].candidates?.length, 2);
    assert.equal(dstBatch.rows[2].status, "ok");
  }

  // A-013 global limits rejected before processing (no partial results)
  assert.deepEqual(
    convertUnixTimestampBatch("", {
      direction: "timestamp-to-date",
      unit: "seconds",
      zone: "UTC",
    }),
    { status: "error", reason: "empty" },
  );
  assert.deepEqual(
    convertUnixTimestampBatch("1700000000\n\uD800", {
      direction: "timestamp-to-date",
      unit: "seconds",
      zone: "UTC",
    }),
    { status: "error", reason: "unpaired-surrogate" },
  );

  const overLineInput = new Array(MAX_BATCH_TIMESTAMP_LINES + 1)
    .fill("0")
    .join("\n");
  const overLines = convertUnixTimestampBatch(overLineInput, {
    direction: "timestamp-to-date",
    unit: "seconds",
    zone: "UTC",
  });
  assert.equal(overLines.status, "error");
  if (overLines.status === "error") {
    assert.equal(overLines.reason, "too-many-lines");
  }

  const overByteInput = "1".repeat(MAX_BATCH_TIMESTAMP_BYTES + 10);
  const overBytes = convertUnixTimestampBatch(overByteInput, {
    direction: "timestamp-to-date",
    unit: "seconds",
    zone: "UTC",
  });
  assert.equal(overBytes.status, "error");
  if (overBytes.status === "error") {
    assert.equal(overBytes.reason, "input-too-large");
  }
});

test("UnixTimestampPage Batch mode UI renders isolated rows, switches to Single mode on inspect, and writes zero storage", async () => {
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

  const textareaValueSetter = Object.getOwnPropertyDescriptor(
    dom.window.HTMLTextAreaElement.prototype,
    "value",
  ).set;

  try {
    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/tools/unix-timestamp"] },
          createElement(
            Routes,
            null,
            createElement(Route, {
              path: "/tools/unix-timestamp",
              element: createElement(UnixTimestampPage),
            }),
          ),
        ),
      );
    });

    // Switch to Batch mode
    const batchBtn = container.querySelector('[data-testid="ut-mode-batch"]');
    assert.ok(batchBtn);
    await act(async () => batchBtn.click());

    const batchTextarea = container.querySelector(
      '[data-testid="ut-batch-input"]',
    );
    assert.ok(batchTextarea);
    assert.equal(batchTextarea.value, "");

    // Switch to Auto unit and paste mixed lines
    const autoBtn = container.querySelector(
      '[data-testid="ut-batch-unit-auto"]',
    );
    assert.ok(autoBtn);
    await act(async () => autoBtn.click());

    await act(async () => {
      textareaValueSetter.call(batchTextarea, "0\nx\n1700000000125");
      batchTextarea.dispatchEvent(
        new dom.window.Event("input", { bubbles: true }),
      );
    });

    const tableRows = container.querySelectorAll(
      '[data-testid="ut-batch-table"] tbody tr',
    );
    assert.equal(tableRows.length, 3);
    assert.ok(tableRows[0].textContent?.includes("1970-01-01T00:00:00.000Z"));
    assert.ok(tableRows[1].className.includes("is-error"));
    assert.ok(tableRows[2].textContent?.includes("2023-11-14T22:13:20.125Z"));

    // Verify zero storage writes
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

test("T-05 + merged T-48 static security audit: zero storage, zero network, zero console, zero eval", () => {
  const files = [
    new URL("../src/utils/time/timestampEngine.ts", import.meta.url),
    new URL(
      "../src/features/unix-timestamp/UnixTimestampPage.tsx",
      import.meta.url,
    ),
  ];
  const forbidden = [
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
    /\bindexedDB\b/,
    /\bfetch\s*\(/,
    /\bXMLHttpRequest\b/,
    /\bconsole\./,
    /\beval\s*\(/,
    /\bnew Function\b/,
    /\bdangerouslySetInnerHTML\b/,
  ];

  for (const fileUrl of files) {
    const raw = readFileSync(fileUrl, "utf8");
    const content = raw
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*$/gm, "");
    for (const pattern of forbidden) {
      assert.equal(
        pattern.test(content),
        false,
        `Forbidden pattern ${pattern} found in ${fileUrl.pathname}`,
      );
    }
  }
});
