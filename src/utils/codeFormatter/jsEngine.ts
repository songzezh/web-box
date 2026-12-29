/**
 * @file Pure TypeScript ECMAScript lexical scanner, structural validator,
 * formatter, conservative ASI-safe minifier, and React token highlighter.
 *
 * Pure local browser memory execution:
 * - NEVER executes user JavaScript (no eval, no new Function, no script injection).
 * - Preserves strings, template literals (including nested ${...}), regex literals
 *   (disambiguated from division), and license comments (/*! / @license / @preserve).
 * - Conservative minification never mangles identifiers or drops dead code,
 *   guards against operator merging (+ + -> ++, - - -> --) and ASI hazards, and
 *   emits explicit warnings when conservative safeguards apply.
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

type JsTokenKind =
  | "keyword"
  | "ident"
  | "number"
  | "string"
  | "template"
  | "regex"
  | "comment-line"
  | "comment-block"
  | "operator"
  | "punctuation"
  | "newline"
  | "whitespace";

interface JsToken {
  kind: JsTokenKind;
  value: string;
  offset: number;
  isLicenseComment?: boolean;
}

interface JsLexSuccess {
  ok: true;
  tokens: JsToken[];
  commentCount: number;
  statementCount: number;
  maxDepth: number;
}

interface JsLexFailure {
  ok: false;
  error: CodeError;
}

type JsLexResult = JsLexSuccess | JsLexFailure;

const JS_KEYWORDS = new Set([
  "as",
  "async",
  "await",
  "break",
  "case",
  "catch",
  "class",
  "const",
  "continue",
  "debugger",
  "default",
  "delete",
  "do",
  "else",
  "enum",
  "export",
  "extends",
  "false",
  "finally",
  "for",
  "from",
  "function",
  "get",
  "if",
  "implements",
  "import",
  "in",
  "instanceof",
  "interface",
  "let",
  "new",
  "null",
  "of",
  "package",
  "private",
  "protected",
  "public",
  "return",
  "set",
  "static",
  "super",
  "switch",
  "this",
  "throw",
  "true",
  "try",
  "typeof",
  "undefined",
  "var",
  "void",
  "while",
  "with",
  "yield",
]);

const REGEX_PRECEDING_KEYWORDS = new Set([
  "return",
  "throw",
  "case",
  "in",
  "of",
  "typeof",
  "void",
  "delete",
  "new",
  "yield",
  "await",
  "else",
  "do",
  "export",
  "default",
]);

const ASI_RESTRICTED_KEYWORDS = new Set([
  "return",
  "throw",
  "break",
  "continue",
  "yield",
]);

const MULTI_CHAR_OPERATORS = [
  ">>>=",
  "===",
  "!==",
  ">>>",
  "<<=",
  ">>=",
  "**=",
  "&&=",
  "||=",
  "??=",
  "...",
  "=>",
  "==",
  "!=",
  "<=",
  ">=",
  "&&",
  "||",
  "??",
  "?.",
  "++",
  "--",
  "**",
  "<<",
  ">>",
  "+=",
  "-=",
  "*=",
  "/=",
  "%=",
  "&=",
  "|=",
  "^=",
];

function isDigit(ch: string): boolean {
  const c = ch.charCodeAt(0);
  return c >= 0x30 && c <= 0x39;
}

function isIdentStart(ch: string): boolean {
  const c = ch.charCodeAt(0);
  return (
    (c >= 0x41 && c <= 0x5a) ||
    (c >= 0x61 && c <= 0x7a) ||
    ch === "_" ||
    ch === "$" ||
    c >= 0x80
  );
}

function isIdentPart(ch: string): boolean {
  return isIdentStart(ch) || isDigit(ch);
}

function isWordLike(tok: JsToken): boolean {
  return (
    tok.kind === "keyword" ||
    tok.kind === "ident" ||
    tok.kind === "number" ||
    tok.kind === "regex"
  );
}

function canPrecedeRegex(prevSig: JsToken | undefined): boolean {
  if (!prevSig) return true;
  if (prevSig.kind === "keyword") {
    return REGEX_PRECEDING_KEYWORDS.has(prevSig.value);
  }
  if (prevSig.kind === "operator") {
    return prevSig.value !== "++" && prevSig.value !== "--";
  }
  if (prevSig.kind === "punctuation") {
    return (
      prevSig.value === "(" ||
      prevSig.value === "[" ||
      prevSig.value === "{" ||
      prevSig.value === "," ||
      prevSig.value === ";" ||
      prevSig.value === ":" ||
      prevSig.value === "?" ||
      prevSig.value === "}"
    );
  }
  return false;
}

function lexJs(
  source: string,
  startOffset: number,
  limits: CodeToolLimits,
): JsLexResult {
  const tokens: JsToken[] = [];
  const stack: Array<{ ch: string; offset: number; isTemplateExpr?: boolean }> =
    [];
  let i = startOffset;
  const len = source.length;
  let commentCount = 0;
  let statementCount = 0;
  let maxDepth = 0;
  let prevSig: JsToken | undefined;

  const pushToken = (tok: JsToken): JsLexFailure | null => {
    tokens.push(tok);
    if (
      tok.kind !== "whitespace" &&
      tok.kind !== "newline" &&
      tok.kind !== "comment-line" &&
      tok.kind !== "comment-block"
    ) {
      prevSig = tok;
    }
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

  // Optional hashbang at start of file (#!...)
  if (i === startOffset && source.startsWith("#!", i)) {
    const start = i;
    while (i < len && source[i] !== "\n" && source[i] !== "\r") i += 1;
    commentCount += 1;
    const err = pushToken({
      kind: "comment-line",
      value: source.slice(start, i),
      offset: start,
      isLicenseComment: true,
    });
    if (err) return err;
  }

  while (i < len) {
    const ch = source[i];

    // Newlines
    if (ch === "\n" || ch === "\r") {
      const start = i;
      if (ch === "\r" && i + 1 < len && source[i + 1] === "\n") {
        i += 2;
      } else {
        i += 1;
      }
      const err = pushToken({ kind: "newline", value: "\n", offset: start });
      if (err) return err;
      continue;
    }

    // Horizontal whitespace
    if (ch === " " || ch === "\t" || ch === "\f" || ch === "\v") {
      const start = i;
      while (
        i < len &&
        (source[i] === " " ||
          source[i] === "\t" ||
          source[i] === "\f" ||
          source[i] === "\v")
      ) {
        i += 1;
      }
      const err = pushToken({
        kind: "whitespace",
        value: source.slice(start, i),
        offset: start,
      });
      if (err) return err;
      continue;
    }

    // Single-line comment //
    if (ch === "/" && i + 1 < len && source[i + 1] === "/") {
      const start = i;
      i += 2;
      while (i < len && source[i] !== "\n" && source[i] !== "\r") i += 1;
      commentCount += 1;
      const err = pushToken({
        kind: "comment-line",
        value: source.slice(start, i),
        offset: start,
      });
      if (err) return err;
      continue;
    }

    // Multi-line comment /* ... */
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
        kind: "comment-block",
        value: raw,
        offset: start,
        isLicenseComment: isLicense,
      });
      if (err) return err;
      continue;
    }

    // Regex literal /pattern/flags (when in expression-start position)
    if (ch === "/" && canPrecedeRegex(prevSig)) {
      const start = i;
      i += 1;
      let inClass = false;
      let closed = false;
      while (i < len) {
        const c = source[i];
        if (c === "\\") {
          if (
            i + 1 >= len ||
            source[i + 1] === "\n" ||
            source[i + 1] === "\r"
          ) {
            break;
          }
          i += 2;
          continue;
        }
        if (c === "\n" || c === "\r") {
          break;
        }
        if (c === "[") {
          inClass = true;
          i += 1;
          continue;
        }
        if (c === "]") {
          inClass = false;
          i += 1;
          continue;
        }
        if (c === "/" && !inClass) {
          i += 1;
          closed = true;
          while (i < len && isIdentPart(source[i])) i += 1;
          break;
        }
        i += 1;
      }
      if (!closed) {
        return {
          ok: false,
          error: {
            code: "UNTERMINATED_REGEX",
            category: "syntax",
            position: utf16OffsetToPosition(source, start),
          },
        };
      }
      const err = pushToken({
        kind: "regex",
        value: source.slice(start, i),
        offset: start,
      });
      if (err) return err;
      continue;
    }

    // Strings "..." or '...'
    if (ch === '"' || ch === "'") {
      const quote = ch;
      const start = i;
      i += 1;
      let closed = false;
      while (i < len) {
        const c = source[i];
        if (c === "\\") {
          if (
            i + 1 < len &&
            source[i + 1] === "\r" &&
            i + 2 < len &&
            source[i + 2] === "\n"
          ) {
            i += 3;
          } else {
            i += 2;
          }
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

    // Template literal `...` (preserves whole template including nested ${...} verbatim)
    if (ch === "`") {
      const start = i;
      i += 1;
      let braceDepth = 0;
      let closed = false;
      const nestedStack: number[] = [];

      while (i < len) {
        const c = source[i];
        if (c === "\\") {
          i += 2;
          continue;
        }
        if (braceDepth === 0) {
          if (c === "`") {
            i += 1;
            closed = true;
            break;
          }
          if (c === "$" && i + 1 < len && source[i + 1] === "{") {
            braceDepth = 1;
            if (stack.length + braceDepth > maxDepth) {
              maxDepth = stack.length + braceDepth;
            }
            if (stack.length + braceDepth > limits.maxDepth) {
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
            i += 2;
            continue;
          }
          i += 1;
        } else {
          // Inside ${ ... } expression
          if (c === "'" || c === '"') {
            const q = c;
            i += 1;
            while (i < len) {
              if (source[i] === "\\") {
                i += 2;
                continue;
              }
              if (source[i] === q) {
                i += 1;
                break;
              }
              i += 1;
            }
            continue;
          }
          if (c === "`") {
            nestedStack.push(braceDepth);
            braceDepth = 0;
            i += 1;
            continue;
          }
          if (c === "{") {
            braceDepth += 1;
            i += 1;
            continue;
          }
          if (c === "}") {
            braceDepth -= 1;
            i += 1;
            if (braceDepth === 0 && nestedStack.length > 0) {
              // Keep scanning outer template text
            }
            continue;
          }
          i += 1;
        }
      }

      if (!closed || braceDepth !== 0) {
        return {
          ok: false,
          error: {
            code: "UNTERMINATED_TEMPLATE",
            category: "syntax",
            position: utf16OffsetToPosition(source, start),
          },
        };
      }
      const err = pushToken({
        kind: "template",
        value: source.slice(start, i),
        offset: start,
      });
      if (err) return err;
      continue;
    }

    // Numbers
    if (isDigit(ch) || (ch === "." && i + 1 < len && isDigit(source[i + 1]))) {
      const start = i;
      if (
        ch === "0" &&
        i + 1 < len &&
        (source[i + 1] === "x" ||
          source[i + 1] === "X" ||
          source[i + 1] === "b" ||
          source[i + 1] === "B" ||
          source[i + 1] === "o" ||
          source[i + 1] === "O")
      ) {
        i += 2;
        while (i < len && (isIdentPart(source[i]) || source[i] === "_")) {
          i += 1;
        }
      } else {
        while (i < len && (isDigit(source[i]) || source[i] === "_")) i += 1;
        if (i < len && source[i] === ".") {
          i += 1;
          while (i < len && (isDigit(source[i]) || source[i] === "_")) i += 1;
        }
        if (i < len && (source[i] === "e" || source[i] === "E")) {
          i += 1;
          if (i < len && (source[i] === "+" || source[i] === "-")) i += 1;
          while (i < len && (isDigit(source[i]) || source[i] === "_")) i += 1;
        }
        if (i < len && source[i] === "n") i += 1;
      }
      const err = pushToken({
        kind: "number",
        value: source.slice(start, i),
        offset: start,
      });
      if (err) return err;
      continue;
    }

    // Private identifier #foo or normal identifier / keyword
    if (
      isIdentStart(ch) ||
      (ch === "#" && i + 1 < len && isIdentStart(source[i + 1]))
    ) {
      const start = i;
      i += 1;
      while (i < len && isIdentPart(source[i])) i += 1;
      const word = source.slice(start, i);
      const isKey = JS_KEYWORDS.has(word);
      const err = pushToken({
        kind: isKey ? "keyword" : "ident",
        value: word,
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
      const err = pushToken({ kind: "punctuation", value: ch, offset: i });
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
      if (ch === "}") statementCount += 1;
      const err = pushToken({ kind: "punctuation", value: ch, offset: i });
      if (err) return err;
      i += 1;
      continue;
    }

    // Multi-char operators
    let matchedOp: string | null = null;
    for (const op of MULTI_CHAR_OPERATORS) {
      if (source.startsWith(op, i)) {
        matchedOp = op;
        break;
      }
    }
    if (matchedOp) {
      const start = i;
      i += matchedOp.length;
      const err = pushToken({
        kind: "operator",
        value: matchedOp,
        offset: start,
      });
      if (err) return err;
      continue;
    }

    if (ch === ";") {
      statementCount += 1;
      const err = pushToken({ kind: "punctuation", value: ";", offset: i });
      if (err) return err;
      i += 1;
      continue;
    }

    if (",:?.()[]{}".includes(ch)) {
      const err = pushToken({ kind: "punctuation", value: ch, offset: i });
      if (err) return err;
      i += 1;
      continue;
    }

    const err = pushToken({ kind: "operator", value: ch, offset: i });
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
    statementCount: Math.max(statementCount, prevSig ? 1 : 0),
    maxDepth,
  };
}

function nextSigIndex(tokens: JsToken[], from: number): number {
  for (let k = from; k < tokens.length; k += 1) {
    if (tokens[k].kind !== "whitespace" && tokens[k].kind !== "newline") {
      return k;
    }
  }
  return -1;
}

function prevSigToken(tokens: JsToken[], from: number): JsToken | undefined {
  for (let k = from; k >= 0; k -= 1) {
    if (
      tokens[k].kind !== "whitespace" &&
      tokens[k].kind !== "newline" &&
      tokens[k].kind !== "comment-line" &&
      tokens[k].kind !== "comment-block"
    ) {
      return tokens[k];
    }
  }
  return undefined;
}

const BINARY_SPACED_OPS = new Set([
  "=",
  "+=",
  "-=",
  "*=",
  "/=",
  "%=",
  "**=",
  "<<=",
  ">>=",
  ">>>=",
  "&=",
  "|=",
  "^=",
  "&&=",
  "||=",
  "??=",
  "==",
  "!=",
  "===",
  "!==",
  "<",
  ">",
  "<=",
  ">=",
  "&&",
  "||",
  "??",
  "=>",
  "*",
  "/",
  "%",
  "**",
  "<<",
  ">>",
  ">>>",
  "&",
  "|",
  "^",
]);

function isUnaryContext(prev: JsToken | undefined): boolean {
  if (!prev) return true;
  if (prev.kind === "keyword") return true;
  if (prev.kind === "operator") {
    return prev.value !== "++" && prev.value !== "--";
  }
  if (prev.kind === "punctuation") {
    return (
      prev.value === "(" ||
      prev.value === "[" ||
      prev.value === "{" ||
      prev.value === "," ||
      prev.value === ";" ||
      prev.value === ":" ||
      prev.value === "?"
    );
  }
  return false;
}

function formatJsTokens(tokens: JsToken[], indent: CodeIndent): string {
  const unit = indentUnitString(indent);
  const out: string[] = [];
  let depth = 0;
  let parenDepth = 0;
  let inForHeader = false;
  let forParenBase = 0;
  let atLineStart = true;

  const trimTrailingSpaces = () => {
    while (out.length > 0 && out[out.length - 1] === " ") {
      out.pop();
    }
  };

  const pushIndent = () => {
    if (atLineStart && depth > 0) {
      out.push(unit.repeat(depth));
    }
    atLineStart = false;
  };

  const pushNewline = () => {
    trimTrailingSpaces();
    if (out.length === 0) return;
    if (out[out.length - 1] !== "\n") {
      out.push("\n");
    }
    atLineStart = true;
  };

  const ensureSpace = () => {
    if (
      !atLineStart &&
      out.length > 0 &&
      out[out.length - 1] !== " " &&
      out[out.length - 1] !== "\n"
    ) {
      out.push(" ");
    }
  };

  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    const prev = prevSigToken(tokens, i - 1);
    const nextIdx = nextSigIndex(tokens, i + 1);
    const next = nextIdx !== -1 ? tokens[nextIdx] : undefined;

    if (tok.kind === "whitespace") {
      continue;
    }

    if (tok.kind === "newline") {
      // Preserve intentional line breaks inside statements/arrays/objects when not already at line start
      if (
        !atLineStart &&
        prev &&
        next &&
        prev.value !== "{" &&
        prev.value !== ";" &&
        next.value !== "}" &&
        next.value !== "else" &&
        next.value !== "catch" &&
        next.value !== "finally"
      ) {
        // Keep statement separation when user omitted semicolons
        const endsValue =
          isWordLike(prev) ||
          prev.kind === "string" ||
          prev.kind === "template" ||
          prev.value === ")" ||
          prev.value === "]" ||
          prev.value === "++" ||
          prev.value === "--";
        const startsStmt =
          next.kind === "keyword" ||
          next.kind === "ident" ||
          next.kind === "comment-line" ||
          next.kind === "comment-block" ||
          next.value === "{" ||
          next.value === "[";
        if (endsValue && startsStmt && parenDepth === 0) {
          pushNewline();
        }
      }
      continue;
    }

    if (tok.kind === "comment-line") {
      if (!atLineStart) {
        ensureSpace();
        out.push(tok.value);
      } else {
        pushIndent();
        out.push(tok.value);
      }
      pushNewline();
      continue;
    }

    if (tok.kind === "comment-block") {
      if (!atLineStart) {
        ensureSpace();
        out.push(tok.value);
        if (next && next.kind !== "punctuation") ensureSpace();
      } else {
        pushIndent();
        out.push(tok.value);
        if (next) pushNewline();
      }
      continue;
    }

    if (tok.kind === "punctuation" && tok.value === "{") {
      if (
        !atLineStart &&
        prev &&
        prev.value !== "(" &&
        prev.value !== "[" &&
        prev.value !== "{"
      ) {
        ensureSpace();
      } else {
        pushIndent();
      }
      out.push("{");
      depth += 1;
      if (next && next.value === "}") {
        // Empty block/object {}
      } else {
        pushNewline();
      }
      continue;
    }

    if (tok.kind === "punctuation" && tok.value === "}") {
      depth = Math.max(0, depth - 1);
      if (prev && prev.value === "{") {
        out.push("}");
      } else {
        pushNewline();
        pushIndent();
        out.push("}");
      }
      if (next) {
        if (
          next.value === ";" ||
          next.value === "," ||
          next.value === ")" ||
          next.value === "]" ||
          next.value === "." ||
          next.value === "?."
        ) {
          // Stay on same line
        } else if (
          next.value === "else" ||
          next.value === "catch" ||
          next.value === "finally" ||
          next.value === "while"
        ) {
          out.push(" ");
        } else {
          pushNewline();
        }
      }
      continue;
    }

    if (tok.kind === "punctuation" && tok.value === "(") {
      if (
        prev &&
        prev.kind === "keyword" &&
        (prev.value === "if" ||
          prev.value === "for" ||
          prev.value === "while" ||
          prev.value === "switch" ||
          prev.value === "catch" ||
          prev.value === "with")
      ) {
        ensureSpace();
      } else if (atLineStart) {
        pushIndent();
      }
      if (prev && prev.kind === "keyword" && prev.value === "for") {
        inForHeader = true;
        forParenBase = parenDepth;
      }
      parenDepth += 1;
      out.push("(");
      continue;
    }

    if (tok.kind === "punctuation" && tok.value === ")") {
      trimTrailingSpaces();
      parenDepth = Math.max(0, parenDepth - 1);
      if (inForHeader && parenDepth === forParenBase) {
        inForHeader = false;
      }
      out.push(")");
      continue;
    }

    if (tok.kind === "punctuation" && tok.value === ";") {
      trimTrailingSpaces();
      out.push(";");
      if (inForHeader) {
        out.push(" ");
      } else if (next && next.kind !== "comment-line") {
        pushNewline();
      }
      continue;
    }

    if (tok.kind === "punctuation" && tok.value === ",") {
      trimTrailingSpaces();
      out.push(",");
      if (
        next &&
        next.value !== "}" &&
        next.value !== "]" &&
        next.value !== ")"
      ) {
        // Inside multiline object/block at depth > 0 and parenDepth === 0, break lines for readability
        if (
          parenDepth === 0 &&
          depth > 0 &&
          tokens[i + 1]?.kind === "newline"
        ) {
          pushNewline();
        } else {
          out.push(" ");
        }
      }
      continue;
    }

    if (tok.kind === "punctuation" && tok.value === ":") {
      trimTrailingSpaces();
      out.push(":");
      if (next && prev?.kind === "keyword" && prev.value === "default") {
        pushNewline();
      } else if (next) {
        out.push(" ");
      }
      continue;
    }

    if (tok.kind === "punctuation" && tok.value === "?") {
      ensureSpace();
      out.push("?");
      if (next) out.push(" ");
      continue;
    }

    if (tok.kind === "operator") {
      if (BINARY_SPACED_OPS.has(tok.value)) {
        ensureSpace();
        out.push(tok.value);
        out.push(" ");
        continue;
      }
      if (tok.value === "+" || tok.value === "-") {
        if (isUnaryContext(prev)) {
          if (prev && (prev.kind === "keyword" || prev.value === tok.value)) {
            ensureSpace();
          } else if (atLineStart) {
            pushIndent();
          }
          out.push(tok.value);
        } else {
          ensureSpace();
          out.push(tok.value);
          out.push(" ");
        }
        continue;
      }
      if (tok.value === "!" || tok.value === "~" || tok.value === "...") {
        if (prev && prev.kind === "keyword") ensureSpace();
        else pushIndent();
        out.push(tok.value);
        continue;
      }
      pushIndent();
      out.push(tok.value);
      continue;
    }

    // Keywords, identifiers, numbers, strings, templates, regexes, [, ], .
    pushIndent();
    if (prev && !atLineStart && out.length > 0) {
      const lastChar = out[out.length - 1];
      if (
        lastChar !== " " &&
        lastChar !== "\n" &&
        lastChar !== "(" &&
        lastChar !== "[" &&
        lastChar !== "{" &&
        lastChar !== "." &&
        lastChar !== "?." &&
        lastChar !== "!" &&
        lastChar !== "~" &&
        lastChar !== "..."
      ) {
        if (
          (isWordLike(prev) && isWordLike(tok)) ||
          (prev.kind === "keyword" &&
            (tok.kind === "string" ||
              tok.kind === "template" ||
              tok.kind === "regex" ||
              tok.value === "[")) ||
          (prev.value === ")" && isWordLike(tok))
        ) {
          out.push(" ");
        }
      }
    }
    out.push(tok.value);
  }

  trimTrailingSpaces();
  while (out.length > 0 && out[out.length - 1] === "\n") {
    out.pop();
  }
  return out.join("");
}

function needsSpaceBetweenMinified(prev: JsToken, next: JsToken): boolean {
  if (isWordLike(prev) && isWordLike(next)) return true;
  if (prev.kind === "keyword" && next.kind === "regex") return true;
  // Prevent operator merging: + + -> ++, - - -> --, / / -> //, / * -> /*
  if (
    (prev.value === "+" && (next.value === "+" || next.value === "++")) ||
    (prev.value === "++" && next.value === "+") ||
    (prev.value === "-" && (next.value === "-" || next.value === "--")) ||
    (prev.value === "--" && next.value === "-") ||
    (prev.value === "/" &&
      (next.value === "/" || next.value === "*" || next.kind === "regex"))
  ) {
    return true;
  }
  return false;
}

function needsAsiNewline(prev: JsToken, next: JsToken): boolean {
  // Restricted productions: return/throw/break/continue/yield followed by newline
  if (prev.kind === "keyword" && ASI_RESTRICTED_KEYWORDS.has(prev.value)) {
    return true;
  }
  // If previous token explicitly terminates or continues a statement, newline is not needed
  if (
    prev.value === ";" ||
    prev.value === "{" ||
    prev.value === "," ||
    prev.value === "(" ||
    prev.value === "[" ||
    prev.value === ":" ||
    prev.value === "?" ||
    (prev.kind === "operator" && prev.value !== "++" && prev.value !== "--")
  ) {
    return false;
  }
  if (
    next.value === ";" ||
    next.value === "}" ||
    next.value === ")" ||
    next.value === "]" ||
    next.value === "," ||
    next.value === "." ||
    next.value === "?." ||
    next.value === "else" ||
    next.value === "catch" ||
    next.value === "finally"
  ) {
    return false;
  }
  // Statement boundary without explicit semicolon: preserve newline conservatively
  const prevEndsExpr =
    isWordLike(prev) ||
    prev.kind === "string" ||
    prev.kind === "template" ||
    prev.value === ")" ||
    prev.value === "]" ||
    prev.value === "}" ||
    prev.value === "++" ||
    prev.value === "--";
  const nextStartsExpr =
    isWordLike(next) ||
    next.kind === "string" ||
    next.kind === "template" ||
    next.value === "(" ||
    next.value === "[" ||
    next.value === "{" ||
    next.value === "++" ||
    next.value === "--" ||
    next.value === "+" ||
    next.value === "-" ||
    next.value === "!" ||
    next.value === "~";
  return prevEndsExpr && nextStartsExpr;
}

function minifyJsTokens(
  tokens: JsToken[],
  minifyComments: CodeCommentMinifyMode,
  preserveAsiNewlines: boolean,
): { output: string; warnings: CodeWarning[] } {
  const out: string[] = [];
  let prevEmitted: JsToken | undefined;
  let sawNewlineSincePrev = false;
  let asiNewlinesPreserved = 0;

  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];

    if (tok.kind === "whitespace") continue;

    if (tok.kind === "newline") {
      sawNewlineSincePrev = true;
      continue;
    }

    if (tok.kind === "comment-line") {
      if (minifyComments === "keep" || tok.isLicenseComment) {
        if (out.length > 0 && out[out.length - 1] !== "\n") {
          out.push("\n");
        }
        out.push(tok.value);
        out.push("\n");
        prevEmitted = undefined;
        sawNewlineSincePrev = false;
      } else {
        sawNewlineSincePrev = true;
      }
      continue;
    }

    if (tok.kind === "comment-block") {
      if (minifyComments === "keep" || tok.isLicenseComment) {
        out.push(tok.value);
        if (tok.isLicenseComment) {
          out.push("\n");
          prevEmitted = undefined;
          sawNewlineSincePrev = false;
        }
      }
      continue;
    }

    if (prevEmitted) {
      if (
        sawNewlineSincePrev &&
        preserveAsiNewlines &&
        needsAsiNewline(prevEmitted, tok)
      ) {
        out.push("\n");
        asiNewlinesPreserved += 1;
      } else if (needsSpaceBetweenMinified(prevEmitted, tok)) {
        out.push(" ");
      }
    }

    out.push(tok.value);
    prevEmitted = tok;
    sawNewlineSincePrev = false;
  }

  const warnings: CodeWarning[] = [{ code: "JS_CONSERVATIVE_MINIFY" }];
  if (asiNewlinesPreserved > 0) {
    warnings.push({
      code: "JS_ASI_NEWLINE_PRESERVED",
      count: asiNewlinesPreserved,
    });
  }

  return { output: out.join("").trim(), warnings };
}

export function tokenizeJsForHighlight(text: string): CodeHighlightSegment[] {
  const segments: CodeHighlightSegment[] = [];
  const lexed = lexJs(text, 0, {
    ...CODE_TOOL_LIMITS,
    maxTokens: Number.MAX_SAFE_INTEGER,
    maxDepth: Number.MAX_SAFE_INTEGER,
  });

  if (!lexed.ok) {
    return [{ kind: "plain", text }];
  }

  for (const tok of lexed.tokens) {
    let kind: CodeHighlightSegment["kind"] = "plain";
    if (tok.kind === "keyword") kind = "keyword";
    else if (tok.kind === "string" || tok.kind === "template") kind = "string";
    else if (tok.kind === "number") kind = "number";
    else if (tok.kind === "regex") kind = "regex";
    else if (tok.kind === "comment-line" || tok.kind === "comment-block")
      kind = "comment";
    else if (tok.kind === "operator") kind = "operator";
    else if (tok.kind === "punctuation") kind = "punctuation";

    const last = segments[segments.length - 1];
    if (last && last.kind === kind) {
      last.text += tok.value;
    } else {
      segments.push({ kind, text: tok.value });
    }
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

export function processJs(
  source: string,
  operation: CodeOperation,
  indent: CodeIndent = CODE_CANDIDATE_WHITELIST.defaultIndent,
  minifyComments: CodeCommentMinifyMode = CODE_CANDIDATE_WHITELIST.defaultMinifyComments,
  preserveAsiNewlines: boolean = CODE_CANDIDATE_WHITELIST.defaultJsPreserveAsiNewlines,
  limits: CodeToolLimits = CODE_TOOL_LIMITS,
): CodeProcessResult {
  const startedAt = nowMs();

  if (source.length === 0) {
    return {
      ok: false,
      language: "js",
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
      language: "js",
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
      language: "js",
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
      language: "js",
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

  const lexed = lexJs(source, startOffset, limits);
  if (!lexed.ok) {
    return {
      ok: false,
      language: "js",
      operation,
      bomIgnored,
      inputBytes,
      error: lexed.error,
    };
  }

  const baseStats = {
    language: "js" as const,
    unitCount: lexed.statementCount,
    tokenOrNodeCount: lexed.tokens.length,
    commentCount: lexed.commentCount,
    maxDepth: lexed.maxDepth,
    durationMs: Math.max(0, Number((nowMs() - startedAt).toFixed(2))),
  };

  if (operation === "validate") {
    return {
      ok: true,
      language: "js",
      operation,
      bomIgnored,
      inputBytes,
      warnings: [],
      stats: baseStats,
    };
  }

  if (operation === "format") {
    const output = formatJsTokens(lexed.tokens, indent);
    return {
      ok: true,
      language: "js",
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

  const { output, warnings } = minifyJsTokens(
    lexed.tokens,
    minifyComments,
    preserveAsiNewlines,
  );
  return {
    ok: true,
    language: "js",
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
