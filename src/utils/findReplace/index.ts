/**
 * @file Public barrel export for T-25 Text Find & Replace pure engine.
 */
export {
  DEFAULT_EXECUTION_BUDGET_MS,
  DEFAULT_FIND_REPLACE_OPTIONS,
  FIND_REPLACE_LIMITS,
  MAX_FIND_REPLACE_INPUT_BYTES,
  MAX_HIGHLIGHT_MATCHES,
  MAX_MATCH_COUNT,
  type FindReplaceCapabilities,
  type FindReplaceError,
  type FindReplaceErrorCode,
  type FindReplaceErrorField,
  type FindReplaceFailure,
  type FindReplaceLimits,
  type FindReplaceOptions,
  type FindReplaceOutcome,
  type FindReplaceStats,
  type FindReplaceStatus,
  type FindReplaceSuccess,
  type InputPreviewMetrics,
  type MatchItem,
  type ReplaceScope,
} from "./types.ts";

export {
  areFindReplaceCapabilitiesAvailable,
  checkFindReplaceCapabilities,
  computeInputPreviewMetrics,
  countPhysicalLines,
  findUnpairedSurrogatePosition,
  getUtf8ByteLength,
  normalizeAndValidateOptions,
  validateTextField,
} from "./validation.ts";

export {
  advanceCodePointIndex,
  escapeRegExpLiteral,
  expandRegexReplacement,
  runFindReplace,
  unescapeReplacementText,
} from "./engine.ts";
