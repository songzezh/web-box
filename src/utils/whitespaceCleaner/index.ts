/**
 * @file Public barrel export for T-22 Whitespace & Empty Line Cleaner engine.
 */
export {
  DEFAULT_WHITESPACE_CLEAN_OPTIONS,
  EMPTY_LINE_MODES,
  LINE_ENDING_MODES,
  LINE_TRIM_MODES,
  MAX_WHITESPACE_INPUT_BYTES,
  MAX_WHITESPACE_LINE_COUNT,
  TAB_HANDLING_MODES,
  TAB_SIZES,
  WHITESPACE_TOOL_LIMITS,
  type EmptyLineMode,
  type LineEndingMode,
  type LineTrimMode,
  type TabHandlingMode,
  type TabSize,
  type WhitespaceCleanError,
  type WhitespaceCleanErrorCode,
  type WhitespaceCleanLimits,
  type WhitespaceCleanOptions,
  type WhitespaceCleanOutcome,
  type WhitespaceCleanStats,
  type WhitespaceToolCapabilities,
} from "./types.ts";

export {
  areWhitespaceToolCapabilitiesAvailable,
  checkWhitespaceToolCapabilities,
  cleanWhitespace,
  computeInputPreviewMetrics,
  countCodePoints,
  findUnpairedSurrogatePosition,
  measureUtf8Bytes,
  splitPhysicalLines,
  type DetectedLineEnding,
} from "./cleaner.ts";
