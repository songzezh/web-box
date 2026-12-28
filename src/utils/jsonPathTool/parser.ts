/**
 * @file Zero-dependency RFC 9535 JSONPath lexer and recursive-descent AST parser.
 *
 * Strictly static parsing — zero `eval`, zero `new Function`.
 * Tracks exact 1-based Unicode code-point columns for every syntax diagnostic,
 * without embedding raw user input text in error objects.
 *
 * 零依赖 RFC 9535 JSONPath 词法与递归下降 AST 解析器（严格无 eval，精确 1-based 码点列号报错）。
 */
import { isHighSurrogate, isLowSurrogate } from "../jsonTool/position.ts";
import type {
  FilterComparisonOp,
  FilterExpr,
  FilterFunctionCall,
  FilterFunctionName,
  FilterValueExpr,
  JsonPathError,
  JsonPathErrorCode,
  JsonPathQueryAst,
  JsonPathSegment,
  JsonPathSelector,
} from "./types.ts";

export interface ParseJsonPathSuccess {
  ok: true;
  ast: JsonPathQueryAst;
}

export interface ParseJsonPathFailure {
  ok: false;
  error: JsonPathError;
}

export type ParseJsonPathResult = ParseJsonPathSuccess | ParseJsonPathFailure;

const WHITELISTED_FUNCTIONS = new Set<FilterFunctionName>([
  "length",
  "count",
  "match",
  "search",
]);

function isWs(cu: number): boolean {
  return cu === 0x20 || cu === 0x09 || cu === 0x0a || cu === 0x0d;
}

function isDigit(cu: number): boolean {
  return cu >= 0x30 && cu <= 0x39;
}

function isNameFirst(cu: number): boolean {
  return (
    (cu >= 0x41 && cu <= 0x5a) || // A-Z
    (cu >= 0x61 && cu <= 0x7a) || // a-z
    cu === 0x5f || // _
    cu >= 0x80 // non-ASCII Unicode
  );
}

function isNameChar(cu: number): boolean {
  return isNameFirst(cu) || isDigit(cu);
}

function hexDigit(cu: number): number {
  if (cu >= 0x30 && cu <= 0x39) return cu - 0x30;
  if (cu >= 0x41 && cu <= 0x46) return cu - 0x41 + 10;
  if (cu >= 0x61 && cu <= 0x66) return cu - 0x61 + 10;
  return -1;
}

class ParseAbort extends Error {
  readonly error: JsonPathError;
  constructor(code: JsonPathErrorCode, expressionColumn: number) {
    super(code);
    this.error = {
      stage: "expression-syntax",
      code,
      expressionColumn,
    };
  }
}

/**
 * Parse a JSONPath expression into a static AST.
 */
export function parseJsonPath(
  source: string,
  maxFilterNestingDepth = 32,
): ParseJsonPathResult {
  const len = source.length;
  let idx = 0;
  let col = 1; // 1-based Unicode code-point column
  let filterDepth = 0;

  const fail = (code: JsonPathErrorCode, atCol = col): never => {
    throw new ParseAbort(code, atCol);
  };

  const peek = (offset = 0): number =>
    idx + offset < len ? source.charCodeAt(idx + offset) : -1;

  const advance = (): void => {
    if (idx >= len) return;
    const cu = source.charCodeAt(idx);
    if (
      isHighSurrogate(cu) &&
      idx + 1 < len &&
      isLowSurrogate(source.charCodeAt(idx + 1))
    ) {
      idx += 2;
      col += 1;
    } else {
      idx += 1;
      col += 1;
    }
  };

  const skipWs = (): void => {
    while (idx < len && isWs(source.charCodeAt(idx))) {
      advance();
    }
  };

  const readIdentifier = (): string => {
    const start = idx;
    if (idx >= len || !isNameFirst(source.charCodeAt(idx))) {
      fail("EXPR_INVALID_IDENTIFIER");
    }
    advance();
    while (idx < len && isNameChar(source.charCodeAt(idx))) {
      advance();
    }
    return source.slice(start, idx);
  };

  const readStringLiteral = (): string => {
    const quote = peek();
    const startCol = col;
    advance(); // opening quote
    const parts: string[] = [];
    let segStart = idx;

    while (idx < len) {
      const cu = source.charCodeAt(idx);
      if (cu === quote) {
        if (idx > segStart) {
          parts.push(source.slice(segStart, idx));
        }
        advance();
        return parts.join("");
      }
      if (cu <= 0x1f) {
        fail("EXPR_INVALID_ESCAPE", col);
      }
      if (cu === 0x5c /* '\\' */) {
        if (idx > segStart) {
          parts.push(source.slice(segStart, idx));
        }
        const escCol = col;
        advance();
        if (idx >= len) fail("EXPR_UNTERMINATED_STRING", startCol);
        const esc = source.charCodeAt(idx);
        if (esc === 0x75 /* 'u' */) {
          advance();
          let codeUnit = 0;
          for (let h = 0; h < 4; h += 1) {
            if (idx >= len) fail("EXPR_UNTERMINATED_STRING", startCol);
            const d = hexDigit(source.charCodeAt(idx));
            if (d === -1) fail("EXPR_INVALID_ESCAPE", escCol);
            codeUnit = (codeUnit << 4) | d;
            advance();
          }
          parts.push(String.fromCharCode(codeUnit));
          segStart = idx;
          continue;
        }
        let mapped: string;
        switch (esc) {
          case 0x22: // "
            mapped = '"';
            break;
          case 0x27: // '
            mapped = "'";
            break;
          case 0x5c: // \
            mapped = "\\";
            break;
          case 0x2f: // /
            mapped = "/";
            break;
          case 0x62: // b
            mapped = "\b";
            break;
          case 0x66: // f
            mapped = "\f";
            break;
          case 0x6e: // n
            mapped = "\n";
            break;
          case 0x72: // r
            mapped = "\r";
            break;
          case 0x74: // t
            mapped = "\t";
            break;
          default:
            fail("EXPR_INVALID_ESCAPE", escCol);
            return "";
        }
        advance();
        parts.push(mapped);
        segStart = idx;
        continue;
      }
      advance();
    }
    fail("EXPR_UNTERMINATED_STRING", startCol);
    return "";
  };

  /** Read an integer for array index or slice parameter (no floats, no leading zero on multi-digit). */
  const readInteger = (): number => {
    const startIdx = idx;
    const startCol = col;
    let negative = false;
    if (peek() === 0x2d /* '-' */) {
      negative = true;
      advance();
    }
    const first = peek();
    if (first === 0x30 /* '0' */) {
      if (negative) {
        // RFC 9535 forbids -0 in index/slice
        fail("EXPR_INVALID_NUMBER", startCol);
      }
      advance();
      if (isDigit(peek())) {
        fail("EXPR_INVALID_NUMBER", startCol);
      }
    } else if (first >= 0x31 && first <= 0x39) {
      advance();
      while (isDigit(peek())) {
        advance();
      }
    } else {
      fail("EXPR_INVALID_NUMBER", startCol);
    }

    if (peek() === 0x2e || peek() === 0x65 || peek() === 0x45) {
      fail("EXPR_INVALID_NUMBER", startCol);
    }

    const num = Number(source.slice(startIdx, idx));
    if (!Number.isSafeInteger(num)) {
      fail("EXPR_INVALID_NUMBER", startCol);
    }
    return num;
  };

  /** Read a JSON number literal inside a filter expression. */
  const readFilterNumber = (): number => {
    const startIdx = idx;
    const startCol = col;
    if (peek() === 0x2d /* '-' */) {
      advance();
    }
    const first = peek();
    if (first === 0x30 /* '0' */) {
      advance();
      if (isDigit(peek())) fail("EXPR_INVALID_NUMBER", startCol);
    } else if (first >= 0x31 && first <= 0x39) {
      advance();
      while (isDigit(peek())) advance();
    } else {
      fail("EXPR_INVALID_NUMBER", startCol);
    }

    if (peek() === 0x2e /* '.' */) {
      advance();
      if (!isDigit(peek())) fail("EXPR_INVALID_NUMBER", startCol);
      while (isDigit(peek())) advance();
    }

    if (peek() === 0x65 || peek() === 0x45) {
      advance();
      if (peek() === 0x2b || peek() === 0x2d) advance();
      if (!isDigit(peek())) fail("EXPR_INVALID_NUMBER", startCol);
      while (isDigit(peek())) advance();
    }

    const num = Number(source.slice(startIdx, idx));
    if (!Number.isFinite(num)) fail("EXPR_INVALID_NUMBER", startCol);
    return num;
  };

  const parseQuery = (
    allowCurrentRoot: boolean,
    stopAtFilterToken: boolean,
  ): JsonPathQueryAst => {
    const rootCu = peek();
    let root: "$" | "@";
    if (rootCu === 0x24 /* '$' */) {
      root = "$";
      advance();
    } else if (rootCu === 0x40 /* '@' */) {
      if (!allowCurrentRoot) {
        fail("EXPR_CURRENT_NODE_OUTSIDE_FILTER");
      }
      root = "@";
      advance();
    } else {
      fail("EXPR_MUST_START_WITH_ROOT");
      root = "$";
    }

    const segments: JsonPathSegment[] = [];

    while (idx < len) {
      const savedIdx = idx;
      const savedCol = col;
      skipWs();

      if (idx >= len) break;
      const cu = peek();

      if (cu === 0x2e /* '.' */) {
        if (peek(1) === 0x2e /* '..' */) {
          advance();
          advance();
          segments.push(parseDescendantSegment());
        } else {
          advance();
          segments.push(parseDotChildSegment());
        }
        continue;
      }

      if (cu === 0x5b /* '[' */) {
        segments.push(parseBracketSegment("child"));
        continue;
      }

      if (stopAtFilterToken) {
        // Restore trailing whitespace before returning to filter parser
        idx = savedIdx;
        col = savedCol;
        break;
      }

      fail("EXPR_UNEXPECTED_TOKEN");
    }

    return { kind: "query", root, segments };
  };

  const parseDotChildSegment = (): JsonPathSegment => {
    if (idx >= len) fail("EXPR_UNEXPECTED_EOF");
    const cu = peek();
    if (cu === 0x2a /* '*' */) {
      advance();
      return { kind: "child", selectors: [{ kind: "wildcard" }] };
    }
    if (isNameFirst(cu)) {
      const name = readIdentifier();
      return { kind: "child", selectors: [{ kind: "name", name }] };
    }
    fail("EXPR_INVALID_IDENTIFIER");
    return { kind: "child", selectors: [] };
  };

  const parseDescendantSegment = (): JsonPathSegment => {
    if (idx >= len) fail("EXPR_UNEXPECTED_EOF");
    const cu = peek();
    if (cu === 0x5b /* '[' */) {
      return parseBracketSegment("descendant");
    }
    if (cu === 0x2a /* '*' */) {
      advance();
      return { kind: "descendant", selectors: [{ kind: "wildcard" }] };
    }
    if (isNameFirst(cu)) {
      const name = readIdentifier();
      return { kind: "descendant", selectors: [{ kind: "name", name }] };
    }
    fail("EXPR_INVALID_IDENTIFIER");
    return { kind: "descendant", selectors: [] };
  };

  const parseBracketSegment = (
    kind: "child" | "descendant",
  ): JsonPathSegment => {
    const openCol = col;
    advance(); // '['
    skipWs();

    if (idx >= len) fail("EXPR_UNCLOSED_BRACKET", openCol);
    if (peek() === 0x5d /* ']' */) {
      fail("EXPR_EMPTY_SELECTOR", col);
    }

    const selectors: JsonPathSelector[] = [];

    while (true) {
      skipWs();
      selectors.push(parseSelector());
      skipWs();

      if (idx >= len) fail("EXPR_UNCLOSED_BRACKET", openCol);
      const cu = peek();
      if (cu === 0x2c /* ',' */) {
        advance();
        skipWs();
        if (peek() === 0x5d) fail("EXPR_EMPTY_SELECTOR", col);
        continue;
      }
      if (cu === 0x5d /* ']' */) {
        advance();
        break;
      }
      fail("EXPR_UNCLOSED_BRACKET", col);
    }

    return { kind, selectors };
  };

  const parseSelector = (): JsonPathSelector => {
    if (idx >= len) fail("EXPR_UNEXPECTED_EOF");
    const cu = peek();

    if (cu === 0x2a /* '*' */) {
      advance();
      return { kind: "wildcard" };
    }

    if (cu === 0x27 /* '\'' */ || cu === 0x22 /* '"' */) {
      const name = readStringLiteral();
      return { kind: "name", name };
    }

    if (cu === 0x3f /* '?' */) {
      advance();
      skipWs();
      const expr = parseLogicalOr();
      return { kind: "filter", expr };
    }

    if (cu === 0x3a /* ':' */ || cu === 0x2d /* '-' */ || isDigit(cu)) {
      return parseIndexOrSlice();
    }

    fail("EXPR_UNEXPECTED_TOKEN");
    return { kind: "wildcard" };
  };

  const parseIndexOrSlice = (): JsonPathSelector => {
    let start: number | undefined;
    if (peek() !== 0x3a /* ':' */) {
      start = readInteger();
      skipWs();
      if (peek() !== 0x3a /* ':' */) {
        return { kind: "index", index: start };
      }
    }

    // Slice: `start? : end? (: step?)?`
    advance(); // first ':'
    skipWs();

    let end: number | undefined;
    if (peek() === 0x2d || isDigit(peek())) {
      end = readInteger();
      skipWs();
    }

    let step: number | undefined;
    if (peek() === 0x3a /* ':' */) {
      advance(); // second ':'
      skipWs();
      if (peek() === 0x2d || isDigit(peek())) {
        step = readInteger();
        skipWs();
      }
      if (peek() === 0x3a /* third ':' */) {
        fail("EXPR_INVALID_SLICE");
      }
    }

    return { kind: "slice", start, end, step };
  };

  // ==========================================================================
  // Filter Expression Parser (pure static AST, zero eval)
  // ==========================================================================

  const enterFilterDepth = (atCol: number): void => {
    filterDepth += 1;
    if (filterDepth > maxFilterNestingDepth) {
      fail("EXPR_FILTER_TOO_DEEP", atCol);
    }
  };

  const exitFilterDepth = (): void => {
    filterDepth -= 1;
  };

  const parseLogicalOr = (): FilterExpr => {
    let left = parseLogicalAnd();
    while (true) {
      skipWs();
      if (peek() === 0x7c && peek(1) === 0x7c) {
        advance();
        advance();
        skipWs();
        const right = parseLogicalAnd();
        left = { kind: "or", left, right };
        continue;
      }
      break;
    }
    return left;
  };

  const parseLogicalAnd = (): FilterExpr => {
    let left = parseBasicExpr();
    while (true) {
      skipWs();
      if (peek() === 0x26 && peek(1) === 0x26) {
        advance();
        advance();
        skipWs();
        const right = parseBasicExpr();
        left = { kind: "and", left, right };
        continue;
      }
      break;
    }
    return left;
  };

  const parseBasicExpr = (): FilterExpr => {
    skipWs();
    if (idx >= len) fail("EXPR_UNEXPECTED_EOF");
    const startCol = col;
    const cu = peek();

    // Logical negation: `!expr`
    if (cu === 0x21 /* '!' */) {
      enterFilterDepth(startCol);
      advance();
      skipWs();
      const operand = parseBasicExpr();
      exitFilterDepth();
      return { kind: "not", operand };
    }

    // Parenthesized logical expression: `(expr)`
    if (cu === 0x28 /* '(' */) {
      enterFilterDepth(startCol);
      advance();
      skipWs();
      const inner = parseLogicalOr();
      skipWs();
      if (peek() !== 0x29 /* ')' */) {
        fail("EXPR_UNCLOSED_PAREN", startCol);
      }
      advance();
      exitFilterDepth();
      return inner;
    }

    // Comparable / Test expression
    const left = parseFilterValue();
    skipWs();

    const op = tryReadComparisonOp();
    if (op !== null) {
      skipWs();
      const right = parseFilterValue();
      return { kind: "comparison", op, left, right };
    }

    // Existence test or boolean function test
    if (left.kind === "query") {
      return { kind: "test-query", query: left.query };
    }
    if (left.kind === "function") {
      if (left.fn.name === "match" || left.fn.name === "search") {
        return { kind: "test-function", fn: left.fn };
      }
      fail("EXPR_INVALID_FILTER", left.fn.column);
    }

    fail("EXPR_INVALID_FILTER", startCol);
    return {
      kind: "test-query",
      query: { kind: "query", root: "@", segments: [] },
    };
  };

  const tryReadComparisonOp = (): FilterComparisonOp | null => {
    const c0 = peek();
    const c1 = peek(1);
    const c2 = peek(2);

    if (c0 === 0x3d /* '=' */) {
      if (c1 === 0x3d) {
        if (c2 === 0x3d) {
          // Reject JS `===`
          fail("EXPR_UNSUPPORTED_OPERATOR", col);
        }
        advance();
        advance();
        return "==";
      }
      // Reject single `=` or `=~`
      fail("EXPR_UNSUPPORTED_OPERATOR", col);
    }

    if (c0 === 0x21 /* '!' */ && c1 === 0x3d /* '=' */) {
      if (c2 === 0x3d) {
        // Reject JS `!==`
        fail("EXPR_UNSUPPORTED_OPERATOR", col);
      }
      advance();
      advance();
      return "!=";
    }

    if (c0 === 0x3c /* '<' */) {
      advance();
      if (peek() === 0x3d) {
        advance();
        return "<=";
      }
      return "<";
    }

    if (c0 === 0x3e /* '>' */) {
      advance();
      if (peek() === 0x3d) {
        advance();
        return ">=";
      }
      return ">";
    }

    return null;
  };

  const parseFilterValue = (): FilterValueExpr => {
    skipWs();
    if (idx >= len) fail("EXPR_UNEXPECTED_EOF");
    const startCol = col;
    const cu = peek();

    if (cu === 0x24 /* '$' */ || cu === 0x40 /* '@' */) {
      const query = parseQuery(true, true);
      return { kind: "query", query };
    }

    if (cu === 0x27 /* '\'' */ || cu === 0x22 /* '"' */) {
      return { kind: "literal", value: readStringLiteral() };
    }

    if (cu === 0x2d /* '-' */ || isDigit(cu)) {
      return { kind: "literal", value: readFilterNumber() };
    }

    if (isNameFirst(cu)) {
      const ident = readIdentifier();
      skipWs();

      // Function call: `name(arg1, ...)`
      if (peek() === 0x28 /* '(' */) {
        const fn = parseFunctionCall(ident, startCol);
        return { kind: "function", fn };
      }

      if (ident === "true") return { kind: "literal", value: true };
      if (ident === "false") return { kind: "literal", value: false };
      if (ident === "null") return { kind: "literal", value: null };

      fail("EXPR_UNEXPECTED_TOKEN", startCol);
    }

    fail("EXPR_UNEXPECTED_TOKEN", startCol);
    return { kind: "literal", value: null };
  };

  const parseFunctionCall = (
    name: string,
    nameCol: number,
  ): FilterFunctionCall => {
    if (!WHITELISTED_FUNCTIONS.has(name as FilterFunctionName)) {
      fail("EXPR_UNSUPPORTED_FUNCTION", nameCol);
    }
    const fnName = name as FilterFunctionName;
    const openCol = col;
    enterFilterDepth(openCol);
    advance(); // '('
    skipWs();

    const args: FilterValueExpr[] = [];
    if (peek() !== 0x29 /* ')' */) {
      while (true) {
        args.push(parseFilterValue());
        skipWs();
        if (peek() === 0x2c /* ',' */) {
          advance();
          skipWs();
          continue;
        }
        if (peek() === 0x29 /* ')' */) {
          break;
        }
        fail("EXPR_UNCLOSED_PAREN", openCol);
      }
    }

    if (peek() !== 0x29) fail("EXPR_UNCLOSED_PAREN", openCol);
    advance(); // ')'
    exitFilterDepth();

    // Validate whitelisted function arity & argument types
    if (fnName === "length") {
      if (args.length !== 1) fail("EXPR_INVALID_FUNCTION_ARGS", nameCol);
    } else if (fnName === "count") {
      if (args.length !== 1 || args[0].kind !== "query") {
        fail("EXPR_INVALID_FUNCTION_ARGS", nameCol);
      }
    } else if (fnName === "match" || fnName === "search") {
      if (args.length !== 2) fail("EXPR_INVALID_FUNCTION_ARGS", nameCol);
    }

    return { name: fnName, args, column: nameCol };
  };

  try {
    skipWs();
    if (idx >= len) {
      return {
        ok: false,
        error: {
          stage: "input",
          code: "EMPTY_EXPRESSION",
        },
      };
    }

    const ast = parseQuery(false, false);
    skipWs();
    if (idx < len) {
      fail("EXPR_UNEXPECTED_TOKEN");
    }

    return { ok: true, ast };
  } catch (err) {
    if (err instanceof ParseAbort) {
      return { ok: false, error: err.error };
    }
    return {
      ok: false,
      error: {
        stage: "expression-syntax",
        code: "EXPR_UNEXPECTED_TOKEN",
        expressionColumn: col,
      },
    };
  }
}
