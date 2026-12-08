/**
 * @file Self-built iterative RFC 8259 JSON lexer and parser.
 *
 * Guarantees:
 * - Zero reliance on native JSON.parse() or browser-native error text.
 * - Strictly enforces RFC 8259 (all 7 top-level values; rejects comments, trailing commas,
 *   single quotes, unescaped control chars, leading zeros, leading '+', NaN/Infinity).
 * - Iterative container stack (no JS call-stack recursion limit on deep nesting).
 * - 1-based line & Unicode code-point column tracking (CRLF = 1 break, tab = 1 col,
 *   leading BOM ignored in parsing while counted as column 1 of line 1).
 * - Detects duplicate object keys per object using decoded string sequence without extra
 *   Unicode normalization; records first & duplicate positions up to display cap while
 *   counting total occurrences; preserves all duplicate keys and original order.
 * - Detects unpaired surrogate escapes (`\uD800`..`\uDFFF`) in strings as warnings while
 *   keeping them syntax-valid and preserving raw escape sequences.
 * - Preserves raw number and string literals losslessly.
 *
 * 自研迭代式 RFC 8259 JSON 词法与语法解析器。
 */
import {
  BOM_CODE_UNIT,
  isHighSurrogate,
  isLowSurrogate,
  snapshotPosition,
} from "./position.ts";
import type {
  DuplicateKeyWarning,
  JsonArrayNode,
  JsonAstNode,
  JsonError,
  JsonErrorCode,
  JsonObjectNode,
  JsonPosition,
  JsonWarningsSummary,
  UnpairedSurrogateWarning,
} from "./types.ts";

export interface ParseOptions {
  /** Whether to construct the lossless AST (needed for format/minify; false for validate). */
  buildAst: boolean;
  /** Whether a leading U+FEFF BOM is present at index 0 and should be skipped as col 1. */
  hasLeadingBom: boolean;
  maxDisplayedDuplicateKeyWarnings: number;
  maxDisplayedSurrogateWarnings: number;
}

export interface ParseSuccess {
  ok: true;
  ast?: JsonAstNode;
  warnings: JsonWarningsSummary;
}

export interface ParseFailure {
  ok: false;
  error: JsonError;
}

export type ParseResult = ParseSuccess | ParseFailure;

interface ObjectFrame {
  kind: "object";
  node?: JsonObjectNode;
  seenKeys: Map<string, { firstPosition: JsonPosition; count: number }>;
  pendingRawKey?: string;
  expect: "key-or-end" | "colon" | "value" | "comma-or-end" | "key";
}

interface ArrayFrame {
  kind: "array";
  node?: JsonArrayNode;
  expect: "value-or-end" | "comma-or-end" | "value";
}

type ParseFrame = ObjectFrame | ArrayFrame;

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

export function parseJsonRfc8259(
  source: string,
  options: ParseOptions,
): ParseResult {
  const len = source.length;
  const {
    buildAst,
    hasLeadingBom,
    maxDisplayedDuplicateKeyWarnings,
    maxDisplayedSurrogateWarnings,
  } = options;

  let index = 0;
  let line = 1;
  let column = 1;

  // Skip leading U+FEFF BOM while counting it as line 1, column 1.
  if (hasLeadingBom && len > 0 && source.charCodeAt(0) === BOM_CODE_UNIT) {
    index = 1;
    column = 2;
  }

  const duplicateKeys: DuplicateKeyWarning[] = [];
  let totalDuplicateKeys = 0;
  const unpairedSurrogates: UnpairedSurrogateWarning[] = [];
  let totalUnpairedSurrogates = 0;

  const pos = (): JsonPosition => snapshotPosition(line, column);

  const fail = (code: JsonErrorCode, at?: JsonPosition): ParseFailure => ({
    ok: false,
    error: {
      code,
      position: at ?? pos(),
    },
  });

  /**
   * Advance by one Unicode code point (or one CRLF pair as a single line break).
   * Precondition: index < len and input passed raw-surrogate precheck.
   */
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
    } else if (isHighSurrogate(cu) && index + 1 < len) {
      index += 2;
      column += 1;
    } else {
      index += 1;
      column += 1;
    }
  };

  /** Advance over one known ASCII non-newline character. */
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

  const recordUnpairedSurrogate = (escapePos: JsonPosition): void => {
    totalUnpairedSurrogates += 1;
    if (unpairedSurrogates.length < maxDisplayedSurrogateWarnings) {
      unpairedSurrogates.push({
        kind: "unpaired-surrogate-escape",
        position: escapePos,
      });
    }
  };

  const parseString = (
    needDecoded: boolean,
  ):
    | { ok: true; raw: string; decoded?: string; startPos: JsonPosition }
    | ParseFailure => {
    const startIndex = index;
    const startPos = pos();
    // Consume opening '"'
    advanceAscii();

    const decodedParts: string[] | undefined = needDecoded ? [] : undefined;
    let decodedSegmentStart = index;
    let pendingHighSurrogatePos: JsonPosition | null = null;

    const flushSegment = (endIdx: number): void => {
      if (decodedParts && endIdx > decodedSegmentStart) {
        decodedParts.push(source.slice(decodedSegmentStart, endIdx));
      }
    };

    while (index < len) {
      const cu = source.charCodeAt(index);

      if (cu === 0x22 /* '"' */) {
        if (pendingHighSurrogatePos !== null) {
          recordUnpairedSurrogate(pendingHighSurrogatePos);
        }
        flushSegment(index);
        advanceAscii();
        return {
          ok: true,
          raw: source.slice(startIndex, index),
          decoded: decodedParts ? decodedParts.join("") : undefined,
          startPos,
        };
      }

      if (cu <= 0x1f) {
        return fail("UNESCAPED_CONTROL_CHAR");
      }

      if (cu === 0x5c /* '\\' */) {
        flushSegment(index);
        const escapeStartPos = pos();
        advanceAscii(); // consume '\\'

        if (index >= len) {
          return fail("UNTERMINATED_STRING");
        }

        const esc = source.charCodeAt(index);
        if (esc === 0x75 /* 'u' */) {
          advanceAscii(); // consume 'u'
          let codeUnit = 0;
          for (let h = 0; h < 4; h += 1) {
            if (index >= len) {
              return fail("UNTERMINATED_STRING");
            }
            const digit = hexValue(source.charCodeAt(index));
            if (digit === -1) {
              return fail("INVALID_UNICODE_ESCAPE");
            }
            codeUnit = (codeUnit << 4) | digit;
            advanceAscii();
          }

          if (isHighSurrogate(codeUnit)) {
            if (pendingHighSurrogatePos !== null) {
              recordUnpairedSurrogate(pendingHighSurrogatePos);
            }
            pendingHighSurrogatePos = escapeStartPos;
          } else if (isLowSurrogate(codeUnit)) {
            if (pendingHighSurrogatePos !== null) {
              // Paired surrogate escape — clear pending high surrogate without warning.
              pendingHighSurrogatePos = null;
            } else {
              recordUnpairedSurrogate(escapeStartPos);
            }
          } else {
            if (pendingHighSurrogatePos !== null) {
              recordUnpairedSurrogate(pendingHighSurrogatePos);
              pendingHighSurrogatePos = null;
            }
          }

          if (decodedParts) {
            decodedParts.push(String.fromCharCode(codeUnit));
          }
          decodedSegmentStart = index;
          continue;
        }

        // Non-\u escape closes any pending unpaired high surrogate.
        if (pendingHighSurrogatePos !== null) {
          recordUnpairedSurrogate(pendingHighSurrogatePos);
          pendingHighSurrogatePos = null;
        }

        let mappedChar: string;
        switch (esc) {
          case 0x22: // '"'
            mappedChar = '"';
            break;
          case 0x5c: // '\\'
            mappedChar = "\\";
            break;
          case 0x2f: // '/'
            mappedChar = "/";
            break;
          case 0x62: // 'b'
            mappedChar = "\b";
            break;
          case 0x66: // 'f'
            mappedChar = "\f";
            break;
          case 0x6e: // 'n'
            mappedChar = "\n";
            break;
          case 0x72: // 'r'
            mappedChar = "\r";
            break;
          case 0x74: // 't'
            mappedChar = "\t";
            break;
          default:
            return fail("INVALID_ESCAPE_SEQUENCE");
        }
        advanceAscii();
        if (decodedParts) {
          decodedParts.push(mappedChar);
        }
        decodedSegmentStart = index;
        continue;
      }

      // Ordinary character (BMP or valid surrogate pair) closes any pending unpaired high surrogate escape.
      if (pendingHighSurrogatePos !== null) {
        recordUnpairedSurrogate(pendingHighSurrogatePos);
        pendingHighSurrogatePos = null;
      }
      advanceOne();
    }

    return fail("UNTERMINATED_STRING");
  };

  const parseNumber = (): { ok: true; raw: string } | ParseFailure => {
    const startIndex = index;

    if (source.charCodeAt(index) === 0x2d /* '-' */) {
      advanceAscii();
      if (index >= len) {
        return fail("INVALID_NUMBER");
      }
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

    // Optional fraction part
    if (index < len && source.charCodeAt(index) === 0x2e /* '.' */) {
      advanceAscii();
      if (index >= len || !isDigit(source.charCodeAt(index))) {
        return fail("INVALID_NUMBER");
      }
      while (index < len && isDigit(source.charCodeAt(index))) {
        advanceAscii();
      }
    }

    // Optional exponent part
    if (
      index < len &&
      (source.charCodeAt(index) === 0x65 /* 'e' */ ||
        source.charCodeAt(index) === 0x45) /* 'E' */
    ) {
      advanceAscii();
      if (
        index < len &&
        (source.charCodeAt(index) === 0x2b /* '+' */ ||
          source.charCodeAt(index) === 0x2d) /* '-' */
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

    return { ok: true, raw: source.slice(startIndex, index) };
  };

  const parseKeyword = (
    expected: "true" | "false" | "null",
  ): { ok: true; raw: "true" | "false" | "null" } | ParseFailure => {
    for (let i = 0; i < expected.length; i += 1) {
      if (index >= len) {
        return fail("UNEXPECTED_EOF");
      }
      if (source.charCodeAt(index) !== expected.charCodeAt(i)) {
        return fail("INVALID_LITERAL");
      }
      advanceAscii();
    }
    return { ok: true, raw: expected };
  };

  // Initial whitespace skip; if EOF is reached immediately, report MISSING_JSON_VALUE.
  skipWhitespace();
  if (index >= len) {
    return fail("MISSING_JSON_VALUE");
  }

  let rootNode: JsonAstNode | undefined;
  const frames: ParseFrame[] = [];
  let expectValue = true;

  const attachValue = (node: JsonAstNode | undefined): void => {
    if (frames.length === 0) {
      rootNode = node;
      return;
    }
    const parent = frames[frames.length - 1];
    if (parent.kind === "array") {
      if (buildAst && parent.node && node) {
        parent.node.elements.push(node);
      }
      parent.expect = "comma-or-end";
    } else {
      if (buildAst && parent.node && node && parent.pendingRawKey !== undefined) {
        parent.node.members.push({
          rawKey: parent.pendingRawKey,
          value: node,
        });
      }
      parent.pendingRawKey = undefined;
      parent.expect = "comma-or-end";
    }
  };

  while (true) {
    if (expectValue) {
      skipWhitespace();
      if (index >= len) {
        return fail("UNEXPECTED_EOF");
      }
      const cu = source.charCodeAt(index);

      if (cu === 0x7b /* '{' */) {
        advanceAscii();
        const node: JsonObjectNode | undefined = buildAst
          ? { type: "object", members: [] }
          : undefined;
        attachValue(node);
        frames.push({
          kind: "object",
          node,
          seenKeys: new Map(),
          expect: "key-or-end",
        });
        expectValue = false;
        continue;
      }

      if (cu === 0x5b /* '[' */) {
        advanceAscii();
        const node: JsonArrayNode | undefined = buildAst
          ? { type: "array", elements: [] }
          : undefined;
        attachValue(node);
        frames.push({
          kind: "array",
          node,
          expect: "value-or-end",
        });
        expectValue = false;
        continue;
      }

      if (cu === 0x22 /* '"' */) {
        const strResult = parseString(false);
        if (!strResult.ok) return strResult;
        attachValue(
          buildAst ? { type: "string", raw: strResult.raw } : undefined,
        );
        expectValue = false;
        if (frames.length === 0) break;
        continue;
      }

      if (cu === 0x2d /* '-' */ || isDigit(cu)) {
        const numResult = parseNumber();
        if (!numResult.ok) return numResult;
        attachValue(
          buildAst ? { type: "number", raw: numResult.raw } : undefined,
        );
        expectValue = false;
        if (frames.length === 0) break;
        continue;
      }

      if (cu === 0x74 /* 't' */) {
        const kwResult = parseKeyword("true");
        if (!kwResult.ok) return kwResult;
        attachValue(buildAst ? { type: "literal", raw: "true" } : undefined);
        expectValue = false;
        if (frames.length === 0) break;
        continue;
      }

      if (cu === 0x66 /* 'f' */) {
        const kwResult = parseKeyword("false");
        if (!kwResult.ok) return kwResult;
        attachValue(buildAst ? { type: "literal", raw: "false" } : undefined);
        expectValue = false;
        if (frames.length === 0) break;
        continue;
      }

      if (cu === 0x6e /* 'n' */) {
        const kwResult = parseKeyword("null");
        if (!kwResult.ok) return kwResult;
        attachValue(buildAst ? { type: "literal", raw: "null" } : undefined);
        expectValue = false;
        if (frames.length === 0) break;
        continue;
      }

      if (isCommentStart()) {
        return fail("COMMENTS_NOT_ALLOWED");
      }
      if (cu === 0x27 /* '\'' */) {
        return fail("SINGLE_QUOTES_NOT_ALLOWED");
      }
      return fail("UNEXPECTED_TOKEN");
    }

    // Not expecting a value directly — inspect the innermost open container.
    if (frames.length === 0) {
      break;
    }

    const top = frames[frames.length - 1];
    skipWhitespace();
    if (index >= len) {
      return fail("UNEXPECTED_EOF");
    }

    const cu = source.charCodeAt(index);

    if (isCommentStart()) {
      return fail("COMMENTS_NOT_ALLOWED");
    }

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
        // top.expect === "value" (immediately after ',')
        if (cu === 0x5d /* ']' */) {
          return fail("TRAILING_COMMA");
        }
        top.expect = "comma-or-end";
        expectValue = true;
      }
      continue;
    }

    // Object container
    if (top.expect === "key-or-end" || top.expect === "key") {
      if (cu === 0x7d /* '}' */) {
        if (top.expect === "key") {
          return fail("TRAILING_COMMA");
        }
        advanceAscii();
        frames.pop();
        continue;
      }

      if (cu === 0x27 /* '\'' */) {
        return fail("SINGLE_QUOTES_NOT_ALLOWED");
      }

      if (cu !== 0x22 /* '"' */) {
        return fail(
          top.expect === "key-or-end"
            ? "EXPECTED_PROPERTY_KEY_OR_OBJECT_END"
            : "EXPECTED_PROPERTY_KEY",
        );
      }

      const keyResult = parseString(true);
      if (!keyResult.ok) return keyResult;

      const decodedKey = keyResult.decoded ?? "";
      const existing = top.seenKeys.get(decodedKey);
      if (existing) {
        existing.count += 1;
        totalDuplicateKeys += 1;
        if (duplicateKeys.length < maxDisplayedDuplicateKeyWarnings) {
          duplicateKeys.push({
            kind: "duplicate-key",
            firstPosition: existing.firstPosition,
            duplicatePosition: keyResult.startPos,
            occurrence: existing.count,
          });
        }
      } else {
        top.seenKeys.set(decodedKey, {
          firstPosition: keyResult.startPos,
          count: 1,
        });
      }

      top.pendingRawKey = keyResult.raw;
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

    // top.expect === "comma-or-end"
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

  // After parsing the single top-level value, only JSON whitespace may follow.
  skipWhitespace();
  if (index < len) {
    if (isCommentStart()) {
      return fail("COMMENTS_NOT_ALLOWED");
    }
    return fail("UNEXPECTED_TRAILING_CONTENT");
  }

  return {
    ok: true,
    ast: rootNode,
    warnings: {
      duplicateKeys,
      totalDuplicateKeys,
      duplicateKeysTruncated: totalDuplicateKeys > duplicateKeys.length,
      unpairedSurrogates,
      totalUnpairedSurrogates,
      unpairedSurrogatesTruncated:
        totalUnpairedSurrogates > unpairedSurrogates.length,
    },
  };
}
