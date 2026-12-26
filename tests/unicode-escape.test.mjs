/**
 * @file Unit & security regression tests for T-34 Unicode Escape / Unescape (FEAT-T-34).
 * Covers:
 * - Bilingual / CJK / non-BMP Emoji (😀) & CJK Extension B (𠮷) round-trip across
 *   \uXXXX (UTF-16 surrogate split/merge), \u{X...}, \UXXXXXXXX, and U+XXXX
 * - non-ascii, non-ascii-and-control, and all escape scopes + upper/lower hex casing
 * - Strict unescape validation & 1-based line/column error location
 * - Raw unpaired UTF-16 surrogate rejection, single-pass consecutive backslash rule,
 *   Unicode sequence non-normalization (é vs e + U+0301), control-char (Cc) warning
 * - Empty input, CRLF/LF/CR preservation, A-013 size limit without leaking input,
 *   capability checks, taskId race protection, and zero persistence / zero console.log / zero network.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  MAX_UNICODE_INPUT_BYTES,
  UNICODE_ESCAPE_LIMITS,
  areUnicodeToolCapabilitiesAvailable,
  checkUnicodeToolCapabilities,
  escapeUnicode,
  unescapeUnicode,
} from "../src/utils/unicodeEscape/index.ts";
import { UnicodeTaskController } from "../src/features/unicode-escape/taskController.ts";

test("all four A-016 formats round-trip CJK, ASCII, Emoji (😀), and CJK Extension B (𠮷) faithfully", () => {
  const sample = "Hello 世界 😀 𠮷!";

  // 1. js-u4 (\uXXXX with UTF-16 surrogate pair split & merge)
  const jsEsc = escapeUnicode(sample, {
    format: "js-u4",
    scope: "non-ascii",
    hexCase: "upper",
  });
  assert.equal(jsEsc.ok, true);
  assert.equal(
    jsEsc.output,
    "Hello \\u4E16\\u754C \\uD83D\\uDE00 \\uD842\\uDFB7!",
  );
  const jsUnesc = unescapeUnicode(jsEsc.output, { format: "js-u4" });
  assert.equal(jsUnesc.ok, true);
  assert.equal(jsUnesc.output, sample);

  // 2. es6-brace (\u{X...})
  const es6Esc = escapeUnicode(sample, {
    format: "es6-brace",
    scope: "non-ascii",
    hexCase: "upper",
  });
  assert.equal(es6Esc.ok, true);
  assert.equal(
    es6Esc.output,
    "Hello \\u{4E16}\\u{754C} \\u{1F600} \\u{20BB7}!",
  );
  const es6Unesc = unescapeUnicode(es6Esc.output, { format: "es6-brace" });
  assert.equal(es6Unesc.ok, true);
  assert.equal(es6Unesc.output, sample);

  // 3. python-u8 (\uXXXX for BMP, \UXXXXXXXX for non-BMP)
  const pyEsc = escapeUnicode(sample, {
    format: "python-u8",
    scope: "non-ascii",
    hexCase: "upper",
  });
  assert.equal(pyEsc.ok, true);
  assert.equal(
    pyEsc.output,
    "Hello \\u4E16\\u754C \\U0001F600 \\U00020BB7!",
  );
  const pyUnesc = unescapeUnicode(pyEsc.output, { format: "python-u8" });
  assert.equal(pyUnesc.ok, true);
  assert.equal(pyUnesc.output, sample);

  // 4. codepoint (U+XXXX) in non-ascii & all modes
  const cpNonAscii = escapeUnicode(sample, {
    format: "codepoint",
    scope: "non-ascii",
    hexCase: "upper",
  });
  assert.equal(cpNonAscii.ok, true);
  assert.equal(cpNonAscii.output, "Hello U+4E16U+754C U+1F600 U+20BB7!");
  const cpNonAsciiBack = unescapeUnicode(cpNonAscii.output, {
    format: "codepoint",
  });
  assert.equal(cpNonAsciiBack.ok, true);
  assert.equal(cpNonAsciiBack.output, sample);

  const cpAll = escapeUnicode("A中😀", {
    format: "codepoint",
    scope: "all",
    hexCase: "upper",
  });
  assert.equal(cpAll.ok, true);
  assert.equal(cpAll.output, "U+0041 U+4E2D U+1F600");
  const cpAllBack = unescapeUnicode(cpAll.output, { format: "codepoint" });
  assert.equal(cpAllBack.ok, true);
  assert.equal(cpAllBack.output, "A中😀");
});

test("escape scopes (non-ascii, non-ascii-and-control, all) and upper/lower hex casing work as specified", () => {
  const mixed = "A\t\n中😀";

  // non-ascii: keeps ASCII & control chars (\t, \n) untouched
  const nonAscii = escapeUnicode(mixed, {
    format: "js-u4",
    scope: "non-ascii",
    hexCase: "upper",
  });
  assert.equal(nonAscii.ok, true);
  assert.equal(nonAscii.output, "A\t\n\\u4E2D\\uD83D\\uDE00");

  // non-ascii-and-control: escapes \t, \n, and non-ASCII, keeps 'A'
  const nonAsciiCtrl = escapeUnicode(mixed, {
    format: "js-u4",
    scope: "non-ascii-and-control",
    hexCase: "upper",
  });
  assert.equal(nonAsciiCtrl.ok, true);
  assert.equal(
    nonAsciiCtrl.output,
    "A\\u0009\\u000A\\u4E2D\\uD83D\\uDE00",
  );

  // all + lowercase hex
  const allLower = escapeUnicode("A中😀", {
    format: "js-u4",
    scope: "all",
    hexCase: "lower",
  });
  assert.equal(allLower.ok, true);
  assert.equal(allLower.output, "\\u0041\\u4e2d\\ud83d\\ude00");

  // Lowercase / mixed-case hex accepted on unescape
  const unescMixed = unescapeUnicode("\\u0041\\u4e2D\\ud83D\\uDe00", {
    format: "js-u4",
  });
  assert.equal(unescMixed.ok, true);
  assert.equal(unescMixed.output, "A中😀");
});

test("preserves original Unicode sequences without normalization, CRLF/LF/CR line endings, and SRS-04 backslash rules", () => {
  // No NFC/NFD normalization: U+00E9 vs U+0065 + U+0301
  const composed = escapeUnicode("\u00E9", { format: "js-u4", scope: "all" });
  const decomposed = escapeUnicode("e\u0301", { format: "js-u4", scope: "all" });
  assert.equal(composed.ok, true);
  assert.equal(decomposed.ok, true);
  assert.equal(composed.output, "\\u00E9");
  assert.equal(decomposed.output, "\\u0065\\u0301");
  assert.equal(unescapeUnicode(composed.output).output, "\u00E9");
  assert.equal(unescapeUnicode(decomposed.output).output, "e\u0301");

  // Mixed CRLF / LF / CR preserved verbatim
  const multiline = "行1\r\nline2\n行3\rend";
  const escLines = escapeUnicode(multiline, {
    format: "js-u4",
    scope: "non-ascii",
  });
  assert.equal(escLines.ok, true);
  assert.equal(escLines.output, "\\u884C1\r\nline2\n\\u884C3\rend");
  const unescLines = unescapeUnicode(escLines.output, { format: "js-u4" });
  assert.equal(unescLines.ok, true);
  assert.equal(unescLines.output, multiline);
  assert.ok(unescLines.warnings.includes("CONTAINS_CONTROL_CHARS"));

  // Consecutive backslashes & single-pass rule (SRS-04)
  const doubleBs = unescapeUnicode("\\\\u0041", { format: "js-u4" });
  assert.equal(doubleBs.ok, true);
  assert.equal(doubleBs.output, "\\A");

  const tripleBs = unescapeUnicode("\\\\\\u0041", { format: "js-u4" });
  assert.equal(tripleBs.ok, true);
  assert.equal(tripleBs.output, "\\\\A");

  // Single-pass: \u005Cu0041 -> \u0041 (not re-parsed into 'A')
  const singlePass = unescapeUnicode("\\u005Cu0041", { format: "js-u4" });
  assert.equal(singlePass.ok, true);
  assert.equal(singlePass.output, "\\u0041");

  // Non-Unicode escapes stay literal
  const literalEsc = unescapeUnicode("a\\nb\\tc\\U0041", { format: "js-u4" });
  assert.equal(literalEsc.ok, true);
  assert.equal(literalEsc.output, "a\\nb\\tc\\U0041");
});

test("strict unescape rejects malformed sequences, out-of-range code points, and unpaired surrogates with 1-based line/column", () => {
  // Incomplete \u12 on line 2, col 3
  const shortU4 = unescapeUnicode("ok\nab\\u12", { format: "js-u4" });
  assert.equal(shortU4.ok, false);
  assert.equal(shortU4.error.code, "INCOMPLETE_ESCAPE_SEQUENCE");
  assert.equal(shortU4.error.line, 2);
  assert.equal(shortU4.error.column, 3);

  // Non-hex \uZZZZ
  const badHex = unescapeUnicode("x\\uZZZZ", { format: "js-u4" });
  assert.equal(badHex.ok, false);
  assert.equal(badHex.error.code, "INVALID_ESCAPE_SEQUENCE");
  assert.equal(badHex.error.line, 1);
  assert.equal(badHex.error.column, 2);

  // \u{1F600} in js-u4 mode -> UNSUPPORTED_ESCAPE_SYNTAX
  const wrongFormat = unescapeUnicode("\\u{1F600}", { format: "js-u4" });
  assert.equal(wrongFormat.ok, false);
  assert.equal(wrongFormat.error.code, "UNSUPPORTED_ESCAPE_SYNTAX");
  assert.equal(wrongFormat.error.line, 1);
  assert.equal(wrongFormat.error.column, 1);

  // Empty braces \u{} in es6-brace
  const emptyBrace = unescapeUnicode("a\\u{}", { format: "es6-brace" });
  assert.equal(emptyBrace.ok, false);
  assert.equal(emptyBrace.error.code, "INVALID_ESCAPE_SEQUENCE");
  assert.equal(emptyBrace.error.column, 2);

  // Out-of-range \u{110000}
  const outOfRange = unescapeUnicode("\\u{110000}", { format: "es6-brace" });
  assert.equal(outOfRange.ok, false);
  assert.equal(outOfRange.error.code, "CODE_POINT_OUT_OF_RANGE");

  // Lone high surrogate \uD800
  const loneHigh = unescapeUnicode("hi\\uD800", { format: "js-u4" });
  assert.equal(loneHigh.ok, false);
  assert.equal(loneHigh.error.code, "UNPAIRED_SURROGATE_ESCAPE");
  assert.equal(loneHigh.error.column, 3);

  // Reversed surrogate pair \uDE00\uD83D
  const reversed = unescapeUnicode("\\uDE00\\uD83D", { format: "js-u4" });
  assert.equal(reversed.ok, false);
  assert.equal(reversed.error.code, "UNPAIRED_SURROGATE_ESCAPE");
  assert.equal(reversed.error.column, 1);

  // Non-adjacent surrogate pair \uD83D \uDE00
  const spaced = unescapeUnicode("\\uD83D \\uDE00", { format: "js-u4" });
  assert.equal(spaced.ok, false);
  assert.equal(spaced.error.code, "UNPAIRED_SURROGATE_ESCAPE");

  // Surrogate code point inside \u{D800}
  const braceSurrogate = unescapeUnicode("\\u{D800}", { format: "es6-brace" });
  assert.equal(braceSurrogate.ok, false);
  assert.equal(braceSurrogate.error.code, "UNPAIRED_SURROGATE_ESCAPE");

  // Python \U1234 too short
  const shortPy = unescapeUnicode("\\U1234", { format: "python-u8" });
  assert.equal(shortPy.ok, false);
  assert.equal(shortPy.error.code, "INCOMPLETE_ESCAPE_SEQUENCE");

  // Codepoint U+110000 out of range and U+12 too short
  const cpOor = unescapeUnicode("U+110000", { format: "codepoint" });
  assert.equal(cpOor.ok, false);
  assert.equal(cpOor.error.code, "CODE_POINT_OUT_OF_RANGE");

  const cpShort = unescapeUnicode("U+12", { format: "codepoint" });
  assert.equal(cpShort.ok, false);
  assert.equal(cpShort.error.code, "INCOMPLETE_ESCAPE_SEQUENCE");
});

test("rejects empty input, raw unpaired UTF-16 surrogates, A-013 size limits, and missing capabilities without leaking input", () => {
  // Empty input
  const emptyEsc = escapeUnicode("");
  assert.equal(emptyEsc.ok, false);
  assert.equal(emptyEsc.error.code, "EMPTY_INPUT");

  const emptyUnesc = unescapeUnicode("");
  assert.equal(emptyUnesc.ok, false);
  assert.equal(emptyUnesc.error.code, "EMPTY_INPUT");

  // Unpaired UTF-16 surrogate in raw input (both escape and unescape)
  const rawBadEsc = escapeUnicode("a\r\nb\uD83Dc");
  assert.equal(rawBadEsc.ok, false);
  assert.equal(rawBadEsc.error.code, "INVALID_RAW_SURROGATE");
  assert.equal(rawBadEsc.error.line, 2);
  assert.equal(rawBadEsc.error.column, 2);

  const rawBadUnesc = unescapeUnicode("ok\uDC00");
  assert.equal(rawBadUnesc.ok, false);
  assert.equal(rawBadUnesc.error.code, "INVALID_RAW_SURROGATE");
  assert.equal(rawBadUnesc.error.line, 1);
  assert.equal(rawBadUnesc.error.column, 3);

  // A-013 size limit (5 MiB default, configurable for test) with zero sensitive leakage
  assert.equal(MAX_UNICODE_INPUT_BYTES, 5 * 1024 * 1024);
  assert.equal(UNICODE_ESCAPE_LIMITS.maxInputBytes, 5 * 1024 * 1024);

  const secret = "super-secret-password-value";
  const over = escapeUnicode(secret, { maxBytes: 8 });
  assert.equal(over.ok, false);
  assert.equal(over.error.code, "INPUT_TOO_LARGE");
  assert.equal(over.error.maxBytes, 8);
  assert.ok(!JSON.stringify(over).includes("super-secret"));

  // Capability check
  const missingCaps = checkUnicodeToolCapabilities({
    TextEncoder: undefined,
    fromCodePoint: String.fromCodePoint,
    codePointAt: String.prototype.codePointAt,
  });
  assert.equal(areUnicodeToolCapabilitiesAvailable(missingCaps), false);

  const capErr = escapeUnicode("hello", {}, missingCaps);
  assert.equal(capErr.ok, false);
  assert.equal(capErr.error.code, "CAPABILITY_UNAVAILABLE");
});

test("UnicodeTaskController discards stale task results", () => {
  const queued = [];
  const controller = new UnicodeTaskController((fn) => {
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

test("T-34 source files enforce zero console.log, zero browser persistence, and zero network calls", () => {
  const files = [
    "src/utils/unicodeEscape/types.ts",
    "src/utils/unicodeEscape/validation.ts",
    "src/utils/unicodeEscape/engine.ts",
    "src/utils/unicodeEscape/index.ts",
    "src/features/unicode-escape/taskController.ts",
    "src/features/unicode-escape/sample.ts",
    "src/features/unicode-escape/i18n.ts",
    "src/features/unicode-escape/UnicodeEscapePage.tsx",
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
