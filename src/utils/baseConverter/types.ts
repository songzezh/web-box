/**
 * @file Shared types and A-013 / A-016 boundary constants for T-33 Base / Radix Converter (FEAT-T-33).
 *
 * Pure local in-memory contract; zero external dependencies, zero persistence.
 */

export const MIN_RADIX = 2;
export const MAX_RADIX = 36;

export const COMMON_RADICES = [2, 8, 10, 16] as const;
export type CommonRadix = (typeof COMMON_RADICES)[number];

/**
 * A-013 safety threshold: maximum raw input character length accepted before parsing.
 * 10,000 characters covers up to ~33,219-bit decimal or 40,000-bit hexadecimal integers
 * while guaranteeing sub-5ms conversion on main-thread BigInt without UI freeze.
 */
export const MAX_BASE_INPUT_LENGTH = 10_000;

export const BASE_CONVERTER_LIMITS = {
  minRadix: MIN_RADIX,
  maxRadix: MAX_RADIX,
  maxInputLength: MAX_BASE_INPUT_LENGTH,
} as const;

export type LetterCase = "upper" | "lower";

export interface FormatOptions {
  /** Letter case for digits >= 10 (A-Z / a-z). Defaults to "upper". */
  letterCase?: LetterCase;
  /** Prepend standard radix prefix (0b / 0o / 0x) for bases 2 / 8 / 16. Defaults to false. */
  showPrefix?: boolean;
  /** Insert readability digit grouping separators (4-bit bin/hex, 3-digit oct/dec). Defaults to false. */
  grouping?: boolean;
}

export type BaseConverterErrorCode =
  | "CAPABILITY_UNAVAILABLE"
  | "EMPTY_INPUT"
  | "INPUT_TOO_LARGE"
  | "INVALID_RADIX"
  | "MULTILINE_NOT_SUPPORTED"
  | "DECIMAL_NOT_SUPPORTED"
  | "PREFIX_MISMATCH"
  | "MISSING_DIGITS"
  | "INVALID_CHARACTER"
  | "RUNTIME_ERROR";

/**
 * Structured error payload; strictly excludes raw user input to prevent sensitive data leakage.
 */
export interface BaseConverterError {
  code: BaseConverterErrorCode;
  /** 1-based UTF-16 character index in raw input when reliably located. */
  position?: number;
  /** Source or target radix context (safe numeric metadata). */
  radix?: number;
  /** Configured A-013 input length ceiling when code is INPUT_TOO_LARGE. */
  maxLength?: number;
}

export type ParseResult =
  | {
      ok: true;
      value: bigint;
      isNegative: boolean;
      radix: number;
      prefixStripped: "0b" | "0o" | "0x" | null;
    }
  | {
      ok: false;
      error: BaseConverterError;
    };

export interface FormattedBaseEntry {
  radix: number;
  /** Formatted string for display (respects letterCase, showPrefix, and grouping). */
  displayValue: string;
  /** Clean ungrouped string for copy (respects letterCase and showPrefix, omits grouping). */
  cleanValue: string;
  /** Plain canonical value without prefix or grouping (respects letterCase; safe for direct edit). */
  plainValue: string;
  /** Number of significant digits (excluding sign, prefix, and grouping separators). */
  digitCount: number;
}

export type ConvertAllResult =
  | {
      ok: true;
      value: bigint;
      isNegative: boolean;
      fromRadix: number;
      bitLength: number;
      byteLength: number;
      common: Record<CommonRadix, FormattedBaseEntry>;
      custom?: FormattedBaseEntry;
    }
  | {
      ok: false;
      error: BaseConverterError;
    };
