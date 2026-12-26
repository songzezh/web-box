/**
 * @file Comprehensive unit, boundary, security, positioning, and static privacy tests
 * for the T-28 JSON Schema Validator engine (`src/utils/jsonSchemaTool/`) and
 * task controller (`src/features/json-schema-validator/taskController.ts`).
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { validateJsonSchema } from "../src/utils/jsonSchemaTool/index.ts";
import { JsonSchemaTaskController } from "../src/features/json-schema-validator/taskController.ts";

test("Draft 2020-12 core keywords pass and fail accurately (All Errors mode)", () => {
  const schema = JSON.stringify({
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    required: ["name", "age", "role", "tags"],
    additionalProperties: false,
    properties: {
      name: { type: "string", minLength: 2, maxLength: 10, pattern: "^[A-Z]" },
      age: { type: "integer", minimum: 18, maximum: 120, multipleOf: 1 },
      price: { type: "number", multipleOf: 0.01 },
      role: { type: "string", enum: ["admin", "user"] },
      tags: {
        type: "array",
        minItems: 1,
        uniqueItems: true,
        items: { type: "string" },
      },
    },
  });

  const validData = JSON.stringify({
    name: "Alice",
    age: 30,
    price: 19.99,
    role: "admin",
    tags: ["dev", "ops"],
  });

  const okRes = validateJsonSchema(schema, validData);
  assert.equal(okRes.ok, true);
  assert.equal(okRes.valid, true);
  assert.equal(okRes.effectiveDraft, "2020-12");
  assert.equal(okRes.draftSource, "schema");
  assert.equal(okRes.errors.length, 0);

  const invalidData = JSON.stringify({
    name: "a",
    age: 15,
    price: 19.995,
    role: "guest",
    tags: ["dup", "dup"],
    extra: true,
  });

  const failRes = validateJsonSchema(schema, invalidData);
  assert.equal(failRes.ok, true);
  assert.equal(failRes.valid, false);
  const keywords = new Set(failRes.errors.map((e) => e.keyword));
  assert.ok(keywords.has("minLength"));
  assert.ok(keywords.has("pattern"));
  assert.ok(keywords.has("minimum"));
  assert.ok(keywords.has("multipleOf"));
  assert.ok(keywords.has("enum"));
  assert.ok(keywords.has("uniqueItems"));
  assert.ok(keywords.has("additionalProperties"));
});

test("Draft-07 definitions/$ref, combinators (allOf/anyOf/oneOf/not), and if/then/else", () => {
  const schema = JSON.stringify({
    $schema: "http://json-schema.org/draft-07/schema#",
    type: "object",
    required: ["kind", "payload"],
    properties: {
      kind: { enum: ["num", "str"] },
      payload: {
        oneOf: [
          { type: "number", minimum: 10 },
          { type: "string", minLength: 3 },
        ],
      },
      item: { $ref: "#/definitions/item" },
      blocked: { not: { const: "forbidden" } },
    },
    if: { properties: { kind: { const: "num" } } },
    then: { properties: { payload: { type: "number" } } },
    else: { properties: { payload: { type: "string" } } },
    definitions: {
      item: {
        type: "object",
        required: ["sku"],
        properties: { sku: { type: "string" } },
      },
    },
  });

  const passRes = validateJsonSchema(
    schema,
    JSON.stringify({
      kind: "num",
      payload: 42,
      item: { sku: "A-1" },
      blocked: "ok",
    }),
  );
  assert.equal(passRes.ok, true);
  assert.equal(passRes.valid, true);
  assert.equal(passRes.effectiveDraft, "draft-07");

  const failRes = validateJsonSchema(
    schema,
    JSON.stringify({
      kind: "num",
      payload: "hello",
      item: {},
      blocked: "forbidden",
    }),
  );
  assert.equal(failRes.ok, true);
  assert.equal(failRes.valid, false);
  const kws = new Set(failRes.errors.map((e) => e.keyword));
  assert.ok(kws.has("type")); // from `then`
  assert.ok(kws.has("required")); // from `$ref: #/definitions/item`
  assert.ok(kws.has("not")); // from `blocked`
});

test("boolean schemas true/false and local $defs/$anchor/embedded $id work offline", () => {
  assert.equal(validateJsonSchema("true", '{"any": 123}').valid, true);
  const falseRes = validateJsonSchema("false", '{"any": 123}');
  assert.equal(falseRes.ok, true);
  assert.equal(falseRes.valid, false);
  assert.equal(falseRes.errors[0].keyword, "false");

  const anchorSchema = JSON.stringify({
    $defs: {
      code: {
        $anchor: "codeAnchor",
        type: "string",
        pattern: "^[A-Z]{3}$",
      },
      subResource: {
        $id: "https://local.example/sub.json",
        type: "integer",
        minimum: 1,
      },
    },
    type: "object",
    properties: {
      code: { $ref: "#codeAnchor" },
      count: { $ref: "https://local.example/sub.json" },
    },
  });

  const okRes = validateJsonSchema(
    anchorSchema,
    JSON.stringify({ code: "USD", count: 3 }),
  );
  assert.equal(okRes.ok, true);
  assert.equal(okRes.valid, true);
});

test("format validation toggle ON vs OFF for email, date-time, uuid, ipv4, ipv6, uri, json-pointer", () => {
  const schema = JSON.stringify({
    type: "object",
    properties: {
      email: { type: "string", format: "email" },
      dt: { type: "string", format: "date-time" },
      id: { type: "string", format: "uuid" },
      ip: { type: "string", format: "ipv4" },
      ip6: { type: "string", format: "ipv6" },
      link: { type: "string", format: "uri" },
      ptr: { type: "string", format: "json-pointer" },
    },
  });

  const badData = JSON.stringify({
    email: "not-an-email",
    dt: "2026-02-30T25:00:00Z",
    id: "1234-bad-uuid",
    ip: "999.0.0.1",
    ip6: "2001:::1",
    link: "not a uri",
    ptr: "/bad~2escape",
  });

  const strictRes = validateJsonSchema(schema, badData, {
    validateFormats: true,
  });
  assert.equal(strictRes.ok, true);
  assert.equal(strictRes.valid, false);
  assert.equal(strictRes.errors.length, 7);
  assert.ok(strictRes.errors.every((e) => e.keyword === "format"));

  const annotationOnlyRes = validateJsonSchema(schema, badData, {
    validateFormats: false,
  });
  assert.equal(annotationOnlyRes.ok, true);
  assert.equal(annotationOnlyRes.valid, true);
  assert.equal(annotationOnlyRes.errors.length, 0);
});

test("precise line/column positioning with nested objects, arrays, missing required, Chinese/Emoji, CRLF, and BOM", () => {
  const schema = JSON.stringify({
    type: "object",
    properties: {
      label: { type: "string", maxLength: 3 },
      users: {
        type: "array",
        items: {
          type: "object",
          required: ["name", "age"],
          properties: {
            name: { type: "string" },
            age: { type: "integer", minimum: 18 },
          },
        },
      },
    },
  });

  // Leading BOM (col 1 on line 1), CRLF line endings, multibyte Chinese & Emoji
  const data =
    '\uFEFF{\r\n  "label": "中文😀🎉",\r\n  "users": [\r\n    {\r\n      "name": "张三",\r\n      "age": 12\r\n    },\r\n    {\r\n      "age": 25\r\n    }\r\n  ]\r\n}';

  const res = validateJsonSchema(schema, data);
  assert.equal(res.ok, true);
  assert.equal(res.valid, false);
  assert.equal(res.dataBomIgnored, true);

  // "中文😀🎉" has 4 Unicode code points (> maxLength 3)
  const labelErr = res.errors.find((e) => e.instancePath === "/label");
  assert.ok(labelErr);
  assert.equal(labelErr.keyword, "maxLength");
  assert.deepEqual(labelErr.location, { line: 2, column: 12 });

  // /users/0/age is `12` at line 6, col 14
  const ageErr = res.errors.find((e) => e.instancePath === "/users/0/age");
  assert.ok(ageErr);
  assert.equal(ageErr.keyword, "minimum");
  assert.deepEqual(ageErr.location, { line: 6, column: 14 });

  // /users/1 is missing required `name` -> points to parent object `{` at line 8, col 5
  const reqErr = res.errors.find(
    (e) => e.instancePath === "/users/1" && e.keyword === "required",
  );
  assert.ok(reqErr);
  assert.deepEqual(reqErr.location, { line: 8, column: 5 });
});

test("security: remote $ref is hard-blocked with zero network requests", () => {
  let fetchCalled = false;
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    fetchCalled = true;
    throw new Error("Network must never be called");
  };

  try {
    for (const remoteRef of [
      "https://example.com/schema.json",
      "http://evil.local/other.json#/defs/x",
      "file:///etc/passwd",
      "relative-external.json",
    ]) {
      const schema = JSON.stringify({ $ref: remoteRef });
      const res = validateJsonSchema(schema, '{"a": 1}');
      assert.equal(res.ok, false);
      assert.equal(res.stage, "schema-meta");
      assert.equal(res.error.code, "REMOTE_REF_BLOCKED");
      assert.equal(res.error.refValue, remoteRef);
    }
    assert.equal(fetchCalled, false);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("security & boundary: circular $ref, syntax errors, invalid schema, empty inputs, A-013 limits, capability check, no secret leakage", () => {
  // 1. Direct & indirect circular $ref
  const circularSchema = JSON.stringify({
    $defs: {
      a: { $ref: "#/$defs/b" },
      b: { $ref: "#/$defs/a" },
    },
    $ref: "#/$defs/a",
  });
  const circRes = validateJsonSchema(circularSchema, "{}");
  assert.equal(circRes.ok, false);
  assert.equal(circRes.stage, "schema-meta");
  assert.equal(circRes.error.code, "CIRCULAR_REF");

  // 2. Unsupported $schema draft
  const unsupportedDraftRes = validateJsonSchema(
    JSON.stringify({ $schema: "http://json-schema.org/draft-04/schema#" }),
    "{}",
  );
  assert.equal(unsupportedDraftRes.ok, false);
  assert.equal(unsupportedDraftRes.error.code, "UNSUPPORTED_DRAFT");

  // 3. Invalid schema keyword & regex
  const badKwRes = validateJsonSchema(
    JSON.stringify({ type: "object", minimum: "not-a-number" }),
    "{}",
  );
  assert.equal(badKwRes.ok, false);
  assert.equal(badKwRes.error.code, "INVALID_SCHEMA_KEYWORD");

  const badRegexRes = validateJsonSchema(
    JSON.stringify({ type: "string", pattern: "[unclosed" }),
    '"abc"',
  );
  assert.equal(badRegexRes.ok, false);
  assert.equal(badRegexRes.error.code, "INVALID_SCHEMA_REGEX");

  // 4. Stage 1 & Stage 3 syntax errors
  const schemaSyntax = validateJsonSchema("{bad", "{}");
  assert.equal(schemaSyntax.ok, false);
  assert.equal(schemaSyntax.stage, "schema-syntax");
  assert.equal(schemaSyntax.error.code, "SCHEMA_SYNTAX_ERROR");

  const dataSyntax = validateJsonSchema("{}", "{bad");
  assert.equal(dataSyntax.ok, false);
  assert.equal(dataSyntax.stage, "data-syntax");
  assert.equal(dataSyntax.error.code, "DATA_SYNTAX_ERROR");

  // 5. Empty inputs
  assert.equal(validateJsonSchema("", "").error?.code, "BOTH_EMPTY");
  assert.equal(validateJsonSchema("   ", "{}").error?.code, "EMPTY_SCHEMA");
  assert.equal(validateJsonSchema("{}", "   ").error?.code, "EMPTY_DATA");

  // 6. Unpaired raw UTF-16 surrogate
  const badSurrogate = validateJsonSchema("{}", '"\uD800"');
  assert.equal(badSurrogate.ok, false);
  assert.equal(badSurrogate.error.code, "DATA_INVALID_RAW_SURROGATE");

  // 7. A-013 size limits + no raw secret leakage
  const secretToken = "SUPER_SECRET_TOKEN_99999";
  const tooLargeData = validateJsonSchema(
    "{}",
    JSON.stringify({ secret: secretToken }),
    {
      maxDataBytes: 10,
    },
  );
  assert.equal(tooLargeData.ok, false);
  assert.equal(tooLargeData.error.code, "DATA_TOO_LARGE");
  assert.ok(!JSON.stringify(tooLargeData).includes(secretToken));

  // Validation error must not leak raw sensitive string value
  const secretFail = validateJsonSchema(
    JSON.stringify({ type: "string", format: "email" }),
    JSON.stringify(secretToken),
  );
  assert.equal(secretFail.ok, true);
  assert.equal(secretFail.valid, false);
  assert.ok(!JSON.stringify(secretFail).includes(secretToken));

  // 8. Error truncation cap
  const manySchema = JSON.stringify({
    type: "array",
    items: { type: "number" },
  });
  const manyData = JSON.stringify(["a", "b", "c", "d", "e"]);
  const capped = validateJsonSchema(manySchema, manyData, { maxErrors: 2 });
  assert.equal(capped.ok, true);
  assert.equal(capped.valid, false);
  assert.equal(capped.errors.length, 2);
  assert.equal(capped.totalErrors, 5);
  assert.equal(capped.errorsTruncated, true);

  // 9. Capability unavailable check
  const noCap = validateJsonSchema("{}", "{}", {
    capabilityCheck: () => false,
  });
  assert.equal(noCap.ok, false);
  assert.equal(noCap.error.code, "CAPABILITY_UNAVAILABLE");
});

test("JsonSchemaTaskController discards stale tasks when invalidated or superseded", () => {
  const queue = [];
  const controller = new JsonSchemaTaskController((fn) => {
    let cancelled = false;
    queue.push(() => {
      if (!cancelled) fn();
    });
    return () => {
      cancelled = true;
    };
  });

  const completed = [];
  controller.submit(
    '{"type":"string"}',
    '"ok"',
    {},
    {
      onComplete: (id, res) => completed.push({ id, valid: res.valid }),
    },
  );
  controller.submit(
    '{"type":"number"}',
    '"bad"',
    {},
    {
      onComplete: (id, res) => completed.push({ id, valid: res.valid }),
    },
  );

  for (const job of queue) job();
  assert.equal(completed.length, 1);
  assert.equal(completed[0].valid, false);
});

test("static privacy & CSP audit: zero storage writes, zero console.log, zero eval/Function/fetch", () => {
  const dirs = [
    path.resolve("src/utils/jsonSchemaTool"),
    path.resolve("src/features/json-schema-validator"),
  ];
  const forbidden = [
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
    /\bindexedDB\b/,
    /\bconsole\.log\b/,
    /\beval\s*\(/,
    /\bnew\s+Function\b/,
    /\bfetch\s*\(/,
  ];

  for (const dir of dirs) {
    for (const file of fs.readdirSync(dir)) {
      if (!file.endsWith(".ts") && !file.endsWith(".tsx")) continue;
      const content = fs.readFileSync(path.join(dir, file), "utf8");
      for (const pattern of forbidden) {
        assert.equal(
          pattern.test(content),
          false,
          `Forbidden pattern ${pattern} found in ${file}`,
        );
      }
    }
  }
});
