/**
 * @file Core domain types, A-013 limits, format whitelist (A-016), and safe error
 * contracts for T-23 Naming Format Converter (FEAT-T-23).
 * Purely in-memory, zero persistence, zero logging of user input/output.
 */

export type NamingFormatId =
  | "camel"
  | "pascal"
  | "snake"
  | "screaming-snake"
  | "kebab"
  | "cobol"
  | "train"
  | "dot"
  | "path"
  | "title"
  | "sentence"
  | "flat"
  | "upper-flat";

export interface NamingFormatDescriptor {
  id: NamingFormatId;
  label: string;
  example: string;
}

/**
 * A-016 explicit testable format whitelist for T-23.
 */
export const NAMING_FORMATS: readonly NamingFormatDescriptor[] = [
  { id: "camel", label: "camelCase", example: "userProfileId" },
  { id: "pascal", label: "PascalCase", example: "UserProfileId" },
  { id: "snake", label: "snake_case", example: "user_profile_id" },
  {
    id: "screaming-snake",
    label: "SCREAMING_SNAKE_CASE",
    example: "USER_PROFILE_ID",
  },
  { id: "kebab", label: "kebab-case", example: "user-profile-id" },
  { id: "cobol", label: "COBOL-CASE", example: "USER-PROFILE-ID" },
  { id: "train", label: "Train-Case", example: "User-Profile-Id" },
  { id: "dot", label: "dot.case", example: "user.profile.id" },
  { id: "path", label: "path/case", example: "user/profile/id" },
  { id: "title", label: "Title Case", example: "User Profile Id" },
  { id: "sentence", label: "Sentence case", example: "User profile id" },
  { id: "flat", label: "flatcase", example: "userprofileid" },
  { id: "upper-flat", label: "UPPERFLATCASE", example: "USERPROFILEID" },
] as const;

export const DEFAULT_NAMING_FORMAT: NamingFormatId = "camel";

/**
 * A-013 assumption limits (subject to target-device verification).
 */
export const MAX_NAMING_INPUT_BYTES = 5 * 1024 * 1024; // 5 MiB UTF-8 text input
export const MAX_NAMING_INPUT_LINES = 50_000;

export const NAMING_CONVERTER_LIMITS = {
  maxInputBytes: MAX_NAMING_INPUT_BYTES,
  maxInputLines: MAX_NAMING_INPUT_LINES,
} as const;

export type NamingConverterErrorCode =
  | "CAPABILITY_UNAVAILABLE"
  | "INVALID_OPTIONS"
  | "EMPTY_INPUT"
  | "INPUT_TOO_LARGE"
  | "TOO_MANY_LINES"
  | "INVALID_RAW_SURROGATE";

export interface NamingConverterCapabilities {
  textEncoder: boolean;
}

export interface NamingTokenizeOptions {
  /**
   * When false (default), digits stay attached to preceding letters
   * (e.g. `v2ApiClient` -> `["v2", "Api", "Client"]`).
   * When true, letter/digit transitions create separate tokens
   * (e.g. `v2ApiClient` -> `["v", "2", "Api", "Client"]`).
   */
  splitDigits?: boolean;
}

export interface NamingConvertOptions extends NamingTokenizeOptions {
  /** Trim leading and trailing whitespace on each line (default: true). */
  trimLines?: boolean;
  /** Override A-013 UTF-8 byte cap (primarily for tests). */
  maxBytes?: number;
  /** Override A-013 line count cap (primarily for tests). */
  maxLines?: number;
}

export interface NamingConverterError {
  code: NamingConverterErrorCode;
  /** 1-based UTF-16 code-unit position when safely locatable (never embeds user input). */
  position?: number;
  /** Safe numeric byte limit for INPUT_TOO_LARGE. */
  maxBytes?: number;
  /** Safe detected byte count for INPUT_TOO_LARGE. */
  actualBytes?: number;
  /** Safe numeric line limit for TOO_MANY_LINES. */
  maxLines?: number;
  /** Safe detected line count for TOO_MANY_LINES. */
  actualLines?: number;
}

export interface NamingConvertSingleSuccess {
  ok: true;
  format: NamingFormatId;
  output: string;
  lineCount: number;
  nonEmptyLineCount: number;
  inputBytes: number;
  outputBytes: number;
  /** Tokens of the first non-empty line for diagnostics/testing. */
  previewTokens: string[];
}

export interface NamingFormatResultItem {
  format: NamingFormatId;
  label: string;
  output: string;
}

export interface NamingConvertAllSuccess {
  ok: true;
  results: NamingFormatResultItem[];
  lineCount: number;
  nonEmptyLineCount: number;
  inputBytes: number;
  /** Tokens of the first non-empty line for diagnostics/testing. */
  previewTokens: string[];
}

export interface NamingConvertFailure {
  ok: false;
  error: NamingConverterError;
}

export type NamingConvertSingleOutcome =
  | NamingConvertSingleSuccess
  | NamingConvertFailure;

export type NamingConvertAllOutcome =
  | NamingConvertAllSuccess
  | NamingConvertFailure;
