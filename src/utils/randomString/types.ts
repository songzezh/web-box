/**
 * @file Type definitions, A-013 candidate safety limits, and A-016 candidate
 * whitelists for T-44 Random String Generator (FEAT-T-44).
 *
 * All limits and mode/charset/encoding whitelists are explicit and testable.
 * Note: Q-03 / Q-06 / A-013~A-016 remain candidate rules pending formal freeze.
 */

export const RANDOM_STRING_LIMITS = {
  MIN_STRING_LENGTH: 1,
  MAX_STRING_LENGTH: 2048,
  DEFAULT_STRING_LENGTH: 32,

  MIN_BYTE_LENGTH: 1,
  MAX_BYTE_LENGTH: 512,
  DEFAULT_BYTE_LENGTH: 32,

  MIN_BATCH_COUNT: 1,
  MAX_BATCH_COUNT: 1000,
  DEFAULT_BATCH_COUNT: 5,

  MAX_CUSTOM_ALPHABET_CHARS: 512,
  MAX_EXCLUDE_CHARS: 512,
  MAX_PATTERN_LENGTH: 512,
  MAX_AFFIX_LENGTH: 64,
  MIN_GROUP_SIZE: 0,
  MAX_GROUP_SIZE: 64,
  MAX_GROUP_SEPARATOR_LENGTH: 8,

  MAX_UNIQUE_RETRIES_PER_ITEM: 50,
  PREVIEW_MAX_ITEMS: 200,
  PREVIEW_MAX_BYTES: 256 * 1024,
} as const;

export const RANDOM_STRING_MODES = ["charset", "pattern", "bytes"] as const;
export type RandomStringMode = (typeof RANDOM_STRING_MODES)[number];

export const CHARSET_PRESET_IDS = [
  "base62",
  "hex-lower",
  "hex-upper",
  "base64url",
  "no-ambiguous",
  "lowercase",
  "uppercase",
  "digits",
  "ascii-printable",
  "custom",
] as const;
export type CharsetPresetId = (typeof CHARSET_PRESET_IDS)[number];

export const BUILTIN_CHARSETS: Record<Exclude<CharsetPresetId, "custom">, string> = {
  base62: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789",
  "hex-lower": "0123456789abcdef",
  "hex-upper": "0123456789ABCDEF",
  base64url: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-",
  "no-ambiguous": "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789",
  lowercase: "abcdefghijklmnopqrstuvwxyz",
  uppercase: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  digits: "0123456789",
  "ascii-printable":
    "!\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~",
};

export const PATTERN_PLACEHOLDER_MAP = {
  "#": "0123456789",
  a: "abcdefghijklmnopqrstuvwxyz",
  A: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  x: "0123456789abcdef",
  X: "0123456789ABCDEF",
  "*": "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789",
  "?": "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-",
} as const;
export type PatternPlaceholder = keyof typeof PATTERN_PLACEHOLDER_MAP;

export const PATTERN_PLACEHOLDERS = [
  "#",
  "a",
  "A",
  "x",
  "X",
  "*",
  "?",
] as const satisfies readonly PatternPlaceholder[];

export const BYTE_ENCODINGS = ["hex", "HEX", "base64", "base64url"] as const;
export type ByteEncoding = (typeof BYTE_ENCODINGS)[number];

export const BYTE_LENGTH_PRESETS = [16, 24, 32, 48, 64] as const;

export const BATCH_OUTPUT_FORMATS = [
  "plain",
  "json",
  "csv",
  "quoted-comma",
] as const;
export type BatchOutputFormat = (typeof BATCH_OUTPUT_FORMATS)[number];

export type EntropyLevel = "low" | "moderate" | "secure" | "high";

export interface EntropyAssessment {
  valid: boolean;
  entropyBits: number;
  poolSize: number;
  effectiveSlots: number;
  literalCount: number;
  level: EntropyLevel;
  combinationSpace: bigint | null;
}

export interface CharsetConfig {
  preset: CharsetPresetId;
  customAlphabet: string;
  excludeChars: string;
  length: number;
  noDuplicateChars: boolean;
  prefix: string;
  suffix: string;
  groupSize: number;
  groupSeparator: string;
}

export interface PatternConfig {
  pattern: string;
}

export interface BytesConfig {
  byteLength: number;
  encoding: ByteEncoding;
  prefix: string;
}

export interface RandomStringRequest {
  mode: RandomStringMode;
  count: number;
  uniqueBatch: boolean;
  charset: CharsetConfig;
  pattern: PatternConfig;
  bytes: BytesConfig;
}

export const DEFAULT_RANDOM_STRING_REQUEST: RandomStringRequest = {
  mode: "charset",
  count: RANDOM_STRING_LIMITS.DEFAULT_BATCH_COUNT,
  uniqueBatch: true,
  charset: {
    preset: "base62",
    customAlphabet: "",
    excludeChars: "",
    length: RANDOM_STRING_LIMITS.DEFAULT_STRING_LENGTH,
    noDuplicateChars: false,
    prefix: "",
    suffix: "",
    groupSize: 0,
    groupSeparator: "-",
  },
  pattern: {
    pattern: "AAAA-####-****",
  },
  bytes: {
    byteLength: RANDOM_STRING_LIMITS.DEFAULT_BYTE_LENGTH,
    encoding: "base64url",
    prefix: "",
  },
};

export type RandomStringErrorCode =
  | "CRYPTO_UNAVAILABLE"
  | "CSPRNG_FAILED"
  | "INVALID_MODE"
  | "INVALID_LENGTH"
  | "LENGTH_OUT_OF_RANGE"
  | "INVALID_BYTE_LENGTH"
  | "BYTE_LENGTH_OUT_OF_RANGE"
  | "INVALID_BATCH_COUNT"
  | "BATCH_COUNT_OUT_OF_RANGE"
  | "INVALID_CHARSET_PRESET"
  | "ALPHABET_TOO_LONG"
  | "ALPHABET_TOO_SMALL"
  | "EXCLUDE_TOO_LONG"
  | "UNPAIRED_SURROGATE"
  | "UNIQUE_LENGTH_EXCEEDS_ALPHABET"
  | "AFFIX_TOO_LONG"
  | "INVALID_GROUP_SIZE"
  | "GROUP_SEPARATOR_TOO_LONG"
  | "PATTERN_EMPTY"
  | "PATTERN_TOO_LONG"
  | "DANGLING_ESCAPE"
  | "PATTERN_NO_RANDOM_SLOTS"
  | "INVALID_BYTE_ENCODING"
  | "INSUFFICIENT_COMBINATION_SPACE"
  | "UNIQUE_RETRY_EXHAUSTED"
  | "INVALID_OUTPUT_FORMAT"
  | "ABORTED";

export interface RandomStringError {
  code: RandomStringErrorCode;
  meta?: Record<string, number | string>;
}

export interface PatternToken {
  kind: "placeholder" | "literal";
  value: string;
  pool?: readonly string[];
}

export interface ParsedPattern {
  tokens: PatternToken[];
  randomSlotCount: number;
  literalCount: number;
  totalCodePoints: number;
}

export interface AlphabetResolution {
  chars: string[];
  rawCount: number;
  removedDuplicateCount: number;
  excludedMatchCount: number;
}

export interface RandomStringWarning {
  code: "CUSTOM_ALPHABET_DEDUPLICATED" | "LOW_ENTROPY";
  meta?: Record<string, number | string>;
}

export interface GenerateRandomStringsResult {
  ok: true;
  mode: RandomStringMode;
  values: string[];
  entropy: EntropyAssessment;
  warnings: RandomStringWarning[];
  removedDuplicateCount: number;
  itemCodePointLength: number;
  durationMs: number;
}

export interface GenerateRandomStringsFailure {
  ok: false;
  error: RandomStringError;
}

export type GenerateRandomStringsOutcome =
  | GenerateRandomStringsResult
  | GenerateRandomStringsFailure;

export interface ExportFileMeta {
  content: string;
  mimeType: string;
  extension: string;
  filename: string;
}
