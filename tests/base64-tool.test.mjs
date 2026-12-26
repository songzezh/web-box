/**
 * @file Unit & security regression tests for T-03 Base64 Tool (FEAT-T-03).
 * Covers RFC 4648 vectors, UTF-8/Emoji fidelity, Base64URL + no-padding,
 * 76-char MIME wrap, Data URI & binary fallback, strict validation errors,
 * A-013 limits, capability checks, chunked large-buffer safety, taskId race protection,
 * and zero-persistence / no-btoa / no-console-log static guarantees.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  BASE64_TOOL_LIMITS,
  areBase64CapabilitiesAvailable,
  checkBase64Capabilities,
  decodeBase64ToBytes,
  decodeBase64ToText,
  encodeBytesToBase64,
  encodeFileBytesToBase64,
  encodeTextToBase64,
  extractDataUri,
  inferExtensionFromMime,
} from "../src/utils/base64Tool/index.ts";
import { Base64TaskController } from "../src/features/base64/taskController.ts";

test("RFC 4648 standard vectors encode and decode accurately", () => {
  const vectors = [
    ["f", "Zg=="],
    ["fo", "Zm8="],
    ["foo", "Zm9v"],
    ["foob", "Zm9vYg=="],
    ["fooba", "Zm9vYmE="],
    ["foobar", "Zm9vYmFy"],
  ];

  for (const [plain, expected] of vectors) {
    const enc = encodeTextToBase64(plain);
    assert.equal(enc.ok, true);
    assert.equal(enc.output, expected);

    const dec = decodeBase64ToText(expected);
    assert.equal(dec.ok, true);
    assert.equal(dec.output, plain);
  }
});

test("UTF-8 multilingual text, Emoji, and surrogate pairs round-trip with 100% fidelity", () => {
  const sample = "你好 🚀 Base64 — 日本語テスト 𝄞 👨‍👩‍👧‍👦";
  const enc = encodeTextToBase64(sample);
  assert.equal(enc.ok, true);

  const dec = decodeBase64ToText(enc.output);
  assert.equal(dec.ok, true);
  assert.equal(dec.output, sample);
});

test("Base64URL variant and omitPadding toggle produce -, _ without = and round-trip cleanly", () => {
  // Raw bytes [0xfb, 0xff, 0xfe, 0x01] -> Standard "+//+" + "AQ=="
  const bytes = new Uint8Array([0xfb, 0xff, 0xfe, 0x01]);
  const std = encodeBytesToBase64(bytes, "standard", false);
  assert.equal(std, "+//+AQ==");

  const urlNoPad = encodeBytesToBase64(bytes, "url", true);
  assert.equal(urlNoPad, "-__-AQ");
  assert.ok(!urlNoPad.includes("+"));
  assert.ok(!urlNoPad.includes("/"));
  assert.ok(!urlNoPad.includes("="));

  // Round-trip via decodeBase64ToBytes in URL-Safe mode
  const decoded = decodeBase64ToBytes(urlNoPad, {
    variant: "url",
    allowUnpadded: true,
  });
  assert.equal(decoded.ok, true);
  assert.deepEqual(Array.from(decoded.bytes), [0xfb, 0xff, 0xfe, 0x01]);

  // Text with '?' and '>' triggers '+'/'/'/'=' in standard Base64
  const text = "subjects?_d=1>>>";
  const encUrl = encodeTextToBase64(text, {
    variant: "url",
    omitPadding: true,
  });
  assert.equal(encUrl.ok, true);
  assert.ok(!encUrl.output.includes("="));

  const decUrl = decodeBase64ToText(encUrl.output, {
    variant: "url",
    allowUnpadded: true,
  });
  assert.equal(decUrl.ok, true);
  assert.equal(decUrl.output, text);
});

test("76-character MIME line wrap encoding and whitespace-tolerant decoding", () => {
  const longText = "Hello Base64 MIME Line Wrap! ".repeat(10);
  const enc = encodeTextToBase64(longText, { mimeLineWrap: true });
  assert.equal(enc.ok, true);
  const lines = enc.output.split("\n");
  assert.ok(lines.length > 1);
  for (let i = 0; i < lines.length - 1; i += 1) {
    assert.equal(lines[i].length, 76);
  }

  // Decoding ignores spaces, tabs, CR, LF
  const withWhitespace = `  \t${enc.output.replaceAll("\n", "\r\n  ")}\n`;
  const dec = decodeBase64ToText(withWhitespace);
  assert.equal(dec.ok, true);
  assert.equal(dec.output, longText);
});

test("strict validation rejects empty, illegal chars, invalid length, bad padding, mixed alphabet, and non-canonical bits", () => {
  // Empty input
  const emptyEnc = encodeTextToBase64("");
  assert.equal(emptyEnc.ok, false);
  assert.equal(emptyEnc.error.code, "EMPTY_INPUT");

  const emptyDec = decodeBase64ToText("   \r\n\t  ");
  assert.equal(emptyDec.ok, false);
  assert.equal(emptyDec.error.code, "EMPTY_INPUT");

  // Illegal characters
  const badChars = decodeBase64ToText("@@@");
  assert.equal(badChars.ok, false);
  assert.equal(badChars.error.code, "INVALID_CHARACTER");
  assert.equal(badChars.error.position, 1);

  // Invalid length (mod 4 === 1)
  const badLen = decodeBase64ToText("abcde");
  assert.equal(badLen.ok, false);
  assert.equal(badLen.error.code, "INVALID_LENGTH");

  // Missing padding when Standard requires padding
  const missingPad = decodeBase64ToText("Zg", {
    variant: "standard",
    allowUnpadded: false,
  });
  assert.equal(missingPad.ok, false);
  assert.equal(missingPad.error.code, "INVALID_PADDING");

  // Padding in middle
  const midPad = decodeBase64ToText("Zg=A");
  assert.equal(midPad.ok, false);
  assert.equal(midPad.error.code, "INVALID_PADDING");

  // Mixed alphabet
  const mixedInStd = decodeBase64ToText("-__-", { variant: "standard" });
  assert.equal(mixedInStd.ok, false);
  assert.equal(mixedInStd.error.code, "MIXED_ALPHABET");

  const mixedInUrl = decodeBase64ToText("+//+", { variant: "url" });
  assert.equal(mixedInUrl.ok, false);
  assert.equal(mixedInUrl.error.code, "MIXED_ALPHABET");

  // Non-canonical trailing padding bits (RFC 4648 section 3.5: Zh== has non-zero unused bits)
  const nonCanonical = decodeBase64ToText("Zh==");
  assert.equal(nonCanonical.ok, false);
  assert.equal(nonCanonical.error.code, "NON_CANONICAL_PADDING_BITS");

  // Unpaired UTF-16 surrogate rejected before encoding
  const badSurrogate = encodeTextToBase64("ok\uD83Dbad");
  assert.equal(badSurrogate.ok, false);
  assert.equal(badSurrogate.error.code, "INVALID_RAW_SURROGATE");
  assert.equal(badSurrogate.error.position, 3);
});

test("leading UTF-8 BOM is preserved as U+FEFF during text decoding", () => {
  // EF BB BF + "hi" (68 69)
  const bomBytes = new Uint8Array([0xef, 0xbb, 0xbf, 0x68, 0x69]);
  const b64 = encodeBytesToBase64(bomBytes);
  const dec = decodeBase64ToText(b64);
  assert.equal(dec.ok, true);
  assert.equal(dec.hasLeadingBom, true);
  assert.equal(dec.output.charCodeAt(0), 0xfeff);
  assert.equal(dec.output, "\uFEFFhi");
});

test("Data URI detection, file encoding, and non-UTF-8 binary fallback work safely", () => {
  // Minimal 1x1 PNG binary signature + invalid UTF-8 bytes (0x89, 0x50, 0x4E, 0x47, 0xFF, 0xFE)
  const pngBytes = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0xff, 0xfe,
  ]);
  const fileEnc = encodeFileBytesToBase64(pngBytes, {
    asDataUri: true,
    mimeType: "image/png",
  });
  assert.equal(fileEnc.ok, true);
  assert.ok(fileEnc.output.startsWith("data:image/png;base64,"));

  const extracted = extractDataUri(fileEnc.output);
  assert.equal(extracted.dataUri?.mimeType, "image/png");
  assert.equal(extracted.dataUri?.extension, ".png");
  assert.equal(inferExtensionFromMime("application/x-unknown-custom"), ".bin");

  // Text decode recognizes non-UTF-8 binary and exposes binaryBytes without garbled text
  const textDec = decodeBase64ToText(fileEnc.output);
  assert.equal(textDec.ok, false);
  assert.equal(textDec.error.code, "INVALID_UTF8_BINARY");
  assert.ok(textDec.error.binaryBytes);
  assert.deepEqual(Array.from(textDec.error.binaryBytes), Array.from(pngBytes));
  assert.equal(textDec.error.dataUri?.extension, ".png");

  // Direct byte decode succeeds cleanly
  const bytesDec = decodeBase64ToBytes(fileEnc.output);
  assert.equal(bytesDec.ok, true);
  assert.deepEqual(Array.from(bytesDec.bytes), Array.from(pngBytes));
});

test("A-013 size limits and capability checks fail safely without leaking input", () => {
  const overText = encodeTextToBase64("secret-payload-12345", { maxBytes: 8 });
  assert.equal(overText.ok, false);
  assert.equal(overText.error.code, "INPUT_TOO_LARGE");
  assert.equal(overText.error.maxBytes, 8);
  assert.ok(!JSON.stringify(overText).includes("secret-payload"));

  const overFile = encodeFileBytesToBase64(new Uint8Array(16), {
    maxFileBytes: 10,
  });
  assert.equal(overFile.ok, false);
  assert.equal(overFile.error.code, "FILE_TOO_LARGE");
  assert.equal(overFile.error.maxBytes, 10);

  assert.equal(BASE64_TOOL_LIMITS.maxTextBytes, 5 * 1024 * 1024);
  assert.equal(BASE64_TOOL_LIMITS.maxFileBytes, 10 * 1024 * 1024);

  const missingCaps = checkBase64Capabilities({
    TextEncoder: undefined,
    TextDecoder: globalThis.TextDecoder,
    Uint8Array: globalThis.Uint8Array,
  });
  assert.equal(areBase64CapabilitiesAvailable(missingCaps), false);

  const capErr = encodeTextToBase64("hello", {}, missingCaps);
  assert.equal(capErr.ok, false);
  assert.equal(capErr.error.code, "CAPABILITY_UNAVAILABLE");
});

test("chunked encoding handles large buffers (150 KiB) without call-stack overflow", () => {
  const large = new Uint8Array(150 * 1024);
  for (let i = 0; i < large.length; i += 1) {
    large[i] = i & 0xff;
  }
  const encoded = encodeBytesToBase64(large);
  const decoded = decodeBase64ToBytes(encoded);
  assert.equal(decoded.ok, true);
  assert.equal(decoded.bytes.length, large.length);
  assert.equal(decoded.bytes[0], 0);
  assert.equal(decoded.bytes[large.length - 1], (large.length - 1) & 0xff);
});

test("Base64TaskController discards stale in-flight task results", () => {
  const queued = [];
  const controller = new Base64TaskController((fn) => {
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

  // Execute all queued callbacks even if a buggy scheduler ignores cancel
  for (const item of queued) {
    item.fn();
  }

  assert.equal(completed.length, 1);
  assert.equal(completed[0].res, "latest");
});

test("T-03 source files enforce no bare btoa/atob, no console.log, and zero browser persistence", () => {
  const files = [
    "src/utils/base64Tool/types.ts",
    "src/utils/base64Tool/mime.ts",
    "src/utils/base64Tool/engine.ts",
    "src/utils/base64Tool/index.ts",
    "src/features/base64/taskController.ts",
    "src/features/base64/i18n.ts",
    "src/features/base64/Base64Page.tsx",
  ];

  for (const relPath of files) {
    const raw = readFileSync(resolve(process.cwd(), relPath), "utf8");
    const content = raw
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/[^\n]*/g, "");
    assert.ok(!/\bbtoa\s*\(/.test(content), `${relPath} must not call btoa()`);
    assert.ok(!/\batob\s*\(/.test(content), `${relPath} must not call atob()`);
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
  }
});
