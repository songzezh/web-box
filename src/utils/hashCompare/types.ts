/**
 * @file Type definitions, A-013 candidate limits, and A-016 explicit whitelist
 * for T-43 Hash Result Comparison (`FEAT-T-43`).
 *
 * Security & privacy contract:
 * - Pure in-memory types; zero persistence, zero network requests, zero logging.
 * - Error objects carry structured codes and 1-based positions only (never raw digest text).
 */

export const MAX_SINGLE_HASH_CHARS = 4096;
export const MAX_BATCH_INPUT_BYTES = 2 * 1024 * 1024; // 2 MiB
export const MAX_BATCH_LINES = 5000;

export const HASH_COMPARE_LIMITS = {
  maxSingleHashChars: MAX_SINGLE_HASH_CHARS,
  maxBatchInputBytes: MAX_BATCH_INPUT_BYTES,
  maxBatchLines: MAX_BATCH_LINES,
} as const;

export type EncodingHint = "auto" | "hex" | "base64" | "base64url";
export type DetectedEncoding = "hex" | "base64" | "base64url";
export type CompareMode = "canonical" | "strict-text";
export type BatchAlignMode = "manifest" | "line-by-line";
export type BatchExportFormat = "json" | "csv";

export type WrapperKind =
  | "raw"
  | "colon-fingerprint"
  | "dash-fingerprint"
  | "space-fingerprint"
  | "0x-prefix"
  | "algo-prefix"
  | "sri"
  | "gnu-line"
  | "bsd-line";

export type AlgorithmSecurityTier =
  | "recommended"
  | "legacy-weak"
  | "non-crypto"
  | "custom";

/**
 * Explicit A-016 testable whitelist of supported formats and modes.
 */
export const HASH_COMPARE_FORMAT_WHITELIST = {
  encodingHints: ["auto", "hex", "base64", "base64url"] as const,
  compareModes: ["canonical", "strict-text"] as const,
  batchAlignModes: ["manifest", "line-by-line"] as const,
  exportFormats: ["json", "csv"] as const,
  wrappers: [
    "raw",
    "colon-fingerprint",
    "dash-fingerprint",
    "space-fingerprint",
    "0x-prefix",
    "algo-prefix",
    "sri",
    "gnu-line",
    "bsd-line",
  ] as const,
  knownByteLengths: [4, 16, 20, 28, 32, 48, 64] as const,
} as const;

export interface HashPosition {
  /** 1-based line number */
  line: number;
  /** 1-based Unicode code-point column */
  column: number;
}

export type HashCompareErrorCode =
  | "EMPTY_LEFT"
  | "EMPTY_RIGHT"
  | "EMPTY_BOTH"
  | "SINGLE_INPUT_TOO_LONG"
  | "BATCH_INPUT_TOO_LARGE"
  | "BATCH_TOO_MANY_LINES"
  | "INVALID_RAW_SURROGATE"
  | "INVALID_HEX_CHARACTER"
  | "ODD_HEX_LENGTH"
  | "INVALID_BASE64_CHARACTER"
  | "INVALID_BASE64_LENGTH"
  | "INVALID_BASE64_PADDING"
  | "INVALID_BASE64_TRAILING_BITS"
  | "PREFIX_LENGTH_MISMATCH"
  | "EMPTY_DIGEST_AFTER_PREFIX"
  | "INVALID_FORMAT";

export interface HashCompareError {
  code: HashCompareErrorCode;
  side?: "left" | "right";
  position?: HashPosition;
  explicitAlgorithm?: string;
  expectedBytes?: number;
  actualBytes?: number;
  maxChars?: number;
  actualChars?: number;
  maxBytes?: number;
  maxLines?: number;
  actualLines?: number;
}

export interface InferredAlgorithmInfo {
  byteLength: number;
  bitLength: number;
  candidates: readonly string[];
  primaryLabel: string;
  securityTier: AlgorithmSecurityTier;
  sriPrefix: "sha256" | "sha384" | "sha512" | null;
}

export interface NormalizedRepresentations {
  hexLower: string;
  hexUpper: string;
  colonFingerprint: string;
  base64: string;
  base64url: string;
  sri: string | null;
}

export interface ParsedHashDigest {
  bytes: Uint8Array;
  detectedEncoding: DetectedEncoding;
  wrapperKind: WrapperKind;
  explicitAlgorithm: string | null;
  strippedFileName: string | null;
  strippedPrefix: string | null;
  hadBom: boolean;
  isAmbiguous64HexVsSha384Base64: boolean;
  algorithmInfo: InferredAlgorithmInfo;
  normalized: NormalizedRepresentations;
}

export type ParseHashOutcome =
  | { ok: true; digest: ParsedHashDigest }
  | { ok: false; error: HashCompareError };

export interface ParseHashOptions {
  encodingHint?: EncodingHint;
  stripSingleLineManifest?: boolean;
  maxChars?: number;
}

export interface DiffSegment {
  kind: "equal" | "diff" | "extra-left" | "extra-right";
  leftText: string;
  rightText: string;
  /** 0-based start character index */
  startIndex: number;
}

export type HammingInterpretation =
  | "minor-typo"
  | "moderate"
  | "avalanche"
  | "all-inverted";

export interface HammingDiagnosis {
  hammingBits: number;
  totalBits: number;
  /** 0..1 */
  ratio: number;
  /** 0..100 rounded to 2 decimals */
  percentage: number;
  interpretation: HammingInterpretation;
}

export interface MismatchDiagnostics {
  unit: "hex" | "char";
  leftDisplay: string;
  rightDisplay: string;
  segments: DiffSegment[];
  /** 0-based first differing char index */
  firstDiffCharIndex: number;
  /** 1-based first differing char position */
  firstDiffCharPosition: number;
  /** 0-based first differing byte index (canonical byte mode) */
  firstDiffByteIndex: number | null;
  diffCharCount: number;
  totalCompareChars: number;
  diffByteCount: number | null;
  totalCompareBytes: number | null;
  lengthDiffChars: number;
  lengthDiffBytes: number | null;
  hamming: HammingDiagnosis | null;
  /** True when shorter normalized hex (>= 6 chars) is an exact prefix of longer hex; verdict remains MISMATCH */
  isPrefixTruncation: boolean;
  prefixTruncationLength: number | null;
  algorithmConflict: { left: string; right: string } | null;
}

export type PairCompareStatus =
  | "MATCH_EXACT"
  | "MATCH_EQUIVALENT"
  | "MISMATCH"
  | "INVALID";

export interface PairCompareOptions {
  mode?: CompareMode;
  leftEncodingHint?: EncodingHint;
  rightEncodingHint?: EncodingHint;
  trimStrictWhitespace?: boolean;
  stripSingleLineManifest?: boolean;
}

export interface PairCompareResult {
  status: PairCompareStatus;
  mode: CompareMode;
  equal: boolean;
  left: ParsedHashDigest | null;
  right: ParsedHashDigest | null;
  normalizationNotes: string[];
  diagnostics: MismatchDiagnostics | null;
  errors: HashCompareError[];
  warnings: string[];
  durationMs: number;
}

export type BatchRowStatus =
  | "MATCH"
  | "CHANGED"
  | "ONLY_LEFT"
  | "ONLY_RIGHT"
  | "INVALID";

export interface BatchCompareRow {
  rowId: string;
  key: string;
  leftLine: number | null;
  rightLine: number | null;
  status: BatchRowStatus;
  matchKind: "exact" | "equivalent" | null;
  leftDigestPreview: string | null;
  rightDigestPreview: string | null;
  leftAlgorithmLabel: string | null;
  rightAlgorithmLabel: string | null;
  diagnostics: MismatchDiagnostics | null;
  errorCode: HashCompareErrorCode | "MANIFEST_MALFORMED_LINE" | null;
  warnings: string[];
}

export interface BatchCompareSummary {
  total: number;
  match: number;
  matchEquivalent: number;
  changed: number;
  onlyLeft: number;
  onlyRight: number;
  invalid: number;
}

export interface BatchCompareOptions {
  alignMode?: BatchAlignMode;
  compareMode?: CompareMode;
  ignoreEmptyLines?: boolean;
  leftEncodingHint?: EncodingHint;
  rightEncodingHint?: EncodingHint;
  maxBytes?: number;
  maxLines?: number;
}

export interface BatchCompareSuccess {
  ok: true;
  alignMode: BatchAlignMode;
  compareMode: CompareMode;
  rows: BatchCompareRow[];
  summary: BatchCompareSummary;
  duplicateLeftKeys: string[];
  duplicateRightKeys: string[];
  duplicateLeftHashes: string[];
  duplicateRightHashes: string[];
  leftHadBom: boolean;
  rightHadBom: boolean;
  warnings: string[];
  durationMs: number;
}

export interface BatchCompareFailure {
  ok: false;
  error: HashCompareError;
}

export type BatchCompareOutcome = BatchCompareSuccess | BatchCompareFailure;
