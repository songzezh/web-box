/**
 * @file Optimal non-overlapping partition DP solver for T-42 Password Strength
 * Evaluator (FEAT-T-42).
 *
 * Finds the minimum-guess non-overlapping covering of `[0, L)` across all
 * candidate pattern tokens plus fallback brute-force spans, working in log10
 * space so long passwords (up to 256 code points) never overflow IEEE-754.
 */

import type { PatternToken } from "./types.ts";

const MAX_SAFE_DISPLAY_GUESSES = 1e300;

function factorialLog10(k: number): number {
  let sum = 0;
  for (let i = 2; i <= k; i++) {
    sum += Math.log10(i);
  }
  return sum;
}

function makeBruteforceToken(
  start: number,
  end: number,
  bruteforceBase: number,
): PatternToken {
  const length = end - start;
  const guessesLog10 = length * Math.log10(bruteforceBase);
  const guesses =
    guessesLog10 >= 300
      ? MAX_SAFE_DISPLAY_GUESSES
      : Math.max(1, Math.round(10 ** guessesLog10));
  return {
    start,
    end,
    length,
    kind: "bruteforce",
    risk: length >= 5 ? "low" : "medium",
    guesses,
    guessesLog10,
  };
}

export interface DpPartitionResult {
  patterns: PatternToken[];
  guesses: number;
  guessesLog10: number;
}

interface DpState {
  /** Sum of `token.guessesLog10` across chosen segments (excluding factorial). */
  productLog10: number;
  /** Number of segments in this path. */
  segmentCount: number;
  /** Total objective: `productLog10 + log10(segmentCount!)`. */
  totalLog10: number;
  /** Last token ending at current index. */
  token: PatternToken;
  /** Previous DP index (`token.start`). */
  prevIndex: number;
}

/**
 * Solve the optimal non-overlapping covering of `[0, length)` minimizing
 * estimated attacker guesses.
 */
export function solveOptimalPartition(
  length: number,
  candidates: readonly PatternToken[],
  poolSize: number,
): DpPartitionResult {
  if (length <= 0) {
    return { patterns: [], guesses: 1, guessesLog10: 0 };
  }

  const bruteforceBase = Math.max(10, poolSize);
  const byEnd: PatternToken[][] = Array.from({ length: length + 1 }, () => []);

  // Deduplicate identical [start, end) ranges by keeping the lowest guessesLog10 candidate
  const bestBySpan = new Map<string, PatternToken>();
  for (const tok of candidates) {
    if (tok.start < 0 || tok.end > length || tok.start >= tok.end) continue;
    const key = `${tok.start}:${tok.end}`;
    const existing = bestBySpan.get(key);
    if (!existing || tok.guessesLog10 < existing.guessesLog10) {
      bestBySpan.set(key, tok);
    }
  }
  for (const tok of bestBySpan.values()) {
    byEnd[tok.end].push(tok);
  }

  const dp: (DpState | null)[] = new Array(length + 1).fill(null);

  for (let end = 1; end <= length; end++) {
    let bestState: DpState | null = null;

    const tryCandidate = (tok: PatternToken) => {
      const prev = tok.start === 0 ? null : dp[tok.start];
      if (tok.start > 0 && !prev) return;

      const prevProductLog10 = prev ? prev.productLog10 : 0;
      const prevSegments = prev ? prev.segmentCount : 0;

      // Merge adjacent bruteforce tokens implicitly when evaluating
      const productLog10 = prevProductLog10 + tok.guessesLog10;
      const segmentCount = prevSegments + 1;
      const totalLog10 = productLog10 + factorialLog10(segmentCount);

      if (
        !bestState ||
        totalLog10 < bestState.totalLog10 - 1e-9 ||
        (Math.abs(totalLog10 - bestState.totalLog10) <= 1e-9 &&
          tok.length > bestState.token.length)
      ) {
        bestState = {
          productLog10,
          segmentCount,
          totalLog10,
          token: tok,
          prevIndex: tok.start,
        };
      }
    };

    // 1. All pattern matches ending at `end`
    for (const tok of byEnd[end]) {
      tryCandidate(tok);
    }

    // 2. Fallback bruteforce span from any start `0..end-1`
    //    (covers single chars as well as multi-char random runs without extra factorial penalty)
    for (let start = 0; start < end; start++) {
      // Only start a bruteforce span at 0 or right after a non-bruteforce token
      if (start > 0 && dp[start]?.token.kind === "bruteforce") continue;
      tryCandidate(makeBruteforceToken(start, end, bruteforceBase));
    }

    dp[end] = bestState;
  }

  // Reconstruct optimal token path
  const rawPath: PatternToken[] = [];
  let cursor = length;
  while (cursor > 0 && dp[cursor]) {
    const state = dp[cursor]!;
    rawPath.push(state.token);
    cursor = state.prevIndex;
  }
  rawPath.reverse();

  // Coalesce any consecutive bruteforce tokens (defensive invariant)
  const patterns: PatternToken[] = [];
  for (const tok of rawPath) {
    const prev = patterns[patterns.length - 1];
    if (prev && prev.kind === "bruteforce" && tok.kind === "bruteforce") {
      patterns[patterns.length - 1] = makeBruteforceToken(
        prev.start,
        tok.end,
        bruteforceBase,
      );
    } else {
      patterns.push(tok);
    }
  }

  const finalProductLog10 = patterns.reduce(
    (acc, t) => acc + t.guessesLog10,
    0,
  );
  const finalLog10 = Math.max(
    0,
    finalProductLog10 + factorialLog10(patterns.length),
  );
  const guesses =
    finalLog10 >= 300
      ? MAX_SAFE_DISPLAY_GUESSES
      : Math.max(1, Math.round(10 ** finalLog10));

  return {
    patterns,
    guesses,
    guessesLog10: finalLog10,
  };
}
