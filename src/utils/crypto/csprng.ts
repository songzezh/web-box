/**
 * @file Shared Web Crypto CSPRNG primitives for security tools (T-09, T-41, etc.).
 *
 * Security invariants:
 * - Exclusively uses Web Crypto API (`crypto.getRandomValues`).
 * - Strictly zero non-cryptographic PRNG fallback.
 * - Unbiased integer sampling via 32-bit rejection sampling (zero modulo bias).
 * - Unbiased Fisher-Yates shuffle & O(k) partial Fisher-Yates without-replacement sampling.
 */

export interface CryptoProvider {
  getRandomValues(array: Uint32Array<ArrayBuffer>): Uint32Array<ArrayBuffer>;
}

export interface ByteCryptoProvider {
  getRandomValues(array: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer>;
}

export interface RandomCryptoProvider {
  getRandomValues(array: Uint32Array<ArrayBuffer>): Uint32Array<ArrayBuffer>;
  getRandomValues(array: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer>;
}

export interface CsprngCapability {
  available: boolean;
}

const UINT32_RANGE = 0x100000000; // 2^32

export class CsprngUnavailableError extends Error {
  constructor() {
    super("CRYPTO_UNAVAILABLE");
    this.name = "CsprngUnavailableError";
  }
}

export class CsprngRuntimeError extends Error {
  constructor() {
    super("CSPRNG_FAILED");
    this.name = "CsprngRuntimeError";
  }
}

function resolveCryptoProvider<T extends { getRandomValues: unknown }>(
  provider?: T | null,
): T | null {
  if (provider !== undefined) {
    return provider;
  }
  if (
    typeof globalThis !== "undefined" &&
    globalThis.crypto &&
    typeof globalThis.crypto.getRandomValues === "function"
  ) {
    return globalThis.crypto as unknown as T;
  }
  return null;
}

/**
 * Probe whether browser Web Crypto CSPRNG (`crypto.getRandomValues`) is available.
 */
export function checkCsprngCapability(
  provider?: CryptoProvider | ByteCryptoProvider | RandomCryptoProvider | null,
): CsprngCapability {
  const target = resolveCryptoProvider(provider);
  return {
    available: Boolean(target && typeof target.getRandomValues === "function"),
  };
}

/**
 * Sample an unbiased integer in `[0, maxExclusive)` using 32-bit rejection sampling.
 * Discards values `>= Math.floor(2^32 / maxExclusive) * maxExclusive` to eliminate modulo bias.
 */
export function csprngRandomInt(
  maxExclusive: number,
  provider?: CryptoProvider | null,
): number {
  if (
    !Number.isInteger(maxExclusive) ||
    maxExclusive < 1 ||
    maxExclusive > UINT32_RANGE
  ) {
    throw new RangeError("maxExclusive must be an integer in [1, 2^32]");
  }
  const target = resolveCryptoProvider(provider);
  if (!target || typeof target.getRandomValues !== "function") {
    throw new CsprngUnavailableError();
  }
  if (maxExclusive === 1) {
    return 0;
  }

  const limit = Math.floor(UINT32_RANGE / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);

  while (true) {
    try {
      target.getRandomValues(buf);
    } catch {
      throw new CsprngRuntimeError();
    }
    const value = buf[0];
    if (value < limit) {
      return value % maxExclusive;
    }
  }
}

/**
 * Return a new array shuffled uniformly via CSPRNG-driven Fisher-Yates.
 */
export function csprngShuffle<T>(
  items: readonly T[],
  provider?: CryptoProvider | null,
): T[] {
  const result = items.slice();
  if (result.length <= 1) {
    // Still verify capability so missing CSPRNG always fails closed
    const cap = checkCsprngCapability(provider);
    if (!cap.available) {
      throw new CsprngUnavailableError();
    }
    return result;
  }

  for (let i = result.length - 1; i >= 1; i--) {
    const j = csprngRandomInt(i + 1, provider);
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }
  return result;
}

/**
 * Sample `count` distinct indices uniformly from `[0, populationSize)` without replacement
 * using sparse Partial Fisher-Yates in O(count) time and O(count) memory.
 * Avoids copying or shuffling large wordlists (e.g., 7,776 or 50,000 entries).
 */
export function csprngSampleUniqueIndices(
  populationSize: number,
  count: number,
  provider?: CryptoProvider | null,
): number[] {
  if (
    !Number.isInteger(populationSize) ||
    populationSize < 0 ||
    populationSize > UINT32_RANGE
  ) {
    throw new RangeError("populationSize must be an integer in [0, 2^32]");
  }
  if (!Number.isInteger(count) || count < 0 || count > populationSize) {
    throw new RangeError("count must be an integer in [0, populationSize]");
  }

  const cap = checkCsprngCapability(provider);
  if (!cap.available) {
    throw new CsprngUnavailableError();
  }
  if (count === 0) {
    return [];
  }

  // Sparse swap map representing virtual array positions mutated during partial Fisher-Yates
  const swaps = new Map<number, number>();
  const sampled: number[] = [];

  for (let i = 0; i < count; i++) {
    const remaining = populationSize - i;
    const j = i + csprngRandomInt(remaining, provider);
    const valAtJ = swaps.get(j) ?? j;
    const valAtI = swaps.get(i) ?? i;
    swaps.set(j, valAtI);
    sampled.push(valAtJ);
  }

  return sampled;
}

/**
 * Fill a fresh `Uint8Array` of `byteLength` cryptographically secure random bytes.
 * Chunks requests to stay strictly within the Web Crypto 65,536-byte per-call quota.
 */
export function csprngRandomBytes(
  byteLength: number,
  provider?: ByteCryptoProvider | RandomCryptoProvider | null,
): Uint8Array {
  if (!Number.isInteger(byteLength) || byteLength < 0) {
    throw new RangeError("byteLength must be a non-negative integer");
  }
  const target = resolveCryptoProvider<ByteCryptoProvider>(provider);
  if (!target || typeof target.getRandomValues !== "function") {
    throw new CsprngUnavailableError();
  }
  const out = new Uint8Array(byteLength);
  if (byteLength === 0) {
    return out;
  }

  const MAX_CHUNK = 65_536;
  for (let offset = 0; offset < byteLength; offset += MAX_CHUNK) {
    const end = Math.min(offset + MAX_CHUNK, byteLength);
    const slice = out.subarray(offset, end);
    try {
      target.getRandomValues(slice);
    } catch {
      throw new CsprngRuntimeError();
    }
  }
  return out;
}
