/**
 * @file Strict Hex <-> Uint8Array parser and formatter for T-38 Base32 / Base58.
 *
 * - Supports ignoring ASCII whitespace, colons `:`, and hyphens `-`, plus optional
 *   leading `0x` / `0X` prefix.
 * - Strictly rejects odd hex digit counts and invalid characters with exact
 *   1-based Unicode code-point `{ line, column }` positions (CRLF / LF / CR = 1 break,
 *   leading BOM = column 1).
 * - Never embeds raw input in error objects.
 */
import {
  BOM_CODE_UNIT,
  isHighSurrogate,
  isLowSurrogate,
} from "../jsonTool/position.ts";
import type { Base32Base58Error, HexOutputCase } from "./types.ts";

const HEX_LOWER = "0123456789abcdef";
const HEX_UPPER = "0123456789ABCDEF";

function hexNibble(code: number): number {
  if (code >= 0x30 && code <= 0x39) return code - 0x30; // 0-9
  if (code >= 0x41 && code <= 0x46) return code - 0x37; // A-F
  if (code >= 0x61 && code <= 0x66) return code - 0x57; // a-f
  return -1;
}

function isHexSeparator(code: number): boolean {
  return (
    code === 0x20 || // space
    code === 0x09 || // tab
    code === 0x0a || // LF
    code === 0x0d || // CR
    code === 0x3a || // :
    code === 0x2d // -
  );
}

export type HexParseResult =
  | { ok: true; bytes: Uint8Array; bomIgnored: boolean }
  | { ok: false; error: Base32Base58Error; bomIgnored: boolean };

/**
 * Parse a hexadecimal string into raw bytes with exact 1-based line/column error tracking.
 */
export function parseHexStrictWithPosition(
  source: string,
  maxBytes: number,
): HexParseResult {
  const len = source.length;
  if (len === 0) {
    return { ok: false, bomIgnored: false, error: { code: "EMPTY_INPUT" } };
  }

  let i = 0;
  let line = 1;
  let column = 1;
  let bomIgnored = false;

  if (source.charCodeAt(0) === BOM_CODE_UNIT) {
    bomIgnored = true;
    i = 1;
    column = 2;
  }

  // Skip leading separators to check for optional leading `0x` / `0X` prefix
  while (i < len) {
    const cu = source.charCodeAt(i);
    if (cu === 0x0d) {
      i += i + 1 < len && source.charCodeAt(i + 1) === 0x0a ? 2 : 1;
      line += 1;
      column = 1;
    } else if (cu === 0x0a) {
      i += 1;
      line += 1;
      column = 1;
    } else if (cu === 0x20 || cu === 0x09) {
      i += 1;
      column += 1;
    } else {
      break;
    }
  }

  // Strip optional leading `0x` / `0X` prefix
  if (
    i + 1 < len &&
    source.charCodeAt(i) === 0x30 &&
    (source.charCodeAt(i + 1) === 0x78 || source.charCodeAt(i + 1) === 0x58)
  ) {
    i += 2;
    column += 2;
  }

  const out: number[] = [];
  let highNibble = -1;
  let highLine = 1;
  let highColumn = 1;

  while (i < len) {
    const cu = source.charCodeAt(i);

    if (isHighSurrogate(cu)) {
      if (i + 1 < len && isLowSurrogate(source.charCodeAt(i + 1))) {
        return {
          ok: false,
          bomIgnored,
          error: { code: "INVALID_HEX_CHAR", position: { line, column } },
        };
      }
      return {
        ok: false,
        bomIgnored,
        error: { code: "INVALID_RAW_SURROGATE", position: { line, column } },
      };
    }

    if (isLowSurrogate(cu)) {
      return {
        ok: false,
        bomIgnored,
        error: { code: "INVALID_RAW_SURROGATE", position: { line, column } },
      };
    }

    if (cu === 0x0d) {
      i += i + 1 < len && source.charCodeAt(i + 1) === 0x0a ? 2 : 1;
      line += 1;
      column = 1;
      continue;
    }
    if (cu === 0x0a) {
      i += 1;
      line += 1;
      column = 1;
      continue;
    }
    if (isHexSeparator(cu)) {
      i += 1;
      column += 1;
      continue;
    }

    const nibble = hexNibble(cu);
    if (nibble < 0) {
      return {
        ok: false,
        bomIgnored,
        error: { code: "INVALID_HEX_CHAR", position: { line, column } },
      };
    }

    if (highNibble < 0) {
      highNibble = nibble;
      highLine = line;
      highColumn = column;
    } else {
      if (out.length >= maxBytes) {
        return {
          ok: false,
          bomIgnored,
          error: {
            code: "INPUT_TOO_LARGE",
            actualBytes: out.length + 1,
            maxBytes,
          },
        };
      }
      out.push((highNibble << 4) | nibble);
      highNibble = -1;
    }

    i += 1;
    column += 1;
  }

  if (highNibble >= 0) {
    return {
      ok: false,
      bomIgnored,
      error: {
        code: "INVALID_HEX_ODD_LENGTH",
        position: { line: highLine, column: highColumn },
      },
    };
  }

  if (out.length === 0) {
    return {
      ok: false,
      bomIgnored,
      error: { code: "EMPTY_INPUT" },
    };
  }

  return {
    ok: true,
    bytes: Uint8Array.from(out),
    bomIgnored,
  };
}

/**
 * Format raw bytes as a hexadecimal string.
 */
export function formatBytesToHex(
  bytes: Uint8Array,
  hexCase: HexOutputCase = "lower",
  spaced = false,
): string {
  const table = hexCase === "upper" ? HEX_UPPER : HEX_LOWER;
  const len = bytes.length;
  if (len === 0) return "";
  const parts = new Array<string>(len);
  for (let i = 0; i < len; i += 1) {
    const b = bytes[i];
    parts[i] = table[(b >>> 4) & 0x0f] + table[b & 0x0f];
  }
  return spaced ? parts.join(" ") : parts.join("");
}
