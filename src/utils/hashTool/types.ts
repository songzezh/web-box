/**
 * @file Type definitions, A-013 safety limits, and A-016 algorithm whitelist for
 * T-07 Hash Calculator (FEAT-T-07).
 *
 * Pure local in-memory contract: error objects never embed raw user input, keys,
 * or file contents.
 */

export const MAX_HASH_TEXT_BYTES = 5 * 1024 * 1024; // 5 MiB (A-013 text cap)
export const MAX_HASH_FILE_BYTES = 50 * 1024 * 1024; // 50 MiB (A-013 non-image file cap)
export const MAX_HMAC_KEY_BYTES = 1 * 1024 * 1024; // 1 MiB safety cap for HMAC keys
export const HASH_FILE_CHUNK_BYTES = 2 * 1024 * 1024; // 2 MiB streaming chunk size

export const HASH_TOOL_LIMITS = {
  maxTextBytes: MAX_HASH_TEXT_BYTES,
  maxFileBytes: MAX_HASH_FILE_BYTES,
  maxKeyBytes: MAX_HMAC_KEY_BYTES,
  chunkBytes: HASH_FILE_CHUNK_BYTES,
} as const;

export type HashAlgorithmId =
  | "SHA-256"
  | "SHA-384"
  | "SHA-512"
  | "SHA-1"
  | "MD5"
  | "CRC32";

export type HmacAlgorithmId =
  | "HMAC-SHA256"
  | "HMAC-SHA384"
  | "HMAC-SHA512"
  | "HMAC-SHA1"
  | "HMAC-MD5";

export type AnyHashAlgorithmId = HashAlgorithmId | HmacAlgorithmId;

export type AlgorithmSecurityTier = "recommended" | "legacy" | "checksum";

export type InputEncoding = "utf-8" | "hex";
export type OutputFormat = "hex-lower" | "hex-upper" | "base64";
export type ComputeBackend = "web-crypto" | "pure-ts";

export interface HashAlgorithmSpec {
  readonly id: HashAlgorithmId;
  readonly label: string;
  readonly bits: number;
  readonly hexLength: number;
  readonly tier: AlgorithmSecurityTier;
  readonly webCryptoName: "SHA-256" | "SHA-384" | "SHA-512" | "SHA-1" | null;
  readonly defaultHighlighted: boolean;
}

export interface HmacAlgorithmSpec {
  readonly id: HmacAlgorithmId;
  readonly baseHash: Exclude<HashAlgorithmId, "CRC32">;
  readonly label: string;
  readonly bits: number;
  readonly hexLength: number;
  readonly tier: Exclude<AlgorithmSecurityTier, "checksum">;
  readonly webCryptoHashName: "SHA-256" | "SHA-384" | "SHA-512" | "SHA-1" | null;
  readonly defaultHighlighted: boolean;
}

/**
 * A-016 testable algorithm whitelist for Hash mode (ordered by security tier & common usage).
 */
export const HASH_ALGORITHMS: readonly HashAlgorithmSpec[] = [
  {
    id: "SHA-256",
    label: "SHA-256",
    bits: 256,
    hexLength: 64,
    tier: "recommended",
    webCryptoName: "SHA-256",
    defaultHighlighted: true,
  },
  {
    id: "SHA-384",
    label: "SHA-384",
    bits: 384,
    hexLength: 96,
    tier: "recommended",
    webCryptoName: "SHA-384",
    defaultHighlighted: false,
  },
  {
    id: "SHA-512",
    label: "SHA-512",
    bits: 512,
    hexLength: 128,
    tier: "recommended",
    webCryptoName: "SHA-512",
    defaultHighlighted: false,
  },
  {
    id: "SHA-1",
    label: "SHA-1",
    bits: 160,
    hexLength: 40,
    tier: "legacy",
    webCryptoName: "SHA-1",
    defaultHighlighted: false,
  },
  {
    id: "MD5",
    label: "MD5",
    bits: 128,
    hexLength: 32,
    tier: "legacy",
    webCryptoName: null,
    defaultHighlighted: false,
  },
  {
    id: "CRC32",
    label: "CRC32",
    bits: 32,
    hexLength: 8,
    tier: "checksum",
    webCryptoName: null,
    defaultHighlighted: false,
  },
] as const;

/**
 * A-016 testable algorithm whitelist for HMAC mode.
 */
export const HMAC_ALGORITHMS: readonly HmacAlgorithmSpec[] = [
  {
    id: "HMAC-SHA256",
    baseHash: "SHA-256",
    label: "HMAC-SHA256",
    bits: 256,
    hexLength: 64,
    tier: "recommended",
    webCryptoHashName: "SHA-256",
    defaultHighlighted: true,
  },
  {
    id: "HMAC-SHA384",
    baseHash: "SHA-384",
    label: "HMAC-SHA384",
    bits: 384,
    hexLength: 96,
    tier: "recommended",
    webCryptoHashName: "SHA-384",
    defaultHighlighted: false,
  },
  {
    id: "HMAC-SHA512",
    baseHash: "SHA-512",
    label: "HMAC-SHA512",
    bits: 512,
    hexLength: 128,
    tier: "recommended",
    webCryptoHashName: "SHA-512",
    defaultHighlighted: false,
  },
  {
    id: "HMAC-SHA1",
    baseHash: "SHA-1",
    label: "HMAC-SHA1",
    bits: 160,
    hexLength: 40,
    tier: "legacy",
    webCryptoHashName: "SHA-1",
    defaultHighlighted: false,
  },
  {
    id: "HMAC-MD5",
    baseHash: "MD5",
    label: "HMAC-MD5",
    bits: 128,
    hexLength: 32,
    tier: "legacy",
    webCryptoHashName: null,
    defaultHighlighted: false,
  },
] as const;

export const HASH_ALGORITHM_IDS: readonly HashAlgorithmId[] =
  HASH_ALGORITHMS.map((a) => a.id);

export const HMAC_ALGORITHM_IDS: readonly HmacAlgorithmId[] =
  HMAC_ALGORITHMS.map((a) => a.id);

export type HashErrorCode =
  | "CAPABILITY_UNAVAILABLE"
  | "FILE_API_UNAVAILABLE"
  | "INPUT_TOO_LARGE"
  | "FILE_TOO_LARGE"
  | "KEY_TOO_LARGE"
  | "EMPTY_KEY"
  | "INVALID_RAW_SURROGATE"
  | "INVALID_KEY_SURROGATE"
  | "INVALID_HEX_LENGTH"
  | "INVALID_HEX_CHARACTER"
  | "INVALID_KEY_HEX_LENGTH"
  | "INVALID_KEY_HEX_CHARACTER"
  | "ABORTED"
  | "COMPUTE_FAILED";

export interface HashError {
  code: HashErrorCode;
  maxBytes?: number;
  actualBytes?: number;
  position?: number;
}

export interface AlgorithmDigestResult {
  id: AnyHashAlgorithmId;
  label: string;
  bits: number;
  tier: AlgorithmSecurityTier;
  backend: ComputeBackend;
  hexLower: string;
  hexUpper: string;
  base64: string;
}

export interface HashComputeSuccess {
  ok: true;
  results: AlgorithmDigestResult[];
  inputBytes: number;
  durationMs: number;
  usedFallback: boolean;
}

export interface HashComputeFailure {
  ok: false;
  error: HashError;
}

export type HashComputeOutcome = HashComputeSuccess | HashComputeFailure;

export interface HashCapabilities {
  hasTextEncoder: boolean;
  hasUint8Array: boolean;
  hasSubtleCrypto: boolean;
  isSecureContext: boolean;
  hasFileApi: boolean;
  hasWorker: boolean;
}

export interface HashVerifyResult {
  status: "idle" | "match" | "mismatch";
  matchedIds: AnyHashAlgorithmId[];
}
