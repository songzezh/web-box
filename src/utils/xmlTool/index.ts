/**
 * @file Public entrypoint for T-27 XML Formatter / Minifier / Validator engine.
 *
 * Strictly local, pure TypeScript, zero logging, zero persistence, zero network I/O.
 */
import { checkXmlCapabilities } from "./capabilities.ts";
import { parseXmlDocument } from "./parser.ts";
import { formatXmlDocument, minifyXmlDocument } from "./serializer.ts";
import {
  XML_CANDIDATE_WHITELIST,
  XML_TOOL_LIMITS,
  type XmlIndent,
  type XmlOperation,
  type XmlProcessOptions,
  type XmlProcessResult,
  type XmlWarning,
} from "./types.ts";

export {
  XML_CANDIDATE_WHITELIST,
  XML_TOOL_LIMITS,
  checkXmlCapabilities,
  parseXmlDocument,
  formatXmlDocument,
  minifyXmlDocument,
};

export type {
  XmlAttribute,
  XmlCapabilities,
  XmlCdataNode,
  XmlCommentNode,
  XmlDeclNode,
  XmlDoctypeNode,
  XmlDocument,
  XmlDocumentStats,
  XmlElementNode,
  XmlError,
  XmlErrorCategory,
  XmlErrorCode,
  XmlIndent,
  XmlNode,
  XmlOperation,
  XmlPosition,
  XmlProcessFailure,
  XmlProcessOptions,
  XmlProcessResult,
  XmlProcessSuccess,
  XmlProcessingInstructionNode,
  XmlTextNode,
  XmlWarning,
  XmlWarningCode,
} from "./types.ts";

export {
  getCodePointSelectionEnd,
  positionToUtf16Offset,
  utf16OffsetToPosition,
} from "../jsonTool/position.ts";

function isValidOperation(op: unknown): op is XmlOperation {
  return op === "format" || op === "minify" || op === "validate";
}

function isValidIndent(indent: unknown): indent is XmlIndent {
  return indent === 2 || indent === 4;
}

function measureUtf8Bytes(text: string): number {
  return new TextEncoder().encode(text).byteLength;
}

/**
 * Validate, format, or minify XML 1.0 text locally with hard XXE / external resource
 * blocking, A-013 limits, and mixed-content whitespace preservation.
 */
export function processXml(
  source: string,
  options: XmlProcessOptions,
): XmlProcessResult {
  const operation: XmlOperation = isValidOperation(options?.operation)
    ? options.operation
    : "validate";

  if (!options || !isValidOperation(options.operation)) {
    return {
      ok: false,
      operation,
      bomIgnored: false,
      error: { code: "INVALID_OPTIONS", category: "syntax" },
    };
  }

  const indent: XmlIndent =
    options.indent === undefined
      ? XML_CANDIDATE_WHITELIST.defaultIndent
      : options.indent;
  if (!isValidIndent(indent)) {
    return {
      ok: false,
      operation,
      bomIgnored: false,
      error: { code: "INVALID_OPTIONS", category: "syntax" },
    };
  }

  // FR-053: capability check before running core engine
  const capCheck = checkXmlCapabilities(options.capabilities);
  if (!capCheck.available) {
    return {
      ok: false,
      operation,
      bomIgnored: false,
      error: { code: "CAPABILITY_UNAVAILABLE", category: "capability" },
    };
  }

  const maxInputBytes =
    typeof options.maxInputBytes === "number" && options.maxInputBytes > 0
      ? options.maxInputBytes
      : XML_TOOL_LIMITS.maxInputBytes;
  const maxDepth =
    typeof options.maxDepth === "number" && options.maxDepth > 0
      ? options.maxDepth
      : XML_TOOL_LIMITS.maxDepth;
  const maxNodes =
    typeof options.maxNodes === "number" && options.maxNodes > 0
      ? options.maxNodes
      : XML_TOOL_LIMITS.maxNodes;
  const maxAttributesPerElement =
    typeof options.maxAttributesPerElement === "number" &&
    options.maxAttributesPerElement > 0
      ? options.maxAttributesPerElement
      : XML_TOOL_LIMITS.maxAttributesPerElement;

  try {
    const parsed = parseXmlDocument(source, {
      maxInputBytes,
      maxDepth,
      maxNodes,
      maxAttributesPerElement,
    });

    if (!parsed.ok) {
      return {
        ok: false,
        operation,
        bomIgnored: parsed.bomIgnored,
        error: parsed.error,
      };
    }

    const { document, bomIgnored, inputBytes } = parsed;
    const warnings: XmlWarning[] = [];

    if (bomIgnored) {
      warnings.push({ code: "BOM_STRIPPED" });
    }
    if (document.mixedContentCount > 0) {
      warnings.push({
        code: "MIXED_CONTENT_PRESERVED",
        count: document.mixedContentCount,
      });
    }
    if (document.xmlSpacePreserveCount > 0) {
      warnings.push({
        code: "XML_SPACE_PRESERVED",
        count: document.xmlSpacePreserveCount,
      });
    }

    const stats = {
      elementCount: document.elementCount,
      maxDepth: document.maxDepthReached,
      mixedContentCount: document.mixedContentCount,
      xmlSpacePreserveCount: document.xmlSpacePreserveCount,
    };

    if (operation === "validate") {
      return {
        ok: true,
        operation,
        bomIgnored,
        warnings,
        stats,
        inputBytes,
      };
    }

    const output =
      operation === "format"
        ? formatXmlDocument(document, indent)
        : minifyXmlDocument(document);

    return {
      ok: true,
      operation,
      output,
      bomIgnored,
      warnings,
      stats,
      inputBytes,
      outputBytes: measureUtf8Bytes(output),
    };
  } catch {
    return {
      ok: false,
      operation,
      bomIgnored: false,
      error: { code: "RESOURCE_EXHAUSTED", category: "runtime" },
    };
  }
}
