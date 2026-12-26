/**
 * @file Pure local RFC 3986 URL encode / decode engine (FEAT-T-04).
 *
 * Security & correctness guarantees:
 * - Purely in-memory, zero persistence, never logs or embeds user input in errors.
 * - Rejects unpaired UTF-16 surrogates before encoding/decoding (no silent U+FFFD).
 * - Strictly scans all `%` sequences before decoding: rejects trailing `%`, incomplete `%X`,
 *   and non-hex `%ZZ` with 1-based error position.
 * - Strictly decodes percent-encoded UTF-8 byte runs with `TextDecoder('utf-8', { fatal: true })`;
 *   never outputs U+FFFD replacement characters for truncated/illegal UTF-8 sequences.
 * - Supports explicit modes: `component` (default, with optional strict RFC 3986),
 *   `uri` (full URI preserving RFC 3986 structure and normalizing valid `%xx`), and
 *   `form` (`application/x-www-form-urlencoded`, space <-> `+`).
 */
import {
  URL_TOOL_LIMITS,
  type UrlCodecMode,
  type UrlCodecOptions,
  type UrlCodecOutcome,
  type UrlHexCase,
  type UrlToolCapabilities,
} from "./types.ts";

const HEX_UPPER = "0123456789ABCDEF";
const HEX_LOWER = "0123456789abcdef";

/**
 * Inspect whether required local Web APIs are available in the current runtime.
 */
export function checkUrlToolCapabilities(
  env: {
    TextEncoder?: unknown;
    TextDecoder?: unknown;
    URL?: unknown;
  } = globalThis,
): UrlToolCapabilities {
  return {
    textEncoder: typeof env.TextEncoder === "function",
    textDecoder: typeof env.TextDecoder === "function",
    urlApi: typeof env.URL === "function",
  };
}

export function areUrlToolCapabilitiesAvailable(
  caps: UrlToolCapabilities = checkUrlToolCapabilities(),
): boolean {
  return caps.textEncoder && caps.textDecoder && caps.urlApi;
}

/**
 * Find the 1-based index of the first unpaired UTF-16 surrogate code unit, or -1 if valid.
 */
export function findUnpairedSurrogateIndex(text: string): number {
  for (let i = 0; i < text.length; i += 1) {
    const cu = text.charCodeAt(i);
    if (cu >= 0xd800 && cu <= 0xdbff) {
      if (i + 1 < text.length) {
        const next = text.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) {
          i += 1;
          continue;
        }
      }
      return i + 1;
    }
    if (cu >= 0xdc00 && cu <= 0xdfff) {
      return i + 1;
    }
  }
  return -1;
}

/**
 * Compute exact UTF-8 byte length of a JS string without allocating a full Uint8Array.
 */
export function measureUtf8Bytes(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i += 1) {
    const cu = text.charCodeAt(i);
    if (cu <= 0x7f) {
      bytes += 1;
    } else if (cu <= 0x7ff) {
      bytes += 2;
    } else if (cu >= 0xd800 && cu <= 0xdbff && i + 1 < text.length) {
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
 * RFC 3986 section 2.3 unreserved characters: ALPHA / DIGIT / "-" / "." / "_" / "~"
 */
function isRfc3986Unreserved(byte: number): boolean {
  return (
    (byte >= 0x41 && byte <= 0x5a) || // A-Z
    (byte >= 0x61 && byte <= 0x7a) || // a-z
    (byte >= 0x30 && byte <= 0x39) || // 0-9
    byte === 0x2d || // -
    byte === 0x2e || // .
    byte === 0x5f || // _
    byte === 0x7e // ~
  );
}

/**
 * Extra characters left unescaped by JS `encodeURIComponent` when strict RFC 3986 is off:
 * `!`, `'`, `(`, `)`, `*`
 */
function isEcmaComponentExtraUnescaped(byte: number): boolean {
  return (
    byte === 0x21 || // !
    byte === 0x27 || // '
    byte === 0x28 || // (
    byte === 0x29 || // )
    byte === 0x2a // *
  );
}

/**
 * RFC 3986 section 2.2 reserved characters: gen-delims / sub-delims
 * `: / ? # [ ] @ ! $ & ' ( ) * + , ; =`
 */
function isRfc3986Reserved(byte: number): boolean {
  return (
    byte === 0x3a || // :
    byte === 0x2f || // /
    byte === 0x3f || // ?
    byte === 0x23 || // #
    byte === 0x5b || // [
    byte === 0x5d || // ]
    byte === 0x40 || // @
    byte === 0x21 || // !
    byte === 0x24 || // $
    byte === 0x26 || // &
    byte === 0x27 || // '
    byte === 0x28 || // (
    byte === 0x29 || // )
    byte === 0x2a || // *
    byte === 0x2b || // +
    byte === 0x2c || // ,
    byte === 0x3b || // ;
    byte === 0x3d // =
  );
}

function hexCharToNibble(code: number): number {
  if (code >= 0x30 && code <= 0x39) return code - 0x30; // 0-9
  if (code >= 0x41 && code <= 0x46) return code - 0x41 + 10; // A-F
  if (code >= 0x61 && code <= 0x66) return code - 0x61 + 10; // a-f
  return -1;
}

function formatPercentByte(byte: number, hexAlphabet: string): string {
  return `%${hexAlphabet[(byte >>> 4) & 0x0f]}${hexAlphabet[byte & 0x0f]}`;
}

function isValidMode(mode: unknown): mode is UrlCodecMode {
  return mode === "component" || mode === "uri" || mode === "form";
}

function isValidHexCase(hexCase: unknown): hexCase is UrlHexCase {
  return hexCase === "upper" || hexCase === "lower";
}

/**
 * Validate lexical percent-encoding sequences across the input string.
 * Returns null if all `%` sequences are syntactically valid `%HH`, or a safe error object.
 */
export function validatePercentSequences(
  source: string,
): {
  code: "INCOMPLETE_PERCENT_ENCODING" | "INVALID_PERCENT_ENCODING";
  position: number;
} | null {
  for (let i = 0; i < source.length; i += 1) {
    if (source.charCodeAt(i) === 0x25 /* % */) {
      if (i + 2 >= source.length) {
        return { code: "INCOMPLETE_PERCENT_ENCODING", position: i + 1 };
      }
      const hi = hexCharToNibble(source.charCodeAt(i + 1));
      const lo = hexCharToNibble(source.charCodeAt(i + 2));
      if (hi === -1 || lo === -1) {
        return { code: "INVALID_PERCENT_ENCODING", position: i + 1 };
      }
      i += 2;
    }
  }
  return null;
}

/**
 * Encode text using RFC 3986 percent-encoding in `component`, `uri`, or `form` mode.
 */
export function encodeUrlText(
  source: string,
  options: UrlCodecOptions = {},
  capabilities: UrlToolCapabilities = checkUrlToolCapabilities(),
): UrlCodecOutcome {
  if (!areUrlToolCapabilitiesAvailable(capabilities)) {
    return { ok: false, error: { code: "CAPABILITY_UNAVAILABLE" } };
  }

  const mode: UrlCodecMode = options.mode ?? "component";
  const hexCase: UrlHexCase = options.hexCase ?? "upper";
  const strictRfc3986 =
    mode === "uri" ? false : (options.strictRfc3986 ?? false);
  const maxBytes = options.maxBytes ?? URL_TOOL_LIMITS.maxInputBytes;

  if (!isValidMode(mode) || !isValidHexCase(hexCase)) {
    return { ok: false, error: { code: "INVALID_OPTIONS" } };
  }

  if (source.length === 0) {
    return { ok: false, error: { code: "EMPTY_INPUT" } };
  }

  const inputBytes = measureUtf8Bytes(source);
  if (inputBytes > maxBytes) {
    return {
      ok: false,
      error: {
        code: "INPUT_TOO_LARGE",
        maxBytes,
        actualBytes: inputBytes,
      },
    };
  }

  const badSurrogatePos = findUnpairedSurrogateIndex(source);
  if (badSurrogatePos !== -1) {
    return {
      ok: false,
      error: {
        code: "INVALID_RAW_SURROGATE",
        position: badSurrogatePos,
      },
    };
  }

  // In full URI mode, existing valid `%HH` sequences are preserved and normalized;
  // malformed `%` sequences are rejected rather than silently double-encoded.
  if (mode === "uri") {
    const percentErr = validatePercentSequences(source);
    if (percentErr) {
      return { ok: false, error: percentErr };
    }
  }

  const hexAlphabet = hexCase === "lower" ? HEX_LOWER : HEX_UPPER;

  try {
    const encoder = new TextEncoder();
    const out: string[] = [];

    if (mode === "uri") {
      let segmentStart = 0;
      const flushSegment = (endIdx: number) => {
        if (endIdx <= segmentStart) return;
        const segmentBytes = encoder.encode(source.slice(segmentStart, endIdx));
        for (let b = 0; b < segmentBytes.length; b += 1) {
          const byte = segmentBytes[b];
          if (isRfc3986Unreserved(byte) || isRfc3986Reserved(byte)) {
            out.push(String.fromCharCode(byte));
          } else {
            out.push(formatPercentByte(byte, hexAlphabet));
          }
        }
      };

      for (let i = 0; i < source.length; i += 1) {
        if (source.charCodeAt(i) === 0x25 /* % */) {
          flushSegment(i);
          const hi = hexCharToNibble(source.charCodeAt(i + 1));
          const lo = hexCharToNibble(source.charCodeAt(i + 2));
          out.push(formatPercentByte((hi << 4) | lo, hexAlphabet));
          i += 2;
          segmentStart = i + 1;
        }
      }
      flushSegment(source.length);
    } else {
      const bytes = encoder.encode(source);
      for (let i = 0; i < bytes.length; i += 1) {
        const byte = bytes[i];
        if (mode === "form" && byte === 0x20 /* space */) {
          out.push("+");
        } else if (
          isRfc3986Unreserved(byte) ||
          (!strictRfc3986 && isEcmaComponentExtraUnescaped(byte))
        ) {
          out.push(String.fromCharCode(byte));
        } else {
          out.push(formatPercentByte(byte, hexAlphabet));
        }
      }
    }

    const output = out.join("");
    return {
      ok: true,
      direction: "encode",
      mode,
      strictRfc3986,
      hexCase,
      output,
      inputChars: source.length,
      outputChars: output.length,
      inputBytes,
      outputBytes: measureUtf8Bytes(output),
    };
  } catch {
    return { ok: false, error: { code: "RESOURCE_EXHAUSTED" } };
  }
}

/**
 * Decode percent-encoded text strictly in `component`, `uri`, or `form` mode.
 */
export function decodeUrlText(
  source: string,
  options: UrlCodecOptions = {},
  capabilities: UrlToolCapabilities = checkUrlToolCapabilities(),
): UrlCodecOutcome {
  if (!areUrlToolCapabilitiesAvailable(capabilities)) {
    return { ok: false, error: { code: "CAPABILITY_UNAVAILABLE" } };
  }

  const mode: UrlCodecMode = options.mode ?? "component";
  const hexCase: UrlHexCase = options.hexCase ?? "upper";
  const strictRfc3986 =
    mode === "uri" ? false : (options.strictRfc3986 ?? false);
  const maxBytes = options.maxBytes ?? URL_TOOL_LIMITS.maxInputBytes;

  if (!isValidMode(mode) || !isValidHexCase(hexCase)) {
    return { ok: false, error: { code: "INVALID_OPTIONS" } };
  }

  if (source.length === 0) {
    return { ok: false, error: { code: "EMPTY_INPUT" } };
  }

  const inputBytes = measureUtf8Bytes(source);
  if (inputBytes > maxBytes) {
    return {
      ok: false,
      error: {
        code: "INPUT_TOO_LARGE",
        maxBytes,
        actualBytes: inputBytes,
      },
    };
  }

  const badSurrogatePos = findUnpairedSurrogateIndex(source);
  if (badSurrogatePos !== -1) {
    return {
      ok: false,
      error: {
        code: "INVALID_RAW_SURROGATE",
        position: badSurrogatePos,
      },
    };
  }

  // Strict lexical scan before any decoding work.
  const percentErr = validatePercentSequences(source);
  if (percentErr) {
    return { ok: false, error: percentErr };
  }

  try {
    const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
    const out: string[] = [];
    let i = 0;

    while (i < source.length) {
      const code = source.charCodeAt(i);
      if (code === 0x25 /* % */) {
        const runStartPos = i + 1;
        const runBytes: number[] = [];

        while (i < source.length && source.charCodeAt(i) === 0x25) {
          const hi = hexCharToNibble(source.charCodeAt(i + 1));
          const lo = hexCharToNibble(source.charCodeAt(i + 2));
          const byte = (hi << 4) | lo;

          // In `uri` decode mode, preserve percent-encoded RFC 3986 reserved characters
          // in their original casing (e.g. `%2f` stays `%2f`) so URI structure is intact.
          if (mode === "uri" && isRfc3986Reserved(byte)) {
            if (runBytes.length > 0) {
              try {
                out.push(decoder.decode(new Uint8Array(runBytes)));
              } catch {
                return {
                  ok: false,
                  error: {
                    code: "INVALID_UTF8_SEQUENCE",
                    position: runStartPos,
                  },
                };
              }
              runBytes.length = 0;
            }
            out.push(source.slice(i, i + 3));
            i += 3;
            continue;
          }

          runBytes.push(byte);
          i += 3;
        }

        if (runBytes.length > 0) {
          try {
            out.push(decoder.decode(new Uint8Array(runBytes)));
          } catch {
            return {
              ok: false,
              error: {
                code: "INVALID_UTF8_SEQUENCE",
                position: runStartPos,
              },
            };
          }
        }
      } else if (mode === "form" && code === 0x2b /* + */) {
        out.push(" ");
        i += 1;
      } else {
        out.push(source[i]);
        i += 1;
      }
    }

    const output = out.join("");
    return {
      ok: true,
      direction: "decode",
      mode,
      strictRfc3986,
      hexCase,
      output,
      inputChars: source.length,
      outputChars: output.length,
      inputBytes,
      outputBytes: measureUtf8Bytes(output),
    };
  } catch {
    return { ok: false, error: { code: "RESOURCE_EXHAUSTED" } };
  }
}
