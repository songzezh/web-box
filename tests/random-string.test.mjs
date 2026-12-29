/**
 * @file Comprehensive unit tests & static security audit for T-44 Random String
 * Generator (FEAT-T-44) and shared Web Crypto CSPRNG primitives.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  BUILTIN_CHARSETS,
  CHARSET_PRESET_IDS,
  DEFAULT_RANDOM_STRING_REQUEST,
  PATTERN_PLACEHOLDER_MAP,
  RANDOM_STRING_LIMITS,
  buildExportFileMeta,
  csprngRandomBytes,
  csprngRandomInt,
  evaluateRandomStringEntropy,
  formatBatchOutput,
  generateRandomStrings,
  generateRandomStringsAsync,
  hasUnpairedSurrogate,
  parsePattern,
  resolveCharsetAlphabet,
} from "../src/utils/randomString/index.ts";

function makeRequest(overrides = {}) {
  return {
    ...DEFAULT_RANDOM_STRING_REQUEST,
    ...overrides,
    charset: {
      ...DEFAULT_RANDOM_STRING_REQUEST.charset,
      ...(overrides.charset ?? {}),
    },
    pattern: {
      ...DEFAULT_RANDOM_STRING_REQUEST.pattern,
      ...(overrides.pattern ?? {}),
    },
    bytes: {
      ...DEFAULT_RANDOM_STRING_REQUEST.bytes,
      ...(overrides.bytes ?? {}),
    },
  };
}

test("static security & privacy audit: zero Math.random, eval, storage, logging, or network calls", () => {
  const files = [
    "src/utils/crypto/csprng.ts",
    "src/utils/randomString/types.ts",
    "src/utils/randomString/pattern.ts",
    "src/utils/randomString/entropy.ts",
    "src/utils/randomString/engine.ts",
    "src/utils/randomString/index.ts",
    "src/features/random-string/i18n.ts",
    "src/features/random-string/RandomStringGeneratorPage.tsx",
  ];

  const forbidden = [
    /\bMath\.random\s*\(/,
    /\beval\s*\(/,
    /\bnew\s+Function\b/,
    /\bdangerouslySetInnerHTML\b/,
    /\bconsole\.(log|info|warn|error|debug|trace)\s*\(/,
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
    /\bindexedDB\b/,
    /\bfetch\s*\(/,
    /\bXMLHttpRequest\b/,
    /\bWebSocket\b/,
    /\bsendBeacon\b/,
  ];

  for (const file of files) {
    const src = readFileSync(file, "utf8");
    for (const pattern of forbidden) {
      assert.equal(
        pattern.test(src),
        false,
        `Forbidden pattern ${pattern} found in ${file}`,
      );
    }
  }
});

test("CSPRNG fail-closed when crypto.getRandomValues is unavailable across all 3 modes", () => {
  for (const mode of ["charset", "pattern", "bytes"]) {
    const outcome = generateRandomStrings(makeRequest({ mode }), {
      provider: null,
    });
    assert.equal(outcome.ok, false);
    assert.equal(outcome.error.code, "CRYPTO_UNAVAILABLE");
  }
  assert.throws(() => csprngRandomBytes(16, null), /CRYPTO_UNAVAILABLE/);
});

test("32-bit rejection sampling discards out-of-limit values and eliminates modulo bias", () => {
  // For maxExclusive = 3, limit = Math.floor(2^32 / 3) * 3 = 4294967295 (0xFFFFFFFF).
  // Value 0xFFFFFFFF must be rejected, and the next value 0x00000005 -> 5 % 3 = 2 accepted.
  const feed = [0xffffffff, 0xffffffff, 5];
  let idx = 0;
  const mockProvider = {
    getRandomValues(arr) {
      if (arr instanceof Uint32Array) {
        arr[0] = feed[idx++];
      }
      return arr;
    },
  };
  const result = csprngRandomInt(3, mockProvider);
  assert.equal(result, 2);
  assert.equal(idx, 3);
});

test("charset mode: all built-in presets, Unicode code-point safety, deduplication & single-string uniqueness", () => {
  for (const preset of CHARSET_PRESET_IDS) {
    if (preset === "custom") continue;
    const pool = new Set(Array.from(BUILTIN_CHARSETS[preset]));
    const res = generateRandomStrings(
      makeRequest({
        mode: "charset",
        count: 3,
        charset: { preset, length: 24 },
      }),
    );
    assert.equal(res.ok, true);
    assert.equal(res.values.length, 3);
    for (const val of res.values) {
      const cps = Array.from(val);
      assert.equal(cps.length, 24);
      for (const ch of cps) {
        assert.ok(pool.has(ch), `Unexpected char ${ch} for preset ${preset}`);
      }
    }
  }

  // Deduplication of custom alphabet "aaabbb" -> ["a", "b"], removedDuplicateCount = 4
  const resolved = resolveCharsetAlphabet("custom", "aaabbb", "");
  assert.deepEqual(resolved.chars, ["a", "b"]);
  assert.equal(resolved.removedDuplicateCount, 4);

  const dedupedRes = generateRandomStrings(
    makeRequest({
      mode: "charset",
      count: 4,
      uniqueBatch: false,
      charset: { preset: "custom", customAlphabet: "aaabbb", length: 12 },
    }),
  );
  assert.equal(dedupedRes.ok, true);
  assert.equal(dedupedRes.removedDuplicateCount, 4);
  assert.ok(
    dedupedRes.warnings.some((w) => w.code === "CUSTOM_ALPHABET_DEDUPLICATED"),
  );

  // Emoji surrogate-pair alphabet
  const emojiRes = generateRandomStrings(
    makeRequest({
      mode: "charset",
      count: 3,
      charset: { preset: "custom", customAlphabet: "🚀🔥🎯✨", length: 10 },
    }),
  );
  assert.equal(emojiRes.ok, true);
  for (const val of emojiRes.values) {
    assert.equal(hasUnpairedSurrogate(val), false);
    assert.equal(Array.from(val).length, 10);
  }

  // Unpaired surrogate rejection (no sensitive echo)
  const badSurrogate = generateRandomStrings(
    makeRequest({
      mode: "charset",
      charset: { preset: "custom", customAlphabet: "\uD800ab", length: 4 },
    }),
  );
  assert.equal(badSurrogate.ok, false);
  assert.equal(badSurrogate.error.code, "UNPAIRED_SURROGATE");

  // Single-string noDuplicateChars
  const uniqueCharsRes = generateRandomStrings(
    makeRequest({
      mode: "charset",
      count: 5,
      charset: {
        preset: "hex-lower",
        length: 16,
        noDuplicateChars: true,
      },
    }),
  );
  assert.equal(uniqueCharsRes.ok, true);
  for (const val of uniqueCharsRes.values) {
    assert.equal(new Set(Array.from(val)).size, 16);
  }

  const tooLongUnique = generateRandomStrings(
    makeRequest({
      mode: "charset",
      charset: {
        preset: "digits",
        length: 11,
        noDuplicateChars: true,
      },
    }),
  );
  assert.equal(tooLongUnique.ok, false);
  assert.equal(tooLongUnique.error.code, "UNIQUE_LENGTH_EXCEEDS_ALPHABET");

  // Prefix, suffix, grouping do NOT increase theoretical entropy
  const baseEnt = evaluateRandomStringEntropy(
    makeRequest({
      mode: "charset",
      charset: { preset: "base62", length: 16, prefix: "", suffix: "", groupSize: 0 },
    }),
  );
  const wrappedReq = makeRequest({
    mode: "charset",
    count: 2,
    charset: {
      preset: "base62",
      length: 16,
      prefix: "sk_live_",
      suffix: "_v1",
      groupSize: 4,
      groupSeparator: "-",
    },
  });
  const wrappedEnt = evaluateRandomStringEntropy(wrappedReq);
  assert.equal(wrappedEnt.entropyBits, baseEnt.entropyBits);

  const wrappedRes = generateRandomStrings(wrappedReq);
  assert.equal(wrappedRes.ok, true);
  for (const val of wrappedRes.values) {
    assert.ok(val.startsWith("sk_live_"));
    assert.ok(val.endsWith("_v1"));
    const body = val.slice("sk_live_".length, -"_v1".length);
    assert.equal(body.split("-").length, 4);
  }
});

test("pattern mask mode: placeholders, escapes, dangling escape & zero-slot rejection", () => {
  const res = generateRandomStrings(
    makeRequest({
      mode: "pattern",
      count: 5,
      pattern: { pattern: "KEY-\\#\\\\-#aAxX*?" },
    }),
  );
  assert.equal(res.ok, true);
  for (const val of res.values) {
    assert.ok(val.startsWith("KEY-#\\-"));
    const tail = val.slice("KEY-#\\-".length);
    assert.equal(tail.length, 7);
    assert.ok(PATTERN_PLACEHOLDER_MAP["#"].includes(tail[0]));
    assert.ok(PATTERN_PLACEHOLDER_MAP.a.includes(tail[1]));
    assert.ok(PATTERN_PLACEHOLDER_MAP.A.includes(tail[2]));
    assert.ok(PATTERN_PLACEHOLDER_MAP.x.includes(tail[3]));
    assert.ok(PATTERN_PLACEHOLDER_MAP.X.includes(tail[4]));
    assert.ok(PATTERN_PLACEHOLDER_MAP["*"].includes(tail[5]));
    assert.ok(PATTERN_PLACEHOLDER_MAP["?"].includes(tail[6]));
  }

  // Dangling escape
  const dangling = parsePattern("ABC\\");
  assert.equal(dangling.ok, false);
  assert.equal(dangling.error.code, "DANGLING_ESCAPE");

  // Zero random slots (none of 1, 2, 3, 4, -, _ are placeholders)
  const constantOnly = generateRandomStrings(
    makeRequest({ mode: "pattern", pattern: { pattern: "1234-5678" } }),
  );
  assert.equal(constantOnly.ok, false);
  assert.equal(constantOnly.error.code, "PATTERN_NO_RANDOM_SLOTS");
});

test("byte token mode: exact 32 B encodings (hex, HEX, base64, base64url) & 256.0-bit entropy", () => {
  const cases = [
    { encoding: "hex", len: 64, re: /^[0-9a-f]{64}$/ },
    { encoding: "HEX", len: 64, re: /^[0-9A-F]{64}$/ },
    { encoding: "base64url", len: 43, re: /^[A-Za-z0-9_-]{43}$/ },
    { encoding: "base64", len: 44, re: /^[A-Za-z0-9+/]{43}=$/ },
  ];

  for (const tc of cases) {
    const res = generateRandomStrings(
      makeRequest({
        mode: "bytes",
        count: 3,
        bytes: { byteLength: 32, encoding: tc.encoding, prefix: "whsec_" },
      }),
    );
    assert.equal(res.ok, true);
    assert.equal(res.entropy.entropyBits, 256.0);
    assert.equal(res.entropy.level, "high");
    for (const val of res.values) {
      assert.ok(val.startsWith("whsec_"));
      const body = val.slice("whsec_".length);
      assert.equal(body.length, tc.len);
      assert.match(body, tc.re);
    }
  }
});

test("batch uniqueness, BigInt combination-space pre-check & retry exhaustion guard", async () => {
  // 1000 unique 16-char Base62 strings via async chunked generator
  const batchRes = await generateRandomStringsAsync(
    makeRequest({
      mode: "charset",
      count: 1000,
      uniqueBatch: true,
      charset: { preset: "base62", length: 16 },
    }),
  );
  assert.equal(batchRes.ok, true);
  assert.equal(batchRes.values.length, 1000);
  assert.equal(new Set(batchRes.values).size, 1000);

  // Insufficient combination space: 2^2 = 4 < 5
  const smallRep = generateRandomStrings(
    makeRequest({
      mode: "charset",
      count: 5,
      uniqueBatch: true,
      charset: { preset: "custom", customAlphabet: "ab", length: 2 },
    }),
  );
  assert.equal(smallRep.ok, false);
  assert.equal(smallRep.error.code, "INSUFFICIENT_COMBINATION_SPACE");

  // Without replacement: P(3, 3) = 6 < 7
  const smallNoRep = generateRandomStrings(
    makeRequest({
      mode: "charset",
      count: 7,
      uniqueBatch: true,
      charset: {
        preset: "custom",
        customAlphabet: "abc",
        length: 3,
        noDuplicateChars: true,
      },
    }),
  );
  assert.equal(smallNoRep.ok, false);
  assert.equal(smallNoRep.error.code, "INSUFFICIENT_COMBINATION_SPACE");

  // 1-byte token: 256 < 257
  const smallBytes = generateRandomStrings(
    makeRequest({
      mode: "bytes",
      count: 257,
      uniqueBatch: true,
      bytes: { byteLength: 1, encoding: "hex" },
    }),
  );
  assert.equal(smallBytes.ok, false);
  assert.equal(smallBytes.error.code, "INSUFFICIENT_COMBINATION_SPACE");

  // Retry exhaustion guard with constant-zero mock provider (no infinite loop)
  const zeroProvider = {
    getRandomValues(arr) {
      arr.fill(0);
      return arr;
    },
  };
  const exhausted = generateRandomStrings(
    makeRequest({
      mode: "charset",
      count: 2,
      uniqueBatch: true,
      charset: { preset: "base62", length: 8 },
    }),
    { provider: zeroProvider },
  );
  assert.equal(exhausted.ok, false);
  assert.equal(exhausted.error.code, "UNIQUE_RETRY_EXHAUSTED");
});

test("entropy formula precision, multi-format serialization (RFC 4180 CSV, JSON, LF-only, no BOM) & A-013 limits", () => {
  // Charset with replacement: 16 * log2(16) = 64.0
  const hexEnt = evaluateRandomStringEntropy(
    makeRequest({ mode: "charset", charset: { preset: "hex-lower", length: 16 } }),
  );
  assert.equal(hexEnt.entropyBits, 64.0);
  assert.equal(hexEnt.level, "moderate");

  // Charset without replacement: log2(4) + log2(3) + log2(2) = log2(24) ≈ 4.6
  const permEnt = evaluateRandomStringEntropy(
    makeRequest({
      mode: "charset",
      charset: {
        preset: "custom",
        customAlphabet: "abcd",
        length: 3,
        noDuplicateChars: true,
      },
    }),
  );
  assert.equal(permEnt.entropyBits, 4.6);

  // Pattern: 2 hex slots (8 bits) + literals I, D, -, 0 (0 bits) = 8.0
  const patEnt = evaluateRandomStringEntropy(
    makeRequest({ mode: "pattern", pattern: { pattern: "ID-xx-00" } }),
  );
  assert.equal(patEnt.entropyBits, 8.0);

  // Serialization tests
  const sample = ['alpha,1', 'beta"2', 'gamma'];
  const jsonOut = formatBatchOutput(sample, "json");
  assert.deepEqual(JSON.parse(jsonOut), sample);
  assert.equal(jsonOut.includes("\r"), false);
  assert.equal(jsonOut.startsWith("\uFEFF"), false);

  const csvMeta = buildExportFileMeta(sample, "csv");
  assert.equal(csvMeta.content, 'value\n"alpha,1"\n"beta""2"\ngamma');
  assert.equal(csvMeta.extension, ".csv");
  assert.equal(csvMeta.content.startsWith("\uFEFF"), false);

  const quotedOut = formatBatchOutput(["a", "b"], "quoted-comma");
  assert.equal(quotedOut, '"a", "b"');

  // A-013 upper bounds
  assert.equal(
    generateRandomStrings(
      makeRequest({
        mode: "charset",
        charset: { length: RANDOM_STRING_LIMITS.MAX_STRING_LENGTH + 1 },
      }),
    ).error.code,
    "LENGTH_OUT_OF_RANGE",
  );
  assert.equal(
    generateRandomStrings(
      makeRequest({
        mode: "bytes",
        bytes: { byteLength: RANDOM_STRING_LIMITS.MAX_BYTE_LENGTH + 1 },
      }),
    ).error.code,
    "BYTE_LENGTH_OUT_OF_RANGE",
  );
  assert.equal(
    generateRandomStrings(
      makeRequest({
        count: RANDOM_STRING_LIMITS.MAX_BATCH_COUNT + 1,
      }),
    ).error.code,
    "BATCH_COUNT_OUT_OF_RANGE",
  );
  assert.equal(
    generateRandomStrings(
      makeRequest({
        mode: "charset",
        charset: {
          preset: "custom",
          customAlphabet: "a".repeat(
            RANDOM_STRING_LIMITS.MAX_CUSTOM_ALPHABET_CHARS + 1,
          ),
        },
      }),
    ).error.code,
    "ALPHABET_TOO_LONG",
  );
  assert.equal(
    generateRandomStrings(
      makeRequest({
        mode: "charset",
        charset: {
          prefix: "p".repeat(RANDOM_STRING_LIMITS.MAX_AFFIX_LENGTH + 1),
        },
      }),
    ).error.code,
    "AFFIX_TOO_LONG",
  );
});
