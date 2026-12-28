/**
 * @file Dialect-aware SQL lexer and structural validator for T-30 (FEAT-T-30).
 *
 * Features:
 * - Single-pass O(n) precheck for A-013 UTF-8 byte limits, raw unpaired UTF-16
 *   surrogates, leading U+FEFF BOM, and empty/whitespace-only input.
 * - Exact 1-based Unicode code-point line/column tracking (CRLF/LF/CR = 1 break,
 *   leading BOM = column 1) consistent with T-02 and T-27.
 * - Dialect-accurate lexing for ANSI, MySQL, PostgreSQL, SQLite, SQL Server, Oracle:
 *   strings ('...', '', MySQL \' / \\, PG E'...' & $$...$$ / $tag$...$tag$),
 *   quoted identifiers ("...", MySQL/SQLite `...`, SQL Server/SQLite [...]),
 *   comments (-- ..., MySQL # ..., /* ... *\/ with PG nested block comments),
 *   compound operators (::, ->, ->>, #>, #>>, @>, <@, <>, !=, <=, >=, ||, :=, etc.),
 *   and parameter placeholders (?, $1, :name, @param).
 * - Strict structural validation: unterminated quotes/comments, unmatched/unclosed
 *   parentheses, max parenthesis nesting depth, and max token budget.
 * - Never includes raw user SQL text in error objects.
 */
import {
  BOM_CODE_UNIT,
  isHighSurrogate,
  isLowSurrogate,
} from "../jsonTool/position.ts";
import { getDialectKeywordSet } from "./keywords.ts";
import type {
  SqlDialect,
  SqlError,
  SqlPosition,
  SqlToken,
  SqlToolLimits,
} from "./types.ts";

export interface SqlLexSuccess {
  ok: true;
  tokens: SqlToken[];
  bomIgnored: boolean;
  inputBytes: number;
  statementCount: number;
  commentCount: number;
  maxParenDepth: number;
}

export interface SqlLexFailure {
  ok: false;
  bomIgnored: boolean;
  inputBytes?: number;
  error: SqlError;
}

export type SqlLexResult = SqlLexSuccess | SqlLexFailure;

const THREE_CHAR_OPERATORS = new Set(["#>>", "->>", "<=>", "||/"]);
const TWO_CHAR_OPERATORS = new Set([
  "<>",
  "!=",
  "<=",
  ">=",
  "||",
  "::",
  "->",
  "#>",
  "#-",
  "@>",
  "<@",
  ":=",
  "+=",
  "-=",
  "*=",
  "/=",
  "%=",
  "&&",
  "<<",
  ">>",
  "~*",
  "!~",
  "?&",
  "?|",
  "@@",
]);

function isAsciiLetter(cu: number): boolean {
  return (cu >= 0x41 && cu <= 0x5a) || (cu >= 0x61 && cu <= 0x7a);
}

function isAsciiDigit(cu: number): boolean {
  return cu >= 0x30 && cu <= 0x39;
}

function isHexDigit(cu: number): boolean {
  return (
    isAsciiDigit(cu) || (cu >= 0x41 && cu <= 0x46) || (cu >= 0x61 && cu <= 0x66)
  );
}

function isWhitespaceCodeUnit(cu: number): boolean {
  return (
    cu === 0x20 ||
    cu === 0x09 ||
    cu === 0x0a ||
    cu === 0x0d ||
    cu === 0x0c ||
    cu === 0x0b ||
    cu === 0xa0
  );
}

function isWordStart(cu: number): boolean {
  return isAsciiLetter(cu) || cu === 0x5f || cu >= 0x80;
}

function isWordPart(cu: number): boolean {
  return (
    isAsciiLetter(cu) ||
    isAsciiDigit(cu) ||
    cu === 0x5f ||
    cu === 0x24 ||
    cu >= 0x80
  );
}

function isTagStart(cu: number): boolean {
  return isAsciiLetter(cu) || cu === 0x5f;
}

function isTagPart(cu: number): boolean {
  return isAsciiLetter(cu) || isAsciiDigit(cu) || cu === 0x5f;
}

function precheckSqlInput(
  source: string,
  maxInputBytes: number,
):
  | { ok: true; bomIgnored: boolean; inputBytes: number }
  | { ok: false; bomIgnored: boolean; error: SqlError } {
  const len = source.length;
  const bomIgnored = len > 0 && source.charCodeAt(0) === BOM_CODE_UNIT;

  if (len > maxInputBytes) {
    return {
      ok: false,
      bomIgnored,
      error: {
        code: "INPUT_TOO_LARGE",
        category: "limit",
        actualBytes: len,
        maxBytes: maxInputBytes,
      },
    };
  }

  if (len === 0) {
    return {
      ok: false,
      bomIgnored: false,
      error: { code: "EMPTY_INPUT", category: "empty" },
    };
  }

  let utf8Bytes = 0;
  let line = 1;
  let column = 1;
  let hasNonWhitespace = false;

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
              category: "limit",
              actualBytes: utf8Bytes,
              maxBytes: maxInputBytes,
            },
          };
        }
        hasNonWhitespace = true;
        i += 2;
        column += 1;
        continue;
      }
      return {
        ok: false,
        bomIgnored,
        error: {
          code: "INVALID_RAW_SURROGATE",
          category: "syntax",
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
          category: "syntax",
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
          category: "limit",
          actualBytes: utf8Bytes,
          maxBytes: maxInputBytes,
        },
      };
    }

    if (!(i === 0 && bomIgnored) && !isWhitespaceCodeUnit(cu)) {
      hasNonWhitespace = true;
    }

    if (cu === 0x0d) {
      if (i + 1 < len && source.charCodeAt(i + 1) === 0x0a) {
        utf8Bytes += 1;
        if (utf8Bytes > maxInputBytes) {
          return {
            ok: false,
            bomIgnored,
            error: {
              code: "INPUT_TOO_LARGE",
              category: "limit",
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

  if (!hasNonWhitespace) {
    return {
      ok: false,
      bomIgnored,
      error: { code: "EMPTY_INPUT", category: "empty" },
    };
  }

  return { ok: true, bomIgnored, inputBytes: utf8Bytes };
}

/**
 * Lex and structurally validate SQL input according to the selected dialect.
 */
export function lexSql(
  source: string,
  dialect: SqlDialect,
  limits: SqlToolLimits,
): SqlLexResult {
  const precheck = precheckSqlInput(source, limits.maxInputBytes);
  if (!precheck.ok) {
    return {
      ok: false,
      bomIgnored: precheck.bomIgnored,
      error: precheck.error,
    };
  }

  const { bomIgnored, inputBytes } = precheck;
  const keywordSet = getDialectKeywordSet(dialect);
  const len = source.length;
  const tokens: SqlToken[] = [];

  let i = bomIgnored ? 1 : 0;
  let line = 1;
  let column = bomIgnored ? 2 : 1;

  const parenStack: SqlPosition[] = [];
  let maxParenDepth = 0;
  let commentCount = 0;
  let statementCount = 0;
  let currentStmtHasContent = false;
  let prevWasDot = false;

  const advance = (): number => {
    const cu = source.charCodeAt(i);
    if (cu === 0x0d) {
      if (i + 1 < len && source.charCodeAt(i + 1) === 0x0a) {
        i += 2;
      } else {
        i += 1;
      }
      line += 1;
      column = 1;
      return cu;
    }
    if (cu === 0x0a) {
      i += 1;
      line += 1;
      column = 1;
      return cu;
    }
    if (
      isHighSurrogate(cu) &&
      i + 1 < len &&
      isLowSurrogate(source.charCodeAt(i + 1))
    ) {
      i += 2;
      column += 1;
      return cu;
    }
    i += 1;
    column += 1;
    return cu;
  };

  const pushToken = (
    type: SqlToken["type"],
    start: number,
    tokLine: number,
    tokCol: number,
    upper?: string,
  ): SqlLexFailure | null => {
    if (tokens.length >= limits.maxTokens) {
      return {
        ok: false,
        bomIgnored,
        inputBytes,
        error: {
          code: "MAX_TOKENS_EXCEEDED",
          category: "limit",
          position: { line: tokLine, column: tokCol },
          maxTokens: limits.maxTokens,
        },
      };
    }
    const token: SqlToken = {
      type,
      value: source.slice(start, i),
      upper,
      start,
      end: i,
      line: tokLine,
      column: tokCol,
    };
    tokens.push(token);
    if (
      type !== "whitespace" &&
      type !== "comment_line" &&
      type !== "comment_block"
    ) {
      if (type === "punctuation" && token.value === ";") {
        if (currentStmtHasContent) {
          statementCount += 1;
          currentStmtHasContent = false;
        }
      } else {
        currentStmtHasContent = true;
      }
      prevWasDot = type === "punctuation" && token.value === ".";
    }
    return null;
  };

  const readSingleQuotedString = (
    start: number,
    startLine: number,
    startCol: number,
    allowBackslashEscape: boolean,
  ): SqlLexFailure | null => {
    // Current char is opening single quote `'`
    advance();
    let closed = false;
    while (i < len) {
      const cu = source.charCodeAt(i);
      if (allowBackslashEscape && cu === 0x5c /* \ */) {
        advance();
        if (i < len) {
          advance();
        }
        continue;
      }
      if (cu === 0x27 /* ' */) {
        advance();
        if (i < len && source.charCodeAt(i) === 0x27) {
          // Escaped '' inside SQL string
          advance();
          continue;
        }
        closed = true;
        break;
      }
      advance();
    }
    if (!closed) {
      return {
        ok: false,
        bomIgnored,
        inputBytes,
        error: {
          code: "UNTERMINATED_STRING",
          category: "syntax",
          position: { line: startLine, column: startCol },
        },
      };
    }
    return pushToken("string", start, startLine, startCol);
  };

  while (i < len) {
    const start = i;
    const startLine = line;
    const startCol = column;
    const cu = source.charCodeAt(i);

    // 1. Whitespace
    if (isWhitespaceCodeUnit(cu)) {
      while (i < len && isWhitespaceCodeUnit(source.charCodeAt(i))) {
        advance();
      }
      const err = pushToken("whitespace", start, startLine, startCol);
      if (err) return err;
      continue;
    }

    // 2. Single-line comment: `-- ...`
    if (
      cu === 0x2d /* - */ &&
      i + 1 < len &&
      source.charCodeAt(i + 1) === 0x2d
    ) {
      advance();
      advance();
      while (i < len) {
        const ch = source.charCodeAt(i);
        if (ch === 0x0a || ch === 0x0d) break;
        advance();
      }
      commentCount += 1;
      const err = pushToken("comment_line", start, startLine, startCol);
      if (err) return err;
      continue;
    }

    // 3. MySQL single-line comment: `# ...` (NEVER in PostgreSQL or other dialects!)
    if (dialect === "mysql" && cu === 0x23 /* # */) {
      advance();
      while (i < len) {
        const ch = source.charCodeAt(i);
        if (ch === 0x0a || ch === 0x0d) break;
        advance();
      }
      commentCount += 1;
      const err = pushToken("comment_line", start, startLine, startCol);
      if (err) return err;
      continue;
    }

    // 4. Block comment: `/* ... */` (nested in PostgreSQL)
    if (
      cu === 0x2f /* / */ &&
      i + 1 < len &&
      source.charCodeAt(i + 1) === 0x2a /* * */
    ) {
      advance();
      advance();
      let depth = 1;
      while (i < len && depth > 0) {
        const ch = source.charCodeAt(i);
        if (
          dialect === "postgresql" &&
          ch === 0x2f &&
          i + 1 < len &&
          source.charCodeAt(i + 1) === 0x2a
        ) {
          advance();
          advance();
          depth += 1;
          continue;
        }
        if (ch === 0x2a && i + 1 < len && source.charCodeAt(i + 1) === 0x2f) {
          advance();
          advance();
          depth -= 1;
          continue;
        }
        advance();
      }
      if (depth > 0) {
        return {
          ok: false,
          bomIgnored,
          inputBytes,
          error: {
            code: "UNTERMINATED_BLOCK_COMMENT",
            category: "syntax",
            position: { line: startLine, column: startCol },
          },
        };
      }
      commentCount += 1;
      const err = pushToken("comment_block", start, startLine, startCol);
      if (err) return err;
      continue;
    }

    // 5. Prefixed single-quoted strings: N'...', E'...', B'...', X'...', U&'...'
    if (
      (cu === 0x4e ||
        cu === 0x6e ||
        cu === 0x45 ||
        cu === 0x65 ||
        cu === 0x42 ||
        cu === 0x62 ||
        cu === 0x58 ||
        cu === 0x78) &&
      i + 1 < len &&
      source.charCodeAt(i + 1) === 0x27
    ) {
      const isEscapeString =
        (cu === 0x45 || cu === 0x65) && dialect === "postgresql";
      advance(); // consume prefix letter
      const err = readSingleQuotedString(
        start,
        startLine,
        startCol,
        dialect === "mysql" || isEscapeString,
      );
      if (err) return err;
      continue;
    }
    if (
      (cu === 0x55 || cu === 0x75) &&
      i + 2 < len &&
      source.charCodeAt(i + 1) === 0x26 /* & */ &&
      source.charCodeAt(i + 2) === 0x27
    ) {
      advance();
      advance();
      const err = readSingleQuotedString(
        start,
        startLine,
        startCol,
        dialect === "mysql",
      );
      if (err) return err;
      continue;
    }

    // 6. Standard single-quoted string `'...'`
    if (cu === 0x27 /* ' */) {
      const err = readSingleQuotedString(
        start,
        startLine,
        startCol,
        dialect === "mysql",
      );
      if (err) return err;
      continue;
    }

    // 7. Double-quoted identifier `"..."`
    if (cu === 0x22 /* " */) {
      advance();
      let closed = false;
      while (i < len) {
        const ch = source.charCodeAt(i);
        if (dialect === "mysql" && ch === 0x5c /* \ */) {
          advance();
          if (i < len) advance();
          continue;
        }
        if (ch === 0x22) {
          advance();
          if (i < len && source.charCodeAt(i) === 0x22) {
            advance();
            continue;
          }
          closed = true;
          break;
        }
        advance();
      }
      if (!closed) {
        return {
          ok: false,
          bomIgnored,
          inputBytes,
          error: {
            code: "UNTERMINATED_IDENTIFIER",
            category: "syntax",
            position: { line: startLine, column: startCol },
          },
        };
      }
      const err = pushToken("quoted_identifier", start, startLine, startCol);
      if (err) return err;
      continue;
    }

    // 8. Backtick-quoted identifier `` `...` `` (MySQL / SQLite / ANSI tolerant)
    if (cu === 0x60 /* ` */) {
      advance();
      let closed = false;
      while (i < len) {
        const ch = source.charCodeAt(i);
        if (ch === 0x60) {
          advance();
          if (i < len && source.charCodeAt(i) === 0x60) {
            advance();
            continue;
          }
          closed = true;
          break;
        }
        advance();
      }
      if (!closed) {
        return {
          ok: false,
          bomIgnored,
          inputBytes,
          error: {
            code: "UNTERMINATED_IDENTIFIER",
            category: "syntax",
            position: { line: startLine, column: startCol },
          },
        };
      }
      const err = pushToken("quoted_identifier", start, startLine, startCol);
      if (err) return err;
      continue;
    }

    // 9. SQL Server / SQLite bracket-quoted identifier `[...]`
    if (
      cu === 0x5b /* [ */ &&
      (dialect === "sqlserver" || dialect === "sqlite")
    ) {
      advance();
      let closed = false;
      while (i < len) {
        const ch = source.charCodeAt(i);
        if (ch === 0x5d /* ] */) {
          advance();
          if (i < len && source.charCodeAt(i) === 0x5d) {
            advance();
            continue;
          }
          closed = true;
          break;
        }
        advance();
      }
      if (!closed) {
        return {
          ok: false,
          bomIgnored,
          inputBytes,
          error: {
            code: "UNTERMINATED_IDENTIFIER",
            category: "syntax",
            position: { line: startLine, column: startCol },
          },
        };
      }
      const err = pushToken("quoted_identifier", start, startLine, startCol);
      if (err) return err;
      continue;
    }

    // 10. Dollar-quoted string `$$...$$` / `$tag$...$tag$` (PostgreSQL) or `$1` positional placeholder
    if (cu === 0x24 /* $ */) {
      // Positional parameter `$1`, `$2`, ...
      if (i + 1 < len && isAsciiDigit(source.charCodeAt(i + 1))) {
        advance();
        while (i < len && isAsciiDigit(source.charCodeAt(i))) {
          advance();
        }
        const err = pushToken("placeholder", start, startLine, startCol);
        if (err) return err;
        continue;
      }

      // PostgreSQL dollar-quoted string: `$$` or `$tag$`
      let tagEnd = -1;
      if (i + 1 < len && source.charCodeAt(i + 1) === 0x24) {
        tagEnd = i + 2;
      } else if (i + 1 < len && isTagStart(source.charCodeAt(i + 1))) {
        let j = i + 2;
        while (j < len && isTagPart(source.charCodeAt(j))) {
          j += 1;
        }
        if (j < len && source.charCodeAt(j) === 0x24) {
          tagEnd = j + 1;
        }
      }

      if (tagEnd !== -1) {
        const delimiter = source.slice(start, tagEnd);
        // Advance past opening delimiter
        while (i < tagEnd) {
          advance();
        }
        let closed = false;
        while (i < len) {
          if (
            source.charCodeAt(i) === 0x24 &&
            source.startsWith(delimiter, i)
          ) {
            for (let k = 0; k < delimiter.length; k += 1) {
              advance();
            }
            closed = true;
            break;
          }
          advance();
        }
        if (!closed) {
          return {
            ok: false,
            bomIgnored,
            inputBytes,
            error: {
              code: "UNTERMINATED_DOLLAR_STRING",
              category: "syntax",
              position: { line: startLine, column: startCol },
            },
          };
        }
        const err = pushToken("string", start, startLine, startCol);
        if (err) return err;
        continue;
      }
    }

    // 11. Parentheses with depth and matching checks
    if (cu === 0x28 /* ( */) {
      advance();
      parenStack.push({ line: startLine, column: startCol });
      if (parenStack.length > maxParenDepth) {
        maxParenDepth = parenStack.length;
      }
      if (parenStack.length > limits.maxParenDepth) {
        return {
          ok: false,
          bomIgnored,
          inputBytes,
          error: {
            code: "MAX_DEPTH_EXCEEDED",
            category: "limit",
            position: { line: startLine, column: startCol },
            maxDepth: limits.maxParenDepth,
          },
        };
      }
      const err = pushToken("punctuation", start, startLine, startCol);
      if (err) return err;
      continue;
    }

    if (cu === 0x29 /* ) */) {
      if (parenStack.length === 0) {
        return {
          ok: false,
          bomIgnored,
          inputBytes,
          error: {
            code: "UNMATCHED_CLOSE_PAREN",
            category: "syntax",
            position: { line: startLine, column: startCol },
          },
        };
      }
      parenStack.pop();
      advance();
      const err = pushToken("punctuation", start, startLine, startCol);
      if (err) return err;
      continue;
    }

    // 12. Punctuation: `,`, `;`, `.`, `[`, `]`
    if (
      cu === 0x2c /* , */ ||
      cu === 0x3b /* ; */ ||
      cu === 0x2e /* . */ ||
      cu === 0x5b /* [ */ ||
      cu === 0x5d /* ] */
    ) {
      advance();
      const err = pushToken("punctuation", start, startLine, startCol);
      if (err) return err;
      continue;
    }

    // 13. Compound operators (3-char, then 2-char) — checked before `:name` / `@param` / `?`
    if (i + 2 < len) {
      const op3 = source.slice(i, i + 3);
      if (THREE_CHAR_OPERATORS.has(op3)) {
        advance();
        advance();
        advance();
        const err = pushToken("operator", start, startLine, startCol);
        if (err) return err;
        continue;
      }
    }
    if (i + 1 < len) {
      const op2 = source.slice(i, i + 2);
      if (TWO_CHAR_OPERATORS.has(op2)) {
        advance();
        advance();
        const err = pushToken("operator", start, startLine, startCol);
        if (err) return err;
        continue;
      }
    }

    // 14. Parameter placeholders: `?`, `:name`, `@param`
    if (cu === 0x3f /* ? */) {
      advance();
      const err = pushToken("placeholder", start, startLine, startCol);
      if (err) return err;
      continue;
    }

    if (
      cu === 0x3a /* : */ &&
      i + 1 < len &&
      isTagStart(source.charCodeAt(i + 1))
    ) {
      advance();
      while (i < len && isTagPart(source.charCodeAt(i))) {
        advance();
      }
      const err = pushToken("placeholder", start, startLine, startCol);
      if (err) return err;
      continue;
    }

    if (
      cu === 0x40 /* @ */ &&
      i + 1 < len &&
      (isTagStart(source.charCodeAt(i + 1)) ||
        source.charCodeAt(i + 1) === 0x40)
    ) {
      advance();
      if (i < len && source.charCodeAt(i) === 0x40) {
        advance();
      }
      while (i < len && isWordPart(source.charCodeAt(i))) {
        advance();
      }
      const err = pushToken("placeholder", start, startLine, startCol);
      if (err) return err;
      continue;
    }

    // 15. Numeric literals (preserved verbatim — never converted via JS Number)
    if (isAsciiDigit(cu)) {
      if (
        cu === 0x30 /* 0 */ &&
        i + 1 < len &&
        (source.charCodeAt(i + 1) === 0x78 || source.charCodeAt(i + 1) === 0x58)
      ) {
        advance();
        advance();
        while (i < len && isHexDigit(source.charCodeAt(i))) {
          advance();
        }
      } else {
        while (i < len && isAsciiDigit(source.charCodeAt(i))) {
          advance();
        }
        if (
          i < len &&
          source.charCodeAt(i) === 0x2e /* . */ &&
          i + 1 < len &&
          isAsciiDigit(source.charCodeAt(i + 1))
        ) {
          advance();
          while (i < len && isAsciiDigit(source.charCodeAt(i))) {
            advance();
          }
        }
        if (
          i < len &&
          (source.charCodeAt(i) === 0x65 || source.charCodeAt(i) === 0x45)
        ) {
          const nextIdx = i + 1;
          const hasSign =
            nextIdx < len &&
            (source.charCodeAt(nextIdx) === 0x2b ||
              source.charCodeAt(nextIdx) === 0x2d);
          const digitIdx = hasSign ? nextIdx + 1 : nextIdx;
          if (digitIdx < len && isAsciiDigit(source.charCodeAt(digitIdx))) {
            advance(); // e/E
            if (hasSign) advance();
            while (i < len && isAsciiDigit(source.charCodeAt(i))) {
              advance();
            }
          }
        }
      }
      const err = pushToken("number", start, startLine, startCol);
      if (err) return err;
      continue;
    }

    // 16. Words (keywords vs identifiers)
    if (isWordStart(cu)) {
      advance();
      while (i < len && isWordPart(source.charCodeAt(i))) {
        advance();
      }
      const rawWord = source.slice(start, i);
      const upper = rawWord.toUpperCase();
      const isKeyword = !prevWasDot && keywordSet.has(upper);
      const err = pushToken(
        isKeyword ? "keyword" : "identifier",
        start,
        startLine,
        startCol,
        isKeyword ? upper : undefined,
      );
      if (err) return err;
      continue;
    }

    // 17. Single-char operator / symbol fallback
    advance();
    const err = pushToken("operator", start, startLine, startCol);
    if (err) return err;
  }

  if (parenStack.length > 0) {
    const unclosed = parenStack[parenStack.length - 1];
    return {
      ok: false,
      bomIgnored,
      inputBytes,
      error: {
        code: "UNCLOSED_OPEN_PAREN",
        category: "syntax",
        position: unclosed,
      },
    };
  }

  if (currentStmtHasContent) {
    statementCount += 1;
  }

  return {
    ok: true,
    tokens,
    bomIgnored,
    inputBytes,
    statementCount,
    commentCount,
    maxParenDepth,
  };
}
