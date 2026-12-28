/**
 * @file Unit & security regression tests for T-14 CSV/JSON Converter (FEAT-T-14).
 * Covers:
 * - CSV -> JSON: RFC 4180 quotes/escaped ""/commas/multiline CRLF & LF, multi-delimiters
 *   (, / \t / ; / |) + auto-detection, header vs headerless, duplicate & empty headers,
 *   inconsistent column counts, type inference (leading zeros & unsafe large integer
 *   fidelity), JSON indent (2 / 4 / minify), UTF-8 BOM stripping, and 1-based error
 *   location for unclosed quotes / invalid quote chars.
 * - JSON -> CSV: heterogeneous object header merging, nested flatten vs stringify,
 *   2D arrays, single object wrapping, RFC 4180 escaping + quoteAll + CRLF, Excel BOM
 *   helper, formula-injection advisory warning without mutating data, invalid JSON
 *   1-based error location, and unsupported root rejection.
 * - Common boundaries: empty/whitespace input, raw unpaired surrogates, A-013 byte & row
 *   limits without sensitive leakage, table preview truncation, taskId race protection,
 *   and zero console.log / zero browser persistence / zero network calls.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  CSV_JSON_LIMITS,
  MAX_CSV_JSON_INPUT_BYTES,
  UTF8_BOM,
  buildCsvDownloadContent,
  convertCsvToJson,
  convertJsonToCsv,
  detectCsvDelimiter,
} from "../src/utils/csvJson/index.ts";
import { CsvJsonTaskController } from "../src/features/csv-json/taskController.ts";

test("CSV -> JSON handles RFC 4180 quoted fields, escaped quotes, embedded commas, and multiline CRLF/LF cells", () => {
  const csv = [
    "id,name,bio",
    '1,"Alice, Bob","She said ""Hello""\r\nSecond line"',
    '2,张伟,"Line A\nLine B"',
    "",
  ].join("\r\n");

  const res = convertCsvToJson(csv);
  assert.equal(res.ok, true);
  assert.equal(res.rowCount, 2);
  assert.equal(res.columnCount, 3);
  const parsed = JSON.parse(res.output);
  assert.deepEqual(parsed, [
    {
      id: "1",
      name: "Alice, Bob",
      bio: 'She said "Hello"\r\nSecond line',
    },
    {
      id: "2",
      name: "张伟",
      bio: "Line A\nLine B",
    },
  ]);
});

test("CSV -> JSON supports comma, tab, semicolon, pipe delimiters and auto-detection", () => {
  const tsv = "a\tb\tc\n1\t2\t3";
  assert.equal(detectCsvDelimiter(tsv), "\t");
  const tsvRes = convertCsvToJson(tsv, { delimiter: "auto" });
  assert.equal(tsvRes.ok, true);
  assert.equal(tsvRes.detectedDelimiter, "\t");
  assert.deepEqual(JSON.parse(tsvRes.output), [{ a: "1", b: "2", c: "3" }]);

  const semi = 'x;y\n"a,b";c';
  assert.equal(detectCsvDelimiter(semi), ";");
  const semiRes = convertCsvToJson(semi, { delimiter: "auto" });
  assert.equal(semiRes.ok, true);
  assert.equal(semiRes.detectedDelimiter, ";");
  assert.deepEqual(JSON.parse(semiRes.output), [{ x: "a,b", y: "c" }]);

  const pipe = "k|v\nfoo|bar";
  const pipeRes = convertCsvToJson(pipe, { delimiter: "|" });
  assert.equal(pipeRes.ok, true);
  assert.deepEqual(JSON.parse(pipeRes.output), [{ k: "foo", v: "bar" }]);
});

test("CSV -> JSON handles headerless 2D arrays, duplicate headers, empty headers, inconsistent columns, and indent modes", () => {
  // Headerless 2D array
  const noHeader = convertCsvToJson("a,b\n1,2", {
    hasHeader: false,
    jsonIndent: "minify",
  });
  assert.equal(noHeader.ok, true);
  assert.equal(noHeader.output, '[["a","b"],["1","2"]]');

  // Duplicate & empty headers + inconsistent row lengths
  const messy = "name,,name\nAlice,1,Bob,extra\nOnlyOne";
  const res = convertCsvToJson(messy, { hasHeader: true, jsonIndent: 4 });
  assert.equal(res.ok, true);
  assert.ok(res.warnings.some((w) => w.code === "DUPLICATE_HEADERS_RENAMED"));
  assert.ok(res.warnings.some((w) => w.code === "EMPTY_HEADERS_FILLED"));
  assert.ok(res.warnings.some((w) => w.code === "INCONSISTENT_COLUMN_COUNT"));
  assert.ok(res.output.includes('    "name": "Alice"'));
  assert.deepEqual(JSON.parse(res.output), [
    { name: "Alice", column_2: "1", name_2: "Bob", column_4: "extra" },
    { name: "OnlyOne", column_2: "", name_2: "", column_4: "" },
  ]);
});

test("CSV -> JSON type inference preserves leading zeros and unsafe large integers while converting safe scalars", () => {
  const csv = [
    "code,bigId,count,ratio,flag,empty,nil",
    "00123,9007199254740993,42,-3.14,true,,null",
    "0,9007199254740991,0,1e2,false,text,NULL",
  ].join("\n");

  // Default (inferTypes: false) -> all strings
  const asStrings = convertCsvToJson(csv);
  assert.equal(asStrings.ok, true);
  assert.deepEqual(JSON.parse(asStrings.output)[0], {
    code: "00123",
    bigId: "9007199254740993",
    count: "42",
    ratio: "-3.14",
    flag: "true",
    empty: "",
    nil: "null",
  });

  // inferTypes: true -> safe numbers/booleans/null inferred; leading-zero & unsafe int stay strings
  const inferred = convertCsvToJson(csv, { inferTypes: true });
  assert.equal(inferred.ok, true);
  assert.deepEqual(JSON.parse(inferred.output), [
    {
      code: "00123",
      bigId: "9007199254740993",
      count: 42,
      ratio: -3.14,
      flag: true,
      empty: "",
      nil: null,
    },
    {
      code: 0,
      bigId: 9007199254740991,
      count: 0,
      ratio: 100,
      flag: false,
      empty: "text",
      nil: "NULL",
    },
  ]);
});

test("CSV -> JSON strips leading UTF-8 BOM with warning and reports precise 1-based line/column for quote errors", () => {
  const withBom = `${UTF8_BOM}a,b\n1,2`;
  const bomRes = convertCsvToJson(withBom);
  assert.equal(bomRes.ok, true);
  assert.equal(bomRes.bomStripped, true);
  assert.ok(bomRes.warnings.some((w) => w.code === "BOM_STRIPPED"));
  assert.ok(!bomRes.output.startsWith(UTF8_BOM));
  assert.deepEqual(JSON.parse(bomRes.output), [{ a: "1", b: "2" }]);

  // Unclosed quote on line 2, col 3
  const unclosed = 'a,b\n1,"unterminated';
  const unclosedRes = convertCsvToJson(unclosed);
  assert.equal(unclosedRes.ok, false);
  assert.equal(unclosedRes.error.code, "UNCLOSED_QUOTE");
  assert.equal(unclosedRes.error.line, 2);
  assert.equal(unclosedRes.error.column, 3);

  // Stray character after closing quote on line 2, col 7
  const badAfterQuote = 'a,b\n1,"ok"x';
  const badRes = convertCsvToJson(badAfterQuote);
  assert.equal(badRes.ok, false);
  assert.equal(badRes.error.code, "INVALID_QUOTE_CHAR");
  assert.equal(badRes.error.line, 2);
  assert.equal(badRes.error.column, 7);
});

test("JSON -> CSV merges heterogeneous headers, supports flatten vs stringify, 2D arrays, single object, and RFC 4180 escaping", () => {
  const json = JSON.stringify([
    {
      id: "001",
      user: { name: "张伟", city: "上海" },
      tags: ["a", "b"],
      note: 'Hello, "World"\nNext',
    },
    {
      id: "002",
      user: { name: "Alice" },
      extra: true,
    },
  ]);

  // Flatten (default)
  const flatRes = convertJsonToCsv(json, { nestedMode: "flatten" });
  assert.equal(flatRes.ok, true);
  assert.equal(flatRes.rowCount, 2);
  assert.equal(flatRes.columnCount, 6);
  const flatLines = flatRes.output.split("\n");
  assert.equal(flatLines[0], "id,user.name,user.city,tags,note,extra");
  // Round-trip via CSV -> JSON
  const rt = convertCsvToJson(flatRes.output);
  assert.equal(rt.ok, true);
  assert.deepEqual(JSON.parse(rt.output)[0], {
    id: "001",
    "user.name": "张伟",
    "user.city": "上海",
    tags: '["a","b"]',
    note: 'Hello, "World"\nNext',
    extra: "",
  });

  // Stringify mode + quoteAll + CRLF
  const strRes = convertJsonToCsv(json, {
    nestedMode: "stringify",
    quoteAll: true,
    lineEnding: "crlf",
  });
  assert.equal(strRes.ok, true);
  assert.ok(strRes.output.includes("\r\n"));
  assert.ok(strRes.output.startsWith('"id","user","tags","note","extra"\r\n'));

  // 2D array
  const matrixRes = convertJsonToCsv('[["a","b"],["1","2,3"]]', {
    delimiter: ";",
  });
  assert.equal(matrixRes.ok, true);
  assert.equal(matrixRes.output, "a;b\n1;2,3");

  // Single object auto-wrapped with warning
  const singleRes = convertJsonToCsv('{"k":"v","n":1}');
  assert.equal(singleRes.ok, true);
  assert.ok(singleRes.warnings.some((w) => w.code === "SINGLE_OBJECT_WRAPPED"));
  assert.equal(singleRes.output, "k,n\nv,1");

  // Excel BOM download helper
  const withBom = buildCsvDownloadContent(singleRes.output, true);
  assert.equal(withBom.startsWith(UTF8_BOM), true);
  assert.equal(
    buildCsvDownloadContent(singleRes.output, false),
    singleRes.output,
  );

  // Formula injection advisory warning without mutating data (SDD-T14)
  const formulaRes = convertJsonToCsv('[{"cmd":"=SUM(A1:A2)","num":-42}]');
  assert.equal(formulaRes.ok, true);
  assert.ok(
    formulaRes.warnings.some((w) => w.code === "FORMULA_INJECTION_RISK"),
  );
  assert.equal(formulaRes.output, "cmd,num\n=SUM(A1:A2),-42");
});

test("JSON -> CSV rejects invalid JSON with 1-based line/column and rejects unsupported root types", () => {
  const badJson = '{\n  "a": 1,\n}';
  const errRes = convertJsonToCsv(badJson);
  assert.equal(errRes.ok, false);
  assert.equal(errRes.error.code, "INVALID_JSON_SYNTAX");
  assert.equal(errRes.error.line, 3);
  assert.equal(errRes.error.column, 1);

  for (const primitive of ["123", "true", '"hello"', "null"]) {
    const r = convertJsonToCsv(primitive);
    assert.equal(r.ok, false);
    assert.equal(r.error.code, "UNSUPPORTED_JSON_ROOT");
  }

  const emptyArr = convertJsonToCsv("[]");
  assert.equal(emptyArr.ok, false);
  assert.equal(emptyArr.error.code, "EMPTY_JSON_COLLECTION");
});

test("enforces empty input, raw unpaired surrogates, A-013 size & row limits without leaking input, and preview truncation", () => {
  // Empty & whitespace
  for (const blank of ["", "   \r\n\t  ", UTF8_BOM]) {
    const r1 = convertCsvToJson(blank);
    assert.equal(r1.ok, false);
    assert.equal(r1.error.code, "EMPTY_INPUT");
    const r2 = convertJsonToCsv(blank);
    assert.equal(r2.ok, false);
    assert.equal(r2.error.code, "EMPTY_INPUT");
  }

  // Raw unpaired surrogate
  const badSurr = convertCsvToJson("a,b\n1,\uD800");
  assert.equal(badSurr.ok, false);
  assert.equal(badSurr.error.code, "INVALID_RAW_SURROGATE");
  assert.equal(badSurr.error.line, 2);
  assert.equal(badSurr.error.column, 3);

  // A-013 byte limit (5 MiB default) without leaking sensitive input
  assert.equal(MAX_CSV_JSON_INPUT_BYTES, 5 * 1024 * 1024);
  assert.equal(CSV_JSON_LIMITS.maxInputBytes, 5 * 1024 * 1024);

  const secret = "secret_api_key=sk-live-999999999";
  const overBytes = convertCsvToJson(secret, { maxBytes: 10 });
  assert.equal(overBytes.ok, false);
  assert.equal(overBytes.error.code, "INPUT_TOO_LARGE");
  assert.equal(overBytes.error.maxBytes, 10);
  assert.ok(!JSON.stringify(overBytes).includes("sk-live"));

  // Row limit
  const overRows = convertCsvToJson("a\n1\n2\n3", { maxRows: 2 });
  assert.equal(overRows.ok, false);
  assert.equal(overRows.error.code, "ROW_LIMIT_EXCEEDED");
  assert.equal(overRows.error.maxRows, 2);

  // Table preview truncation
  const manyRows = ["a", "1", "2", "3", "4", "5"].join("\n");
  const truncRes = convertCsvToJson(manyRows, { maxPreviewRows: 2 });
  assert.equal(truncRes.ok, true);
  assert.equal(truncRes.rowCount, 5);
  assert.equal(truncRes.preview.rows.length, 2);
  assert.equal(truncRes.preview.totalRows, 5);
  assert.equal(truncRes.preview.truncated, true);
});

test("CsvJsonTaskController discards stale task results", () => {
  const queued = [];
  const controller = new CsvJsonTaskController((fn) => {
    const entry = { fn };
    queued.push(entry);
    return () => {};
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

test("T-14 source files enforce zero console.log, zero browser persistence, and zero network calls", () => {
  const files = [
    "src/utils/csvJson/types.ts",
    "src/utils/csvJson/validation.ts",
    "src/utils/csvJson/csvToJson.ts",
    "src/utils/csvJson/jsonToCsv.ts",
    "src/utils/csvJson/index.ts",
    "src/features/csv-json/taskController.ts",
    "src/features/csv-json/sample.ts",
    "src/features/csv-json/i18n.ts",
    "src/features/csv-json/CsvJsonConverterPage.tsx",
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
