/**
 * @file Unit & security regression tests for T-04 URL Codec & Parameter Parser (FEAT-T-04 / merged T-36).
 * Covers:
 * - Zero regression on Component / Full URI / Form (+) modes & Strict RFC 3986 escaping
 * - Multi-form URL parsing (Full URL with credentials & path segments, Relative Path, Pure Query, Hash route queries)
 * - Duplicate keys, empty values (`flag=`), valueless keys (`debug`), CJK/Emoji order-preserving parsing,
 *   live editing/rebuilding (`rebuildUrl`), and JSON aggregation (`serializeParamsToJson`)
 * - `+` as space toggle difference (`a+b` vs `a%20b`)
 * - Strict error interception: empty input, incomplete `%2`, non-hex `%ZZ`, truncated UTF-8 `%E4%B8`,
 *   unpaired UTF-16 surrogates, A-013 size limit, and missing capabilities without leaking raw input
 * - Monotonic taskId race protection & zero console.log / zero persistence / zero network guarantees
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  MAX_URL_INPUT_BYTES,
  URL_TOOL_LIMITS,
  areUrlToolCapabilitiesAvailable,
  checkUrlToolCapabilities,
  decodeUrlText,
  encodeUrlText,
  parseUrlStructure,
  rebuildUrl,
  serializeParamsToJson,
} from "../src/utils/urlTool/index.ts";
import { UrlTaskController } from "../src/features/url-codec/taskController.ts";

test("component mode with and without strict RFC 3986 round-trips multilingual, Emoji, and reserved chars", () => {
  const sample = "https://example.com/search?q=你好 世界&tag=a+b!*'() 🚀";

  // Standard component (ECMA encodeURIComponent parity)
  const encStd = encodeUrlText(sample, {
    mode: "component",
    strictRfc3986: false,
  });
  assert.equal(encStd.ok, true);
  assert.equal(encStd.output, encodeURIComponent(sample));
  assert.ok(encStd.output.includes("!*'()"));
  assert.ok(encStd.output.includes("%20"));
  assert.ok(encStd.output.includes("%2B"));
  assert.ok(encStd.output.includes("%E4%BD%A0%E5%A5%BD"));

  const decStd = decodeUrlText(encStd.output, { mode: "component" });
  assert.equal(decStd.ok, true);
  assert.equal(decStd.output, sample);

  // Strict RFC 3986 additionally escapes ! ' ( ) *
  const encStrict = encodeUrlText(sample, {
    mode: "component",
    strictRfc3986: true,
  });
  assert.equal(encStrict.ok, true);
  assert.ok(!encStrict.output.includes("!"));
  assert.ok(!encStrict.output.includes("'"));
  assert.ok(!encStrict.output.includes("("));
  assert.ok(!encStrict.output.includes(")"));
  assert.ok(!encStrict.output.includes("*"));
  assert.ok(encStrict.output.includes("%21%2A%27%28%29"));

  const decStrict = decodeUrlText(encStrict.output, {
    mode: "component",
    strictRfc3986: true,
  });
  assert.equal(decStrict.ok, true);
  assert.equal(decStrict.output, sample);
});

test("space and '+' behavior differs explicitly between component and form modes", () => {
  // Component mode: space -> %20, '+' stays '+' on decode
  const compEnc = encodeUrlText("a b+c", { mode: "component" });
  assert.equal(compEnc.ok, true);
  assert.equal(compEnc.output, "a%20b%2Bc");

  const compDec = decodeUrlText("a+b%20c", { mode: "component" });
  assert.equal(compDec.ok, true);
  assert.equal(compDec.output, "a+b c");

  // Form mode (application/x-www-form-urlencoded): space -> +, '+' -> space on decode
  const formEnc = encodeUrlText("a b+c 你好", { mode: "form" });
  assert.equal(formEnc.ok, true);
  assert.equal(formEnc.output, "a+b%2Bc+%E4%BD%A0%E5%A5%BD");

  const formDec = decodeUrlText(formEnc.output, { mode: "form" });
  assert.equal(formDec.ok, true);
  assert.equal(formDec.output, "a b+c 你好");
});

test("full URI mode preserves structure, normalizes valid %xx without double-encoding, and preserves reserved %2f on decode", () => {
  const rawUri = "https://example.com/search?q=你好 世界&tag=a+b!*'()";
  const encUri = encodeUrlText(rawUri, { mode: "uri" });
  assert.equal(encUri.ok, true);
  assert.equal(
    encUri.output,
    "https://example.com/search?q=%E4%BD%A0%E5%A5%BD%20%E4%B8%96%E7%95%8C&tag=a+b!*'()",
  );

  // Lowercase valid %xx normalized to uppercase without double-encoding
  const normUri = encodeUrlText("https://example.com/?q=%e4%b8%ad", {
    mode: "uri",
  });
  assert.equal(normUri.ok, true);
  assert.equal(normUri.output, "https://example.com/?q=%E4%B8%AD");

  // Full URI decode preserves encoded reserved chars (e.g. %2f) while decoding UTF-8 & %20
  const decUri = decodeUrlText(
    "https://example.com/a%2fb?q=%e4%b8%ad%20%e6%96%87&x=a+b",
    { mode: "uri" },
  );
  assert.equal(decUri.ok, true);
  assert.equal(decUri.output, "https://example.com/a%2fb?q=中 文&x=a+b");

  // Malformed % in URI encode is rejected rather than silently double-encoded
  const badUriEnc = encodeUrlText("https://example.com/?q=%ZZ", {
    mode: "uri",
  });
  assert.equal(badUriEnc.ok, false);
  assert.equal(badUriEnc.error.code, "INVALID_PERCENT_ENCODING");
});

test("A-016 multi-form parser handles Full URL (with credentials & Hash query), Relative Path, Pure Query, and Hash-only routes", () => {
  // 1. Full URL with user:pass, port, encoded path segments, duplicate keys, empty value, valueless key, and hash query
  const fullUrl =
    "https://alice:s3cr3t@api.example.com:8443/v1/%E4%B8%AD%E6%96%87/items?tag=js&tag=ts&empty=&debug&msg=%F0%9F%9A%80+hi#/users?id=10&sort=asc";
  const fullRes = parseUrlStructure(fullUrl);
  assert.equal(fullRes.ok, true);
  assert.equal(fullRes.inputKind, "full-url");
  assert.equal(fullRes.protocol, "https:");
  assert.equal(fullRes.origin, "https://api.example.com:8443");
  assert.equal(fullRes.hostname, "api.example.com");
  assert.equal(fullRes.port, "8443");
  assert.equal(fullRes.decodedUsername, "alice");
  assert.equal(fullRes.decodedPassword, "s3cr3t");
  assert.equal(fullRes.decodedPathname, "/v1/中文/items");
  assert.deepEqual(fullRes.pathSegments, ["v1", "中文", "items"]);
  assert.equal(fullRes.hashBase, "#/users");
  assert.equal(fullRes.hashSearch, "?id=10&sort=asc");

  // Main Query params preserved in order without mixing Hash params
  assert.deepEqual(
    fullRes.queryParams.map((p) => [p.decodedKey, p.decodedValue, p.hasEquals]),
    [
      ["tag", "js", true],
      ["tag", "ts", true],
      ["empty", "", true],
      ["debug", "", false],
      ["msg", "🚀 hi", true],
    ],
  );
  // Hash route params extracted separately
  assert.deepEqual(
    fullRes.hashQueryParams.map((p) => [p.decodedKey, p.decodedValue]),
    [
      ["id", "10"],
      ["sort", "asc"],
    ],
  );

  // 2. Relative Path URL
  const relRes = parseUrlStructure("/api/v1/search?q=test&page=1#top");
  assert.equal(relRes.ok, true);
  assert.equal(relRes.inputKind, "relative-url");
  assert.equal(relRes.protocol, "");
  assert.equal(relRes.hostname, "");
  assert.equal(relRes.pathname, "/api/v1/search");
  assert.deepEqual(relRes.pathSegments, ["api", "v1", "search"]);
  assert.equal(relRes.hash, "#top");
  assert.deepEqual(
    relRes.queryParams.map((p) => [p.decodedKey, p.decodedValue]),
    [
      ["q", "test"],
      ["page", "1"],
    ],
  );

  // 3. Pure Query string (with and without leading '?')
  const qWithPrefix = parseUrlStructure("?a=1&b=2");
  assert.equal(qWithPrefix.ok, true);
  assert.equal(qWithPrefix.inputKind, "query-string");
  assert.equal(qWithPrefix.hasLeadingQuestionMark, true);
  assert.equal(qWithPrefix.queryParams.length, 2);

  const qBare = parseUrlStructure("a=1&a=2&flag");
  assert.equal(qBare.ok, true);
  assert.equal(qBare.inputKind, "query-string");
  assert.equal(qBare.hasLeadingQuestionMark, false);
  assert.deepEqual(
    qBare.queryParams.map((p) => [p.decodedKey, p.decodedValue, p.hasEquals]),
    [
      ["a", "1", true],
      ["a", "2", true],
      ["flag", "", false],
    ],
  );

  // 4. Hash-only route with query params
  const hashOnly = parseUrlStructure("#/page?x=1&y=2");
  assert.equal(hashOnly.ok, true);
  assert.equal(hashOnly.inputKind, "relative-url");
  assert.equal(hashOnly.queryParams.length, 0);
  assert.equal(hashOnly.hashBase, "#/page");
  assert.deepEqual(
    hashOnly.hashQueryParams.map((p) => [p.decodedKey, p.decodedValue]),
    [
      ["x", "1"],
      ["y", "2"],
    ],
  );

  // 5. Malformed URL with explicit scheme fails cleanly with INVALID_URL
  const badUrl = parseUrlStructure("https://[invalid-host");
  assert.equal(badUrl.ok, false);
  assert.equal(badUrl.error.code, "INVALID_URL");
});

test("'+ as space' switch distinguishes Form (+) vs RFC 3986 (%20) on parse and rebuild", () => {
  const raw = "?expr=a+b&sp=a%20b";

  const formParsed = parseUrlStructure(raw, { plusAsSpace: true });
  assert.equal(formParsed.ok, true);
  assert.equal(formParsed.queryParams[0].decodedValue, "a b");
  assert.equal(formParsed.queryParams[1].decodedValue, "a b");

  const rfcParsed = parseUrlStructure(raw, { plusAsSpace: false });
  assert.equal(rfcParsed.ok, true);
  assert.equal(rfcParsed.queryParams[0].decodedValue, "a+b");
  assert.equal(rfcParsed.queryParams[1].decodedValue, "a b");

  // Rebuild with plusAsSpace: true -> spaces become '+'
  const rebuiltForm = rebuildUrl(rfcParsed, rfcParsed.queryParams, {
    plusAsSpace: true,
  });
  assert.equal(rebuiltForm.ok, true);
  assert.equal(rebuiltForm.url, "?expr=a%2Bb&sp=a+b");

  // Rebuild with plusAsSpace: false -> spaces become '%20'
  const rebuiltRfc = rebuildUrl(rfcParsed, rfcParsed.queryParams, {
    plusAsSpace: false,
  });
  assert.equal(rebuiltRfc.ok, true);
  assert.equal(rebuiltRfc.url, "?expr=a%2Bb&sp=a%20b");
});

test("visual edit, enable/disable, lossless URL rebuild, and JSON aggregation preserve duplicates, empty, valueless, and CJK/Emoji", () => {
  const parsed = parseUrlStructure(
    "https://example.com/search?tag=js&tag=ts&empty=&flag&q=%E4%B8%AD%E6%96%87+%F0%9F%8C%9F#sec",
  );
  assert.equal(parsed.ok, true);

  // JSON export aggregates duplicate keys into arrays, keeps single keys as strings
  const jsonInitial = JSON.parse(serializeParamsToJson(parsed.queryParams));
  assert.deepEqual(jsonInitial, {
    tag: ["js", "ts"],
    empty: "",
    flag: "",
    q: "中文 🌟",
  });

  // Empty list exports '{}'
  assert.equal(serializeParamsToJson([]), "{}");

  // Disable one duplicate key, edit another, and add a new key
  const edited = [
    ...parsed.queryParams.map((row) =>
      row.decodedKey === "tag" && row.decodedValue === "ts"
        ? { ...row, enabled: false }
        : row,
    ),
    {
      id: "custom-1",
      index: 6,
      enabled: true,
      rawKey: "",
      decodedKey: "page",
      rawValue: "",
      decodedValue: "2",
      hasEquals: true,
    },
  ];

  const rebuilt = rebuildUrl(parsed, edited, { plusAsSpace: false });
  assert.equal(rebuilt.ok, true);
  assert.equal(
    rebuilt.url,
    "https://example.com/search?tag=js&empty=&flag&q=%E4%B8%AD%E6%96%87%20%F0%9F%8C%9F&page=2#sec",
  );

  // After disabling one duplicate 'tag', JSON reverts 'tag' to single string
  const jsonEdited = JSON.parse(serializeParamsToJson(edited));
  assert.deepEqual(jsonEdited, {
    tag: "js",
    empty: "",
    flag: "",
    q: "中文 🌟",
    page: "2",
  });
});

test("strict validation rejects empty, incomplete %, invalid hex %, truncated UTF-8, and unpaired surrogates in both Codec and Parser", () => {
  // Empty input
  assert.equal(encodeUrlText("").ok, false);
  assert.equal(decodeUrlText("").ok, false);
  const emptyParse = parseUrlStructure("   ");
  assert.equal(emptyParse.ok, false);
  assert.equal(emptyParse.error.code, "EMPTY_INPUT");

  // Codec strict checks
  const trailingPct = decodeUrlText("abc%");
  assert.equal(trailingPct.ok, false);
  assert.equal(trailingPct.error.code, "INCOMPLETE_PERCENT_ENCODING");
  assert.equal(trailingPct.error.position, 4);

  const shortPct = decodeUrlText("abc%2");
  assert.equal(shortPct.ok, false);
  assert.equal(shortPct.error.code, "INCOMPLETE_PERCENT_ENCODING");
  assert.equal(shortPct.error.position, 4);

  const badHex = decodeUrlText("foo%ZZbar");
  assert.equal(badHex.ok, false);
  assert.equal(badHex.error.code, "INVALID_PERCENT_ENCODING");
  assert.equal(badHex.error.position, 4);

  const truncatedUtf8 = decodeUrlText("hi%E4%B8");
  assert.equal(truncatedUtf8.ok, false);
  assert.equal(truncatedUtf8.error.code, "INVALID_UTF8_SEQUENCE");
  assert.equal(truncatedUtf8.error.position, 3);

  const invalidUtf8 = decodeUrlText("%FF");
  assert.equal(invalidUtf8.ok, false);
  assert.equal(invalidUtf8.error.code, "INVALID_UTF8_SEQUENCE");
  assert.equal(invalidUtf8.error.position, 1);

  const badSurrogate = encodeUrlText("ok\uD83Dbad");
  assert.equal(badSurrogate.ok, false);
  assert.equal(badSurrogate.error.code, "INVALID_RAW_SURROGATE");
  assert.equal(badSurrogate.error.position, 3);

  // Parser strict per-parameter interception (zero garbled output, zero raw input leakage)
  const parseShortPct = parseUrlStructure("https://example.com/?secret=1&bad=%2");
  assert.equal(parseShortPct.ok, false);
  assert.equal(parseShortPct.error.code, "INCOMPLETE_PERCENT_ENCODING");
  assert.equal(parseShortPct.error.paramIndex, 2);
  assert.equal(parseShortPct.error.paramPart, "value");
  assert.equal(parseShortPct.error.paramScope, "query");
  assert.ok(!JSON.stringify(parseShortPct).includes("secret"));

  const parseBadHex = parseUrlStructure("?ok=1&%ZZ=val");
  assert.equal(parseBadHex.ok, false);
  assert.equal(parseBadHex.error.code, "INVALID_PERCENT_ENCODING");
  assert.equal(parseBadHex.error.paramIndex, 2);
  assert.equal(parseBadHex.error.paramPart, "key");

  const parseTruncUtf8 = parseUrlStructure(
    "https://example.com/?ok=1&bad=%E4%B8",
  );
  assert.equal(parseTruncUtf8.ok, false);
  assert.equal(parseTruncUtf8.error.code, "INVALID_UTF8_SEQUENCE");
  assert.equal(parseTruncUtf8.error.paramIndex, 2);
  assert.equal(parseTruncUtf8.error.paramPart, "value");

  const parseBadHashParam = parseUrlStructure(
    "https://example.com/#/page?good=1&broken=%E4%B8",
  );
  assert.equal(parseBadHashParam.ok, false);
  assert.equal(parseBadHashParam.error.code, "INVALID_UTF8_SEQUENCE");
  assert.equal(parseBadHashParam.error.paramIndex, 2);
  assert.equal(parseBadHashParam.error.paramScope, "hash");
});

test("A-013 size limit and capability checks fail safely without leaking input", () => {
  assert.equal(MAX_URL_INPUT_BYTES, 5 * 1024 * 1024);
  assert.equal(URL_TOOL_LIMITS.maxInputBytes, 5 * 1024 * 1024);

  const overCodec = encodeUrlText("top-secret-token-value", { maxBytes: 8 });
  assert.equal(overCodec.ok, false);
  assert.equal(overCodec.error.code, "INPUT_TOO_LARGE");
  assert.equal(overCodec.error.maxBytes, 8);
  assert.ok(!JSON.stringify(overCodec).includes("top-secret-token"));

  const overParse = parseUrlStructure("https://example.com/?token=top-secret", {
    maxBytes: 12,
  });
  assert.equal(overParse.ok, false);
  assert.equal(overParse.error.code, "INPUT_TOO_LARGE");
  assert.ok(!JSON.stringify(overParse).includes("top-secret"));

  const missingCaps = checkUrlToolCapabilities({
    TextEncoder: undefined,
    TextDecoder: globalThis.TextDecoder,
    URL: globalThis.URL,
  });
  assert.equal(areUrlToolCapabilitiesAvailable(missingCaps), false);

  const capErr = encodeUrlText("hello", {}, missingCaps);
  assert.equal(capErr.ok, false);
  assert.equal(capErr.error.code, "CAPABILITY_UNAVAILABLE");

  const capParseErr = parseUrlStructure("?a=1", {}, missingCaps);
  assert.equal(capParseErr.ok, false);
  assert.equal(capParseErr.error.code, "CAPABILITY_UNAVAILABLE");
});

test("UrlTaskController discards stale task results", () => {
  const queued = [];
  const controller = new UrlTaskController((fn) => {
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

test("T-04 source files enforce zero console.log, zero browser persistence, and zero network calls", () => {
  const files = [
    "src/utils/urlTool/types.ts",
    "src/utils/urlTool/engine.ts",
    "src/utils/urlTool/parser.ts",
    "src/utils/urlTool/index.ts",
    "src/features/url-codec/taskController.ts",
    "src/features/url-codec/sample.ts",
    "src/features/url-codec/i18n.ts",
    "src/features/url-codec/UrlCodecPage.tsx",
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
