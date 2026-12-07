/**
 * @file Postman Collection v2.1 parser and serializer.
 * Supports nested folders, request URLs (string/object), Params, Headers,
 * Auth (Bearer/Basic/API Key), Body (raw/json/urlencoded/formdata),
 * collection-level variables, and non-blocking detection of unsupported scripts.
 *
 * Postman Collection v2.1 解析与序列化模块：支持嵌套目录、请求详情、鉴权、请求体、集合变量及脚本忽略检测。
 */
import type {
  ApiCollection,
  ApiRequest,
  AuthConfig,
  BodyConfig,
  CollectionFolder,
  CollectionNode,
  FormDataRow,
  KeyValueRow,
  VariableItem,
} from "../types.ts";
import {
  createDefaultAuth,
  createDefaultBody,
  createEmptyFormDataRow,
  createEmptyKeyValueRow,
  createEmptyRequest,
  createEmptyVariable,
  createId,
  normalizeHttpMethod,
} from "../utils/id.ts";
import { splitUrlParts, syncParamsFromUrl } from "../utils/urlParams.ts";

export const POSTMAN_V21_SCHEMA =
  "https://schema.getpostman.com/json/collection/v2.1.0/collection.json";

interface RawPostmanAuthItem {
  key?: unknown;
  value?: unknown;
}

interface RawPostmanAuth {
  type?: unknown;
  bearer?: unknown;
  basic?: unknown;
  apikey?: unknown;
}

interface RawPostmanEvent {
  listen?: unknown;
  script?: {
    exec?: unknown;
  };
}

interface RawPostmanQueryItem {
  key?: unknown;
  value?: unknown;
  disabled?: unknown;
  description?: unknown;
}

interface RawPostmanUrlObject {
  raw?: unknown;
  protocol?: unknown;
  host?: unknown;
  port?: unknown;
  path?: unknown;
  query?: unknown;
}

interface RawPostmanHeader {
  key?: unknown;
  value?: unknown;
  disabled?: unknown;
  description?: unknown;
}

interface RawPostmanBody {
  mode?: unknown;
  raw?: unknown;
  urlencoded?: unknown;
  formdata?: unknown;
  options?: {
    raw?: {
      language?: unknown;
    };
  };
}

interface RawPostmanRequest {
  method?: unknown;
  header?: unknown;
  url?: unknown;
  auth?: unknown;
  body?: unknown;
  description?: unknown;
}

interface RawPostmanItem {
  name?: unknown;
  description?: unknown;
  item?: unknown;
  request?: unknown;
  auth?: unknown;
  event?: unknown;
}

interface RawPostmanVariable {
  key?: unknown;
  value?: unknown;
  disabled?: unknown;
  type?: unknown;
}

export interface ParsedCollectionResult {
  collection: ApiCollection;
  requestCount: number;
  ignoredScriptCount: number;
}

function asString(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean")
    return String(value);
  return "";
}

function extractDescription(desc: unknown): string {
  if (typeof desc === "string") return desc;
  if (desc && typeof desc === "object" && "content" in desc) {
    return asString((desc as { content?: unknown }).content);
  }
  return "";
}

function countNonEmptyScripts(events: unknown): number {
  if (!Array.isArray(events)) return 0;
  let count = 0;
  for (const ev of events as RawPostmanEvent[]) {
    if (!ev || typeof ev !== "object") continue;
    const listen = asString(ev.listen).toLowerCase();
    if (listen !== "prerequest" && listen !== "test") continue;
    const exec = ev.script?.exec;
    if (Array.isArray(exec)) {
      const hasCode = exec.some((line) => asString(line).trim().length > 0);
      if (hasCode) count += 1;
    } else if (typeof exec === "string" && exec.trim().length > 0) {
      count += 1;
    }
  }
  return count;
}

function readAuthValue(section: unknown, key: string): string {
  if (Array.isArray(section)) {
    const found = (section as RawPostmanAuthItem[]).find(
      (item) => item && typeof item === "object" && asString(item.key) === key,
    );
    return found ? asString(found.value) : "";
  }
  if (section && typeof section === "object") {
    return asString((section as Record<string, unknown>)[key]);
  }
  return "";
}

function parsePostmanAuth(raw: unknown): AuthConfig | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const auth = raw as RawPostmanAuth;
  const type = asString(auth.type).toLowerCase();
  if (type === "noauth") {
    return createDefaultAuth({ type: "none" });
  }
  if (type === "bearer") {
    return createDefaultAuth({
      type: "bearer",
      bearerToken: readAuthValue(auth.bearer, "token"),
    });
  }
  if (type === "basic") {
    return createDefaultAuth({
      type: "basic",
      basicUsername: readAuthValue(auth.basic, "username"),
      basicPassword: readAuthValue(auth.basic, "password"),
    });
  }
  if (type === "apikey") {
    const locationRaw = readAuthValue(auth.apikey, "in").toLowerCase();
    return createDefaultAuth({
      type: "apikey",
      apiKeyName: readAuthValue(auth.apikey, "key") || "X-Api-Key",
      apiKeyValue: readAuthValue(auth.apikey, "value"),
      apiKeyIn: locationRaw === "query" ? "query" : "header",
    });
  }
  return undefined;
}

function parsePostmanUrl(rawUrl: unknown): {
  url: string;
  params: KeyValueRow[];
} {
  if (typeof rawUrl === "string") {
    return {
      url: rawUrl,
      params: syncParamsFromUrl(rawUrl, []),
    };
  }
  if (!rawUrl || typeof rawUrl !== "object") {
    return { url: "", params: [] };
  }
  const obj = rawUrl as RawPostmanUrlObject;
  let url = asString(obj.raw);
  if (!url) {
    const protocol = asString(obj.protocol);
    const host = Array.isArray(obj.host)
      ? obj.host.map(asString).filter(Boolean).join(".")
      : asString(obj.host);
    const port = asString(obj.port);
    const path = Array.isArray(obj.path)
      ? obj.path.map(asString).join("/")
      : asString(obj.path);
    const prefix = protocol ? `${protocol}://` : "";
    const portPart = port ? `:${port}` : "";
    const pathPart = path ? (path.startsWith("/") ? path : `/${path}`) : "";
    url = `${prefix}${host}${portPart}${pathPart}`;
  }

  const params: KeyValueRow[] =
    Array.isArray(obj.query) && obj.query.length > 0
      ? (obj.query as RawPostmanQueryItem[]).map((q) =>
          createEmptyKeyValueRow({
            key: asString(q?.key),
            value: asString(q?.value),
            enabled: !q?.disabled,
            description: extractDescription(q?.description),
          }),
        )
      : syncParamsFromUrl(url, []);

  return { url, params };
}

function parsePostmanHeaders(rawHeaders: unknown): KeyValueRow[] {
  if (!Array.isArray(rawHeaders)) return [];
  return (rawHeaders as RawPostmanHeader[])
    .filter((h) => h && typeof h === "object")
    .map((h) =>
      createEmptyKeyValueRow({
        key: asString(h.key),
        value: asString(h.value),
        enabled: !h.disabled,
        description: extractDescription(h.description),
      }),
    );
}

function parsePostmanBody(
  rawBody: unknown,
  headers: KeyValueRow[],
): BodyConfig {
  if (!rawBody || typeof rawBody !== "object") {
    return createDefaultBody({ mode: "none" });
  }
  const body = rawBody as RawPostmanBody;
  const mode = asString(body.mode).toLowerCase();

  if (mode === "raw") {
    const rawText = asString(body.raw);
    const langHint = asString(body.options?.raw?.language).toLowerCase();
    const contentType =
      headers
        .find((h) => h.enabled && h.key.toLowerCase() === "content-type")
        ?.value.toLowerCase() ?? "";

    if (langHint === "json" || contentType.includes("json")) {
      return createDefaultBody({ mode: "json", json: rawText });
    }
    if (langHint === "xml" || contentType.includes("xml")) {
      return createDefaultBody({
        mode: "raw",
        raw: rawText,
        rawLanguage: "xml",
      });
    }
    if (langHint === "html" || contentType.includes("html")) {
      return createDefaultBody({
        mode: "raw",
        raw: rawText,
        rawLanguage: "html",
      });
    }
    return createDefaultBody({
      mode: "raw",
      raw: rawText,
      rawLanguage: "text",
    });
  }

  if (mode === "urlencoded" && Array.isArray(body.urlencoded)) {
    const rows: KeyValueRow[] = (body.urlencoded as RawPostmanHeader[]).map(
      (item) =>
        createEmptyKeyValueRow({
          key: asString(item?.key),
          value: asString(item?.value),
          enabled: !item?.disabled,
          description: extractDescription(item?.description),
        }),
    );
    return createDefaultBody({ mode: "urlencoded", urlencoded: rows });
  }

  if (mode === "formdata" && Array.isArray(body.formdata)) {
    const rows: FormDataRow[] = (
      body.formdata as Array<Record<string, unknown>>
    ).map((item) => {
      const fieldType =
        asString(item?.type).toLowerCase() === "file" ? "file" : "text";
      const src = item?.src;
      const fileName =
        typeof src === "string"
          ? (src.split(/[\\/]/).pop() ?? src)
          : Array.isArray(src) && src.length > 0
            ? (asString(src[0]).split(/[\\/]/).pop() ?? "")
            : "";
      return createEmptyFormDataRow({
        key: asString(item?.key),
        value: fieldType === "text" ? asString(item?.value) : "",
        type: fieldType,
        file: null,
        fileName,
        enabled: !item?.disabled,
        description: extractDescription(item?.description),
      });
    });
    return createDefaultBody({ mode: "form-data", formData: rows });
  }

  return createDefaultBody({ mode: "none" });
}

function parsePostmanVariables(rawVars: unknown): VariableItem[] {
  if (!Array.isArray(rawVars)) return [];
  return (rawVars as RawPostmanVariable[])
    .filter((v) => v && typeof v === "object")
    .map((v) =>
      createEmptyVariable({
        key: asString(v.key),
        value: asString(v.value),
        enabled: !v.disabled,
        type:
          asString(v.type).toLowerCase() === "secret" ? "secret" : "default",
      }),
    );
}

/**
 * Determine whether an unknown parsed JSON value looks like a Postman Collection v2.x object.
 */
export function isPostmanCollectionJson(data: unknown): boolean {
  if (!data || typeof data !== "object" || Array.isArray(data)) return false;
  const obj = data as Record<string, unknown>;
  const info = obj.info as Record<string, unknown> | undefined;
  if (!info || typeof info !== "object") return false;
  const schema = asString(info.schema).toLowerCase();
  if (schema.includes("getpostman.com/json/collection")) return true;
  return Array.isArray(obj.item) && typeof info.name === "string";
}

/**
 * Parse a Postman Collection v2.1 JSON object into the internal ApiCollection tree.
 */
export function parsePostmanCollection(data: unknown): ParsedCollectionResult {
  if (!isPostmanCollectionJson(data)) {
    throw new Error("Invalid Postman Collection v2.1 JSON format.");
  }

  const root = data as Record<string, unknown>;
  const info = root.info as Record<string, unknown>;
  const collectionAuth = parsePostmanAuth(root.auth);
  let requestCount = 0;
  let ignoredScriptCount = countNonEmptyScripts(root.event);

  const parseItems = (
    rawItems: unknown,
    inheritedAuth?: AuthConfig,
  ): CollectionNode[] => {
    if (!Array.isArray(rawItems)) return [];
    const nodes: CollectionNode[] = [];

    for (const rawItem of rawItems as RawPostmanItem[]) {
      if (!rawItem || typeof rawItem !== "object") continue;
      ignoredScriptCount += countNonEmptyScripts(rawItem.event);

      const itemAuth = parsePostmanAuth(rawItem.auth);
      const effectiveInheritedAuth = itemAuth ?? inheritedAuth;

      // Folder node (contains nested item array and no direct request)
      if (Array.isArray(rawItem.item) && !rawItem.request) {
        const folder: CollectionFolder = {
          id: createId("fld"),
          kind: "folder",
          name: asString(rawItem.name) || "Folder",
          description: extractDescription(rawItem.description),
          auth: itemAuth,
          items: parseItems(rawItem.item, effectiveInheritedAuth),
        };
        nodes.push(folder);
        continue;
      }

      // Request node
      const reqObj: RawPostmanRequest =
        typeof rawItem.request === "string"
          ? { method: "GET", url: rawItem.request }
          : ((rawItem.request as RawPostmanRequest) ?? {});

      const { url, params } = parsePostmanUrl(reqObj.url);
      const headers = parsePostmanHeaders(reqObj.header);
      const body = parsePostmanBody(reqObj.body, headers);
      const requestAuth =
        parsePostmanAuth(reqObj.auth) ??
        effectiveInheritedAuth ??
        createDefaultAuth();

      const request: ApiRequest = createEmptyRequest({
        name: asString(rawItem.name) || url || "Untitled Request",
        method: normalizeHttpMethod(asString(reqObj.method)),
        url,
        params,
        headers,
        auth: { ...requestAuth },
        body,
        description:
          extractDescription(reqObj.description) ||
          extractDescription(rawItem.description),
      });

      requestCount += 1;
      nodes.push({
        id: createId("item"),
        kind: "request",
        request,
      });
    }

    return nodes;
  };

  const collection: ApiCollection = {
    id: createId("col"),
    name: asString(info.name) || "Imported Collection",
    description: extractDescription(info.description),
    schema: asString(info.schema) || POSTMAN_V21_SCHEMA,
    auth: collectionAuth,
    variables: parsePostmanVariables(root.variable),
    items: parseItems(root.item, collectionAuth),
  };

  return { collection, requestCount, ignoredScriptCount };
}

function serializeAuth(auth?: AuthConfig): Record<string, unknown> | undefined {
  if (!auth || auth.type === "none") return undefined;
  if (auth.type === "bearer") {
    return {
      type: "bearer",
      bearer: [{ key: "token", value: auth.bearerToken, type: "string" }],
    };
  }
  if (auth.type === "basic") {
    return {
      type: "basic",
      basic: [
        { key: "username", value: auth.basicUsername, type: "string" },
        { key: "password", value: auth.basicPassword, type: "string" },
      ],
    };
  }
  if (auth.type === "apikey") {
    return {
      type: "apikey",
      apikey: [
        { key: "key", value: auth.apiKeyName, type: "string" },
        { key: "value", value: auth.apiKeyValue, type: "string" },
        { key: "in", value: auth.apiKeyIn, type: "string" },
      ],
    };
  }
  return undefined;
}

function serializeUrl(request: ApiRequest): Record<string, unknown> {
  const { base } = splitUrlParts(request.url);
  const urlObj: Record<string, unknown> = {
    raw: request.url,
  };

  // Best-effort protocol/host/path breakdown for Postman compatibility
  const protoMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):\/\/(.*)$/.exec(base);
  if (protoMatch) {
    urlObj.protocol = protoMatch[1];
    const rest = protoMatch[2];
    const slashIdx = rest.indexOf("/");
    const hostPort = slashIdx >= 0 ? rest.slice(0, slashIdx) : rest;
    const pathStr = slashIdx >= 0 ? rest.slice(slashIdx + 1) : "";
    const colonIdx = hostPort.lastIndexOf(":");
    if (colonIdx > 0 && !hostPort.endsWith("}}")) {
      urlObj.host = hostPort.slice(0, colonIdx).split(".");
      urlObj.port = hostPort.slice(colonIdx + 1);
    } else {
      urlObj.host = hostPort.split(".");
    }
    if (pathStr) {
      urlObj.path = pathStr.split("/");
    }
  } else if (base) {
    const slashIdx = base.indexOf("/");
    if (slashIdx >= 0) {
      urlObj.host = [base.slice(0, slashIdx)];
      urlObj.path = base.slice(slashIdx + 1).split("/");
    } else {
      urlObj.host = [base];
    }
  }

  if (request.params.length > 0) {
    urlObj.query = request.params.map((p) => ({
      key: p.key,
      value: p.value,
      ...(p.enabled ? {} : { disabled: true }),
      ...(p.description ? { description: p.description } : {}),
    }));
  }

  return urlObj;
}

function serializeBody(body: BodyConfig): Record<string, unknown> | undefined {
  if (body.mode === "none") return undefined;
  if (body.mode === "json") {
    return {
      mode: "raw",
      raw: body.json,
      options: { raw: { language: "json" } },
    };
  }
  if (body.mode === "raw") {
    return {
      mode: "raw",
      raw: body.raw,
      options: { raw: { language: body.rawLanguage } },
    };
  }
  if (body.mode === "urlencoded") {
    return {
      mode: "urlencoded",
      urlencoded: body.urlencoded.map((row) => ({
        key: row.key,
        value: row.value,
        type: "text",
        ...(row.enabled ? {} : { disabled: true }),
        ...(row.description ? { description: row.description } : {}),
      })),
    };
  }
  if (body.mode === "form-data") {
    return {
      mode: "formdata",
      formdata: body.formData.map((row) => ({
        key: row.key,
        type: row.type,
        ...(row.type === "file"
          ? { src: row.file?.name || row.fileName || "" }
          : { value: row.value }),
        ...(row.enabled ? {} : { disabled: true }),
        ...(row.description ? { description: row.description } : {}),
      })),
    };
  }
  return undefined;
}

function serializeNodes(nodes: CollectionNode[]): Record<string, unknown>[] {
  return nodes.map((node) => {
    if (node.kind === "folder") {
      return {
        name: node.name,
        ...(node.description ? { description: node.description } : {}),
        ...(node.auth ? { auth: serializeAuth(node.auth) } : {}),
        item: serializeNodes(node.items),
      };
    }
    const { request } = node;
    const serializedAuth = serializeAuth(request.auth);
    const serializedBody = serializeBody(request.body);
    return {
      name: request.name,
      request: {
        method: request.method,
        ...(serializedAuth ? { auth: serializedAuth } : {}),
        header: request.headers.map((h) => ({
          key: h.key,
          value: h.value,
          type: "text",
          ...(h.enabled ? {} : { disabled: true }),
          ...(h.description ? { description: h.description } : {}),
        })),
        ...(serializedBody ? { body: serializedBody } : {}),
        url: serializeUrl(request),
        ...(request.description ? { description: request.description } : {}),
      },
      response: [],
    };
  });
}

/**
 * Export an in-memory ApiCollection as a standard Postman Collection v2.1 JSON string.
 */
export function serializePostmanCollection(collection: ApiCollection): string {
  const payload: Record<string, unknown> = {
    info: {
      _postman_id: collection.id,
      name: collection.name,
      ...(collection.description
        ? { description: collection.description }
        : {}),
      schema: POSTMAN_V21_SCHEMA,
    },
    item: serializeNodes(collection.items),
  };

  if (collection.auth && collection.auth.type !== "none") {
    payload.auth = serializeAuth(collection.auth);
  }

  if (collection.variables.length > 0) {
    payload.variable = collection.variables.map((v) => ({
      key: v.key,
      value: v.value,
      type: v.type === "secret" ? "secret" : "string",
      ...(v.enabled ? {} : { disabled: true }),
    }));
  }

  return JSON.stringify(payload, null, 2);
}
