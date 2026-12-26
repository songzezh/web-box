/**
 * @file Barrel export for T-13 Text Diff pure-function engine.
 */
export {
  DEFAULT_DIFF_OPTIONS,
  DIFF_TOOL_LIMITS,
  MAX_DIFF_EDIT_DISTANCE,
  MAX_DIFF_INPUT_BYTES,
  MAX_DIFF_LINES,
  MAX_DIFF_TOTAL_BYTES,
  MAX_INLINE_TOKENS,
  type DiffErrorCode,
  type DiffHunk,
  type DiffInputSide,
  type DiffLine,
  type DiffLineType,
  type DiffOptions,
  type DiffOutcome,
  type DiffResult,
  type DiffSummary,
  type DiffToolCapabilities,
  type DiffToolError,
  type DiffValidationConfig,
  type InlineSegment,
  type InputMetrics,
  type SplitRow,
  type SplitRowKind,
  type UnifiedPatchOptions,
} from "./types.ts";

export {
  areDiffToolCapabilitiesAvailable,
  checkDiffToolCapabilities,
  countPhysicalLines,
  findUnpairedSurrogate,
  measureInputMetrics,
  normalizeDiffOptions,
  splitPhysicalLines,
  validateDiffInputs,
} from "./validation.ts";

export {
  computeInlineDiff,
  computeTextDiff,
  tokenizeForInlineDiff,
} from "./diffEngine.ts";

export { exportUnifiedDiff } from "./patchExporter.ts";
