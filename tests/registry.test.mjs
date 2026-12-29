/**
 * @file Regression coverage: Registry counts, unique IDs/paths, category relations and
 * allowed external URL protocols/credentials. Test names specify individual expected
 * behaviors.
 *
 * 回归覆盖：注册表数量、唯一 ID 与路径、分类关系及外部 URL 的协议与凭据限制。 各测试名称说明具体预期行为。
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  categories,
  tools,
  resources,
  statistics,
  validateRegistry,
  getToolById,
  getToolsByCategory,
} from "../src/registry/index.ts";

test("catalog counts reflect actual metadata and availability", () => {
  assert.equal(statistics.categories, 7);
  assert.equal(statistics.registered, tools.length);
  assert.equal(statistics.available, 55);
  assert.equal(
    getToolById("user-agent-parser")?.path,
    "/tools/user-agent-parser",
  );
  assert.equal(getToolById("user-agent-parser")?.categoryId, "dev-test");
  assert.equal(getToolById("user-agent-parser")?.status, "available");
  assert.equal(getToolById("lorem-ipsum")?.path, "/tools/lorem-ipsum");
  assert.equal(getToolById("lorem-ipsum")?.categoryId, "dev-test");
  assert.equal(getToolById("lorem-ipsum")?.status, "available");
  assert.equal(getToolById("regex-tester")?.path, "/tools/regex-tester");
  assert.equal(getToolById("regex-tester")?.categoryId, "dev-test");
  assert.equal(getToolById("regex-tester")?.status, "available");
  assert.equal(getToolById("date-formatter")?.path, "/tools/date-formatter");
  assert.equal(getToolById("date-formatter")?.categoryId, "time-schedule");
  assert.equal(getToolById("date-formatter")?.status, "available");
  assert.equal(getToolById("iso8601-parser")?.path, "/tools/iso8601-parser");
  assert.equal(getToolById("iso8601-parser")?.categoryId, "time-schedule");
  assert.equal(getToolById("iso8601-parser")?.status, "available");
  assert.equal(getToolById("random-string")?.path, "/tools/random-string");
  assert.equal(
    getToolById("random-string")?.categoryId,
    "security-random",
  );
  assert.equal(getToolById("random-string")?.status, "available");
  assert.equal(getToolById("hash-compare")?.path, "/tools/hash-compare");
  assert.equal(getToolById("hash-compare")?.categoryId, "security-random");
  assert.equal(getToolById("hash-compare")?.status, "available");
  assert.equal(
    getToolById("password-strength")?.path,
    "/tools/password-strength",
  );
  assert.equal(
    getToolById("password-strength")?.categoryId,
    "security-random",
  );
  assert.equal(getToolById("password-strength")?.status, "available");
  assert.equal(
    getToolById("passphrase-generator")?.path,
    "/tools/passphrase-generator",
  );
  assert.equal(
    getToolById("passphrase-generator")?.categoryId,
    "security-random",
  );
  assert.equal(getToolById("passphrase-generator")?.status, "available");
  assert.equal(getToolById("file-checksum")?.path, "/tools/file-checksum");
  assert.equal(getToolById("file-checksum")?.categoryId, "security-random");
  assert.equal(getToolById("file-checksum")?.status, "available");
  assert.equal(getToolById("hmac-calculator")?.path, "/tools/hmac-calculator");
  assert.equal(getToolById("hmac-calculator")?.categoryId, "security-random");
  assert.equal(getToolById("hmac-calculator")?.status, "available");
  assert.equal(getToolById("random-data")?.path, "/tools/random-data");
  assert.equal(getToolById("random-data")?.categoryId, "security-random");
  assert.equal(getToolById("random-data")?.status, "available");
  assert.equal(getToolById("base32-base58")?.path, "/tools/base32-base58");
  assert.equal(getToolById("base32-base58")?.categoryId, "encode-convert");
  assert.equal(getToolById("base32-base58")?.status, "available");
  assert.equal(getToolById("code-formatter")?.path, "/tools/code-formatter");
  assert.equal(getToolById("code-formatter")?.categoryId, "data-format");
  assert.equal(getToolById("code-formatter")?.status, "available");
  assert.equal(getToolById("html-formatter")?.id, "code-formatter");
  assert.equal(
    getToolById("ndjson-converter")?.path,
    "/tools/ndjson-converter",
  );
  assert.equal(getToolById("ndjson-converter")?.categoryId, "data-format");
  assert.equal(getToolById("ndjson-converter")?.status, "available");
  assert.equal(statistics.resources, resources.length);
  assert.deepEqual(
    categories.map((c) => c.order),
    [1, 2, 3, 4, 5, 6, 7],
  );
  assert.equal(
    categories.flatMap((c) => getToolsByCategory(c.id)).length,
    tools.length,
  );
  assert.equal(getToolById(tools[0].id), tools[0]);
  assert.equal(
    getToolById("image-design-prompt-skill")?.id,
    "design-prompt-skill",
  );
  assert.equal(getToolById("prompt-skill")?.id, "design-prompt-skill");
  assert.equal(getToolById("design-md")?.path, "/design/design-md");
  assert.equal(getToolById("design-md")?.categoryId, "design");
  assert.equal(getToolById("design-md")?.status, "available");
  assert.equal(getToolById("color-palette")?.path, "/design/color-palette");
  assert.equal(getToolById("color-palette")?.categoryId, "design");
  assert.equal(getToolById("color-palette")?.status, "available");
  assert.equal(getToolById("color-converter")?.id, "color-palette");
  assert.equal(getToolById("frontend-specs")?.path, "/dev/frontend-specs");
  assert.equal(getToolById("frontend-specs")?.categoryId, "dev-test");
  assert.equal(getToolById("frontend-specs")?.status, "available");
  assert.equal(getToolById("gradient-studio")?.path, "/design/gradient-studio");
  assert.equal(getToolById("gradient-studio")?.categoryId, "design");
  assert.equal(getToolById("gradient-studio")?.status, "available");
  assert.equal(getToolById("typography")?.path, "/design/typography");
  assert.equal(getToolById("typography")?.categoryId, "design");
  assert.equal(getToolById("typography")?.status, "available");
  assert.equal(getToolById("font-studio")?.path, "/design/font-studio");
  assert.equal(getToolById("font-studio")?.categoryId, "design");
  assert.equal(getToolById("font-studio")?.status, "available");
  assert.equal(getToolById("api-client")?.path, "/dev/api-client");
  assert.equal(getToolById("api-client")?.categoryId, "dev-test");
  assert.equal(getToolById("api-client")?.status, "available");
  assert.equal(getToolById("text-statistics")?.path, "/tools/text-statistics");
  assert.equal(getToolById("text-statistics")?.categoryId, "text-content");
  assert.equal(getToolById("text-statistics")?.status, "available");
  assert.equal(
    getToolById("markdown-preview")?.path,
    "/tools/markdown-preview",
  );
  assert.equal(getToolById("markdown-preview")?.categoryId, "text-content");
  assert.equal(getToolById("markdown-preview")?.status, "available");
  assert.equal(getToolById("text-diff")?.path, "/tools/text-diff");
  assert.equal(getToolById("text-diff")?.categoryId, "text-content");
  assert.equal(getToolById("text-diff")?.status, "available");
  assert.equal(
    getToolById("line-dedupe-sort")?.path,
    "/tools/line-dedupe-sort",
  );
  assert.equal(getToolById("line-dedupe-sort")?.categoryId, "text-content");
  assert.equal(getToolById("line-dedupe-sort")?.status, "available");
  assert.equal(
    getToolById("whitespace-cleaner")?.path,
    "/tools/whitespace-cleaner",
  );
  assert.equal(getToolById("whitespace-cleaner")?.categoryId, "text-content");
  assert.equal(getToolById("whitespace-cleaner")?.status, "available");
  assert.equal(
    getToolById("naming-converter")?.path,
    "/tools/naming-converter",
  );
  assert.equal(getToolById("naming-converter")?.categoryId, "text-content");
  assert.equal(getToolById("naming-converter")?.status, "available");
  assert.equal(
    getToolById("markdown-table-toc")?.path,
    "/tools/markdown-table-toc",
  );
  assert.equal(
    getToolById("markdown-table-toc")?.categoryId,
    "text-content",
  );
  assert.equal(getToolById("markdown-table-toc")?.status, "available");
  assert.equal(getToolById("find-replace")?.path, "/tools/find-replace");
  assert.equal(getToolById("find-replace")?.categoryId, "text-content");
  assert.equal(getToolById("find-replace")?.status, "available");
  assert.equal(getToolById("json-formatter")?.path, "/tools/json-formatter");
  assert.equal(getToolById("json-formatter")?.categoryId, "data-format");
  assert.equal(getToolById("json-formatter")?.status, "available");
  assert.equal(getToolById("csv-json")?.path, "/tools/csv-json");
  assert.equal(getToolById("csv-json")?.categoryId, "data-format");
  assert.equal(getToolById("csv-json")?.status, "available");
  assert.equal(getToolById("yaml-json")?.path, "/tools/yaml-json");
  assert.equal(getToolById("yaml-json")?.categoryId, "data-format");
  assert.equal(getToolById("yaml-json")?.status, "available");
  assert.equal(getToolById("xml-formatter")?.path, "/tools/xml-formatter");
  assert.equal(getToolById("xml-formatter")?.categoryId, "data-format");
  assert.equal(getToolById("xml-formatter")?.status, "available");
  assert.equal(
    getToolById("json-schema-validator")?.path,
    "/tools/json-schema-validator",
  );
  assert.equal(
    getToolById("json-schema-validator")?.categoryId,
    "data-format",
  );
  assert.equal(getToolById("json-schema-validator")?.status, "available");
  assert.equal(getToolById("jsonpath-query")?.path, "/tools/jsonpath-query");
  assert.equal(getToolById("jsonpath-query")?.categoryId, "data-format");
  assert.equal(getToolById("jsonpath-query")?.status, "available");
  assert.equal(getToolById("base64")?.path, "/tools/base64");
  assert.equal(getToolById("base64")?.categoryId, "encode-convert");
  assert.equal(getToolById("base64")?.status, "available");
  assert.equal(getToolById("url-codec")?.path, "/tools/url-codec");
  assert.equal(getToolById("url-codec")?.categoryId, "encode-convert");
  assert.equal(getToolById("url-codec")?.status, "available");
  assert.equal(getToolById("base-converter")?.path, "/tools/base-converter");
  assert.equal(getToolById("base-converter")?.categoryId, "encode-convert");
  assert.equal(getToolById("base-converter")?.status, "available");
  assert.equal(getToolById("unicode-escape")?.path, "/tools/unicode-escape");
  assert.equal(getToolById("unicode-escape")?.categoryId, "encode-convert");
  assert.equal(getToolById("unicode-escape")?.status, "available");
  assert.equal(getToolById("html-entity")?.path, "/tools/html-entity");
  assert.equal(getToolById("html-entity")?.categoryId, "encode-convert");
  assert.equal(getToolById("html-entity")?.status, "available");
  assert.equal(getToolById("hash-calculator")?.path, "/tools/hash-calculator");
  assert.equal(getToolById("hash-calculator")?.categoryId, "security-random");
  assert.equal(getToolById("hash-calculator")?.status, "available");
  assert.equal(getToolById("uuid-generator")?.path, "/tools/uuid-generator");
  assert.equal(getToolById("uuid-generator")?.categoryId, "security-random");
  assert.equal(getToolById("uuid-generator")?.status, "available");
  assert.equal(
    getToolById("password-generator")?.path,
    "/tools/password-generator",
  );
  assert.equal(
    getToolById("password-generator")?.categoryId,
    "security-random",
  );
  assert.equal(getToolById("password-generator")?.status, "available");
  assert.equal(getToolById("world-clock")?.path, "/time/world-clock");
  assert.equal(getToolById("world-clock")?.categoryId, "time-schedule");
  assert.equal(getToolById("world-clock")?.status, "available");
  assert.equal(getToolById("timezone-converter")?.id, "world-clock");
  assert.equal(getToolById("unix-timestamp")?.path, "/tools/unix-timestamp");
  assert.equal(getToolById("unix-timestamp")?.categoryId, "time-schedule");
  assert.equal(getToolById("unix-timestamp")?.status, "available");
  assert.equal(getToolById("cron-parser")?.path, "/tools/cron-parser");
  assert.equal(getToolById("cron-parser")?.categoryId, "time-schedule");
  assert.equal(getToolById("cron-parser")?.status, "available");
  assert.equal(getToolById("date-diff")?.path, "/tools/date-diff");
  assert.equal(getToolById("date-diff")?.categoryId, "time-schedule");
  assert.equal(getToolById("date-diff")?.status, "available");
  assert.equal(getToolById("qr-code")?.path, "/tools/qr-code");
  assert.equal(getToolById("qr-code")?.categoryId, "design");
  assert.equal(getToolById("qr-code")?.status, "available");
  assert.equal(getToolById("missing"), undefined);
});
test("rejects duplicate IDs and paths", () => {
  assert.throws(
    () => validateRegistry(categories, [...tools, tools[0]], []),
    /Duplicate tool ID/,
  );
  assert.throws(
    () =>
      validateRegistry(
        categories,
        [...tools, { ...tools[0], id: "other" }],
        [],
      ),
    /Duplicate tool path/,
  );
  assert.throws(
    () => validateRegistry([...categories, categories[0]], [], []),
    /Duplicate category ID/,
  );
});
test("rejects unknown categories and incorrect paths", () => {
  assert.throws(
    () =>
      validateRegistry(
        categories,
        [{ ...tools[0], categoryId: "missing" }],
        [],
      ),
    /Invalid category/,
  );
  assert.throws(
    () =>
      validateRegistry(
        categories,
        [{ ...tools[0], path: "//other.example" }],
        [],
      ),
    /Invalid tool path/,
  );
});
test("external resources require HTTP/HTTPS without credentials and a known category", () => {
  const resource = {
    id: "example",
    name: "Example",
    description: "Test fixture",
    categoryId: "ext-dev",
    url: "https://example.com",
  };
  assert.doesNotThrow(() => validateRegistry([], [], [resource]));
  assert.doesNotThrow(() =>
    validateRegistry([], [], [{ ...resource, url: "http://example.com" }]),
  );
  assert.throws(
    () => validateRegistry([], [], [{ ...resource, categoryId: "missing" }]),
    /Invalid resource category/,
  );
  for (const url of [
    "ftp://example.com",
    "javascript:alert(1)",
    "invalid",
    "https://user:secret@example.com",
  ]) {
    assert.throws(() => validateRegistry([], [], [{ ...resource, url }]));
  }
});

test("planned totals, category paths and filtering stay separate from availability", () => {
  assert.deepEqual(
    categories.map((c) => c.plannedToolCount),
    [8, 9, 10, 10, 8, 6, 9],
  );
  assert.equal(statistics.planned, 60);
  for (const category of categories) {
    assert.ok(
      getToolsByCategory(category.id).every(
        (tool) => tool.categoryId === category.id,
      ),
    );
  }
  assert.deepEqual(getToolsByCategory("missing"), []);
  assert.throws(
    () =>
      validateRegistry([{ ...categories[0], plannedToolCount: -1 }], [], []),
    /Invalid planned tool count/,
  );
});
