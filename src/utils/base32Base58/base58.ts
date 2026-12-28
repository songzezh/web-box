/**
 * @file Pure TypeScript Base58 & Base58Check encoder & strict decoder.
 *
 * Supported variants (A-016 candidate whitelist):
 * - bitcoin (standard Base58, leading 0x00 -> '1')
 * - base58check (Bitcoin Base58 + 4-byte double SHA-256 checksum, verified via timingSafeEqual)
 * - ripple (XRP alphabet, leading 0x00 -> 'r')
 * - flickr (Flickr alphabet, leading 0x00 -> '1')
 *
 * Correctness & security guarantees:
 * - 100% leading 0x00 byte preservation on both encode and decode.
 * - Pure Uint8Array radix conversion; zero JS Number precision loss.
 * - Strictly case-sensitive decoding with confusable character (`0`, `O`, `I`, `l`)
 *   diagnostics and exact 1-based Unicode code-point `{ line, column }` positions.
 * - Reuses T-07 `Sha256Hasher` and `timingSafeEqual`; never logs or echoes sensitive input.
 */
import { Sha256Hasher } from "../hashTool/pureCrypto.ts";
import { bytesToHexLower, timingSafeEqual } from "../hashTool/encoding.ts";
import {
  BOM_CODE_UNIT,
  isHighSurrogate,
  isLowSurrogate,
} from "../jsonTool/position.ts";
import {
  BASE58_ALPHABETS,
  type Base32Base58Error,
  type Base58Options,
  type Base58Variant,
} from "./types.ts";

function buildBase58Table(alphabet: string): Int8Array {
  const table = new Int8Array(128).fill(-1);
  for (let i = 0; i < alphabet.length; i += 1) {
    table[alphabet.charCodeAt(i)] = i;
  }
  return table;
}

const BASE58_TABLES: Record<Base58Variant, Int8Array> = {
  bitcoin: buildBase58Table(BASE58_ALPHABETS.bitcoin),
  base58check: buildBase58Table(BASE58_ALPHABETS.base58check),
  ripple: buildBase58Table(BASE58_ALPHABETS.ripple),
  flickr: buildBase58Table(BASE58_ALPHABETS.flickr),
};

function isConfusableBase58Char(code: number): boolean {
  return (
    code === 0x30 || // '0'
    code === 0x4f || // 'O'
    code === 0x49 || // 'I'
    code === 0x6c // 'l'
  );
}

/**
 * Compute Bitcoin double-SHA-256: SHA256(SHA256(payload)).
 */
export function computeDoubleSha256(payload: Uint8Array): Uint8Array {
  const first = new Sha256Hasher();
  first.update(payload);
  const firstDigest = first.digest();

  const second = new Sha256Hasher();
  second.update(firstDigest);
  return second.digest();
}

export interface Base58EncodeResult {
  output: string;
  leadingZeroBytes: number;
  checksumAppended: boolean;
}

/**
 * Encode raw bytes to Base58 (or Base58Check with 4-byte double-SHA-256 checksum).
 */
export function encodeBase58Bytes(
  bytes: Uint8Array,
  variant: Base58Variant,
): Base58EncodeResult {
  if (bytes.length === 0) {
    return { output: "", leadingZeroBytes: 0, checksumAppended: false };
  }

  let payload = bytes;
  const checksumAppended = variant === "base58check";
  if (checksumAppended) {
    const checksum = computeDoubleSha256(bytes).subarray(0, 4);
    const combined = new Uint8Array(bytes.length + 4);
    combined.set(bytes, 0);
    combined.set(checksum, bytes.length);
    payload = combined;
  }

  const alphabet = BASE58_ALPHABETS[variant];
  const zeroChar = alphabet[0];

  // Count leading 0x00 bytes
  let zeros = 0;
  while (zeros < payload.length && payload[zeros] === 0) {
    zeros += 1;
  }

  if (zeros === payload.length) {
    return {
      output: zeroChar.repeat(zeros),
      leadingZeroBytes: zeros,
      checksumAppended,
    };
  }

  // Allocate base-58 buffer: log(256) / log(58) ≈ 1.365658 -> 138/100 + 1
  const size = Math.ceil(((payload.length - zeros) * 138) / 100) + 1;
  const b58 = new Uint8Array(size);
  let length = 0;

  for (let i = zeros; i < payload.length; i += 1) {
    let carry = payload[i];
    let j = 0;
    for (
      let k = size - 1;
      (carry !== 0 || j < length) && k >= 0;
      k -= 1, j += 1
    ) {
      carry += 256 * b58[k];
      b58[k] = carry % 58;
      carry = Math.floor(carry / 58);
    }
    length = j;
  }

  // Skip leading zeros in base-58 result
  let it = size - length;
  while (it < size && b58[it] === 0) {
    it += 1;
  }

  const chars = new Array<string>(zeros + (size - it));
  let pos = 0;
  for (let z = 0; z < zeros; z += 1) {
    chars[pos] = zeroChar;
    pos += 1;
  }
  while (it < size) {
    chars[pos] = alphabet[b58[it]];
    pos += 1;
    it += 1;
  }

  return {
    output: chars.join(""),
    leadingZeroBytes: zeros,
    checksumAppended,
  };
}

export type Base58DecodeResult =
  | {
      ok: true;
      bytes: Uint8Array;
      bomIgnored: boolean;
      leadingZeroBytes: number;
      checksumVerified: boolean;
    }
  | { ok: false; error: Base32Base58Error; bomIgnored: boolean };

/**
 * Strictly decode a Base58 (or Base58Check) string into raw bytes with
 * exact 1-based line/column diagnostics and constant-time checksum verification.
 */
export function decodeBase58ToBytes(
  source: string,
  options: Base58Options,
): Base58DecodeResult {
  const len = source.length;
  if (len === 0) {
    return { ok: false, bomIgnored: false, error: { code: "EMPTY_INPUT" } };
  }

  const table = BASE58_TABLES[options.variant];

  let i = 0;
  let line = 1;
  let column = 1;
  let bomIgnored = false;

  if (source.charCodeAt(0) === BOM_CODE_UNIT) {
    bomIgnored = true;
    i = 1;
    column = 2;
  }

  const digits: number[] = [];

  while (i < len) {
    const cu = source.charCodeAt(i);

    if (isHighSurrogate(cu)) {
      if (i + 1 < len && isLowSurrogate(source.charCodeAt(i + 1))) {
        return {
          ok: false,
          bomIgnored,
          error: { code: "BASE58_INVALID_CHAR", position: { line, column } },
        };
      }
      return {
        ok: false,
        bomIgnored,
        error: { code: "INVALID_RAW_SURROGATE", position: { line, column } },
      };
    }

    if (isLowSurrogate(cu)) {
      return {
        ok: false,
        bomIgnored,
        error: { code: "INVALID_RAW_SURROGATE", position: { line, column } },
      };
    }

    if (cu === 0x0d) {
      if (!options.ignoreWhitespace) {
        return {
          ok: false,
          bomIgnored,
          error: { code: "BASE58_INVALID_CHAR", position: { line, column } },
        };
      }
      i += i + 1 < len && source.charCodeAt(i + 1) === 0x0a ? 2 : 1;
      line += 1;
      column = 1;
      continue;
    }

    if (cu === 0x0a) {
      if (!options.ignoreWhitespace) {
        return {
          ok: false,
          bomIgnored,
          error: { code: "BASE58_INVALID_CHAR", position: { line, column } },
        };
      }
      i += 1;
      line += 1;
      column = 1;
      continue;
    }

    if (cu === 0x20 || cu === 0x09) {
      if (!options.ignoreWhitespace) {
        return {
          ok: false,
          bomIgnored,
          error: { code: "BASE58_INVALID_CHAR", position: { line, column } },
        };
      }
      i += 1;
      column += 1;
      continue;
    }

    const val = cu < 128 ? table[cu] : -1;
    if (val < 0) {
      return {
        ok: false,
        bomIgnored,
        error: {
          code: isConfusableBase58Char(cu)
            ? "BASE58_CONFUSABLE_CHAR"
            : "BASE58_INVALID_CHAR",
          position: { line, column },
        },
      };
    }

    digits.push(val);
    i += 1;
    column += 1;
  }

  if (digits.length === 0) {
    return { ok: false, bomIgnored, error: { code: "EMPTY_INPUT" } };
  }

  // Count leading zero-value digits (alphabet[0])
  let zeros = 0;
  while (zeros < digits.length && digits[zeros] === 0) {
    zeros += 1;
  }

  let rawBytes: Uint8Array;
  if (zeros === digits.length) {
    rawBytes = new Uint8Array(zeros);
  } else {
    // Allocate base-256 buffer: log(58) / log(256) ≈ 0.7322 -> 733/1000 + 1
    const size = Math.ceil(((digits.length - zeros) * 733) / 1000) + 1;
    const b256 = new Uint8Array(size);
    let length = 0;

    for (let idx = zeros; idx < digits.length; idx += 1) {
      let carry = digits[idx];
      let j = 0;
      for (
        let k = size - 1;
        (carry !== 0 || j < length) && k >= 0;
        k -= 1, j += 1
      ) {
        carry += 58 * b256[k];
        b256[k] = carry & 0xff;
        carry >>>= 8;
      }
      length = j;
    }

    let it = size - length;
    while (it < size && b256[it] === 0) {
      it += 1;
    }

    rawBytes = new Uint8Array(zeros + (size - it));
    // Leading `zeros` entries are already 0x00
    rawBytes.set(b256.subarray(it), zeros);
  }

  if (options.variant === "base58check") {
    if (rawBytes.length < 4) {
      return {
        ok: false,
        bomIgnored,
        error: { code: "BASE58CHECK_TOO_SHORT", byteLength: rawBytes.length },
      };
    }

    const payload = rawBytes.subarray(0, rawBytes.length - 4);
    const checksum = rawBytes.subarray(rawBytes.length - 4);
    const expected = computeDoubleSha256(payload).subarray(0, 4);

    if (
      !timingSafeEqual(bytesToHexLower(checksum), bytesToHexLower(expected))
    ) {
      return {
        ok: false,
        bomIgnored,
        error: { code: "BASE58CHECK_CHECKSUM_MISMATCH" },
      };
    }

    let payloadZeros = 0;
    while (payloadZeros < payload.length && payload[payloadZeros] === 0) {
      payloadZeros += 1;
    }

    return {
      ok: true,
      bytes: payload,
      bomIgnored,
      leadingZeroBytes: payloadZeros,
      checksumVerified: true,
    };
  }

  return {
    ok: true,
    bytes: rawBytes,
    bomIgnored,
    leadingZeroBytes: zeros,
    checksumVerified: false,
  };
}
