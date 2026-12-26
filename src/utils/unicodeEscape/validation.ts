/**
 * @file Capability checks, A-013 size measurement, Unicode surrogate/control validation,
 * and option whitelist verification for T-34 Unicode Escape / Unescape.
 * Pure functions; zero persistence, zero network, zero console output.
 */
import {
  DEFAULT_UNICODE_ESCAPE_OPTIONS,
  MAX_UNICODE_INPUT_BYTES,
  UNICODE_ESCAPE_FORMATS,
  UNICODE_ESCAPE_SCOPES,
  UNICODE_HEX_CASES,
  type UnicodeEscapeFormat,
  type UnicodeEscapeOptions,
  type UnicodeEscapeScope,
  type UnicodeHexCase,
  type UnicodeInputMetrics,
  type UnicodeToolCapabilities,
} from "./types.ts";

let sharedEncoder: TextEncoder | null = null;

function getEncoder(): TextEncoder | null {
  if (typeof TextEncoder === "undefined") {
    return null;
  }
  if (!sharedEncoder) {
    sharedEncoder = new TextEncoder();
  }
  return sharedEncoder;
}

export function checkUnicodeToolCapabilities(
  env: {
    TextEncoder?: unknown;
    fromCodePoint?: unknown;
    codePointAt?: unknown;
  } = {
    TextEncoder: typeof TextEncoder === "undefined" ? undefined : TextEncoder,
    fromCodePoint: String.fromCodePoint,
    codePointAt: String.prototype.codePointAt,
  },
): UnicodeToolCapabilities {
  return {
    textEncoder: typeof env.TextEncoder === "function",
    fromCodePoint: typeof env.fromCodePoint === "function",
    codePointAt: typeof env.codePointAt === "function",
  };
}

export function areUnicodeToolCapabilitiesAvailable(
  caps: UnicodeToolCapabilities,
): boolean {
  return caps.textEncoder && caps.fromCodePoint && caps.codePointAt;
}

/**
 * Measure exact UTF-8 byte length of a string without allocating an extra copy when avoidable.
 */
export function measureUtf8Bytes(text: string): number {
  if (text.length === 0) return 0;
  const encoder = getEncoder();
  if (encoder) {
    return encoder.encode(text).byteLength;
  }
  let bytes = 0;
  for (let i = 0; i < text.length; i += 1) {
    const cu = text.charCodeAt(i);
    if (cu <= 0x7f) {
      bytes += 1;
    } else if (cu <= 0x7ff) {
      bytes += 2;
    } else if (cu >= 0xd800 && cu <= 0xdbff) {
      const next = i + 1 < text.length ? text.charCodeAt(i + 1) : 0;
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
 * Count Unicode code points in O(n) without allocating an intermediate array.
 */
export function countCodePoints(text: string): number {
  let count = 0;
  for (let i = 0; i < text.length; i += 1) {
    const cu = text.charCodeAt(i);
    if (cu >= 0xd800 && cu <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        i += 1;
      }
    }
    count += 1;
  }
  return count;
}

export function computeUnicodeInputMetrics(text: string): UnicodeInputMetrics {
  return {
    units: text.length,
    codePoints: countCodePoints(text),
    bytes: measureUtf8Bytes(text),
  };
}

export interface TextLocation {
  line: number;
  column: number;
  position: number;
}

/**
 * Scan raw input for any unpaired UTF-16 surrogate code unit (0xD800-0xDFFF).
 * Returns 1-based line, column, and Unicode code point position of the first offending unit.
 */
export function findFirstUnpairedSurrogate(text: string): TextLocation | null {
  let line = 1;
  let column = 1;
  let position = 1;

  for (let i = 0; i < text.length; i += 1) {
    const cu = text.charCodeAt(i);

    if (cu >= 0xd800 && cu <= 0xdbff) {
      const next = i + 1 < text.length ? text.charCodeAt(i + 1) : 0;
      if (next >= 0xdc00 && next <= 0xdfff) {
        i += 1;
        column += 1;
        position += 1;
        continue;
      }
      return { line, column, position };
    }

    if (cu >= 0xdc00 && cu <= 0xdfff) {
      return { line, column, position };
    }

    if (cu === 0x0d) {
      // CRLF counts as one line break; advance position by 2 code points (CR + LF)
      if (i + 1 < text.length && text.charCodeAt(i + 1) === 0x0a) {
        i += 1;
        position += 2;
      } else {
        position += 1;
      }
      line += 1;
      column = 1;
      continue;
    }

    if (cu === 0x0a) {
      line += 1;
      column = 1;
      position += 1;
      continue;
    }

    column += 1;
    position += 1;
  }

  return null;
}

/**
 * Check whether text contains any Unicode Cc general category control character
 * (U+0000..U+001F or U+007F..U+009F).
 */
export function hasControlCharacters(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const cu = text.charCodeAt(i);
    if (cu <= 0x1f || (cu >= 0x7f && cu <= 0x9f)) {
      return true;
    }
  }
  return false;
}

export interface ResolvedUnicodeOptions {
  format: UnicodeEscapeFormat;
  scope: UnicodeEscapeScope;
  hexCase: UnicodeHexCase;
  maxBytes: number;
}

export function resolveUnicodeOptions(
  options?: UnicodeEscapeOptions,
): ResolvedUnicodeOptions | null {
  if (
    options !== undefined &&
    (typeof options !== "object" || options === null)
  ) {
    return null;
  }

  const format = options?.format ?? DEFAULT_UNICODE_ESCAPE_OPTIONS.format;
  const scope = options?.scope ?? DEFAULT_UNICODE_ESCAPE_OPTIONS.scope;
  const hexCase = options?.hexCase ?? DEFAULT_UNICODE_ESCAPE_OPTIONS.hexCase;
  const maxBytes = options?.maxBytes ?? MAX_UNICODE_INPUT_BYTES;

  if (!UNICODE_ESCAPE_FORMATS.includes(format)) {
    return null;
  }
  if (!UNICODE_ESCAPE_SCOPES.includes(scope)) {
    return null;
  }
  if (!UNICODE_HEX_CASES.includes(hexCase)) {
    return null;
  }
  if (
    typeof maxBytes !== "number" ||
    !Number.isFinite(maxBytes) ||
    maxBytes <= 0
  ) {
    return null;
  }

  return { format, scope, hexCase, maxBytes };
}
