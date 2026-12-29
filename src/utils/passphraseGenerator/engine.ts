/**
 * @file Pure TypeScript Diceware & Passphrase generation engine for T-41 (FEAT-T-41).
 *
 * Security & privacy invariants:
 * - Exclusively uses shared Web Crypto CSPRNG primitives (`src/utils/crypto/csprng.ts`).
 * - Strictly zero insecure PRNG fallback, zero dynamic code execution, zero network calls,
 *   zero browser storage writes, zero runtime logging, zero sensitive echo in errors.
 * - Unbiased 32-bit rejection sampling (with replacement) and O(W) sparse Partial
 *   Fisher-Yates (without replacement).
 */

import {
  CsprngRuntimeError,
  CsprngUnavailableError,
  checkCsprngCapability,
  csprngRandomInt,
  csprngSampleUniqueIndices,
  type CryptoProvider,
} from "../crypto/csprng.ts";
import { evaluatePassphraseStrength } from "./entropy.ts";
import {
  APPEND_POSITIONS,
  CASE_STYLES,
  EFF_WORDLIST_IDS,
  PASSPHRASE_LIMITS,
  SAFE_SYMBOL_CHARS,
  SEPARATOR_MODES,
  STATIC_SEPARATOR_MAP,
  WORDLIST_IDS,
  type AppendPosition,
  type BatchOutputFormat,
  type CaseStyle,
  type DiceLookupFormatConfig,
  type DiceLookupOutcome,
  type EffWordlistId,
  type ExportFileMeta,
  type GeneratePassphrasesOutcome,
  type GeneratePassphrasesRequest,
  type GenerateRuntimeOptions,
  type PassphraseDisplayToken,
  type PassphraseError,
  type PassphraseItem,
  type SeparatorMode,
} from "./types.ts";
import {
  diceRollToIndex,
  hasUnpairedSurrogate,
  indexToDiceRoll,
  loadEffWordlist,
  parseCustomWordlist,
} from "./wordlistLoader.ts";

const SYMBOL_LIST = Array.from(SAFE_SYMBOL_CHARS);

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

function applyCaseStyle(
  word: string,
  index: number,
  caseStyle: CaseStyle,
  provider?: CryptoProvider | null,
): string {
  switch (caseStyle) {
    case "lowercase":
      return word.toLowerCase();
    case "upper":
      return word.toUpperCase();
    case "title":
      return word.length > 0
        ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
        : word;
    case "camel":
      if (index === 0) return word.toLowerCase();
      return word.length > 0
        ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
        : word;
    case "random-word-upper": {
      const upper = csprngRandomInt(2, provider) === 1;
      return upper ? word.toUpperCase() : word.toLowerCase();
    }
  }
}

function resolveSeparatorForGap(
  separatorMode: SeparatorMode,
  customSeparator: string,
  provider?: CryptoProvider | null,
): string {
  if (separatorMode === "custom") {
    return customSeparator;
  }
  if (separatorMode === "random-digit") {
    return String(csprngRandomInt(10, provider));
  }
  if (separatorMode === "random-symbol") {
    return SYMBOL_LIST[csprngRandomInt(SYMBOL_LIST.length, provider)];
  }
  return STATIC_SEPARATOR_MAP[separatorMode];
}

function sampleDigits(count: number, provider?: CryptoProvider | null): string {
  let out = "";
  for (let i = 0; i < count; i++) {
    out += String(csprngRandomInt(10, provider));
  }
  return out;
}

function sampleSymbols(
  count: number,
  provider?: CryptoProvider | null,
): string {
  let out = "";
  for (let i = 0; i < count; i++) {
    out += SYMBOL_LIST[csprngRandomInt(SYMBOL_LIST.length, provider)];
  }
  return out;
}

function validateFormatOptions(params: {
  caseStyle: CaseStyle;
  separatorMode: SeparatorMode;
  customSeparator: string;
  appendNumber: boolean;
  extraDigits: number | string;
  numberPosition: AppendPosition;
  appendSymbol: boolean;
  extraSymbols: number | string;
  symbolPosition: AppendPosition;
}):
  | {
      ok: true;
      extraDigits: number;
      extraSymbols: number;
    }
  | { ok: false; error: PassphraseError } {
  if (!CASE_STYLES.includes(params.caseStyle)) {
    return { ok: false, error: { code: "INVALID_CASE_STYLE" } };
  }
  if (!SEPARATOR_MODES.includes(params.separatorMode)) {
    return { ok: false, error: { code: "INVALID_SEPARATOR_MODE" } };
  }
  if (params.separatorMode === "custom") {
    if (hasUnpairedSurrogate(params.customSeparator)) {
      return { ok: false, error: { code: "INVALID_SURROGATE" } };
    }
    if (
      Array.from(params.customSeparator).length >
      PASSPHRASE_LIMITS.MAX_SEPARATOR_LENGTH
    ) {
      return {
        ok: false,
        error: {
          code: "SEPARATOR_TOO_LONG",
          max: PASSPHRASE_LIMITS.MAX_SEPARATOR_LENGTH,
        },
      };
    }
  }
  if (
    !APPEND_POSITIONS.includes(params.numberPosition) ||
    !APPEND_POSITIONS.includes(params.symbolPosition)
  ) {
    return { ok: false, error: { code: "INVALID_APPEND_POSITION" } };
  }

  let extraDigits = 0;
  if (params.appendNumber) {
    const parsed = parseStrictInteger(params.extraDigits);
    if (
      parsed === null ||
      parsed < PASSPHRASE_LIMITS.MIN_EXTRA_DIGITS ||
      parsed > PASSPHRASE_LIMITS.MAX_EXTRA_DIGITS
    ) {
      return {
        ok: false,
        error: {
          code: "INVALID_EXTRA_DIGITS",
          min: PASSPHRASE_LIMITS.MIN_EXTRA_DIGITS,
          max: PASSPHRASE_LIMITS.MAX_EXTRA_DIGITS,
        },
      };
    }
    extraDigits = parsed;
  }

  let extraSymbols = 0;
  if (params.appendSymbol) {
    const parsed = parseStrictInteger(params.extraSymbols);
    if (
      parsed === null ||
      parsed < PASSPHRASE_LIMITS.MIN_EXTRA_SYMBOLS ||
      parsed > PASSPHRASE_LIMITS.MAX_EXTRA_SYMBOLS
    ) {
      return {
        ok: false,
        error: {
          code: "INVALID_EXTRA_SYMBOLS",
          min: PASSPHRASE_LIMITS.MIN_EXTRA_SYMBOLS,
          max: PASSPHRASE_LIMITS.MAX_EXTRA_SYMBOLS,
        },
      };
    }
    extraSymbols = parsed;
  }

  return { ok: true, extraDigits, extraSymbols };
}

function buildSinglePassphrase(params: {
  words: readonly string[];
  diceCount: number | null;
  wordCount: number;
  noDuplicateWords: boolean;
  caseStyle: CaseStyle;
  separatorMode: SeparatorMode;
  customSeparator: string;
  appendNumber: boolean;
  extraDigits: number;
  numberPosition: AppendPosition;
  appendSymbol: boolean;
  extraSymbols: number;
  symbolPosition: AppendPosition;
  provider?: CryptoProvider | null;
}): PassphraseItem {
  const {
    words,
    diceCount,
    wordCount,
    noDuplicateWords,
    caseStyle,
    separatorMode,
    customSeparator,
    appendNumber,
    extraDigits,
    numberPosition,
    appendSymbol,
    extraSymbols,
    symbolPosition,
    provider,
  } = params;

  const indices = noDuplicateWords
    ? csprngSampleUniqueIndices(words.length, wordCount, provider)
    : Array.from({ length: wordCount }, () =>
        csprngRandomInt(words.length, provider),
      );

  const baseWords: string[] = [];
  const diceRolls: string[] | undefined = diceCount !== null ? [] : undefined;

  // Choose CSPRNG slots independently when random-word position is enabled
  const digitSlot = appendNumber
    ? numberPosition === "random-word"
      ? csprngRandomInt(wordCount, provider)
      : wordCount - 1
    : -1;
  const symbolSlot = appendSymbol
    ? symbolPosition === "random-word"
      ? csprngRandomInt(wordCount, provider)
      : wordCount - 1
    : -1;

  const extraDigitText = appendNumber
    ? sampleDigits(extraDigits, provider)
    : "";
  const extraSymbolText = appendSymbol
    ? sampleSymbols(extraSymbols, provider)
    : "";

  const tokens: PassphraseDisplayToken[] = [];
  let phrase = "";

  for (let i = 0; i < wordCount; i++) {
    const idx = indices[i];
    const rawWord = words[idx];
    baseWords.push(rawWord);
    if (diceRolls && diceCount !== null) {
      diceRolls.push(indexToDiceRoll(idx, diceCount));
    }

    const formatted = applyCaseStyle(rawWord, i, caseStyle, provider);
    tokens.push({ kind: "word", text: formatted });
    phrase += formatted;

    if (digitSlot === i && extraDigitText.length > 0) {
      tokens.push({ kind: "extra-digit", text: extraDigitText });
      phrase += extraDigitText;
    }

    if (symbolSlot === i && extraSymbolText.length > 0) {
      tokens.push({ kind: "extra-symbol", text: extraSymbolText });
      phrase += extraSymbolText;
    }

    if (i < wordCount - 1) {
      const sep = resolveSeparatorForGap(
        separatorMode,
        customSeparator,
        provider,
      );
      if (sep.length > 0) {
        tokens.push({ kind: "separator", text: sep });
        phrase += sep;
      }
    }
  }

  return {
    phrase,
    tokens,
    baseWords,
    diceRolls,
  };
}

/**
 * Validate parameters, lazy-load the selected self-hosted wordlist (or parse custom wordlist),
 * and generate a batch of cryptographically secure passphrases purely in memory.
 */
export async function generatePassphrases(
  request: GeneratePassphrasesRequest,
  runtimeOptions: GenerateRuntimeOptions = {},
): Promise<GeneratePassphrasesOutcome> {
  const start = nowMs();
  const { cryptoProvider, signal } = runtimeOptions;

  if (signal?.aborted) {
    return { ok: false, error: { code: "ABORTED" } };
  }

  // Fail closed immediately if Web Crypto CSPRNG is unavailable
  if (!checkCsprngCapability(cryptoProvider).available) {
    return { ok: false, error: { code: "CRYPTO_UNAVAILABLE" } };
  }

  if (!WORDLIST_IDS.includes(request.wordlistId)) {
    return { ok: false, error: { code: "INVALID_WORDLIST" } };
  }

  const wordCount = parseStrictInteger(request.wordCount);
  if (wordCount === null) {
    return {
      ok: false,
      error: {
        code: "INVALID_WORD_COUNT",
        min: PASSPHRASE_LIMITS.MIN_WORD_COUNT,
        max: PASSPHRASE_LIMITS.MAX_WORD_COUNT,
      },
    };
  }
  if (
    wordCount < PASSPHRASE_LIMITS.MIN_WORD_COUNT ||
    wordCount > PASSPHRASE_LIMITS.MAX_WORD_COUNT
  ) {
    return {
      ok: false,
      error: {
        code: "WORD_COUNT_OUT_OF_RANGE",
        min: PASSPHRASE_LIMITS.MIN_WORD_COUNT,
        max: PASSPHRASE_LIMITS.MAX_WORD_COUNT,
      },
    };
  }

  const count = parseStrictInteger(request.count);
  if (count === null || count < PASSPHRASE_LIMITS.MIN_BATCH_COUNT) {
    return {
      ok: false,
      error: {
        code: "INVALID_COUNT",
        min: PASSPHRASE_LIMITS.MIN_BATCH_COUNT,
        max: PASSPHRASE_LIMITS.MAX_BATCH_COUNT,
      },
    };
  }
  if (count > PASSPHRASE_LIMITS.MAX_BATCH_COUNT) {
    return {
      ok: false,
      error: {
        code: "COUNT_EXCEEDED",
        min: PASSPHRASE_LIMITS.MIN_BATCH_COUNT,
        max: PASSPHRASE_LIMITS.MAX_BATCH_COUNT,
      },
    };
  }

  const formatCheck = validateFormatOptions({
    caseStyle: request.caseStyle,
    separatorMode: request.separatorMode,
    customSeparator: request.customSeparator,
    appendNumber: request.appendNumber,
    extraDigits: request.extraDigits,
    numberPosition: request.numberPosition,
    appendSymbol: request.appendSymbol,
    extraSymbols: request.extraSymbols,
    symbolPosition: request.symbolPosition,
  });
  if (!formatCheck.ok) {
    return formatCheck;
  }

  let words: readonly string[];
  let wordlistVersion: string;
  let diceCount: number | null = null;
  const warnings: string[] = [];

  if (request.wordlistId === "custom") {
    const parsed = parseCustomWordlist(request.customWordlistText ?? "", {
      ignoreCase: request.customIgnoreCase ?? true,
    });
    if (!parsed.ok) {
      return parsed;
    }
    words = parsed.words;
    wordlistVersion = `custom-${parsed.uniqueCount}`;
    if (parsed.hadBom) {
      warnings.push("CUSTOM_BOM_STRIPPED");
    }
    if (parsed.lowEntropyWarning) {
      warnings.push("CUSTOM_WORDLIST_LOW_SIZE");
    }
  } else {
    try {
      const loaded = await loadEffWordlist(request.wordlistId);
      if (signal?.aborted) {
        return { ok: false, error: { code: "ABORTED" } };
      }
      words = loaded.words;
      wordlistVersion = loaded.meta.version;
      diceCount = loaded.meta.diceCount;
    } catch {
      return { ok: false, error: { code: "WORDLIST_LOAD_FAILED" } };
    }
  }

  if (request.noDuplicateWords && wordCount > words.length) {
    return {
      ok: false,
      error: {
        code: "WORD_COUNT_EXCEEDS_UNIQUE_POOL",
        available: words.length,
      },
    };
  }

  try {
    const items: PassphraseItem[] = [];
    const phrases: string[] = [];

    for (let i = 0; i < count; i++) {
      if (signal?.aborted) {
        return { ok: false, error: { code: "ABORTED" } };
      }
      const item = buildSinglePassphrase({
        words,
        diceCount,
        wordCount,
        noDuplicateWords: request.noDuplicateWords,
        caseStyle: request.caseStyle,
        separatorMode: request.separatorMode,
        customSeparator: request.customSeparator,
        appendNumber: request.appendNumber,
        extraDigits: formatCheck.extraDigits,
        numberPosition: request.numberPosition,
        appendSymbol: request.appendSymbol,
        extraSymbols: formatCheck.extraSymbols,
        symbolPosition: request.symbolPosition,
        provider: cryptoProvider,
      });
      items.push(item);
      phrases.push(item.phrase);
    }

    const strength = evaluatePassphraseStrength({
      wordCount,
      wordlistSize: words.length,
      noDuplicateWords: request.noDuplicateWords,
      caseStyle: request.caseStyle,
      separatorMode: request.separatorMode,
      appendNumber: request.appendNumber,
      extraDigits: formatCheck.extraDigits,
      numberPosition: request.numberPosition,
      appendSymbol: request.appendSymbol,
      extraSymbols: formatCheck.extraSymbols,
      symbolPosition: request.symbolPosition,
    });

    if (strength.lowEntropyWarning) {
      warnings.push("LOW_ENTROPY");
    }

    return {
      ok: true,
      items,
      phrases,
      wordlistId: request.wordlistId,
      wordlistVersion,
      wordlistSize: words.length,
      strength,
      warnings,
      durationMs: Math.max(0, Math.round((nowMs() - start) * 10) / 10),
    };
  } catch (err) {
    if (err instanceof CsprngUnavailableError) {
      return { ok: false, error: { code: "CRYPTO_UNAVAILABLE" } };
    }
    if (err instanceof CsprngRuntimeError) {
      return { ok: false, error: { code: "CSPRNG_FAILED" } };
    }
    return { ok: false, error: { code: "CSPRNG_FAILED" } };
  }
}

/**
 * Offline physical Diceware roll lookup.
 * Supports multi-group rolls separated by whitespace, commas, or hyphens (e.g. "11111 23456 66666").
 * Strictly validates every group's length and `[1-6]` digit range without echoing sensitive roll data.
 */
export async function lookupDicewareRoll(
  wordlistId: EffWordlistId,
  rollInput: string,
  format: DiceLookupFormatConfig = {
    caseStyle: "lowercase",
    separatorMode: "hyphen",
    customSeparator: "-",
  },
  runtimeOptions: Pick<GenerateRuntimeOptions, "signal"> = {},
): Promise<DiceLookupOutcome> {
  if (runtimeOptions.signal?.aborted) {
    return { ok: false, error: { code: "ABORTED" } };
  }

  if (!EFF_WORDLIST_IDS.includes(wordlistId)) {
    return { ok: false, error: { code: "INVALID_WORDLIST" } };
  }

  if (
    hasUnpairedSurrogate(rollInput) ||
    (format.separatorMode === "custom" &&
      hasUnpairedSurrogate(format.customSeparator))
  ) {
    return { ok: false, error: { code: "INVALID_SURROGATE" } };
  }

  if (
    format.separatorMode === "custom" &&
    Array.from(format.customSeparator).length >
      PASSPHRASE_LIMITS.MAX_SEPARATOR_LENGTH
  ) {
    return {
      ok: false,
      error: {
        code: "SEPARATOR_TOO_LONG",
        max: PASSPHRASE_LIMITS.MAX_SEPARATOR_LENGTH,
      },
    };
  }

  const trimmed = rollInput.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: { code: "DICE_INPUT_EMPTY" } };
  }

  const groups = trimmed.split(/[\s,\-_]+/).filter((g) => g.length > 0);
  if (groups.length === 0) {
    return { ok: false, error: { code: "DICE_INPUT_EMPTY" } };
  }

  if (groups.length > PASSPHRASE_LIMITS.MAX_DICE_ROLL_GROUPS) {
    return {
      ok: false,
      error: {
        code: "DICE_GROUPS_EXCEEDED",
        max: PASSPHRASE_LIMITS.MAX_DICE_ROLL_GROUPS,
      },
    };
  }

  let loaded;
  try {
    loaded = await loadEffWordlist(wordlistId);
  } catch {
    return { ok: false, error: { code: "WORDLIST_LOAD_FAILED" } };
  }

  if (runtimeOptions.signal?.aborted) {
    return { ok: false, error: { code: "ABORTED" } };
  }

  const { diceCount, version, wordCount } = loaded.meta;
  const baseWords: string[] = [];
  const diceRolls: string[] = [];
  const tokens: PassphraseDisplayToken[] = [];
  let phrase = "";

  const sep =
    format.separatorMode === "custom"
      ? format.customSeparator
      : STATIC_SEPARATOR_MAP[format.separatorMode];

  for (let i = 0; i < groups.length; i++) {
    const group = groups[i];
    const idx = diceRollToIndex(group, diceCount);
    if (idx === null || idx >= loaded.words.length) {
      return {
        ok: false,
        error: {
          code: "DICE_GROUP_INVALID",
          groupIndex: i + 1,
          expectedDigits: diceCount,
        },
      };
    }

    const rawWord = loaded.words[idx];
    baseWords.push(rawWord);
    diceRolls.push(group);

    const formatted = applyCaseStyle(rawWord, i, format.caseStyle);
    tokens.push({ kind: "word", text: formatted });
    phrase += formatted;

    if (i < groups.length - 1 && sep.length > 0) {
      tokens.push({ kind: "separator", text: sep });
      phrase += sep;
    }
  }

  const strength = evaluatePassphraseStrength({
    wordCount: groups.length,
    wordlistSize: wordCount,
    noDuplicateWords: false,
    caseStyle: format.caseStyle,
    separatorMode: format.separatorMode,
    appendNumber: false,
    extraDigits: 0,
    numberPosition: "end",
    appendSymbol: false,
    extraSymbols: 0,
    symbolPosition: "end",
  });

  const warnings: string[] = [];
  if (strength.lowEntropyWarning) {
    warnings.push("LOW_ENTROPY");
  }

  return {
    ok: true,
    item: {
      phrase,
      tokens,
      baseWords,
      diceRolls,
    },
    wordlistId,
    wordlistVersion: version,
    wordlistSize: wordCount,
    diceCount,
    strength,
    warnings,
  };
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Format passphrases into plain (LF, no trailing newline), JSON array, or RFC 4180 CSV.
 */
export function formatBatchOutput(
  phrases: readonly string[],
  format: BatchOutputFormat,
): string {
  if (phrases.length === 0) return "";
  if (format === "json") {
    return JSON.stringify(phrases, null, 2);
  }
  if (format === "csv") {
    return ["passphrase", ...phrases.map(escapeCsvCell)].join("\n");
  }
  return phrases.join("\n");
}

/**
 * Build in-memory download metadata (UTF-8, LF line endings, zero BOM).
 */
export function buildExportFileMeta(
  phrases: readonly string[],
  format: BatchOutputFormat,
): ExportFileMeta {
  const content = formatBatchOutput(phrases, format);
  if (format === "json") {
    return {
      content,
      mimeType: "application/json;charset=utf-8",
      filename: "passphrases.json",
      extension: ".json",
    };
  }
  if (format === "csv") {
    return {
      content,
      mimeType: "text/csv;charset=utf-8",
      filename: "passphrases.csv",
      extension: ".csv",
    };
  }
  return {
    content,
    mimeType: "text/plain;charset=utf-8",
    filename: "passphrases.txt",
    extension: ".txt",
  };
}
