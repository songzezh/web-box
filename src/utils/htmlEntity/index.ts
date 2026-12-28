/**
 * @file Public barrel export for T-35 HTML Entity Encode / Decode pure engine.
 * Re-exports shared 1-based position helpers from T-02 jsonTool/position.ts.
 */
export {
  getCodePointSelectionEnd,
  positionToUtf16Offset,
  utf16OffsetToPosition,
} from "../jsonTool/position.ts";
export {
  areHtmlEntityCapabilitiesAvailable,
  checkHtmlEntityCapabilities,
} from "./capabilities.ts";
export {
  computeHtmlEntityMetrics,
  decodeHtmlEntities,
  encodeHtmlEntities,
} from "./engine.ts";
export {
  ENCODE_NAMED_MAP,
  NAMED_ENTITIES,
  NAMED_ENTITY_TABLE_COUNT,
} from "./namedEntities.ts";
export {
  DEFAULT_HTML_ENTITY_OPTIONS,
  HTML_ENTITY_CANDIDATE_WHITELIST,
  HTML_ENTITY_LIMITS,
  MAX_HTML_ENTITY_INPUT_BYTES,
  type HtmlEntityAposStyle,
  type HtmlEntityCapabilities,
  type HtmlEntityDecodeOptions,
  type HtmlEntityDirection,
  type HtmlEntityEncodeOptions,
  type HtmlEntityError,
  type HtmlEntityErrorCode,
  type HtmlEntityFailure,
  type HtmlEntityFormat,
  type HtmlEntityHexCase,
  type HtmlEntityInputMetrics,
  type HtmlEntityNamedFallback,
  type HtmlEntityOutcome,
  type HtmlEntityPosition,
  type HtmlEntityResolvedOptions,
  type HtmlEntityScope,
  type HtmlEntityStats,
  type HtmlEntitySuccess,
  type HtmlEntityUnknownNamedMode,
  type HtmlEntityWarning,
  type HtmlEntityWarningCode,
} from "./types.ts";
