/**
 * @file Strict RFC 8259 JSON -> YAML 1.2 Core Schema converter.
 *
 * Reuses T-02 (`src/utils/jsonTool/`) for:
 * - A-013 UTF-8 byte limit, raw unpaired UTF-16 surrogate rejection, and BOM detection.
 * - Strict RFC 8259 syntax validation with exact 1-based Unicode code-point positions
 *   (rejecting comments, trailing commas, single quotes, leading zeros, etc.).
 * - Duplicate key & unpaired surrogate escape diagnostics.
 * - Lossless AST (`JsonAstNode`) preserving arbitrary-precision integers and key order.
 *
 * 严格 RFC 8259 JSON → YAML 1.2 Core Schema 转换引擎。
 */
import { Document, Pair, Scalar, YAMLMap, YAMLSeq } from "yaml";
import {
  parseJsonRfc8259,
  precheckJsonInput,
  type JsonAstNode,
} from "../jsonTool/index.ts";
import {
  DEFAULT_JSON_TO_YAML_OPTIONS,
  YAML_JSON_LIMITS,
  type JsonToYamlOptions,
  type YamlJsonOutcome,
  type YamlJsonWarning,
  type YamlJsonWarningsSummary,
} from "./types.ts";
import { measureLinesAndUtf8Bytes } from "./yamlToJson.ts";

/**
 * YAML 1.1 & 1.2 ambiguous scalar keywords that could be misinterpreted as
 * booleans or null by YAML parsers if left unquoted.
 */
const AMBIGUOUS_YAML_KEYWORDS = new Set<string>([
  "true",
  "false",
  "null",
  "~",
  "yes",
  "no",
  "on",
  "off",
  "y",
  "n",
  ".nan",
  ".inf",
  "+.inf",
  "-.inf",
]);

/**
 * Numeric / hex / octal / timestamp-like patterns that should be quoted in
 * minimal mode to prevent type loss across YAML 1.1 and 1.2 consumers.
 */
const NUMERIC_OR_DATE_LIKE_RE =
  /^(?:[+-]?(?:0[xX][0-9a-fA-F_]+|0[oO][0-7_]+|0[bB][01_]+|[0-9][0-9_]*(?:\.[0-9_]*)?(?:[eE][+-]?[0-9_]+)?|\.[0-9]+(?:[eE][+-]?[0-9]+)?)|[0-9]{4}-[0-9]{2}-[0-9]{2}(?:[ tT][0-9]{2}:[0-9]{2}(?::[0-9]{2}(?:\.[0-9]+)?)?(?:[zZ]|[+-][0-9]{2}:?[0-9]{2})?)?)$/;

const INTEGER_LITERAL_RE = /^-?(?:0|[1-9]\d*)$/;

/**
 * Determine whether a string value should be explicitly double-quoted in
 * "minimal" quoting mode so round-trip YAML -> JSON never loses string type.
 */
export function needsSafetyQuoting(value: string): boolean {
  if (value.length === 0) return true;
  if (AMBIGUOUS_YAML_KEYWORDS.has(value.toLowerCase())) return true;
  if (NUMERIC_OR_DATE_LIKE_RE.test(value)) return true;
  return false;
}

interface ResolvedJsonToYamlOptions {
  yamlIndent: 2 | 4;
  quoteStrategy: "minimal" | "double";
  lineWidth: 0 | 80;
  documentStartMarker: boolean;
  duplicateKeys: "warn" | "error";
  maxInputBytes: number;
  maxNestingDepth: number;
  maxDisplayedWarnings: number;
}

function resolveJsonToYamlOptions(
  raw?: Partial<JsonToYamlOptions>,
): ResolvedJsonToYamlOptions | null {
  const merged = {
    ...DEFAULT_JSON_TO_YAML_OPTIONS,
    ...raw,
  };

  if (merged.yamlIndent !== 2 && merged.yamlIndent !== 4) return null;
  if (merged.quoteStrategy !== "minimal" && merged.quoteStrategy !== "double") {
    return null;
  }
  if (merged.lineWidth !== 0 && merged.lineWidth !== 80) return null;
  if (typeof merged.documentStartMarker !== "boolean") return null;
  if (merged.duplicateKeys !== "warn" && merged.duplicateKeys !== "error") {
    return null;
  }

  const maxInputBytes = merged.maxInputBytes ?? YAML_JSON_LIMITS.maxInputBytes;
  const maxNestingDepth =
    merged.maxNestingDepth ?? YAML_JSON_LIMITS.maxNestingDepth;
  const maxDisplayedWarnings =
    merged.maxDisplayedWarnings ?? YAML_JSON_LIMITS.maxDisplayedWarnings;

  if (
    !Number.isInteger(maxInputBytes) ||
    maxInputBytes < 1 ||
    !Number.isInteger(maxNestingDepth) ||
    maxNestingDepth < 1 ||
    !Number.isInteger(maxDisplayedWarnings) ||
    maxDisplayedWarnings < 0
  ) {
    return null;
  }

  return {
    yamlIndent: merged.yamlIndent,
    quoteStrategy: merged.quoteStrategy,
    lineWidth: merged.lineWidth,
    documentStartMarker: merged.documentStartMarker,
    duplicateKeys: merged.duplicateKeys,
    maxInputBytes,
    maxNestingDepth,
    maxDisplayedWarnings,
  };
}

class DepthExceededError extends Error {
  readonly limit: number;
  constructor(limit: number) {
    super("MAX_DEPTH_EXCEEDED");
    this.limit = limit;
  }
}

function createStringScalar(
  value: string,
  quoteStrategy: "minimal" | "double",
  isKey: boolean,
): Scalar {
  const scalar = new Scalar(value);
  if (quoteStrategy === "double") {
    if (!isKey || needsSafetyQuoting(value)) {
      scalar.type = Scalar.QUOTE_DOUBLE;
    }
  } else if (needsSafetyQuoting(value)) {
    scalar.type = Scalar.QUOTE_DOUBLE;
  }
  return scalar;
}

function createNumberScalar(raw: string): Scalar {
  if (INTEGER_LITERAL_RE.test(raw)) {
    const asNumber = Number(raw);
    if (
      !Number.isSafeInteger(asNumber) ||
      (raw === "-0" ? false : String(asNumber) !== raw)
    ) {
      return new Scalar(BigInt(raw));
    }
    return new Scalar(asNumber);
  }
  return new Scalar(Number(raw));
}

function jsonAstToYamlNode(
  node: JsonAstNode,
  options: ResolvedJsonToYamlOptions,
  depth: number,
): Scalar | YAMLMap | YAMLSeq {
  if (depth > options.maxNestingDepth) {
    throw new DepthExceededError(options.maxNestingDepth);
  }

  switch (node.type) {
    case "literal": {
      if (node.raw === "null") return new Scalar(null);
      return new Scalar(node.raw === "true");
    }
    case "number": {
      return createNumberScalar(node.raw);
    }
    case "string": {
      const decoded = JSON.parse(node.raw) as string;
      return createStringScalar(decoded, options.quoteStrategy, false);
    }
    case "array": {
      const seq = new YAMLSeq();
      if (node.elements.length === 0) {
        seq.flow = true;
        return seq;
      }
      for (const el of node.elements) {
        seq.items.push(jsonAstToYamlNode(el, options, depth + 1));
      }
      return seq;
    }
    case "object": {
      const map = new YAMLMap();
      if (node.members.length === 0) {
        map.flow = true;
        return map;
      }
      for (const member of node.members) {
        const decodedKey = JSON.parse(member.rawKey) as string;
        const keyScalar = createStringScalar(
          decodedKey,
          options.quoteStrategy,
          true,
        );
        const valNode = jsonAstToYamlNode(member.value, options, depth + 1);
        map.items.push(new Pair(keyScalar, valNode));
      }
      return map;
    }
  }
}

/**
 * Convert strict RFC 8259 JSON text into clean YAML 1.2 text purely in browser memory.
 */
export function convertJsonToYaml(
  source: string,
  rawOptions?: Partial<JsonToYamlOptions>,
): YamlJsonOutcome {
  const options = resolveJsonToYamlOptions(rawOptions);
  if (!options) {
    return {
      ok: false,
      direction: "json-to-yaml",
      bomIgnored: false,
      error: { code: "INVALID_OPTIONS" },
    };
  }

  const precheck = precheckJsonInput(source, options.maxInputBytes);
  if (!precheck.ok) {
    if (precheck.error.code === "EMPTY_INPUT") {
      return {
        ok: false,
        direction: "json-to-yaml",
        bomIgnored: precheck.bomIgnored,
        error: { code: "EMPTY_INPUT" },
      };
    }
    if (precheck.error.code === "INPUT_TOO_LARGE") {
      return {
        ok: false,
        direction: "json-to-yaml",
        bomIgnored: precheck.bomIgnored,
        error: {
          code: "INPUT_TOO_LARGE",
          actualBytes: precheck.error.actualBytes,
          maxBytes: precheck.error.maxBytes,
        },
      };
    }
    return {
      ok: false,
      direction: "json-to-yaml",
      bomIgnored: precheck.bomIgnored,
      error: {
        code: "INVALID_RAW_SURROGATE",
        position: precheck.error.position,
      },
    };
  }

  const parsed = parseJsonRfc8259(source, {
    buildAst: true,
    hasLeadingBom: precheck.bomIgnored,
    maxDisplayedDuplicateKeyWarnings: options.maxDisplayedWarnings,
    maxDisplayedSurrogateWarnings: options.maxDisplayedWarnings,
  });

  if (!parsed.ok) {
    if (parsed.error.code === "MISSING_JSON_VALUE") {
      return {
        ok: false,
        direction: "json-to-yaml",
        bomIgnored: precheck.bomIgnored,
        error: {
          code: "NO_DATA_CONTENT",
          position: parsed.error.position,
        },
      };
    }
    return {
      ok: false,
      direction: "json-to-yaml",
      bomIgnored: precheck.bomIgnored,
      error: {
        code: "JSON_SYNTAX_ERROR",
        jsonErrorCode: parsed.error.code,
        position: parsed.error.position,
      },
    };
  }

  if (
    options.duplicateKeys === "error" &&
    parsed.warnings.duplicateKeys.length > 0
  ) {
    const firstDup = parsed.warnings.duplicateKeys[0];
    return {
      ok: false,
      direction: "json-to-yaml",
      bomIgnored: precheck.bomIgnored,
      error: {
        code: "DUPLICATE_KEY_ERROR",
        position: firstDup.duplicatePosition,
        firstPosition: firstDup.firstPosition,
      },
    };
  }

  if (!parsed.ast) {
    return {
      ok: false,
      direction: "json-to-yaml",
      bomIgnored: precheck.bomIgnored,
      error: { code: "RESOURCE_EXHAUSTED" },
    };
  }

  try {
    const yamlRoot = jsonAstToYamlNode(parsed.ast, options, 0);
    const doc = new Document(yamlRoot, {
      schema: "core",
      version: "1.2",
    });
    if (doc.directives) {
      doc.directives.docStart = options.documentStartMarker ? true : null;
    }

    let output = doc.toString({
      indent: options.yamlIndent,
      lineWidth: options.lineWidth,
      minContentWidth: 20,
      defaultKeyType: "PLAIN",
      defaultStringType:
        options.quoteStrategy === "double" ? "QUOTE_DOUBLE" : "PLAIN",
      nullStr: "null",
      trueStr: "true",
      falseStr: "false",
      doubleQuotedAsJSON: false,
      singleQuote: false,
    });

    // Normalize to LF and strip trailing newline to align with T-02 output conventions
    output = output.replace(/\r\n/g, "\n").replace(/\n$/, "");

    const items: YamlJsonWarning[] = [];
    for (const dup of parsed.warnings.duplicateKeys) {
      if (items.length < options.maxDisplayedWarnings) {
        items.push({
          kind: "duplicate-key",
          firstPosition: dup.firstPosition,
          duplicatePosition: dup.duplicatePosition,
          occurrence: dup.occurrence,
        });
      }
    }
    for (const sur of parsed.warnings.unpairedSurrogates) {
      if (items.length < options.maxDisplayedWarnings) {
        items.push({
          kind: "unpaired-surrogate-escape",
          position: sur.position,
        });
      }
    }

    const totalWarnings =
      parsed.warnings.totalDuplicateKeys +
      parsed.warnings.totalUnpairedSurrogates;
    const warningsSummary: YamlJsonWarningsSummary = {
      items,
      total: totalWarnings,
      truncated: totalWarnings > items.length,
      commentsRemoved: 0,
      duplicateKeysTotal: parsed.warnings.totalDuplicateKeys,
    };

    const inputStats = measureLinesAndUtf8Bytes(source);
    const outputStats = measureLinesAndUtf8Bytes(output);

    return {
      ok: true,
      direction: "json-to-yaml",
      output,
      bomIgnored: precheck.bomIgnored,
      warnings: warningsSummary,
      metrics: {
        inputBytes: precheck.utf8Bytes,
        outputBytes: outputStats.bytes,
        inputLines: inputStats.lines,
        outputLines: outputStats.lines,
        documentCount: 1,
      },
    };
  } catch (err) {
    if (err instanceof DepthExceededError) {
      return {
        ok: false,
        direction: "json-to-yaml",
        bomIgnored: precheck.bomIgnored,
        error: {
          code: "MAX_DEPTH_EXCEEDED",
          limit: err.limit,
        },
      };
    }
    return {
      ok: false,
      direction: "json-to-yaml",
      bomIgnored: precheck.bomIgnored,
      error: { code: "RESOURCE_EXHAUSTED" },
    };
  }
}
