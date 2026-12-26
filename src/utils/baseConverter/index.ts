/**
 * @file Public barrel export for T-33 Base / Radix Converter engine (FEAT-T-33).
 */
export {
  BASE_CONVERTER_LIMITS,
  COMMON_RADICES,
  MAX_BASE_INPUT_LENGTH,
  MAX_RADIX,
  MIN_RADIX,
  type BaseConverterError,
  type BaseConverterErrorCode,
  type CommonRadix,
  type ConvertAllResult,
  type FormatOptions,
  type FormattedBaseEntry,
  type LetterCase,
  type ParseResult,
} from "./types.ts";

export {
  computeBitLength,
  convertAllCommonBases,
  formatBigIntToRadix,
  groupDigits,
  isBigIntSupported,
  isValidRadix,
  parseBigIntByRadix,
} from "./engine.ts";
