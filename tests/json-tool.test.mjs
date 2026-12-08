/**
 * @file Unit & regression tests for the self-built RFC 8259 JSON engine (T-02 / FEAT-T-02).
 * Covers RFC 8259 syntax, 1-based Unicode code-point positioning, BOM, empty/whitespace,
 * raw unpaired UTF-16 surrogate rejection, escaped unpaired surrogate warnings, duplicate
 * key detection & 10,000 truncation, raw literal/order preservation, deep nesting,
 * A-013 size limits, and zero JSON.parse/JSON.stringify / zero persistence guarantees.
 *
 * 自研 RFC 8259 JSON 引擎（T-02）单元与边界回归测试。
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  JSON_TOOL_LIMITS,
  formatJson,
  getCodePointSelectionEnd,
  minifyJson,
  positionToUtf16Offset,
  processJson,
  utf16OffsetToPosition,
  validateJson,
} from "../src/utils/jsonTool/index.ts";

test("minifies { \"a\": 1 } to {\"a\":1} and rejects incomplete { without output", () => {
  const minRes = minifyJson('{ "a": 1 }');
  assert.equal(minRes.ok, true);
  assert.equal(minRes.valid, true);
  assert.equal(minRes.output, '{"a":1}');
  assert.equal(minRes.bomIgnored, false);
  assert.equal(minRes.warnings.totalDuplicateKeys, 0);
  assert.equal(minRes.warnings.totalUnpairedSurrogates, 0);

  const errRes = minifyJson("{");
  assert.equal(errRes.ok, false);
  assert.equal(errRes.valid, false);
  assert.equal("output" in errRes, false);
  assert.equal(errRes.error.code, "UNEXPECTED_EOF");
  assert.deepEqual(errRes.error.position, { line: 1, column: 2 });
});

test("supports all seven RFC 8259 top-level values for validate, format, and minify", () => {
  const values = [
    '{"k":1}',
    "[1,2]",
    '"abc"',
    "123",
    "true",
    "false",
    "null",
  ];
  for (const input of values) {
    const v = validateJson(input);
    assert.equal(v.ok, true, `validate ${input}`);
    assert.equal(v.output, undefined);

    const f = formatJson(input, 2);
    assert.equal(f.ok, true, `format ${input}`);
    assert.equal(typeof f.output, "string");
    assert.equal(f.output.endsWith("\n"), false);

    const m = minifyJson(input);
    assert.equal(m.ok, true, `minify ${input}`);
    assert.equal(m.output, input);
  }
});

test("formats with 2-space and 4-space indentation, LF newlines, single-line empty structures, and no trailing newline", () => {
  const input = '{"emptyObj":{},"emptyArr":[],"a":1,"nested":{"b":[true,null]}}';

  const fmt2 = formatJson(input, 2);
  assert.equal(fmt2.ok, true);
  assert.equal(
    fmt2.output,
    [
      "{",
      '  "emptyObj": {},',
      '  "emptyArr": [],',
      '  "a": 1,',
      '  "nested": {',
      '    "b": [',
      "      true,",
      "      null",
      "    ]",
      "  }",
      "}",
    ].join("\n"),
  );
  assert.equal(fmt2.output.includes("\r"), false);
  assert.equal(fmt2.output.endsWith("\n"), false);

  const fmt4 = formatJson(input, 4);
  assert.equal(fmt4.ok, true);
  assert.equal(
    fmt4.output,
    [
      "{",
      '    "emptyObj": {},',
      '    "emptyArr": [],',
      '    "a": 1,',
      '    "nested": {',
      '        "b": [',
      "            true,",
      "            null",
      "        ]",
      "    }",
      "}",
    ].join("\n"),
  );

  // Empty root object and array stay single-line
  assert.equal(formatJson("{\n  \n}", 2).ok && formatJson("{\n  \n}", 2).output, "{}");
  assert.equal(formatJson("[\n  \n]", 4).ok && formatJson("[\n  \n]", 4).output, "[]");
});

test("enforces strict RFC 8259 grammar and reports first syntax error without leaking input text", () => {
  const cases = [
    { input: "// comment\n{}", code: "COMMENTS_NOT_ALLOWED", pos: { line: 1, column: 1 } },
    { input: "/* block */{}", code: "COMMENTS_NOT_ALLOWED", pos: { line: 1, column: 1 } },
    { input: '{\n  // inline\n  "a": 1\n}', code: "COMMENTS_NOT_ALLOWED", pos: { line: 2, column: 3 } },
    { input: '{"a": 1,}', code: "TRAILING_COMMA", pos: { line: 1, column: 9 } },
    { input: "[1,]", code: "TRAILING_COMMA", pos: { line: 1, column: 4 } },
    { input: "'single'", code: "SINGLE_QUOTES_NOT_ALLOWED", pos: { line: 1, column: 1 } },
    { input: "{'a': 1}", code: "SINGLE_QUOTES_NOT_ALLOWED", pos: { line: 1, column: 2 } },
    { input: '"line1\nline2"', code: "UNESCAPED_CONTROL_CHAR", pos: { line: 1, column: 7 } },
    { input: '"tab\there"', code: "UNESCAPED_CONTROL_CHAR", pos: { line: 1, column: 5 } },
    { input: "01", code: "INVALID_NUMBER_LEADING_ZERO", pos: { line: 1, column: 2 } },
    { input: "-01", code: "INVALID_NUMBER_LEADING_ZERO", pos: { line: 1, column: 3 } },
    { input: "+1", code: "UNEXPECTED_TOKEN", pos: { line: 1, column: 1 } },
    { input: "1.", code: "INVALID_NUMBER", pos: { line: 1, column: 3 } },
    { input: "1e+", code: "INVALID_NUMBER", pos: { line: 1, column: 4 } },
    { input: "NaN", code: "UNEXPECTED_TOKEN", pos: { line: 1, column: 1 } },
    { input: "truX", code: "INVALID_LITERAL", pos: { line: 1, column: 4 } },
    { input: "tru", code: "UNEXPECTED_EOF", pos: { line: 1, column: 4 } },
    { input: '{"a": 1} {"b": 2}', code: "UNEXPECTED_TRAILING_CONTENT", pos: { line: 1, column: 10 } },
    { input: '"\\a"', code: "INVALID_ESCAPE_SEQUENCE", pos: { line: 1, column: 3 } },
    { input: '"\\u12G4"', code: "INVALID_UNICODE_ESCAPE", pos: { line: 1, column: 6 } },
    { input: '"unterminated', code: "UNTERMINATED_STRING", pos: { line: 1, column: 14 } },
  ];

  for (const tc of cases) {
    const res = validateJson(tc.input);
    assert.equal(res.ok, false, `expected failure for ${JSON.stringify(tc.input)}`);
    assert.equal(res.error.code, tc.code, `code mismatch for ${JSON.stringify(tc.input)}`);
    assert.deepEqual(res.error.position, tc.pos, `pos mismatch for ${JSON.stringify(tc.input)}`);
  }

  // Secret token must never appear in structured error payload
  const secretInput = '{"token": "SUPER_SECRET_KEY_12345",}';
  const errRes = formatJson(secretInput);
  assert.equal(errRes.ok, false);
  assert.equal(JSON.stringify(errRes).includes("SUPER_SECRET_KEY_12345"), false);
});

test("counts columns by Unicode code point, tab as 1 col, and CRLF/LF/CR as single line breaks", () => {
  // Emoji U+1F600 is 2 UTF-16 code units but 1 Unicode code point:
  // " (1), 😀 (2), " (3), x (4)
  const emojiTrailing = '"😀"x';
  const r1 = validateJson(emojiTrailing);
  assert.equal(r1.ok, false);
  assert.equal(r1.error.code, "UNEXPECTED_TRAILING_CONTENT");
  assert.deepEqual(r1.error.position, { line: 1, column: 4 });

  // Tab counts as 1 column; CRLF counts as 1 newline; standalone CR counts as 1 newline
  const multiLine = "{\r\n\t\"a\": 1,\r\t\"b\": @\n}";
  const r2 = validateJson(multiLine);
  assert.equal(r2.ok, false);
  // Line 1: '{'
  // Line 2: '\t"a": 1,'
  // Line 3: '\t' (1), '"' (2), 'b' (3), '"' (4), ':' (5), ' ' (6), '@' (7)
  assert.deepEqual(r2.error.position, { line: 3, column: 7 });
});

test("handles empty input, whitespace-only input, and leading U+FEFF BOM accurately", () => {
  const empty = formatJson("");
  assert.equal(empty.ok, false);
  assert.equal(empty.bomIgnored, false);
  assert.equal(empty.error.code, "EMPTY_INPUT");
  assert.equal(empty.error.position, undefined);

  // Two spaces -> line 1, col 3
  const twoSpaces = formatJson("  ");
  assert.equal(twoSpaces.ok, false);
  assert.equal(twoSpaces.bomIgnored, false);
  assert.equal(twoSpaces.error.code, "MISSING_JSON_VALUE");
  assert.deepEqual(twoSpaces.error.position, { line: 1, column: 3 });

  // Only BOM -> bomIgnored: true + MISSING_JSON_VALUE at line 1, col 2
  const bomOnly = validateJson("\uFEFF");
  assert.equal(bomOnly.ok, false);
  assert.equal(bomOnly.bomIgnored, true);
  assert.equal(bomOnly.error.code, "MISSING_JSON_VALUE");
  assert.deepEqual(bomOnly.error.position, { line: 1, column: 2 });

  // BOM + two spaces -> bomIgnored: true + MISSING_JSON_VALUE at line 1, col 4
  const bomSpaces = validateJson("\uFEFF  ");
  assert.equal(bomSpaces.ok, false);
  assert.equal(bomSpaces.bomIgnored, true);
  assert.equal(bomSpaces.error.code, "MISSING_JSON_VALUE");
  assert.deepEqual(bomSpaces.error.position, { line: 1, column: 4 });

  // BOM immediately followed by illegal char -> line 1, col 2
  const bomIllegal = validateJson("\uFEFFx");
  assert.equal(bomIllegal.ok, false);
  assert.equal(bomIllegal.bomIgnored, true);
  assert.deepEqual(bomIllegal.error.position, { line: 1, column: 2 });

  // Second BOM is not ignored and causes syntax error at line 1, col 2
  const doubleBom = validateJson("\uFEFF\uFEFF{}");
  assert.equal(doubleBom.ok, false);
  assert.equal(doubleBom.bomIgnored, true);
  assert.deepEqual(doubleBom.error.position, { line: 1, column: 2 });

  // Valid BOM input -> bomIgnored: true, output has NO BOM
  const bomValidFmt = formatJson('\uFEFF{ "a": 1 }', 2);
  assert.equal(bomValidFmt.ok, true);
  assert.equal(bomValidFmt.bomIgnored, true);
  assert.equal(bomValidFmt.output?.charCodeAt(0) === 0xfeff, false);
  assert.equal(bomValidFmt.output, '{\n  "a": 1\n}');

  const bomValidMin = minifyJson('\uFEFF{ "a": 1 }');
  assert.equal(bomValidMin.ok, true);
  assert.equal(bomValidMin.bomIgnored, true);
  assert.equal(bomValidMin.output, '{"a":1}');
});

test("rejects raw unpaired UTF-16 surrogates while warning on escaped unpaired surrogates", () => {
  // Raw unpaired high surrogate -> rejected before parsing
  const rawHigh = '"a' + String.fromCharCode(0xd800) + 'b"';
  const rRawHigh = formatJson(rawHigh);
  assert.equal(rRawHigh.ok, false);
  assert.equal(rRawHigh.error.code, "INVALID_RAW_SURROGATE");
  assert.deepEqual(rRawHigh.error.position, { line: 1, column: 3 });

  // Raw unpaired low surrogate -> rejected before parsing
  const rawLow = String.fromCharCode(0xdc00);
  const rRawLow = validateJson(rawLow);
  assert.equal(rRawLow.ok, false);
  assert.equal(rRawLow.error.code, "INVALID_RAW_SURROGATE");
  assert.deepEqual(rRawLow.error.position, { line: 1, column: 1 });

  // Valid raw surrogate pair -> accepted without warning
  const rawPair = '"😀"';
  const rRawPair = formatJson(rawPair);
  assert.equal(rRawPair.ok, true);
  assert.equal(rRawPair.output, '"😀"');
  assert.equal(rRawPair.warnings.totalUnpairedSurrogates, 0);

  // Escaped unpaired high surrogate -> valid with warning, escape preserved verbatim
  const escHigh = '"\\uD800"';
  const rEscHigh = formatJson(escHigh);
  assert.equal(rEscHigh.ok, true);
  assert.equal(rEscHigh.output, '"\\uD800"');
  assert.equal(rEscHigh.warnings.totalUnpairedSurrogates, 1);
  assert.deepEqual(rEscHigh.warnings.unpairedSurrogates[0].position, {
    line: 1,
    column: 2,
  });

  // Escaped valid surrogate pair -> valid with ZERO warnings, escape preserved verbatim
  const escPair = '"\\uD83D\\uDE00"';
  const rEscPair = minifyJson(escPair);
  assert.equal(rEscPair.ok, true);
  assert.equal(rEscPair.output, '"\\uD83D\\uDE00"');
  assert.equal(rEscPair.warnings.totalUnpairedSurrogates, 0);

  // Reversed low + high -> 2 unpaired surrogate warnings
  const escReversed = '"\\uDC00\\uD800"';
  const rReversed = validateJson(escReversed);
  assert.equal(rReversed.ok, true);
  assert.equal(rReversed.warnings.totalUnpairedSurrogates, 2);
});

test("detects duplicate object keys by decoded sequence without Unicode normalization and preserves duplicates/escapes/order", () => {
  const input = '{"a": 1, "\\u0061": 2}';
  const fmt = formatJson(input, 2);
  assert.equal(fmt.ok, true);
  assert.equal(fmt.warnings.totalDuplicateKeys, 1);
  assert.equal(fmt.warnings.duplicateKeysTruncated, false);
  assert.deepEqual(fmt.warnings.duplicateKeys[0], {
    kind: "duplicate-key",
    firstPosition: { line: 1, column: 2 },
    duplicatePosition: { line: 1, column: 10 },
    occurrence: 2,
  });
  assert.equal(fmt.output, '{\n  "a": 1,\n  "\\u0061": 2\n}');

  const min = minifyJson(input);
  assert.equal(min.ok, true);
  assert.equal(min.output, '{"a":1,"\\u0061":2}');

  // Key appearing 3 times -> 2 duplicate warnings referencing the first occurrence
  const triple = '{"k":1,"k":2,"\\u006b":3}';
  const rTriple = validateJson(triple);
  assert.equal(rTriple.ok, true);
  assert.equal(rTriple.warnings.totalDuplicateKeys, 2);
  assert.deepEqual(rTriple.warnings.duplicateKeys[0].firstPosition, { line: 1, column: 2 });
  assert.deepEqual(rTriple.warnings.duplicateKeys[0].duplicatePosition, { line: 1, column: 8 });
  assert.equal(rTriple.warnings.duplicateKeys[0].occurrence, 2);
  assert.deepEqual(rTriple.warnings.duplicateKeys[1].firstPosition, { line: 1, column: 2 });
  assert.deepEqual(rTriple.warnings.duplicateKeys[1].duplicatePosition, { line: 1, column: 14 });
  assert.equal(rTriple.warnings.duplicateKeys[1].occurrence, 3);

  // NFC vs NFD are NOT normalized, so they are distinct keys
  const nfcVsNfd = '{"\\u00E9": 1, "e\\u0301": 2}';
  const rNorm = validateJson(nfcVsNfd);
  assert.equal(rNorm.ok, true);
  assert.equal(rNorm.warnings.totalDuplicateKeys, 0);

  // Raw emoji and paired surrogate escape decode to the same sequence -> duplicate
  const emojiDup = '{"😀": 1, "\\uD83D\\uDE00": 2}';
  const rEmojiDup = validateJson(emojiDup);
  assert.equal(rEmojiDup.ok, true);
  assert.equal(rEmojiDup.warnings.totalDuplicateKeys, 1);

  // Nested/sibling objects have independent key scopes
  const scoped = '{"a": {"a": 1}, "b": {"a": 2}}';
  const rScoped = validateJson(scoped);
  assert.equal(rScoped.ok, true);
  assert.equal(rScoped.warnings.totalDuplicateKeys, 0);

  // Prototype-sensitive keys do not collide or pollute
  const protoKeys = '{"__proto__": 1, "constructor": 2, "toString": 3, "hasOwnProperty": 4}';
  const rProto = formatJson(protoKeys, 2);
  assert.equal(rProto.ok, true);
  assert.equal(rProto.warnings.totalDuplicateKeys, 0);
  assert.equal(
    rProto.output,
    '{\n  "__proto__": 1,\n  "constructor": 2,\n  "toString": 3,\n  "hasOwnProperty": 4\n}',
  );
});

test("enforces 10,000 duplicate-key display cap while counting total duplicates accurately", () => {
  assert.equal(JSON_TOOL_LIMITS.maxDisplayedDuplicateKeyWarnings, 10_000);

  // Build object with 10,006 occurrences of "x" -> 10,005 duplicate warnings
  const members = Array.from({ length: 10_006 }, (_, i) => `"x":${i}`).join(",");
  const bigDupInput = `{${members}}`;
  const res = validateJson(bigDupInput);
  assert.equal(res.ok, true);
  assert.equal(res.warnings.totalDuplicateKeys, 10_005);
  assert.equal(res.warnings.duplicateKeys.length, 10_000);
  assert.equal(res.warnings.duplicateKeysTruncated, true);
});

test("preserves arbitrary-precision numbers, raw string escapes, and non-sorted numeric key order", () => {
  const input =
    '{"2":900719925474099312345,"1":1.5000,"10":-0,"sci":1e+1000,"slash":"a\\/b","esc":"\\u0061"}';
  const fmt = formatJson(input, 2);
  assert.equal(fmt.ok, true);
  assert.equal(
    fmt.output,
    [
      "{",
      '  "2": 900719925474099312345,',
      '  "1": 1.5000,',
      '  "10": -0,',
      '  "sci": 1e+1000,',
      '  "slash": "a\\/b",',
      '  "esc": "\\u0061"',
      "}",
    ].join("\n"),
  );

  const min = minifyJson(input);
  assert.equal(min.ok, true);
  assert.equal(min.output, input);
});

test("handles deep nesting iteratively without call-stack overflow and enforces A-013 input size limit", () => {
  const depth = 4000;
  const deep = "[".repeat(depth) + "1" + "]".repeat(depth);
  const v = validateJson(deep);
  assert.equal(v.ok, true);

  const m = minifyJson(deep);
  assert.equal(m.ok, true);
  assert.equal(m.output, deep);

  // A-013 size limit boundary
  const atLimit = '{"a":1}'; // 7 bytes
  assert.equal(validateJson(atLimit, { maxInputBytes: 7 }).ok, true);

  const overLimit = validateJson(atLimit, { maxInputBytes: 6 });
  assert.equal(overLimit.ok, false);
  assert.equal(overLimit.error.code, "INPUT_TOO_LARGE");
  assert.equal(overLimit.error.maxBytes, 6);

  // Multi-byte UTF-8 size check: '中' is 3 UTF-8 bytes; '"中"' is 5 bytes
  assert.equal(validateJson('"中"', { maxInputBytes: 5 }).ok, true);
  const multiByteOver = validateJson('"中"', { maxInputBytes: 4 });
  assert.equal(multiByteOver.ok, false);
  assert.equal(multiByteOver.error.code, "INPUT_TOO_LARGE");

  // Invalid options rejected cleanly
  const badOpt = processJson("{}", { operation: "format", indent: 3 });
  assert.equal(badOpt.ok, false);
  assert.equal(badOpt.error.code, "INVALID_OPTIONS");
});

test("engine source never invokes native JSON.parse/JSON.stringify, network APIs, or browser storage", () => {
  const engineDir = path.resolve("src/utils/jsonTool");
  const files = fs.readdirSync(engineDir).filter((f) => f.endsWith(".ts"));
  assert.ok(files.length >= 5);

  for (const file of files) {
    const content = fs.readFileSync(path.join(engineDir, file), "utf8");
    // Strip comments before checking runtime calls
    const codeOnly = content
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*$/gm, "");
    assert.doesNotMatch(codeOnly, /\bJSON\s*\.\s*(parse|stringify)\b/, `${file} must not call JSON.parse/stringify`);
    assert.doesNotMatch(codeOnly, /\b(localStorage|sessionStorage|indexedDB|fetch|XMLHttpRequest|sendBeacon)\b/, `${file} must not access storage or network`);
    assert.doesNotMatch(codeOnly, /\bconsole\s*\.\s*(log|info|warn|error|debug)\b/, `${file} must not log user input`);
  }
});

test("positionToUtf16Offset and utf16OffsetToPosition handle surrogate pairs, mixed line breaks, BOM, empty string, and EOF", () => {
  // 1. Empty string
  assert.equal(positionToUtf16Offset("", { line: 1, column: 1 }), 0);
  assert.equal(positionToUtf16Offset("", { line: 5, column: 3 }), 0);
  assert.deepEqual(utf16OffsetToPosition("", 0), { line: 1, column: 1 });
  assert.deepEqual(utf16OffsetToPosition("", 10), { line: 1, column: 1 });
  assert.equal(getCodePointSelectionEnd("", 0), 0);

  // 2. Emoji surrogate pairs: '"' (0, C1), '😀' (1..2, C2), '"' (3, C3), 'x' (4, C4), EOF (5, C5)
  const emojiSrc = '"😀"x';
  const emojiPairs = [
    { pos: { line: 1, column: 1 }, offset: 0, end: 1 },
    { pos: { line: 1, column: 2 }, offset: 1, end: 3 },
    { pos: { line: 1, column: 3 }, offset: 3, end: 4 },
    { pos: { line: 1, column: 4 }, offset: 4, end: 5 },
    { pos: { line: 1, column: 5 }, offset: 5, end: 5 }, // EOF
  ];
  for (const { pos, offset, end } of emojiPairs) {
    assert.equal(positionToUtf16Offset(emojiSrc, pos), offset);
    assert.deepEqual(utf16OffsetToPosition(emojiSrc, offset), pos);
    assert.equal(getCodePointSelectionEnd(emojiSrc, offset), end);
  }
  // Mid-surrogate offset maps back to that surrogate's column without splitting
  assert.deepEqual(utf16OffsetToPosition(emojiSrc, 2), { line: 1, column: 2 });

  // 3. Mixed CRLF, CR, LF and tabs
  const mixed = "a\r\n\t😀\rb\nc";
  // Line 1: 'a'(0), CRLF(1..2)
  // Line 2: '\t'(3, C1), '😀'(4..5, C2), CR(6, C3)
  // Line 3: 'b'(7, C1), LF(8, C2)
  // Line 4: 'c'(9, C1), EOF(10, C2)
  const mixedCases = [
    { pos: { line: 1, column: 1 }, offset: 0 },
    { pos: { line: 1, column: 2 }, offset: 1 },
    { pos: { line: 2, column: 1 }, offset: 3 },
    { pos: { line: 2, column: 2 }, offset: 4 },
    { pos: { line: 2, column: 3 }, offset: 6 },
    { pos: { line: 3, column: 1 }, offset: 7 },
    { pos: { line: 4, column: 1 }, offset: 9 },
    { pos: { line: 4, column: 2 }, offset: 10 },
  ];
  for (const { pos, offset } of mixedCases) {
    assert.equal(positionToUtf16Offset(mixed, pos), offset);
    assert.deepEqual(utf16OffsetToPosition(mixed, offset), pos);
  }
  // Out-of-range column clamps to end of target line; out-of-range line clamps to EOF
  assert.equal(positionToUtf16Offset(mixed, { line: 1, column: 99 }), 1);
  assert.equal(positionToUtf16Offset(mixed, { line: 99, column: 1 }), mixed.length);

  // 4. Leading U+FEFF BOM occupies line 1, col 1 (never skipped)
  const bomSrc = "\uFEFFx";
  assert.equal(positionToUtf16Offset(bomSrc, { line: 1, column: 1 }), 0);
  assert.equal(positionToUtf16Offset(bomSrc, { line: 1, column: 2 }), 1);
  assert.equal(positionToUtf16Offset(bomSrc, { line: 1, column: 3 }), 2);
  assert.deepEqual(utf16OffsetToPosition(bomSrc, 0), { line: 1, column: 1 });
  assert.deepEqual(utf16OffsetToPosition(bomSrc, 1), { line: 1, column: 2 });
  assert.deepEqual(utf16OffsetToPosition(bomSrc, 2), { line: 1, column: 3 });

  // 5. Whitespace-only EOF positioning
  const twoSpaces = "  ";
  const wsErr = validateJson(twoSpaces);
  assert.equal(wsErr.ok, false);
  assert.equal(positionToUtf16Offset(twoSpaces, wsErr.error.position), 2);
  assert.equal(getCodePointSelectionEnd(twoSpaces, 2), 2);
  assert.deepEqual(utf16OffsetToPosition(twoSpaces, 2), { line: 1, column: 3 });
});
