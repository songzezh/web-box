/**
 * @file Unit & security regression tests for T-08 UUID / Random ID Generator (FEAT-T-08).
 *
 * Covers:
 * - RFC 9562 / RFC 4122 UUID v4 (randomUUID + getRandomValues paths) and formatting options
 * - RFC 9562 UUID v7 (48-bit timestamp, version/variant bits, same-ms monotonicity)
 * - ULID (26-char Crockford Base32, 48-bit timestamp, same-ms monotonicity)
 * - NanoID & Custom Random ID (Bitmask Rejection Sampling, zero modulo bias, presets, affixes)
 * - Randomness & uniqueness (1,000-item batch zero collision)
 * - A-013 bounds & error interception (1..10,000 count, length, alphabet, surrogates, CSPRNG missing/failure, abort)
 * - Batch output formats (plain LF no trailing newline, JSON, CSV, quoted comma)
 * - inspectId() validation & timestamp decoding for UUID v4/v7/Nil/Max and ULID
 * - Static zero-Math.random / zero-console.log / zero-persistence / zero-network checks
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  CUSTOM_ALPHABET_PRESETS,
  ID_GENERATOR_LIMITS,
  NANOID_DEFAULT_ALPHABET,
  ULID_CROCKFORD_ALPHABET,
  buildExportFileMeta,
  checkCsprngCapability,
  computeBitmask,
  formatBatchOutput,
  formatUuid,
  generateIds,
  inspectId,
  sampleUnbiasedString,
} from "../src/utils/idGenerator/index.ts";

const UUID_V4_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const UUID_V7_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ULID_RE = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/;

test("UUID v4 conforms to RFC 9562 via both randomUUID and getRandomValues paths, with formatting options", () => {
  // Default path (crypto.randomUUID available in Node 24)
  const res1 = generateIds({ type: "uuid-v4", count: 20 });
  assert.equal(res1.ok, true);
  assert.equal(res1.ids.length, 20);
  for (const id of res1.ids) {
    assert.match(id, UUID_V4_RE);
  }

  // Fallback CSPRNG path without randomUUID (getRandomValues only)
  const getRandomValuesOnly = {
    getRandomValues: (arr) => globalThis.crypto.getRandomValues(arr),
  };
  const res2 = generateIds(
    { type: "uuid-v4", count: 20 },
    { cryptoProvider: getRandomValuesOnly },
  );
  assert.equal(res2.ok, true);
  assert.equal(res2.usedRandomUuid, false);
  for (const id of res2.ids) {
    assert.match(id, UUID_V4_RE);
  }

  // Formatting options: uppercase, no hyphens, URN, braces
  const base = "550e8400-e29b-41d4-a716-446655440000";
  assert.equal(
    formatUuid(base, { uuidCase: "upper", uuidHyphens: true, uuidWrapper: "none" }),
    "550E8400-E29B-41D4-A716-446655440000",
  );
  assert.equal(
    formatUuid(base, { uuidCase: "lower", uuidHyphens: false, uuidWrapper: "none" }),
    "550e8400e29b41d4a716446655440000",
  );
  assert.equal(
    formatUuid(base, { uuidCase: "lower", uuidHyphens: true, uuidWrapper: "urn" }),
    "urn:uuid:550e8400-e29b-41d4-a716-446655440000",
  );
  assert.equal(
    formatUuid(base, { uuidCase: "upper", uuidHyphens: true, uuidWrapper: "braces" }),
    "{550E8400-E29B-41D4-A716-446655440000}",
  );
});

test("UUID v7 conforms to RFC 9562 with accurate 48-bit timestamp and strict same-ms monotonicity", () => {
  const beforeMs = Date.now();
  const live = generateIds({ type: "uuid-v7", count: 5 });
  const afterMs = Date.now();
  assert.equal(live.ok, true);
  for (const id of live.ids) {
    assert.match(id, UUID_V7_RE);
    const info = inspectId(id);
    assert.equal(info.valid, true);
    assert.equal(info.version, "v7");
    assert.equal(info.variant, "RFC 9562 / 4122");
    assert.ok(
      info.timestampMs >= beforeMs - 10 && info.timestampMs <= afterMs + 100,
      `Timestamp ${info.timestampMs} outside [${beforeMs}, ${afterMs}]`,
    );
  }

  // Deterministic frozen clock: 200 IDs within the exact same millisecond must be strictly increasing
  const fixedNow = 1_735_257_600_123;
  const mono = generateIds(
    { type: "uuid-v7", count: 200, monotonic: true },
    { now: () => fixedNow },
  );
  assert.equal(mono.ok, true);
  assert.equal(mono.ids.length, 200);
  for (let i = 0; i < mono.ids.length; i++) {
    assert.match(mono.ids[i], UUID_V7_RE);
    const parsed = inspectId(mono.ids[i]);
    assert.equal(parsed.timestampMs, fixedNow);
    if (i > 0) {
      assert.ok(
        mono.ids[i] > mono.ids[i - 1],
        `Expected strict monotonic increase at index ${i}: ${mono.ids[i - 1]} -> ${mono.ids[i]}`,
      );
    }
  }
});

test("ULID produces 26-char Crockford Base32 IDs with accurate timestamp and strict same-ms monotonicity", () => {
  const fixedNow = 1_735_257_600_456;
  const res = generateIds(
    { type: "ulid", count: 200, monotonic: true },
    { now: () => fixedNow },
  );
  assert.equal(res.ok, true);
  assert.equal(res.ids.length, 200);

  const allowedSet = new Set(Array.from(ULID_CROCKFORD_ALPHABET));
  for (let i = 0; i < res.ids.length; i++) {
    const id = res.ids[i];
    assert.equal(id.length, 26);
    assert.match(id, ULID_RE);
    for (const ch of id) {
      assert.ok(allowedSet.has(ch), `Unexpected ULID character: ${ch}`);
    }
    const info = inspectId(id);
    assert.equal(info.valid, true);
    assert.equal(info.kind, "ulid");
    assert.equal(info.timestampMs, fixedNow);
    assert.equal(info.timestampIso, new Date(fixedNow).toISOString());
    if (i > 0) {
      assert.ok(
        res.ids[i] > res.ids[i - 1],
        `Expected strict ULID monotonic increase at index ${i}`,
      );
    }
  }
});

test("NanoID and Custom Random ID use Bitmask Rejection Sampling with exact length, alphabet, and affixes", () => {
  // Bitmask checks
  assert.equal(computeBitmask(2), 1);
  assert.equal(computeBitmask(10), 15);
  assert.equal(computeBitmask(16), 15);
  assert.equal(computeBitmask(62), 63);
  assert.equal(computeBitmask(64), 63);

  // Verify rejection sampling actually rejects out-of-range masked bytes (no modulo wrap)
  // Alphabet size 3 (mask = 3). Feed bytes [3, 3, 2, 7, 1, 0] -> masked [3(reject), 3(reject), 2, 3(reject), 1, 0] => "CBA"
  const scriptedBytes = [3, 3, 2, 7, 1, 0];
  let cursor = 0;
  const deterministicProvider = {
    getRandomValues(arr) {
      for (let i = 0; i < arr.length; i++) {
        arr[i] = scriptedBytes[cursor % scriptedBytes.length];
        cursor++;
      }
      return arr;
    },
  };
  assert.equal(
    sampleUnbiasedString(["A", "B", "C"], 3, deterministicProvider),
    "CBA",
  );

  // Default NanoID (21 chars, URL-safe)
  const nano = generateIds({ type: "nanoid", count: 50 });
  assert.equal(nano.ok, true);
  const nanoSet = new Set(Array.from(NANOID_DEFAULT_ALPHABET));
  for (const id of nano.ids) {
    assert.equal(id.length, 21);
    for (const ch of id) assert.ok(nanoSet.has(ch));
  }

  // Custom preset + prefix/suffix
  const customHex = generateIds({
    type: "custom",
    count: 25,
    length: 12,
    alphabetPreset: "hex",
    prefix: "usr_",
    suffix: "_v1",
  });
  assert.equal(customHex.ok, true);
  for (const id of customHex.ids) {
    assert.match(id, /^usr_[0-9a-f]{12}_v1$/);
  }

  // No-lookalike preset excludes 0, 1, O, I, l
  const noLookalike = generateIds({
    type: "custom",
    count: 40,
    length: 32,
    alphabetPreset: "no-lookalike",
  });
  assert.equal(noLookalike.ok, true);
  for (const id of noLookalike.ids) {
    assert.equal(id.length, 32);
    assert.doesNotMatch(id, /[01OIl]/);
  }
  assert.ok(CUSTOM_ALPHABET_PRESETS["no-lookalike"].length > 50);

  // Custom alphabet deduplication ("AABBCC" -> "ABC")
  const customAlpha = generateIds({
    type: "custom",
    count: 10,
    length: 16,
    alphabetPreset: "custom",
    customAlphabet: "AABBCC",
  });
  assert.equal(customAlpha.ok, true);
  for (const id of customAlpha.ids) {
    assert.match(id, /^[ABC]{16}$/);
  }
});

test("Batch uniqueness: 1,000 generated IDs have zero collisions across all 5 ID types", () => {
  for (const type of ["uuid-v4", "uuid-v7", "ulid", "nanoid", "custom"]) {
    const res = generateIds({
      type,
      count: 1000,
      length: type === "nanoid" ? 21 : 16,
      alphabetPreset: "alphanumeric",
    });
    assert.equal(res.ok, true, `Failed for ${type}`);
    assert.equal(res.ids.length, 1000);
    assert.equal(
      new Set(res.ids).size,
      1000,
      `Collision detected in 1,000 ${type} batch`,
    );
  }
});

test("A-013 boundaries, invalid inputs, CSPRNG unavailability, mid-batch failure, and abort are strictly intercepted", () => {
  // Count limits (SRS-05: 1..10,000)
  assert.equal(ID_GENERATOR_LIMITS.MAX_BATCH_COUNT, 10_000);

  const atLimit = generateIds({ type: "uuid-v4", count: 10_000 });
  assert.equal(atLimit.ok, true);
  assert.equal(atLimit.ids.length, 10_000);

  const overLimit = generateIds({ type: "uuid-v4", count: 10_001 });
  assert.equal(overLimit.ok, false);
  assert.equal(overLimit.error.code, "COUNT_EXCEEDED");

  for (const badCount of [0, -5, 1.5, "", "abc", "0", "-1", "3.14"]) {
    const res = generateIds({ type: "uuid-v4", count: badCount });
    assert.equal(res.ok, false, `Expected failure for count=${String(badCount)}`);
    assert.equal(res.error.code, "INVALID_COUNT");
  }

  // Length limits
  const shortLen = generateIds({ type: "nanoid", count: 1, length: 3 });
  assert.equal(shortLen.ok, false);
  assert.equal(shortLen.error.code, "LENGTH_OUT_OF_RANGE");

  const longLen = generateIds({ type: "nanoid", count: 1, length: 257 });
  assert.equal(longLen.ok, false);
  assert.equal(longLen.error.code, "LENGTH_OUT_OF_RANGE");

  // Alphabet validation
  const emptyAlpha = generateIds({
    type: "custom",
    count: 1,
    alphabetPreset: "custom",
    customAlphabet: "",
  });
  assert.equal(emptyAlpha.ok, false);
  assert.equal(emptyAlpha.error.code, "EMPTY_ALPHABET");

  const singleUniqueAlpha = generateIds({
    type: "custom",
    count: 1,
    alphabetPreset: "custom",
    customAlphabet: "aaaaaa",
  });
  assert.equal(singleUniqueAlpha.ok, false);
  assert.equal(singleUniqueAlpha.error.code, "ALPHABET_TOO_SMALL");

  const hugeAlpha = generateIds({
    type: "custom",
    count: 1,
    alphabetPreset: "custom",
    customAlphabet: "a".repeat(257),
  });
  assert.equal(hugeAlpha.ok, false);
  assert.equal(hugeAlpha.error.code, "ALPHABET_TOO_LONG");

  // Affix limit & unpaired surrogate
  const longPrefix = generateIds({
    type: "custom",
    count: 1,
    prefix: "x".repeat(33),
  });
  assert.equal(longPrefix.ok, false);
  assert.equal(longPrefix.error.code, "AFFIX_TOO_LONG");

  const badSurrogate = generateIds({
    type: "custom",
    count: 1,
    prefix: "\uD800",
  });
  assert.equal(badSurrogate.ok, false);
  assert.equal(badSurrogate.error.code, "INVALID_SURROGATE");

  // Missing CSPRNG (must NOT fall back to Math.random)
  assert.equal(checkCsprngCapability(null).available, false);
  const noCrypto = generateIds(
    { type: "uuid-v4", count: 1 },
    { cryptoProvider: null },
  );
  assert.equal(noCrypto.ok, false);
  assert.equal(noCrypto.error.code, "CAPABILITY_UNAVAILABLE");

  // Mid-batch CSPRNG failure: atomic discard (no partial results)
  let calls = 0;
  const flakyProvider = {
    getRandomValues(arr) {
      calls++;
      if (calls >= 3) throw new Error("Entropy exhausted");
      return globalThis.crypto.getRandomValues(arr);
    },
  };
  const midFail = generateIds(
    { type: "uuid-v4", count: 5 },
    { cryptoProvider: flakyProvider },
  );
  assert.equal(midFail.ok, false);
  assert.equal(midFail.error.code, "CSPRNG_FAILED");

  // AbortSignal cancellation
  const ac = new AbortController();
  ac.abort();
  const aborted = generateIds(
    { type: "uuid-v4", count: 5 },
    { signal: ac.signal },
  );
  assert.equal(aborted.ok, false);
  assert.equal(aborted.error.code, "ABORTED");
});

test("Batch output formatting and export file metadata match SRS-05 LF and standard formats", () => {
  const sample = ["id-one", "id-two"];
  assert.equal(formatBatchOutput(sample, "plain"), "id-one\nid-two");
  assert.equal(formatBatchOutput(sample, "plain").endsWith("\n"), false);
  assert.equal(formatBatchOutput(sample, "json"), '[\n  "id-one",\n  "id-two"\n]');
  assert.equal(formatBatchOutput(sample, "csv"), "id\nid-one\nid-two");
  assert.equal(formatBatchOutput(sample, "comma-single"), "'id-one', 'id-two'");
  assert.equal(formatBatchOutput(sample, "comma-double"), '"id-one", "id-two"');

  const jsonMeta = buildExportFileMeta(sample, "uuid-v4", "json");
  assert.equal(jsonMeta.extension, ".json");
  assert.equal(jsonMeta.filename, "uuid-v4-ids.json");

  const csvMeta = buildExportFileMeta(sample, "ulid", "csv");
  assert.equal(csvMeta.extension, ".csv");
  assert.equal(csvMeta.filename, "ulid-ids.csv");

  const txtMeta = buildExportFileMeta(sample, "nanoid", "plain");
  assert.equal(txtMeta.extension, ".txt");
  assert.equal(txtMeta.filename, "nanoid-ids.txt");
});

test("inspectId accurately parses UUID v4, v7, Nil, Max, wrappers, ULID, and rejects invalid strings", () => {
  // UUID v4 with URN wrapper
  const v4 = inspectId("urn:uuid:550e8400-e29b-41d4-a716-446655440000");
  assert.equal(v4.valid, true);
  assert.equal(v4.kind, "uuid");
  assert.equal(v4.version, "v4");
  assert.equal(v4.variant, "RFC 9562 / 4122");
  assert.equal(v4.wrapper, "urn");
  assert.equal(v4.timestampMs, undefined);

  // Compact 32-char UUID v7 inside braces (RFC 9562 Appendix A.6 test vector timestamp)
  const v7 = inspectId("{017f22e279b07cc398c4dc0c0c07398f}");
  assert.equal(v7.valid, true);
  assert.equal(v7.kind, "uuid");
  assert.equal(v7.version, "v7");
  assert.equal(v7.variant, "RFC 9562 / 4122");
  assert.equal(v7.wrapper, "braces");
  assert.equal(v7.hasHyphens, false);
  assert.equal(v7.timestampMs, 0x017f22e279b0);
  assert.equal(v7.timestampIso, "2022-02-22T19:22:22.000Z");

  // Nil & Max UUID
  assert.equal(inspectId("00000000-0000-0000-0000-000000000000").version, "Nil (0)");
  assert.equal(inspectId("ffffffff-ffff-ffff-ffff-ffffffffffff").version, "Max (F)");

  // Valid ULID ("01ARZ3NDEK" = 1469922850259 ms = 2016-07-30T23:54:10.259Z)
  const ulid = inspectId("01ARZ3NDEKTSV4RRFFQ69G5FAV");
  assert.equal(ulid.valid, true);
  assert.equal(ulid.kind, "ulid");
  assert.equal(ulid.timestampMs, 1469922850259);
  assert.equal(ulid.timestampIso, "2016-07-30T23:54:10.259Z");

  // Overflow ULID (first char > '7')
  const badUlid = inspectId("80000000000000000000000000");
  assert.equal(badUlid.valid, false);
  assert.equal(badUlid.reasonCode, "ULID_TIMESTAMP_OVERFLOW");

  // Empty & invalid
  assert.equal(inspectId("   ").reasonCode, "EMPTY");
  assert.equal(inspectId("not-a-valid-id").valid, false);
  assert.equal(inspectId("not-a-valid-id").reasonCode, "UNRECOGNIZED");
});

test("Static security & privacy redlines: zero Math.random, console.log, storage, or network calls in idGenerator engine", () => {
  const files = [
    "src/utils/idGenerator/types.ts",
    "src/utils/idGenerator/crypto.ts",
    "src/utils/idGenerator/engine.ts",
    "src/utils/idGenerator/index.ts",
    "src/features/uuid-generator/IdGeneratorPage.tsx",
    "src/features/uuid-generator/i18n.ts",
  ];
  for (const rel of files) {
    const src = readFileSync(resolve(process.cwd(), rel), "utf8");
    assert.doesNotMatch(src, /Math\s*\.\s*random\s*\(/, `Math.random found in ${rel}`);
    assert.doesNotMatch(src, /console\s*\.\s*log\s*\(/, `console.log found in ${rel}`);
    assert.doesNotMatch(src, /\b(localStorage|sessionStorage|indexedDB)\b/, `Storage API found in ${rel}`);
    assert.doesNotMatch(src, /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon)\s*\(/, `Network API found in ${rel}`);
  }
});
