/**
 * @file Public barrel export for T-01 Text Statistics & Case Converter engine (FEAT-T-01).
 */
export {
  DEFAULT_TEXT_CASE_MODE,
  MAX_TEXT_INPUT_BYTES,
  TEXT_CASE_MODES,
  TEXT_TOOL_LIMITS,
  type BasicCaseMode,
  type NamingCaseMode,
  type TextCaseGroup,
  type TextCaseMode,
  type TextCaseModeDescriptor,
  type TextCaseOutcome,
  type TextCaseSuccess,
  type TextStats,
  type TextStatsOutcome,
  type TextStatsSuccess,
  type TextToolCapabilities,
  type TextToolError,
  type TextToolErrorCode,
  type TextToolFailure,
  type TextToolOptions,
} from "./types.ts";

export {
  areTextToolCapabilitiesAvailable,
  checkTextToolCapabilities,
  countCodePoints,
  findUnpairedSurrogatePosition,
  isValidTextCaseMode,
  measureUtf8Bytes,
  validateTextInput,
} from "./validation.ts";

export { EMPTY_TEXT_STATS, computeTextStats } from "./stats.ts";

export { convertTextCase, tokenizeIdentifierLine } from "./caseConverter.ts";
