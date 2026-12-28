/**
 * @file Pure local theoretical entropy & strength evaluation for T-09 Password Generator.
 *
 * Strictly mathematical entropy estimation in bits.
 * Never makes network requests and never queries external breach databases.
 */

import type { PasswordStrengthAssessment, StrengthLevel } from "./types.ts";

const LOG10_OF_2 = Math.log10(2);

/**
 * Classify theoretical entropy (in bits) into five discrete strength levels.
 * - `< 40`: very-weak
 * - `40..59.9`: weak
 * - `60..79.9`: fair
 * - `80..119.9`: strong
 * - `>= 120`: very-strong
 */
export function classifyEntropyLevel(entropyBits: number): StrengthLevel {
  if (entropyBits < 40) return "very-weak";
  if (entropyBits < 60) return "weak";
  if (entropyBits < 80) return "fair";
  if (entropyBits < 120) return "strong";
  return "very-strong";
}

export interface RandomEntropyParams {
  mode: "random";
  length: number;
  poolSize: number;
  noDuplicateChars: boolean;
}

export interface PassphraseEntropyParams {
  mode: "passphrase";
  wordCount: number;
  wordlistSize: number;
  includeNumber: boolean;
}

export interface PinEntropyParams {
  mode: "pin";
  length: number;
  noDuplicateDigits: boolean;
}

export type EntropyEvaluationParams =
  | RandomEntropyParams
  | PassphraseEntropyParams
  | PinEntropyParams;

function computePermutationsBits(poolSize: number, length: number): number {
  if (poolSize <= 1 || length <= 0 || length > poolSize) {
    return 0;
  }
  let bits = 0;
  for (let i = 0; i < length; i++) {
    bits += Math.log2(poolSize - i);
  }
  return bits;
}

/**
 * Evaluate theoretical password entropy and strength purely locally.
 */
export function evaluatePasswordStrength(
  params: EntropyEvaluationParams,
): PasswordStrengthAssessment {
  let rawBits = 0;
  let poolSize: number;

  if (params.mode === "random") {
    poolSize = Math.max(0, Math.floor(params.poolSize));
    const len = Math.max(0, Math.floor(params.length));
    if (poolSize >= 2 && len > 0) {
      rawBits = params.noDuplicateChars
        ? computePermutationsBits(poolSize, len)
        : len * Math.log2(poolSize);
    }
  } else if (params.mode === "passphrase") {
    poolSize = Math.max(0, Math.floor(params.wordlistSize));
    const words = Math.max(0, Math.floor(params.wordCount));
    if (poolSize >= 2 && words > 0) {
      rawBits =
        words * Math.log2(poolSize) +
        (params.includeNumber ? Math.log2(10) : 0);
    }
  } else {
    poolSize = 10;
    const len = Math.max(0, Math.floor(params.length));
    if (len > 0) {
      rawBits = params.noDuplicateDigits
        ? computePermutationsBits(10, len)
        : len * Math.log2(10);
    }
  }

  const entropyBits = Math.round(rawBits * 10) / 10;
  const combinationsLog10 = Math.round(rawBits * LOG10_OF_2 * 10) / 10;

  return {
    entropyBits,
    poolSize,
    level: classifyEntropyLevel(entropyBits),
    combinationsLog10,
    lowEntropyWarning: entropyBits < 60,
  };
}
