/**
 * @file Pure local HTML5 formatter & safe minifier for T-31.
 *
 * Correctness & safety guarantees:
 * - Never alters whitespace inside whitespace-sensitive elements (<pre>, <code>,
 *   <textarea>, <script>, <style>, <xmp>, <listing>).
 * - Preserves inline/mixed content spacing when formatting (never inserts newlines
 *   that would create extra rendered spaces).
 * - Safe minification collapses inter-inline whitespace to a single space so adjacent
 *   inline tags/text never stick together (e.g. `<span>foo</span> <span>bar</span>`).
 * - Preserves exact case and self-closing slashes inside <svg> and <math>.
 * - Preserves IE conditional comments and license comments (`<!--!...-->`) when
 *   stripping normal comments during minification.
 * - Always emits LF (`\n`) line endings without BOM.
 */
import {
  HTML_INLINE_ELEMENTS,
  HTML_WHITESPACE_SENSITIVE_ELEMENTS,
  type HtmlAttribute,
  type HtmlAttributeQuoteMode,
  type HtmlAttributeWrapMode,
  type HtmlElementNode,
  type HtmlIndent,
  type HtmlMinifyCommentMode,
  type HtmlNode,
  type HtmlVoidSlashMode,
} from "./types.ts";

export interface HtmlFormatOptions {
  indent: HtmlIndent;
  voidSlash: HtmlVoidSlashMode;
  attributeWrap: HtmlAttributeWrapMode;
  attributeQuotes: HtmlAttributeQuoteMode;
}

export interface HtmlMinifyOptions {
  voidSlash: HtmlVoidSlashMode;
  attributeQuotes: HtmlAttributeQuoteMode;
  minifyComments: HtmlMinifyCommentMode;
}

function getIndentUnit(indent: HtmlIndent): string {
  if (indent === "4spaces") return "    ";
  if (indent === "tab") return "\t";
  return "  ";
}

function isWhitespaceOnly(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (
      ch !== " " &&
      ch !== "\t" &&
      ch !== "\n" &&
      ch !== "\r" &&
      ch !== "\f"
    ) {
      return false;
    }
  }
  return true;
}

function collapseToSingleSpaces(text: string): string {
  return text.replace(/[ \t\r\n\f]+/g, " ");
}

function normalizeLineEndingsToLf(text: string): string {
  return text.replace(/\r\n|\r/g, "\n");
}

function serializeAttribute(
  attr: HtmlAttribute,
  quoteMode: HtmlAttributeQuoteMode,
): string {
  if (!attr.hasValue) {
    return attr.name;
  }

  if (quoteMode === "double") {
    if (!attr.value.includes('"')) {
      return `${attr.name}="${attr.value}"`;
    }
    // Safe fallback when value itself contains a double quote: keep original or single quote
    if (attr.quote === "'") {
      return `${attr.name}='${attr.value}'`;
    }
    if (!attr.value.includes("'")) {
      return `${attr.name}='${attr.value}'`;
    }
  }

  if (attr.quote === '"') {
    return `${attr.name}="${attr.value}"`;
  }
  if (attr.quote === "'") {
    return `${attr.name}='${attr.value}'`;
  }
  return `${attr.name}=${attr.value}`;
}

function serializeOpenTag(
  el: HtmlElementNode,
  depth: number,
  indentUnit: string,
  voidSlash: HtmlVoidSlashMode,
  attributeWrap: HtmlAttributeWrapMode,
  attributeQuotes: HtmlAttributeQuoteMode,
  compact: boolean,
): string {
  const attrs = el.attributes.map((a) =>
    serializeAttribute(a, attributeQuotes),
  );

  let closing = ">";
  if (el.isForeign && el.selfClosing) {
    closing = compact ? "/>" : " />";
  } else if (el.isVoid) {
    if (voidSlash === "html5") {
      closing = ">";
    } else if (voidSlash === "xhtml") {
      closing = compact ? "/>" : " />";
    } else {
      closing = el.selfClosing ? (compact ? "/>" : " />") : ">";
    }
  }

  if (attrs.length === 0) {
    return `<${el.tagName}${closing}`;
  }

  if (!compact && attributeWrap === "multi-line" && attrs.length >= 2) {
    const attrIndent = indentUnit.repeat(depth + 1);
    const closeIndent = indentUnit.repeat(depth);
    return `<${el.tagName}\n${attrs.map((a) => `${attrIndent}${a}`).join("\n")}\n${closeIndent}${closing.trimStart()}`;
  }

  return `<${el.tagName} ${attrs.join(" ")}${closing}`;
}

function serializeCloseTag(el: HtmlElementNode): string {
  if (el.isVoid || (el.isForeign && el.selfClosing) || el.implicitlyClosed) {
    return "";
  }
  return `</${el.closingTagName ?? el.tagName}>`;
}

function isInlineNode(node: HtmlNode): boolean {
  if (node.type === "text") return !isWhitespaceOnly(node.value);
  if (node.type === "element") {
    return HTML_INLINE_ELEMENTS.has(node.lowerName);
  }
  return false;
}

function isWhitespaceSensitiveElement(el: HtmlElementNode): boolean {
  return HTML_WHITESPACE_SENSITIVE_ELEMENTS.has(el.lowerName);
}

/**
 * Determine whether an element should format its children inline (preserving
 * mixed-content spacing without inserting structural newlines).
 */
function shouldFormatChildrenInline(el: HtmlElementNode): boolean {
  if (el.children.length === 0) return true;
  if (isWhitespaceSensitiveElement(el)) return true;

  let hasMeaningfulText = false;
  let hasInlineChild = false;
  let hasBlockElement = false;
  let hasComment = false;

  for (const child of el.children) {
    if (child.type === "text") {
      if (!isWhitespaceOnly(child.value)) {
        hasMeaningfulText = true;
      }
    } else if (child.type === "element") {
      if (HTML_INLINE_ELEMENTS.has(child.lowerName)) {
        hasInlineChild = true;
      } else {
        hasBlockElement = true;
      }
    } else if (child.type === "comment") {
      hasComment = true;
    }
  }

  if (hasMeaningfulText) return true;
  // Keep inline containers (e.g. <a><span>Click</span></a>) inline to avoid adding spaces
  if (
    HTML_INLINE_ELEMENTS.has(el.lowerName) &&
    hasInlineChild &&
    !hasBlockElement &&
    !hasComment
  ) {
    return true;
  }
  return false;
}

/**
 * Serialize a subtree verbatim (used inside <pre>, <code>, <textarea>, <script>, <style>, etc.).
 */
function serializeVerbatim(
  nodes: HtmlNode[],
  voidSlash: HtmlVoidSlashMode,
  attributeQuotes: HtmlAttributeQuoteMode,
): string {
  let out = "";
  for (const node of nodes) {
    if (node.type === "text") {
      out += normalizeLineEndingsToLf(node.value);
    } else if (
      node.type === "comment" ||
      node.type === "doctype" ||
      node.type === "cdata"
    ) {
      out += normalizeLineEndingsToLf(node.raw);
    } else if (node.type === "element") {
      out += serializeOpenTag(
        node,
        0,
        "",
        voidSlash,
        "single-line",
        attributeQuotes,
        false,
      );
      if (node.children.length > 0) {
        out += serializeVerbatim(node.children, voidSlash, attributeQuotes);
      }
      out += serializeCloseTag(node);
    }
  }
  return out;
}

/**
 * Serialize inline/mixed content preserving single-space boundaries and nested
 * whitespace-sensitive elements verbatim.
 */
function serializeInlineChildren(
  nodes: HtmlNode[],
  options: HtmlFormatOptions,
  trimEdges: boolean,
): string {
  const parts: string[] = [];
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    if (node.type === "text") {
      let text = collapseToSingleSpaces(node.value);
      if (trimEdges && i === 0) {
        text = text.replace(/^ +/, "");
      }
      if (trimEdges && i === nodes.length - 1) {
        text = text.replace(/ +$/, "");
      }
      if (text.length > 0) {
        parts.push(text);
      }
    } else if (
      node.type === "comment" ||
      node.type === "doctype" ||
      node.type === "cdata"
    ) {
      parts.push(normalizeLineEndingsToLf(node.raw));
    } else if (node.type === "element") {
      const open = serializeOpenTag(
        node,
        0,
        "",
        options.voidSlash,
        "single-line",
        options.attributeQuotes,
        false,
      );
      const close = serializeCloseTag(node);
      if (node.children.length === 0) {
        parts.push(`${open}${close}`);
      } else if (isWhitespaceSensitiveElement(node)) {
        const inner = serializeVerbatim(
          node.children,
          options.voidSlash,
          options.attributeQuotes,
        );
        parts.push(`${open}${inner}${close}`);
      } else {
        const inner = serializeInlineChildren(node.children, options, false);
        parts.push(`${open}${inner}${close}`);
      }
    }
  }
  return parts.join("");
}

function formatNodeList(
  nodes: HtmlNode[],
  depth: number,
  indentUnit: string,
  options: HtmlFormatOptions,
): string[] {
  const lines: string[] = [];
  const prefix = indentUnit.repeat(depth);

  // Check if this list itself is a top-level mixed inline fragment (e.g. "Hello <b>world</b>")
  const hasMeaningfulText = nodes.some(
    (n) => n.type === "text" && !isWhitespaceOnly(n.value),
  );
  const hasBlockElement = nodes.some(
    (n) => n.type === "element" && !HTML_INLINE_ELEMENTS.has(n.lowerName),
  );
  if (hasMeaningfulText && !hasBlockElement) {
    const inlineStr = serializeInlineChildren(nodes, options, true);
    if (inlineStr.length > 0) {
      lines.push(`${prefix}${inlineStr}`);
    }
    return lines;
  }

  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];

    if (node.type === "text") {
      if (isWhitespaceOnly(node.value)) continue;
      const collapsed = collapseToSingleSpaces(node.value).trim();
      if (collapsed.length > 0) {
        lines.push(`${prefix}${collapsed}`);
      }
      continue;
    }

    if (node.type === "doctype" || node.type === "cdata") {
      lines.push(`${prefix}${normalizeLineEndingsToLf(node.raw)}`);
      continue;
    }

    if (node.type === "comment") {
      const rawLines = normalizeLineEndingsToLf(node.raw).split("\n");
      if (rawLines.length === 1) {
        lines.push(`${prefix}${rawLines[0]}`);
      } else {
        lines.push(`${prefix}${rawLines[0]}`);
        for (let r = 1; r < rawLines.length; r += 1) {
          lines.push(rawLines[r]);
        }
      }
      continue;
    }

    // Element node
    const open = serializeOpenTag(
      node,
      depth,
      indentUnit,
      options.voidSlash,
      options.attributeWrap,
      options.attributeQuotes,
      false,
    );
    const close = serializeCloseTag(node);

    // Void, foreign self-closing, or empty element
    if (
      node.isVoid ||
      (node.isForeign && node.selfClosing) ||
      node.children.length === 0
    ) {
      lines.push(`${prefix}${open}${close}`);
      continue;
    }

    // Whitespace-sensitive elements (<pre>, <code>, <textarea>, <script>, <style>, <xmp>, <listing>)
    if (isWhitespaceSensitiveElement(node)) {
      const verbatim = serializeVerbatim(
        node.children,
        options.voidSlash,
        options.attributeQuotes,
      );
      lines.push(`${prefix}${open}${verbatim}${close}`);
      continue;
    }

    // Inline / mixed content container (e.g. <p>Hello <b>world</b> !</p>)
    if (shouldFormatChildrenInline(node)) {
      const inlineContent = serializeInlineChildren(
        node.children,
        options,
        true,
      );
      lines.push(`${prefix}${open}${inlineContent}${close}`);
      continue;
    }

    // Block container with child elements/comments
    const childLines = formatNodeList(
      node.children,
      depth + 1,
      indentUnit,
      options,
    );
    if (childLines.length === 0) {
      lines.push(`${prefix}${open}${close}`);
    } else {
      lines.push(`${prefix}${open}`);
      for (const cl of childLines) {
        lines.push(cl);
      }
      if (close.length > 0) {
        lines.push(`${prefix}${close}`);
      }
    }
  }

  return lines;
}

export function formatHtmlNodes(
  nodes: HtmlNode[],
  options: HtmlFormatOptions,
): string {
  const indentUnit = getIndentUnit(options.indent);
  const lines = formatNodeList(nodes, 0, indentUnit, options);
  return lines.join("\n");
}

function shouldKeepCommentOnMinify(
  node: Extract<HtmlNode, { type: "comment" }>,
  mode: HtmlMinifyCommentMode,
): boolean {
  if (mode === "keep") return true;
  return node.kind === "conditional" || node.kind === "license";
}

function minifyNodeList(
  nodes: HtmlNode[],
  options: HtmlMinifyOptions,
  trimOuterEdges: boolean,
): string {
  // Filter out removable comments first so adjacent whitespace calculations see true neighbors
  const filtered: HtmlNode[] = [];
  for (const node of nodes) {
    if (
      node.type === "comment" &&
      !shouldKeepCommentOnMinify(node, options.minifyComments)
    ) {
      continue;
    }
    filtered.push(node);
  }

  const out: string[] = [];

  for (let i = 0; i < filtered.length; i += 1) {
    const node = filtered[i];

    if (node.type === "text") {
      const prev = i > 0 ? filtered[i - 1] : null;
      const next = i + 1 < filtered.length ? filtered[i + 1] : null;

      if (isWhitespaceOnly(node.value)) {
        // Keep a single space if sitting between two inline-bearing nodes so they never stick together
        const prevInline = prev !== null && isInlineNode(prev);
        const nextInline = next !== null && isInlineNode(next);
        if (prevInline && nextInline) {
          out.push(" ");
        }
        continue;
      }

      let collapsed = collapseToSingleSpaces(node.value);
      // Trim leading whitespace if at edge of block container or immediately after a block/doctype/comment
      if (
        (trimOuterEdges && i === 0) ||
        (prev !== null && !isInlineNode(prev))
      ) {
        collapsed = collapsed.replace(/^ +/, "");
      }
      // Trim trailing whitespace if at edge of block container or immediately before a block/doctype/comment
      if (
        (trimOuterEdges && i === filtered.length - 1) ||
        (next !== null && !isInlineNode(next))
      ) {
        collapsed = collapsed.replace(/ +$/, "");
      }
      if (collapsed.length > 0) {
        out.push(collapsed);
      }
      continue;
    }

    if (
      node.type === "doctype" ||
      node.type === "cdata" ||
      node.type === "comment"
    ) {
      out.push(normalizeLineEndingsToLf(node.raw));
      continue;
    }

    // Element
    const open = serializeOpenTag(
      node,
      0,
      "",
      options.voidSlash,
      "single-line",
      options.attributeQuotes,
      true,
    );
    const close = serializeCloseTag(node);

    if (
      node.isVoid ||
      (node.isForeign && node.selfClosing) ||
      node.children.length === 0
    ) {
      out.push(`${open}${close}`);
      continue;
    }

    if (isWhitespaceSensitiveElement(node)) {
      const verbatim = serializeVerbatim(
        node.children,
        options.voidSlash,
        options.attributeQuotes,
      );
      out.push(`${open}${verbatim}${close}`);
      continue;
    }

    const isBlockContainer = !HTML_INLINE_ELEMENTS.has(node.lowerName);
    const inner = minifyNodeList(node.children, options, isBlockContainer);
    out.push(`${open}${inner}${close}`);
  }

  return out.join("");
}

export function minifyHtmlNodes(
  nodes: HtmlNode[],
  options: HtmlMinifyOptions,
): string {
  return minifyNodeList(nodes, options, true);
}
