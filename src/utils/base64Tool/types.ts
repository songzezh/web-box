/**
 * @file Core domain types, limits, and error contracts for T-03 Base64 Tool (FEAT-T-03).
 * Purely in-memory, zero persistence, zero logging of user input/output.
 */

export type Base64Variant = "standard" | "url";

export type Base64Direction = "encode" | "decode";

export type Base64ErrorCode =
  | "CAPABILITY_UNAVAILABLE"
  | "INVALID_OPTIONS"
  | "EMPTY_INPUT"
  | "INPUT_TOO_LARGE"
  | "FILE_TOO_LARGE"
  | "INVALID_RAW_SURROGATE"
  | "MIXED_ALPHABET"
  | "INVALID_CHARACTER"
  | "INVALID_LENGTH"
  | "INVALID_PADDING"
  | "NON_CANONICAL_PADDING_BITS"
  | "INVALID_UTF8_BINARY"
  | "RESOURCE_EXHAUSTED";

/**
 * A-013 assumption limits (subject to target-device verification).
 */
export const MAX_BASE64_TEXT_BYTES = 5 * 1024 * 1024; // 5 MiB UTF-8 text input
export const MAX_BASE64_FILE_BYTES = 10 * 1024 * 1024; // 10 MiB local file input
export const MIME_LINE_LENGTH = 76;

export const BASE64_TOOL_LIMITS = {
  maxTextBytes: MAX_BASE64_TEXT_BYTES,
  maxFileBytes: MAX_BASE64_FILE_BYTES,
  mimeLineLength: MIME_LINE_LENGTH,
} as const;

export interface Base64Capabilities {
  textEncoder: boolean;
  textDecoder: boolean;
  uint8Array: boolean;
}

export interface Base64EncodeOptions {
  variant?: Base64Variant;
  omitPadding?: boolean;
  mimeLineWrap?: boolean;
  maxBytes?: number;
}

export interface Base64DecodeOptions {
  variant?: Base64Variant;
  allowUnpadded?: boolean;
  maxBytes?: number;
}

export interface Base64FileEncodeOptions {
  variant?: Base64Variant;
  omitPadding?: boolean;
  mimeLineWrap?: boolean;
  asDataUri?: boolean;
  mimeType?: string;
  maxFileBytes?: number;
}

export interface DataUriMetadata {
  rawHeader: string;
  mimeType: string;
  extension: string;
  payloadOffset: number;
}

export interface Base64Error {
  code: Base64ErrorCode;
  /** 1-based character index within the normalized payload when safely locatable (never embeds user input). */
  position?: number;
  /** Safe numeric byte limit for INPUT_TOO_LARGE / FILE_TOO_LARGE. */
  maxBytes?: number;
  /** Safe detected byte count for INPUT_TOO_LARGE / FILE_TOO_LARGE. */
  actualBytes?: number;
  /** Present on INVALID_UTF8_BINARY so callers can offer direct binary download without leaking text. */
  binaryBytes?: Uint8Array;
  /** Optional Data URI metadata preserved for binary fallback download. */
  dataUri?: DataUriMetadata;
}

export interface Base64EncodeResult {
  ok: true;
  direction: "encode";
  variant: Base64Variant;
  omitPadding: boolean;
  mimeLineWrap: boolean;
  output: string;
  inputBytes: number;
  outputBytes: number;
  asDataUri?: boolean;
  mimeType?: string;
}

export interface Base64DecodeTextResult {
  ok: true;
  direction: "decode";
  variant: Base64Variant;
  output: string;
  bytes: Uint8Array;
  inputBytes: number;
  outputBytes: number;
  hasLeadingBom: boolean;
  dataUri?: DataUriMetadata;
}

export interface Base64DecodeBytesResult {
  ok: true;
  variant: Base64Variant;
  bytes: Uint8Array;
  inputBytes: number;
  outputBytes: number;
  dataUri?: DataUriMetadata;
}

export interface Base64FailureResult {
  ok: false;
  error: Base64Error;
}

export type Base64TextEncodeOutcome = Base64EncodeResult | Base64FailureResult;
export type Base64TextDecodeOutcome =
  | Base64DecodeTextResult
  | Base64FailureResult;
export type Base64BytesDecodeOutcome =
  | Base64DecodeBytesResult
  | Base64FailureResult;
