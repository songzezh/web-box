/**
 * @file Unit, boundary, exception, and security regression tests for T-54 User-Agent Parser (FEAT-T-54).
 * Covers UT-T-54-N, UT-T-54-B, UT-T-54-E, and UT-T-54-S from SDD-T54.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  UA_LIMITS,
  UA_PRESETS,
  UA_RULES_VERSION,
  buildUaExportMeta,
  execute54,
  formatUaSummary,
  parseUserAgent,
  parseUserAgentBatch,
  serializeUaBatchCsv,
  tokenizeUserAgent,
  validate54Input,
} from "../src/utils/userAgent/index.ts";

test("UT-T-54-N: Desktop, mobile, in-app, bot, and CLI User-Agent parsing vectors", () => {
  // Chrome on Windows (Reduced UA)
  const chromeWin = parseUserAgent(
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  );
  assert.equal(chromeWin.ok, true);
  assert.equal(chromeWin.result.browser.name, "Chrome");
  assert.equal(chromeWin.result.browser.version, "131.0.0.0");
  assert.equal(chromeWin.result.browser.major, "131");
  assert.equal(chromeWin.result.engine.name, "Blink");
  assert.equal(chromeWin.result.os.name, "Windows");
  assert.equal(chromeWin.result.os.version, "10 / 11");
  assert.equal(chromeWin.result.device.type, "desktop");
  assert.equal(chromeWin.result.cpu.architecture, "amd64");
  assert.equal(chromeWin.result.bot.isBot, false);
  assert.equal(chromeWin.result.clientHints.isFrozenUa, true);
  assert.equal(chromeWin.result.rulesVersion, UA_RULES_VERSION);
  assert.ok(chromeWin.result.warnings.includes("INFERRED_NOT_FACT"));
  assert.ok(chromeWin.result.warnings.includes("UA_REDUCTION_FROZEN"));
  assert.ok(chromeWin.result.warnings.includes("WINDOWS_10_11_AMBIGUOUS"));

  // Safari on iPhone iOS
  const iosSafari = parseUserAgent(
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  );
  assert.equal(iosSafari.ok, true);
  assert.equal(iosSafari.result.browser.name, "Safari");
  assert.equal(iosSafari.result.browser.version, "18.1");
  assert.equal(iosSafari.result.engine.name, "WebKit");
  assert.equal(iosSafari.result.os.name, "iOS");
  assert.equal(iosSafari.result.os.version, "18.1");
  assert.equal(iosSafari.result.device.type, "mobile");
  assert.equal(iosSafari.result.device.vendor, "Apple");
  assert.equal(iosSafari.result.device.model, "iPhone");
  assert.equal(iosSafari.result.cpu.architecture, "arm64");

  // WeChat In-App WebView on Android Pixel
  const wechat = parseUserAgent(
    "Mozilla/5.0 (Linux; Android 14; Pixel 8 Pro Build/AP2A.240805.005; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.6478.188 Mobile Safari/537.36 MicroMessenger/8.0.50.2701",
  );
  assert.equal(wechat.ok, true);
  assert.equal(wechat.result.browser.name, "WeChat");
  assert.equal(wechat.result.browser.category, "in-app");
  assert.equal(wechat.result.os.name, "Android");
  assert.equal(wechat.result.os.version, "14");
  assert.equal(wechat.result.device.vendor, "Google");
  assert.equal(wechat.result.device.model, "Pixel 8 Pro");

  // Microsoft Edge (must not be misclassified as Chrome)
  const edge = parseUserAgent(
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
  );
  assert.equal(edge.ok, true);
  assert.equal(edge.result.browser.name, "Microsoft Edge");
  assert.equal(edge.result.engine.name, "Blink");

  // Firefox on Ubuntu Linux
  const firefox = parseUserAgent(
    "Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
  );
  assert.equal(firefox.ok, true);
  assert.equal(firefox.result.browser.name, "Firefox");
  assert.equal(firefox.result.browser.version, "133.0");
  assert.equal(firefox.result.engine.name, "Gecko");
  assert.equal(firefox.result.os.name, "Ubuntu Linux");
  assert.equal(firefox.result.cpu.architecture, "amd64");

  // Googlebot crawler
  const googlebot = parseUserAgent(
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  );
  assert.equal(googlebot.ok, true);
  assert.equal(googlebot.result.bot.isBot, true);
  assert.equal(googlebot.result.bot.name, "Googlebot");
  assert.equal(googlebot.result.device.type, "bot");
  assert.ok(googlebot.result.warnings.includes("BOT_OR_AUTOMATION_DETECTED"));

  // curl CLI
  const curl = parseUserAgent("curl/8.9.1");
  assert.equal(curl.ok, true);
  assert.equal(curl.result.bot.isBot, true);
  assert.equal(curl.result.browser.name, "curl");
  assert.equal(curl.result.browser.version, "8.9.1");
  assert.equal(curl.result.browser.category, "cli");
  assert.equal(curl.result.device.type, "cli");
  assert.ok(curl.result.warnings.includes("CLI_OR_LIBRARY_CLIENT"));

  // Deterministic repeatability (SRS-07 candidate test)
  const repeat = parseUserAgent(chromeWin.result.raw);
  assert.equal(repeat.ok, true);
  assert.deepEqual(repeat.result, chromeWin.result);
});

test("UT-T-54-B: Empty input, unrecognized UA, Unicode boundaries, and size limits", () => {
  // Empty and whitespace-only UA must never fabricate a browser version
  for (const empty of ["", "   ", "\n\t  "]) {
    const res = parseUserAgent(empty);
    assert.equal(res.ok, false);
    assert.equal(res.error.code, "EMPTY_INPUT");
    assert.equal(res.error.contractCode, "ERR-001");
  }

  // Unrecognized non-empty UA marks all dimensions unknown with none confidence
  const unknown = parseUserAgent("CustomInternalAgent/1.0");
  assert.equal(unknown.ok, true);
  assert.equal(unknown.result.browser.name, "unknown");
  assert.equal(unknown.result.browser.version, "unknown");
  assert.equal(unknown.result.os.name, "unknown");
  assert.equal(unknown.result.device.type, "unknown");
  assert.equal(unknown.result.confidence.level, "none");
  assert.ok(unknown.result.warnings.includes("UNRECOGNIZED_UA_FORMAT"));
  assert.ok(unknown.result.warnings.includes("INFERRED_NOT_FACT"));

  // Unpaired UTF-16 surrogate rejected
  const badSurrogate = parseUserAgent("Mozilla/5.0 \uD800 broken");
  assert.equal(badSurrogate.ok, false);
  assert.equal(badSurrogate.error.code, "INVALID_UNICODE");
  assert.equal(badSurrogate.error.contractCode, "ERR-002");

  // Exact byte limit passes, limit + 1 rejected with ERR-007
  const atLimit = "a".repeat(UA_LIMITS.MAX_SINGLE_INPUT_BYTES);
  assert.equal(parseUserAgent(atLimit).ok, true);

  const overLimit = "a".repeat(UA_LIMITS.MAX_SINGLE_INPUT_BYTES + 1);
  const overRes = parseUserAgent(overLimit);
  assert.equal(overRes.ok, false);
  assert.equal(overRes.error.code, "INPUT_TOO_LARGE");
  assert.equal(overRes.error.contractCode, "ERR-007");
});

test("UT-T-54-E: Strict DTO-T-54-IN schema validation and AbortSignal cancellation", async () => {
  // Non-object / array rejected
  assert.equal(validate54Input(null).ok, false);
  assert.equal(validate54Input(["ua"]).ok, false);

  // Unknown option field rejected per SDD-T54
  const unknownOpt = validate54Input({ source: "curl/8.9.1", extraFlag: true });
  assert.equal(unknownOpt.ok, false);
  assert.equal(unknownOpt.error.code, "UNKNOWN_OPTION");
  assert.equal(unknownOpt.error.contractCode, "ERR-002");

  // Non-string source rejected
  const badType = validate54Input({ source: 12345 });
  assert.equal(badType.ok, false);
  assert.equal(badType.error.code, "INVALID_TYPE");
  assert.equal(badType.error.contractCode, "ERR-001");

  // Pre-aborted signal returns ERR-010
  const controller = new AbortController();
  controller.abort();
  const cancelled = await execute54(
    { source: "curl/8.9.1" },
    { signal: controller.signal },
  );
  assert.equal(cancelled.ok, false);
  assert.equal(cancelled.error.code, "CANCELLED");
  assert.equal(cancelled.error.contractCode, "ERR-010");

  // Valid async execute54 succeeds
  const okAsync = await execute54({ source: "curl/8.9.1" });
  assert.equal(okAsync.ok, true);
  assert.equal(okAsync.result.browser.name, "curl");
});

test("RFC 9110 tokenizer, batch parsing, summary formatter, and CSV/JSON export helpers", () => {
  const { tokens, truncated } = tokenizeUserAgent(
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15",
  );
  assert.equal(truncated, false);
  assert.equal(tokens.length, 4);
  assert.equal(tokens[0].product, "Mozilla");
  assert.equal(tokens[0].version, "5.0");
  assert.equal(tokens[0].comment, "Macintosh; Intel Mac OS X 10_15_7");
  assert.equal(tokens[3].product, "Safari");
  assert.equal(tokens[3].version, "605.1.15");

  // Batch parse all curated presets
  const batchText = UA_PRESETS.map((p) => p.ua).join("\n");
  const batch = parseUserAgentBatch(batchText);
  assert.equal(batch.ok, true);
  assert.equal(batch.result.summary.totalLines, UA_PRESETS.length);
  assert.equal(batch.result.summary.parsedCount, UA_PRESETS.length);
  assert.equal(batch.result.summary.errorCount, 0);
  assert.ok(batch.result.summary.botCount >= 3);

  const csv = serializeUaBatchCsv(batch.result);
  const csvLines = csv.split("\n");
  assert.equal(csvLines.length, UA_PRESETS.length + 1);
  assert.ok(csvLines[0].startsWith("Line,Browser,BrowserVersion"));

  // Batch line limit rejection
  const tooManyLines = Array.from(
    { length: UA_LIMITS.MAX_BATCH_LINES + 1 },
    () => "curl/8.9.1",
  ).join("\n");
  const batchOver = parseUserAgentBatch(tooManyLines);
  assert.equal(batchOver.ok, false);
  assert.equal(batchOver.error.code, "BATCH_LINE_LIMIT");

  // Summary & export metadata
  const single = parseUserAgent(UA_PRESETS[0].ua);
  assert.equal(single.ok, true);
  const summary = formatUaSummary(single.result);
  assert.ok(summary.includes("Rules Version:"));
  assert.ok(summary.includes("Inferred heuristic"));
  assert.equal(buildUaExportMeta("json").filename, "user-agent-report.json");
  assert.equal(buildUaExportMeta("csv").filename, "user-agent-report.csv");
});

test("UT-T-54-S: Static security audit — zero eval, DOM injection, console.log, storage, or network calls", () => {
  const files = [
    "src/utils/userAgent/types.ts",
    "src/utils/userAgent/rules.ts",
    "src/utils/userAgent/engine.ts",
    "src/utils/userAgent/index.ts",
    "src/features/user-agent-parser/i18n.ts",
    "src/features/user-agent-parser/UserAgentParserPage.tsx",
  ];

  const forbidden = [
    /\beval\s*\(/,
    /\bnew\s+Function\s*\(/,
    /dangerouslySetInnerHTML/,
    /\bconsole\.log\s*\(/,
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
    /\bindexedDB\b/,
    /\bfetch\s*\(/,
    /\bXMLHttpRequest\b/,
  ];

  for (const relPath of files) {
    const content = readFileSync(resolve(process.cwd(), relPath), "utf8");
    for (const pattern of forbidden) {
      assert.equal(
        pattern.test(content),
        false,
        `Forbidden pattern ${pattern} found in ${relPath}`,
      );
    }
  }

  // Malicious script payload in UA string must not cause errors or echo in error objects
  const xssRes = parseUserAgent('<script>alert("xss")</script>');
  assert.equal(xssRes.ok, true);
  assert.equal(xssRes.result.browser.name, "unknown");
  assert.equal(xssRes.result.confidence.level, "none");
});
