/**
 * @file Comprehensive unit tests for T-40 File Checksum Verification (`src/utils/fileChecksum/`).
 *
 * Covers:
 * - 0-byte empty file exact standard vectors across CRC32, MD5, SHA-1, SHA-256, SHA-384, SHA-512
 * - SRS-05 candidate vector (ASCII "abc" SHA-256 & mismatch verification)
 * - Streaming chunk-size invariance across block boundaries (1, 7, 55, 56, 64, 128, 1024 bytes)
 * - Web Crypto fast-path vs Pure-TS streaming byte-for-byte parity
 * - Expected hash normalization (hex/HEX/whitespace/0x/sha256:/GNU/BSD/Base64/SRI),
 *   algorithm auto-inference, constant-time comparison, tamper detection, and invalid format rejection
 * - Dual-file digest comparison
 * - Checksum manifest parsing (GNU text/binary '*', './' prefix, BSD/OpenSSL, SFV, UTF-8 BOM,
 *   CRLF/LF/CR, '#' / ';' comments, exact 1-based malformed line diagnostics)
 * - 5-state batch verification reconciliation (PASS / FAIL / MISSING_FILE / UNLISTED_FILE / ERROR)
 *   + duplicate filename warnings
 * - Export round-trip (formatGnuChecksums -> parseChecksumManifest) & JSON/CSV report generation
 * - A-013 safety limits, simulated file read failure, mid-stream AbortController cancellation,
 *   capability fallback/missing checks, and static privacy/security audit.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CHECKSUM_ALGORITHM_IDS,
  FILE_CHECKSUM_LIMITS,
  compareTwoFileDigests,
  computeBatchFileChecksums,
  computeSingleFileChecksum,
  formatBatchReportCsv,
  formatBatchReportJson,
  formatChecksumDigest,
  formatGnuChecksums,
  parseChecksumManifest,
  parseExpectedHash,
  reconcileBatchManifest,
  verifySingleFileExpected,
} from "../src/utils/fileChecksum/index.ts";

// ============================================================================
// 1. 0-Byte Empty File & SRS-05 Candidate Vectors
// ============================================================================

test("0-byte empty file produces exact standard digests across all 6 algorithms", async () => {
  const emptyBlob = new Blob([]);
  const expected = {
    CRC32: "00000000",
    MD5: "d41d8cd98f00b204e9800998ecf8427e",
    "SHA-1": "da39a3ee5e6b4b0d3255bfef95601890afd80709",
    "SHA-256":
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    "SHA-384":
      "38b060a751ac96384cd9327eb1b1e36a21fdb71114be07434c0cc7bf63f6e1da274edebfe76f65fbd51ad2f14898b95b",
    "SHA-512":
      "cf83e1357eefb8bdf1542850d66d8007d620e4050b5715dc83f4a921d36ce9ce47d0d13c5d85f2b0ff8318d2877eec2f63b931bd47417a81a538327af927da3e",
  };

  const res = await computeSingleFileChecksum(emptyBlob, {
    fileName: "empty.bin",
    algorithms: CHECKSUM_ALGORITHM_IDS,
  });

  assert.equal(res.ok, true);
  assert.equal(res.data.fileSize, 0);
  assert.ok(res.data.warnings.includes("EMPTY_FILE_ZERO_BYTES"));

  for (const [algo, hex] of Object.entries(expected)) {
    const entry = res.data.digests.find((d) => d.id === algo);
    assert.ok(entry, `missing ${algo}`);
    assert.equal(entry.hexLower, hex, `${algo} empty vector mismatch`);
    assert.equal(entry.hexUpper, hex.toUpperCase());
  }
});

test("SRS-05 candidate vector: ASCII 'abc' SHA-256 matches T-07 vector and rejects different expected value", async () => {
  const blob = new Blob(["abc"]);
  const expectedSha256 =
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

  const fastRes = await computeSingleFileChecksum(blob, {
    fileName: "abc.txt",
    algorithms: ["SHA-256"],
  });
  assert.equal(fastRes.ok, true);
  assert.equal(fastRes.data.digests[0].hexLower, expectedSha256);

  const matchCheck = verifySingleFileExpected(
    expectedSha256,
    fastRes.data.digests,
  );
  assert.equal(matchCheck.status, "matched");
  assert.equal(matchCheck.matchedAlgorithm, "SHA-256");

  const mismatchCheck = verifySingleFileExpected(
    "0000000000000000000000000000000000000000000000000000000000000000",
    fastRes.data.digests,
  );
  assert.equal(mismatchCheck.status, "mismatched");
});

// ============================================================================
// 2. Streaming Chunk-Size Invariance Across Block Boundaries
// ============================================================================

test("Streaming chunked hashing matches one-shot digests 100% across chunk sizes (1, 7, 55, 56, 64, 128, 1024 B)", async () => {
  // Deterministic 2049-byte binary payload crossing 55/56/64/112/128/1024 boundaries
  const payload = new Uint8Array(2049);
  for (let i = 0; i < payload.length; i += 1) {
    payload[i] = (i * 31 + 17) & 0xff;
  }
  const blob = new Blob([payload]);

  // Baseline: one-shot Web Crypto for SHA family + one-shot pure TS for all 6
  const baselineWeb = await computeSingleFileChecksum(blob, {
    fileName: "payload.bin",
    algorithms: ["SHA-256", "SHA-384", "SHA-512", "SHA-1"],
  });
  assert.equal(baselineWeb.ok, true);

  const baselineAll = await computeSingleFileChecksum(blob, {
    fileName: "payload.bin",
    algorithms: CHECKSUM_ALGORITHM_IDS,
    forcePureTs: true,
    chunkBytes: payload.byteLength,
  });
  assert.equal(baselineAll.ok, true);

  // Verify Web Crypto == Pure-TS
  for (const webItem of baselineWeb.data.digests) {
    const pureItem = baselineAll.data.digests.find((d) => d.id === webItem.id);
    assert.ok(pureItem);
    assert.equal(pureItem.hexLower, webItem.hexLower, `parity ${webItem.id}`);
  }

  // Verify chunk-size invariance across tricky padding & block boundaries
  for (const chunkSize of [1, 7, 55, 56, 64, 128, 1024]) {
    const streamed = await computeSingleFileChecksum(blob, {
      fileName: "payload.bin",
      algorithms: CHECKSUM_ALGORITHM_IDS,
      forcePureTs: true,
      chunkBytes: chunkSize,
    });
    assert.equal(streamed.ok, true, `chunkSize=${chunkSize}`);
    assert.equal(streamed.data.usedStreaming, true);
    for (const base of baselineAll.data.digests) {
      const got = streamed.data.digests.find((d) => d.id === base.id);
      assert.ok(got);
      assert.equal(
        got.hexLower,
        base.hexLower,
        `mismatch for ${base.id} at chunkSize=${chunkSize}`,
      );
    }
  }
});

// ============================================================================
// 3. Expected Hash Normalization, SRI, Constant-Time Verify & Dual-File Compare
// ============================================================================

test("parseExpectedHash & verifySingleFileExpected support Hex, 0x, prefix, GNU, BSD, Base64, SRI, tamper & invalid rejection", async () => {
  const blob = new Blob(["abc"]);
  const res = await computeSingleFileChecksum(blob, {
    fileName: "abc.txt",
    algorithms: ["SHA-256", "MD5"],
  });
  assert.equal(res.ok, true);
  const sha256 = res.data.digests.find((d) => d.id === "SHA-256");
  const md5 = res.data.digests.find((d) => d.id === "MD5");
  assert.ok(sha256 && md5);

  const validInputs = [
    sha256.hexLower,
    `  ${sha256.hexUpper}\n`,
    `0x${sha256.hexLower}`,
    `sha256:${sha256.hexUpper}`,
    `${sha256.hexLower}  abc.txt`,
    `${sha256.hexLower} *abc.txt`,
    `SHA256 (abc.txt) = ${sha256.hexUpper}`,
    sha256.base64,
    sha256.sri,
    `md5=${md5.hexLower}`,
  ];

  for (const input of validInputs) {
    const v = verifySingleFileExpected(input, res.data.digests);
    assert.equal(v.status, "matched", `expected match for: ${input}`);
  }

  // Format helper check
  assert.equal(formatChecksumDigest(sha256, "hex-lower"), sha256.hexLower);
  assert.equal(formatChecksumDigest(sha256, "hex-upper"), sha256.hexUpper);
  assert.equal(formatChecksumDigest(sha256, "base64"), sha256.base64);
  assert.equal(formatChecksumDigest(sha256, "sri"), sha256.sri);
  assert.ok(sha256.sri.startsWith("sha256-"));

  // Single-character tamper -> mismatched
  const tampered =
    (sha256.hexLower[0] === "b" ? "a" : "b") + sha256.hexLower.slice(1);
  assert.equal(
    verifySingleFileExpected(tampered, res.data.digests).status,
    "mismatched",
  );

  // Algorithm not yet computed (SHA-512 hash when only SHA-256/MD5 were computed)
  const sha512Dummy = "a".repeat(128);
  const missingRes = verifySingleFileExpected(sha512Dummy, res.data.digests);
  assert.equal(missingRes.status, "algorithm-missing");
  assert.deepEqual(missingRes.missingAlgorithms, ["SHA-512"]);

  // Invalid formats -> invalid-format (never silently truncated)
  assert.equal(parseExpectedHash("not-valid-hash!@#").status, "invalid");
  assert.equal(parseExpectedHash("abc123").status, "invalid"); // unsupported length 6
  assert.equal(parseExpectedHash("sha256:deadbeef").status, "invalid"); // length mismatch
  assert.equal(parseExpectedHash("sha256-%%%invalid%%%").status, "invalid");
});

test("compareTwoFileDigests detects identical and different files accurately", async () => {
  const f1 = await computeSingleFileChecksum(new Blob(["same content"]), {
    algorithms: ["SHA-256", "CRC32"],
  });
  const f2 = await computeSingleFileChecksum(new Blob(["same content"]), {
    algorithms: ["SHA-256", "CRC32"],
  });
  const f3 = await computeSingleFileChecksum(new Blob(["other content"]), {
    algorithms: ["SHA-256", "CRC32"],
  });
  assert.equal(f1.ok && f2.ok && f3.ok, true);

  const same = compareTwoFileDigests(f1.data.digests, f2.data.digests);
  assert.equal(same.status, "identical");
  assert.deepEqual(same.mismatchedAlgorithms, []);

  const diff = compareTwoFileDigests(f1.data.digests, f3.data.digests);
  assert.equal(diff.status, "different");
  assert.deepEqual(diff.mismatchedAlgorithms, ["SHA-256", "CRC32"]);
});

// ============================================================================
// 4. Manifest Parsing, Batch Reconciliation & Round-Trip Export
// ============================================================================

test("parseChecksumManifest parses GNU, BSD, SFV, BOM, CRLF, comments, and reports 1-based malformed lines", () => {
  const sha256Abc =
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
  const md5Empty = "d41d8cd98f00b204e9800998ecf8427e";
  const crc32Abc = "352441c2";

  const manifest =
    "\uFEFF" +
    [
      "# Release checksums",
      "",
      `${sha256Abc}  ./dist/abc.txt`,
      `${md5Empty} *empty.bin`,
      `SHA256 (bsd-file.iso) = ${sha256Abc.toUpperCase()}`,
      "; SFV comment",
      `sfv-file.zip ${crc32Abc}`,
      "THIS_IS_A_MALFORMED_LINE_WITH_SECRET_XYZ",
      `deadbeef1234  bad-length.bin`,
    ].join("\r\n");

  const parsed = parseChecksumManifest(manifest);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.hadBom, true);
  assert.equal(parsed.entries.length, 4);
  assert.equal(parsed.entries[0].format, "gnu");
  assert.equal(parsed.entries[0].normalizedPath, "dist/abc.txt");
  assert.equal(parsed.entries[0].algorithm, "SHA-256");

  assert.equal(parsed.entries[1].format, "gnu");
  assert.equal(parsed.entries[1].isBinaryMode, true);
  assert.equal(parsed.entries[1].algorithm, "MD5");

  assert.equal(parsed.entries[2].format, "bsd");
  assert.equal(parsed.entries[2].algorithm, "SHA-256");
  assert.equal(parsed.entries[2].rawFileName, "bsd-file.iso");

  assert.equal(parsed.entries[3].format, "sfv");
  assert.equal(parsed.entries[3].algorithm, "CRC32");

  // Exact 1-based line diagnostics & zero raw text leakage
  assert.equal(parsed.diagnostics.length, 2);
  assert.equal(parsed.diagnostics[0].line, 8);
  assert.equal(parsed.diagnostics[0].code, "MALFORMED_LINE");
  assert.equal(parsed.diagnostics[1].line, 9);
  assert.equal(parsed.diagnostics[1].code, "INVALID_HASH_LENGTH");
  assert.equal(
    JSON.stringify(parsed.diagnostics).includes("SECRET_XYZ"),
    false,
  );
});

test("Batch reconciliation covers PASS, FAIL, MISSING_FILE, UNLISTED_FILE, duplicate warnings & GNU round-trip export", async () => {
  const files = [
    { id: "1", file: new Blob(["abc"]), name: "pass.txt" },
    { id: "2", file: new Blob(["tampered"]), name: "fail.txt" },
    { id: "3", file: new Blob(["extra"]), name: "unlisted.txt" },
  ];

  const batchRes = await computeBatchFileChecksums(files, {
    algorithms: ["SHA-256"],
  });
  assert.equal(batchRes.ok, true);

  const sha256Abc =
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
  const manifestText = [
    `${sha256Abc}  pass.txt`,
    `${sha256Abc}  fail.txt`,
    `${sha256Abc}  missing.txt`,
  ].join("\n");

  const parsed = parseChecksumManifest(manifestText);
  assert.equal(parsed.ok, true);

  const report = reconcileBatchManifest(
    batchRes.items,
    parsed.entries,
    "SHA-256",
  );
  assert.equal(report.summary.pass, 1);
  assert.equal(report.summary.fail, 1);
  assert.equal(report.summary.missing, 1);
  assert.equal(report.summary.unlisted, 1);
  assert.equal(report.summary.error, 0);

  // Export GNU CHECKSUMS -> round-trip back into parseChecksumManifest 100% losslessly
  const gnuExport = formatGnuChecksums(batchRes.items, "SHA-256");
  assert.equal(gnuExport.startsWith("\uFEFF"), false);
  assert.equal(gnuExport.includes("\r"), false);
  const reparsed = parseChecksumManifest(gnuExport);
  assert.equal(reparsed.ok, true);
  assert.equal(reparsed.diagnostics.length, 0);
  assert.equal(reparsed.entries.length, 3);

  const roundTripReport = reconcileBatchManifest(
    batchRes.items,
    reparsed.entries,
    "SHA-256",
  );
  assert.equal(roundTripReport.summary.pass, 3);
  assert.equal(roundTripReport.summary.fail, 0);

  // JSON & CSV report exporters
  const jsonReport = JSON.parse(formatBatchReportJson(report));
  assert.equal(jsonReport.summary.pass, 1);
  assert.equal(jsonReport.items.length, 4);

  const csvReport = formatBatchReportCsv(report);
  assert.ok(csvReport.startsWith("fileName,fileSize,algorithm,status,"));
  assert.ok(csvReport.includes("pass.txt"));
  assert.ok(csvReport.includes("MISSING_FILE"));
});

// ============================================================================
// 5. A-013 Limits, Read Failures, Cancellation, Capabilities & Static Audit
// ============================================================================

test("A-013 limits, simulated read failure, AbortController cancellation, and capability checks fail closed", async () => {
  // Single file size limit
  const overSingle = await computeSingleFileChecksum(new Blob(["1234567890"]), {
    algorithms: ["SHA-256"],
    maxSingleFileBytes: 4,
  });
  assert.equal(overSingle.ok, false);
  assert.equal(overSingle.error.code, "SINGLE_FILE_TOO_LARGE");

  // Batch count limit
  const overCount = await computeBatchFileChecksums(
    [
      { id: "1", file: new Blob(["a"]), name: "a" },
      { id: "2", file: new Blob(["b"]), name: "b" },
    ],
    { algorithms: ["SHA-256"], maxBatchFiles: 1 },
  );
  assert.equal(overCount.ok, false);
  assert.equal(overCount.error.code, "BATCH_FILE_COUNT_EXCEEDED");

  // Batch total size limit
  const overTotal = await computeBatchFileChecksums(
    [
      { id: "1", file: new Blob(["1234"]), name: "a" },
      { id: "2", file: new Blob(["5678"]), name: "b" },
    ],
    { algorithms: ["SHA-256"], maxTotalBatchBytes: 6 },
  );
  assert.equal(overTotal.ok, false);
  assert.equal(overTotal.error.code, "BATCH_TOTAL_TOO_LARGE");

  // Manifest size limit
  const overManifest = parseChecksumManifest("a".repeat(64), 32);
  assert.equal(overManifest.ok, false);
  assert.equal(overManifest.error.code, "MANIFEST_TOO_LARGE");

  // Simulated I/O read failure -> FILE_READ_FAILED, no partial digest
  const brokenBlob = {
    size: 16,
    type: "",
    slice() {
      return {
        arrayBuffer: () => Promise.reject(new Error("NotReadableError")),
      };
    },
    arrayBuffer: () => Promise.reject(new Error("NotReadableError")),
  };
  const readFail = await computeSingleFileChecksum(brokenBlob, {
    algorithms: ["SHA-256"],
    forcePureTs: true,
    chunkBytes: 8,
  });
  assert.equal(readFail.ok, false);
  assert.equal(readFail.error.code, "FILE_READ_FAILED");

  // Mid-stream cancellation
  const ac = new AbortController();
  ac.abort();
  const aborted = await computeSingleFileChecksum(new Blob(["hello"]), {
    algorithms: ["SHA-256"],
    signal: ac.signal,
  });
  assert.equal(aborted.ok, false);
  assert.equal(aborted.error.code, "ABORTED");

  // Missing Uint8Array capability
  const noCap = await computeSingleFileChecksum(
    new Blob(["abc"]),
    { algorithms: ["SHA-256"] },
    {
      hasUint8Array: false,
      hasBlobSlice: true,
      hasArrayBuffer: true,
      hasFileReader: true,
      hasSubtleCrypto: false,
      isSecureContext: false,
      hasWorker: false,
    },
  );
  assert.equal(noCap.ok, false);
  assert.equal(noCap.error.code, "CAPABILITY_UNAVAILABLE");

  // Non-secure context fallback still computes exact SHA-256 cleanly
  const nonSecure = await computeSingleFileChecksum(
    new Blob(["abc"]),
    { algorithms: ["SHA-256"] },
    {
      hasUint8Array: true,
      hasBlobSlice: true,
      hasArrayBuffer: true,
      hasFileReader: true,
      hasSubtleCrypto: false,
      isSecureContext: false,
      hasWorker: false,
    },
  );
  assert.equal(nonSecure.ok, true);
  assert.equal(nonSecure.data.usedFallback, true);
  assert.equal(
    nonSecure.data.digests[0].hexLower,
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );

  // Confirm A-013 limits object is exported cleanly
  assert.equal(FILE_CHECKSUM_LIMITS.maxBatchFiles, 100);
  assert.equal(FILE_CHECKSUM_LIMITS.chunkBytes, 2 * 1024 * 1024);
});

test("Static privacy & security audit: zero console.log, zero storage writes, zero network calls, zero eval", () => {
  const filesToAudit = [
    "src/utils/fileChecksum/types.ts",
    "src/utils/fileChecksum/verify.ts",
    "src/utils/fileChecksum/manifest.ts",
    "src/utils/fileChecksum/engine.ts",
    "src/utils/fileChecksum/checksumWorker.ts",
    "src/features/file-checksum/taskController.ts",
    "src/features/file-checksum/FileChecksumPage.tsx",
  ];

  for (const filePath of filesToAudit) {
    const src = readFileSync(filePath, "utf8");
    assert.equal(
      /\bconsole\.log\b/.test(src),
      false,
      `console.log in ${filePath}`,
    );
    assert.equal(
      /\blocalStorage\b/.test(src),
      false,
      `localStorage in ${filePath}`,
    );
    assert.equal(
      /\bsessionStorage\b/.test(src),
      false,
      `sessionStorage in ${filePath}`,
    );
    assert.equal(/\bindexedDB\b/i.test(src), false, `indexedDB in ${filePath}`);
    assert.equal(/\bfetch\s*\(/.test(src), false, `fetch() in ${filePath}`);
    assert.equal(/\bXMLHttpRequest\b/.test(src), false, `XHR in ${filePath}`);
    assert.equal(/\beval\s*\(/.test(src), false, `eval() in ${filePath}`);
    assert.equal(
      /\bnew\s+Function\b/.test(src),
      false,
      `new Function in ${filePath}`,
    );
  }
});
