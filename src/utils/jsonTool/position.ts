/**
 * @file Input pre-validation for UTF-8 byte size limits (A-013), raw unpaired UTF-16
 * surrogates, leading U+FEFF BOM detection, and 1-based Unicode code-point position
 * tracking (CRLF / LF / CR line breaks, tab = 1 column, BOM = column 1).
 *
 * 输入前置校验（UTF-8 字节上限、原始未配对 UTF-16 代理项拦截、开头 BOM 检测）
 * 与基于 Unicode 码点的 1-based 行列位置追踪。
 */
import type { JsonError, JsonPosition } from "./types.ts";

export const BOM_CODE_UNIT = 0xfeff;

export function isHighSurrogate(codeUnit: number): boolean {
  return codeUnit >= 0xd800 && codeUnit <= 0xdbff;
}

export function isLowSurrogate(codeUnit: number): boolean {
  return codeUnit >= 0xdc00 && codeUnit <= 0xdfff;
}

export interface InputPrecheckResult {
  ok: true;
  bomIgnored: boolean;
  utf8Bytes: number;
}

export interface InputPrecheckFailure {
  ok: false;
  bomIgnored: boolean;
  error: JsonError;
}

/**
 * Single-pass O(n) precheck with O(1) extra memory:
 * 1. Fast-path rejects strings whose UTF-16 length already exceeds `maxInputBytes`
 *    (UTF-8 byte length is always >= UTF-16 code-unit length).
 * 2. Detects leading U+FEFF BOM.
 * 3. Simultaneously calculates exact UTF-8 byte length and rejects raw unpaired
 *    UTF-16 surrogates with exact 1-based Unicode code-point line/column position.
 */
export function precheckJsonInput(
  source: string,
  maxInputBytes: number,
): InputPrecheckResult | InputPrecheckFailure {
  const len = source.length;
  const bomIgnored = len > 0 && source.charCodeAt(0) === BOM_CODE_UNIT;

  // Every UTF-16 code unit encodes to >= 1 UTF-8 byte (surrogate pairs: 2 -> 4 bytes),
  // so len > maxInputBytes guarantees UTF-8 bytes > maxInputBytes without scanning.
  if (len > maxInputBytes) {
    return {
      ok: false,
      bomIgnored,
      error: {
        code: "INPUT_TOO_LARGE",
        actualBytes: len,
        maxBytes: maxInputBytes,
      },
    };
  }

  if (len === 0) {
    return {
      ok: false,
      bomIgnored: false,
      error: { code: "EMPTY_INPUT" },
    };
  }

  let utf8Bytes = 0;
  let line = 1;
  let column = 1;

  for (let i = 0; i < len; ) {
    const cu = source.charCodeAt(i);

    if (isHighSurrogate(cu)) {
      if (i + 1 < len && isLowSurrogate(source.charCodeAt(i + 1))) {
        utf8Bytes += 4;
        if (utf8Bytes > maxInputBytes) {
          return {
            ok: false,
            bomIgnored,
            error: {
              code: "INPUT_TOO_LARGE",
              actualBytes: utf8Bytes,
              maxBytes: maxInputBytes,
            },
          };
        }
        i += 2;
        column += 1;
        continue;
      }
      return {
        ok: false,
        bomIgnored,
        error: {
          code: "INVALID_RAW_SURROGATE",
          position: { line, column },
        },
      };
    }

    if (isLowSurrogate(cu)) {
      return {
        ok: false,
        bomIgnored,
        error: {
          code: "INVALID_RAW_SURROGATE",
          position: { line, column },
        },
      };
    }

    if (cu <= 0x7f) {
      utf8Bytes += 1;
    } else if (cu <= 0x7ff) {
      utf8Bytes += 2;
    } else {
      utf8Bytes += 3;
    }

    if (utf8Bytes > maxInputBytes) {
      return {
        ok: false,
        bomIgnored,
        error: {
          code: "INPUT_TOO_LARGE",
          actualBytes: utf8Bytes,
          maxBytes: maxInputBytes,
        },
      };
    }

    // Track 1-based line and Unicode code-point column (CRLF counts as one break).
    if (cu === 0x0d) {
      if (i + 1 < len && source.charCodeAt(i + 1) === 0x0a) {
        utf8Bytes += 1;
        if (utf8Bytes > maxInputBytes) {
          return {
            ok: false,
            bomIgnored,
            error: {
              code: "INPUT_TOO_LARGE",
              actualBytes: utf8Bytes,
              maxBytes: maxInputBytes,
            },
          };
        }
        i += 2;
      } else {
        i += 1;
      }
      line += 1;
      column = 1;
    } else if (cu === 0x0a) {
      i += 1;
      line += 1;
      column = 1;
    } else {
      i += 1;
      column += 1;
    }
  }

  return { ok: true, bomIgnored, utf8Bytes };
}

/**
 * Helper to create a plain Position snapshot.
 */
export function snapshotPosition(line: number, column: number): JsonPosition {
  return { line, column };
}

/**
 * Convert a 1-based `{ line, column }` position (Unicode code-point columns,
 * tab = 1 col, leading BOM = col 1, CRLF/LF/CR = 1 line break) into a UTF-16
 * code-unit offset in `source` (`0 <= offset <= source.length`).
 *
 * Clamps safely to the end of the target line when `column` exceeds line length,
 * and to `source.length` when pointing at EOF or beyond the end of `source`.
 */
export function positionToUtf16Offset(
  source: string,
  position: JsonPosition,
): number {
  const len = source.length;
  if (len === 0) return 0;

  const targetLine =
    Number.isFinite(position.line) && position.line >= 1
      ? Math.floor(position.line)
      : 1;
  const targetColumn =
    Number.isFinite(position.column) && position.column >= 1
      ? Math.floor(position.column)
      : 1;

  let line = 1;
  let column = 1;
  let i = 0;

  while (i < len) {
    if (line === targetLine && column === targetColumn) {
      return i;
    }

    const cu = source.charCodeAt(i);
    if (cu === 0x0d) {
      if (line === targetLine) {
        return i;
      }
      if (i + 1 < len && source.charCodeAt(i + 1) === 0x0a) {
        i += 2;
      } else {
        i += 1;
      }
      line += 1;
      column = 1;
    } else if (cu === 0x0a) {
      if (line === targetLine) {
        return i;
      }
      i += 1;
      line += 1;
      column = 1;
    } else if (
      isHighSurrogate(cu) &&
      i + 1 < len &&
      isLowSurrogate(source.charCodeAt(i + 1))
    ) {
      i += 2;
      column += 1;
    } else {
      i += 1;
      column += 1;
    }
  }

  return len;
}

/**
 * Convert a UTF-16 code-unit offset (such as `textarea.selectionStart`) into a
 * 1-based `{ line, column }` position using the exact inverse rules of
 * `positionToUtf16Offset`.
 */
export function utf16OffsetToPosition(
  source: string,
  offset: number,
): JsonPosition {
  const len = source.length;
  const clamped = Number.isFinite(offset)
    ? Math.max(0, Math.min(len, Math.floor(offset)))
    : 0;

  let line = 1;
  let column = 1;
  let i = 0;

  while (i < clamped) {
    const cu = source.charCodeAt(i);
    if (cu === 0x0d) {
      if (i + 1 < len && source.charCodeAt(i + 1) === 0x0a) {
        i += 2;
      } else {
        i += 1;
      }
      line += 1;
      column = 1;
    } else if (cu === 0x0a) {
      i += 1;
      line += 1;
      column = 1;
    } else if (
      isHighSurrogate(cu) &&
      i + 1 < len &&
      isLowSurrogate(source.charCodeAt(i + 1))
    ) {
      if (i + 2 > clamped) {
        break;
      }
      i += 2;
      column += 1;
    } else {
      i += 1;
      column += 1;
    }
  }

  return { line, column };
}

/**
 * Compute the exclusive UTF-16 end offset to select the single complete Unicode
 * code point (or CRLF line break) starting at `startOffset`. Returns `startOffset`
 * when pointing at EOF.
 */
export function getCodePointSelectionEnd(
  source: string,
  startOffset: number,
): number {
  const len = source.length;
  if (startOffset < 0 || startOffset >= len) {
    return Math.max(0, Math.min(len, startOffset));
  }
  const cu = source.charCodeAt(startOffset);
  if (
    isHighSurrogate(cu) &&
    startOffset + 1 < len &&
    isLowSurrogate(source.charCodeAt(startOffset + 1))
  ) {
    return startOffset + 2;
  }
  if (
    cu === 0x0d &&
    startOffset + 1 < len &&
    source.charCodeAt(startOffset + 1) === 0x0a
  ) {
    return startOffset + 2;
  }
  return startOffset + 1;
}
