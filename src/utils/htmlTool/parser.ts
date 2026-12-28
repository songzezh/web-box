/**
 * @file Self-hosted HTML5-aware lexer & iterative tree builder for T-31.
 *
 * Security & correctness guarantees:
 * - Pure text scanning; NEVER uses DOMParser, innerHTML, or browser DOM APIs.
 * - Preserves fragments without auto-wrapping <html>/<head>/<body>.
 * - Preserves exact tag/attribute case inside <svg> and <math> subtrees.
 * - Scans <script>/<style> as raw text and <textarea>/<title> as escapable raw text,
 *   never misparsing `<`, `>`, or `</div>` inside them.
 * - Recognizes all 14 HTML5 void elements, IE conditional comments, license comments,
 *   modern template attributes (:class, @click, v-if, [ngClass], (click), *ngIf, hx-*),
 *   and HTML5 optional closing tags (configurable warn vs strict error).
 * - Reports 1-based Unicode code-point line/column positions without leaking raw HTML.
 */
import {
  BOM_CODE_UNIT,
  isHighSurrogate,
  isLowSurrogate,
  precheckJsonInput,
} from "../jsonTool/position.ts";
import {
  HTML_ESCAPABLE_RAW_TEXT_ELEMENTS,
  HTML_FOREIGN_ROOT_ELEMENTS,
  HTML_OPTIONAL_CLOSING_ELEMENTS,
  HTML_RAW_TEXT_ELEMENTS,
  HTML_VOID_ELEMENTS,
  type HtmlAttribute,
  type HtmlCommentKind,
  type HtmlDocumentKind,
  type HtmlElementNode,
  type HtmlError,
  type HtmlNode,
  type HtmlOptionalClosingMode,
  type HtmlPosition,
  type HtmlToolLimits,
  type HtmlWarning,
} from "./types.ts";

export interface HtmlParseSuccess {
  ok: true;
  bomIgnored: boolean;
  inputBytes: number;
  documentKind: HtmlDocumentKind;
  nodes: HtmlNode[];
  warnings: HtmlWarning[];
  elementCount: number;
  nodeCount: number;
  commentCount: number;
  maxDepth: number;
}

export interface HtmlParseFailure {
  ok: false;
  bomIgnored: boolean;
  inputBytes?: number;
  error: HtmlError;
}

export type HtmlParseResult = HtmlParseSuccess | HtmlParseFailure;

function isAsciiWhitespace(ch: string): boolean {
  return ch === " " || ch === "\t" || ch === "\n" || ch === "\r" || ch === "\f";
}

function isAsciiLetter(code: number): boolean {
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

function isTagNameChar(ch: string): boolean {
  return !isAsciiWhitespace(ch) && ch !== "/" && ch !== ">" && ch !== "<";
}

function isAttrNameChar(ch: string): boolean {
  return (
    !isAsciiWhitespace(ch) &&
    ch !== "=" &&
    ch !== ">" &&
    ch !== "/" &&
    ch !== '"' &&
    ch !== "'"
  );
}

function classifyComment(raw: string): HtmlCommentKind {
  const inner = raw.slice(4, raw.length - 3);
  if (/^\s*\[if\b/i.test(inner)) {
    return "conditional";
  }
  if (inner.startsWith("!")) {
    return "license";
  }
  return "normal";
}

/**
 * HTML5 block elements that implicitly close an open <p> element.
 */
const P_AUTO_CLOSERS: ReadonlySet<string> = new Set([
  "address",
  "article",
  "aside",
  "blockquote",
  "details",
  "dialog",
  "div",
  "dl",
  "fieldset",
  "figcaption",
  "figure",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "hgroup",
  "hr",
  "main",
  "menu",
  "nav",
  "ol",
  "p",
  "pre",
  "search",
  "section",
  "table",
  "ul",
]);

function shouldImplicitlyCloseOnOpen(
  openLower: string,
  nextLower: string,
): boolean {
  switch (openLower) {
    case "p":
      return P_AUTO_CLOSERS.has(nextLower);
    case "li":
      return nextLower === "li";
    case "dt":
    case "dd":
      return nextLower === "dt" || nextLower === "dd";
    case "option":
      return nextLower === "option" || nextLower === "optgroup";
    case "optgroup":
      return nextLower === "optgroup";
    case "rt":
    case "rp":
      return nextLower === "rt" || nextLower === "rp";
    case "td":
    case "th":
      return nextLower === "td" || nextLower === "th" || nextLower === "tr";
    case "tr":
      return (
        nextLower === "tr" ||
        nextLower === "thead" ||
        nextLower === "tbody" ||
        nextLower === "tfoot"
      );
    case "thead":
    case "tbody":
      return nextLower === "tbody" || nextLower === "tfoot";
    case "colgroup":
      return nextLower !== "col" && nextLower !== "template";
    default:
      return false;
  }
}

class Scanner {
  readonly source: string;
  readonly len: number;
  index: number;
  line: number;
  column: number;

  constructor(source: string, startOffset: number, startColumn: number) {
    this.source = source;
    this.len = source.length;
    this.index = startOffset;
    this.line = 1;
    this.column = startColumn;
  }

  eof(): boolean {
    return this.index >= this.len;
  }

  pos(): HtmlPosition {
    return { line: this.line, column: this.column };
  }

  peek(offset = 0): string {
    const idx = this.index + offset;
    return idx < this.len ? this.source[idx] : "";
  }

  startsWithIgnoreCase(prefix: string): boolean {
    if (this.index + prefix.length > this.len) return false;
    return (
      this.source
        .slice(this.index, this.index + prefix.length)
        .toLowerCase() === prefix.toLowerCase()
    );
  }

  advanceChar(): string {
    if (this.index >= this.len) return "";
    const cu = this.source.charCodeAt(this.index);
    if (cu === 0x0d) {
      if (
        this.index + 1 < this.len &&
        this.source.charCodeAt(this.index + 1) === 0x0a
      ) {
        this.index += 2;
        this.line += 1;
        this.column = 1;
        return "\r\n";
      }
      this.index += 1;
      this.line += 1;
      this.column = 1;
      return "\r";
    }
    if (cu === 0x0a) {
      this.index += 1;
      this.line += 1;
      this.column = 1;
      return "\n";
    }
    if (
      isHighSurrogate(cu) &&
      this.index + 1 < this.len &&
      isLowSurrogate(this.source.charCodeAt(this.index + 1))
    ) {
      const pair = this.source.slice(this.index, this.index + 2);
      this.index += 2;
      this.column += 1;
      return pair;
    }
    const ch = this.source[this.index];
    this.index += 1;
    this.column += 1;
    return ch;
  }

  advanceBy(count: number): void {
    const target = Math.min(this.len, this.index + count);
    while (this.index < target) {
      this.advanceChar();
    }
  }

  skipWhitespace(): void {
    while (!this.eof() && isAsciiWhitespace(this.peek())) {
      this.advanceChar();
    }
  }
}

export function parseHtml(
  source: string,
  limits: HtmlToolLimits,
  optionalClosingMode: HtmlOptionalClosingMode,
): HtmlParseResult {
  const precheck = precheckJsonInput(source, limits.maxInputBytes);
  if (!precheck.ok) {
    const err = precheck.error;
    if (err.code === "EMPTY_INPUT") {
      return {
        ok: false,
        bomIgnored: precheck.bomIgnored,
        error: { code: "EMPTY_INPUT", category: "empty" },
      };
    }
    if (err.code === "INPUT_TOO_LARGE") {
      return {
        ok: false,
        bomIgnored: precheck.bomIgnored,
        error: {
          code: "INPUT_TOO_LARGE",
          category: "limit",
          actualBytes: err.actualBytes,
          maxBytes: err.maxBytes,
        },
      };
    }
    return {
      ok: false,
      bomIgnored: precheck.bomIgnored,
      error: {
        code: "INVALID_RAW_SURROGATE",
        category: "syntax",
        position: err.position,
      },
    };
  }

  const startOffset =
    precheck.bomIgnored && source.charCodeAt(0) === BOM_CODE_UNIT ? 1 : 0;
  const startColumn = precheck.bomIgnored ? 2 : 1;

  // Reject whitespace-only input
  let hasNonWhitespace = false;
  for (let i = startOffset; i < source.length; i += 1) {
    if (!isAsciiWhitespace(source[i])) {
      hasNonWhitespace = true;
      break;
    }
  }
  if (!hasNonWhitespace) {
    return {
      ok: false,
      bomIgnored: precheck.bomIgnored,
      inputBytes: precheck.utf8Bytes,
      error: { code: "EMPTY_INPUT", category: "empty" },
    };
  }

  const scanner = new Scanner(source, startOffset, startColumn);
  const rootNodes: HtmlNode[] = [];
  const openStack: HtmlElementNode[] = [];
  const warnings: HtmlWarning[] = [];

  let elementCount = 0;
  let nodeCount = 0;
  let commentCount = 0;
  let maxDepth = 0;
  let hasDoctype = false;
  let hasHtmlRoot = false;

  const fail = (error: HtmlError): HtmlParseFailure => ({
    ok: false,
    bomIgnored: precheck.bomIgnored,
    inputBytes: precheck.utf8Bytes,
    error,
  });

  const currentChildren = (): HtmlNode[] =>
    openStack.length > 0 ? openStack[openStack.length - 1].children : rootNodes;

  const isInForeignNamespace = (): boolean =>
    openStack.length > 0 && openStack[openStack.length - 1].isForeign;

  const pushNode = (node: HtmlNode): HtmlError | null => {
    nodeCount += 1;
    if (nodeCount > limits.maxNodes) {
      return {
        code: "MAX_NODES_EXCEEDED",
        category: "limit",
        position: node.position,
        maxNodes: limits.maxNodes,
      };
    }
    currentChildren().push(node);
    return null;
  };

  const closeOptionalTop = (top: HtmlElementNode): HtmlError | null => {
    if (optionalClosingMode === "error") {
      return {
        code: "UNCLOSED_OPTIONAL_TAG",
        category: "syntax",
        position: top.position,
      };
    }
    top.implicitlyClosed = true;
    warnings.push({
      code: "OPTIONAL_CLOSING_TAG_OMITTED",
      tagName: top.lowerName,
      position: top.position,
    });
    openStack.pop();
    return null;
  };

  while (!scanner.eof()) {
    const ch = scanner.peek();

    if (ch !== "<") {
      const startPos = scanner.pos();
      const startIdx = scanner.index;
      while (!scanner.eof() && scanner.peek() !== "<") {
        scanner.advanceChar();
      }
      const value = source.slice(startIdx, scanner.index);
      const err = pushNode({ type: "text", value, position: startPos });
      if (err) return fail(err);
      continue;
    }

    const tokenPos = scanner.pos();
    const tokenStart = scanner.index;
    const next = scanner.peek(1);

    // 1. Comment: <!-- ... -->
    if (scanner.startsWithIgnoreCase("<!--")) {
      scanner.advanceBy(4);
      const closeIdx = source.indexOf("-->", scanner.index);
      if (closeIdx === -1) {
        return fail({
          code: "UNTERMINATED_COMMENT",
          category: "syntax",
          position: tokenPos,
        });
      }
      scanner.advanceBy(closeIdx + 3 - scanner.index);
      const raw = source.slice(tokenStart, scanner.index);
      commentCount += 1;
      const err = pushNode({
        type: "comment",
        raw,
        kind: classifyComment(raw),
        position: tokenPos,
      });
      if (err) return fail(err);
      continue;
    }

    // 2. CDATA: <![CDATA[ ... ]]>
    if (scanner.startsWithIgnoreCase("<![CDATA[")) {
      scanner.advanceBy(9);
      const closeIdx = source.indexOf("]]>", scanner.index);
      if (closeIdx === -1) {
        return fail({
          code: "UNTERMINATED_CDATA",
          category: "syntax",
          position: tokenPos,
        });
      }
      scanner.advanceBy(closeIdx + 3 - scanner.index);
      const raw = source.slice(tokenStart, scanner.index);
      const err = pushNode({
        type: "cdata",
        raw,
        position: tokenPos,
      });
      if (err) return fail(err);
      continue;
    }

    // 3. DOCTYPE: <!DOCTYPE ...>
    if (scanner.startsWithIgnoreCase("<!DOCTYPE")) {
      scanner.advanceBy(9);
      let inQuote: '"' | "'" | null = null;
      let closed = false;
      while (!scanner.eof()) {
        const c = scanner.peek();
        if (inQuote) {
          if (c === inQuote) inQuote = null;
          scanner.advanceChar();
        } else if (c === '"' || c === "'") {
          inQuote = c;
          scanner.advanceChar();
        } else if (c === ">") {
          scanner.advanceChar();
          closed = true;
          break;
        } else {
          scanner.advanceChar();
        }
      }
      if (!closed) {
        return fail({
          code: "UNTERMINATED_DOCTYPE",
          category: "syntax",
          position: tokenPos,
        });
      }
      hasDoctype = true;
      const raw = source.slice(tokenStart, scanner.index);
      const err = pushNode({
        type: "doctype",
        raw,
        position: tokenPos,
      });
      if (err) return fail(err);
      continue;
    }

    // 4. Closing tag: </tagName>
    if (next === "/") {
      const thirdCode =
        scanner.index + 2 < scanner.len
          ? scanner.source.charCodeAt(scanner.index + 2)
          : 0;
      if (!isAsciiLetter(thirdCode)) {
        return fail({
          code: "UNTERMINATED_TAG",
          category: "syntax",
          position: tokenPos,
        });
      }
      scanner.advanceBy(2);
      const nameStart = scanner.index;
      while (!scanner.eof() && isTagNameChar(scanner.peek())) {
        scanner.advanceChar();
      }
      const closingName = source.slice(nameStart, scanner.index);
      const closingLower = closingName.toLowerCase();
      scanner.skipWhitespace();
      if (scanner.eof() || scanner.peek() !== ">") {
        return fail({
          code: "UNTERMINATED_TAG",
          category: "syntax",
          position: tokenPos,
        });
      }
      scanner.advanceChar();

      // Match against openStack
      if (openStack.length === 0) {
        return fail({
          code: "STRAY_CLOSING_TAG",
          category: "syntax",
          position: tokenPos,
        });
      }

      // Check if top matches directly (case-sensitive inside foreign namespace? HTML5 foreign end tags match case-insensitively in HTML syntax, we compare lowerName for robustness)
      let matchIdx = -1;
      for (let k = openStack.length - 1; k >= 0; k -= 1) {
        if (openStack[k].lowerName === closingLower) {
          matchIdx = k;
          break;
        }
      }

      if (matchIdx === -1) {
        return fail({
          code: "STRAY_CLOSING_TAG",
          category: "syntax",
          position: tokenPos,
        });
      }

      // Pop any intervening optional-closing tags above matchIdx; if any intervening tag is NOT optional-closing, it's a mismatch!
      while (openStack.length - 1 > matchIdx) {
        const top = openStack[openStack.length - 1];
        if (
          !top.isForeign &&
          HTML_OPTIONAL_CLOSING_ELEMENTS.has(top.lowerName)
        ) {
          const optErr = closeOptionalTop(top);
          if (optErr) return fail(optErr);
        } else {
          return fail({
            code: "MISMATCHED_CLOSING_TAG",
            category: "syntax",
            position: tokenPos,
          });
        }
      }

      const matched = openStack.pop()!;
      matched.closingTagName = closingName;
      continue;
    }

    // 5. Opening tag: <tagName ...>
    const nextCode =
      scanner.index + 1 < scanner.len
        ? scanner.source.charCodeAt(scanner.index + 1)
        : 0;
    if (isAsciiLetter(nextCode)) {
      scanner.advanceChar(); // consume '<'
      const nameStart = scanner.index;
      while (!scanner.eof() && isTagNameChar(scanner.peek())) {
        scanner.advanceChar();
      }
      const tagName = source.slice(nameStart, scanner.index);
      const lowerName = tagName.toLowerCase();

      // Parse attributes
      const attributes: HtmlAttribute[] = [];
      let selfClosing = false;
      let closed = false;

      while (!scanner.eof()) {
        scanner.skipWhitespace();
        if (scanner.eof()) break;

        const c = scanner.peek();
        if (c === ">") {
          scanner.advanceChar();
          closed = true;
          break;
        }
        if (c === "/") {
          if (scanner.peek(1) === ">") {
            selfClosing = true;
            scanner.advanceBy(2);
            closed = true;
            break;
          }
          // Stray slash inside tag
          return fail({
            code: "UNTERMINATED_TAG",
            category: "syntax",
            position: scanner.pos(),
          });
        }
        if (c === "<") {
          return fail({
            code: "UNTERMINATED_TAG",
            category: "syntax",
            position: tokenPos,
          });
        }

        // Attribute name
        const attrStart = scanner.index;
        while (!scanner.eof() && isAttrNameChar(scanner.peek())) {
          scanner.advanceChar();
        }
        const attrName = source.slice(attrStart, scanner.index);
        if (attrName.length === 0) {
          return fail({
            code: "UNTERMINATED_TAG",
            category: "syntax",
            position: scanner.pos(),
          });
        }

        scanner.skipWhitespace();
        if (scanner.peek() !== "=") {
          attributes.push({
            name: attrName,
            hasValue: false,
            value: "",
            quote: null,
          });
          continue;
        }

        scanner.advanceChar(); // consume '='
        scanner.skipWhitespace();
        if (scanner.eof()) {
          return fail({
            code: "UNTERMINATED_TAG",
            category: "syntax",
            position: tokenPos,
          });
        }

        const q = scanner.peek();
        if (q === '"' || q === "'") {
          const quotePos = scanner.pos();
          scanner.advanceChar();
          const valStart = scanner.index;
          let foundClose = false;
          while (!scanner.eof()) {
            if (scanner.peek() === q) {
              foundClose = true;
              break;
            }
            scanner.advanceChar();
          }
          if (!foundClose) {
            return fail({
              code: "UNTERMINATED_ATTRIBUTE_QUOTE",
              category: "syntax",
              position: quotePos,
            });
          }
          const val = source.slice(valStart, scanner.index);
          scanner.advanceChar(); // consume closing quote
          attributes.push({
            name: attrName,
            hasValue: true,
            value: val,
            quote: q,
          });
        } else {
          // Unquoted attribute value
          const valStart = scanner.index;
          while (!scanner.eof()) {
            const vc = scanner.peek();
            if (
              isAsciiWhitespace(vc) ||
              vc === ">" ||
              (vc === "/" && scanner.peek(1) === ">")
            ) {
              break;
            }
            if (vc === '"' || vc === "'" || vc === "<") {
              return fail({
                code: "UNTERMINATED_ATTRIBUTE_QUOTE",
                category: "syntax",
                position: scanner.pos(),
              });
            }
            scanner.advanceChar();
          }
          const val = source.slice(valStart, scanner.index);
          attributes.push({
            name: attrName,
            hasValue: true,
            value: val,
            quote: "",
          });
        }
      }

      if (!closed) {
        return fail({
          code: "UNTERMINATED_TAG",
          category: "syntax",
          position: tokenPos,
        });
      }

      // Implicitly close optional-closing ancestor tags when triggered by this opening tag
      while (openStack.length > 0) {
        const top = openStack[openStack.length - 1];
        if (
          !top.isForeign &&
          HTML_OPTIONAL_CLOSING_ELEMENTS.has(top.lowerName) &&
          shouldImplicitlyCloseOnOpen(top.lowerName, lowerName)
        ) {
          const optErr = closeOptionalTop(top);
          if (optErr) return fail(optErr);
        } else {
          break;
        }
      }

      const inForeign =
        isInForeignNamespace() || HTML_FOREIGN_ROOT_ELEMENTS.has(lowerName);
      const isVoid = !inForeign && HTML_VOID_ELEMENTS.has(lowerName);
      const isRawText =
        !inForeign &&
        (HTML_RAW_TEXT_ELEMENTS.has(lowerName) ||
          HTML_ESCAPABLE_RAW_TEXT_ELEMENTS.has(lowerName));

      if (openStack.length === 0 && lowerName === "html") {
        hasHtmlRoot = true;
      }

      const element: HtmlElementNode = {
        type: "element",
        tagName,
        lowerName,
        attributes,
        selfClosing,
        isVoid,
        isForeign: inForeign,
        isRawText,
        implicitlyClosed: false,
        children: [],
        position: tokenPos,
      };

      elementCount += 1;
      const err = pushNode(element);
      if (err) return fail(err);

      const newDepth = openStack.length + 1;
      if (newDepth > maxDepth) {
        maxDepth = newDepth;
      }
      if (newDepth > limits.maxDepth) {
        return fail({
          code: "MAX_DEPTH_EXCEEDED",
          category: "limit",
          position: tokenPos,
          maxDepth: limits.maxDepth,
        });
      }

      // Void elements or foreign self-closing elements never push to openStack
      if (isVoid || (inForeign && selfClosing)) {
        continue;
      }

      // Raw text / Escapable raw text elements: scan verbatim until matching </tagName>
      if (isRawText) {
        const rawStart = scanner.index;
        const rawPos = scanner.pos();
        const closeNeedle = `</${lowerName}`;
        let foundRawClose = false;

        while (!scanner.eof()) {
          if (
            scanner.peek() === "<" &&
            scanner.peek(1) === "/" &&
            scanner.startsWithIgnoreCase(closeNeedle)
          ) {
            const afterIdx = scanner.index + closeNeedle.length;
            const afterChar = afterIdx < scanner.len ? source[afterIdx] : "";
            if (afterChar === ">" || isAsciiWhitespace(afterChar)) {
              const rawEnd = scanner.index;
              const rawContent = source.slice(rawStart, rawEnd);
              if (rawContent.length > 0) {
                const textErr = pushNode({
                  type: "text",
                  value: rawContent,
                  position: rawPos,
                });
                if (textErr) return fail(textErr);
                // Move text node into element.children instead of parent
                const moved = currentChildren().pop()!;
                element.children.push(moved);
              }
              scanner.advanceBy(2); // '</'
              const closeTagStart = scanner.index;
              scanner.advanceBy(lowerName.length);
              element.closingTagName = source.slice(
                closeTagStart,
                scanner.index,
              );
              scanner.skipWhitespace();
              if (scanner.eof() || scanner.peek() !== ">") {
                return fail({
                  code: "UNTERMINATED_TAG",
                  category: "syntax",
                  position: tokenPos,
                });
              }
              scanner.advanceChar();
              foundRawClose = true;
              break;
            }
          }
          scanner.advanceChar();
        }

        if (!foundRawClose) {
          return fail({
            code: "UNCLOSED_RAW_TEXT",
            category: "syntax",
            position: tokenPos,
          });
        }
        continue;
      }

      openStack.push(element);
      continue;
    }

    // 6. Bare '<' followed by non-letter (e.g., text like "1 < 2"): treat as literal text
    const textPos = scanner.pos();
    scanner.advanceChar();
    const err = pushNode({ type: "text", value: "<", position: textPos });
    if (err) return fail(err);
  }

  // Remaining unclosed tags at EOF
  while (openStack.length > 0) {
    const top = openStack[openStack.length - 1];
    if (!top.isForeign && HTML_OPTIONAL_CLOSING_ELEMENTS.has(top.lowerName)) {
      const optErr = closeOptionalTop(top);
      if (optErr) return fail(optErr);
    } else {
      return fail({
        code: "UNCLOSED_TAG",
        category: "syntax",
        position: top.position,
      });
    }
  }

  const documentKind: HtmlDocumentKind =
    hasDoctype || hasHtmlRoot ? "document" : "fragment";

  return {
    ok: true,
    bomIgnored: precheck.bomIgnored,
    inputBytes: precheck.utf8Bytes,
    documentKind,
    nodes: rootNodes,
    warnings,
    elementCount,
    nodeCount,
    commentCount,
    maxDepth,
  };
}
