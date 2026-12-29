/**
 * @file Pattern matchers (dictionary + L33tspeak/reversed, user context words,
 * QWERTY/Numpad spatial walks, single/periodic repeats, sequences, and strict
 * calendar dates/years) for T-42 Password Strength Evaluator (FEAT-T-42).
 *
 * All matchers operate on Unicode code-point arrays (`chars: readonly string[]`)
 * and return PatternToken objects that omit raw plaintext slices.
 */

import {
  PASSWORD_STRENGTH_LIMITS,
  type PatternToken,
  type SequenceType,
  type WeakDictionaryEntry,
} from "./types.ts";

const MAX_DICT_TOKEN_LEN = 32;
const MIN_DICT_TOKEN_LEN = 3;
const MAX_L33T_VARIANTS = 16;

const L33T_SUBSTITUTIONS: Readonly<Record<string, readonly string[]>> = {
  "@": ["a"],
  "4": ["a"],
  "8": ["b"],
  "(": ["c"],
  "<": ["c"],
  "3": ["e"],
  "6": ["g"],
  "9": ["g"],
  "#": ["h"],
  "1": ["i", "l"],
  "!": ["i", "l"],
  "|": ["i", "l"],
  "0": ["o"],
  "5": ["s"],
  $: ["s"],
  "7": ["t"],
  "+": ["t"],
  "%": ["x"],
  "2": ["z"],
};

function safeLog10(n: number): number {
  return Math.log10(Math.max(1, n));
}

function nCk(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  const kk = Math.min(k, n - k);
  let res = 1;
  for (let i = 1; i <= kk; i++) {
    res = (res * (n - kk + i)) / i;
    if (res > 1e9) return 1e9;
  }
  return res;
}

function analyzeCaseVariant(segment: readonly string[]): {
  variant: "lower" | "title" | "upper" | "mixed";
  multiplier: number;
} {
  let upper = 0;
  let lower = 0;
  let firstAlphaIsUpper = false;
  let sawAlpha = false;

  for (let i = 0; i < segment.length; i++) {
    const ch = segment[i];
    if (ch >= "A" && ch <= "Z") {
      upper++;
      if (!sawAlpha) {
        firstAlphaIsUpper = true;
        sawAlpha = true;
      }
    } else if (ch >= "a" && ch <= "z") {
      lower++;
      if (!sawAlpha) {
        sawAlpha = true;
      }
    }
  }

  if (upper === 0) {
    return { variant: "lower", multiplier: 1 };
  }
  if (lower === 0) {
    return { variant: "upper", multiplier: 2 };
  }
  if (upper === 1 && firstAlphaIsUpper) {
    return { variant: "title", multiplier: 2 };
  }
  const totalAlpha = upper + lower;
  const combos = nCk(totalAlpha, Math.min(upper, lower));
  return { variant: "mixed", multiplier: Math.min(128, Math.max(4, combos)) };
}

/**
 * Generate bounded L33tspeak-unsubstituted lowercase candidates for a segment.
 */
function buildL33tCandidates(
  lowerChars: readonly string[],
): { candidates: string[]; subCount: number } | null {
  let subCount = 0;
  let hasAlpha = false;

  for (let i = 0; i < lowerChars.length; i++) {
    const ch = lowerChars[i];
    if (ch >= "a" && ch <= "z") {
      hasAlpha = true;
    } else if (L33T_SUBSTITUTIONS[ch]) {
      subCount++;
    }
  }

  if (subCount === 0 || !hasAlpha) {
    return null;
  }

  let variants: string[] = [""];
  for (let i = 0; i < lowerChars.length; i++) {
    const ch = lowerChars[i];
    const subs = L33T_SUBSTITUTIONS[ch];
    if (!subs) {
      for (let v = 0; v < variants.length; v++) {
        variants[v] += ch;
      }
    } else {
      const next: string[] = [];
      for (let v = 0; v < variants.length; v++) {
        for (let s = 0; s < subs.length; s++) {
          next.push(variants[v] + subs[s]);
          if (next.length >= MAX_L33T_VARIANTS) break;
        }
        if (next.length >= MAX_L33T_VARIANTS) break;
      }
      variants = next;
    }
  }

  return { candidates: variants, subCount };
}

function reverseAsciiString(s: string): string {
  return Array.from(s).reverse().join("");
}

function classifyDictionaryRisk(guesses: number): "high" | "medium" | "low" {
  if (guesses <= 50_000) return "high";
  if (guesses <= 2_000_000) return "medium";
  return "low";
}

/**
 * Matcher 1: Self-hosted weak dictionary (direct, reversed, case variants, L33tspeak).
 */
export function matchDictionary(
  chars: readonly string[],
  entries: ReadonlyMap<string, WeakDictionaryEntry>,
): PatternToken[] {
  const n = chars.length;
  const tokens: PatternToken[] = [];
  const lowerChars = chars.map((c) => c.toLowerCase());

  for (let start = 0; start < n; start++) {
    const maxEnd = Math.min(n, start + MAX_DICT_TOKEN_LEN);
    for (let end = start + MIN_DICT_TOKEN_LEN; end <= maxEnd; end++) {
      const slice = chars.slice(start, end);
      const lowerSlice = lowerChars.slice(start, end);
      const lowerStr = lowerSlice.join("");
      const reversedStr = reverseAsciiString(lowerStr);
      const caseInfo = analyzeCaseVariant(slice);

      let best: {
        entry: WeakDictionaryEntry;
        reversed: boolean;
        l33t: boolean;
        guesses: number;
      } | null = null;

      const consider = (
        entry: WeakDictionaryEntry | undefined,
        reversed: boolean,
        l33t: boolean,
        subCount: number,
      ) => {
        if (!entry) return;
        const l33tMult = l33t ? Math.min(64, 2 ** subCount) : 1;
        const revMult = reversed ? 2 : 1;
        const guesses = Math.max(
          2,
          Math.round(entry.rank * caseInfo.multiplier * l33tMult * revMult),
        );
        if (!best || guesses < best.guesses) {
          best = { entry, reversed, l33t, guesses };
        }
      };

      consider(entries.get(lowerStr), false, false, 0);
      if (reversedStr !== lowerStr) {
        consider(entries.get(reversedStr), true, false, 0);
      }

      const l33tInfo = buildL33tCandidates(lowerSlice);
      if (l33tInfo) {
        for (const cand of l33tInfo.candidates) {
          consider(entries.get(cand), false, true, l33tInfo.subCount);
          const revCand = reverseAsciiString(cand);
          if (revCand !== cand) {
            consider(entries.get(revCand), true, true, l33tInfo.subCount);
          }
        }
      }

      if (best) {
        const chosen = best as {
          entry: WeakDictionaryEntry;
          reversed: boolean;
          l33t: boolean;
          guesses: number;
        };
        tokens.push({
          start,
          end,
          length: end - start,
          kind: "dictionary",
          risk: classifyDictionaryRisk(chosen.guesses),
          guesses: chosen.guesses,
          guessesLog10: safeLog10(chosen.guesses),
          dictionarySource: chosen.entry.source,
          rank: chosen.entry.rank,
          reversed: chosen.reversed,
          l33t: chosen.l33t,
          caseVariant: caseInfo.variant,
        });
      }
    }
  }

  return tokens;
}

/**
 * Matcher 2: User-supplied context words (username, email prefix, site name, etc.).
 */
export function matchContextWords(
  chars: readonly string[],
  contextWords: readonly string[],
): PatternToken[] {
  if (contextWords.length === 0) return [];

  const contextMap = new Map<string, number>();
  let rank = 0;
  for (const raw of contextWords) {
    const normalized = raw.trim().toLowerCase();
    const cpLen = Array.from(normalized).length;
    if (cpLen < PASSWORD_STRENGTH_LIMITS.MIN_CONTEXT_WORD_LENGTH) continue;
    rank++;
    if (!contextMap.has(normalized)) {
      contextMap.set(normalized, rank);
    }
  }

  if (contextMap.size === 0) return [];

  const n = chars.length;
  const tokens: PatternToken[] = [];
  const lowerChars = chars.map((c) => c.toLowerCase());

  for (let start = 0; start < n; start++) {
    const maxEnd = Math.min(
      n,
      start + PASSWORD_STRENGTH_LIMITS.MAX_CONTEXT_WORD_LENGTH,
    );
    for (
      let end = start + PASSWORD_STRENGTH_LIMITS.MIN_CONTEXT_WORD_LENGTH;
      end <= maxEnd;
      end++
    ) {
      const slice = chars.slice(start, end);
      const lowerSlice = lowerChars.slice(start, end);
      const lowerStr = lowerSlice.join("");
      const reversedStr = reverseAsciiString(lowerStr);
      const caseInfo = analyzeCaseVariant(slice);

      let best: {
        rank: number;
        reversed: boolean;
        l33t: boolean;
        guesses: number;
      } | null = null;

      const consider = (
        ctxRank: number | undefined,
        reversed: boolean,
        l33t: boolean,
        subCount: number,
      ) => {
        if (!ctxRank) return;
        const l33tMult = l33t ? Math.min(16, 2 ** subCount) : 1;
        const revMult = reversed ? 2 : 1;
        const guesses = Math.max(
          2,
          Math.round(ctxRank * caseInfo.multiplier * l33tMult * revMult),
        );
        if (!best || guesses < best.guesses) {
          best = { rank: ctxRank, reversed, l33t, guesses };
        }
      };

      consider(contextMap.get(lowerStr), false, false, 0);
      if (reversedStr !== lowerStr) {
        consider(contextMap.get(reversedStr), true, false, 0);
      }

      const l33tInfo = buildL33tCandidates(lowerSlice);
      if (l33tInfo) {
        for (const cand of l33tInfo.candidates) {
          consider(contextMap.get(cand), false, true, l33tInfo.subCount);
          const revCand = reverseAsciiString(cand);
          if (revCand !== cand) {
            consider(contextMap.get(revCand), true, true, l33tInfo.subCount);
          }
        }
      }

      if (best) {
        const chosen = best as {
          rank: number;
          reversed: boolean;
          l33t: boolean;
          guesses: number;
        };
        tokens.push({
          start,
          end,
          length: end - start,
          kind: "context",
          risk: "high",
          guesses: chosen.guesses,
          guessesLog10: safeLog10(chosen.guesses),
          rank: chosen.rank,
          reversed: chosen.reversed,
          l33t: chosen.l33t,
          caseVariant: caseInfo.variant,
        });
      }
    }
  }

  return tokens;
}

/* --------------------------------------------------------------------------
 * Matcher 3: Spatial (QWERTY + Shifted QWERTY + Numpad) adjacency graph
 * -------------------------------------------------------------------------- */

interface KeyCoord {
  row: number;
  col: number;
  shifted: boolean;
  keyId: number;
}

function buildKeyboardLookup(
  unshiftedRows: readonly string[],
  shiftedRows?: readonly string[],
): Map<string, KeyCoord> {
  const map = new Map<string, KeyCoord>();
  let keyId = 0;
  for (let row = 0; row < unshiftedRows.length; row++) {
    const uRow = unshiftedRows[row];
    const sRow = shiftedRows?.[row];
    for (let col = 0; col < uRow.length; col++) {
      keyId++;
      const uCh = uRow[col];
      if (uCh !== " ") {
        map.set(uCh, { row, col, shifted: false, keyId });
      }
      if (sRow && col < sRow.length) {
        const sCh = sRow[col];
        if (sCh !== " ") {
          map.set(sCh, { row, col, shifted: true, keyId });
        }
      }
    }
  }
  return map;
}

const QWERTY_MAP = buildKeyboardLookup(
  ["`1234567890-=", " qwertyuiop[]\\", " asdfghjkl;'", " zxcvbnm,./"],
  ["~!@#$%^&*()_+", " QWERTYUIOP{}|", ' ASDFGHJKL:"', " ZXCVBNM<>?"],
);

const NUMPAD_MAP = buildKeyboardLookup(["789", "456", "123", "0.."]);

function getDirection(
  a: KeyCoord,
  b: KeyCoord,
  slanted: boolean,
): number | null {
  const dr = b.row - a.row;
  const dc = b.col - a.col;
  if (dr === 0 && dc === 0) return 0; // same physical key
  if (Math.abs(dr) > 1 || Math.abs(dc) > 1) return null;
  if (slanted) {
    // QWERTY row stagger: (dr=-1, dc=-1) is far; (dr=-1, dc=0/1) and (dr=1, dc=-1/0) are adjacent
    // Also allow standard diagonal (1qaz / zaq1) where col stays equal across rows.
    if (dr === -1 && dc === -1) return null;
    if (dr === 1 && dc === 1) return null;
  }
  return (dr + 1) * 3 + (dc + 1); // unique direction id 1..8
}

function scanKeyboard(
  chars: readonly string[],
  keyboardName: "qwerty" | "numpad",
  lookup: Map<string, KeyCoord>,
  slanted: boolean,
  startingKeys: number,
  avgDegree: number,
): PatternToken[] {
  const tokens: PatternToken[] = [];
  const n = chars.length;
  let i = 0;

  while (i < n - 2) {
    const first = lookup.get(chars[i]);
    if (!first) {
      i++;
      continue;
    }

    let j = i + 1;
    let prev = first;
    let lastDir: number | null = null;
    let turns = 0;
    let shiftedCount = first.shifted ? 1 : 0;
    const distinctKeys = new Set<number>([first.keyId]);

    while (j < n) {
      const curr = lookup.get(chars[j]);
      if (!curr) break;
      const dir = getDirection(prev, curr, slanted);
      if (dir === null) break;

      if (dir !== 0) {
        if (lastDir === null) {
          turns = 1;
        } else if (dir !== lastDir) {
          turns++;
        }
        lastDir = dir;
      }
      if (curr.shifted) shiftedCount++;
      distinctKeys.add(curr.keyId);
      prev = curr;
      j++;
    }

    const len = j - i;
    if (len >= 3 && distinctKeys.size >= 2) {
      // Combinatorial spatial guess estimate
      const effectiveTurns = Math.max(1, turns);
      let guesses = 0;
      for (let L = 2; L <= len; L++) {
        const maxT = Math.min(effectiveTurns, L - 1);
        for (let t = 1; t <= maxT; t++) {
          guesses += nCk(L - 1, t - 1) * startingKeys * avgDegree ** t;
        }
      }
      // Shift multiplier (all shifted or all unshifted = 1..2, mixed = bounded binomial)
      if (shiftedCount > 0 && shiftedCount < len) {
        guesses *= Math.min(
          64,
          nCk(len, Math.min(shiftedCount, len - shiftedCount)),
        );
      } else if (shiftedCount === len) {
        guesses *= 2;
      }

      const finalGuesses = Math.max(10, Math.round(guesses));
      tokens.push({
        start: i,
        end: j,
        length: len,
        kind: "spatial",
        risk: finalGuesses <= 100_000 ? "high" : "medium",
        guesses: finalGuesses,
        guessesLog10: safeLog10(finalGuesses),
        keyboardName,
        turns: effectiveTurns,
        shiftedCount,
      });
      i = j;
    } else {
      i++;
    }
  }

  return tokens;
}

export function matchSpatial(chars: readonly string[]): PatternToken[] {
  return [
    ...scanKeyboard(chars, "qwerty", QWERTY_MAP, true, 47, 4.6),
    ...scanKeyboard(chars, "numpad", NUMPAD_MAP, false, 10, 5.0),
  ];
}

/* --------------------------------------------------------------------------
 * Matcher 4: Single-character & periodic substring repetition
 * -------------------------------------------------------------------------- */

function estimateBasePoolSize(baseChars: readonly string[]): number {
  let hasLower = false;
  let hasUpper = false;
  let hasDigit = false;
  let hasSymbol = false;
  let hasNonAscii = false;
  for (const ch of baseChars) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0x61 && code <= 0x7a) hasLower = true;
    else if (code >= 0x41 && code <= 0x5a) hasUpper = true;
    else if (code >= 0x30 && code <= 0x39) hasDigit = true;
    else if (code <= 0x7f) hasSymbol = true;
    else hasNonAscii = true;
  }
  let pool = 0;
  if (hasLower) pool += 26;
  if (hasUpper) pool += 26;
  if (hasDigit) pool += 10;
  if (hasSymbol) pool += 33;
  if (hasNonAscii) pool += 100;
  return Math.max(pool, 10);
}

export function matchRepeats(
  chars: readonly string[],
  dictEntries?: ReadonlyMap<string, WeakDictionaryEntry>,
): PatternToken[] {
  const n = chars.length;
  const tokens: PatternToken[] = [];

  // 1. Single-character runs (length >= 3, e.g., "aaaaaa", "0000")
  let i = 0;
  while (i < n) {
    let j = i + 1;
    while (j < n && chars[j] === chars[i]) j++;
    const runLen = j - i;
    if (runLen >= 3) {
      const basePool = estimateBasePoolSize([chars[i]]);
      const guesses = Math.max(10, basePool * runLen);
      tokens.push({
        start: i,
        end: j,
        length: runLen,
        kind: "repeat",
        risk: "high",
        guesses,
        guessesLog10: safeLog10(guesses),
        repeatCount: runLen,
        baseLength: 1,
      });
    }
    i = j;
  }

  // 2. Multi-character periodic repeats (period 2..16, count >= 2, total >= 4)
  for (let start = 0; start < n - 3; start++) {
    const maxPeriod = Math.min(16, Math.floor((n - start) / 2));
    for (let period = 2; period <= maxPeriod; period++) {
      // Skip if base itself is all identical chars (handled by single-char run)
      let allSame = true;
      for (let k = 1; k < period; k++) {
        if (chars[start + k] !== chars[start]) {
          allSame = false;
          break;
        }
      }
      if (allSame) continue;

      let count = 1;
      while (start + (count + 1) * period <= n) {
        let matches = true;
        for (let k = 0; k < period; k++) {
          if (chars[start + count * period + k] !== chars[start + k]) {
            matches = false;
            break;
          }
        }
        if (!matches) break;
        count++;
      }

      if (count >= 2) {
        const end = start + count * period;
        const baseSlice = chars.slice(start, start + period);
        const baseLower = baseSlice.join("").toLowerCase();
        const dictHit = dictEntries?.get(baseLower);

        let baseGuessesLog10: number;
        if (dictHit) {
          const caseInfo = analyzeCaseVariant(baseSlice);
          baseGuessesLog10 = safeLog10(dictHit.rank * caseInfo.multiplier);
        } else {
          const baseSeq = matchSequences(baseSlice);
          if (baseSeq.length === 1 && baseSeq[0].length === period) {
            baseGuessesLog10 = baseSeq[0].guessesLog10;
          } else {
            const pool = estimateBasePoolSize(baseSlice);
            baseGuessesLog10 = period * Math.log10(pool);
          }
        }

        const totalLog10 = baseGuessesLog10 + Math.log10(count);
        const clampedGuesses =
          totalLog10 > 15 ? 1e15 : Math.max(10, Math.round(10 ** totalLog10));

        tokens.push({
          start,
          end,
          length: end - start,
          kind: "repeat",
          risk: totalLog10 <= 5 ? "high" : "medium",
          guesses: clampedGuesses,
          guessesLog10: totalLog10,
          repeatCount: count,
          baseLength: period,
        });
      }
    }
  }

  return tokens;
}

/* --------------------------------------------------------------------------
 * Matcher 5: Ascending / descending sequences (letters, digits, step ±1/±2)
 * -------------------------------------------------------------------------- */

function getCharSequenceClass(ch: string): {
  type: SequenceType;
  code: number;
  space: number;
} | null {
  if (ch.length !== 1) return null;
  const code = ch.charCodeAt(0);
  if (code >= 0x61 && code <= 0x7a) {
    return { type: "lower", code: code - 0x61, space: 26 };
  }
  if (code >= 0x41 && code <= 0x5a) {
    return { type: "upper", code: code - 0x41, space: 26 };
  }
  if (code >= 0x30 && code <= 0x39) {
    return { type: "digits", code: code - 0x30, space: 10 };
  }
  return null;
}

export function matchSequences(chars: readonly string[]): PatternToken[] {
  const n = chars.length;
  const tokens: PatternToken[] = [];
  let i = 0;

  while (i < n - 2) {
    const first = getCharSequenceClass(chars[i]);
    const second = getCharSequenceClass(chars[i + 1]);
    if (!first || !second || first.type !== second.type) {
      i++;
      continue;
    }

    const delta = second.code - first.code;
    if (delta !== 1 && delta !== -1 && delta !== 2 && delta !== -2) {
      i++;
      continue;
    }

    let j = i + 2;
    let prevCode = second.code;
    while (j < n) {
      const curr = getCharSequenceClass(chars[j]);
      if (!curr || curr.type !== first.type) break;
      const diff = curr.code - prevCode;
      // Allow wrap-around '0' after '8' in step +2 digit sequences like "24680"
      const validWrap =
        first.type === "digits" &&
        delta === 2 &&
        prevCode === 8 &&
        curr.code === 0;
      if (diff !== delta && !validWrap) break;
      prevCode = curr.code;
      j++;
    }

    const len = j - i;
    if (len >= 3) {
      // Starting point cost: very low for canonical starts ('a', 'A', '0', '1', 'z', '9')
      const isCanonicalStart =
        first.code === 0 ||
        (first.type === "digits" && first.code === 1) ||
        first.code === first.space - 1;
      const baseCost = isCanonicalStart ? 4 : first.space;
      const dirMult = delta > 0 ? 1 : 2;
      const stepMult = Math.abs(delta) === 1 ? 1 : 3;
      const guesses = Math.max(8, baseCost * len * dirMult * stepMult);

      tokens.push({
        start: i,
        end: j,
        length: len,
        kind: "sequence",
        risk: "high",
        guesses,
        guessesLog10: safeLog10(guesses),
        sequenceType: first.type,
        ascending: delta > 0,
        step: Math.abs(delta),
      });
      i = j;
    } else {
      i++;
    }
  }

  return tokens;
}

/* --------------------------------------------------------------------------
 * Matcher 6: Calendar dates & 4-digit years (1900..2099)
 * -------------------------------------------------------------------------- */

const REFERENCE_YEAR = 2026;
const DAYS_IN_MONTH = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function isValidCalendarDate(
  year: number | null,
  month: number,
  day: number,
): boolean {
  if (month < 1 || month > 12 || day < 1) return false;
  let maxDay = DAYS_IN_MONTH[month];
  if (month === 2 && (year === null || isLeapYear(year))) {
    maxDay = 29;
  }
  return day <= maxDay;
}

function isValidYear(year: number): boolean {
  return year >= 1900 && year <= 2099;
}

function dateGuesses(year: number | null, hasSeparator: boolean): number {
  const yearSpan =
    year === null ? 1 : Math.max(20, Math.abs(year - REFERENCE_YEAR));
  let guesses = 365 * yearSpan;
  if (hasSeparator) guesses *= 4;
  return Math.max(365, guesses);
}

export function matchDatesAndYears(chars: readonly string[]): PatternToken[] {
  const n = chars.length;
  const tokens: PatternToken[] = [];
  const raw = chars.join("");

  // Note: date tokens only contain ASCII digits and separators, so UTF-16 index == code-point
  // index only if prefix is ASCII; map UTF-16 indices to code-point indices safely.
  const utf16ToCp = new Map<number, number>();
  let u16 = 0;
  for (let cp = 0; cp < n; cp++) {
    utf16ToCp.set(u16, cp);
    u16 += chars[cp].length;
  }
  utf16ToCp.set(u16, n);

  // 1. Separated dates: YYYY-MM-DD, DD/MM/YYYY, MM.DD.YYYY, YY-MM-DD
  const sepRegex = /(?<!\d)(\d{2,4})([-/._\s])(\d{1,2})\2(\d{1,4})(?!\d)/g;
  let m: RegExpExecArray | null;
  while ((m = sepRegex.exec(raw)) !== null) {
    const startCp = utf16ToCp.get(m.index);
    const endCp = utf16ToCp.get(m.index + m[0].length);
    if (startCp === undefined || endCp === undefined) continue;

    const p1 = Number(m[1]);
    const p2 = Number(m[3]);
    const p3 = Number(m[4]);

    let validYear: number | null = null;
    if (
      m[1].length === 4 &&
      isValidYear(p1) &&
      isValidCalendarDate(p1, p2, p3)
    ) {
      validYear = p1;
    } else if (
      m[4].length === 4 &&
      isValidYear(p3) &&
      (isValidCalendarDate(p3, p1, p2) || isValidCalendarDate(p3, p2, p1))
    ) {
      validYear = p3;
    } else if (
      m[1].length === 2 &&
      m[4].length === 2 &&
      (isValidCalendarDate(2000 + p1, p2, p3) ||
        isValidCalendarDate(2000 + p3, p1, p2))
    ) {
      validYear = 2000 + (p1 > 31 ? p1 : p3);
    }

    if (validYear !== null) {
      const guesses = dateGuesses(validYear, true);
      tokens.push({
        start: startCp,
        end: endCp,
        length: endCp - startCp,
        kind: "date",
        risk: "high",
        guesses,
        guessesLog10: safeLog10(guesses),
        dateHasSeparator: true,
        dateHasYear: true,
      });
    }
  }

  // 2. Compact numeric dates & standalone 4-digit years
  const digitRunRegex = /\d{4,8}/g;
  while ((m = digitRunRegex.exec(raw)) !== null) {
    const run = m[0];
    const baseU16 = m.index;

    // 8-digit compact dates: YYYYMMDD, DDMMYYYY, MMDDYYYY
    if (run.length === 8) {
      const sCp = utf16ToCp.get(baseU16);
      const eCp = utf16ToCp.get(baseU16 + 8);
      if (sCp !== undefined && eCp !== undefined) {
        const yFirst = Number(run.slice(0, 4));
        const mMid = Number(run.slice(4, 6));
        const dLast = Number(run.slice(6, 8));
        const yLast = Number(run.slice(4, 8));
        const aFirst = Number(run.slice(0, 2));
        const bMid = Number(run.slice(2, 4));

        let matchedYear: number | null = null;
        if (isValidYear(yFirst) && isValidCalendarDate(yFirst, mMid, dLast)) {
          matchedYear = yFirst;
        } else if (
          isValidYear(yLast) &&
          (isValidCalendarDate(yLast, aFirst, bMid) ||
            isValidCalendarDate(yLast, bMid, aFirst))
        ) {
          matchedYear = yLast;
        }

        if (matchedYear !== null) {
          const guesses = dateGuesses(matchedYear, false);
          tokens.push({
            start: sCp,
            end: eCp,
            length: 8,
            kind: "date",
            risk: "high",
            guesses,
            guessesLog10: safeLog10(guesses),
            dateHasSeparator: false,
            dateHasYear: true,
          });
        }
      }
    }

    // 6-digit compact dates: YYMMDD, DDMMYY, MMDDYY
    if (run.length === 6) {
      const sCp = utf16ToCp.get(baseU16);
      const eCp = utf16ToCp.get(baseU16 + 6);
      if (sCp !== undefined && eCp !== undefined) {
        const a = Number(run.slice(0, 2));
        const b = Number(run.slice(2, 4));
        const c = Number(run.slice(4, 6));
        const valid =
          isValidCalendarDate(2000 + a, b, c) ||
          isValidCalendarDate(2000 + c, a, b) ||
          isValidCalendarDate(2000 + c, b, a);
        if (valid) {
          const guesses = dateGuesses(2000, false);
          tokens.push({
            start: sCp,
            end: eCp,
            length: 6,
            kind: "date",
            risk: "high",
            guesses,
            guessesLog10: safeLog10(guesses),
            dateHasSeparator: false,
            dateHasYear: true,
          });
        }
      }
    }

    // 4-digit substrings inside runs: standalone year (1900..2099) or MMDD (e.g. 0520)
    if (run.length === 4) {
      const sCp = utf16ToCp.get(baseU16);
      const eCp = utf16ToCp.get(baseU16 + 4);
      if (sCp !== undefined && eCp !== undefined) {
        const val = Number(run);
        if (isValidYear(val)) {
          const guesses = Math.max(20, Math.abs(val - REFERENCE_YEAR)) * 4;
          tokens.push({
            start: sCp,
            end: eCp,
            length: 4,
            kind: "date",
            risk: "high",
            guesses,
            guessesLog10: safeLog10(guesses),
            dateHasSeparator: false,
            dateHasYear: true,
          });
        } else {
          const mm = Number(run.slice(0, 2));
          const dd = Number(run.slice(2, 4));
          if (isValidCalendarDate(null, mm, dd)) {
            const guesses = 365;
            tokens.push({
              start: sCp,
              end: eCp,
              length: 4,
              kind: "date",
              risk: "medium",
              guesses,
              guessesLog10: safeLog10(guesses),
              dateHasSeparator: false,
              dateHasYear: false,
            });
          }
        }
      }
    }
  }

  return tokens;
}
