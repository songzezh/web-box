/**
 * @file Pure TypeScript deterministic PRNG (cyrb128 + sfc32) for T-53 Lorem Ipsum Generator.
 *
 * Security invariants:
 * - Zero insecure built-in PRNG usage.
 * - Placeholder text is non-cryptographic; deterministic PRNG ensures reproducible output
 *   offline and in non-secure contexts without requiring Web Crypto.
 * - Fresh seed helper uses crypto.getRandomValues when available, with a deterministic
 *   monotonic counter fallback if Web Crypto is unavailable.
 */

export interface LoremPrng {
  nextUint32(): number;
  nextInt(maxExclusive: number): number;
  nextIntInclusive(min: number, max: number): number;
  pick<T>(list: readonly T[]): T;
}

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

export function createLoremPrng(seed: string): LoremPrng {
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

  // Warm up state
  for (let i = 0; i < 12; i++) {
    nextUint32();
  }

  const nextInt = (maxExclusive: number): number => {
    if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
      throw new RangeError("maxExclusive must be a positive integer");
    }
    if (maxExclusive === 1) return 0;
    const range = 0x100000000;
    const limit = range - (range % maxExclusive);
    let value = nextUint32();
    while (value >= limit) {
      value = nextUint32();
    }
    return value % maxExclusive;
  };

  const nextIntInclusive = (min: number, max: number): number => {
    if (min >= max) return min;
    return min + nextInt(max - min + 1);
  };

  const pick = <T>(list: readonly T[]): T => list[nextInt(list.length)];

  return {
    nextUint32,
    nextInt,
    nextIntInclusive,
    pick,
  };
}

let fallbackCounter = 0;
const SEED_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

export function createFreshSeedToken(): string {
  const bytes = new Uint8Array(6);
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === "function") {
    cryptoObj.getRandomValues(bytes);
    let token = "lrm-";
    for (let i = 0; i < bytes.length; i++) {
      token += SEED_ALPHABET[bytes[i] % SEED_ALPHABET.length];
    }
    return token;
  }
  fallbackCounter += 1;
  return `lrm-${Date.now().toString(36)}-${fallbackCounter.toString(36)}`;
}
