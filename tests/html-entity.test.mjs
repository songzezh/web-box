/**
 * @file Unit & security regression tests for T-35 HTML Entity Encode / Decode (FEAT-T-35).
 * Covers:
 * - Core 5 special chars (& < > " ') across named (&#39; vs &apos;), decimal, hex (upper/lower)
 * - Non-ASCII & non-BMP (Emoji 🚀 U+1F680, CJK Extension B 𠮷 U+20BB7) full code-point entities
 * - Single-pass decoding anti-double-unescape (&amp;lt;script&amp;gt; -> &lt;script&gt;)
 * - Case-sensitive WHATWG HTML5 named entities (&Auml; vs &auml;, &copy;, &COPY;, &fjlig;, &NotEqualTilde;)
 * - Leading zeros in decimal/hex numeric references (&#0065;, &#x0041;, &#X41;)
 * - skipExistingEntities toggle & preserveNewlines in "all" scope
 * - Bare & preservation (Tom & Jerry, ?a=1&b=2) & unknown named entity preserve vs strict mode
 * - Fatal numeric entity errors (&#;, &#x;, &#12a;, &#x1G;, &#0;, &#x110000;, &#xD800;, &#55296;)
 *   with exact 1-based Unicode code-point line/column under CJK/Emoji + CRLF/LF/CR
 * - Unpaired raw UTF-16 surrogates, empty input, leading UTF-8 BOM, control-char warning,
 *   A-013 size limit without leaking input, capability checks, taskId race protection
 * - XSS payload safety & static source code audit (zero DOM APIs, zero eval, zero console.log,
 *   zero browser persistence, zero network calls)
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  HTML_ENTITY_CANDIDATE_WHITELIST,
  HTML_ENTITY_LIMITS,
  MAX_HTML_ENTITY_INPUT_BYTES,
  NAMED_ENTITY_TABLE_COUNT,
  areHtmlEntityCapabilitiesAvailable,
  checkHtmlEntityCapabilities,
  decodeHtmlEntities,
  encodeHtmlEntities,
  getCodePointSelectionEnd,
  positionToUtf16Offset,
  utf16OffsetToPosition,
} from "../src/utils/htmlEntity/index.ts";
import { HtmlEntityTaskController } from "../src/features/html-entity/taskController.ts";

test("core 5 HTML characters encode and round-trip across named (&#39; / &apos;), decimal, and hex (upper/lower)", () => {
  const raw = `&<>"'`;

  // Default: named + &#39;
  const namedDefault = encodeHtmlEntities(raw);
  assert.equal(namedDefault.ok, true);
  assert.equal(namedDefault.output, "&amp;&lt;&gt;&quot;&#39;");
  assert.equal(namedDefault.stats.convertedCount, 5);
  const backDefault = decodeHtmlEntities(namedDefault.output);
  assert.equal(backDefault.ok, true);
  assert.equal(backDefault.output, raw);

  // Named + &apos;
  const namedApos = encodeHtmlEntities(raw, {
    format: "named",
    aposStyle: "named",
  });
  assert.equal(namedApos.ok, true);
  assert.equal(namedApos.output, "&amp;&lt;&gt;&quot;&apos;");
  const backApos = decodeHtmlEntities(namedApos.output);
  assert.equal(backApos.ok, true);
  assert.equal(backApos.output, raw);

  // Decimal
  const dec = encodeHtmlEntities(raw, { format: "decimal" });
  assert.equal(dec.ok, true);
  assert.equal(dec.output, "&#38;&#60;&#62;&#34;&#39;");
  const backDec = decodeHtmlEntities(dec.output);
  assert.equal(backDec.ok, true);
  assert.equal(backDec.output, raw);

  // Hex upper & lower
  const hexUpper = encodeHtmlEntities(raw, {
    format: "hex",
    hexCase: "upper",
  });
  assert.equal(hexUpper.ok, true);
  assert.equal(hexUpper.output, "&#x26;&#x3C;&#x3E;&#x22;&#x27;");
  const hexLower = encodeHtmlEntities(raw, {
    format: "hex",
    hexCase: "lower",
  });
  assert.equal(hexLower.ok, true);
  assert.equal(hexLower.output, "&#x26;&#x3c;&#x3e;&#x22;&#x27;");

  const backHex = decodeHtmlEntities(hexLower.output);
  assert.equal(backHex.ok, true);
  assert.equal(backHex.output, raw);
});

test("non-ASCII and non-BMP characters (Emoji 🚀, CJK Extension B 𠮷) emit single full code-point entities and round-trip losslessly", () => {
  const sample = "你好 🚀 𠮷 © —";

  // Named + non-ascii (default decimal fallback)
  const namedRes = encodeHtmlEntities(sample, {
    scope: "non-ascii",
    format: "named",
    namedFallback: "decimal",
  });
  assert.equal(namedRes.ok, true);
  assert.equal(
    namedRes.output,
    "&#20320;&#22909; &#128640; &#134071; &copy; &mdash;",
  );
  // Explicitly verify no UTF-16 surrogate pair entities were emitted for 🚀
  assert.equal(namedRes.output.includes("&#55357;"), false);
  assert.equal(namedRes.output.includes("&#56960;"), false);
  const decodedNamed = decodeHtmlEntities(namedRes.output);
  assert.equal(decodedNamed.ok, true);
  assert.equal(decodedNamed.output, sample);

  // Hex + non-ascii
  const hexRes = encodeHtmlEntities(sample, {
    scope: "non-ascii",
    format: "hex",
    hexCase: "upper",
  });
  assert.equal(hexRes.ok, true);
  assert.equal(
    hexRes.output,
    "&#x4F60;&#x597D; &#x1F680; &#x20BB7; &#xA9; &#x2014;",
  );
  const decodedHex = decodeHtmlEntities(hexRes.output);
  assert.equal(decodedHex.ok, true);
  assert.equal(decodedHex.output, sample);

  // Scope "all" with preserveNewlines true vs false
  const multiLine = "A\r\n🚀";
  const allPreserve = encodeHtmlEntities(multiLine, {
    scope: "all",
    format: "decimal",
    preserveNewlines: true,
  });
  assert.equal(allPreserve.ok, true);
  assert.equal(allPreserve.output, "&#65;\r\n&#128640;");

  const allEncodeBreaks = encodeHtmlEntities(multiLine, {
    scope: "all",
    format: "decimal",
    preserveNewlines: false,
  });
  assert.equal(allEncodeBreaks.ok, true);
  assert.equal(allEncodeBreaks.output, "&#65;&#13;&#10;&#128640;");
});

test("single-pass decoding prevents double-unescaping and preserves case-sensitive WHATWG named entities & leading zeros", () => {
  // Single-pass anti-double-unescape
  const doubleEsc = decodeHtmlEntities("&amp;lt;script&amp;gt;");
  assert.equal(doubleEsc.ok, true);
  assert.equal(doubleEsc.output, "&lt;script&gt;");

  const doubleAmp = decodeHtmlEntities("&amp;amp;");
  assert.equal(doubleAmp.ok, true);
  assert.equal(doubleAmp.output, "&amp;");

  // Case-sensitive named entities + multi-codepoint WHATWG entities + leading zeros
  assert.equal(NAMED_ENTITY_TABLE_COUNT, 2125);
  const mixed = decodeHtmlEntities(
    "&Auml; &auml; &copy; &COPY; &nbsp; &fjlig; &NotEqualTilde; &#0065; &#x0041; &#X4a;",
  );
  assert.equal(mixed.ok, true);
  assert.equal(mixed.output, "Ä ä © © \u00A0 fj \u2242\u0338 A A J");

  // No Windows-1252 C1 remapping (&#128; stays U+0080, never silently €)
  const c1 = decodeHtmlEntities("&#128;");
  assert.equal(c1.ok, true);
  assert.equal(c1.output, "\u0080");
  assert.equal(c1.output.includes("€"), false);
  assert.equal(
    c1.warnings.some((w) => w.code === "CONTROL_CHARS_PRESENT"),
    true,
  );
});

test("skipExistingEntities toggle avoids double-encoding valid entities when enabled", () => {
  const input = "&amp; &#65; &lt;tag> &notreal;";

  // Default: strict encoding (100% reversible)
  const strictRes = encodeHtmlEntities(input, { skipExistingEntities: false });
  assert.equal(strictRes.ok, true);
  assert.equal(
    strictRes.output,
    "&amp;amp; &amp;#65; &amp;lt;tag&gt; &amp;notreal;",
  );

  // Skip existing valid entities (unknown &notreal; is NOT valid so its & is encoded)
  const skipRes = encodeHtmlEntities(input, { skipExistingEntities: true });
  assert.equal(skipRes.ok, true);
  assert.equal(skipRes.output, "&amp; &#65; &lt;tag&gt; &amp;notreal;");
  assert.equal(skipRes.stats.skippedExistingCount, 3);
});

test("bare ampersands stay literal and unknown named entities respect preserve vs strict mode with exact 1-based Ln/Col", () => {
  // Bare & and unterminated sequences
  const bare = decodeHtmlEntities(
    "Tom & Jerry | R&D | https://a.com?x=1&y=2 | &amp",
  );
  assert.equal(bare.ok, true);
  assert.equal(bare.output, "Tom & Jerry | R&D | https://a.com?x=1&y=2 | &amp");
  assert.equal(bare.warnings.length, 0);

  // Unknown named entity: preserve (default) with exact 1-based position across CRLF + Emoji
  const withUnknown = "第一行\r\n🚀 &notarealentity; &amp;";
  const preserved = decodeHtmlEntities(withUnknown, {
    unknownNamedEntity: "preserve",
  });
  assert.equal(preserved.ok, true);
  assert.equal(preserved.output, "第一行\r\n🚀 &notarealentity; &");
  assert.equal(preserved.stats.unknownNamedCount, 1);
  assert.deepEqual(preserved.warnings, [
    {
      code: "UNKNOWN_NAMED_ENTITY_PRESERVED",
      position: { line: 2, column: 3 },
    },
    {
      code: "CONTROL_CHARS_PRESENT",
    },
  ]);

  // Unknown named entity: strict mode blocks and reports 1-based Ln/Col
  const strict = decodeHtmlEntities(withUnknown, {
    unknownNamedEntity: "strict",
  });
  assert.equal(strict.ok, false);
  assert.equal(strict.error.code, "UNKNOWN_NAMED_ENTITY");
  assert.deepEqual(strict.error.position, { line: 2, column: 3 });
});

test("fatal numeric entity errors are blocked with exact 1-based Ln/Col under CJK/Emoji + CRLF", () => {
  const cases = [
    { input: "&#;", code: "EMPTY_NUMERIC_ENTITY", pos: { line: 1, column: 1 } },
    {
      input: "&#x;",
      code: "EMPTY_NUMERIC_ENTITY",
      pos: { line: 1, column: 1 },
    },
    {
      input: "&#X;",
      code: "EMPTY_NUMERIC_ENTITY",
      pos: { line: 1, column: 1 },
    },
    {
      input: "&#12a;",
      code: "INVALID_NUMERIC_ENTITY",
      pos: { line: 1, column: 1 },
    },
    {
      input: "&#x1G;",
      code: "INVALID_NUMERIC_ENTITY",
      pos: { line: 1, column: 1 },
    },
    {
      input: "&#-1;",
      code: "INVALID_NUMERIC_ENTITY",
      pos: { line: 1, column: 1 },
    },
    { input: "&#0;", code: "NULL_CHAR_ENTITY", pos: { line: 1, column: 1 } },
    { input: "&#x0;", code: "NULL_CHAR_ENTITY", pos: { line: 1, column: 1 } },
    {
      input: "&#x110000;",
      code: "CODEPOINT_OUT_OF_RANGE",
      pos: { line: 1, column: 1 },
    },
    {
      input: "&#9999999;",
      code: "CODEPOINT_OUT_OF_RANGE",
      pos: { line: 1, column: 1 },
    },
    {
      input: "&#xD800;",
      code: "SURROGATE_CHAR_ENTITY",
      pos: { line: 1, column: 1 },
    },
    {
      input: "&#55296;",
      code: "SURROGATE_CHAR_ENTITY",
      pos: { line: 1, column: 1 },
    },
    {
      input: "中文\r\n🚀A&#xD800;",
      code: "SURROGATE_CHAR_ENTITY",
      pos: { line: 2, column: 3 },
    },
  ];

  for (const c of cases) {
    const res = decodeHtmlEntities(c.input);
    assert.equal(res.ok, false, `Expected failure for ${c.input}`);
    assert.equal(res.error.code, c.code, `Expected ${c.code} for ${c.input}`);
    assert.deepEqual(res.error.position, c.pos);

    // Verify shared T-02 position helper round-trips accurately
    const offset = positionToUtf16Offset(c.input, c.pos);
    assert.equal(c.input[offset], "&");
    assert.deepEqual(utf16OffsetToPosition(c.input, offset), c.pos);
    assert.equal(getCodePointSelectionEnd(c.input, offset), offset + 1);
  }
});

test("boundary guards: empty input, whitespace-only valid input, leading BOM, unpaired surrogates, A-013 size limit, and capability loss", () => {
  // Empty string rejected
  const emptyEnc = encodeHtmlEntities("");
  assert.equal(emptyEnc.ok, false);
  assert.equal(emptyEnc.error.code, "EMPTY_INPUT");

  const emptyDec = decodeHtmlEntities("");
  assert.equal(emptyDec.ok, false);
  assert.equal(emptyDec.error.code, "EMPTY_INPUT");

  // Whitespace-only input is valid (e.g. encoding spaces in "all" mode)
  const spaceEnc = encodeHtmlEntities("  ", {
    scope: "all",
    format: "decimal",
  });
  assert.equal(spaceEnc.ok, true);
  assert.equal(spaceEnc.output, "&#32;&#32;");

  // Leading UTF-8 BOM ignored with warning, output has no BOM, error position preserves col 1 = BOM
  const bomEnc = encodeHtmlEntities("\uFEFF<a>");
  assert.equal(bomEnc.ok, true);
  assert.equal(bomEnc.bomIgnored, true);
  assert.equal(bomEnc.output, "&lt;a&gt;");
  assert.deepEqual(bomEnc.warnings, [{ code: "BOM_IGNORED" }]);

  const bomErr = decodeHtmlEntities("\uFEFF&#xD800;");
  assert.equal(bomErr.ok, false);
  assert.equal(bomErr.bomIgnored, true);
  assert.equal(bomErr.error.code, "SURROGATE_CHAR_ENTITY");
  assert.deepEqual(bomErr.error.position, { line: 1, column: 2 });

  // Unpaired raw UTF-16 surrogates rejected without U+FFFD
  const loneHigh = encodeHtmlEntities("ok\n\uD83D");
  assert.equal(loneHigh.ok, false);
  assert.equal(loneHigh.error.code, "INVALID_RAW_SURROGATE");
  assert.deepEqual(loneHigh.error.position, { line: 2, column: 1 });

  const loneLow = decodeHtmlEntities("\uDE00");
  assert.equal(loneLow.ok, false);
  assert.equal(loneLow.error.code, "INVALID_RAW_SURROGATE");
  assert.deepEqual(loneLow.error.position, { line: 1, column: 1 });

  // A-013 input byte limit (custom small cap to test fast & exact paths without leaking raw secret)
  assert.equal(MAX_HTML_ENTITY_INPUT_BYTES, 5 * 1024 * 1024);
  assert.equal(HTML_ENTITY_LIMITS.maxInputBytes, MAX_HTML_ENTITY_INPUT_BYTES);
  const secret = "TOP_SECRET_TOKEN_12345";
  const tooLarge = encodeHtmlEntities(secret, undefined, { maxInputBytes: 8 });
  assert.equal(tooLarge.ok, false);
  assert.equal(tooLarge.error.code, "INPUT_TOO_LARGE");
  assert.equal(JSON.stringify(tooLarge).includes("TOP_SECRET"), false);

  // Capability loss fails closed
  assert.equal(areHtmlEntityCapabilitiesAvailable(), true);
  assert.equal(
    checkHtmlEntityCapabilities({ entityTableLoaded: false }).entityTableLoaded,
    false,
  );
  const capFail = decodeHtmlEntities("&amp;", undefined, {
    capabilities: { entityTableLoaded: false },
  });
  assert.equal(capFail.ok, false);
  assert.equal(capFail.error.code, "CAPABILITY_UNAVAILABLE");

  // Candidate whitelist metadata exposed
  assert.equal(HTML_ENTITY_CANDIDATE_WHITELIST.defaultScope, "special");
  assert.equal(HTML_ENTITY_CANDIDATE_WHITELIST.defaultFormat, "named");
  assert.equal(HTML_ENTITY_CANDIDATE_WHITELIST.windows1252C1Remap, false);
});

test("XSS payloads stay pure text and monotonic taskId controller drops stale tasks", () => {
  const xssRaw = `<img src="https://example.com/pixel.png" onerror="alert(1)">`;
  const encXss = encodeHtmlEntities(xssRaw);
  assert.equal(encXss.ok, true);
  assert.equal(
    encXss.output,
    "&lt;img src=&quot;https://example.com/pixel.png&quot; onerror=&quot;alert(1)&quot;&gt;",
  );

  const decXss = decodeHtmlEntities(
    "&lt;script src=&quot;https://example.com/x.js&quot;&gt;&lt;/script&gt;",
  );
  assert.equal(decXss.ok, true);
  assert.equal(
    decXss.output,
    `<script src="https://example.com/x.js"></script>`,
  );

  // Race protection via HtmlEntityTaskController
  const queue = [];
  const controller = new HtmlEntityTaskController((fn) => {
    queue.push(fn);
    return () => {};
  });
  const results = [];
  controller.submitSync(() => "stale", {
    onComplete: (_id, value) => results.push(value),
  });
  controller.submitSync(() => "fresh", {
    onComplete: (_id, value) => results.push(value),
  });
  for (const run of queue) run();
  assert.deepEqual(results, ["fresh"]);
});

test("static security & privacy audit: zero DOM parsing, zero eval, zero persistence, zero network, zero console.log", () => {
  const files = [
    "src/utils/htmlEntity/types.ts",
    "src/utils/htmlEntity/capabilities.ts",
    "src/utils/htmlEntity/engine.ts",
    "src/utils/htmlEntity/index.ts",
    "src/features/html-entity/taskController.ts",
    "src/features/html-entity/samples.ts",
    "src/features/html-entity/i18n.ts",
    "src/features/html-entity/HtmlEntityPage.tsx",
  ];

  const forbidden = [
    /\binnerHTML\b/,
    /\bouterHTML\b/,
    /\bDOMParser\b/,
    /\bdocument\.write\b/,
    /\bdangerouslySetInnerHTML\b/,
    /\beval\s*\(/,
    /\bnew\s+Function\b/,
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
    /\bindexedDB\b/i,
    /\bfetch\s*\(/,
    /\bXMLHttpRequest\b/,
    /\bnavigator\.sendBeacon\b/,
    /\bconsole\.log\b/,
  ];

  const stripComments = (code) =>
    code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

  // Note: HtmlEntityPage.tsx uses document.createElement("a") strictly for Blob download;
  // engine files must NEVER touch document at all.
  const engineFiles = files.filter((f) =>
    f.startsWith("src/utils/htmlEntity/"),
  );
  for (const relPath of engineFiles) {
    const src = stripComments(readFileSync(resolve(relPath), "utf8"));
    assert.equal(
      /\bdocument\b/.test(src),
      false,
      `${relPath} must not reference document`,
    );
  }

  for (const relPath of files) {
    const src = stripComments(readFileSync(resolve(relPath), "utf8"));
    for (const pattern of forbidden) {
      assert.equal(
        pattern.test(src),
        false,
        `${relPath} must not match forbidden pattern ${pattern}`,
      );
    }
  }
});
