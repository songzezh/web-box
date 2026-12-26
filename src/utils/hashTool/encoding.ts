/**
 * @file Strict UTF-8 / Hex encoding helpers, Base64 formatter, and constant-time
 * comparison utilities for T-07 Hash Calculator.
 *
 * Security & correctness guarantees:
 * - Never embeds raw input or secret keys in errors.
 * - Rejects unpaired UTF-16 surrogates prior to TextEncoder.encode() so invalid
 *   code units are never silently replaced with U+FFFD.
 * - Never adds UTF-8 BOM and never applies Unicode normalization (NFC/NFD).
 * - Never calls native bare btoa()/atob().
 */

import type {
  AlgorithmDigestResult,
  AnyHashAlgorithmId,
  HashError,
  HashVerifyResult,
  OutputFormat,
} from "./types.ts";

const HEX_CHARS_LOWER = "0123456789abcdef";
const HEX_CHARS_UPPER = "0123456789ABCDEF";
const BASE64_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/**
 * Scan a JS string for unpaired UTF-16 surrogate code units.
 * Returns 1-based UTF-16 code unit position if found, or 0 if valid Unicode scalar sequence.
 */
export function findUnpairedSurrogate(text: string): number {
  const len = text.length;
  for (let i = 0; i < len; i += 1) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      if (i + 1 >= len) {
        return i + 1;
      }
      const next = text.charCodeAt(i + 1);
      if (next < 0xdc00 || next > 0xdfff) {
        return i + 1;
      }
      i += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return i + 1;
    }
  }
  return 0;
}

/**
 * Measure UTF-8 byte length of a string without allocating a full Uint8Array.
 */
export function measureUtf8Bytes(text: string): number {
  let bytes = 0;
  const len = text.length;
  for (let i = 0; i < len; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 0x80) {
      bytes += 1;
    } else if (code < 0x800) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff) {
      if (i + 1 < len) {
        const next = text.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) {
          bytes += 4;
          i += 1;
          continue;
        }
      }
      bytes += 3;
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

/**
 * Strictly encode a Unicode scalar string to UTF-8 bytes without BOM or normalization.
 */
export function encodeUtf8Strict(
  text: string,
  maxBytes: number,
  isKey = false,
): { ok: true; bytes: Uint8Array } | { ok: false; error: HashError } {
  const badPos = findUnpairedSurrogate(text);
  if (badPos > 0) {
    return {
      ok: false,
      error: {
        code: isKey ? "INVALID_KEY_SURROGATE" : "INVALID_RAW_SURROGATE",
        position: badPos,
      },
    };
  }

  const byteLen = measureUtf8Bytes(text);
  if (byteLen > maxBytes) {
    return {
      ok: false,
      error: {
        code: isKey ? "KEY_TOO_LARGE" : "INPUT_TOO_LARGE",
        maxBytes,
        actualBytes: byteLen,
      },
    };
  }

  const encoder = new TextEncoder();
  return { ok: true, bytes: encoder.encode(text) };
}

function hexNibble(code: number): number {
  if (code >= 48 && code <= 57) return code - 48; // 0-9
  if (code >= 65 && code <= 70) return code - 55; // A-F
  if (code >= 97 && code <= 102) return code - 87; // a-f
  return -1;
}

/**
 * Strictly parse a hexadecimal byte string.
 * Optional ASCII whitespace (space, tab, CR, LF) is ignored.
 * Odd nibble count or non-hex characters fail closed immediately.
 */
export function parseHexStrict(
  text: string,
  maxBytes: number,
  isKey = false,
): { ok: true; bytes: Uint8Array } | { ok: false; error: HashError } {
  const nibbles: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code === 32 || code === 9 || code === 10 || code === 13) {
      continue;
    }
    const nibble = hexNibble(code);
    if (nibble < 0) {
      return {
        ok: false,
        error: {
          code: isKey ? "INVALID_KEY_HEX_CHARACTER" : "INVALID_HEX_CHARACTER",
          position: i + 1,
        },
      };
    }
    nibbles.push(nibble);
    if (nibbles.length > maxBytes * 2) {
      return {
        ok: false,
        error: {
          code: isKey ? "KEY_TOO_LARGE" : "INPUT_TOO_LARGE",
          maxBytes,
          actualBytes: Math.ceil(nibbles.length / 2),
        },
      };
    }
  }

  if (nibbles.length % 2 !== 0) {
    return {
      ok: false,
      error: {
        code: isKey ? "INVALID_KEY_HEX_LENGTH" : "INVALID_HEX_LENGTH",
      },
    };
  }

  const byteLen = nibbles.length / 2;
  const bytes = new Uint8Array(byteLen);
  for (let i = 0; i < byteLen; i += 1) {
    bytes[i] = (nibbles[i * 2] << 4) | nibbles[i * 2 + 1];
  }
  return { ok: true, bytes };
}

/**
 * Convert raw bytes to lowercase hexadecimal string preserving leading zeros.
 */
export function bytesToHexLower(bytes: Uint8Array): string {
  const out = new Array<string>(bytes.length * 2);
  for (let i = 0; i < bytes.length; i += 1) {
    const b = bytes[i];
    out[i * 2] = HEX_CHARS_LOWER[b >>> 4];
    out[i * 2 + 1] = HEX_CHARS_LOWER[b & 0x0f];
  }
  return out.join("");
}

/**
 * Convert raw bytes to uppercase hexadecimal string preserving leading zeros.
 */
export function bytesToHexUpper(bytes: Uint8Array): string {
  const out = new Array<string>(bytes.length * 2);
  for (let i = 0; i < bytes.length; i += 1) {
    const b = bytes[i];
    out[i * 2] = HEX_CHARS_UPPER[b >>> 4];
    out[i * 2 + 1] = HEX_CHARS_UPPER[b & 0x0f];
  }
  return out.join("");
}

/**
 * Convert raw bytes to standard RFC 4648 Base64 string without bare btoa().
 */
export function bytesToBase64(bytes: Uint8Array): string {
  if (bytes.length === 0) return "";
  const parts: string[] = [];
  let i = 0;
  for (; i + 2 < bytes.length; i += 3) {
    const triplet = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    parts.push(
      BASE64_ALPHABET[(triplet >>> 18) & 0x3f],
      BASE64_ALPHABET[(triplet >>> 12) & 0x3f],
      BASE64_ALPHABET[(triplet >>> 6) & 0x3f],
      BASE64_ALPHABET[triplet & 0x3f],
    );
  }
  const rem = bytes.length - i;
  if (rem === 1) {
    const b0 = bytes[i];
    parts.push(
      BASE64_ALPHABET[(b0 >>> 2) & 0x3f],
      BASE64_ALPHABET[(b0 << 4) & 0x3f],
      "=",
      "=",
    );
  } else if (rem === 2) {
    const b0 = bytes[i];
    const b1 = bytes[i + 1];
    parts.push(
      BASE64_ALPHABET[(b0 >>> 2) & 0x3f],
      BASE64_ALPHABET[((b0 << 4) | (b1 >>> 4)) & 0x3f],
      BASE64_ALPHABET[(b1 << 2) & 0x3f],
      "=",
    );
  }
  return parts.join("");
}

/**
 * Format a single AlgorithmDigestResult according to the selected output format.
 */
export function formatDigestValue(
  item: AlgorithmDigestResult,
  format: OutputFormat,
): string {
  if (format === "hex-upper") return item.hexUpper;
  if (format === "base64") return item.base64;
  return item.hexLower;
}

/**
 * Constant-time string comparison for expected hash verification.
 * Trims surrounding whitespace and normalizes case (unless caseSensitive = true).
 * Never short-circuits on mismatching characters or lengths.
 */
export function timingSafeEqual(
  a: string,
  b: string,
  caseSensitive = false,
): boolean {
  const na = caseSensitive ? a.trim() : a.trim().toLowerCase();
  const nb = caseSensitive ? b.trim() : b.trim().toLowerCase();

  const lenA = na.length;
  const lenB = nb.length;
  const maxLen = Math.max(lenA, lenB);

  let diff = lenA ^ lenB;
  for (let i = 0; i < maxLen; i += 1) {
    const ca = i < lenA ? na.charCodeAt(i) : 0;
    const cb = i < lenB ? nb.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }

  return diff === 0 && maxLen > 0;
}

/**
 * Verify a user-pasted expected hash against all computed algorithm digests.
 * Matches lowercase/uppercase Hex (case-insensitive) and Base64 (case-sensitive).
 */
export function verifyExpectedHash(
  expected: string,
  results: readonly AlgorithmDigestResult[],
): HashVerifyResult {
  const trimmed = expected.trim();
  if (!trimmed || results.length === 0) {
    return { status: "idle", matchedIds: [] };
  }

  const matchedIds: AnyHashAlgorithmId[] = [];
  for (const item of results) {
    const hexMatch = timingSafeEqual(trimmed, item.hexLower, false);
    const b64Match = timingSafeEqual(trimmed, item.base64, true);
    if (hexMatch || b64Match) {
      matchedIds.push(item.id);
    }
  }

  return {
    status: matchedIds.length > 0 ? "match" : "mismatch",
    matchedIds,
  };
}
