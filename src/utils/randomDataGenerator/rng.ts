/**
 * @file Random source abstractions for T-19 Random Data Generator (FEAT-T-19).
 *
 * Security & correctness invariants:
 * - Default (non-seeded) mode exclusively uses Web Crypto `crypto.getRandomValues`
 *   with 32-bit rejection sampling (zero modulo bias, zero insecure PRNG fallback).
 * - Optional seeded mode uses a pure TypeScript cyrb128 hash + sfc32 deterministic PRNG
 *   with the same 32-bit rejection sampling so identical Schema + Seed produces
 *   byte-for-byte identical output across platforms and browsers.
 */

import type {
  CryptoProvider,
  CsprngCapability,
  RandomSource,
} from "./types.ts";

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
 * Build a RandomSource from a 32-bit unsigned integer generator using
 * unbiased 32-bit rejection sampling for `nextInt`.
 */
function buildRandomSource(
  mode: "csprng" | "seeded",
  nextUint32: () => number,
): RandomSource {
  const nextInt = (maxExclusive: number): number => {
    if (
      !Number.isInteger(maxExclusive) ||
      maxExclusive < 1 ||
      maxExclusive > UINT32_RANGE
    ) {
      throw new RangeError("maxExclusive must be an integer in [1, 2^32]");
    }
    if (maxExclusive === 1) {
      return 0;
    }
    const limit = Math.floor(UINT32_RANGE / maxExclusive) * maxExclusive;
    while (true) {
      const value = nextUint32() >>> 0;
      if (value < limit) {
        return value % maxExclusive;
      }
    }
  };

  const nextFloat = (): number => (nextUint32() >>> 0) / UINT32_RANGE;

  const pick = <T>(list: readonly T[]): T => {
    if (list.length === 0) {
      throw new RangeError("Cannot pick from an empty list");
    }
    return list[nextInt(list.length)];
  };

  return {
    mode,
    nextUint32,
    nextInt,
    nextFloat,
    pick,
  };
}

/**
 * Create a cryptographically secure RandomSource backed exclusively by `crypto.getRandomValues`.
 * Throws CsprngUnavailableError when unavailable; never falls back to insecure PRNG.
 */
export function createCryptoRandomSource(
  provider?: CryptoProvider | null,
): RandomSource {
  const target = resolveCryptoProvider(provider);
  if (!target || typeof target.getRandomValues !== "function") {
    throw new CsprngUnavailableError();
  }
  const buf = new Uint32Array(1);
  const nextUint32 = (): number => {
    try {
      target.getRandomValues(buf);
    } catch {
      throw new CsprngRuntimeError();
    }
    return buf[0] >>> 0;
  };
  return buildRandomSource("csprng", nextUint32);
}

/**
 * Hash an arbitrary UTF-8 string into four 32-bit unsigned integers (cyrb128).
 */
function cyrb128(str: string): [number, number, number, number] {
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904242;
  let h4 = 2773480762;
  for (let i = 0; i < str.length; i++) {
    const k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4;
  h2 ^= h1;
  h3 ^= h1;
  h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}

/**
 * Create a deterministic PRNG RandomSource (cyrb128 + sfc32) for reproducible mock datasets.
 * Explicitly non-cryptographic; intended strictly for reproducible dev/test fixtures.
 */
export function createSeededRandomSource(seed: string): RandomSource {
  let [a, b, c, d] = cyrb128(seed);

  const nextUint32 = (): number => {
    a >>>= 0;
    b >>>= 0;
    c >>>= 0;
    d >>>= 0;
    let t = (a + b) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    d = (d + 1) | 0;
    t = (t + d) | 0;
    c = (c + t) | 0;
    return t >>> 0;
  };

  // Warm up generator state
  for (let i = 0; i < 12; i++) {
    nextUint32();
  }

  return buildRandomSource("seeded", nextUint32);
}

const SEED_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/**
 * Generate a short random seed token using CSPRNG for convenience in the UI.
 */
export function generateRandomSeedToken(
  length = 8,
  provider?: CryptoProvider | null,
): string {
  const rng = createCryptoRandomSource(provider);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += SEED_ALPHABET[rng.nextInt(SEED_ALPHABET.length)];
  }
  return out;
}
