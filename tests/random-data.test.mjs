/**
 * @file Unit & security regression tests for T-19 Random Data Generator (FEAT-T-19).
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  DEFAULT_FORMAT_OPTIONS,
  RANDOM_DATA_LIMITS,
  RFC2606_DOMAINS,
  SCHEMA_PRESETS,
  buildExportFileMeta,
  checkCsprngCapability,
  createCryptoRandomSource,
  createSeededRandomSource,
  generateRandomData,
  serializeRows,
} from "../src/utils/randomDataGenerator/index.ts";

const UUID_V4_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

test("CSPRNG capability probe, fail-closed missing provider, and atomic failure on runtime throw", () => {
  assert.equal(checkCsprngCapability().available, true);
  assert.equal(checkCsprngCapability(null).available, false);
  assert.equal(
    checkCsprngCapability({ getRandomValues: undefined }).available,
    false,
  );

  // Missing crypto provider in non-seeded mode must return CRYPTO_UNAVAILABLE
  const res = generateRandomData(
    {
      rowCount: 5,
      locale: "en-US",
      fields: [{ id: "1", name: "uid", type: "uuid" }],
      outputFormat: "json",
    },
    { cryptoProvider: null },
  );
  assert.equal(res.ok, false);
  assert.equal(res.error.code, "CRYPTO_UNAVAILABLE");

  // Mid-batch CSPRNG failure discards partial rows atomically
  let calls = 0;
  const flakyProvider = {
    getRandomValues(arr) {
      calls++;
      if (calls > 4) {
        throw new Error("RNG failure");
      }
      return globalThis.crypto.getRandomValues(arr);
    },
  };
  const flakyRes = generateRandomData(
    {
      rowCount: 5,
      locale: "en-US",
      fields: [{ id: "1", name: "uid", type: "uuid" }],
      outputFormat: "json",
    },
    { cryptoProvider: flakyProvider },
  );
  assert.equal(flakyRes.ok, false);
  assert.equal(flakyRes.error.code, "CSPRNG_FAILED");
});

test("32-bit rejection sampling discards rejection-zone values and returns unbiased integers", () => {
  // For max=3: limit = floor(2^32 / 3) * 3 = 4294967295 (0xFFFFFFFF), so 0xFFFFFFFF must be rejected
  const seq3 = [0xffffffff, 0xffffffff, 5];
  let idx3 = 0;
  const rng3 = createCryptoRandomSource({
    getRandomValues(arr) {
      arr[0] = seq3[idx3++];
      return arr;
    },
  });
  assert.equal(rng3.nextInt(3), 5 % 3);
  assert.equal(idx3, 3);

  // For max=10: limit = 4294967290, so 4294967290..4294967295 must be rejected
  const seq10 = [4294967290, 4294967295, 27];
  let idx10 = 0;
  const rng10 = createCryptoRandomSource({
    getRandomValues(arr) {
      arr[0] = seq10[idx10++];
      return arr;
    },
  });
  assert.equal(rng10.nextInt(10), 7);
  assert.equal(idx10, 3);
});

test("Deterministic Seed mode produces byte-for-byte identical output and changes when Seed changes", () => {
  const req = {
    rowCount: 25,
    locale: "mixed",
    seed: "fixture-seed-2026",
    fields: SCHEMA_PRESETS[0].fields,
    outputFormat: "json",
  };
  const run1 = generateRandomData(req, { cryptoProvider: null });
  const run2 = generateRandomData(req, { cryptoProvider: null });
  assert.equal(run1.ok, true);
  assert.equal(run2.ok, true);
  assert.equal(run1.mode, "seeded");
  assert.equal(run1.seedUsed, "fixture-seed-2026");
  assert.equal(run1.serialized, run2.serialized);

  const runDiff = generateRandomData(
    { ...req, seed: "fixture-seed-2027" },
    { cryptoProvider: null },
  );
  assert.equal(runDiff.ok, true);
  assert.notEqual(run1.serialized, runDiff.serialized);

  // Direct PRNG reproducibility check
  const prngA = createSeededRandomSource("alpha");
  const prngB = createSeededRandomSource("alpha");
  for (let i = 0; i < 20; i++) {
    assert.equal(prngA.nextUint32(), prngB.nextUint32());
  }
});

test("All core field types obey format, range, RFC 2606 domains, RFC 5737 subnets, and template rules", () => {
  const res = generateRandomData({
    rowCount: 30,
    locale: "zh-CN",
    seed: "types-check",
    outputFormat: "json",
    fields: [
      { id: "1", name: "seq", type: "sequence", sequenceStart: 10, sequenceStep: 5 },
      { id: "2", name: "uid", type: "uuid" },
      { id: "3", name: "fixed_five", type: "integer", min: 5, max: 5 },
      { id: "4", name: "price", type: "float", min: 10, max: 20, precision: 3 },
      { id: "5", name: "always_true", type: "boolean", trueRatio: 100 },
      { id: "6", name: "always_false", type: "boolean", trueRatio: 0 },
      { id: "7", name: "status", type: "enum", enumValues: "open, closed, pending" },
      {
        id: "8",
        name: "day",
        type: "date",
        dateStart: "2025-06-01",
        dateEnd: "2025-06-10",
        dateFormat: "date",
      },
      {
        id: "9",
        name: "ts",
        type: "datetime",
        dateStart: "2025-06-01",
        dateEnd: "2025-06-10",
        dateFormat: "unix-s",
      },
      { id: "10", name: "code", type: "template", template: "ORD-\\#-##-AA-aa-**" },
      { id: "11", name: "email", type: "email" },
      { id: "12", name: "url", type: "url" },
      { id: "13", name: "ip", type: "ipv4", ipv4Mode: "rfc5737" },
      { id: "14", name: "color", type: "hexColor" },
    ],
  });

  assert.equal(res.ok, true);
  assert.equal(res.rows.length, 30);

  const allowedDomains = new Set(RFC2606_DOMAINS);
  const startSec = Date.UTC(2025, 5, 1, 0, 0, 0) / 1000;
  const endSec = Math.floor(Date.UTC(2025, 5, 10, 23, 59, 59, 999) / 1000);

  res.rows.forEach((row, idx) => {
    assert.equal(row.seq, 10 + idx * 5);
    assert.match(String(row.uid), UUID_V4_RE);
    assert.equal(row.fixed_five, 5);
    assert.ok(typeof row.price === "number" && row.price >= 10 && row.price <= 20);
    assert.equal(row.always_true, true);
    assert.equal(row.always_false, false);
    assert.ok(["open", "closed", "pending"].includes(String(row.status)));
    assert.ok(String(row.day) >= "2025-06-01" && String(row.day) <= "2025-06-10");
    assert.ok(typeof row.ts === "number" && row.ts >= startSec && row.ts <= endSec);
    assert.match(String(row.code), /^ORD-#-\d{2}-[A-Z]{2}-[a-z]{2}-[A-Za-z0-9]{2}$/);

    const emailDomain = String(row.email).split("@")[1];
    assert.ok(allowedDomains.has(emailDomain), `Unexpected email domain: ${emailDomain}`);

    const urlHost = new URL(String(row.url)).hostname;
    assert.ok(allowedDomains.has(urlHost), `Unexpected URL host: ${urlHost}`);

    assert.match(String(row.ip), /^(192\.0\.2|198\.51\.100|203\.0\.113)\.\d+$/);
    assert.match(String(row.color), /^#[0-9a-f]{6}$/);
  });
});

test("Null rate and unique constraints (upfront space check + runtime collision cap)", () => {
  // nullRate = 0 -> zero nulls; nullRate = 50 -> produces nulls
  const nullTest = generateRandomData({
    rowCount: 100,
    locale: "en-US",
    seed: "null-check",
    outputFormat: "json",
    fields: [
      { id: "1", name: "never_null", type: "integer", min: 1, max: 100, nullRate: 0 },
      { id: "2", name: "half_null", type: "integer", min: 1, max: 100, nullRate: 50 },
    ],
  });
  assert.equal(nullTest.ok, true);
  assert.equal(nullTest.rows.filter((r) => r.never_null === null).length, 0);
  const halfNulls = nullTest.rows.filter((r) => r.half_null === null).length;
  assert.ok(halfNulls > 15 && halfNulls < 85, `Expected ~50 nulls, got ${halfNulls}`);

  // Unique integer in valid space [1, 20] for 20 rows -> 100% unique
  const uniqueOk = generateRandomData({
    rowCount: 15,
    locale: "en-US",
    seed: "unique-ok",
    outputFormat: "json",
    fields: [{ id: "1", name: "n", type: "integer", min: 1, max: 30, unique: true }],
  });
  assert.equal(uniqueOk.ok, true);
  const seen = new Set(uniqueOk.rows.map((r) => r.n));
  assert.equal(seen.size, 15);

  // Discrete space exhausted upfront: integer [1, 5] for 10 unique rows
  const intOverflow = generateRandomData({
    rowCount: 10,
    locale: "en-US",
    outputFormat: "json",
    fields: [{ id: "1", name: "n", type: "integer", min: 1, max: 5, unique: true }],
  });
  assert.equal(intOverflow.ok, false);
  assert.equal(intOverflow.error.code, "UNIQUE_SPACE_EXHAUSTED");

  // Boolean unique for 3 rows -> exhausted upfront
  const boolOverflow = generateRandomData({
    rowCount: 3,
    locale: "en-US",
    outputFormat: "json",
    fields: [{ id: "1", name: "flag", type: "boolean", unique: true }],
  });
  assert.equal(boolOverflow.ok, false);
  assert.equal(boolOverflow.error.code, "UNIQUE_SPACE_EXHAUSTED");

  // Runtime collision cap without infinite loop: constant template "CONST" with unique=true for 2 rows
  const collisionRes = generateRandomData({
    rowCount: 2,
    locale: "en-US",
    seed: "collision",
    outputFormat: "json",
    fields: [{ id: "1", name: "const_tpl", type: "template", template: "CONST", unique: true }],
  });
  assert.equal(collisionRes.ok, false);
  assert.equal(collisionRes.error.code, "UNIQUE_COLLISION_LIMIT");
});

test("Multi-format serializers (JSON, JSONL, RFC 4180 CSV, SQL INSERT) produce valid LF-only no-BOM text", () => {
  const rows = [
    { id: 1, note: 'Hello, "world"\nLine2', active: true, empty: null },
    { id: 2, note: "O'Reilly's book", active: false, empty: 42 },
  ];
  const cols = ["id", "note", "active", "empty"];

  // JSON pretty & compact
  const jsonPretty = serializeRows(rows, cols, "json", DEFAULT_FORMAT_OPTIONS);
  assert.deepEqual(JSON.parse(jsonPretty), rows);
  assert.ok(!jsonPretty.startsWith("\uFEFF"));
  assert.ok(!jsonPretty.includes("\r\n"));

  const jsonCompact = serializeRows(rows, cols, "json", {
    ...DEFAULT_FORMAT_OPTIONS,
    json: { pretty: false },
  });
  assert.equal(jsonCompact.includes("\n"), false);
  assert.deepEqual(JSON.parse(jsonCompact), rows);

  // JSONL
  const jsonl = serializeRows(rows, cols, "jsonl", DEFAULT_FORMAT_OPTIONS);
  const jsonlLines = jsonl.split("\n");
  assert.equal(jsonlLines.length, 2);
  assert.deepEqual(JSON.parse(jsonlLines[0]), rows[0]);
  assert.deepEqual(JSON.parse(jsonlLines[1]), rows[1]);

  // RFC 4180 CSV
  const csv = serializeRows(rows, cols, "csv", DEFAULT_FORMAT_OPTIONS);
  assert.ok(!csv.startsWith("\uFEFF"));
  assert.ok(csv.startsWith("id,note,active,empty\n"));
  assert.ok(csv.includes('"Hello, ""world""\nLine2"'));
  assert.ok(csv.includes("1,\"Hello, \"\"world\"\"\nLine2\",true,"));

  // SQL INSERT
  const sql = serializeRows(rows, cols, "sql", {
    ...DEFAULT_FORMAT_OPTIONS,
    sql: { tableName: "mock_items", quoteStyle: "ansi", batchSize: 10 },
  });
  assert.ok(sql.includes('INSERT INTO "mock_items" ("id", "note", "active", "empty") VALUES'));
  assert.ok(sql.includes("'O''Reilly''s book'"));
  assert.ok(sql.includes("TRUE, NULL"));
  assert.ok(sql.includes("FALSE, 42"));
  assert.ok(!sql.includes("\r"));

  // Export meta
  assert.equal(buildExportFileMeta("json").extension, ".json");
  assert.equal(buildExportFileMeta("jsonl").extension, ".jsonl");
  assert.equal(buildExportFileMeta("csv").extension, ".csv");
  assert.equal(buildExportFileMeta("sql").extension, ".sql");
});

test("A-013 boundary and invalid configuration interception", () => {
  const baseField = [{ id: "1", name: "a", type: "integer", min: 1, max: 10 }];

  // Row count bounds
  assert.equal(
    generateRandomData({ rowCount: 0, locale: "en-US", fields: baseField, outputFormat: "json" }).error?.code,
    "ROW_COUNT_OUT_OF_RANGE",
  );
  assert.equal(
    generateRandomData({
      rowCount: RANDOM_DATA_LIMITS.MAX_ROW_COUNT + 1,
      locale: "en-US",
      fields: baseField,
      outputFormat: "json",
    }).error?.code,
    "ROW_COUNT_OUT_OF_RANGE",
  );
  assert.equal(
    generateRandomData({ rowCount: "3.5", locale: "en-US", fields: baseField, outputFormat: "json" }).error?.code,
    "INVALID_ROW_COUNT",
  );

  // Empty fields & too many fields
  assert.equal(
    generateRandomData({ rowCount: 5, locale: "en-US", fields: [], outputFormat: "json" }).error?.code,
    "EMPTY_FIELDS",
  );
  const tooMany = Array.from({ length: RANDOM_DATA_LIMITS.MAX_FIELD_COUNT + 1 }, (_, i) => ({
    id: String(i),
    name: `f_${i}`,
    type: "integer",
  }));
  assert.equal(
    generateRandomData({ rowCount: 1, locale: "en-US", fields: tooMany, outputFormat: "json" }).error?.code,
    "TOO_MANY_FIELDS",
  );

  // Empty & duplicate field names
  assert.equal(
    generateRandomData({
      rowCount: 1,
      locale: "en-US",
      fields: [{ id: "1", name: "   ", type: "uuid" }],
      outputFormat: "json",
    }).error?.code,
    "EMPTY_FIELD_NAME",
  );
  assert.equal(
    generateRandomData({
      rowCount: 1,
      locale: "en-US",
      fields: [
        { id: "1", name: "dup", type: "uuid" },
        { id: "2", name: "dup", type: "uuid" },
      ],
      outputFormat: "json",
    }).error?.code,
    "DUPLICATE_FIELD_NAME",
  );

  // Inverted numeric & date ranges
  assert.equal(
    generateRandomData({
      rowCount: 1,
      locale: "en-US",
      fields: [{ id: "1", name: "n", type: "integer", min: 10, max: 5 }],
      outputFormat: "json",
    }).error?.code,
    "INVALID_NUMBER_RANGE",
  );
  assert.equal(
    generateRandomData({
      rowCount: 1,
      locale: "en-US",
      fields: [
        { id: "1", name: "d", type: "date", dateStart: "2026-12-31", dateEnd: "2025-01-01" },
      ],
      outputFormat: "json",
    }).error?.code,
    "INVALID_DATE_RANGE",
  );

  // Empty enum, empty template, invalid SQL table name
  assert.equal(
    generateRandomData({
      rowCount: 1,
      locale: "en-US",
      fields: [{ id: "1", name: "e", type: "enum", enumValues: " , , " }],
      outputFormat: "json",
    }).error?.code,
    "EMPTY_ENUM_VALUES",
  );
  assert.equal(
    generateRandomData({
      rowCount: 1,
      locale: "en-US",
      fields: [{ id: "1", name: "t", type: "template", template: "" }],
      outputFormat: "json",
    }).error?.code,
    "EMPTY_TEMPLATE",
  );
  assert.equal(
    generateRandomData({
      rowCount: 1,
      locale: "en-US",
      fields: baseField,
      outputFormat: "sql",
      formatOptions: { sql: { tableName: "bad;table" } },
    }).error?.code,
    "INVALID_SQL_TABLE_NAME",
  );
});

test("Static security audit: zero Math.random, zero eval, zero storage, zero console.log, zero network", () => {
  const filesToAudit = [
    "src/utils/randomDataGenerator/types.ts",
    "src/utils/randomDataGenerator/rng.ts",
    "src/utils/randomDataGenerator/wordlists.ts",
    "src/utils/randomDataGenerator/serializers.ts",
    "src/utils/randomDataGenerator/presets.ts",
    "src/utils/randomDataGenerator/engine.ts",
    "src/utils/randomDataGenerator/index.ts",
    "src/features/random-data/RandomDataGeneratorPage.tsx",
    "src/features/random-data/i18n.ts",
  ];

  const forbidden = [
    /\bMath\.random\s*\(/,
    /\beval\s*\(/,
    /\bnew\s+Function\s*\(/,
    /\bdangerouslySetInnerHTML\b/,
    /\bconsole\.(log|info|warn|error|debug)\s*\(/,
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
    /\bindexedDB\b/,
    /\bfetch\s*\(/,
    /\bXMLHttpRequest\b/,
    /\bWebSocket\b/,
    /\bsendBeacon\b/,
  ];

  for (const relPath of filesToAudit) {
    const content = readFileSync(resolve(process.cwd(), relPath), "utf8");
    for (const pattern of forbidden) {
      assert.equal(
        pattern.test(content),
        false,
        `Forbidden pattern ${pattern} found in ${relPath}`,
      );
    }
  }
});
