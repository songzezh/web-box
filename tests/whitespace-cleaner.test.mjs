/**
 * @file Unit & compliance regression tests for T-22 Whitespace & Empty Line Cleaner (FEAT-T-22).
 * Covers:
 * - Empty line modes (remove-all, collapse, keep) x treatWhitespaceOnlyAsEmpty
 * - Line trim modes (trim-both, trim-start, trim-end, none)
 * - collapseInlineSpaces, normalizeUnicodeSpaces (\u3000, \u00A0, \u200B), tab-to-spaces / spaces-to-tab, trimDocumentEdges
 * - Mixed CRLF / LF / CR line endings, outputLineEnding (lf, crlf, preserve), trailing newline & leading UTF-8 BOM
 * - Empty input, whitespace-only input, unpaired UTF-16 surrogates, invalid/unknown options, A-013 byte & line caps
 * - Static zero-persistence / no-console-log / no-network audit across engine and UI files
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  DEFAULT_WHITESPACE_CLEAN_OPTIONS,
  MAX_WHITESPACE_INPUT_BYTES,
  MAX_WHITESPACE_LINE_COUNT,
  WHITESPACE_TOOL_LIMITS,
  areWhitespaceToolCapabilitiesAvailable,
  checkWhitespaceToolCapabilities,
  cleanWhitespace,
  computeInputPreviewMetrics,
  splitPhysicalLines,
} from "../src/utils/whitespaceCleaner/index.ts";

test("empty line modes (remove-all, collapse, keep) and treatWhitespaceOnlyAsEmpty combinations", () => {
  const input = "alpha\n\n   \n\t\nbeta\n\n\ngamma";

  // Default: remove-all + treatWhitespaceOnlyAsEmpty=true + trim-both
  const removeAll = cleanWhitespace(input, DEFAULT_WHITESPACE_CLEAN_OPTIONS);
  assert.equal(removeAll.ok, true);
  assert.equal(removeAll.output, "alpha\nbeta\ngamma");
  assert.equal(removeAll.stats.inputLineCount, 8);
  assert.equal(removeAll.stats.outputLineCount, 3);
  assert.equal(removeAll.stats.removedEmptyLineCount, 5);

  // remove-all with treatWhitespaceOnlyAsEmpty=false and lineTrimMode="none"
  // Keeps lines containing only spaces/tabs per SRS-02 strict empty-line rule
  const strictEmpty = cleanWhitespace("a\n\n   \n\t\nb", {
    emptyLineMode: "remove-all",
    treatWhitespaceOnlyAsEmpty: false,
    lineTrimMode: "none",
  });
  assert.equal(strictEmpty.ok, true);
  assert.deepEqual(strictEmpty.lines, ["a", "   ", "\t", "b"]);
  assert.equal(strictEmpty.stats.removedEmptyLineCount, 1);

  // collapse with treatWhitespaceOnlyAsEmpty=true merges empty & whitespace-only runs to single empty line
  const collapsed = cleanWhitespace(input, {
    emptyLineMode: "collapse",
    treatWhitespaceOnlyAsEmpty: true,
    lineTrimMode: "trim-both",
  });
  assert.equal(collapsed.ok, true);
  assert.equal(collapsed.output, "alpha\n\nbeta\n\ngamma");
  assert.equal(collapsed.stats.outputLineCount, 5);
  assert.equal(collapsed.stats.removedEmptyLineCount, 3);

  // keep preserves all empty lines
  const kept = cleanWhitespace("a\n\n\nb", {
    emptyLineMode: "keep",
    lineTrimMode: "none",
  });
  assert.equal(kept.ok, true);
  assert.equal(kept.output, "a\n\n\nb");
  assert.equal(kept.stats.removedEmptyLineCount, 0);
});

test("lineTrimMode (trim-both, trim-start, trim-end, none) preserves non-whitespace content", () => {
  const input = "  \tfoo  bar\t  \n  baz  ";

  const both = cleanWhitespace(input, {
    emptyLineMode: "keep",
    lineTrimMode: "trim-both",
  });
  assert.equal(both.ok, true);
  assert.equal(both.output, "foo  bar\nbaz");
  assert.equal(both.stats.modifiedLineCount, 2);

  const startOnly = cleanWhitespace(input, {
    emptyLineMode: "keep",
    lineTrimMode: "trim-start",
  });
  assert.equal(startOnly.ok, true);
  assert.equal(startOnly.output, "foo  bar\t  \nbaz  ");

  const endOnly = cleanWhitespace(input, {
    emptyLineMode: "keep",
    lineTrimMode: "trim-end",
  });
  assert.equal(endOnly.ok, true);
  assert.equal(endOnly.output, "  \tfoo  bar\n  baz");

  const none = cleanWhitespace(input, {
    emptyLineMode: "keep",
    lineTrimMode: "none",
  });
  assert.equal(none.ok, true);
  assert.equal(none.output, input);
  assert.equal(none.stats.modifiedLineCount, 0);
});

test("collapseInlineSpaces, normalizeUnicodeSpaces, tabHandling, and trimDocumentEdges", () => {
  // collapseInlineSpaces collapses consecutive spaces & tabs without breaking line endings
  const inline = cleanWhitespace("hello   \t  world\nfoo\tbar", {
    emptyLineMode: "keep",
    lineTrimMode: "trim-both",
    collapseInlineSpaces: true,
  });
  assert.equal(inline.ok, true);
  assert.equal(inline.output, "hello world\nfoo bar");

  // normalizeUnicodeSpaces converts full-width (\u3000), NBSP (\u00A0), and strips zero-width (\u200B)
  const unicodeInput = "\u3000你好\u3000\u00A0世界\u200B\u00A0\n\u3000\u00A0";
  const unicodeRes = cleanWhitespace(unicodeInput, {
    emptyLineMode: "remove-all",
    treatWhitespaceOnlyAsEmpty: true,
    lineTrimMode: "trim-both",
    collapseInlineSpaces: true,
    normalizeUnicodeSpaces: true,
  });
  assert.equal(unicodeRes.ok, true);
  assert.equal(unicodeRes.output, "你好 世界");
  assert.equal(unicodeRes.stats.removedEmptyLineCount, 1);

  // When normalizeUnicodeSpaces is false, full-width spaces stay untouched
  const untouchedUnicode = cleanWhitespace("\u3000abc\u3000", {
    emptyLineMode: "keep",
    lineTrimMode: "trim-both",
    normalizeUnicodeSpaces: false,
  });
  assert.equal(untouchedUnicode.ok, true);
  assert.equal(untouchedUnicode.output, "\u3000abc\u3000");

  // tab-to-spaces (2 & 4)
  const tab2 = cleanWhitespace("\tfoo\tbar", {
    emptyLineMode: "keep",
    lineTrimMode: "none",
    tabHandling: "tab-to-spaces",
    tabSize: 2,
  });
  assert.equal(tab2.ok, true);
  assert.equal(tab2.output, "  foo  bar");

  const tab4 = cleanWhitespace("\tfoo", {
    emptyLineMode: "keep",
    lineTrimMode: "none",
    tabHandling: "tab-to-spaces",
    tabSize: 4,
  });
  assert.equal(tab4.ok, true);
  assert.equal(tab4.output, "    foo");

  // spaces-to-tab converts leading indentation spaces only (preserving remainder spaces)
  const spacesToTab = cleanWhitespace("      code  here", {
    emptyLineMode: "keep",
    lineTrimMode: "none",
    tabHandling: "spaces-to-tab",
    tabSize: 4,
  });
  assert.equal(spacesToTab.ok, true);
  assert.equal(spacesToTab.output, "\t  code  here");

  // trimDocumentEdges removes leading & trailing empty lines while keeping middle collapsed blank line
  const edges = cleanWhitespace("\n  \nfirst\n\n\nsecond\n\t\n", {
    emptyLineMode: "collapse",
    treatWhitespaceOnlyAsEmpty: true,
    lineTrimMode: "trim-both",
    trimDocumentEdges: true,
  });
  assert.equal(edges.ok, true);
  assert.equal(edges.output, "first\n\nsecond");
});

test("handles mixed CRLF / LF / CR line endings, UTF-8 BOM, and outputLineEnding modes", () => {
  const mixed = "\uFEFF  alpha  \r\n\r\n  beta \r\n gamma\rdelta\r\n";

  // Default outputLineEnding="lf" preserves trailing newline when trimDocumentEdges is false
  const lfRes = cleanWhitespace(mixed, DEFAULT_WHITESPACE_CLEAN_OPTIONS);
  assert.equal(lfRes.ok, true);
  assert.equal(lfRes.output, "alpha\nbeta\ngamma\ndelta\n");
  assert.equal(lfRes.stats.hadBom, true);
  assert.equal(lfRes.stats.hadTrailingNewline, true);

  // outputLineEnding="crlf"
  const crlfRes = cleanWhitespace("a\n\nb\n", {
    emptyLineMode: "remove-all",
    lineTrimMode: "none",
    outputLineEnding: "crlf",
  });
  assert.equal(crlfRes.ok, true);
  assert.equal(crlfRes.output, "a\r\nb\r\n");

  // outputLineEnding="preserve" detects first line ending (CRLF)
  const preserveRes = cleanWhitespace("a\r\n\r\nb", {
    emptyLineMode: "remove-all",
    lineTrimMode: "none",
    outputLineEnding: "preserve",
  });
  assert.equal(preserveRes.ok, true);
  assert.equal(preserveRes.output, "a\r\nb");

  // splitPhysicalLines edge checks
  assert.deepEqual(splitPhysicalLines("\n").lines, [""]);
  assert.deepEqual(splitPhysicalLines("\n\n").lines, ["", ""]);
  assert.deepEqual(splitPhysicalLines("a\n").lines, ["a"]);
});

test("handles empty input, whitespace-only input, unpaired surrogates, invalid options, and A-013 limits", () => {
  // Empty input -> empty output, 0 stats, no error
  const empty = cleanWhitespace("", DEFAULT_WHITESPACE_CLEAN_OPTIONS);
  assert.equal(empty.ok, true);
  assert.equal(empty.output, "");
  assert.equal(empty.stats.inputLineCount, 0);
  assert.equal(empty.stats.outputLineCount, 0);
  assert.equal(empty.stats.removedEmptyLineCount, 0);

  // Pure whitespace input with remove-all -> empty output, no trailing newline
  const wsOnly = cleanWhitespace(
    "   \n\t\n  \r\n",
    DEFAULT_WHITESPACE_CLEAN_OPTIONS,
  );
  assert.equal(wsOnly.ok, true);
  assert.equal(wsOnly.output, "");
  assert.equal(wsOnly.stats.outputLineCount, 0);
  assert.equal(wsOnly.stats.removedEmptyLineCount, 3);

  // Unpaired UTF-16 surrogate rejected with position and no raw text echoed
  const badSurrogate = cleanWhitespace("secret\uD800token");
  assert.equal(badSurrogate.ok, false);
  assert.equal(badSurrogate.error.code, "INVALID_RAW_SURROGATE");
  assert.equal(badSurrogate.error.position, 7);
  assert.equal(JSON.stringify(badSurrogate.error).includes("secret"), false);

  // Unknown option key rejected (SDD-T22 strict schema)
  const unknownOpt = cleanWhitespace("hello", {
    // @ts-expect-error testing unknown option key rejection
    unknownRule: true,
  });
  assert.equal(unknownOpt.ok, false);
  assert.equal(unknownOpt.error.code, "INVALID_OPTIONS");

  // Invalid enum option rejected
  const badEnum = cleanWhitespace("hello", {
    // @ts-expect-error testing invalid enum rejection
    emptyLineMode: "delete-everything",
  });
  assert.equal(badEnum.ok, false);
  assert.equal(badEnum.error.code, "INVALID_OPTIONS");

  // A-013 byte cap exceeded -> stops immediately, no pseudo-success, no raw text echoed
  assert.equal(
    WHITESPACE_TOOL_LIMITS.maxInputBytes,
    MAX_WHITESPACE_INPUT_BYTES,
  );
  assert.equal(WHITESPACE_TOOL_LIMITS.maxLineCount, MAX_WHITESPACE_LINE_COUNT);
  const tooLarge = cleanWhitespace("sensitive-payload-1234567890", undefined, {
    maxBytes: 10,
  });
  assert.equal(tooLarge.ok, false);
  assert.equal(tooLarge.error.code, "INPUT_TOO_LARGE");
  assert.equal(tooLarge.error.maxBytes, 10);
  assert.equal("output" in tooLarge, false);
  assert.equal(JSON.stringify(tooLarge.error).includes("sensitive"), false);

  // A-013 line count cap exceeded -> stops immediately, no pseudo-success
  const tooManyLines = cleanWhitespace("a\nb\nc\nd", undefined, {
    maxLines: 3,
  });
  assert.equal(tooManyLines.ok, false);
  assert.equal(tooManyLines.error.code, "TOO_MANY_LINES");
  assert.equal(tooManyLines.error.maxLines, 3);
  assert.equal(tooManyLines.error.actualLines, 4);

  // Missing capability -> CAPABILITY_UNAVAILABLE
  const noCaps = checkWhitespaceToolCapabilities({ TextEncoder: undefined });
  assert.equal(areWhitespaceToolCapabilitiesAvailable(noCaps), false);
  const capErr = cleanWhitespace("hello", undefined, undefined, noCaps);
  assert.equal(capErr.ok, false);
  assert.equal(capErr.error.code, "CAPABILITY_UNAVAILABLE");

  // Preview metrics helper
  const preview = computeInputPreviewMetrics("a\n你好\n");
  assert.equal(preview.lines, 2);
  assert.equal(preview.chars, 5);
  assert.equal(preview.bytes, 9);
});

test("static compliance audit: zero persistence, zero console.log, zero network calls", () => {
  const filesToAudit = [
    "src/utils/whitespaceCleaner/types.ts",
    "src/utils/whitespaceCleaner/cleaner.ts",
    "src/utils/whitespaceCleaner/index.ts",
    "src/features/whitespace-cleaner/WhitespaceCleanerPage.tsx",
    "src/features/whitespace-cleaner/i18n.ts",
    "src/features/whitespace-cleaner/sample.ts",
  ];

  const forbiddenPatterns = [
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
    /\bindexedDB\b/i,
    /\bconsole\.(log|info|debug|warn|error)\b/,
    /\bfetch\s*\(/,
    /\bXMLHttpRequest\b/,
    /\bnavigator\.sendBeacon\b/,
  ];

  for (const relPath of filesToAudit) {
    const content = readFileSync(resolve(relPath), "utf8");
    for (const pattern of forbiddenPatterns) {
      assert.equal(
        pattern.test(content),
        false,
        `Forbidden pattern ${pattern} found in ${relPath}`,
      );
    }
  }
});
