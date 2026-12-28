/**
 * @file CSPRNG primitives for T-09 Password Generator (FEAT-T-09).
 *
 * Security invariants:
 * - Exclusively uses Web Crypto API (`crypto.getRandomValues`).
 * - Strictly zero non-cryptographic PRNG fallback.
 * - Unbiased integer sampling via 32-bit rejection sampling (zero modulo bias).
 * - Unbiased Fisher-Yates shuffle driven by rejection-sampled CSPRNG indices.
 */

import type { CryptoProvider, CsprngCapability } from "./types.ts";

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

function resolveCryptoProvider(
  provider?: CryptoProvider | null,
): CryptoProvider | null {
  if (provider !== undefined) {
    return provider;
  }
  if (
    typeof globalThis !== "undefined" &&
    globalThis.crypto &&
    typeof globalThis.crypto.getRandomValues === "function"
  ) {
    return globalThis.crypto;
  }
  return null;
}

/**
 * Probe whether browser Web Crypto CSPRNG (`crypto.getRandomValues`) is available.
 */
export function checkCsprngCapability(
  provider?: CryptoProvider | null,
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
