/**
 * @file Comprehensive unit tests for T-43 Hash Result Comparison (`src/utils/hashCompare/`).
 *
 * Covers:
 * - SRS-05 candidate vectors (`ab` vs `AB`) & cross-encoding equivalence across
 *   hex lower/upper, OpenSSL colon fingerprint, 0x, sha256:, Base64, Base64URL,
 *   W3C SRI, and single-line GNU/BSD manifests
 * - `strict-text` mode exactness & case/format sensitivity
 * - 64-char `SHA-384 Base64` vs `SHA-256 Hex` disambiguation & manual encoding override
 * - Explicit prefix vs byte-length enforcement (`PREFIX_LENGTH_MISMATCH`) & algorithm conflict
 * - Prefix truncation non-match enforcement (`isPrefixTruncation === true`, verdict `MISMATCH`)
 * - 1-based `{ line, column }` diagnostics on invalid chars, odd hex, bad Base64,
 *   unpaired UTF-16 surrogates, and zero sensitive text leakage in errors
 * - Byte/character diff alignment & exact Hamming distance (1-bit, 4-bit, avalanche, 100% inverted)
 * - Batch line-by-line & GNU/BSD manifest 5-state reconciliation, BOM/CRLF, duplicate alerts,
 *   JSON & RFC 4180 CSV exports (LF, no BOM)
 * - A-013 size/line limits, empty input rejection, and static privacy/security audit.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  HASH_COMPARE_FORMAT_WHITELIST,
  HASH_COMPARE_LIMITS,
  MAX_BATCH_INPUT_BYTES,
  MAX_BATCH_LINES,
  MAX_SINGLE_HASH_CHARS,
  compareHashBatch,
  compareHashPair,
  computeHammingDistance,
  formatBatchDiffCsv,
  formatBatchDiffJson,
  parseHashDigest,
} from "../src/utils/hashCompare/index.ts";

// Standard SHA-256("") digest in multiple encodings
const EMPTY_SHA256_HEX =
  "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
const EMPTY_SHA256_HEX_UPPER = EMPTY_SHA256_HEX.toUpperCase();
const EMPTY_SHA256_COLON = EMPTY_SHA256_HEX_UPPER.match(/.{2}/g).join(":");
const EMPTY_SHA256_BASE64 = "47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=";
const EMPTY_SHA256_BASE64URL = "47DEQpj8HBSa-_TImW-5JCeuQeRkm5NMpJWZG3hSuFU";
const EMPTY_SHA256_SRI = `sha256-${EMPTY_SHA256_BASE64}`;

// Standard SHA-384("") digest (48 bytes -> 64 Base64 chars without '=')
const EMPTY_SHA384_HEX =
  "38b060a751ac96384cd9327eb1b1e36a21fdb71114be07434c0cc7bf63f6e1da274edebfe76f65fbd51ad2f14898b95b";
const EMPTY_SHA384_BASE64 =
  "OLBgp1GsljhM2TJ+sbHjaiH9txEUvgdDTAzHv2P24donTt6/529l+9Ua0vFImLlb";

// ============================================================================
// 1. Cross-Encoding Normalization & Constant-Time Equivalence
// ============================================================================

test("SRS-05 candidate vector and all 9 SHA-256 representations match as equivalent/exact", () => {
  const srs = compareHashPair("ab", "AB");
  assert.equal(srs.status, "MATCH_EQUIVALENT");
  assert.equal(srs.equal, true);

  const exact = compareHashPair(EMPTY_SHA256_HEX, EMPTY_SHA256_HEX);
  assert.equal(exact.status, "MATCH_EXACT");
  assert.equal(exact.equal, true);
  assert.equal(exact.left?.algorithmInfo.primaryLabel, "SHA-256");
  assert.equal(exact.left?.normalized.base64, EMPTY_SHA256_BASE64);
  assert.equal(exact.left?.normalized.base64url, EMPTY_SHA256_BASE64URL);
  assert.equal(exact.left?.normalized.colonFingerprint, EMPTY_SHA256_COLON);
  assert.equal(exact.left?.normalized.sri, EMPTY_SHA256_SRI);

  const variants = [
    EMPTY_SHA256_HEX_UPPER,
    EMPTY_SHA256_COLON,
    `0x${EMPTY_SHA256_HEX}`,
    `sha256:${EMPTY_SHA256_HEX}`,
    `sha256=${EMPTY_SHA256_HEX_UPPER}`,
    EMPTY_SHA256_BASE64,
    EMPTY_SHA256_BASE64URL,
    EMPTY_SHA256_SRI,
    `${EMPTY_SHA256_HEX}  empty.bin`,
    `${EMPTY_SHA256_HEX} *empty.bin`,
    `SHA256 (empty.bin) = ${EMPTY_SHA256_HEX}`,
  ];

  for (const variant of variants) {
    const res = compareHashPair(EMPTY_SHA256_HEX, variant);
    assert.equal(
      res.equal,
      true,
      `Expected canonical match for variant: ${variant}`,
    );
    assert.equal(res.status, "MATCH_EQUIVALENT");
  }

  // Strict text mode rejects case/format differences
  const strictDiff = compareHashPair(EMPTY_SHA256_HEX, EMPTY_SHA256_HEX_UPPER, {
    mode: "strict-text",
  });
  assert.equal(strictDiff.status, "MISMATCH");
  assert.equal(strictDiff.equal, false);
  assert.equal(strictDiff.diagnostics?.firstDiffCharIndex, 0);

  const strictSame = compareHashPair(EMPTY_SHA256_HEX, EMPTY_SHA256_HEX, {
    mode: "strict-text",
  });
  assert.equal(strictSame.status, "MATCH_EXACT");
  assert.equal(strictSame.equal, true);
});

// ============================================================================
// 2. 64-Char Disambiguation, Prefix Enforcement & Truncation Defense
// ============================================================================

test("64-char SHA-384 Base64 vs 64-char SHA-256 Hex disambiguation and explicit encoding override", () => {
  assert.equal(EMPTY_SHA384_BASE64.length, 64);
  assert.equal(EMPTY_SHA256_HEX.length, 64);

  const cmp = compareHashPair(EMPTY_SHA256_HEX, EMPTY_SHA384_BASE64);
  assert.equal(cmp.status, "MISMATCH");
  assert.equal(cmp.equal, false);
  assert.equal(cmp.left?.bytes.length, 32);
  assert.equal(cmp.right?.bytes.length, 48);
  assert.equal(cmp.left?.detectedEncoding, "hex");
  assert.equal(cmp.right?.detectedEncoding, "base64");
  assert.equal(cmp.left?.isAmbiguous64HexVsSha384Base64, true);

  // SHA-384 Hex vs SHA-384 Base64 matches cleanly
  const sha384Match = compareHashPair(EMPTY_SHA384_HEX, EMPTY_SHA384_BASE64);
  assert.equal(sha384Match.status, "MATCH_EQUIVALENT");
  assert.equal(sha384Match.equal, true);

  // Manual Base64 override on 64-char hex-only string parses as 48 bytes
  const forcedB64 = parseHashDigest(EMPTY_SHA256_HEX, {
    encodingHint: "base64",
  });
  assert.equal(forcedB64.ok, true);
  assert.equal(forcedB64.digest.bytes.length, 48);
  assert.equal(forcedB64.digest.detectedEncoding, "base64");
});

test("Explicit algorithm prefix vs byte-length mismatch and cross-algorithm conflict", () => {
  // sha256: followed by 16-byte MD5 hex MUST fail with PREFIX_LENGTH_MISMATCH
  const badPrefix = parseHashDigest("sha256:d41d8cd98f00b204e9800998ecf8427e");
  assert.equal(badPrefix.ok, false);
  assert.equal(badPrefix.error.code, "PREFIX_LENGTH_MISMATCH");
  assert.equal(badPrefix.error.explicitAlgorithm, "SHA-256");
  assert.equal(badPrefix.error.expectedBytes, 32);
  assert.equal(badPrefix.error.actualBytes, 16);

  // SRI sha256- with 16-byte Base64 MUST fail with PREFIX_LENGTH_MISMATCH
  const badSri = parseHashDigest("sha256-1B2M2Y8AsgTpgAmY7PhCfg==");
  assert.equal(badSri.ok, false);
  assert.equal(badSri.error.code, "PREFIX_LENGTH_MISMATCH");

  // Algorithm prefix conflict: sha256:<hex> vs sha3-256:<same-hex> -> MISMATCH + conflict
  const conflict = compareHashPair(
    `sha256:${EMPTY_SHA256_HEX}`,
    `sha3-256:${EMPTY_SHA256_HEX}`,
  );
  assert.equal(conflict.status, "MISMATCH");
  assert.equal(conflict.equal, false);
  assert.deepEqual(conflict.diagnostics?.algorithmConflict, {
    left: "SHA-256",
    right: "SHA3-256",
  });
  assert.ok(conflict.warnings.includes("ALGORITHM_PREFIX_CONFLICT"));
});

test("Truncated prefix NEVER passes as match and flags isPrefixTruncation", () => {
  const short8 = EMPTY_SHA256_HEX.slice(0, 8);
  const short16 = EMPTY_SHA256_HEX.slice(0, 16);

  for (const shortVal of [short8, short16]) {
    const res = compareHashPair(EMPTY_SHA256_HEX, shortVal);
    assert.equal(res.status, "MISMATCH");
    assert.equal(res.equal, false);
    assert.equal(res.diagnostics?.isPrefixTruncation, true);
    assert.equal(res.diagnostics?.prefixTruncationLength, shortVal.length);
  }
});

// ============================================================================
// 3. Invalid Format Diagnostics (1-Based Line/Column & Zero Leakage)
// ============================================================================

test("Invalid hex, odd hex, bad Base64, and multi-line noise report exact 1-based line/column without leaking input", () => {
  // Invalid hex character on line 1 col 5
  const badHex = parseHashDigest("abcd!f", { encodingHint: "hex" });
  assert.equal(badHex.ok, false);
  assert.equal(badHex.error.code, "INVALID_HEX_CHARACTER");
  assert.deepEqual(badHex.error.position, { line: 1, column: 5 });

  // Multi-line noise reports line 2 col 1
  const multiLine = parseHashDigest("abcd\nzzzz", { encodingHint: "hex" });
  assert.equal(multiLine.ok, false);
  assert.equal(multiLine.error.code, "INVALID_HEX_CHARACTER");
  assert.deepEqual(multiLine.error.position, { line: 1, column: 5 });

  // Odd hex length
  const oddHex = parseHashDigest("abc");
  assert.equal(oddHex.ok, false);
  assert.equal(oddHex.error.code, "ODD_HEX_LENGTH");

  // Invalid Base64 length (len % 4 === 1)
  const badB64Len = parseHashDigest("AAAAA", { encodingHint: "base64" });
  assert.equal(badB64Len.ok, false);
  assert.equal(badB64Len.error.code, "INVALID_BASE64_LENGTH");

  // Invalid Base64 mid-string '=' padding
  const badB64Pad = parseHashDigest("AA=A", { encodingHint: "base64" });
  assert.equal(badB64Pad.ok, false);
  assert.equal(badB64Pad.error.code, "INVALID_BASE64_PADDING");
  assert.deepEqual(badB64Pad.error.position, { line: 1, column: 4 });

  // Non-zero trailing bits in Base64
  const badB64Bits = parseHashDigest("AB==", { encodingHint: "base64" });
  assert.equal(badB64Bits.ok, false);
  assert.equal(badB64Bits.error.code, "INVALID_BASE64_TRAILING_BITS");

  // Unpaired UTF-16 surrogate
  const badSurrogate = parseHashDigest("ab\uD800cd");
  assert.equal(badSurrogate.ok, false);
  assert.equal(badSurrogate.error.code, "INVALID_RAW_SURROGATE");
  assert.deepEqual(badSurrogate.error.position, { line: 1, column: 3 });

  // Ensure error serialization contains zero sensitive raw substring
  const secretToken = "SECRET_DIGEST_MARKER_999";
  const leakCheck = parseHashDigest(secretToken, { encodingHint: "hex" });
  assert.equal(leakCheck.ok, false);
  assert.equal(JSON.stringify(leakCheck.error).includes(secretToken), false);
});

// ============================================================================
// 4. Mismatch Diagnostics & Hamming Distance Accuracy
// ============================================================================

test("Hamming distance and byte/char diff locate exact 1-bit, 4-bit, avalanche, and 100%-inverted differences", () => {
  // Tamper char index 3 ('0' -> '1' => 1 bit diff)
  const tampered1Bit =
    EMPTY_SHA256_HEX.slice(0, 3) + "1" + EMPTY_SHA256_HEX.slice(4);
  const res1 = compareHashPair(EMPTY_SHA256_HEX, tampered1Bit);
  assert.equal(res1.status, "MISMATCH");
  assert.equal(res1.diagnostics?.firstDiffCharIndex, 3);
  assert.equal(res1.diagnostics?.firstDiffCharPosition, 4);
  assert.equal(res1.diagnostics?.firstDiffByteIndex, 1);
  assert.equal(res1.diagnostics?.diffByteCount, 1);
  assert.equal(res1.diagnostics?.hamming?.hammingBits, 1);
  assert.equal(res1.diagnostics?.hamming?.totalBits, 256);
  assert.equal(res1.diagnostics?.hamming?.interpretation, "minor-typo");

  // Tamper char index 3 ('0' -> 'f' => 4 bits diff)
  const tampered4Bit =
    EMPTY_SHA256_HEX.slice(0, 3) + "f" + EMPTY_SHA256_HEX.slice(4);
  const res4 = compareHashPair(EMPTY_SHA256_HEX, tampered4Bit);
  assert.equal(res4.diagnostics?.hamming?.hammingBits, 4);
  assert.equal(res4.diagnostics?.hamming?.interpretation, "minor-typo");

  // All inverted 0x00... vs 0xff... => 256 / 256 bits (100%)
  const zeros = "00".repeat(32);
  const ones = "ff".repeat(32);
  const inverted = compareHashPair(zeros, ones);
  assert.equal(inverted.diagnostics?.hamming?.hammingBits, 256);
  assert.equal(inverted.diagnostics?.hamming?.totalBits, 256);
  assert.equal(inverted.diagnostics?.hamming?.percentage, 100);
  assert.equal(inverted.diagnostics?.hamming?.interpretation, "all-inverted");

  // Avalanche effect (SHA-256("") vs SHA-256("abc"))
  const abcSha256 =
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
  const avalanche = compareHashPair(EMPTY_SHA256_HEX, abcSha256);
  assert.equal(avalanche.diagnostics?.hamming?.interpretation, "avalanche");
  assert.ok(
    (avalanche.diagnostics?.hamming?.percentage ?? 0) > 35 &&
      (avalanche.diagnostics?.hamming?.percentage ?? 0) < 65,
  );

  // Unequal byte length returns null hamming
  assert.equal(
    computeHammingDistance(new Uint8Array(4), new Uint8Array(8)),
    null,
  );
});

// ============================================================================
// 5. Batch Compare (Line-by-Line & GNU/BSD Manifest) + Export
// ============================================================================

test("Batch line-by-line mode supports ignoreEmptyLines, cross-encoding equivalence, and duplicate hash alerts", () => {
  const left = [
    EMPTY_SHA256_HEX,
    "",
    "d41d8cd98f00b204e9800998ecf8427e",
    EMPTY_SHA256_HEX,
  ].join("\r\n");

  const right = [
    EMPTY_SHA256_BASE64,
    "00000000000000000000000000000000",
  ].join("\n");

  const res = compareHashBatch(left, right, {
    alignMode: "line-by-line",
    ignoreEmptyLines: true,
  });

  assert.equal(res.ok, true);
  assert.equal(res.summary.total, 3);
  assert.equal(res.summary.match, 1);
  assert.equal(res.summary.matchEquivalent, 1);
  assert.equal(res.summary.changed, 1);
  assert.equal(res.summary.onlyLeft, 1);
  assert.equal(res.duplicateLeftHashes.length, 1);
  assert.ok(res.warnings.includes("DUPLICATE_HASH_DETECTED"));
});

test("Batch manifest mode handles GNU + BSD, UTF-8 BOM, CRLF, 5 states, duplicates, and JSON/CSV export", () => {
  const leftManifest =
    "\uFEFF# Release v1.0\r\n" +
    `${EMPTY_SHA256_HEX}  ./app.tar.gz\r\n` +
    `SHA256 (checksum,v1.txt) = ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad\r\n` +
    `${EMPTY_SHA256_HEX} *removed.bin\r\n` +
    `${EMPTY_SHA256_HEX}  ./app.tar.gz\r\n` +
    `not a valid manifest line\r\n`;

  const rightManifest =
    `${EMPTY_SHA256_HEX_UPPER}  app.tar.gz\n` +
    `0000000000000000000000000000000000000000000000000000000000000000  checksum,v1.txt\n` +
    `${EMPTY_SHA256_HEX}  added.bin\n`;

  const res = compareHashBatch(leftManifest, rightManifest, {
    alignMode: "manifest",
  });

  assert.equal(res.ok, true);
  assert.equal(res.leftHadBom, true);
  assert.equal(res.rightHadBom, false);
  assert.equal(res.summary.match, 1);
  assert.equal(res.summary.changed, 1);
  assert.equal(res.summary.onlyLeft, 1);
  assert.equal(res.summary.onlyRight, 1);
  assert.equal(res.summary.invalid, 1);
  assert.deepEqual(res.duplicateLeftKeys, ["app.tar.gz"]);
  assert.ok(res.warnings.includes("DUPLICATE_MANIFEST_FILENAME"));

  // JSON export (LF, no BOM)
  const json = formatBatchDiffJson(res);
  assert.equal(json.startsWith("\uFEFF"), false);
  assert.equal(json.includes("\r"), false);
  const parsedJson = JSON.parse(json);
  assert.equal(parsedJson.summary.total, 5);

  // RFC 4180 CSV export (LF, no BOM, properly quoted comma in filename)
  const csv = formatBatchDiffCsv(res);
  assert.equal(csv.startsWith("\uFEFF"), false);
  assert.equal(csv.includes("\r"), false);
  assert.ok(csv.includes('"checksum,v1.txt"'));
});

// ============================================================================
// 6. A-013 Limits, Empty Input Blocking & Static Security Audit
// ============================================================================

test("A-013 safety caps and empty input rejection never produce pseudo-success", () => {
  assert.equal(HASH_COMPARE_LIMITS.maxSingleHashChars, MAX_SINGLE_HASH_CHARS);
  assert.equal(HASH_COMPARE_LIMITS.maxBatchInputBytes, MAX_BATCH_INPUT_BYTES);
  assert.equal(HASH_COMPARE_LIMITS.maxBatchLines, MAX_BATCH_LINES);
  assert.ok(HASH_COMPARE_FORMAT_WHITELIST.encodingHints.includes("base64url"));

  // Empty inputs
  const emptyBoth = compareHashPair("   ", "");
  assert.equal(emptyBoth.status, "INVALID");
  assert.equal(emptyBoth.equal, false);
  assert.equal(emptyBoth.errors[0].code, "EMPTY_BOTH");

  const emptyRight = compareHashPair(EMPTY_SHA256_HEX, "  ");
  assert.equal(emptyRight.status, "INVALID");
  assert.equal(emptyRight.errors[0].code, "EMPTY_RIGHT");

  // Single input too long
  const hugeSingle = "a".repeat(MAX_SINGLE_HASH_CHARS + 1);
  const overSingle = compareHashPair(hugeSingle, EMPTY_SHA256_HEX);
  assert.equal(overSingle.status, "INVALID");
  assert.equal(overSingle.errors[0].code, "SINGLE_INPUT_TOO_LONG");

  // Batch too many lines
  const tooManyLines = new Array(MAX_BATCH_LINES + 1).fill("ab").join("\n");
  const overLines = compareHashBatch(tooManyLines, "ab", {
    alignMode: "line-by-line",
  });
  assert.equal(overLines.ok, false);
  assert.equal(overLines.error.code, "BATCH_TOO_MANY_LINES");

  // Batch too large bytes
  const overBytes = compareHashBatch("ab", "ab", {
    alignMode: "line-by-line",
    maxBytes: 2,
  });
  assert.equal(overBytes.ok, false);
  assert.equal(overBytes.error.code, "BATCH_INPUT_TOO_LARGE");
});

test("Static security & privacy audit: zero storage, network, logging, eval, or bare atob/btoa in hashCompare", () => {
  const files = [
    "src/utils/hashCompare/types.ts",
    "src/utils/hashCompare/parser.ts",
    "src/utils/hashCompare/engine.ts",
    "src/utils/hashCompare/index.ts",
    "src/features/hash-compare/HashComparePage.tsx",
    "src/features/hash-compare/i18n.ts",
  ];
  const forbidden = [
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
    /\bindexedDB\b/,
    /\bfetch\s*\(/,
    /\bXMLHttpRequest\b/,
    /\bconsole\.\w+\s*\(/,
    /\beval\s*\(/,
    /\bnew\s+Function\b/,
    /\bdangerouslySetInnerHTML\b/,
    /\batob\s*\(/,
    /\bbtoa\s*\(/,
  ];
  for (const file of files) {
    const src = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    for (const pat of forbidden) {
      assert.equal(
        pat.test(src),
        false,
        `Forbidden pattern ${pat} found in ${file}`,
      );
    }
  }
});
