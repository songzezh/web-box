/**
 * @file Public entrypoint for T-31 HTML Formatter / Minifier / Validator (FEAT-T-31).
 * Pure local browser memory execution; never uses DOMParser or innerHTML, never
 * executes scripts or loads external resources, never logs user input/output,
 * and never persists data.
 */
import {
  getCodePointSelectionEnd,
  positionToUtf16Offset,
  utf16OffsetToPosition,
} from "../jsonTool/position.ts";
import { checkHtmlCapabilities } from "./capabilities.ts";
import { formatHtmlNodes, minifyHtmlNodes } from "./formatter.ts";
import {
  shouldDegradeHighlight,
  tokenizeHtmlForHighlight,
  type HtmlHighlightKind,
  type HtmlHighlightSegment,
} from "./highlighter.ts";
import { parseHtml } from "./parser.ts";
import {
  HTML_CANDIDATE_WHITELIST,
  HTML_ESCAPABLE_RAW_TEXT_ELEMENTS,
  HTML_FOREIGN_ROOT_ELEMENTS,
  HTML_INLINE_ELEMENTS,
  HTML_OPTIONAL_CLOSING_ELEMENTS,
  HTML_RAW_TEXT_ELEMENTS,
  HTML_TOOL_LIMITS,
  HTML_VOID_ELEMENTS,
  HTML_WHITESPACE_SENSITIVE_ELEMENTS,
  type HtmlAttribute,
  type HtmlAttributeQuoteMode,
  type HtmlAttributeWrapMode,
  type HtmlCapabilities,
  type HtmlDocumentKind,
  type HtmlElementNode,
  type HtmlError,
  type HtmlErrorCategory,
  type HtmlErrorCode,
  type HtmlIndent,
  type HtmlMinifyCommentMode,
  type HtmlNode,
  type HtmlOperation,
  type HtmlOptionalClosingMode,
  type HtmlPosition,
  type HtmlProcessFailure,
  type HtmlProcessOptions,
  type HtmlProcessResult,
  type HtmlProcessSuccess,
  type HtmlStats,
  type HtmlToolLimits,
  type HtmlVoidSlashMode,
  type HtmlWarning,
  type HtmlWarningCode,
} from "./types.ts";

export {
  HTML_CANDIDATE_WHITELIST,
  HTML_ESCAPABLE_RAW_TEXT_ELEMENTS,
  HTML_FOREIGN_ROOT_ELEMENTS,
  HTML_INLINE_ELEMENTS,
  HTML_OPTIONAL_CLOSING_ELEMENTS,
  HTML_RAW_TEXT_ELEMENTS,
  HTML_TOOL_LIMITS,
  HTML_VOID_ELEMENTS,
  HTML_WHITESPACE_SENSITIVE_ELEMENTS,
  checkHtmlCapabilities,
  formatHtmlNodes,
  getCodePointSelectionEnd,
  minifyHtmlNodes,
  parseHtml,
  positionToUtf16Offset,
  shouldDegradeHighlight,
  tokenizeHtmlForHighlight,
  utf16OffsetToPosition,
};

export type {
  HtmlAttribute,
  HtmlAttributeQuoteMode,
  HtmlAttributeWrapMode,
  HtmlCapabilities,
  HtmlDocumentKind,
  HtmlElementNode,
  HtmlError,
  HtmlErrorCategory,
  HtmlErrorCode,
  HtmlHighlightKind,
  HtmlHighlightSegment,
  HtmlIndent,
  HtmlMinifyCommentMode,
  HtmlNode,
  HtmlOperation,
  HtmlOptionalClosingMode,
  HtmlPosition,
  HtmlProcessFailure,
  HtmlProcessOptions,
  HtmlProcessResult,
  HtmlProcessSuccess,
  HtmlStats,
  HtmlToolLimits,
  HtmlVoidSlashMode,
  HtmlWarning,
  HtmlWarningCode,
};

function nowMs(): number {
  if (
    typeof performance !== "undefined" &&
    typeof performance.now === "function"
  ) {
    return performance.now();
  }
  return Date.now();
}

function measureUtf8Bytes(text: string): number {
  return new TextEncoder().encode(text).byteLength;
}

/**
 * Validate options against explicit candidate whitelist, check local capabilities,
 * parse/validate HTML5, and run format / minify / validate cleanly.
 */
export function processHtml(
  source: string,
  options: HtmlProcessOptions,
): HtmlProcessResult {
  const startedAt = nowMs();
  const operation = options.operation;
  const indent = options.indent ?? HTML_CANDIDATE_WHITELIST.defaultIndent;
  const voidSlash =
    options.voidSlash ?? HTML_CANDIDATE_WHITELIST.defaultVoidSlash;
  const attributeWrap =
    options.attributeWrap ?? HTML_CANDIDATE_WHITELIST.defaultAttributeWrap;
  const attributeQuotes =
    options.attributeQuotes ?? HTML_CANDIDATE_WHITELIST.defaultAttributeQuote;
  const minifyComments =
    options.minifyComments ?? HTML_CANDIDATE_WHITELIST.defaultMinifyComments;
  const optionalClosingTags =
    options.optionalClosingTags ??
    HTML_CANDIDATE_WHITELIST.defaultOptionalClosing;

  // 1. Validate options against explicit whitelist
  if (
    (operation !== "format" &&
      operation !== "minify" &&
      operation !== "validate") ||
    !HTML_CANDIDATE_WHITELIST.indentOptions.includes(indent) ||
    !HTML_CANDIDATE_WHITELIST.voidSlashOptions.includes(voidSlash) ||
    !HTML_CANDIDATE_WHITELIST.attributeWrapOptions.includes(attributeWrap) ||
    !HTML_CANDIDATE_WHITELIST.attributeQuoteOptions.includes(attributeQuotes) ||
    !HTML_CANDIDATE_WHITELIST.minifyCommentOptions.includes(minifyComments) ||
    !HTML_CANDIDATE_WHITELIST.optionalClosingOptions.includes(
      optionalClosingTags,
    )
  ) {
    return {
      ok: false,
      operation:
        operation === "format" ||
        operation === "minify" ||
        operation === "validate"
          ? operation
          : "format",
      bomIgnored: false,
      error: {
        code: "INVALID_OPTION",
        category: "syntax",
      },
    };
  }

  // 2. Check local capabilities before processing
  const cap = checkHtmlCapabilities(options.capabilitiesOverride);
  if (!cap.available) {
    return {
      ok: false,
      operation,
      bomIgnored: false,
      error: {
        code: "CAPABILITY_UNAVAILABLE",
        category: "capability",
      },
    };
  }

  const limits: HtmlToolLimits = {
    ...HTML_TOOL_LIMITS,
    ...options.limits,
  };

  // 3. Parse, validate, and transform inside guarded runtime catch
  try {
    const parsed = parseHtml(source, limits, optionalClosingTags);
    if (!parsed.ok) {
      return {
        ok: false,
        operation,
        bomIgnored: parsed.bomIgnored,
        inputBytes: parsed.inputBytes,
        error: parsed.error,
      };
    }

    const baseStats: HtmlStats = {
      documentKind: parsed.documentKind,
      elementCount: parsed.elementCount,
      nodeCount: parsed.nodeCount,
      commentCount: parsed.commentCount,
      maxDepth: parsed.maxDepth,
      durationMs: Math.max(0, Number((nowMs() - startedAt).toFixed(2))),
    };

    if (operation === "validate") {
      return {
        ok: true,
        operation,
        bomIgnored: parsed.bomIgnored,
        inputBytes: parsed.inputBytes,
        warnings: parsed.warnings,
        stats: baseStats,
      };
    }

    const output =
      operation === "format"
        ? formatHtmlNodes(parsed.nodes, {
            indent,
            voidSlash,
            attributeWrap,
            attributeQuotes,
          })
        : minifyHtmlNodes(parsed.nodes, {
            voidSlash,
            attributeQuotes,
            minifyComments,
          });

    const finalDurationMs = Math.max(
      0,
      Number((nowMs() - startedAt).toFixed(2)),
    );

    return {
      ok: true,
      operation,
      bomIgnored: parsed.bomIgnored,
      inputBytes: parsed.inputBytes,
      outputBytes: measureUtf8Bytes(output),
      output,
      warnings: parsed.warnings,
      stats: {
        ...baseStats,
        durationMs: finalDurationMs,
      },
    };
  } catch {
    return {
      ok: false,
      operation,
      bomIgnored: false,
      error: {
        code: "RUNTIME_ERROR",
        category: "runtime",
      },
    };
  }
}
