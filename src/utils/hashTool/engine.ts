/**
 * @file Pure local Hash & HMAC computation engine for T-07 (FEAT-T-07).
 *
 * Architecture & security guarantees:
 * - Primary engine: Browser Web Crypto API (`crypto.subtle.digest` / `importKey` + `sign`).
 * - Fallback engine: Zero-dependency pure TypeScript (`pureCrypto.ts`) for MD5, CRC32,
 *   HMAC-MD5, large streaming files, or non-secure contexts where `crypto.subtle` is unavailable.
 * - Zero logging of inputs, digests, or secret keys.
 * - Zero network requests and zero browser persistence.
 * - Zeroes temporary key buffers in `finally` blocks.
 */

import {
  bytesToBase64,
  bytesToHexLower,
  bytesToHexUpper,
  encodeUtf8Strict,
  formatDigestValue,
  parseHexStrict,
} from "./encoding.ts";
import {
  computePureHash,
  computePureHmac,
  createPureHasher,
  type StreamingHasher,
} from "./pureCrypto.ts";
import {
  HASH_ALGORITHMS,
  HASH_FILE_CHUNK_BYTES,
  HMAC_ALGORITHMS,
  MAX_HASH_FILE_BYTES,
  MAX_HASH_TEXT_BYTES,
  MAX_HMAC_KEY_BYTES,
  type AlgorithmDigestResult,
  type ComputeBackend,
  type HashAlgorithmId,
  type HashCapabilities,
  type HashComputeOutcome,
  type HmacAlgorithmId,
  type InputEncoding,
  type OutputFormat,
} from "./types.ts";

export interface CapabilityEnvironment {
  TextEncoder?: unknown;
  Uint8Array?: unknown;
  crypto?: {
    subtle?: {
      digest?: unknown;
      importKey?: unknown;
      sign?: unknown;
    };
  };
  isSecureContext?: boolean;
  File?: unknown;
  Blob?: { prototype?: { arrayBuffer?: unknown } };
  Worker?: unknown;
}

export function checkHashCapabilities(
  env: CapabilityEnvironment = globalThis as unknown as CapabilityEnvironment,
): HashCapabilities {
  const subtle = env.crypto?.subtle;
  const hasSubtleCrypto =
    typeof subtle?.digest === "function" &&
    typeof subtle?.importKey === "function" &&
    typeof subtle?.sign === "function";

  const isSecureContext =
    typeof env.isSecureContext === "boolean"
      ? env.isSecureContext
      : hasSubtleCrypto;

  const hasFileApi =
    typeof env.Blob?.prototype?.arrayBuffer === "function" ||
    typeof env.File === "function";

  return {
    hasTextEncoder: typeof env.TextEncoder === "function",
    hasUint8Array: typeof env.Uint8Array === "function",
    hasSubtleCrypto,
    isSecureContext,
    hasFileApi,
    hasWorker: typeof env.Worker === "function",
  };
}

function toArrayBufferCopy(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function buildDigestResult(
  spec: {
    id: HashAlgorithmId | HmacAlgorithmId;
    label: string;
    bits: number;
    tier: "recommended" | "legacy" | "checksum";
  },
  digestBytes: Uint8Array,
  backend: ComputeBackend,
): AlgorithmDigestResult {
  return {
    id: spec.id,
    label: spec.label,
    bits: spec.bits,
    tier: spec.tier,
    backend,
    hexLower: bytesToHexLower(digestBytes),
    hexUpper: bytesToHexUpper(digestBytes),
    base64: bytesToBase64(digestBytes),
  };
}

function nowMs(): number {
  return typeof performance !== "undefined" &&
    typeof performance.now === "function"
    ? performance.now()
    : Date.now();
}

export interface ComputeTextHashOptions {
  inputEncoding?: InputEncoding;
  algorithms?: readonly HashAlgorithmId[];
  maxBytes?: number;
  forcePureTs?: boolean;
  signal?: AbortSignal;
}

/**
 * Compute all selected hash algorithms for a text or Hex-encoded string.
 */
export async function computeTextHashes(
  input: string,
  options: ComputeTextHashOptions = {},
  capsOverride?: HashCapabilities,
): Promise<HashComputeOutcome> {
  const caps = capsOverride ?? checkHashCapabilities();
  if (!caps.hasTextEncoder || !caps.hasUint8Array) {
    return { ok: false, error: { code: "CAPABILITY_UNAVAILABLE" } };
  }

  if (options.signal?.aborted) {
    return { ok: false, error: { code: "ABORTED" } };
  }

  const maxBytes = options.maxBytes ?? MAX_HASH_TEXT_BYTES;
  const encoding = options.inputEncoding ?? "utf-8";

  const encoded =
    encoding === "hex"
      ? parseHexStrict(input, maxBytes, false)
      : encodeUtf8Strict(input, maxBytes, false);

  if (!encoded.ok) {
    return { ok: false, error: encoded.error };
  }

  return computeBytesHashes(
    encoded.bytes,
    {
      algorithms: options.algorithms,
      forcePureTs: options.forcePureTs,
      signal: options.signal,
    },
    caps,
  );
}

export interface ComputeBytesHashOptions {
  algorithms?: readonly HashAlgorithmId[];
  forcePureTs?: boolean;
  signal?: AbortSignal;
}

/**
 * Compute all selected hash algorithms for an in-memory Uint8Array payload.
 */
export async function computeBytesHashes(
  bytes: Uint8Array,
  options: ComputeBytesHashOptions = {},
  capsOverride?: HashCapabilities,
): Promise<HashComputeOutcome> {
  const caps = capsOverride ?? checkHashCapabilities();
  if (!caps.hasUint8Array) {
    return { ok: false, error: { code: "CAPABILITY_UNAVAILABLE" } };
  }

  const start = nowMs();
  const selectedIds = options.algorithms
    ? new Set<HashAlgorithmId>(options.algorithms)
    : null;
  const specs = selectedIds
    ? HASH_ALGORITHMS.filter((s) => selectedIds.has(s.id))
    : HASH_ALGORITHMS;

  const canUseSubtle = !options.forcePureTs && caps.hasSubtleCrypto;
  let usedFallback = false;
  const results: AlgorithmDigestResult[] = [];

  try {
    const bufferCopy = canUseSubtle ? toArrayBufferCopy(bytes) : null;

    for (const spec of specs) {
      if (options.signal?.aborted) {
        return { ok: false, error: { code: "ABORTED" } };
      }

      if (spec.webCryptoName && canUseSubtle && bufferCopy) {
        try {
          const digestBuf = await globalThis.crypto.subtle.digest(
            spec.webCryptoName,
            bufferCopy,
          );
          results.push(
            buildDigestResult(spec, new Uint8Array(digestBuf), "web-crypto"),
          );
          continue;
        } catch {
          usedFallback = true;
        }
      } else if (spec.webCryptoName && !canUseSubtle) {
        usedFallback = true;
      }

      const pureBytes = computePureHash(spec.id, bytes);
      results.push(buildDigestResult(spec, pureBytes, "pure-ts"));
    }

    if (options.signal?.aborted) {
      return { ok: false, error: { code: "ABORTED" } };
    }

    return {
      ok: true,
      results,
      inputBytes: bytes.byteLength,
      durationMs: Math.max(0, Math.round(nowMs() - start)),
      usedFallback,
    };
  } catch {
    return { ok: false, error: { code: "COMPUTE_FAILED" } };
  }
}

export interface ComputeHmacOptions {
  messageEncoding?: InputEncoding;
  keyEncoding?: InputEncoding;
  algorithms?: readonly HmacAlgorithmId[];
  maxMessageBytes?: number;
  maxKeyBytes?: number;
  forcePureTs?: boolean;
  signal?: AbortSignal;
}

/**
 * Compute HMAC signatures for all selected HMAC algorithms.
 * Rejects empty keys cleanly; clears temporary key buffers in `finally`.
 */
export async function computeHmacs(
  message: string,
  key: string,
  options: ComputeHmacOptions = {},
  capsOverride?: HashCapabilities,
): Promise<HashComputeOutcome> {
  const caps = capsOverride ?? checkHashCapabilities();
  if (!caps.hasTextEncoder || !caps.hasUint8Array) {
    return { ok: false, error: { code: "CAPABILITY_UNAVAILABLE" } };
  }

  if (options.signal?.aborted) {
    return { ok: false, error: { code: "ABORTED" } };
  }

  const keyEncoding = options.keyEncoding ?? "utf-8";
  const maxKeyBytes = options.maxKeyBytes ?? MAX_HMAC_KEY_BYTES;
  const encodedKey =
    keyEncoding === "hex"
      ? parseHexStrict(key, maxKeyBytes, true)
      : encodeUtf8Strict(key, maxKeyBytes, true);

  if (!encodedKey.ok) {
    return { ok: false, error: encodedKey.error };
  }

  if (encodedKey.bytes.byteLength === 0) {
    return { ok: false, error: { code: "EMPTY_KEY" } };
  }

  const messageEncoding = options.messageEncoding ?? "utf-8";
  const maxMessageBytes = options.maxMessageBytes ?? MAX_HASH_TEXT_BYTES;
  const encodedMessage =
    messageEncoding === "hex"
      ? parseHexStrict(message, maxMessageBytes, false)
      : encodeUtf8Strict(message, maxMessageBytes, false);

  if (!encodedMessage.ok) {
    encodedKey.bytes.fill(0);
    return { ok: false, error: encodedMessage.error };
  }

  const start = nowMs();
  const selectedIds = options.algorithms
    ? new Set<HmacAlgorithmId>(options.algorithms)
    : null;
  const specs = selectedIds
    ? HMAC_ALGORITHMS.filter((s) => selectedIds.has(s.id))
    : HMAC_ALGORITHMS;

  const canUseSubtle = !options.forcePureTs && caps.hasSubtleCrypto;
  let usedFallback = false;
  const results: AlgorithmDigestResult[] = [];
  let keyCopy: Uint8Array | null = null;
  let msgCopy: Uint8Array | null = null;

  try {
    if (canUseSubtle) {
      keyCopy = new Uint8Array(encodedKey.bytes.byteLength);
      keyCopy.set(encodedKey.bytes);
      msgCopy = new Uint8Array(encodedMessage.bytes.byteLength);
      msgCopy.set(encodedMessage.bytes);
    }

    for (const spec of specs) {
      if (options.signal?.aborted) {
        return { ok: false, error: { code: "ABORTED" } };
      }

      if (spec.webCryptoHashName && canUseSubtle && keyCopy && msgCopy) {
        try {
          const cryptoKey = await globalThis.crypto.subtle.importKey(
            "raw",
            keyCopy.buffer as ArrayBuffer,
            { name: "HMAC", hash: { name: spec.webCryptoHashName } },
            false,
            ["sign"],
          );
          const macBuf = await globalThis.crypto.subtle.sign(
            "HMAC",
            cryptoKey,
            msgCopy.buffer as ArrayBuffer,
          );
          results.push(
            buildDigestResult(spec, new Uint8Array(macBuf), "web-crypto"),
          );
          continue;
        } catch {
          usedFallback = true;
        }
      } else if (spec.webCryptoHashName && !canUseSubtle) {
        usedFallback = true;
      }

      const macBytes = computePureHmac(
        spec.baseHash,
        encodedKey.bytes,
        encodedMessage.bytes,
      );
      results.push(buildDigestResult(spec, macBytes, "pure-ts"));
    }

    if (options.signal?.aborted) {
      return { ok: false, error: { code: "ABORTED" } };
    }

    return {
      ok: true,
      results,
      inputBytes: encodedMessage.bytes.byteLength,
      durationMs: Math.max(0, Math.round(nowMs() - start)),
      usedFallback,
    };
  } catch {
    return { ok: false, error: { code: "COMPUTE_FAILED" } };
  } finally {
    encodedKey.bytes.fill(0);
    if (keyCopy) keyCopy.fill(0);
    if (msgCopy) msgCopy.fill(0);
  }
}

export interface ComputeFileHashOptions {
  algorithms?: readonly HashAlgorithmId[];
  maxFileBytes?: number;
  chunkBytes?: number;
  signal?: AbortSignal;
  onProgress?: (percent: number) => void;
  forcePureTs?: boolean;
}

const SUBTLE_DIRECT_FILE_THRESHOLD = 8 * 1024 * 1024; // 8 MiB

/**
 * Compute all selected hash algorithms for a local Blob / File in memory.
 * - Enforces A-013 file size limit before reading.
 * - Uses Web Crypto for files <= 8 MiB when available.
 * - Uses O(1)-memory chunked streaming for larger files or non-HTTPS fallback,
 *   emitting progress percentages and supporting immediate AbortSignal cancellation.
 */
export async function computeFileHashes(
  file: Blob,
  options: ComputeFileHashOptions = {},
  capsOverride?: HashCapabilities,
): Promise<HashComputeOutcome> {
  const caps = capsOverride ?? checkHashCapabilities();
  if (!caps.hasUint8Array) {
    return { ok: false, error: { code: "CAPABILITY_UNAVAILABLE" } };
  }
  if (!caps.hasFileApi && typeof file.arrayBuffer !== "function") {
    return { ok: false, error: { code: "FILE_API_UNAVAILABLE" } };
  }

  const maxFileBytes = options.maxFileBytes ?? MAX_HASH_FILE_BYTES;
  if (file.size > maxFileBytes) {
    return {
      ok: false,
      error: {
        code: "FILE_TOO_LARGE",
        maxBytes: maxFileBytes,
        actualBytes: file.size,
      },
    };
  }

  if (options.signal?.aborted) {
    return { ok: false, error: { code: "ABORTED" } };
  }

  const start = nowMs();
  const canUseSubtleDirect =
    !options.forcePureTs &&
    caps.hasSubtleCrypto &&
    file.size <= SUBTLE_DIRECT_FILE_THRESHOLD;

  try {
    if (canUseSubtleDirect) {
      options.onProgress?.(10);
      const buf = await file.arrayBuffer();
      if (options.signal?.aborted) {
        return { ok: false, error: { code: "ABORTED" } };
      }
      options.onProgress?.(55);
      const outcome = await computeBytesHashes(
        new Uint8Array(buf),
        {
          algorithms: options.algorithms,
          forcePureTs: options.forcePureTs,
          signal: options.signal,
        },
        caps,
      );
      if (outcome.ok) {
        options.onProgress?.(100);
      }
      return outcome;
    }

    const selectedIds = options.algorithms
      ? new Set<HashAlgorithmId>(options.algorithms)
      : null;
    const specs = selectedIds
      ? HASH_ALGORITHMS.filter((s) => selectedIds.has(s.id))
      : HASH_ALGORITHMS;

    const hashers = new Map<HashAlgorithmId, StreamingHasher>();
    for (const spec of specs) {
      hashers.set(spec.id, createPureHasher(spec.id));
    }

    const chunkSize = options.chunkBytes ?? HASH_FILE_CHUNK_BYTES;
    const totalSize = file.size;

    if (totalSize === 0) {
      options.onProgress?.(100);
    } else {
      let offset = 0;
      while (offset < totalSize) {
        if (options.signal?.aborted) {
          return { ok: false, error: { code: "ABORTED" } };
        }
        const end = Math.min(offset + chunkSize, totalSize);
        const sliceBuf = await file.slice(offset, end).arrayBuffer();
        if (options.signal?.aborted) {
          return { ok: false, error: { code: "ABORTED" } };
        }
        const chunk = new Uint8Array(sliceBuf);
        for (const hasher of hashers.values()) {
          hasher.update(chunk);
        }
        offset = end;
        const pct = Math.min(99, Math.round((offset / totalSize) * 100));
        options.onProgress?.(pct);
      }
    }

    const results: AlgorithmDigestResult[] = [];
    for (const spec of specs) {
      const hasher = hashers.get(spec.id)!;
      results.push(buildDigestResult(spec, hasher.digest(), "pure-ts"));
    }

    options.onProgress?.(100);

    return {
      ok: true,
      results,
      inputBytes: totalSize,
      durationMs: Math.max(0, Math.round(nowMs() - start)),
      usedFallback: !caps.hasSubtleCrypto,
    };
  } catch {
    return { ok: false, error: { code: "COMPUTE_FAILED" } };
  }
}

/**
 * Format computed digests for clipboard "Copy All" or local checksum file export.
 */
export function formatAllDigestsText(
  results: readonly AlgorithmDigestResult[],
  format: OutputFormat,
  fileName?: string,
): string {
  const lines: string[] = [];
  if (fileName) {
    lines.push(`# File: ${fileName}`);
  }
  for (const item of results) {
    const val = formatDigestValue(item, format);
    lines.push(`${item.label}: ${val}`);
  }
  return lines.join("\n");
}

/**
 * Format a GNU/BSD-compatible `.sha256` checksum line when SHA-256 is present.
 */
export function formatSha256ChecksumFile(
  results: readonly AlgorithmDigestResult[],
  format: OutputFormat,
  fileName?: string,
): string | null {
  const sha256 = results.find(
    (r) => r.id === "SHA-256" || r.id === "HMAC-SHA256",
  );
  if (!sha256) return null;
  const val = formatDigestValue(sha256, format);
  return fileName ? `${val}  ${fileName}\n` : `${val}\n`;
}
