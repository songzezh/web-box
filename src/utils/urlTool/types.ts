/**
 * @file Core domain types, limits, and error contracts for T-04 URL Codec & Parser (FEAT-T-04).
 * Purely in-memory, zero persistence, zero logging of user input/output.
 */

export type UrlCodecMode = "component" | "uri" | "form";

export type UrlCodecDirection = "encode" | "decode";

export type UrlHexCase = "upper" | "lower";

export type UrlInputKind = "full-url" | "relative-url" | "query-string";

export type UrlParamScope = "query" | "hash";

export type UrlParamPart = "key" | "value";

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
  /** Treat '+' as space when decoding Query parameters (Form rule). Default: true. */
  plusAsSpace?: boolean;
}

export interface UrlBuildOptions {
  /** Encode spaces as '+' (Form rule) instead of '%20' (RFC 3986). Default: true. */
  plusAsSpace?: boolean;
  /** Additionally escape ! ' ( ) * when encoding parameter keys/values. Default: false. */
  strictRfc3986?: boolean;
  /** Optional edited hash query parameters to rebuild hash fragment alongside search params. */
  hashQueryParams?: readonly UrlQueryParamEntry[];
}

export interface UrlToolError {
  code: UrlToolErrorCode;
  /** 1-based UTF-16 code-unit index when safely locatable (never embeds user input). */
  position?: number;
  /** 1-based parameter index when a Query/Hash parameter fails strict decoding. */
  paramIndex?: number;
  /** Which part of the parameter failed strict decoding. */
  paramPart?: UrlParamPart;
  /** Whether the failing parameter belonged to main Query or Hash Query. */
  paramScope?: UrlParamScope;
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
  id: string;
  index: number;
  enabled: boolean;
  rawKey: string;
  decodedKey: string;
  rawValue: string;
  decodedValue: string;
  hasEquals: boolean;
}

export interface UrlParseSuccess {
  ok: true;
  inputKind: UrlInputKind;
  plusAsSpace: boolean;
  /** Base prefix before '?' and '#' used for lossless reconstruction. */
  baseUrl: string;
  /** Preserves whether a pure query-string input started with '?'. */
  hasLeadingQuestionMark: boolean;
  protocol: string;
  origin: string;
  host: string;
  hostname: string;
  port: string;
  username: string;
  decodedUsername: string;
  password: string;
  decodedPassword: string;
  pathname: string;
  decodedPathname: string;
  pathSegments: string[];
  search: string;
  hash: string;
  decodedHash: string;
  /** Hash portion before any '?' (e.g. '#/users' or '#section'). */
  hashBase: string;
  /** Raw query string inside Hash starting with '?' (e.g. '?id=10&sort=asc'), or ''. */
  hashSearch: string;
  queryParams: UrlQueryParamEntry[];
  hashQueryParams: UrlQueryParamEntry[];
  inputBytes: number;
}

export interface UrlBuildSuccess {
  ok: true;
  url: string;
  queryString: string;
}

export interface UrlToolFailure {
  ok: false;
  error: UrlToolError;
}

export type UrlCodecOutcome = UrlCodecSuccess | UrlToolFailure;
export type UrlParseOutcome = UrlParseSuccess | UrlToolFailure;
export type UrlBuildOutcome = UrlBuildSuccess | UrlToolFailure;
