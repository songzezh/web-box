/**
 * @file Unified types, candidate whitelist (A-016), and resource limits (A-013)
 * for the merged T-31 + T-55 HTML / CSS / JS Formatter & Minifier tool.
 *
 * Pure in-memory local execution; never uses DOMParser, innerHTML, eval, or
 * new Function; never executes code or fetches external resources; never logs
 * user input/output; and never persists data.
 */
import type {
  HtmlAttributeQuoteMode,
  HtmlAttributeWrapMode,
  HtmlIndent,
  HtmlMinifyCommentMode,
  HtmlOptionalClosingMode,
  HtmlPosition,
  HtmlVoidSlashMode,
} from "../htmlTool/types.ts";

export type CodeLanguage = "html" | "css" | "js";

export type CodeOperation = "format" | "minify" | "validate";

export type CodeIndent = HtmlIndent;

export type CodeCommentMinifyMode = HtmlMinifyCommentMode;

export type CodePosition = HtmlPosition;

export interface CodeToolLimits {
  /** Candidate A-013 max UTF-8 input size in bytes (5 MiB). */
  maxInputBytes: number;
  /** Candidate A-013 max nesting depth for HTML tags / CSS blocks / JS delimiters. */
  maxDepth: number;
  /** Candidate A-013 max AST node count for HTML. */
  maxNodes: number;
  /** Candidate A-013 max token count for CSS / JS. */
  maxTokens: number;
  /** Threshold in bytes above which browser UI offloads to Web Worker. */
  workerThresholdBytes: number;
  /** Threshold in bytes above which output syntax highlighting degrades to plain text. */
  highlightThresholdBytes: number;
  /** Threshold in lines above which output syntax highlighting degrades to plain text. */
  highlightThresholdLines: number;
}

export const CODE_TOOL_LIMITS: Readonly<CodeToolLimits> = Object.freeze({
  maxInputBytes: 5 * 1024 * 1024,
  maxDepth: 256,
  maxNodes: 200_000,
  maxTokens: 500_000,
  workerThresholdBytes: 256 * 1024,
  highlightThresholdBytes: 256 * 1024,
  highlightThresholdLines: 10_000,
});

export const CODE_CANDIDATE_WHITELIST = Object.freeze({
  languages: ["html", "css", "js"] as readonly CodeLanguage[],
  defaultLanguage: "html" as CodeLanguage,
  operations: ["format", "minify", "validate"] as readonly CodeOperation[],
  indentOptions: ["2spaces", "4spaces", "tab"] as readonly CodeIndent[],
  defaultIndent: "2spaces" as CodeIndent,
  minifyCommentOptions: ["remove", "keep"] as readonly CodeCommentMinifyMode[],
  defaultMinifyComments: "remove" as CodeCommentMinifyMode,
  newline: "lf" as const,
  /** CSS-specific candidate option defaults */
  defaultCssPreserveEmptyLines: false,
  /** JS-specific candidate option defaults */
  defaultJsPreserveAsiNewlines: true,
});

export type CodeErrorCategory =
  | "empty"
  | "limit"
  | "syntax"
  | "capability"
  | "runtime";

export type CodeErrorCode =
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
  | "UNTERMINATED_STRING"
  | "UNTERMINATED_TEMPLATE"
  | "UNTERMINATED_REGEX"
  | "UNMATCHED_CLOSING_DELIMITER"
  | "UNCLOSED_DELIMITER"
  | "MAX_DEPTH_EXCEEDED"
  | "MAX_NODES_EXCEEDED"
  | "MAX_TOKENS_EXCEEDED"
  | "RUNTIME_ERROR";

export interface CodeError {
  code: CodeErrorCode;
  category: CodeErrorCategory;
  position?: CodePosition;
  actualBytes?: number;
  maxBytes?: number;
  maxDepth?: number;
  maxNodes?: number;
  maxTokens?: number;
  /** Safe delimiter symbol such as "}" or ")" (never user text). */
  delimiter?: string;
}

export type CodeWarningCode =
  | "OPTIONAL_CLOSING_TAG_OMITTED"
  | "JS_CONSERVATIVE_MINIFY"
  | "JS_ASI_NEWLINE_PRESERVED"
  | "CSS_CALC_SPACES_PRESERVED";

export interface CodeWarning {
  code: CodeWarningCode;
  position?: CodePosition;
  /** Safe tag name for HTML optional closing warning. */
  tagName?: string;
  /** Safe numeric count (e.g., preserved ASI newlines or calc expressions). */
  count?: number;
}

export interface CodeStats {
  language: CodeLanguage;
  /** HTML only */
  documentKind?: "document" | "fragment";
  /** HTML: elements; CSS: rules/at-rules; JS: statements */
  unitCount: number;
  /** HTML: AST nodes; CSS/JS: lexical tokens */
  tokenOrNodeCount: number;
  commentCount: number;
  maxDepth: number;
  durationMs: number;
}

export interface CodeCapabilities {
  available?: boolean;
  textEncoder: boolean;
  engineAvailable: boolean;
}

export interface CodeProcessOptions {
  language: CodeLanguage;
  operation: CodeOperation;
  indent?: CodeIndent;
  minifyComments?: CodeCommentMinifyMode;
  // HTML-specific options
  voidSlash?: HtmlVoidSlashMode;
  attributeWrap?: HtmlAttributeWrapMode;
  attributeQuotes?: HtmlAttributeQuoteMode;
  optionalClosingTags?: HtmlOptionalClosingMode;
  // JS-specific options
  jsPreserveAsiNewlines?: boolean;
  // Overrides for testing
  limits?: Partial<CodeToolLimits>;
  capabilitiesOverride?: Partial<CodeCapabilities>;
}

export interface CodeProcessSuccess {
  ok: true;
  language: CodeLanguage;
  operation: CodeOperation;
  bomIgnored: boolean;
  inputBytes: number;
  outputBytes?: number;
  output?: string;
  warnings: CodeWarning[];
  stats: CodeStats;
}

export interface CodeProcessFailure {
  ok: false;
  language: CodeLanguage;
  operation: CodeOperation;
  bomIgnored: boolean;
  inputBytes?: number;
  error: CodeError;
}

export type CodeProcessResult = CodeProcessSuccess | CodeProcessFailure;

export type CodeHighlightKind =
  | "plain"
  | "tag"
  | "attr-name"
  | "attr-value"
  | "comment"
  | "doctype"
  | "entity"
  | "punctuation"
  | "keyword"
  | "string"
  | "number"
  | "property"
  | "selector"
  | "operator"
  | "regex";

export interface CodeHighlightSegment {
  kind: CodeHighlightKind;
  text: string;
}

export function indentUnitString(indent: CodeIndent): string {
  if (indent === "4spaces") return "    ";
  if (indent === "tab") return "\t";
  return "  ";
}

/**
 * Scan for unpaired UTF-16 surrogates. Returns UTF-16 offset or -1 if valid.
 */
export function findUnpairedSurrogateOffset(text: string): number {
  for (let i = 0; i < text.length; i += 1) {
    const cu = text.charCodeAt(i);
    if (cu >= 0xd800 && cu <= 0xdbff) {
      if (i + 1 < text.length) {
        const next = text.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) {
          i += 1;
          continue;
        }
      }
      return i;
    }
    if (cu >= 0xdc00 && cu <= 0xdfff) {
      return i;
    }
  }
  return -1;
}
