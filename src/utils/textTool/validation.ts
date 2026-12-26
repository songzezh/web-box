/**
 * @file Shared capability, UTF-8 byte measurement, unpaired surrogate, and A-013 limit
 * validation utilities for T-01 Text Statistics & Case Converter (FEAT-T-01).
 */
import {
  MAX_TEXT_INPUT_BYTES,
  TEXT_CASE_MODES,
  type TextCaseMode,
  type TextToolCapabilities,
  type TextToolError,
  type TextToolOptions,
} from "./types.ts";

let sharedTextEncoder: TextEncoder | null = null;

function getTextEncoder(): TextEncoder | null {
  if (typeof TextEncoder !== "function") {
    return null;
  }
  if (!sharedTextEncoder) {
    sharedTextEncoder = new TextEncoder();
  }
  return sharedTextEncoder;
}

export function checkTextToolCapabilities(env?: {
  TextEncoder?: unknown;
  Intl?: { Segmenter?: unknown };
}): TextToolCapabilities {
  const targetEncoder =
    env && "TextEncoder" in env
      ? env.TextEncoder
      : typeof TextEncoder === "function"
        ? TextEncoder
        : undefined;
  const targetIntl = env && "Intl" in env ? env.Intl : globalThis.Intl;

  return {
    textEncoder: typeof targetEncoder === "function",
    graphemeSegmenter: typeof targetIntl?.Segmenter === "function",
  };
}

export function areTextToolCapabilitiesAvailable(
  caps: TextToolCapabilities = checkTextToolCapabilities(),
): boolean {
  return caps.textEncoder;
}

/**
 * Measure exact UTF-8 byte length of a string without BOM or Unicode normalization.
 */
export function measureUtf8Bytes(text: string): number {
  if (text.length === 0) return 0;
  const encoder = getTextEncoder();
  if (encoder) {
    return encoder.encode(text).byteLength;
  }
  // Fallback manual UTF-8 byte length calculation if TextEncoder is absent
  let bytes = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 0x80) {
      bytes += 1;
    } else if (code < 0x800) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        i += 1;
      } else {
        bytes += 3;
      }
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

/**
 * Scan UTF-16 code units for unpaired surrogates.
 * Returns 1-based UTF-16 index of the first unpaired surrogate, or null if valid.
 */
export function findUnpairedSurrogatePosition(text: string): number | null {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      if (i + 1 >= text.length) {
        return i + 1;
      }
      const next = text.charCodeAt(i + 1);
      if (next < 0xdc00 || next > 0xdfff) {
        return i + 1;
      }
      i += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return i + 1;
    }
  }
  return null;
}

export function resolveMaxBytes(options?: TextToolOptions): number | null {
  if (options?.maxBytes === undefined) {
    return MAX_TEXT_INPUT_BYTES;
  }
  if (
    typeof options.maxBytes !== "number" ||
    !Number.isFinite(options.maxBytes) ||
    options.maxBytes <= 0
  ) {
    return null;
  }
  return Math.floor(options.maxBytes);
}

const VALID_CASE_MODES = new Set<string>(TEXT_CASE_MODES.map((m) => m.id));

export function isValidTextCaseMode(mode: unknown): mode is TextCaseMode {
  return typeof mode === "string" && VALID_CASE_MODES.has(mode);
}

/**
 * Count Unicode code points (properly counting surrogate pairs as 1).
 */
export function countCodePoints(text: string): number {
  let count = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        i += 1;
      }
    }
    count += 1;
  }
  return count;
}

/**
 * Shared pre-validation for T-01 input strings.
 * Returns null if valid along with measured byte length, or a safe TextToolError.
 */
export function validateTextInput(
  text: unknown,
  options: TextToolOptions | undefined,
  caps: TextToolCapabilities,
  rejectEmpty: boolean,
):
  | { ok: true; input: string; utf8Bytes: number }
  | { ok: false; error: TextToolError } {
  if (!areTextToolCapabilitiesAvailable(caps)) {
    return { ok: false, error: { code: "CAPABILITY_UNAVAILABLE" } };
  }

  if (typeof text !== "string") {
    return { ok: false, error: { code: "INVALID_OPTIONS" } };
  }

  const maxBytes = resolveMaxBytes(options);
  if (maxBytes === null) {
    return { ok: false, error: { code: "INVALID_OPTIONS" } };
  }

  if (rejectEmpty && text.length === 0) {
    return { ok: false, error: { code: "EMPTY_INPUT" } };
  }

  const badSurrogatePos = findUnpairedSurrogatePosition(text);
  if (badSurrogatePos !== null) {
    return {
      ok: false,
      error: {
        code: "INVALID_RAW_SURROGATE",
        position: badSurrogatePos,
      },
    };
  }

  const utf8Bytes = measureUtf8Bytes(text);
  if (utf8Bytes > maxBytes) {
    return {
      ok: false,
      error: {
        code: "INPUT_TOO_LARGE",
        maxBytes,
        actualBytes: utf8Bytes,
      },
    };
  }

  return { ok: true, input: text, utf8Bytes };
}
