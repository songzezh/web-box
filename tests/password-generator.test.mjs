/**
 * @file Unit & security regression tests for T-09 Password Generator (FEAT-T-09).
 *
 * Covers:
 * - Web Crypto CSPRNG availability probe & fail-closed behavior (zero insecure fallback)
 * - Unbiased 32-bit rejection sampling (boundary values + rejection zone retry via mock)
 * - CSPRNG Fisher-Yates shuffle uniformity & non-predictable category positions
 * - Random password generation: 4 categories, requireEachSelectedSet (200-item batch),
 *   excludeAmbiguous, custom excludeChars, customSymbols, noDuplicateChars
 * - Passphrase generation: self-hosted ASCII deduplicated wordlist, wordCount, separators,
 *   capitalization, optional digit
 * - PIN generation: digits only, noDuplicateDigits (<= 10), length bounds
 * - Local theoretical entropy & strength classification (allow-repeat, no-duplicate, passphrase, PIN)
 * - Batch output formatting (plain LF no trailing newline, JSON array, RFC 4180 CSV) & export meta
 * - A-013 boundary & invalid parameter interception (zero sensitive echo in errors)
 * - Static security audit: zero Math.random, zero console.log, zero storage, zero network, zero eval
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  AMBIGUOUS_CHARS,
  DEFAULT_SYMBOL_CHARS,
  DIGIT_CHARS,
  LOWERCASE_CHARS,
  PASSPHRASE_WORDLIST,
  PASSWORD_GENERATOR_LIMITS,
  UPPERCASE_CHARS,
  buildExportFileMeta,
  checkCsprngCapability,
  classifyEntropyLevel,
  csprngRandomInt,
  csprngShuffle,
  evaluatePasswordStrength,
  formatBatchOutput,
  generatePasswords,
} from "../src/utils/passwordGenerator/index.ts";

test("CSPRNG capability probe and fail-closed behavior when crypto.getRandomValues is unavailable or throws", () => {
  assert.equal(checkCsprngCapability().available, true);
  assert.equal(checkCsprngCapability(null).available, false);
  assert.equal(
    checkCsprngCapability({ getRandomValues: undefined }).available,
    false,
  );

  // Missing crypto provider must fail closed with CRYPTO_UNAVAILABLE
  const missingRes = generatePasswords(
    { mode: "random", count: 1 },
    { cryptoProvider: null },
  );
  assert.equal(missingRes.ok, false);
  assert.equal(missingRes.error.code, "CRYPTO_UNAVAILABLE");

  // Mid-batch CSPRNG runtime error must discard all partial results atomically
  let calls = 0;
  const flakyProvider = {
    getRandomValues(arr) {
      calls++;
      if (calls > 5) {
        throw new Error("Hardware RNG failure");
      }
      return globalThis.crypto.getRandomValues(arr);
    },
  };
  const flakyRes = generatePasswords(
    { mode: "random", count: 5, random: { length: 16 } },
    { cryptoProvider: flakyProvider },
  );
  assert.equal(flakyRes.ok, false);
  assert.equal(flakyRes.error.code, "CSPRNG_FAILED");
});

test("csprngRandomInt performs unbiased 32-bit rejection sampling across non-power-of-2 bounds", () => {
  const nonPow2Bounds = [3, 10, 26, 62, 94];
  for (const max of nonPow2Bounds) {
    for (let i = 0; i < 60; i++) {
      const n = csprngRandomInt(max);
      assert.ok(Number.isInteger(n) && n >= 0 && n < max);
    }
  }

  // Verify rejection zone sample (0xFFFFFFFF for max=3; limit = floor(2^32/3)*3 = 4294967295 = 0xFFFFFFFF)
  // For max=3: 2^32 = 4294967296 = 3 * 1431655765 + 1, so limit = 4294967295 (0xFFFFFFFF).
  // Thus 0xFFFFFFFF is >= limit and MUST be rejected and resampled!
  const sequence = [0xffffffff, 0xffffffff, 5];
  let idx = 0;
  const mockProvider = {
    getRandomValues(arr) {
      arr[0] = sequence[idx++];
      return arr;
    },
  };
  const val = csprngRandomInt(3, mockProvider);
  assert.equal(val, 5 % 3);
  assert.equal(idx, 3, "Expected two rejected 0xFFFFFFFF samples before accepting 5");

  // Also test max=10: limit = floor(4294967296 / 10) * 10 = 4294967290.
  // Values 4294967290..4294967295 must be rejected.
  const seq10 = [4294967290, 4294967295, 27];
  let idx10 = 0;
  const mock10 = {
    getRandomValues(arr) {
      arr[0] = seq10[idx10++];
      return arr;
    },
  };
  assert.equal(csprngRandomInt(10, mock10), 7);
  assert.equal(idx10, 3);
});

test("Random password batch enforces requireEachSelectedSet and Fisher-Yates shuffles positions", () => {
  const res = generatePasswords({
    mode: "random",
    count: 100,
    random: {
      length: 16,
      uppercase: true,
      lowercase: true,
      digits: true,
      symbols: true,
      requireEachSelectedSet: true,
      noDuplicateChars: false,
    },
  });
  assert.equal(res.ok, true);
  assert.equal(res.passwords.length, 100);

  // Run a second batch of 100 for 200 total samples
  const res2 = generatePasswords({
    mode: "random",
    count: 100,
    random: {
      length: 16,
      uppercase: true,
      lowercase: true,
      digits: true,
      symbols: true,
      requireEachSelectedSet: true,
      noDuplicateChars: false,
    },
  });
  assert.equal(res2.ok, true);
  const all = [...res.passwords, ...res2.passwords];
  assert.equal(all.length, 200);

  const upperSet = new Set(UPPERCASE_CHARS);
  const lowerSet = new Set(LOWERCASE_CHARS);
  const digitSet = new Set(DIGIT_CHARS);
  const symbolSet = new Set(DEFAULT_SYMBOL_CHARS);

  let firstCharUpperCount = 0;
  for (const pwd of all) {
    assert.equal(pwd.length, 16);
    const chars = Array.from(pwd);
    assert.ok(chars.some((c) => upperSet.has(c)), "Missing uppercase");
    assert.ok(chars.some((c) => lowerSet.has(c)), "Missing lowercase");
    assert.ok(chars.some((c) => digitSet.has(c)), "Missing digit");
    assert.ok(chars.some((c) => symbolSet.has(c)), "Missing symbol");
    if (upperSet.has(chars[0])) {
      firstCharUpperCount++;
    }
  }
  // If shuffle were missing, index 0 would ALWAYS be uppercase (200/200).
  assert.ok(
    firstCharUpperCount < 160,
    `Expected shuffled category positions, but index 0 was uppercase ${firstCharUpperCount}/200 times`,
  );

  // Also directly test csprngShuffle preserves elements
  const original = [1, 2, 3, 4, 5, 6, 7, 8];
  const shuffled = csprngShuffle(original);
  assert.deepEqual(shuffled.slice().sort((a, b) => a - b), original);
});

test("excludeAmbiguous, custom excludeChars, and noDuplicateChars work accurately", () => {
  const customExclude = "abcXYZ!@#";
  const res = generatePasswords({
    mode: "random",
    count: 40,
    random: {
      length: 24,
      uppercase: true,
      lowercase: true,
      digits: true,
      symbols: true,
      excludeAmbiguous: true,
      excludeChars: customExclude,
      requireEachSelectedSet: true,
      noDuplicateChars: true,
    },
  });
  assert.equal(res.ok, true);
  const forbidden = new Set([...AMBIGUOUS_CHARS, ...customExclude]);

  for (const pwd of res.passwords) {
    const chars = Array.from(pwd);
    assert.equal(chars.length, 24);
    assert.equal(
      new Set(chars).size,
      chars.length,
      "Expected zero duplicate characters",
    );
    for (const ch of chars) {
      assert.equal(
        forbidden.has(ch),
        false,
        `Forbidden character found in output`,
      );
    }
  }

  // noDuplicateChars with length > deduplicated pool size must fail
  const overPool = generatePasswords({
    mode: "random",
    count: 1,
    random: {
      length: 12,
      uppercase: false,
      lowercase: false,
      digits: true,
      symbols: false,
      noDuplicateChars: true,
    },
  });
  assert.equal(overPool.ok, false);
  assert.equal(overPool.error.code, "LENGTH_EXCEEDS_UNIQUE_POOL");
  assert.equal(overPool.error.available, 10);
});

test("Passphrase mode uses clean deduplicated wordlist and honors wordCount, separator, capitalize, and includeNumber", () => {
  // Verify wordlist integrity
  assert.equal(PASSPHRASE_WORDLIST.length, 512);
  assert.equal(new Set(PASSPHRASE_WORDLIST).size, 512);
  for (const word of PASSPHRASE_WORDLIST) {
    assert.match(word, /^[a-z]+$/);
  }
  const wordSet = new Set(PASSPHRASE_WORDLIST);

  const res = generatePasswords({
    mode: "passphrase",
    count: 25,
    passphrase: {
      wordCount: 5,
      separator: "-",
      capitalize: true,
      includeNumber: true,
    },
  });
  assert.equal(res.ok, true);
  assert.equal(res.passwords.length, 25);

  for (const phrase of res.passwords) {
    const parts = phrase.split("-");
    assert.equal(parts.length, 5);
    const last = parts[parts.length - 1];
    assert.match(last, /^[A-Z][a-z]+\d$/);
    const lastWord = last.slice(0, -1).toLowerCase();
    assert.ok(wordSet.has(lastWord));
    for (let i = 0; i < parts.length - 1; i++) {
      assert.match(parts[i], /^[A-Z][a-z]+$/);
      assert.ok(wordSet.has(parts[i].toLowerCase()));
    }
  }

  // Lowercase without number and underscore separator
  const res2 = generatePasswords({
    mode: "passphrase",
    count: 10,
    passphrase: {
      wordCount: 4,
      separator: "_",
      capitalize: false,
      includeNumber: false,
    },
  });
  assert.equal(res2.ok, true);
  for (const phrase of res2.passwords) {
    const parts = phrase.split("_");
    assert.equal(parts.length, 4);
    for (const part of parts) {
      assert.ok(wordSet.has(part));
    }
  }
});

test("PIN mode generates pure digits and enforces unique-digit limit <= 10", () => {
  const res = generatePasswords({
    mode: "pin",
    count: 30,
    pin: { length: 6, noDuplicateDigits: false },
  });
  assert.equal(res.ok, true);
  for (const pin of res.passwords) {
    assert.match(pin, /^\d{6}$/);
  }

  const uniqueRes = generatePasswords({
    mode: "pin",
    count: 20,
    pin: { length: 10, noDuplicateDigits: true },
  });
  assert.equal(uniqueRes.ok, true);
  for (const pin of uniqueRes.passwords) {
    assert.match(pin, /^\d{10}$/);
    assert.equal(new Set(pin).size, 10);
  }

  const invalidUnique = generatePasswords({
    mode: "pin",
    count: 1,
    pin: { length: 11, noDuplicateDigits: true },
  });
  assert.equal(invalidUnique.ok, false);
  assert.equal(invalidUnique.error.code, "LENGTH_EXCEEDS_UNIQUE_POOL");
});

test("Theoretical entropy & strength levels match mathematical formulas", () => {
  // Random allow repeat: 16 * log2(62) ≈ 95.267 -> 95.3 bits (strong)
  const r1 = evaluatePasswordStrength({
    mode: "random",
    length: 16,
    poolSize: 62,
    noDuplicateChars: false,
  });
  assert.equal(r1.entropyBits, Math.round(16 * Math.log2(62) * 10) / 10);
  assert.equal(r1.level, "strong");
  assert.equal(r1.lowEntropyWarning, false);

  // Random no duplicate: sum_{i=0}^{3} log2(10 - i) = log2(10*9*8*7) = log2(5040) ≈ 12.299 -> 12.3 bits
  const r2 = evaluatePasswordStrength({
    mode: "random",
    length: 4,
    poolSize: 10,
    noDuplicateChars: true,
  });
  assert.equal(r2.entropyBits, Math.round(Math.log2(5040) * 10) / 10);
  assert.equal(r2.level, "very-weak");
  assert.equal(r2.lowEntropyWarning, true);

  // Passphrase: 6 words * log2(512) + log2(10) = 54 + 3.3219 = 57.3 bits (weak)
  const p1 = evaluatePasswordStrength({
    mode: "passphrase",
    wordCount: 6,
    wordlistSize: 512,
    includeNumber: true,
  });
  assert.equal(
    p1.entropyBits,
    Math.round((6 * 9 + Math.log2(10)) * 10) / 10,
  );
  assert.equal(p1.level, "weak");
  assert.equal(p1.lowEntropyWarning, true);

  // Threshold classification boundaries
  assert.equal(classifyEntropyLevel(39.9), "very-weak");
  assert.equal(classifyEntropyLevel(40), "weak");
  assert.equal(classifyEntropyLevel(59.9), "weak");
  assert.equal(classifyEntropyLevel(60), "fair");
  assert.equal(classifyEntropyLevel(79.9), "fair");
  assert.equal(classifyEntropyLevel(80), "strong");
  assert.equal(classifyEntropyLevel(119.9), "strong");
  assert.equal(classifyEntropyLevel(120), "very-strong");
});

test("A-013 bounds and invalid parameter interception never leak sensitive strings", () => {
  // No charset selected
  const noSet = generatePasswords({
    mode: "random",
    count: 1,
    random: {
      uppercase: false,
      lowercase: false,
      digits: false,
      symbols: false,
    },
  });
  assert.equal(noSet.ok, false);
  assert.equal(noSet.error.code, "NO_CHARSET_SELECTED");

  // Filtered pool size < 2
  const tinyPool = generatePasswords({
    mode: "random",
    count: 1,
    random: {
      length: 8,
      uppercase: false,
      lowercase: false,
      digits: false,
      symbols: true,
      customSymbols: "AAA",
    },
  });
  assert.equal(tinyPool.ok, false);
  assert.equal(tinyPool.error.code, "POOL_TOO_SMALL");
  assert.equal(JSON.stringify(tinyPool.error).includes("AAA"), false);

  // Length < enabled categories when requireEachSelectedSet is true
  // Wait: MIN_PASSWORD_LENGTH is 4, so if 4 sets enabled and length=3 -> LENGTH_OUT_OF_RANGE.
  // If we test count exceeding MAX_BATCH_COUNT (101)
  const overCount = generatePasswords({
    mode: "random",
    count: PASSWORD_GENERATOR_LIMITS.MAX_BATCH_COUNT + 1,
  });
  assert.equal(overCount.ok, false);
  assert.equal(overCount.error.code, "COUNT_EXCEEDED");

  // Non-integer count / length
  const floatCount = generatePasswords({ mode: "random", count: "2.5" });
  assert.equal(floatCount.ok, false);
  assert.equal(floatCount.error.code, "INVALID_COUNT");

  const floatLen = generatePasswords({
    mode: "random",
    count: 1,
    random: { length: "16.2" },
  });
  assert.equal(floatLen.ok, false);
  assert.equal(floatLen.error.code, "INVALID_LENGTH");

  // Out-of-range length
  const overLen = generatePasswords({
    mode: "random",
    count: 1,
    random: { length: PASSWORD_GENERATOR_LIMITS.MAX_PASSWORD_LENGTH + 1 },
  });
  assert.equal(overLen.ok, false);
  assert.equal(overLen.error.code, "LENGTH_OUT_OF_RANGE");

  // Custom symbols too long (> 256)
  const secretSymbols = "S".repeat(260);
  const longCustom = generatePasswords({
    mode: "random",
    count: 1,
    random: { customSymbols: secretSymbols },
  });
  assert.equal(longCustom.ok, false);
  assert.equal(longCustom.error.code, "CUSTOM_CHARS_TOO_LONG");
  assert.equal(JSON.stringify(longCustom.error).includes("SSSS"), false);

  // Unpaired surrogate in excludeChars
  const badSurrogate = generatePasswords({
    mode: "random",
    count: 1,
    random: { excludeChars: "\uD800" },
  });
  assert.equal(badSurrogate.ok, false);
  assert.equal(badSurrogate.error.code, "INVALID_SURROGATE");

  // Aborted signal
  const ac = new AbortController();
  ac.abort();
  const aborted = generatePasswords(
    { mode: "random", count: 1 },
    { signal: ac.signal },
  );
  assert.equal(aborted.ok, false);
  assert.equal(aborted.error.code, "ABORTED");
});

test("Batch output formatters and export metadata produce valid plain/JSON/CSV without BOM", () => {
  const items = ['ab,cd"ef', "simple123"];
  assert.equal(formatBatchOutput(items, "plain"), 'ab,cd"ef\nsimple123');
  assert.deepEqual(JSON.parse(formatBatchOutput(items, "json")), items);
  assert.equal(
    formatBatchOutput(items, "csv"),
    'password\n"ab,cd""ef"\nsimple123',
  );

  const meta = buildExportFileMeta(items, "random", "csv");
  assert.equal(meta.filename, "passwords-random.csv");
  assert.equal(meta.extension, ".csv");
  assert.equal(meta.content.startsWith("\uFEFF"), false);
});

test("Static security audit: zero Math.random, zero console.log, zero storage, zero network, zero eval", () => {
  const files = [
    "src/utils/passwordGenerator/types.ts",
    "src/utils/passwordGenerator/csprng.ts",
    "src/utils/passwordGenerator/wordlist.ts",
    "src/utils/passwordGenerator/entropy.ts",
    "src/utils/passwordGenerator/engine.ts",
    "src/utils/passwordGenerator/index.ts",
    "src/features/password-generator/PasswordGeneratorPage.tsx",
    "src/features/password-generator/i18n.ts",
  ];
  const forbiddenPatterns = [
    /\bMath\.random\s*\(/,
    /\bconsole\.(log|info|debug|warn|error)\s*\(/,
    /\b(localStorage|sessionStorage|indexedDB)\b/,
    /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon)\b/,
    /\b(eval|new\s+Function)\b/,
  ];

  for (const rel of files) {
    const source = readFileSync(resolve(rel), "utf8");
    for (const pattern of forbiddenPatterns) {
      assert.equal(
        pattern.test(source),
        false,
        `Forbidden pattern ${pattern} found in ${rel}`,
      );
    }
  }
});
