/**
 * @file Type definitions, A-013 candidate safety limits, and A-016 testable
 * whitelists for T-40 File Checksum Verification (FEAT-T-40).
 *
 * Pure local in-memory contract:
 * - Error objects NEVER embed raw file contents, filenames, digests, or manifest lines.
 * - Reuses algorithm definitions from `src/utils/hashTool/types.ts` to stay consistent
 *   with T-07 while keeping T-40's file-verification & manifest domain cleanly decoupled.
 */

import type {
  AlgorithmSecurityTier,
  ComputeBackend,
  HashAlgorithmId,
} from "../hashTool/types.ts";

export type { AlgorithmSecurityTier, ComputeBackend, HashAlgorithmId };

// ============================================================================
// A-013 Candidate Safety Limits (pending formal threshold freeze per Q-03)
// ============================================================================

/** Candidate single-file size cap: 2 GiB (read via O(CHUNK_SIZE) streaming, never whole-file RAM). */
export const MAX_SINGLE_FILE_BYTES = 2 * 1024 * 1024 * 1024;
/** Candidate maximum number of files in a single batch verification session. */
export const MAX_BATCH_FILES = 100;
/** Candidate total byte cap across all files in a batch session: 4 GiB. */
export const MAX_TOTAL_BATCH_BYTES = 4 * 1024 * 1024 * 1024;
/** Candidate manifest text / checksum file size cap: 2 MiB. */
export const MAX_MANIFEST_BYTES = 2 * 1024 * 1024;
/** Streaming chunk size: 2 MiB per slice read to maintain constant O(chunk) memory. */
export const HASH_CHUNK_BYTES = 2 * 1024 * 1024;
/** Threshold below which Web Crypto subtle.digest fast path may be used in secure contexts: 16 MiB. */
export const SUBTLE_FAST_PATH_BYTES = 16 * 1024 * 1024;

export const FILE_CHECKSUM_LIMITS = {
  maxSingleFileBytes: MAX_SINGLE_FILE_BYTES,
  maxBatchFiles: MAX_BATCH_FILES,
  maxTotalBatchBytes: MAX_TOTAL_BATCH_BYTES,
  maxManifestBytes: MAX_MANIFEST_BYTES,
  chunkBytes: HASH_CHUNK_BYTES,
  subtleFastPathBytes: SUBTLE_FAST_PATH_BYTES,
} as const;

// ============================================================================
// A-016 Testable Whitelists (Algorithms, Output Formats, Manifest Formats)
// ============================================================================

export type ChecksumOutputFormat = "hex-lower" | "hex-upper" | "base64" | "sri";

export type ManifestFormatId = "gnu" | "bsd" | "sfv";

export interface ChecksumAlgorithmSpec {
  readonly id: HashAlgorithmId;
  readonly label: string;
  readonly bits: number;
  readonly hexLength: number;
  readonly byteLength: number;
  readonly tier: AlgorithmSecurityTier;
  readonly webCryptoName: "SHA-256" | "SHA-384" | "SHA-512" | "SHA-1" | null;
  readonly sriPrefix: "sha256" | "sha384" | "sha512" | null;
  readonly gnuSumsFilename: string;
  readonly extension: string;
  readonly defaultSelected: boolean;
}

export const CHECKSUM_ALGORITHMS: readonly ChecksumAlgorithmSpec[] = [
  {
    id: "SHA-256",
    label: "SHA-256",
    bits: 256,
    hexLength: 64,
    byteLength: 32,
    tier: "recommended",
    webCryptoName: "SHA-256",
    sriPrefix: "sha256",
    gnuSumsFilename: "SHA256SUMS.txt",
    extension: ".sha256",
    defaultSelected: true,
  },
  {
    id: "SHA-384",
    label: "SHA-384",
    bits: 384,
    hexLength: 96,
    byteLength: 48,
    tier: "recommended",
    webCryptoName: "SHA-384",
    sriPrefix: "sha384",
    gnuSumsFilename: "SHA384SUMS.txt",
    extension: ".sha384",
    defaultSelected: false,
  },
  {
    id: "SHA-512",
    label: "SHA-512",
    bits: 512,
    hexLength: 128,
    byteLength: 64,
    tier: "recommended",
    webCryptoName: "SHA-512",
    sriPrefix: "sha512",
    gnuSumsFilename: "SHA512SUMS.txt",
    extension: ".sha512",
    defaultSelected: false,
  },
  {
    id: "SHA-1",
    label: "SHA-1",
    bits: 160,
    hexLength: 40,
    byteLength: 20,
    tier: "legacy",
    webCryptoName: "SHA-1",
    sriPrefix: null,
    gnuSumsFilename: "SHA1SUMS.txt",
    extension: ".sha1",
    defaultSelected: false,
  },
  {
    id: "MD5",
    label: "MD5",
    bits: 128,
    hexLength: 32,
    byteLength: 16,
    tier: "legacy",
    webCryptoName: null,
    sriPrefix: null,
    gnuSumsFilename: "MD5SUMS.txt",
    extension: ".md5",
    defaultSelected: false,
  },
  {
    id: "CRC32",
    label: "CRC32",
    bits: 32,
    hexLength: 8,
    byteLength: 4,
    tier: "checksum",
    webCryptoName: null,
    sriPrefix: null,
    gnuSumsFilename: "CRC32SUMS.txt",
    extension: ".crc32",
    defaultSelected: false,
  },
] as const;

export const CHECKSUM_ALGORITHM_IDS: readonly HashAlgorithmId[] =
  CHECKSUM_ALGORITHMS.map((a) => a.id);

export const DEFAULT_CHECKSUM_ALGORITHMS: readonly HashAlgorithmId[] = [
  "SHA-256",
];

export const DEFAULT_OUTPUT_FORMAT: ChecksumOutputFormat = "hex-lower";

export const SUPPORTED_MANIFEST_FORMATS: readonly ManifestFormatId[] = [
  "gnu",
  "bsd",
  "sfv",
];

export function getChecksumAlgorithmSpec(
  id: HashAlgorithmId,
): ChecksumAlgorithmSpec {
  const found = CHECKSUM_ALGORITHMS.find((a) => a.id === id);
  if (!found) {
    return CHECKSUM_ALGORITHMS[0];
  }
  return found;
}

export function inferAlgorithmsByHexLength(
  hexLength: number,
): HashAlgorithmId[] {
  return CHECKSUM_ALGORITHMS.filter((a) => a.hexLength === hexLength).map(
    (a) => a.id,
  );
}

// ============================================================================
// Capabilities, Errors & Warnings (Zero Sensitive Data Leakage)
// ============================================================================

export interface FileChecksumCapabilities {
  hasUint8Array: boolean;
  hasBlobSlice: boolean;
  hasArrayBuffer: boolean;
  hasFileReader: boolean;
  hasSubtleCrypto: boolean;
  isSecureContext: boolean;
  hasWorker: boolean;
}

export type FileChecksumErrorCode =
  | "CAPABILITY_UNAVAILABLE"
  | "FILE_API_UNAVAILABLE"
  | "NO_FILE_SELECTED"
  | "NO_ALGORITHM_SELECTED"
  | "SINGLE_FILE_TOO_LARGE"
  | "BATCH_FILE_COUNT_EXCEEDED"
  | "BATCH_TOTAL_TOO_LARGE"
  | "MANIFEST_TOO_LARGE"
  | "FILE_READ_FAILED"
  | "ABORTED"
  | "COMPUTE_FAILED";

export interface FileChecksumError {
  code: FileChecksumErrorCode;
  maxBytes?: number;
  actualBytes?: number;
  maxFiles?: number;
  actualFiles?: number;
}

export type FileChecksumWarningCode =
  | "WEB_CRYPTO_FALLBACK"
  | "WEAK_ALGORITHM_SELECTED"
  | "EMPTY_FILE_ZERO_BYTES";

// ============================================================================
// Progress & Single-File Result DTOs
// ============================================================================

export interface ChecksumProgressInfo {
  processedBytes: number;
  totalBytes: number;
  percent: number;
  speedBytesPerSec: number;
  currentFileIndex: number;
  totalFiles: number;
  currentFileName: string;
}

export interface ChecksumDigestEntry {
  id: HashAlgorithmId;
  label: string;
  bits: number;
  tier: AlgorithmSecurityTier;
  backend: ComputeBackend;
  hexLower: string;
  hexUpper: string;
  base64: string;
  /** Standard SRI string (e.g. sha256-<base64>) for SHA-256/384/512, or prefixed fallback. */
  sri: string;
  /** True only for W3C standard SRI algorithms (SHA-256, SHA-384, SHA-512). */
  isStandardSri: boolean;
}

export interface SingleFileChecksumData {
  fileName: string;
  fileSize: number;
  lastModified: number;
  mimeType: string;
  digests: ChecksumDigestEntry[];
  durationMs: number;
  usedFallback: boolean;
  usedStreaming: boolean;
  warnings: FileChecksumWarningCode[];
}

export type SingleFileChecksumOutcome =
  | { ok: true; data: SingleFileChecksumData }
  | { ok: false; error: FileChecksumError };

// ============================================================================
// Expected Hash Normalization & Constant-Time Verification DTOs
// ============================================================================

export type ExpectedHashInvalidReason =
  | "INVALID_CHARACTERS"
  | "UNSUPPORTED_LENGTH"
  | "ALGORITHM_LENGTH_MISMATCH"
  | "INVALID_BASE64";

export type ExpectedHashParseResult =
  | { status: "empty" }
  | {
      status: "valid";
      hexLower: string;
      inputKind: "hex" | "base64" | "sri" | "gnu-line" | "bsd-line";
      inferredAlgorithms: HashAlgorithmId[];
      explicitAlgorithm: HashAlgorithmId | null;
      extractedFileName: string | null;
    }
  | {
      status: "invalid";
      reason: ExpectedHashInvalidReason;
      explicitAlgorithm?: HashAlgorithmId;
      actualHexLength?: number;
      expectedHexLength?: number;
    };

export type SingleVerifyStatus =
  | "idle"
  | "matched"
  | "mismatched"
  | "algorithm-missing"
  | "invalid-format";

export interface SingleVerifyResult {
  status: SingleVerifyStatus;
  matchedAlgorithm: HashAlgorithmId | null;
  inferredAlgorithms: HashAlgorithmId[];
  missingAlgorithms: HashAlgorithmId[];
  expectedHexLower: string | null;
  actualHexLower: string | null;
  extractedFileName: string | null;
  invalidReason?: ExpectedHashInvalidReason;
  explicitAlgorithm?: HashAlgorithmId;
  actualHexLength?: number;
  expectedHexLength?: number;
}

// ============================================================================
// Checksum Manifest Parsing & Batch Verification DTOs
// ============================================================================

export type ManifestLineErrorCode =
  | "MALFORMED_LINE"
  | "INVALID_HASH_LENGTH"
  | "ALGORITHM_LENGTH_MISMATCH"
  | "EMPTY_FILENAME";

export interface ManifestLineDiagnostic {
  /** 1-based line number in the manifest text. */
  line: number;
  code: ManifestLineErrorCode;
}

export interface ManifestEntry {
  /** 1-based line number in the manifest text. */
  line: number;
  format: ManifestFormatId;
  algorithm: HashAlgorithmId;
  expectedHexLower: string;
  /** Original display filename from manifest (cleaned of binary '*' marker). */
  rawFileName: string;
  /** Normalized path for matching (forward slashes, no leading './'). */
  normalizedPath: string;
  /** Basename for fallback matching when paths differ. */
  baseName: string;
  isBinaryMode: boolean;
}

export interface ManifestParseResult {
  ok: true;
  entries: ManifestEntry[];
  diagnostics: ManifestLineDiagnostic[];
  hadBom: boolean;
  totalLines: number;
  skippedLines: number;
  duplicateNames: string[];
  detectedFormats: ManifestFormatId[];
}

export interface ManifestParseFailure {
  ok: false;
  error: FileChecksumError;
}

export type ManifestParseOutcome = ManifestParseResult | ManifestParseFailure;

export interface BatchFileInput {
  id: string;
  file: Blob;
  name: string;
  relativePath?: string;
}

export interface BatchFileComputedItem {
  fileId: string;
  fileName: string;
  normalizedPath: string;
  baseName: string;
  fileSize: number;
  ok: boolean;
  digests: ChecksumDigestEntry[];
  errorCode?: FileChecksumErrorCode;
  durationMs: number;
}

export type BatchComputeOutcome =
  | {
      ok: true;
      items: BatchFileComputedItem[];
      totalBytes: number;
      durationMs: number;
      usedFallback: boolean;
    }
  | {
      ok: false;
      error: FileChecksumError;
    };

export type BatchVerifyRowStatus =
  | "PASS"
  | "FAIL"
  | "MISSING_FILE"
  | "UNLISTED_FILE"
  | "ERROR";

export interface BatchVerifyRow {
  rowId: string;
  fileName: string;
  fileSize: number | null;
  algorithm: HashAlgorithmId | null;
  actualHexLower: string | null;
  expectedHexLower: string | null;
  status: BatchVerifyRowStatus;
  manifestLine: number | null;
  errorCode?: FileChecksumErrorCode | "ALGORITHM_NOT_COMPUTED";
  warnings: ("DUPLICATE_MANIFEST_ENTRY" | "DUPLICATE_UPLOADED_FILE")[];
}

export interface BatchVerifySummary {
  total: number;
  pass: number;
  fail: number;
  missing: number;
  unlisted: number;
  error: number;
}

export interface BatchVerifyReport {
  rows: BatchVerifyRow[];
  summary: BatchVerifySummary;
  duplicateWarnings: string[];
}
