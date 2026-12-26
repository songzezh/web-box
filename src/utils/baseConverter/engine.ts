/**
 * @file Pure native BigInt base/radix conversion engine for T-33 (FEAT-T-33).
 *
 * Security & precision guarantees:
 * - Zero JS Number / parseInt() in value parsing or conversion (100% lossless BigInt).
 * - Strict A-013 length guard before scanning.
 * - Strict A-016 whitelist: 0-9 + A-Z (case-insensitive input), optional +/- sign,
 *   matching-radix-only 0b/0o/0x prefix stripping, '_' and ASCII space/tab grouping
 *   tolerance, and hard rejection of decimals, newlines, mismatched prefixes, and
 *   out-of-radix characters (never silently truncates like parseInt).
 * - Zero console logging, zero storage writes, zero network calls.
 */
import {
  COMMON_RADICES,
  MAX_BASE_INPUT_LENGTH,
  MAX_RADIX,
  MIN_RADIX,
  type BaseConverterError,
  type CommonRadix,
  type ConvertAllResult,
  type FormatOptions,
  type FormattedBaseEntry,
  type ParseResult,
} from "./types.ts";

const CHUNK_DIGITS = 16;

export function isBigIntSupported(): boolean {
  return typeof BigInt === "function";
}

export function isValidRadix(radix: number): boolean {
  return Number.isInteger(radix) && radix >= MIN_RADIX && radix <= MAX_RADIX;
}

function getStandardPrefix(radix: number): "0b" | "0o" | "0x" | null {
  if (radix === 2) return "0b";
  if (radix === 8) return "0o";
  if (radix === 16) return "0x";
  return null;
}

function charCodeToDigitValue(code: number): number {
  // '0' - '9'
  if (code >= 48 && code <= 57) return code - 48;
  // 'A' - 'Z'
  if (code >= 65 && code <= 90) return code - 55;
  // 'a' - 'z'
  if (code >= 97 && code <= 122) return code - 87;
  return -1;
}

function isHorizontalWhitespace(code: number): boolean {
  return code === 32 || code === 9; // ASCII space or tab
}

function isLineBreak(code: number): boolean {
  return code === 10 || code === 13; // LF or CR
}

function isGroupingSeparator(code: number): boolean {
  return code === 95 || code === 32 || code === 9; // '_', space, tab
}

function failParse(error: BaseConverterError): ParseResult {
  return { ok: false, error };
}

/**
 * Parse an arbitrary-length integer string in the given radix (2..36) into a native BigInt.
 * Pure function; never uses Number or parseInt() for numeric values.
 */
export function parseBigIntByRadix(input: string, radix: number): ParseResult {
  if (!isBigIntSupported()) {
    return failParse({ code: "CAPABILITY_UNAVAILABLE" });
  }

  if (!isValidRadix(radix)) {
    return failParse({ code: "INVALID_RADIX", radix });
  }

  if (typeof input !== "string") {
    return failParse({ code: "INVALID_CHARACTER" });
  }

  // A-013 length guard BEFORE any scanning or allocation.
  if (input.length > MAX_BASE_INPUT_LENGTH) {
    return failParse({
      code: "INPUT_TOO_LARGE",
      maxLength: MAX_BASE_INPUT_LENGTH,
    });
  }

  // Find trimmed bounds (ASCII whitespace + check for empty / whitespace-only).
  let start = 0;
  let end = input.length;
  while (
    start < end &&
    (isHorizontalWhitespace(input.charCodeAt(start)) ||
      isLineBreak(input.charCodeAt(start)))
  ) {
    start++;
  }
  while (
    end > start &&
    (isHorizontalWhitespace(input.charCodeAt(end - 1)) ||
      isLineBreak(input.charCodeAt(end - 1)))
  ) {
    end--;
  }

  if (start >= end) {
    return failParse({ code: "EMPTY_INPUT" });
  }

  // Reject multiline inputs (single integer per conversion).
  for (let i = start; i < end; i++) {
    if (isLineBreak(input.charCodeAt(i))) {
      return failParse({ code: "MULTILINE_NOT_SUPPORTED", position: i + 1 });
    }
  }

  let cursor = start;
  let isNegative = false;

  // Optional single leading '+' or '-' sign.
  const firstCode = input.charCodeAt(cursor);
  if (firstCode === 45) {
    // '-'
    isNegative = true;
    cursor++;
  } else if (firstCode === 43) {
    // '+'
    cursor++;
  }

  if (cursor >= end) {
    return failParse({ code: "MISSING_DIGITS", position: cursor + 1 });
  }

  // Matching-radix-only prefix detection (0b/0B for base 2, 0o/0O for base 8, 0x/0X for base 16).
  // Also detect obvious prefix mismatches for common radices where the prefix letter is not a valid digit.
  let prefixStripped: "0b" | "0o" | "0x" | null = null;
  if (cursor + 1 < end && input.charCodeAt(cursor) === 48) {
    const secondChar = input.charAt(cursor + 1).toLowerCase();
    if (secondChar === "b") {
      if (radix === 2) {
        prefixStripped = "0b";
        cursor += 2;
      } else if (radix === 8 || radix === 10) {
        return failParse({
          code: "PREFIX_MISMATCH",
          position: cursor + 1,
          radix,
        });
      }
    } else if (secondChar === "o") {
      if (radix === 8) {
        prefixStripped = "0o";
        cursor += 2;
      } else if (radix === 2 || radix === 10 || radix === 16) {
        return failParse({
          code: "PREFIX_MISMATCH",
          position: cursor + 1,
          radix,
        });
      }
    } else if (secondChar === "x") {
      if (radix === 16) {
        prefixStripped = "0x";
        cursor += 2;
      } else if (radix === 2 || radix === 8 || radix === 10) {
        return failParse({
          code: "PREFIX_MISMATCH",
          position: cursor + 1,
          radix,
        });
      }
    }
  }

  if (cursor >= end) {
    return failParse({ code: "MISSING_DIGITS", position: cursor + 1 });
  }

  // Reject sign immediately after prefix (e.g. 0x-FF).
  const postPrefixCode = input.charCodeAt(cursor);
  if (postPrefixCode === 45 || postPrefixCode === 43) {
    return failParse({
      code: "INVALID_CHARACTER",
      position: cursor + 1,
      radix,
    });
  }

  // Strict per-character validation + pure BigInt chunked accumulation.
  try {
    const radixBig = BigInt(radix);
    let total = 0n;
    let chunkAcc = 0n;
    let chunkFactor = 1n;
    let chunkLen = 0;
    let digitCount = 0;

    for (let i = cursor; i < end; i++) {
      const code = input.charCodeAt(i);
      if (isGroupingSeparator(code)) {
        continue;
      }
      if (code === 46) {
        // '.'
        return failParse({
          code: "DECIMAL_NOT_SUPPORTED",
          position: i + 1,
          radix,
        });
      }
      const digit = charCodeToDigitValue(code);
      if (digit < 0 || digit >= radix) {
        return failParse({
          code: "INVALID_CHARACTER",
          position: i + 1,
          radix,
        });
      }

      digitCount++;
      chunkAcc = chunkAcc * radixBig + BigInt(digit);
      chunkFactor *= radixBig;
      chunkLen++;

      if (chunkLen === CHUNK_DIGITS) {
        total = total * chunkFactor + chunkAcc;
        chunkAcc = 0n;
        chunkFactor = 1n;
        chunkLen = 0;
      }
    }

    if (digitCount === 0) {
      return failParse({ code: "MISSING_DIGITS", position: cursor + 1 });
    }

    if (chunkLen > 0) {
      total = total * chunkFactor + chunkAcc;
    }

    // Normalize -0 to 0n.
    const value = isNegative && total !== 0n ? -total : total;

    return {
      ok: true,
      value,
      isNegative: value < 0n,
      radix,
      prefixStripped,
    };
  } catch {
    return failParse({ code: "RUNTIME_ERROR" });
  }
}

/**
 * Group an unsigned digit string from right to left according to radix conventions:
 * - Base 10: 3-digit groups separated by ','
 * - Base 8:  3-digit groups separated by ' '
 * - Base 2 / 16 / others: 4-digit groups separated by ' '
 */
export function groupDigits(digits: string, radix: number): string {
  const groupSize = radix === 10 || radix === 8 ? 3 : 4;
  const separator = radix === 10 ? "," : " ";

  if (digits.length <= groupSize) {
    return digits;
  }

  const remainder = digits.length % groupSize;
  const parts: string[] = [];

  if (remainder > 0) {
    parts.push(digits.slice(0, remainder));
  }

  for (let i = remainder; i < digits.length; i += groupSize) {
    parts.push(digits.slice(i, i + groupSize));
  }

  return parts.join(separator);
}

/**
 * Format a native BigInt into a target radix (2..36) string without floating-point intermediates.
 */
export function formatBigIntToRadix(
  value: bigint,
  radix: number,
  options: FormatOptions = {},
): string {
  if (!isValidRadix(radix)) {
    throw new RangeError(
      `Radix must be an integer between ${MIN_RADIX} and ${MAX_RADIX}.`,
    );
  }

  const letterCase = options.letterCase ?? "upper";
  const showPrefix = options.showPrefix ?? false;
  const grouping = options.grouping ?? false;

  const isNegative = value < 0n;
  const absValue = isNegative ? -value : value;

  let digits = absValue.toString(radix);
  if (letterCase === "upper") {
    digits = digits.toUpperCase();
  }

  const groupedDigits = grouping ? groupDigits(digits, radix) : digits;
  const prefix = showPrefix ? (getStandardPrefix(radix) ?? "") : "";
  const sign = isNegative ? "-" : "";

  return `${sign}${prefix}${groupedDigits}`;
}

function buildFormattedEntry(
  value: bigint,
  radix: number,
  options: FormatOptions,
): FormattedBaseEntry {
  const letterCase = options.letterCase ?? "upper";
  const showPrefix = options.showPrefix ?? false;
  const grouping = options.grouping ?? false;

  const isNegative = value < 0n;
  const absValue = isNegative ? -value : value;

  let digits = absValue.toString(radix);
  if (letterCase === "upper") {
    digits = digits.toUpperCase();
  }

  const sign = isNegative ? "-" : "";
  const prefix = showPrefix ? (getStandardPrefix(radix) ?? "") : "";
  const plainValue = `${sign}${digits}`;
  const cleanValue = `${sign}${prefix}${digits}`;
  const displayValue = grouping
    ? `${sign}${prefix}${groupDigits(digits, radix)}`
    : cleanValue;

  return {
    radix,
    displayValue,
    cleanValue,
    plainValue,
    digitCount: digits.length,
  };
}

/**
 * Compute the unsigned binary bit length of a BigInt (0n -> 1 bit).
 */
export function computeBitLength(value: bigint): number {
  const absValue = value < 0n ? -value : value;
  if (absValue === 0n) return 1;
  return absValue.toString(2).length;
}

/**
 * Parse input in `fromRadix` and simultaneously format for all common bases (2, 8, 10, 16)
 * plus an optional custom target radix (2..36).
 */
export function convertAllCommonBases(
  input: string,
  fromRadix: number,
  options: FormatOptions & { customToRadix?: number } = {},
): ConvertAllResult {
  if (
    options.customToRadix !== undefined &&
    !isValidRadix(options.customToRadix)
  ) {
    return {
      ok: false,
      error: {
        code: "INVALID_RADIX",
        radix: options.customToRadix,
      },
    };
  }

  const parsed = parseBigIntByRadix(input, fromRadix);
  if (!parsed.ok) {
    return parsed;
  }

  try {
    const bitLength = computeBitLength(parsed.value);
    const byteLength = Math.ceil(bitLength / 8);

    const common = {} as Record<CommonRadix, FormattedBaseEntry>;
    for (const radix of COMMON_RADICES) {
      common[radix] = buildFormattedEntry(parsed.value, radix, options);
    }

    const custom =
      options.customToRadix !== undefined
        ? buildFormattedEntry(parsed.value, options.customToRadix, options)
        : undefined;

    return {
      ok: true,
      value: parsed.value,
      isNegative: parsed.isNegative,
      fromRadix,
      bitLength,
      byteLength,
      common,
      custom,
    };
  } catch {
    return {
      ok: false,
      error: { code: "RUNTIME_ERROR" },
    };
  }
}
