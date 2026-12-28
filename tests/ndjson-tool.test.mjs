/**
 * @file Comprehensive unit, boundary, lossless-fidelity, BOM/surrogate,
 * error-aggregation, race-protection, and static security/privacy audit tests
 * for T-32 NDJSON Converter (FEAT-T-32).
 *
 * Covers UT-T-32-N, UT-T-32-B, UT-T-32-E, and UT-T-32-S from SDD-T32.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  NDJSON_CANDIDATE_WHITELIST,
  NDJSON_TOOL_LIMITS,
  jsonToNdjson,
  measureNdjsonTextStats,
  ndjsonToJson,
  normalizeNdjson,
  processNdjson,
} from "../src/utils/ndjsonTool/index.ts";
import { NdjsonTaskController } from "../src/features/ndjson-converter/taskController.ts";

test("UT-T-32-N: bidirectional conversion, multi-type lines, SRS candidate vector, and lossless fidelity", () => {
  // SRS-03 candidate test vector: two lines 1 and 2 -> [1,2]
  const simple = ndjsonToJson("1\n2", { indent: "minify" });
  assert.equal(simple.ok, true);
  if (!simple.ok) return;
  assert.equal(simple.output, "[1,2]");
  assert.equal(simple.recordCount, 2);
  assert.equal(simple.ignoredEmptyLines, 0);

  // Full lossless fidelity: > MAX_SAFE_INTEGER, -0, 1.0, escapes, key order, CJK & Emoji
  const ndjsonInput = [
    '{"z":1,"a":9007199254740993,"negZero":-0,"dec":1.0,"msg":"中文 🚀\\nline2"}',
    '["arr",true,false,null]',
    '"plain string"',
    "42.00",
    "true",
    "null",
  ].join("\n");

  const toJson = ndjsonToJson(ndjsonInput, { indent: 2 });
  assert.equal(toJson.ok, true);
  if (!toJson.ok) return;
  assert.equal(toJson.recordCount, 6);
  assert.deepEqual(toJson.topLevelTypeCounts, {
    object: 1,
    array: 1,
    string: 1,
    number: 1,
    boolean: 1,
    null: 1,
  });
  assert.ok(toJson.output.includes('"z": 1,\n    "a": 9007199254740993'));
  assert.ok(toJson.output.includes('"negZero": -0'));
  assert.ok(toJson.output.includes('"dec": 1.0'));
  assert.ok(toJson.output.includes('"msg": "中文 🚀\\nline2"'));
  assert.ok(toJson.output.includes("42.00"));
  assert.equal(toJson.output.includes("\r"), false);

  // Round-trip JSON Array -> NDJSON (strict single-line per record, LF delimited)
  const backToNdjson = jsonToNdjson(toJson.output, { trailingNewline: true });
  assert.equal(backToNdjson.ok, true);
  if (!backToNdjson.ok) return;
  assert.equal(backToNdjson.recordCount, 6);
  assert.equal(backToNdjson.output, `${ndjsonInput}\n`);
  assert.equal(backToNdjson.output.includes("\r"), false);
  const outLines = backToNdjson.output.slice(0, -1).split("\n");
  assert.equal(outLines.length, 6);
  assert.ok(outLines[0].includes("9007199254740993"));
  assert.ok(outLines[0].includes("-0"));
  assert.ok(outLines[0].includes("1.0"));
  assert.ok(outLines[0].includes('"msg":"中文 🚀\\nline2"'));

  // Trailing newline disabled
  const noTrailing = jsonToNdjson(toJson.output, { trailingNewline: false });
  assert.equal(noTrailing.ok, true);
  if (noTrailing.ok) {
    assert.equal(noTrailing.output.endsWith("\n"), false);
    assert.equal(noTrailing.output, ndjsonInput);
  }

  // Empty JSON array [] -> valid 0-record neutral result
  const emptyArr = jsonToNdjson("   []  ");
  assert.equal(emptyArr.ok, true);
  if (emptyArr.ok) {
    assert.equal(emptyArr.recordCount, 0);
    assert.equal(emptyArr.output, "");
    assert.equal(emptyArr.outputBytes, 0);
  }

  // Normalize NDJSON removes extra spaces and blank lines while preserving literals
  const messyNdjson =
    '  { "id" : 9007199254740993 , "v" : -0 }  \r\n\r\n  [ 1.0 , "a" ]  \r\n';
  const normalized = normalizeNdjson(messyNdjson, {
    blankLinePolicy: "ignore",
    trailingNewline: true,
  });
  assert.equal(normalized.ok, true);
  if (normalized.ok) {
    assert.equal(normalized.recordCount, 2);
    assert.equal(normalized.ignoredEmptyLines, 1);
    assert.equal(
      normalized.output,
      '{"id":9007199254740993,"v":-0}\n[1.0,"a"]\n',
    );
  }
});

test("UT-T-32-B: mixed CRLF/LF/CR, trailing newline, U+2028/U+2029 non-splitting, and blank-line policies", () => {
  // Mixed CRLF, LF, CR with literal U+2028 and U+2029 inside JSON strings
  const withLineSep =
    '{"text":"before\u2028after"}\r\n{"text":"x\u2029y"}\r{"k":3}\n';
  const res = ndjsonToJson(withLineSep, { indent: "minify" });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.recordCount, 3);
  assert.equal(res.ignoredEmptyLines, 0);
  assert.equal(
    res.output,
    '[{"text":"before\u2028after"},{"text":"x\u2029y"},{"k":3}]',
  );

  // Blank line handling: ignore vs strict error
  const withBlanks = '{"a":1}\n\n   \t  \n{"b":2}\n';
  const ignored = ndjsonToJson(withBlanks, {
    blankLinePolicy: "ignore",
    indent: "minify",
  });
  assert.equal(ignored.ok, true);
  if (ignored.ok) {
    assert.equal(ignored.recordCount, 2);
    assert.equal(ignored.ignoredEmptyLines, 2);
    assert.equal(ignored.output, '[{"a":1},{"b":2}]');
  }

  const strictBlank = ndjsonToJson(withBlanks, { blankLinePolicy: "error" });
  assert.equal(strictBlank.ok, false);
  if (!strictBlank.ok) {
    assert.equal(strictBlank.error.code, "NDJSON_LINE_ERRORS");
    assert.equal(strictBlank.error.totalLineErrors, 2);
    assert.deepEqual(strictBlank.error.lineErrors?.[0], {
      kind: "blank-line",
      line: 2,
      column: 1,
    });
    assert.deepEqual(strictBlank.error.lineErrors?.[1], {
      kind: "blank-line",
      line: 3,
      column: 1,
    });
  }
});

test("UT-T-32-B: leading BOM ignored (output BOM-free), non-leading BOM rejected, raw unpaired surrogates rejected", () => {
  // Leading U+FEFF BOM on line 1 is ignored, positions keep BOM at col 1, output has no BOM
  const leadingBom = '\uFEFF{"a":1}\n{"b":2}';
  const okBom = ndjsonToJson(leadingBom, { indent: "minify" });
  assert.equal(okBom.ok, true);
  if (okBom.ok) {
    assert.equal(okBom.hasLeadingBom, true);
    assert.equal(okBom.output.charCodeAt(0) === 0xfeff, false);
    assert.equal(okBom.output, '[{"a":1},{"b":2}]');
  }

  // Leading BOM + syntax error on line 1 preserves col offset (BOM is col 1)
  const bomSyntaxErr = '\uFEFF{"a":1,}';
  const errBom1 = ndjsonToJson(bomSyntaxErr);
  assert.equal(errBom1.ok, false);
  if (!errBom1.ok) {
    assert.equal(errBom1.hasLeadingBom, true);
    assert.equal(errBom1.error.code, "NDJSON_LINE_ERRORS");
    assert.equal(errBom1.error.lineErrors?.[0]?.line, 1);
    // Index 0 = BOM (col 1), '{' = col 2, ..., ',' = col 8, '}' = col 9 (T-02 reports TRAILING_COMMA at '}')
    assert.equal(errBom1.error.lineErrors?.[0]?.column, 9);
  }

  // Non-leading U+FEFF BOM on line 2 MUST be rejected as RFC 8259 syntax error
  const line2Bom = '{"a":1}\n\uFEFF{"b":2}';
  const errBom2 = ndjsonToJson(line2Bom);
  assert.equal(errBom2.ok, false);
  if (!errBom2.ok) {
    assert.equal(errBom2.hasLeadingBom, false);
    assert.equal(errBom2.error.code, "NDJSON_LINE_ERRORS");
    assert.equal(errBom2.error.lineErrors?.[0]?.line, 2);
    assert.equal(errBom2.error.lineErrors?.[0]?.column, 1);
  }

  // Raw unpaired UTF-16 surrogate rejected up front with exact global position
  const rawSurrogate = '{"ok":1}\n{"bad":"\uD800"}';
  const surRes = ndjsonToJson(rawSurrogate);
  assert.equal(surRes.ok, false);
  if (!surRes.ok) {
    assert.equal(surRes.error.code, "INVALID_RAW_SURROGATE");
    assert.deepEqual(surRes.error.position, { line: 2, column: 9 });
  }

  // Empty, whitespace-only, and BOM-only inputs
  const emptyRes = ndjsonToJson("");
  assert.equal(emptyRes.ok, false);
  if (!emptyRes.ok) assert.equal(emptyRes.error.code, "EMPTY_INPUT");

  const wsOnly = ndjsonToJson("   \n\t\r\n  ");
  assert.equal(wsOnly.ok, false);
  if (!wsOnly.ok) assert.equal(wsOnly.error.code, "NO_RECORDS");

  const bomOnly = ndjsonToJson("\uFEFF");
  assert.equal(bomOnly.ok, false);
  if (!bomOnly.ok) {
    assert.equal(bomOnly.hasLeadingBom, true);
    assert.equal(bomOnly.error.code, "NO_RECORDS");
  }
});

test("UT-T-32-B: A-013 limits (maxInputBytes fast-path honesty, maxRecords, maxNestingDepth, maxDiagnostics)", () => {
  // Fast-path INPUT_TOO_LARGE must NOT misrepresent UTF-16 length as exact actualBytes
  const multiByte = "中".repeat(20); // 20 UTF-16 units, 60 UTF-8 bytes
  const fastOver = ndjsonToJson(multiByte, { maxInputBytes: 10 });
  assert.equal(fastOver.ok, false);
  if (!fastOver.ok) {
    assert.equal(fastOver.error.code, "INPUT_TOO_LARGE");
    assert.equal(fastOver.error.actualBytes, undefined);
    assert.equal(fastOver.error.minBytes, 20);
    assert.equal(fastOver.error.maxBytes, 10);
  }

  // Scan-path INPUT_TOO_LARGE (UTF-16 len <= max, UTF-8 bytes > max)
  const scanOver = ndjsonToJson(multiByte, { maxInputBytes: 30 });
  assert.equal(scanOver.ok, false);
  if (!scanOver.ok) {
    assert.equal(scanOver.error.code, "INPUT_TOO_LARGE");
    assert.equal(scanOver.error.actualBytes, undefined);
    assert.ok((scanOver.error.minBytes ?? 0) > 30);
    assert.equal(scanOver.error.maxBytes, 30);
  }

  // maxRecords enforcement in both directions
  const tooManyNdjson = ndjsonToJson("1\n2\n3\n4", { maxRecords: 3 });
  assert.equal(tooManyNdjson.ok, false);
  if (!tooManyNdjson.ok) {
    assert.equal(tooManyNdjson.error.code, "TOO_MANY_RECORDS");
    assert.equal(tooManyNdjson.error.maxRecords, 3);
  }

  const tooManyJson = jsonToNdjson("[1,2,3,4]", { maxRecords: 3 });
  assert.equal(tooManyJson.ok, false);
  if (!tooManyJson.ok) {
    assert.equal(tooManyJson.error.code, "TOO_MANY_RECORDS");
    assert.equal(tooManyJson.error.actualRecords, 4);
    assert.equal(tooManyJson.error.maxRecords, 3);
  }

  // maxNestingDepth enforcement
  const deep = "[[[[1]]]]"; // depth 4
  const depthErr = ndjsonToJson(deep, { maxNestingDepth: 3 });
  assert.equal(depthErr.ok, false);
  if (!depthErr.ok) {
    assert.equal(depthErr.error.code, "NDJSON_LINE_ERRORS");
    assert.equal(depthErr.error.lineErrors?.[0]?.kind, "nesting-depth");
  }

  const depthJsonErr = jsonToNdjson("[[[[1]]]]", { maxNestingDepth: 3 });
  assert.equal(depthJsonErr.ok, false);
  if (!depthJsonErr.ok) {
    assert.equal(depthJsonErr.error.code, "MAX_NESTING_DEPTH_EXCEEDED");
  }

  // maxDiagnostics truncation preserves real total count
  const fiveBadLines = "{\n{\n{\n{\n{";
  const truncatedErr = ndjsonToJson(fiveBadLines, { maxDiagnostics: 2 });
  assert.equal(truncatedErr.ok, false);
  if (!truncatedErr.ok) {
    assert.equal(truncatedErr.error.code, "NDJSON_LINE_ERRORS");
    assert.equal(truncatedErr.error.totalLineErrors, 5);
    assert.equal(truncatedErr.error.lineErrors?.length, 2);
    assert.equal(truncatedErr.error.lineErrorsTruncated, true);
  }

  // Verify text stats helper: 'a'(1) + '\r\n'(2) + 'b'(1) + '\n'(1) + '🚀'(4) = 9 bytes
  assert.deepEqual(measureNdjsonTextStats("a\r\nb\n🚀"), {
    lines: 3,
    bytes: 9,
    codePoints: 5,
  });
});

test("UT-T-32-E: multi-line error aggregation (all-or-nothing), global warning positions, top-level non-array, and anti-race controller", async () => {
  // Multi-line errors: trailing comma on line 2, comment on line 4, single quote on line 5
  const badNdjson = [
    '{"ok":1}',
    '{"bad":1,}',
    '{"ok":2}',
    "// comment not allowed",
    "{'single':true}",
  ].join("\n");

  const errRes = ndjsonToJson(badNdjson);
  assert.equal(errRes.ok, false);
  if (!errRes.ok) {
    assert.equal(errRes.error.code, "NDJSON_LINE_ERRORS");
    assert.equal(errRes.error.totalLineErrors, 3);
    assert.deepEqual(
      errRes.error.lineErrors?.map((e) => ({
        line: e.line,
        code: e.jsonErrorCode,
      })),
      [
        { line: 2, code: "TRAILING_COMMA" },
        { line: 4, code: "COMMENTS_NOT_ALLOWED" },
        { line: 5, code: "SINGLE_QUOTES_NOT_ALLOWED" },
      ],
    );
    // Ensure no partial output property exists on failure
    assert.equal("output" in errRes, false);
  }

  // SRS candidate test: line 2 is '{' -> reports line 2 error
  const srsErr = ndjsonToJson("1\n{");
  assert.equal(srsErr.ok, false);
  if (!srsErr.ok) {
    assert.equal(srsErr.error.lineErrors?.[0]?.line, 2);
  }

  // Duplicate keys & unpaired surrogate escapes report global line/column positions
  const warnNdjson = [
    '{"ok":1}',
    '{"k":1,"k":2}',
    '{"esc":"\\uD800"}',
  ].join("\n");
  const warnRes = ndjsonToJson(warnNdjson);
  assert.equal(warnRes.ok, true);
  if (warnRes.ok) {
    assert.equal(warnRes.warnings.totalDuplicateKeys, 1);
    assert.equal(warnRes.warnings.duplicateKeys[0].firstPosition.line, 2);
    assert.equal(warnRes.warnings.duplicateKeys[0].duplicatePosition.line, 2);
    assert.equal(warnRes.warnings.totalUnpairedSurrogates, 1);
    assert.equal(warnRes.warnings.unpairedSurrogates[0].position.line, 3);
  }

  // JSON -> NDJSON rejects non-array top-level types explicitly
  for (const [payload, expectedType] of [
    ['{"a":1}', "object"],
    ['"str"', "string"],
    ["123", "number"],
    ["true", "boolean"],
    ["null", "null"],
  ]) {
    const nonArr = jsonToNdjson(payload);
    assert.equal(nonArr.ok, false);
    if (!nonArr.ok) {
      assert.equal(nonArr.error.code, "TOP_LEVEL_NOT_ARRAY");
      assert.equal(nonArr.error.actualTopLevelType, expectedType);
    }
  }

  // Invalid options rejected cleanly
  const badOpt = processNdjson("1", {
    // @ts-expect-error testing invalid runtime operation
    operation: "invalid-op",
  });
  assert.equal(badOpt.ok, false);
  if (!badOpt.ok) assert.equal(badOpt.error.code, "INVALID_OPTIONS");

  // Anti-race controller: stale task must never commit
  const queued = [];
  const controller = new NdjsonTaskController((fn) => {
    const entry = { fn, cancelled: false };
    queued.push(entry);
    return () => {
      entry.cancelled = true;
    };
  }, false);

  const completed = [];
  const id1 = controller.submit(
    "1\n2",
    { operation: "ndjson-to-json" },
    { onComplete: (id, r) => completed.push({ id, r }) },
  );
  const id2 = controller.submit(
    "3\n4",
    { operation: "ndjson-to-json", indent: "minify" },
    { onComplete: (id, r) => completed.push({ id, r }) },
  );

  assert.equal(id2 > id1, true);
  assert.equal(queued[0].cancelled, true);
  // Even if stale callback is forcibly invoked, taskId guard drops it
  queued[0].fn();
  queued[1].fn();
  assert.equal(completed.length, 1);
  assert.equal(completed[0].id, id2);
  assert.equal(completed[0].r.ok && completed[0].r.output, "[3,4]");
  controller.dispose();
});

test("UT-T-32-S: zero eval/native JSON/storage/network/console.log and sanitized error payloads", () => {
  // Error payload must NEVER leak sensitive secret values
  const secretToken = "SUPER_SECRET_API_KEY_999888777";
  const failRes = ndjsonToJson(`{"secret": "${secretToken}",}`);
  assert.equal(failRes.ok, false);
  assert.equal(JSON.stringify(failRes).includes(secretToken), false);

  // Verify whitelist & limits exports exist and match expectations
  assert.deepEqual(NDJSON_CANDIDATE_WHITELIST.operations, [
    "ndjson-to-json",
    "json-to-ndjson",
    "normalize-ndjson",
  ]);
  assert.equal(NDJSON_TOOL_LIMITS.maxInputBytes, 5 * 1024 * 1024);

  // Static audit of all T-32 engine & UI source files
  const filesToAudit = [
    "src/utils/ndjsonTool/types.ts",
    "src/utils/ndjsonTool/engine.ts",
    "src/utils/ndjsonTool/ndjsonWorker.ts",
    "src/utils/ndjsonTool/index.ts",
    "src/features/ndjson-converter/NdjsonConverterPage.tsx",
    "src/features/ndjson-converter/taskController.ts",
    "src/features/ndjson-converter/i18n.ts",
    "src/features/ndjson-converter/samples.ts",
  ];

  const forbiddenPatterns = [
    /\beval\s*\(/,
    /\bnew\s+Function\b/,
    /\bJSON\.parse\b/,
    /\bJSON\.stringify\b/,
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
    /\bindexedDB\b/,
    /\bfetch\s*\(/,
    /\bXMLHttpRequest\b/,
    /\bWebSocket\b/,
    /\bconsole\.(log|info|debug|warn|error)\b/,
    /\bdangerouslySetInnerHTML\b/,
  ];

  for (const relPath of filesToAudit) {
    // Strip block and line comments so JSDoc compliance notes don't trigger false positives
    const rawContent = readFileSync(relPath, "utf-8");
    const codeOnly = rawContent
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/[^\n]*/g, "");
    for (const pattern of forbiddenPatterns) {
      assert.equal(
        pattern.test(codeOnly),
        false,
        `Forbidden pattern ${pattern} found in ${relPath}`,
      );
    }
  }
});
