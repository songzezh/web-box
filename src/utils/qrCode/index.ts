/**
 * @file Public barrel exports for T-15 Local QR Code Generator engine.
 */

export {
  QR_ECC_LEVELS,
  QR_ECC_MAX_BYTES,
  QR_LIMITS,
  QR_SIZE_PRESETS,
  type QrContentMode,
  type QrErrorCode,
  type QrErrorCorrectionLevel,
  type QrGenerateRequest,
  type QrGenerationError,
  type QrGenerationFailure,
  type QrGenerationResult,
  type QrGenerationSuccess,
  type QrMatrix,
  type QrSizePreset,
  type QrWarning,
  type QrWarningCode,
  type WifiEncryption,
  type WifiPayloadInput,
} from "./types.ts";

export {
  buildWifiPayload,
  encodeUtf8NoBom,
  escapeWifiField,
  hasUnpairedSurrogate,
  measureUtf8Bytes,
  type WifiBuildResult,
} from "./payload.ts";

export {
  containsNonAsciiBytes,
  encodeQrBytes,
  getMaxPayloadBytes,
  getNumDataCodewords,
  type EncodeQrOutput,
} from "./encoder.ts";

export {
  computePngModulePx,
  exportQrPngBlob,
  renderQrSvg,
  renderQrToCanvas,
  type QrRenderOptions,
} from "./renderer.ts";

export {
  evaluateQrWarnings,
  generateQrCode,
  isValidEccLevel,
  validateStrictHexColor,
} from "./engine.ts";
