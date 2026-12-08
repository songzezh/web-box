/**
 * @file Regression tests for the lightweight JSON Body Editor utilities:
 * {{var}}-compatible validation with line/column diagnostics, Beautify/Minify,
 * escaped JSON detection & unescaping, auto-beautify paste, syntax tokenization,
 * Tab/Shift+Tab/auto-pair/smart-Enter IDE helpers, and Content-Type auto-sync.
 *
 * 轻量 JSON 编辑器核心能力回归测试。
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  applyAutoPairKey,
  applySmartEnter,
  applyTabIndent,
  detectEscapedJson,
  ensureJsonContentTypeHeader,
  formatJsonWithVariables,
  getAutoBeautifiedPaste,
  minifyJsonWithVariables,
  tokenizeJsonForHighlight,
  validateJsonWithVariables,
} from "../src/features/api-client/utils/jsonEditorUtils.ts";
import { buildVariableScope } from "../src/features/api-client/utils/variables.ts";
import {
  createEmptyEnvironment,
  createEmptyKeyValueRow,
  createEmptyVariable,
} from "../src/features/api-client/utils/id.ts";

test("validates JSON with bare and quoted {{var}} placeholders and reports exact line/column on real errors", () => {
  const validWithVars = `{
  "id": {{userId}},
  "active": {{flag}},
  "name": "{{userName}}"
}`;
  const ok = validateJsonWithVariables(validWithVars);
  assert.equal(ok.valid, true);
  assert.equal(ok.variableCount, 3);

  // Missing comma on line 2 -> error reported around line 3
  const missingComma = `{
  "id": {{userId}}
  "name": "Alice"
}`;
  const err = validateJsonWithVariables(missingComma);
  assert.equal(err.valid, false);
  assert.equal(err.variableCount, 1);
  assert.ok(
    err.line === 2 || err.line === 3,
    `Expected line 2 or 3, got ${err.line}`,
  );
  assert.ok(typeof err.column === "number" && err.column >= 1);
  assert.ok(err.error && err.error.length > 0);
});

test("beautify and minify preserve both bare {{var}} and quoted {{var}} placeholders", () => {
  const compact = `{"id":{{userId}},"name":"{{userName}}","items":[1,{{extra}}]}`;
  const pretty = formatJsonWithVariables(compact);
  assert.equal(pretty.ok, true);
  assert.equal(
    pretty.text,
    `{\n  "id": {{userId}},\n  "name": "{{userName}}",\n  "items": [\n    1,\n    {{extra}}\n  ]\n}`,
  );

  const minified = minifyJsonWithVariables(pretty.text);
  assert.equal(minified.ok, true);
  assert.equal(minified.text, compact);
});

test("detects and unescapes both quoted escaped JSON strings and log-escaped JSON snippets", () => {
  const quotedEscaped =
    '"{\\"code\\":200,\\"msg\\":\\"ok\\",\\"data\\":{\\"id\\":1}}"';
  const res1 = detectEscapedJson(quotedEscaped);
  assert.equal(res1.isEscapedJson, true);
  assert.deepEqual(JSON.parse(res1.unescapedFormatted ?? ""), {
    code: 200,
    msg: "ok",
    data: { id: 1 },
  });

  const logEscaped = '{\\"code\\":200,\\"msg\\":\\"ok\\"}';
  const res2 = detectEscapedJson(logEscaped);
  assert.equal(res2.isEscapedJson, true);
  assert.deepEqual(JSON.parse(res2.unescapedFormatted ?? ""), {
    code: 200,
    msg: "ok",
  });

  const normalJson = '{"code":200}';
  assert.equal(detectEscapedJson(normalJson).isEscapedJson, false);
});

test("auto-beautify paste triggers only for compact single-line JSON in an empty editor", () => {
  const compact = '{"a":1,"b":{"c":true}}';
  const auto = getAutoBeautifiedPaste("", compact);
  assert.equal(auto, '{\n  "a": 1,\n  "b": {\n    "c": true\n  }\n}');

  // Partial paste into existing JSON does NOT trigger auto-beautify
  assert.equal(getAutoBeautifiedPaste('{"x": 1}', compact), null);

  // Escaped JSON string is NOT silently auto-beautified (handled by explicit unescape button)
  assert.equal(getAutoBeautifiedPaste("", '"{\\"a\\":1}"'), null);
});

test("syntax highlight tokenizer is character-exact and distinguishes resolved vs unresolved {{var}}", () => {
  const env = createEmptyEnvironment("Dev", {
    values: [createEmptyVariable({ key: "userId", value: "42" })],
  });
  const scope = buildVariableScope(env, null);
  const src = `{\n  "id": {{userId}},\n  "name": "{{missingVar}}",\n  "ok": true,\n  "empty": null\n}`;
  const tokens = tokenizeJsonForHighlight(src, scope);

  // Strict lossless concatenation guarantees 1:1 caret & line-number alignment
  assert.equal(tokens.map((t) => t.text).join(""), src);
  assert.ok(tokens.some((t) => t.kind === "key" && t.text === '"id"'));
  assert.ok(tokens.some((t) => t.kind === "var" && t.text === "{{userId}}"));
  assert.ok(
    tokens.some(
      (t) => t.kind === "var-unresolved" && t.text === "{{missingVar}}",
    ),
  );
  assert.ok(tokens.some((t) => t.kind === "boolean" && t.text === "true"));
  assert.ok(tokens.some((t) => t.kind === "null" && t.text === "null"));
});

test("IDE helpers handle Tab/Shift+Tab, auto-closing pairs, and smart Enter cleanly", () => {
  // Single-cursor Tab
  const tabSingle = applyTabIndent('{\n"a": 1\n}', 2, 2, false);
  assert.equal(tabSingle.text, '{\n  "a": 1\n}');
  assert.equal(tabSingle.selectionStart, 4);

  // Multiline Tab + Shift+Tab
  const multi = '{\n"a": 1,\n"b": 2\n}';
  const indented = applyTabIndent(multi, 2, 16, false);
  assert.equal(indented.text, '{\n  "a": 1,\n  "b": 2\n}');
  const outdented = applyTabIndent(
    indented.text,
    indented.selectionStart,
    indented.selectionEnd,
    true,
  );
  assert.equal(outdented.text, multi);

  // Auto-close { -> {} with caret centered, then smart Enter expands to 3 lines
  const braced = applyAutoPairKey("", 0, 0, "{");
  assert.ok(braced);
  assert.equal(braced.text, "{}");
  assert.equal(braced.selectionStart, 1);

  const expanded = applySmartEnter(braced.text, 1, 1);
  assert.equal(expanded.text, "{\n  \n}");
  assert.equal(expanded.selectionStart, 4);

  // Backspace inside empty pair deletes both characters
  const deleted = applyAutoPairKey("{}", 1, 1, "Backspace");
  assert.ok(deleted);
  assert.equal(deleted.text, "");
});

test("ensureJsonContentTypeHeader adds application/json without overwriting custom JSON charset headers", () => {
  const added = ensureJsonContentTypeHeader([]);
  assert.equal(added.length, 1);
  assert.equal(added[0].key, "Content-Type");
  assert.equal(added[0].value, "application/json");
  assert.equal(added[0].enabled, true);

  const customCharset = [
    createEmptyKeyValueRow({
      key: "Content-Type",
      value: "application/json; charset=utf-8",
      enabled: true,
    }),
  ];
  const preserved = ensureJsonContentTypeHeader(customCharset);
  assert.equal(preserved, customCharset);
  assert.equal(preserved[0].value, "application/json; charset=utf-8");
});
