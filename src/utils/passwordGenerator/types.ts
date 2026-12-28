/**
 * @file Type definitions, A-013 safety boundaries, and A-016 whitelists
 * for T-09 Password Generator (FEAT-T-09).
 *
 * Strictly pure TypeScript types and constants. No browser storage,
 * no network calls, and no non-cryptographic randomness.
 */

export const PASSWORD_MODES = ["random", "passphrase", "pin"] as const;
export type PasswordMode = (typeof PASSWORD_MODES)[number];

export const BATCH_OUTPUT_FORMATS = ["plain", "json", "csv"] as const;
export type BatchOutputFormat = (typeof BATCH_OUTPUT_FORMATS)[number];

export const PASSPHRASE_SEPARATORS = ["-", "_", ".", " ", ""] as const;
export type PassphraseSeparator = (typeof PASSPHRASE_SEPARATORS)[number];

export type StrengthLevel =
  | "very-weak"
  | "weak"
  | "fair"
  | "strong"
  | "very-strong";

/**
 * A-013 candidate safety boundaries (explicit & testable; pending formal freeze).
 */
export const PASSWORD_GENERATOR_LIMITS = {
  MIN_PASSWORD_LENGTH: 4,
  MAX_PASSWORD_LENGTH: 128,
  DEFAULT_PASSWORD_LENGTH: 16,
  MIN_BATCH_COUNT: 1,
  MAX_BATCH_COUNT: 100,
  DEFAULT_BATCH_COUNT: 1,
  MIN_PASSPHRASE_WORDS: 3,
  MAX_PASSPHRASE_WORDS: 12,
  DEFAULT_PASSPHRASE_WORDS: 4,
  MIN_PIN_LENGTH: 4,
  MAX_PIN_LENGTH: 32,
  DEFAULT_PIN_LENGTH: 6,
  MAX_UNIQUE_PIN_LENGTH: 10,
  MAX_CUSTOM_CHARS_LENGTH: 256,
  MIN_POOL_SIZE: 2,
} as const;

export const UPPERCASE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const LOWERCASE_CHARS = "abcdefghijklmnopqrstuvwxyz";
export const DIGIT_CHARS = "0123456789";
export const DEFAULT_SYMBOL_CHARS = "!@#$%^&*()-_=+[]{};:,.?";

/**
 * Characters considered visually ambiguous or prone to shell/quote escaping issues.
 */
export const AMBIGUOUS_CHARS = "0O1lI|`'\"\\";

export interface CryptoProvider {
  getRandomValues: (array: Uint32Array<ArrayBuffer>) => Uint32Array<ArrayBuffer>;
}

export interface CsprngCapability {
  available: boolean;
}

export type PasswordGeneratorErrorCode =
  | "CRYPTO_UNAVAILABLE"
  | "CSPRNG_FAILED"
  | "INVALID_MODE"
  | "INVALID_COUNT"
  | "COUNT_EXCEEDED"
  | "INVALID_LENGTH"
  | "LENGTH_OUT_OF_RANGE"
  | "NO_CHARSET_SELECTED"
  | "CUSTOM_CHARS_TOO_LONG"
  | "INVALID_SURROGATE"
  | "POOL_TOO_SMALL"
  | "LENGTH_LESS_THAN_REQUIRED_CATEGORIES"
  | "LENGTH_EXCEEDS_UNIQUE_POOL"
  | "INVALID_SEPARATOR"
  | "ABORTED";

/**
 * Structured error payload. Never embeds passwords, passphrases,
 * custom symbol strings, or excluded character strings.
 */
export interface PasswordGeneratorError {
  code: PasswordGeneratorErrorCode;
  min?: number;
  max?: number;
  required?: number;
  available?: number;
}

export interface RandomPasswordConfig {
  length: number | string;
  uppercase: boolean;
  lowercase: boolean;
  digits: boolean;
  symbols: boolean;
  customSymbols: string;
  excludeAmbiguous: boolean;
  excludeChars: string;
  requireEachSelectedSet: boolean;
  noDuplicateChars: boolean;
}

export interface PassphraseConfig {
  wordCount: number | string;
  separator: PassphraseSeparator;
  capitalize: boolean;
  includeNumber: boolean;
}

export interface PinConfig {
  length: number | string;
  noDuplicateDigits: boolean;
}

export interface GeneratePasswordsRequest {
  mode: PasswordMode;
  count: number | string;
  random?: Partial<RandomPasswordConfig>;
  passphrase?: Partial<PassphraseConfig>;
  pin?: Partial<PinConfig>;
}

export interface GeneratePasswordsRuntimeOptions {
  cryptoProvider?: CryptoProvider | null;
  signal?: AbortSignal;
}

export interface PasswordStrengthAssessment {
  entropyBits: number;
  poolSize: number;
  level: StrengthLevel;
  combinationsLog10: number;
  lowEntropyWarning: boolean;
}

export interface ResolvedCharPools {
  categories: string[][];
  mergedPool: string[];
  selectedCategoryCount: number;
}

export interface GeneratePasswordsSuccess {
  ok: true;
  mode: PasswordMode;
  passwords: string[];
  strength: PasswordStrengthAssessment;
  effectivePoolSize: number;
  durationMs: number;
}

export interface GeneratePasswordsFailure {
  ok: false;
  error: PasswordGeneratorError;
}

export type GeneratePasswordsOutcome =
  | GeneratePasswordsSuccess
  | GeneratePasswordsFailure;

export interface ExportFileMeta {
  content: string;
  mimeType: string;
  filename: string;
  extension: string;
}

export const DEFAULT_RANDOM_CONFIG: RandomPasswordConfig = {
  length: PASSWORD_GENERATOR_LIMITS.DEFAULT_PASSWORD_LENGTH,
  uppercase: true,
  lowercase: true,
  digits: true,
  symbols: true,
  customSymbols: DEFAULT_SYMBOL_CHARS,
  excludeAmbiguous: false,
  excludeChars: "",
  requireEachSelectedSet: true,
  noDuplicateChars: false,
};

export const DEFAULT_PASSPHRASE_CONFIG: PassphraseConfig = {
  wordCount: PASSWORD_GENERATOR_LIMITS.DEFAULT_PASSPHRASE_WORDS,
  separator: "-",
  capitalize: true,
  includeNumber: true,
};

export const DEFAULT_PIN_CONFIG: PinConfig = {
  length: PASSWORD_GENERATOR_LIMITS.DEFAULT_PIN_LENGTH,
  noDuplicateDigits: false,
};
