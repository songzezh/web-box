/**
 * @file Core pure TypeScript password generation engine for T-09 Password Generator (FEAT-T-09).
 *
 * Security & privacy guarantees:
 * - Web Crypto CSPRNG only (`crypto.getRandomValues`), zero insecure fallback.
 * - Unbiased rejection sampling + CSPRNG Fisher-Yates shuffle.
 * - Pure local in-memory execution: zero network requests, zero browser persistence,
 *   zero console logging, and zero sensitive character echo in error messages.
 */

import {
  CsprngRuntimeError,
  CsprngUnavailableError,
  checkCsprngCapability,
  csprngRandomInt,
  csprngShuffle,
} from "./csprng.ts";
import { evaluatePasswordStrength } from "./entropy.ts";
import {
  AMBIGUOUS_CHARS,
  DEFAULT_PASSPHRASE_CONFIG,
  DEFAULT_PIN_CONFIG,
  DEFAULT_RANDOM_CONFIG,
  DIGIT_CHARS,
  LOWERCASE_CHARS,
  PASSPHRASE_SEPARATORS,
  PASSWORD_GENERATOR_LIMITS,
  PASSWORD_MODES,
  UPPERCASE_CHARS,
  type BatchOutputFormat,
  type CryptoProvider,
  type ExportFileMeta,
  type GeneratePasswordsOutcome,
  type GeneratePasswordsRequest,
  type GeneratePasswordsRuntimeOptions,
  type PassphraseConfig,
  type PassphraseSeparator,
  type PasswordGeneratorError,
  type PasswordMode,
  type PinConfig,
  type RandomPasswordConfig,
  type ResolvedCharPools,
} from "./types.ts";
import { PASSPHRASE_WORDLIST } from "./wordlist.ts";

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

function parseStrictInteger(value: number | string): number | null {
  if (typeof value === "number") {
    return Number.isSafeInteger(value) ? value : null;
  }
  const trimmed = value.trim();
  if (!/^-?\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function nowMs(): number {
  if (
    typeof performance !== "undefined" &&
    typeof performance.now === "function"
  ) {
    return performance.now();
  }
  return Date.now();
}

/**
 * Resolve active character categories and deduplicated merged pool for Random Password mode.
 */
export function resolveRandomCharPools(
  config: RandomPasswordConfig,
):
  | { ok: true; pools: ResolvedCharPools }
  | { ok: false; error: PasswordGeneratorError } {
  if (
    hasUnpairedSurrogate(config.customSymbols) ||
    hasUnpairedSurrogate(config.excludeChars)
  ) {
    return { ok: false, error: { code: "INVALID_SURROGATE" } };
  }

  const customSymbolChars = Array.from(config.customSymbols);
  const excludeCharList = Array.from(config.excludeChars);

  if (
    customSymbolChars.length >
      PASSWORD_GENERATOR_LIMITS.MAX_CUSTOM_CHARS_LENGTH ||
    excludeCharList.length > PASSWORD_GENERATOR_LIMITS.MAX_CUSTOM_CHARS_LENGTH
  ) {
    return {
      ok: false,
      error: {
        code: "CUSTOM_CHARS_TOO_LONG",
        max: PASSWORD_GENERATOR_LIMITS.MAX_CUSTOM_CHARS_LENGTH,
      },
    };
  }

  const excludedSet = new Set<string>(excludeCharList);
  if (config.excludeAmbiguous) {
    for (const ch of AMBIGUOUS_CHARS) {
      excludedSet.add(ch);
    }
  }

  const rawCategories: string[][] = [];
  if (config.uppercase) rawCategories.push(Array.from(UPPERCASE_CHARS));
  if (config.lowercase) rawCategories.push(Array.from(LOWERCASE_CHARS));
  if (config.digits) rawCategories.push(Array.from(DIGIT_CHARS));
  if (config.symbols) rawCategories.push(customSymbolChars);

  if (rawCategories.length === 0) {
    return { ok: false, error: { code: "NO_CHARSET_SELECTED" } };
  }

  const categories: string[][] = [];
  const mergedSeen = new Set<string>();
  const mergedPool: string[] = [];

  for (const rawCat of rawCategories) {
    const catSeen = new Set<string>();
    const filtered: string[] = [];
    for (const ch of rawCat) {
      if (excludedSet.has(ch) || catSeen.has(ch)) continue;
      catSeen.add(ch);
      filtered.push(ch);
      if (!mergedSeen.has(ch)) {
        mergedSeen.add(ch);
        mergedPool.push(ch);
      }
    }
    if (filtered.length > 0) {
      categories.push(filtered);
    }
  }

  return {
    ok: true,
    pools: {
      categories,
      mergedPool,
      selectedCategoryCount: rawCategories.length,
    },
  };
}

function generateSingleRandomPassword(
  length: number,
  pools: ResolvedCharPools,
  requireEachSelectedSet: boolean,
  noDuplicateChars: boolean,
  provider?: CryptoProvider | null,
): string {
  const { categories, mergedPool } = pools;

  if (noDuplicateChars) {
    if (!requireEachSelectedSet) {
      return csprngShuffle(mergedPool, provider).slice(0, length).join("");
    }

    // Pick 1 unique character from each non-empty category (smallest category first
    // to minimize overlap conflicts if customSymbols overlaps other sets).
    const orderedCategories = categories
      .slice()
      .sort((a, b) => a.length - b.length);
    const chosen: string[] = [];
    const used = new Set<string>();

    for (const cat of orderedCategories) {
      const available = cat.filter((ch) => !used.has(ch));
      if (available.length === 0) {
        throw new RangeError("LENGTH_EXCEEDS_UNIQUE_POOL");
      }
      const pick = available[csprngRandomInt(available.length, provider)];
      chosen.push(pick);
      used.add(pick);
    }

    const remainingNeeded = length - chosen.length;
    if (remainingNeeded > 0) {
      const remainingPool = mergedPool.filter((ch) => !used.has(ch));
      const shuffledRemaining = csprngShuffle(remainingPool, provider);
      for (let i = 0; i < remainingNeeded; i++) {
        chosen.push(shuffledRemaining[i]);
      }
    }

    return csprngShuffle(chosen, provider).join("");
  }

  const chars: string[] = [];
  if (requireEachSelectedSet) {
    for (const cat of categories) {
      chars.push(cat[csprngRandomInt(cat.length, provider)]);
    }
  }

  while (chars.length < length) {
    chars.push(mergedPool[csprngRandomInt(mergedPool.length, provider)]);
  }

  if (requireEachSelectedSet) {
    return csprngShuffle(chars, provider).join("");
  }
  return chars.join("");
}

function generateSinglePassphrase(
  wordCount: number,
  separator: PassphraseSeparator,
  capitalize: boolean,
  includeNumber: boolean,
  provider?: CryptoProvider | null,
): string {
  const words: string[] = [];
  for (let i = 0; i < wordCount; i++) {
    const raw =
      PASSPHRASE_WORDLIST[
        csprngRandomInt(PASSPHRASE_WORDLIST.length, provider)
      ];
    const formatted = capitalize
      ? raw.charAt(0).toUpperCase() + raw.slice(1)
      : raw;
    words.push(formatted);
  }

  if (includeNumber) {
    const digit = csprngRandomInt(10, provider);
    words[words.length - 1] = `${words[words.length - 1]}${digit}`;
  }

  return words.join(separator);
}

function generateSinglePin(
  length: number,
  noDuplicateDigits: boolean,
  provider?: CryptoProvider | null,
): string {
  const digits = Array.from(DIGIT_CHARS);
  if (noDuplicateDigits) {
    return csprngShuffle(digits, provider).slice(0, length).join("");
  }
  const out: string[] = [];
  for (let i = 0; i < length; i++) {
    out.push(digits[csprngRandomInt(digits.length, provider)]);
  }
  return out.join("");
}

/**
 * Validate parameters and generate a batch of cryptographically secure passwords,
 * passphrases, or PINs purely in memory.
 */
export function generatePasswords(
  request: GeneratePasswordsRequest,
  runtimeOptions: GeneratePasswordsRuntimeOptions = {},
): GeneratePasswordsOutcome {
  const start = nowMs();
  const { cryptoProvider, signal } = runtimeOptions;

  if (signal?.aborted) {
    return { ok: false, error: { code: "ABORTED" } };
  }

  if (!checkCsprngCapability(cryptoProvider).available) {
    return { ok: false, error: { code: "CRYPTO_UNAVAILABLE" } };
  }

  if (!PASSWORD_MODES.includes(request.mode)) {
    return { ok: false, error: { code: "INVALID_MODE" } };
  }

  const count = parseStrictInteger(request.count);
  if (count === null || count < PASSWORD_GENERATOR_LIMITS.MIN_BATCH_COUNT) {
    return {
      ok: false,
      error: {
        code: "INVALID_COUNT",
        min: PASSWORD_GENERATOR_LIMITS.MIN_BATCH_COUNT,
        max: PASSWORD_GENERATOR_LIMITS.MAX_BATCH_COUNT,
      },
    };
  }
  if (count > PASSWORD_GENERATOR_LIMITS.MAX_BATCH_COUNT) {
    return {
      ok: false,
      error: {
        code: "COUNT_EXCEEDED",
        min: PASSWORD_GENERATOR_LIMITS.MIN_BATCH_COUNT,
        max: PASSWORD_GENERATOR_LIMITS.MAX_BATCH_COUNT,
      },
    };
  }

  try {
    if (request.mode === "random") {
      const cfg: RandomPasswordConfig = {
        ...DEFAULT_RANDOM_CONFIG,
        ...request.random,
      };

      const length = parseStrictInteger(cfg.length);
      if (length === null) {
        return {
          ok: false,
          error: {
            code: "INVALID_LENGTH",
            min: PASSWORD_GENERATOR_LIMITS.MIN_PASSWORD_LENGTH,
            max: PASSWORD_GENERATOR_LIMITS.MAX_PASSWORD_LENGTH,
          },
        };
      }
      if (
        length < PASSWORD_GENERATOR_LIMITS.MIN_PASSWORD_LENGTH ||
        length > PASSWORD_GENERATOR_LIMITS.MAX_PASSWORD_LENGTH
      ) {
        return {
          ok: false,
          error: {
            code: "LENGTH_OUT_OF_RANGE",
            min: PASSWORD_GENERATOR_LIMITS.MIN_PASSWORD_LENGTH,
            max: PASSWORD_GENERATOR_LIMITS.MAX_PASSWORD_LENGTH,
          },
        };
      }

      const resolved = resolveRandomCharPools(cfg);
      if (!resolved.ok) {
        return resolved;
      }

      const { pools } = resolved;
      if (pools.mergedPool.length < PASSWORD_GENERATOR_LIMITS.MIN_POOL_SIZE) {
        return {
          ok: false,
          error: {
            code: "POOL_TOO_SMALL",
            min: PASSWORD_GENERATOR_LIMITS.MIN_POOL_SIZE,
            available: pools.mergedPool.length,
          },
        };
      }

      if (cfg.requireEachSelectedSet && length < pools.categories.length) {
        return {
          ok: false,
          error: {
            code: "LENGTH_LESS_THAN_REQUIRED_CATEGORIES",
            required: pools.categories.length,
          },
        };
      }

      if (cfg.noDuplicateChars && length > pools.mergedPool.length) {
        return {
          ok: false,
          error: {
            code: "LENGTH_EXCEEDS_UNIQUE_POOL",
            available: pools.mergedPool.length,
          },
        };
      }

      const passwords: string[] = [];
      for (let i = 0; i < count; i++) {
        if (signal?.aborted) {
          return { ok: false, error: { code: "ABORTED" } };
        }
        passwords.push(
          generateSingleRandomPassword(
            length,
            pools,
            cfg.requireEachSelectedSet,
            cfg.noDuplicateChars,
            cryptoProvider,
          ),
        );
      }

      const strength = evaluatePasswordStrength({
        mode: "random",
        length,
        poolSize: pools.mergedPool.length,
        noDuplicateChars: cfg.noDuplicateChars,
      });

      return {
        ok: true,
        mode: "random",
        passwords,
        strength,
        effectivePoolSize: pools.mergedPool.length,
        durationMs: Math.max(0, Math.round((nowMs() - start) * 10) / 10),
      };
    }

    if (request.mode === "passphrase") {
      const cfg: PassphraseConfig = {
        ...DEFAULT_PASSPHRASE_CONFIG,
        ...request.passphrase,
      };

      const wordCount = parseStrictInteger(cfg.wordCount);
      if (wordCount === null) {
        return {
          ok: false,
          error: {
            code: "INVALID_LENGTH",
            min: PASSWORD_GENERATOR_LIMITS.MIN_PASSPHRASE_WORDS,
            max: PASSWORD_GENERATOR_LIMITS.MAX_PASSPHRASE_WORDS,
          },
        };
      }
      if (
        wordCount < PASSWORD_GENERATOR_LIMITS.MIN_PASSPHRASE_WORDS ||
        wordCount > PASSWORD_GENERATOR_LIMITS.MAX_PASSPHRASE_WORDS
      ) {
        return {
          ok: false,
          error: {
            code: "LENGTH_OUT_OF_RANGE",
            min: PASSWORD_GENERATOR_LIMITS.MIN_PASSPHRASE_WORDS,
            max: PASSWORD_GENERATOR_LIMITS.MAX_PASSPHRASE_WORDS,
          },
        };
      }

      if (!PASSPHRASE_SEPARATORS.includes(cfg.separator)) {
        return { ok: false, error: { code: "INVALID_SEPARATOR" } };
      }

      const passwords: string[] = [];
      for (let i = 0; i < count; i++) {
        if (signal?.aborted) {
          return { ok: false, error: { code: "ABORTED" } };
        }
        passwords.push(
          generateSinglePassphrase(
            wordCount,
            cfg.separator,
            cfg.capitalize,
            cfg.includeNumber,
            cryptoProvider,
          ),
        );
      }

      const strength = evaluatePasswordStrength({
        mode: "passphrase",
        wordCount,
        wordlistSize: PASSPHRASE_WORDLIST.length,
        includeNumber: cfg.includeNumber,
      });

      return {
        ok: true,
        mode: "passphrase",
        passwords,
        strength,
        effectivePoolSize: PASSPHRASE_WORDLIST.length,
        durationMs: Math.max(0, Math.round((nowMs() - start) * 10) / 10),
      };
    }

    // PIN mode
    const cfg: PinConfig = {
      ...DEFAULT_PIN_CONFIG,
      ...request.pin,
    };

    const pinLength = parseStrictInteger(cfg.length);
    if (pinLength === null) {
      return {
        ok: false,
        error: {
          code: "INVALID_LENGTH",
          min: PASSWORD_GENERATOR_LIMITS.MIN_PIN_LENGTH,
          max: PASSWORD_GENERATOR_LIMITS.MAX_PIN_LENGTH,
        },
      };
    }
    if (
      pinLength < PASSWORD_GENERATOR_LIMITS.MIN_PIN_LENGTH ||
      pinLength > PASSWORD_GENERATOR_LIMITS.MAX_PIN_LENGTH
    ) {
      return {
        ok: false,
        error: {
          code: "LENGTH_OUT_OF_RANGE",
          min: PASSWORD_GENERATOR_LIMITS.MIN_PIN_LENGTH,
          max: PASSWORD_GENERATOR_LIMITS.MAX_PIN_LENGTH,
        },
      };
    }
    if (
      cfg.noDuplicateDigits &&
      pinLength > PASSWORD_GENERATOR_LIMITS.MAX_UNIQUE_PIN_LENGTH
    ) {
      return {
        ok: false,
        error: {
          code: "LENGTH_EXCEEDS_UNIQUE_POOL",
          available: PASSWORD_GENERATOR_LIMITS.MAX_UNIQUE_PIN_LENGTH,
        },
      };
    }

    const passwords: string[] = [];
    for (let i = 0; i < count; i++) {
      if (signal?.aborted) {
        return { ok: false, error: { code: "ABORTED" } };
      }
      passwords.push(
        generateSinglePin(pinLength, cfg.noDuplicateDigits, cryptoProvider),
      );
    }

    const strength = evaluatePasswordStrength({
      mode: "pin",
      length: pinLength,
      noDuplicateDigits: cfg.noDuplicateDigits,
    });

    return {
      ok: true,
      mode: "pin",
      passwords,
      strength,
      effectivePoolSize: 10,
      durationMs: Math.max(0, Math.round((nowMs() - start) * 10) / 10),
    };
  } catch (err) {
    if (err instanceof CsprngUnavailableError) {
      return { ok: false, error: { code: "CRYPTO_UNAVAILABLE" } };
    }
    if (err instanceof CsprngRuntimeError) {
      return { ok: false, error: { code: "CSPRNG_FAILED" } };
    }
    if (
      err instanceof RangeError &&
      err.message === "LENGTH_EXCEEDS_UNIQUE_POOL"
    ) {
      return {
        ok: false,
        error: {
          code: "LENGTH_EXCEEDS_UNIQUE_POOL",
        },
      };
    }
    return { ok: false, error: { code: "CSPRNG_FAILED" } };
  }
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Format generated passwords into plain (LF, no trailing newline), JSON array, or RFC 4180 CSV.
 */
export function formatBatchOutput(
  passwords: readonly string[],
  format: BatchOutputFormat,
): string {
  if (passwords.length === 0) return "";
  if (format === "json") {
    return JSON.stringify(passwords, null, 2);
  }
  if (format === "csv") {
    return ["password", ...passwords.map(escapeCsvCell)].join("\n");
  }
  return passwords.join("\n");
}

/**
 * Build in-memory download metadata (UTF-8 without BOM).
 */
export function buildExportFileMeta(
  passwords: readonly string[],
  mode: PasswordMode,
  format: BatchOutputFormat,
): ExportFileMeta {
  const content = formatBatchOutput(passwords, format);
  if (format === "json") {
    return {
      content,
      mimeType: "application/json;charset=utf-8",
      filename: `passwords-${mode}.json`,
      extension: ".json",
    };
  }
  if (format === "csv") {
    return {
      content,
      mimeType: "text/csv;charset=utf-8",
      filename: `passwords-${mode}.csv`,
      extension: ".csv",
    };
  }
  return {
    content,
    mimeType: "text/plain;charset=utf-8",
    filename: `passwords-${mode}.txt`,
    extension: ".txt",
  };
}
