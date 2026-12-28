/**
 * @file Iterative XML 1.0 formatter and minifier (FEAT-T-27).
 *
 * Guarantees:
 * - Preserves XML declaration, DOCTYPE, comments, CDATA, processing instructions,
 *   attribute order/quotes/entities, and self-closing tags.
 * - Mixed-content elements (e.g. `<p>Hello <b>world</b> !</p>`) and
 *   `xml:space="preserve"` scopes NEVER have their text whitespace modified
 *   during formatting or minification.
 * - Format uses candidate whitelist indent (2 or 4 spaces) and LF (`\n`) line endings.
 * - Minify removes only insignificant inter-element whitespace in pure element containers.
 */
import { isMixedContentElement, isWhitespaceOnly } from "./parser.ts";
import type {
  XmlAttribute,
  XmlDocument,
  XmlElementNode,
  XmlIndent,
  XmlNode,
} from "./types.ts";

function serializeAttributes(attributes: XmlAttribute[]): string {
  if (attributes.length === 0) return "";
  let out = "";
  for (const attr of attributes) {
    out += ` ${attr.name}=${attr.quote}${attr.rawValue}${attr.quote}`;
  }
  return out;
}

function serializeLeafNode(node: Exclude<XmlNode, XmlElementNode>): string {
  switch (node.type) {
    case "xml-decl":
      return node.raw;
    case "doctype":
      return node.raw;
    case "comment":
      return `<!--${node.content}-->`;
    case "cdata":
      return `<![CDATA[${node.content}]]>`;
    case "pi":
      return node.data.length > 0
        ? `<?${node.target} ${node.data}?>`
        : `<?${node.target}?>`;
    case "text":
      return node.raw;
  }
}

/**
 * Serialize a subtree completely verbatim (used for mixed content and xml:space="preserve").
 * Iterative to avoid call-stack overflow on deep trees.
 */
function serializeVerbatim(root: XmlElementNode): string {
  const parts: string[] = [];
  type Frame =
    | { kind: "node"; node: XmlNode }
    | { kind: "close"; name: string };
  const stack: Frame[] = [{ kind: "node", node: root }];

  while (stack.length > 0) {
    const frame = stack.pop()!;
    if (frame.kind === "close") {
      parts.push(`</${frame.name}>`);
      continue;
    }
    const { node } = frame;
    if (node.type !== "element") {
      parts.push(serializeLeafNode(node));
      continue;
    }
    const attrs = serializeAttributes(node.attributes);
    if (node.selfClosing) {
      parts.push(`<${node.name}${attrs}/>`);
      continue;
    }
    parts.push(`<${node.name}${attrs}>`);
    stack.push({ kind: "close", name: node.name });
    for (let i = node.children.length - 1; i >= 0; i -= 1) {
      stack.push({ kind: "node", node: node.children[i] });
    }
  }
  return parts.join("");
}

/**
 * Determine if an element is a pure text/CDATA leaf container (no child elements,
 * comments, or PIs) so formatting keeps `<tag>text</tag>` on one line without altering text.
 */
function isInlineTextOnlyElement(element: XmlElementNode): boolean {
  if (element.children.length === 0) return true;
  for (const child of element.children) {
    if (child.type !== "text" && child.type !== "cdata") {
      return false;
    }
  }
  return true;
}

/**
 * Format an XML document with `indent` spaces and LF (`\n`) line endings.
 */
export function formatXmlDocument(
  document: XmlDocument,
  indent: XmlIndent = 2,
): string {
  const indentUnit = " ".repeat(indent);
  const lines: string[] = [];

  type Frame =
    | { kind: "node"; node: XmlNode; depth: number; preserveSpace: boolean }
    | { kind: "close"; name: string; depth: number };

  const stack: Frame[] = [];
  for (let i = document.children.length - 1; i >= 0; i -= 1) {
    stack.push({
      kind: "node",
      node: document.children[i],
      depth: 0,
      preserveSpace: false,
    });
  }

  while (stack.length > 0) {
    const frame = stack.pop()!;
    if (frame.kind === "close") {
      lines.push(`${indentUnit.repeat(frame.depth)}</${frame.name}>`);
      continue;
    }

    const { node, depth, preserveSpace } = frame;
    const prefix = indentUnit.repeat(depth);

    if (node.type !== "element") {
      if (node.type === "text" && isWhitespaceOnly(node.raw)) {
        continue;
      }
      lines.push(`${prefix}${serializeLeafNode(node)}`);
      continue;
    }

    const effectivePreserve =
      node.xmlSpace === "preserve"
        ? true
        : node.xmlSpace === "default"
          ? false
          : preserveSpace;

    // Self-closing tag
    if (node.selfClosing) {
      lines.push(
        `${prefix}<${node.name}${serializeAttributes(node.attributes)}/>`,
      );
      continue;
    }

    // Preserve verbatim: xml:space="preserve", mixed content, or text/CDATA-only leaf
    if (
      effectivePreserve ||
      isMixedContentElement(node) ||
      isInlineTextOnlyElement(node)
    ) {
      lines.push(`${prefix}${serializeVerbatim(node)}`);
      continue;
    }

    // Pure container element (only elements/comments/PIs + insignificant whitespace)
    lines.push(
      `${prefix}<${node.name}${serializeAttributes(node.attributes)}>`,
    );
    stack.push({ kind: "close", name: node.name, depth });

    for (let i = node.children.length - 1; i >= 0; i -= 1) {
      const child = node.children[i];
      if (child.type === "text" && isWhitespaceOnly(child.raw)) {
        continue;
      }
      stack.push({
        kind: "node",
        node: child,
        depth: depth + 1,
        preserveSpace: effectivePreserve,
      });
    }
  }

  return lines.join("\n");
}

/**
 * Minify an XML document by stripping ONLY insignificant inter-element whitespace
 * in pure element containers. Mixed content, `xml:space="preserve"`, leaf text,
 * CDATA, comments, attributes, and self-closing tags are preserved intact.
 */
export function minifyXmlDocument(document: XmlDocument): string {
  const parts: string[] = [];

  type Frame =
    | { kind: "node"; node: XmlNode; preserveSpace: boolean }
    | { kind: "close"; name: string };

  const stack: Frame[] = [];
  for (let i = document.children.length - 1; i >= 0; i -= 1) {
    stack.push({
      kind: "node",
      node: document.children[i],
      preserveSpace: false,
    });
  }

  while (stack.length > 0) {
    const frame = stack.pop()!;
    if (frame.kind === "close") {
      parts.push(`</${frame.name}>`);
      continue;
    }

    const { node, preserveSpace } = frame;
    if (node.type !== "element") {
      if (
        node.type === "text" &&
        !preserveSpace &&
        isWhitespaceOnly(node.raw)
      ) {
        continue;
      }
      parts.push(serializeLeafNode(node));
      continue;
    }

    const effectivePreserve =
      node.xmlSpace === "preserve"
        ? true
        : node.xmlSpace === "default"
          ? false
          : preserveSpace;

    if (node.selfClosing) {
      parts.push(`<${node.name}${serializeAttributes(node.attributes)}/>`);
      continue;
    }

    if (
      effectivePreserve ||
      isMixedContentElement(node) ||
      isInlineTextOnlyElement(node)
    ) {
      parts.push(serializeVerbatim(node));
      continue;
    }

    // Pure element container: strip insignificant whitespace-only text children
    parts.push(`<${node.name}${serializeAttributes(node.attributes)}>`);
    stack.push({ kind: "close", name: node.name });

    for (let i = node.children.length - 1; i >= 0; i -= 1) {
      const child = node.children[i];
      if (child.type === "text" && isWhitespaceOnly(child.raw)) {
        continue;
      }
      stack.push({
        kind: "node",
        node: child,
        preserveSpace: effectivePreserve,
      });
    }
  }

  return parts.join("");
}
