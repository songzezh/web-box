/**
 * @file Pure local HMAC computation engine for T-39 HMAC Calculator (FEAT-T-39).
 *
 * Architecture & security guarantees:
 * - Primary engine: Browser Web Crypto API (`crypto.subtle.importKey` + `crypto.subtle.sign`)
 *   when in a secure context and algorithm is natively supported.
 * - Fallback engine: Reuses verified zero-dependency pure TypeScript RFC 2104 & hash
 *   primitives from `src/utils/hashTool/pureCrypto.ts` (zero duplicate crypto code)
 *   for HMAC-MD5, non-HTTPS contexts, or chunked streaming of large local files.
 * - Rejects empty secret keys (`EMPTY_SECRET_KEY`) before calling Web Crypto to prevent
 *   unhandled `DataError`.
 * - Random key generation uses ONLY `crypto.getRandomValues` (strict CSPRNG).
 * - Zero network requests, zero browser persistence, zero console logging of secrets,
 *   and zeroing of temporary key buffers in `finally` blocks.
 */

import {
  computePureHash,
  computePureHmac,
  createPureHasher,
  type StreamingHasher,
} from "../hashTool/pureCrypto.ts";
import {
  bytesToBase64,
  bytesToBase64Url,
  bytesToHexLower,
  bytesToHexUpper,
  decodeHmacInput,
  formatHmacDigest,
} from "./encoding.ts";
import {
  HMAC_FILE_CHUNK_BYTES,
  HMAC_TOOL_ALGORITHMS,
  HMAC_WEAK_KEY_THRESHOLD_BYTES,
  MAX_HMAC_FILE_BYTES,
  MAX_HMAC_KEY_BYTES,
  MAX_HMAC_TEXT_BYTES,
  type HmacAlgorithmDigest,
  type HmacAlgorithmId,
  type HmacAlgorithmSelection,
  type HmacAlgorithmSpec,
  type HmacCapabilities,
  type HmacComputeBackend,
  type HmacComputeOutcome,
  type HmacInputEncoding,
  type HmacLineEnding,
  type HmacOutputEncoding,
  type HmacWarningCode,
  type RandomKeyOutcome,
} from "./types.ts";

export interface HmacCapabilityEnvironment {
  TextEncoder?: unknown;
  Uint8Array?: unknown;
  crypto?: {
    getRandomValues?: unknown;
    subtle?: {
      importKey?: unknown;
      sign?: unknown;
    };
  };
  isSecureContext?: boolean;
  File?: unknown;
  Blob?: { prototype?: { arrayBuffer?: unknown } };
  Worker?: unknown;
}

export function checkHmacCapabilities(
  env: HmacCapabilityEnvironment = globalThis as unknown as HmacCapabilityEnvironment,
): HmacCapabilities {
  const subtle = env.crypto?.subtle;
  const hasSubtleCrypto =
    typeof subtle?.importKey === "function" &&
    typeof subtle?.sign === "function";

  const isSecureContext =
    typeof env.isSecureContext === "boolean"
      ? env.isSecureContext
      : hasSubtleCrypto;

  const hasGetRandomValues = typeof env.crypto?.getRandomValues === "function";

  const hasFileApi =
    typeof env.Blob?.prototype?.arrayBuffer === "function" ||
    typeof env.File === "function";

  return {
    hasTextEncoder: typeof env.TextEncoder === "function",
    hasUint8Array: typeof env.Uint8Array === "function",
    hasSubtleCrypto,
    isSecureContext,
    hasGetRandomValues,
    hasFileApi,
    hasWorker: typeof env.Worker === "function",
  };
}

/**
 * Generate a cryptographically secure random secret key using ONLY `crypto.getRandomValues`.
 * Strictly fails closed when CSPRNG is unavailable.
 */
export function generateRandomKey(
  byteLength = 32,
  encoding: "hex" | "base64" = "hex",
  env: HmacCapabilityEnvironment = globalThis as unknown as HmacCapabilityEnvironment,
): RandomKeyOutcome {
  const getRandomValues = env.crypto?.getRandomValues;
  if (typeof getRandomValues !== "function") {
    return {
      ok: false,
      error: {
        code: "CSPRNG_UNAVAILABLE",
        field: "key",
      },
    };
  }

  const safeLen = Math.max(1, Math.min(MAX_HMAC_KEY_BYTES, Math.floor(byteLength)));
  const buf = new Uint8Array(safeLen);
  try {
    (getRandomValues as (arr: Uint8Array) => Uint8Array).call(env.crypto, buf);
    const key = encoding === "base64" ? bytesToBase64(buf) : bytesToHexLower(buf);
    return {
      ok: true,
      key,
      bytes: safeLen,
      encoding,
    };
  } catch {
    return {
      ok: false,
      error: {
        code: "CSPRNG_UNAVAILABLE",
        field: "key",
      },
    };
  } finally {
    buf.fill(0);
  }
}

function nowMs(): number {
  return typeof performance !== "undefined" &&
    typeof performance.now === "function"
    ? performance.now()
    : Date.now();
}

function resolveTargetSpecs(
  selection: HmacAlgorithmSelection | readonly HmacAlgorithmId[] | undefined,
): readonly HmacAlgorithmSpec[] {
  if (!selection || selection === "ALL") {
    return HMAC_TOOL_ALGORITHMS;
  }
  if (Array.isArray(selection)) {
    const allowed = new Set<HmacAlgorithmId>(selection);
    return HMAC_TOOL_ALGORITHMS.filter((s) => allowed.has(s.id));
  }
  const found = HMAC_TOOL_ALGORITHMS.find((s) => s.id === selection);
  return found ? [found] : [HMAC_TOOL_ALGORITHMS[0]];
}

function buildDigest(
  spec: HmacAlgorithmSpec,
  digestBytes: Uint8Array,
  backend: HmacComputeBackend,
): HmacAlgorithmDigest {
  return {
    id: spec.id,
    label: spec.label,
    bits: spec.bits,
    outputBytes: spec.outputBytes,
    blockSize: spec.blockSize,
    tier: spec.tier,
    backend,
    digestBytes,
    hexLower: bytesToHexLower(digestBytes),
    hexUpper: bytesToHexUpper(digestBytes),
    base64: bytesToBase64(digestBytes),
    base64url: bytesToBase64Url(digestBytes),
  };
}

function collectWarnings(
  specs: readonly HmacAlgorithmSpec[],
  keyBytesLength: number,
  bomDetected: boolean,
  usedFallback: boolean,
): HmacWarningCode[] {
  const warnings: HmacWarningCode[] = [];
  if (specs.some((s) => s.tier === "legacy")) {
    warnings.push("LEGACY_ALGORITHM");
  }
  if (keyBytesLength > 0 && keyBytesLength < HMAC_WEAK_KEY_THRESHOLD_BYTES) {
    warnings.push("WEAK_KEY_LENGTH");
  }
  if (bomDetected) {
    warnings.push("UTF8_BOM_DETECTED");
  }
  if (usedFallback) {
    warnings.push("WEB_CRYPTO_FALLBACK");
  }
  return warnings;
}

/**
 * Streaming RFC 2104 HMAC wrapper built on top of `createPureHasher` from `hashTool`.
 * Allows O(1)-memory chunked HMAC computation for large local files without duplicating
 * any cryptographic hash primitive.
 */
class StreamingHmac {
  private readonly spec: HmacAlgorithmSpec;
  private readonly inner: StreamingHasher;
  private readonly opad: Uint8Array;

  constructor(spec: HmacAlgorithmSpec, keyBytes: Uint8Array) {
    this.spec = spec;
    const blockSize = spec.blockSize;
    const keyBlock = new Uint8Array(blockSize);
    const ipad = new Uint8Array(blockSize);
    this.opad = new Uint8Array(blockSize);

    try {
      if (keyBytes.length > blockSize) {
        const hashedKey = computePureHash(spec.baseHash, keyBytes);
        keyBlock.set(hashedKey);
        hashedKey.fill(0);
      } else {
        keyBlock.set(keyBytes);
      }

      for (let i = 0; i < blockSize; i += 1) {
        ipad[i] = keyBlock[i] ^ 0x36;
        this.opad[i] = keyBlock[i] ^ 0x5c;
      }

      this.inner = createPureHasher(spec.baseHash);
      this.inner.update(ipad);
    } finally {
      keyBlock.fill(0);
      ipad.fill(0);
    }
  }

  update(chunk: Uint8Array): void {
    this.inner.update(chunk);
  }

  digest(): Uint8Array {
    const innerDigest = this.inner.digest();
    try {
      const outer = createPureHasher(this.spec.baseHash);
      outer.update(this.opad);
      outer.update(innerDigest);
      return outer.digest();
    } finally {
      innerDigest.fill(0);
      this.opad.fill(0);
    }
  }

  dispose(): void {
    this.opad.fill(0);
  }
}

export interface ComputeHmacTextOptions {
  algorithm?: HmacAlgorithmSelection | readonly HmacAlgorithmId[];
  keyEncoding?: HmacInputEncoding;
  messageEncoding?: HmacInputEncoding;
  lineEnding?: HmacLineEnding;
  maxKeyBytes?: number;
  maxMessageBytes?: number;
  forcePureTs?: boolean;
  signal?: AbortSignal;
}

/**
 * Compute HMAC signature(s) for a text / Hex / Base64 message and key.
 */
export async function computeHmacText(
  message: string,
  key: string,
  options: ComputeHmacTextOptions = {},
  capsOverride?: HmacCapabilities,
): Promise<HmacComputeOutcome> {
  const caps = capsOverride ?? checkHmacCapabilities();
  if (!caps.hasTextEncoder || !caps.hasUint8Array) {
    return {
      ok: false,
      error: { code: "CAPABILITY_UNAVAILABLE", field: "general" },
    };
  }

  if (options.signal?.aborted) {
    return { ok: false, error: { code: "ABORTED", field: "general" } };
  }

  const keyEncoding = options.keyEncoding ?? "utf-8";
  const maxKeyBytes = options.maxKeyBytes ?? MAX_HMAC_KEY_BYTES;
  const decodedKey = decodeHmacInput(key, keyEncoding, maxKeyBytes, "key");
  if (!decodedKey.ok) {
    return { ok: false, error: decodedKey.error };
  }

  // Prevent Web Crypto DataError on 0-byte secret key
  if (decodedKey.bytes.byteLength === 0) {
    return {
      ok: false,
      error: { code: "EMPTY_SECRET_KEY", field: "key" },
    };
  }

  const messageEncoding = options.messageEncoding ?? "utf-8";
  const maxMessageBytes = options.maxMessageBytes ?? MAX_HMAC_TEXT_BYTES;
  const lineEnding = options.lineEnding ?? "lf";
  const decodedMessage = decodeHmacInput(
    message,
    messageEncoding,
    maxMessageBytes,
    "message",
    messageEncoding === "utf-8" ? lineEnding : undefined,
  );

  if (!decodedMessage.ok) {
    decodedKey.bytes.fill(0);
    return { ok: false, error: decodedMessage.error };
  }

  const start = nowMs();
  const specs = resolveTargetSpecs(options.algorithm);
  const canUseSubtle =
    !options.forcePureTs && caps.hasSubtleCrypto && caps.isSecureContext;

  let usedFallback = false;
  const results: HmacAlgorithmDigest[] = [];
  let keyCopy: Uint8Array | null = null;
  let msgCopy: Uint8Array | null = null;

  try {
    if (canUseSubtle) {
      keyCopy = new Uint8Array(decodedKey.bytes.byteLength);
      keyCopy.set(decodedKey.bytes);
      msgCopy = new Uint8Array(decodedMessage.bytes.byteLength);
      msgCopy.set(decodedMessage.bytes);
    }

    for (const spec of specs) {
      if (options.signal?.aborted) {
        return { ok: false, error: { code: "ABORTED", field: "general" } };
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
          results.push(buildDigest(spec, new Uint8Array(macBuf), "web-crypto"));
          continue;
        } catch {
          usedFallback = true;
        }
      } else if (spec.webCryptoHashName && !canUseSubtle) {
        usedFallback = true;
      }

      const macBytes = computePureHmac(
        spec.baseHash,
        decodedKey.bytes,
        decodedMessage.bytes,
      );
      results.push(buildDigest(spec, macBytes, "pure-ts"));
    }

    if (options.signal?.aborted) {
      return { ok: false, error: { code: "ABORTED", field: "general" } };
    }

    const bomDetected = decodedKey.hasBom || decodedMessage.hasBom;
    const keyBytesLen = decodedKey.bytes.byteLength;
    const messageBytesLen = decodedMessage.bytes.byteLength;

    return {
      ok: true,
      results,
      keyBytes: keyBytesLen,
      messageBytes: messageBytesLen,
      durationMs: Math.max(0, Math.round(nowMs() - start)),
      usedFallback,
      warnings: collectWarnings(specs, keyBytesLen, bomDetected, usedFallback),
      bomDetected,
    };
  } catch {
    return {
      ok: false,
      error: { code: "COMPUTE_FAILED", field: "general" },
    };
  } finally {
    decodedKey.bytes.fill(0);
    if (keyCopy) keyCopy.fill(0);
    if (msgCopy) msgCopy.fill(0);
  }
}

export interface ComputeHmacFileOptions {
  algorithm?: HmacAlgorithmSelection | readonly HmacAlgorithmId[];
  keyEncoding?: HmacInputEncoding;
  maxKeyBytes?: number;
  maxFileBytes?: number;
  chunkBytes?: number;
  forcePureTs?: boolean;
  signal?: AbortSignal;
  onProgress?: (percent: number) => void;
}

const SUBTLE_DIRECT_FILE_THRESHOLD = 8 * 1024 * 1024; // 8 MiB

/**
 * Compute HMAC signature(s) for a local File/Blob in memory.
 * - Validates key and A-013 file size limit before reading.
 * - Uses Web Crypto directly for small files (<= 8 MiB) when available.
 * - Uses O(1)-memory chunked StreamingHmac for larger files or non-HTTPS fallback,
 *   reporting progress percentages and honoring AbortSignal cancellation.
 */
export async function computeHmacFile(
  file: Blob,
  key: string,
  options: ComputeHmacFileOptions = {},
  capsOverride?: HmacCapabilities,
): Promise<HmacComputeOutcome> {
  const caps = capsOverride ?? checkHmacCapabilities();
  if (!caps.hasTextEncoder || !caps.hasUint8Array) {
    return {
      ok: false,
      error: { code: "CAPABILITY_UNAVAILABLE", field: "general" },
    };
  }
  if (!caps.hasFileApi && typeof file.arrayBuffer !== "function") {
    return {
      ok: false,
      error: { code: "FILE_API_UNAVAILABLE", field: "file" },
    };
  }

  const maxFileBytes = options.maxFileBytes ?? MAX_HMAC_FILE_BYTES;
  if (file.size > maxFileBytes) {
    return {
      ok: false,
      error: {
        code: "FILE_TOO_LARGE",
        field: "file",
        maxBytes: maxFileBytes,
        actualBytes: file.size,
      },
    };
  }

  const keyEncoding = options.keyEncoding ?? "utf-8";
  const maxKeyBytes = options.maxKeyBytes ?? MAX_HMAC_KEY_BYTES;
  const decodedKey = decodeHmacInput(key, keyEncoding, maxKeyBytes, "key");
  if (!decodedKey.ok) {
    return { ok: false, error: decodedKey.error };
  }

  if (decodedKey.bytes.byteLength === 0) {
    return {
      ok: false,
      error: { code: "EMPTY_SECRET_KEY", field: "key" },
    };
  }

  if (options.signal?.aborted) {
    decodedKey.bytes.fill(0);
    return { ok: false, error: { code: "ABORTED", field: "general" } };
  }

  const start = nowMs();
  const specs = resolveTargetSpecs(options.algorithm);
  const keyBytesLen = decodedKey.bytes.byteLength;
  const canUseSubtleDirect =
    !options.forcePureTs &&
    caps.hasSubtleCrypto &&
    caps.isSecureContext &&
    file.size <= SUBTLE_DIRECT_FILE_THRESHOLD;

  let keyCopy: Uint8Array | null = null;
  let streamingInstances: StreamingHmac[] = [];

  try {
    if (canUseSubtleDirect) {
      options.onProgress?.(10);
      const buf = await file.arrayBuffer();
      if (options.signal?.aborted) {
        return { ok: false, error: { code: "ABORTED", field: "general" } };
      }
      options.onProgress?.(55);
      const fileBytes = new Uint8Array(buf);
      keyCopy = new Uint8Array(decodedKey.bytes.byteLength);
      keyCopy.set(decodedKey.bytes);

      let usedFallback = false;
      const results: HmacAlgorithmDigest[] = [];

      for (const spec of specs) {
        if (options.signal?.aborted) {
          return { ok: false, error: { code: "ABORTED", field: "general" } };
        }
        if (spec.webCryptoHashName) {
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
              buf,
            );
            results.push(buildDigest(spec, new Uint8Array(macBuf), "web-crypto"));
            continue;
          } catch {
            usedFallback = true;
          }
        }
        const macBytes = computePureHmac(spec.baseHash, decodedKey.bytes, fileBytes);
        results.push(buildDigest(spec, macBytes, "pure-ts"));
      }

      options.onProgress?.(100);
      return {
        ok: true,
        results,
        keyBytes: keyBytesLen,
        messageBytes: file.size,
        durationMs: Math.max(0, Math.round(nowMs() - start)),
        usedFallback,
        warnings: collectWarnings(specs, keyBytesLen, decodedKey.hasBom, usedFallback),
        bomDetected: decodedKey.hasBom,
      };
    }

    // Chunked streaming pure-TS RFC 2104 HMAC
    streamingInstances = specs.map((spec) => new StreamingHmac(spec, decodedKey.bytes));
    const chunkSize = options.chunkBytes ?? HMAC_FILE_CHUNK_BYTES;
    const totalSize = file.size;

    if (totalSize === 0) {
      options.onProgress?.(100);
    } else {
      let offset = 0;
      while (offset < totalSize) {
        if (options.signal?.aborted) {
          return { ok: false, error: { code: "ABORTED", field: "general" } };
        }
        const end = Math.min(offset + chunkSize, totalSize);
        const sliceBuf = await file.slice(offset, end).arrayBuffer();
        if (options.signal?.aborted) {
          return { ok: false, error: { code: "ABORTED", field: "general" } };
        }
        const chunk = new Uint8Array(sliceBuf);
        for (const inst of streamingInstances) {
          inst.update(chunk);
        }
        offset = end;
        options.onProgress?.(Math.min(99, Math.round((offset / totalSize) * 100)));
      }
    }

    const results: HmacAlgorithmDigest[] = specs.map((spec, idx) =>
      buildDigest(spec, streamingInstances[idx].digest(), "pure-ts"),
    );

    options.onProgress?.(100);
    const usedFallback = !caps.hasSubtleCrypto || !caps.isSecureContext;

    return {
      ok: true,
      results,
      keyBytes: keyBytesLen,
      messageBytes: totalSize,
      durationMs: Math.max(0, Math.round(nowMs() - start)),
      usedFallback,
      warnings: collectWarnings(specs, keyBytesLen, decodedKey.hasBom, usedFallback),
      bomDetected: decodedKey.hasBom,
    };
  } catch {
    return {
      ok: false,
      error: { code: "COMPUTE_FAILED", field: "general" },
    };
  } finally {
    decodedKey.bytes.fill(0);
    if (keyCopy) keyCopy.fill(0);
    for (const inst of streamingInstances) {
      inst.dispose();
    }
  }
}

/**
 * Format HMAC signature(s) for local `.txt` export (no BOM, NEVER includes secret key or message).
 */
export function formatHmacExportText(
  results: readonly HmacAlgorithmDigest[],
  outputEncoding: HmacOutputEncoding,
  fileName?: string,
): string {
  const lines: string[] = [];
  if (fileName) {
    lines.push(`# File: ${fileName}`);
  }
  lines.push(`# Format: ${outputEncoding}`);
  for (const item of results) {
    lines.push(`${item.label}: ${formatHmacDigest(item, outputEncoding)}`);
  }
  return `${lines.join("\n")}\n`;
}
