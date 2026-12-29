/**
 * @file Unified entrypoint for the merged T-31 + T-55 HTML / CSS / JS Formatter &
 * Minifier tool (`code-formatter`).
 *
 * Delegates HTML processing to the existing pure local HTML5 engine
 * (`src/utils/htmlTool/`) and handles CSS and JavaScript via pure local
 * TypeScript engines (`cssEngine.ts`, `jsEngine.ts`). Zero code execution,
 * zero DOMParser/innerHTML/eval, zero network I/O, zero browser persistence.
 */
import {
  getCodePointSelectionEnd,
  positionToUtf16Offset,
  utf16OffsetToPosition,
} from "../jsonTool/position.ts";
import {
  HTML_CANDIDATE_WHITELIST,
  checkHtmlCapabilities,
  processHtml,
  shouldDegradeHighlight,
  tokenizeHtmlForHighlight,
} from "../htmlTool/index.ts";
import { processCss, tokenizeCssForHighlight } from "./cssEngine.ts";
import { processJs, tokenizeJsForHighlight } from "./jsEngine.ts";
import {
  CODE_CANDIDATE_WHITELIST,
  CODE_TOOL_LIMITS,
  type CodeCapabilities,
  type CodeCommentMinifyMode,
  type CodeError,
  type CodeErrorCategory,
  type CodeErrorCode,
  type CodeHighlightKind,
  type CodeHighlightSegment,
  type CodeIndent,
  type CodeLanguage,
  type CodeOperation,
  type CodePosition,
  type CodeProcessFailure,
  type CodeProcessOptions,
  type CodeProcessResult,
  type CodeProcessSuccess,
  type CodeStats,
  type CodeToolLimits,
  type CodeWarning,
  type CodeWarningCode,
} from "./types.ts";

export {
  CODE_CANDIDATE_WHITELIST,
  CODE_TOOL_LIMITS,
  HTML_CANDIDATE_WHITELIST,
  getCodePointSelectionEnd,
  positionToUtf16Offset,
  processCss,
  processJs,
  shouldDegradeHighlight,
  tokenizeCssForHighlight,
  tokenizeJsForHighlight,
  utf16OffsetToPosition,
};

export type {
  CodeCapabilities,
  CodeCommentMinifyMode,
  CodeError,
  CodeErrorCategory,
  CodeErrorCode,
  CodeHighlightKind,
  CodeHighlightSegment,
  CodeIndent,
  CodeLanguage,
  CodeOperation,
  CodePosition,
  CodeProcessFailure,
  CodeProcessOptions,
  CodeProcessResult,
  CodeProcessSuccess,
  CodeStats,
  CodeToolLimits,
  CodeWarning,
  CodeWarningCode,
};

export function checkCodeCapabilities(override?: Partial<CodeCapabilities>): {
  available: boolean;
  capabilities: { textEncoder: boolean; engineAvailable: boolean };
} {
  const base = checkHtmlCapabilities({
    textEncoder: override?.textEncoder,
    engineAvailable: override?.engineAvailable,
  });
  return {
    available: override?.available ?? base.available,
    capabilities: base.capabilities,
  };
}

export function tokenizeCodeForHighlight(
  language: CodeLanguage,
  text: string,
): CodeHighlightSegment[] {
  if (language === "html") {
    return tokenizeHtmlForHighlight(text);
  }
  if (language === "css") {
    return tokenizeCssForHighlight(text);
  }
  return tokenizeJsForHighlight(text);
}

/**
 * Unified local entry point for HTML, CSS, and JavaScript formatting,
 * conservative safe minification, and lexical/structural validation.
 */
export function processCode(
  source: string,
  options: CodeProcessOptions,
): CodeProcessResult {
  const language = options.language;
  const operation = options.operation;
  const indent = options.indent ?? CODE_CANDIDATE_WHITELIST.defaultIndent;
  const minifyComments =
    options.minifyComments ?? CODE_CANDIDATE_WHITELIST.defaultMinifyComments;

  if (
    !CODE_CANDIDATE_WHITELIST.languages.includes(language) ||
    !CODE_CANDIDATE_WHITELIST.operations.includes(operation) ||
    !CODE_CANDIDATE_WHITELIST.indentOptions.includes(indent) ||
    !CODE_CANDIDATE_WHITELIST.minifyCommentOptions.includes(minifyComments)
  ) {
    return {
      ok: false,
      language: CODE_CANDIDATE_WHITELIST.languages.includes(language)
        ? language
        : "html",
      operation: CODE_CANDIDATE_WHITELIST.operations.includes(operation)
        ? operation
        : "format",
      bomIgnored: false,
      error: {
        code: "INVALID_OPTION",
        category: "syntax",
      },
    };
  }

  const cap = checkCodeCapabilities(options.capabilitiesOverride);
  if (!cap.available) {
    return {
      ok: false,
      language,
      operation,
      bomIgnored: false,
      error: {
        code: "CAPABILITY_UNAVAILABLE",
        category: "capability",
      },
    };
  }

  const limits: CodeToolLimits = {
    ...CODE_TOOL_LIMITS,
    ...options.limits,
  };

  if (language === "html") {
    const htmlRes = processHtml(source, {
      operation,
      indent,
      voidSlash: options.voidSlash,
      attributeWrap: options.attributeWrap,
      attributeQuotes: options.attributeQuotes,
      minifyComments,
      optionalClosingTags: options.optionalClosingTags,
      limits: {
        maxInputBytes: limits.maxInputBytes,
        maxDepth: limits.maxDepth,
        maxNodes: limits.maxNodes,
        workerThresholdBytes: limits.workerThresholdBytes,
        highlightThresholdBytes: limits.highlightThresholdBytes,
        highlightThresholdLines: limits.highlightThresholdLines,
      },
      capabilitiesOverride: options.capabilitiesOverride
        ? {
            textEncoder: options.capabilitiesOverride.textEncoder,
            engineAvailable:
              options.capabilitiesOverride.available === false
                ? false
                : options.capabilitiesOverride.engineAvailable,
          }
        : undefined,
    });

    if (!htmlRes.ok) {
      return {
        ok: false,
        language: "html",
        operation: htmlRes.operation,
        bomIgnored: htmlRes.bomIgnored,
        inputBytes: htmlRes.inputBytes,
        error: htmlRes.error,
      };
    }

    return {
      ok: true,
      language: "html",
      operation: htmlRes.operation,
      bomIgnored: htmlRes.bomIgnored,
      inputBytes: htmlRes.inputBytes,
      outputBytes: htmlRes.outputBytes,
      output: htmlRes.output,
      warnings: htmlRes.warnings.map((w) => ({
        code: w.code,
        position: w.position,
        tagName: w.tagName,
      })),
      stats: {
        language: "html",
        documentKind: htmlRes.stats.documentKind,
        unitCount: htmlRes.stats.elementCount,
        tokenOrNodeCount: htmlRes.stats.nodeCount,
        commentCount: htmlRes.stats.commentCount,
        maxDepth: htmlRes.stats.maxDepth,
        durationMs: htmlRes.stats.durationMs,
      },
    };
  }

  try {
    if (language === "css") {
      return processCss(source, operation, indent, minifyComments, limits);
    }
    const preserveAsi =
      options.jsPreserveAsiNewlines ??
      CODE_CANDIDATE_WHITELIST.defaultJsPreserveAsiNewlines;
    return processJs(
      source,
      operation,
      indent,
      minifyComments,
      preserveAsi,
      limits,
    );
  } catch {
    return {
      ok: false,
      language,
      operation,
      bomIgnored: false,
      error: {
        code: "RUNTIME_ERROR",
        category: "runtime",
      },
    };
  }
}
