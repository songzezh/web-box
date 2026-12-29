/**
 * @file Type definitions, A-013 candidate limits, and A-016 rule whitelist
 * constants for T-42 Password Strength Evaluator (FEAT-T-42).
 *
 * Security invariants:
 * - Zero plaintext storage in PatternToken, errors, warnings, or suggestions.
 * - All thresholds are explicit candidate constants pending Q-03 / Q-06 freeze.
 */

export const PASSWORD_STRENGTH_RULES_VERSION =
  "ps-rules-2026-candidate-v1" as const;

export const PASSWORD_STRENGTH_LIMITS = {
  /** Max password length in Unicode code points (A-013 candidate). */
  MAX_PASSWORD_LENGTH: 256,
  /** Max number of user-supplied context words (A-013 candidate). */
  MAX_CONTEXT_WORDS: 10,
  /** Max length of a single context word in Unicode code points. */
  MAX_CONTEXT_WORD_LENGTH: 64,
  /** Max total UTF-8 byte length of context words input. */
  MAX_CONTEXT_TOTAL_BYTES: 1024,
  /** Minimum context word length to avoid false-positive penalties. */
  MIN_CONTEXT_WORD_LENGTH: 3,
  /** Legacy bcrypt 72-byte UTF-8 truncation advisory threshold. */
  BCRYPT_BYTE_LIMIT: 72,
  /** Entropy gap (bits) threshold to flag predictable-pattern illusion. */
  ENTROPY_GAP_WARNING_BITS: 15,
} as const;

export type PolicyMode = "nist" | "enterprise";

export const POLICY_MODES: readonly PolicyMode[] = [
  "nist",
  "enterprise",
] as const;

export type StrengthScore = 0 | 1 | 2 | 3 | 4;

export type StrengthLevel =
  | "very-weak"
  | "weak"
  | "fair"
  | "strong"
  | "very-strong";

export type PatternKind =
  | "dictionary"
  | "context"
  | "spatial"
  | "repeat"
  | "sequence"
  | "date"
  | "bruteforce";

export type PatternRisk = "high" | "medium" | "low";

export type DictionarySource = "leaked" | "english" | "pinyin" | "name-date";

export type SequenceType = "lower" | "upper" | "digits" | "symbols";

/**
 * Pattern segment returned by the optimal DP partition.
 * Intentionally omits raw plaintext slices so masked UI and logs can never
 * accidentally leak password fragments.
 */
export interface PatternToken {
  /** Inclusive start index in Unicode code points. */
  start: number;
  /** Exclusive end index in Unicode code points. */
  end: number;
  /** Segment length in Unicode code points (`end - start`). */
  length: number;
  kind: PatternKind;
  risk: PatternRisk;
  /** Estimated guesses for this single segment (clamped to safe finite max). */
  guesses: number;
  /** Base-10 logarithm of estimated guesses (overflow-safe). */
  guessesLog10: number;
  // Dictionary / context metadata
  dictionarySource?: DictionarySource;
  rank?: number;
  reversed?: boolean;
  l33t?: boolean;
  caseVariant?: "lower" | "title" | "upper" | "mixed";
  // Spatial metadata
  keyboardName?: "qwerty" | "numpad";
  turns?: number;
  shiftedCount?: number;
  // Repeat metadata
  repeatCount?: number;
  baseLength?: number;
  // Sequence metadata
  sequenceType?: SequenceType;
  ascending?: boolean;
  step?: number;
  // Date metadata
  dateHasSeparator?: boolean;
  dateHasYear?: boolean;
}

export type CrackScenarioId =
  | "online-throttled"
  | "online-unthrottled"
  | "offline-slow-hash"
  | "offline-fast-gpu";

export type CrackTimeUnit =
  | "instant"
  | "seconds"
  | "minutes"
  | "hours"
  | "days"
  | "months"
  | "years"
  | "centuries"
  | "million-years"
  | "billion-years"
  | "exceeds-universe";

export interface CrackTimeEstimate {
  scenarioId: CrackScenarioId;
  guessesPerSecond: number;
  unit: CrackTimeUnit;
  value?: number;
  log10Seconds: number;
}

export interface PasswordComposition {
  codePointLength: number;
  utf8ByteLength: number;
  uniqueCharCount: number;
  repetitionRatio: number;
  uppercaseCount: number;
  lowercaseCount: number;
  digitCount: number;
  symbolCount: number;
  nonAsciiCount: number;
  whitespaceCount: number;
  poolSize: number;
  hasLeadingOrTrailingWhitespace: boolean;
  hasZeroWidthChars: boolean;
}

export type PolicyCheckId =
  | "nist-min-length"
  | "nist-recommended-length"
  | "nist-no-weak-patterns"
  | "nist-no-context-words"
  | "nist-unicode-clean"
  | "enterprise-min-length"
  | "enterprise-uppercase"
  | "enterprise-lowercase"
  | "enterprise-digit"
  | "enterprise-symbol"
  | "enterprise-no-weak-patterns";

export interface PolicyCheckItem {
  id: PolicyCheckId;
  passed: boolean;
  requirement: "required" | "recommended";
}

export type PasswordWarningCode =
  | "BCRYPT_72_BYTE_TRUNCATION"
  | "LEADING_OR_TRAILING_WHITESPACE"
  | "ZERO_WIDTH_CHARACTERS"
  | "PATTERN_ENTROPY_GAP";

export type SuggestionCode =
  | "USE_LONGER_PASSWORD"
  | "AVOID_COMMON_DICTIONARY"
  | "AVOID_LEETSPEAK_SUBSTITUTION"
  | "AVOID_CONTEXT_WORDS"
  | "AVOID_KEYBOARD_WALK"
  | "AVOID_REPETITION"
  | "AVOID_SEQUENCE"
  | "AVOID_DATE_YEAR"
  | "ADD_CHARACTER_VARIETY"
  | "REMOVE_EDGE_WHITESPACE"
  | "REMOVE_ZERO_WIDTH"
  | "STRONG_KEEP_UNIQUE_2FA";

export type PasswordStrengthErrorCode =
  | "INPUT_TOO_LONG"
  | "INVALID_SURROGATE"
  | "CONTEXT_TOO_MANY_WORDS"
  | "CONTEXT_WORD_TOO_LONG"
  | "CONTEXT_TOO_LARGE"
  | "DICTIONARY_LOAD_FAILED";

export interface PasswordStrengthError {
  code: PasswordStrengthErrorCode;
  field?: "password" | "contextWords";
  max?: number;
  actual?: number;
}

export interface PasswordStrengthEvaluation {
  status: "ok";
  rulesVersion: typeof PASSWORD_STRENGTH_RULES_VERSION;
  dictionaryVersion: string;
  score: StrengthScore;
  level: StrengthLevel;
  effectiveEntropyBits: number;
  naiveEntropyBits: number;
  entropyGapBits: number;
  hasSignificantEntropyGap: boolean;
  guesses: number;
  guessesLog10: number;
  crackTimes: readonly CrackTimeEstimate[];
  composition: PasswordComposition;
  patterns: readonly PatternToken[];
  policyMode: PolicyMode;
  policyChecks: readonly PolicyCheckItem[];
  policyPassed: boolean;
  warnings: readonly PasswordWarningCode[];
  suggestions: readonly SuggestionCode[];
}

export interface PasswordStrengthEmpty {
  status: "empty";
  rulesVersion: typeof PASSWORD_STRENGTH_RULES_VERSION;
}

export interface PasswordStrengthErrorOutcome {
  status: "error";
  rulesVersion: typeof PASSWORD_STRENGTH_RULES_VERSION;
  error: PasswordStrengthError;
}

export type PasswordStrengthOutcome =
  | PasswordStrengthEmpty
  | PasswordStrengthErrorOutcome
  | PasswordStrengthEvaluation;

export interface EvaluatePasswordInput {
  password: string;
  contextWords?: readonly string[] | string;
  policyMode?: PolicyMode;
}

export interface WeakDictionaryEntry {
  rank: number;
  source: DictionarySource;
}

export interface LoadedWeakDictionary {
  version: string;
  entries: ReadonlyMap<string, WeakDictionaryEntry>;
  size: number;
}
