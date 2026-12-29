/**
 * @file Public barrel export for T-44 Random String Generator engine (FEAT-T-44).
 */

export {
  CsprngRuntimeError,
  CsprngUnavailableError,
  checkCsprngCapability,
  csprngRandomBytes,
  csprngRandomInt,
  csprngSampleUniqueIndices,
  csprngShuffle,
  type ByteCryptoProvider,
  type CryptoProvider,
  type CsprngCapability,
  type RandomCryptoProvider,
} from "../crypto/csprng.ts";

export {
  BATCH_OUTPUT_FORMATS,
  BUILTIN_CHARSETS,
  BYTE_ENCODINGS,
  BYTE_LENGTH_PRESETS,
  CHARSET_PRESET_IDS,
  DEFAULT_RANDOM_STRING_REQUEST,
  PATTERN_PLACEHOLDERS,
  PATTERN_PLACEHOLDER_MAP,
  RANDOM_STRING_LIMITS,
  RANDOM_STRING_MODES,
  type AlphabetResolution,
  type BatchOutputFormat,
  type ByteEncoding,
  type BytesConfig,
  type CharsetConfig,
  type CharsetPresetId,
  type EntropyAssessment,
  type EntropyLevel,
  type ExportFileMeta,
  type GenerateRandomStringsFailure,
  type GenerateRandomStringsOutcome,
  type GenerateRandomStringsResult,
  type ParsedPattern,
  type PatternConfig,
  type PatternPlaceholder,
  type PatternToken,
  type RandomStringError,
  type RandomStringErrorCode,
  type RandomStringMode,
  type RandomStringRequest,
  type RandomStringWarning,
} from "./types.ts";

export { hasUnpairedSurrogate, parsePattern } from "./pattern.ts";

export {
  classifyEntropyLevel,
  computeBytesCombinationSpace,
  computeCharsetCombinationSpace,
  computePatternCombinationSpace,
  evaluateBytesEntropy,
  evaluateCharsetEntropy,
  evaluatePatternEntropy,
  evaluateRandomStringEntropy,
  resolveCharsetAlphabet,
} from "./entropy.ts";

export {
  buildExportFileMeta,
  encodeBytes,
  formatBatchOutput,
  generateRandomStrings,
  generateRandomStringsAsync,
  type GenerateRuntimeOptions,
} from "./engine.ts";
