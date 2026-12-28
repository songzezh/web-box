/**
 * @file Safe YAML 1.2 Core Schema -> JSON converter built on self-hosted `yaml` AST.
 *
 * Security & correctness guarantees:
 * - Enforces A-013 input byte limit, raw unpaired UTF-16 surrogate rejection,
 *   and leading U+FEFF BOM handling via T-02 `precheckJsonInput`.
 * - Uses YAML 1.2 Core Schema (`yes`/`no`/`on`/`off` remain strings, dates remain strings).
 * - Rejects dangerous tags (`!!js/function`, `!!js/regexp`, `!!js/undefined`, etc.)
 *   and unknown/unsupported custom tags (e.g. `!!binary`, `!custom`).
 * - Enforces strict circular alias detection, alias expansion budget, total expanded
 *   node budget, and maximum nesting depth.
 * - Preserves arbitrary-precision integers via `intAsBigInt: true` without silent rounding.
 * - Never embeds raw user input in errors or warnings; never logs to console.
 *
 * 安全 YAML 1.2 Core Schema → JSON 转换引擎。
 */
import {
  isAlias,
  isMap,
  isNode,
  isPair,
  isScalar,
  isSeq,
  parseAllDocuments,
  type Document,
  type ParsedNode,
  type Scalar,
  type YAMLMap,
  type YAMLSeq,
} from "yaml";
import { precheckJsonInput, utf16OffsetToPosition } from "../jsonTool/index.ts";
import {
  DEFAULT_YAML_TO_JSON_OPTIONS,
  YAML_JSON_LIMITS,
  type YamlJsonError,
  type YamlJsonOutcome,
  type YamlJsonPosition,
  type YamlJsonWarning,
  type YamlJsonWarningsSummary,
  type YamlToJsonOptions,
} from "./types.ts";

/** Allowed explicit tags strictly within YAML 1.2 Core Schema. */
const ALLOWED_CORE_TAGS = new Set<string>([
  "tag:yaml.org,2002:null",
  "tag:yaml.org,2002:bool",
  "tag:yaml.org,2002:int",
  "tag:yaml.org,2002:float",
  "tag:yaml.org,2002:str",
  "tag:yaml.org,2002:seq",
  "tag:yaml.org,2002:map",
  "!!null",
  "!!bool",
  "!!int",
  "!!float",
  "!!str",
  "!!seq",
  "!!map",
]);

function isDangerousTag(tag: string): boolean {
  const lower = tag.toLowerCase();
  return (
    lower.startsWith("tag:yaml.org,2002:js/") ||
    lower.startsWith("!!js/") ||
    lower.includes("js/function") ||
    lower.includes("js/regexp") ||
    lower.includes("js/undefined") ||
    lower.startsWith("!<tag:yaml.org,2002:js/")
  );
}

/**
 * Lossless JSON intermediate representation so BigInt values serialize directly
 * without silent IEEE-754 rounding and duplicate keys can be preserved when configured.
 */
type IrNode =
  | { kind: "null" }
  | { kind: "boolean"; value: boolean }
  | { kind: "number"; raw: string }
  | { kind: "string"; value: string }
  | { kind: "array"; items: IrNode[] }
  | { kind: "object"; entries: Array<{ key: string; value: IrNode }> };

export function measureLinesAndUtf8Bytes(text: string): {
  lines: number;
  bytes: number;
} {
  if (text.length === 0) return { lines: 0, bytes: 0 };
  let lines = 1;
  let bytes = 0;
  for (let i = 0; i < text.length; i += 1) {
    const cu = text.charCodeAt(i);
    if (cu === 0x0d) {
      if (i + 1 < text.length && text.charCodeAt(i + 1) === 0x0a) {
        bytes += 2;
        i += 1;
      } else {
        bytes += 1;
      }
      lines += 1;
    } else if (cu === 0x0a) {
      bytes += 1;
      lines += 1;
    } else if (cu >= 0xd800 && cu <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        i += 1;
      } else {
        bytes += 3;
      }
    } else if (cu <= 0x7f) {
      bytes += 1;
    } else if (cu <= 0x7ff) {
      bytes += 2;
    } else {
      bytes += 3;
    }
  }
  return { lines, bytes };
}

class ConversionAbortError extends Error {
  readonly yamlError: YamlJsonError;
  constructor(yamlError: YamlJsonError) {
    super(yamlError.code);
    this.yamlError = yamlError;
  }
}

interface WalkContext {
  source: string;
  bomOffset: number;
  options: ResolvedYamlToJsonOptions;
  anchors: Map<string, ParsedNode>;
  visiting: Set<ParsedNode>;
  aliasExpansions: number;
  expandedNodes: number;
  warnings: YamlJsonWarning[];
  totalWarnings: number;
  duplicateKeysTotal: number;
  commentsRemoved: number;
}

interface ResolvedYamlToJsonOptions {
  jsonIndent: 2 | 4 | "minify";
  multiDocument: boolean;
  nonStringKeys: "reject" | "stringify";
  nonFiniteNumbers: "reject" | "null";
  duplicateKeys: "warn" | "error";
  maxInputBytes: number;
  maxNestingDepth: number;
  maxAliasExpansions: number;
  maxExpandedNodes: number;
  maxDisplayedWarnings: number;
}

function resolveYamlToJsonOptions(
  raw?: Partial<YamlToJsonOptions>,
): ResolvedYamlToJsonOptions | null {
  const merged = {
    ...DEFAULT_YAML_TO_JSON_OPTIONS,
    ...raw,
  };

  if (
    merged.jsonIndent !== 2 &&
    merged.jsonIndent !== 4 &&
    merged.jsonIndent !== "minify"
  ) {
    return null;
  }
  if (typeof merged.multiDocument !== "boolean") return null;
  if (
    merged.nonStringKeys !== "reject" &&
    merged.nonStringKeys !== "stringify"
  ) {
    return null;
  }
  if (
    merged.nonFiniteNumbers !== "reject" &&
    merged.nonFiniteNumbers !== "null"
  ) {
    return null;
  }
  if (merged.duplicateKeys !== "warn" && merged.duplicateKeys !== "error") {
    return null;
  }

  const maxInputBytes = merged.maxInputBytes ?? YAML_JSON_LIMITS.maxInputBytes;
  const maxNestingDepth =
    merged.maxNestingDepth ?? YAML_JSON_LIMITS.maxNestingDepth;
  const maxAliasExpansions =
    merged.maxAliasExpansions ?? YAML_JSON_LIMITS.maxAliasExpansions;
  const maxExpandedNodes =
    merged.maxExpandedNodes ?? YAML_JSON_LIMITS.maxExpandedNodes;
  const maxDisplayedWarnings =
    merged.maxDisplayedWarnings ?? YAML_JSON_LIMITS.maxDisplayedWarnings;

  if (
    !Number.isInteger(maxInputBytes) ||
    maxInputBytes < 1 ||
    !Number.isInteger(maxNestingDepth) ||
    maxNestingDepth < 1 ||
    !Number.isInteger(maxAliasExpansions) ||
    maxAliasExpansions < 0 ||
    !Number.isInteger(maxExpandedNodes) ||
    maxExpandedNodes < 1 ||
    !Number.isInteger(maxDisplayedWarnings) ||
    maxDisplayedWarnings < 0
  ) {
    return null;
  }

  return {
    jsonIndent: merged.jsonIndent,
    multiDocument: merged.multiDocument,
    nonStringKeys: merged.nonStringKeys,
    nonFiniteNumbers: merged.nonFiniteNumbers,
    duplicateKeys: merged.duplicateKeys,
    maxInputBytes,
    maxNestingDepth,
    maxAliasExpansions,
    maxExpandedNodes,
    maxDisplayedWarnings,
  };
}

function offsetToPos(
  ctx: Pick<WalkContext, "source" | "bomOffset">,
  parsedOffset: number | undefined,
): YamlJsonPosition {
  const safeOffset =
    typeof parsedOffset === "number" && Number.isFinite(parsedOffset)
      ? Math.max(0, parsedOffset) + ctx.bomOffset
      : ctx.bomOffset;
  return utf16OffsetToPosition(ctx.source, safeOffset);
}

function nodePosition(ctx: WalkContext, node: unknown): YamlJsonPosition {
  if (
    node &&
    typeof node === "object" &&
    "range" in node &&
    Array.isArray((node as { range?: unknown }).range)
  ) {
    const start = (node as { range: [number, number, number] }).range[0];
    return offsetToPos(ctx, start);
  }
  return { line: 1, column: 1 + ctx.bomOffset };
}

function addWarning(ctx: WalkContext, warning: YamlJsonWarning): void {
  ctx.totalWarnings += 1;
  if (warning.kind === "duplicate-key") {
    ctx.duplicateKeysTotal += 1;
  }
  if (ctx.warnings.length < ctx.options.maxDisplayedWarnings) {
    ctx.warnings.push(warning);
  }
}

function countCommentLines(comment: string | null | undefined): number {
  if (!comment) return 0;
  return comment.split(/\r\n|\r|\n/).length;
}

function collectDocumentComments(doc: Document.Parsed): number {
  let count = 0;
  count += countCommentLines(doc.commentBefore);
  count += countCommentLines(doc.comment);

  const visited = new Set<unknown>();
  const stack: unknown[] = [];
  if (doc.contents) stack.push(doc.contents);

  while (stack.length > 0) {
    const item = stack.pop();
    if (!item || typeof item !== "object" || visited.has(item)) continue;
    visited.add(item);

    if ("commentBefore" in item) {
      count += countCommentLines(
        (item as { commentBefore?: string | null }).commentBefore,
      );
    }
    if ("comment" in item) {
      count += countCommentLines((item as { comment?: string | null }).comment);
    }

    if (isMap(item)) {
      for (const pair of item.items) {
        if (isPair(pair)) {
          if (pair.key) stack.push(pair.key);
          if (pair.value) stack.push(pair.value);
        }
      }
    } else if (isSeq(item)) {
      for (const child of item.items) {
        if (child) stack.push(child);
      }
    }
  }

  return count;
}

function validateNodeTag(ctx: WalkContext, node: ParsedNode): void {
  const tag = node.tag;
  if (!tag) return;
  if (isDangerousTag(tag)) {
    throw new ConversionAbortError({
      code: "DANGEROUS_TAG_NOT_ALLOWED",
      position: nodePosition(ctx, node),
    });
  }
  if (!ALLOWED_CORE_TAGS.has(tag)) {
    throw new ConversionAbortError({
      code: "UNSUPPORTED_TAG",
      position: nodePosition(ctx, node),
    });
  }
}

function bumpNodeBudget(ctx: WalkContext, node: unknown): void {
  ctx.expandedNodes += 1;
  if (ctx.expandedNodes > ctx.options.maxExpandedNodes) {
    throw new ConversionAbortError({
      code: "ALIAS_EXPANSION_LIMIT",
      position: nodePosition(ctx, node),
      limit: ctx.options.maxExpandedNodes,
    });
  }
}

function convertScalar(ctx: WalkContext, node: Scalar.Parsed): IrNode {
  validateNodeTag(ctx, node);
  bumpNodeBudget(ctx, node);

  const val = node.value;

  if (val === null || val === undefined) {
    return { kind: "null" };
  }
  if (typeof val === "boolean") {
    return { kind: "boolean", value: val };
  }
  if (typeof val === "bigint") {
    return { kind: "number", raw: val.toString(10) };
  }
  if (typeof val === "number") {
    if (!Number.isFinite(val)) {
      if (ctx.options.nonFiniteNumbers === "null") {
        addWarning(ctx, {
          kind: "non-finite-number-converted",
          position: nodePosition(ctx, node),
        });
        return { kind: "null" };
      }
      throw new ConversionAbortError({
        code: "NON_FINITE_NUMBER_NOT_ALLOWED",
        position: nodePosition(ctx, node),
      });
    }
    const raw = Object.is(val, -0) ? "-0" : String(val);
    return { kind: "number", raw };
  }
  if (typeof val === "string") {
    return { kind: "string", value: val };
  }

  // Any other object type (e.g., Date / RegExp / Uint8Array) should not appear
  // under Core Schema, but guard defensively.
  throw new ConversionAbortError({
    code: "UNSUPPORTED_TAG",
    position: nodePosition(ctx, node),
  });
}

function resolveKeyToString(
  ctx: WalkContext,
  keyNode: ParsedNode | null,
  depth: number,
): string {
  if (keyNode === null) {
    if (ctx.options.nonStringKeys === "stringify") {
      addWarning(ctx, {
        kind: "non-string-key-stringified",
        position: { line: 1, column: 1 + ctx.bomOffset },
      });
      return "null";
    }
    throw new ConversionAbortError({
      code: "NON_STRING_KEY_NOT_ALLOWED",
      position: { line: 1, column: 1 + ctx.bomOffset },
    });
  }

  // Resolve alias keys safely
  if (isAlias(keyNode)) {
    const target = ctx.anchors.get(keyNode.source);
    if (!target) {
      throw new ConversionAbortError({
        code: "YAML_SYNTAX_ERROR",
        position: nodePosition(ctx, keyNode),
      });
    }
    if (ctx.visiting.has(target)) {
      throw new ConversionAbortError({
        code: "CIRCULAR_ALIAS",
        position: nodePosition(ctx, keyNode),
      });
    }
    ctx.aliasExpansions += 1;
    if (ctx.aliasExpansions > ctx.options.maxAliasExpansions) {
      throw new ConversionAbortError({
        code: "ALIAS_EXPANSION_LIMIT",
        position: nodePosition(ctx, keyNode),
        limit: ctx.options.maxAliasExpansions,
      });
    }
    ctx.visiting.add(target);
    try {
      return resolveKeyToString(ctx, target, depth + 1);
    } finally {
      ctx.visiting.delete(target);
    }
  }

  if (isMap(keyNode) || isSeq(keyNode)) {
    throw new ConversionAbortError({
      code: "COMPLEX_KEY_NOT_ALLOWED",
      position: nodePosition(ctx, keyNode),
    });
  }

  if (isScalar(keyNode)) {
    validateNodeTag(ctx, keyNode);
    const val = keyNode.value;
    if (typeof val === "string") {
      return val;
    }
    if (ctx.options.nonStringKeys === "stringify") {
      addWarning(ctx, {
        kind: "non-string-key-stringified",
        position: nodePosition(ctx, keyNode),
      });
      if (val === null || val === undefined) return "null";
      if (typeof val === "bigint") return val.toString(10);
      if (typeof val === "number") {
        if (!Number.isFinite(val)) {
          throw new ConversionAbortError({
            code: "NON_FINITE_NUMBER_NOT_ALLOWED",
            position: nodePosition(ctx, keyNode),
          });
        }
        return Object.is(val, -0) ? "-0" : String(val);
      }
      if (typeof val === "boolean") return val ? "true" : "false";
    }
    throw new ConversionAbortError({
      code: "NON_STRING_KEY_NOT_ALLOWED",
      position: nodePosition(ctx, keyNode),
    });
  }

  throw new ConversionAbortError({
    code: "COMPLEX_KEY_NOT_ALLOWED",
    position: nodePosition(ctx, keyNode),
  });
}

function convertNode(
  ctx: WalkContext,
  node: ParsedNode | null,
  depth: number,
  isAliasExpansion: boolean,
): IrNode {
  if (depth > ctx.options.maxNestingDepth) {
    throw new ConversionAbortError({
      code: "MAX_DEPTH_EXCEEDED",
      position: nodePosition(ctx, node),
      limit: ctx.options.maxNestingDepth,
    });
  }

  if (node === null) {
    return { kind: "null" };
  }

  if (isAlias(node)) {
    const target = ctx.anchors.get(node.source);
    if (!target) {
      throw new ConversionAbortError({
        code: "YAML_SYNTAX_ERROR",
        position: nodePosition(ctx, node),
      });
    }
    if (ctx.visiting.has(target)) {
      throw new ConversionAbortError({
        code: "CIRCULAR_ALIAS",
        position: nodePosition(ctx, node),
      });
    }
    ctx.aliasExpansions += 1;
    if (ctx.aliasExpansions > ctx.options.maxAliasExpansions) {
      throw new ConversionAbortError({
        code: "ALIAS_EXPANSION_LIMIT",
        position: nodePosition(ctx, node),
        limit: ctx.options.maxAliasExpansions,
      });
    }
    ctx.visiting.add(target);
    try {
      return convertNode(ctx, target, depth + 1, true);
    } finally {
      ctx.visiting.delete(target);
    }
  }

  // Register anchor on first encounter during document traversal
  if (
    !isAliasExpansion &&
    "anchor" in node &&
    typeof node.anchor === "string" &&
    node.anchor
  ) {
    ctx.anchors.set(node.anchor, node);
  }

  if (isScalar(node)) {
    return convertScalar(ctx, node);
  }

  if (isSeq(node)) {
    validateNodeTag(ctx, node);
    bumpNodeBudget(ctx, node);
    const items: IrNode[] = [];
    ctx.visiting.add(node);
    try {
      for (const child of (node as YAMLSeq.Parsed).items) {
        items.push(
          convertNode(
            ctx,
            isNode(child) ? (child as ParsedNode) : null,
            depth + 1,
            isAliasExpansion,
          ),
        );
      }
    } finally {
      ctx.visiting.delete(node);
    }
    return { kind: "array", items };
  }

  if (isMap(node)) {
    validateNodeTag(ctx, node);
    bumpNodeBudget(ctx, node);
    const entries: Array<{ key: string; value: IrNode }> = [];
    const seenKeys = new Map<
      string,
      { firstPosition: YamlJsonPosition; count: number }
    >();

    ctx.visiting.add(node);
    try {
      for (const pair of (node as YAMLMap.Parsed).items) {
        const keyNode = isNode(pair.key) ? (pair.key as ParsedNode) : null;
        if (
          !isAliasExpansion &&
          keyNode &&
          "anchor" in keyNode &&
          typeof keyNode.anchor === "string" &&
          keyNode.anchor
        ) {
          ctx.anchors.set(keyNode.anchor, keyNode);
        }

        const keyStr = resolveKeyToString(ctx, keyNode, depth + 1);
        const keyPos = nodePosition(ctx, keyNode ?? pair);

        // Only emit duplicate key diagnostics on primary document walk (not repeated inside alias clones)
        if (!isAliasExpansion) {
          const prev = seenKeys.get(keyStr);
          if (prev) {
            prev.count += 1;
            if (ctx.options.duplicateKeys === "error") {
              throw new ConversionAbortError({
                code: "DUPLICATE_KEY_ERROR",
                position: keyPos,
                firstPosition: prev.firstPosition,
              });
            }
            addWarning(ctx, {
              kind: "duplicate-key",
              firstPosition: prev.firstPosition,
              duplicatePosition: keyPos,
              occurrence: prev.count,
            });
          } else {
            seenKeys.set(keyStr, { firstPosition: keyPos, count: 1 });
          }
        }

        const valNode = isNode(pair.value) ? (pair.value as ParsedNode) : null;
        const valIr = convertNode(ctx, valNode, depth + 1, isAliasExpansion);
        entries.push({ key: keyStr, value: valIr });
      }
    } finally {
      ctx.visiting.delete(node);
    }
    return { kind: "object", entries };
  }

  throw new ConversionAbortError({
    code: "YAML_SYNTAX_ERROR",
    position: nodePosition(ctx, node),
  });
}

function serializeIrToJson(node: IrNode, indent: 2 | 4 | "minify"): string {
  const isMinify = indent === "minify";
  const unit = indent === 4 ? "    " : "  ";
  const chunks: string[] = [];

  const emit = (current: IrNode, depth: number): void => {
    switch (current.kind) {
      case "null":
        chunks.push("null");
        return;
      case "boolean":
        chunks.push(current.value ? "true" : "false");
        return;
      case "number":
        chunks.push(current.raw);
        return;
      case "string":
        chunks.push(JSON.stringify(current.value));
        return;
      case "array": {
        if (current.items.length === 0) {
          chunks.push("[]");
          return;
        }
        chunks.push("[");
        const nextDepth = depth + 1;
        const childIndent = isMinify ? "" : unit.repeat(nextDepth);
        const closeIndent = isMinify ? "" : unit.repeat(depth);
        for (let i = 0; i < current.items.length; i += 1) {
          if (i > 0) chunks.push(",");
          if (!isMinify) {
            chunks.push("\n", childIndent);
          }
          emit(current.items[i], nextDepth);
        }
        if (!isMinify) {
          chunks.push("\n", closeIndent);
        }
        chunks.push("]");
        return;
      }
      case "object": {
        if (current.entries.length === 0) {
          chunks.push("{}");
          return;
        }
        chunks.push("{");
        const nextDepth = depth + 1;
        const childIndent = isMinify ? "" : unit.repeat(nextDepth);
        const closeIndent = isMinify ? "" : unit.repeat(depth);
        for (let i = 0; i < current.entries.length; i += 1) {
          if (i > 0) chunks.push(",");
          if (!isMinify) {
            chunks.push("\n", childIndent);
          }
          chunks.push(JSON.stringify(current.entries[i].key));
          chunks.push(isMinify ? ":" : ": ");
          emit(current.entries[i].value, nextDepth);
        }
        if (!isMinify) {
          chunks.push("\n", closeIndent);
        }
        chunks.push("}");
        return;
      }
    }
  };

  emit(node, 0);
  return chunks.join("");
}

/**
 * Detect whether a `parseSource` offset points at a dangerous `!!js/` tag in raw YAML text
 * so we classify it as `DANGEROUS_TAG_NOT_ALLOWED` even if `yaml` reported `TAG_RESOLVE_FAILED`.
 */
function inspectTagAtOffset(
  parseSource: string,
  startOffset: number,
  endOffset: number,
): "dangerous" | "unsupported" | null {
  const slice = parseSource.slice(
    Math.max(0, startOffset),
    Math.min(parseSource.length, Math.max(endOffset, startOffset + 64)),
  );
  const tagMatch = slice.match(/^!+[^\s,[\]{}]+/);
  if (!tagMatch) return null;
  const tag = tagMatch[0];
  if (isDangerousTag(tag)) return "dangerous";
  if (!ALLOWED_CORE_TAGS.has(tag)) return "unsupported";
  return null;
}

/**
 * Convert YAML 1.2 text into formatted or minified JSON text purely in browser memory.
 */
export function convertYamlToJson(
  source: string,
  rawOptions?: Partial<YamlToJsonOptions>,
): YamlJsonOutcome {
  const options = resolveYamlToJsonOptions(rawOptions);
  if (!options) {
    return {
      ok: false,
      direction: "yaml-to-json",
      bomIgnored: false,
      error: { code: "INVALID_OPTIONS" },
    };
  }

  const precheck = precheckJsonInput(source, options.maxInputBytes);
  if (!precheck.ok) {
    if (precheck.error.code === "EMPTY_INPUT") {
      return {
        ok: false,
        direction: "yaml-to-json",
        bomIgnored: precheck.bomIgnored,
        error: { code: "EMPTY_INPUT" },
      };
    }
    if (precheck.error.code === "INPUT_TOO_LARGE") {
      return {
        ok: false,
        direction: "yaml-to-json",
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
      direction: "yaml-to-json",
      bomIgnored: precheck.bomIgnored,
      error: {
        code: "INVALID_RAW_SURROGATE",
        position: precheck.error.position,
      },
    };
  }

  const bomOffset = precheck.bomIgnored ? 1 : 0;
  const parseSource = precheck.bomIgnored ? source.slice(1) : source;

  try {
    const docs = parseAllDocuments(parseSource, {
      schema: "core",
      version: "1.2",
      strict: true,
      uniqueKeys: false,
      keepSourceTokens: true,
      intAsBigInt: true,
      merge: false,
      logLevel: "silent",
    });

    // Inspect parser errors across all documents first
    for (const doc of docs) {
      if (doc.errors.length > 0) {
        const firstErr = doc.errors[0];
        const pos = offsetToPos({ source, bomOffset }, firstErr.pos?.[0]);

        if (firstErr.code === "TAG_RESOLVE_FAILED" && firstErr.pos) {
          const kind = inspectTagAtOffset(
            parseSource,
            firstErr.pos[0],
            firstErr.pos[1],
          );
          if (kind === "dangerous") {
            return {
              ok: false,
              direction: "yaml-to-json",
              bomIgnored: precheck.bomIgnored,
              error: { code: "DANGEROUS_TAG_NOT_ALLOWED", position: pos },
            };
          }
          if (kind === "unsupported") {
            return {
              ok: false,
              direction: "yaml-to-json",
              bomIgnored: precheck.bomIgnored,
              error: { code: "UNSUPPORTED_TAG", position: pos },
            };
          }
        }

        return {
          ok: false,
          direction: "yaml-to-json",
          bomIgnored: precheck.bomIgnored,
          error: {
            code: "YAML_SYNTAX_ERROR",
            position: pos,
          },
        };
      }
    }

    // Filter meaningful documents (comment-only or whitespace-only has contents === null)
    const nonEmptyDocs = docs.filter((doc) => doc.contents !== null);
    if (nonEmptyDocs.length === 0) {
      return {
        ok: false,
        direction: "yaml-to-json",
        bomIgnored: precheck.bomIgnored,
        error: {
          code: "NO_DATA_CONTENT",
          position: utf16OffsetToPosition(source, source.length),
        },
      };
    }

    if (nonEmptyDocs.length > 1 && !options.multiDocument) {
      const secondDoc = nonEmptyDocs[1];
      const secondStart =
        secondDoc.range?.[0] ?? secondDoc.contents?.range?.[0];
      return {
        ok: false,
        direction: "yaml-to-json",
        bomIgnored: precheck.bomIgnored,
        error: {
          code: "MULTI_DOCUMENT_NOT_ALLOWED",
          position: offsetToPos({ source, bomOffset }, secondStart),
          documentCount: nonEmptyDocs.length,
        },
      };
    }

    const ctx: WalkContext = {
      source,
      bomOffset,
      options,
      anchors: new Map(),
      visiting: new Set(),
      aliasExpansions: 0,
      expandedNodes: 0,
      warnings: [],
      totalWarnings: 0,
      duplicateKeysTotal: 0,
      commentsRemoved: 0,
    };

    // Count comments across all parsed documents (including comment-only header/footer docs)
    for (const doc of docs) {
      ctx.commentsRemoved += collectDocumentComments(doc);
    }

    let rootIr: IrNode;
    if (nonEmptyDocs.length === 1) {
      ctx.anchors.clear();
      ctx.visiting.clear();
      rootIr = convertNode(ctx, nonEmptyDocs[0].contents, 0, false);
    } else {
      const items: IrNode[] = [];
      for (const doc of nonEmptyDocs) {
        // Anchors are scoped per YAML document
        ctx.anchors.clear();
        ctx.visiting.clear();
        items.push(convertNode(ctx, doc.contents, 1, false));
      }
      rootIr = { kind: "array", items };
      addWarning(ctx, {
        kind: "multi-document-merged",
        count: nonEmptyDocs.length,
      });
    }

    if (ctx.commentsRemoved > 0) {
      addWarning(ctx, {
        kind: "comments-removed",
        count: ctx.commentsRemoved,
      });
    }

    const output = serializeIrToJson(rootIr, options.jsonIndent);
    const inputStats = measureLinesAndUtf8Bytes(source);
    const outputStats = measureLinesAndUtf8Bytes(output);

    const warningsSummary: YamlJsonWarningsSummary = {
      items: ctx.warnings,
      total: ctx.totalWarnings,
      truncated: ctx.totalWarnings > ctx.warnings.length,
      commentsRemoved: ctx.commentsRemoved,
      duplicateKeysTotal: ctx.duplicateKeysTotal,
    };

    return {
      ok: true,
      direction: "yaml-to-json",
      output,
      bomIgnored: precheck.bomIgnored,
      warnings: warningsSummary,
      metrics: {
        inputBytes: precheck.utf8Bytes,
        outputBytes: outputStats.bytes,
        inputLines: inputStats.lines,
        outputLines: outputStats.lines,
        documentCount: nonEmptyDocs.length,
      },
    };
  } catch (err) {
    if (err instanceof ConversionAbortError) {
      return {
        ok: false,
        direction: "yaml-to-json",
        bomIgnored: precheck.bomIgnored,
        error: err.yamlError,
      };
    }
    return {
      ok: false,
      direction: "yaml-to-json",
      bomIgnored: precheck.bomIgnored,
      error: { code: "RESOURCE_EXHAUSTED" },
    };
  }
}
