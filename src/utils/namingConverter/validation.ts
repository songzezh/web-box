/**
 * @file Shared capability, UTF-8 byte measurement, unpaired UTF-16 surrogate,
 * and A-013 limit validation utilities for T-23 Naming Format Converter (FEAT-T-23).
 * Never embeds raw user input in errors.
 */
import {
  MAX_NAMING_INPUT_BYTES,
  MAX_NAMING_INPUT_LINES,
  NAMING_FORMATS,
  type NamingConvertOptions,
  type NamingConverterCapabilities,
  type NamingConverterError,
  type NamingFormatId,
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

export function checkNamingCapabilities(env?: {
  TextEncoder?: unknown;
}): NamingConverterCapabilities {
  const targetEncoder =
    env && "TextEncoder" in env
      ? env.TextEncoder
      : typeof TextEncoder === "function"
        ? TextEncoder
        : undefined;

  return {
    textEncoder: typeof targetEncoder === "function",
  };
}

export function measureUtf8Bytes(text: string): number {
  if (text.length === 0) return 0;
  const encoder = getTextEncoder();
  if (encoder) {
    return encoder.encode(text).byteLength;
  }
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

const VALID_FORMAT_IDS = new Set<string>(NAMING_FORMATS.map((f) => f.id));

export function isValidNamingFormat(format: unknown): format is NamingFormatId {
  return typeof format === "string" && VALID_FORMAT_IDS.has(format);
}

/**
 * Count physical lines (CRLF, LF, CR normalized; trailing newline does not add an extra line).
 */
export function countPhysicalLines(text: string): number {
  if (text.length === 0) return 0;
  let lines = 1;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code === 13) {
      if (text.charCodeAt(i + 1) === 10) {
        i += 1;
      }
      if (i + 1 < text.length) {
        lines += 1;
      }
    } else if (code === 10) {
      if (i + 1 < text.length) {
        lines += 1;
      }
    }
  }
  return lines;
}

function resolvePositiveInt(
  value: number | undefined,
  fallback: number,
): number | null {
  if (value === undefined) return fallback;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return null;
  }
  return Math.floor(value);
}

export function validateNamingInput(
  input: unknown,
  options: NamingConvertOptions | undefined,
  caps: NamingConverterCapabilities = checkNamingCapabilities(),
):
  | { ok: true; input: string; utf8Bytes: number; lineCount: number }
  | { ok: false; error: NamingConverterError } {
  if (!caps.textEncoder) {
    return { ok: false, error: { code: "CAPABILITY_UNAVAILABLE" } };
  }

  if (typeof input !== "string") {
    return { ok: false, error: { code: "INVALID_OPTIONS" } };
  }

  const maxBytes = resolvePositiveInt(
    options?.maxBytes,
    MAX_NAMING_INPUT_BYTES,
  );
  const maxLines = resolvePositiveInt(
    options?.maxLines,
    MAX_NAMING_INPUT_LINES,
  );
  if (maxBytes === null || maxLines === null) {
    return { ok: false, error: { code: "INVALID_OPTIONS" } };
  }

  if (input.length === 0 || input.trim().length === 0) {
    return { ok: false, error: { code: "EMPTY_INPUT" } };
  }

  const badSurrogatePos = findUnpairedSurrogatePosition(input);
  if (badSurrogatePos !== null) {
    return {
      ok: false,
      error: {
        code: "INVALID_RAW_SURROGATE",
        position: badSurrogatePos,
      },
    };
  }

  const utf8Bytes = measureUtf8Bytes(input);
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

  const lineCount = countPhysicalLines(input);
  if (lineCount > maxLines) {
    return {
      ok: false,
      error: {
        code: "TOO_MANY_LINES",
        maxLines,
        actualLines: lineCount,
      },
    };
  }

  return { ok: true, input, utf8Bytes, lineCount };
}
