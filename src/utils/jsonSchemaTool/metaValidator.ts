/**
 * @file Stage 2: JSON Schema meta-validation, draft resolution, embedded resource indexing,
 * remote `$ref` hard-blocking, unconditional circular `$ref` detection, and regex compilation.
 *
 * 阶段 2：Schema 合法性与安全检查（Draft 白名单识别、本地资源/$anchor 索引、
 * 远程 $ref 硬拦截、无终止循环引用检测、非法关键字与正则校验）。
 */
import type { JsonPosition } from "../jsonTool/types.ts";
import {
  escapeJsonPointerSegment,
  unescapeJsonPointerSegment,
} from "./pointerParser.ts";
import type {
  JsonSchemaDraft,
  JsonSchemaDraftSelection,
  SchemaDiagnosticError,
  SchemaValidationWarning,
} from "./types.ts";

export type SchemaObject = Record<string, unknown>;
export type SchemaNode = boolean | SchemaObject;

export interface IndexedSchemaResource {
  id: string;
  pointer: string;
  schema: SchemaNode;
  anchors: Map<string, { schema: SchemaNode; pointer: string }>;
  dynamicAnchors: Map<string, { schema: SchemaNode; pointer: string }>;
}

export interface CompiledSchemaContext {
  rootSchema: SchemaNode;
  effectiveDraft: JsonSchemaDraft;
  draftSource: "schema" | "manual" | "default";
  rootResource: IndexedSchemaResource;
  /** Map from normalized resource `$id` to its indexed resource. */
  resourcesById: Map<string, IndexedSchemaResource>;
  /** Map from schema object identity to its owning resource. */
  ownerByNode: WeakMap<SchemaObject, IndexedSchemaResource>;
  /** Map from schema object identity to its canonical JSON Pointer in the document (e.g. "#/$defs/user"). */
  pointerByNode: WeakMap<SchemaObject, string>;
  /** Pre-compiled regexes for `pattern` and `patternProperties` keys. */
  compiledRegexes: Map<string, RegExp>;
  /** Non-fatal warnings (e.g. unknown keywords retained as annotations). */
  warnings: SchemaValidationWarning[];
}

export interface MetaValidationSuccess {
  ok: true;
  compiled: CompiledSchemaContext;
}

export interface MetaValidationFailure {
  ok: false;
  error: SchemaDiagnosticError;
}

export type MetaValidationResult =
  | MetaValidationSuccess
  | MetaValidationFailure;

const DRAFT_URI_MAP: Record<string, JsonSchemaDraft> = {
  "https://json-schema.org/draft/2020-12/schema": "2020-12",
  "http://json-schema.org/draft/2020-12/schema": "2020-12",
  "https://json-schema.org/draft/2019-09/schema": "2019-09",
  "http://json-schema.org/draft/2019-09/schema": "2019-09",
  "http://json-schema.org/draft-07/schema": "draft-07",
  "https://json-schema.org/draft-07/schema": "draft-07",
};

const ALLOWED_TYPES = new Set([
  "null",
  "boolean",
  "object",
  "array",
  "number",
  "integer",
  "string",
]);

const KNOWN_KEYWORDS = new Set([
  "$schema",
  "$id",
  "id",
  "$ref",
  "$dynamicRef",
  "$anchor",
  "$dynamicAnchor",
  "$defs",
  "definitions",
  "$comment",
  "$vocabulary",
  "title",
  "description",
  "default",
  "deprecated",
  "readOnly",
  "writeOnly",
  "examples",
  "type",
  "enum",
  "const",
  "multipleOf",
  "maximum",
  "exclusiveMaximum",
  "minimum",
  "exclusiveMinimum",
  "maxLength",
  "minLength",
  "pattern",
  "format",
  "contentEncoding",
  "contentMediaType",
  "contentSchema",
  "items",
  "prefixItems",
  "additionalItems",
  "unevaluatedItems",
  "contains",
  "minContains",
  "maxContains",
  "maxItems",
  "minItems",
  "uniqueItems",
  "maxProperties",
  "minProperties",
  "required",
  "dependentRequired",
  "dependentSchemas",
  "dependencies",
  "properties",
  "patternProperties",
  "additionalProperties",
  "unevaluatedProperties",
  "propertyNames",
  "allOf",
  "anyOf",
  "oneOf",
  "not",
  "if",
  "then",
  "else",
]);

const MAX_UNKNOWN_KEYWORD_WARNINGS = 200;

function isPlainObject(value: unknown): value is SchemaObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSchemaNode(value: unknown): value is SchemaNode {
  return typeof value === "boolean" || isPlainObject(value);
}

function normalizeSchemaUri(uri: string): string {
  const trimmed = uri.trim();
  return trimmed.endsWith("#") ? trimmed.slice(0, -1) : trimmed;
}

function appendSchemaPointer(base: string, segment: string | number): string {
  const escaped = escapeJsonPointerSegment(String(segment));
  return base === "#" ? `#/${escaped}` : `${base}/${escaped}`;
}

function pointerToLocationKey(schemaPath: string): string {
  if (schemaPath === "#" || schemaPath === "#/") return "/";
  return schemaPath.startsWith("#") ? schemaPath.slice(1) : schemaPath;
}

function lookupSchemaPos(
  locations: Map<string, JsonPosition>,
  schemaPath: string,
): JsonPosition | undefined {
  return locations.get(pointerToLocationKey(schemaPath)) ?? locations.get("/");
}

/**
 * Safely resolve a relative URI against a base URI without performing any network activity.
 * Returns null if resolution is not possible.
 */
function resolveUriAgainstBase(ref: string, baseId: string): string | null {
  try {
    if (baseId) {
      return new URL(ref, baseId).href;
    }
    return new URL(ref).href;
  } catch {
    return null;
  }
}

function hasExternalScheme(ref: string): boolean {
  return /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(ref);
}

/**
 * Resolve a local JSON Pointer (e.g. "#/$defs/user" or "#") against a base schema node.
 */
export function resolveJsonPointer(
  root: SchemaNode,
  fragment: string,
): SchemaNode | undefined {
  if (fragment === "" || fragment === "/") {
    return root;
  }
  if (!fragment.startsWith("/")) {
    return undefined;
  }
  const segments = fragment
    .slice(1)
    .split("/")
    .map((seg) => {
      let decoded = seg;
      try {
        decoded = decodeURIComponent(seg);
      } catch {
        // Keep raw segment if percent-decoding fails
      }
      return unescapeJsonPointerSegment(decoded);
    });

  let current: unknown = root;
  for (const seg of segments) {
    if (Array.isArray(current)) {
      if (!/^(?:0|[1-9]\d*)$/.test(seg)) return undefined;
      const idx = Number(seg);
      if (idx >= current.length) return undefined;
      current = current[idx];
    } else if (isPlainObject(current)) {
      if (!Object.prototype.hasOwnProperty.call(current, seg)) {
        return undefined;
      }
      current = current[seg];
    } else {
      return undefined;
    }
  }
  return isSchemaNode(current) ? current : undefined;
}

export interface ResolvedRefTarget {
  schema: SchemaNode;
  pointer: string;
  resource: IndexedSchemaResource;
}

/**
 * Resolve a `$ref` or `$dynamicRef` strictly within the compiled in-memory schema document.
 * External URIs that are not embedded `$id` resources return `{ kind: "remote-blocked" }`.
 */
export function resolveLocalRef(
  ref: string,
  currentResource: IndexedSchemaResource,
  compiled: Pick<
    CompiledSchemaContext,
    "rootResource" | "resourcesById" | "pointerByNode"
  >,
  isDynamic = false,
):
  | { kind: "ok"; target: ResolvedRefTarget }
  | { kind: "remote-blocked" }
  | { kind: "unresolvable" } {
  const trimmed = ref.trim();
  if (trimmed.length === 0) {
    return { kind: "unresolvable" };
  }

  // Case 1: Pure fragment reference within current resource (e.g. "#", "#/$defs/foo", "#myAnchor")
  if (trimmed.startsWith("#")) {
    const fragment = trimmed.slice(1);
    if (fragment === "" || fragment.startsWith("/")) {
      const target = resolveJsonPointer(currentResource.schema, fragment);
      if (target === undefined) return { kind: "unresolvable" };
      const pointer =
        isPlainObject(target) && compiled.pointerByNode.has(target)
          ? compiled.pointerByNode.get(target)!
          : fragment === ""
            ? currentResource.pointer
            : `${currentResource.pointer === "#" ? "#" : currentResource.pointer}${fragment}`;
      return {
        kind: "ok",
        target: { schema: target, pointer, resource: currentResource },
      };
    }

    // Named anchor / dynamicAnchor in current resource (or root resource for dynamicAnchor)
    if (isDynamic) {
      const dynRoot = compiled.rootResource.dynamicAnchors.get(fragment);
      if (dynRoot) {
        return {
          kind: "ok",
          target: {
            schema: dynRoot.schema,
            pointer: dynRoot.pointer,
            resource: compiled.rootResource,
          },
        };
      }
      const dynLocal = currentResource.dynamicAnchors.get(fragment);
      if (dynLocal) {
        return {
          kind: "ok",
          target: {
            schema: dynLocal.schema,
            pointer: dynLocal.pointer,
            resource: currentResource,
          },
        };
      }
    }
    const anchor = currentResource.anchors.get(fragment);
    if (anchor) {
      return {
        kind: "ok",
        target: {
          schema: anchor.schema,
          pointer: anchor.pointer,
          resource: currentResource,
        },
      };
    }
    return { kind: "unresolvable" };
  }

  // Case 2: Non-fragment URI — ONLY allowed if it matches an embedded `$id` resource inside this document!
  const hashIdx = trimmed.indexOf("#");
  const uriPart = hashIdx === -1 ? trimmed : trimmed.slice(0, hashIdx);
  const fragmentPart = hashIdx === -1 ? "" : trimmed.slice(hashIdx + 1);

  const candidates: string[] = [normalizeSchemaUri(uriPart)];
  if (currentResource.id) {
    const resolved = resolveUriAgainstBase(uriPart, currentResource.id);
    if (resolved) candidates.push(normalizeSchemaUri(resolved));
  }
  if (
    compiled.rootResource.id &&
    compiled.rootResource.id !== currentResource.id
  ) {
    const resolved = resolveUriAgainstBase(uriPart, compiled.rootResource.id);
    if (resolved) candidates.push(normalizeSchemaUri(resolved));
  }

  let matchedResource: IndexedSchemaResource | undefined;
  for (const candidate of candidates) {
    const found = compiled.resourcesById.get(candidate);
    if (found) {
      matchedResource = found;
      break;
    }
  }

  if (!matchedResource) {
    // Hard-block any external protocol or non-embedded URI reference!
    if (hasExternalScheme(trimmed) || uriPart.length > 0) {
      return { kind: "remote-blocked" };
    }
    return { kind: "unresolvable" };
  }

  if (fragmentPart === "" || fragmentPart.startsWith("/")) {
    const target = resolveJsonPointer(matchedResource.schema, fragmentPart);
    if (target === undefined) return { kind: "unresolvable" };
    const pointer =
      isPlainObject(target) && compiled.pointerByNode.has(target)
        ? compiled.pointerByNode.get(target)!
        : matchedResource.pointer;
    return {
      kind: "ok",
      target: { schema: target, pointer, resource: matchedResource },
    };
  }

  const anchor =
    (isDynamic
      ? matchedResource.dynamicAnchors.get(fragmentPart)
      : undefined) ?? matchedResource.anchors.get(fragmentPart);
  if (anchor) {
    return {
      kind: "ok",
      target: {
        schema: anchor.schema,
        pointer: anchor.pointer,
        resource: matchedResource,
      },
    };
  }
  return { kind: "unresolvable" };
}

function isNonNegativeInteger(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    Number.isInteger(value) &&
    value >= 0
  );
}

/**
 * Stage 2 entry point: validate Schema meta-rules, resolve Draft, index embedded
 * resources & anchors, hard-block remote `$ref`, detect unconditional circular `$ref`,
 * and pre-compile all schema regexes.
 */
export function compileAndValidateSchema(
  rawSchema: unknown,
  draftSelection: JsonSchemaDraftSelection,
  schemaLocations: Map<string, JsonPosition>,
): MetaValidationResult {
  if (!isSchemaNode(rawSchema)) {
    return {
      ok: false,
      error: {
        stage: "schema-meta",
        target: "schema",
        code: "SCHEMA_NOT_OBJECT_OR_BOOL",
        schemaPath: "#",
        position: lookupSchemaPos(schemaLocations, "#"),
      },
    };
  }

  // 1. Draft detection / whitelist check
  let effectiveDraft: JsonSchemaDraft = "2020-12";
  let draftSource: "schema" | "manual" | "default" = "default";

  if (draftSelection !== "auto") {
    effectiveDraft = draftSelection;
    draftSource = "manual";
  } else if (isPlainObject(rawSchema) && "$schema" in rawSchema) {
    const declared = rawSchema.$schema;
    if (typeof declared !== "string") {
      return {
        ok: false,
        error: {
          stage: "schema-meta",
          target: "schema",
          code: "INVALID_SCHEMA_KEYWORD",
          schemaPath: "#/$schema",
          keyword: "$schema",
          position: lookupSchemaPos(schemaLocations, "#/$schema"),
          detail: "$schema must be a string",
        },
      };
    }
    const normalized = normalizeSchemaUri(declared);
    const matched = DRAFT_URI_MAP[normalized];
    if (!matched) {
      return {
        ok: false,
        error: {
          stage: "schema-meta",
          target: "schema",
          code: "UNSUPPORTED_DRAFT",
          schemaPath: "#/$schema",
          keyword: "$schema",
          draftValue: declared,
          position: lookupSchemaPos(schemaLocations, "#/$schema"),
        },
      };
    }
    effectiveDraft = matched;
    draftSource = "schema";
  }

  const rootIdRaw =
    isPlainObject(rawSchema) && typeof rawSchema.$id === "string"
      ? normalizeSchemaUri(rawSchema.$id)
      : "";

  const rootResource: IndexedSchemaResource = {
    id: rootIdRaw,
    pointer: "#",
    schema: rawSchema,
    anchors: new Map(),
    dynamicAnchors: new Map(),
  };

  const resourcesById = new Map<string, IndexedSchemaResource>();
  if (rootIdRaw) {
    resourcesById.set(rootIdRaw, rootResource);
  }
  const ownerByNode = new WeakMap<SchemaObject, IndexedSchemaResource>();
  const pointerByNode = new WeakMap<SchemaObject, string>();
  const compiledRegexes = new Map<string, RegExp>();
  const warnings: SchemaValidationWarning[] = [];

  interface VisitItem {
    node: SchemaNode;
    pointer: string;
    resource: IndexedSchemaResource;
  }

  const allSchemaNodes: VisitItem[] = [];

  const failMeta = (
    code: SchemaDiagnosticError["code"],
    schemaPath: string,
    extra?: Partial<SchemaDiagnosticError>,
  ): MetaValidationFailure => ({
    ok: false,
    error: {
      stage: "schema-meta",
      target: "schema",
      code,
      schemaPath,
      position: lookupSchemaPos(schemaLocations, schemaPath),
      ...extra,
    },
  });

  // Pass 1: Walk schema tree, validate keyword types/regexes, index embedded `$id` and `$anchor`.
  const stack: VisitItem[] = [
    { node: rawSchema, pointer: "#", resource: rootResource },
  ];

  while (stack.length > 0) {
    const item = stack.pop()!;
    const { node, pointer } = item;
    let currentResource = item.resource;

    if (typeof node === "boolean") {
      allSchemaNodes.push({ node, pointer, resource: currentResource });
      continue;
    }

    // Handle embedded `$id` (for non-root nodes)
    if (pointer !== "#" && "$id" in node) {
      if (typeof node.$id !== "string" || node.$id.trim().length === 0) {
        return failMeta(
          "INVALID_SCHEMA_KEYWORD",
          appendSchemaPointer(pointer, "$id"),
          {
            keyword: "$id",
            detail: "$id must be a non-empty string",
          },
        );
      }
      const rawId = node.$id.trim();
      const resolvedId =
        currentResource.id && !hasExternalScheme(rawId)
          ? normalizeSchemaUri(
              resolveUriAgainstBase(rawId, currentResource.id) ?? rawId,
            )
          : normalizeSchemaUri(rawId);

      if (resourcesById.has(resolvedId)) {
        return failMeta(
          "DUPLICATE_SCHEMA_ID",
          appendSchemaPointer(pointer, "$id"),
          {
            keyword: "$id",
            refValue: resolvedId,
          },
        );
      }

      const embeddedResource: IndexedSchemaResource = {
        id: resolvedId,
        pointer,
        schema: node,
        anchors: new Map(),
        dynamicAnchors: new Map(),
      };
      resourcesById.set(resolvedId, embeddedResource);
      currentResource = embeddedResource;
    }

    ownerByNode.set(node, currentResource);
    pointerByNode.set(node, pointer);
    allSchemaNodes.push({ node, pointer, resource: currentResource });

    // Index `$anchor` / `$dynamicAnchor`
    if ("$anchor" in node) {
      if (typeof node.$anchor !== "string" || node.$anchor.length === 0) {
        return failMeta(
          "INVALID_SCHEMA_KEYWORD",
          appendSchemaPointer(pointer, "$anchor"),
          { keyword: "$anchor", detail: "$anchor must be a non-empty string" },
        );
      }
      currentResource.anchors.set(node.$anchor, { schema: node, pointer });
    }
    if ("$dynamicAnchor" in node) {
      if (
        typeof node.$dynamicAnchor !== "string" ||
        node.$dynamicAnchor.length === 0
      ) {
        return failMeta(
          "INVALID_SCHEMA_KEYWORD",
          appendSchemaPointer(pointer, "$dynamicAnchor"),
          {
            keyword: "$dynamicAnchor",
            detail: "$dynamicAnchor must be a non-empty string",
          },
        );
      }
      currentResource.dynamicAnchors.set(node.$dynamicAnchor, {
        schema: node,
        pointer,
      });
    }

    // Validate keywords & push subschemas
    for (const [key, val] of Object.entries(node)) {
      const kwPointer = appendSchemaPointer(pointer, key);

      if (!KNOWN_KEYWORDS.has(key)) {
        if (warnings.length < MAX_UNKNOWN_KEYWORD_WARNINGS) {
          warnings.push({
            kind: "unknown-keyword",
            schemaPath: kwPointer,
            keyword: key,
          });
        }
        continue;
      }

      switch (key) {
        case "$ref":
        case "$dynamicRef":
          if (typeof val !== "string") {
            return failMeta("INVALID_SCHEMA_KEYWORD", kwPointer, {
              keyword: key,
              detail: `${key} must be a string`,
            });
          }
          break;

        case "type":
          if (typeof val === "string") {
            if (!ALLOWED_TYPES.has(val)) {
              return failMeta("INVALID_SCHEMA_KEYWORD", kwPointer, {
                keyword: "type",
                detail: `Unknown type "${val}"`,
              });
            }
          } else if (Array.isArray(val) && val.length > 0) {
            const seen = new Set<string>();
            for (const entry of val) {
              if (
                typeof entry !== "string" ||
                !ALLOWED_TYPES.has(entry) ||
                seen.has(entry)
              ) {
                return failMeta("INVALID_SCHEMA_KEYWORD", kwPointer, {
                  keyword: "type",
                  detail:
                    "type array must contain unique valid JSON Schema types",
                });
              }
              seen.add(entry);
            }
          } else {
            return failMeta("INVALID_SCHEMA_KEYWORD", kwPointer, {
              keyword: "type",
              detail:
                "type must be a valid type string or non-empty array of types",
            });
          }
          break;

        case "enum":
          if (
            !Array.isArray(val) ||
            (effectiveDraft === "draft-07" && val.length === 0)
          ) {
            return failMeta("INVALID_SCHEMA_KEYWORD", kwPointer, {
              keyword: "enum",
              detail: "enum must be an array",
            });
          }
          break;

        case "required":
          if (!Array.isArray(val) || !val.every((v) => typeof v === "string")) {
            return failMeta("INVALID_SCHEMA_KEYWORD", kwPointer, {
              keyword: "required",
              detail: "required must be an array of strings",
            });
          }
          break;

        case "minimum":
        case "maximum":
        case "exclusiveMinimum":
        case "exclusiveMaximum":
          if (typeof val !== "number" || !Number.isFinite(val)) {
            return failMeta("INVALID_SCHEMA_KEYWORD", kwPointer, {
              keyword: key,
              detail: `${key} must be a finite number`,
            });
          }
          break;

        case "multipleOf":
          if (typeof val !== "number" || !Number.isFinite(val) || val <= 0) {
            return failMeta("INVALID_SCHEMA_KEYWORD", kwPointer, {
              keyword: "multipleOf",
              detail: "multipleOf must be a number strictly greater than 0",
            });
          }
          break;

        case "minLength":
        case "maxLength":
        case "minItems":
        case "maxItems":
        case "minProperties":
        case "maxProperties":
        case "minContains":
        case "maxContains":
          if (!isNonNegativeInteger(val)) {
            return failMeta("INVALID_SCHEMA_KEYWORD", kwPointer, {
              keyword: key,
              detail: `${key} must be a non-negative integer`,
            });
          }
          break;

        case "uniqueItems":
          if (typeof val !== "boolean") {
            return failMeta("INVALID_SCHEMA_KEYWORD", kwPointer, {
              keyword: "uniqueItems",
              detail: "uniqueItems must be a boolean",
            });
          }
          break;

        case "pattern":
          if (typeof val !== "string") {
            return failMeta("INVALID_SCHEMA_KEYWORD", kwPointer, {
              keyword: "pattern",
              detail: "pattern must be a string",
            });
          }
          if (!compiledRegexes.has(val)) {
            try {
              compiledRegexes.set(val, new RegExp(val, "u"));
            } catch {
              try {
                compiledRegexes.set(val, new RegExp(val));
              } catch {
                return failMeta("INVALID_SCHEMA_REGEX", kwPointer, {
                  keyword: "pattern",
                });
              }
            }
          }
          break;

        case "format":
          if (typeof val !== "string") {
            return failMeta("INVALID_SCHEMA_KEYWORD", kwPointer, {
              keyword: "format",
              detail: "format must be a string",
            });
          }
          break;

        case "properties":
        case "$defs":
        case "definitions":
        case "dependentSchemas":
          if (!isPlainObject(val)) {
            return failMeta("INVALID_SCHEMA_KEYWORD", kwPointer, {
              keyword: key,
              detail: `${key} must be an object`,
            });
          }
          for (const [subKey, subVal] of Object.entries(val)) {
            const subPtr = appendSchemaPointer(kwPointer, subKey);
            if (!isSchemaNode(subVal)) {
              return failMeta("INVALID_SCHEMA_KEYWORD", subPtr, {
                keyword: key,
                detail: `${key} entries must be valid schemas`,
              });
            }
            stack.push({
              node: subVal,
              pointer: subPtr,
              resource: currentResource,
            });
          }
          break;

        case "patternProperties":
          if (!isPlainObject(val)) {
            return failMeta("INVALID_SCHEMA_KEYWORD", kwPointer, {
              keyword: "patternProperties",
              detail: "patternProperties must be an object",
            });
          }
          for (const [pat, subVal] of Object.entries(val)) {
            const subPtr = appendSchemaPointer(kwPointer, pat);
            if (!compiledRegexes.has(pat)) {
              try {
                compiledRegexes.set(pat, new RegExp(pat, "u"));
              } catch {
                try {
                  compiledRegexes.set(pat, new RegExp(pat));
                } catch {
                  return failMeta("INVALID_SCHEMA_REGEX", subPtr, {
                    keyword: "patternProperties",
                  });
                }
              }
            }
            if (!isSchemaNode(subVal)) {
              return failMeta("INVALID_SCHEMA_KEYWORD", subPtr, {
                keyword: "patternProperties",
                detail: "patternProperties values must be valid schemas",
              });
            }
            stack.push({
              node: subVal,
              pointer: subPtr,
              resource: currentResource,
            });
          }
          break;

        case "additionalProperties":
        case "additionalItems":
        case "unevaluatedProperties":
        case "unevaluatedItems":
        case "contains":
        case "not":
        case "if":
        case "then":
        case "else":
        case "propertyNames":
        case "contentSchema":
          if (!isSchemaNode(val)) {
            return failMeta("INVALID_SCHEMA_KEYWORD", kwPointer, {
              keyword: key,
              detail: `${key} must be a valid schema (object or boolean)`,
            });
          }
          stack.push({
            node: val,
            pointer: kwPointer,
            resource: currentResource,
          });
          break;

        case "items":
          if (isSchemaNode(val)) {
            stack.push({
              node: val,
              pointer: kwPointer,
              resource: currentResource,
            });
          } else if (Array.isArray(val) && effectiveDraft !== "2020-12") {
            for (let i = 0; i < val.length; i += 1) {
              const subPtr = appendSchemaPointer(kwPointer, i);
              if (!isSchemaNode(val[i])) {
                return failMeta("INVALID_SCHEMA_KEYWORD", subPtr, {
                  keyword: "items",
                  detail: "items array elements must be valid schemas",
                });
              }
              stack.push({
                node: val[i] as SchemaNode,
                pointer: subPtr,
                resource: currentResource,
              });
            }
          } else {
            return failMeta("INVALID_SCHEMA_KEYWORD", kwPointer, {
              keyword: "items",
              detail:
                effectiveDraft === "2020-12"
                  ? "In Draft 2020-12, items must be a schema (use prefixItems for tuple validation)"
                  : "items must be a schema or an array of schemas",
            });
          }
          break;

        case "prefixItems":
          if (!Array.isArray(val) || val.length === 0) {
            return failMeta("INVALID_SCHEMA_KEYWORD", kwPointer, {
              keyword: "prefixItems",
              detail: "prefixItems must be a non-empty array of schemas",
            });
          }
          for (let i = 0; i < val.length; i += 1) {
            const subPtr = appendSchemaPointer(kwPointer, i);
            if (!isSchemaNode(val[i])) {
              return failMeta("INVALID_SCHEMA_KEYWORD", subPtr, {
                keyword: "prefixItems",
                detail: "prefixItems elements must be valid schemas",
              });
            }
            stack.push({
              node: val[i] as SchemaNode,
              pointer: subPtr,
              resource: currentResource,
            });
          }
          break;

        case "allOf":
        case "anyOf":
        case "oneOf":
          if (!Array.isArray(val) || val.length === 0) {
            return failMeta("INVALID_SCHEMA_KEYWORD", kwPointer, {
              keyword: key,
              detail: `${key} must be a non-empty array of schemas`,
            });
          }
          for (let i = 0; i < val.length; i += 1) {
            const subPtr = appendSchemaPointer(kwPointer, i);
            if (!isSchemaNode(val[i])) {
              return failMeta("INVALID_SCHEMA_KEYWORD", subPtr, {
                keyword: key,
                detail: `${key} elements must be valid schemas`,
              });
            }
            stack.push({
              node: val[i] as SchemaNode,
              pointer: subPtr,
              resource: currentResource,
            });
          }
          break;

        case "dependentRequired":
          if (!isPlainObject(val)) {
            return failMeta("INVALID_SCHEMA_KEYWORD", kwPointer, {
              keyword: "dependentRequired",
              detail: "dependentRequired must be an object",
            });
          }
          for (const [depKey, depVal] of Object.entries(val)) {
            if (
              !Array.isArray(depVal) ||
              !depVal.every((entry) => typeof entry === "string")
            ) {
              return failMeta(
                "INVALID_SCHEMA_KEYWORD",
                appendSchemaPointer(kwPointer, depKey),
                {
                  keyword: "dependentRequired",
                  detail: "dependentRequired values must be arrays of strings",
                },
              );
            }
          }
          break;

        case "dependencies":
          if (!isPlainObject(val)) {
            return failMeta("INVALID_SCHEMA_KEYWORD", kwPointer, {
              keyword: "dependencies",
              detail: "dependencies must be an object",
            });
          }
          for (const [depKey, depVal] of Object.entries(val)) {
            const depPtr = appendSchemaPointer(kwPointer, depKey);
            if (Array.isArray(depVal)) {
              if (!depVal.every((entry) => typeof entry === "string")) {
                return failMeta("INVALID_SCHEMA_KEYWORD", depPtr, {
                  keyword: "dependencies",
                  detail: "dependencies property lists must contain strings",
                });
              }
            } else if (isSchemaNode(depVal)) {
              stack.push({
                node: depVal,
                pointer: depPtr,
                resource: currentResource,
              });
            } else {
              return failMeta("INVALID_SCHEMA_KEYWORD", depPtr, {
                keyword: "dependencies",
                detail: "dependencies values must be string arrays or schemas",
              });
            }
          }
          break;

        default:
          break;
      }
    }
  }

  const compiled: CompiledSchemaContext = {
    rootSchema: rawSchema,
    effectiveDraft,
    draftSource,
    rootResource,
    resourcesById,
    ownerByNode,
    pointerByNode,
    compiledRegexes,
    warnings,
  };

  // Pass 2: Hard-block remote `$ref` / `$dynamicRef`, verify local resolvability,
  // and detect direct/indirect unconditional circular `$ref` loops.
  for (const { node, pointer, resource } of allSchemaNodes) {
    if (!isPlainObject(node)) continue;

    for (const refKey of ["$ref", "$dynamicRef"] as const) {
      if (!(refKey in node)) continue;
      const refVal = node[refKey] as string;
      const refPtr = appendSchemaPointer(pointer, refKey);
      const isDynamic = refKey === "$dynamicRef";
      const resolved = resolveLocalRef(refVal, resource, compiled, isDynamic);

      if (resolved.kind === "remote-blocked") {
        return failMeta("REMOTE_REF_BLOCKED", refPtr, {
          keyword: refKey,
          refValue: refVal,
        });
      }
      if (resolved.kind === "unresolvable") {
        return failMeta("UNRESOLVABLE_REF", refPtr, {
          keyword: refKey,
          refValue: refVal,
        });
      }

      // Check unconditional `$ref` chain for direct/indirect cycles (A -> B -> A)
      const visited = new Set<string>([pointer]);
      let currNode: SchemaNode = resolved.target.schema;
      let currPtr = resolved.target.pointer;
      let currRes = resolved.target.resource;

      while (isPlainObject(currNode)) {
        if (visited.has(currPtr)) {
          return failMeta("CIRCULAR_REF", refPtr, {
            keyword: refKey,
            refValue: refVal,
          });
        }
        visited.add(currPtr);

        const nextRefKey =
          typeof currNode.$ref === "string"
            ? "$ref"
            : typeof currNode.$dynamicRef === "string"
              ? "$dynamicRef"
              : null;
        if (!nextRefKey) break;

        const nextRefVal = currNode[nextRefKey] as string;
        const nextResolved = resolveLocalRef(
          nextRefVal,
          currRes,
          compiled,
          nextRefKey === "$dynamicRef",
        );
        if (nextResolved.kind !== "ok") break;
        currNode = nextResolved.target.schema;
        currPtr = nextResolved.target.pointer;
        currRes = nextResolved.target.resource;
      }
    }
  }

  return { ok: true, compiled };
}
