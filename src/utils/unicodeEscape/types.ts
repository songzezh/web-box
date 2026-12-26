/**
 * @file Type contracts and A-013 / A-016 whitelists for T-34 Unicode Escape / Unescape (FEAT-T-34).
 * Pure in-memory contracts; error objects never embed raw user input.
 */

/**
 * A-013 initial text input limit: 5 MiB measured by UTF-8 byte length.
 */
export const MAX_UNICODE_INPUT_BYTES = 5 * 1024 * 1024;

export const UNICODE_ESCAPE_LIMITS = {
  maxInputBytes: MAX_UNICODE_INPUT_BYTES,
} as const;

/**
 * A-016 testable format whitelist:
 * - "js-u4": \uXXXX (BMP 4-digit hex; non-BMP split into UTF-16 surrogate pair \uD83D\uDE00)
 * - "es6-brace": \u{XXXX} / \u{XXXXX} (BMP 4-digit zero-padded; non-BMP full code point)
 * - "python-u8": \uXXXX for BMP; \UXXXXXXXX (8-digit zero-padded) for non-BMP
 * - "codepoint": U+XXXX / U+XXXXX standard Unicode code point notation
 */
export type UnicodeEscapeFormat =
  | "js-u4"
  | "es6-brace"
  | "python-u8"
  | "codepoint";

export const UNICODE_ESCAPE_FORMATS: readonly UnicodeEscapeFormat[] = [
  "js-u4",
  "es6-brace",
  "python-u8",
  "codepoint",
] as const;

/**
 * Escape scope whitelist (applies to escape mode only):
 * - "non-ascii": escape code points > 0x7F; preserve ASCII including CRLF/LF/CR
 * - "non-ascii-and-control": escape code points > 0x7F, < 0x20, or === 0x7F
 * - "all": escape every code point
 */
export type UnicodeEscapeScope = "non-ascii" | "non-ascii-and-control" | "all";

export const UNICODE_ESCAPE_SCOPES: readonly UnicodeEscapeScope[] = [
  "non-ascii",
  "non-ascii-and-control",
  "all",
] as const;

/**
 * Hexadecimal letter casing whitelist (applies to escape mode only).
 */
export type UnicodeHexCase = "upper" | "lower";

export const UNICODE_HEX_CASES: readonly UnicodeHexCase[] = [
  "upper",
  "lower",
] as const;

export type UnicodeDirection = "escape" | "unescape";

export interface UnicodeEscapeOptions {
  format?: UnicodeEscapeFormat;
  scope?: UnicodeEscapeScope;
  hexCase?: UnicodeHexCase;
  /** Override max input bytes (primarily for unit tests). */
  maxBytes?: number;
}

export const DEFAULT_UNICODE_ESCAPE_OPTIONS: Readonly<
  Required<Omit<UnicodeEscapeOptions, "maxBytes">>
> = {
  format: "js-u4",
  scope: "non-ascii",
  hexCase: "upper",
};

export type UnicodeErrorCode =
  | "CAPABILITY_UNAVAILABLE"
  | "INVALID_OPTIONS"
  | "EMPTY_INPUT"
  | "INPUT_TOO_LARGE"
  | "INVALID_RAW_SURROGATE"
  | "INCOMPLETE_ESCAPE_SEQUENCE"
  | "INVALID_ESCAPE_SEQUENCE"
  | "CODE_POINT_OUT_OF_RANGE"
  | "UNPAIRED_SURROGATE_ESCAPE"
  | "UNSUPPORTED_ESCAPE_SYNTAX"
  | "RESOURCE_EXHAUSTED";

export type UnicodeWarningCode = "CONTAINS_CONTROL_CHARS";

export interface UnicodeError {
  code: UnicodeErrorCode;
  /** 1-based line number where the error occurred (if locatable). */
  line?: number;
  /** 1-based column number (Unicode code points) where the error occurred. */
  column?: number;
  /** 1-based Unicode code point offset from the start of input. */
  position?: number;
  maxBytes?: number;
  actualBytes?: number;
}

export interface UnicodeEscapeSuccess {
  ok: true;
  direction: UnicodeDirection;
  format: UnicodeEscapeFormat;
  scope: UnicodeEscapeScope;
  hexCase: UnicodeHexCase;
  output: string;
  /** Number of code points escaped (escape mode) or escape sequences restored (unescape mode). */
  transformedCount: number;
  inputUnits: number;
  inputCodePoints: number;
  inputBytes: number;
  outputUnits: number;
  outputCodePoints: number;
  outputBytes: number;
  warnings: UnicodeWarningCode[];
}

export interface UnicodeEscapeFailure {
  ok: false;
  direction: UnicodeDirection;
  error: UnicodeError;
}

export type UnicodeEscapeOutcome = UnicodeEscapeSuccess | UnicodeEscapeFailure;

export interface UnicodeToolCapabilities {
  textEncoder: boolean;
  fromCodePoint: boolean;
  codePointAt: boolean;
}

export interface UnicodeInputMetrics {
  units: number;
  codePoints: number;
  bytes: number;
}
