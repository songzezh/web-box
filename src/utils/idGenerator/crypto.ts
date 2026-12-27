/**
 * @file CSPRNG adapter and Bitmask Rejection Sampling utilities for T-08.
 *
 * Strictly uses Web Crypto API (`crypto.getRandomValues` / `crypto.randomUUID`).
 * Never uses or falls back to non-cryptographic pseudo-random generators.
 */

import type { CryptoProvider } from "./types.ts";

export interface CspsrngCapability {
  available: boolean;
  hasRandomUUID: boolean;
  provider: CryptoProvider | null;
}

/**
 * Inspect whether a valid CSPRNG (`getRandomValues`) is available.
 * If `overrideProvider` is explicitly passed (including `null`), it is used directly.
 */
export function checkCsprngCapability(
  overrideProvider?: CryptoProvider | null,
): CspsrngCapability {
  const candidate =
    overrideProvider !== undefined
      ? overrideProvider
      : typeof globalThis !== "undefined" && globalThis.crypto
        ? (globalThis.crypto as unknown as CryptoProvider)
        : null;

  if (!candidate || typeof candidate.getRandomValues !== "function") {
    return {
      available: false,
      hasRandomUUID: false,
      provider: null,
    };
  }

  return {
    available: true,
    hasRandomUUID: typeof candidate.randomUUID === "function",
    provider: candidate,
  };
}

/**
 * Fill a Uint8Array of `byteLength` cryptographically secure random bytes.
 * Handles Web Crypto's 65,536-byte per-call quota automatically by chunking.
 */
export function getSecureRandomBytes(
  byteLength: number,
  provider: CryptoProvider,
): Uint8Array {
  const MAX_CHUNK = 65_536;
  const output = new Uint8Array(byteLength);
  let offset = 0;
  while (offset < byteLength) {
    const chunkLen = Math.min(MAX_CHUNK, byteLength - offset);
    provider.getRandomValues(output.subarray(offset, offset + chunkLen));
    offset += chunkLen;
  }
  return output;
}

/**
 * Compute the smallest bitmask `(2^k - 1) >= (alphabetSize - 1)` for rejection sampling.
 * Assumes `2 <= alphabetSize <= 256`.
 */
export function computeBitmask(alphabetSize: number): number {
  let mask = 1;
  while (mask < alphabetSize - 1) {
    mask = (mask << 1) | 1;
  }
  return mask;
}

/**
 * Generate a random string of `length` symbols drawn uniformly from `alphabetChars`
 * using Bitmask Rejection Sampling (zero modulo bias).
 *
 * Assumes `2 <= alphabetChars.length <= 256`.
 */
export function sampleUnbiasedString(
  alphabetChars: readonly string[],
  length: number,
  provider: CryptoProvider,
): string {
  const size = alphabetChars.length;
  const mask = computeBitmask(size);
  // Over-allocate slightly based on expected acceptance ratio to minimize getRandomValues calls.
  const step = Math.max(
    16,
    Math.ceil((1.6 * mask * length) / size),
  );
  const buffer = new Uint8Array(Math.min(step, 65_536));

  let result = "";
  while (result.length < length) {
    provider.getRandomValues(buffer);
    for (let i = 0; i < buffer.length && result.length < length; i++) {
      const idx = buffer[i] & mask;
      if (idx < size) {
        result += alphabetChars[idx];
      }
    }
  }
  return result;
}
