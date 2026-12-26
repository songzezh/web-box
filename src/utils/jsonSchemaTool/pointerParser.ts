/**
 * @file Iterative RFC 8259 JSON parser with JSON Pointer -> `{ line, column }` location mapping.
 *
 * Reuses T-02's exact position counting rules (`src/utils/jsonTool/position.ts`):
 * - 1-based line number (CRLF, LF, CR each count as 1 line break)
 * - 1-based Unicode code-point column (tab = 1, leading U+FEFF BOM = col 1)
 * - Strict RFC 8259 syntax (no comments, no single quotes, no trailing commas)
 * - Detects duplicate object keys per object scope (decoded string sequence comparison)
 * - Builds a complete `Map<string, JsonPosition>` mapping every JSON Pointer (root is "/")
 *   to its exact value start location in the original source text.
 *
 * 复用 T-02 位置口径的迭代式 RFC 8259 解析器，同步构建 JSON Pointer → 行列位置映射表。
 */
import {
  BOM_CODE_UNIT,
  isHighSurrogate,
  isLowSurrogate,
  snapshotPosition,
} from "../jsonTool/position.ts";
import type {
  DuplicateKeyWarning,
  JsonError,
  JsonErrorCode,
  JsonPosition,
} from "../jsonTool/types.ts";

/** Escape a single JSON Pointer segment per RFC 6901 (`~` -> `~0`, `/` -> `~1`). */
export function escapeJsonPointerSegment(segment: string): string {
  return segment.replace(/~/g, "~0").replace(/\//g, "~1");
}

/** Unescape a single JSON Pointer segment per RFC 6901 (`~1` -> `/`, `~0` -> `~`). */
export function unescapeJsonPointerSegment(segment: string): string {
  return segment.replace(/~1/g, "/").replace(/~0/g, "~");
}

/** Join a parent JSON Pointer (root is "/") and a child segment. */
export function joinJsonPointer(
  parent: string,
  segment: string | number,
): string {
  const escaped = escapeJsonPointerSegment(String(segment));
  return parent === "/" ? `/${escaped}` : `${parent}/${escaped}`;
}

export interface ParsedJsonWithLocations {
  ok: true;
  value: unknown;
  /** Maps normalized JSON Pointer (root is "/") to 1-based `{ line, column }`. */
  locations: Map<string, JsonPosition>;
  /** First duplicate object key detected, if any (SRS-03 duplicate key rejection). */
  firstDuplicateKey?: DuplicateKeyWarning;
}

export interface ParsedJsonFailure {
  ok: false;
  error: JsonError;
}

export type ParseWithLocationsResult =
  | ParsedJsonWithLocations
  | ParsedJsonFailure;

interface ObjectFrame {
  kind: "object";
  target: Record<string, unknown>;
  pointer: string;
  seenKeys: Map<string, JsonPosition>;
  pendingKey?: string;
  expect: "key-or-end" | "colon" | "value" | "comma-or-end" | "key";
}

interface ArrayFrame {
  kind: "array";
  target: unknown[];
  pointer: string;
  expect: "value-or-end" | "comma-or-end" | "value";
}

type Frame = ObjectFrame | ArrayFrame;

function isJsonWhitespace(cu: number): boolean {
  return cu === 0x20 || cu === 0x09 || cu === 0x0a || cu === 0x0d;
}

function isDigit(cu: number): boolean {
  return cu >= 0x30 && cu <= 0x39;
}

function hexValue(cu: number): number {
  if (cu >= 0x30 && cu <= 0x39) return cu - 0x30;
  if (cu >= 0x41 && cu <= 0x46) return cu - 0x41 + 10;
  if (cu >= 0x61 && cu <= 0x66) return cu - 0x61 + 10;
  return -1;
}

/**
 * Parse RFC 8259 JSON iteratively, producing the decoded JS value,
 * a JSON Pointer -> `{ line, column }` map, and duplicate-key detection.
 */
export function parseJsonWithLocations(
  source: string,
  hasLeadingBom: boolean,
): ParseWithLocationsResult {
  const len = source.length;
  let index = 0;
  let line = 1;
  let column = 1;

  if (hasLeadingBom && len > 0 && source.charCodeAt(0) === BOM_CODE_UNIT) {
    index = 1;
    column = 2;
  }

  const locations = new Map<string, JsonPosition>();
  let firstDuplicateKey: DuplicateKeyWarning | undefined;

  const pos = (): JsonPosition => snapshotPosition(line, column);

  const fail = (code: JsonErrorCode, at?: JsonPosition): ParsedJsonFailure => ({
    ok: false,
    error: {
      code,
      position: at ?? pos(),
    },
  });

  const advanceOne = (): void => {
    const cu = source.charCodeAt(index);
    if (cu === 0x0d) {
      if (index + 1 < len && source.charCodeAt(index + 1) === 0x0a) {
        index += 2;
      } else {
        index += 1;
      }
      line += 1;
      column = 1;
    } else if (cu === 0x0a) {
      index += 1;
      line += 1;
      column = 1;
    } else if (
      isHighSurrogate(cu) &&
      index + 1 < len &&
      isLowSurrogate(source.charCodeAt(index + 1))
    ) {
      index += 2;
      column += 1;
    } else {
      index += 1;
      column += 1;
    }
  };

  const advanceAscii = (): void => {
    index += 1;
    column += 1;
  };

  const skipWhitespace = (): void => {
    while (index < len) {
      const cu = source.charCodeAt(index);
      if (!isJsonWhitespace(cu)) break;
      if (cu === 0x0d) {
        if (index + 1 < len && source.charCodeAt(index + 1) === 0x0a) {
          index += 2;
        } else {
          index += 1;
        }
        line += 1;
        column = 1;
      } else if (cu === 0x0a) {
        index += 1;
        line += 1;
        column = 1;
      } else {
        index += 1;
        column += 1;
      }
    }
  };

  const isCommentStart = (): boolean => {
    if (index + 1 >= len || source.charCodeAt(index) !== 0x2f /* '/' */) {
      return false;
    }
    const next = source.charCodeAt(index + 1);
    return next === 0x2f /* '/' */ || next === 0x2a /* '*' */;
  };

  const parseString = ():
    | { ok: true; value: string; startPos: JsonPosition }
    | ParsedJsonFailure => {
    const startPos = pos();
    advanceAscii(); // opening '"'
    const parts: string[] = [];
    let segStart = index;

    while (index < len) {
      const cu = source.charCodeAt(index);
      if (cu === 0x22 /* '"' */) {
        if (index > segStart) {
          parts.push(source.slice(segStart, index));
        }
        advanceAscii();
        return { ok: true, value: parts.join(""), startPos };
      }

      if (cu <= 0x1f) {
        return fail("UNESCAPED_CONTROL_CHAR");
      }

      if (cu === 0x5c /* '\\' */) {
        if (index > segStart) {
          parts.push(source.slice(segStart, index));
        }
        advanceAscii();
        if (index >= len) return fail("UNTERMINATED_STRING");
        const esc = source.charCodeAt(index);
        if (esc === 0x75 /* 'u' */) {
          advanceAscii();
          let codeUnit = 0;
          for (let h = 0; h < 4; h += 1) {
            if (index >= len) return fail("UNTERMINATED_STRING");
            const digit = hexValue(source.charCodeAt(index));
            if (digit === -1) return fail("INVALID_UNICODE_ESCAPE");
            codeUnit = (codeUnit << 4) | digit;
            advanceAscii();
          }
          parts.push(String.fromCharCode(codeUnit));
          segStart = index;
          continue;
        }

        let mapped: string;
        switch (esc) {
          case 0x22:
            mapped = '"';
            break;
          case 0x5c:
            mapped = "\\";
            break;
          case 0x2f:
            mapped = "/";
            break;
          case 0x62:
            mapped = "\b";
            break;
          case 0x66:
            mapped = "\f";
            break;
          case 0x6e:
            mapped = "\n";
            break;
          case 0x72:
            mapped = "\r";
            break;
          case 0x74:
            mapped = "\t";
            break;
          default:
            return fail("INVALID_ESCAPE_SEQUENCE");
        }
        advanceAscii();
        parts.push(mapped);
        segStart = index;
        continue;
      }

      advanceOne();
    }

    return fail("UNTERMINATED_STRING");
  };

  const parseNumber = ():
    | { ok: true; value: number; startPos: JsonPosition }
    | ParsedJsonFailure => {
    const startIndex = index;
    const startPos = pos();

    if (source.charCodeAt(index) === 0x2d /* '-' */) {
      advanceAscii();
      if (index >= len) return fail("INVALID_NUMBER");
    }

    const firstDigit = source.charCodeAt(index);
    if (firstDigit === 0x30 /* '0' */) {
      advanceAscii();
      if (index < len && isDigit(source.charCodeAt(index))) {
        return fail("INVALID_NUMBER_LEADING_ZERO");
      }
    } else if (firstDigit >= 0x31 && firstDigit <= 0x39) {
      advanceAscii();
      while (index < len && isDigit(source.charCodeAt(index))) {
        advanceAscii();
      }
    } else {
      return fail("INVALID_NUMBER");
    }

    if (index < len && source.charCodeAt(index) === 0x2e /* '.' */) {
      advanceAscii();
      if (index >= len || !isDigit(source.charCodeAt(index))) {
        return fail("INVALID_NUMBER");
      }
      while (index < len && isDigit(source.charCodeAt(index))) {
        advanceAscii();
      }
    }

    if (
      index < len &&
      (source.charCodeAt(index) === 0x65 || source.charCodeAt(index) === 0x45)
    ) {
      advanceAscii();
      if (
        index < len &&
        (source.charCodeAt(index) === 0x2b || source.charCodeAt(index) === 0x2d)
      ) {
        advanceAscii();
      }
      if (index >= len || !isDigit(source.charCodeAt(index))) {
        return fail("INVALID_NUMBER");
      }
      while (index < len && isDigit(source.charCodeAt(index))) {
        advanceAscii();
      }
    }

    const raw = source.slice(startIndex, index);
    return { ok: true, value: Number(raw), startPos };
  };

  const parseKeyword = (
    expected: "true" | "false" | "null",
    val: boolean | null,
  ):
    | { ok: true; value: boolean | null; startPos: JsonPosition }
    | ParsedJsonFailure => {
    const startPos = pos();
    for (let i = 0; i < expected.length; i += 1) {
      if (index >= len) return fail("UNEXPECTED_EOF");
      if (source.charCodeAt(index) !== expected.charCodeAt(i)) {
        return fail("INVALID_LITERAL");
      }
      advanceAscii();
    }
    return { ok: true, value: val, startPos };
  };

  skipWhitespace();
  if (index >= len) {
    return fail("MISSING_JSON_VALUE");
  }

  let rootValue: unknown;
  const frames: Frame[] = [];
  let expectValue = true;

  const getCurrentPointer = (): string => {
    if (frames.length === 0) return "/";
    const parent = frames[frames.length - 1];
    if (parent.kind === "array") {
      return joinJsonPointer(parent.pointer, parent.target.length);
    }
    return joinJsonPointer(parent.pointer, parent.pendingKey ?? "");
  };

  const attachValue = (val: unknown, startPos: JsonPosition): string => {
    const pointer = getCurrentPointer();
    locations.set(pointer, startPos);

    if (frames.length === 0) {
      rootValue = val;
      return pointer;
    }

    const parent = frames[frames.length - 1];
    if (parent.kind === "array") {
      parent.target.push(val);
      parent.expect = "comma-or-end";
    } else {
      if (parent.pendingKey !== undefined) {
        Object.defineProperty(parent.target, parent.pendingKey, {
          value: val,
          writable: true,
          enumerable: true,
          configurable: true,
        });
      }
      parent.pendingKey = undefined;
      parent.expect = "comma-or-end";
    }
    return pointer;
  };

  while (true) {
    if (expectValue) {
      skipWhitespace();
      if (index >= len) return fail("UNEXPECTED_EOF");

      const cu = source.charCodeAt(index);

      if (cu === 0x7b /* '{' */) {
        const startPos = pos();
        advanceAscii();
        const obj: Record<string, unknown> = Object.create(null);
        // Convert to plain object prototype safely while still avoiding __proto__ pollution via defineProperty
        Object.setPrototypeOf(obj, Object.prototype);
        const pointer = attachValue(obj, startPos);
        frames.push({
          kind: "object",
          target: obj,
          pointer,
          seenKeys: new Map(),
          expect: "key-or-end",
        });
        expectValue = false;
        continue;
      }

      if (cu === 0x5b /* '[' */) {
        const startPos = pos();
        advanceAscii();
        const arr: unknown[] = [];
        const pointer = attachValue(arr, startPos);
        frames.push({
          kind: "array",
          target: arr,
          pointer,
          expect: "value-or-end",
        });
        expectValue = false;
        continue;
      }

      if (cu === 0x22 /* '"' */) {
        const strRes = parseString();
        if (!strRes.ok) return strRes;
        attachValue(strRes.value, strRes.startPos);
        expectValue = false;
        if (frames.length === 0) break;
        continue;
      }

      if (cu === 0x2d /* '-' */ || isDigit(cu)) {
        const numRes = parseNumber();
        if (!numRes.ok) return numRes;
        attachValue(numRes.value, numRes.startPos);
        expectValue = false;
        if (frames.length === 0) break;
        continue;
      }

      if (cu === 0x74 /* 't' */) {
        const kw = parseKeyword("true", true);
        if (!kw.ok) return kw;
        attachValue(kw.value, kw.startPos);
        expectValue = false;
        if (frames.length === 0) break;
        continue;
      }

      if (cu === 0x66 /* 'f' */) {
        const kw = parseKeyword("false", false);
        if (!kw.ok) return kw;
        attachValue(kw.value, kw.startPos);
        expectValue = false;
        if (frames.length === 0) break;
        continue;
      }

      if (cu === 0x6e /* 'n' */) {
        const kw = parseKeyword("null", null);
        if (!kw.ok) return kw;
        attachValue(kw.value, kw.startPos);
        expectValue = false;
        if (frames.length === 0) break;
        continue;
      }

      if (isCommentStart()) return fail("COMMENTS_NOT_ALLOWED");
      if (cu === 0x27 /* '\'' */) return fail("SINGLE_QUOTES_NOT_ALLOWED");
      return fail("UNEXPECTED_TOKEN");
    }

    if (frames.length === 0) break;

    const top = frames[frames.length - 1];
    skipWhitespace();
    if (index >= len) return fail("UNEXPECTED_EOF");

    const cu = source.charCodeAt(index);
    if (isCommentStart()) return fail("COMMENTS_NOT_ALLOWED");

    if (top.kind === "array") {
      if (top.expect === "value-or-end") {
        if (cu === 0x5d /* ']' */) {
          advanceAscii();
          frames.pop();
        } else {
          top.expect = "comma-or-end";
          expectValue = true;
        }
      } else if (top.expect === "comma-or-end") {
        if (cu === 0x2c /* ',' */) {
          advanceAscii();
          top.expect = "value";
        } else if (cu === 0x5d /* ']' */) {
          advanceAscii();
          frames.pop();
        } else {
          return fail("EXPECTED_COMMA_OR_ARRAY_END");
        }
      } else {
        if (cu === 0x5d /* ']' */) return fail("TRAILING_COMMA");
        top.expect = "comma-or-end";
        expectValue = true;
      }
      continue;
    }

    // Object container
    if (top.expect === "key-or-end" || top.expect === "key") {
      if (cu === 0x7d /* '}' */) {
        if (top.expect === "key") return fail("TRAILING_COMMA");
        advanceAscii();
        frames.pop();
        continue;
      }
      if (cu === 0x27 /* '\'' */) return fail("SINGLE_QUOTES_NOT_ALLOWED");
      if (cu !== 0x22 /* '"' */) {
        return fail(
          top.expect === "key-or-end"
            ? "EXPECTED_PROPERTY_KEY_OR_OBJECT_END"
            : "EXPECTED_PROPERTY_KEY",
        );
      }

      const keyRes = parseString();
      if (!keyRes.ok) return keyRes;

      const existingPos = top.seenKeys.get(keyRes.value);
      if (existingPos) {
        if (!firstDuplicateKey) {
          firstDuplicateKey = {
            kind: "duplicate-key",
            firstPosition: existingPos,
            duplicatePosition: keyRes.startPos,
            occurrence: 2,
          };
        }
      } else {
        top.seenKeys.set(keyRes.value, keyRes.startPos);
      }

      top.pendingKey = keyRes.value;
      top.expect = "colon";
      continue;
    }

    if (top.expect === "colon") {
      if (cu === 0x3a /* ':' */) {
        advanceAscii();
        top.expect = "value";
        expectValue = true;
        continue;
      }
      return fail("EXPECTED_COLON");
    }

    if (cu === 0x2c /* ',' */) {
      advanceAscii();
      top.expect = "key";
      continue;
    }
    if (cu === 0x7d /* '}' */) {
      advanceAscii();
      frames.pop();
      continue;
    }
    return fail("EXPECTED_COMMA_OR_OBJECT_END");
  }

  skipWhitespace();
  if (index < len) {
    if (isCommentStart()) return fail("COMMENTS_NOT_ALLOWED");
    return fail("UNEXPECTED_TRAILING_CONTENT");
  }

  return {
    ok: true,
    value: rootValue,
    locations,
    firstDuplicateKey,
  };
}
