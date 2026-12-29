/**
 * @file Pure local pattern-aware password strength evaluation engine for T-42
 * Password Strength Evaluator (FEAT-T-42).
 *
 * Security & privacy invariants:
 * - 100% pure browser-local in-memory computation.
 * - Zero external network requests (never queries online breach APIs).
 * - Zero console logging, zero persistence, zero plaintext in errors/warnings/suggestions.
 * - Unicode code-point accurate (`Array.from`) + UTF-8 byte length + bcrypt 72B check.
 */

import { solveOptimalPartition } from "./dpSolver.ts";
import { loadWeakDictionary } from "./dictionaryLoader.ts";
import {
  matchContextWords,
  matchDatesAndYears,
  matchDictionary,
  matchRepeats,
  matchSequences,
  matchSpatial,
} from "./matchers.ts";
import {
  PASSWORD_STRENGTH_LIMITS,
  PASSWORD_STRENGTH_RULES_VERSION,
  type CrackScenarioId,
  type CrackTimeEstimate,
  type EvaluatePasswordInput,
  type LoadedWeakDictionary,
  type PasswordComposition,
  type PasswordStrengthEvaluation,
  type PasswordStrengthOutcome,
  type PasswordWarningCode,
  type PatternToken,
  type PolicyCheckItem,
  type PolicyMode,
  type StrengthLevel,
  type StrengthScore,
  type SuggestionCode,
} from "./types.ts";

const LOG2_OF_10 = Math.log2(10);
const UNIVERSE_AGE_YEARS = 13.8e9;
const SECONDS_PER_DAY = 86_400;
const SECONDS_PER_MONTH = 30.4375 * SECONDS_PER_DAY;
const SECONDS_PER_YEAR = 365.25 * SECONDS_PER_DAY;

const ZERO_WIDTH_CODE_POINTS = new Set<number>([
  0x200b, // ZERO WIDTH SPACE
  0x200c, // ZERO WIDTH NON-JOINER
  0x200d, // ZERO WIDTH JOINER
  0x2060, // WORD JOINER
  0xfeff, // ZERO WIDTH NO-BREAK SPACE / BOM
]);

export const CRACK_SCENARIOS: ReadonlyArray<{
  id: CrackScenarioId;
  guessesPerSecond: number;
}> = [
  { id: "online-throttled", guessesPerSecond: 100 / 3600 }, // 100/hour
  { id: "online-unthrottled", guessesPerSecond: 10 }, // 10/sec
  { id: "offline-slow-hash", guessesPerSecond: 1e4 }, // 10^4/sec (Argon2/scrypt/bcrypt)
  { id: "offline-fast-gpu", guessesPerSecond: 1e10 }, // 10^10/sec (fast unsalted/weak hash GPU)
] as const;

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Detect unpaired UTF-16 surrogate code units.
 */
export function hasUnpairedSurrogate(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      if (i + 1 >= text.length) return true;
      const next = text.charCodeAt(i + 1);
      if (next < 0xdc00 || next > 0xdfff) return true;
      i++;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return true;
    }
  }
  return false;
}

export function measureUtf8Bytes(text: string): number {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(text).byteLength;
  }
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const cp = text.codePointAt(i)!;
    if (cp <= 0x7f) bytes += 1;
    else if (cp <= 0x7ff) bytes += 2;
    else if (cp <= 0xffff) bytes += 3;
    else {
      bytes += 4;
      i++;
    }
  }
  return bytes;
}

/**
 * Classify effective entropy (bits) into 5 transparent tiers:
 * - `< 28`: 0 very-weak
 * - `28..39.9`: 1 weak
 * - `40..59.9`: 2 fair
 * - `60..79.9`: 3 strong
 * - `>= 80`: 4 very-strong
 */
export function classifyEffectiveEntropy(entropyBits: number): {
  score: StrengthScore;
  level: StrengthLevel;
} {
  if (entropyBits < 28) return { score: 0, level: "very-weak" };
  if (entropyBits < 40) return { score: 1, level: "weak" };
  if (entropyBits < 60) return { score: 2, level: "fair" };
  if (entropyBits < 80) return { score: 3, level: "strong" };
  return { score: 4, level: "very-strong" };
}

/**
 * Estimate average crack duration for `G_avg = max(1, G / 2)` at `rate` guesses/sec,
 * computed strictly in log10 space to prevent overflow.
 */
export function estimateCrackTimeForScenario(
  guessesLog10: number,
  scenarioId: CrackScenarioId,
  guessesPerSecond: number,
): CrackTimeEstimate {
  // log10(G_avg) = max(0, guessesLog10 - log10(2))
  const avgGuessesLog10 = Math.max(0, guessesLog10 - Math.LOG10E * Math.LN2);
  const log10Seconds = avgGuessesLog10 - Math.log10(guessesPerSecond);

  if (!Number.isFinite(log10Seconds) || log10Seconds < 0) {
    return {
      scenarioId,
      guessesPerSecond,
      unit: "instant",
      log10Seconds: Number.isFinite(log10Seconds) ? log10Seconds : -Infinity,
    };
  }

  const log10Years = log10Seconds - Math.log10(SECONDS_PER_YEAR);
  if (log10Years >= Math.log10(UNIVERSE_AGE_YEARS)) {
    return {
      scenarioId,
      guessesPerSecond,
      unit: "exceeds-universe",
      log10Seconds,
    };
  }

  const seconds = 10 ** log10Seconds;
  if (seconds < 60) {
    return {
      scenarioId,
      guessesPerSecond,
      unit: "seconds",
      value: Math.max(1, Math.round(seconds)),
      log10Seconds,
    };
  }
  const minutes = seconds / 60;
  if (minutes < 60) {
    return {
      scenarioId,
      guessesPerSecond,
      unit: "minutes",
      value: Math.round(minutes),
      log10Seconds,
    };
  }
  const hours = minutes / 60;
  if (hours < 24) {
    return {
      scenarioId,
      guessesPerSecond,
      unit: "hours",
      value: Math.round(hours),
      log10Seconds,
    };
  }
  const days = hours / 24;
  if (days < 30.4375) {
    return {
      scenarioId,
      guessesPerSecond,
      unit: "days",
      value: Math.round(days),
      log10Seconds,
    };
  }
  const months = seconds / SECONDS_PER_MONTH;
  if (months < 12) {
    return {
      scenarioId,
      guessesPerSecond,
      unit: "months",
      value: Math.round(months),
      log10Seconds,
    };
  }
  const years = seconds / SECONDS_PER_YEAR;
  if (years < 100) {
    return {
      scenarioId,
      guessesPerSecond,
      unit: "years",
      value: Math.round(years),
      log10Seconds,
    };
  }
  if (years < 1_000_000) {
    return {
      scenarioId,
      guessesPerSecond,
      unit: "centuries",
      value: Math.max(1, Math.round(years / 100)),
      log10Seconds,
    };
  }
  if (years < 1_000_000_000) {
    return {
      scenarioId,
      guessesPerSecond,
      unit: "million-years",
      value: round1(years / 1_000_000),
      log10Seconds,
    };
  }
  return {
    scenarioId,
    guessesPerSecond,
    unit: "billion-years",
    value: round1(years / 1_000_000_000),
    log10Seconds,
  };
}

/**
 * Parse optional context words input (array or comma/whitespace-separated string).
 */
export function parseContextWords(raw?: readonly string[] | string):
  | { ok: true; words: string[] }
  | {
      ok: false;
      error: {
        code:
          | "INVALID_SURROGATE"
          | "CONTEXT_TOO_MANY_WORDS"
          | "CONTEXT_WORD_TOO_LONG"
          | "CONTEXT_TOO_LARGE";
        field: "contextWords";
        max?: number;
        actual?: number;
      };
    } {
  if (raw === undefined || raw === null) {
    return { ok: true, words: [] };
  }

  let items: string[];
  let totalBytes: number;

  if (typeof raw === "string") {
    if (hasUnpairedSurrogate(raw)) {
      return {
        ok: false,
        error: { code: "INVALID_SURROGATE", field: "contextWords" },
      };
    }
    totalBytes = measureUtf8Bytes(raw);
    if (totalBytes > PASSWORD_STRENGTH_LIMITS.MAX_CONTEXT_TOTAL_BYTES) {
      return {
        ok: false,
        error: {
          code: "CONTEXT_TOO_LARGE",
          field: "contextWords",
          max: PASSWORD_STRENGTH_LIMITS.MAX_CONTEXT_TOTAL_BYTES,
          actual: totalBytes,
        },
      };
    }
    items = raw
      .split(/[\s,，;；\r\n]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  } else {
    totalBytes = 0;
    items = [];
    for (const entry of raw) {
      if (hasUnpairedSurrogate(entry)) {
        return {
          ok: false,
          error: { code: "INVALID_SURROGATE", field: "contextWords" },
        };
      }
      const trimmed = entry.trim();
      if (trimmed.length === 0) continue;
      totalBytes += measureUtf8Bytes(trimmed);
      if (totalBytes > PASSWORD_STRENGTH_LIMITS.MAX_CONTEXT_TOTAL_BYTES) {
        return {
          ok: false,
          error: {
            code: "CONTEXT_TOO_LARGE",
            field: "contextWords",
            max: PASSWORD_STRENGTH_LIMITS.MAX_CONTEXT_TOTAL_BYTES,
            actual: totalBytes,
          },
        };
      }
      items.push(trimmed);
    }
  }

  if (items.length > PASSWORD_STRENGTH_LIMITS.MAX_CONTEXT_WORDS) {
    return {
      ok: false,
      error: {
        code: "CONTEXT_TOO_MANY_WORDS",
        field: "contextWords",
        max: PASSWORD_STRENGTH_LIMITS.MAX_CONTEXT_WORDS,
        actual: items.length,
      },
    };
  }

  for (const w of items) {
    const len = Array.from(w).length;
    if (len > PASSWORD_STRENGTH_LIMITS.MAX_CONTEXT_WORD_LENGTH) {
      return {
        ok: false,
        error: {
          code: "CONTEXT_WORD_TOO_LONG",
          field: "contextWords",
          max: PASSWORD_STRENGTH_LIMITS.MAX_CONTEXT_WORD_LENGTH,
          actual: len,
        },
      };
    }
  }

  return { ok: true, words: items };
}

function analyzeComposition(
  password: string,
  chars: readonly string[],
): PasswordComposition {
  const unique = new Set<string>();
  let uppercaseCount = 0;
  let lowercaseCount = 0;
  let digitCount = 0;
  let symbolCount = 0;
  let nonAsciiCount = 0;
  let whitespaceCount = 0;
  let hasZeroWidthChars = false;

  for (const ch of chars) {
    unique.add(ch);
    const cp = ch.codePointAt(0) ?? 0;
    if (ZERO_WIDTH_CODE_POINTS.has(cp)) {
      hasZeroWidthChars = true;
    }
    if (cp >= 0x41 && cp <= 0x5a) {
      uppercaseCount++;
    } else if (cp >= 0x61 && cp <= 0x7a) {
      lowercaseCount++;
    } else if (cp >= 0x30 && cp <= 0x39) {
      digitCount++;
    } else if (/\s/.test(ch)) {
      whitespaceCount++;
    } else if (cp >= 0x21 && cp <= 0x7e) {
      symbolCount++;
    } else {
      nonAsciiCount++;
    }
  }

  let poolSize = 0;
  if (lowercaseCount > 0) poolSize += 26;
  if (uppercaseCount > 0) poolSize += 26;
  if (digitCount > 0) poolSize += 10;
  if (symbolCount > 0) poolSize += 32;
  if (whitespaceCount > 0) poolSize += 1;
  if (nonAsciiCount > 0) poolSize += 100;

  const codePointLength = chars.length;
  const uniqueCharCount = unique.size;
  const repetitionRatio =
    codePointLength > 0
      ? round1(((codePointLength - uniqueCharCount) / codePointLength) * 100)
      : 0;

  const firstChar = chars[0];
  const lastChar = chars[chars.length - 1];
  const hasLeadingOrTrailingWhitespace =
    codePointLength > 0 && (/\s/.test(firstChar) || /\s/.test(lastChar));

  return {
    codePointLength,
    utf8ByteLength: measureUtf8Bytes(password),
    uniqueCharCount,
    repetitionRatio,
    uppercaseCount,
    lowercaseCount,
    digitCount,
    symbolCount,
    nonAsciiCount,
    whitespaceCount,
    poolSize,
    hasLeadingOrTrailingWhitespace,
    hasZeroWidthChars,
  };
}

function buildPolicyChecks(
  policyMode: PolicyMode,
  composition: PasswordComposition,
  patterns: readonly PatternToken[],
  effectiveEntropyBits: number,
): { checks: PolicyCheckItem[]; passed: boolean } {
  const hasHighRiskPattern = patterns.some(
    (p) => p.kind !== "bruteforce" && p.risk === "high",
  );
  const hasContextHit = patterns.some((p) => p.kind === "context");
  const noWeakPatterns = !hasHighRiskPattern && effectiveEntropyBits >= 40;

  if (policyMode === "nist") {
    const checks: PolicyCheckItem[] = [
      {
        id: "nist-min-length",
        passed: composition.codePointLength >= 8,
        requirement: "required",
      },
      {
        id: "nist-recommended-length",
        passed: composition.codePointLength >= 12,
        requirement: "recommended",
      },
      {
        id: "nist-no-weak-patterns",
        passed: noWeakPatterns,
        requirement: "required",
      },
      {
        id: "nist-no-context-words",
        passed: !hasContextHit,
        requirement: "required",
      },
      {
        id: "nist-unicode-clean",
        passed:
          !composition.hasZeroWidthChars &&
          !composition.hasLeadingOrTrailingWhitespace,
        requirement: "recommended",
      },
    ];
    const passed = checks
      .filter((c) => c.requirement === "required")
      .every((c) => c.passed);
    return { checks, passed };
  }

  const checks: PolicyCheckItem[] = [
    {
      id: "enterprise-min-length",
      passed: composition.codePointLength >= 12,
      requirement: "required",
    },
    {
      id: "enterprise-uppercase",
      passed: composition.uppercaseCount > 0,
      requirement: "required",
    },
    {
      id: "enterprise-lowercase",
      passed: composition.lowercaseCount > 0,
      requirement: "required",
    },
    {
      id: "enterprise-digit",
      passed: composition.digitCount > 0,
      requirement: "required",
    },
    {
      id: "enterprise-symbol",
      passed: composition.symbolCount > 0,
      requirement: "required",
    },
    {
      id: "enterprise-no-weak-patterns",
      passed: noWeakPatterns && !hasContextHit,
      requirement: "required",
    },
  ];
  const passed = checks.every((c) => c.passed);
  return { checks, passed };
}

function buildSuggestions(
  score: StrengthScore,
  composition: PasswordComposition,
  patterns: readonly PatternToken[],
  policyMode: PolicyMode,
): SuggestionCode[] {
  const suggestions: SuggestionCode[] = [];
  const pushUnique = (code: SuggestionCode) => {
    if (!suggestions.includes(code) && suggestions.length < 4) {
      suggestions.push(code);
    }
  };

  if (patterns.some((p) => p.kind === "context")) {
    pushUnique("AVOID_CONTEXT_WORDS");
  }
  if (patterns.some((p) => p.kind === "dictionary" && p.l33t)) {
    pushUnique("AVOID_LEETSPEAK_SUBSTITUTION");
  } else if (patterns.some((p) => p.kind === "dictionary")) {
    pushUnique("AVOID_COMMON_DICTIONARY");
  }
  if (patterns.some((p) => p.kind === "spatial")) {
    pushUnique("AVOID_KEYBOARD_WALK");
  }
  if (patterns.some((p) => p.kind === "repeat")) {
    pushUnique("AVOID_REPETITION");
  }
  if (patterns.some((p) => p.kind === "sequence")) {
    pushUnique("AVOID_SEQUENCE");
  }
  if (patterns.some((p) => p.kind === "date")) {
    pushUnique("AVOID_DATE_YEAR");
  }
  if (composition.hasZeroWidthChars) {
    pushUnique("REMOVE_ZERO_WIDTH");
  }
  if (composition.hasLeadingOrTrailingWhitespace) {
    pushUnique("REMOVE_EDGE_WHITESPACE");
  }
  if (composition.codePointLength < 12) {
    pushUnique("USE_LONGER_PASSWORD");
  }
  if (
    policyMode === "enterprise" &&
    (composition.uppercaseCount === 0 ||
      composition.lowercaseCount === 0 ||
      composition.digitCount === 0 ||
      composition.symbolCount === 0)
  ) {
    pushUnique("ADD_CHARACTER_VARIETY");
  } else if (score < 3 && composition.poolSize <= 26) {
    pushUnique("ADD_CHARACTER_VARIETY");
  }

  if (suggestions.length === 0) {
    if (score >= 3) {
      pushUnique("STRONG_KEEP_UNIQUE_2FA");
    } else {
      pushUnique("USE_LONGER_PASSWORD");
    }
  }

  return suggestions;
}

/**
 * Synchronous evaluation given an already-loaded self-hosted dictionary.
 * Ideal for deterministic unit tests and instant re-evaluations after load.
 */
export function evaluatePasswordStrengthSync(
  input: EvaluatePasswordInput,
  dictionary: LoadedWeakDictionary,
): PasswordStrengthOutcome {
  const password = input.password ?? "";
  const policyMode: PolicyMode = input.policyMode ?? "nist";

  if (password.length === 0) {
    return {
      status: "empty",
      rulesVersion: PASSWORD_STRENGTH_RULES_VERSION,
    };
  }

  if (hasUnpairedSurrogate(password)) {
    return {
      status: "error",
      rulesVersion: PASSWORD_STRENGTH_RULES_VERSION,
      error: {
        code: "INVALID_SURROGATE",
        field: "password",
      },
    };
  }

  const chars = Array.from(password);
  if (chars.length > PASSWORD_STRENGTH_LIMITS.MAX_PASSWORD_LENGTH) {
    return {
      status: "error",
      rulesVersion: PASSWORD_STRENGTH_RULES_VERSION,
      error: {
        code: "INPUT_TOO_LONG",
        field: "password",
        max: PASSWORD_STRENGTH_LIMITS.MAX_PASSWORD_LENGTH,
        actual: chars.length,
      },
    };
  }

  const parsedContext = parseContextWords(input.contextWords);
  if (!parsedContext.ok) {
    return {
      status: "error",
      rulesVersion: PASSWORD_STRENGTH_RULES_VERSION,
      error: parsedContext.error,
    };
  }

  const composition = analyzeComposition(password, chars);

  const candidates: PatternToken[] = [
    ...matchDictionary(chars, dictionary.entries),
    ...matchContextWords(chars, parsedContext.words),
    ...matchSpatial(chars),
    ...matchRepeats(chars, dictionary.entries),
    ...matchSequences(chars),
    ...matchDatesAndYears(chars),
  ];

  const partition = solveOptimalPartition(
    chars.length,
    candidates,
    composition.poolSize,
  );

  const rawEffectiveBits = Math.max(0, partition.guessesLog10 * LOG2_OF_10);
  const effectiveEntropyBits = round1(rawEffectiveBits);
  const rawNaiveBits =
    composition.codePointLength * Math.log2(Math.max(1, composition.poolSize));
  const naiveEntropyBits = round1(rawNaiveBits);
  const entropyGapBits = Math.max(
    0,
    round1(naiveEntropyBits - effectiveEntropyBits),
  );
  const hasSignificantEntropyGap =
    entropyGapBits >= PASSWORD_STRENGTH_LIMITS.ENTROPY_GAP_WARNING_BITS &&
    partition.patterns.some((p) => p.kind !== "bruteforce");

  const { score, level } = classifyEffectiveEntropy(effectiveEntropyBits);

  const crackTimes = CRACK_SCENARIOS.map((sc) =>
    estimateCrackTimeForScenario(
      partition.guessesLog10,
      sc.id,
      sc.guessesPerSecond,
    ),
  );

  const { checks: policyChecks, passed: policyPassed } = buildPolicyChecks(
    policyMode,
    composition,
    partition.patterns,
    effectiveEntropyBits,
  );

  const warnings: PasswordWarningCode[] = [];
  if (composition.utf8ByteLength > PASSWORD_STRENGTH_LIMITS.BCRYPT_BYTE_LIMIT) {
    warnings.push("BCRYPT_72_BYTE_TRUNCATION");
  }
  if (composition.hasLeadingOrTrailingWhitespace) {
    warnings.push("LEADING_OR_TRAILING_WHITESPACE");
  }
  if (composition.hasZeroWidthChars) {
    warnings.push("ZERO_WIDTH_CHARACTERS");
  }
  if (hasSignificantEntropyGap) {
    warnings.push("PATTERN_ENTROPY_GAP");
  }

  const suggestions = buildSuggestions(
    score,
    composition,
    partition.patterns,
    policyMode,
  );

  const evaluation: PasswordStrengthEvaluation = {
    status: "ok",
    rulesVersion: PASSWORD_STRENGTH_RULES_VERSION,
    dictionaryVersion: dictionary.version,
    score,
    level,
    effectiveEntropyBits,
    naiveEntropyBits,
    entropyGapBits,
    hasSignificantEntropyGap,
    guesses: partition.guesses,
    guessesLog10: round1(partition.guessesLog10),
    crackTimes,
    composition,
    patterns: partition.patterns,
    policyMode,
    policyChecks,
    policyPassed,
    warnings,
    suggestions,
  };

  return evaluation;
}

/**
 * Asynchronous evaluation entry point: validates fast-fail constraints first,
 * then lazily loads the self-hosted weak dictionary chunk on demand.
 */
export async function evaluatePasswordStrength(
  input: EvaluatePasswordInput,
): Promise<PasswordStrengthOutcome> {
  const password = input.password ?? "";
  if (password.length === 0) {
    return {
      status: "empty",
      rulesVersion: PASSWORD_STRENGTH_RULES_VERSION,
    };
  }
  if (hasUnpairedSurrogate(password)) {
    return {
      status: "error",
      rulesVersion: PASSWORD_STRENGTH_RULES_VERSION,
      error: { code: "INVALID_SURROGATE", field: "password" },
    };
  }
  const cpLength = Array.from(password).length;
  if (cpLength > PASSWORD_STRENGTH_LIMITS.MAX_PASSWORD_LENGTH) {
    return {
      status: "error",
      rulesVersion: PASSWORD_STRENGTH_RULES_VERSION,
      error: {
        code: "INPUT_TOO_LONG",
        field: "password",
        max: PASSWORD_STRENGTH_LIMITS.MAX_PASSWORD_LENGTH,
        actual: cpLength,
      },
    };
  }

  const parsedContext = parseContextWords(input.contextWords);
  if (!parsedContext.ok) {
    return {
      status: "error",
      rulesVersion: PASSWORD_STRENGTH_RULES_VERSION,
      error: parsedContext.error,
    };
  }

  let dict: LoadedWeakDictionary;
  try {
    dict = await loadWeakDictionary();
  } catch {
    return {
      status: "error",
      rulesVersion: PASSWORD_STRENGTH_RULES_VERSION,
      error: { code: "DICTIONARY_LOAD_FAILED" },
    };
  }

  return evaluatePasswordStrengthSync(input, dict);
}
