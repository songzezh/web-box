/**
 * @file Public types, A-013 limits, and A-016 parameter whitelists for T-15 Local QR Code Generator (FEAT-T-15).
 *
 * Strictly aligned with SRS-08 / SDD-T15:
 * - Error correction levels: L, M (default), Q, H
 * - Output size: integer 128..2048 px (default 512 px; presets 128/256/512/1024/2048)
 * - Quiet zone margin: integer 0..8 modules (default 4 modules per ISO/IEC 18004)
 * - Text input A-013 upper cap: 5 MiB UTF-8 bytes; QR Version 40 Byte capacities per ECC level
 * - PNG minimum module size: 2x2 px per module including quiet zone
 */

export type QrErrorCorrectionLevel = "L" | "M" | "Q" | "H";

export type QrContentMode = "text" | "wifi";

export type WifiEncryption = "WPA" | "WEP" | "nopass";

export interface WifiPayloadInput {
  ssid: string;
  encryption: WifiEncryption;
  password: string;
  hidden: boolean;
}

export const QR_ECC_LEVELS = ["L", "M", "Q", "H"] as const;

export const QR_SIZE_PRESETS = [128, 256, 512, 1024, 2048] as const;

export type QrSizePreset = (typeof QR_SIZE_PRESETS)[number];

/**
 * ISO/IEC 18004 Version 40 Byte-mode maximum byte capacities per ECC level.
 */
export const QR_ECC_MAX_BYTES: Readonly<Record<QrErrorCorrectionLevel, number>> = {
  L: 2953,
  M: 2331,
  Q: 1663,
  H: 1273,
};

/**
 * Frozen A-013 limits and A-016 defaults for T-15.
 */
export const QR_LIMITS = {
  /** A-013 general text input upper limit (5 MiB UTF-8 bytes). */
  maxTextInputBytes: 5 * 1024 * 1024,
  minSize: 128,
  maxSize: 2048,
  defaultSize: 512 as QrSizePreset,
  minMargin: 0,
  maxMargin: 8,
  defaultMargin: 4,
  recommendedMinMargin: 2,
  minPngModulePx: 2,
  minContrastRatio: 4.5,
  defaultEcc: "M" as QrErrorCorrectionLevel,
  defaultForeground: "#000000",
  defaultBackground: "#FFFFFF",
} as const;

export type QrErrorCode =
  | "EMPTY_INPUT"
  | "WIFI_SSID_REQUIRED"
  | "INVALID_UNICODE"
  | "INPUT_TOO_LARGE"
  | "CAPACITY_EXCEEDED"
  | "INVALID_ECC"
  | "INVALID_SIZE"
  | "INVALID_MARGIN"
  | "INVALID_COLOR"
  | "ENCODE_FAILED";

export interface QrGenerationError {
  code: QrErrorCode;
  /** Safe numeric metadata only — never contains user input or passwords. */
  byteLength?: number;
  maxBytes?: number;
  ecc?: QrErrorCorrectionLevel;
  field?: "foreground" | "background" | "size" | "margin" | "ecc" | "content";
}

export type QrWarningCode =
  | "LOW_CONTRAST"
  | "INVERTED_COLORS"
  | "SMALL_QUIET_ZONE"
  | "PNG_SIZE_TOO_SMALL";

export interface QrWarning {
  code: QrWarningCode;
  contrastRatio?: number;
  margin?: number;
  requiredMinSize?: number;
}

export interface QrMatrix {
  readonly version: number;
  readonly size: number;
  /** Row-major flat boolean array of length `size * size` (`true` = dark module). */
  readonly modules: ReadonlyArray<boolean>;
}

export interface QrGenerateRequest {
  content: string;
  ecc?: QrErrorCorrectionLevel;
  size?: number;
  margin?: number;
  foreground?: string;
  background?: string;
}

export interface QrGenerationSuccess {
  ok: true;
  version: number;
  ecc: QrErrorCorrectionLevel;
  matrixSize: number;
  totalModules: number;
  size: number;
  margin: number;
  foreground: string;
  background: string;
  byteLength: number;
  maxBytesForEcc: number;
  eciUtf8: boolean;
  contrastRatio: number;
  canExportPng: boolean;
  pngModulePx: number;
  svg: string;
  matrix: QrMatrix;
  warnings: QrWarning[];
}

export interface QrGenerationFailure {
  ok: false;
  error: QrGenerationError;
}

export type QrGenerationResult = QrGenerationSuccess | QrGenerationFailure;
