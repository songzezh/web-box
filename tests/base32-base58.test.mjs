/**
 * @file Unit & security regression tests for T-38 Base32 / Base58 Encode & Decode (FEAT-T-38).
 *
 * Covers:
 * - RFC 4648 Standard Base32 & Base32hex official test vectors (padded, unpadded, grouped, lowercase)
 * - Crockford Base32 normalization (I/L -> 1, O -> 0, hyphen ignore) & U/= rejection
 * - Base32 strict validation: invalid lengths (mod 8 in {1,3,6}), mid-string '=', wrong pad count,
 *   RFC 4648 §3.5 non-zero trailing bits ("MF======"), exact 1-based line/column positioning
 * - Base58 Bitcoin / Ripple / Flickr & Base58Check (double SHA-256 + timingSafeEqual) vectors
 * - 100% leading 0x00 byte preservation ([0x00], [0x00,0x00,0x00], [0x00,0x00,0x01], Ripple 'r')
 * - Confusable char (0/O/I/l) diagnostics with 1-based line/column and zero secret echo
 * - UTF-8 (CJK + Emoji) vs Hex dual modes, NON_UTF8_BINARY protection (never U+FFFD)
 * - Invalid Hex, unpaired UTF-16 surrogates, empty input, leading UTF-8 BOM, A-013 limits,
 *   capability unavailability, taskId anti-race controller
 * - Static source security audit (zero persistence, zero network, zero console.log, zero eval)
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  BASE32_BASE58_CANDIDATE_WHITELIST,
  BASE32_BASE58_LIMITS,
  MAX_BASE32_INPUT_BYTES,
  MAX_BASE58_INPUT_BYTES,
  areBase32Base58CapabilitiesAvailable,
  decodeBase32Base58,
  encodeBase32Base58,
  encodeBase58Bytes,
  decodeBase58ToBytes,
} from "../src/utils/base32Base58/index.ts";
import { Base32Base58TaskController } from "../src/features/base32-base58/taskController.ts";

test("RFC 4648 Standard Base32 official vectors round-trip (padded, unpadded, grouped, lowercase)", () => {
  const vectors = [
    ["f", "MY======", "MY"],
    ["fo", "MZXQ====", "MZXQ"],
    ["foo", "MZXW6===", "MZXW6"],
    ["foob", "MZXW6YQ=", "MZXW6YQ"],
    ["fooba", "MZXW6YTB", "MZXW6YTB"],
    ["foobar", "MZXW6YTBOI======", "MZXW6YTBOI"],
  ];

  for (const [plain, padded, unpadded] of vectors) {
    const enc = encodeBase32Base58(plain, {
      algorithm: "base32",
      base32: { variant: "rfc4648", padding: true },
    });
    assert.equal(enc.ok, true);
    assert.equal(enc.output, padded);

    const dec = decodeBase32Base58(padded, {
      algorithm: "base32",
      base32: { variant: "rfc4648", strictPadding: true },
    });
    assert.equal(dec.ok, true);
    assert.equal(dec.output, plain);

    const encNoPad = encodeBase32Base58(plain, {
      algorithm: "base32",
      base32: { variant: "rfc4648", padding: false },
    });
    assert.equal(encNoPad.ok, true);
    assert.equal(encNoPad.output, unpadded);

    const decNoPad = decodeBase32Base58(unpadded, {
      algorithm: "base32",
      base32: { variant: "rfc4648", strictPadding: false },
    });
    assert.equal(decNoPad.ok, true);
    assert.equal(decNoPad.output, plain);
  }

  // Lowercase + 4-char grouping with space separator (TOTP style)
  const grouped = encodeBase32Base58("foobar", {
    algorithm: "base32",
    base32: {
      variant: "rfc4648",
      padding: false,
      outputCase: "lower",
      groupSize: 4,
      groupSeparator: "space",
    },
  });
  assert.equal(grouped.ok, true);
  assert.equal(grouped.output, "mzxw 6ytb oi");

  const decodedGrouped = decodeBase32Base58(grouped.output, {
    algorithm: "base32",
    base32: { variant: "rfc4648", ignoreWhitespace: true, ignoreCase: true },
  });
  assert.equal(decodedGrouped.ok, true);
  assert.equal(decodedGrouped.output, "foobar");
});

test("RFC 4648 Base32hex & Crockford Base32 variants", () => {
  // Base32hex official vectors
  const hexF = encodeBase32Base58("f", {
    algorithm: "base32",
    base32: { variant: "base32hex", padding: true },
  });
  assert.equal(hexF.ok, true);
  assert.equal(hexF.output, "CO======");

  const hexFoobar = encodeBase32Base58("foobar", {
    algorithm: "base32",
    base32: { variant: "base32hex", padding: true },
  });
  assert.equal(hexFoobar.ok, true);
  assert.equal(hexFoobar.output, "CPNMUOJ1E8======");

  const hexDec = decodeBase32Base58("CPNMUOJ1E8======", {
    algorithm: "base32",
    base32: { variant: "base32hex" },
  });
  assert.equal(hexDec.ok, true);
  assert.equal(hexDec.output, "foobar");

  // Crockford Base32: I/i/L/l -> 1, O/o -> 0, ignore '-', reject 'U'/'u' and '='
  const crockEnc = encodeBase32Base58("foobar", {
    algorithm: "base32",
    base32: { variant: "crockford", padding: false },
  });
  assert.equal(crockEnc.ok, true);
  assert.equal(crockEnc.output, "CSQPYRK1E8");

  // Substitute '1' with 'l' / 'I', insert hyphens, lowercase
  const crockAliased = decodeBase32Base58("csqp-yrkl-e8", {
    algorithm: "base32",
    base32: { variant: "crockford" },
  });
  assert.equal(crockAliased.ok, true);
  assert.equal(crockAliased.output, "foobar");

  // O/o -> 0 normalization
  const zeroByteCrock = encodeBase32Base58("00", {
    algorithm: "base32",
    dataFormat: "hex",
    base32: { variant: "crockford" },
  });
  assert.equal(zeroByteCrock.ok, true);
  assert.equal(zeroByteCrock.output, "00");
  const zeroDec = decodeBase32Base58("Oo", {
    algorithm: "base32",
    dataFormat: "hex",
    base32: { variant: "crockford" },
  });
  assert.equal(zeroDec.ok, true);
  assert.equal(zeroDec.output, "00");

  // Crockford rejects 'U'
  const crockU = decodeBase32Base58("CSQPU", {
    algorithm: "base32",
    base32: { variant: "crockford" },
  });
  assert.equal(crockU.ok, false);
  assert.equal(crockU.error.code, "BASE32_INVALID_CHAR");
  assert.deepEqual(crockU.error.position, { line: 1, column: 5 });
});

test("Base32 strict validation: invalid lengths, mid-string padding, wrong padding, RFC 4648 §3.5 non-zero trailing bits, and 1-based line/col", () => {
  // Invalid unpadded lengths (mod 8 = 1, 3, 6)
  for (const bad of ["A", "AAA", "AAAAAA"]) {
    const res = decodeBase32Base58(bad, { algorithm: "base32" });
    assert.equal(res.ok, false);
    assert.equal(res.error.code, "BASE32_INVALID_LENGTH");
  }

  // Mid-string '='
  const midPad = decodeBase32Base58("M=XW6===", { algorithm: "base32" });
  assert.equal(midPad.ok, false);
  assert.equal(midPad.error.code, "BASE32_INVALID_PADDING_POSITION");
  assert.deepEqual(midPad.error.position, { line: 1, column: 2 });

  // Wrong padding count
  const wrongPad = decodeBase32Base58("MZXW6=", { algorithm: "base32" });
  assert.equal(wrongPad.ok, false);
  assert.equal(wrongPad.error.code, "BASE32_INVALID_PADDING_COUNT");

  // Strict padding rejects unpadded "MZXW6"
  const strictNoPad = decodeBase32Base58("MZXW6", {
    algorithm: "base32",
    base32: { strictPadding: true },
  });
  assert.equal(strictNoPad.ok, false);
  assert.equal(strictNoPad.error.code, "BASE32_INVALID_PADDING_COUNT");

  // RFC 4648 §3.5: non-zero unused trailing bits ("MF======")
  const nonCanonical = decodeBase32Base58("MF======", {
    algorithm: "base32",
    base32: { strictTrailingBits: true },
  });
  assert.equal(nonCanonical.ok, false);
  assert.equal(nonCanonical.error.code, "BASE32_NON_CANONICAL_TRAILING_BITS");
  assert.deepEqual(nonCanonical.error.position, { line: 1, column: 2 });

  // Lenient mode allows "MF======" -> "a"
  const lenient = decodeBase32Base58("MF======", {
    algorithm: "base32",
    base32: { strictTrailingBits: false },
  });
  assert.equal(lenient.ok, true);
  assert.equal(lenient.output, "a");

  // Multi-line invalid char exact 1-based line/column
  const multilineBad = decodeBase32Base58("MZXW\r\n6Y!B", {
    algorithm: "base32",
  });
  assert.equal(multilineBad.ok, false);
  assert.equal(multilineBad.error.code, "BASE32_INVALID_CHAR");
  assert.deepEqual(multilineBad.error.position, { line: 2, column: 3 });
});

test("Base58 Bitcoin / Ripple / Flickr vectors, 100% leading-zero preservation, and Base58Check verification", () => {
  // Bitcoin: "Hello World!" -> "2NEpo7TZRRrLZSi2U"
  const b58Hello = encodeBase32Base58("Hello World!", {
    algorithm: "base58",
    base58: { variant: "bitcoin" },
  });
  assert.equal(b58Hello.ok, true);
  assert.equal(b58Hello.output, "2NEpo7TZRRrLZSi2U");

  const b58HelloDec = decodeBase32Base58("2NEpo7TZRRrLZSi2U", {
    algorithm: "base58",
    base58: { variant: "bitcoin" },
  });
  assert.equal(b58HelloDec.ok, true);
  assert.equal(b58HelloDec.output, "Hello World!");

  // Bitcoin Hex with leading 0x00 bytes: 0000287fb4cd -> 11233QC4
  const leadZero = encodeBase32Base58("0000287fb4cd", {
    algorithm: "base58",
    dataFormat: "hex",
    base58: { variant: "bitcoin" },
  });
  assert.equal(leadZero.ok, true);
  assert.equal(leadZero.output, "11233QC4");
  assert.equal(leadZero.stats.leadingZeroBytes, 2);

  const leadZeroDec = decodeBase32Base58("11233QC4", {
    algorithm: "base58",
    dataFormat: "hex",
    base58: { variant: "bitcoin" },
  });
  assert.equal(leadZeroDec.ok, true);
  assert.equal(leadZeroDec.output, "0000287fb4cd");

  // Pure leading-zero byte vectors: [0x00] -> "1", [0x00,0x00,0x00] -> "111", [0x00,0x00,0x01] -> "112"
  for (const [bytes, expected] of [
    [new Uint8Array([0x00]), "1"],
    [new Uint8Array([0x00, 0x00, 0x00]), "111"],
    [new Uint8Array([0x00, 0x00, 0x01]), "112"],
  ]) {
    const enc = encodeBase58Bytes(bytes, "bitcoin");
    assert.equal(enc.output, expected);
    const dec = decodeBase58ToBytes(expected, {
      variant: "bitcoin",
      ignoreWhitespace: true,
    });
    assert.equal(dec.ok, true);
    assert.deepEqual(dec.bytes, bytes);
  }

  // Ripple leading zero -> 'r', and Flickr round-trip
  const rippleZero = encodeBase58Bytes(new Uint8Array([0x00, 0x00]), "ripple");
  assert.equal(rippleZero.output, "rr");
  const rippleRound = decodeBase32Base58(
    encodeBase32Base58("Hello Ripple!", {
      algorithm: "base58",
      base58: { variant: "ripple" },
    }).output,
    { algorithm: "base58", base58: { variant: "ripple" } },
  );
  assert.equal(rippleRound.ok, true);
  assert.equal(rippleRound.output, "Hello Ripple!");

  const flickrEnc = encodeBase32Base58("Hello Flickr!", {
    algorithm: "base58",
    base58: { variant: "flickr" },
  });
  assert.equal(flickrEnc.ok, true);
  const flickrDec = decodeBase32Base58(flickrEnc.output, {
    algorithm: "base58",
    base58: { variant: "flickr" },
  });
  assert.equal(flickrDec.ok, true);
  assert.equal(flickrDec.output, "Hello Flickr!");

  // Base58Check known Bitcoin P2PKH vector
  const p2pkhHex = "00010966776006953d5567439e5e39f86a0d273bee";
  const b58cEnc = encodeBase32Base58(p2pkhHex, {
    algorithm: "base58",
    dataFormat: "hex",
    base58: { variant: "base58check" },
  });
  assert.equal(b58cEnc.ok, true);
  assert.equal(b58cEnc.output, "16UwLL9Risc3QfPqBUvKofHmBQ7wMtjvM");
  assert.equal(b58cEnc.stats.checksumVerified, true);

  const b58cDec = decodeBase32Base58("16UwLL9Risc3QfPqBUvKofHmBQ7wMtjvM", {
    algorithm: "base58",
    dataFormat: "hex",
    base58: { variant: "base58check" },
  });
  assert.equal(b58cDec.ok, true);
  assert.equal(b58cDec.output, p2pkhHex);
  assert.equal(b58cDec.stats.checksumVerified, true);

  // Tamper 1 char -> checksum mismatch & no output
  const tampered = decodeBase32Base58("16UwLL9Risc3QfPqBUvKofHmBQ7wMtjvN", {
    algorithm: "base58",
    dataFormat: "hex",
    base58: { variant: "base58check" },
  });
  assert.equal(tampered.ok, false);
  assert.equal(tampered.error.code, "BASE58CHECK_CHECKSUM_MISMATCH");
  assert.equal("output" in tampered, false);

  // Too short (< 4 bytes)
  const tooShort = decodeBase32Base58("111", {
    algorithm: "base58",
    dataFormat: "hex",
    base58: { variant: "base58check" },
  });
  assert.equal(tooShort.ok, false);
  assert.equal(tooShort.error.code, "BASE58CHECK_TOO_SHORT");

  // Confusable characters (0, O, I, l) report BASE58_CONFUSABLE_CHAR with exact line/col
  for (const ch of ["0", "O", "I", "l"]) {
    const res = decodeBase32Base58(`2NE\npo${ch}7`, {
      algorithm: "base58",
      base58: { variant: "bitcoin" },
    });
    assert.equal(res.ok, false);
    assert.equal(res.error.code, "BASE58_CONFUSABLE_CHAR");
    assert.deepEqual(res.error.position, { line: 2, column: 3 });
    assert.equal(JSON.stringify(res.error).includes("2NE"), false);
  }
});

test("UTF-8 (CJK/Emoji), NON_UTF8_BINARY protection, Hex validation, BOM, surrogates, A-013 limits, and capabilities", () => {
  // CJK + Emoji round-trip in both Base32 & Base58
  const unicodeSample = "你好 🚀";
  for (const algo of ["base32", "base58"]) {
    const enc = encodeBase32Base58(unicodeSample, { algorithm: algo });
    assert.equal(enc.ok, true);
    const dec = decodeBase32Base58(enc.output, { algorithm: algo });
    assert.equal(dec.ok, true);
    assert.equal(dec.output, unicodeSample);
  }

  // Non-UTF-8 binary payload (fffe0080): utf8 mode returns NON_UTF8_BINARY (never U+FFFD), hex mode returns exact bytes
  const rawHex = "fffe0080";
  const b32Bin = encodeBase32Base58(rawHex, {
    algorithm: "base32",
    dataFormat: "hex",
  });
  assert.equal(b32Bin.ok, true);

  const decUtf8Fail = decodeBase32Base58(b32Bin.output, {
    algorithm: "base32",
    dataFormat: "utf8",
  });
  assert.equal(decUtf8Fail.ok, false);
  assert.equal(decUtf8Fail.error.code, "NON_UTF8_BINARY");
  assert.equal(decUtf8Fail.error.byteLength, 4);

  const decHexOk = decodeBase32Base58(b32Bin.output, {
    algorithm: "base32",
    dataFormat: "hex",
    hexCase: "upper",
    hexSpaced: true,
  });
  assert.equal(decHexOk.ok, true);
  assert.equal(decHexOk.output, "FF FE 00 80");

  // Invalid Hex: odd length & invalid char
  const oddHex = encodeBase32Base58("0xabc", {
    algorithm: "base32",
    dataFormat: "hex",
  });
  assert.equal(oddHex.ok, false);
  assert.equal(oddHex.error.code, "INVALID_HEX_ODD_LENGTH");

  const badHex = encodeBase32Base58("48 65 GG", {
    algorithm: "base32",
    dataFormat: "hex",
  });
  assert.equal(badHex.ok, false);
  assert.equal(badHex.error.code, "INVALID_HEX_CHAR");
  assert.deepEqual(badHex.error.position, { line: 1, column: 7 });

  // Unpaired UTF-16 surrogate
  const badSurrogate = encodeBase32Base58(`ok\n\uD800`, {
    algorithm: "base32",
  });
  assert.equal(badSurrogate.ok, false);
  assert.equal(badSurrogate.error.code, "INVALID_RAW_SURROGATE");
  assert.deepEqual(badSurrogate.error.position, { line: 2, column: 1 });

  // Empty inputs
  assert.equal(
    encodeBase32Base58("", { algorithm: "base32" }).error.code,
    "EMPTY_INPUT",
  );
  assert.equal(
    decodeBase32Base58("   \n\t ", { algorithm: "base32" }).error.code,
    "EMPTY_INPUT",
  );
  // Single space in UTF-8 encode is valid 0x20
  const spaceEnc = encodeBase32Base58(" ", { algorithm: "base32" });
  assert.equal(spaceEnc.ok, true);
  assert.equal(spaceEnc.output, "EA======");

  // Leading UTF-8 BOM ignored on decode with BOM_IGNORED warning, output has no BOM
  const bomDec = decodeBase32Base58("\uFEFFMZXW6===", { algorithm: "base32" });
  assert.equal(bomDec.ok, true);
  assert.equal(bomDec.output, "foo");
  assert.deepEqual(bomDec.warnings, ["BOM_IGNORED"]);

  // A-013 limits (Base58 32 KiB & Base32 5 MiB) without echoing input
  const overBase58 = "a".repeat(MAX_BASE58_INPUT_BYTES + 1);
  const b58Limit = encodeBase32Base58(overBase58, { algorithm: "base58" });
  assert.equal(b58Limit.ok, false);
  assert.equal(b58Limit.error.code, "INPUT_TOO_LARGE");
  assert.equal(b58Limit.error.maxBytes, MAX_BASE58_INPUT_BYTES);
  assert.equal(JSON.stringify(b58Limit.error).includes("aaaa"), false);

  const overBase32 = "a".repeat(MAX_BASE32_INPUT_BYTES + 1);
  const b32Limit = encodeBase32Base58(overBase32, { algorithm: "base32" });
  assert.equal(b32Limit.ok, false);
  assert.equal(b32Limit.error.code, "INPUT_TOO_LARGE");
  assert.equal(b32Limit.error.maxBytes, MAX_BASE32_INPUT_BYTES);

  // Capability unavailable fail-closed
  assert.equal(areBase32Base58CapabilitiesAvailable(true), true);
  const noCaps = encodeBase32Base58(
    "foo",
    { algorithm: "base58", base58: { variant: "base58check" } },
    { TextEncoder: undefined, sha256Available: false },
  );
  assert.equal(noCaps.ok, false);
  assert.equal(noCaps.error.code, "CAPABILITY_UNAVAILABLE");
  assert.ok(noCaps.error.missingCapabilities.includes("TextEncoder"));
  assert.ok(noCaps.error.missingCapabilities.includes("SHA-256"));

  // A-016 candidate whitelist & A-013 limits exported for inspectability
  assert.deepEqual(BASE32_BASE58_CANDIDATE_WHITELIST.base32Variants, [
    "rfc4648",
    "base32hex",
    "crockford",
  ]);
  assert.deepEqual(BASE32_BASE58_CANDIDATE_WHITELIST.base58Variants, [
    "bitcoin",
    "base58check",
    "ripple",
    "flickr",
  ]);
  assert.equal(
    BASE32_BASE58_LIMITS.maxBase32InputBytes,
    MAX_BASE32_INPUT_BYTES,
  );
});

test("Base32Base58TaskController discards stale results on invalidation or superseding run", () => {
  const queue = [];
  const controller = new Base32Base58TaskController((fn) => {
    const item = { fn, cancelled: false };
    queue.push(item);
    return () => {
      item.cancelled = true;
    };
  }, false);

  const commits = [];
  controller.submit(
    "foo",
    "encode",
    {
      algorithm: "base32",
      dataFormat: "utf8",
      hexCase: "lower",
      hexSpaced: false,
      base32: {
        variant: "rfc4648",
        padding: true,
        outputCase: "upper",
        groupSize: 0,
        groupSeparator: "space",
        ignoreWhitespace: true,
        ignoreCase: true,
        strictPadding: false,
        strictTrailingBits: true,
      },
      base58: { variant: "bitcoin", ignoreWhitespace: true },
    },
    {
      onComplete: (id, res) =>
        commits.push({ id, out: res.ok ? res.output : null }),
    },
  );

  // Second task supersedes first
  controller.submit(
    "bar",
    "encode",
    {
      algorithm: "base32",
      dataFormat: "utf8",
      hexCase: "lower",
      hexSpaced: false,
      base32: {
        variant: "rfc4648",
        padding: true,
        outputCase: "upper",
        groupSize: 0,
        groupSeparator: "space",
        ignoreWhitespace: true,
        ignoreCase: true,
        strictPadding: false,
        strictTrailingBits: true,
      },
      base58: { variant: "bitcoin", ignoreWhitespace: true },
    },
    {
      onComplete: (id, res) =>
        commits.push({ id, out: res.ok ? res.output : null }),
    },
  );

  // Flush both callbacks (even if first wasn't skipped by scheduler, taskId guard rejects it)
  for (const item of queue) {
    if (!item.cancelled) item.fn();
  }

  assert.equal(commits.length, 1);
  assert.equal(commits[0].out, "MJQXE===");
  controller.dispose();
});

test("static security & privacy audit: zero persistence, zero network calls, zero console.log, zero eval", () => {
  const files = [
    "src/utils/base32Base58/types.ts",
    "src/utils/base32Base58/capabilities.ts",
    "src/utils/base32Base58/hex.ts",
    "src/utils/base32Base58/base32.ts",
    "src/utils/base32Base58/base58.ts",
    "src/utils/base32Base58/engine.ts",
    "src/utils/base32Base58/base32Base58Worker.ts",
    "src/utils/base32Base58/index.ts",
    "src/features/base32-base58/taskController.ts",
    "src/features/base32-base58/i18n.ts",
    "src/features/base32-base58/samples.ts",
    "src/features/base32-base58/Base32Base58Page.tsx",
  ];

  const forbidden = [
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
    /\bindexedDB\b/,
    /\bconsole\.(log|info|warn|error|debug)\b/,
    /\bfetch\s*\(/,
    /\bXMLHttpRequest\b/,
    /\bnavigator\.sendBeacon\b/,
    /\beval\s*\(/,
    /\bnew\s+Function\b/,
    /\bdangerouslySetInnerHTML\b/,
  ];

  for (const rel of files) {
    const content = readFileSync(resolve(process.cwd(), rel), "utf8");
    for (const pattern of forbidden) {
      assert.equal(
        pattern.test(content),
        false,
        `Forbidden pattern ${pattern} found in ${rel}`,
      );
    }
  }
});
