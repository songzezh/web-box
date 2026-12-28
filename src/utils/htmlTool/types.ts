/**
 * @file Core types, candidate whitelist (A-016), and resource limits (A-013)
 * for T-31 HTML Formatter / Minifier / Validator (FEAT-T-31).
 *
 * Pure in-memory local execution; never parses via DOMParser or innerHTML,
 * never executes scripts or fetches external resources, never logs user input,
 * and never persists data.
 */

export type HtmlOperation = "format" | "minify" | "validate";

export type HtmlIndent = "2spaces" | "4spaces" | "tab";

export type HtmlVoidSlashMode = "preserve" | "html5" | "xhtml";

export type HtmlAttributeWrapMode = "single-line" | "multi-line";

export type HtmlAttributeQuoteMode = "preserve" | "double";

export type HtmlMinifyCommentMode = "remove" | "keep";

export type HtmlOptionalClosingMode = "warn" | "error";

export type HtmlDocumentKind = "document" | "fragment";

export interface HtmlPosition {
  line: number;
  column: number;
}

export interface HtmlToolLimits {
  /** Candidate A-013 max UTF-8 input size in bytes (5 MiB). */
  maxInputBytes: number;
  /** Candidate A-013 max HTML element nesting depth. */
  maxDepth: number;
  /** Candidate A-013 max AST node count per invocation. */
  maxNodes: number;
  /** Threshold in bytes above which browser UI offloads to Web Worker. */
  workerThresholdBytes: number;
  /** Threshold in bytes above which output syntax highlighting degrades to plain text. */
  highlightThresholdBytes: number;
  /** Threshold in lines above which output syntax highlighting degrades to plain text. */
  highlightThresholdLines: number;
}

export const HTML_TOOL_LIMITS: Readonly<HtmlToolLimits> = Object.freeze({
  maxInputBytes: 5 * 1024 * 1024,
  maxDepth: 256,
  maxNodes: 200_000,
  workerThresholdBytes: 256 * 1024,
  highlightThresholdBytes: 256 * 1024,
  highlightThresholdLines: 10_000,
});

export const HTML_VOID_ELEMENTS: ReadonlySet<string> = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

export const HTML_RAW_TEXT_ELEMENTS: ReadonlySet<string> = new Set([
  "script",
  "style",
]);

export const HTML_ESCAPABLE_RAW_TEXT_ELEMENTS: ReadonlySet<string> = new Set([
  "textarea",
  "title",
]);

export const HTML_WHITESPACE_SENSITIVE_ELEMENTS: ReadonlySet<string> = new Set([
  "pre",
  "code",
  "textarea",
  "script",
  "style",
  "xmp",
  "listing",
]);

export const HTML_INLINE_ELEMENTS: ReadonlySet<string> = new Set([
  "a",
  "abbr",
  "b",
  "bdi",
  "bdo",
  "br",
  "cite",
  "code",
  "data",
  "del",
  "dfn",
  "em",
  "i",
  "ins",
  "kbd",
  "label",
  "mark",
  "q",
  "rp",
  "rt",
  "ruby",
  "s",
  "samp",
  "small",
  "span",
  "strong",
  "sub",
  "sup",
  "time",
  "u",
  "var",
  "wbr",
  "img",
  "input",
  "button",
  "select",
  "textarea",
  "svg",
  "math",
]);

export const HTML_OPTIONAL_CLOSING_ELEMENTS: ReadonlySet<string> = new Set([
  "p",
  "li",
  "dt",
  "dd",
  "option",
  "optgroup",
  "tr",
  "td",
  "th",
  "thead",
  "tbody",
  "tfoot",
  "colgroup",
  "rt",
  "rp",
]);

export const HTML_FOREIGN_ROOT_ELEMENTS: ReadonlySet<string> = new Set([
  "svg",
  "math",
]);

export interface HtmlCandidateWhitelist {
  readonly freezeStatus: "candidate-unfrozen";
  readonly indentOptions: readonly HtmlIndent[];
  readonly defaultIndent: HtmlIndent;
  readonly voidSlashOptions: readonly HtmlVoidSlashMode[];
  readonly defaultVoidSlash: HtmlVoidSlashMode;
  readonly attributeWrapOptions: readonly HtmlAttributeWrapMode[];
  readonly defaultAttributeWrap: HtmlAttributeWrapMode;
  readonly attributeQuoteOptions: readonly HtmlAttributeQuoteMode[];
  readonly defaultAttributeQuote: HtmlAttributeQuoteMode;
  readonly minifyCommentOptions: readonly HtmlMinifyCommentMode[];
  readonly defaultMinifyComments: HtmlMinifyCommentMode;
  readonly optionalClosingOptions: readonly HtmlOptionalClosingMode[];
  readonly defaultOptionalClosing: HtmlOptionalClosingMode;
  readonly voidElements: readonly string[];
  readonly rawTextElements: readonly string[];
  readonly escapableRawTextElements: readonly string[];
  readonly whitespaceSensitiveElements: readonly string[];
  readonly optionalClosingElements: readonly string[];
  readonly lineEnding: "LF";
  readonly preserveInlineScriptStyle: true;
  readonly executeHtml: false;
  readonly livePreview: false;
}

/**
 * Explicit B-class candidate whitelist (Q-03 / A-016) pending formal freeze.
 * Displayed in tool guide and verified in unit tests.
 */
export const HTML_CANDIDATE_WHITELIST: HtmlCandidateWhitelist = Object.freeze({
  freezeStatus: "candidate-unfrozen",
  indentOptions: Object.freeze(["2spaces", "4spaces", "tab"] as const),
  defaultIndent: "2spaces",
  voidSlashOptions: Object.freeze(["preserve", "html5", "xhtml"] as const),
  defaultVoidSlash: "preserve",
  attributeWrapOptions: Object.freeze(["single-line", "multi-line"] as const),
  defaultAttributeWrap: "single-line",
  attributeQuoteOptions: Object.freeze(["preserve", "double"] as const),
  defaultAttributeQuote: "preserve",
  minifyCommentOptions: Object.freeze(["remove", "keep"] as const),
  defaultMinifyComments: "remove",
  optionalClosingOptions: Object.freeze(["warn", "error"] as const),
  defaultOptionalClosing: "warn",
  voidElements: Object.freeze(Array.from(HTML_VOID_ELEMENTS)),
  rawTextElements: Object.freeze(Array.from(HTML_RAW_TEXT_ELEMENTS)),
  escapableRawTextElements: Object.freeze(
    Array.from(HTML_ESCAPABLE_RAW_TEXT_ELEMENTS),
  ),
  whitespaceSensitiveElements: Object.freeze(
    Array.from(HTML_WHITESPACE_SENSITIVE_ELEMENTS),
  ),
  optionalClosingElements: Object.freeze(
    Array.from(HTML_OPTIONAL_CLOSING_ELEMENTS),
  ),
  lineEnding: "LF",
  preserveInlineScriptStyle: true,
  executeHtml: false,
  livePreview: false,
});

export interface HtmlCapabilities {
  textEncoder: boolean;
  engineAvailable: boolean;
}

export interface HtmlProcessOptions {
  operation: HtmlOperation;
  indent?: HtmlIndent;
  voidSlash?: HtmlVoidSlashMode;
  attributeWrap?: HtmlAttributeWrapMode;
  attributeQuotes?: HtmlAttributeQuoteMode;
  minifyComments?: HtmlMinifyCommentMode;
  optionalClosingTags?: HtmlOptionalClosingMode;
  limits?: Partial<HtmlToolLimits>;
  capabilitiesOverride?: Partial<HtmlCapabilities>;
}

export type HtmlErrorCategory =
  | "empty"
  | "syntax"
  | "limit"
  | "capability"
  | "runtime";

export type HtmlErrorCode =
  | "EMPTY_INPUT"
  | "INPUT_TOO_LARGE"
  | "INVALID_RAW_SURROGATE"
  | "INVALID_OPTION"
  | "CAPABILITY_UNAVAILABLE"
  | "UNTERMINATED_COMMENT"
  | "UNTERMINATED_DOCTYPE"
  | "UNTERMINATED_CDATA"
  | "UNTERMINATED_ATTRIBUTE_QUOTE"
  | "UNTERMINATED_TAG"
  | "UNCLOSED_RAW_TEXT"
  | "MISMATCHED_CLOSING_TAG"
  | "STRAY_CLOSING_TAG"
  | "UNCLOSED_TAG"
  | "UNCLOSED_OPTIONAL_TAG"
  | "MAX_DEPTH_EXCEEDED"
  | "MAX_NODES_EXCEEDED"
  | "RUNTIME_ERROR";

/**
 * Structured error payload; strictly never carries raw user HTML snippets.
 */
export interface HtmlError {
  code: HtmlErrorCode;
  category: HtmlErrorCategory;
  position?: HtmlPosition;
  actualBytes?: number;
  maxBytes?: number;
  maxDepth?: number;
  maxNodes?: number;
}

export type HtmlWarningCode = "OPTIONAL_CLOSING_TAG_OMITTED";

export interface HtmlWarning {
  code: HtmlWarningCode;
  /** Safe lowercase HTML5 optional-closing tag name from whitelist (never arbitrary user content). */
  tagName: string;
  position: HtmlPosition;
}

export interface HtmlAttribute {
  name: string;
  hasValue: boolean;
  value: string;
  quote: '"' | "'" | "" | null;
}

export type HtmlCommentKind = "normal" | "conditional" | "license";

export type HtmlNode =
  | HtmlDoctypeNode
  | HtmlCommentNode
  | HtmlCdataNode
  | HtmlTextNode
  | HtmlElementNode;

export interface HtmlDoctypeNode {
  type: "doctype";
  raw: string;
  position: HtmlPosition;
}

export interface HtmlCommentNode {
  type: "comment";
  raw: string;
  kind: HtmlCommentKind;
  position: HtmlPosition;
}

export interface HtmlCdataNode {
  type: "cdata";
  raw: string;
  position: HtmlPosition;
}

export interface HtmlTextNode {
  type: "text";
  value: string;
  position: HtmlPosition;
}

export interface HtmlElementNode {
  type: "element";
  /** Original tag name preserving exact case (critical for <svg> / <math>). */
  tagName: string;
  /** Lowercased tag name for HTML5 classification. */
  lowerName: string;
  /** Original closing tag name when explicitly closed. */
  closingTagName?: string;
  attributes: HtmlAttribute[];
  selfClosing: boolean;
  isVoid: boolean;
  isForeign: boolean;
  isRawText: boolean;
  implicitlyClosed: boolean;
  children: HtmlNode[];
  position: HtmlPosition;
}

export interface HtmlStats {
  documentKind: HtmlDocumentKind;
  elementCount: number;
  nodeCount: number;
  commentCount: number;
  maxDepth: number;
  durationMs: number;
}

export interface HtmlProcessSuccess {
  ok: true;
  operation: HtmlOperation;
  bomIgnored: boolean;
  inputBytes: number;
  outputBytes?: number;
  output?: string;
  warnings: HtmlWarning[];
  stats: HtmlStats;
}

export interface HtmlProcessFailure {
  ok: false;
  operation: HtmlOperation;
  bomIgnored: boolean;
  inputBytes?: number;
  error: HtmlError;
}

export type HtmlProcessResult = HtmlProcessSuccess | HtmlProcessFailure;
