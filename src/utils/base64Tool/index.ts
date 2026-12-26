/**
 * @file Public entry point for the pure local RFC 4648 Base64 codec engine (FEAT-T-03).
 */
export {
  BASE64_TOOL_LIMITS,
  MAX_BASE64_FILE_BYTES,
  MAX_BASE64_TEXT_BYTES,
  MIME_LINE_LENGTH,
  type Base64BytesDecodeOutcome,
  type Base64Capabilities,
  type Base64DecodeBytesResult,
  type Base64DecodeOptions,
  type Base64DecodeTextResult,
  type Base64Direction,
  type Base64EncodeOptions,
  type Base64EncodeResult,
  type Base64Error,
  type Base64ErrorCode,
  type Base64FailureResult,
  type Base64FileEncodeOptions,
  type Base64TextDecodeOutcome,
  type Base64TextEncodeOutcome,
  type Base64Variant,
  type DataUriMetadata,
} from "./types.ts";

export {
  extractDataUri,
  inferExtensionFromMime,
  normalizeMimeType,
} from "./mime.ts";

export {
  areBase64CapabilitiesAvailable,
  checkBase64Capabilities,
  decodeBase64ToBytes,
  decodeBase64ToText,
  encodeBytesToBase64,
  encodeFileBytesToBase64,
  encodeTextToBase64,
  findUnpairedSurrogateIndex,
  measureUtf8Bytes,
  wrapBase64Lines,
} from "./engine.ts";
