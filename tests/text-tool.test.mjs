/**
 * @file Unit & security regression tests for T-01 Text Statistics & Case Converter (FEAT-T-01).
 * Covers Unicode code points & grapheme clusters (🚀, 👨‍👩‍👧‍👦), UTF-8 byte counts,
 * CJK & English word totals, mixed CRLF/LF/CR physical lines & paragraphs,
 * all 5 basic case modes & 5 developer naming styles (including XMLHttpRequest, user_id,
 * hello-world, multi-line & CJK-mixed inputs), A-013 limits, unpaired surrogates,
 * capability checks, taskId race protection, and zero-persistence / no-console-log /
 * no-network guarantees.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  DEFAULT_TEXT_CASE_MODE,
  MAX_TEXT_INPUT_BYTES,
  TEXT_CASE_MODES,
  TEXT_TOOL_LIMITS,
  areTextToolCapabilitiesAvailable,
  checkTextToolCapabilities,
  computeTextStats,
  convertTextCase,
  tokenizeIdentifierLine,
} from "../src/utils/textTool/index.ts";
import { TextTaskController } from "../src/features/text-statistics/taskController.ts";

test("computeTextStats handles empty, whitespace-only, and SRS baseline 'abc'", () => {
  const empty = computeTextStats("");
  assert.equal(empty.ok, true);
  assert.deepEqual(empty.stats, {
    charsWithSpaces: 0,
    charsWithoutSpaces: 0,
    graphemes: 0,
    utf8Bytes: 0,
    cjkChars: 0,
    englishWords: 0,
    totalWords: 0,
    totalLines: 0,
    nonEmptyLines: 0,
    paragraphs: 0,
    readingTimeSeconds: 0,
  });

  const spaces = computeTextStats("   \t\n  ");
  assert.equal(spaces.ok, true);
  assert.equal(spaces.stats.charsWithSpaces, 7);
  assert.equal(spaces.stats.charsWithoutSpaces, 0);
  assert.equal(spaces.stats.totalWords, 0);
  assert.equal(spaces.stats.totalLines, 2);
  assert.equal(spaces.stats.nonEmptyLines, 0);
  assert.equal(spaces.stats.paragraphs, 0);

  // SRS-02 candidate test: "abc" -> 3 chars, 1 word, 1 line, 3 UTF-8 bytes
  const abc = computeTextStats("abc");
  assert.equal(abc.ok, true);
  assert.equal(abc.stats.charsWithSpaces, 3);
  assert.equal(abc.stats.totalWords, 1);
  assert.equal(abc.stats.totalLines, 1);
  assert.equal(abc.stats.utf8Bytes, 3);
});

test("computeTextStats accurately counts CJK/English mixed text, Emoji surrogate pairs, and UTF-8 bytes", () => {
  // Single rocket emoji 🚀: 1 code point, 1 grapheme, 4 UTF-8 bytes (NOT 2 UTF-16 units)
  const rocket = computeTextStats("🚀");
  assert.equal(rocket.ok, true);
  assert.equal(rocket.stats.charsWithSpaces, 1);
  assert.equal(rocket.stats.charsWithoutSpaces, 1);
  assert.equal(rocket.stats.graphemes, 1);
  assert.equal(rocket.stats.utf8Bytes, 4);

  // ZWJ family emoji 👨‍👩‍👧‍👦: 7 Unicode code points, 1 visual grapheme cluster, 25 UTF-8 bytes
  const family = computeTextStats("👨‍👩‍👧‍👦");
  assert.equal(family.ok, true);
  assert.equal(family.stats.charsWithSpaces, 7);
  assert.equal(family.stats.graphemes, 1);
  assert.equal(family.stats.utf8Bytes, 25);

  // Mixed Chinese + English + numbers + Emoji
  const mixed = computeTextStats("你好 Hello 世界 2026 🚀");
  assert.equal(mixed.ok, true);
  // Code points: 你(1)好(2) (3)H(4)e(5)l(6)l(7)o(8) (9)世(10)界(11) (12)2(13)0(14)2(15)6(16) (17)🚀(18)
  assert.equal(mixed.stats.charsWithSpaces, 18);
  assert.equal(mixed.stats.charsWithoutSpaces, 14);
  assert.equal(mixed.stats.cjkChars, 4);
  assert.equal(mixed.stats.englishWords, 2); // "Hello", "2026"
  assert.equal(mixed.stats.totalWords, 6);
  // UTF-8 bytes: 4*3 (CJK) + 4*1 (spaces) + 5 (Hello) + 4 (2026) + 4 (🚀) = 29
  assert.equal(mixed.stats.utf8Bytes, 29);
  assert.equal(mixed.stats.totalLines, 1);
  assert.equal(mixed.stats.nonEmptyLines, 1);
  assert.equal(mixed.stats.paragraphs, 1);
  assert.ok(mixed.stats.readingTimeSeconds >= 1);
});

test("computeTextStats normalizes mixed CRLF/LF/CR lines and counts paragraphs accurately", () => {
  // Trailing newline does not add an extra line (SRS-02 rule)
  assert.equal(computeTextStats("a").stats.totalLines, 1);
  assert.equal(computeTextStats("a\n").stats.totalLines, 1);
  assert.equal(computeTextStats("a\r\n").stats.totalLines, 1);
  assert.equal(computeTextStats("\n\n").stats.totalLines, 2);

  // Mixed CRLF, LF, CR with blank lines separating paragraphs
  const multi = computeTextStats("Line 1\r\nLine 2\r\rLine 3\n\nLine 4\r\n");
  assert.equal(multi.ok, true);
  assert.equal(multi.stats.totalLines, 6);
  assert.equal(multi.stats.nonEmptyLines, 4);
  assert.equal(multi.stats.paragraphs, 3);
});

test("convertTextCase handles all 5 basic case modes while preserving non-letter characters", () => {
  assert.equal(DEFAULT_TEXT_CASE_MODE, "upper");
  assert.equal(TEXT_CASE_MODES.length, 10);

  // UPPERCASE (including Unicode ß -> SS, preserving CJK/digits/punctuation)
  const upper = convertTextCase("hello 世界 123 ß!", "upper");
  assert.equal(upper.ok, true);
  assert.equal(upper.output, "HELLO 世界 123 SS!");

  // lowercase
  const lower = convertTextCase("HELLO 世界 123!", "lower");
  assert.equal(lower.ok, true);
  assert.equal(lower.output, "hello 世界 123!");

  // Title Case
  const title = convertTextCase("hello WORLD! don't stop 你好 123abc", "title");
  assert.equal(title.ok, true);
  assert.equal(title.output, "Hello World! Don't Stop 你好 123Abc");

  // Sentence case (respects ., !, ?, 。, ！, ？ and line breaks)
  const sentence = convertTextCase(
    "hello WORLD. how ARE you?\nthis IS line two! 你好 world.",
    "sentence",
  );
  assert.equal(sentence.ok, true);
  assert.equal(
    sentence.output,
    "Hello world. How are you?\nThis is line two! 你好 World.",
  );

  // tOGGLE cASE
  const toggle = convertTextCase("Hello World! 你好 123 🚀", "toggle");
  assert.equal(toggle.ok, true);
  assert.equal(toggle.output, "hELLO wORLD! 你好 123 🚀");
});

test("convertTextCase handles all 5 developer naming styles with acronyms, multi-line, and CJK mixed text", () => {
  assert.deepEqual(tokenizeIdentifierLine("XMLHttpRequest"), [
    "XML",
    "Http",
    "Request",
  ]);
  assert.deepEqual(tokenizeIdentifierLine("api.v2.getUserProfile"), [
    "api",
    "v2",
    "get",
    "User",
    "Profile",
  ]);

  // XMLHttpRequest
  assert.equal(convertTextCase("XMLHttpRequest", "camel").output, "xmlHttpRequest");
  assert.equal(convertTextCase("XMLHttpRequest", "pascal").output, "XmlHttpRequest");
  assert.equal(convertTextCase("XMLHttpRequest", "snake").output, "xml_http_request");
  assert.equal(
    convertTextCase("XMLHttpRequest", "screaming-snake").output,
    "XML_HTTP_REQUEST",
  );
  assert.equal(convertTextCase("XMLHttpRequest", "kebab").output, "xml-http-request");

  // user_id & hello-world
  assert.equal(convertTextCase("user_id", "camel").output, "userId");
  assert.equal(convertTextCase("user_id", "pascal").output, "UserId");
  assert.equal(convertTextCase("user_id", "kebab").output, "user-id");
  assert.equal(convertTextCase("hello-world", "camel").output, "helloWorld");
  assert.equal(convertTextCase("hello-world", "snake").output, "hello_world");
  assert.equal(
    convertTextCase("hello-world", "screaming-snake").output,
    "HELLO_WORLD",
  );

  // Multi-line preserves line breaks and indentation without collapsing into one line
  const multiLineInput = "  XMLHttpRequest\r\nuser_id\n\nhello-world";
  const multiSnake = convertTextCase(multiLineInput, "snake");
  assert.equal(multiSnake.ok, true);
  assert.equal(multiSnake.output, "  xml_http_request\r\nuser_id\n\nhello_world");

  const multiCamel = convertTextCase(multiLineInput, "camel");
  assert.equal(multiCamel.ok, true);
  assert.equal(multiCamel.output, "  xmlHttpRequest\r\nuserId\n\nhelloWorld");

  // CJK mixed text preserves Chinese content
  const cjkSnake = convertTextCase("用户 user_id 信息", "snake");
  assert.equal(cjkSnake.ok, true);
  assert.equal(cjkSnake.output, "用户_user_id_信息");

  const cjkCamel = convertTextCase("中文helloWorld", "camel");
  assert.equal(cjkCamel.ok, true);
  assert.equal(cjkCamel.output, "中文HelloWorld");
});

test("boundary validation rejects empty conversion, unpaired surrogates, invalid mode, A-013 overflow, and missing capabilities without leaking input", () => {
  // Empty input rejected on conversion (no fake success output)
  const emptyConv = convertTextCase("", "upper");
  assert.equal(emptyConv.ok, false);
  assert.equal(emptyConv.error.code, "EMPTY_INPUT");

  // Invalid mode
  const badMode = convertTextCase("abc", "invalid-mode");
  assert.equal(badMode.ok, false);
  assert.equal(badMode.error.code, "INVALID_OPTIONS");

  // Unpaired UTF-16 surrogate rejected on both stats and conversion
  const badSurrogateStats = computeTextStats("ok\uD83Dbad");
  assert.equal(badSurrogateStats.ok, false);
  assert.equal(badSurrogateStats.error.code, "INVALID_RAW_SURROGATE");
  assert.equal(badSurrogateStats.error.position, 3);

  const badSurrogateConv = convertTextCase("ok\uDC00bad", "upper");
  assert.equal(badSurrogateConv.ok, false);
  assert.equal(badSurrogateConv.error.code, "INVALID_RAW_SURROGATE");
  assert.equal(badSurrogateConv.error.position, 3);

  // A-013 size limit check (never leaks raw input)
  assert.equal(MAX_TEXT_INPUT_BYTES, 5 * 1024 * 1024);
  assert.equal(TEXT_TOOL_LIMITS.maxInputBytes, 5 * 1024 * 1024);

  const secret = "top-secret-password-value";
  const overStats = computeTextStats(secret, { maxBytes: 8 });
  assert.equal(overStats.ok, false);
  assert.equal(overStats.error.code, "INPUT_TOO_LARGE");
  assert.equal(overStats.error.maxBytes, 8);
  assert.ok(!JSON.stringify(overStats).includes("top-secret"));

  const overConv = convertTextCase(secret, "upper", { maxBytes: 8 });
  assert.equal(overConv.ok, false);
  assert.equal(overConv.error.code, "INPUT_TOO_LARGE");
  assert.ok(!JSON.stringify(overConv).includes("top-secret"));

  // Missing capability
  const missingCaps = checkTextToolCapabilities({ TextEncoder: undefined });
  assert.equal(areTextToolCapabilitiesAvailable(missingCaps), false);

  const capErr = convertTextCase("hello", "upper", {}, missingCaps);
  assert.equal(capErr.ok, false);
  assert.equal(capErr.error.code, "CAPABILITY_UNAVAILABLE");
});

test("TextTaskController discards stale task results", () => {
  const queued = [];
  const controller = new TextTaskController((fn) => {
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

test("T-01 source files enforce zero console.log, zero browser persistence, and zero network calls", () => {
  const files = [
    "src/utils/textTool/types.ts",
    "src/utils/textTool/validation.ts",
    "src/utils/textTool/stats.ts",
    "src/utils/textTool/caseConverter.ts",
    "src/utils/textTool/index.ts",
    "src/features/text-statistics/taskController.ts",
    "src/features/text-statistics/sample.ts",
    "src/features/text-statistics/i18n.ts",
    "src/features/text-statistics/TextStatisticsPage.tsx",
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
