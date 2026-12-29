/**
 * @file Type definitions, A-013 candidate safety caps, and A-016 testable algorithm
 * whitelist for T-39 HMAC Calculator (FEAT-T-39).
 *
 * Pure local in-memory contract: error objects and warnings NEVER embed raw secret keys,
 * message payloads, signatures, or file contents.
 */

import type { HashAlgorithmId } from "../hashTool/types.ts";

/**
 * A-013 candidate limits (configurable & testable; formal acceptance awaits threshold freeze).
 */
export const MAX_HMAC_KEY_BYTES = 64 * 1024; // 64 KiB
export const MAX_HMAC_TEXT_BYTES = 5 * 1024 * 1024; // 5 MiB
export const MAX_HMAC_FILE_BYTES = 100 * 1024 * 1024; // 100 MiB
export const HMAC_FILE_CHUNK_BYTES = 2 * 1024 * 1024; // 2 MiB streaming chunk size
export const HMAC_WEAK_KEY_THRESHOLD_BYTES = 16; // 128-bit advisory threshold

export const HMAC_TOOL_LIMITS = {
  maxKeyBytes: MAX_HMAC_KEY_BYTES,
  maxTextBytes: MAX_HMAC_TEXT_BYTES,
  maxFileBytes: MAX_HMAC_FILE_BYTES,
  chunkBytes: HMAC_FILE_CHUNK_BYTES,
  weakKeyThresholdBytes: HMAC_WEAK_KEY_THRESHOLD_BYTES,
} as const;

export type HmacAlgorithmId =
  | "HMAC-SHA256"
  | "HMAC-SHA384"
  | "HMAC-SHA512"
  | "HMAC-SHA1"
  | "HMAC-MD5";

export type HmacAlgorithmSelection = HmacAlgorithmId | "ALL";

export type HmacSecurityTier = "recommended" | "legacy";

export type HmacInputEncoding = "utf-8" | "hex" | "base64";
export type HmacLineEnding = "lf" | "crlf";
export type HmacOutputEncoding = "hex-lower" | "hex-upper" | "base64" | "base64url";
export type HmacComputeBackend = "web-crypto" | "pure-ts";

export interface HmacAlgorithmSpec {
  readonly id: HmacAlgorithmId;
  readonly baseHash: Exclude<HashAlgorithmId, "CRC32">;
  readonly label: string;
  readonly bits: number;
  readonly outputBytes: number;
  readonly blockSize: number;
  readonly hexLength: number;
  readonly tier: HmacSecurityTier;
  readonly webCryptoHashName: "SHA-256" | "SHA-384" | "SHA-512" | "SHA-1" | null;
}

/**
 * A-016 testable algorithm whitelist for T-39 HMAC Calculator.
 * Standard cryptographic algorithms first; legacy compatibility algorithms explicitly marked.
 */
export const HMAC_TOOL_ALGORITHMS: readonly HmacAlgorithmSpec[] = [
  {
    id: "HMAC-SHA256",
    baseHash: "SHA-256",
    label: "HMAC-SHA256",
    bits: 256,
    outputBytes: 32,
    blockSize: 64,
    hexLength: 64,
    tier: "recommended",
    webCryptoHashName: "SHA-256",
  },
  {
    id: "HMAC-SHA384",
    baseHash: "SHA-384",
    label: "HMAC-SHA384",
    bits: 384,
    outputBytes: 48,
    blockSize: 128,
    hexLength: 96,
    tier: "recommended",
    webCryptoHashName: "SHA-384",
  },
  {
    id: "HMAC-SHA512",
    baseHash: "SHA-512",
    label: "HMAC-SHA512",
    bits: 512,
    outputBytes: 64,
    blockSize: 128,
    hexLength: 128,
    tier: "recommended",
    webCryptoHashName: "SHA-512",
  },
  {
    id: "HMAC-SHA1",
    baseHash: "SHA-1",
    label: "HMAC-SHA1",
    bits: 160,
    outputBytes: 20,
    blockSize: 64,
    hexLength: 40,
    tier: "legacy",
    webCryptoHashName: "SHA-1",
  },
  {
    id: "HMAC-MD5",
    baseHash: "MD5",
    label: "HMAC-MD5",
    bits: 128,
    outputBytes: 16,
    blockSize: 64,
    hexLength: 32,
    tier: "legacy",
    webCryptoHashName: null,
  },
] as const;

export const HMAC_TOOL_ALGORITHM_IDS: readonly HmacAlgorithmId[] =
  HMAC_TOOL_ALGORITHMS.map((spec) => spec.id);

export const DEFAULT_HMAC_ALGORITHM: HmacAlgorithmSelection = "HMAC-SHA256";
export const DEFAULT_HMAC_OUTPUT_ENCODING: HmacOutputEncoding = "hex-lower";
export const DEFAULT_HMAC_KEY_ENCODING: HmacInputEncoding = "utf-8";
export const DEFAULT_HMAC_MESSAGE_ENCODING: HmacInputEncoding = "utf-8";
export const DEFAULT_HMAC_LINE_ENDING: HmacLineEnding = "lf";

export interface HmacPosition {
  line: number;
  column: number;
}

export type HmacErrorField = "key" | "message" | "file" | "general";

export type HmacErrorCode =
  | "CAPABILITY_UNAVAILABLE"
  | "CSPRNG_UNAVAILABLE"
  | "FILE_API_UNAVAILABLE"
  | "EMPTY_SECRET_KEY"
  | "KEY_TOO_LARGE"
  | "MESSAGE_TOO_LARGE"
  | "FILE_TOO_LARGE"
  | "INVALID_KEY_SURROGATE"
  | "INVALID_MESSAGE_SURROGATE"
  | "INVALID_KEY_HEX_CHARACTER"
  | "INVALID_KEY_HEX_LENGTH"
  | "INVALID_MESSAGE_HEX_CHARACTER"
  | "INVALID_MESSAGE_HEX_LENGTH"
  | "INVALID_KEY_BASE64_CHARACTER"
  | "INVALID_KEY_BASE64_LENGTH"
  | "INVALID_KEY_BASE64_PADDING"
  | "INVALID_MESSAGE_BASE64_CHARACTER"
  | "INVALID_MESSAGE_BASE64_LENGTH"
  | "INVALID_MESSAGE_BASE64_PADDING"
  | "ABORTED"
  | "COMPUTE_FAILED";

export type HmacWarningCode =
  | "LEGACY_ALGORITHM"
  | "WEAK_KEY_LENGTH"
  | "UTF8_BOM_DETECTED"
  | "WEB_CRYPTO_FALLBACK";

export interface HmacError {
  code: HmacErrorCode;
  field?: HmacErrorField;
  position?: HmacPosition;
  maxBytes?: number;
  actualBytes?: number;
}

export interface HmacAlgorithmDigest {
  id: HmacAlgorithmId;
  label: string;
  bits: number;
  outputBytes: number;
  blockSize: number;
  tier: HmacSecurityTier;
  backend: HmacComputeBackend;
  digestBytes: Uint8Array;
  hexLower: string;
  hexUpper: string;
  base64: string;
  base64url: string;
}

export interface HmacComputeSuccess {
  ok: true;
  results: HmacAlgorithmDigest[];
  keyBytes: number;
  messageBytes: number;
  durationMs: number;
  usedFallback: boolean;
  warnings: HmacWarningCode[];
  bomDetected: boolean;
}

export interface HmacComputeFailure {
  ok: false;
  error: HmacError;
}

export type HmacComputeOutcome = HmacComputeSuccess | HmacComputeFailure;

export interface HmacCapabilities {
  hasTextEncoder: boolean;
  hasUint8Array: boolean;
  hasSubtleCrypto: boolean;
  isSecureContext: boolean;
  hasGetRandomValues: boolean;
  hasFileApi: boolean;
  hasWorker: boolean;
}

export type HmacVerifyStatus = "idle" | "match" | "mismatch" | "invalid";

export interface HmacVerifyResult {
  status: HmacVerifyStatus;
  matchedIds: HmacAlgorithmId[];
  detectedFormat?: "hex" | "base64" | "base64url";
  strippedPrefix?: string;
  reason?: "INVALID_FORMAT";
}

export interface HmacInputMetrics {
  chars: number;
  utf8Bytes: number;
  lines: number;
  hasBom: boolean;
}

export type RandomKeyOutcome =
  | {
      ok: true;
      key: string;
      bytes: number;
      encoding: "hex" | "base64";
    }
  | {
      ok: false;
      error: HmacError;
    };
