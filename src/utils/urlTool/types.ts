/**
 * @file Core domain types, limits, and error contracts for T-04 URL Codec & Parser (FEAT-T-04).
 * Purely in-memory, zero persistence, zero logging of user input/output.
 */

export type UrlCodecMode = "component" | "uri" | "form";

export type UrlCodecDirection = "encode" | "decode";

export type UrlHexCase = "upper" | "lower";

export type UrlToolErrorCode =
  | "CAPABILITY_UNAVAILABLE"
  | "INVALID_OPTIONS"
  | "EMPTY_INPUT"
  | "INPUT_TOO_LARGE"
  | "INVALID_RAW_SURROGATE"
  | "INCOMPLETE_PERCENT_ENCODING"
  | "INVALID_PERCENT_ENCODING"
  | "INVALID_UTF8_SEQUENCE"
  | "INVALID_URL"
  | "RESOURCE_EXHAUSTED";

/**
 * A-013 assumption limit (subject to target-device verification).
 */
export const MAX_URL_INPUT_BYTES = 5 * 1024 * 1024; // 5 MiB UTF-8 text input

export const URL_TOOL_LIMITS = {
  maxInputBytes: MAX_URL_INPUT_BYTES,
} as const;

export interface UrlToolCapabilities {
  textEncoder: boolean;
  textDecoder: boolean;
  urlApi: boolean;
}

export interface UrlCodecOptions {
  mode?: UrlCodecMode;
  strictRfc3986?: boolean;
  hexCase?: UrlHexCase;
  maxBytes?: number;
}

export interface UrlParseOptions {
  maxBytes?: number;
}

export interface UrlToolError {
  code: UrlToolErrorCode;
  /** 1-based UTF-16 code-unit index when safely locatable (never embeds user input). */
  position?: number;
  /** Safe numeric byte limit for INPUT_TOO_LARGE. */
  maxBytes?: number;
  /** Safe detected byte count for INPUT_TOO_LARGE. */
  actualBytes?: number;
}

export interface UrlCodecSuccess {
  ok: true;
  direction: UrlCodecDirection;
  mode: UrlCodecMode;
  strictRfc3986: boolean;
  hexCase: UrlHexCase;
  output: string;
  inputChars: number;
  outputChars: number;
  inputBytes: number;
  outputBytes: number;
}

export interface UrlQueryParamEntry {
  index: number;
  rawKey: string;
  decodedKey: string;
  rawValue: string;
  decodedValue: string;
  hasEquals: boolean;
  keyDecodeError?: UrlToolErrorCode;
  valueDecodeError?: UrlToolErrorCode;
}

export interface UrlParseSuccess {
  ok: true;
  protocol: string;
  host: string;
  hostname: string;
  port: string;
  pathname: string;
  decodedPathname: string;
  pathnameDecodeError?: UrlToolErrorCode;
  search: string;
  hash: string;
  decodedHash: string;
  hashDecodeError?: UrlToolErrorCode;
  origin: string;
  queryParams: UrlQueryParamEntry[];
  inputBytes: number;
}

export interface UrlToolFailure {
  ok: false;
  error: UrlToolError;
}

export type UrlCodecOutcome = UrlCodecSuccess | UrlToolFailure;
export type UrlParseOutcome = UrlParseSuccess | UrlToolFailure;
