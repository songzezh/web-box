/**
 * @file Pure TypeScript local ID generation, formatting, and inspection engine for T-08 (FEAT-T-08).
 *
 * Implements:
 * - UUID v4 (RFC 9562 / RFC 4122, `crypto.randomUUID` primary or `getRandomValues` 16-byte)
 * - UUID v7 (RFC 9562 time-ordered, 48-bit Unix ms timestamp + optional same-ms monotonic increment)
 * - ULID (26-char Crockford Base32, 48-bit Unix ms timestamp + 80-bit CSPRNG + optional monotonic increment)
 * - NanoID (Bitmask Rejection Sampling, zero modulo bias)
 * - Custom Random ID (presets + custom alphabet + prefix/suffix, Bitmask Rejection Sampling)
 * - Lightweight UUID / ULID validator & timestamp decoder (`inspectId`)
 *
 * Zero external dependencies, zero network calls, zero persistence, zero console logging.
 */

import {
  checkCsprngCapability,
  getSecureRandomBytes,
  sampleUnbiasedString,
} from "./crypto.ts";
import {
  CUSTOM_ALPHABET_PRESETS,
  ID_GENERATOR_LIMITS,
  ID_TYPES,
  NANOID_DEFAULT_ALPHABET,
  ULID_CROCKFORD_ALPHABET,
  type BatchOutputFormat,
  type CryptoProvider,
  type CustomAlphabetPreset,
  type ExportFileMeta,
  type GenerateIdsOptions,
  type GenerateIdsOutcome,
  type GenerateIdsRequest,
  type IdGeneratorError,
  type IdType,
  type InspectIdResult,
  type UuidCase,
  type UuidVariantLabel,
  type UuidWrapper,
} from "./types.ts";

// Precomputed 2-digit lowercase hex table for fast byte-to-hex formatting.
const HEX_TABLE: readonly string[] = Array.from({ length: 256 }, (_, i) =>
  i.toString(16).padStart(2, "0"),
);

// Reverse lookup map for Crockford Base32 decoding (ULID inspect).
const CROCKFORD_DECODE_MAP: ReadonlyMap<string, number> = new Map(
  Array.from(ULID_CROCKFORD_ALPHABET).map((ch, idx) => [ch, idx]),
);

const MAX_48BIT_TIMESTAMP = 0xffff_ffff_ffff; // 2^48 - 1 = 281474976710655

/** Detect unpaired UTF-16 surrogates in user-supplied strings. */
function hasUnpairedSurrogate(str: string): boolean {
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      if (i + 1 >= str.length) return true;
      const next = str.charCodeAt(i + 1);
      if (next < 0xdc00 || next > 0xdfff) return true;
      i++;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return true;
    }
  }
  return false;
}

/** Parse a strict integer from number or string (rejects decimals, whitespace-only, NaN, Infinity, etc.). */
function parseStrictInteger(value: number | string | undefined): number | null {
  if (typeof value === "number") {
    if (!Number.isFinite(value) || !Number.isInteger(value)) return null;
    return value;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!/^[+-]?\d+$/.test(trimmed)) return null;
    const parsed = Number(trimmed);
    if (!Number.isSafeInteger(parsed)) return null;
    return parsed;
  }
  return null;
}

export interface ValidatedGenerateRequest {
  type: IdType;
  count: number;
  uuidCase: UuidCase;
  uuidHyphens: boolean;
  uuidWrapper: UuidWrapper;
  monotonic: boolean;
  length: number;
  alphabetChars: string[];
  prefix: string;
  suffix: string;
}

/**
 * Validate raw generation request against A-013 limits and A-016 whitelists.
 * Never embeds raw user input into error objects.
 */
export function validateGenerateRequest(
  req: GenerateIdsRequest,
):
  | { ok: true; value: ValidatedGenerateRequest }
  | { ok: false; error: IdGeneratorError } {
  if (!ID_TYPES.includes(req.type)) {
    return {
      ok: false,
      error: { code: "INVALID_TYPE", field: "type" },
    };
  }

  const parsedCount = parseStrictInteger(req.count);
  if (parsedCount === null || parsedCount < ID_GENERATOR_LIMITS.MIN_BATCH_COUNT) {
    return {
      ok: false,
      error: {
        code: "INVALID_COUNT",
        field: "count",
        min: ID_GENERATOR_LIMITS.MIN_BATCH_COUNT,
        max: ID_GENERATOR_LIMITS.MAX_BATCH_COUNT,
      },
    };
  }
  if (parsedCount > ID_GENERATOR_LIMITS.MAX_BATCH_COUNT) {
    return {
      ok: false,
      error: {
        code: "COUNT_EXCEEDED",
        field: "count",
        min: ID_GENERATOR_LIMITS.MIN_BATCH_COUNT,
        max: ID_GENERATOR_LIMITS.MAX_BATCH_COUNT,
      },
    };
  }

  const uuidCase: UuidCase = req.uuidCase === "upper" ? "upper" : "lower";
  const uuidHyphens = req.uuidHyphens !== false;
  const uuidWrapper: UuidWrapper =
    req.uuidWrapper === "urn" || req.uuidWrapper === "braces"
      ? req.uuidWrapper
      : "none";
  const monotonic = req.monotonic !== false;

  let length: number =
    req.type === "nanoid"
      ? ID_GENERATOR_LIMITS.DEFAULT_NANOID_LENGTH
      : ID_GENERATOR_LIMITS.DEFAULT_CUSTOM_LENGTH;
  let alphabetChars: string[] = [];
  let prefix = "";
  let suffix = "";

  if (req.type === "nanoid" || req.type === "custom") {
    const rawLength =
      req.length !== undefined
        ? req.length
        : req.type === "nanoid"
          ? ID_GENERATOR_LIMITS.DEFAULT_NANOID_LENGTH
          : ID_GENERATOR_LIMITS.DEFAULT_CUSTOM_LENGTH;
    const parsedLength = parseStrictInteger(rawLength);
    if (parsedLength === null) {
      return {
        ok: false,
        error: {
          code: "INVALID_LENGTH",
          field: "length",
          min: ID_GENERATOR_LIMITS.MIN_ID_LENGTH,
          max: ID_GENERATOR_LIMITS.MAX_ID_LENGTH,
        },
      };
    }
    if (
      parsedLength < ID_GENERATOR_LIMITS.MIN_ID_LENGTH ||
      parsedLength > ID_GENERATOR_LIMITS.MAX_ID_LENGTH
    ) {
      return {
        ok: false,
        error: {
          code: "LENGTH_OUT_OF_RANGE",
          field: "length",
          min: ID_GENERATOR_LIMITS.MIN_ID_LENGTH,
          max: ID_GENERATOR_LIMITS.MAX_ID_LENGTH,
        },
      };
    }
    length = parsedLength;

    let rawAlphabet: string;
    if (req.type === "nanoid") {
      rawAlphabet =
        req.customAlphabet !== undefined
          ? req.customAlphabet
          : NANOID_DEFAULT_ALPHABET;
    } else {
      const preset: CustomAlphabetPreset = req.alphabetPreset ?? "alphanumeric";
      rawAlphabet =
        preset === "custom"
          ? (req.customAlphabet ?? "")
          : CUSTOM_ALPHABET_PRESETS[preset];
    }

    if (hasUnpairedSurrogate(rawAlphabet)) {
      return {
        ok: false,
        error: { code: "INVALID_SURROGATE", field: "alphabet" },
      };
    }

    const codePoints = Array.from(rawAlphabet);
    if (codePoints.length === 0) {
      return {
        ok: false,
        error: { code: "EMPTY_ALPHABET", field: "alphabet" },
      };
    }
    if (codePoints.length > ID_GENERATOR_LIMITS.MAX_CUSTOM_ALPHABET_LENGTH) {
      return {
        ok: false,
        error: {
          code: "ALPHABET_TOO_LONG",
          field: "alphabet",
          max: ID_GENERATOR_LIMITS.MAX_CUSTOM_ALPHABET_LENGTH,
        },
      };
    }

    const uniqueChars = Array.from(new Set(codePoints));
    if (uniqueChars.length < ID_GENERATOR_LIMITS.MIN_ALPHABET_UNIQUE_CHARS) {
      return {
        ok: false,
        error: {
          code: "ALPHABET_TOO_SMALL",
          field: "alphabet",
          min: ID_GENERATOR_LIMITS.MIN_ALPHABET_UNIQUE_CHARS,
        },
      };
    }
    alphabetChars = uniqueChars;

    if (req.type === "custom") {
      prefix = req.prefix ?? "";
      suffix = req.suffix ?? "";
      if (hasUnpairedSurrogate(prefix)) {
        return {
          ok: false,
          error: { code: "INVALID_SURROGATE", field: "prefix" },
        };
      }
      if (hasUnpairedSurrogate(suffix)) {
        return {
          ok: false,
          error: { code: "INVALID_SURROGATE", field: "suffix" },
        };
      }
      if (Array.from(prefix).length > ID_GENERATOR_LIMITS.MAX_AFFIX_LENGTH) {
        return {
          ok: false,
          error: {
            code: "AFFIX_TOO_LONG",
            field: "prefix",
            max: ID_GENERATOR_LIMITS.MAX_AFFIX_LENGTH,
          },
        };
      }
      if (Array.from(suffix).length > ID_GENERATOR_LIMITS.MAX_AFFIX_LENGTH) {
        return {
          ok: false,
          error: {
            code: "AFFIX_TOO_LONG",
            field: "suffix",
            max: ID_GENERATOR_LIMITS.MAX_AFFIX_LENGTH,
          },
        };
      }
    }
  }

  return {
    ok: true,
    value: {
      type: req.type,
      count: parsedCount,
      uuidCase,
      uuidHyphens,
      uuidWrapper,
      monotonic,
      length,
      alphabetChars,
      prefix,
      suffix,
    },
  };
}

/** Format 16 raw UUID bytes into standard lowercase hyphenated 36-char UUID. */
function bytesToUuidLowerHyphenated(b: Uint8Array): string {
  return (
    HEX_TABLE[b[0]] +
    HEX_TABLE[b[1]] +
    HEX_TABLE[b[2]] +
    HEX_TABLE[b[3]] +
    "-" +
    HEX_TABLE[b[4]] +
    HEX_TABLE[b[5]] +
    "-" +
    HEX_TABLE[b[6]] +
    HEX_TABLE[b[7]] +
    "-" +
    HEX_TABLE[b[8]] +
    HEX_TABLE[b[9]] +
    "-" +
    HEX_TABLE[b[10]] +
    HEX_TABLE[b[11]] +
    HEX_TABLE[b[12]] +
    HEX_TABLE[b[13]] +
    HEX_TABLE[b[14]] +
    HEX_TABLE[b[15]]
  );
}

/** Apply case, hyphen, and wrapper formatting to a canonical lowercase hyphenated UUID. */
export function formatUuid(
  canonicalLowerUuid: string,
  options: {
    uuidCase?: UuidCase;
    uuidHyphens?: boolean;
    uuidWrapper?: UuidWrapper;
  } = {},
): string {
  const hyphens = options.uuidHyphens !== false;
  const upper = options.uuidCase === "upper";
  const wrapper = options.uuidWrapper ?? "none";

  let formatted = hyphens
    ? canonicalLowerUuid
    : canonicalLowerUuid.replace(/-/g, "");
  if (upper) {
    formatted = formatted.toUpperCase();
  }
  if (wrapper === "urn") {
    return `urn:uuid:${formatted}`;
  }
  if (wrapper === "braces") {
    return `{${formatted}}`;
  }
  return formatted;
}

/**
 * Generate a single RFC 9562 / RFC 4122 UUID v4 using CSPRNG.
 * Uses `crypto.randomUUID()` when available, otherwise `crypto.getRandomValues(16)`.
 */
function generateSingleUuidV4(provider: CryptoProvider): {
  uuid: string;
  usedRandomUuid: boolean;
} {
  if (typeof provider.randomUUID === "function") {
    return {
      uuid: provider.randomUUID().toLowerCase(),
      usedRandomUuid: true,
    };
  }
  const bytes = getSecureRandomBytes(16, provider);
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant 10xx
  return {
    uuid: bytesToUuidLowerHyphenated(bytes),
    usedRandomUuid: false,
  };
}

/** Write a 48-bit non-negative integer big-endian into `bytes[0..5]`. */
function writeTimestamp48(bytes: Uint8Array, ms: number): void {
  const high = Math.floor(ms / 0x1_0000_0000);
  const low = ms >>> 0;
  bytes[0] = (high >>> 8) & 0xff;
  bytes[1] = high & 0xff;
  bytes[2] = (low >>> 24) & 0xff;
  bytes[3] = (low >>> 16) & 0xff;
  bytes[4] = (low >>> 8) & 0xff;
  bytes[5] = low & 0xff;
}

/**
 * Increment a UUID v7's 74-bit random payload (bytes 6..15 preserving version/variant bits)
 * by 1 in big-endian order. Returns true on overflow (wrap-around).
 */
function incrementUuidV7Random(bytes: Uint8Array): boolean {
  for (let i = 15; i >= 6; i--) {
    if (i === 8) {
      // Variant byte: top 2 bits fixed to 0b10 (0x80..0xbf)
      const val = (bytes[8] & 0x3f) + 1;
      if (val <= 0x3f) {
        bytes[8] = 0x80 | val;
        return false;
      }
      bytes[8] = 0x80;
    } else if (i === 6) {
      // Version byte: top 4 bits fixed to 0x7 (0x70..0x7f)
      const val = (bytes[6] & 0x0f) + 1;
      if (val <= 0x0f) {
        bytes[6] = 0x70 | val;
        return false;
      }
      bytes[6] = 0x70;
      return true;
    } else {
      const val = bytes[i] + 1;
      if (val <= 0xff) {
        bytes[i] = val;
        return false;
      }
      bytes[i] = 0;
    }
  }
  return true;
}

/** Encode a 48-bit timestamp as 10 Crockford Base32 characters. */
function encodeUlidTime(ms: number): string {
  let remaining = ms;
  const chars = new Array<string>(10);
  for (let i = 9; i >= 0; i--) {
    const mod = remaining % 32;
    chars[i] = ULID_CROCKFORD_ALPHABET[mod];
    remaining = Math.floor(remaining / 32);
  }
  return chars.join("");
}

/** Encode 10 random bytes (80 bits) as 16 Crockford Base32 characters. */
function encodeUlidRandom(randBytes: Uint8Array): string {
  // 80 bits = 16 groups of 5 bits; process in two 40-bit (5-byte) halves cleanly.
  const chars = new Array<string>(16);
  let outIdx = 0;
  for (let half = 0; half < 2; half++) {
    const o = half * 5;
    const b0 = randBytes[o];
    const b1 = randBytes[o + 1];
    const b2 = randBytes[o + 2];
    const b3 = randBytes[o + 3];
    const b4 = randBytes[o + 4];
    chars[outIdx++] = ULID_CROCKFORD_ALPHABET[(b0 >>> 3) & 0x1f];
    chars[outIdx++] =
      ULID_CROCKFORD_ALPHABET[((b0 & 0x07) << 2) | ((b1 >>> 6) & 0x03)];
    chars[outIdx++] = ULID_CROCKFORD_ALPHABET[(b1 >>> 1) & 0x1f];
    chars[outIdx++] =
      ULID_CROCKFORD_ALPHABET[((b1 & 0x01) << 4) | ((b2 >>> 4) & 0x0f)];
    chars[outIdx++] =
      ULID_CROCKFORD_ALPHABET[((b2 & 0x0f) << 1) | ((b3 >>> 7) & 0x01)];
    chars[outIdx++] = ULID_CROCKFORD_ALPHABET[(b3 >>> 2) & 0x1f];
    chars[outIdx++] =
      ULID_CROCKFORD_ALPHABET[((b3 & 0x03) << 3) | ((b4 >>> 5) & 0x07)];
    chars[outIdx++] = ULID_CROCKFORD_ALPHABET[b4 & 0x1f];
  }
  return chars.join("");
}

/** Increment an 80-bit big-endian byte array (length 10) by 1. Returns true on overflow. */
function incrementBytes80(bytes: Uint8Array): boolean {
  for (let i = 9; i >= 0; i--) {
    if (bytes[i] < 0xff) {
      bytes[i] += 1;
      return false;
    }
    bytes[i] = 0;
  }
  return true;
}

/**
 * Main batch ID generator entry point.
 * Atomic: if any step fails or is aborted mid-batch, partial results are discarded.
 */
export function generateIds(
  request: GenerateIdsRequest,
  options: GenerateIdsOptions = {},
): GenerateIdsOutcome {
  const start =
    typeof performance !== "undefined" && typeof performance.now === "function"
      ? performance.now()
      : Date.now();

  if (options.signal?.aborted) {
    return { ok: false, error: { code: "ABORTED" } };
  }

  const validated = validateGenerateRequest(request);
  if (!validated.ok) {
    return validated;
  }
  const cfg = validated.value;

  const capability = checkCsprngCapability(options.cryptoProvider);
  if (!capability.available || !capability.provider) {
    return {
      ok: false,
      error: { code: "CAPABILITY_UNAVAILABLE" },
    };
  }
  const provider = capability.provider;
  const nowFn = options.now ?? Date.now;

  const ids: string[] = [];
  let usedRandomUuid = false;

  try {
    if (cfg.type === "uuid-v4") {
      for (let i = 0; i < cfg.count; i++) {
        if (options.signal?.aborted) {
          return { ok: false, error: { code: "ABORTED" } };
        }
        const single = generateSingleUuidV4(provider);
        if (single.usedRandomUuid) usedRandomUuid = true;
        ids.push(
          formatUuid(single.uuid, {
            uuidCase: cfg.uuidCase,
            uuidHyphens: cfg.uuidHyphens,
            uuidWrapper: cfg.uuidWrapper,
          }),
        );
      }
    } else if (cfg.type === "uuid-v7") {
      let lastMs = -1;
      let stateBytes: Uint8Array | null = null;
      for (let i = 0; i < cfg.count; i++) {
        if (options.signal?.aborted) {
          return { ok: false, error: { code: "ABORTED" } };
        }
        const currentMs = Math.max(0, Math.min(MAX_48BIT_TIMESTAMP, Math.floor(nowFn())));
        if (cfg.monotonic && stateBytes !== null && currentMs <= lastMs) {
          const overflow = incrementUuidV7Random(stateBytes);
          if (overflow) {
            lastMs = Math.min(MAX_48BIT_TIMESTAMP, lastMs + 1);
            writeTimestamp48(stateBytes, lastMs);
          }
        } else {
          lastMs = currentMs;
          const bytes = getSecureRandomBytes(16, provider);
          writeTimestamp48(bytes, lastMs);
          bytes[6] = (bytes[6] & 0x0f) | 0x70; // version 7
          bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant 10xx
          stateBytes = bytes;
        }
        ids.push(
          formatUuid(bytesToUuidLowerHyphenated(stateBytes), {
            uuidCase: cfg.uuidCase,
            uuidHyphens: cfg.uuidHyphens,
            uuidWrapper: cfg.uuidWrapper,
          }),
        );
      }
    } else if (cfg.type === "ulid") {
      let lastMs = -1;
      let randBytes: Uint8Array | null = null;
      let cachedTimeStr = "";
      for (let i = 0; i < cfg.count; i++) {
        if (options.signal?.aborted) {
          return { ok: false, error: { code: "ABORTED" } };
        }
        const currentMs = Math.max(0, Math.min(MAX_48BIT_TIMESTAMP, Math.floor(nowFn())));
        if (cfg.monotonic && randBytes !== null && currentMs <= lastMs) {
          const overflow = incrementBytes80(randBytes);
          if (overflow) {
            lastMs = Math.min(MAX_48BIT_TIMESTAMP, lastMs + 1);
            cachedTimeStr = encodeUlidTime(lastMs);
          }
        } else {
          lastMs = currentMs;
          cachedTimeStr = encodeUlidTime(lastMs);
          randBytes = getSecureRandomBytes(10, provider);
        }
        ids.push(cachedTimeStr + encodeUlidRandom(randBytes));
      }
    } else if (cfg.type === "nanoid") {
      for (let i = 0; i < cfg.count; i++) {
        if (options.signal?.aborted) {
          return { ok: false, error: { code: "ABORTED" } };
        }
        ids.push(sampleUnbiasedString(cfg.alphabetChars, cfg.length, provider));
      }
    } else {
      // custom
      for (let i = 0; i < cfg.count; i++) {
        if (options.signal?.aborted) {
          return { ok: false, error: { code: "ABORTED" } };
        }
        const core = sampleUnbiasedString(
          cfg.alphabetChars,
          cfg.length,
          provider,
        );
        ids.push(`${cfg.prefix}${core}${cfg.suffix}`);
      }
    }
  } catch {
    // Discard partial batch results on CSPRNG runtime failure (SRS-05 atomic batch rule).
    return {
      ok: false,
      error: { code: "CSPRNG_FAILED" },
    };
  }

  const end =
    typeof performance !== "undefined" && typeof performance.now === "function"
      ? performance.now()
      : Date.now();

  return {
    ok: true,
    type: cfg.type,
    ids,
    count: ids.length,
    durationMs: Math.max(0, Math.round((end - start) * 100) / 100),
    usedRandomUuid,
    warnings: [],
  };
}

/** Escape a single CSV cell per RFC 4180. */
function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Format generated IDs according to the selected batch output format.
 * Plain Text uses LF (`\n`) without a trailing newline (per SRS-05).
 */
export function formatBatchOutput(
  ids: readonly string[],
  format: BatchOutputFormat,
): string {
  if (ids.length === 0) return "";
  switch (format) {
    case "plain":
      return ids.join("\n");
    case "json":
      return JSON.stringify(ids, null, 2);
    case "csv":
      return ["id", ...ids.map(escapeCsvCell)].join("\n");
    case "comma-single":
      return ids.map((id) => `'${id.replace(/'/g, "\\'")}'`).join(", ");
    case "comma-double":
      return ids.map((id) => JSON.stringify(id)).join(", ");
  }
}

/** Build export file payload, filename, and MIME type for local Blob download. */
export function buildExportFileMeta(
  ids: readonly string[],
  type: IdType,
  format: BatchOutputFormat,
): ExportFileMeta {
  const content = formatBatchOutput(ids, format);
  if (format === "json") {
    return {
      content,
      filename: `${type}-ids.json`,
      mimeType: "application/json;charset=utf-8",
      extension: ".json",
    };
  }
  if (format === "csv") {
    return {
      content,
      filename: `${type}-ids.csv`,
      mimeType: "text/csv;charset=utf-8",
      extension: ".csv",
    };
  }
  return {
    content,
    filename: `${type}-ids.txt`,
    mimeType: "text/plain;charset=utf-8",
    extension: ".txt",
  };
}

const UUID_HYPHENATED_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UUID_COMPACT_RE = /^[0-9a-f]{32}$/i;
const ULID_RE = /^[0-9A-HJKMNP-TV-Z]{26}$/i;

/**
 * Lightweight local validator and parser for UUID (v1–v8, Nil/Max, with v7 timestamp decoding)
 * and ULID (26-char Crockford Base32 with 48-bit timestamp decoding).
 */
export function inspectId(raw: string): InspectIdResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, kind: "unknown", reasonCode: "EMPTY" };
  }

  // 1. Check UUID (with optional urn:uuid: or {...} wrapper)
  let wrapper: UuidWrapper = "none";
  let core = trimmed;
  if (/^urn:uuid:/i.test(core)) {
    wrapper = "urn";
    core = core.slice(9);
  } else if (core.startsWith("{") && core.endsWith("}")) {
    wrapper = "braces";
    core = core.slice(1, -1);
  }

  const isHyphenated = UUID_HYPHENATED_RE.test(core);
  const isCompact = !isHyphenated && UUID_COMPACT_RE.test(core);

  if (isHyphenated || isCompact) {
    const hex = core.replace(/-/g, "").toLowerCase();
    const normalized = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;

    if (hex === "00000000000000000000000000000000") {
      return {
        valid: true,
        kind: "uuid",
        normalized,
        version: "Nil (0)",
        variant: "Nil",
        wrapper,
        hasHyphens: isHyphenated,
      };
    }
    if (hex === "ffffffffffffffffffffffffffffffff") {
      return {
        valid: true,
        kind: "uuid",
        normalized,
        version: "Max (F)",
        variant: "Max",
        wrapper,
        hasHyphens: isHyphenated,
      };
    }

    const versionNibble = parseInt(hex[12], 16);
    const variantNibble = parseInt(hex[16], 16);

    let variant: UuidVariantLabel;
    if ((variantNibble & 0x8) === 0) {
      variant = "NCS";
    } else if ((variantNibble & 0xc) === 0x8) {
      variant = "RFC 9562 / 4122";
    } else if ((variantNibble & 0xe) === 0xc) {
      variant = "Microsoft";
    } else {
      variant = "Future";
    }

    const version =
      versionNibble >= 1 && versionNibble <= 8
        ? `v${versionNibble}`
        : `Unknown (0x${hex[12]})`;

    const result: InspectIdResult = {
      valid: true,
      kind: "uuid",
      normalized,
      version,
      variant,
      wrapper,
      hasHyphens: isHyphenated,
    };

    if (versionNibble === 7 && variant === "RFC 9562 / 4122") {
      const tsMs = parseInt(hex.slice(0, 12), 16);
      result.timestampMs = tsMs;
      result.timestampIso = new Date(tsMs).toISOString();
    }

    return result;
  }

  // 2. Check ULID (only when no UUID wrapper was stripped)
  if (wrapper === "none" && ULID_RE.test(trimmed)) {
    const upper = trimmed.toUpperCase();
    const firstVal = CROCKFORD_DECODE_MAP.get(upper[0]) ?? 0;
    if (firstVal > 7) {
      return {
        valid: false,
        kind: "ulid",
        reasonCode: "ULID_TIMESTAMP_OVERFLOW",
      };
    }

    let tsMs = 0;
    for (let i = 0; i < 10; i++) {
      const v = CROCKFORD_DECODE_MAP.get(upper[i]) ?? 0;
      tsMs = tsMs * 32 + v;
    }

    return {
      valid: true,
      kind: "ulid",
      normalized: upper,
      version: "ULID (Crockford Base32)",
      timestampMs: tsMs,
      timestampIso: new Date(tsMs).toISOString(),
      randomPart: upper.slice(10),
    };
  }

  return {
    valid: false,
    kind: "unknown",
    reasonCode: "UNRECOGNIZED",
  };
}
