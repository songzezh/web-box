/**
 * @file Public types, A-013 safety limits, and A-016 candidate whitelist for
 * T-35 HTML Entity Encode / Decode (FEAT-T-35).
 *
 * T-35 HTML 实体编解码公共类型、A-013 输入上限与 A-016 显式可测试白名单。
 */
import { NAMED_ENTITY_TABLE_COUNT } from "./namedEntities.ts";

export type HtmlEntityDirection = "encode" | "decode";

export type HtmlEntityScope = "special" | "non-ascii" | "all";

export type HtmlEntityFormat = "named" | "decimal" | "hex";

export type HtmlEntityNamedFallback = "decimal" | "hex";

export type HtmlEntityAposStyle = "numeric" | "named";

export type HtmlEntityHexCase = "upper" | "lower";

export type HtmlEntityUnknownNamedMode = "preserve" | "strict";

export interface HtmlEntityPosition {
  /** 1-based line number (CRLF / LF / CR each count as one line break). */
  line: number;
  /** 1-based Unicode code-point column (leading BOM counts as column 1). */
  column: number;
}

export type HtmlEntityErrorCode =
  | "EMPTY_INPUT"
  | "INPUT_TOO_LARGE"
  | "INVALID_RAW_SURROGATE"
  | "CAPABILITY_UNAVAILABLE"
  | "EMPTY_NUMERIC_ENTITY"
  | "INVALID_NUMERIC_ENTITY"
  | "NULL_CHAR_ENTITY"
  | "SURROGATE_CHAR_ENTITY"
  | "CODEPOINT_OUT_OF_RANGE"
  | "UNKNOWN_NAMED_ENTITY"
  | "RUNTIME_ERROR";

export type HtmlEntityWarningCode =
  | "BOM_IGNORED"
  | "UNKNOWN_NAMED_ENTITY_PRESERVED"
  | "CONTROL_CHARS_PRESENT";

export interface HtmlEntityWarning {
  code: HtmlEntityWarningCode;
  /** 1-based source position for unknown named entities (never leaks raw text). */
  position?: HtmlEntityPosition;
}

export interface HtmlEntityError {
  code: HtmlEntityErrorCode;
  position?: HtmlEntityPosition;
  maxBytes?: number;
  actualBytes?: number;
}

export interface HtmlEntityEncodeOptions {
  scope?: HtmlEntityScope;
  format?: HtmlEntityFormat;
  namedFallback?: HtmlEntityNamedFallback;
  aposStyle?: HtmlEntityAposStyle;
  hexCase?: HtmlEntityHexCase;
  skipExistingEntities?: boolean;
  preserveNewlines?: boolean;
}

export interface HtmlEntityDecodeOptions {
  unknownNamedEntity?: HtmlEntityUnknownNamedMode;
}

export interface HtmlEntityResolvedOptions {
  scope: HtmlEntityScope;
  format: HtmlEntityFormat;
  namedFallback: HtmlEntityNamedFallback;
  aposStyle: HtmlEntityAposStyle;
  hexCase: HtmlEntityHexCase;
  skipExistingEntities: boolean;
  preserveNewlines: boolean;
  unknownNamedEntity: HtmlEntityUnknownNamedMode;
}

export interface HtmlEntityStats {
  inputBytes: number;
  outputBytes: number;
  inputChars: number;
  inputCodePoints: number;
  outputCodePoints: number;
  inputLines: number;
  convertedCount: number;
  skippedExistingCount: number;
  unknownNamedCount: number;
  durationMs: number;
}

export interface HtmlEntityInputMetrics {
  chars: number;
  codePoints: number;
  bytes: number;
  lines: number;
}

export interface HtmlEntitySuccess {
  ok: true;
  direction: HtmlEntityDirection;
  output: string;
  warnings: HtmlEntityWarning[];
  stats: HtmlEntityStats;
  bomIgnored: boolean;
}

export interface HtmlEntityFailure {
  ok: false;
  direction: HtmlEntityDirection;
  error: HtmlEntityError;
  bomIgnored: boolean;
}

export type HtmlEntityOutcome = HtmlEntitySuccess | HtmlEntityFailure;

export interface HtmlEntityCapabilities {
  textEncoder: boolean;
  fromCodePoint: boolean;
  entityTableLoaded: boolean;
}

/**
 * A-013 candidate safety limits (UTF-8 byte cap pending target-device verification).
 */
export const MAX_HTML_ENTITY_INPUT_BYTES = 5 * 1024 * 1024; // 5 MiB

export const HTML_ENTITY_LIMITS = Object.freeze({
  maxInputBytes: MAX_HTML_ENTITY_INPUT_BYTES,
  maxRecordedUnknownWarnings: 200,
});

/**
 * A-016 explicit, displayable, testable candidate configuration whitelist.
 */
export const HTML_ENTITY_CANDIDATE_WHITELIST = Object.freeze({
  entityTableStandard: "WHATWG HTML5",
  entityTableCount: NAMED_ENTITY_TABLE_COUNT,
  entityTableFreezeStatus: "candidate-pending-freeze" as const,
  directions: ["encode", "decode"] as const,
  scopes: ["special", "non-ascii", "all"] as const,
  formats: ["named", "decimal", "hex"] as const,
  namedFallbacks: ["decimal", "hex"] as const,
  aposStyles: ["numeric", "named"] as const,
  hexCases: ["upper", "lower"] as const,
  unknownNamedModes: ["preserve", "strict"] as const,
  defaultDirection: "encode" as HtmlEntityDirection,
  defaultScope: "special" as HtmlEntityScope,
  defaultFormat: "named" as HtmlEntityFormat,
  defaultNamedFallback: "decimal" as HtmlEntityNamedFallback,
  defaultAposStyle: "numeric" as HtmlEntityAposStyle,
  defaultHexCase: "upper" as HtmlEntityHexCase,
  defaultSkipExistingEntities: false,
  defaultPreserveNewlines: true,
  defaultUnknownNamedEntity: "preserve" as HtmlEntityUnknownNamedMode,
  semicolonRequired: true,
  windows1252C1Remap: false,
  nullCharReferencePolicy: "reject" as const,
  unicodeNormalization: "none" as const,
});

export const DEFAULT_HTML_ENTITY_OPTIONS: Readonly<HtmlEntityResolvedOptions> =
  Object.freeze({
    scope: HTML_ENTITY_CANDIDATE_WHITELIST.defaultScope,
    format: HTML_ENTITY_CANDIDATE_WHITELIST.defaultFormat,
    namedFallback: HTML_ENTITY_CANDIDATE_WHITELIST.defaultNamedFallback,
    aposStyle: HTML_ENTITY_CANDIDATE_WHITELIST.defaultAposStyle,
    hexCase: HTML_ENTITY_CANDIDATE_WHITELIST.defaultHexCase,
    skipExistingEntities:
      HTML_ENTITY_CANDIDATE_WHITELIST.defaultSkipExistingEntities,
    preserveNewlines: HTML_ENTITY_CANDIDATE_WHITELIST.defaultPreserveNewlines,
    unknownNamedEntity:
      HTML_ENTITY_CANDIDATE_WHITELIST.defaultUnknownNamedEntity,
  });
