/**
 * @file Pure local RFC 4648 Base64 / Base64URL codec engine (FEAT-T-03).
 *
 * Security & correctness guarantees:
 * - Never calls native `btoa()` / `atob()` (which break on non-Latin1/UTF-8 text).
 * - Uses `TextEncoder` / `TextDecoder` (fatal: true) + chunked Uint8Array bit mapping
 *   to avoid call-stack overflow on large buffers.
 * - Rejects unpaired UTF-16 surrogates before encoding (no silent U+FFFD replacement).
 * - Strictly validates selected alphabet (standard vs URL-safe), length, padding position,
 *   and canonical zero unused trailing bits (RFC 4648 section 3.5).
 * - Recognizes Data URI (`data:<mime>;base64,<payload>`) and provides a safe binary
 *   fallback error when decoded bytes are not valid UTF-8.
 * - Never logs or embeds user input/output in error objects.
 */
import { extractDataUri, normalizeMimeType } from "./mime.ts";
import {
  BASE64_TOOL_LIMITS,
  type Base64BytesDecodeOutcome,
  type Base64Capabilities,
  type Base64DecodeOptions,
  type Base64EncodeOptions,
  type Base64FileEncodeOptions,
  type Base64TextDecodeOutcome,
  type Base64TextEncodeOutcome,
  type Base64Variant,
} from "./types.ts";

const STANDARD_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const URL_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

const ENCODE_CHUNK_BYTES = 24_576; // Multiple of 3 (24 KiB) to avoid call-stack limits & minimize GC churn

function buildDecodeTable(alphabet: string): Int16Array {
  const table = new Int16Array(128).fill(-1);
  for (let i = 0; i < alphabet.length; i += 1) {
    table[alphabet.charCodeAt(i)] = i;
  }
  return table;
}

const STANDARD_DECODE_TABLE = buildDecodeTable(STANDARD_ALPHABET);
const URL_DECODE_TABLE = buildDecodeTable(URL_ALPHABET);

/**
 * Inspect whether required local Web APIs are available in the current runtime.
 */
export function checkBase64Capabilities(
  env: {
    TextEncoder?: unknown;
    TextDecoder?: unknown;
    Uint8Array?: unknown;
  } = globalThis,
): Base64Capabilities {
  return {
    textEncoder: typeof env.TextEncoder === "function",
    textDecoder: typeof env.TextDecoder === "function",
    uint8Array: typeof env.Uint8Array === "function",
  };
}

export function areBase64CapabilitiesAvailable(
  caps: Base64Capabilities = checkBase64Capabilities(),
): boolean {
  return caps.textEncoder && caps.textDecoder && caps.uint8Array;
}

/**
 * Find the 1-based index of the first unpaired UTF-16 surrogate code unit, or -1 if valid.
 */
export function findUnpairedSurrogateIndex(text: string): number {
  for (let i = 0; i < text.length; i += 1) {
    const cu = text.charCodeAt(i);
    if (cu >= 0xd800 && cu <= 0xdbff) {
      if (i + 1 < text.length) {
        const next = text.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) {
          i += 1;
          continue;
        }
      }
      return i + 1;
    }
    if (cu >= 0xdc00 && cu <= 0xdfff) {
      return i + 1;
    }
  }
  return -1;
}

/**
 * Compute exact UTF-8 byte length of a JS string without allocating a full Uint8Array.
 */
export function measureUtf8Bytes(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i += 1) {
    const cu = text.charCodeAt(i);
    if (cu <= 0x7f) {
      bytes += 1;
    } else if (cu <= 0x7ff) {
      bytes += 2;
    } else if (cu >= 0xd800 && cu <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        i += 1;
      } else {
        bytes += 3;
      }
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

/**
 * Wrap a single-line Base64 string into LF-delimited lines of `lineLength` characters.
 */
export function wrapBase64Lines(
  encoded: string,
  lineLength: number = BASE64_TOOL_LIMITS.mimeLineLength,
): string {
  if (!encoded || lineLength <= 0 || encoded.length <= lineLength) {
    return encoded;
  }
  const lines: string[] = [];
  for (let i = 0; i < encoded.length; i += lineLength) {
    lines.push(encoded.slice(i, i + lineLength));
  }
  return lines.join("\n");
}

/**
 * Pure RFC 4648 chunked byte-to-Base64 encoder.
 */
export function encodeBytesToBase64(
  bytes: Uint8Array,
  variant: Base64Variant = "standard",
  omitPadding = false,
): string {
  const alphabet = variant === "url" ? URL_ALPHABET : STANDARD_ALPHABET;
  const totalLen = bytes.length;
  if (totalLen === 0) return "";

  const parts: string[] = [];
  for (let offset = 0; offset < totalLen; offset += ENCODE_CHUNK_BYTES) {
    const end = Math.min(offset + ENCODE_CHUNK_BYTES, totalLen);
    const chunkLen = end - offset;
    const fullTriples = Math.floor(chunkLen / 3);
    const remainder = chunkLen % 3;
    const outChars: string[] = new Array(
      fullTriples * 4 + (remainder > 0 ? (omitPadding ? remainder + 1 : 4) : 0),
    );
    let outIdx = 0;

    for (let i = 0; i < fullTriples; i += 1) {
      const base = offset + i * 3;
      const b0 = bytes[base];
      const b1 = bytes[base + 1];
      const b2 = bytes[base + 2];
      const triple = (b0 << 16) | (b1 << 8) | b2;
      outChars[outIdx++] = alphabet[(triple >>> 18) & 0x3f];
      outChars[outIdx++] = alphabet[(triple >>> 12) & 0x3f];
      outChars[outIdx++] = alphabet[(triple >>> 6) & 0x3f];
      outChars[outIdx++] = alphabet[triple & 0x3f];
    }

    if (remainder === 1) {
      const b0 = bytes[end - 1];
      outChars[outIdx++] = alphabet[(b0 >>> 2) & 0x3f];
      outChars[outIdx++] = alphabet[(b0 & 0x03) << 4];
      if (!omitPadding) {
        outChars[outIdx++] = "=";
        outChars[outIdx] = "=";
      }
    } else if (remainder === 2) {
      const b0 = bytes[end - 2];
      const b1 = bytes[end - 1];
      outChars[outIdx++] = alphabet[(b0 >>> 2) & 0x3f];
      outChars[outIdx++] = alphabet[((b0 & 0x03) << 4) | (b1 >>> 4)];
      outChars[outIdx++] = alphabet[(b1 & 0x0f) << 2];
      if (!omitPadding) {
        outChars[outIdx] = "=";
      }
    }

    parts.push(outChars.join(""));
  }

  return parts.join("");
}

/**
 * Strip common ASCII whitespace (` `, `\r`, `\n`, `\t`) while preserving 1-based original positions.
 */
function isAsciiWhitespace(code: number): boolean {
  return code === 0x20 || code === 0x09 || code === 0x0a || code === 0x0d;
}

/**
 * Encode UTF-8 text to RFC 4648 Standard or URL-Safe Base64.
 */
export function encodeTextToBase64(
  source: string,
  options: Base64EncodeOptions = {},
  capabilities: Base64Capabilities = checkBase64Capabilities(),
): Base64TextEncodeOutcome {
  if (!areBase64CapabilitiesAvailable(capabilities)) {
    return { ok: false, error: { code: "CAPABILITY_UNAVAILABLE" } };
  }

  const variant: Base64Variant = options.variant ?? "standard";
  if (variant !== "standard" && variant !== "url") {
    return { ok: false, error: { code: "INVALID_OPTIONS" } };
  }
  const omitPadding = options.omitPadding ?? false;
  const mimeLineWrap = options.mimeLineWrap ?? false;
  const maxBytes = options.maxBytes ?? BASE64_TOOL_LIMITS.maxTextBytes;

  if (source.length === 0) {
    return { ok: false, error: { code: "EMPTY_INPUT" } };
  }

  const inputBytes = measureUtf8Bytes(source);
  if (inputBytes > maxBytes) {
    return {
      ok: false,
      error: {
        code: "INPUT_TOO_LARGE",
        maxBytes,
        actualBytes: inputBytes,
      },
    };
  }

  const badSurrogatePos = findUnpairedSurrogateIndex(source);
  if (badSurrogatePos !== -1) {
    return {
      ok: false,
      error: {
        code: "INVALID_RAW_SURROGATE",
        position: badSurrogatePos,
      },
    };
  }

  try {
    const encoder = new TextEncoder();
    const bytes = encoder.encode(source);
    let encoded = encodeBytesToBase64(bytes, variant, omitPadding);
    if (mimeLineWrap) {
      encoded = wrapBase64Lines(encoded, BASE64_TOOL_LIMITS.mimeLineLength);
    }
    return {
      ok: true,
      direction: "encode",
      variant,
      omitPadding,
      mimeLineWrap,
      output: encoded,
      inputBytes: bytes.length,
      outputBytes: encoded.length,
    };
  } catch {
    return { ok: false, error: { code: "RESOURCE_EXHAUSTED" } };
  }
}

/**
 * Decode RFC 4648 Standard or URL-Safe Base64 (or Data URI) into raw bytes (`Uint8Array`).
 */
export function decodeBase64ToBytes(
  source: string,
  options: Base64DecodeOptions = {},
  capabilities: Base64Capabilities = checkBase64Capabilities(),
): Base64BytesDecodeOutcome {
  if (!areBase64CapabilitiesAvailable(capabilities)) {
    return { ok: false, error: { code: "CAPABILITY_UNAVAILABLE" } };
  }

  const variant: Base64Variant = options.variant ?? "standard";
  if (variant !== "standard" && variant !== "url") {
    return { ok: false, error: { code: "INVALID_OPTIONS" } };
  }
  const allowUnpadded = options.allowUnpadded ?? variant === "url";
  const maxBytes = options.maxBytes ?? BASE64_TOOL_LIMITS.maxTextBytes;

  if (source.length === 0) {
    return { ok: false, error: { code: "EMPTY_INPUT" } };
  }

  const inputBytes = measureUtf8Bytes(source);
  if (inputBytes > maxBytes) {
    return {
      ok: false,
      error: {
        code: "INPUT_TOO_LARGE",
        maxBytes,
        actualBytes: inputBytes,
      },
    };
  }

  const { payload, dataUri } = extractDataUri(source);
  const table = variant === "url" ? URL_DECODE_TABLE : STANDARD_DECODE_TABLE;
  const oppositeCharA = variant === "url" ? 0x2b /* + */ : 0x2d; /* - */
  const oppositeCharB = variant === "url" ? 0x2f /* / */ : 0x5f; /* _ */

  // Collect normalized sextets and track padding strictly.
  const values: number[] = [];
  let paddingCount = 0;
  let firstPaddingPos = -1;

  for (let i = 0; i < payload.length; i += 1) {
    const code = payload.charCodeAt(i);
    if (isAsciiWhitespace(code)) {
      continue;
    }

    const pos = (dataUri ? dataUri.payloadOffset : 0) + i + 1;

    if (code === 0x3d /* = */) {
      if (paddingCount === 0) {
        firstPaddingPos = pos;
      }
      paddingCount += 1;
      if (paddingCount > 2) {
        return {
          ok: false,
          error: { code: "INVALID_PADDING", position: pos },
        };
      }
      continue;
    }

    // Any non-padding character appearing after '=' is malformed padding.
    if (paddingCount > 0) {
      return {
        ok: false,
        error: { code: "INVALID_PADDING", position: firstPaddingPos },
      };
    }

    if (code === oppositeCharA || code === oppositeCharB) {
      return {
        ok: false,
        error: { code: "MIXED_ALPHABET", position: pos },
      };
    }

    if (code >= 128 || table[code] === -1) {
      return {
        ok: false,
        error: { code: "INVALID_CHARACTER", position: pos },
      };
    }

    values.push(table[code]);
  }

  const totalNormalizedLen = values.length + paddingCount;
  if (totalNormalizedLen === 0) {
    return { ok: false, error: { code: "EMPTY_INPUT" } };
  }

  if (values.length % 4 === 1) {
    return {
      ok: false,
      error: { code: "INVALID_LENGTH" },
    };
  }

  if (paddingCount > 0) {
    // When padding is present, total length MUST be a multiple of 4.
    if (totalNormalizedLen % 4 !== 0) {
      return {
        ok: false,
        error: { code: "INVALID_PADDING", position: firstPaddingPos },
      };
    }
  } else if (values.length % 4 !== 0 && !allowUnpadded) {
    return {
      ok: false,
      error: { code: "INVALID_PADDING" },
    };
  }

  // RFC 4648 section 3.5 canonical padding bit check (unused trailing bits must be 0).
  const rem = values.length % 4;
  if (rem === 2 && (values[values.length - 1] & 0x0f) !== 0) {
    return {
      ok: false,
      error: { code: "NON_CANONICAL_PADDING_BITS" },
    };
  }
  if (rem === 3 && (values[values.length - 1] & 0x03) !== 0) {
    return {
      ok: false,
      error: { code: "NON_CANONICAL_PADDING_BITS" },
    };
  }

  try {
    const fullGroups = Math.floor(values.length / 4);
    const outLen = fullGroups * 3 + (rem === 2 ? 1 : rem === 3 ? 2 : 0);
    const bytes = new Uint8Array(outLen);
    let outIdx = 0;

    for (let i = 0; i < fullGroups; i += 1) {
      const base = i * 4;
      const v0 = values[base];
      const v1 = values[base + 1];
      const v2 = values[base + 2];
      const v3 = values[base + 3];
      bytes[outIdx++] = (v0 << 2) | (v1 >>> 4);
      bytes[outIdx++] = ((v1 & 0x0f) << 4) | (v2 >>> 2);
      bytes[outIdx++] = ((v2 & 0x03) << 6) | v3;
    }

    if (rem === 2) {
      const v0 = values[values.length - 2];
      const v1 = values[values.length - 1];
      bytes[outIdx++] = (v0 << 2) | (v1 >>> 4);
    } else if (rem === 3) {
      const v0 = values[values.length - 3];
      const v1 = values[values.length - 2];
      const v2 = values[values.length - 1];
      bytes[outIdx++] = (v0 << 2) | (v1 >>> 4);
      bytes[outIdx++] = ((v1 & 0x0f) << 4) | (v2 >>> 2);
    }

    return {
      ok: true,
      variant,
      bytes,
      inputBytes,
      outputBytes: bytes.length,
      dataUri,
    };
  } catch {
    return { ok: false, error: { code: "RESOURCE_EXHAUSTED" } };
  }
}

/**
 * Decode Base64 (or Data URI) to strict UTF-8 text.
 * If decoded bytes are not valid UTF-8, returns `INVALID_UTF8_BINARY` carrying the raw
 * `binaryBytes` so the UI can offer direct binary file download instead of garbled text.
 */
export function decodeBase64ToText(
  source: string,
  options: Base64DecodeOptions = {},
  capabilities: Base64Capabilities = checkBase64Capabilities(),
): Base64TextDecodeOutcome {
  const bytesOutcome = decodeBase64ToBytes(source, options, capabilities);
  if (!bytesOutcome.ok) {
    return bytesOutcome;
  }

  const { bytes, variant, inputBytes, dataUri } = bytesOutcome;
  const hasLeadingBom =
    bytes.length >= 3 &&
    bytes[0] === 0xef &&
    bytes[1] === 0xbb &&
    bytes[2] === 0xbf;

  try {
    // `ignoreBOM: true` preserves leading UTF-8 BOM as U+FEFF per SRS-04/SDD-T03.
    const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
    const text = decoder.decode(bytes);
    return {
      ok: true,
      direction: "decode",
      variant,
      output: text,
      bytes,
      inputBytes,
      outputBytes: bytes.length,
      hasLeadingBom,
      dataUri,
    };
  } catch {
    return {
      ok: false,
      error: {
        code: "INVALID_UTF8_BINARY",
        binaryBytes: bytes,
        dataUri,
      },
    };
  }
}

/**
 * Encode raw local file bytes (`Uint8Array`) to pure Base64 or Data URI.
 */
export function encodeFileBytesToBase64(
  bytes: Uint8Array,
  options: Base64FileEncodeOptions = {},
  capabilities: Base64Capabilities = checkBase64Capabilities(),
): Base64TextEncodeOutcome {
  if (!areBase64CapabilitiesAvailable(capabilities)) {
    return { ok: false, error: { code: "CAPABILITY_UNAVAILABLE" } };
  }

  const variant: Base64Variant = options.variant ?? "standard";
  if (variant !== "standard" && variant !== "url") {
    return { ok: false, error: { code: "INVALID_OPTIONS" } };
  }
  const asDataUri = options.asDataUri ?? false;
  // Data URIs per RFC 2397 always use Standard Base64 with padding.
  const effectiveVariant: Base64Variant = asDataUri ? "standard" : variant;
  const effectiveOmitPadding = asDataUri
    ? false
    : (options.omitPadding ?? false);
  const mimeLineWrap = asDataUri ? false : (options.mimeLineWrap ?? false);
  const maxFileBytes = options.maxFileBytes ?? BASE64_TOOL_LIMITS.maxFileBytes;

  if (bytes.length === 0) {
    return { ok: false, error: { code: "EMPTY_INPUT" } };
  }

  if (bytes.length > maxFileBytes) {
    return {
      ok: false,
      error: {
        code: "FILE_TOO_LARGE",
        maxBytes: maxFileBytes,
        actualBytes: bytes.length,
      },
    };
  }

  try {
    let encoded = encodeBytesToBase64(
      bytes,
      effectiveVariant,
      effectiveOmitPadding,
    );
    if (mimeLineWrap) {
      encoded = wrapBase64Lines(encoded, BASE64_TOOL_LIMITS.mimeLineLength);
    }
    const mimeType = normalizeMimeType(options.mimeType);
    const output = asDataUri ? `data:${mimeType};base64,${encoded}` : encoded;
    return {
      ok: true,
      direction: "encode",
      variant: effectiveVariant,
      omitPadding: effectiveOmitPadding,
      mimeLineWrap,
      output,
      inputBytes: bytes.length,
      outputBytes: output.length,
      asDataUri,
      mimeType,
    };
  } catch {
    return { ok: false, error: { code: "RESOURCE_EXHAUSTED" } };
  }
}
