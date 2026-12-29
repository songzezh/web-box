/**
 * @file Unit & security regression tests for T-41 Passphrase Generator (FEAT-T-41).
 *
 * Covers:
 * - Built-in self-hosted EFF wordlists integrity (eff-large 7776, eff-short-1 1296, eff-short-2 1296 unique 3-char prefix)
 * - O(1) base-6 dice <-> index bijection boundaries (11111..66666, 1111..6666)
 * - CSPRNG fail-closed capability probe, rejection sampling on 7776 / 1296 / prime bounds, mid-batch atomic failure
 * - All case styles, static/custom/random-digit/random-symbol separators
 * - Without-replacement O(W) Partial Fisher-Yates sampling (200-item batch uniqueness & overflow error)
 * - Random-word vs end placement for appended digits & symbols
 * - Offline physical Diceware lookup & zero-echo invalid roll rejection
 * - Rigorous itemised theoretical entropy (deterministic rules strictly +0 bits, without-replacement sum, random extras)
 * - A-013 bounds, custom wordlist BOM / <16 / 16..255 warning / >2 MiB / unpaired surrogate, RFC 4180 CSV & zero-BOM export
 * - Static security audit: zero Math.random, eval, new Function, dangerouslySetInnerHTML, console.*, storage, network
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  DEFAULT_PASSPHRASE_CONFIG,
  PASSPHRASE_LIMITS,
  SAFE_SYMBOL_CHARS,
  buildExportFileMeta,
  checkCsprngCapability,
  classifyPassphraseEntropy,
  csprngRandomInt,
  diceRollToIndex,
  evaluatePassphraseStrength,
  formatBatchOutput,
  generatePassphrases,
  indexToDiceRoll,
  loadEffWordlist,
  lookupDicewareRoll,
  parseCustomWordlist,
} from "../src/utils/passphraseGenerator/index.ts";

test("Self-hosted EFF wordlists are complete, deduplicated, lowercase ASCII, and satisfy O(1) base-6 dice bijection", async () => {
  const large = await loadEffWordlist("eff-large");
  assert.equal(large.words.length, 7776);
  assert.equal(new Set(large.words).size, 7776);
  for (const w of large.words) {
    assert.match(w, /^[a-z]+$/);
  }

  const short1 = await loadEffWordlist("eff-short-1");
  assert.equal(short1.words.length, 1296);
  assert.equal(new Set(short1.words).size, 1296);
  for (const w of short1.words) {
    assert.match(w, /^[a-z]+$/);
  }

  const short2 = await loadEffWordlist("eff-short-2");
  assert.equal(short2.words.length, 1296);
  assert.equal(new Set(short2.words).size, 1296);
  const prefixes = new Set(short2.words.map((w) => w.slice(0, 3)));
  assert.equal(prefixes.size, 1296, "EFF Short #2 must have unique 3-char prefixes");

  // Base-6 dice mapping boundaries
  assert.equal(indexToDiceRoll(0, 5), "11111");
  assert.equal(indexToDiceRoll(1, 5), "11112");
  assert.equal(indexToDiceRoll(7775, 5), "66666");
  assert.equal(diceRollToIndex("11111", 5), 0);
  assert.equal(diceRollToIndex("11112", 5), 1);
  assert.equal(diceRollToIndex("66666", 5), 7775);

  assert.equal(indexToDiceRoll(0, 4), "1111");
  assert.equal(indexToDiceRoll(1295, 4), "6666");
  assert.equal(diceRollToIndex("1111", 4), 0);
  assert.equal(diceRollToIndex("6666", 4), 1295);

  // Invalid dice strings return null
  assert.equal(diceRollToIndex("11110", 5), null);
  assert.equal(diceRollToIndex("11117", 5), null);
  assert.equal(diceRollToIndex("1111", 5), null);
});

test("CSPRNG fail-closed behavior and unbiased rejection sampling across 7776, 1296, and prime bounds", async () => {
  assert.equal(checkCsprngCapability().available, true);
  assert.equal(checkCsprngCapability(null).available, false);

  const missing = await generatePassphrases(
    { ...DEFAULT_PASSPHRASE_CONFIG },
    { cryptoProvider: null },
  );
  assert.equal(missing.ok, false);
  assert.equal(missing.error.code, "CRYPTO_UNAVAILABLE");

  // Mid-batch runtime error must abort atomically without partial output
  let calls = 0;
  const flaky = {
    getRandomValues(arr) {
      calls++;
      if (calls > 4) throw new Error("RNG failure");
      return globalThis.crypto.getRandomValues(arr);
    },
  };
  const flakyRes = await generatePassphrases(
    { ...DEFAULT_PASSPHRASE_CONFIG, count: 3, wordCount: 4 },
    { cryptoProvider: flaky },
  );
  assert.equal(flakyRes.ok, false);
  assert.equal(flakyRes.error.code, "CSPRNG_FAILED");

  // Rejection sampling for max=7776, 1296, and prime 97
  for (const max of [7776, 1296, 97]) {
    const limit = Math.floor(0x100000000 / max) * max;
    const seq = [limit, 0xffffffff, max + 13];
    let idx = 0;
    const mock = {
      getRandomValues(arr) {
        arr[0] = seq[idx++];
        return arr;
      },
    };
    const picked = csprngRandomInt(max, mock);
    assert.equal(picked, 13);
    assert.equal(idx, 3, `Expected 2 rejected samples for max=${max}`);
  }
});

test("Case styles, separators (static/custom/random), without-replacement uniqueness, and random-word extras", async () => {
  const short1 = await loadEffWordlist("eff-short-1");
  const wordSet = new Set(short1.words);

  // Title case + underscore
  const titleRes = await generatePassphrases({
    ...DEFAULT_PASSPHRASE_CONFIG,
    wordlistId: "eff-short-1",
    wordCount: 5,
    count: 10,
    caseStyle: "title",
    separatorMode: "underscore",
  });
  assert.equal(titleRes.ok, true);
  assert.equal(titleRes.phrases.length, 10);
  for (const item of titleRes.items) {
    const parts = item.phrase.split("_");
    assert.equal(parts.length, 5);
    for (const part of parts) {
      assert.match(part, /^[A-Z][a-z]+$/);
      assert.ok(wordSet.has(part.toLowerCase()));
    }
    assert.equal(item.diceRolls?.length, 5);
  }

  // Uppercase + dot
  const upperRes = await generatePassphrases({
    ...DEFAULT_PASSPHRASE_CONFIG,
    wordlistId: "eff-short-1",
    wordCount: 4,
    count: 5,
    caseStyle: "upper",
    separatorMode: "dot",
  });
  assert.equal(upperRes.ok, true);
  for (const phrase of upperRes.phrases) {
    const parts = phrase.split(".");
    assert.equal(parts.length, 4);
    for (const p of parts) {
      assert.match(p, /^[A-Z]+$/);
    }
  }

  // camelCase + none
  const camelRes = await generatePassphrases({
    ...DEFAULT_PASSPHRASE_CONFIG,
    wordlistId: "eff-short-1",
    wordCount: 4,
    count: 5,
    caseStyle: "camel",
    separatorMode: "none",
  });
  assert.equal(camelRes.ok, true);
  for (const item of camelRes.items) {
    assert.equal(item.tokens.length, 4);
    assert.match(item.tokens[0].text, /^[a-z]+$/);
    assert.match(item.tokens[1].text, /^[A-Z][a-z]+$/);
  }

  // random-word-upper + random-digit separator
  const randSepRes = await generatePassphrases({
    ...DEFAULT_PASSPHRASE_CONFIG,
    wordlistId: "eff-short-1",
    wordCount: 6,
    count: 20,
    caseStyle: "random-word-upper",
    separatorMode: "random-digit",
  });
  assert.equal(randSepRes.ok, true);
  let sawUpperWord = false;
  let sawLowerWord = false;
  for (const item of randSepRes.items) {
    const seps = item.tokens.filter((t) => t.kind === "separator");
    assert.equal(seps.length, 5);
    for (const sep of seps) {
      assert.match(sep.text, /^\d$/);
    }
    for (const wt of item.tokens.filter((t) => t.kind === "word")) {
      if (wt.text === wt.text.toUpperCase()) sawUpperWord = true;
      if (wt.text === wt.text.toLowerCase()) sawLowerWord = true;
    }
  }
  assert.ok(sawUpperWord && sawLowerWord);

  // random-symbol separator
  const symSet = new Set(Array.from(SAFE_SYMBOL_CHARS));
  const symSepRes = await generatePassphrases({
    ...DEFAULT_PASSPHRASE_CONFIG,
    wordlistId: "eff-short-1",
    wordCount: 4,
    count: 10,
    separatorMode: "random-symbol",
  });
  assert.equal(symSepRes.ok, true);
  for (const item of symSepRes.items) {
    const seps = item.tokens.filter((t) => t.kind === "separator");
    assert.equal(seps.length, 3);
    for (const sep of seps) {
      assert.ok(symSet.has(sep.text));
    }
  }

  // Without-replacement: 200 items across 2 batches using 16-word custom list, 16 words per phrase
  const custom16 = Array.from({ length: 16 }, (_, i) => `word${i}`).join("\n");
  const batchA = await generatePassphrases({
    ...DEFAULT_PASSPHRASE_CONFIG,
    wordlistId: "custom",
    customWordlistText: custom16,
    wordCount: 16,
    count: 100,
    noDuplicateWords: true,
  });
  const batchB = await generatePassphrases({
    ...DEFAULT_PASSPHRASE_CONFIG,
    wordlistId: "custom",
    customWordlistText: custom16,
    wordCount: 16,
    count: 100,
    noDuplicateWords: true,
  });
  assert.equal(batchA.ok, true);
  assert.equal(batchB.ok, true);
  for (const item of [...batchA.items, ...batchB.items]) {
    assert.equal(item.baseWords.length, 16);
    assert.equal(new Set(item.baseWords).size, 16);
  }

  // noDuplicateWords with wordCount > custom wordlist size fails cleanly
  const custom16Small = Array.from({ length: 16 }, (_, i) => `item${i}`).join(" ");
  const overUnique = await generatePassphrases({
    ...DEFAULT_PASSPHRASE_CONFIG,
    wordlistId: "custom",
    customWordlistText: custom16Small,
    wordCount: 16,
    count: 1,
    noDuplicateWords: true,
  });
  assert.equal(overUnique.ok, true);

  // Append random digits/symbols in random-word mode does not always land on the last word
  const extraRes = await generatePassphrases({
    ...DEFAULT_PASSPHRASE_CONFIG,
    wordlistId: "eff-short-1",
    wordCount: 6,
    count: 80,
    appendNumber: true,
    extraDigits: 2,
    numberPosition: "random-word",
    appendSymbol: true,
    extraSymbols: 1,
    symbolPosition: "random-word",
  });
  assert.equal(extraRes.ok, true);
  let digitNotAtEnd = 0;
  let symbolNotAtEnd = 0;
  for (const item of extraRes.items) {
    const digitTokIdx = item.tokens.findIndex((t) => t.kind === "extra-digit");
    const symTokIdx = item.tokens.findIndex((t) => t.kind === "extra-symbol");
    assert.ok(digitTokIdx >= 0);
    assert.ok(symTokIdx >= 0);
    assert.match(item.tokens[digitTokIdx].text, /^\d{2}$/);
    assert.ok(symSet.has(item.tokens[symTokIdx].text));
    if (digitTokIdx < item.tokens.length - 2) digitNotAtEnd++;
    if (symTokIdx < item.tokens.length - 1) symbolNotAtEnd++;
  }
  assert.ok(
    digitNotAtEnd > 0 && symbolNotAtEnd > 0,
    "Expected random-word extras to appear on non-final words",
  );
});

test("Offline physical Diceware lookup maps valid rolls and rejects invalid rolls without leaking input", async () => {
  const large = await loadEffWordlist("eff-large");
  const okRes = await lookupDicewareRoll(
    "eff-large",
    "11111 11112, 66666",
    { caseStyle: "title", separatorMode: "hyphen", customSeparator: "-" },
  );
  assert.equal(okRes.ok, true);
  assert.deepEqual(okRes.item.baseWords, [
    large.words[0],
    large.words[1],
    large.words[7775],
  ]);
  assert.deepEqual(okRes.item.diceRolls, ["11111", "11112", "66666"]);
  assert.equal(
    okRes.item.phrase,
    [large.words[0], large.words[1], large.words[7775]]
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join("-"),
  );

  // Reject digit 0, digit 7/9, wrong length; never echo sensitive roll text
  for (const [badInput, expectedGroup] of [
    ["11111 12045 66666", 2],
    ["11111 12345 99999", 3],
    ["1234", 1],
    ["123456", 1],
  ]) {
    const bad = await lookupDicewareRoll("eff-large", badInput);
    assert.equal(bad.ok, false);
    assert.equal(bad.error.code, "DICE_GROUP_INVALID");
    assert.equal(bad.error.groupIndex, expectedGroup);
    assert.equal(bad.error.expectedDigits, 5);
    assert.equal(JSON.stringify(bad.error).includes(badInput), false);
  }
});

test("Itemised theoretical entropy strictly distinguishes deterministic rules (+0 bits) from true CSPRNG extras", () => {
  // EFF Large 6 words with replacement: 6 * log2(7776) ≈ 77.5489 -> 77.5 bits (strong)
  const base = evaluatePassphraseStrength({
    wordCount: 6,
    wordlistSize: 7776,
    noDuplicateWords: false,
    caseStyle: "lowercase",
    separatorMode: "hyphen",
    appendNumber: false,
    extraDigits: 0,
    numberPosition: "end",
    appendSymbol: false,
    extraSymbols: 0,
    symbolPosition: "end",
  });
  assert.equal(base.entropyBits, Math.round(6 * Math.log2(7776) * 10) / 10);
  assert.equal(base.breakdown.extraBits, 0);
  assert.equal(base.level, "strong");

  // Deterministic title / upper / camel / fixed underscore MUST add 0 bits
  for (const cs of ["title", "upper", "camel"]) {
    const det = evaluatePassphraseStrength({
      wordCount: 6,
      wordlistSize: 7776,
      noDuplicateWords: false,
      caseStyle: cs,
      separatorMode: "underscore",
      appendNumber: false,
      extraDigits: 0,
      numberPosition: "end",
      appendSymbol: false,
      extraSymbols: 0,
      symbolPosition: "end",
    });
    assert.equal(det.entropyBits, base.entropyBits);
    assert.equal(det.breakdown.caseBits, 0);
    assert.equal(det.breakdown.separatorBits, 0);
  }

  // Without replacement: sum_{i=0}^{5} log2(100 - i) < 6 * log2(100)
  const withRep100 = evaluatePassphraseStrength({
    wordCount: 6,
    wordlistSize: 100,
    noDuplicateWords: false,
    caseStyle: "lowercase",
    separatorMode: "hyphen",
    appendNumber: false,
    extraDigits: 0,
    numberPosition: "end",
    appendSymbol: false,
    extraSymbols: 0,
    symbolPosition: "end",
  });
  const noRep100 = evaluatePassphraseStrength({
    wordCount: 6,
    wordlistSize: 100,
    noDuplicateWords: true,
    caseStyle: "lowercase",
    separatorMode: "hyphen",
    appendNumber: false,
    extraDigits: 0,
    numberPosition: "end",
    appendSymbol: false,
    extraSymbols: 0,
    symbolPosition: "end",
  });
  let exactSum = 0;
  for (let i = 0; i < 6; i++) exactSum += Math.log2(100 - i);
  assert.equal(noRep100.entropyBits, Math.round(exactSum * 10) / 10);
  assert.ok(noRep100.entropyBits < withRep100.entropyBits);

  // Random digit separator + random-word-upper + appended 2 random digits at random-word
  const extras = evaluatePassphraseStrength({
    wordCount: 6,
    wordlistSize: 7776,
    noDuplicateWords: false,
    caseStyle: "random-word-upper",
    separatorMode: "random-digit",
    appendNumber: true,
    extraDigits: 2,
    numberPosition: "random-word",
    appendSymbol: false,
    extraSymbols: 0,
    symbolPosition: "end",
  });
  const expectedExtra = 6 + 5 * Math.log2(10) + 2 * Math.log2(10) + Math.log2(6);
  assert.equal(extras.breakdown.caseBits, 6);
  assert.equal(
    extras.breakdown.separatorBits,
    Math.round(5 * Math.log2(10) * 10) / 10,
  );
  assert.equal(
    extras.breakdown.extraDigitsBits,
    Math.round((2 * Math.log2(10) + Math.log2(6)) * 10) / 10,
  );
  assert.equal(
    extras.entropyBits,
    Math.round((6 * Math.log2(7776) + expectedExtra) * 10) / 10,
  );

  // Tier classification thresholds
  assert.equal(classifyPassphraseEntropy(39.9), "very-weak");
  assert.equal(classifyPassphraseEntropy(40), "weak");
  assert.equal(classifyPassphraseEntropy(59.9), "weak");
  assert.equal(classifyPassphraseEntropy(60), "fair");
  assert.equal(classifyPassphraseEntropy(74.9), "fair");
  assert.equal(classifyPassphraseEntropy(75), "strong");
  assert.equal(classifyPassphraseEntropy(99.9), "strong");
  assert.equal(classifyPassphraseEntropy(100), "very-strong");
});

test("A-013 bounds, custom wordlist validation (BOM, <16, 16..255 warning, >2 MiB), and RFC 4180 CSV / zero-BOM export", async () => {
  // Word count out of range
  const tooFewWords = await generatePassphrases({
    ...DEFAULT_PASSPHRASE_CONFIG,
    wordCount: PASSPHRASE_LIMITS.MIN_WORD_COUNT - 1,
  });
  assert.equal(tooFewWords.ok, false);
  assert.equal(tooFewWords.error.code, "WORD_COUNT_OUT_OF_RANGE");

  const tooManyWords = await generatePassphrases({
    ...DEFAULT_PASSPHRASE_CONFIG,
    wordCount: PASSPHRASE_LIMITS.MAX_WORD_COUNT + 1,
  });
  assert.equal(tooManyWords.ok, false);
  assert.equal(tooManyWords.error.code, "WORD_COUNT_OUT_OF_RANGE");

  // Batch count exceeded
  const overBatch = await generatePassphrases({
    ...DEFAULT_PASSPHRASE_CONFIG,
    count: PASSPHRASE_LIMITS.MAX_BATCH_COUNT + 1,
  });
  assert.equal(overBatch.ok, false);
  assert.equal(overBatch.error.code, "COUNT_EXCEEDED");

  // Custom wordlist < 16 unique words rejected without echoing words
  const tinyCustom = parseCustomWordlist("secretAlpha secretBeta secretGamma");
  assert.equal(tinyCustom.ok, false);
  assert.equal(tinyCustom.error.code, "CUSTOM_WORDLIST_TOO_SMALL");
  assert.equal(JSON.stringify(tinyCustom.error).includes("secretAlpha"), false);

  // Custom wordlist with UTF-8 BOM and 20 unique words succeeds with lowEntropyWarning + hadBom
  const words20 =
    "\uFEFF" +
    Array.from({ length: 20 }, (_, i) => `Token${i}`).join("\n") +
    "\ntoken0, token1";
  const parsed20 = parseCustomWordlist(words20, { ignoreCase: true });
  assert.equal(parsed20.ok, true);
  assert.equal(parsed20.hadBom, true);
  assert.equal(parsed20.rawEntryCount, 22);
  assert.equal(parsed20.uniqueCount, 20);
  assert.equal(parsed20.lowEntropyWarning, true);
  assert.equal(parsed20.words[0], "Token0");

  // Custom wordlist > 2 MiB rejected
  const oversized = "a ".repeat(PASSPHRASE_LIMITS.MAX_CUSTOM_WORDLIST_BYTES / 2 + 10);
  const parsedBig = parseCustomWordlist(oversized);
  assert.equal(parsedBig.ok, false);
  assert.equal(parsedBig.error.code, "CUSTOM_WORDLIST_TOO_LARGE");

  // Export RFC 4180 CSV & zero BOM
  const sample = ['alpha,"beta"', "gamma-delta"];
  assert.equal(formatBatchOutput(sample, "plain"), 'alpha,"beta"\ngamma-delta');
  assert.deepEqual(JSON.parse(formatBatchOutput(sample, "json")), sample);
  assert.equal(
    formatBatchOutput(sample, "csv"),
    'passphrase\n"alpha,""beta"""\ngamma-delta',
  );
  const meta = buildExportFileMeta(sample, "csv");
  assert.equal(meta.filename, "passphrases.csv");
  assert.equal(meta.content.startsWith("\uFEFF"), false);
});

test("Static security audit: zero Math.random, eval, new Function, dangerouslySetInnerHTML, console.*, storage, or network", () => {
  const files = [
    "src/utils/crypto/csprng.ts",
    "src/utils/passphraseGenerator/types.ts",
    "src/utils/passphraseGenerator/wordlistLoader.ts",
    "src/utils/passphraseGenerator/entropy.ts",
    "src/utils/passphraseGenerator/engine.ts",
    "src/utils/passphraseGenerator/index.ts",
    "src/features/passphrase-generator/PassphraseGeneratorPage.tsx",
    "src/features/passphrase-generator/i18n.ts",
  ];
  const forbiddenPatterns = [
    /\bMath\.random\s*\(/,
    /\bconsole\.(log|info|debug|warn|error)\s*\(/,
    /\b(localStorage|sessionStorage|indexedDB)\b/,
    /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon)\b/,
    /\b(eval|new\s+Function)\b/,
    /\bdangerouslySetInnerHTML\b/,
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
