/**
 * @file Pure TypeScript CSPRNG Random String, Pattern Mask & Secret Byte Token
 * generation engine for T-44 (FEAT-T-44).
 *
 * Security & privacy invariants:
 * - Exclusively uses shared Web Crypto CSPRNG primitives (`src/utils/crypto/csprng.ts`).
 * - Strictly zero non-cryptographic PRNG fallback, zero dynamic code execution,
 *   zero network requests, zero browser storage writes, zero console logging,
 *   and zero sensitive plaintext echoed in error payloads.
 */

import {
  CsprngRuntimeError,
  CsprngUnavailableError,
  checkCsprngCapability,
  csprngRandomBytes,
  csprngRandomInt,
  csprngSampleUniqueIndices,
  type RandomCryptoProvider,
} from "../crypto/csprng.ts";
import {
  evaluateBytesEntropy,
  evaluateCharsetEntropy,
  evaluatePatternEntropy,
  resolveCharsetAlphabet,
} from "./entropy.ts";
import { hasUnpairedSurrogate, parsePattern } from "./pattern.ts";
import {
  BATCH_OUTPUT_FORMATS,
  BYTE_ENCODINGS,
  CHARSET_PRESET_IDS,
  RANDOM_STRING_LIMITS,
  RANDOM_STRING_MODES,
  type BatchOutputFormat,
  type ByteEncoding,
  type ExportFileMeta,
  type GenerateRandomStringsOutcome,
  type ParsedPattern,
  type RandomStringError,
  type RandomStringRequest,
  type RandomStringWarning,
} from "./types.ts";

const HEX_LOWER = "0123456789abcdef";
const HEX_UPPER = "0123456789ABCDEF";
const BASE64_STD =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const BASE64_URL =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

function nowMs(): number {
  if (
    typeof performance !== "undefined" &&
    typeof performance.now === "function"
  ) {
    return performance.now();
  }
  return Date.now();
}

export function encodeBytes(bytes: Uint8Array, encoding: ByteEncoding): string {
  if (encoding === "hex" || encoding === "HEX") {
    const alphabet = encoding === "hex" ? HEX_LOWER : HEX_UPPER;
    const parts: string[] = new Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i];
      parts[i] = alphabet[(b >>> 4) & 0x0f] + alphabet[b & 0x0f];
    }
    return parts.join("");
  }

  const alphabet = encoding === "base64url" ? BASE64_URL : BASE64_STD;
  const usePadding = encoding === "base64";
  const out: string[] = [];

  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < bytes.length;
    const has2 = i + 2 < bytes.length;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;

    const triple = (b0 << 16) | (b1 << 8) | b2;
    out.push(alphabet[(triple >>> 18) & 0x3f]);
    out.push(alphabet[(triple >>> 12) & 0x3f]);

    if (has1) {
      out.push(alphabet[(triple >>> 6) & 0x3f]);
    } else if (usePadding) {
      out.push("=");
    }

    if (has2) {
      out.push(alphabet[triple & 0x3f]);
    } else if (usePadding) {
      out.push("=");
    }
  }

  return out.join("");
}

function applyGrouping(
  chars: readonly string[],
  groupSize: number,
  groupSeparator: string,
): string {
  if (groupSize <= 0 || groupSeparator.length === 0 || chars.length <= groupSize) {
    return chars.join("");
  }
  const segments: string[] = [];
  for (let i = 0; i < chars.length; i += groupSize) {
    segments.push(chars.slice(i, i + groupSize).join(""));
  }
  return segments.join(groupSeparator);
}

interface ValidatedCharsetPlan {
  kind: "charset";
  alphabet: string[];
  removedDuplicateCount: number;
  length: number;
  noDuplicateChars: boolean;
  prefix: string;
  suffix: string;
  groupSize: number;
  groupSeparator: string;
  entropy: ReturnType<typeof evaluateCharsetEntropy>;
}

interface ValidatedPatternPlan {
  kind: "pattern";
  parsed: ParsedPattern;
  entropy: ReturnType<typeof evaluatePatternEntropy>;
}

interface ValidatedBytesPlan {
  kind: "bytes";
  byteLength: number;
  encoding: ByteEncoding;
  prefix: string;
  entropy: ReturnType<typeof evaluateBytesEntropy>;
}

type ValidatedPlan =
  | ValidatedCharsetPlan
  | ValidatedPatternPlan
  | ValidatedBytesPlan;

function validateRequest(
  request: RandomStringRequest,
  provider?: RandomCryptoProvider | null,
): { ok: true; plan: ValidatedPlan } | { ok: false; error: RandomStringError } {
  // 1. Fail-closed CSPRNG capability check
  const cap = checkCsprngCapability(provider);
  if (!cap.available) {
    return { ok: false, error: { code: "CRYPTO_UNAVAILABLE" } };
  }

  // 2. Mode whitelist
  if (!RANDOM_STRING_MODES.includes(request.mode)) {
    return { ok: false, error: { code: "INVALID_MODE" } };
  }

  // 3. Batch count validation (A-013)
  if (!Number.isInteger(request.count)) {
    return { ok: false, error: { code: "INVALID_BATCH_COUNT" } };
  }
  if (
    request.count < RANDOM_STRING_LIMITS.MIN_BATCH_COUNT ||
    request.count > RANDOM_STRING_LIMITS.MAX_BATCH_COUNT
  ) {
    return {
      ok: false,
      error: {
        code: "BATCH_COUNT_OUT_OF_RANGE",
        meta: {
          min: RANDOM_STRING_LIMITS.MIN_BATCH_COUNT,
          max: RANDOM_STRING_LIMITS.MAX_BATCH_COUNT,
        },
      },
    };
  }

  // 4. Mode-specific validation
  if (request.mode === "charset") {
    const cfg = request.charset;
    if (!CHARSET_PRESET_IDS.includes(cfg.preset)) {
      return { ok: false, error: { code: "INVALID_CHARSET_PRESET" } };
    }
    if (!Number.isInteger(cfg.length)) {
      return { ok: false, error: { code: "INVALID_LENGTH" } };
    }
    if (
      cfg.length < RANDOM_STRING_LIMITS.MIN_STRING_LENGTH ||
      cfg.length > RANDOM_STRING_LIMITS.MAX_STRING_LENGTH
    ) {
      return {
        ok: false,
        error: {
          code: "LENGTH_OUT_OF_RANGE",
          meta: {
            min: RANDOM_STRING_LIMITS.MIN_STRING_LENGTH,
            max: RANDOM_STRING_LIMITS.MAX_STRING_LENGTH,
          },
        },
      };
    }

    if (cfg.preset === "custom") {
      if (hasUnpairedSurrogate(cfg.customAlphabet)) {
        return {
          ok: false,
          error: { code: "UNPAIRED_SURROGATE", meta: { field: "customAlphabet" } },
        };
      }
      const rawLen = Array.from(cfg.customAlphabet).length;
      if (rawLen > RANDOM_STRING_LIMITS.MAX_CUSTOM_ALPHABET_CHARS) {
        return {
          ok: false,
          error: {
            code: "ALPHABET_TOO_LONG",
            meta: {
              max: RANDOM_STRING_LIMITS.MAX_CUSTOM_ALPHABET_CHARS,
              actual: rawLen,
            },
          },
        };
      }
    }

    if (hasUnpairedSurrogate(cfg.excludeChars)) {
      return {
        ok: false,
        error: { code: "UNPAIRED_SURROGATE", meta: { field: "excludeChars" } },
      };
    }
    const excludeLen = Array.from(cfg.excludeChars).length;
    if (excludeLen > RANDOM_STRING_LIMITS.MAX_EXCLUDE_CHARS) {
      return {
        ok: false,
        error: {
          code: "EXCLUDE_TOO_LONG",
          meta: {
            max: RANDOM_STRING_LIMITS.MAX_EXCLUDE_CHARS,
            actual: excludeLen,
          },
        },
      };
    }

    if (hasUnpairedSurrogate(cfg.prefix)) {
      return {
        ok: false,
        error: { code: "UNPAIRED_SURROGATE", meta: { field: "prefix" } },
      };
    }
    if (hasUnpairedSurrogate(cfg.suffix)) {
      return {
        ok: false,
        error: { code: "UNPAIRED_SURROGATE", meta: { field: "suffix" } },
      };
    }
    if (hasUnpairedSurrogate(cfg.groupSeparator)) {
      return {
        ok: false,
        error: { code: "UNPAIRED_SURROGATE", meta: { field: "groupSeparator" } },
      };
    }

    if (Array.from(cfg.prefix).length > RANDOM_STRING_LIMITS.MAX_AFFIX_LENGTH) {
      return {
        ok: false,
        error: {
          code: "AFFIX_TOO_LONG",
          meta: { max: RANDOM_STRING_LIMITS.MAX_AFFIX_LENGTH, field: "prefix" },
        },
      };
    }
    if (Array.from(cfg.suffix).length > RANDOM_STRING_LIMITS.MAX_AFFIX_LENGTH) {
      return {
        ok: false,
        error: {
          code: "AFFIX_TOO_LONG",
          meta: { max: RANDOM_STRING_LIMITS.MAX_AFFIX_LENGTH, field: "suffix" },
        },
      };
    }
    if (
      !Number.isInteger(cfg.groupSize) ||
      cfg.groupSize < RANDOM_STRING_LIMITS.MIN_GROUP_SIZE ||
      cfg.groupSize > RANDOM_STRING_LIMITS.MAX_GROUP_SIZE
    ) {
      return {
        ok: false,
        error: {
          code: "INVALID_GROUP_SIZE",
          meta: {
            min: RANDOM_STRING_LIMITS.MIN_GROUP_SIZE,
            max: RANDOM_STRING_LIMITS.MAX_GROUP_SIZE,
          },
        },
      };
    }
    if (
      Array.from(cfg.groupSeparator).length >
      RANDOM_STRING_LIMITS.MAX_GROUP_SEPARATOR_LENGTH
    ) {
      return {
        ok: false,
        error: {
          code: "GROUP_SEPARATOR_TOO_LONG",
          meta: { max: RANDOM_STRING_LIMITS.MAX_GROUP_SEPARATOR_LENGTH },
        },
      };
    }

    const resolved = resolveCharsetAlphabet(
      cfg.preset,
      cfg.customAlphabet,
      cfg.excludeChars,
    );
    if (resolved.chars.length < 2) {
      return {
        ok: false,
        error: {
          code: "ALPHABET_TOO_SMALL",
          meta: { actual: resolved.chars.length, min: 2 },
        },
      };
    }
    if (cfg.noDuplicateChars && cfg.length > resolved.chars.length) {
      return {
        ok: false,
        error: {
          code: "UNIQUE_LENGTH_EXCEEDS_ALPHABET",
          meta: { length: cfg.length, alphabetSize: resolved.chars.length },
        },
      };
    }

    const entropy = evaluateCharsetEntropy(
      resolved.chars.length,
      cfg.length,
      cfg.noDuplicateChars,
    );

    if (
      request.uniqueBatch &&
      entropy.combinationSpace !== null &&
      entropy.combinationSpace < BigInt(request.count)
    ) {
      return {
        ok: false,
        error: {
          code: "INSUFFICIENT_COMBINATION_SPACE",
          meta: {
            requested: request.count,
            available: entropy.combinationSpace.toString(),
          },
        },
      };
    }

    return {
      ok: true,
      plan: {
        kind: "charset",
        alphabet: resolved.chars,
        removedDuplicateCount: resolved.removedDuplicateCount,
        length: cfg.length,
        noDuplicateChars: cfg.noDuplicateChars,
        prefix: cfg.prefix,
        suffix: cfg.suffix,
        groupSize: cfg.groupSize,
        groupSeparator: cfg.groupSeparator,
        entropy,
      },
    };
  }

  if (request.mode === "pattern") {
    const parsedResult = parsePattern(request.pattern.pattern);
    if (!parsedResult.ok) {
      return parsedResult;
    }
    const entropy = evaluatePatternEntropy(parsedResult.parsed);
    if (
      request.uniqueBatch &&
      entropy.combinationSpace !== null &&
      entropy.combinationSpace < BigInt(request.count)
    ) {
      return {
        ok: false,
        error: {
          code: "INSUFFICIENT_COMBINATION_SPACE",
          meta: {
            requested: request.count,
            available: entropy.combinationSpace.toString(),
          },
        },
      };
    }
    return {
      ok: true,
      plan: {
        kind: "pattern",
        parsed: parsedResult.parsed,
        entropy,
      },
    };
  }

  // Bytes mode
  const cfg = request.bytes;
  if (!Number.isInteger(cfg.byteLength)) {
    return { ok: false, error: { code: "INVALID_BYTE_LENGTH" } };
  }
  if (
    cfg.byteLength < RANDOM_STRING_LIMITS.MIN_BYTE_LENGTH ||
    cfg.byteLength > RANDOM_STRING_LIMITS.MAX_BYTE_LENGTH
  ) {
    return {
      ok: false,
      error: {
        code: "BYTE_LENGTH_OUT_OF_RANGE",
        meta: {
          min: RANDOM_STRING_LIMITS.MIN_BYTE_LENGTH,
          max: RANDOM_STRING_LIMITS.MAX_BYTE_LENGTH,
        },
      },
    };
  }
  if (!BYTE_ENCODINGS.includes(cfg.encoding)) {
    return { ok: false, error: { code: "INVALID_BYTE_ENCODING" } };
  }
  if (hasUnpairedSurrogate(cfg.prefix)) {
    return {
      ok: false,
      error: { code: "UNPAIRED_SURROGATE", meta: { field: "prefix" } },
    };
  }
  if (Array.from(cfg.prefix).length > RANDOM_STRING_LIMITS.MAX_AFFIX_LENGTH) {
    return {
      ok: false,
      error: {
        code: "AFFIX_TOO_LONG",
        meta: { max: RANDOM_STRING_LIMITS.MAX_AFFIX_LENGTH, field: "prefix" },
      },
    };
  }

  const entropy = evaluateBytesEntropy(cfg.byteLength);
  if (
    request.uniqueBatch &&
    entropy.combinationSpace !== null &&
    entropy.combinationSpace < BigInt(request.count)
  ) {
    return {
      ok: false,
      error: {
        code: "INSUFFICIENT_COMBINATION_SPACE",
        meta: {
          requested: request.count,
          available: entropy.combinationSpace.toString(),
        },
      },
    };
  }

  return {
    ok: true,
    plan: {
      kind: "bytes",
      byteLength: cfg.byteLength,
      encoding: cfg.encoding,
      prefix: cfg.prefix,
      entropy,
    },
  };
}

function generateSingleItem(
  plan: ValidatedPlan,
  provider?: RandomCryptoProvider | null,
): string {
  if (plan.kind === "charset") {
    let sampled: string[];
    if (plan.noDuplicateChars) {
      const indices = csprngSampleUniqueIndices(
        plan.alphabet.length,
        plan.length,
        provider,
      );
      sampled = indices.map((idx) => plan.alphabet[idx]);
    } else {
      sampled = new Array<string>(plan.length);
      const poolLen = plan.alphabet.length;
      for (let i = 0; i < plan.length; i++) {
        sampled[i] = plan.alphabet[csprngRandomInt(poolLen, provider)];
      }
    }
    const core = applyGrouping(sampled, plan.groupSize, plan.groupSeparator);
    return `${plan.prefix}${core}${plan.suffix}`;
  }

  if (plan.kind === "pattern") {
    const out = new Array<string>(plan.parsed.tokens.length);
    for (let i = 0; i < plan.parsed.tokens.length; i++) {
      const tok = plan.parsed.tokens[i];
      if (tok.kind === "placeholder" && tok.pool) {
        out[i] = tok.pool[csprngRandomInt(tok.pool.length, provider)];
      } else {
        out[i] = tok.value;
      }
    }
    return out.join("");
  }

  const rawBytes = csprngRandomBytes(plan.byteLength, provider);
  const encoded = encodeBytes(rawBytes, plan.encoding);
  return `${plan.prefix}${encoded}`;
}

function buildWarnings(plan: ValidatedPlan): RandomStringWarning[] {
  const warnings: RandomStringWarning[] = [];
  if (plan.kind === "charset" && plan.removedDuplicateCount > 0) {
    warnings.push({
      code: "CUSTOM_ALPHABET_DEDUPLICATED",
      meta: { count: plan.removedDuplicateCount },
    });
  }
  if (plan.entropy.entropyBits < 64) {
    warnings.push({
      code: "LOW_ENTROPY",
      meta: { bits: plan.entropy.entropyBits },
    });
  }
  return warnings;
}

export interface GenerateRuntimeOptions {
  provider?: RandomCryptoProvider | null;
  signal?: AbortSignal;
}

/**
 * Synchronously generate a batch of cryptographically secure random strings.
 * Atomic: returns either the complete requested batch or an error (never partial pseudo-success).
 */
export function generateRandomStrings(
  request: RandomStringRequest,
  runtime?: GenerateRuntimeOptions,
): GenerateRandomStringsOutcome {
  const started = nowMs();
  if (runtime?.signal?.aborted) {
    return { ok: false, error: { code: "ABORTED" } };
  }

  const validated = validateRequest(request, runtime?.provider);
  if (!validated.ok) {
    return validated;
  }

  const { plan } = validated;
  const values: string[] = [];
  const seen = request.uniqueBatch ? new Set<string>() : null;

  try {
    for (let i = 0; i < request.count; i++) {
      if (runtime?.signal?.aborted) {
        return { ok: false, error: { code: "ABORTED" } };
      }

      if (!seen) {
        values.push(generateSingleItem(plan, runtime?.provider));
        continue;
      }

      let accepted: string | null = null;
      for (
        let attempt = 0;
        attempt <= RANDOM_STRING_LIMITS.MAX_UNIQUE_RETRIES_PER_ITEM;
        attempt++
      ) {
        const candidate = generateSingleItem(plan, runtime?.provider);
        if (!seen.has(candidate)) {
          seen.add(candidate);
          accepted = candidate;
          break;
        }
      }

      if (accepted === null) {
        return {
          ok: false,
          error: {
            code: "UNIQUE_RETRY_EXHAUSTED",
            meta: {
              maxRetries: RANDOM_STRING_LIMITS.MAX_UNIQUE_RETRIES_PER_ITEM,
              requested: request.count,
            },
          },
        };
      }
      values.push(accepted);
    }
  } catch (err) {
    if (err instanceof CsprngUnavailableError) {
      return { ok: false, error: { code: "CRYPTO_UNAVAILABLE" } };
    }
    if (err instanceof CsprngRuntimeError) {
      return { ok: false, error: { code: "CSPRNG_FAILED" } };
    }
    return { ok: false, error: { code: "CSPRNG_FAILED" } };
  }

  const firstLen = values.length > 0 ? Array.from(values[0]).length : 0;
  return {
    ok: true,
    mode: request.mode,
    values,
    entropy: plan.entropy,
    warnings: buildWarnings(plan),
    removedDuplicateCount:
      plan.kind === "charset" ? plan.removedDuplicateCount : 0,
    itemCodePointLength: firstLen,
    durationMs: Math.max(0, Math.round((nowMs() - started) * 10) / 10),
  };
}

/**
 * Chunked asynchronous generator that yields to the macrotask queue for large batches
 * while supporting AbortSignal cancellation to prevent race conditions and UI jank.
 */
export async function generateRandomStringsAsync(
  request: RandomStringRequest,
  runtime?: GenerateRuntimeOptions,
): Promise<GenerateRandomStringsOutcome> {
  const started = nowMs();
  if (runtime?.signal?.aborted) {
    return { ok: false, error: { code: "ABORTED" } };
  }

  const validated = validateRequest(request, runtime?.provider);
  if (!validated.ok) {
    return validated;
  }

  const { plan } = validated;
  const values: string[] = [];
  const seen = request.uniqueBatch ? new Set<string>() : null;
  const CHUNK_SIZE = 200;

  try {
    for (let i = 0; i < request.count; i++) {
      if (i > 0 && i % CHUNK_SIZE === 0) {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 0);
        });
      }
      if (runtime?.signal?.aborted) {
        return { ok: false, error: { code: "ABORTED" } };
      }

      if (!seen) {
        values.push(generateSingleItem(plan, runtime?.provider));
        continue;
      }

      let accepted: string | null = null;
      for (
        let attempt = 0;
        attempt <= RANDOM_STRING_LIMITS.MAX_UNIQUE_RETRIES_PER_ITEM;
        attempt++
      ) {
        const candidate = generateSingleItem(plan, runtime?.provider);
        if (!seen.has(candidate)) {
          seen.add(candidate);
          accepted = candidate;
          break;
        }
      }

      if (accepted === null) {
        return {
          ok: false,
          error: {
            code: "UNIQUE_RETRY_EXHAUSTED",
            meta: {
              maxRetries: RANDOM_STRING_LIMITS.MAX_UNIQUE_RETRIES_PER_ITEM,
              requested: request.count,
            },
          },
        };
      }
      values.push(accepted);
    }
  } catch (err) {
    if (err instanceof CsprngUnavailableError) {
      return { ok: false, error: { code: "CRYPTO_UNAVAILABLE" } };
    }
    if (err instanceof CsprngRuntimeError) {
      return { ok: false, error: { code: "CSPRNG_FAILED" } };
    }
    return { ok: false, error: { code: "CSPRNG_FAILED" } };
  }

  const firstLen = values.length > 0 ? Array.from(values[0]).length : 0;
  return {
    ok: true,
    mode: request.mode,
    values,
    entropy: plan.entropy,
    warnings: buildWarnings(plan),
    removedDuplicateCount:
      plan.kind === "charset" ? plan.removedDuplicateCount : 0,
    itemCodePointLength: firstLen,
    durationMs: Math.max(0, Math.round((nowMs() - started) * 10) / 10),
  };
}

/**
 * RFC 4180 compliant single-field CSV escaping.
 */
function escapeCsvField(value: string): string {
  if (
    value.includes('"') ||
    value.includes(",") ||
    value.includes("\n") ||
    value.includes("\r")
  ) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Serialize generated values into the chosen batch format with LF line endings
 * and strictly zero UTF-8 BOM.
 */
export function formatBatchOutput(
  values: readonly string[],
  format: BatchOutputFormat,
): string {
  if (!BATCH_OUTPUT_FORMATS.includes(format)) {
    return values.join("\n");
  }
  switch (format) {
    case "plain":
      return values.join("\n");
    case "json":
      return JSON.stringify(values, null, 2);
    case "csv":
      return ["value", ...values.map(escapeCsvField)].join("\n");
    case "quoted-comma":
      return values.map((v) => JSON.stringify(v)).join(", ");
  }
}

/**
 * Build in-memory export file metadata (LF only, no BOM).
 */
export function buildExportFileMeta(
  values: readonly string[],
  format: BatchOutputFormat,
): ExportFileMeta {
  const content = formatBatchOutput(values, format);
  switch (format) {
    case "json":
      return {
        content,
        mimeType: "application/json;charset=utf-8",
        extension: ".json",
        filename: "random-strings.json",
      };
    case "csv":
      return {
        content,
        mimeType: "text/csv;charset=utf-8",
        extension: ".csv",
        filename: "random-strings.csv",
      };
    case "quoted-comma":
    case "plain":
      return {
        content,
        mimeType: "text/plain;charset=utf-8",
        extension: ".txt",
        filename: "random-strings.txt",
      };
  }
}
