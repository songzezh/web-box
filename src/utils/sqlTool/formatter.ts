/**
 * @file Pure-local SQL Formatter and Safe Minifier for T-30 (FEAT-T-30).
 *
 * Guarantees:
 * - Zero mutation of strings, quoted identifiers, identifiers, comments,
 *   numbers, compound operators, or parameter placeholders.
 * - Keyword casing (`uppercase` / `lowercase` / `preserve`) ONLY touches
 *   verified `keyword` tokens.
 * - Safe minification: never merges adjacent word-like tokens; preserves
 *   a mandatory `\n` after single-line comments (`--` / MySQL `#`) unless
 *   `stripCommentsOnMinify` is explicitly enabled.
 * - Always emits LF (`\n`) line endings without BOM.
 */
import {
  MULTI_WORD_JOIN_CLAUSES,
  MULTI_WORD_TOP_CLAUSES,
  TOP_LEVEL_SINGLE_KEYWORDS,
} from "./keywords.ts";
import type {
  SqlCommaPosition,
  SqlIndent,
  SqlKeywordCase,
  SqlLinesBetweenQueries,
  SqlToken,
} from "./types.ts";

export interface FormatSqlConfig {
  indent: SqlIndent;
  keywordCase: SqlKeywordCase;
  commaPosition: SqlCommaPosition;
  linesBetweenQueries: SqlLinesBetweenQueries;
}

export interface MinifySqlConfig {
  stripCommentsOnMinify: boolean;
}

function getIndentUnit(indent: SqlIndent): string {
  switch (indent) {
    case "4spaces":
      return "    ";
    case "tab":
      return "\t";
    default:
      return "  ";
  }
}

function formatKeywordText(
  token: SqlToken,
  keywordCase: SqlKeywordCase,
): string {
  if (token.type !== "keyword") return token.value;
  if (keywordCase === "uppercase")
    return token.upper ?? token.value.toUpperCase();
  if (keywordCase === "lowercase") return token.value.toLowerCase();
  return token.value;
}

function isWordLikeToken(token: SqlToken): boolean {
  if (
    token.type === "keyword" ||
    token.type === "identifier" ||
    token.type === "number"
  ) {
    return true;
  }
  return false;
}

function matchMultiWordClause(
  tokens: readonly SqlToken[],
  index: number,
  clauses: readonly (readonly string[])[],
): number {
  for (const words of clauses) {
    if (index + words.length > tokens.length) continue;
    let matched = true;
    for (let k = 0; k < words.length; k += 1) {
      const tok = tokens[index + k];
      if (tok.type !== "keyword" || tok.upper !== words[k]) {
        matched = false;
        break;
      }
    }
    if (matched) return words.length;
  }
  return 0;
}

const NO_SPACE_BEFORE_OPERATORS = new Set(["::", "->", "->>", "#>", "#>>"]);
const NO_SPACE_AFTER_OPERATORS = new Set(["::", "->", "->>", "#>", "#>>"]);

function isBlockParen(tokens: readonly SqlToken[], openIndex: number): boolean {
  // Check if `(` opens a subquery `(SELECT ...)` or `(WITH ...)` or DDL `CREATE TABLE x (...)`
  const next = tokens[openIndex + 1];
  if (
    next &&
    next.type === "keyword" &&
    (next.upper === "SELECT" || next.upper === "WITH")
  ) {
    return true;
  }
  // Check if preceded by `CREATE [TEMP] TABLE <name>` (within last 6 tokens)
  let lookback = openIndex - 1;
  let steps = 0;
  while (lookback >= 0 && steps < 6) {
    const t = tokens[lookback];
    if (t.type === "punctuation" && t.value === ";") break;
    if (t.type === "keyword" && t.upper === "TABLE") {
      return true;
    }
    lookback -= 1;
    steps += 1;
  }
  return false;
}

/**
 * Format tokenized SQL into clean, deterministically indented LF-only SQL text.
 */
export function formatSqlTokens(
  rawTokens: readonly SqlToken[],
  config: FormatSqlConfig,
): string {
  const indentUnit = getIndentUnit(config.indent);
  const { keywordCase, commaPosition, linesBetweenQueries } = config;

  // Filter out whitespace tokens, recording whether each token originally had a newline before it
  const tokens: SqlToken[] = [];
  const hadNewlineBefore: boolean[] = [];
  let sawNewline = false;

  for (const tok of rawTokens) {
    if (tok.type === "whitespace") {
      if (tok.value.includes("\n") || tok.value.includes("\r")) {
        sawNewline = true;
      }
      continue;
    }
    tokens.push(tok);
    hadNewlineBefore.push(sawNewline);
    sawNewline = false;
  }

  if (tokens.length === 0) return "";

  const out: string[] = [];
  let indentLevel = 0;
  let atLineStart = true;
  let prevToken: SqlToken | null = null;
  let inSelectList = false;
  let inSetList = false;
  let inGroupOrOrderList = false;
  let inCaseExpr = 0;

  // Stack tracking whether each open `(` is a block paren (subquery / CREATE TABLE)
  const parenBlockStack: boolean[] = [];
  // Stack tracking clause indentation depth inside each block paren
  const parenBaseIndentStack: number[] = [];
  let clauseBodyIndented = false;

  const currentBaseIndent = (): number =>
    parenBaseIndentStack.length > 0
      ? parenBaseIndentStack[parenBaseIndentStack.length - 1]
      : 0;

  const trimTrailingSpace = (): void => {
    while (out.length > 0 && out[out.length - 1] === " ") {
      out.pop();
    }
  };

  const newline = (level = indentLevel): void => {
    trimTrailingSpace();
    if (out.length > 0 && out[out.length - 1] !== "\n") {
      out.push("\n");
    }
    if (level > 0) {
      out.push(indentUnit.repeat(level));
    }
    atLineStart = true;
  };

  const ensureSpace = (): void => {
    if (atLineStart || out.length === 0) return;
    const last = out[out.length - 1];
    if (!last.endsWith(" ") && !last.endsWith("\n") && !last.endsWith("\t")) {
      out.push(" ");
    }
  };

  const writeText = (text: string): void => {
    out.push(text);
    atLineStart = false;
  };

  const isInsideInlineParen = (): boolean =>
    parenBlockStack.length > 0 && !parenBlockStack[parenBlockStack.length - 1];

  const resetClauseFlags = (): void => {
    inSelectList = false;
    inSetList = false;
    inGroupOrOrderList = false;
    clauseBodyIndented = false;
  };

  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    const upper = tok.upper;

    // 1. Semicolon statement boundary
    if (tok.type === "punctuation" && tok.value === ";") {
      trimTrailingSpace();
      writeText(";");
      resetClauseFlags();
      indentLevel = 0;
      inCaseExpr = 0;
      parenBlockStack.length = 0;
      parenBaseIndentStack.length = 0;
      prevToken = tok;

      if (i + 1 < tokens.length) {
        const nextTok = tokens[i + 1];
        // Keep trailing inline comment on same line as `;` if it was originally on the same line
        if (
          (nextTok.type === "comment_line" ||
            nextTok.type === "comment_block") &&
          !hadNewlineBefore[i + 1]
        ) {
          continue;
        }
        out.push("\n".repeat(linesBetweenQueries + 1));
        atLineStart = true;
      }
      continue;
    }

    // 2. Comments (always preserved verbatim)
    if (tok.type === "comment_line") {
      if (!atLineStart && hadNewlineBefore[i]) {
        newline(indentLevel);
      } else if (!atLineStart) {
        ensureSpace();
      }
      writeText(tok.value);
      if (i + 1 < tokens.length) {
        if (prevToken?.type === "punctuation" && prevToken.value === ";") {
          out.push("\n".repeat(linesBetweenQueries + 1));
          atLineStart = true;
        } else {
          newline(indentLevel);
        }
      }
      prevToken = tok;
      continue;
    }

    if (tok.type === "comment_block") {
      if (!atLineStart && hadNewlineBefore[i]) {
        newline(indentLevel);
      } else if (!atLineStart) {
        ensureSpace();
      }
      writeText(tok.value);
      if (i + 1 < tokens.length && hadNewlineBefore[i + 1]) {
        newline(indentLevel);
      }
      prevToken = tok;
      continue;
    }

    // 3. Multi-word top-level clauses (only when not inside an inline function paren)
    if (!isInsideInlineParen() && tok.type === "keyword") {
      const multiTopLen = matchMultiWordClause(
        tokens,
        i,
        MULTI_WORD_TOP_CLAUSES,
      );
      if (multiTopLen > 0) {
        const base = currentBaseIndent();
        resetClauseFlags();
        indentLevel = base;
        if (!atLineStart) {
          newline(base);
        }
        const phraseParts: string[] = [];
        for (let k = 0; k < multiTopLen; k += 1) {
          phraseParts.push(formatKeywordText(tokens[i + k], keywordCase));
        }
        writeText(phraseParts.join(" "));

        const firstWord = tokens[i].upper;
        const secondWord = multiTopLen > 1 ? tokens[i + 1].upper : "";
        if (
          (firstWord === "GROUP" && secondWord === "BY") ||
          (firstWord === "ORDER" && secondWord === "BY")
        ) {
          inGroupOrOrderList = true;
          indentLevel = base + 1;
          clauseBodyIndented = true;
        } else if (
          firstWord === "UNION" ||
          firstWord === "INTERSECT" ||
          firstWord === "EXCEPT"
        ) {
          newline(base);
        }

        prevToken = tokens[i + multiTopLen - 1];
        i += multiTopLen - 1;
        continue;
      }

      // Multi-word JOIN clauses
      const multiJoinLen = matchMultiWordClause(
        tokens,
        i,
        MULTI_WORD_JOIN_CLAUSES,
      );
      if (multiJoinLen > 0) {
        const base = currentBaseIndent();
        resetClauseFlags();
        indentLevel = base;
        if (!atLineStart) {
          newline(base);
        }
        const phraseParts: string[] = [];
        for (let k = 0; k < multiJoinLen; k += 1) {
          phraseParts.push(formatKeywordText(tokens[i + k], keywordCase));
        }
        writeText(phraseParts.join(" "));
        prevToken = tokens[i + multiJoinLen - 1];
        i += multiJoinLen - 1;
        continue;
      }
    }

    // 4. Single-word top-level clauses
    if (
      !isInsideInlineParen() &&
      tok.type === "keyword" &&
      upper &&
      TOP_LEVEL_SINGLE_KEYWORDS.has(upper)
    ) {
      const base = currentBaseIndent();
      resetClauseFlags();
      indentLevel = base;
      if (!atLineStart) {
        newline(base);
      }
      writeText(formatKeywordText(tok, keywordCase));

      if (upper === "SELECT") {
        inSelectList = true;
        indentLevel = base + 1;
        clauseBodyIndented = true;
        // Keep DISTINCT / ALL on same line as SELECT
        const nextTok = tokens[i + 1];
        if (
          nextTok &&
          nextTok.type === "keyword" &&
          (nextTok.upper === "DISTINCT" || nextTok.upper === "ALL")
        ) {
          ensureSpace();
          writeText(formatKeywordText(nextTok, keywordCase));
          i += 1;
        }
        if (i + 1 < tokens.length && tokens[i + 1].value !== ";") {
          newline(indentLevel);
        }
        prevToken = tokens[i];
        continue;
      } else if (upper === "SET") {
        inSetList = true;
        indentLevel = base + 1;
        clauseBodyIndented = true;
        if (i + 1 < tokens.length && tokens[i + 1].value !== ";") {
          newline(indentLevel);
        }
      } else if (upper === "WHERE" || upper === "HAVING") {
        indentLevel = base + 1;
        clauseBodyIndented = true;
      } else if (
        upper === "UNION" ||
        upper === "INTERSECT" ||
        upper === "EXCEPT" ||
        upper === "MINUS"
      ) {
        newline(base);
      }
      prevToken = tok;
      continue;
    }

    // 5. `ON` clause after JOIN
    if (!isInsideInlineParen() && tok.type === "keyword" && upper === "ON") {
      const base = currentBaseIndent();
      indentLevel = base + 1;
      clauseBodyIndented = true;
      if (!atLineStart) {
        newline(indentLevel);
      }
      writeText(formatKeywordText(tok, keywordCase));
      prevToken = tok;
      continue;
    }

    // 6. `AND` / `OR` line breaks in WHERE / HAVING / ON (not inside BETWEEN a AND b)
    if (
      !isInsideInlineParen() &&
      tok.type === "keyword" &&
      (upper === "AND" || upper === "OR") &&
      clauseBodyIndented &&
      inCaseExpr === 0
    ) {
      // Check if previous 2 tokens contain BETWEEN
      const isBetweenAnd =
        upper === "AND" &&
        ((i >= 2 &&
          tokens[i - 2].type === "keyword" &&
          tokens[i - 2].upper === "BETWEEN") ||
          (i >= 3 &&
            tokens[i - 3].type === "keyword" &&
            tokens[i - 3].upper === "BETWEEN"));
      if (!isBetweenAnd) {
        newline(indentLevel);
        writeText(formatKeywordText(tok, keywordCase));
        prevToken = tok;
        continue;
      }
    }

    // 7. CASE / WHEN / THEN / ELSE / END formatting
    if (tok.type === "keyword" && upper === "CASE") {
      if (!atLineStart && prevToken?.value !== "(") {
        ensureSpace();
      }
      writeText(formatKeywordText(tok, keywordCase));
      inCaseExpr += 1;
      indentLevel += 1;
      prevToken = tok;
      continue;
    }
    if (
      tok.type === "keyword" &&
      (upper === "WHEN" || upper === "ELSE") &&
      inCaseExpr > 0
    ) {
      newline(indentLevel);
      writeText(formatKeywordText(tok, keywordCase));
      prevToken = tok;
      continue;
    }
    if (tok.type === "keyword" && upper === "END" && inCaseExpr > 0) {
      inCaseExpr -= 1;
      indentLevel = Math.max(currentBaseIndent(), indentLevel - 1);
      newline(indentLevel);
      writeText(formatKeywordText(tok, keywordCase));
      prevToken = tok;
      continue;
    }

    // 8. Parentheses
    if (tok.type === "punctuation" && tok.value === "(") {
      const block = isBlockParen(tokens, i);
      const prevIsFnName =
        prevToken !== null &&
        (prevToken.type === "identifier" ||
          (prevToken.type === "keyword" &&
            (prevToken.upper === "CAST" ||
              prevToken.upper === "COALESCE" ||
              prevToken.upper === "NULLIF" ||
              prevToken.upper === "EXTRACT" ||
              prevToken.upper === "COUNT" ||
              prevToken.upper === "SUM" ||
              prevToken.upper === "AVG" ||
              prevToken.upper === "MIN" ||
              prevToken.upper === "MAX" ||
              prevToken.upper === "VARCHAR" ||
              prevToken.upper === "NVARCHAR" ||
              prevToken.upper === "CHAR" ||
              prevToken.upper === "DECIMAL" ||
              prevToken.upper === "NUMERIC" ||
              prevToken.upper === "NUMBER" ||
              prevToken.upper === "VARCHAR2")));

      if (!atLineStart && !prevIsFnName && prevToken?.value !== "(") {
        ensureSpace();
      }
      writeText("(");
      parenBlockStack.push(block);
      if (block) {
        const nextBase = indentLevel + 1;
        parenBaseIndentStack.push(nextBase);
        indentLevel = nextBase;
        newline(indentLevel);
      }
      prevToken = tok;
      continue;
    }

    if (tok.type === "punctuation" && tok.value === ")") {
      const wasBlock = parenBlockStack.pop() ?? false;
      if (wasBlock) {
        const poppedBase = parenBaseIndentStack.pop() ?? 1;
        indentLevel = Math.max(0, poppedBase - 1);
        newline(indentLevel);
      } else {
        trimTrailingSpace();
      }
      writeText(")");
      prevToken = tok;
      continue;
    }

    // 9. Comma formatting (after vs before)
    if (tok.type === "punctuation" && tok.value === ",") {
      const breakOnComma =
        !isInsideInlineParen() &&
        (inSelectList ||
          inSetList ||
          inGroupOrOrderList ||
          (parenBlockStack.length > 0 &&
            parenBlockStack[parenBlockStack.length - 1] &&
            inCaseExpr === 0));

      if (breakOnComma) {
        if (commaPosition === "before") {
          newline(indentLevel);
          writeText(", ");
        } else {
          trimTrailingSpace();
          writeText(",");
          newline(indentLevel);
        }
      } else {
        trimTrailingSpace();
        writeText(", ");
      }
      prevToken = tok;
      continue;
    }

    // 10. Dot `.` (no surrounding spaces: `schema.table.col`)
    if (tok.type === "punctuation" && tok.value === ".") {
      trimTrailingSpace();
      writeText(".");
      prevToken = tok;
      continue;
    }

    // 11. Bracket indexing `[` / `]` in PG etc.
    if (
      tok.type === "punctuation" &&
      (tok.value === "[" || tok.value === "]")
    ) {
      trimTrailingSpace();
      writeText(tok.value);
      prevToken = tok;
      continue;
    }

    // 12. Operators
    if (tok.type === "operator") {
      const tightBefore = NO_SPACE_BEFORE_OPERATORS.has(tok.value);
      const tightAfter = NO_SPACE_AFTER_OPERATORS.has(tok.value);
      if (tightBefore) {
        trimTrailingSpace();
      } else if (
        !atLineStart &&
        prevToken?.value !== "(" &&
        prevToken?.value !== "[" &&
        !(
          (tok.value === "-" || tok.value === "+") &&
          prevToken !== null &&
          (prevToken.type === "operator" ||
            prevToken.value === "(" ||
            prevToken.value === "," ||
            (prevToken.type === "keyword" &&
              (prevToken.upper === "RETURN" ||
                prevToken.upper === "THEN" ||
                prevToken.upper === "ELSE")))
        )
      ) {
        ensureSpace();
      }
      writeText(tok.value);
      if (!tightAfter && tok.value !== "-" && tok.value !== "+") {
        // Space after operator will be added naturally before next token
      }
      prevToken = tok;
      continue;
    }

    // 13. Regular tokens: keyword, identifier, quoted_identifier, string, number, placeholder
    const needsSpace =
      !atLineStart &&
      prevToken !== null &&
      prevToken.value !== "(" &&
      prevToken.value !== "[" &&
      prevToken.value !== "." &&
      !(
        prevToken.type === "operator" &&
        NO_SPACE_AFTER_OPERATORS.has(prevToken.value)
      ) &&
      !(
        prevToken.type === "operator" &&
        (prevToken.value === "-" || prevToken.value === "+") &&
        (tok.type === "number" || tok.type === "identifier") &&
        i >= 2 &&
        (tokens[i - 2].type === "operator" ||
          tokens[i - 2].value === "(" ||
          tokens[i - 2].value === "," ||
          tokens[i - 2].type === "keyword")
      );

    if (needsSpace) {
      ensureSpace();
    }

    writeText(
      tok.type === "keyword" ? formatKeywordText(tok, keywordCase) : tok.value,
    );
    prevToken = tok;
  }

  // Trim trailing spaces on final line, normalize to single LF-only string without trailing blank lines
  return out
    .join("")
    .split("\n")
    .map((lineText) => lineText.replace(/[ \t]+$/g, ""))
    .join("\n")
    .trim();
}

/**
 * Safely minify SQL tokens without merging adjacent tokens or swallowing statements
 * after single-line comments (`--` or MySQL `#`).
 */
export function minifySqlTokens(
  rawTokens: readonly SqlToken[],
  config: MinifySqlConfig,
): string {
  const { stripCommentsOnMinify } = config;
  const parts: string[] = [];
  let prevEmitted: SqlToken | null = null;
  let endedWithNewline = false;

  const needsSpaceBetween = (a: SqlToken, b: SqlToken): boolean => {
    if (endedWithNewline) return false;
    // Never glue two word-like tokens (`SELECT` + `a`, `FROM` + `b`, `1` + `AS`)
    if (isWordLikeToken(a) && isWordLikeToken(b)) return true;
    // Word + quoted_identifier / string / placeholder or reverse
    if (
      (isWordLikeToken(a) &&
        (b.type === "quoted_identifier" ||
          b.type === "string" ||
          b.type === "placeholder")) ||
      ((a.type === "quoted_identifier" ||
        a.type === "string" ||
        a.type === "placeholder") &&
        isWordLikeToken(b))
    ) {
      return true;
    }
    // Two placeholders or string + string or quoted_id + quoted_id
    if (
      (a.type === "string" && b.type === "string") ||
      (a.type === "quoted_identifier" && b.type === "quoted_identifier") ||
      (a.type === "placeholder" && b.type === "placeholder")
    ) {
      return true;
    }
    // `)` followed by word-like token (`SELECT (1) AS x` -> `SELECT (1) AS x`)
    if (
      a.type === "punctuation" &&
      a.value === ")" &&
      (isWordLikeToken(b) ||
        b.type === "quoted_identifier" ||
        b.type === "string")
    ) {
      return true;
    }
    // Keyword followed by `(` when it's a clause/operator keyword (e.g. `IN (1,2)`, `EXISTS (...)`, `VALUES (...)`)
    if (a.type === "keyword" && b.type === "punctuation" && b.value === "(") {
      return true;
    }
    // Block comment adjacent to word/operator
    if (a.type === "comment_block" || b.type === "comment_block") {
      return true;
    }
    // Line comment preceded by non-newline token
    if (b.type === "comment_line") {
      return true;
    }
    // Prevent accidental comment or compound operator formation: `-` + `-` -> `--`, `/` + `*` -> `/*`, `<` + `>` -> `<>`
    if (a.type === "operator" && b.type === "operator") {
      return true;
    }
    // Prevent keyword/identifier glued to `-` or `/` or `+` when ambiguous? Operators are fine without spaces except word+operator where operator is symbolic; keep compact!
    return false;
  };

  for (let i = 0; i < rawTokens.length; i += 1) {
    const tok = rawTokens[i];
    if (tok.type === "whitespace") continue;
    if (
      stripCommentsOnMinify &&
      (tok.type === "comment_line" || tok.type === "comment_block")
    ) {
      continue;
    }

    if (prevEmitted && needsSpaceBetween(prevEmitted, tok)) {
      parts.push(" ");
    }

    parts.push(tok.value);
    endedWithNewline = false;

    // CRITICAL: Single-line comment MUST be followed by `\n` if any non-ws token remains
    if (tok.type === "comment_line") {
      // Check if there is any subsequent emitted token
      let hasMore = false;
      for (let j = i + 1; j < rawTokens.length; j += 1) {
        const next = rawTokens[j];
        if (next.type === "whitespace") continue;
        if (
          stripCommentsOnMinify &&
          (next.type === "comment_line" || next.type === "comment_block")
        ) {
          continue;
        }
        hasMore = true;
        break;
      }
      if (hasMore) {
        parts.push("\n");
        endedWithNewline = true;
      }
    }

    prevEmitted = tok;
  }

  return parts.join("").trim();
}
