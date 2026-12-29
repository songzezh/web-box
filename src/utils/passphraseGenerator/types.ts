/**
 * @file Shared types, A-013 candidate bounds, and A-016 testable whitelists
 * for T-41 Passphrase Generator (FEAT-T-41).
 */

import type { CryptoProvider } from "../crypto/csprng.ts";

export type { CryptoProvider, CsprngCapability } from "../crypto/csprng.ts";

/**
 * Candidate A-013 bounds & limits (explicit, displayable, testable).
 */
export const PASSPHRASE_LIMITS = {
  MIN_WORD_COUNT: 3,
  MAX_WORD_COUNT: 16,
  DEFAULT_WORD_COUNT: 6,
  MIN_BATCH_COUNT: 1,
  MAX_BATCH_COUNT: 100,
  DEFAULT_BATCH_COUNT: 1,
  MAX_SEPARATOR_LENGTH: 8,
  MAX_CUSTOM_WORDLIST_BYTES: 2 * 1024 * 1024, // 2 MiB
  MAX_CUSTOM_WORDS: 50_000,
  MIN_CUSTOM_WORDS: 16,
  LOW_CUSTOM_WORDS_WARNING_THRESHOLD: 256,
  MIN_EXTRA_DIGITS: 1,
  MAX_EXTRA_DIGITS: 4,
  MIN_EXTRA_SYMBOLS: 1,
  MAX_EXTRA_SYMBOLS: 4,
  MAX_DICE_ROLL_GROUPS: 16,
} as const;

/**
 * Candidate A-016 whitelists.
 */
export const WORKBENCH_MODES = ["generate", "dice-lookup"] as const;
export type WorkbenchMode = (typeof WORKBENCH_MODES)[number];

export const EFF_WORDLIST_IDS = [
  "eff-large",
  "eff-short-1",
  "eff-short-2",
] as const;
export type EffWordlistId = (typeof EFF_WORDLIST_IDS)[number];

export const WORDLIST_IDS = [...EFF_WORDLIST_IDS, "custom"] as const;
export type WordlistId = (typeof WORDLIST_IDS)[number];

export const CASE_STYLES = [
  "lowercase",
  "title",
  "upper",
  "camel",
  "random-word-upper",
] as const;
export type CaseStyle = (typeof CASE_STYLES)[number];

export const SEPARATOR_MODES = [
  "hyphen",
  "space",
  "underscore",
  "dot",
  "slash",
  "none",
  "random-digit",
  "random-symbol",
  "custom",
] as const;
export type SeparatorMode = (typeof SEPARATOR_MODES)[number];

export const APPEND_POSITIONS = ["random-word", "end"] as const;
export type AppendPosition = (typeof APPEND_POSITIONS)[number];

export const BATCH_OUTPUT_FORMATS = ["plain", "json", "csv"] as const;
export type BatchOutputFormat = (typeof BATCH_OUTPUT_FORMATS)[number];

/**
 * Explicit safe symbol whitelist for random-symbol separators and appendSymbol.
 */
export const SAFE_SYMBOL_CHARS = "!@#$%^&*-_+=?";

export const STATIC_SEPARATOR_MAP: Readonly<
  Record<
    Exclude<SeparatorMode, "random-digit" | "random-symbol" | "custom">,
    string
  >
> = {
  hyphen: "-",
  space: " ",
  underscore: "_",
  dot: ".",
  slash: "/",
  none: "",
};

export interface WordlistMetadata {
  id: EffWordlistId;
  version: string;
  wordCount: number;
  diceCount: number;
  bitsPerWord: number;
}

export interface PassphraseFormatConfig {
  caseStyle: CaseStyle;
  separatorMode: SeparatorMode;
  customSeparator: string;
  appendNumber: boolean;
  extraDigits: number | string;
  numberPosition: AppendPosition;
  appendSymbol: boolean;
  extraSymbols: number | string;
  symbolPosition: AppendPosition;
}

export interface GeneratePassphrasesRequest extends PassphraseFormatConfig {
  wordlistId: WordlistId;
  wordCount: number | string;
  count: number | string;
  noDuplicateWords: boolean;
  customWordlistText?: string;
  customIgnoreCase?: boolean;
}

export interface DiceLookupFormatConfig {
  caseStyle: Exclude<CaseStyle, "random-word-upper">;
  separatorMode: Exclude<SeparatorMode, "random-digit" | "random-symbol">;
  customSeparator: string;
}

export interface GenerateRuntimeOptions {
  cryptoProvider?: CryptoProvider | null;
  signal?: AbortSignal;
}

export interface CustomWordlistParseResult {
  ok: true;
  words: readonly string[];
  rawEntryCount: number;
  uniqueCount: number;
  byteLength: number;
  hadBom: boolean;
  lowEntropyWarning: boolean;
}

export interface CustomWordlistParseFailure {
  ok: false;
  error: PassphraseError;
}

export type CustomWordlistOutcome =
  | CustomWordlistParseResult
  | CustomWordlistParseFailure;

export type DisplayTokenKind =
  | "word"
  | "separator"
  | "extra-digit"
  | "extra-symbol";

export interface PassphraseDisplayToken {
  kind: DisplayTokenKind;
  text: string;
}

export interface PassphraseItem {
  /** Final plain passphrase string (what gets copied/exported). */
  phrase: string;
  /** Structured display segments for low-saturation visual separation. */
  tokens: readonly PassphraseDisplayToken[];
  /** Base selected words (lowercase). */
  baseWords: readonly string[];
  /** Dice roll codes for built-in EFF wordlists (e.g., "34152"). */
  diceRolls?: readonly string[];
}

export type StrengthLevel =
  | "very-weak"
  | "weak"
  | "fair"
  | "strong"
  | "very-strong";

export type CrackTimeUnit =
  | "instant"
  | "seconds"
  | "minutes"
  | "hours"
  | "days"
  | "years"
  | "thousand-years"
  | "million-years"
  | "billion-years"
  | "exceeds-universe";

export interface CrackTimeEstimate {
  unit: CrackTimeUnit;
  value?: number;
}

export interface EntropyBreakdown {
  wordsBits: number;
  caseBits: number;
  separatorBits: number;
  extraDigitsBits: number;
  extraSymbolsBits: number;
  extraBits: number;
  totalBits: number;
}

export interface PassphraseStrength {
  entropyBits: number;
  breakdown: EntropyBreakdown;
  level: StrengthLevel;
  lowEntropyWarning: boolean;
  slowHashCrackTime: CrackTimeEstimate;
  fastGpuCrackTime: CrackTimeEstimate;
}

export type PassphraseErrorCode =
  | "CRYPTO_UNAVAILABLE"
  | "CSPRNG_FAILED"
  | "ABORTED"
  | "INVALID_WORDLIST"
  | "WORDLIST_LOAD_FAILED"
  | "INVALID_WORD_COUNT"
  | "WORD_COUNT_OUT_OF_RANGE"
  | "INVALID_COUNT"
  | "COUNT_EXCEEDED"
  | "INVALID_CASE_STYLE"
  | "INVALID_SEPARATOR_MODE"
  | "SEPARATOR_TOO_LONG"
  | "INVALID_EXTRA_DIGITS"
  | "INVALID_EXTRA_SYMBOLS"
  | "INVALID_APPEND_POSITION"
  | "INVALID_SURROGATE"
  | "WORD_COUNT_EXCEEDS_UNIQUE_POOL"
  | "CUSTOM_WORDLIST_EMPTY"
  | "CUSTOM_WORDLIST_TOO_LARGE"
  | "CUSTOM_WORDLIST_TOO_MANY_WORDS"
  | "CUSTOM_WORDLIST_TOO_SMALL"
  | "DICE_INPUT_EMPTY"
  | "DICE_GROUPS_EXCEEDED"
  | "DICE_GROUP_INVALID";

export interface PassphraseError {
  code: PassphraseErrorCode;
  min?: number;
  max?: number;
  available?: number;
  maxBytes?: number;
  groupIndex?: number; // 1-based group index for DICE_GROUP_INVALID (never echoes roll text)
  expectedDigits?: number;
}

export interface GeneratePassphrasesSuccess {
  ok: true;
  items: readonly PassphraseItem[];
  phrases: readonly string[];
  wordlistId: WordlistId;
  wordlistVersion: string;
  wordlistSize: number;
  strength: PassphraseStrength;
  warnings: readonly string[];
  durationMs: number;
}

export interface PassphraseFailure {
  ok: false;
  error: PassphraseError;
}

export type GeneratePassphrasesOutcome =
  | GeneratePassphrasesSuccess
  | PassphraseFailure;

export interface DiceLookupSuccess {
  ok: true;
  item: PassphraseItem;
  wordlistId: EffWordlistId;
  wordlistVersion: string;
  wordlistSize: number;
  diceCount: number;
  strength: PassphraseStrength;
  warnings: readonly string[];
}

export type DiceLookupOutcome = DiceLookupSuccess | PassphraseFailure;

export interface ExportFileMeta {
  content: string;
  mimeType: string;
  filename: string;
  extension: ".txt" | ".json" | ".csv";
}

export const DEFAULT_PASSPHRASE_CONFIG: GeneratePassphrasesRequest = {
  wordlistId: "eff-large",
  wordCount: PASSPHRASE_LIMITS.DEFAULT_WORD_COUNT,
  count: PASSPHRASE_LIMITS.DEFAULT_BATCH_COUNT,
  noDuplicateWords: false,
  caseStyle: "lowercase",
  separatorMode: "hyphen",
  customSeparator: "-",
  appendNumber: false,
  extraDigits: 1,
  numberPosition: "random-word",
  appendSymbol: false,
  extraSymbols: 1,
  symbolPosition: "random-word",
  customWordlistText: "",
  customIgnoreCase: true,
};
