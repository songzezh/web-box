/**
 * @file Unit & compliance regression tests for T-21 Text Line Deduplicate & Sort (FEAT-T-21).
 * Covers:
 * - Mixed CRLF / LF / CR line splitting, trailing newline handling, and UTF-8 BOM stripping
 * - All 5 dedupe modes (none, keep-first, keep-last, only-duplicates, only-unique)
 * - Case sensitivity, trimWhitespace (output trim vs compare-only), and empty line removal
 * - All 10 sort modes (none, lex-asc/desc, natural-asc/desc, length-asc/desc, numeric-asc/desc, reverse)
 * - Empty input, unpaired UTF-16 surrogates, invalid options, A-013 byte & line caps, capability checks
 * - Monotonic taskId race protection & static zero-persistence / no-console-log / no-network audit
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  DEFAULT_LINE_PROCESS_OPTIONS,
  LINE_TOOL_LIMITS,
  MAX_LINE_COUNT,
  MAX_LINE_INPUT_BYTES,
  areLineToolCapabilitiesAvailable,
  checkLineToolCapabilities,
  computeInputPreviewMetrics,
  processTextLines,
  splitPhysicalLines,
} from "../src/utils/lineDedupeSort/index.ts";
import { LineTaskController } from "../src/features/line-dedupe-sort/taskController.ts";

test("handles mixed CRLF / LF / CR, trailing newline preservation, and leading UTF-8 BOM", () => {
  // Leading BOM stripped so first line deduplicates with later identical line
  const bomInput = "\uFEFFalpha\r\nbeta\ralpha\nbeta\r\n";
  const res = processTextLines(bomInput, {
    dedupeMode: "keep-first",
    sortMode: "none",
    outputLineEnding: "preserve-lf",
  });
  assert.equal(res.ok, true);
  assert.equal(res.output, "alpha\nbeta\n");
  assert.equal(res.stats.hadBom, true);
  assert.equal(res.stats.hadTrailingNewline, true);
  assert.equal(res.stats.inputLineCount, 4);
  assert.equal(res.stats.outputLineCount, 2);
  assert.equal(res.stats.removedDuplicateCount, 2);

  // Output line ending modes: lf vs crlf vs preserve-lf
  const lfOnly = processTextLines("a\r\nb\r\n", {
    dedupeMode: "none",
    sortMode: "none",
    outputLineEnding: "lf",
  });
  assert.equal(lfOnly.ok, true);
  assert.equal(lfOnly.output, "a\nb");

  const crlf = processTextLines("a\nb\n", {
    dedupeMode: "none",
    sortMode: "none",
    outputLineEnding: "crlf",
  });
  assert.equal(crlf.ok, true);
  assert.equal(crlf.output, "a\r\nb");

  // Single newline is 1 empty physical line; two newlines are 2 empty lines (SRS-02)
  assert.deepEqual(splitPhysicalLines("\n").lines, [""]);
  assert.deepEqual(splitPhysicalLines("\n\n").lines, ["", ""]);
  assert.deepEqual(splitPhysicalLines("a\n").lines, ["a"]);
});

test("supports all 5 deduplication modes accurately (including SRS-02 candidate vectors)", () => {
  const srsInput = "b\na\nb";

  // Default: keep-first -> "b\na"
  const keepFirst = processTextLines(srsInput, DEFAULT_LINE_PROCESS_OPTIONS);
  assert.equal(keepFirst.ok, true);
  assert.deepEqual(keepFirst.lines, ["b", "a"]);
  assert.equal(keepFirst.stats.removedDuplicateCount, 1);
  assert.equal(keepFirst.stats.uniqueCount, 2);

  // keep-last -> "a\nb"
  const keepLast = processTextLines(srsInput, {
    dedupeMode: "keep-last",
    sortMode: "none",
  });
  assert.equal(keepLast.ok, true);
  assert.deepEqual(keepLast.lines, ["a", "b"]);
  assert.equal(keepLast.stats.removedDuplicateCount, 1);

  // none -> preserves duplicates
  const none = processTextLines(srsInput, {
    dedupeMode: "none",
    sortMode: "lex-asc",
  });
  assert.equal(none.ok, true);
  assert.deepEqual(none.lines, ["a", "b", "b"]);
  assert.equal(none.stats.removedDuplicateCount, 0);

  // only-duplicates -> extracts each duplicated line once in first-seen order
  const multi = "x\ny\nx\nz\ny\ny";
  const onlyDupes = processTextLines(multi, {
    dedupeMode: "only-duplicates",
    sortMode: "none",
  });
  assert.equal(onlyDupes.ok, true);
  assert.deepEqual(onlyDupes.lines, ["x", "y"]);

  // only-unique -> keeps only lines appearing exactly once
  const onlyUnique = processTextLines(multi, {
    dedupeMode: "only-unique",
    sortMode: "none",
  });
  assert.equal(onlyUnique.ok, true);
  assert.deepEqual(onlyUnique.lines, ["z"]);
});

test("supports caseSensitive, trimWhitespace, and removeEmptyLines combinations", () => {
  const input = "  Apple  \napple\n\n   \nBANANA\nbanana";

  // Case-insensitive + trim (with output trimmed) + remove empty lines
  const res = processTextLines(input, {
    dedupeMode: "keep-first",
    sortMode: "none",
    caseSensitive: false,
    trimWhitespace: true,
    trimOutput: true,
    removeEmptyLines: true,
  });
  assert.equal(res.ok, true);
  assert.deepEqual(res.lines, ["Apple", "BANANA"]);
  assert.equal(res.stats.removedEmptyCount, 2);
  assert.equal(res.stats.removedDuplicateCount, 2);

  // Trim compare-only (preserves original whitespace in output)
  const compareOnly = processTextLines("  foo  \nfoo", {
    dedupeMode: "keep-first",
    sortMode: "none",
    trimWhitespace: true,
    trimOutput: false,
  });
  assert.equal(compareOnly.ok, true);
  assert.deepEqual(compareOnly.lines, ["  foo  "]);

  // Remove only strictly empty lines when removeWhitespaceOnlyLines is false
  const strictEmpty = processTextLines("a\n\n   \nb", {
    dedupeMode: "none",
    sortMode: "none",
    removeEmptyLines: true,
    removeWhitespaceOnlyLines: false,
  });
  assert.equal(strictEmpty.ok, true);
  assert.deepEqual(strictEmpty.lines, ["a", "   ", "b"]);
  assert.equal(strictEmpty.stats.removedEmptyCount, 1);

  // Unicode NFC vs NFD stays distinct (no silent normalization per SRS-02)
  const unicodeRes = processTextLines("\u00E9\ne\u0301", {
    dedupeMode: "keep-first",
    sortMode: "none",
    caseSensitive: true,
  });
  assert.equal(unicodeRes.ok, true);
  assert.equal(unicodeRes.lines.length, 2);
});

test("supports all 10 sort modes: lex, natural, length, numeric (with non-numeric bottom), and reverse", () => {
  // Lexical asc & desc
  const lexAsc = processTextLines("cherry\napple\nbanana", {
    dedupeMode: "none",
    sortMode: "lex-asc",
  });
  assert.deepEqual(lexAsc.lines, ["apple", "banana", "cherry"]);

  const lexDesc = processTextLines("cherry\napple\nbanana", {
    dedupeMode: "none",
    sortMode: "lex-desc",
  });
  assert.deepEqual(lexDesc.lines, ["cherry", "banana", "apple"]);

  // Natural sort (v2 < v10, item2 < item10)
  const natAsc = processTextLines("v10\nv2\nv1\nv20", {
    dedupeMode: "none",
    sortMode: "natural-asc",
  });
  assert.deepEqual(natAsc.lines, ["v1", "v2", "v10", "v20"]);

  const natDesc = processTextLines("item2\nitem10\nitem1", {
    dedupeMode: "none",
    sortMode: "natural-desc",
  });
  assert.deepEqual(natDesc.lines, ["item10", "item2", "item1"]);

  // Length sort (Unicode code points: "🚀" has length 1, not 2)
  const lenAsc = processTextLines("abcd\n🚀\nxy", {
    dedupeMode: "none",
    sortMode: "length-asc",
  });
  assert.deepEqual(lenAsc.lines, ["🚀", "xy", "abcd"]);

  const lenDesc = processTextLines("a\nabc\nab", {
    dedupeMode: "none",
    sortMode: "length-desc",
  });
  assert.deepEqual(lenDesc.lines, ["abc", "ab", "a"]);

  // Numeric sort: negatives, decimals, scientific notation, non-numeric stably at bottom
  const numInput = "10\nfoo\n-3.5\n2\nbar\n0\n1e2\n12px";
  const numAsc = processTextLines(numInput, {
    dedupeMode: "none",
    sortMode: "numeric-asc",
  });
  assert.deepEqual(numAsc.lines, [
    "-3.5",
    "0",
    "2",
    "10",
    "1e2",
    "foo",
    "bar",
    "12px",
  ]);

  const numDesc = processTextLines(numInput, {
    dedupeMode: "none",
    sortMode: "numeric-desc",
  });
  assert.deepEqual(numDesc.lines, [
    "1e2",
    "10",
    "2",
    "0",
    "-3.5",
    "foo",
    "bar",
    "12px",
  ]);

  // Reverse
  const rev = processTextLines("first\nsecond\nthird", {
    dedupeMode: "none",
    sortMode: "reverse",
  });
  assert.deepEqual(rev.lines, ["third", "second", "first"]);
});

test("handles empty input, unpaired surrogates, A-013 byte/line limits, invalid options, and missing capabilities without leaking input", () => {
  // Empty input succeeds with 0 stats and empty output
  const empty = processTextLines("");
  assert.equal(empty.ok, true);
  assert.equal(empty.output, "");
  assert.deepEqual(empty.lines, []);
  assert.equal(empty.stats.inputLineCount, 0);
  assert.equal(empty.stats.outputLineCount, 0);
  assert.deepEqual(computeInputPreviewMetrics(""), {
    lines: 0,
    chars: 0,
    bytes: 0,
  });

  // Unpaired UTF-16 surrogates rejected
  const badHigh = processTextLines("ok\uD83Dbad");
  assert.equal(badHigh.ok, false);
  assert.equal(badHigh.error.code, "INVALID_RAW_SURROGATE");
  assert.equal(badHigh.error.position, 3);

  const badLow = processTextLines("ok\uDC00bad");
  assert.equal(badLow.ok, false);
  assert.equal(badLow.error.code, "INVALID_RAW_SURROGATE");
  assert.equal(badLow.error.position, 3);

  // A-013 limits & zero sensitive echo
  assert.equal(MAX_LINE_INPUT_BYTES, 5 * 1024 * 1024);
  assert.equal(MAX_LINE_COUNT, 200_000);
  assert.equal(LINE_TOOL_LIMITS.maxInputBytes, 5 * 1024 * 1024);

  const secret = "top-secret-token-line-1\ntop-secret-token-line-2";
  const overBytes = processTextLines(secret, undefined, { maxBytes: 10 });
  assert.equal(overBytes.ok, false);
  assert.equal(overBytes.error.code, "INPUT_TOO_LARGE");
  assert.equal(overBytes.error.maxBytes, 10);
  assert.ok(!JSON.stringify(overBytes).includes("top-secret"));

  const overLines = processTextLines("a\nb\nc\nd", undefined, { maxLines: 3 });
  assert.equal(overLines.ok, false);
  assert.equal(overLines.error.code, "TOO_MANY_LINES");
  assert.equal(overLines.error.maxLines, 3);
  assert.equal(overLines.error.actualLines, 4);

  // Invalid options rejected
  const badOpt = processTextLines("a\nb", {
    // @ts-expect-error testing invalid enum rejection
    dedupeMode: "invalid-mode",
  });
  assert.equal(badOpt.ok, false);
  assert.equal(badOpt.error.code, "INVALID_OPTIONS");

  // Missing capability
  const missingCaps = checkLineToolCapabilities({ TextEncoder: undefined });
  assert.equal(areLineToolCapabilitiesAvailable(missingCaps), false);
  const capErr = processTextLines("a\nb", undefined, undefined, missingCaps);
  assert.equal(capErr.ok, false);
  assert.equal(capErr.error.code, "CAPABILITY_UNAVAILABLE");
});

test("LineTaskController discards stale task results", () => {
  const queued = [];
  const controller = new LineTaskController((fn) => {
    const entry = { fn, cancelled: false };
    queued.push(entry);
    return () => {
      entry.cancelled = true;
    };
  });

  const completed = [];
  controller.submitSync(() => "stale", {
    onComplete: (id, res) => completed.push({ id, res }),
  });
  controller.submitSync(() => "latest", {
    onComplete: (id, res) => completed.push({ id, res }),
  });

  for (const item of queued) {
    item.fn();
  }

  assert.equal(completed.length, 1);
  assert.equal(completed[0].res, "latest");
});

test("T-21 source files enforce zero console.log, zero browser persistence, and zero network calls", () => {
  const files = [
    "src/utils/lineDedupeSort/types.ts",
    "src/utils/lineDedupeSort/processor.ts",
    "src/utils/lineDedupeSort/index.ts",
    "src/features/line-dedupe-sort/taskController.ts",
    "src/features/line-dedupe-sort/sample.ts",
    "src/features/line-dedupe-sort/i18n.ts",
    "src/features/line-dedupe-sort/LineDedupeSortPage.tsx",
  ];

  for (const relPath of files) {
    const raw = readFileSync(resolve(process.cwd(), relPath), "utf8");
    const content = raw
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/[^\n]*/g, "");
    assert.ok(
      !/\bconsole\.log\s*\(/.test(content),
      `${relPath} must not call console.log()`,
    );
    assert.ok(
      !/\blocalStorage\b/.test(content),
      `${relPath} must not touch localStorage`,
    );
    assert.ok(
      !/\bsessionStorage\b/.test(content),
      `${relPath} must not touch sessionStorage`,
    );
    assert.ok(
      !/\bindexedDB\b/.test(content),
      `${relPath} must not touch indexedDB`,
    );
    assert.ok(
      !/\bfetch\s*\(/.test(content),
      `${relPath} must not call fetch()`,
    );
    assert.ok(
      !/\bXMLHttpRequest\b/.test(content),
      `${relPath} must not use XMLHttpRequest`,
    );
  }
});
