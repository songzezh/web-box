/**
 * @file Pure linear deterministic lexical scanner for T-44 Pattern / Mask mode.
 *
 * Security invariants:
 * - Strictly linear O(n) single-pass scanner; zero dynamic code execution or
 *   backtracking regular expressions.
 * - Operates on complete Unicode code points (`Array.from`) and rejects
 *   unpaired UTF-16 surrogates.
 */

import {
  PATTERN_PLACEHOLDER_MAP,
  RANDOM_STRING_LIMITS,
  type ParsedPattern,
  type PatternPlaceholder,
  type PatternToken,
  type RandomStringError,
} from "./types.ts";

const PLACEHOLDER_POOLS: Record<PatternPlaceholder, readonly string[]> = {
  "#": Array.from(PATTERN_PLACEHOLDER_MAP["#"]),
  a: Array.from(PATTERN_PLACEHOLDER_MAP.a),
  A: Array.from(PATTERN_PLACEHOLDER_MAP.A),
  x: Array.from(PATTERN_PLACEHOLDER_MAP.x),
  X: Array.from(PATTERN_PLACEHOLDER_MAP.X),
  "*": Array.from(PATTERN_PLACEHOLDER_MAP["*"]),
  "?": Array.from(PATTERN_PLACEHOLDER_MAP["?"]),
};

/**
 * Detect any unpaired UTF-16 high/low surrogate code unit in a string.
 */
export function hasUnpairedSurrogate(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      if (i + 1 >= text.length) {
        return true;
      }
      const next = text.charCodeAt(i + 1);
      if (next < 0xdc00 || next > 0xdfff) {
        return true;
      }
      i += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return true;
    }
  }
  return false;
}

function isPlaceholder(ch: string): ch is PatternPlaceholder {
  return Object.prototype.hasOwnProperty.call(PLACEHOLDER_POOLS, ch);
}

export type ParsePatternResult =
  | { ok: true; parsed: ParsedPattern }
  | { ok: false; error: RandomStringError };

/**
 * Linearly parse a pattern template into deterministic literal & placeholder tokens.
 *
 * Placeholder whitelist:
 * - `#` -> 0-9 (10)
 * - `a` -> a-z (26)
 * - `A` -> A-Z (26)
 * - `x` -> 0-9a-f (16)
 * - `X` -> 0-9A-F (16)
 * - `*` -> A-Za-z0-9 (62)
 * - `?` -> A-Za-z0-9_- (64)
 * - `\` -> escapes the immediately following Unicode code point as a literal
 */
export function parsePattern(rawPattern: string): ParsePatternResult {
  if (typeof rawPattern !== "string" || rawPattern.length === 0) {
    return { ok: false, error: { code: "PATTERN_EMPTY" } };
  }
  if (hasUnpairedSurrogate(rawPattern)) {
    return { ok: false, error: { code: "UNPAIRED_SURROGATE", meta: { field: "pattern" } } };
  }

  const codePoints = Array.from(rawPattern);
  if (codePoints.length > RANDOM_STRING_LIMITS.MAX_PATTERN_LENGTH) {
    return {
      ok: false,
      error: {
        code: "PATTERN_TOO_LONG",
        meta: {
          max: RANDOM_STRING_LIMITS.MAX_PATTERN_LENGTH,
          actual: codePoints.length,
        },
      },
    };
  }

  const tokens: PatternToken[] = [];
  let randomSlotCount = 0;
  let literalCount = 0;

  for (let i = 0; i < codePoints.length; i++) {
    const ch = codePoints[i];
    if (ch === "\\") {
      if (i + 1 >= codePoints.length) {
        return { ok: false, error: { code: "DANGLING_ESCAPE" } };
      }
      const escaped = codePoints[i + 1];
      tokens.push({ kind: "literal", value: escaped });
      literalCount += 1;
      i += 1;
      continue;
    }

    if (isPlaceholder(ch)) {
      tokens.push({
        kind: "placeholder",
        value: ch,
        pool: PLACEHOLDER_POOLS[ch],
      });
      randomSlotCount += 1;
    } else {
      tokens.push({ kind: "literal", value: ch });
      literalCount += 1;
    }
  }

  if (randomSlotCount === 0) {
    return { ok: false, error: { code: "PATTERN_NO_RANDOM_SLOTS" } };
  }

  return {
    ok: true,
    parsed: {
      tokens,
      randomSlotCount,
      literalCount,
      totalCodePoints: tokens.length,
    },
  };
}
