/**
 * @file Unit & security regression tests for T-07 Hash Calculator (FEAT-T-07).
 * Covers NIST/FIPS 180-4, RFC 1321 (MD5), IEEE 802.3 (CRC32), RFC 4231 (HMAC) vectors,
 * Web Crypto vs Pure TS exact parity, UTF-8/Emoji/Unicode non-normalization,
 * unpaired surrogate rejection, strict Hex input parsing, A-013 limits,
 * empty HMAC key interception, constant-time verify, chunked file hashing & abort,
 * and static zero-persistence / no-console-log / no-network guarantees.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  HASH_ALGORITHMS,
  HASH_TOOL_LIMITS,
  HMAC_ALGORITHMS,
  checkHashCapabilities,
  computeFileHashes,
  computeHmacs,
  computeTextHashes,
  formatAllDigestsText,
  formatDigestValue,
  formatSha256ChecksumFile,
  timingSafeEqual,
  verifyExpectedHash,
} from "../src/utils/hashTool/index.ts";

function byId(results, id) {
  const found = results.find((r) => r.id === id);
  assert.ok(found, `Expected algorithm result for ${id}`);
  return found;
}

test("NIST / RFC / IEEE standard vectors for empty string '' and 'abc' match exactly in both Web Crypto and Pure TS", async () => {
  const emptyExpected = {
    "SHA-256":
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    "SHA-384":
      "38b060a751ac96384cd9327eb1b1e36a21fdb71114be07434c0cc7bf63f6e1da274edebfe76f65fbd51ad2f14898b95b",
    "SHA-512":
      "cf83e1357eefb8bdf1542850d66d8007d620e4050b5715dc83f4a921d36ce9ce47d0d13c5d85f2b0ff8318d2877eec2f63b931bd47417a81a538327af927da3e",
    "SHA-1": "da39a3ee5e6b4b0d3255bfef95601890afd80709",
    MD5: "d41d8cd98f00b204e9800998ecf8427e",
    CRC32: "00000000",
  };

  const abcExpected = {
    "SHA-256":
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    "SHA-384":
      "cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7",
    "SHA-512":
      "ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f",
    "SHA-1": "a9993e364706816aba3e25717850c26c9cd0d89d",
    MD5: "900150983cd24fb0d6963f7d28e17f72",
    CRC32: "352441c2",
  };

  for (const forcePureTs of [false, true]) {
    const emptyRes = await computeTextHashes("", { forcePureTs });
    assert.equal(emptyRes.ok, true);
    assert.equal(emptyRes.inputBytes, 0);
    for (const [alg, hex] of Object.entries(emptyExpected)) {
      const item = byId(emptyRes.results, alg);
      assert.equal(item.hexLower, hex, `Empty ${alg} (forcePureTs=${forcePureTs})`);
      assert.equal(item.hexUpper, hex.toUpperCase());
    }

    const abcRes = await computeTextHashes("abc", { forcePureTs });
    assert.equal(abcRes.ok, true);
    assert.equal(abcRes.inputBytes, 3);
    for (const [alg, hex] of Object.entries(abcExpected)) {
      const item = byId(abcRes.results, alg);
      assert.equal(item.hexLower, hex, `abc ${alg} (forcePureTs=${forcePureTs})`);
    }
  }

  // Standard IEEE 802.3 CRC32 check value ("123456789" -> cbf43926)
  const crcCheck = await computeTextHashes("123456789", {
    algorithms: ["CRC32"],
  });
  assert.equal(crcCheck.ok, true);
  assert.equal(byId(crcCheck.results, "CRC32").hexLower, "cbf43926");
});

test("Unicode non-normalization (SRS-05 U+00E9 vs U+0065+U+0301), CJK/Emoji UTF-8, and Hex raw byte input", async () => {
  const nfc = await computeTextHashes("\u00E9", { algorithms: ["SHA-256"] });
  assert.equal(nfc.ok, true);
  assert.equal(
    byId(nfc.results, "SHA-256").hexLower,
    "4a99557e4033c3539de2eb65472017cad5f9557f7a0625a09f1c3f6e2ba69c4c",
  );

  const nfd = await computeTextHashes("\u0065\u0301", {
    algorithms: ["SHA-256"],
  });
  assert.equal(nfd.ok, true);
  assert.equal(
    byId(nfd.results, "SHA-256").hexLower,
    "bf12767b0f2a56b2190075bae8169f656e3ce8d6357d4aff184bc6c7ea48f9f6",
  );

  // Multilingual UTF-8 ("你好 🚀") exact parity between Web Crypto and Pure TS
  const sample = "你好 🚀";
  const wcRes = await computeTextHashes(sample, { forcePureTs: false });
  const tsRes = await computeTextHashes(sample, { forcePureTs: true });
  assert.equal(wcRes.ok, true);
  assert.equal(tsRes.ok, true);
  assert.equal(wcRes.inputBytes, 11); // 3 + 3 + 1 + 4
  for (const spec of HASH_ALGORITHMS) {
    assert.equal(
      byId(wcRes.results, spec.id).hexLower,
      byId(tsRes.results, spec.id).hexLower,
      `Parity mismatch for ${spec.id}`,
    );
  }

  // Hex raw bytes ("61 62 63" === ASCII "abc")
  const hexRes = await computeTextHashes("61 62\n63", { inputEncoding: "hex" });
  assert.equal(hexRes.ok, true);
  assert.equal(hexRes.inputBytes, 3);
  assert.equal(
    byId(hexRes.results, "SHA-256").hexLower,
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );

  // Base64 output format consistency (SHA-256("abc") in Base64)
  assert.equal(
    formatDigestValue(byId(hexRes.results, "SHA-256"), "base64"),
    "ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=",
  );
  assert.equal(
    formatDigestValue(byId(hexRes.results, "SHA-256"), "hex-upper"),
    "BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD",
  );
});

test("HMAC-SHA256 / HMAC-SHA384 / HMAC-SHA512 / HMAC-SHA1 / HMAC-MD5 match RFC 4231 and SRS-05 vectors", async () => {
  // SRS-05 T-39 vector: key="key", msg="The quick brown fox jumps over the lazy dog"
  const foxMsg = "The quick brown fox jumps over the lazy dog";
  for (const forcePureTs of [false, true]) {
    const res = await computeHmacs(foxMsg, "key", { forcePureTs });
    assert.equal(res.ok, true);
    assert.equal(
      byId(res.results, "HMAC-SHA256").hexLower,
      "f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8",
    );
    assert.equal(
      byId(res.results, "HMAC-SHA384").hexLower,
      "d7f4727e2c0b39ae0f1e40cc96f60242d5b7801841cea6fc592c5d3e1ae50700582a96cf35e1e554995fe4e03381c237",
    );
    assert.equal(
      byId(res.results, "HMAC-SHA512").hexLower,
      "b42af09057bac1e2d41708e48a902e09b5ff7f12ab428a4fe86653c73dd248fb82f948a549f7b791a5b41915ee4d1ec3935357e4e2317250d0372afa2ebeeb3a",
    );
    assert.equal(
      byId(res.results, "HMAC-SHA1").hexLower,
      "de7c9b85b8b78aa6bc8a7a36f70a90701c9db4d9",
    );
    assert.equal(
      byId(res.results, "HMAC-MD5").hexLower,
      "80070713463e7749b90c2dc24911e275",
    );
  }

  // RFC 4231 Test Case 1: Key = 0x0b repeated 20 times, Data = "Hi There"
  const rfcKeyHex = "0b".repeat(20);
  const rfc1 = await computeHmacs("Hi There", rfcKeyHex, {
    keyEncoding: "hex",
    messageEncoding: "utf-8",
  });
  assert.equal(rfc1.ok, true);
  assert.equal(
    byId(rfc1.results, "HMAC-SHA256").hexLower,
    "b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7",
  );
  assert.equal(
    byId(rfc1.results, "HMAC-SHA384").hexLower,
    "afd03944d84895626b0825f4ab46907f15f9dadbe4101ec682aa034c7cebc59cfaea9ea9076ede7f4af152e8b2fa9cb6",
  );
  assert.equal(
    byId(rfc1.results, "HMAC-SHA512").hexLower,
    "87aa7cdea5ef619d4ff0b4241a1d6cb02379f4e2ce4ec2787ad0b30545e17cdedaa833b7d6b8a702038b274eaea3f4e4be9d914eeb61f1702e696c203a126854",
  );

  // RFC 4231 Test Case 6: Long key (131 bytes > block size for both SHA-256 and SHA-512)
  const longKeyHex = "aa".repeat(131);
  const longMsg = "Test Using Larger Than Block-Size Key - Hash Key First";
  for (const forcePureTs of [false, true]) {
    const rfc6 = await computeHmacs(longMsg, longKeyHex, {
      keyEncoding: "hex",
      forcePureTs,
    });
    assert.equal(rfc6.ok, true);
    assert.equal(
      byId(rfc6.results, "HMAC-SHA256").hexLower,
      "60e431591ee0b67f0d8a26aacbf5b77f8e0bc6213728c5140546040f0ee37f54",
    );
    assert.equal(
      byId(rfc6.results, "HMAC-SHA512").hexLower,
      "80b24263c7c1a3ebb71493c1dd7be8b49b46d1f41b4aeec1121b013783f8f3526b56d037e05f2598bd0fd2215d6a1e5295e64f73f63f0aec8b915a985d786598",
    );
  }
});

test("boundary & security errors: illegal Hex, unpaired surrogate, A-013 limits, empty HMAC key, and capability fallback", async () => {
  // Odd-length Hex
  const oddHex = await computeTextHashes("abc", { inputEncoding: "hex" });
  assert.equal(oddHex.ok, false);
  assert.equal(oddHex.error.code, "INVALID_HEX_LENGTH");

  // Non-hex char
  const badHex = await computeTextHashes("deadbeefzz", { inputEncoding: "hex" });
  assert.equal(badHex.ok, false);
  assert.equal(badHex.error.code, "INVALID_HEX_CHARACTER");
  assert.equal(badHex.error.position, 9);
  assert.ok(!JSON.stringify(badHex).includes("deadbeef"));

  // Unpaired UTF-16 surrogate rejected without silent replacement
  const badSurr = await computeTextHashes("ok\uD83Dbad");
  assert.equal(badSurr.ok, false);
  assert.equal(badSurr.error.code, "INVALID_RAW_SURROGATE");
  assert.equal(badSurr.error.position, 3);

  // A-013 text limit
  assert.equal(HASH_TOOL_LIMITS.maxTextBytes, 5 * 1024 * 1024);
  assert.equal(HASH_TOOL_LIMITS.maxFileBytes, 50 * 1024 * 1024);
  const overText = await computeTextHashes("super-secret-value-123", {
    maxBytes: 10,
  });
  assert.equal(overText.ok, false);
  assert.equal(overText.error.code, "INPUT_TOO_LARGE");
  assert.equal(overText.error.maxBytes, 10);
  assert.ok(!JSON.stringify(overText).includes("super-secret"));

  // Empty HMAC key rejected
  const emptyKey = await computeHmacs("hello", "");
  assert.equal(emptyKey.ok, false);
  assert.equal(emptyKey.error.code, "EMPTY_KEY");

  // Invalid HMAC Hex key rejected without leaking key
  const badKey = await computeHmacs("hello", "my-secret-key-xyz", {
    keyEncoding: "hex",
  });
  assert.equal(badKey.ok, false);
  assert.equal(badKey.error.code, "INVALID_KEY_HEX_CHARACTER");
  assert.ok(!JSON.stringify(badKey).includes("my-secret-key"));

  // Non-secure context / missing subtle falls back seamlessly to pure TS
  const noSubtleCaps = checkHashCapabilities({
    TextEncoder: globalThis.TextEncoder,
    Uint8Array: globalThis.Uint8Array,
    crypto: undefined,
    isSecureContext: false,
  });
  assert.equal(noSubtleCaps.hasSubtleCrypto, false);
  const fallbackRes = await computeTextHashes("abc", {}, noSubtleCaps);
  assert.equal(fallbackRes.ok, true);
  assert.equal(fallbackRes.usedFallback, true);
  assert.equal(byId(fallbackRes.results, "SHA-256").backend, "pure-ts");
  assert.equal(
    byId(fallbackRes.results, "SHA-256").hexLower,
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );

  // Missing TextEncoder fails closed
  const missingCore = checkHashCapabilities({
    TextEncoder: undefined,
    Uint8Array: globalThis.Uint8Array,
  });
  const capFail = await computeTextHashes("abc", {}, missingCore);
  assert.equal(capFail.ok, false);
  assert.equal(capFail.error.code, "CAPABILITY_UNAVAILABLE");
});

test("timingSafeEqual and verifyExpectedHash handle case-insensitivity, whitespace, Base64, and length mismatches", async () => {
  assert.equal(timingSafeEqual("abCD12", "  abcd12 \n"), true);
  assert.equal(timingSafeEqual("abcd12", "abcd13"), false);
  assert.equal(timingSafeEqual("abcd", "abcdef"), false);
  assert.equal(timingSafeEqual("", ""), false);
  assert.equal(timingSafeEqual("   ", "   "), false);

  const res = await computeTextHashes("abc");
  assert.equal(res.ok, true);

  const idle = verifyExpectedHash("   ", res.results);
  assert.equal(idle.status, "idle");
  assert.deepEqual(idle.matchedIds, []);

  const matchUpperHex = verifyExpectedHash(
    "  BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD  ",
    res.results,
  );
  assert.equal(matchUpperHex.status, "match");
  assert.deepEqual(matchUpperHex.matchedIds, ["SHA-256"]);

  const matchB64 = verifyExpectedHash(
    "ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=",
    res.results,
  );
  assert.equal(matchB64.status, "match");
  assert.deepEqual(matchB64.matchedIds, ["SHA-256"]);

  const mismatch = verifyExpectedHash("0000000000000000", res.results);
  assert.equal(mismatch.status, "mismatch");
  assert.deepEqual(mismatch.matchedIds, []);
});

test("computeFileHashes supports chunked streaming, progress reporting, A-013 file cap, AbortSignal, and checksum export", async () => {
  const blob = new Blob(["abc"]);
  const progressEvents = [];
  const res = await computeFileHashes(blob, {
    chunkBytes: 1,
    forcePureTs: true,
    onProgress: (p) => progressEvents.push(p),
  });
  assert.equal(res.ok, true);
  assert.equal(res.inputBytes, 3);
  assert.equal(
    byId(res.results, "SHA-256").hexLower,
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
  assert.equal(progressEvents[progressEvents.length - 1], 100);

  // Oversized file rejected before reading
  const tooLarge = await computeFileHashes(blob, { maxFileBytes: 2 });
  assert.equal(tooLarge.ok, false);
  assert.equal(tooLarge.error.code, "FILE_TOO_LARGE");
  assert.equal(tooLarge.error.maxBytes, 2);

  // AbortSignal cancellation
  const ac = new AbortController();
  ac.abort();
  const aborted = await computeFileHashes(blob, { signal: ac.signal });
  assert.equal(aborted.ok, false);
  assert.equal(aborted.error.code, "ABORTED");

  // Export formatting
  const txtExport = formatAllDigestsText(res.results, "hex-lower", "sample.bin");
  assert.ok(txtExport.includes("# File: sample.bin"));
  assert.ok(txtExport.includes("SHA-256: ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"));

  const sha256Export = formatSha256ChecksumFile(
    res.results,
    "hex-lower",
    "sample.bin",
  );
  assert.equal(
    sha256Export,
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad  sample.bin\n",
  );
});

test("A-016 algorithm whitelist metadata marks weak algorithms explicitly", () => {
  const md5 = HASH_ALGORITHMS.find((a) => a.id === "MD5");
  const sha1 = HASH_ALGORITHMS.find((a) => a.id === "SHA-1");
  const crc32 = HASH_ALGORITHMS.find((a) => a.id === "CRC32");
  const sha256 = HASH_ALGORITHMS.find((a) => a.id === "SHA-256");
  assert.equal(md5?.tier, "legacy");
  assert.equal(sha1?.tier, "legacy");
  assert.equal(crc32?.tier, "checksum");
  assert.equal(sha256?.tier, "recommended");
  assert.equal(sha256?.defaultHighlighted, true);

  assert.equal(HMAC_ALGORITHMS.find((a) => a.id === "HMAC-SHA256")?.tier, "recommended");
  assert.equal(HMAC_ALGORITHMS.find((a) => a.id === "HMAC-MD5")?.tier, "legacy");
});

test("T-07 engine source files enforce zero console.log, zero browser persistence, zero network calls, and no bare btoa/atob", () => {
  const files = [
    "src/utils/hashTool/types.ts",
    "src/utils/hashTool/encoding.ts",
    "src/utils/hashTool/pureCrypto.ts",
    "src/utils/hashTool/engine.ts",
    "src/utils/hashTool/hashWorker.ts",
    "src/utils/hashTool/index.ts",
    "src/features/hash-calculator/taskController.ts",
    "src/features/hash-calculator/sample.ts",
    "src/features/hash-calculator/i18n.ts",
    "src/features/hash-calculator/HashCalculatorPage.tsx",
  ];

  for (const relPath of files) {
    const raw = readFileSync(resolve(process.cwd(), relPath), "utf8");
    const content = raw
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/[^\n]*/g, "");
    assert.ok(!/\bconsole\.log\s*\(/.test(content), `${relPath} must not call console.log()`);
    assert.ok(!/\blocalStorage\b/.test(content), `${relPath} must not touch localStorage`);
    assert.ok(!/\bsessionStorage\b/.test(content), `${relPath} must not touch sessionStorage`);
    assert.ok(!/\bindexedDB\b/.test(content), `${relPath} must not touch indexedDB`);
    assert.ok(!/\bfetch\s*\(/.test(content), `${relPath} must not call fetch()`);
    assert.ok(!/\bXMLHttpRequest\b/.test(content), `${relPath} must not use XMLHttpRequest`);
    assert.ok(!/\bbtoa\s*\(/.test(content), `${relPath} must not call btoa()`);
    assert.ok(!/\batob\s*\(/.test(content), `${relPath} must not call atob()`);
  }
});
