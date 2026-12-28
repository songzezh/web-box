/**
 * @file Pure TypeScript RFC 4648 / Base32hex / Crockford Base32 encoder & strict decoder.
 *
 * - RFC 4648 §3.2 padding & length validation (rem === 1 | 3 | 6 rejected, mid-string `=` rejected).
 * - RFC 4648 §3.5 canonical trailing zero bits check (enabled by default, configurable).
 * - Crockford normalization (`I/i/L/l -> 1`, `O/o -> 0`, ignores `-`, rejects `U/u` and `=`).
 * - Exact 1-based Unicode code-point `{ line, column }` error positioning without echoing input.
 */
import {
  BOM_CODE_UNIT,
  isHighSurrogate,
  isLowSurrogate,
} from "../jsonTool/position.ts";
import {
  BASE32_ALPHABETS,
  type Base32Base58Error,
  type Base32Base58Position,
  type Base32Options,
  type Base32Variant,
} from "./types.ts";

function buildLookupTable(
  alphabet: string,
  ignoreCase: boolean,
  crockford: boolean,
): Int8Array {
  const table = new Int8Array(128).fill(-1);
  for (let i = 0; i < alphabet.length; i += 1) {
    const code = alphabet.charCodeAt(i);
    table[code] = i;
    if (ignoreCase || crockford) {
      if (code >= 0x41 && code <= 0x5a) {
        table[code + 32] = i;
      } else if (code >= 0x61 && code <= 0x7a) {
        table[code - 32] = i;
      }
    }
  }
  if (crockford) {
    // Crockford's Base32 aliases: I/i/L/l -> 1, O/o -> 0
    table[0x49] = 1; // I
    table[0x69] = 1; // i
    table[0x4c] = 1; // L
    table[0x6c] = 1; // l
    table[0x4f] = 0; // O
    table[0x6f] = 0; // o
  }
  return table;
}

const LOOKUP_TABLES: Record<Base32Variant, { ci: Int8Array; cs: Int8Array }> = {
  rfc4648: {
    ci: buildLookupTable(BASE32_ALPHABETS.rfc4648, true, false),
    cs: buildLookupTable(BASE32_ALPHABETS.rfc4648, false, false),
  },
  base32hex: {
    ci: buildLookupTable(BASE32_ALPHABETS.base32hex, true, false),
    cs: buildLookupTable(BASE32_ALPHABETS.base32hex, false, false),
  },
  crockford: {
    ci: buildLookupTable(BASE32_ALPHABETS.crockford, true, true),
    cs: buildLookupTable(BASE32_ALPHABETS.crockford, true, true),
  },
};

function expectedPaddingForRemainder(rem: number): number {
  switch (rem) {
    case 0:
      return 0;
    case 2:
      return 6;
    case 4:
      return 4;
    case 5:
      return 3;
    case 7:
      return 1;
    default:
      return -1;
  }
}

/**
 * Encode raw bytes to Base32 string using the specified variant & formatting options.
 */
export function encodeBase32Bytes(
  bytes: Uint8Array,
  options: Base32Options,
): string {
  const len = bytes.length;
  if (len === 0) return "";

  const rawAlphabet = BASE32_ALPHABETS[options.variant];
  const alphabet =
    options.outputCase === "lower" ? rawAlphabet.toLowerCase() : rawAlphabet;

  const chars: string[] = [];
  let bitBuffer = 0;
  let bitCount = 0;

  for (let i = 0; i < len; i += 1) {
    bitBuffer = (bitBuffer << 8) | bytes[i];
    bitCount += 8;
    while (bitCount >= 5) {
      bitCount -= 5;
      chars.push(alphabet[(bitBuffer >>> bitCount) & 0x1f]);
    }
  }

  if (bitCount > 0) {
    chars.push(alphabet[(bitBuffer << (5 - bitCount)) & 0x1f]);
  }

  if (options.padding && options.variant !== "crockford") {
    const padLen = (8 - (chars.length % 8)) % 8;
    for (let p = 0; p < padLen; p += 1) {
      chars.push("=");
    }
  }

  const encoded = chars.join("");

  if (options.groupSize === 4 || options.groupSize === 8) {
    const sep = options.groupSeparator === "hyphen" ? "-" : " ";
    const groups: string[] = [];
    for (let i = 0; i < encoded.length; i += options.groupSize) {
      groups.push(encoded.slice(i, i + options.groupSize));
    }
    return groups.join(sep);
  }

  return encoded;
}

export type Base32DecodeResult =
  | { ok: true; bytes: Uint8Array; bomIgnored: boolean }
  | { ok: false; error: Base32Base58Error; bomIgnored: boolean };

/**
 * Strictly decode a Base32 string into raw bytes with exact 1-based line/column diagnostics.
 */
export function decodeBase32ToBytes(
  source: string,
  options: Base32Options,
): Base32DecodeResult {
  const len = source.length;
  if (len === 0) {
    return { ok: false, bomIgnored: false, error: { code: "EMPTY_INPUT" } };
  }

  const isCrockford = options.variant === "crockford";
  const table =
    options.ignoreCase || isCrockford
      ? LOOKUP_TABLES[options.variant].ci
      : LOOKUP_TABLES[options.variant].cs;

  let i = 0;
  let line = 1;
  let column = 1;
  let bomIgnored = false;

  if (source.charCodeAt(0) === BOM_CODE_UNIT) {
    bomIgnored = true;
    i = 1;
    column = 2;
  }

  const values: number[] = [];
  let padCount = 0;
  let firstPadPos: Base32Base58Position | null = null;
  let lastDataPos: Base32Base58Position = { line, column };
  let lastQuantumStartPos: Base32Base58Position = { line, column };

  while (i < len) {
    const cu = source.charCodeAt(i);

    if (isHighSurrogate(cu)) {
      if (i + 1 < len && isLowSurrogate(source.charCodeAt(i + 1))) {
        return {
          ok: false,
          bomIgnored,
          error: { code: "BASE32_INVALID_CHAR", position: { line, column } },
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

    // Line breaks (CR, CRLF, LF)
    if (cu === 0x0d) {
      if (!options.ignoreWhitespace) {
        return {
          ok: false,
          bomIgnored,
          error: { code: "BASE32_INVALID_CHAR", position: { line, column } },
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
          error: { code: "BASE32_INVALID_CHAR", position: { line, column } },
        };
      }
      i += 1;
      line += 1;
      column = 1;
      continue;
    }

    // Space / horizontal tab
    if (cu === 0x20 || cu === 0x09) {
      if (!options.ignoreWhitespace) {
        return {
          ok: false,
          bomIgnored,
          error: { code: "BASE32_INVALID_CHAR", position: { line, column } },
        };
      }
      i += 1;
      column += 1;
      continue;
    }

    // Crockford allows `-` hyphens as readability separators
    if (isCrockford && cu === 0x2d) {
      i += 1;
      column += 1;
      continue;
    }

    // Padding `=`
    if (cu === 0x3d) {
      if (isCrockford) {
        return {
          ok: false,
          bomIgnored,
          error: { code: "BASE32_INVALID_CHAR", position: { line, column } },
        };
      }
      if (padCount === 0) {
        firstPadPos = { line, column };
      }
      padCount += 1;
      i += 1;
      column += 1;
      continue;
    }

    // Any data char after `=` is a padding-position violation
    if (padCount > 0) {
      return {
        ok: false,
        bomIgnored,
        error: {
          code: "BASE32_INVALID_PADDING_POSITION",
          position: firstPadPos ?? { line, column },
        },
      };
    }

    const val = cu < 128 ? table[cu] : -1;
    if (val < 0) {
      return {
        ok: false,
        bomIgnored,
        error: { code: "BASE32_INVALID_CHAR", position: { line, column } },
      };
    }

    if (values.length % 8 === 0) {
      lastQuantumStartPos = { line, column };
    }
    lastDataPos = { line, column };
    values.push(val);

    i += 1;
    column += 1;
  }

  const dataLen = values.length;
  if (dataLen === 0) {
    if (padCount > 0) {
      return {
        ok: false,
        bomIgnored,
        error: {
          code: "BASE32_INVALID_PADDING_COUNT",
          position: firstPadPos ?? { line: 1, column: 1 },
        },
      };
    }
    return {
      ok: false,
      bomIgnored,
      error: { code: "EMPTY_INPUT" },
    };
  }

  const rem = dataLen % 8;
  const expectedPad = expectedPaddingForRemainder(rem);
  if (expectedPad < 0) {
    // rem === 1, 3, or 6 -> impossible bit count per RFC 4648 §3.2
    return {
      ok: false,
      bomIgnored,
      error: {
        code: "BASE32_INVALID_LENGTH",
        position: lastQuantumStartPos,
      },
    };
  }

  if (!isCrockford) {
    if (options.strictPadding && padCount !== expectedPad) {
      return {
        ok: false,
        bomIgnored,
        error: {
          code: "BASE32_INVALID_PADDING_COUNT",
          position: firstPadPos ?? lastDataPos,
        },
      };
    }
    if (!options.strictPadding && padCount > 0 && padCount !== expectedPad) {
      return {
        ok: false,
        bomIgnored,
        error: {
          code: "BASE32_INVALID_PADDING_COUNT",
          position: firstPadPos ?? lastDataPos,
        },
      };
    }
  }

  // Decode 5-bit values into bytes
  const outLen = Math.floor((dataLen * 5) / 8);
  const out = new Uint8Array(outLen);
  let outIdx = 0;
  let bitBuffer = 0;
  let bitCount = 0;

  for (let k = 0; k < dataLen; k += 1) {
    bitBuffer = (bitBuffer << 5) | values[k];
    bitCount += 5;
    if (bitCount >= 8) {
      bitCount -= 8;
      out[outIdx] = (bitBuffer >>> bitCount) & 0xff;
      outIdx += 1;
    }
  }

  // RFC 4648 §3.5: non-zero unused trailing bits check
  if (bitCount > 0 && options.strictTrailingBits) {
    const mask = (1 << bitCount) - 1;
    if ((bitBuffer & mask) !== 0) {
      return {
        ok: false,
        bomIgnored,
        error: {
          code: "BASE32_NON_CANONICAL_TRAILING_BITS",
          position: lastDataPos,
        },
      };
    }
  }

  return {
    ok: true,
    bytes: out,
    bomIgnored,
  };
}
