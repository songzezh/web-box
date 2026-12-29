/**
 * @file Pure TypeScript CSS3 / CSS Nesting tokenizer, structural validator,
 * formatter, conservative safe minifier, and React token highlighter.
 *
 * Pure local browser memory execution:
 * - Never parses via browser CSSStyleSheet or DOM.
 * - Preserves strings, url(...), custom properties (--var), /*! license comments,
 *   and whitespace around +/- inside calc()/min()/max()/clamp().
 * - Never logs input/output or performs network/storage I/O.
 */
import { utf16OffsetToPosition } from "../jsonTool/position.ts";
import {
  CODE_CANDIDATE_WHITELIST,
  CODE_TOOL_LIMITS,
  findUnpairedSurrogateOffset,
  indentUnitString,
  type CodeCommentMinifyMode,
  type CodeError,
  type CodeHighlightSegment,
  type CodeIndent,
  type CodeOperation,
  type CodeProcessResult,
  type CodeToolLimits,
  type CodeWarning,
} from "./types.ts";

type CssTokenKind =
  | "comment"
  | "string"
  | "url"
  | "at-keyword"
  | "ident"
  | "number"
  | "hash"
  | "brace-open"
  | "brace-close"
  | "paren-open"
  | "paren-close"
  | "bracket-open"
  | "bracket-close"
  | "colon"
  | "semicolon"
  | "comma"
  | "combinator"
  | "operator"
  | "delim"
  | "whitespace";

interface CssToken {
  kind: CssTokenKind;
  value: string;
  offset: number;
  isLicenseComment?: boolean;
}

interface CssLexSuccess {
  ok: true;
  tokens: CssToken[];
  commentCount: number;
  ruleCount: number;
  maxDepth: number;
}

interface CssLexFailure {
  ok: false;
  error: CodeError;
}

type CssLexResult = CssLexSuccess | CssLexFailure;

function isWhitespace(ch: string): boolean {
  return ch === " " || ch === "\t" || ch === "\n" || ch === "\r" || ch === "\f";
}

function isIdentStart(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return (
    (code >= 0x41 && code <= 0x5a) ||
    (code >= 0x61 && code <= 0x7a) ||
    ch === "_" ||
    ch === "-" ||
    code >= 0x80
  );
}

function isIdentChar(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return isIdentStart(ch) || (code >= 0x30 && code <= 0x39);
}

function isDigit(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return code >= 0x30 && code <= 0x39;
}

function isMathFuncName(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower === "calc" ||
    lower === "min" ||
    lower === "max" ||
    lower === "clamp" ||
    lower === "-webkit-calc" ||
    lower === "-moz-calc"
  );
}

function lexCss(
  source: string,
  startOffset: number,
  limits: CodeToolLimits,
): CssLexResult {
  const tokens: CssToken[] = [];
  const stack: Array<{ ch: string; offset: number }> = [];
  let i = startOffset;
  const len = source.length;
  let commentCount = 0;
  let ruleCount = 0;
  let maxDepth = 0;

  const pushToken = (tok: CssToken): CssLexFailure | null => {
    tokens.push(tok);
    if (tokens.length > limits.maxTokens) {
      return {
        ok: false,
        error: {
          code: "MAX_TOKENS_EXCEEDED",
          category: "limit",
          position: utf16OffsetToPosition(source, tok.offset),
          maxTokens: limits.maxTokens,
        },
      };
    }
    return null;
  };

  while (i < len) {
    const ch = source[i];

    // Whitespace
    if (isWhitespace(ch)) {
      const start = i;
      while (i < len && isWhitespace(source[i])) i += 1;
      const err = pushToken({
        kind: "whitespace",
        value: source.slice(start, i),
        offset: start,
      });
      if (err) return err;
      continue;
    }

    // Block comment /* ... */
    if (ch === "/" && i + 1 < len && source[i + 1] === "*") {
      const start = i;
      i += 2;
      let closed = false;
      while (i < len) {
        if (source[i] === "*" && i + 1 < len && source[i + 1] === "/") {
          i += 2;
          closed = true;
          break;
        }
        i += 1;
      }
      if (!closed) {
        return {
          ok: false,
          error: {
            code: "UNTERMINATED_COMMENT",
            category: "syntax",
            position: utf16OffsetToPosition(source, start),
          },
        };
      }
      const raw = source.slice(start, i);
      commentCount += 1;
      const isLicense =
        raw.startsWith("/*!") || /@(?:license|preserve)\b/i.test(raw);
      const err = pushToken({
        kind: "comment",
        value: raw,
        offset: start,
        isLicenseComment: isLicense,
      });
      if (err) return err;
      continue;
    }

    // String "..." or '...'
    if (ch === '"' || ch === "'") {
      const quote = ch;
      const start = i;
      i += 1;
      let closed = false;
      while (i < len) {
        const c = source[i];
        if (c === "\\") {
          i += 2;
          continue;
        }
        if (c === "\n" || c === "\r") {
          break;
        }
        if (c === quote) {
          i += 1;
          closed = true;
          break;
        }
        i += 1;
      }
      if (!closed) {
        return {
          ok: false,
          error: {
            code: "UNTERMINATED_STRING",
            category: "syntax",
            position: utf16OffsetToPosition(source, start),
          },
        };
      }
      const err = pushToken({
        kind: "string",
        value: source.slice(start, i),
        offset: start,
      });
      if (err) return err;
      continue;
    }

    // At-keyword @media, @keyframes, etc.
    if (ch === "@" && i + 1 < len && isIdentStart(source[i + 1])) {
      const start = i;
      i += 1;
      while (i < len && isIdentChar(source[i])) i += 1;
      const err = pushToken({
        kind: "at-keyword",
        value: source.slice(start, i),
        offset: start,
      });
      if (err) return err;
      continue;
    }

    // Hash (#fff, #main-header)
    if (ch === "#" && i + 1 < len && isIdentChar(source[i + 1])) {
      const start = i;
      i += 1;
      while (i < len && isIdentChar(source[i])) i += 1;
      const err = pushToken({
        kind: "hash",
        value: source.slice(start, i),
        offset: start,
      });
      if (err) return err;
      continue;
    }

    // Numbers (including .5, 12px, 100%, -1.5rem when followed by digit)
    if (isDigit(ch) || (ch === "." && i + 1 < len && isDigit(source[i + 1]))) {
      const start = i;
      while (i < len && isDigit(source[i])) i += 1;
      if (
        i < len &&
        source[i] === "." &&
        i + 1 < len &&
        isDigit(source[i + 1])
      ) {
        i += 1;
        while (i < len && isDigit(source[i])) i += 1;
      }
      if (i < len && (source[i] === "e" || source[i] === "E")) {
        const expStart = i;
        i += 1;
        if (i < len && (source[i] === "+" || source[i] === "-")) i += 1;
        if (i < len && isDigit(source[i])) {
          while (i < len && isDigit(source[i])) i += 1;
        } else {
          i = expStart;
        }
      }
      // Unit or %
      if (i < len && source[i] === "%") {
        i += 1;
      } else if (i < len && isIdentStart(source[i])) {
        while (i < len && isIdentChar(source[i])) i += 1;
      }
      const err = pushToken({
        kind: "number",
        value: source.slice(start, i),
        offset: start,
      });
      if (err) return err;
      continue;
    }

    // Identifier or url(...)
    if (isIdentStart(ch) || ch === "\\") {
      const start = i;
      while (i < len) {
        if (source[i] === "\\" && i + 1 < len) {
          i += 2;
        } else if (isIdentChar(source[i])) {
          i += 1;
        } else {
          break;
        }
      }
      const ident = source.slice(start, i);

      // Special handling for url(...)
      if (ident.toLowerCase() === "url" && i < len && source[i] === "(") {
        let j = i + 1;
        while (j < len && isWhitespace(source[j])) j += 1;
        if (j < len && source[j] !== '"' && source[j] !== "'") {
          // Unquoted url(...)
          let closed = false;
          while (j < len) {
            if (source[j] === "\\" && j + 1 < len) {
              j += 2;
              continue;
            }
            if (source[j] === ")") {
              j += 1;
              closed = true;
              break;
            }
            if (source[j] === "\n" || source[j] === "\r") {
              break;
            }
            j += 1;
          }
          if (!closed) {
            return {
              ok: false,
              error: {
                code: "UNCLOSED_DELIMITER",
                category: "syntax",
                position: utf16OffsetToPosition(source, i),
                delimiter: "(",
              },
            };
          }
          i = j;
          const err = pushToken({
            kind: "url",
            value: source.slice(start, i),
            offset: start,
          });
          if (err) return err;
          continue;
        }
      }

      const err = pushToken({
        kind: "ident",
        value: ident,
        offset: start,
      });
      if (err) return err;
      continue;
    }

    // Delimiters with balance checking
    if (ch === "{" || ch === "(" || ch === "[") {
      stack.push({ ch, offset: i });
      if (stack.length > maxDepth) maxDepth = stack.length;
      if (stack.length > limits.maxDepth) {
        return {
          ok: false,
          error: {
            code: "MAX_DEPTH_EXCEEDED",
            category: "limit",
            position: utf16OffsetToPosition(source, i),
            maxDepth: limits.maxDepth,
          },
        };
      }
      if (ch === "{") ruleCount += 1;
      const kind: CssTokenKind =
        ch === "{" ? "brace-open" : ch === "(" ? "paren-open" : "bracket-open";
      const err = pushToken({ kind, value: ch, offset: i });
      if (err) return err;
      i += 1;
      continue;
    }

    if (ch === "}" || ch === ")" || ch === "]") {
      const expected = ch === "}" ? "{" : ch === ")" ? "(" : "[";
      const top = stack.pop();
      if (!top || top.ch !== expected) {
        return {
          ok: false,
          error: {
            code: "UNMATCHED_CLOSING_DELIMITER",
            category: "syntax",
            position: utf16OffsetToPosition(source, i),
            delimiter: ch,
          },
        };
      }
      const kind: CssTokenKind =
        ch === "}"
          ? "brace-close"
          : ch === ")"
            ? "paren-close"
            : "bracket-close";
      const err = pushToken({ kind, value: ch, offset: i });
      if (err) return err;
      i += 1;
      continue;
    }

    if (ch === ":") {
      const err = pushToken({ kind: "colon", value: ":", offset: i });
      if (err) return err;
      i += 1;
      continue;
    }
    if (ch === ";") {
      const err = pushToken({ kind: "semicolon", value: ";", offset: i });
      if (err) return err;
      i += 1;
      continue;
    }
    if (ch === ",") {
      const err = pushToken({ kind: "comma", value: ",", offset: i });
      if (err) return err;
      i += 1;
      continue;
    }
    if (ch === ">" || ch === "~") {
      const err = pushToken({ kind: "combinator", value: ch, offset: i });
      if (err) return err;
      i += 1;
      continue;
    }
    if (ch === "+" || ch === "*" || ch === "/") {
      const err = pushToken({ kind: "operator", value: ch, offset: i });
      if (err) return err;
      i += 1;
      continue;
    }

    const err = pushToken({ kind: "delim", value: ch, offset: i });
    if (err) return err;
    i += 1;
  }

  if (stack.length > 0) {
    const unclosed = stack[stack.length - 1];
    return {
      ok: false,
      error: {
        code: "UNCLOSED_DELIMITER",
        category: "syntax",
        position: utf16OffsetToPosition(source, unclosed.offset),
        delimiter: unclosed.ch,
      },
    };
  }

  return {
    ok: true,
    tokens,
    commentCount,
    ruleCount,
    maxDepth,
  };
}

function nextNonWs(tokens: CssToken[], from: number): CssToken | undefined {
  for (let k = from; k < tokens.length; k += 1) {
    if (tokens[k].kind !== "whitespace") return tokens[k];
  }
  return undefined;
}

function prevNonWs(tokens: CssToken[], from: number): CssToken | undefined {
  for (let k = from; k >= 0; k -= 1) {
    if (tokens[k].kind !== "whitespace") return tokens[k];
  }
  return undefined;
}

/**
 * Determine whether the current colon inside a block is a pseudo-selector
 * (e.g. `&:hover {`, `a:not(.x) {`, `::before`) vs a property declaration
 * (`color: red;`).
 */
function isSelectorContextAhead(tokens: CssToken[], idx: number): boolean {
  let parenDepth = 0;
  let bracketDepth = 0;
  for (let k = idx + 1; k < tokens.length; k += 1) {
    const t = tokens[k];
    if (t.kind === "paren-open") parenDepth += 1;
    else if (t.kind === "paren-close") parenDepth = Math.max(0, parenDepth - 1);
    else if (t.kind === "bracket-open") bracketDepth += 1;
    else if (t.kind === "bracket-close")
      bracketDepth = Math.max(0, bracketDepth - 1);
    else if (parenDepth === 0 && bracketDepth === 0) {
      if (t.kind === "brace-open") return true;
      if (t.kind === "semicolon" || t.kind === "brace-close") return false;
    }
  }
  return false;
}

function formatCssTokens(tokens: CssToken[], indent: CodeIndent): string {
  const unit = indentUnitString(indent);
  const out: string[] = [];
  let depth = 0;
  let parenDepth = 0;
  let bracketDepth = 0;
  let atLineStart = true;

  const pushIndent = () => {
    if (atLineStart && depth > 0) {
      out.push(unit.repeat(depth));
    }
    atLineStart = false;
  };

  const trimTrailingSpaces = () => {
    while (
      out.length > 0 &&
      (out[out.length - 1] === " " || out[out.length - 1] === "\t")
    ) {
      out.pop();
    }
  };

  const pushNewline = (blankLine = false) => {
    trimTrailingSpaces();
    if (out.length === 0) return;
    if (out[out.length - 1] !== "\n") {
      out.push("\n");
    }
    if (blankLine && out.length >= 2 && out[out.length - 2] !== "\n") {
      out.push("\n");
    }
    atLineStart = true;
  };

  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    const prev = prevNonWs(tokens, i - 1);
    const next = nextNonWs(tokens, i + 1);

    if (tok.kind === "whitespace") {
      if (atLineStart) continue;
      if (
        next &&
        (next.kind === "brace-open" ||
          next.kind === "brace-close" ||
          next.kind === "semicolon" ||
          next.kind === "comma" ||
          next.kind === "paren-close" ||
          next.kind === "bracket-close")
      ) {
        continue;
      }
      if (
        prev &&
        (prev.kind === "paren-open" ||
          prev.kind === "bracket-open" ||
          prev.kind === "brace-open" ||
          prev.kind === "brace-close" ||
          prev.kind === "semicolon")
      ) {
        continue;
      }
      if (
        out.length > 0 &&
        out[out.length - 1] !== " " &&
        out[out.length - 1] !== "\n"
      ) {
        out.push(" ");
      }
      continue;
    }

    if (tok.kind === "comment") {
      if (
        !atLineStart &&
        prev &&
        prev.kind !== "semicolon" &&
        prev.kind !== "brace-open" &&
        prev.kind !== "brace-close"
      ) {
        if (out[out.length - 1] !== " ") out.push(" ");
        out.push(tok.value);
      } else {
        pushIndent();
        out.push(tok.value);
        if (next && next.kind !== "brace-close") {
          pushNewline();
        }
      }
      continue;
    }

    if (tok.kind === "brace-open") {
      trimTrailingSpaces();
      if (!atLineStart) {
        out.push(" ");
      } else {
        pushIndent();
      }
      out.push("{");
      depth += 1;
      if (next && next.kind === "brace-close") {
        // Empty block {}
        atLineStart = false;
      } else {
        pushNewline();
      }
      continue;
    }

    if (tok.kind === "brace-close") {
      depth = Math.max(0, depth - 1);
      if (prev && prev.kind === "brace-open") {
        out.push("}");
      } else {
        pushNewline();
        pushIndent();
        out.push("}");
      }
      if (next) {
        if (next.kind === "brace-close") {
          pushNewline();
        } else {
          pushNewline(depth === 0);
        }
      }
      continue;
    }

    if (tok.kind === "semicolon") {
      trimTrailingSpaces();
      out.push(";");
      if (next) {
        if (
          next.kind === "comment" &&
          tokens[i + 1]?.kind === "whitespace" &&
          !tokens[i + 1].value.includes("\n")
        ) {
          // Keep inline trailing comment on same line
          out.push(" ");
          atLineStart = false;
        } else {
          pushNewline(
            depth === 0 &&
              prev?.kind !== "brace-close" &&
              next.kind !== "at-keyword",
          );
        }
      }
      continue;
    }

    if (tok.kind === "comma") {
      trimTrailingSpaces();
      out.push(",");
      if (
        parenDepth === 0 &&
        bracketDepth === 0 &&
        isSelectorContextAhead(tokens, i)
      ) {
        pushNewline();
      } else {
        out.push(" ");
      }
      continue;
    }

    if (tok.kind === "colon") {
      pushIndent();
      if (
        prev?.kind === "colon" ||
        next?.kind === "colon" ||
        parenDepth > 0 ||
        bracketDepth > 0 ||
        isSelectorContextAhead(tokens, i)
      ) {
        out.push(":");
      } else {
        trimTrailingSpaces();
        out.push(":");
        out.push(" ");
      }
      continue;
    }

    if (tok.kind === "paren-open") {
      pushIndent();
      parenDepth += 1;
      out.push("(");
      continue;
    }

    if (tok.kind === "paren-close") {
      trimTrailingSpaces();
      parenDepth = Math.max(0, parenDepth - 1);
      out.push(")");
      continue;
    }

    if (tok.kind === "bracket-open") {
      pushIndent();
      bracketDepth += 1;
      out.push("[");
      continue;
    }

    if (tok.kind === "bracket-close") {
      trimTrailingSpaces();
      bracketDepth = Math.max(0, bracketDepth - 1);
      out.push("]");
      continue;
    }

    if (tok.kind === "combinator") {
      trimTrailingSpaces();
      if (!atLineStart) out.push(" ");
      else pushIndent();
      out.push(tok.value);
      out.push(" ");
      continue;
    }

    if (tok.kind === "operator" && (tok.value === "+" || tok.value === "/")) {
      if (parenDepth > 0 || isSelectorContextAhead(tokens, i)) {
        trimTrailingSpaces();
        if (!atLineStart) out.push(" ");
        else pushIndent();
        out.push(tok.value);
        out.push(" ");
        continue;
      }
    }

    pushIndent();
    out.push(tok.value);
  }

  trimTrailingSpaces();
  while (out.length > 0 && out[out.length - 1] === "\n") {
    out.pop();
  }
  return out.join("");
}

function minifyCssTokens(
  tokens: CssToken[],
  minifyComments: CodeCommentMinifyMode,
): { output: string; warnings: CodeWarning[] } {
  const filtered = tokens.filter((t) => {
    if (t.kind === "comment") {
      if (minifyComments === "keep") return true;
      return Boolean(t.isLicenseComment);
    }
    return true;
  });

  const out: string[] = [];
  const mathParenStack: boolean[] = [];
  let inMathFuncCount = 0;
  let calcSpacesPreserved = 0;

  for (let i = 0; i < filtered.length; i += 1) {
    const tok = filtered[i];

    if (tok.kind === "whitespace") {
      const prev = prevNonWs(filtered, i - 1);
      const next = nextNonWs(filtered, i + 1);
      if (!prev || !next) continue;

      // Inside calc()/min()/max()/clamp(), ALWAYS preserve space around + and -
      if (inMathFuncCount > 0) {
        if (
          prev.value === "+" ||
          prev.value === "-" ||
          next.value === "+" ||
          next.value === "-"
        ) {
          if (out[out.length - 1] !== " ") {
            out.push(" ");
            calcSpacesPreserved += 1;
          }
          continue;
        }
      }

      // Drop whitespace adjacent to punctuation/combinators
      const noSpaceBeforeNext =
        next.kind === "brace-open" ||
        next.kind === "brace-close" ||
        next.kind === "semicolon" ||
        next.kind === "comma" ||
        next.kind === "paren-close" ||
        next.kind === "bracket-close" ||
        next.kind === "combinator" ||
        (next.kind === "colon" && !isSelectorContextAhead(filtered, i + 1));

      const noSpaceAfterPrev =
        prev.kind === "brace-open" ||
        prev.kind === "brace-close" ||
        prev.kind === "semicolon" ||
        prev.kind === "comma" ||
        prev.kind === "paren-open" ||
        prev.kind === "bracket-open" ||
        prev.kind === "combinator" ||
        (prev.kind === "colon" && !isSelectorContextAhead(filtered, i - 1));

      if (noSpaceBeforeNext || noSpaceAfterPrev) {
        continue;
      }

      if (out.length > 0 && out[out.length - 1] !== " ") {
        out.push(" ");
      }
      continue;
    }

    if (tok.kind === "paren-open") {
      const prev = filtered[i - 1];
      const isMath = prev?.kind === "ident" && isMathFuncName(prev.value);
      mathParenStack.push(isMath);
      if (isMath) inMathFuncCount += 1;
      out.push("(");
      continue;
    }

    if (tok.kind === "paren-close") {
      const wasMath = mathParenStack.pop();
      if (wasMath) inMathFuncCount = Math.max(0, inMathFuncCount - 1);
      out.push(")");
      continue;
    }

    // Drop redundant trailing semicolon immediately before "}"
    if (tok.kind === "semicolon") {
      const next = nextNonWs(filtered, i + 1);
      if (next && next.kind === "brace-close") {
        continue;
      }
      out.push(";");
      continue;
    }

    out.push(tok.value);
  }

  const warnings: CodeWarning[] = [];
  if (calcSpacesPreserved > 0) {
    warnings.push({
      code: "CSS_CALC_SPACES_PRESERVED",
      count: calcSpacesPreserved,
    });
  }

  return { output: out.join("").trim(), warnings };
}

export function tokenizeCssForHighlight(text: string): CodeHighlightSegment[] {
  const segments: CodeHighlightSegment[] = [];
  let i = 0;
  const len = text.length;

  const push = (kind: CodeHighlightSegment["kind"], slice: string) => {
    if (!slice) return;
    const last = segments[segments.length - 1];
    if (last && last.kind === kind) {
      last.text += slice;
    } else {
      segments.push({ kind, text: slice });
    }
  };

  while (i < len) {
    const ch = text[i];

    if (ch === "/" && i + 1 < len && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      const stop = end === -1 ? len : end + 2;
      push("comment", text.slice(i, stop));
      i = stop;
      continue;
    }

    if (ch === '"' || ch === "'") {
      const quote = ch;
      const start = i;
      i += 1;
      while (i < len) {
        if (text[i] === "\\") {
          i += 2;
          continue;
        }
        if (text[i] === quote) {
          i += 1;
          break;
        }
        i += 1;
      }
      push("string", text.slice(start, i));
      continue;
    }

    if (ch === "@" && i + 1 < len && isIdentStart(text[i + 1])) {
      const start = i;
      i += 1;
      while (i < len && isIdentChar(text[i])) i += 1;
      push("keyword", text.slice(start, i));
      continue;
    }

    if (ch === "#" && i + 1 < len && isIdentChar(text[i + 1])) {
      const start = i;
      i += 1;
      while (i < len && isIdentChar(text[i])) i += 1;
      push("number", text.slice(start, i));
      continue;
    }

    if (isDigit(ch)) {
      const start = i;
      while (i < len && (isDigit(text[i]) || text[i] === ".")) i += 1;
      if (i < len && text[i] === "%") i += 1;
      else if (i < len && isIdentStart(text[i])) {
        while (i < len && isIdentChar(text[i])) i += 1;
      }
      push("number", text.slice(start, i));
      continue;
    }

    if (isIdentStart(ch)) {
      const start = i;
      while (i < len && isIdentChar(text[i])) i += 1;
      const word = text.slice(start, i);
      // Peek ahead for ":" (property name) or "(" (function)
      let j = i;
      while (j < len && (text[j] === " " || text[j] === "\t")) j += 1;
      if (j < len && text[j] === ":" && text[j + 1] !== ":") {
        push("property", word);
      } else if (word.startsWith("--")) {
        push("attr-name", word);
      } else {
        push("selector", word);
      }
      continue;
    }

    if ("{}()[];:,>+~".includes(ch)) {
      push("punctuation", ch);
      i += 1;
      continue;
    }

    push("plain", ch);
    i += 1;
  }

  return segments;
}

function nowMs(): number {
  if (
    typeof performance !== "undefined" &&
    typeof performance.now === "function"
  ) {
    return performance.now();
  }
  return Date.now();
}

export function processCss(
  source: string,
  operation: CodeOperation,
  indent: CodeIndent = CODE_CANDIDATE_WHITELIST.defaultIndent,
  minifyComments: CodeCommentMinifyMode = CODE_CANDIDATE_WHITELIST.defaultMinifyComments,
  limits: CodeToolLimits = CODE_TOOL_LIMITS,
): CodeProcessResult {
  const startedAt = nowMs();

  if (source.length === 0) {
    return {
      ok: false,
      language: "css",
      operation,
      bomIgnored: false,
      inputBytes: 0,
      error: {
        code: "EMPTY_INPUT",
        category: "empty",
        position: { line: 1, column: 1 },
      },
    };
  }

  const encoder = new TextEncoder();
  const inputBytes = encoder.encode(source).byteLength;
  if (inputBytes > limits.maxInputBytes) {
    return {
      ok: false,
      language: "css",
      operation,
      bomIgnored: false,
      inputBytes,
      error: {
        code: "INPUT_TOO_LARGE",
        category: "limit",
        actualBytes: inputBytes,
        maxBytes: limits.maxInputBytes,
      },
    };
  }

  const surrogateOffset = findUnpairedSurrogateOffset(source);
  if (surrogateOffset !== -1) {
    return {
      ok: false,
      language: "css",
      operation,
      bomIgnored: false,
      inputBytes,
      error: {
        code: "INVALID_RAW_SURROGATE",
        category: "syntax",
        position: utf16OffsetToPosition(source, surrogateOffset),
      },
    };
  }

  const bomIgnored = source.charCodeAt(0) === 0xfeff;
  const startOffset = bomIgnored ? 1 : 0;

  if (source.slice(startOffset).trim().length === 0) {
    return {
      ok: false,
      language: "css",
      operation,
      bomIgnored,
      inputBytes,
      error: {
        code: "EMPTY_INPUT",
        category: "empty",
        position: utf16OffsetToPosition(source, source.length),
      },
    };
  }

  const lexed = lexCss(source, startOffset, limits);
  if (!lexed.ok) {
    return {
      ok: false,
      language: "css",
      operation,
      bomIgnored,
      inputBytes,
      error: lexed.error,
    };
  }

  const baseStats = {
    language: "css" as const,
    unitCount: lexed.ruleCount,
    tokenOrNodeCount: lexed.tokens.length,
    commentCount: lexed.commentCount,
    maxDepth: lexed.maxDepth,
    durationMs: Math.max(0, Number((nowMs() - startedAt).toFixed(2))),
  };

  if (operation === "validate") {
    return {
      ok: true,
      language: "css",
      operation,
      bomIgnored,
      inputBytes,
      warnings: [],
      stats: baseStats,
    };
  }

  if (operation === "format") {
    const output = formatCssTokens(lexed.tokens, indent);
    return {
      ok: true,
      language: "css",
      operation,
      bomIgnored,
      inputBytes,
      outputBytes: encoder.encode(output).byteLength,
      output,
      warnings: [],
      stats: {
        ...baseStats,
        durationMs: Math.max(0, Number((nowMs() - startedAt).toFixed(2))),
      },
    };
  }

  const { output, warnings } = minifyCssTokens(lexed.tokens, minifyComments);
  return {
    ok: true,
    language: "css",
    operation,
    bomIgnored,
    inputBytes,
    outputBytes: encoder.encode(output).byteLength,
    output,
    warnings,
    stats: {
      ...baseStats,
      durationMs: Math.max(0, Number((nowMs() - startedAt).toFixed(2))),
    },
  };
}
