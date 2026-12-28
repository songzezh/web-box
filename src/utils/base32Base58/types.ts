/**
 * @file Core types, A-013 candidate limits, and A-016 candidate whitelist for
 * T-38 Base32 / Base58 Encode & Decode (FEAT-T-38).
 *
 * Security & privacy contract:
 * - Pure local in-memory execution; zero network I/O, zero persistence, zero logging.
 * - All error objects strictly omit raw input/secret values.
 */

export type Base32Base58Algorithm = "base32" | "base58";

export type Base32Variant = "rfc4648" | "base32hex" | "crockford";

export type Base58Variant = "bitcoin" | "base58check" | "ripple" | "flickr";

export type CodecDirection = "encode" | "decode";

export type DataFormat = "utf8" | "hex";

export type OutputCase = "upper" | "lower";

export type HexOutputCase = "lower" | "upper";

export type Base32GroupSize = 0 | 4 | 8;

export type Base32GroupSeparator = "space" | "hyphen";

export interface Base32Base58Position {
  /** 1-based line number (CRLF / LF / CR = 1 line break). */
  line: number;
  /** 1-based Unicode code-point column (leading BOM = column 1, tab = 1 column). */
  column: number;
}

/**
 * A-013 candidate input limits (configurable; pending target-device freeze).
 */
export const MAX_BASE32_INPUT_BYTES = 5 * 1024 * 1024; // 5 MiB
export const MAX_BASE58_INPUT_BYTES = 32 * 1024; // 32 KiB (O(n^2) radix protection)

export const BASE32_BASE58_LIMITS = {
  maxBase32InputBytes: MAX_BASE32_INPUT_BYTES,
  maxBase58InputBytes: MAX_BASE58_INPUT_BYTES,
  base32WorkerThresholdBytes: 256 * 1024, // 256 KiB
  base58WorkerThresholdBytes: 2 * 1024, // 2 KiB
} as const;

export const BASE32_ALPHABETS: Record<Base32Variant, string> = {
  rfc4648: "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567",
  base32hex: "0123456789ABCDEFGHIJKLMNOPQRSTUV",
  crockford: "0123456789ABCDEFGHJKMNPQRSTVWXYZ",
};

export const BASE58_ALPHABETS: Record<Base58Variant, string> = {
  bitcoin: "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz",
  base58check: "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz",
  ripple: "rpshnaf39wBUDNEGHJKLM4PQRST7VWXYZ2bcdeCg65jkm8oFqi1tuvAxyz",
  flickr: "123456789abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ",
};

/**
 * A-016 explicit, displayable, testable candidate whitelist.
 * Note: Remains candidate until Q-03 / A-016 are formally frozen.
 */
export const BASE32_BASE58_CANDIDATE_WHITELIST = {
  algorithms: ["base32", "base58"] as const,
  defaultAlgorithm: "base32" as Base32Base58Algorithm,
  defaultDirection: "encode" as CodecDirection,
  defaultDataFormat: "utf8" as DataFormat,
  base32Variants: ["rfc4648", "base32hex", "crockford"] as const,
  defaultBase32Variant: "rfc4648" as Base32Variant,
  base58Variants: ["bitcoin", "base58check", "ripple", "flickr"] as const,
  defaultBase58Variant: "bitcoin" as Base58Variant,
  dataFormats: ["utf8", "hex"] as const,
  base32GroupSizes: [0, 4, 8] as const,
  base32GroupSeparators: ["space", "hyphen"] as const,
  base32Alphabets: BASE32_ALPHABETS,
  base58Alphabets: BASE58_ALPHABETS,
} as const;

export interface Base32Options {
  variant: Base32Variant;
  /** Whether to emit trailing `=` padding on encode (default true for rfc4648/base32hex, false for crockford). */
  padding: boolean;
  /** Encode output letter casing (default "upper"). */
  outputCase: OutputCase;
  /** Optional readability grouping on encode (0 = none, 4 or 8 chars). */
  groupSize: Base32GroupSize;
  /** Separator used when groupSize > 0. */
  groupSeparator: Base32GroupSeparator;
  /** Ignore ASCII whitespace (space, tab, CR, LF) during decode (default true). */
  ignoreWhitespace: boolean;
  /** Ignore ASCII letter case during decode (default true; always case-insensitive in crockford). */
  ignoreCase: boolean;
  /** Enforce exact RFC 4648 §3.2 padding length on decode (default false so unpadded TOTP secrets work smoothly). */
  strictPadding: boolean;
  /** Enforce RFC 4648 §3.5 canonical zero trailing bits on decode (default true). */
  strictTrailingBits: boolean;
}

export interface Base58Options {
  variant: Base58Variant;
  /** Ignore ASCII whitespace during decode (default true). */
  ignoreWhitespace: boolean;
}

export interface Base32Base58Options {
  algorithm: Base32Base58Algorithm;
  dataFormat: DataFormat;
  hexCase: HexOutputCase;
  hexSpaced: boolean;
  base32: Base32Options;
  base58: Base58Options;
}

export const DEFAULT_BASE32_OPTIONS: Base32Options = {
  variant: "rfc4648",
  padding: true,
  outputCase: "upper",
  groupSize: 0,
  groupSeparator: "space",
  ignoreWhitespace: true,
  ignoreCase: true,
  strictPadding: false,
  strictTrailingBits: true,
};

export const DEFAULT_BASE58_OPTIONS: Base58Options = {
  variant: "bitcoin",
  ignoreWhitespace: true,
};

export const DEFAULT_BASE32_BASE58_OPTIONS: Base32Base58Options = {
  algorithm: "base32",
  dataFormat: "utf8",
  hexCase: "lower",
  hexSpaced: false,
  base32: DEFAULT_BASE32_OPTIONS,
  base58: DEFAULT_BASE58_OPTIONS,
};

export type Base32Base58ErrorCode =
  | "CAPABILITY_UNAVAILABLE"
  | "EMPTY_INPUT"
  | "INPUT_TOO_LARGE"
  | "INVALID_RAW_SURROGATE"
  | "INVALID_HEX_CHAR"
  | "INVALID_HEX_ODD_LENGTH"
  | "BASE32_INVALID_CHAR"
  | "BASE32_INVALID_PADDING_POSITION"
  | "BASE32_INVALID_LENGTH"
  | "BASE32_INVALID_PADDING_COUNT"
  | "BASE32_NON_CANONICAL_TRAILING_BITS"
  | "BASE58_INVALID_CHAR"
  | "BASE58_CONFUSABLE_CHAR"
  | "BASE58CHECK_TOO_SHORT"
  | "BASE58CHECK_CHECKSUM_MISMATCH"
  | "NON_UTF8_BINARY"
  | "RUNTIME_ERROR";

export type Base32Base58WarningCode = "BOM_IGNORED";

export interface Base32Base58Error {
  code: Base32Base58ErrorCode;
  position?: Base32Base58Position;
  actualBytes?: number;
  maxBytes?: number;
  byteLength?: number;
  missingCapabilities?: string[];
}

export interface Base32Base58Stats {
  inputLength: number;
  outputLength: number;
  byteLength: number;
  elapsedMs: number;
  checksumVerified?: boolean;
  leadingZeroBytes?: number;
}

export interface Base32Base58Success {
  ok: true;
  algorithm: Base32Base58Algorithm;
  variant: Base32Variant | Base58Variant;
  direction: CodecDirection;
  dataFormat: DataFormat;
  output: string;
  warnings: Base32Base58WarningCode[];
  stats: Base32Base58Stats;
}

export interface Base32Base58Failure {
  ok: false;
  algorithm: Base32Base58Algorithm;
  variant: Base32Variant | Base58Variant;
  direction: CodecDirection;
  dataFormat: DataFormat;
  error: Base32Base58Error;
  warnings: Base32Base58WarningCode[];
}

export type Base32Base58Outcome = Base32Base58Success | Base32Base58Failure;

export interface Base32Base58Capabilities {
  textEncoder: boolean;
  textDecoder: boolean;
  uint8Array: boolean;
  sha256: boolean;
}

export interface Base32Base58CapabilityEnv {
  TextEncoder?: unknown;
  TextDecoder?: unknown;
  Uint8Array?: unknown;
  sha256Available?: boolean;
}

export interface Base32Base58InputMetrics {
  chars: number;
  utf8Bytes: number;
  hexBytes: number | null;
  lines: number;
}
