/**
 * @file Transparent local theoretical entropy & combination-space model for T-44.
 *
 * Strictly mathematical, zero external calls:
 * - Fixed prefix, suffix, group separators, and pattern literals contribute 0 bits.
 * - Charset (with replacement): L * log2(|Sigma|)
 * - Charset (without replacement): sum_{i=0}^{L-1} log2(|Sigma| - i)
 * - Pattern: sum_{j in randomSlots} log2(|C_j|)
 * - Bytes: 8 * B
 */

import {
  BUILTIN_CHARSETS,
  RANDOM_STRING_LIMITS,
  type AlphabetResolution,
  type EntropyAssessment,
  type EntropyLevel,
  type ParsedPattern,
  type RandomStringRequest,
} from "./types.ts";
import { hasUnpairedSurrogate, parsePattern } from "./pattern.ts";

/**
 * Cap exact BigInt space calculation once it comfortably exceeds MAX_BATCH_COUNT,
 * preventing huge BigInt allocations when length = 2048 or bytes = 512.
 */
const SPACE_CAP = BigInt(RANDOM_STRING_LIMITS.MAX_BATCH_COUNT) + 1n;

export function classifyEntropyLevel(entropyBits: number): EntropyLevel {
  if (entropyBits < 64) return "low";
  if (entropyBits < 128) return "moderate";
  if (entropyBits < 256) return "secure";
  return "high";
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Resolve effective Unicode code-point alphabet with deterministic order-preserving
 * deduplication and optional character exclusions.
 */
export function resolveCharsetAlphabet(
  preset: RandomStringRequest["charset"]["preset"],
  customAlphabet: string,
  excludeChars: string,
): AlphabetResolution {
  const rawSource =
    preset === "custom" ? customAlphabet : BUILTIN_CHARSETS[preset];
  const rawCodePoints = Array.from(rawSource);
  const excludeSet = new Set(Array.from(excludeChars));

  const seen = new Set<string>();
  const chars: string[] = [];
  let removedDuplicateCount = 0;
  let excludedMatchCount = 0;

  for (const cp of rawCodePoints) {
    if (seen.has(cp)) {
      removedDuplicateCount += 1;
      continue;
    }
    seen.add(cp);
    if (excludeSet.has(cp)) {
      excludedMatchCount += 1;
      continue;
    }
    chars.push(cp);
  }

  return {
    chars,
    rawCount: rawCodePoints.length,
    removedDuplicateCount,
    excludedMatchCount,
  };
}

/**
 * Compute capped exact combination space for charset mode.
 * Returns `SPACE_CAP` (i.e. > MAX_BATCH_COUNT) as soon as the product exceeds the cap.
 */
export function computeCharsetCombinationSpace(
  poolSize: number,
  length: number,
  noDuplicateChars: boolean,
): bigint {
  if (poolSize <= 0 || length <= 0) return 0n;
  if (noDuplicateChars && length > poolSize) return 0n;

  let space = 1n;
  if (noDuplicateChars) {
    for (let i = 0; i < length; i++) {
      space *= BigInt(poolSize - i);
      if (space >= SPACE_CAP) return SPACE_CAP;
    }
    return space;
  }

  const base = BigInt(poolSize);
  for (let i = 0; i < length; i++) {
    space *= base;
    if (space >= SPACE_CAP) return SPACE_CAP;
  }
  return space;
}

export function computePatternCombinationSpace(parsed: ParsedPattern): bigint {
  if (parsed.randomSlotCount <= 0) return 0n;
  let space = 1n;
  for (const token of parsed.tokens) {
    if (token.kind === "placeholder" && token.pool) {
      space *= BigInt(token.pool.length);
      if (space >= SPACE_CAP) return SPACE_CAP;
    }
  }
  return space;
}

export function computeBytesCombinationSpace(byteLength: number): bigint {
  if (!Number.isInteger(byteLength) || byteLength <= 0) return 0n;
  if (byteLength >= 2) return SPACE_CAP; // 256^2 = 65,536 > 1,001
  return 256n;
}

export function evaluateCharsetEntropy(
  poolSize: number,
  length: number,
  noDuplicateChars: boolean,
): EntropyAssessment {
  if (
    poolSize < 2 ||
    !Number.isInteger(length) ||
    length < RANDOM_STRING_LIMITS.MIN_STRING_LENGTH ||
    length > RANDOM_STRING_LIMITS.MAX_STRING_LENGTH ||
    (noDuplicateChars && length > poolSize)
  ) {
    return {
      valid: false,
      entropyBits: 0,
      poolSize,
      effectiveSlots: 0,
      literalCount: 0,
      level: "low",
      combinationSpace: 0n,
    };
  }

  let rawBits = 0;
  if (noDuplicateChars) {
    for (let i = 0; i < length; i++) {
      rawBits += Math.log2(poolSize - i);
    }
  } else {
    rawBits = length * Math.log2(poolSize);
  }

  const entropyBits = round1(rawBits);
  return {
    valid: true,
    entropyBits,
    poolSize,
    effectiveSlots: length,
    literalCount: 0,
    level: classifyEntropyLevel(entropyBits),
    combinationSpace: computeCharsetCombinationSpace(
      poolSize,
      length,
      noDuplicateChars,
    ),
  };
}

export function evaluatePatternEntropy(parsed: ParsedPattern): EntropyAssessment {
  let rawBits = 0;
  let maxPool = 0;
  for (const token of parsed.tokens) {
    if (token.kind === "placeholder" && token.pool) {
      rawBits += Math.log2(token.pool.length);
      if (token.pool.length > maxPool) {
        maxPool = token.pool.length;
      }
    }
  }
  const entropyBits = round1(rawBits);
  return {
    valid: parsed.randomSlotCount > 0,
    entropyBits,
    poolSize: maxPool,
    effectiveSlots: parsed.randomSlotCount,
    literalCount: parsed.literalCount,
    level: classifyEntropyLevel(entropyBits),
    combinationSpace: computePatternCombinationSpace(parsed),
  };
}

export function evaluateBytesEntropy(byteLength: number): EntropyAssessment {
  if (
    !Number.isInteger(byteLength) ||
    byteLength < RANDOM_STRING_LIMITS.MIN_BYTE_LENGTH ||
    byteLength > RANDOM_STRING_LIMITS.MAX_BYTE_LENGTH
  ) {
    return {
      valid: false,
      entropyBits: 0,
      poolSize: 256,
      effectiveSlots: 0,
      literalCount: 0,
      level: "low",
      combinationSpace: 0n,
    };
  }
  const entropyBits = round1(byteLength * 8);
  return {
    valid: true,
    entropyBits,
    poolSize: 256,
    effectiveSlots: byteLength,
    literalCount: 0,
    level: classifyEntropyLevel(entropyBits),
    combinationSpace: computeBytesCombinationSpace(byteLength),
  };
}

/**
 * Unified local theoretical entropy evaluation across all three T-44 modes.
 * Fixed affixes, group separators, and pattern literals always add strictly 0 bits.
 */
export function evaluateRandomStringEntropy(
  request: RandomStringRequest,
): EntropyAssessment {
  if (request.mode === "charset") {
    if (
      (request.charset.preset === "custom" &&
        hasUnpairedSurrogate(request.charset.customAlphabet)) ||
      hasUnpairedSurrogate(request.charset.excludeChars)
    ) {
      return {
        valid: false,
        entropyBits: 0,
        poolSize: 0,
        effectiveSlots: 0,
        literalCount: 0,
        level: "low",
        combinationSpace: 0n,
      };
    }
    const resolved = resolveCharsetAlphabet(
      request.charset.preset,
      request.charset.customAlphabet,
      request.charset.excludeChars,
    );
    return evaluateCharsetEntropy(
      resolved.chars.length,
      request.charset.length,
      request.charset.noDuplicateChars,
    );
  }

  if (request.mode === "pattern") {
    const parsed = parsePattern(request.pattern.pattern);
    if (!parsed.ok) {
      return {
        valid: false,
        entropyBits: 0,
        poolSize: 0,
        effectiveSlots: 0,
        literalCount: 0,
        level: "low",
        combinationSpace: 0n,
      };
    }
    return evaluatePatternEntropy(parsed.parsed);
  }

  return evaluateBytesEntropy(request.bytes.byteLength);
}
