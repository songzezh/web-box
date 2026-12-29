/**
 * @file Comprehensive unit tests for T-39 HMAC Calculator (`src/utils/hmacTool/`).
 *
 * Covers:
 * - SRS-05 candidate test vector ("key" + "The quick brown fox jumps over the lazy dog")
 * - RFC 4231 official Test Cases 1 through 7 (HMAC-SHA256, HMAC-SHA384, HMAC-SHA512),
 *   including 131-byte oversized keys (Test Cases 6 & 7)
 * - RFC 2202 official Test Cases (HMAC-MD5, HMAC-SHA1)
 * - Dual-engine byte-for-byte parity (Web Crypto API vs Pure-TS RFC 2104)
 * - Multi-encoding inputs (UTF-8 CJK/Emoji, Hex with separators/0x, Base64/Base64URL)
 * - Empty message "" with valid key, LF vs CRLF line endings, UTF-8 BOM preservation
 * - Output formats: hex-lower, hex-upper, base64, base64url (JWT HS256 vector)
 * - Streaming local file HMAC (both Web Crypto direct & chunked pure-TS paths)
 * - Constant-time verification (`timingSafeEqualBytes` & `verifyHmacSignature`)
 * - Security & boundary guards: empty key DataError prevention, 1-based Ln/Col errors,
 *   unpaired UTF-16 surrogates, A-013 size caps, zero secret leakage in errors/exports,
 *   CSPRNG-only random key generation (zero Math.random() in source).
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  HMAC_TOOL_ALGORITHMS,
  HMAC_TOOL_LIMITS,
  bytesToBase64,
  bytesToBase64Url,
  bytesToHexLower,
  computeHmacFile,
  computeHmacInputMetrics,
  computeHmacText,
  decodeBase64Strict,
  decodeHexStrict,
  decodeUtf8Strict,
  formatHmacDigest,
  formatHmacExportText,
  generateRandomKey,
  timingSafeEqualBytes,
  verifyHmacSignature,
} from "../src/utils/hmacTool/index.ts";

// ============================================================================
// 1. SRS-05 Candidate Vector & RFC 4231 Official Test Cases 1-7
// ============================================================================

test("SRS-05 candidate vector: HMAC-SHA256('key', 'The quick brown fox...')", async () => {
  const expected =
    "f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8";

  const webCryptoRes = await computeHmacText(
    "The quick brown fox jumps over the lazy dog",
    "key",
    { algorithm: "HMAC-SHA256" },
  );
  assert.equal(webCryptoRes.ok, true);
  assert.equal(webCryptoRes.results[0].hexLower, expected);
  assert.equal(webCryptoRes.results[0].hexUpper, expected.toUpperCase());

  const pureTsRes = await computeHmacText(
    "The quick brown fox jumps over the lazy dog",
    "key",
    { algorithm: "HMAC-SHA256", forcePureTs: true },
  );
  assert.equal(pureTsRes.ok, true);
  assert.equal(pureTsRes.results[0].backend, "pure-ts");
  assert.equal(pureTsRes.results[0].hexLower, expected);
});

const RFC_4231_CASES = [
  {
    name: "Test Case 1 (20-byte 0x0b key + 'Hi There')",
    keyHex: "0b".repeat(20),
    msgHex: "4869205468657265", // "Hi There"
    sha256: "b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7",
    sha384:
      "afd03944d84895626b0825f4ab46907f15f9dadbe4101ec682aa034c7cebc59cfaea9ea9076ede7f4af152e8b2fa9cb6",
    sha512:
      "87aa7cdea5ef619d4ff0b4241a1d6cb02379f4e2ce4ec2787ad0b30545e17cdedaa833b7d6b8a702038b274eaea3f4e4be9d914eeb61f1702e696c203a126854",
  },
  {
    name: "Test Case 2 ('Jefe' + 'what do ya want for nothing?')",
    keyHex: "4a656665",
    msgHex: "7768617420646f2079612077616e7420666f72206e6f7468696e673f",
    sha256: "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843",
    sha384:
      "af45d2e376484031617f78d2b58a6b1b9c7ef464f5a01b47e42ec3736322445e8e2240ca5e69e2c78b3239ecfab21649",
    sha512:
      "164b7a7bfcf819e2e395fbe73b56e0a387bd64222e831fd610270cd7ea2505549758bf75c05a994a6d034f65f8f0e6fdcaeab1a34d4a6b4b636e070a38bce737",
  },
  {
    name: "Test Case 3 (20-byte 0xaa key + 50-byte 0xdd data)",
    keyHex: "aa".repeat(20),
    msgHex: "dd".repeat(50),
    sha256: "773ea91e36800e46854db8ebd09181a72959098b3ef8c122d9635514ced565fe",
    sha384:
      "88062608d3e6ad8a0aa2ace014c8a86f0aa635d947ac9febe83ef4e55966144b2a5ab39dc13814b94e3ab6e101a34f27",
    sha512:
      "fa73b0089d56a284efb0f0756c890be9b1b5dbdd8ee81a3655f83e33b2279d39bf3e848279a722c806b485a47e67c807b946a337bee8942674278859e13292fb",
  },
  {
    name: "Test Case 4 (25-byte incrementing key + 50-byte 0xcd data)",
    keyHex: "0102030405060708090a0b0c0d0e0f10111213141516171819",
    msgHex: "cd".repeat(50),
    sha256: "82558a389a443c0ea4cc819899f2083a85f0faa3e578f8077a2e3ff46729665b",
    sha384:
      "3e8a69b7783c25851933ab6290af6ca77a9981480850009cc5577c6e1f573b4e6801dd23c4a7d679ccf8a386c674cffb",
    sha512:
      "b0ba465637458c6990e5a8c5f61d4af7e576d97ff94b872de76f8050361ee3dba91ca5c11aa25eb4d679275cc5788063a5f19741120c4f2de2adebeb10a298dd",
  },
  {
    name: "Test Case 5 (20-byte 0x0c key + 'Test With Truncation')",
    keyHex: "0c".repeat(20),
    msgHex: "546573742057697468205472756e636174696f6e",
    sha256Prefix128: "a3b6167473100ee06e0c796c2955552b",
    sha384Prefix128: "3abf34c3503b2a23a46efc619baef897",
    sha512Prefix128: "415fad6271580a531d4179bc891d87a6",
  },
  {
    name: "Test Case 6 (131-byte 0xaa oversized key > 64B & > 128B block size)",
    keyHex: "aa".repeat(131),
    msgHex:
      "54657374205573696e67204c6172676572205468616e20426c6f636b2d53697a65204b6579202d2048617368204b6579204669727374",
    sha256: "60e431591ee0b67f0d8a26aacbf5b77f8e0bc6213728c5140546040f0ee37f54",
    sha384:
      "4ece084485813e9088d2c63a041bc5b44f9ef1012a2b588f3cd11f05033ac4c60c2ef6ab4030fe8296248df163f44952",
    sha512:
      "80b24263c7c1a3ebb71493c1dd7be8b49b46d1f41b4aeec1121b013783f8f3526b56d037e05f2598bd0fd2215d6a1e5295e64f73f63f0aec8b915a985d786598",
  },
  {
    name: "Test Case 7 (131-byte 0xaa oversized key + 152-byte data)",
    keyHex: "aa".repeat(131),
    msgHex:
      "5468697320697320612074657374207573696e672061206c6172676572207468616e20626c6f636b2d73697a65206b657920616e642061206c6172676572207468616e20626c6f636b2d73697a6520646174612e20546865206b6579206e6565647320746f20626520686173686564206265666f7265206265696e6720757365642062792074686520484d414320616c676f726974686d2e",
    sha256: "9b09ffa71b942fcb27635fbcd5b0e944bfdc63644f0713938a7f51535c3a35e2",
    sha384:
      "6617178e941f020d351e2f254e8fd32c602420feb0b8fb9adccebb82461e99c5a678cc31e799176d3860e6110c46523e",
    sha512:
      "e37b6a775dc87dbaa4dfa9f96e5e3ffddebd71f8867289865df5a32d20cdc944b6022cac3c4982b10d5eeb55c3e4de15134676fb6de0446065c97440fa8c6a58",
  },
];

test("RFC 4231 Test Cases 1-7: Web Crypto and Pure-TS match official vectors byte-for-byte", async () => {
  for (const tc of RFC_4231_CASES) {
    const webRes = await computeHmacText(tc.msgHex, tc.keyHex, {
      algorithm: ["HMAC-SHA256", "HMAC-SHA384", "HMAC-SHA512"],
      keyEncoding: "hex",
      messageEncoding: "hex",
    });
    const pureRes = await computeHmacText(tc.msgHex, tc.keyHex, {
      algorithm: ["HMAC-SHA256", "HMAC-SHA384", "HMAC-SHA512"],
      keyEncoding: "hex",
      messageEncoding: "hex",
      forcePureTs: true,
    });

    assert.equal(webRes.ok, true, tc.name);
    assert.equal(pureRes.ok, true, tc.name);

    const byIdWeb = Object.fromEntries(webRes.results.map((r) => [r.id, r]));
    const byIdPure = Object.fromEntries(pureRes.results.map((r) => [r.id, r]));

    // Cross-engine exact parity
    for (const id of ["HMAC-SHA256", "HMAC-SHA384", "HMAC-SHA512"]) {
      assert.equal(
        byIdWeb[id].hexLower,
        byIdPure[id].hexLower,
        `${tc.name} parity ${id}`,
      );
      assert.equal(
        byIdWeb[id].base64url,
        byIdPure[id].base64url,
        `${tc.name} base64url parity ${id}`,
      );
      assert.equal(byIdPure[id].backend, "pure-ts");
    }

    if (tc.sha256) {
      assert.equal(byIdWeb["HMAC-SHA256"].hexLower, tc.sha256, tc.name);
      assert.equal(byIdWeb["HMAC-SHA384"].hexLower, tc.sha384, tc.name);
      assert.equal(byIdWeb["HMAC-SHA512"].hexLower, tc.sha512, tc.name);
    } else {
      assert.ok(
        byIdWeb["HMAC-SHA256"].hexLower.startsWith(tc.sha256Prefix128),
        tc.name,
      );
      assert.ok(
        byIdWeb["HMAC-SHA384"].hexLower.startsWith(tc.sha384Prefix128),
        tc.name,
      );
      assert.ok(
        byIdWeb["HMAC-SHA512"].hexLower.startsWith(tc.sha512Prefix128),
        tc.name,
      );
    }
  }
});

// ============================================================================
// 2. RFC 2202 Official Test Vectors (HMAC-MD5 & HMAC-SHA1)
// ============================================================================

test("RFC 2202 Test Vectors for HMAC-MD5 and HMAC-SHA1 (including 80-byte oversized key)", async () => {
  const vectors = [
    {
      name: "RFC 2202 Case 1",
      keyHex: "0b".repeat(16),
      keyHexSha1: "0b".repeat(20),
      msgHex: "4869205468657265", // "Hi There"
      md5: "9294727a3638bb1c13f48ef8158bfc9d",
      sha1: "b617318655057264e28bc0b6fb378c8ef146be00",
    },
    {
      name: "RFC 2202 Case 2 (Jefe)",
      keyHex: "4a656665",
      keyHexSha1: "4a656665",
      msgHex: "7768617420646f2079612077616e7420666f72206e6f7468696e673f",
      md5: "750c783e6ab0b503eaa86e310a5db738",
      sha1: "effcdf6ae5eb2fa2d27416d5f184df9c259a7c79",
    },
    {
      name: "RFC 2202 Case 6 (80-byte 0xaa key)",
      keyHex: "aa".repeat(80),
      keyHexSha1: "aa".repeat(80),
      msgHex:
        "54657374205573696e67204c6172676572205468616e20426c6f636b2d53697a65204b6579202d2048617368204b6579204669727374",
      md5: "6b1ab7fe4bd7bf8f0b62e6ce61b9d0cd",
      sha1: "aa4ae5e15272d00e95705637ce8a3b55ed402112",
    },
  ];

  for (const v of vectors) {
    const md5Res = await computeHmacText(v.msgHex, v.keyHex, {
      algorithm: "HMAC-MD5",
      keyEncoding: "hex",
      messageEncoding: "hex",
    });
    assert.equal(md5Res.ok, true, v.name);
    assert.equal(md5Res.results[0].backend, "pure-ts");
    assert.equal(md5Res.results[0].hexLower, v.md5, v.name);
    assert.ok(md5Res.warnings.includes("LEGACY_ALGORITHM"));

    const sha1Web = await computeHmacText(v.msgHex, v.keyHexSha1, {
      algorithm: "HMAC-SHA1",
      keyEncoding: "hex",
      messageEncoding: "hex",
    });
    const sha1Pure = await computeHmacText(v.msgHex, v.keyHexSha1, {
      algorithm: "HMAC-SHA1",
      keyEncoding: "hex",
      messageEncoding: "hex",
      forcePureTs: true,
    });
    assert.equal(sha1Web.ok, true, v.name);
    assert.equal(sha1Pure.ok, true, v.name);
    assert.equal(sha1Web.results[0].hexLower, v.sha1, v.name);
    assert.equal(sha1Pure.results[0].hexLower, v.sha1, v.name);
    assert.ok(sha1Web.warnings.includes("LEGACY_ALGORITHM"));
  }
});

// ============================================================================
// 3. Multi-Encoding, Empty Message, Line Endings, UTF-8 BOM & Base64URL (JWT)
// ============================================================================

test("UTF-8 CJK/Emoji, Base64 key/message, and empty message '' produce exact HMACs", async () => {
  const cjkWeb = await computeHmacText("你好 🚀", "密钥-secret-key-1234", {
    algorithm: "HMAC-SHA256",
  });
  const cjkPure = await computeHmacText("你好 🚀", "密钥-secret-key-1234", {
    algorithm: "HMAC-SHA256",
    forcePureTs: true,
  });
  assert.equal(cjkWeb.ok, true);
  assert.equal(cjkPure.ok, true);
  assert.equal(cjkWeb.results[0].hexLower, cjkPure.results[0].hexLower);

  // Base64 encoding equivalence ("Jefe" = SmVmZQ==, "Hi There" = SGkgVGhlcmU=)
  const b64Res = await computeHmacText("SGkgVGhlcmU=", "SmVmZQ==", {
    algorithm: "HMAC-SHA256",
    keyEncoding: "base64",
    messageEncoding: "base64",
  });
  const utf8Res = await computeHmacText("Hi There", "Jefe", {
    algorithm: "HMAC-SHA256",
  });
  assert.equal(b64Res.ok, true);
  assert.equal(utf8Res.ok, true);
  assert.equal(b64Res.results[0].hexLower, utf8Res.results[0].hexLower);

  // Empty message "" is valid with non-empty key
  const emptyMsgRes = await computeHmacText("", "key", {
    algorithm: "HMAC-SHA256",
  });
  assert.equal(emptyMsgRes.ok, true);
  assert.equal(emptyMsgRes.messageBytes, 0);
  assert.equal(
    emptyMsgRes.results[0].hexLower,
    "5d5d139563c95b5967b9bd9a8c9b233a9dedb45072794cd232dc1b74832607d0",
  );
});

test("LF vs CRLF line endings produce distinct exact digests matching raw bytes", async () => {
  const lfRes = await computeHmacText("line1\nline2", "secret-key-123456", {
    algorithm: "HMAC-SHA256",
    lineEnding: "lf",
  });
  const crlfRes = await computeHmacText("line1\nline2", "secret-key-123456", {
    algorithm: "HMAC-SHA256",
    lineEnding: "crlf",
  });
  const rawCrlfHex = await computeHmacText(
    "6c696e65310d0a6c696e6532", // "line1\r\nline2"
    "secret-key-123456",
    {
      algorithm: "HMAC-SHA256",
      messageEncoding: "hex",
    },
  );

  assert.equal(lfRes.ok, true);
  assert.equal(crlfRes.ok, true);
  assert.equal(rawCrlfHex.ok, true);
  assert.notEqual(lfRes.results[0].hexLower, crlfRes.results[0].hexLower);
  assert.equal(crlfRes.results[0].hexLower, rawCrlfHex.results[0].hexLower);
  assert.equal(lfRes.messageBytes, 11);
  assert.equal(crlfRes.messageBytes, 12);
});

test("UTF-8 BOM is preserved verbatim in digest bytes and triggers UTF8_BOM_DETECTED warning", async () => {
  const withBom = "\uFEFFabc";
  const bomRes = await computeHmacText(withBom, "secret-key-123456", {
    algorithm: "HMAC-SHA256",
  });
  const rawBomHex = await computeHmacText("efbbbf616263", "secret-key-123456", {
    algorithm: "HMAC-SHA256",
    messageEncoding: "hex",
  });
  assert.equal(bomRes.ok, true);
  assert.equal(rawBomHex.ok, true);
  assert.equal(bomRes.bomDetected, true);
  assert.ok(bomRes.warnings.includes("UTF8_BOM_DETECTED"));
  assert.equal(bomRes.messageBytes, 6);
  assert.equal(bomRes.results[0].hexLower, rawBomHex.results[0].hexLower);
});

test("Base64URL output matches official RFC 7515 JWT HS256 signature without '=' padding", async () => {
  // Standard jwt.io HS256 example
  const signingInput =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ";
  const secret = "your-256-bit-secret";
  const expectedJwtSig = "SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c";

  const res = await computeHmacText(signingInput, secret, {
    algorithm: "HMAC-SHA256",
  });
  assert.equal(res.ok, true);
  const digest = res.results[0];
  assert.equal(digest.base64url, expectedJwtSig);
  assert.equal(formatHmacDigest(digest, "base64url"), expectedJwtSig);
  assert.equal(digest.base64url.includes("="), false);
  assert.equal(digest.base64url.includes("+"), false);
  assert.equal(digest.base64url.includes("/"), false);
});

// ============================================================================
// 4. Local File Streaming HMAC (Web Crypto direct & chunked pure-TS)
// ============================================================================

test("computeHmacFile produces identical digests across Web Crypto direct and chunked streaming paths", async () => {
  const payload = "The quick brown fox jumps over the lazy dog";
  const blob = new Blob([payload], { type: "text/plain" });

  const direct = await computeHmacFile(blob, "key", {
    algorithm: "ALL",
  });
  const progressEvents = [];
  const streamed = await computeHmacFile(blob, "key", {
    algorithm: "ALL",
    forcePureTs: true,
    chunkBytes: 8,
    onProgress: (pct) => progressEvents.push(pct),
  });

  assert.equal(direct.ok, true);
  assert.equal(streamed.ok, true);
  assert.equal(direct.results.length, HMAC_TOOL_ALGORITHMS.length);
  assert.equal(streamed.results.length, HMAC_TOOL_ALGORITHMS.length);
  assert.equal(progressEvents[progressEvents.length - 1], 100);

  for (let i = 0; i < direct.results.length; i += 1) {
    assert.equal(
      direct.results[i].hexLower,
      streamed.results[i].hexLower,
      direct.results[i].id,
    );
  }
});

// ============================================================================
// 5. Constant-Time Verification (timingSafeEqualBytes & verifyHmacSignature)
// ============================================================================

test("timingSafeEqualBytes & verifyHmacSignature handle hex, HEX, Base64, Base64URL, prefixes, mismatches, and invalid inputs", async () => {
  const a = new Uint8Array([0x01, 0x02, 0x03]);
  const b = new Uint8Array([0x01, 0x02, 0x03]);
  const c = new Uint8Array([0x01, 0x02, 0x04]);
  const d = new Uint8Array([0x01, 0x02]);
  assert.equal(timingSafeEqualBytes(a, b), true);
  assert.equal(timingSafeEqualBytes(a, c), false);
  assert.equal(timingSafeEqualBytes(a, d), false);
  assert.equal(timingSafeEqualBytes(new Uint8Array(0), new Uint8Array(0)), false);

  const res = await computeHmacText(
    "The quick brown fox jumps over the lazy dog",
    "key",
    { algorithm: "ALL" },
  );
  assert.equal(res.ok, true);
  const sha256 = res.results.find((r) => r.id === "HMAC-SHA256");
  assert.ok(sha256);

  // Lowercase hex
  const vLower = verifyHmacSignature(sha256.hexLower, res.results);
  assert.equal(vLower.status, "match");
  assert.deepEqual(vLower.matchedIds, ["HMAC-SHA256"]);

  // Uppercase hex with surrounding whitespace
  const vUpper = verifyHmacSignature(`  ${sha256.hexUpper} \n`, res.results);
  assert.equal(vUpper.status, "match");
  assert.deepEqual(vUpper.matchedIds, ["HMAC-SHA256"]);

  // Webhook sha256= prefix
  const vPrefix = verifyHmacSignature(`sha256=${sha256.hexLower}`, res.results);
  assert.equal(vPrefix.status, "match");
  assert.equal(vPrefix.strippedPrefix, "sha256=");
  assert.deepEqual(vPrefix.matchedIds, ["HMAC-SHA256"]);

  // Standard Base64
  const vB64 = verifyHmacSignature(sha256.base64, res.results);
  assert.equal(vB64.status, "match");
  assert.deepEqual(vB64.matchedIds, ["HMAC-SHA256"]);

  // Base64URL (no padding)
  const vB64Url = verifyHmacSignature(sha256.base64url, res.results);
  assert.equal(vB64Url.status, "match");
  assert.deepEqual(vB64Url.matchedIds, ["HMAC-SHA256"]);

  // Single-character tamper -> mismatch
  const tampered =
    (sha256.hexLower[0] === "f" ? "0" : "f") + sha256.hexLower.slice(1);
  const vTampered = verifyHmacSignature(tampered, [sha256]);
  assert.equal(vTampered.status, "mismatch");
  assert.deepEqual(vTampered.matchedIds, []);

  // Different byte length (valid 4-byte hex) -> mismatch
  const vDiffLen = verifyHmacSignature("deadbeef", [sha256]);
  assert.equal(vDiffLen.status, "mismatch");

  // Illegal format (odd hex / invalid characters like "$$$") -> invalid
  const vIllegal = verifyHmacSignature("$$$not-a-signature$$$", [sha256]);
  assert.equal(vIllegal.status, "invalid");
  assert.equal(vIllegal.reason, "INVALID_FORMAT");
});

// ============================================================================
// 6. Security & Boundary Guards (Empty Key, Ln/Col, Surrogates, A-013, CSPRNG)
// ============================================================================

test("Empty secret key is cleanly intercepted with EMPTY_SECRET_KEY (no Web Crypto DataError)", async () => {
  const res = await computeHmacText("hello", "", { algorithm: "HMAC-SHA256" });
  assert.equal(res.ok, false);
  assert.equal(res.error.code, "EMPTY_SECRET_KEY");
  assert.equal(res.error.field, "key");
});

test("Illegal Hex, Base64, unpaired UTF-16 surrogates, and A-013 limits return 1-based Ln/Col and NEVER leak secrets", async () => {
  const secretToken = "SUPER_SECRET_KEY_DO_NOT_LEAK_999";

  // Illegal Hex character on line 2, col 3
  const badHex = decodeHexStrict("0a0b\n0cZ0", 1024, "message");
  assert.equal(badHex.ok, false);
  assert.equal(badHex.error.code, "INVALID_MESSAGE_HEX_CHARACTER");
  assert.deepEqual(badHex.error.position, { line: 2, column: 3 });

  // Odd-length Hex key
  const oddHex = decodeHexStrict("0x123", 1024, "key");
  assert.equal(oddHex.ok, false);
  assert.equal(oddHex.error.code, "INVALID_KEY_HEX_LENGTH");
  assert.deepEqual(oddHex.error.position, { line: 1, column: 5 });

  // Illegal Base64 length (len % 4 === 1)
  const badB64Len = decodeBase64Strict("ABCDE", 1024, "key");
  assert.equal(badB64Len.ok, false);
  assert.equal(badB64Len.error.code, "INVALID_KEY_BASE64_LENGTH");

  // Illegal Base64 character on line 2, col 2
  const badB64Char = decodeBase64Strict("AAAA\nA@AA", 1024, "message");
  assert.equal(badB64Char.ok, false);
  assert.equal(badB64Char.error.code, "INVALID_MESSAGE_BASE64_CHARACTER");
  assert.deepEqual(badB64Char.error.position, { line: 2, column: 2 });

  // Unpaired UTF-16 surrogate
  const badSurrogate = decodeUtf8Strict(`ok\n\uD800${secretToken}`, 1024, "key");
  assert.equal(badSurrogate.ok, false);
  assert.equal(badSurrogate.error.code, "INVALID_KEY_SURROGATE");
  assert.deepEqual(badSurrogate.error.position, { line: 2, column: 1 });
  assert.equal(JSON.stringify(badSurrogate).includes(secretToken), false);

  // A-013 key size limit
  const overKey = await computeHmacText("msg", secretToken, {
    maxKeyBytes: 8,
  });
  assert.equal(overKey.ok, false);
  assert.equal(overKey.error.code, "KEY_TOO_LARGE");
  assert.equal(overKey.error.maxBytes, 8);
  assert.equal(JSON.stringify(overKey).includes(secretToken), false);

  // A-013 message size limit
  const overMsg = await computeHmacText(secretToken, "valid-key-123456", {
    maxMessageBytes: 8,
  });
  assert.equal(overMsg.ok, false);
  assert.equal(overMsg.error.code, "MESSAGE_TOO_LARGE");
  assert.equal(JSON.stringify(overMsg).includes(secretToken), false);

  // A-013 file size limit
  const overFile = await computeHmacFile(
    new Blob(["1234567890"]),
    "valid-key-123456",
    { maxFileBytes: 4 },
  );
  assert.equal(overFile.ok, false);
  assert.equal(overFile.error.code, "FILE_TOO_LARGE");
  assert.equal(overFile.error.maxBytes, 4);
  assert.equal(overFile.error.actualBytes, 10);

  // Export text never leaks secret key
  const okRes = await computeHmacText("hello", secretToken, {
    algorithm: "HMAC-SHA256",
  });
  assert.equal(okRes.ok, true);
  const exported = formatHmacExportText(okRes.results, "hex-lower");
  assert.equal(exported.includes(secretToken), false);
  assert.equal(exported.startsWith("\uFEFF"), false);
});

test("Non-secure context falls back seamlessly to Pure-TS with WEB_CRYPTO_FALLBACK warning", async () => {
  const res = await computeHmacText(
    "The quick brown fox jumps over the lazy dog",
    "key",
    { algorithm: "HMAC-SHA256" },
    {
      hasTextEncoder: true,
      hasUint8Array: true,
      hasSubtleCrypto: false,
      isSecureContext: false,
      hasGetRandomValues: true,
      hasFileApi: true,
      hasWorker: false,
    },
  );
  assert.equal(res.ok, true);
  assert.equal(res.usedFallback, true);
  assert.equal(res.results[0].backend, "pure-ts");
  assert.ok(res.warnings.includes("WEB_CRYPTO_FALLBACK"));
  assert.equal(
    res.results[0].hexLower,
    "f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8",
  );
});

test("generateRandomKey uses CSPRNG only, rejects missing getRandomValues, and source has zero Math.random()", () => {
  const hexKey = generateRandomKey(32, "hex");
  assert.equal(hexKey.ok, true);
  assert.equal(hexKey.key.length, 64);
  assert.match(hexKey.key, /^[0-9a-f]{64}$/);

  const b64Key = generateRandomKey(32, "base64");
  assert.equal(b64Key.ok, true);
  assert.equal(b64Key.key.length, 44);

  const missingCsprng = generateRandomKey(32, "hex", { crypto: {} });
  assert.equal(missingCsprng.ok, false);
  assert.equal(missingCsprng.error.code, "CSPRNG_UNAVAILABLE");

  // Static audit of engine source: zero Math.random, eval, new Function, console.log
  const engineSrc = readFileSync("src/utils/hmacTool/engine.ts", "utf8");
  const encodingSrc = readFileSync("src/utils/hmacTool/encoding.ts", "utf8");
  for (const src of [engineSrc, encodingSrc]) {
    assert.equal(/\bMath\.random\b/.test(src), false);
    assert.equal(/\beval\s*\(/.test(src), false);
    assert.equal(/\bnew\s+Function\b/.test(src), false);
    assert.equal(/\bconsole\.log\b/.test(src), false);
  }
});

test("computeHmacInputMetrics counts Unicode code points, UTF-8 bytes, lines, and BOM", () => {
  const m = computeHmacInputMetrics("\uFEFF你好\n🚀");
  assert.equal(m.hasBom, true);
  assert.equal(m.chars, 5); // BOM + 你 + 好 + \n + 🚀
  assert.equal(m.utf8Bytes, 3 + 3 + 3 + 1 + 4);
  assert.equal(m.lines, 2);
  assert.equal(HMAC_TOOL_LIMITS.maxKeyBytes, 64 * 1024);
  assert.equal(bytesToHexLower(new Uint8Array([0x00, 0xff])), "00ff");
  assert.equal(bytesToBase64(new Uint8Array([0x66, 0x6f, 0x6f])), "Zm9v");
  assert.equal(bytesToBase64Url(new Uint8Array([0xfb, 0xff])), "-_8");
});
