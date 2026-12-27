/**
 * @file Core validation, scanability contrast evaluation, and QR generation orchestrator
 * for T-15 Local QR Code Generator (FEAT-T-15).
 *
 * Security & privacy invariants:
 * - 100% pure local in-memory execution
 * - Zero network requests, zero storage writes, zero console logging
 * - Error objects never echo user content or Wi-Fi passwords
 */

import {
  getContrastRatio,
  getRelativeLuminance,
} from "../../features/color-palette/colorMath.ts";
import {
  containsNonAsciiBytes,
  encodeQrBytes,
  getMaxPayloadBytes,
} from "./encoder.ts";
import { encodeUtf8NoBom, hasUnpairedSurrogate } from "./payload.ts";
import { computePngModulePx, renderQrSvg } from "./renderer.ts";
import {
  QR_ECC_LEVELS,
  QR_LIMITS,
  type QrErrorCorrectionLevel,
  type QrGenerateRequest,
  type QrGenerationResult,
  type QrWarning,
} from "./types.ts";

const STRICT_HEX_REGEX = /^#[0-9a-fA-F]{6}$/;

/**
 * Strictly validate a `#RRGGBB` hex color string and return uppercase `#RRGGBB`, or `null`.
 */
export function validateStrictHexColor(value: string): string | null {
  if (typeof value !== "string" || !STRICT_HEX_REGEX.test(value)) {
    return null;
  }
  return value.toUpperCase();
}

export function isValidEccLevel(
  value: unknown,
): value is QrErrorCorrectionLevel {
  return (
    typeof value === "string" &&
    (QR_ECC_LEVELS as readonly string[]).includes(value)
  );
}

/**
 * Evaluate scanability warnings (contrast, inverted foreground/background, quiet zone, PNG pixel density).
 */
export function evaluateQrWarnings(params: {
  foreground: string;
  background: string;
  margin: number;
  size: number;
  matrixSize: number;
}): {
  contrastRatio: number;
  pngModulePx: number;
  canExportPng: boolean;
  warnings: QrWarning[];
} {
  const { foreground, background, margin, size, matrixSize } = params;
  const fgLum = getRelativeLuminance(foreground);
  const bgLum = getRelativeLuminance(background);
  const contrastRatio = getContrastRatio(foreground, background);
  const pngModulePx = computePngModulePx(size, matrixSize, margin);
  const canExportPng = pngModulePx >= QR_LIMITS.minPngModulePx;
  const warnings: QrWarning[] = [];

  if (fgLum > bgLum) {
    warnings.push({ code: "INVERTED_COLORS", contrastRatio });
  }
  if (contrastRatio < QR_LIMITS.minContrastRatio) {
    warnings.push({ code: "LOW_CONTRAST", contrastRatio });
  }
  if (margin < QR_LIMITS.recommendedMinMargin) {
    warnings.push({ code: "SMALL_QUIET_ZONE", margin });
  }
  if (!canExportPng) {
    const totalModules = matrixSize + margin * 2;
    warnings.push({
      code: "PNG_SIZE_TOO_SMALL",
      requiredMinSize: totalModules * QR_LIMITS.minPngModulePx,
    });
  }

  return { contrastRatio, pngModulePx, canExportPng, warnings };
}

/**
 * Validate parameters, enforce A-013 limits and QR Version 40 capacity, and generate a QR code.
 */
export function generateQrCode(request: QrGenerateRequest): QrGenerationResult {
  const ecc = request.ecc ?? QR_LIMITS.defaultEcc;
  const size = request.size ?? QR_LIMITS.defaultSize;
  const margin = request.margin ?? QR_LIMITS.defaultMargin;
  const rawForeground = request.foreground ?? QR_LIMITS.defaultForeground;
  const rawBackground = request.background ?? QR_LIMITS.defaultBackground;

  // 1. Validate configuration whitelist (A-016 / SRS-08)
  if (!isValidEccLevel(ecc)) {
    return {
      ok: false,
      error: { code: "INVALID_ECC", field: "ecc" },
    };
  }

  if (
    typeof size !== "number" ||
    !Number.isInteger(size) ||
    size < QR_LIMITS.minSize ||
    size > QR_LIMITS.maxSize
  ) {
    return {
      ok: false,
      error: { code: "INVALID_SIZE", field: "size" },
    };
  }

  if (
    typeof margin !== "number" ||
    !Number.isInteger(margin) ||
    margin < QR_LIMITS.minMargin ||
    margin > QR_LIMITS.maxMargin
  ) {
    return {
      ok: false,
      error: { code: "INVALID_MARGIN", field: "margin" },
    };
  }

  const foreground = validateStrictHexColor(rawForeground);
  if (!foreground) {
    return {
      ok: false,
      error: { code: "INVALID_COLOR", field: "foreground" },
    };
  }

  const background = validateStrictHexColor(rawBackground);
  if (!background) {
    return {
      ok: false,
      error: { code: "INVALID_COLOR", field: "background" },
    };
  }

  // 2. Validate content (SRS-08: preserve whitespace verbatim; reject empty & unpaired surrogates)
  if (typeof request.content !== "string" || request.content.length === 0) {
    return {
      ok: false,
      error: { code: "EMPTY_INPUT", field: "content" },
    };
  }

  if (hasUnpairedSurrogate(request.content)) {
    return {
      ok: false,
      error: { code: "INVALID_UNICODE", field: "content" },
    };
  }

  // 3. Enforce A-013 5 MiB text limit before QR capacity check
  const bytes = encodeUtf8NoBom(request.content);
  const byteLength = bytes.byteLength;

  if (byteLength > QR_LIMITS.maxTextInputBytes) {
    return {
      ok: false,
      error: {
        code: "INPUT_TOO_LARGE",
        byteLength,
        maxBytes: QR_LIMITS.maxTextInputBytes,
        field: "content",
      },
    };
  }

  // 4. Enforce QR Version 40 capacity for the selected ECC level
  const hasNonAscii = containsNonAsciiBytes(bytes);
  const maxBytesForEcc = getMaxPayloadBytes(ecc, hasNonAscii);
  if (byteLength > maxBytesForEcc) {
    return {
      ok: false,
      error: {
        code: "CAPACITY_EXCEEDED",
        byteLength,
        maxBytes: maxBytesForEcc,
        ecc,
        field: "content",
      },
    };
  }

  // 5. Encode QR matrix
  const encoded = encodeQrBytes(bytes, ecc);
  if (!encoded) {
    return {
      ok: false,
      error: {
        code: "CAPACITY_EXCEEDED",
        byteLength,
        maxBytes: maxBytesForEcc,
        ecc,
        field: "content",
      },
    };
  }

  const { matrix, eciUtf8 } = encoded;
  const totalModules = matrix.size + margin * 2;
  const svg = renderQrSvg(matrix, { size, margin, foreground, background });
  const { contrastRatio, pngModulePx, canExportPng, warnings } =
    evaluateQrWarnings({
      foreground,
      background,
      margin,
      size,
      matrixSize: matrix.size,
    });

  return {
    ok: true,
    version: matrix.version,
    ecc,
    matrixSize: matrix.size,
    totalModules,
    size,
    margin,
    foreground,
    background,
    byteLength,
    maxBytesForEcc,
    eciUtf8,
    contrastRatio,
    canExportPng,
    pngModulePx,
    svg,
    matrix,
    warnings,
  };
}
