/**
 * @file Unit & security regression tests for T-04 URL Codec & Parser (FEAT-T-04).
 * Covers Component / Full URI / Form (+) modes, Strict RFC 3986 escaping,
 * multilingual/Emoji/surrogate fidelity, strict percent-encoding & fatal UTF-8 checks,
 * URL structure & duplicate Query parameter parsing, A-013 limits, capability checks,
 * taskId race protection, and zero-persistence / no-console-log / no-network guarantees.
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

test("URL parser extracts components and preserves duplicate Query parameter order", () => {
  const url =
    "https://api.example.com:8443/v1/search/path?a=1&a=2&b=%E4%B8%AD%E6%96%87+URL&flag#top";
  const res = parseUrlStructure(url);
  assert.equal(res.ok, true);
  assert.equal(res.protocol, "https:");
  assert.equal(res.host, "api.example.com:8443");
  assert.equal(res.port, "8443");
  assert.equal(res.pathname, "/v1/search/path");
  assert.equal(res.hash, "#top");
  assert.equal(res.queryParams.length, 4);

  assert.deepEqual(
    res.queryParams.map((p) => [p.rawKey, p.rawValue, p.decodedValue]),
    [
      ["a", "1", "1"],
      ["a", "2", "2"],
      ["b", "%E4%B8%AD%E6%96%87+URL", "中文 URL"],
      ["flag", "", ""],
    ],
  );

  // Non-complete URL returns lightweight INVALID_URL without throwing
  const nonUrl = parseUrlStructure("a=1&b=2");
  assert.equal(nonUrl.ok, false);
  assert.equal(nonUrl.error.code, "INVALID_URL");

  // Malformed query param value is flagged cleanly without garbled U+FFFD output
  const badParamUrl = parseUrlStructure("https://example.com/?ok=1&bad=%E4%B8");
  assert.equal(badParamUrl.ok, true);
  assert.equal(badParamUrl.queryParams[0].decodedValue, "1");
  assert.equal(
    badParamUrl.queryParams[1].valueDecodeError,
    "INVALID_UTF8_SEQUENCE",
  );
});

test("strict validation rejects empty, incomplete %, invalid hex %, truncated UTF-8, and unpaired surrogates", () => {
  // Empty input
  const emptyEnc = encodeUrlText("");
  assert.equal(emptyEnc.ok, false);
  assert.equal(emptyEnc.error.code, "EMPTY_INPUT");

  const emptyDec = decodeUrlText("");
  assert.equal(emptyDec.ok, false);
  assert.equal(emptyDec.error.code, "EMPTY_INPUT");

  // Trailing isolated '%'
  const trailingPct = decodeUrlText("abc%");
  assert.equal(trailingPct.ok, false);
  assert.equal(trailingPct.error.code, "INCOMPLETE_PERCENT_ENCODING");
  assert.equal(trailingPct.error.position, 4);

  // Incomplete '%2'
  const shortPct = decodeUrlText("abc%2");
  assert.equal(shortPct.ok, false);
  assert.equal(shortPct.error.code, "INCOMPLETE_PERCENT_ENCODING");
  assert.equal(shortPct.error.position, 4);

  // Non-hex '%ZZ'
  const badHex = decodeUrlText("foo%ZZbar");
  assert.equal(badHex.ok, false);
  assert.equal(badHex.error.code, "INVALID_PERCENT_ENCODING");
  assert.equal(badHex.error.position, 4);

  // Truncated multi-byte UTF-8 '%E4%B8'
  const truncatedUtf8 = decodeUrlText("hi%E4%B8");
  assert.equal(truncatedUtf8.ok, false);
  assert.equal(truncatedUtf8.error.code, "INVALID_UTF8_SEQUENCE");
  assert.equal(truncatedUtf8.error.position, 3);

  // Invalid single UTF-8 byte '%FF'
  const invalidUtf8 = decodeUrlText("%FF");
  assert.equal(invalidUtf8.ok, false);
  assert.equal(invalidUtf8.error.code, "INVALID_UTF8_SEQUENCE");
  assert.equal(invalidUtf8.error.position, 1);

  // Unpaired UTF-16 surrogate rejected before encoding
  const badSurrogate = encodeUrlText("ok\uD83Dbad");
  assert.equal(badSurrogate.ok, false);
  assert.equal(badSurrogate.error.code, "INVALID_RAW_SURROGATE");
  assert.equal(badSurrogate.error.position, 3);
});

test("A-013 size limit and capability checks fail safely without leaking input", () => {
  assert.equal(MAX_URL_INPUT_BYTES, 5 * 1024 * 1024);
  assert.equal(URL_TOOL_LIMITS.maxInputBytes, 5 * 1024 * 1024);

  const over = encodeUrlText("top-secret-token-value", { maxBytes: 8 });
  assert.equal(over.ok, false);
  assert.equal(over.error.code, "INPUT_TOO_LARGE");
  assert.equal(over.error.maxBytes, 8);
  assert.ok(!JSON.stringify(over).includes("top-secret-token"));

  const missingCaps = checkUrlToolCapabilities({
    TextEncoder: undefined,
    TextDecoder: globalThis.TextDecoder,
    URL: globalThis.URL,
  });
  assert.equal(areUrlToolCapabilitiesAvailable(missingCaps), false);

  const capErr = encodeUrlText("hello", {}, missingCaps);
  assert.equal(capErr.ok, false);
  assert.equal(capErr.error.code, "CAPABILITY_UNAVAILABLE");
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
