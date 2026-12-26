/**
 * @file Unit & security regression tests for T-13 Text Diff Compare (FEAT-T-13).
 *
 * Covers:
 * - Line-level additions, removals, modifications, multiple discontinuous hunks, and identical texts.
 * - Unicode-safe inline diff highlighting (CJK + English + Emoji surrogate pairs).
 * - Mixed CRLF / LF / CR line-ending normalization.
 * - ignoreWhitespace, ignoreCase, and ignoreEmptyLines option behavior.
 * - Standard Unified Diff (.patch) export format.
 * - Empty inputs (both empty / single side empty), A-013 byte & line limits,
 *   unpaired UTF-16 surrogates, invalid options, capability checks, and no raw-input leakage.
 * - Static source audit verifying zero console.log, zero browser persistence, and zero network calls.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  DEFAULT_DIFF_OPTIONS,
  DIFF_TOOL_LIMITS,
  MAX_DIFF_INPUT_BYTES,
  MAX_DIFF_LINES,
  MAX_DIFF_TOTAL_BYTES,
  areDiffToolCapabilitiesAvailable,
  checkDiffToolCapabilities,
  computeInlineDiff,
  computeTextDiff,
  exportUnifiedDiff,
  measureInputMetrics,
  splitPhysicalLines,
  tokenizeForInlineDiff,
} from "../src/utils/diffTool/index.ts";

test("computeTextDiff detects added, removed, modified lines, and multiple discontinuous hunks", () => {
  const left = [
    "line 1",
    "line 2 old",
    "line 3",
    "line 4",
    "line 5",
    "line 6 remove-me",
    "line 7",
  ].join("\n");

  const right = [
    "line 1",
    "line 2 new",
    "line 3",
    "line 4",
    "line 5",
    "line 7",
    "line 8 added",
  ].join("\n");

  const outcome = computeTextDiff(left, right);
  assert.equal(outcome.ok, true);

  const { summary, hunks, splitRows, unifiedLines } = outcome.result;
  assert.equal(summary.isIdentical, false);
  assert.equal(summary.addedLines, 2); // line 2 new, line 8 added
  assert.equal(summary.removedLines, 2); // line 2 old, line 6 remove-me
  assert.equal(summary.unchangedLines, 5);
  assert.equal(summary.hunkCount, 3);
  assert.equal(hunks.length, 3);

  // Hunk 0 is a paired modification on line 2
  const modRow = splitRows[hunks[0].splitStartRow];
  assert.equal(modRow.kind, "modified");
  assert.equal(modRow.left?.oldLineNumber, 2);
  assert.equal(modRow.right?.newLineNumber, 2);
  assert.ok(
    modRow.left?.inlineSegments?.some(
      (s) => s.type === "removed" && s.text === "old",
    ),
  );
  assert.ok(
    modRow.right?.inlineSegments?.some(
      (s) => s.type === "added" && s.text === "new",
    ),
  );

  // Unified lines contain exact old/new line numbers
  const addedLine8 = unifiedLines.find((l) => l.text === "line 8 added");
  assert.equal(addedLine8?.type, "added");
  assert.equal(addedLine8?.oldLineNumber, null);
  assert.equal(addedLine8?.newLineNumber, 7);
});

test("computeTextDiff recognizes identical texts and normalizes mixed CRLF/LF/CR line endings", () => {
  const left = "alpha\r\nbeta\rgamma\n";
  const right = "alpha\nbeta\ngamma\r\n";

  assert.deepEqual(splitPhysicalLines(left), ["alpha", "beta", "gamma"]);
  assert.deepEqual(splitPhysicalLines(right), ["alpha", "beta", "gamma"]);

  const outcome = computeTextDiff(left, right);
  assert.equal(outcome.ok, true);
  assert.equal(outcome.result.summary.isIdentical, true);
  assert.equal(outcome.result.summary.addedLines, 0);
  assert.equal(outcome.result.summary.removedLines, 0);
  assert.equal(outcome.result.summary.unchangedLines, 3);
  assert.equal(outcome.result.hunks.length, 0);
  assert.equal(exportUnifiedDiff(outcome.result), "");
});

test("computeInlineDiff accurately highlights CJK/English mixed text and preserves Emoji surrogate pairs", () => {
  const tokens = tokenizeForInlineDiff("你好 hello 🚀");
  assert.deepEqual(tokens, ["你", "好", " ", "hello", " ", "🚀"]);

  const { leftSegments, rightSegments } = computeInlineDiff(
    "版本 v1.0 发布 🚀 完成",
    "版本 v2.0 发布 ✨ 完成",
    DEFAULT_DIFF_OPTIONS,
  );

  // Verify no surrogate pair was split (every segment encodes cleanly without lone surrogates)
  for (const seg of [...leftSegments, ...rightSegments]) {
    assert.ok(
      !/[\uD800-\uDFFF]/.test(
        seg.text.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, ""),
      ),
    );
  }

  assert.ok(
    leftSegments.some((s) => s.type === "removed" && s.text.includes("v1")),
  );
  assert.ok(
    leftSegments.some((s) => s.type === "removed" && s.text.includes("🚀")),
  );
  assert.ok(
    rightSegments.some((s) => s.type === "added" && s.text.includes("v2")),
  );
  assert.ok(
    rightSegments.some((s) => s.type === "added" && s.text.includes("✨")),
  );
  assert.ok(
    leftSegments.some((s) => s.type === "unchanged" && s.text.includes("版本")),
  );
});

test("ignoreWhitespace, ignoreCase, and ignoreEmptyLines options work accurately", () => {
  // ignoreWhitespace
  const wsStrict = computeTextDiff("  hello   world  ", "hello world");
  assert.equal(wsStrict.ok, true);
  assert.equal(wsStrict.result.summary.isIdentical, false);

  const wsIgnored = computeTextDiff("  hello   world  ", "hello world", {
    ignoreWhitespace: true,
  });
  assert.equal(wsIgnored.ok, true);
  assert.equal(wsIgnored.result.summary.isIdentical, true);

  // ignoreCase
  const caseStrict = computeTextDiff("Hello World", "hello WORLD");
  assert.equal(caseStrict.ok, true);
  assert.equal(caseStrict.result.summary.isIdentical, false);

  const caseIgnored = computeTextDiff("Hello World", "hello WORLD", {
    ignoreCase: true,
  });
  assert.equal(caseIgnored.ok, true);
  assert.equal(caseIgnored.result.summary.isIdentical, true);

  // ignoreEmptyLines (preserves original 1-based line numbers)
  const emptyStrict = computeTextDiff("a\n\nb", "a\nb");
  assert.equal(emptyStrict.ok, true);
  assert.equal(emptyStrict.result.summary.removedLines, 1);

  const emptyIgnored = computeTextDiff("a\n\nb", "a\nb", {
    ignoreEmptyLines: true,
  });
  assert.equal(emptyIgnored.ok, true);
  assert.equal(emptyIgnored.result.summary.isIdentical, true);
  assert.equal(emptyIgnored.result.unifiedLines[1].oldLineNumber, 3);
  assert.equal(emptyIgnored.result.unifiedLines[1].newLineNumber, 2);
});

test("exportUnifiedDiff emits standard Unified Diff headers and context hunks", () => {
  const left = ["a", "b", "c", "d", "e"].join("\n");
  const right = ["a", "b", "C", "d", "e", "f"].join("\n");

  const outcome = computeTextDiff(left, right);
  assert.equal(outcome.ok, true);

  const patch = exportUnifiedDiff(outcome.result, {
    oldHeader: "Original",
    newHeader: "Modified",
    contextLines: 2,
  });

  assert.ok(patch.startsWith("--- Original\n+++ Modified\n"));
  assert.ok(patch.includes("@@ -1,5 +1,6 @@"));
  assert.ok(patch.includes("-c\n+C\n"));
  assert.ok(patch.includes("+f\n"));
});

test("boundary validation handles empty inputs, single-side empty, A-013 limits, surrogates, and missing capabilities without leaking raw input", () => {
  // Both empty -> EMPTY_BOTH_INPUTS (no fake success)
  const bothEmpty = computeTextDiff("", "");
  assert.equal(bothEmpty.ok, false);
  assert.equal(bothEmpty.error.code, "EMPTY_BOTH_INPUTS");

  // Single-side empty -> valid all-added or all-removed
  const leftEmpty = computeTextDiff("", "one\ntwo");
  assert.equal(leftEmpty.ok, true);
  assert.equal(leftEmpty.result.summary.addedLines, 2);
  assert.equal(leftEmpty.result.summary.removedLines, 0);

  const rightEmpty = computeTextDiff("one\ntwo", "");
  assert.equal(rightEmpty.ok, true);
  assert.equal(rightEmpty.result.summary.addedLines, 0);
  assert.equal(rightEmpty.result.summary.removedLines, 2);

  // Constants check
  assert.equal(MAX_DIFF_INPUT_BYTES, 2 * 1024 * 1024);
  assert.equal(MAX_DIFF_TOTAL_BYTES, 4 * 1024 * 1024);
  assert.equal(MAX_DIFF_LINES, 10_000);
  assert.equal(DIFF_TOOL_LIMITS.maxLines, 10_000);

  // A-013 byte limit (no raw secret leakage)
  const secret = "super-secret-token-value";
  const overBytes = computeTextDiff(secret, "ok", {}, { maxInputBytes: 8 });
  assert.equal(overBytes.ok, false);
  assert.equal(overBytes.error.code, "INPUT_TOO_LARGE");
  assert.equal(overBytes.error.side, "left");
  assert.ok(!JSON.stringify(overBytes).includes("super-secret"));

  // A-013 line limit
  const overLines = computeTextDiff("a\nb\nc\nd", "a", {}, { maxLines: 3 });
  assert.equal(overLines.ok, false);
  assert.equal(overLines.error.code, "TOO_MANY_LINES");
  assert.equal(overLines.error.side, "left");
  assert.equal(overLines.error.maxLines, 3);

  // Unpaired UTF-16 surrogate
  const badSurrogate = computeTextDiff("ok", "bad\uD83Dtext");
  assert.equal(badSurrogate.ok, false);
  assert.equal(badSurrogate.error.code, "INVALID_RAW_SURROGATE");
  assert.equal(badSurrogate.error.side, "right");
  assert.equal(badSurrogate.error.position, 4);

  // Invalid options
  const badOpts = computeTextDiff("a", "b", { unknownFlag: true });
  assert.equal(badOpts.ok, false);
  assert.equal(badOpts.error.code, "INVALID_OPTIONS");

  // Missing capability
  const missingCaps = checkDiffToolCapabilities({ TextEncoder: undefined });
  assert.equal(areDiffToolCapabilitiesAvailable(missingCaps), false);
  const capErr = computeTextDiff("a", "b", {}, {}, missingCaps);
  assert.equal(capErr.ok, false);
  assert.equal(capErr.error.code, "CAPABILITY_UNAVAILABLE");

  // measureInputMetrics helper
  assert.deepEqual(measureInputMetrics("a\r\n中"), { lines: 2, utf8Bytes: 6 });
});

test("T-13 source files enforce zero console.log, zero browser persistence, and zero network calls", () => {
  const files = [
    "src/utils/diffTool/types.ts",
    "src/utils/diffTool/validation.ts",
    "src/utils/diffTool/diffEngine.ts",
    "src/utils/diffTool/patchExporter.ts",
    "src/utils/diffTool/index.ts",
    "src/features/text-diff/i18n.ts",
    "src/features/text-diff/sample.ts",
    "src/features/text-diff/TextDiffPage.tsx",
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
