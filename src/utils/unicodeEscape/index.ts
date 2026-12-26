/**
 * @file Public barrel export for T-34 Unicode Escape / Unescape engine.
 */
export {
  DEFAULT_UNICODE_ESCAPE_OPTIONS,
  MAX_UNICODE_INPUT_BYTES,
  UNICODE_ESCAPE_FORMATS,
  UNICODE_ESCAPE_LIMITS,
  UNICODE_ESCAPE_SCOPES,
  UNICODE_HEX_CASES,
  type UnicodeDirection,
  type UnicodeError,
  type UnicodeErrorCode,
  type UnicodeEscapeFailure,
  type UnicodeEscapeFormat,
  type UnicodeEscapeOptions,
  type UnicodeEscapeOutcome,
  type UnicodeEscapeScope,
  type UnicodeEscapeSuccess,
  type UnicodeHexCase,
  type UnicodeInputMetrics,
  type UnicodeToolCapabilities,
  type UnicodeWarningCode,
} from "./types.ts";

export {
  areUnicodeToolCapabilitiesAvailable,
  checkUnicodeToolCapabilities,
  computeUnicodeInputMetrics,
  countCodePoints,
  findFirstUnpairedSurrogate,
  hasControlCharacters,
  measureUtf8Bytes,
  resolveUnicodeOptions,
  type ResolvedUnicodeOptions,
  type TextLocation,
} from "./validation.ts";

export { escapeUnicode, unescapeUnicode } from "./engine.ts";
