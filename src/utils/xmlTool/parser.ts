/**
 * @file Self-hosted, zero-dependency, iterative XML 1.0 parser with hard XXE,
 * external DTD, parameter entity, custom internal entity (Billion Laughs), and
 * external XInclude blocking.
 *
 * Security & privacy invariants:
 * - Never performs network requests, built-in browser parser fallbacks, dynamic code execution, or logging.
 * - Never embeds raw user input or sensitive snippets in error objects.
 * - Comments (<!-- ... -->) and CDATA (<![CDATA[...]]>) are lexed accurately
 *   so literal text like "<!ENTITY SYSTEM" inside them is not false-flagged.
 */
import {
  BOM_CODE_UNIT,
  isHighSurrogate,
  isLowSurrogate,
} from "../jsonTool/position.ts";
import type {
  XmlAttribute,
  XmlDocument,
  XmlElementNode,
  XmlError,
  XmlErrorCategory,
  XmlErrorCode,
  XmlNode,
  XmlPosition,
} from "./types.ts";

const PREDEFINED_ENTITIES = new Set(["amp", "lt", "gt", "quot", "apos"]);
const XINCLUDE_NS = "http://www.w3.org/2001/XInclude";

export interface XmlParseLimits {
  maxInputBytes: number;
  maxDepth: number;
  maxNodes: number;
  maxAttributesPerElement: number;
}

export type XmlParseResult =
  | {
      ok: true;
      document: XmlDocument;
      bomIgnored: boolean;
      inputBytes: number;
    }
  | {
      ok: false;
      bomIgnored: boolean;
      error: XmlError;
    };

function makeError(
  code: XmlErrorCode,
  category: XmlErrorCategory,
  position?: XmlPosition,
  extra?: Partial<XmlError>,
): XmlError {
  return {
    code,
    category,
    ...(position ? { position } : {}),
    ...extra,
  };
}

/** XML 1.0 5th Ed. valid Char production (#x9 | #xA | #xD | [#x20-#xD7FF] | [#xE000-#xFFFD] | [#x10000-#x10FFFF]) */
export function isValidXmlChar(cp: number): boolean {
  return (
    cp === 0x09 ||
    cp === 0x0a ||
    cp === 0x0d ||
    (cp >= 0x20 && cp <= 0xd7ff) ||
    (cp >= 0xe000 && cp <= 0xfffd) ||
    (cp >= 0x10000 && cp <= 0x10ffff)
  );
}

/** XML 1.0 whitespace S ::= (#x20 | #x9 | #xD | #xA)+ */
export function isXmlWhitespaceCode(cu: number): boolean {
  return cu === 0x20 || cu === 0x09 || cu === 0x0d || cu === 0x0a;
}

export function isWhitespaceOnly(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    if (!isXmlWhitespaceCode(text.charCodeAt(i))) {
      return false;
    }
  }
  return true;
}

/** XML 1.0 5th Ed. NameStartChar */
function isNameStartChar(cp: number): boolean {
  return (
    cp === 0x3a || // ':'
    (cp >= 0x41 && cp <= 0x5a) || // A-Z
    cp === 0x5f || // '_'
    (cp >= 0x61 && cp <= 0x7a) || // a-z
    (cp >= 0xc0 && cp <= 0xd6) ||
    (cp >= 0xd8 && cp <= 0xf6) ||
    (cp >= 0xf8 && cp <= 0x2ff) ||
    (cp >= 0x370 && cp <= 0x37d) ||
    (cp >= 0x37f && cp <= 0x1fff) ||
    (cp >= 0x200c && cp <= 0x200d) ||
    (cp >= 0x2070 && cp <= 0x218f) ||
    (cp >= 0x2c00 && cp <= 0x2fef) ||
    (cp >= 0x3001 && cp <= 0xd7ff) ||
    (cp >= 0xf900 && cp <= 0xfdcf) ||
    (cp >= 0xfdf0 && cp <= 0xfffd) ||
    (cp >= 0x10000 && cp <= 0xeffff)
  );
}

/** XML 1.0 5th Ed. NameChar */
function isNameChar(cp: number): boolean {
  return (
    isNameStartChar(cp) ||
    cp === 0x2d || // '-'
    cp === 0x2e || // '.'
    (cp >= 0x30 && cp <= 0x39) || // 0-9
    cp === 0xb7 ||
    (cp >= 0x0300 && cp <= 0x036f) ||
    (cp >= 0x203f && cp <= 0x2040)
  );
}

function isValidEncodingName(value: string): boolean {
  if (value.length === 0) return false;
  return /^[A-Za-z][A-Za-z0-9._-]*$/.test(value);
}

/**
 * Single-pass O(n) precheck for A-013 UTF-8 byte limit, empty/whitespace-only input,
 * leading U+FEFF BOM, unpaired UTF-16 surrogates, and illegal XML 1.0 control characters.
 */
function precheckXmlInput(
  source: string,
  maxInputBytes: number,
):
  | { ok: true; bomIgnored: boolean; inputBytes: number }
  | { ok: false; bomIgnored: boolean; error: XmlError } {
  const len = source.length;
  const bomIgnored = len > 0 && source.charCodeAt(0) === BOM_CODE_UNIT;

  if (len > maxInputBytes) {
    return {
      ok: false,
      bomIgnored,
      error: makeError("INPUT_TOO_LARGE", "limit", undefined, {
        actualBytes: len,
        maxBytes: maxInputBytes,
      }),
    };
  }

  if (len === 0) {
    return {
      ok: false,
      bomIgnored: false,
      error: makeError("EMPTY_INPUT", "empty"),
    };
  }

  let utf8Bytes = 0;
  let line = 1;
  let column = 1;
  let hasNonWhitespaceAfterBom = false;

  for (let i = 0; i < len; ) {
    const cu = source.charCodeAt(i);
    let cp: number;
    let step = 1;

    if (isHighSurrogate(cu)) {
      if (i + 1 < len && isLowSurrogate(source.charCodeAt(i + 1))) {
        const low = source.charCodeAt(i + 1);
        cp = ((cu - 0xd800) << 10) + (low - 0xdc00) + 0x10000;
        utf8Bytes += 4;
        step = 2;
      } else {
        return {
          ok: false,
          bomIgnored,
          error: makeError("INVALID_RAW_SURROGATE", "syntax", { line, column }),
        };
      }
    } else if (isLowSurrogate(cu)) {
      return {
        ok: false,
        bomIgnored,
        error: makeError("INVALID_RAW_SURROGATE", "syntax", { line, column }),
      };
    } else {
      cp = cu;
      if (cu <= 0x7f) {
        utf8Bytes += 1;
      } else if (cu <= 0x7ff) {
        utf8Bytes += 2;
      } else {
        utf8Bytes += 3;
      }
    }

    if (utf8Bytes > maxInputBytes) {
      return {
        ok: false,
        bomIgnored,
        error: makeError("INPUT_TOO_LARGE", "limit", undefined, {
          actualBytes: utf8Bytes,
          maxBytes: maxInputBytes,
        }),
      };
    }

    if (!isValidXmlChar(cp)) {
      return {
        ok: false,
        bomIgnored,
        error: makeError("INVALID_XML_CHAR", "syntax", { line, column }),
      };
    }

    if (!(i === 0 && bomIgnored) && !isXmlWhitespaceCode(cu)) {
      hasNonWhitespaceAfterBom = true;
    }

    if (cu === 0x0d) {
      if (i + 1 < len && source.charCodeAt(i + 1) === 0x0a) {
        utf8Bytes += 1;
        if (utf8Bytes > maxInputBytes) {
          return {
            ok: false,
            bomIgnored,
            error: makeError("INPUT_TOO_LARGE", "limit", undefined, {
              actualBytes: utf8Bytes,
              maxBytes: maxInputBytes,
            }),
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
      i += step;
      column += 1;
    }
  }

  if (!hasNonWhitespaceAfterBom) {
    return {
      ok: false,
      bomIgnored,
      error: makeError("MISSING_XML_CONTENT", "empty", { line, column }),
    };
  }

  return { ok: true, bomIgnored, inputBytes: utf8Bytes };
}

/**
 * Determine whether an element contains mixed content (at least one child element
 * and at least one non-whitespace text or CDATA node).
 */
export function isMixedContentElement(element: XmlElementNode): boolean {
  let hasElementChild = false;
  let hasNonWhitespaceText = false;
  for (const child of element.children) {
    if (child.type === "element") {
      hasElementChild = true;
    } else if (child.type === "text" && !isWhitespaceOnly(child.raw)) {
      hasNonWhitespaceText = true;
    } else if (child.type === "cdata" && !isWhitespaceOnly(child.content)) {
      hasNonWhitespaceText = true;
    }
    if (hasElementChild && hasNonWhitespaceText) {
      return true;
    }
  }
  return false;
}

class XmlScanner {
  readonly source: string;
  readonly len: number;
  index = 0;
  line = 1;
  column = 1;

  constructor(source: string, skipBom: boolean) {
    this.source = source;
    this.len = source.length;
    if (skipBom && this.len > 0 && source.charCodeAt(0) === BOM_CODE_UNIT) {
      this.index = 1;
      this.column = 2;
    }
  }

  pos(): XmlPosition {
    return { line: this.line, column: this.column };
  }

  isEof(): boolean {
    return this.index >= this.len;
  }

  startsWith(literal: string): boolean {
    return this.source.startsWith(literal, this.index);
  }

  peekCodePoint(): number {
    if (this.index >= this.len) return -1;
    const cu = this.source.charCodeAt(this.index);
    if (isHighSurrogate(cu) && this.index + 1 < this.len) {
      const low = this.source.charCodeAt(this.index + 1);
      if (isLowSurrogate(low)) {
        return ((cu - 0xd800) << 10) + (low - 0xdc00) + 0x10000;
      }
    }
    return cu;
  }

  advanceOne(): void {
    if (this.index >= this.len) return;
    const cu = this.source.charCodeAt(this.index);
    if (cu === 0x0d) {
      if (
        this.index + 1 < this.len &&
        this.source.charCodeAt(this.index + 1) === 0x0a
      ) {
        this.index += 2;
      } else {
        this.index += 1;
      }
      this.line += 1;
      this.column = 1;
    } else if (cu === 0x0a) {
      this.index += 1;
      this.line += 1;
      this.column = 1;
    } else if (isHighSurrogate(cu) && this.index + 1 < this.len) {
      this.index += 2;
      this.column += 1;
    } else {
      this.index += 1;
      this.column += 1;
    }
  }

  advanceCount(codeUnits: number): void {
    const target = Math.min(this.len, this.index + codeUnits);
    while (this.index < target) {
      this.advanceOne();
    }
  }

  skipWhitespace(): boolean {
    const start = this.index;
    while (
      this.index < this.len &&
      isXmlWhitespaceCode(this.source.charCodeAt(this.index))
    ) {
      this.advanceOne();
    }
    return this.index > start;
  }

  readName(): string | null {
    const start = this.index;
    const first = this.peekCodePoint();
    if (first < 0 || !isNameStartChar(first)) {
      return null;
    }
    this.advanceOne();
    while (this.index < this.len) {
      const cp = this.peekCodePoint();
      if (cp < 0 || !isNameChar(cp)) break;
      this.advanceOne();
    }
    return this.source.slice(start, this.index);
  }
}

/**
 * Validate an XML entity or character reference starting at `&` (already checked).
 * Advances `scanner` past the closing `;` on success, or returns an XmlError.
 */
function validateEntityReference(scanner: XmlScanner): XmlError | null {
  const ampPos = scanner.pos();
  scanner.advanceOne(); // consume '&'
  if (scanner.isEof()) {
    return makeError("UNESCAPED_AMPERSAND", "syntax", ampPos);
  }

  // Character reference: &#123; or &#x1F600;
  if (scanner.source.charCodeAt(scanner.index) === 0x23) {
    scanner.advanceOne(); // consume '#'
    if (scanner.isEof()) {
      return makeError("INVALID_CHAR_REFERENCE", "syntax", ampPos);
    }
    let radix = 10;
    if (scanner.source.charCodeAt(scanner.index) === 0x78) {
      // 'x' (XML 1.0 requires lowercase 'x')
      radix = 16;
      scanner.advanceOne();
    }
    const digitStart = scanner.index;
    while (!scanner.isEof()) {
      const cu = scanner.source.charCodeAt(scanner.index);
      if (cu === 0x3b) break; // ';'
      const isDigit =
        radix === 10
          ? cu >= 0x30 && cu <= 0x39
          : (cu >= 0x30 && cu <= 0x39) ||
            (cu >= 0x41 && cu <= 0x46) ||
            (cu >= 0x61 && cu <= 0x66);
      if (!isDigit) {
        return makeError("INVALID_CHAR_REFERENCE", "syntax", ampPos);
      }
      scanner.advanceOne();
    }
    const digits = scanner.source.slice(digitStart, scanner.index);
    if (
      digits.length === 0 ||
      scanner.isEof() ||
      scanner.source.charCodeAt(scanner.index) !== 0x3b
    ) {
      return makeError("INVALID_CHAR_REFERENCE", "syntax", ampPos);
    }
    scanner.advanceOne(); // consume ';'

    // Avoid huge digit strings overflowing; max valid Unicode is 0x10FFFF (7 dec / 6 hex digits)
    const trimmed = digits.replace(/^0+/, "") || "0";
    if (trimmed.length > 8) {
      return makeError("INVALID_CHAR_REFERENCE", "syntax", ampPos);
    }
    const cp = Number.parseInt(trimmed, radix);
    if (!Number.isFinite(cp) || !isValidXmlChar(cp)) {
      return makeError("INVALID_CHAR_REFERENCE", "syntax", ampPos);
    }
    return null;
  }

  // Named entity reference: &Name;
  const name = scanner.readName();
  if (!name) {
    return makeError("UNESCAPED_AMPERSAND", "syntax", ampPos);
  }
  if (scanner.isEof() || scanner.source.charCodeAt(scanner.index) !== 0x3b) {
    return makeError("UNESCAPED_AMPERSAND", "syntax", ampPos);
  }
  scanner.advanceOne(); // consume ';'

  if (!PREDEFINED_ENTITIES.has(name)) {
    return makeError("UNDECLARED_ENTITY_REFERENCE", "syntax", ampPos);
  }
  return null;
}

/**
 * Parse and validate an XML declaration `<?xml ...?>`.
 */
function parseXmlDeclaration(
  scanner: XmlScanner,
): { ok: true; node: XmlNode } | { ok: false; error: XmlError } {
  const startPos = scanner.pos();
  const startIndex = scanner.index;
  scanner.advanceCount(5); // consume '<?xml'

  if (!scanner.skipWhitespace()) {
    return {
      ok: false,
      error: makeError("INVALID_XML_DECL", "syntax", startPos),
    };
  }

  let version: string | undefined;
  let encoding: string | undefined;
  let standalone: string | undefined;
  let stage = 0; // 0 = expect version, 1 = expect encoding/standalone/end, 2 = expect standalone/end, 3 = expect end

  while (!scanner.isEof() && !scanner.startsWith("?>")) {
    const attrPos = scanner.pos();
    const attrName = scanner.readName();
    if (!attrName) {
      return {
        ok: false,
        error: makeError("INVALID_XML_DECL", "syntax", attrPos),
      };
    }

    scanner.skipWhitespace();
    if (scanner.isEof() || scanner.source.charCodeAt(scanner.index) !== 0x3d) {
      return {
        ok: false,
        error: makeError("INVALID_XML_DECL", "syntax", scanner.pos()),
      };
    }
    scanner.advanceOne(); // '='
    scanner.skipWhitespace();

    if (scanner.isEof()) {
      return {
        ok: false,
        error: makeError("INVALID_XML_DECL", "syntax", attrPos),
      };
    }
    const quoteCu = scanner.source.charCodeAt(scanner.index);
    if (quoteCu !== 0x22 && quoteCu !== 0x27) {
      return {
        ok: false,
        error: makeError("INVALID_XML_DECL", "syntax", scanner.pos()),
      };
    }
    scanner.advanceOne();
    const valStart = scanner.index;
    while (
      !scanner.isEof() &&
      scanner.source.charCodeAt(scanner.index) !== quoteCu
    ) {
      scanner.advanceOne();
    }
    if (scanner.isEof()) {
      return {
        ok: false,
        error: makeError("INVALID_XML_DECL", "syntax", attrPos),
      };
    }
    const value = scanner.source.slice(valStart, scanner.index);
    scanner.advanceOne(); // closing quote

    if (attrName === "version" && stage === 0) {
      if (!/^1\.[0-9]+$/.test(value)) {
        return {
          ok: false,
          error: makeError("INVALID_XML_DECL", "syntax", attrPos),
        };
      }
      version = value;
      stage = 1;
    } else if (attrName === "encoding" && stage === 1) {
      if (!isValidEncodingName(value)) {
        return {
          ok: false,
          error: makeError("INVALID_XML_DECL", "syntax", attrPos),
        };
      }
      encoding = value;
      stage = 2;
    } else if (attrName === "standalone" && (stage === 1 || stage === 2)) {
      if (value !== "yes" && value !== "no") {
        return {
          ok: false,
          error: makeError("INVALID_XML_DECL", "syntax", attrPos),
        };
      }
      standalone = value;
      stage = 3;
    } else {
      return {
        ok: false,
        error: makeError("INVALID_XML_DECL", "syntax", attrPos),
      };
    }

    const hadSpace = scanner.skipWhitespace();
    if (!scanner.startsWith("?>") && !hadSpace) {
      return {
        ok: false,
        error: makeError("INVALID_XML_DECL", "syntax", scanner.pos()),
      };
    }
  }

  if (!version || !scanner.startsWith("?>")) {
    return {
      ok: false,
      error: makeError("INVALID_XML_DECL", "syntax", startPos),
    };
  }
  scanner.advanceCount(2); // consume '?>'

  return {
    ok: true,
    node: {
      type: "xml-decl",
      raw: scanner.source.slice(startIndex, scanner.index),
      version,
      ...(encoding !== undefined ? { encoding } : {}),
      ...(standalone !== undefined ? { standalone } : {}),
    },
  };
}

/**
 * Parse a DOCTYPE declaration with strict XXE / external DTD / custom entity hard blocking.
 */
function parseDoctypeWithSecurityBlock(
  scanner: XmlScanner,
): { ok: true; node: XmlNode } | { ok: false; error: XmlError } {
  const startPos = scanner.pos();
  const startIndex = scanner.index;
  scanner.advanceCount(9); // consume '<!DOCTYPE'

  if (!scanner.skipWhitespace()) {
    return {
      ok: false,
      error: makeError("INVALID_DOCTYPE", "syntax", startPos),
    };
  }

  const name = scanner.readName();
  if (!name) {
    return {
      ok: false,
      error: makeError("INVALID_DOCTYPE", "syntax", scanner.pos()),
    };
  }

  scanner.skipWhitespace();

  // Check for external DTD keywords SYSTEM or PUBLIC
  if (!scanner.isEof()) {
    const restUpper = scanner.source
      .slice(scanner.index, scanner.index + 7)
      .toUpperCase();
    if (
      (restUpper.startsWith("SYSTEM") &&
        (scanner.index + 6 >= scanner.len ||
          isXmlWhitespaceCode(scanner.source.charCodeAt(scanner.index + 6)))) ||
      (restUpper.startsWith("PUBLIC") &&
        (scanner.index + 6 >= scanner.len ||
          isXmlWhitespaceCode(scanner.source.charCodeAt(scanner.index + 6))))
    ) {
      return {
        ok: false,
        error: makeError("XXE_EXTERNAL_DTD_BLOCKED", "security", scanner.pos()),
      };
    }
  }

  // Check for internal DTD subset `[ ... ]`
  if (!scanner.isEof() && scanner.source.charCodeAt(scanner.index) === 0x5b) {
    scanner.advanceOne(); // consume '['
    while (!scanner.isEof()) {
      scanner.skipWhitespace();
      if (scanner.isEof()) {
        return {
          ok: false,
          error: makeError("INVALID_DOCTYPE", "syntax", startPos),
        };
      }
      const cu = scanner.source.charCodeAt(scanner.index);
      if (cu === 0x5d) {
        // ']'
        scanner.advanceOne();
        break;
      }
      // Comment inside DTD subset
      if (scanner.startsWith("<!--")) {
        const cPos = scanner.pos();
        scanner.advanceCount(4);
        const endIdx = scanner.source.indexOf("-->", scanner.index);
        if (endIdx < 0) {
          return {
            ok: false,
            error: makeError("INVALID_COMMENT", "syntax", cPos),
          };
        }
        scanner.advanceCount(endIdx - scanner.index + 3);
        continue;
      }
      // Parameter entity reference `%name;`
      if (cu === 0x25) {
        return {
          ok: false,
          error: makeError(
            "XXE_PARAMETER_ENTITY_BLOCKED",
            "security",
            scanner.pos(),
          ),
        };
      }
      // Entity declaration `<!ENTITY ...>` (external, parameter, or custom internal)
      if (
        scanner.source.slice(scanner.index, scanner.index + 8).toUpperCase() ===
        "<!ENTITY"
      ) {
        const entityPos = scanner.pos();
        const closeIdx = scanner.source.indexOf(">", scanner.index);
        const slice =
          closeIdx >= 0
            ? scanner.source.slice(scanner.index, closeIdx + 1)
            : scanner.source.slice(scanner.index);
        if (/^<!ENTITY\s+%/i.test(slice)) {
          return {
            ok: false,
            error: makeError(
              "XXE_PARAMETER_ENTITY_BLOCKED",
              "security",
              entityPos,
            ),
          };
        }
        if (/\b(?:SYSTEM|PUBLIC)\b/i.test(slice)) {
          return {
            ok: false,
            error: makeError(
              "XXE_EXTERNAL_ENTITY_BLOCKED",
              "security",
              entityPos,
            ),
          };
        }
        return {
          ok: false,
          error: makeError("XXE_CUSTOM_ENTITY_BLOCKED", "security", entityPos),
        };
      }
      // Any other markup declaration in DTD subset (e.g. <!ELEMENT>, <!ATTLIST>, <!NOTATION>)
      if (scanner.startsWith("<!")) {
        const declPos = scanner.pos();
        const closeIdx = scanner.source.indexOf(">", scanner.index);
        if (closeIdx < 0) {
          return {
            ok: false,
            error: makeError("INVALID_DOCTYPE", "syntax", declPos),
          };
        }
        const declSlice = scanner.source.slice(scanner.index, closeIdx + 1);
        if (/\b(?:SYSTEM|PUBLIC)\b/i.test(declSlice)) {
          return {
            ok: false,
            error: makeError("XXE_EXTERNAL_DTD_BLOCKED", "security", declPos),
          };
        }
        scanner.advanceCount(closeIdx - scanner.index + 1);
        continue;
      }
      // Processing instruction inside DTD subset
      if (scanner.startsWith("<?")) {
        const piPos = scanner.pos();
        const closeIdx = scanner.source.indexOf("?>", scanner.index + 2);
        if (closeIdx < 0) {
          return {
            ok: false,
            error: makeError("INVALID_PI", "syntax", piPos),
          };
        }
        scanner.advanceCount(closeIdx - scanner.index + 2);
        continue;
      }

      return {
        ok: false,
        error: makeError("INVALID_DOCTYPE", "syntax", scanner.pos()),
      };
    }
    scanner.skipWhitespace();
  }

  if (scanner.isEof() || scanner.source.charCodeAt(scanner.index) !== 0x3e) {
    return {
      ok: false,
      error: makeError("INVALID_DOCTYPE", "syntax", scanner.pos()),
    };
  }
  scanner.advanceOne(); // consume '>'

  return {
    ok: true,
    node: {
      type: "doctype",
      name,
      raw: scanner.source.slice(startIndex, scanner.index),
    },
  };
}

/**
 * Check if an element is an XInclude directive with an external `href`.
 */
function isExternalXInclude(
  elementName: string,
  attributes: XmlAttribute[],
  nsStack: Array<Map<string, string>>,
): boolean {
  let hasHref = false;
  for (const attr of attributes) {
    if (attr.name === "href" && attr.rawValue.trim().length > 0) {
      hasHref = true;
      break;
    }
  }
  if (!hasHref) return false;

  const colonIdx = elementName.indexOf(":");
  if (colonIdx > 0) {
    const prefix = elementName.slice(0, colonIdx);
    const local = elementName.slice(colonIdx + 1);
    if (local !== "include") return false;
    if (prefix === "xi") return true;
    for (let i = nsStack.length - 1; i >= 0; i -= 1) {
      const uri = nsStack[i].get(prefix);
      if (uri !== undefined) {
        return uri === XINCLUDE_NS;
      }
    }
    return false;
  }

  if (elementName !== "include") return false;
  for (let i = nsStack.length - 1; i >= 0; i -= 1) {
    const uri = nsStack[i].get("");
    if (uri !== undefined) {
      return uri === XINCLUDE_NS;
    }
  }
  return false;
}

/**
 * Parse an XML 1.0 document iteratively with hard XXE / external resource blocking.
 */
export function parseXmlDocument(
  source: string,
  limits: XmlParseLimits,
): XmlParseResult {
  const precheck = precheckXmlInput(source, limits.maxInputBytes);
  if (!precheck.ok) {
    return {
      ok: false,
      bomIgnored: precheck.bomIgnored,
      error: precheck.error,
    };
  }

  const { bomIgnored, inputBytes } = precheck;
  const scanner = new XmlScanner(source, bomIgnored);

  const topLevelNodes: XmlNode[] = [];
  const elementStack: Array<{ node: XmlElementNode; openPos: XmlPosition }> =
    [];
  const nsStack: Array<Map<string, string>> = [];

  let rootElement: XmlElementNode | null = null;
  let hasDoctype = false;
  let totalNodes = 0;
  let elementCount = 0;
  let maxDepthReached = 0;

  const pushNode = (node: XmlNode): XmlError | null => {
    totalNodes += 1;
    if (totalNodes > limits.maxNodes) {
      return makeError("MAX_NODES_EXCEEDED", "limit", scanner.pos(), {
        maxNodes: limits.maxNodes,
      });
    }
    if (elementStack.length === 0) {
      topLevelNodes.push(node);
    } else {
      elementStack[elementStack.length - 1].node.children.push(node);
    }
    return null;
  };

  // Optional XML declaration MUST appear at the very start (after optional BOM, no leading whitespace)
  if (
    scanner.startsWith("<?xml") &&
    scanner.index + 5 < scanner.len &&
    (isXmlWhitespaceCode(scanner.source.charCodeAt(scanner.index + 5)) ||
      scanner.source.charCodeAt(scanner.index + 5) === 0x3f)
  ) {
    const declRes = parseXmlDeclaration(scanner);
    if (!declRes.ok) {
      return { ok: false, bomIgnored, error: declRes.error };
    }
    const err = pushNode(declRes.node);
    if (err) return { ok: false, bomIgnored, error: err };
  }

  while (!scanner.isEof()) {
    const cu = scanner.source.charCodeAt(scanner.index);

    if (cu !== 0x3c) {
      // Text content
      const textStart = scanner.index;
      const textStartPos = scanner.pos();

      if (elementStack.length === 0) {
        // Outside root element: only whitespace allowed
        while (
          !scanner.isEof() &&
          scanner.source.charCodeAt(scanner.index) !== 0x3c
        ) {
          if (!isXmlWhitespaceCode(scanner.source.charCodeAt(scanner.index))) {
            return {
              ok: false,
              bomIgnored,
              error: makeError(
                "UNEXPECTED_CONTENT_OUTSIDE_ROOT",
                "syntax",
                scanner.pos(),
              ),
            };
          }
          scanner.advanceOne();
        }
        continue;
      }

      // Inside an element: scan text until '<'
      while (
        !scanner.isEof() &&
        scanner.source.charCodeAt(scanner.index) !== 0x3c
      ) {
        const curCu = scanner.source.charCodeAt(scanner.index);
        if (curCu === 0x26) {
          // '&'
          const entErr = validateEntityReference(scanner);
          if (entErr) return { ok: false, bomIgnored, error: entErr };
          continue;
        }
        if (curCu === 0x5d && scanner.startsWith("]]>")) {
          return {
            ok: false,
            bomIgnored,
            error: makeError(
              "INVALID_CDATA_END_IN_TEXT",
              "syntax",
              scanner.pos(),
            ),
          };
        }
        scanner.advanceOne();
      }

      const rawText = scanner.source.slice(textStart, scanner.index);
      if (rawText.length > 0) {
        const err = pushNode({ type: "text", raw: rawText });
        if (err) {
          return {
            ok: false,
            bomIgnored,
            error: { ...err, position: textStartPos },
          };
        }
      }
      continue;
    }

    // Starts with '<'
    const tagStartPos = scanner.pos();

    // 1. Comment: <!-- ... -->
    if (scanner.startsWith("<!--")) {
      scanner.advanceCount(4);
      const bodyStart = scanner.index;
      let closed = false;
      while (!scanner.isEof()) {
        if (scanner.startsWith("-->")) {
          const content = scanner.source.slice(bodyStart, scanner.index);
          scanner.advanceCount(3);
          const err = pushNode({ type: "comment", content });
          if (err) return { ok: false, bomIgnored, error: err };
          closed = true;
          break;
        }
        if (scanner.startsWith("--")) {
          // XML 1.0 forbids '--' inside comments (including '--->')
          return {
            ok: false,
            bomIgnored,
            error: makeError("INVALID_COMMENT", "syntax", scanner.pos()),
          };
        }
        scanner.advanceOne();
      }
      if (!closed) {
        return {
          ok: false,
          bomIgnored,
          error: makeError("INVALID_COMMENT", "syntax", tagStartPos),
        };
      }
      continue;
    }

    // 2. CDATA: <![CDATA[ ... ]]>
    if (scanner.startsWith("<![CDATA[")) {
      if (elementStack.length === 0) {
        return {
          ok: false,
          bomIgnored,
          error: makeError("INVALID_CDATA", "syntax", tagStartPos),
        };
      }
      scanner.advanceCount(9);
      const bodyStart = scanner.index;
      const closeIdx = scanner.source.indexOf("]]>", scanner.index);
      if (closeIdx < 0) {
        return {
          ok: false,
          bomIgnored,
          error: makeError("INVALID_CDATA", "syntax", tagStartPos),
        };
      }
      const content = scanner.source.slice(bodyStart, closeIdx);
      scanner.advanceCount(closeIdx - scanner.index + 3);
      const err = pushNode({ type: "cdata", content });
      if (err) return { ok: false, bomIgnored, error: err };
      continue;
    }

    // 3. DOCTYPE (with XXE / external DTD / custom entity hard block)
    if (
      scanner.source.slice(scanner.index, scanner.index + 9).toUpperCase() ===
      "<!DOCTYPE"
    ) {
      if (elementStack.length > 0 || rootElement !== null || hasDoctype) {
        return {
          ok: false,
          bomIgnored,
          error: makeError("INVALID_DOCTYPE", "syntax", tagStartPos),
        };
      }
      const doctypeRes = parseDoctypeWithSecurityBlock(scanner);
      if (!doctypeRes.ok) {
        return { ok: false, bomIgnored, error: doctypeRes.error };
      }
      hasDoctype = true;
      const err = pushNode(doctypeRes.node);
      if (err) return { ok: false, bomIgnored, error: err };
      continue;
    }

    // 4. Stray <!ENTITY outside DOCTYPE (hard security block)
    if (
      scanner.source.slice(scanner.index, scanner.index + 8).toUpperCase() ===
      "<!ENTITY"
    ) {
      const slice = scanner.source.slice(scanner.index, scanner.index + 256);
      if (/^<!ENTITY\s+%/i.test(slice)) {
        return {
          ok: false,
          bomIgnored,
          error: makeError(
            "XXE_PARAMETER_ENTITY_BLOCKED",
            "security",
            tagStartPos,
          ),
        };
      }
      if (/\b(?:SYSTEM|PUBLIC)\b/i.test(slice)) {
        return {
          ok: false,
          bomIgnored,
          error: makeError(
            "XXE_EXTERNAL_ENTITY_BLOCKED",
            "security",
            tagStartPos,
          ),
        };
      }
      return {
        ok: false,
        bomIgnored,
        error: makeError("XXE_CUSTOM_ENTITY_BLOCKED", "security", tagStartPos),
      };
    }

    // 5. Processing instruction: <?target data?>
    if (scanner.startsWith("<?")) {
      scanner.advanceCount(2);
      const target = scanner.readName();
      if (!target) {
        return {
          ok: false,
          bomIgnored,
          error: makeError("INVALID_PI", "syntax", tagStartPos),
        };
      }
      if (target.toLowerCase() === "xml") {
        return {
          ok: false,
          bomIgnored,
          error: makeError("INVALID_XML_DECL", "syntax", tagStartPos),
        };
      }
      const hasWs = scanner.skipWhitespace();
      if (!hasWs && !scanner.startsWith("?>")) {
        return {
          ok: false,
          bomIgnored,
          error: makeError("INVALID_PI", "syntax", scanner.pos()),
        };
      }
      const dataStart = scanner.index;
      const closeIdx = scanner.source.indexOf("?>", scanner.index);
      if (closeIdx < 0) {
        return {
          ok: false,
          bomIgnored,
          error: makeError("INVALID_PI", "syntax", tagStartPos),
        };
      }
      const data = scanner.source.slice(dataStart, closeIdx);
      scanner.advanceCount(closeIdx - scanner.index + 2);
      const err = pushNode({ type: "pi", target, data });
      if (err) return { ok: false, bomIgnored, error: err };
      continue;
    }

    // 6. Closing tag: </Name>
    if (scanner.startsWith("</")) {
      scanner.advanceCount(2);
      const closeName = scanner.readName();
      if (!closeName) {
        return {
          ok: false,
          bomIgnored,
          error: makeError("INVALID_TAG_NAME", "syntax", scanner.pos()),
        };
      }
      scanner.skipWhitespace();
      if (
        scanner.isEof() ||
        scanner.source.charCodeAt(scanner.index) !== 0x3e
      ) {
        return {
          ok: false,
          bomIgnored,
          error: makeError("UNCLOSED_TAG", "syntax", tagStartPos),
        };
      }
      scanner.advanceOne(); // consume '>'

      if (elementStack.length === 0) {
        return {
          ok: false,
          bomIgnored,
          error: makeError("MISMATCHED_CLOSING_TAG", "syntax", tagStartPos),
        };
      }
      const top = elementStack[elementStack.length - 1];
      if (top.node.name !== closeName) {
        return {
          ok: false,
          bomIgnored,
          error: makeError("MISMATCHED_CLOSING_TAG", "syntax", tagStartPos),
        };
      }
      elementStack.pop();
      nsStack.pop();
      continue;
    }

    // 7. Opening or self-closing element tag: <Name attr="val" ...> or <Name .../>
    scanner.advanceOne(); // consume '<'
    const tagName = scanner.readName();
    if (!tagName) {
      return {
        ok: false,
        bomIgnored,
        error: makeError("INVALID_TAG_NAME", "syntax", tagStartPos),
      };
    }

    if (elementStack.length === 0 && rootElement !== null) {
      return {
        ok: false,
        bomIgnored,
        error: makeError("MULTIPLE_ROOT_ELEMENTS", "syntax", tagStartPos),
      };
    }

    const nextDepth = elementStack.length + 1;
    if (nextDepth > limits.maxDepth) {
      return {
        ok: false,
        bomIgnored,
        error: makeError("MAX_DEPTH_EXCEEDED", "limit", tagStartPos, {
          maxDepth: limits.maxDepth,
        }),
      };
    }
    if (nextDepth > maxDepthReached) {
      maxDepthReached = nextDepth;
    }

    const attributes: XmlAttribute[] = [];
    const seenAttrNames = new Set<string>();
    const currentNs = new Map<string, string>();
    let xmlSpace: "preserve" | "default" | undefined;
    let selfClosing = false;

    while (!scanner.isEof()) {
      const hadWs = scanner.skipWhitespace();
      if (scanner.isEof()) {
        return {
          ok: false,
          bomIgnored,
          error: makeError("UNCLOSED_TAG", "syntax", tagStartPos),
        };
      }
      const nextCu = scanner.source.charCodeAt(scanner.index);
      if (nextCu === 0x3e) {
        // '>'
        scanner.advanceOne();
        break;
      }
      if (scanner.startsWith("/>")) {
        selfClosing = true;
        scanner.advanceCount(2);
        break;
      }

      if (!hadWs) {
        return {
          ok: false,
          bomIgnored,
          error: makeError("INVALID_ATTRIBUTE_SYNTAX", "syntax", scanner.pos()),
        };
      }

      const attrPos = scanner.pos();
      const attrName = scanner.readName();
      if (!attrName) {
        return {
          ok: false,
          bomIgnored,
          error: makeError("INVALID_ATTRIBUTE_SYNTAX", "syntax", attrPos),
        };
      }
      if (seenAttrNames.has(attrName)) {
        return {
          ok: false,
          bomIgnored,
          error: makeError("DUPLICATE_ATTRIBUTE", "syntax", attrPos),
        };
      }
      seenAttrNames.add(attrName);

      if (attributes.length >= limits.maxAttributesPerElement) {
        return {
          ok: false,
          bomIgnored,
          error: makeError("MAX_ATTRIBUTES_EXCEEDED", "limit", attrPos, {
            maxAttributes: limits.maxAttributesPerElement,
          }),
        };
      }

      scanner.skipWhitespace();
      if (
        scanner.isEof() ||
        scanner.source.charCodeAt(scanner.index) !== 0x3d
      ) {
        return {
          ok: false,
          bomIgnored,
          error: makeError("INVALID_ATTRIBUTE_SYNTAX", "syntax", scanner.pos()),
        };
      }
      scanner.advanceOne(); // '='
      scanner.skipWhitespace();

      if (scanner.isEof()) {
        return {
          ok: false,
          bomIgnored,
          error: makeError("INVALID_ATTRIBUTE_SYNTAX", "syntax", attrPos),
        };
      }
      const quoteCu = scanner.source.charCodeAt(scanner.index);
      if (quoteCu !== 0x22 && quoteCu !== 0x27) {
        return {
          ok: false,
          bomIgnored,
          error: makeError("INVALID_ATTRIBUTE_SYNTAX", "syntax", scanner.pos()),
        };
      }
      const quote: '"' | "'" = quoteCu === 0x22 ? '"' : "'";
      scanner.advanceOne(); // opening quote
      const valStart = scanner.index;

      while (!scanner.isEof()) {
        const vCu = scanner.source.charCodeAt(scanner.index);
        if (vCu === quoteCu) break;
        if (vCu === 0x3c) {
          // '<' is forbidden in XML attribute values
          return {
            ok: false,
            bomIgnored,
            error: makeError(
              "INVALID_ATTRIBUTE_SYNTAX",
              "syntax",
              scanner.pos(),
            ),
          };
        }
        if (vCu === 0x26) {
          const entErr = validateEntityReference(scanner);
          if (entErr) return { ok: false, bomIgnored, error: entErr };
          continue;
        }
        scanner.advanceOne();
      }

      if (scanner.isEof()) {
        return {
          ok: false,
          bomIgnored,
          error: makeError("UNTERMINATED_ATTRIBUTE", "syntax", attrPos),
        };
      }

      const rawValue = scanner.source.slice(valStart, scanner.index);
      scanner.advanceOne(); // closing quote

      attributes.push({ name: attrName, quote, rawValue });

      if (attrName === "xml:space") {
        if (rawValue === "preserve" || rawValue === "default") {
          xmlSpace = rawValue;
        }
      } else if (attrName === "xmlns") {
        currentNs.set("", rawValue);
      } else if (attrName.startsWith("xmlns:")) {
        currentNs.set(attrName.slice(6), rawValue);
      }
    }

    // Security check: block external XInclude href
    nsStack.push(currentNs);
    if (isExternalXInclude(tagName, attributes, nsStack)) {
      return {
        ok: false,
        bomIgnored,
        error: makeError(
          "XXE_EXTERNAL_XINCLUDE_BLOCKED",
          "security",
          tagStartPos,
        ),
      };
    }

    const elemNode: XmlElementNode = {
      type: "element",
      name: tagName,
      attributes,
      selfClosing,
      children: [],
      ...(xmlSpace ? { xmlSpace } : {}),
    };

    const err = pushNode(elemNode);
    if (err) return { ok: false, bomIgnored, error: err };

    elementCount += 1;
    if (elementStack.length === 0) {
      rootElement = elemNode;
    }

    if (selfClosing) {
      nsStack.pop();
    } else {
      elementStack.push({ node: elemNode, openPos: tagStartPos });
    }
  }

  if (elementStack.length > 0) {
    const unclosed = elementStack[elementStack.length - 1];
    return {
      ok: false,
      bomIgnored,
      error: makeError("UNCLOSED_ELEMENT", "syntax", unclosed.openPos),
    };
  }

  if (!rootElement) {
    return {
      ok: false,
      bomIgnored,
      error: makeError("MISSING_ROOT_ELEMENT", "syntax", scanner.pos()),
    };
  }

  // Iterative traversal to count mixed-content and xml:space="preserve" elements
  let mixedContentCount = 0;
  let xmlSpacePreserveCount = 0;
  const walkStack: XmlElementNode[] = [rootElement];
  while (walkStack.length > 0) {
    const cur = walkStack.pop()!;
    if (cur.xmlSpace === "preserve") {
      xmlSpacePreserveCount += 1;
    }
    if (isMixedContentElement(cur)) {
      mixedContentCount += 1;
    }
    for (let i = cur.children.length - 1; i >= 0; i -= 1) {
      const child = cur.children[i];
      if (child.type === "element") {
        walkStack.push(child);
      }
    }
  }

  return {
    ok: true,
    bomIgnored,
    inputBytes,
    document: {
      children: topLevelNodes,
      rootElement,
      elementCount,
      maxDepthReached,
      mixedContentCount,
      xmlSpacePreserveCount,
    },
  };
}
