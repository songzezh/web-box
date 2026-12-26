/**
 * @file Unit & security regression tests for T-23 Naming Format Converter (FEAT-T-23).
 * Covers:
 * - Consecutive uppercase acronyms (XMLHttpRequest, getHTTPResponseCode, parseURL) across all 13 formats
 * - Mixed delimiters (user__profile--id.v2, foo/bar_baz:qux\quux)
 * - Configurable digit boundary splitting (v2ApiClient, HTTP2Server, user_profile_v2)
 * - Multi-line batch conversion preserving blank lines and original line endings
 * - Chinese / non-Latin / accented Unicode character preservation
 * - Empty, whitespace-only, unpaired UTF-16 surrogates, invalid format, A-013 byte/line limits
 *   with zero sensitive input leakage and missing capability handling
 * - Zero console.log, zero browser persistence, and zero network calls
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  DEFAULT_NAMING_FORMAT,
  MAX_NAMING_INPUT_BYTES,
  MAX_NAMING_INPUT_LINES,
  NAMING_CONVERTER_LIMITS,
  NAMING_FORMATS,
  checkNamingCapabilities,
  convertAllNamingFormats,
  convertNamingFormat,
  tokenizeIdentifier,
} from "../src/utils/namingConverter/index.ts";

test("tokenizeIdentifier accurately splits camelCase, consecutive acronyms, mixed delimiters, and digits", () => {
  assert.deepEqual(tokenizeIdentifier("userName"), ["user", "Name"]);
  assert.deepEqual(tokenizeIdentifier("XMLHttpRequest"), [
    "XML",
    "Http",
    "Request",
  ]);
  assert.deepEqual(tokenizeIdentifier("getHTTPResponseCode"), [
    "get",
    "HTTP",
    "Response",
    "Code",
  ]);
  assert.deepEqual(tokenizeIdentifier("parseURL"), ["parse", "URL"]);

  // Mixed delimiters collapsed
  assert.deepEqual(tokenizeIdentifier("user__profile--id.v2"), [
    "user",
    "profile",
    "id",
    "v2",
  ]);
  assert.deepEqual(tokenizeIdentifier("foo/bar_baz:qux\\quux"), [
    "foo",
    "bar",
    "baz",
    "qux",
    "quux",
  ]);

  // Digit boundary: default keeps digits attached, splitDigits separates them
  assert.deepEqual(tokenizeIdentifier("v2ApiClient"), ["v2", "Api", "Client"]);
  assert.deepEqual(tokenizeIdentifier("v2ApiClient", { splitDigits: true }), [
    "v",
    "2",
    "Api",
    "Client",
  ]);
  assert.deepEqual(tokenizeIdentifier("HTTP2Server"), ["HTTP2", "Server"]);
  assert.deepEqual(tokenizeIdentifier("HTTP2Server", { splitDigits: true }), [
    "HTTP",
    "2",
    "Server",
  ]);
  assert.deepEqual(
    tokenizeIdentifier("user__profile--id.v2", { splitDigits: true }),
    ["user", "profile", "id", "v", "2"],
  );
});

test("convertAllNamingFormats converts consecutive acronyms accurately across all 13 supported formats", () => {
  assert.equal(DEFAULT_NAMING_FORMAT, "camel");
  assert.equal(NAMING_FORMATS.length, 13);

  const xmlAll = convertAllNamingFormats("XMLHttpRequest");
  assert.equal(xmlAll.ok, true);
  assert.deepEqual(xmlAll.previewTokens, ["XML", "Http", "Request"]);
  const xmlMap = Object.fromEntries(
    xmlAll.results.map((r) => [r.format, r.output]),
  );
  assert.deepEqual(xmlMap, {
    camel: "xmlHttpRequest",
    pascal: "XmlHttpRequest",
    snake: "xml_http_request",
    "screaming-snake": "XML_HTTP_REQUEST",
    kebab: "xml-http-request",
    cobol: "XML-HTTP-REQUEST",
    train: "Xml-Http-Request",
    dot: "xml.http.request",
    path: "xml/http/request",
    title: "Xml Http Request",
    sentence: "Xml http request",
    flat: "xmlhttprequest",
    "upper-flat": "XMLHTTPREQUEST",
  });

  const httpCode = convertAllNamingFormats("getHTTPResponseCode");
  assert.equal(httpCode.ok, true);
  const httpMap = Object.fromEntries(
    httpCode.results.map((r) => [r.format, r.output]),
  );
  assert.equal(httpMap.camel, "getHttpResponseCode");
  assert.equal(httpMap.pascal, "GetHttpResponseCode");
  assert.equal(httpMap.snake, "get_http_response_code");
  assert.equal(httpMap["screaming-snake"], "GET_HTTP_RESPONSE_CODE");
  assert.equal(httpMap.kebab, "get-http-response-code");
  assert.equal(httpMap.cobol, "GET-HTTP-RESPONSE-CODE");
  assert.equal(httpMap.train, "Get-Http-Response-Code");
  assert.equal(httpMap.dot, "get.http.response.code");
  assert.equal(httpMap.path, "get/http/response/code");
  assert.equal(httpMap.title, "Get Http Response Code");
  assert.equal(httpMap.sentence, "Get http response code");
  assert.equal(httpMap.flat, "gethttpresponsecode");
  assert.equal(httpMap["upper-flat"], "GETHTTPRESPONSECODE");

  const parseUrl = convertAllNamingFormats("parseURL");
  assert.equal(parseUrl.ok, true);
  const urlMap = Object.fromEntries(
    parseUrl.results.map((r) => [r.format, r.output]),
  );
  assert.equal(urlMap.camel, "parseUrl");
  assert.equal(urlMap.pascal, "ParseUrl");
  assert.equal(urlMap.snake, "parse_url");
  assert.equal(urlMap["screaming-snake"], "PARSE_URL");
  assert.equal(urlMap.kebab, "parse-url");
  assert.equal(urlMap.cobol, "PARSE-URL");
  assert.equal(urlMap.train, "Parse-Url");
  assert.equal(urlMap.dot, "parse.url");
  assert.equal(urlMap.path, "parse/url");
  assert.equal(urlMap.title, "Parse Url");
  assert.equal(urlMap.sentence, "Parse url");
  assert.equal(urlMap.flat, "parseurl");
  assert.equal(urlMap["upper-flat"], "PARSEURL");
});

test("convertNamingFormat handles mixed delimiters, digit boundary toggle, and multi-line batch preserving blank lines", () => {
  // Mixed delimiters + digit boundary
  const attached = convertNamingFormat("user__profile--id.v2", "snake", {
    splitDigits: false,
  });
  assert.equal(attached.ok, true);
  assert.equal(attached.output, "user_profile_id_v2");

  const split = convertNamingFormat("user__profile--id.v2", "snake", {
    splitDigits: true,
  });
  assert.equal(split.ok, true);
  assert.equal(split.output, "user_profile_id_v_2");

  const pathMix = convertNamingFormat("foo/bar_baz", "camel");
  assert.equal(pathMix.ok, true);
  assert.equal(pathMix.output, "fooBarBaz");

  // Multi-line batch preserves blank lines and original CRLF / LF line breaks without collapsing
  const batchInput =
    "  XMLHttpRequest  \r\nuser_profile_v2\n\n   \nhello-world\r\nparseURL";
  const batchRes = convertNamingFormat(batchInput, "kebab");
  assert.equal(batchRes.ok, true);
  assert.equal(batchRes.lineCount, 6);
  assert.equal(batchRes.nonEmptyLineCount, 4);
  assert.equal(
    batchRes.output,
    "xml-http-request\r\nuser-profile-v2\n\n\nhello-world\r\nparse-url",
  );
});

test("convertNamingFormat safely preserves Chinese and other non-Latin Unicode characters", () => {
  const cjkSnake = convertNamingFormat("用户 user_profile_v2 信息", "snake");
  assert.equal(cjkSnake.ok, true);
  assert.equal(cjkSnake.output, "用户_user_profile_v2_信息");

  const cjkCamel = convertNamingFormat("中文helloWorld", "camel");
  assert.equal(cjkCamel.ok, true);
  assert.equal(cjkCamel.output, "中文HelloWorld");

  const accented = convertNamingFormat("caféMenuItem", "kebab");
  assert.equal(accented.ok, true);
  assert.equal(accented.output, "café-menu-item");

  const cyrillic = convertNamingFormat("приветМир", "snake");
  assert.equal(cyrillic.ok, true);
  assert.equal(cyrillic.output, "привет_мир");
});

test("boundary validation rejects empty, whitespace-only, unpaired surrogates, invalid format, A-013 limits, and missing capabilities without leaking input", () => {
  // Empty and whitespace-only inputs produce EMPTY_INPUT (never fake success output)
  const emptySingle = convertNamingFormat("", "camel");
  assert.equal(emptySingle.ok, false);
  assert.equal(emptySingle.error.code, "EMPTY_INPUT");

  const wsSingle = convertNamingFormat("   \t\n  \r\n ", "snake");
  assert.equal(wsSingle.ok, false);
  assert.equal(wsSingle.error.code, "EMPTY_INPUT");

  const wsAll = convertAllNamingFormats("   \n\t ");
  assert.equal(wsAll.ok, false);
  assert.equal(wsAll.error.code, "EMPTY_INPUT");

  // Invalid format
  const badFmt = convertNamingFormat("hello_world", "invalid-format");
  assert.equal(badFmt.ok, false);
  assert.equal(badFmt.error.code, "INVALID_OPTIONS");

  // Unpaired UTF-16 surrogate
  const badSurrogate = convertNamingFormat("ok\uD83Dbad", "camel");
  assert.equal(badSurrogate.ok, false);
  assert.equal(badSurrogate.error.code, "INVALID_RAW_SURROGATE");
  assert.equal(badSurrogate.error.position, 3);

  // A-013 byte limit (no sensitive input echoed)
  assert.equal(MAX_NAMING_INPUT_BYTES, 5 * 1024 * 1024);
  assert.equal(MAX_NAMING_INPUT_LINES, 50_000);
  assert.equal(NAMING_CONVERTER_LIMITS.maxInputBytes, 5 * 1024 * 1024);
  assert.equal(NAMING_CONVERTER_LIMITS.maxInputLines, 50_000);

  const secret = "top_secret_api_token_value";
  const overBytes = convertAllNamingFormats(secret, { maxBytes: 10 });
  assert.equal(overBytes.ok, false);
  assert.equal(overBytes.error.code, "INPUT_TOO_LARGE");
  assert.equal(overBytes.error.maxBytes, 10);
  assert.ok(!JSON.stringify(overBytes).includes("top_secret"));

  // A-013 line limit (no sensitive input echoed)
  const manyLines = "secret_a\nsecret_b\nsecret_c\nsecret_d";
  const overLines = convertNamingFormat(manyLines, "camel", { maxLines: 2 });
  assert.equal(overLines.ok, false);
  assert.equal(overLines.error.code, "TOO_MANY_LINES");
  assert.equal(overLines.error.maxLines, 2);
  assert.equal(overLines.error.actualLines, 4);
  assert.ok(!JSON.stringify(overLines).includes("secret_"));

  // Missing TextEncoder capability
  const missingCaps = checkNamingCapabilities({ TextEncoder: undefined });
  const capErr = convertAllNamingFormats("hello_world", {}, missingCaps);
  assert.equal(capErr.ok, false);
  assert.equal(capErr.error.code, "CAPABILITY_UNAVAILABLE");
});

test("T-23 engine and UI source files enforce zero console.log, zero persistence, and zero network calls", () => {
  const files = [
    "src/utils/namingConverter/types.ts",
    "src/utils/namingConverter/validation.ts",
    "src/utils/namingConverter/tokenizer.ts",
    "src/utils/namingConverter/converter.ts",
    "src/utils/namingConverter/index.ts",
    "src/features/naming-converter/sample.ts",
    "src/features/naming-converter/i18n.ts",
    "src/features/naming-converter/NamingConverterPage.tsx",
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
      !/\bnew\s+XMLHttpRequest\b/.test(content),
      `${relPath} must not instantiate XMLHttpRequest`,
    );
  }
});
