/**
 * @file Public barrel export for T-23 Naming Format Converter pure-function engine.
 */
export {
  DEFAULT_NAMING_FORMAT,
  MAX_NAMING_INPUT_BYTES,
  MAX_NAMING_INPUT_LINES,
  NAMING_CONVERTER_LIMITS,
  NAMING_FORMATS,
  type NamingConvertAllOutcome,
  type NamingConvertAllSuccess,
  type NamingConvertFailure,
  type NamingConvertOptions,
  type NamingConvertSingleOutcome,
  type NamingConvertSingleSuccess,
  type NamingConverterCapabilities,
  type NamingConverterError,
  type NamingConverterErrorCode,
  type NamingFormatDescriptor,
  type NamingFormatId,
  type NamingFormatResultItem,
  type NamingTokenizeOptions,
} from "./types.ts";
export {
  checkNamingCapabilities,
  countPhysicalLines,
  findUnpairedSurrogatePosition,
  isValidNamingFormat,
  measureUtf8Bytes,
  validateNamingInput,
} from "./validation.ts";
export { tokenizeIdentifier } from "./tokenizer.ts";
export {
  capitalizeToken,
  convertAllNamingFormats,
  convertNamingFormat,
  formatTokens,
} from "./converter.ts";
