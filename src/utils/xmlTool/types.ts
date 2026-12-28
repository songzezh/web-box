/**
 * @file Shared types, A-013 candidate limits, and A-016 testable whitelist
 * for T-27 XML Formatter / Minifier / Validator (FEAT-T-27).
 *
 * Pure TypeScript, zero UI dependencies, zero persistence, zero logging.
 */

export type XmlOperation = "format" | "minify" | "validate";

export type XmlIndent = 2 | 4;

export interface XmlPosition {
  /** 1-based line number (CRLF / LF / CR each count as one line break). */
  line: number;
  /** 1-based Unicode code-point column number (tab = 1 col, leading BOM = col 1). */
  column: number;
}

/**
 * A-013 candidate input and structural limits (unfrozen; pending target-device verification).
 */
export const XML_TOOL_LIMITS = {
  /** Maximum UTF-8 byte size of XML input (5 MiB candidate default). */
  maxInputBytes: 5 * 1024 * 1024,
  /** Maximum element nesting depth to guard against pathological trees. */
  maxDepth: 256,
  /** Maximum total AST nodes to guard against memory exhaustion. */
  maxNodes: 200_000,
  /** Maximum attributes allowed on a single element. */
  maxAttributesPerElement: 1_000,
} as const;

/**
 * A-016 explicit, displayable, and testable candidate whitelist for T-27.
 * Remains candidate (B-class) until Q-03 / A-013~A-016 are formally frozen.
 */
export const XML_CANDIDATE_WHITELIST = {
  standard: "XML 1.0" as const,
  indentOptions: [2, 4] as readonly XmlIndent[],
  defaultIndent: 2 as XmlIndent,
  lineEnding: "LF" as const,
  externalEntities: "blocked" as const,
  externalDtd: "blocked" as const,
  parameterEntities: "blocked" as const,
  customInternalEntities: "blocked" as const,
  externalXInclude: "blocked" as const,
  mixedContentWhitespace: "preserve" as const,
  xmlSpacePreserve: "preserve" as const,
  bomPolicy: "strip-with-notice" as const,
  predefinedEntities: ["&amp;", "&lt;", "&gt;", "&quot;", "&apos;"] as const,
  freezeStatus: "candidate-unfrozen" as const,
} as const;

export interface XmlCapabilities {
  textEncoder: boolean;
  parserEngine: boolean;
}

export interface XmlProcessOptions {
  operation: XmlOperation;
  indent?: XmlIndent;
  /** Optional A-013 overrides (primarily for boundary testing). */
  maxInputBytes?: number;
  maxDepth?: number;
  maxNodes?: number;
  maxAttributesPerElement?: number;
  /** Optional capability override (for capability-missing fault-injection tests). */
  capabilities?: Partial<XmlCapabilities>;
}

export type XmlErrorCategory =
  | "security"
  | "syntax"
  | "limit"
  | "empty"
  | "capability"
  | "runtime";

export type XmlErrorCode =
  | "INVALID_OPTIONS"
  | "CAPABILITY_UNAVAILABLE"
  | "EMPTY_INPUT"
  | "MISSING_XML_CONTENT"
  | "INPUT_TOO_LARGE"
  | "MAX_DEPTH_EXCEEDED"
  | "MAX_NODES_EXCEEDED"
  | "MAX_ATTRIBUTES_EXCEEDED"
  | "INVALID_RAW_SURROGATE"
  | "INVALID_XML_CHAR"
  | "XXE_EXTERNAL_ENTITY_BLOCKED"
  | "XXE_EXTERNAL_DTD_BLOCKED"
  | "XXE_PARAMETER_ENTITY_BLOCKED"
  | "XXE_CUSTOM_ENTITY_BLOCKED"
  | "XXE_EXTERNAL_XINCLUDE_BLOCKED"
  | "INVALID_XML_DECL"
  | "INVALID_PI"
  | "INVALID_COMMENT"
  | "INVALID_CDATA"
  | "INVALID_CDATA_END_IN_TEXT"
  | "INVALID_DOCTYPE"
  | "UNEXPECTED_CONTENT_OUTSIDE_ROOT"
  | "MULTIPLE_ROOT_ELEMENTS"
  | "MISSING_ROOT_ELEMENT"
  | "INVALID_TAG_NAME"
  | "UNCLOSED_TAG"
  | "MISMATCHED_CLOSING_TAG"
  | "UNCLOSED_ELEMENT"
  | "DUPLICATE_ATTRIBUTE"
  | "INVALID_ATTRIBUTE_SYNTAX"
  | "UNTERMINATED_ATTRIBUTE"
  | "UNESCAPED_AMPERSAND"
  | "UNDECLARED_ENTITY_REFERENCE"
  | "INVALID_CHAR_REFERENCE"
  | "RESOURCE_EXHAUSTED";

/**
 * Structured error contract. Never embeds raw user input, element names,
 * attribute values, or sensitive snippets.
 */
export interface XmlError {
  code: XmlErrorCode;
  category: XmlErrorCategory;
  position?: XmlPosition;
  actualBytes?: number;
  maxBytes?: number;
  maxDepth?: number;
  maxNodes?: number;
  maxAttributes?: number;
}

export type XmlWarningCode =
  | "BOM_STRIPPED"
  | "MIXED_CONTENT_PRESERVED"
  | "XML_SPACE_PRESERVED";

export interface XmlWarning {
  code: XmlWarningCode;
  count?: number;
}

export interface XmlAttribute {
  name: string;
  quote: '"' | "'";
  /** Raw attribute value text as written (entity references preserved verbatim). */
  rawValue: string;
}

export interface XmlDeclNode {
  type: "xml-decl";
  raw: string;
  version: string;
  encoding?: string;
  standalone?: string;
}

export interface XmlDoctypeNode {
  type: "doctype";
  name: string;
  raw: string;
}

export interface XmlCommentNode {
  type: "comment";
  content: string;
}

export interface XmlCdataNode {
  type: "cdata";
  content: string;
}

export interface XmlProcessingInstructionNode {
  type: "pi";
  target: string;
  data: string;
}

export interface XmlTextNode {
  type: "text";
  /** Raw text content as written (entity references preserved verbatim). */
  raw: string;
}

export interface XmlElementNode {
  type: "element";
  name: string;
  attributes: XmlAttribute[];
  selfClosing: boolean;
  children: XmlNode[];
  xmlSpace?: "preserve" | "default";
}

export type XmlNode =
  | XmlDeclNode
  | XmlDoctypeNode
  | XmlCommentNode
  | XmlCdataNode
  | XmlProcessingInstructionNode
  | XmlTextNode
  | XmlElementNode;

export interface XmlDocument {
  children: XmlNode[];
  rootElement: XmlElementNode;
  elementCount: number;
  maxDepthReached: number;
  mixedContentCount: number;
  xmlSpacePreserveCount: number;
}

export interface XmlDocumentStats {
  elementCount: number;
  maxDepth: number;
  mixedContentCount: number;
  xmlSpacePreserveCount: number;
}

export interface XmlProcessSuccess {
  ok: true;
  operation: XmlOperation;
  /** Present for `format` and `minify`; omitted for `validate`. */
  output?: string;
  bomIgnored: boolean;
  warnings: XmlWarning[];
  stats: XmlDocumentStats;
  inputBytes: number;
  outputBytes?: number;
}

export interface XmlProcessFailure {
  ok: false;
  operation: XmlOperation;
  bomIgnored: boolean;
  error: XmlError;
}

export type XmlProcessResult = XmlProcessSuccess | XmlProcessFailure;
