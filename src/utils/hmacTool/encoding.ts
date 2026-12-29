/**
 * @file Multi-encoding parsers (UTF-8 / Hex / Base64), byte-faithful line ending
 * conversion, BOM detection (preserved verbatim), Base64URL encoding, and
 * constant-time byte-level signature verification for T-39 HMAC Calculator.
 *
 * Security guarantees:
 * - Reuses shared UTF-16 <-> 1-based line/column utilities from `jsonTool/position.ts`
 *   and verified byte formatters from `hashTool/encoding.ts`.
 * - Never embeds raw keys, message payloads, or signatures in error objects.
 * - Never silently replaces unpaired UTF-16 surrogates with U+FFFD.
 * - Never silently strips UTF-8 BOM (U+FEFF) — preserves exact bytes `EF BB BF`.
 * - Never uses bare `btoa()` / `atob()` or short-circuiting `===` for signature comparison.
 */

import {
  bytesToBase64,
  bytesToHexLower,
  bytesToHexUpper,
  measureUtf8Bytes,
} from "../hashTool/encoding.ts";
import {
  BOM_CODE_UNIT,
  getCodePointSelectionEnd,
  isHighSurrogate,
  isLowSurrogate,
  positionToUtf16Offset,
  utf16OffsetToPosition,
} from "../jsonTool/position.ts";
import type {
  HmacAlgorithmDigest,
  HmacAlgorithmId,
  HmacError,
  HmacInputEncoding,
  HmacInputMetrics,
  HmacLineEnding,
  HmacOutputEncoding,
  HmacPosition,
  HmacVerifyResult,
} from "./types.ts";

export {
  bytesToBase64,
  bytesToHexLower,
  bytesToHexUpper,
  getCodePointSelectionEnd,
  measureUtf8Bytes,
  positionToUtf16Offset,
  utf16OffsetToPosition,
};

/**
 * Convert raw bytes to RFC 4648 URL-safe Base64 without `=` padding
 * (directly compatible with JWT HS256/HS384/HS512 and OAuth signatures).
 */
export function bytesToBase64Url(bytes: Uint8Array): string {
  if (bytes.length === 0) return "";
  return bytesToBase64(bytes)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

/**
 * Format an HMAC digest result according to the selected output encoding.
 */
export function formatHmacDigest(
  item: HmacAlgorithmDigest,
  encoding: HmacOutputEncoding,
): string {
  switch (encoding) {
    case "hex-upper":
      return item.hexUpper;
    case "base64":
      return item.base64;
    case "base64url":
      return item.base64url;
    case "hex-lower":
    default:
      return item.hexLower;
  }
}

/**
 * Normalize line endings explicitly for UTF-8 text messages:
 * - `"lf"` ensures `\r\n` and `\r` are normalized to `\n`
 * - `"crlf"` ensures every line break is `\r\n`
 */
export function applyLineEnding(
  text: string,
  lineEnding: HmacLineEnding,
): string {
  if (text.length === 0) return text;
  const normalizedLf = text.replace(/\r\n|\r/g, "\n");
  if (lineEnding === "crlf") {
    return normalizedLf.replace(/\n/g, "\r\n");
  }
  return normalizedLf;
}

export interface DecodedInputSuccess {
  ok: true;
  bytes: Uint8Array;
  hasBom: boolean;
}

export interface DecodedInputFailure {
  ok: false;
  error: HmacError;
}

export type DecodedInputOutcome = DecodedInputSuccess | DecodedInputFailure;

/**
 * Scan a JS string for unpaired UTF-16 surrogates and return the exact 1-based
 * `{ line, column }` position of the first offending code unit, or `null` if valid.
 */
export function findUnpairedSurrogatePosition(text: string): HmacPosition | null {
  const len = text.length;
  let line = 1;
  let column = 1;

  for (let i = 0; i < len; ) {
    const cu = text.charCodeAt(i);
    if (isHighSurrogate(cu)) {
      if (i + 1 < len && isLowSurrogate(text.charCodeAt(i + 1))) {
        i += 2;
        column += 1;
        continue;
      }
      return { line, column };
    }
    if (isLowSurrogate(cu)) {
      return { line, column };
    }
    if (cu === 0x0d) {
      if (i + 1 < len && text.charCodeAt(i + 1) === 0x0a) {
        i += 2;
      } else {
        i += 1;
      }
      line += 1;
      column = 1;
    } else if (cu === 0x0a) {
      i += 1;
      line += 1;
      column = 1;
    } else {
      i += 1;
      column += 1;
    }
  }
  return null;
}

/**
 * Strictly encode UTF-8 text into bytes:
 * - Rejects unpaired UTF-16 surrogates with 1-based line/column position.
 * - Preserves leading U+FEFF BOM verbatim (EF BB BF) and reports `hasBom`.
 * - Applies explicit LF/CRLF line ending conversion for message payloads when requested.
 * - Enforces byte cap before allocating full output buffer.
 */
export function decodeUtf8Strict(
  text: string,
  maxBytes: number,
  field: "key" | "message",
  lineEnding?: HmacLineEnding,
): DecodedInputOutcome {
  const badPos = findUnpairedSurrogatePosition(text);
  if (badPos) {
    return {
      ok: false,
      error: {
        code:
          field === "key"
            ? "INVALID_KEY_SURROGATE"
            : "INVALID_MESSAGE_SURROGATE",
        field,
        position: badPos,
      },
    };
  }

  const hasBom = text.length > 0 && text.charCodeAt(0) === BOM_CODE_UNIT;
  const effectiveText =
    field === "message" && lineEnding
      ? applyLineEnding(text, lineEnding)
      : text;

  const byteLen = measureUtf8Bytes(effectiveText);
  if (byteLen > maxBytes) {
    return {
      ok: false,
      error: {
        code: field === "key" ? "KEY_TOO_LARGE" : "MESSAGE_TOO_LARGE",
        field,
        maxBytes,
        actualBytes: byteLen,
      },
    };
  }

  const encoder = new TextEncoder();
  return {
    ok: true,
    bytes: encoder.encode(effectiveText),
    hasBom,
  };
}

function hexNibble(code: number): number {
  if (code >= 48 && code <= 57) return code - 48; // 0-9
  if (code >= 65 && code <= 70) return code - 55; // A-F
  if (code >= 97 && code <= 102) return code - 87; // a-f
  return -1;
}

function isAsciiWhitespace(code: number): boolean {
  return code === 32 || code === 9 || code === 10 || code === 13;
}

/**
 * Strictly parse Hex input with exact 1-based line/column error diagnostics.
 * Ignores ASCII whitespace, `:`, `-`, and an optional leading `0x` / `0X` prefix.
 * Rejects non-hex characters, odd nibble counts, and oversized payloads.
 */
export function decodeHexStrict(
  text: string,
  maxBytes: number,
  field: "key" | "message",
): DecodedInputOutcome {
  const len = text.length;
  const nibbles: number[] = [];
  let line = 1;
  let column = 1;
  let i = 0;
  let sawAnyToken = false;
  let lastNibblePos: HmacPosition = { line: 1, column: 1 };

  while (i < len) {
    const cu = text.charCodeAt(i);

    // Handle line breaks accurately for 1-based Ln/Col
    if (cu === 0x0d) {
      if (i + 1 < len && text.charCodeAt(i + 1) === 0x0a) {
        i += 2;
      } else {
        i += 1;
      }
      line += 1;
      column = 1;
      continue;
    }
    if (cu === 0x0a) {
      i += 1;
      line += 1;
      column = 1;
      continue;
    }

    // Ignore spaces, tabs, colons, hyphens
    if (cu === 32 || cu === 9 || cu === 58 || cu === 45) {
      i += 1;
      column += 1;
      continue;
    }

    // Allow optional leading 0x / 0X prefix before any hex digits
    if (
      !sawAnyToken &&
      cu === 48 &&
      i + 1 < len &&
      (text.charCodeAt(i + 1) === 120 || text.charCodeAt(i + 1) === 88)
    ) {
      sawAnyToken = true;
      i += 2;
      column += 2;
      continue;
    }

    const nibble = hexNibble(cu);
    if (nibble < 0) {
      return {
        ok: false,
        error: {
          code:
            field === "key"
              ? "INVALID_KEY_HEX_CHARACTER"
              : "INVALID_MESSAGE_HEX_CHARACTER",
          field,
          position: { line, column },
        },
      };
    }

    sawAnyToken = true;
    lastNibblePos = { line, column };
    nibbles.push(nibble);

    if (nibbles.length > maxBytes * 2) {
      return {
        ok: false,
        error: {
          code: field === "key" ? "KEY_TOO_LARGE" : "MESSAGE_TOO_LARGE",
          field,
          maxBytes,
          actualBytes: Math.ceil(nibbles.length / 2),
        },
      };
    }

    i += 1;
    column += 1;
  }

  if (nibbles.length % 2 !== 0) {
    return {
      ok: false,
      error: {
        code:
          field === "key"
            ? "INVALID_KEY_HEX_LENGTH"
            : "INVALID_MESSAGE_HEX_LENGTH",
        field,
        position: lastNibblePos,
      },
    };
  }

  const byteLen = nibbles.length / 2;
  const bytes = new Uint8Array(byteLen);
  for (let idx = 0; idx < byteLen; idx += 1) {
    bytes[idx] = (nibbles[idx * 2] << 4) | nibbles[idx * 2 + 1];
  }

  return { ok: true, bytes, hasBom: false };
}

function base64CharValue(code: number): number {
  if (code >= 65 && code <= 90) return code - 65; // A-Z -> 0..25
  if (code >= 97 && code <= 122) return code - 71; // a-z -> 26..51
  if (code >= 48 && code <= 57) return code + 4; // 0-9 -> 52..61
  if (code === 43 || code === 45) return 62; // '+' or '-' (Base64URL)
  if (code === 47 || code === 95) return 63; // '/' or '_' (Base64URL)
  return -1;
}

/**
 * Strictly decode Standard Base64 or Base64URL text (ignoring ASCII whitespace)
 * without calling bare `atob()`, returning exact 1-based line/column positions on error.
 */
export function decodeBase64Strict(
  text: string,
  maxBytes: number,
  field: "key" | "message",
): DecodedInputOutcome {
  const len = text.length;
  const sextets: number[] = [];
  let paddingCount = 0;
  let firstPaddingPos: HmacPosition | null = null;
  let lastCharPos: HmacPosition = { line: 1, column: 1 };
  let line = 1;
  let column = 1;
  let i = 0;

  while (i < len) {
    const cu = text.charCodeAt(i);
    if (cu === 0x0d) {
      if (i + 1 < len && text.charCodeAt(i + 1) === 0x0a) {
        i += 2;
      } else {
        i += 1;
      }
      line += 1;
      column = 1;
      continue;
    }
    if (cu === 0x0a) {
      i += 1;
      line += 1;
      column = 1;
      continue;
    }
    if (isAsciiWhitespace(cu)) {
      i += 1;
      column += 1;
      continue;
    }

    if (cu === 61) {
      // '=' padding
      if (paddingCount === 0) {
        firstPaddingPos = { line, column };
      }
      paddingCount += 1;
      if (paddingCount > 2) {
        return {
          ok: false,
          error: {
            code:
              field === "key"
                ? "INVALID_KEY_BASE64_PADDING"
                : "INVALID_MESSAGE_BASE64_PADDING",
            field,
            position: { line, column },
          },
        };
      }
      lastCharPos = { line, column };
      i += 1;
      column += 1;
      continue;
    }

    // Non-padding character after '=' is invalid
    if (paddingCount > 0) {
      return {
        ok: false,
        error: {
          code:
            field === "key"
              ? "INVALID_KEY_BASE64_PADDING"
              : "INVALID_MESSAGE_BASE64_PADDING",
          field,
          position: firstPaddingPos ?? { line, column },
        },
      };
    }

    const val = base64CharValue(cu);
    if (val < 0) {
      return {
        ok: false,
        error: {
          code:
            field === "key"
              ? "INVALID_KEY_BASE64_CHARACTER"
              : "INVALID_MESSAGE_BASE64_CHARACTER",
          field,
          position: { line, column },
        },
      };
    }

    sextets.push(val);
    lastCharPos = { line, column };

    const estimatedBytes = Math.floor((sextets.length * 3) / 4);
    if (estimatedBytes > maxBytes) {
      return {
        ok: false,
        error: {
          code: field === "key" ? "KEY_TOO_LARGE" : "MESSAGE_TOO_LARGE",
          field,
          maxBytes,
          actualBytes: estimatedBytes,
        },
      };
    }

    i += 1;
    column += 1;
  }

  if (sextets.length === 0 && paddingCount === 0) {
    return { ok: true, bytes: new Uint8Array(0), hasBom: false };
  }

  const rem = sextets.length % 4;
  if (rem === 1) {
    return {
      ok: false,
      error: {
        code:
          field === "key"
            ? "INVALID_KEY_BASE64_LENGTH"
            : "INVALID_MESSAGE_BASE64_LENGTH",
        field,
        position: lastCharPos,
      },
    };
  }

  if (paddingCount > 0) {
    const expectedPadding = rem === 2 ? 2 : rem === 3 ? 1 : 0;
    if (paddingCount !== expectedPadding) {
      return {
        ok: false,
        error: {
          code:
            field === "key"
              ? "INVALID_KEY_BASE64_PADDING"
              : "INVALID_MESSAGE_BASE64_PADDING",
          field,
          position: firstPaddingPos ?? lastCharPos,
        },
      };
    }
  }

  const fullQuads = Math.floor(sextets.length / 4);
  const outLen = fullQuads * 3 + (rem === 2 ? 1 : rem === 3 ? 2 : 0);
  if (outLen > maxBytes) {
    return {
      ok: false,
      error: {
        code: field === "key" ? "KEY_TOO_LARGE" : "MESSAGE_TOO_LARGE",
        field,
        maxBytes,
        actualBytes: outLen,
      },
    };
  }

  const out = new Uint8Array(outLen);
  let outIdx = 0;
  let sIdx = 0;
  for (let q = 0; q < fullQuads; q += 1) {
    const n =
      (sextets[sIdx] << 18) |
      (sextets[sIdx + 1] << 12) |
      (sextets[sIdx + 2] << 6) |
      sextets[sIdx + 3];
    out[outIdx++] = (n >>> 16) & 0xff;
    out[outIdx++] = (n >>> 8) & 0xff;
    out[outIdx++] = n & 0xff;
    sIdx += 4;
  }

  if (rem === 2) {
    const n = (sextets[sIdx] << 18) | (sextets[sIdx + 1] << 12);
    out[outIdx] = (n >>> 16) & 0xff;
  } else if (rem === 3) {
    const n =
      (sextets[sIdx] << 18) |
      (sextets[sIdx + 1] << 12) |
      (sextets[sIdx + 2] << 6);
    out[outIdx++] = (n >>> 16) & 0xff;
    out[outIdx] = (n >>> 8) & 0xff;
  }

  return { ok: true, bytes: out, hasBom: false };
}

/**
 * Dispatch input decoding by encoding mode.
 */
export function decodeHmacInput(
  text: string,
  encoding: HmacInputEncoding,
  maxBytes: number,
  field: "key" | "message",
  lineEnding?: HmacLineEnding,
): DecodedInputOutcome {
  if (encoding === "hex") {
    return decodeHexStrict(text, maxBytes, field);
  }
  if (encoding === "base64") {
    return decodeBase64Strict(text, maxBytes, field);
  }
  return decodeUtf8Strict(text, maxBytes, field, lineEnding);
}

/**
 * Constant-time byte-array equality check.
 * Aggregates length XOR and byte-by-byte XOR across max(a.length, b.length)
 * without short-circuiting so timing does not leak matching prefix length.
 */
export function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  const lenA = a.length;
  const lenB = b.length;
  const maxLen = Math.max(lenA, lenB);

  let diff = lenA ^ lenB;
  for (let i = 0; i < maxLen; i += 1) {
    const ba = i < lenA ? a[i] : 0;
    const bb = i < lenB ? b[i] : 0;
    diff |= ba ^ bb;
  }

  return diff === 0 && lenA > 0;
}

const WEBHOOK_PREFIX_RE =
  /^(hmac-sha256|hmac-sha384|hmac-sha512|hmac-sha1|hmac-md5|sha256|sha384|sha512|sha1|md5)=/i;

/**
 * Verify a user-pasted expected HMAC signature against one or more computed digests
 * using constant-time byte comparison (`timingSafeEqualBytes`).
 *
 * Supports:
 * - Optional Webhook prefixes (e.g., `sha256=`, `sha1=`, `sha512=`, `hmac-sha256=`)
 * - Lowercase/uppercase Hex (with optional separators)
 * - Standard Base64 (with `=` padding) and Base64URL (without `=` padding)
 */
export function verifyHmacSignature(
  expectedSignature: string,
  results: readonly HmacAlgorithmDigest[],
): HmacVerifyResult {
  const trimmed = expectedSignature.trim();
  if (!trimmed || results.length === 0) {
    return { status: "idle", matchedIds: [] };
  }

  let body = trimmed;
  let strippedPrefix: string | undefined;
  const prefixMatch = WEBHOOK_PREFIX_RE.exec(body);
  if (prefixMatch) {
    strippedPrefix = prefixMatch[0];
    body = body.slice(prefixMatch[0].length).trim();
  }

  if (!body) {
    return {
      status: "invalid",
      matchedIds: [],
      strippedPrefix,
      reason: "INVALID_FORMAT",
    };
  }

  // Try decoding candidate byte representations (Hex and Base64/Base64URL).
  // Max reasonable signature length is 128 bytes (well above SHA-512's 64 bytes).
  const maxSigBytes = 256;
  const candidates: Array<{
    format: "hex" | "base64" | "base64url";
    bytes: Uint8Array;
  }> = [];

  const hexDecoded = decodeHexStrict(body, maxSigBytes, "message");
  if (hexDecoded.ok && hexDecoded.bytes.length > 0) {
    candidates.push({ format: "hex", bytes: hexDecoded.bytes });
  }

  const b64Decoded = decodeBase64Strict(body, maxSigBytes, "message");
  if (b64Decoded.ok && b64Decoded.bytes.length > 0) {
    const isUrlVariant = body.includes("-") || body.includes("_") || !body.includes("=");
    candidates.push({
      format: isUrlVariant ? "base64url" : "base64",
      bytes: b64Decoded.bytes,
    });
  }

  if (candidates.length === 0) {
    return {
      status: "invalid",
      matchedIds: [],
      strippedPrefix,
      reason: "INVALID_FORMAT",
    };
  }

  const matchedIds: HmacAlgorithmId[] = [];
  let detectedFormat: "hex" | "base64" | "base64url" | undefined;

  for (const item of results) {
    let matched = false;
    for (const candidate of candidates) {
      if (timingSafeEqualBytes(item.digestBytes, candidate.bytes)) {
        matched = true;
        if (!detectedFormat) {
          detectedFormat = candidate.format;
        }
      }
    }
    if (matched) {
      matchedIds.push(item.id);
    }
  }

  // Zero out temporary candidate buffers
  for (const candidate of candidates) {
    candidate.bytes.fill(0);
  }

  return {
    status: matchedIds.length > 0 ? "match" : "mismatch",
    matchedIds,
    detectedFormat: detectedFormat ?? candidates[0].format,
    strippedPrefix,
  };
}

/**
 * Compute lightweight text metrics (Unicode code points, UTF-8 bytes, line count, BOM).
 */
export function computeHmacInputMetrics(text: string): HmacInputMetrics {
  if (text.length === 0) {
    return { chars: 0, utf8Bytes: 0, lines: 0, hasBom: false };
  }

  let chars = 0;
  let utf8Bytes = 0;
  let lines = 1;
  const len = text.length;
  const hasBom = text.charCodeAt(0) === BOM_CODE_UNIT;

  for (let i = 0; i < len; ) {
    const cu = text.charCodeAt(i);
    if (isHighSurrogate(cu) && i + 1 < len && isLowSurrogate(text.charCodeAt(i + 1))) {
      chars += 1;
      utf8Bytes += 4;
      i += 2;
      continue;
    }

    chars += 1;
    if (cu <= 0x7f) {
      utf8Bytes += 1;
    } else if (cu <= 0x7ff) {
      utf8Bytes += 2;
    } else {
      utf8Bytes += 3;
    }

    if (cu === 0x0d) {
      if (i + 1 < len && text.charCodeAt(i + 1) === 0x0a) {
        chars += 1;
        utf8Bytes += 1;
        i += 2;
      } else {
        i += 1;
      }
      lines += 1;
    } else if (cu === 0x0a) {
      i += 1;
      lines += 1;
    } else {
      i += 1;
    }
  }

  return { chars, utf8Bytes, lines, hasBom };
}
