/**
 * @file Type definitions, A-013 safety limits, and A-016 whitelists for T-08 UUID / Random ID Generator (FEAT-T-08).
 *
 * Security & privacy contract:
 * - Pure in-memory execution; zero persistence, zero network calls, zero console logging.
 * - CSPRNG-only (Web Crypto API); non-cryptographic PRNG fallbacks are strictly prohibited.
 */

export type IdType = "uuid-v4" | "uuid-v7" | "ulid" | "nanoid" | "custom";

export const ID_TYPES: readonly IdType[] = [
  "uuid-v4",
  "uuid-v7",
  "ulid",
  "nanoid",
  "custom",
] as const;

export type UuidCase = "lower" | "upper";
export type UuidWrapper = "none" | "urn" | "braces";

export type BatchOutputFormat =
  | "plain"
  | "json"
  | "csv"
  | "comma-single"
  | "comma-double";

export const BATCH_OUTPUT_FORMATS: readonly BatchOutputFormat[] = [
  "plain",
  "json",
  "csv",
  "comma-single",
  "comma-double",
] as const;

export type CustomAlphabetPreset =
  | "hex"
  | "numeric"
  | "alphanumeric"
  | "no-lookalike"
  | "custom";

export const CUSTOM_ALPHABET_PRESETS: Readonly<
  Record<Exclude<CustomAlphabetPreset, "custom">, string>
> = {
  hex: "0123456789abcdef",
  numeric: "0123456789",
  alphanumeric:
    "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz",
  "no-lookalike":
    "23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz",
} as const;

/** Standard NanoID URL-safe 64-character alphabet (A-Za-z0-9_-). */
export const NANOID_DEFAULT_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";

/** Standard Crockford Base32 alphabet for ULID (excludes I, L, O, U). */
export const ULID_CROCKFORD_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/**
 * A-013 safety boundaries (SRS-05 & SDD-T08: batch count 1..10,000, default 1).
 */
export const ID_GENERATOR_LIMITS = {
  DEFAULT_BATCH_COUNT: 1,
  MIN_BATCH_COUNT: 1,
  MAX_BATCH_COUNT: 10_000,
  MIN_ID_LENGTH: 4,
  MAX_ID_LENGTH: 256,
  DEFAULT_NANOID_LENGTH: 21,
  DEFAULT_CUSTOM_LENGTH: 16,
  MIN_ALPHABET_UNIQUE_CHARS: 2,
  MAX_CUSTOM_ALPHABET_LENGTH: 256,
  MAX_AFFIX_LENGTH: 32,
} as const;

export type IdGeneratorErrorCode =
  | "CAPABILITY_UNAVAILABLE"
  | "INVALID_TYPE"
  | "INVALID_COUNT"
  | "COUNT_EXCEEDED"
  | "INVALID_LENGTH"
  | "LENGTH_OUT_OF_RANGE"
  | "EMPTY_ALPHABET"
  | "ALPHABET_TOO_SMALL"
  | "ALPHABET_TOO_LONG"
  | "AFFIX_TOO_LONG"
  | "INVALID_SURROGATE"
  | "ABORTED"
  | "CSPRNG_FAILED";

export interface IdGeneratorError {
  code: IdGeneratorErrorCode;
  field?: "type" | "count" | "length" | "alphabet" | "prefix" | "suffix";
  min?: number;
  max?: number;
}

/** Injectable Crypto-like subset for deterministic capability/fault unit testing. */
export interface CryptoProvider {
  getRandomValues<T extends ArrayBufferView>(array: T): T;
  randomUUID?: () => string;
}

export interface GenerateIdsRequest {
  type: IdType;
  /** Accepts number or raw string input so UI validation stays single-source in engine. */
  count: number | string;
  // UUID v4 / v7 formatting options
  uuidCase?: UuidCase;
  uuidHyphens?: boolean;
  uuidWrapper?: UuidWrapper;
  // Monotonic ordering within the same millisecond (UUID v7 & ULID)
  monotonic?: boolean;
  // NanoID / Custom options
  length?: number | string;
  alphabetPreset?: CustomAlphabetPreset;
  customAlphabet?: string;
  prefix?: string;
  suffix?: string;
}

export interface GenerateIdsOptions {
  /** Optional injected CryptoProvider (defaults to globalThis.crypto). */
  cryptoProvider?: CryptoProvider | null;
  /** Optional clock provider for deterministic UUID v7 / ULID tests (defaults to Date.now). */
  now?: () => number;
  /** Optional AbortSignal for task cancellation. */
  signal?: AbortSignal;
}

export interface GenerateIdsSuccess {
  ok: true;
  type: IdType;
  ids: string[];
  count: number;
  durationMs: number;
  usedRandomUuid: boolean;
  warnings: string[];
}

export interface GenerateIdsFailure {
  ok: false;
  error: IdGeneratorError;
}

export type GenerateIdsOutcome = GenerateIdsSuccess | GenerateIdsFailure;

export type InspectedIdKind = "uuid" | "ulid" | "unknown";

export type UuidVariantLabel =
  | "RFC 9562 / 4122"
  | "NCS"
  | "Microsoft"
  | "Future"
  | "Nil"
  | "Max";

export interface InspectIdResult {
  valid: boolean;
  kind: InspectedIdKind;
  normalized?: string;
  version?: string;
  variant?: UuidVariantLabel;
  wrapper?: UuidWrapper;
  hasHyphens?: boolean;
  timestampMs?: number;
  timestampIso?: string;
  randomPart?: string;
  reasonCode?: "EMPTY" | "UNRECOGNIZED" | "ULID_TIMESTAMP_OVERFLOW";
}

export interface ExportFileMeta {
  content: string;
  filename: string;
  mimeType: string;
  extension: ".txt" | ".json" | ".csv";
}
