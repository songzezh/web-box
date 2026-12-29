/**
 * @file True-streaming pure local File Checksum engine for T-40 (FEAT-T-40).
 *
 * Architecture & security guarantees:
 * - Reuses zero-dependency pure TypeScript incremental hashers (`StreamingHasher`)
 *   from `src/utils/hashTool/pureCrypto.ts` so all selected algorithms update in a
 *   single chunked read pass with constant O(CHUNK_SIZE) memory.
 * - Uses native Web Crypto (`crypto.subtle.digest`) fast path ONLY for small files
 *   (<= 16 MiB) in secure contexts when all selected algorithms are natively supported.
 * - Handles 0-byte legal empty files accurately (never rejects `file.size === 0`).
 * - Enforces A-013 safety caps before reading, supports immediate `AbortSignal`
 *   cancellation, and catches I/O read errors without emitting truncated hashes.
 * - Zero uploads, zero network requests, zero console logging, zero storage writes.
 */

import {
  bytesToBase64,
  bytesToHexLower,
  bytesToHexUpper,
} from "../hashTool/encoding.ts";
import {
  createPureHasher,
  type StreamingHasher,
} from "../hashTool/pureCrypto.ts";
import { normalizeManifestPath, extractBaseName } from "./manifest.ts";
import {
  CHECKSUM_ALGORITHMS,
  HASH_CHUNK_BYTES,
  MAX_BATCH_FILES,
  MAX_SINGLE_FILE_BYTES,
  MAX_TOTAL_BATCH_BYTES,
  SUBTLE_FAST_PATH_BYTES,
  type BatchComputeOutcome,
  type BatchFileComputedItem,
  type BatchFileInput,
  type ChecksumAlgorithmSpec,
  type ChecksumDigestEntry,
  type ChecksumProgressInfo,
  type ComputeBackend,
  type FileChecksumCapabilities,
  type FileChecksumWarningCode,
  type HashAlgorithmId,
  type SingleFileChecksumOutcome,
} from "./types.ts";

export interface FileChecksumEnv {
  Uint8Array?: unknown;
  Blob?: {
    prototype?: {
      slice?: unknown;
      arrayBuffer?: unknown;
    };
  };
  FileReader?: unknown;
  crypto?: {
    subtle?: {
      digest?: unknown;
    };
  };
  isSecureContext?: boolean;
  Worker?: unknown;
}

export function checkFileChecksumCapabilities(
  env: FileChecksumEnv = globalThis as unknown as FileChecksumEnv,
): FileChecksumCapabilities {
  const hasSubtleCrypto = typeof env.crypto?.subtle?.digest === "function";
  const isSecureContext =
    typeof env.isSecureContext === "boolean"
      ? env.isSecureContext
      : hasSubtleCrypto;

  return {
    hasUint8Array: typeof env.Uint8Array === "function",
    hasBlobSlice: typeof env.Blob?.prototype?.slice === "function",
    hasArrayBuffer: typeof env.Blob?.prototype?.arrayBuffer === "function",
    hasFileReader: typeof env.FileReader === "function",
    hasSubtleCrypto,
    isSecureContext,
    hasWorker: typeof env.Worker === "function",
  };
}

function nowMs(): number {
  return typeof performance !== "undefined" &&
    typeof performance.now === "function"
    ? performance.now()
    : Date.now();
}

function buildDigestEntry(
  spec: ChecksumAlgorithmSpec,
  digestBytes: Uint8Array,
  backend: ComputeBackend,
): ChecksumDigestEntry {
  const b64 = bytesToBase64(digestBytes);
  const sriPrefix = spec.sriPrefix ?? spec.id.toLowerCase().replace(/-/g, "");
  return {
    id: spec.id,
    label: spec.label,
    bits: spec.bits,
    tier: spec.tier,
    backend,
    hexLower: bytesToHexLower(digestBytes),
    hexUpper: bytesToHexUpper(digestBytes),
    base64: b64,
    sri: `${sriPrefix}-${b64}`,
    isStandardSri: spec.sriPrefix !== null,
  };
}

/**
 * Read a Blob/slice into an ArrayBuffer, using `arrayBuffer()` when available
 * and falling back to `FileReader` if needed.
 */
async function readBlobAsArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === "function") {
    return blob.arrayBuffer();
  }
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new Error("READ_FAILED"));
      }
    };
    reader.onerror = () => reject(new Error("READ_FAILED"));
    reader.readAsArrayBuffer(blob);
  });
}

function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

export interface ComputeSingleFileOptions {
  fileName?: string;
  lastModified?: number;
  mimeType?: string;
  algorithms: readonly HashAlgorithmId[];
  maxSingleFileBytes?: number;
  chunkBytes?: number;
  subtleFastPathBytes?: number;
  forcePureTs?: boolean;
  yieldBetweenChunks?: boolean;
  signal?: AbortSignal;
  onProgress?: (info: ChecksumProgressInfo) => void;
}

/**
 * Compute selected checksum algorithms for a single local File/Blob in memory.
 */
export async function computeSingleFileChecksum(
  file: Blob | null | undefined,
  options: ComputeSingleFileOptions,
  capsOverride?: FileChecksumCapabilities,
): Promise<SingleFileChecksumOutcome> {
  const caps = capsOverride ?? checkFileChecksumCapabilities();
  if (!caps.hasUint8Array) {
    return { ok: false, error: { code: "CAPABILITY_UNAVAILABLE" } };
  }
  if (!caps.hasBlobSlice && (!file || typeof file.slice !== "function")) {
    return { ok: false, error: { code: "FILE_API_UNAVAILABLE" } };
  }
  if (
    !caps.hasArrayBuffer &&
    !caps.hasFileReader &&
    (!file || typeof file.arrayBuffer !== "function")
  ) {
    return { ok: false, error: { code: "FILE_API_UNAVAILABLE" } };
  }

  if (!file) {
    return { ok: false, error: { code: "NO_FILE_SELECTED" } };
  }

  const selectedSet = new Set<HashAlgorithmId>(options.algorithms);
  const specs = CHECKSUM_ALGORITHMS.filter((s) => selectedSet.has(s.id));
  if (specs.length === 0) {
    return { ok: false, error: { code: "NO_ALGORITHM_SELECTED" } };
  }

  const maxBytes = options.maxSingleFileBytes ?? MAX_SINGLE_FILE_BYTES;
  if (file.size > maxBytes) {
    return {
      ok: false,
      error: {
        code: "SINGLE_FILE_TOO_LARGE",
        maxBytes,
        actualBytes: file.size,
      },
    };
  }

  if (options.signal?.aborted) {
    return { ok: false, error: { code: "ABORTED" } };
  }

  const fileName =
    options.fileName ??
    ("name" in file && typeof (file as File).name === "string"
      ? (file as File).name
      : "unnamed");
  const lastModified =
    options.lastModified ??
    ("lastModified" in file && typeof (file as File).lastModified === "number"
      ? (file as File).lastModified
      : 0);
  const mimeType = options.mimeType ?? file.type ?? "";

  const startMs = nowMs();
  const warnings: FileChecksumWarningCode[] = [];
  if (file.size === 0) {
    warnings.push("EMPTY_FILE_ZERO_BYTES");
  }
  if (specs.some((s) => s.tier !== "recommended")) {
    warnings.push("WEAK_ALGORITHM_SELECTED");
  }

  const fastPathLimit = options.subtleFastPathBytes ?? SUBTLE_FAST_PATH_BYTES;
  const allWebCryptoSupported = specs.every((s) => s.webCryptoName !== null);
  const canUseSubtleFastPath =
    !options.forcePureTs &&
    caps.hasSubtleCrypto &&
    caps.isSecureContext &&
    allWebCryptoSupported &&
    file.size <= fastPathLimit;

  let usedFallback = false;

  if (canUseSubtleFastPath) {
    let rawBuf: ArrayBuffer;
    try {
      rawBuf = await readBlobAsArrayBuffer(file);
    } catch {
      return { ok: false, error: { code: "FILE_READ_FAILED" } };
    }

    if (options.signal?.aborted) {
      return { ok: false, error: { code: "ABORTED" } };
    }

    const digests: ChecksumDigestEntry[] = [];
    for (const spec of specs) {
      if (options.signal?.aborted) {
        return { ok: false, error: { code: "ABORTED" } };
      }
      try {
        const hashBuf = await globalThis.crypto.subtle.digest(
          spec.webCryptoName!,
          rawBuf,
        );
        digests.push(
          buildDigestEntry(spec, new Uint8Array(hashBuf), "web-crypto"),
        );
      } catch {
        usedFallback = true;
        const hasher = createPureHasher(spec.id);
        hasher.update(new Uint8Array(rawBuf));
        digests.push(buildDigestEntry(spec, hasher.digest(), "pure-ts"));
      }
    }

    const durationMs = Math.max(0, Math.round(nowMs() - startMs));
    options.onProgress?.({
      processedBytes: file.size,
      totalBytes: file.size,
      percent: 100,
      speedBytesPerSec:
        durationMs > 0 ? (file.size / durationMs) * 1000 : file.size,
      currentFileIndex: 0,
      totalFiles: 1,
      currentFileName: fileName,
    });

    if (usedFallback) {
      warnings.push("WEB_CRYPTO_FALLBACK");
    }

    return {
      ok: true,
      data: {
        fileName,
        fileSize: file.size,
        lastModified,
        mimeType,
        digests,
        durationMs,
        usedFallback,
        usedStreaming: false,
        warnings,
      },
    };
  }

  // True chunked streaming path: O(CHUNK_SIZE) constant memory, single disk pass
  const usedStreaming = true;
  if (!caps.hasSubtleCrypto || !caps.isSecureContext) {
    usedFallback = true;
    warnings.push("WEB_CRYPTO_FALLBACK");
  }

  const hashers = new Map<HashAlgorithmId, StreamingHasher>();
  for (const spec of specs) {
    hashers.set(spec.id, createPureHasher(spec.id));
  }

  const chunkSize = Math.max(1, options.chunkBytes ?? HASH_CHUNK_BYTES);
  const totalBytes = file.size;

  if (totalBytes > 0) {
    let offset = 0;
    let lastProgressAt = startMs;

    while (offset < totalBytes) {
      if (options.signal?.aborted) {
        return { ok: false, error: { code: "ABORTED" } };
      }

      const end = Math.min(offset + chunkSize, totalBytes);
      let sliceBuf: ArrayBuffer;
      try {
        sliceBuf = await readBlobAsArrayBuffer(file.slice(offset, end));
      } catch {
        return { ok: false, error: { code: "FILE_READ_FAILED" } };
      }

      if (options.signal?.aborted) {
        return { ok: false, error: { code: "ABORTED" } };
      }

      const chunk = new Uint8Array(sliceBuf);
      // Verify we did not receive a truncated slice due to external file modification
      if (chunk.byteLength !== end - offset) {
        return { ok: false, error: { code: "FILE_READ_FAILED" } };
      }

      for (const hasher of hashers.values()) {
        hasher.update(chunk);
      }

      offset = end;
      const now = nowMs();
      if (offset === totalBytes || now - lastProgressAt >= 60) {
        lastProgressAt = now;
        const elapsedSec = Math.max(0.001, (now - startMs) / 1000);
        options.onProgress?.({
          processedBytes: offset,
          totalBytes,
          percent: Math.min(99, Math.round((offset / totalBytes) * 100)),
          speedBytesPerSec: Math.round(offset / elapsedSec),
          currentFileIndex: 0,
          totalFiles: 1,
          currentFileName: fileName,
        });
      }

      if (options.yieldBetweenChunks && offset < totalBytes) {
        await yieldToEventLoop();
      }
    }
  }

  if (options.signal?.aborted) {
    return { ok: false, error: { code: "ABORTED" } };
  }

  const digests: ChecksumDigestEntry[] = [];
  for (const spec of specs) {
    const hasher = hashers.get(spec.id)!;
    digests.push(buildDigestEntry(spec, hasher.digest(), "pure-ts"));
  }

  const durationMs = Math.max(0, Math.round(nowMs() - startMs));
  options.onProgress?.({
    processedBytes: totalBytes,
    totalBytes,
    percent: 100,
    speedBytesPerSec:
      durationMs > 0
        ? Math.round((totalBytes / durationMs) * 1000)
        : totalBytes,
    currentFileIndex: 0,
    totalFiles: 1,
    currentFileName: fileName,
  });

  return {
    ok: true,
    data: {
      fileName,
      fileSize: totalBytes,
      lastModified,
      mimeType,
      digests,
      durationMs,
      usedFallback,
      usedStreaming,
      warnings,
    },
  };
}

export interface ComputeBatchFilesOptions {
  algorithms: readonly HashAlgorithmId[];
  /** Optional per-file algorithm map (e.g. when BSD manifest specifies per-file algorithms). */
  perFileAlgorithms?: ReadonlyMap<string, readonly HashAlgorithmId[]>;
  maxBatchFiles?: number;
  maxSingleFileBytes?: number;
  maxTotalBatchBytes?: number;
  chunkBytes?: number;
  forcePureTs?: boolean;
  yieldBetweenChunks?: boolean;
  signal?: AbortSignal;
  onProgress?: (info: ChecksumProgressInfo) => void;
}

/**
 * Compute checksums for a batch of local files sequentially with unified progress
 * and A-013 batch count / single-file / total-size limits.
 */
export async function computeBatchFileChecksums(
  files: readonly BatchFileInput[],
  options: ComputeBatchFilesOptions,
  capsOverride?: FileChecksumCapabilities,
): Promise<BatchComputeOutcome> {
  const caps = capsOverride ?? checkFileChecksumCapabilities();
  if (!caps.hasUint8Array) {
    return { ok: false, error: { code: "CAPABILITY_UNAVAILABLE" } };
  }
  if (
    !caps.hasBlobSlice &&
    files.some((f) => typeof f.file.slice !== "function")
  ) {
    return { ok: false, error: { code: "FILE_API_UNAVAILABLE" } };
  }

  const maxFiles = options.maxBatchFiles ?? MAX_BATCH_FILES;
  if (files.length > maxFiles) {
    return {
      ok: false,
      error: {
        code: "BATCH_FILE_COUNT_EXCEEDED",
        maxFiles,
        actualFiles: files.length,
      },
    };
  }

  const maxSingle = options.maxSingleFileBytes ?? MAX_SINGLE_FILE_BYTES;
  const maxTotal = options.maxTotalBatchBytes ?? MAX_TOTAL_BATCH_BYTES;

  let totalBytes = 0;
  for (const item of files) {
    if (item.file.size > maxSingle) {
      return {
        ok: false,
        error: {
          code: "SINGLE_FILE_TOO_LARGE",
          maxBytes: maxSingle,
          actualBytes: item.file.size,
        },
      };
    }
    totalBytes += item.file.size;
  }

  if (totalBytes > maxTotal) {
    return {
      ok: false,
      error: {
        code: "BATCH_TOTAL_TOO_LARGE",
        maxBytes: maxTotal,
        actualBytes: totalBytes,
      },
    };
  }

  if (options.signal?.aborted) {
    return { ok: false, error: { code: "ABORTED" } };
  }

  const startMs = nowMs();
  const items: BatchFileComputedItem[] = [];
  let completedBytes = 0;
  let usedFallback = false;

  for (let i = 0; i < files.length; i += 1) {
    if (options.signal?.aborted) {
      return { ok: false, error: { code: "ABORTED" } };
    }

    const entry = files[i];
    const normalizedPath = normalizeManifestPath(
      entry.relativePath && entry.relativePath.trim()
        ? entry.relativePath
        : entry.name,
    );
    const baseName = extractBaseName(normalizedPath);
    const algos =
      options.perFileAlgorithms?.get(entry.id) ?? options.algorithms;

    const singleOutcome = await computeSingleFileChecksum(
      entry.file,
      {
        fileName: entry.name,
        algorithms: algos,
        maxSingleFileBytes: maxSingle,
        chunkBytes: options.chunkBytes,
        forcePureTs: options.forcePureTs,
        yieldBetweenChunks: options.yieldBetweenChunks,
        signal: options.signal,
        onProgress: (p) => {
          const overallProcessed = completedBytes + p.processedBytes;
          const elapsedSec = Math.max(0.001, (nowMs() - startMs) / 1000);
          const pct =
            totalBytes > 0
              ? Math.min(99, Math.round((overallProcessed / totalBytes) * 100))
              : Math.round(((i + 1) / Math.max(1, files.length)) * 100);
          options.onProgress?.({
            processedBytes: overallProcessed,
            totalBytes,
            percent: pct,
            speedBytesPerSec: Math.round(overallProcessed / elapsedSec),
            currentFileIndex: i,
            totalFiles: files.length,
            currentFileName: entry.name,
          });
        },
      },
      caps,
    );

    if (!singleOutcome.ok) {
      if (singleOutcome.error.code === "ABORTED") {
        return { ok: false, error: { code: "ABORTED" } };
      }
      items.push({
        fileId: entry.id,
        fileName: entry.name,
        normalizedPath,
        baseName,
        fileSize: entry.file.size,
        ok: false,
        digests: [],
        errorCode: singleOutcome.error.code,
        durationMs: 0,
      });
    } else {
      if (singleOutcome.data.usedFallback) {
        usedFallback = true;
      }
      items.push({
        fileId: entry.id,
        fileName: entry.name,
        normalizedPath,
        baseName,
        fileSize: entry.file.size,
        ok: true,
        digests: singleOutcome.data.digests,
        durationMs: singleOutcome.data.durationMs,
      });
    }

    completedBytes += entry.file.size;
  }

  const durationMs = Math.max(0, Math.round(nowMs() - startMs));
  options.onProgress?.({
    processedBytes: totalBytes,
    totalBytes,
    percent: 100,
    speedBytesPerSec:
      durationMs > 0
        ? Math.round((totalBytes / durationMs) * 1000)
        : totalBytes,
    currentFileIndex: Math.max(0, files.length - 1),
    totalFiles: files.length,
    currentFileName: files[files.length - 1]?.name ?? "",
  });

  return {
    ok: true,
    items,
    totalBytes,
    durationMs,
    usedFallback,
  };
}
