/**
 * @file Self-hosted wordlist lazy loader, O(1) base-6 dice mapping, and
 * pure-memory custom wordlist parser for T-41 Passphrase Generator (FEAT-T-41).
 *
 * Security invariants:
 * - Zero network requests: built-in EFF wordlists are statically bundled and
 *   lazy-loaded via local dynamic import() chunks.
 * - Custom wordlists are parsed purely in memory and never persisted or logged.
 * - Error objects never echo raw custom wordlist content.
 */

import {
  PASSPHRASE_LIMITS,
  type CustomWordlistOutcome,
  type EffWordlistId,
  type WordlistMetadata,
} from "./types.ts";

export const EFF_WORDLIST_METADATA: Readonly<
  Record<EffWordlistId, WordlistMetadata>
> = {
  "eff-large": {
    id: "eff-large",
    version: "eff-large-2016-v1",
    wordCount: 7776,
    diceCount: 5,
    bitsPerWord: Math.log2(7776),
  },
  "eff-short-1": {
    id: "eff-short-1",
    version: "eff-short-1-2016-v1",
    wordCount: 1296,
    diceCount: 4,
    bitsPerWord: Math.log2(1296),
  },
  "eff-short-2": {
    id: "eff-short-2",
    version: "eff-short-2-2016-v1",
    wordCount: 1296,
    diceCount: 4,
    bitsPerWord: Math.log2(1296),
  },
};

export interface LoadedEffWordlist {
  meta: WordlistMetadata;
  words: readonly string[];
}

const loadedCache = new Map<EffWordlistId, LoadedEffWordlist>();

/**
 * Lazy-load a self-hosted EFF wordlist chunk via static dynamic import().
 * Cached in module memory after first load.
 */
export async function loadEffWordlist(
  id: EffWordlistId,
): Promise<LoadedEffWordlist> {
  const cached = loadedCache.get(id);
  if (cached) {
    return cached;
  }

  let words: readonly string[];
  let version: string;

  if (id === "eff-large") {
    const mod = await import("./wordlists/effLarge.ts");
    words = mod.getEffLargeWords();
    version = mod.EFF_LARGE_VERSION;
  } else if (id === "eff-short-1") {
    const mod = await import("./wordlists/effShort1.ts");
    words = mod.getEffShort1Words();
    version = mod.EFF_SHORT_1_VERSION;
  } else {
    const mod = await import("./wordlists/effShort2.ts");
    words = mod.getEffShort2Words();
    version = mod.EFF_SHORT_2_VERSION;
  }

  const meta: WordlistMetadata = {
    ...EFF_WORDLIST_METADATA[id],
    version,
    wordCount: words.length,
    bitsPerWord: Math.log2(words.length),
  };

  const entry: LoadedEffWordlist = { meta, words };
  loadedCache.set(id, entry);
  return entry;
}

/**
 * O(1) base-6 bijection: convert wordlist index `[0, 6^diceCount - 1]`
 * to an EFF dice roll string (`11111`..`66666` or `1111`..`6666`).
 */
export function indexToDiceRoll(index: number, diceCount: number): string {
  const max = 6 ** diceCount;
  if (!Number.isInteger(index) || index < 0 || index >= max) {
    throw new RangeError(`index must be an integer in [0, ${max - 1}]`);
  }
  const digits = new Array<string>(diceCount);
  let remaining = index;
  for (let i = diceCount - 1; i >= 0; i--) {
    digits[i] = String((remaining % 6) + 1);
    remaining = Math.floor(remaining / 6);
  }
  return digits.join("");
}

/**
 * O(1) base-6 bijection: convert a validated EFF dice roll string
 * (exact `diceCount` characters, each in `'1'..'6'`) to wordlist index `[0, 6^diceCount - 1]`.
 * Returns `null` if invalid.
 */
export function diceRollToIndex(
  roll: string,
  diceCount: number,
): number | null {
  if (roll.length !== diceCount) {
    return null;
  }
  let index = 0;
  for (let i = 0; i < diceCount; i++) {
    const code = roll.charCodeAt(i);
    if (code < 0x31 || code > 0x36) {
      return null;
    }
    index = index * 6 + (code - 0x31);
  }
  return index;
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

function measureUtf8Bytes(text: string): number {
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
 * Parse and deduplicate a user-supplied custom wordlist purely in memory.
 *
 * Pipeline:
 * 1. Check unpaired UTF-16 surrogates & 2 MiB byte cap.
 * 2. Strip leading UTF-8 BOM (U+FEFF) if present.
 * 3. Split on newlines, whitespace, or commas; trim each token; drop empty entries.
 * 4. Deduplicate (case-insensitive by default, preserving first seen casing) and cap at 50,000 words.
 * 5. Enforce minimum security threshold (>= 16 unique words) and flag < 256 as low-entropy warning.
 */
export function parseCustomWordlist(
  rawText: string,
  options: { ignoreCase?: boolean } = {},
): CustomWordlistOutcome {
  if (hasUnpairedSurrogate(rawText)) {
    return { ok: false, error: { code: "INVALID_SURROGATE" } };
  }

  // Fast upper-bound UTF-16 check before encoding
  if (rawText.length > PASSPHRASE_LIMITS.MAX_CUSTOM_WORDLIST_BYTES) {
    return {
      ok: false,
      error: {
        code: "CUSTOM_WORDLIST_TOO_LARGE",
        maxBytes: PASSPHRASE_LIMITS.MAX_CUSTOM_WORDLIST_BYTES,
      },
    };
  }

  const byteLength = measureUtf8Bytes(rawText);
  if (byteLength > PASSPHRASE_LIMITS.MAX_CUSTOM_WORDLIST_BYTES) {
    return {
      ok: false,
      error: {
        code: "CUSTOM_WORDLIST_TOO_LARGE",
        maxBytes: PASSPHRASE_LIMITS.MAX_CUSTOM_WORDLIST_BYTES,
      },
    };
  }

  const hadBom = rawText.startsWith("\uFEFF");
  const cleanText = hadBom ? rawText.slice(1) : rawText;

  if (cleanText.trim().length === 0) {
    return { ok: false, error: { code: "CUSTOM_WORDLIST_EMPTY" } };
  }

  const ignoreCase = options.ignoreCase ?? true;
  const rawTokens = cleanText.split(/[\r\n\s,]+/);
  let rawEntryCount = 0;
  const seen = new Set<string>();
  const words: string[] = [];

  for (const token of rawTokens) {
    const trimmed = token.trim();
    if (trimmed.length === 0) continue;
    rawEntryCount++;
    const key = ignoreCase ? trimmed.toLowerCase() : trimmed;
    if (!seen.has(key)) {
      seen.add(key);
      words.push(trimmed);
      if (words.length > PASSPHRASE_LIMITS.MAX_CUSTOM_WORDS) {
        return {
          ok: false,
          error: {
            code: "CUSTOM_WORDLIST_TOO_MANY_WORDS",
            max: PASSPHRASE_LIMITS.MAX_CUSTOM_WORDS,
          },
        };
      }
    }
  }

  if (words.length === 0) {
    return { ok: false, error: { code: "CUSTOM_WORDLIST_EMPTY" } };
  }

  if (words.length < PASSPHRASE_LIMITS.MIN_CUSTOM_WORDS) {
    return {
      ok: false,
      error: {
        code: "CUSTOM_WORDLIST_TOO_SMALL",
        min: PASSPHRASE_LIMITS.MIN_CUSTOM_WORDS,
        available: words.length,
      },
    };
  }

  return {
    ok: true,
    words,
    rawEntryCount,
    uniqueCount: words.length,
    byteLength,
    hadBom,
    lowEntropyWarning:
      words.length < PASSPHRASE_LIMITS.LOW_CUSTOM_WORDS_WARNING_THRESHOLD,
  };
}
