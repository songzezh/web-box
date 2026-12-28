/**
 * @file Comprehensive unit, boundary, security, race-protection, and static
 * privacy audit tests for T-26 YAML/JSON Converter (FEAT-T-26).
 *
 * Covers UT-T-26-N, UT-T-26-B, UT-T-26-E, and UT-T-26-S from SDD-T26.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  convertJsonToYaml,
  convertYamlToJson,
  needsSafetyQuoting,
} from "../src/utils/yamlJson/index.ts";
import { YamlJsonTaskController } from "../src/features/yaml-json/taskController.ts";

test("UT-T-26-N: basic YAML <-> JSON conversion, empty containers, block scalars, flow syntax, and Unicode", () => {
  const yamlInput = [
    "name: web-toolbox",
    "count: 42",
    "active: true",
    "nothing: null",
    "emptyObj: {}",
    "emptyArr: []",
    "inline: { a: [1, 2], b: 'ok' }",
    "literal: |",
    "  line 1",
    "  中文与 Emoji 🚀",
    "folded: >",
    "  hello",
    "  world",
  ].join("\n");

  const res2 = convertYamlToJson(yamlInput, { jsonIndent: 2 });
  assert.equal(res2.ok, true);
  if (!res2.ok) return;
  const parsed = JSON.parse(res2.output);
  assert.equal(parsed.name, "web-toolbox");
  assert.equal(parsed.count, 42);
  assert.equal(parsed.active, true);
  assert.equal(parsed.nothing, null);
  assert.deepEqual(parsed.emptyObj, {});
  assert.deepEqual(parsed.emptyArr, []);
  assert.deepEqual(parsed.inline, { a: [1, 2], b: "ok" });
  assert.equal(parsed.literal, "line 1\n中文与 Emoji 🚀\n");
  assert.equal(parsed.folded, "hello world\n");

  // 4-space indent & minify modes
  const res4 = convertYamlToJson("a: 1\nb: {}", { jsonIndent: 4 });
  assert.equal(res4.ok, true);
  if (res4.ok) {
    assert.equal(res4.output, '{\n    "a": 1,\n    "b": {}\n}');
  }

  const resMin = convertYamlToJson("a: 1\nb: []", { jsonIndent: "minify" });
  assert.equal(resMin.ok, true);
  if (resMin.ok) {
    assert.equal(resMin.output, '{"a":1,"b":[]}');
  }

  // JSON -> YAML round-trip
  const toYaml = convertJsonToYaml(res2.output, {
    yamlIndent: 2,
    quoteStrategy: "minimal",
    lineWidth: 0,
    documentStartMarker: true,
  });
  assert.equal(toYaml.ok, true);
  if (!toYaml.ok) return;
  assert.ok(toYaml.output.startsWith("---\n"));
  assert.ok(toYaml.output.includes("emptyObj: {}"));
  assert.ok(toYaml.output.includes("emptyArr: []"));

  const roundTrip = convertYamlToJson(toYaml.output);
  assert.equal(roundTrip.ok, true);
  if (roundTrip.ok) {
    assert.deepEqual(JSON.parse(roundTrip.output), parsed);
  }
});

test("UT-T-26-N: YAML 1.2 Core Schema (Norway problem), safe quoting, dates, and lossless big integers", () => {
  // YAML 1.2 Core Schema keeps yes/no/on/off and dates as strings
  const yamlInput = [
    "country: NO",
    "flagYes: yes",
    "flagNo: no",
    "flagOn: on",
    "flagOff: off",
    "releaseDate: 2026-12-28",
    "bigInt: 9007199254740993",
    "negBigInt: -9007199254740995",
  ].join("\n");

  const toJson = convertYamlToJson(yamlInput, { jsonIndent: 2 });
  assert.equal(toJson.ok, true);
  if (!toJson.ok) return;
  assert.ok(toJson.output.includes('"country": "NO"'));
  assert.ok(toJson.output.includes('"flagYes": "yes"'));
  assert.ok(toJson.output.includes('"flagNo": "no"'));
  assert.ok(toJson.output.includes('"flagOn": "on"'));
  assert.ok(toJson.output.includes('"flagOff": "off"'));
  assert.ok(toJson.output.includes('"releaseDate": "2026-12-28"'));
  assert.ok(toJson.output.includes('"bigInt": 9007199254740993'));
  assert.ok(toJson.output.includes('"negBigInt": -9007199254740995'));

  // JSON -> YAML minimal quoting protects ambiguous string literals & big integers
  const jsonInput = JSON.stringify({
    sTrue: "true",
    sNull: "null",
    sNum: "123",
    sYes: "yes",
    sLeadingZero: "0123",
    sPlain: "hello-world",
  }).replace("}", ',"huge":9007199254740993}');

  assert.equal(needsSafetyQuoting("true"), true);
  assert.equal(needsSafetyQuoting("yes"), true);
  assert.equal(needsSafetyQuoting("0123"), true);
  assert.equal(needsSafetyQuoting("hello-world"), false);

  const toYaml = convertJsonToYaml(jsonInput, { quoteStrategy: "minimal" });
  assert.equal(toYaml.ok, true);
  if (!toYaml.ok) return;
  assert.ok(toYaml.output.includes('sTrue: "true"'));
  assert.ok(toYaml.output.includes('sNull: "null"'));
  assert.ok(toYaml.output.includes('sNum: "123"'));
  assert.ok(toYaml.output.includes('sYes: "yes"'));
  assert.ok(toYaml.output.includes('sLeadingZero: "0123"'));
  assert.ok(toYaml.output.includes("huge: 9007199254740993"));

  // Round-trip back to JSON preserves exact string types and big integer
  const backToJson = convertYamlToJson(toYaml.output);
  assert.equal(backToJson.ok, true);
  if (backToJson.ok) {
    assert.ok(backToJson.output.includes('"sTrue": "true"'));
    assert.ok(backToJson.output.includes('"sLeadingZero": "0123"'));
    assert.ok(backToJson.output.includes('"huge": 9007199254740993'));
  }

  // Force double quotes & 4-space indent & 80-col line width
  const doubleQuoted = convertJsonToYaml('{"msg":"plain text"}', {
    yamlIndent: 4,
    quoteStrategy: "double",
    lineWidth: 80,
  });
  assert.equal(doubleQuoted.ok, true);
  if (doubleQuoted.ok) {
    assert.ok(doubleQuoted.output.includes('"plain text"'));
  }
});

test("UT-T-26-S: blocks dangerous tags, unsupported tags, circular aliases, alias bombs, and excessive depth", () => {
  // Dangerous JS tags
  for (const dangerous of [
    'fn: !!js/function "function() { return 1; }"',
    "re: !!js/regexp /abc/g",
    "u: !!js/undefined ''",
  ]) {
    const res = convertYamlToJson(dangerous);
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.error.code, "DANGEROUS_TAG_NOT_ALLOWED");
      assert.ok(res.error.position && res.error.position.line === 1);
    }
  }

  // Unsupported custom / non-core tags
  const unsupported = convertYamlToJson(
    "bin: !!binary R0lGODlhDAAMAIQAAP//9/X17unp5WZmZgAAAOfn515eXvPz7Y6OjuDg4J+fn5OTk6enp56enmleECcgggoBADs=",
  );
  assert.equal(unsupported.ok, false);
  if (!unsupported.ok) {
    assert.equal(unsupported.error.code, "UNSUPPORTED_TAG");
  }

  // Circular alias
  const circular = convertYamlToJson("a: &self\n  - *self\n");
  assert.equal(circular.ok, false);
  if (!circular.ok) {
    assert.equal(circular.error.code, "CIRCULAR_ALIAS");
  }

  // Alias bomb (Billion Laughs pattern)
  const bomb = [
    "a: &a [1, 1, 1, 1]",
    "b: &b [*a, *a, *a, *a]",
    "c: &c [*b, *b, *b, *b]",
    "d: &d [*c, *c, *c, *c]",
    "e: &e [*d, *d, *d, *d]",
    "f: [*e, *e, *e, *e]",
  ].join("\n");
  const bombRes = convertYamlToJson(bomb, { maxAliasExpansions: 50 });
  assert.equal(bombRes.ok, false);
  if (!bombRes.ok) {
    assert.equal(bombRes.error.code, "ALIAS_EXPANSION_LIMIT");
  }

  // Max nesting depth
  const deepJson = "[".repeat(20) + "1" + "]".repeat(20);
  const deepRes = convertJsonToYaml(deepJson, { maxNestingDepth: 10 });
  assert.equal(deepRes.ok, false);
  if (!deepRes.ok) {
    assert.equal(deepRes.error.code, "MAX_DEPTH_EXCEEDED");
  }
});

test("UT-T-26-E: duplicate keys, multi-document, non-string/complex keys, NaN/Inf, and invalid JSON", () => {
  // YAML duplicate key warning (default)
  const dupYaml = "a: 1\nb: 2\na: 3\n";
  const dupWarn = convertYamlToJson(dupYaml);
  assert.equal(dupWarn.ok, true);
  if (dupWarn.ok) {
    assert.equal(dupWarn.warnings.duplicateKeysTotal, 1);
    const dw = dupWarn.warnings.items.find((w) => w.kind === "duplicate-key");
    assert.ok(dw && dw.kind === "duplicate-key");
    assert.deepEqual(dw.firstPosition, { line: 1, column: 1 });
    assert.deepEqual(dw.duplicatePosition, { line: 3, column: 1 });
  }

  // YAML duplicate key strict error
  const dupErr = convertYamlToJson(dupYaml, { duplicateKeys: "error" });
  assert.equal(dupErr.ok, false);
  if (!dupErr.ok) {
    assert.equal(dupErr.error.code, "DUPLICATE_KEY_ERROR");
  }

  // Multi-document YAML
  const multiDoc = "---\na: 1\n---\nb: 2\n";
  const multiReject = convertYamlToJson(multiDoc);
  assert.equal(multiReject.ok, false);
  if (!multiReject.ok) {
    assert.equal(multiReject.error.code, "MULTI_DOCUMENT_NOT_ALLOWED");
    assert.equal(multiReject.error.documentCount, 2);
  }
  const multiMerge = convertYamlToJson(multiDoc, { multiDocument: true });
  assert.equal(multiMerge.ok, true);
  if (multiMerge.ok) {
    assert.deepEqual(JSON.parse(multiMerge.output), [{ a: 1 }, { b: 2 }]);
    assert.ok(
      multiMerge.warnings.items.some((w) => w.kind === "multi-document-merged"),
    );
  }

  // Non-string scalar key & complex key
  const nonStrReject = convertYamlToJson("1: one\ntrue: yes");
  assert.equal(nonStrReject.ok, false);
  if (!nonStrReject.ok) {
    assert.equal(nonStrReject.error.code, "NON_STRING_KEY_NOT_ALLOWED");
  }
  const nonStrAllow = convertYamlToJson("1: one\ntrue: yes", {
    nonStringKeys: "stringify",
  });
  assert.equal(nonStrAllow.ok, true);
  if (nonStrAllow.ok) {
    assert.deepEqual(JSON.parse(nonStrAllow.output), { 1: "one", true: "yes" });
    assert.ok(
      nonStrAllow.warnings.items.some(
        (w) => w.kind === "non-string-key-stringified",
      ),
    );
  }

  const complexKey = convertYamlToJson("? [a, b]\n: value\n");
  assert.equal(complexKey.ok, false);
  if (!complexKey.ok) {
    assert.equal(complexKey.error.code, "COMPLEX_KEY_NOT_ALLOWED");
  }

  // NaN / Infinity
  for (const nf of ["x: .nan", "x: .inf", "x: -.inf"]) {
    const nfReject = convertYamlToJson(nf);
    assert.equal(nfReject.ok, false);
    if (!nfReject.ok) {
      assert.equal(nfReject.error.code, "NON_FINITE_NUMBER_NOT_ALLOWED");
    }
  }
  const nfNull = convertYamlToJson("x: .nan", { nonFiniteNumbers: "null" });
  assert.equal(nfNull.ok, true);
  if (nfNull.ok) {
    assert.deepEqual(JSON.parse(nfNull.output), { x: null });
  }

  // Invalid JSON (trailing comma, comment, single quotes)
  const trailingComma = convertJsonToYaml('{"a": 1,}');
  assert.equal(trailingComma.ok, false);
  if (!trailingComma.ok) {
    assert.equal(trailingComma.error.code, "JSON_SYNTAX_ERROR");
    assert.equal(trailingComma.error.jsonErrorCode, "TRAILING_COMMA");
    assert.deepEqual(trailingComma.error.position, { line: 1, column: 9 });
  }

  const jsonComment = convertJsonToYaml('// comment\n{"a": 1}');
  assert.equal(jsonComment.ok, false);
  if (!jsonComment.ok) {
    assert.equal(jsonComment.error.code, "JSON_SYNTAX_ERROR");
    assert.equal(jsonComment.error.jsonErrorCode, "COMMENTS_NOT_ALLOWED");
  }

  const singleQuotes = convertJsonToYaml("{'a': 1}");
  assert.equal(singleQuotes.ok, false);
  if (!singleQuotes.ok) {
    assert.equal(singleQuotes.error.code, "JSON_SYNTAX_ERROR");
    assert.equal(singleQuotes.error.jsonErrorCode, "SINGLE_QUOTES_NOT_ALLOWED");
  }
});

test("UT-T-26-B: empty input, comment-only, BOM, raw surrogates, CRLF/CR, A-013 limits, comment count, and sanitization", () => {
  // Empty input
  assert.equal(convertYamlToJson("").ok, false);
  const emptyYaml = convertYamlToJson("");
  if (!emptyYaml.ok) assert.equal(emptyYaml.error.code, "EMPTY_INPUT");

  const emptyJson = convertJsonToYaml("");
  if (!emptyJson.ok) assert.equal(emptyJson.error.code, "EMPTY_INPUT");

  // Whitespace-only & comment-only
  const wsOnly = convertYamlToJson("   \n  \t ");
  assert.equal(wsOnly.ok, false);
  if (!wsOnly.ok) assert.equal(wsOnly.error.code, "NO_DATA_CONTENT");

  const commentOnly = convertYamlToJson("# just a comment\n# second line\n");
  assert.equal(commentOnly.ok, false);
  if (!commentOnly.ok) assert.equal(commentOnly.error.code, "NO_DATA_CONTENT");

  // Leading BOM: accepted with bomIgnored=true, output has no BOM, positions count BOM at col 1
  const bomYaml = "\uFEFFa: 1\r\nb: 2";
  const bomRes = convertYamlToJson(bomYaml);
  assert.equal(bomRes.ok, true);
  if (bomRes.ok) {
    assert.equal(bomRes.bomIgnored, true);
    assert.notEqual(bomRes.output.charCodeAt(0), 0xfeff);
    assert.deepEqual(JSON.parse(bomRes.output), { a: 1, b: 2 });
  }

  const bomDup = convertYamlToJson("\uFEFFa: 1\na: 2");
  assert.equal(bomDup.ok, true);
  if (bomDup.ok) {
    assert.equal(bomDup.bomIgnored, true);
    const dw = bomDup.warnings.items.find((w) => w.kind === "duplicate-key");
    assert.ok(dw && dw.kind === "duplicate-key");
    // BOM occupies line 1 col 1, so first `a` is at line 1 col 2
    assert.deepEqual(dw.firstPosition, { line: 1, column: 2 });
  }

  // Raw unpaired UTF-16 surrogate
  const rawSurrogate = convertYamlToJson("a: \uD800");
  assert.equal(rawSurrogate.ok, false);
  if (!rawSurrogate.ok) {
    assert.equal(rawSurrogate.error.code, "INVALID_RAW_SURROGATE");
    assert.deepEqual(rawSurrogate.error.position, { line: 1, column: 4 });
  }

  // A-013 input byte limit
  const overLimit = convertYamlToJson("a: 1234567890", { maxInputBytes: 8 });
  assert.equal(overLimit.ok, false);
  if (!overLimit.ok) {
    assert.equal(overLimit.error.code, "INPUT_TOO_LARGE");
    assert.equal(overLimit.error.maxBytes, 8);
  }

  // Comments removed warning
  const withComments = convertYamlToJson(
    "# header comment\na: 1 # inline comment\n",
  );
  assert.equal(withComments.ok, true);
  if (withComments.ok) {
    assert.equal(withComments.warnings.commentsRemoved, 2);
    assert.ok(
      withComments.warnings.items.some(
        (w) => w.kind === "comments-removed" && w.count === 2,
      ),
    );
  }

  // Error sanitization: sensitive secret in malformed YAML must never appear in error object
  const secret = "SUPER_SECRET_API_TOKEN_987654321";
  const secretErr = convertYamlToJson(`token: !!js/function "${secret}"`);
  assert.equal(secretErr.ok, false);
  assert.equal(JSON.stringify(secretErr).includes(secret), false);
});

test("UT-T-26-E: YamlJsonTaskController discards stale tasks on superseding submit or invalidate", () => {
  const queue = [];
  const controller = new YamlJsonTaskController((fn) => {
    let cancelled = false;
    queue.push(() => {
      if (!cancelled) fn();
    });
    return () => {
      cancelled = true;
    };
  });

  const completed = [];
  controller.submit(() => convertYamlToJson("a: 1"), {
    onComplete: (id, res) => completed.push({ id, res }),
  });
  controller.submit(() => convertYamlToJson("b: 2"), {
    onComplete: (id, res) => completed.push({ id, res }),
  });

  for (const run of queue) run();
  assert.equal(completed.length, 1);
  assert.equal(completed[0].res.ok, true);
  if (completed[0].res.ok) {
    assert.deepEqual(JSON.parse(completed[0].res.output), { b: 2 });
  }

  // Invalidate discards queued task
  controller.submit(() => convertYamlToJson("c: 3"), {
    onComplete: (id, res) => completed.push({ id, res }),
  });
  controller.invalidate();
  for (const run of queue) run();
  assert.equal(completed.length, 1);
});

test("UT-T-26-S: static privacy and zero-persistence audit of T-26 source files", () => {
  const files = [
    "src/utils/yamlJson/types.ts",
    "src/utils/yamlJson/yamlToJson.ts",
    "src/utils/yamlJson/jsonToYaml.ts",
    "src/utils/yamlJson/index.ts",
    "src/features/yaml-json/taskController.ts",
    "src/features/yaml-json/YamlJsonConverterPage.tsx",
    "src/features/yaml-json/i18n.ts",
  ];

  const forbidden = [
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
    /\bindexedDB\b/,
    /\bconsole\.log\b/,
    /\bfetch\s*\(/,
    /\bXMLHttpRequest\b/,
    /\beval\s*\(/,
    /\bnew\s+Function\b/,
  ];

  for (const file of files) {
    const content = readFileSync(file, "utf8");
    for (const pattern of forbidden) {
      assert.equal(
        pattern.test(content),
        false,
        `Forbidden pattern ${pattern} found in ${file}`,
      );
    }
  }
});
