/**
 * @file Expected hash normalization, algorithm auto-inference, and constant-time
 * comparison utilities for T-40 File Checksum Verification (FEAT-T-40).
 *
 * Security guarantees:
 * - Zero bare `atob()` / `btoa()` calls.
 * - Constant-time comparison via `timingSafeEqual` (no short-circuiting).
 * - Strict format validation: never silently truncates or misclassifies illegal inputs.
 * - Never embeds raw user input in error structures.
 */

import { bytesToHexLower, timingSafeEqual } from "../hashTool/encoding.ts";
import {
  getChecksumAlgorithmSpec,
  inferAlgorithmsByHexLength,
  type ChecksumDigestEntry,
  type ChecksumOutputFormat,
  type ExpectedHashParseResult,
  type HashAlgorithmId,
  type SingleVerifyResult,
} from "./types.ts";

const BASE64_LOOKUP = new Int16Array(128).fill(-1);
{
  const alphabet =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  for (let i = 0; i < alphabet.length; i += 1) {
    BASE64_LOOKUP[alphabet.charCodeAt(i)] = i;
  }
}

/**
 * Strictly decode standard RFC 4648 Base64 (no bare `atob()`).
 * Returns null if any character or padding is invalid.
 */
export function decodeStandardBase64Strict(input: string): Uint8Array | null {
  const clean = input.trim();
  if (clean.length === 0 || clean.length % 4 !== 0) {
    return null;
  }

  let padding = 0;
  if (clean.endsWith("==")) {
    padding = 2;
  } else if (clean.endsWith("=")) {
    padding = 1;
  }

  const outLen = (clean.length / 4) * 3 - padding;
  if (outLen <= 0) return null;

  const out = new Uint8Array(outLen);
  let outIdx = 0;

  for (let i = 0; i < clean.length; i += 4) {
    const isLast = i + 4 === clean.length;
    const c0 = clean.charCodeAt(i);
    const c1 = clean.charCodeAt(i + 1);
    const c2 = clean.charCodeAt(i + 2);
    const c3 = clean.charCodeAt(i + 3);

    const v0 = c0 < 128 ? BASE64_LOOKUP[c0] : -1;
    const v1 = c1 < 128 ? BASE64_LOOKUP[c1] : -1;
    if (v0 < 0 || v1 < 0) return null;

    const isPad2 = isLast && padding === 2 && c2 === 61;
    const isPad3 = isLast && padding >= 1 && c3 === 61;

    const v2 = isPad2 ? 0 : c2 < 128 ? BASE64_LOOKUP[c2] : -1;
    const v3 = isPad3 ? 0 : c3 < 128 ? BASE64_LOOKUP[c3] : -1;
    if (v2 < 0 || v3 < 0) return null;

    // Validate non-zero trailing bits in padded Base64
    if (isPad2 && (v1 & 0x0f) !== 0) return null;
    if (!isPad2 && isPad3 && (v2 & 0x03) !== 0) return null;

    const triplet = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    out[outIdx++] = (triplet >>> 16) & 0xff;
    if (outIdx < outLen) out[outIdx++] = (triplet >>> 8) & 0xff;
    if (outIdx < outLen) out[outIdx++] = triplet & 0xff;
  }

  return out;
}

/**
 * Normalize an algorithm token (e.g. "sha256", "SHA-256", "md5", "crc32") to HashAlgorithmId.
 */
export function normalizeAlgorithmToken(token: string): HashAlgorithmId | null {
  const key = token
    .trim()
    .toUpperCase()
    .replace(/[\s_-]+/g, "");
  switch (key) {
    case "SHA256":
      return "SHA-256";
    case "SHA384":
      return "SHA-384";
    case "SHA512":
      return "SHA-512";
    case "SHA1":
      return "SHA-1";
    case "MD5":
      return "MD5";
    case "CRC32":
      return "CRC32";
    default:
      return null;
  }
}

const HEX_ONLY_RE = /^[0-9a-fA-F]+$/;
const SRI_RE = /^(sha256|sha384|sha512)-([A-Za-z0-9+/]+=*)$/i;
const BSD_SINGLE_RE =
  /^(SHA-?512|SHA-?384|SHA-?256|SHA-?1|MD5|CRC32)\s*\((.+)\)\s*=\s*([0-9a-fA-F]+)$/i;
const GNU_SINGLE_RE = /^\\?([0-9a-fA-F]{8,128})(?: {2}| \*|\t)(.+)$/;
const ALGO_PREFIX_RE =
  /^(sha-?512|sha-?384|sha-?256|sha-?1|md5|crc32)\s*[:=]\s*(.+)$/i;

/**
 * Normalize and strictly validate a user-pasted expected checksum string.
 * Supports:
 * - Raw Hex (lowercase/uppercase, optional 0x prefix, optional space/colon/hyphen separators)
 * - Algorithm-prefixed Hex (e.g. `sha256:...`, `md5=...`)
 * - Single-line GNU format (`<hex>  <filename>` or `<hex> *<filename>`)
 * - Single-line BSD/OpenSSL format (`SHA256 (<filename>) = <hex>`)
 * - Subresource Integrity format (`sha256-<base64>`, `sha384-<base64>`, `sha512-<base64>`)
 * - Standard Base64 digest matching a supported algorithm byte length
 */
export function parseExpectedHash(raw: string): ExpectedHashParseResult {
  const trimmed = raw.replace(/^\uFEFF/, "").trim();
  if (!trimmed) {
    return { status: "empty" };
  }

  // 1. Subresource Integrity (SRI): sha256-<base64> / sha384-<base64> / sha512-<base64>
  const sriMatch = SRI_RE.exec(trimmed);
  if (sriMatch) {
    const algo = normalizeAlgorithmToken(sriMatch[1])!;
    const spec = getChecksumAlgorithmSpec(algo);
    const decoded = decodeStandardBase64Strict(sriMatch[2]);
    if (!decoded) {
      return {
        status: "invalid",
        reason: "INVALID_BASE64",
        explicitAlgorithm: algo,
      };
    }
    if (decoded.byteLength !== spec.byteLength) {
      return {
        status: "invalid",
        reason: "ALGORITHM_LENGTH_MISMATCH",
        explicitAlgorithm: algo,
        actualHexLength: decoded.byteLength * 2,
        expectedHexLength: spec.hexLength,
      };
    }
    return {
      status: "valid",
      hexLower: bytesToHexLower(decoded),
      inputKind: "sri",
      inferredAlgorithms: [algo],
      explicitAlgorithm: algo,
      extractedFileName: null,
    };
  }

  // 2. Single-line BSD/OpenSSL tag format: SHA256 (file.tar.gz) = <hex>
  const bsdMatch = BSD_SINGLE_RE.exec(trimmed);
  if (bsdMatch) {
    const algo = normalizeAlgorithmToken(bsdMatch[1]);
    const fileName = bsdMatch[2].trim();
    const hex = bsdMatch[3].toLowerCase();
    if (!algo) {
      return { status: "invalid", reason: "INVALID_CHARACTERS" };
    }
    const spec = getChecksumAlgorithmSpec(algo);
    if (hex.length !== spec.hexLength) {
      return {
        status: "invalid",
        reason: "ALGORITHM_LENGTH_MISMATCH",
        explicitAlgorithm: algo,
        actualHexLength: hex.length,
        expectedHexLength: spec.hexLength,
      };
    }
    return {
      status: "valid",
      hexLower: hex,
      inputKind: "bsd-line",
      inferredAlgorithms: [algo],
      explicitAlgorithm: algo,
      extractedFileName: fileName || null,
    };
  }

  // 3. Single-line GNU Coreutils format: <hex>  <filename> or <hex> *<filename>
  const gnuMatch = GNU_SINGLE_RE.exec(trimmed);
  if (gnuMatch) {
    const hex = gnuMatch[1].toLowerCase();
    const fileName = gnuMatch[2].trim();
    const inferred = inferAlgorithmsByHexLength(hex.length);
    if (inferred.length === 0) {
      return {
        status: "invalid",
        reason: "UNSUPPORTED_LENGTH",
        actualHexLength: hex.length,
      };
    }
    return {
      status: "valid",
      hexLower: hex,
      inputKind: "gnu-line",
      inferredAlgorithms: inferred,
      explicitAlgorithm: inferred.length === 1 ? inferred[0] : null,
      extractedFileName: fileName || null,
    };
  }

  // 4. Optional algorithm prefix: sha256:<value> or md5=<value>
  let explicitAlgo: HashAlgorithmId | null = null;
  let body = trimmed;
  const prefixMatch = ALGO_PREFIX_RE.exec(trimmed);
  if (prefixMatch) {
    explicitAlgo = normalizeAlgorithmToken(prefixMatch[1]);
    body = prefixMatch[2].trim();
    if (!body) {
      return {
        status: "invalid",
        reason: "UNSUPPORTED_LENGTH",
        explicitAlgorithm: explicitAlgo ?? undefined,
        actualHexLength: 0,
      };
    }
  }

  // 5. Optional 0x prefix
  let hexCandidate = body;
  const has0xPrefix = /^0x/i.test(hexCandidate);
  if (has0xPrefix) {
    hexCandidate = hexCandidate.slice(2);
  }

  // Allow common hex separators (whitespace, colons, hyphens) if body looks like hex
  const strippedHex = hexCandidate.replace(/[\s:-]+/g, "");
  if (strippedHex.length > 0 && HEX_ONLY_RE.test(strippedHex)) {
    const hexLower = strippedHex.toLowerCase();
    if (explicitAlgo) {
      const spec = getChecksumAlgorithmSpec(explicitAlgo);
      if (hexLower.length !== spec.hexLength) {
        return {
          status: "invalid",
          reason: "ALGORITHM_LENGTH_MISMATCH",
          explicitAlgorithm: explicitAlgo,
          actualHexLength: hexLower.length,
          expectedHexLength: spec.hexLength,
        };
      }
      return {
        status: "valid",
        hexLower,
        inputKind: "hex",
        inferredAlgorithms: [explicitAlgo],
        explicitAlgorithm: explicitAlgo,
        extractedFileName: null,
      };
    }

    const inferred = inferAlgorithmsByHexLength(hexLower.length);
    if (inferred.length === 0) {
      return {
        status: "invalid",
        reason: "UNSUPPORTED_LENGTH",
        actualHexLength: hexLower.length,
      };
    }
    return {
      status: "valid",
      hexLower,
      inputKind: "hex",
      inferredAlgorithms: inferred,
      explicitAlgorithm: null,
      extractedFileName: null,
    };
  }

  // 6. Standard Base64 fallback (only if no 0x prefix)
  if (!has0xPrefix && /^[A-Za-z0-9+/]+=*$/.test(body)) {
    const decoded = decodeStandardBase64Strict(body);
    if (decoded) {
      const hexLower = bytesToHexLower(decoded);
      if (explicitAlgo) {
        const spec = getChecksumAlgorithmSpec(explicitAlgo);
        if (decoded.byteLength !== spec.byteLength) {
          return {
            status: "invalid",
            reason: "ALGORITHM_LENGTH_MISMATCH",
            explicitAlgorithm: explicitAlgo,
            actualHexLength: hexLower.length,
            expectedHexLength: spec.hexLength,
          };
        }
        return {
          status: "valid",
          hexLower,
          inputKind: "base64",
          inferredAlgorithms: [explicitAlgo],
          explicitAlgorithm: explicitAlgo,
          extractedFileName: null,
        };
      }
      const inferred = inferAlgorithmsByHexLength(hexLower.length);
      if (inferred.length > 0) {
        return {
          status: "valid",
          hexLower,
          inputKind: "base64",
          inferredAlgorithms: inferred,
          explicitAlgorithm: null,
          extractedFileName: null,
        };
      }
      return {
        status: "invalid",
        reason: "UNSUPPORTED_LENGTH",
        actualHexLength: hexLower.length,
      };
    }
  }

  return {
    status: "invalid",
    reason: "INVALID_CHARACTERS",
    explicitAlgorithm: explicitAlgo ?? undefined,
  };
}

/**
 * Format a single ChecksumDigestEntry according to the chosen output format.
 */
export function formatChecksumDigest(
  entry: ChecksumDigestEntry,
  format: ChecksumOutputFormat,
): string {
  switch (format) {
    case "hex-upper":
      return entry.hexUpper;
    case "base64":
      return entry.base64;
    case "sri":
      return entry.sri;
    case "hex-lower":
    default:
      return entry.hexLower;
  }
}

/**
 * Verify a user-pasted expected checksum against a single file's computed digests
 * using constant-time comparison (`timingSafeEqual`).
 */
export function verifySingleFileExpected(
  expectedRaw: string,
  digests: readonly ChecksumDigestEntry[],
): SingleVerifyResult {
  const parsed = parseExpectedHash(expectedRaw);

  if (parsed.status === "empty") {
    return {
      status: "idle",
      matchedAlgorithm: null,
      inferredAlgorithms: [],
      missingAlgorithms: [],
      expectedHexLower: null,
      actualHexLower: null,
      extractedFileName: null,
    };
  }

  if (parsed.status === "invalid") {
    return {
      status: "invalid-format",
      matchedAlgorithm: null,
      inferredAlgorithms: [],
      missingAlgorithms: [],
      expectedHexLower: null,
      actualHexLower: null,
      extractedFileName: null,
      invalidReason: parsed.reason,
      explicitAlgorithm: parsed.explicitAlgorithm,
      actualHexLength: parsed.actualHexLength,
      expectedHexLength: parsed.expectedHexLength,
    };
  }

  const computedMap = new Map<HashAlgorithmId, ChecksumDigestEntry>();
  for (const d of digests) {
    computedMap.set(d.id, d);
  }

  const candidateIds = parsed.inferredAlgorithms;
  const availableCandidates = candidateIds.filter((id) => computedMap.has(id));
  const missingAlgorithms = candidateIds.filter((id) => !computedMap.has(id));

  if (digests.length === 0 || availableCandidates.length === 0) {
    return {
      status: "algorithm-missing",
      matchedAlgorithm: null,
      inferredAlgorithms: candidateIds,
      missingAlgorithms,
      expectedHexLower: parsed.hexLower,
      actualHexLower: null,
      extractedFileName: parsed.extractedFileName,
    };
  }

  for (const id of availableCandidates) {
    const computed = computedMap.get(id)!;
    if (timingSafeEqual(parsed.hexLower, computed.hexLower, false)) {
      return {
        status: "matched",
        matchedAlgorithm: id,
        inferredAlgorithms: candidateIds,
        missingAlgorithms: [],
        expectedHexLower: parsed.hexLower,
        actualHexLower: computed.hexLower,
        extractedFileName: parsed.extractedFileName,
      };
    }
  }

  const primaryActual = computedMap.get(availableCandidates[0])!.hexLower;
  return {
    status: "mismatched",
    matchedAlgorithm: null,
    inferredAlgorithms: candidateIds,
    missingAlgorithms,
    expectedHexLower: parsed.hexLower,
    actualHexLower: primaryActual,
    extractedFileName: parsed.extractedFileName,
  };
}

/**
 * Compare two files' computed digest lists using constant-time comparison.
 */
export function compareTwoFileDigests(
  primaryDigests: readonly ChecksumDigestEntry[],
  secondaryDigests: readonly ChecksumDigestEntry[],
): {
  status: "idle" | "identical" | "different";
  comparedAlgorithms: HashAlgorithmId[];
  mismatchedAlgorithms: HashAlgorithmId[];
} {
  if (primaryDigests.length === 0 || secondaryDigests.length === 0) {
    return { status: "idle", comparedAlgorithms: [], mismatchedAlgorithms: [] };
  }

  const secondMap = new Map<HashAlgorithmId, ChecksumDigestEntry>();
  for (const d of secondaryDigests) {
    secondMap.set(d.id, d);
  }

  const comparedAlgorithms: HashAlgorithmId[] = [];
  const mismatchedAlgorithms: HashAlgorithmId[] = [];

  for (const d of primaryDigests) {
    const other = secondMap.get(d.id);
    if (!other) continue;
    comparedAlgorithms.push(d.id);
    if (!timingSafeEqual(d.hexLower, other.hexLower, false)) {
      mismatchedAlgorithms.push(d.id);
    }
  }

  if (comparedAlgorithms.length === 0) {
    return { status: "idle", comparedAlgorithms: [], mismatchedAlgorithms: [] };
  }

  return {
    status: mismatchedAlgorithms.length === 0 ? "identical" : "different",
    comparedAlgorithms,
    mismatchedAlgorithms,
  };
}
