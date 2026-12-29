/**
 * @file Smart hash digest parser, cross-encoding normalizer, and algorithm inference
 * for T-43 Hash Result Comparison (`FEAT-T-43`).
 *
 * Reuses:
 * - `bytesToBase64`, `bytesToHexLower`, `bytesToHexUpper` from `../hashTool/encoding.ts`
 * - `bytesToBase64Url`, `findUnpairedSurrogatePosition` from `../hmacTool/encoding.ts`
 * - `BOM_CODE_UNIT`, `utf16OffsetToPosition` from `../jsonTool/position.ts`
 *
 * Security & correctness guarantees:
 * - Zero bare Base64 global decoders (custom strict RFC 4648 table decoder).
 * - Strict explicit prefix vs decoded byte-length validation (`PREFIX_LENGTH_MISMATCH`).
 * - Exact 1-based `{ line, column }` reporting without echoing sensitive raw input.
 * - Handles 64-char SHA-256 Hex vs SHA-384 Base64 ambiguity cleanly with explicit override.
 */

import {
  bytesToBase64,
  bytesToHexLower,
  bytesToHexUpper,
} from "../hashTool/encoding.ts";
import {
  bytesToBase64Url,
  findUnpairedSurrogatePosition,
} from "../hmacTool/encoding.ts";
import { BOM_CODE_UNIT, utf16OffsetToPosition } from "../jsonTool/position.ts";
import {
  MAX_SINGLE_HASH_CHARS,
  type DetectedEncoding,
  type EncodingHint,
  type InferredAlgorithmInfo,
  type NormalizedRepresentations,
  type ParseHashOptions,
  type ParseHashOutcome,
  type WrapperKind,
} from "./types.ts";

interface KnownAlgorithmSpec {
  canonical: string;
  byteLength: number;
}

const KNOWN_ALGORITHM_SPECS: Record<string, KnownAlgorithmSpec> = {
  CRC32: { canonical: "CRC32", byteLength: 4 },
  ADLER32: { canonical: "Adler-32", byteLength: 4 },
  MD5: { canonical: "MD5", byteLength: 16 },
  SHA1: { canonical: "SHA-1", byteLength: 20 },
  RIPEMD160: { canonical: "RIPEMD-160", byteLength: 20 },
  SHA224: { canonical: "SHA-224", byteLength: 28 },
  SHA3224: { canonical: "SHA3-224", byteLength: 28 },
  SHA256: { canonical: "SHA-256", byteLength: 32 },
  SHA3256: { canonical: "SHA3-256", byteLength: 32 },
  BLAKE2S: { canonical: "BLAKE2s", byteLength: 32 },
  SM3: { canonical: "SM3", byteLength: 32 },
  SHA384: { canonical: "SHA-384", byteLength: 48 },
  SHA3384: { canonical: "SHA3-384", byteLength: 48 },
  SHA512: { canonical: "SHA-512", byteLength: 64 },
  SHA3512: { canonical: "SHA3-512", byteLength: 64 },
  BLAKE2B: { canonical: "BLAKE2b", byteLength: 64 },
};

const STANDARD_HEX_LENGTHS = new Set([8, 32, 40, 56, 64, 96, 128]);

const BASE64_STD_LOOKUP = new Int16Array(128).fill(-1);
const BASE64_URL_LOOKUP = new Int16Array(128).fill(-1);
{
  const std =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const url =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  for (let i = 0; i < 64; i += 1) {
    BASE64_STD_LOOKUP[std.charCodeAt(i)] = i;
    BASE64_URL_LOOKUP[url.charCodeAt(i)] = i;
  }
}

export function normalizeAlgorithmPrefixToken(
  token: string,
): KnownAlgorithmSpec | null {
  const key = token
    .trim()
    .toUpperCase()
    .replace(/[\s_-]+/g, "");
  return KNOWN_ALGORITHM_SPECS[key] ?? null;
}

/**
 * Infer candidate algorithms and security tier from exact byte length.
 */
export function inferAlgorithmFromByteLength(
  byteLength: number,
  explicitAlgorithm?: string | null,
): InferredAlgorithmInfo {
  const bitLength = byteLength * 8;
  switch (byteLength) {
    case 4:
      return {
        byteLength,
        bitLength,
        candidates: ["CRC32", "Adler-32"],
        primaryLabel: explicitAlgorithm ?? "CRC32 / Adler-32",
        securityTier: "non-crypto",
        sriPrefix: null,
      };
    case 16:
      return {
        byteLength,
        bitLength,
        candidates: ["MD5"],
        primaryLabel: explicitAlgorithm ?? "MD5",
        securityTier: "legacy-weak",
        sriPrefix: null,
      };
    case 20:
      return {
        byteLength,
        bitLength,
        candidates: ["SHA-1", "RIPEMD-160"],
        primaryLabel: explicitAlgorithm ?? "SHA-1 / RIPEMD-160",
        securityTier: "legacy-weak",
        sriPrefix: null,
      };
    case 28:
      return {
        byteLength,
        bitLength,
        candidates: ["SHA-224", "SHA3-224"],
        primaryLabel: explicitAlgorithm ?? "SHA-224 / SHA3-224",
        securityTier: "recommended",
        sriPrefix: null,
      };
    case 32:
      return {
        byteLength,
        bitLength,
        candidates: ["SHA-256", "SHA3-256", "BLAKE2s", "SM3"],
        primaryLabel: explicitAlgorithm ?? "SHA-256",
        securityTier: "recommended",
        sriPrefix: "sha256",
      };
    case 48:
      return {
        byteLength,
        bitLength,
        candidates: ["SHA-384", "SHA3-384"],
        primaryLabel: explicitAlgorithm ?? "SHA-384",
        securityTier: "recommended",
        sriPrefix: "sha384",
      };
    case 64:
      return {
        byteLength,
        bitLength,
        candidates: ["SHA-512", "SHA3-512", "BLAKE2b"],
        primaryLabel: explicitAlgorithm ?? "SHA-512",
        securityTier: "recommended",
        sriPrefix: "sha512",
      };
    default:
      return {
        byteLength,
        bitLength,
        candidates: [],
        primaryLabel: explicitAlgorithm ?? `Custom (${byteLength} B / ${bitLength}-bit)`,
        securityTier: "custom",
        sriPrefix: null,
      };
  }
}

export function bytesToColonFingerprint(bytes: Uint8Array): string {
  if (bytes.length === 0) return "";
  const upper = bytesToHexUpper(bytes);
  const pairs: string[] = [];
  for (let i = 0; i < upper.length; i += 2) {
    pairs.push(upper.slice(i, i + 2));
  }
  return pairs.join(":");
}

export function buildNormalizedRepresentations(
  bytes: Uint8Array,
  info: InferredAlgorithmInfo,
): NormalizedRepresentations {
  const hexLower = bytesToHexLower(bytes);
  const hexUpper = bytesToHexUpper(bytes);
  const colonFingerprint = bytesToColonFingerprint(bytes);
  const base64 = bytesToBase64(bytes);
  const base64url = bytesToBase64Url(bytes);
  const sri = info.sriPrefix ? `${info.sriPrefix}-${base64}` : null;
  return {
    hexLower,
    hexUpper,
    colonFingerprint,
    base64,
    base64url,
    sri,
  };
}

function hexNibble(code: number): number {
  if (code >= 48 && code <= 57) return code - 48;
  if (code >= 65 && code <= 70) return code - 55;
  if (code >= 97 && code <= 102) return code - 87;
  return -1;
}

function isHexCharCode(code: number): boolean {
  return hexNibble(code) >= 0;
}

function decodeHexBody(
  body: string,
  rawSource: string,
  bodyOffset: number,
  allowSeparators: boolean,
):
  | { ok: true; bytes: Uint8Array; separatorUsed: ":" | "-" | " " | null }
  | {
      ok: false;
      code: "INVALID_HEX_CHARACTER" | "ODD_HEX_LENGTH" | "EMPTY_DIGEST_AFTER_PREFIX";
      badOffset?: number;
    } {
  const nibbles: number[] = [];
  let separatorUsed: ":" | "-" | " " | null = null;

  for (let i = 0; i < body.length; i += 1) {
    const code = body.charCodeAt(i);
    if (allowSeparators && (code === 58 || code === 45 || code === 32 || code === 9)) {
      if (!separatorUsed) {
        separatorUsed = code === 58 ? ":" : code === 45 ? "-" : " ";
      }
      continue;
    }
    const nibble = hexNibble(code);
    if (nibble < 0) {
      return {
        ok: false,
        code: "INVALID_HEX_CHARACTER",
        badOffset: bodyOffset + i,
      };
    }
    nibbles.push(nibble);
  }

  if (nibbles.length === 0) {
    return { ok: false, code: "EMPTY_DIGEST_AFTER_PREFIX" };
  }
  if (nibbles.length % 2 !== 0) {
    return {
      ok: false,
      code: "ODD_HEX_LENGTH",
      badOffset: bodyOffset + body.length - 1,
    };
  }

  const bytes = new Uint8Array(nibbles.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = (nibbles[i * 2] << 4) | nibbles[i * 2 + 1];
  }

  // Reference rawSource to satisfy callers' position tracking contract
  void rawSource;
  return { ok: true, bytes, separatorUsed };
}

function decodeBase64Body(
  body: string,
  bodyOffset: number,
  variant: "base64" | "base64url",
):
  | { ok: true; bytes: Uint8Array }
  | {
      ok: false;
      code:
        | "INVALID_BASE64_CHARACTER"
        | "INVALID_BASE64_LENGTH"
        | "INVALID_BASE64_PADDING"
        | "INVALID_BASE64_TRAILING_BITS"
        | "EMPTY_DIGEST_AFTER_PREFIX";
      badOffset?: number;
    } {
  if (body.length === 0) {
    return { ok: false, code: "EMPTY_DIGEST_AFTER_PREFIX" };
  }

  const lookup = variant === "base64url" ? BASE64_URL_LOOKUP : BASE64_STD_LOOKUP;
  const vals: number[] = [];
  let firstPadIndex = -1;
  let padCount = 0;

  for (let i = 0; i < body.length; i += 1) {
    const code = body.charCodeAt(i);
    if (code === 61) {
      // '='
      if (firstPadIndex < 0) firstPadIndex = i;
      padCount += 1;
      if (padCount > 2) {
        return {
          ok: false,
          code: "INVALID_BASE64_PADDING",
          badOffset: bodyOffset + i,
        };
      }
      continue;
    }
    if (firstPadIndex >= 0) {
      // Non-padding character after '='
      return {
        ok: false,
        code: "INVALID_BASE64_PADDING",
        badOffset: bodyOffset + i,
      };
    }
    const v = code < 128 ? lookup[code] : -1;
    if (v < 0) {
      return {
        ok: false,
        code: "INVALID_BASE64_CHARACTER",
        badOffset: bodyOffset + i,
      };
    }
    vals.push(v);
  }

  if (vals.length === 0) {
    return { ok: false, code: "EMPTY_DIGEST_AFTER_PREFIX" };
  }

  const totalLen = vals.length + padCount;
  if (padCount > 0 && totalLen % 4 !== 0) {
    return {
      ok: false,
      code: "INVALID_BASE64_PADDING",
      badOffset: bodyOffset + firstPadIndex,
    };
  }

  const rem = vals.length % 4;
  if (rem === 1) {
    return {
      ok: false,
      code: "INVALID_BASE64_LENGTH",
      badOffset: bodyOffset + body.length - 1,
    };
  }

  if (padCount > 0) {
    const expectedPad = rem === 0 ? 0 : 4 - rem;
    if (padCount !== expectedPad) {
      return {
        ok: false,
        code: "INVALID_BASE64_PADDING",
        badOffset: bodyOffset + firstPadIndex,
      };
    }
  }

  // Reject non-zero trailing bits (RFC 4648 §3.5)
  if (rem === 2 && (vals[vals.length - 1] & 0x0f) !== 0) {
    return {
      ok: false,
      code: "INVALID_BASE64_TRAILING_BITS",
      badOffset: bodyOffset + vals.length - 1,
    };
  }
  if (rem === 3 && (vals[vals.length - 1] & 0x03) !== 0) {
    return {
      ok: false,
      code: "INVALID_BASE64_TRAILING_BITS",
      badOffset: bodyOffset + vals.length - 1,
    };
  }

  const fullQuads = Math.floor(vals.length / 4);
  const outLen = fullQuads * 3 + (rem === 2 ? 1 : rem === 3 ? 2 : 0);
  const out = new Uint8Array(outLen);
  let outIdx = 0;

  for (let i = 0; i < fullQuads * 4; i += 4) {
    const triplet =
      (vals[i] << 18) | (vals[i + 1] << 12) | (vals[i + 2] << 6) | vals[i + 3];
    out[outIdx++] = (triplet >>> 16) & 0xff;
    out[outIdx++] = (triplet >>> 8) & 0xff;
    out[outIdx++] = triplet & 0xff;
  }

  const base = fullQuads * 4;
  if (rem === 2) {
    out[outIdx] = ((vals[base] << 2) | (vals[base + 1] >>> 4)) & 0xff;
  } else if (rem === 3) {
    const triplet =
      (vals[base] << 18) | (vals[base + 1] << 12) | (vals[base + 2] << 6);
    out[outIdx++] = (triplet >>> 16) & 0xff;
    out[outIdx] = (triplet >>> 8) & 0xff;
  }

  return { ok: true, bytes: out };
}

const SRI_RE = /^(sha256|sha384|sha512)-([A-Za-z0-9+/=_-]+)$/i;
const BSD_SINGLE_RE =
  /^(SHA3?-?512|SHA3?-?384|SHA3?-?256|SHA3?-?224|SHA-?1|MD5|CRC32|ADLER32|RIPEMD-?160|BLAKE2[sb]|SM3)\s*\((.+)\)\s*=\s*(.+)$/i;
const GNU_SINGLE_RE = /^(\\?)([^\s]+)( {2}| \*|\t)(.+)$/;
const ALGO_PREFIX_RE =
  /^(sha3-?512|sha3-?384|sha3-?256|sha3-?224|sha-?512|sha-?384|sha-?256|sha-?224|sha-?1|md5|crc32|adler32|ripemd-?160|blake2s|blake2b|sm3)\s*([:=])\s*(.*)$/i;

function isDashHexFingerprint(body: string): boolean {
  if (!body.includes("-")) return false;
  const parts = body.split("-");
  if (parts.length < 2) return false;
  // Every part must be non-empty even-length hex (e.g. AA-BB-CC or e3b0-c442)
  for (const part of parts) {
    if (part.length === 0 || part.length % 2 !== 0) return false;
    for (let i = 0; i < part.length; i += 1) {
      if (!isHexCharCode(part.charCodeAt(i))) return false;
    }
  }
  return true;
}

function isPureHex(str: string): boolean {
  if (str.length === 0) return false;
  for (let i = 0; i < str.length; i += 1) {
    if (!isHexCharCode(str.charCodeAt(i))) return false;
  }
  return true;
}

/**
 * Parse and normalize a single hash digest string with optional encoding override.
 * Never embeds raw user input in returned errors.
 */
export function parseHashDigest(
  raw: string,
  options: ParseHashOptions = {},
): ParseHashOutcome {
  const encodingHint: EncodingHint = options.encodingHint ?? "auto";
  const stripSingleLineManifest = options.stripSingleLineManifest ?? true;
  const maxChars = options.maxChars ?? MAX_SINGLE_HASH_CHARS;

  if (raw.length > maxChars) {
    return {
      ok: false,
      error: {
        code: "SINGLE_INPUT_TOO_LONG",
        maxChars,
        actualChars: raw.length,
      },
    };
  }

  const badSurrogate = findUnpairedSurrogatePosition(raw);
  if (badSurrogate) {
    return {
      ok: false,
      error: {
        code: "INVALID_RAW_SURROGATE",
        position: badSurrogate,
      },
    };
  }

  let startOffset = 0;
  let hadBom = false;
  if (raw.length > 0 && raw.charCodeAt(0) === BOM_CODE_UNIT) {
    hadBom = true;
    startOffset = 1;
  }

  // Trim leading/trailing whitespace while tracking exact UTF-16 offset into `raw`
  while (startOffset < raw.length && /\s/.test(raw[startOffset])) {
    startOffset += 1;
  }
  let endOffset = raw.length;
  while (endOffset > startOffset && /\s/.test(raw[endOffset - 1])) {
    endOffset -= 1;
  }

  const trimmed = raw.slice(startOffset, endOffset);
  if (!trimmed) {
    return {
      ok: false,
      error: { code: "EMPTY_DIGEST_AFTER_PREFIX" },
    };
  }

  let body = trimmed;
  let bodyOffset = startOffset;
  let explicitSpec: KnownAlgorithmSpec | null = null;
  let wrapperKind: WrapperKind = "raw";
  let strippedFileName: string | null = null;
  let strippedPrefix: string | null = null;
  let has0xPrefix = false;

  const isSingleLine = !/[\r\n]/.test(trimmed);

  // 1. W3C Subresource Integrity (SRI): sha256-<base64> / sha384-<base64> / sha512-<base64>
  const sriMatch = isSingleLine ? SRI_RE.exec(trimmed) : null;
  if (sriMatch && encodingHint !== "hex") {
    explicitSpec = normalizeAlgorithmPrefixToken(sriMatch[1]);
    strippedPrefix = `${sriMatch[1]}-`;
    wrapperKind = "sri";
    body = sriMatch[2];
    bodyOffset = startOffset + sriMatch[1].length + 1;

    const variant: "base64" | "base64url" =
      encodingHint === "base64url"
        ? "base64url"
        : body.includes("-") || body.includes("_")
          ? "base64url"
          : "base64";
    const decoded = decodeBase64Body(body, bodyOffset, variant);
    if (!decoded.ok) {
      return {
        ok: false,
        error: {
          code: decoded.code,
          explicitAlgorithm: explicitSpec?.canonical,
          position:
            decoded.badOffset !== undefined
              ? utf16OffsetToPosition(raw, decoded.badOffset)
              : undefined,
        },
      };
    }

    if (explicitSpec && decoded.bytes.byteLength !== explicitSpec.byteLength) {
      return {
        ok: false,
        error: {
          code: "PREFIX_LENGTH_MISMATCH",
          explicitAlgorithm: explicitSpec.canonical,
          expectedBytes: explicitSpec.byteLength,
          actualBytes: decoded.bytes.byteLength,
        },
      };
    }

    const info = inferAlgorithmFromByteLength(
      decoded.bytes.byteLength,
      explicitSpec?.canonical ?? null,
    );
    return {
      ok: true,
      digest: {
        bytes: decoded.bytes,
        detectedEncoding: variant,
        wrapperKind,
        explicitAlgorithm: explicitSpec?.canonical ?? null,
        strippedFileName: null,
        strippedPrefix,
        hadBom,
        isAmbiguous64HexVsSha384Base64: false,
        algorithmInfo: info,
        normalized: buildNormalizedRepresentations(decoded.bytes, info),
      },
    };
  }

  // 2. Single-line BSD/OpenSSL format: SHA256 (filename) = <digest>
  if (stripSingleLineManifest && isSingleLine) {
    const bsdMatch = BSD_SINGLE_RE.exec(trimmed);
    if (bsdMatch) {
      explicitSpec = normalizeAlgorithmPrefixToken(bsdMatch[1]);
      strippedFileName = bsdMatch[2].trim() || null;
      strippedPrefix = `${bsdMatch[1]} (${bsdMatch[2]}) =`;
      wrapperKind = "bsd-line";
      const eqIdx = trimmed.indexOf("=");
      let valStart = eqIdx + 1;
      while (valStart < trimmed.length && /\s/.test(trimmed[valStart])) {
        valStart += 1;
      }
      body = trimmed.slice(valStart).trimEnd();
      bodyOffset = startOffset + valStart;
    } else {
      // 3. Single-line GNU Coreutils format: [\]<digest>(  | *|\t)<filename>
      const gnuMatch = GNU_SINGLE_RE.exec(trimmed);
      if (gnuMatch && gnuMatch[2].length >= 8 && gnuMatch[4].trim().length > 0) {
        const candidateToken = gnuMatch[2];
        const candidateRest = gnuMatch[4].trim();
        // Avoid misclassifying space-separated hex fingerprints if rest is also pure hex chunks
        const restLooksLikeHexChunk =
          /^[0-9a-fA-F]{2,8}(?: +[0-9a-fA-F]{2,8})*$/.test(candidateRest) &&
          candidateToken.length <= 8;
        if (!restLooksLikeHexChunk) {
          wrapperKind = "gnu-line";
          strippedFileName = candidateRest;
          body = candidateToken;
          bodyOffset = startOffset + gnuMatch[1].length;
        }
      }
    }
  }

  // 4. Algorithm prefix: sha256:<digest> / sha256=<digest> / md5:<digest> ...
  if (wrapperKind === "raw") {
    const prefixMatch = ALGO_PREFIX_RE.exec(body);
    if (prefixMatch) {
      explicitSpec = normalizeAlgorithmPrefixToken(prefixMatch[1]);
      strippedPrefix = `${prefixMatch[1]}${prefixMatch[2]}`;
      wrapperKind = "algo-prefix";
      const afterSep = prefixMatch[1].length + prefixMatch[2].length;
      let valStart = afterSep;
      while (valStart < body.length && /\s/.test(body[valStart])) {
        valStart += 1;
      }
      body = body.slice(valStart);
      bodyOffset += valStart;
      if (!body) {
        return {
          ok: false,
          error: {
            code: "EMPTY_DIGEST_AFTER_PREFIX",
            explicitAlgorithm: explicitSpec?.canonical,
            position: utf16OffsetToPosition(raw, bodyOffset),
          },
        };
      }
    }
  }

  // 5. Optional 0x prefix
  if (/^0x/i.test(body)) {
    has0xPrefix = true;
    strippedPrefix = strippedPrefix ? `${strippedPrefix}0x` : body.slice(0, 2);
    if (wrapperKind === "raw") wrapperKind = "0x-prefix";
    body = body.slice(2);
    bodyOffset += 2;
    if (!body) {
      return {
        ok: false,
        error: {
          code: "EMPTY_DIGEST_AFTER_PREFIX",
          explicitAlgorithm: explicitSpec?.canonical,
          position: utf16OffsetToPosition(raw, bodyOffset),
        },
      };
    }
  }

  // 6. Decide decoding strategy based on encodingHint & body shape
  const finalize = (
    decodedBytes: Uint8Array,
    encoding: DetectedEncoding,
    finalWrapper: WrapperKind,
    ambiguous64: boolean,
  ): ParseHashOutcome => {
    if (explicitSpec && decodedBytes.byteLength !== explicitSpec.byteLength) {
      return {
        ok: false,
        error: {
          code: "PREFIX_LENGTH_MISMATCH",
          explicitAlgorithm: explicitSpec.canonical,
          expectedBytes: explicitSpec.byteLength,
          actualBytes: decodedBytes.byteLength,
        },
      };
    }
    const info = inferAlgorithmFromByteLength(
      decodedBytes.byteLength,
      explicitSpec?.canonical ?? null,
    );
    return {
      ok: true,
      digest: {
        bytes: decodedBytes,
        detectedEncoding: encoding,
        wrapperKind: finalWrapper,
        explicitAlgorithm: explicitSpec?.canonical ?? null,
        strippedFileName,
        strippedPrefix,
        hadBom,
        isAmbiguous64HexVsSha384Base64: ambiguous64,
        algorithmInfo: info,
        normalized: buildNormalizedRepresentations(decodedBytes, info),
      },
    };
  };

  if (encodingHint === "hex" || has0xPrefix) {
    const res = decodeHexBody(body, raw, bodyOffset, true);
    if (!res.ok) {
      return {
        ok: false,
        error: {
          code: res.code,
          explicitAlgorithm: explicitSpec?.canonical,
          position:
            res.badOffset !== undefined
              ? utf16OffsetToPosition(raw, res.badOffset)
              : undefined,
        },
      };
    }
    const w: WrapperKind =
      wrapperKind !== "raw"
        ? wrapperKind
        : res.separatorUsed === ":"
          ? "colon-fingerprint"
          : res.separatorUsed === "-"
            ? "dash-fingerprint"
            : res.separatorUsed === " "
              ? "space-fingerprint"
              : "raw";
    return finalize(res.bytes, "hex", w, false);
  }

  if (encodingHint === "base64" || encodingHint === "base64url") {
    const res = decodeBase64Body(body, bodyOffset, encodingHint);
    if (!res.ok) {
      return {
        ok: false,
        error: {
          code: res.code,
          explicitAlgorithm: explicitSpec?.canonical,
          position:
            res.badOffset !== undefined
              ? utf16OffsetToPosition(raw, res.badOffset)
              : undefined,
        },
      };
    }
    return finalize(res.bytes, encodingHint, wrapperKind, false);
  }

  // Auto-detection mode
  // Case A: Colon or space separated hex fingerprint (e.g. OpenSSL E3:B0:C4:... or "e3b0 c442")
  if (body.includes(":") || body.includes(" ") || body.includes("\t")) {
    const res = decodeHexBody(body, raw, bodyOffset, true);
    if (!res.ok) {
      return {
        ok: false,
        error: {
          code: res.code,
          explicitAlgorithm: explicitSpec?.canonical,
          position:
            res.badOffset !== undefined
              ? utf16OffsetToPosition(raw, res.badOffset)
              : undefined,
        },
      };
    }
    const w: WrapperKind =
      wrapperKind !== "raw"
        ? wrapperKind
        : res.separatorUsed === ":"
          ? "colon-fingerprint"
          : "space-fingerprint";
    return finalize(res.bytes, "hex", w, false);
  }

  // Case B: Dash-separated hex fingerprint (only when every token is even-length hex)
  if (isDashHexFingerprint(body)) {
    const res = decodeHexBody(body, raw, bodyOffset, true);
    if (res.ok) {
      const w: WrapperKind =
        wrapperKind !== "raw" ? wrapperKind : "dash-fingerprint";
      return finalize(res.bytes, "hex", w, false);
    }
  }

  // Case C: Pure hex characters [0-9a-fA-F]+
  if (isPureHex(body)) {
    // If explicit algorithm expects Base64 byte length (e.g., sha384:<64-char-hex-subset-b64>)
    if (
      explicitSpec &&
      body.length / 2 !== explicitSpec.byteLength &&
      body.length % 4 === 0 &&
      (body.length / 4) * 3 === explicitSpec.byteLength
    ) {
      const b64Res = decodeBase64Body(body, bodyOffset, "base64");
      if (b64Res.ok) {
        return finalize(b64Res.bytes, "base64", wrapperKind, false);
      }
    }

    const res = decodeHexBody(body, raw, bodyOffset, false);
    if (!res.ok) {
      return {
        ok: false,
        error: {
          code: res.code,
          explicitAlgorithm: explicitSpec?.canonical,
          position:
            res.badOffset !== undefined
              ? utf16OffsetToPosition(raw, res.badOffset)
              : undefined,
        },
      };
    }

    // 64-char pure hex is ambiguous with unpadded 48-byte (SHA-384) Base64
    const isAmbiguous64 =
      body.length === 64 &&
      !explicitSpec &&
      !has0xPrefix &&
      wrapperKind === "raw" &&
      STANDARD_HEX_LENGTHS.has(body.length);

    return finalize(
      res.bytes,
      "hex",
      wrapperKind,
      isAmbiguous64,
    );
  }

  // Case D: Base64 or Base64URL (contains non-hex base64 chars such as g-z, G-Z, +, /, -, _, =)
  const hasStdOnly = body.includes("+") || body.includes("/");
  const hasUrlOnly = body.includes("-") || body.includes("_");

  if (hasStdOnly && hasUrlOnly) {
    // Mixed + / with - _ is invalid in both variants; point at first offending char
    const firstUrlIdx = Math.min(
      body.includes("-") ? body.indexOf("-") : body.length,
      body.includes("_") ? body.indexOf("_") : body.length,
    );
    return {
      ok: false,
      error: {
        code: "INVALID_BASE64_CHARACTER",
        explicitAlgorithm: explicitSpec?.canonical,
        position: utf16OffsetToPosition(raw, bodyOffset + firstUrlIdx),
      },
    };
  }

  const chosenVariant: "base64" | "base64url" = hasUrlOnly
    ? "base64url"
    : !body.includes("=") && body.length % 4 !== 0 && !hasStdOnly
      ? "base64url"
      : "base64";

  const b64Res = decodeBase64Body(body, bodyOffset, chosenVariant);
  if (!b64Res.ok) {
    return {
      ok: false,
      error: {
        code: b64Res.code,
        explicitAlgorithm: explicitSpec?.canonical,
        position:
          b64Res.badOffset !== undefined
            ? utf16OffsetToPosition(raw, b64Res.badOffset)
            : undefined,
      },
    };
  }

  return finalize(b64Res.bytes, chosenVariant, wrapperKind, false);
}
