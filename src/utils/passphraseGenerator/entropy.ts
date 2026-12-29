/**
 * @file Rigorous information-theoretic entropy breakdown & offline crack-time
 * estimator for T-41 Passphrase Generator (FEAT-T-41).
 *
 * Principles:
 * - Deterministic transforms (lowercase, title, upper, camel) and fixed
 *   separators contribute EXACTLY 0 extra bits of entropy.
 * - Only genuinely CSPRNG-selected choices (random word uppercasing,
 *   random-digit/symbol separators, appended random digits/symbols and
 *   random insertion slot) contribute real additional bits.
 * - Pure local mathematical estimation; never checks breach databases online.
 */

import {
  SAFE_SYMBOL_CHARS,
  type AppendPosition,
  type CaseStyle,
  type CrackTimeEstimate,
  type EntropyBreakdown,
  type PassphraseStrength,
  type SeparatorMode,
  type StrengthLevel, 
} from "./types.ts";

const SLOW_HASH_RATE = 1e6; // 10^6 guesses/sec (e.g., Argon2 / PBKDF2 offline)
const FAST_GPU_RATE = 1e12; // 10^12 guesses/sec (unsalted fast hash GPU cluster)
const UNIVERSE_AGE_YEARS = 13.8e9;

export interface EvaluatePassphraseEntropyInput {
  wordCount: number;
  wordlistSize: number;
  noDuplicateWords: boolean;
  caseStyle: CaseStyle;
  separatorMode: SeparatorMode;
  appendNumber: boolean;
  extraDigits: number;
  numberPosition: AppendPosition;
  appendSymbol: boolean;
  extraSymbols: number;
  symbolPosition: AppendPosition;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Classify total entropy (bits) into 5 transparent tiers:
 * - < 40: very-weak
 * - 40..59.9: weak
 * - 60..74.9: fair
 * - 75..99.9: strong
 * - >= 100: very-strong
 */
export function classifyPassphraseEntropy(entropyBits: number): StrengthLevel {
  if (entropyBits < 40) return "very-weak";
  if (entropyBits < 60) return "weak";
  if (entropyBits < 75) return "fair";
  if (entropyBits < 100) return "strong";
  return "very-strong";
}

/**
 * Estimate average brute-force search duration `2^(H - 1) / rate` in a
 * human-readable unit without floating-point overflow for high entropy.
 */
export function estimateCrackTime(
  entropyBits: number,
  guessesPerSecond: number,
): CrackTimeEstimate {
  if (!Number.isFinite(entropyBits) || entropyBits <= 0) {
    return { unit: "instant" };
  }

  // log10(seconds) = (H - 1) * log10(2) - log10(rate)
  const log10Seconds =
    (entropyBits - 1) * Math.LOG10E * Math.LN2 - Math.log10(guessesPerSecond);

  if (log10Seconds < 0) {
    return { unit: "instant" };
  }

  // Prevent overflow when converting very large log10Seconds
  const secondsPerYear = 365.25 * 24 * 3600;
  const log10Years = log10Seconds - Math.log10(secondsPerYear);

  if (log10Years >= Math.log10(UNIVERSE_AGE_YEARS)) {
    return { unit: "exceeds-universe" };
  }

  const seconds = 10 ** log10Seconds;
  if (seconds < 60) {
    return { unit: "seconds", value: Math.max(1, Math.round(seconds)) };
  }
  const minutes = seconds / 60;
  if (minutes < 60) {
    return { unit: "minutes", value: Math.round(minutes) };
  }
  const hours = minutes / 60;
  if (hours < 24) {
    return { unit: "hours", value: Math.round(hours) };
  }
  const days = hours / 24;
  if (days < 365.25) {
    return { unit: "days", value: Math.round(days) };
  }
  const years = seconds / secondsPerYear;
  if (years < 1_000) {
    return { unit: "years", value: Math.round(years) };
  }
  if (years < 1_000_000) {
    return {
      unit: "thousand-years",
      value: Math.round((years / 1_000) * 10) / 10,
    };
  }
  if (years < 1_000_000_000) {
    return {
      unit: "million-years",
      value: Math.round((years / 1_000_000) * 10) / 10,
    };
  }
  return {
    unit: "billion-years",
    value: Math.round((years / 1_000_000_000) * 10) / 10,
  };
}

/**
 * Compute exact itemised theoretical entropy breakdown and crack-time estimates.
 */
export function evaluatePassphraseStrength(
  input: EvaluatePassphraseEntropyInput,
): PassphraseStrength {
  const W = Math.max(0, Math.floor(input.wordCount));
  const V = Math.max(0, Math.floor(input.wordlistSize));

  let wordsBitsRaw = 0;
  if (W > 0 && V >= 2) {
    if (input.noDuplicateWords) {
      if (W <= V) {
        for (let i = 0; i < W; i++) {
          wordsBitsRaw += Math.log2(V - i);
        }
      }
    } else {
      wordsBitsRaw = W * Math.log2(V);
    }
  }

  // Deterministic case styles add strictly 0 bits; random-word-upper flips an independent
  // fair coin (1 bit) per word via CSPRNG.
  const caseBitsRaw = W > 0 && input.caseStyle === "random-word-upper" ? W : 0;

  // Fixed separators add strictly 0 bits; dynamic CSPRNG separators add (W - 1) * log2(S).
  let separatorBitsRaw = 0;
  if (W > 1) {
    if (input.separatorMode === "random-digit") {
      separatorBitsRaw = (W - 1) * Math.log2(10);
    } else if (input.separatorMode === "random-symbol") {
      separatorBitsRaw = (W - 1) * Math.log2(SAFE_SYMBOL_CHARS.length);
    }
  }

  // Extra random digits: d * log2(10) + (random-word slot selection log2(W) when W > 1)
  let extraDigitsBitsRaw = 0;
  if (input.appendNumber && W > 0 && input.extraDigits > 0) {
    extraDigitsBitsRaw =
      input.extraDigits * Math.log2(10) +
      (input.numberPosition === "random-word" && W > 1 ? Math.log2(W) : 0);
  }

  // Extra random symbols: s * log2(|SAFE_SYMBOL_CHARS|) + (random-word slot selection log2(W) when W > 1)
  let extraSymbolsBitsRaw = 0;
  if (input.appendSymbol && W > 0 && input.extraSymbols > 0) {
    extraSymbolsBitsRaw =
      input.extraSymbols * Math.log2(SAFE_SYMBOL_CHARS.length) +
      (input.symbolPosition === "random-word" && W > 1 ? Math.log2(W) : 0);
  }

  const extraBitsRaw =
    caseBitsRaw + separatorBitsRaw + extraDigitsBitsRaw + extraSymbolsBitsRaw;
  const totalBitsRaw = wordsBitsRaw + extraBitsRaw;

  const breakdown: EntropyBreakdown = {
    wordsBits: round1(wordsBitsRaw),
    caseBits: round1(caseBitsRaw),
    separatorBits: round1(separatorBitsRaw),
    extraDigitsBits: round1(extraDigitsBitsRaw),
    extraSymbolsBits: round1(extraSymbolsBitsRaw),
    extraBits: round1(extraBitsRaw),
    totalBits: round1(totalBitsRaw),
  };

  const level = classifyPassphraseEntropy(totalBitsRaw);

  return {
    entropyBits: breakdown.totalBits,
    breakdown,
    level,
    lowEntropyWarning: totalBitsRaw < 60,
    slowHashCrackTime: estimateCrackTime(totalBitsRaw, SLOW_HASH_RATE),
    fastGpuCrackTime: estimateCrackTime(totalBitsRaw, FAST_GPU_RATE),
  };
}
