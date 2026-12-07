/**
 * @file Request materialization (variable resolution, auth injection, body building)
 * and Fetch API execution with AbortController, timeout, and Web CORS/Mixed-Content diagnostics.
 *
 * 请求组装与执行引擎：完成变量替换、鉴权注入、Body 构造、AbortController 取消与超时控制，
 * 并提供 Web 端 CORS、网络不可达及混合内容错误归类。
 */
import type {
  ApiRequest,
  ApiResponseData,
  BodyMode,
  ExecutedRequestSnapshot,
  ResponseBodyKind,
  ResponseHeader,
} from "../types.ts";
import {
  appendQueryParam,
  ensureUrlProtocol,
  isMixedContentUrl,
  splitUrlParts,
  syncUrlFromParams,
} from "./urlParams.ts";
import {
  isSensitiveHeaderKey,
  maskSecretValuesInText,
  resolveVariables,
  type VariableScope,
} from "./variables.ts";

export interface MaterializedFormDataEntry {
  key: string;
  type: "text" | "file";
  value: string;
  fileName: string;
}

export interface MaterializedRequest {
  method: ApiRequest["method"];
  url: string;
  headers: ResponseHeader[];
  bodyMode: BodyMode;
  bodyPreview: string;
  urlencodedRows: ResponseHeader[];
  formDataRows: MaterializedFormDataEntry[];
  fetchBody: BodyInit | undefined;
  unresolvedVariables: string[];
}

function encodeBase64Utf8(input: string): string {
  try {
    const bytes = new TextEncoder().encode(input);
    let binary = "";
    for (const byte of bytes) {
      binary += String.fromCharCode(byte);
    }
    return btoa(binary);
  } catch {
    return btoa(input);
  }
}

/**
 * Materialize an ApiRequest by resolving {{var}} placeholders, applying Auth,
 * and preparing headers + body for either Fetch execution or cURL/report export.
 */
export function materializeRequest(
  request: ApiRequest,
  scope: VariableScope,
  options?: { maskSecrets?: boolean; resolveVariables?: boolean },
): MaterializedRequest {
  const maskSecrets = options?.maskSecrets ?? false;
  const shouldResolveVars = options?.resolveVariables ?? true;
  const unresolvedSet = new Set<string>();

  const resolve = (value: string): string => {
    if (!shouldResolveVars) return value;
    const res = resolveVariables(value, scope, { maskSecrets });
    for (const name of res.unresolvedNames) unresolvedSet.add(name);
    return res.text;
  };

  // Resolve params and sync with URL cleanly
  const resolvedParams = request.params.map((p) => ({
    ...p,
    key: resolve(p.key),
    value: resolve(p.value),
  }));
  const rawUrlWithParams = syncUrlFromParams(request.url, request.params);
  let resolvedUrl = ensureUrlProtocol(resolve(rawUrlWithParams));
  // If user edited params directly while URL had none, ensure resolved params are applied
  if (resolvedParams.some((p) => p.enabled && p.key.trim())) {
    const { base, hash } = splitUrlParts(resolvedUrl);
    resolvedUrl = syncUrlFromParams(`${base}${hash}`, resolvedParams);
  }

  // Resolve headers
  const headers: ResponseHeader[] = [];
  const headerIndex = new Map<string, number>();

  const setHeaderIfAbsent = (key: string, value: string) => {
    const lower = key.toLowerCase();
    if (!headerIndex.has(lower)) {
      headerIndex.set(lower, headers.length);
      headers.push({ key, value });
    }
  };

  for (const row of request.headers) {
    if (!row.enabled) continue;
    const key = resolve(row.key).trim();
    if (!key) continue;
    const rawVal = resolve(row.value);
    const val =
      maskSecrets && isSensitiveHeaderKey(key)
        ? "***"
        : maskSecrets
          ? maskSecretValuesInText(rawVal, scope.secretValues)
          : rawVal;
    const lower = key.toLowerCase();
    const existingIdx = headerIndex.get(lower);
    if (existingIdx !== undefined) {
      headers[existingIdx] = { key, value: val };
    } else {
      headerIndex.set(lower, headers.length);
      headers.push({ key, value: val });
    }
  }

  // Apply Auth
  const { auth } = request;
  if (auth.type === "bearer") {
    const token = resolve(auth.bearerToken).trim();
    if (token) {
      setHeaderIfAbsent(
        "Authorization",
        maskSecrets ? "Bearer ***" : `Bearer ${token}`,
      );
    }
  } else if (auth.type === "basic") {
    const username = resolve(auth.basicUsername);
    const password = resolve(auth.basicPassword);
    if (username || password) {
      const value = maskSecrets
        ? "Basic ***"
        : `Basic ${encodeBase64Utf8(`${username}:${password}`)}`;
      setHeaderIfAbsent("Authorization", value);
    }
  } else if (auth.type === "apikey") {
    const keyName = resolve(auth.apiKeyName).trim();
    const keyValue = resolve(auth.apiKeyValue);
    if (keyName) {
      if (auth.apiKeyIn === "header") {
        setHeaderIfAbsent(keyName, maskSecrets ? "***" : keyValue);
      } else {
        resolvedUrl = appendQueryParam(
          resolvedUrl,
          keyName,
          maskSecrets ? "***" : keyValue,
        );
      }
    }
  }

  if (maskSecrets && shouldResolveVars) {
    resolvedUrl = maskSecretValuesInText(resolvedUrl, scope.secretValues);
  }

  // Build Body (GET/HEAD cannot send a body in Fetch API)
  const canHaveBody = request.method !== "GET" && request.method !== "HEAD";
  let fetchBody: BodyInit | undefined;
  let bodyPreview = "";
  const urlencodedRows: ResponseHeader[] = [];
  const formDataRows: MaterializedFormDataEntry[] = [];
  const bodyMode = canHaveBody ? request.body.mode : "none";

  if (canHaveBody) {
    if (bodyMode === "json") {
      const resolvedJson = resolve(request.body.json);
      const maskedJson =
        maskSecrets && shouldResolveVars
          ? maskSecretValuesInText(resolvedJson, scope.secretValues)
          : resolvedJson;
      bodyPreview = maskedJson;
      fetchBody = resolvedJson;
      setHeaderIfAbsent("Content-Type", "application/json");
    } else if (bodyMode === "raw") {
      const resolvedRaw = resolve(request.body.raw);
      const maskedRaw =
        maskSecrets && shouldResolveVars
          ? maskSecretValuesInText(resolvedRaw, scope.secretValues)
          : resolvedRaw;
      bodyPreview = maskedRaw;
      fetchBody = resolvedRaw;
      const defaultMime =
        request.body.rawLanguage === "xml"
          ? "application/xml"
          : request.body.rawLanguage === "html"
            ? "text/html"
            : "text/plain";
      setHeaderIfAbsent("Content-Type", defaultMime);
    } else if (bodyMode === "urlencoded") {
      const params = new URLSearchParams();
      for (const row of request.body.urlencoded) {
        if (!row.enabled) continue;
        const k = resolve(row.key).trim();
        if (!k) continue;
        const v = resolve(row.value);
        const safeVal =
          maskSecrets && shouldResolveVars
            ? maskSecretValuesInText(v, scope.secretValues)
            : v;
        urlencodedRows.push({ key: k, value: safeVal });
        params.append(k, safeVal);
      }
      bodyPreview = params.toString();
      fetchBody = params;
      setHeaderIfAbsent("Content-Type", "application/x-www-form-urlencoded");
    } else if (bodyMode === "form-data") {
      const fd = new FormData();
      const previewLines: string[] = [];
      for (const row of request.body.formData) {
        if (!row.enabled) continue;
        const k = resolve(row.key).trim();
        if (!k) continue;
        if (row.type === "file") {
          const resolvedFileName = row.file?.name || row.fileName || "";
          formDataRows.push({
            key: k,
            type: "file",
            value: "",
            fileName: resolvedFileName,
          });
          if (row.file) {
            fd.append(k, row.file, row.file.name);
            previewLines.push(
              `${k}: [File] ${row.file.name} (${row.file.size} B)`,
            );
          } else if (row.fileName) {
            previewLines.push(`${k}: [File not attached] ${row.fileName}`);
          }
        } else {
          const v = resolve(row.value);
          const safeVal =
            maskSecrets && shouldResolveVars
              ? maskSecretValuesInText(v, scope.secretValues)
              : v;
          formDataRows.push({
            key: k,
            type: "text",
            value: safeVal,
            fileName: "",
          });
          fd.append(k, v);
          previewLines.push(`${k}: ${safeVal}`);
        }
      }
      bodyPreview = previewLines.join("\n");
      fetchBody = fd;
      // Note: Do NOT manually set Content-Type for multipart/form-data so browser generates boundary
    }
  }

  return {
    method: request.method,
    url: resolvedUrl,
    headers,
    bodyMode,
    bodyPreview,
    urlencodedRows,
    formDataRows,
    fetchBody,
    unresolvedVariables: Array.from(unresolvedSet),
  };
}

export function detectResponseBodyKind(
  contentType: string,
  bodyText: string,
): ResponseBodyKind {
  const ct = contentType.toLowerCase();
  if (ct.startsWith("image/")) return "image";
  if (ct.includes("application/json") || ct.includes("+json")) return "json";
  if (ct.includes("text/html") || ct.includes("application/xhtml"))
    return "html";
  if (ct.includes("xml") || ct.includes("+xml")) return "xml";
  if (
    ct.includes("octet-stream") ||
    ct.includes("application/pdf") ||
    ct.includes("application/zip") ||
    ct.startsWith("audio/") ||
    ct.startsWith("video/")
  ) {
    return "binary";
  }

  // Content sniffing fallback
  const trimmed = bodyText.trim();
  if (
    (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
    (trimmed.startsWith("[") && trimmed.endsWith("]"))
  ) {
    try {
      JSON.parse(trimmed);
      return "json";
    } catch {
      // Not valid JSON
    }
  }
  if (/^<!doctype\s+html/i.test(trimmed) || /^<html[\s>]/i.test(trimmed)) {
    return "html";
  }
  if (
    /^<\?xml\b/i.test(trimmed) ||
    (/^<[a-zA-Z][\w:-]*[\s>]/.test(trimmed) && trimmed.endsWith(">"))
  ) {
    return "xml";
  }
  return "text";
}

export interface ExecuteRequestOptions {
  request: ApiRequest;
  scope: VariableScope;
  timeoutMs: number;
  signal: AbortSignal;
}

export interface ExecuteRequestResult {
  executed: ExecutedRequestSnapshot;
  response: ApiResponseData;
}

export async function executeApiRequest({
  request,
  scope,
  timeoutMs,
  signal,
}: ExecuteRequestOptions): Promise<ExecuteRequestResult> {
  const materialized = materializeRequest(request, scope, {
    maskSecrets: false,
  });
  const executed: ExecutedRequestSnapshot = {
    method: materialized.method,
    url: materialized.url,
    headers: materialized.headers,
    bodyMode: materialized.bodyMode,
    bodyPreview: materialized.bodyPreview,
  };

  const timestamp = new Date().toISOString();
  const startedAt = performance.now();

  // Validate URL
  if (!materialized.url) {
    return {
      executed,
      response: {
        ok: false,
        status: 0,
        statusText: "Invalid URL",
        durationMs: 0,
        sizeBytes: 0,
        contentType: "",
        bodyKind: "text",
        bodyText: "",
        headers: [],
        finalUrl: "",
        timestamp,
        error: {
          kind: "invalid-url",
          message: "Request URL is empty.",
        },
      },
    };
  }

  try {
    new URL(
      materialized.url,
      typeof window !== "undefined"
        ? window.location.origin
        : "https://localhost",
    );
  } catch (err) {
    return {
      executed,
      response: {
        ok: false,
        status: 0,
        statusText: "Invalid URL",
        durationMs: 0,
        sizeBytes: 0,
        contentType: "",
        bodyKind: "text",
        bodyText: "",
        headers: [],
        finalUrl: materialized.url,
        timestamp,
        error: {
          kind: "invalid-url",
          message: err instanceof Error ? err.message : "Invalid URL syntax.",
        },
      },
    };
  }

  const mixedContent = isMixedContentUrl(materialized.url);
  const internalController = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => {
    internalController.abort();
  };
  if (signal.aborted) {
    internalController.abort();
  } else {
    signal.addEventListener("abort", onExternalAbort, { once: true });
  }

  const timeoutId =
    timeoutMs > 0
      ? window.setTimeout(() => {
          timedOut = true;
          internalController.abort();
        }, timeoutMs)
      : undefined;

  try {
    const fetchHeaders = new Headers();
    for (const h of materialized.headers) {
      // Skip Content-Type for FormData so browser attaches multipart boundary
      if (
        materialized.bodyMode === "form-data" &&
        h.key.toLowerCase() === "content-type"
      ) {
        continue;
      }
      try {
        fetchHeaders.append(h.key, h.value);
      } catch {
        // Ignore invalid header characters rather than crashing before send
      }
    }

    const res = await fetch(materialized.url, {
      method: materialized.method,
      headers: fetchHeaders,
      body: materialized.fetchBody,
      signal: internalController.signal,
    });

    const durationMs = performance.now() - startedAt;
    const responseHeaders: ResponseHeader[] = [];
    res.headers.forEach((value, key) => {
      responseHeaders.push({ key, value });
    });

    const contentType = res.headers.get("content-type") ?? "";
    const blob = await res.blob();
    const sizeBytes = blob.size;

    const isImage = contentType.toLowerCase().startsWith("image/");
    const isBinary =
      isImage ||
      contentType.toLowerCase().includes("octet-stream") ||
      contentType.toLowerCase().includes("application/pdf") ||
      contentType.toLowerCase().includes("application/zip");

    let bodyText = "";
    if (!isBinary) {
      bodyText = await blob.text();
    }

    const bodyKind = detectResponseBodyKind(contentType, bodyText);

    return {
      executed,
      response: {
        ok: res.ok,
        status: res.status,
        statusText: res.statusText,
        durationMs,
        sizeBytes,
        contentType,
        bodyKind,
        bodyText,
        bodyBlob: blob,
        headers: responseHeaders,
        finalUrl: res.url || materialized.url,
        timestamp,
      },
    };
  } catch (err) {
    const durationMs = performance.now() - startedAt;

    if (timedOut) {
      return {
        executed,
        response: {
          ok: false,
          status: 0,
          statusText: "Timeout",
          durationMs,
          sizeBytes: 0,
          contentType: "",
          bodyKind: "text",
          bodyText: "",
          headers: [],
          finalUrl: materialized.url,
          timestamp,
          error: {
            kind: "timeout",
            message: `Request timed out after ${Math.round(timeoutMs / 1000)}s.`,
          },
        },
      };
    }

    if (
      signal.aborted ||
      (err instanceof DOMException && err.name === "AbortError")
    ) {
      return {
        executed,
        response: {
          ok: false,
          status: 0,
          statusText: "Cancelled",
          durationMs,
          sizeBytes: 0,
          contentType: "",
          bodyKind: "text",
          bodyText: "",
          headers: [],
          finalUrl: materialized.url,
          timestamp,
          error: {
            kind: "aborted",
            message: "Request was cancelled.",
          },
        },
      };
    }

    if (err instanceof TypeError) {
      return {
        executed,
        response: {
          ok: false,
          status: 0,
          statusText: "Network / CORS Error",
          durationMs,
          sizeBytes: 0,
          contentType: "",
          bodyKind: "text",
          bodyText: "",
          headers: [],
          finalUrl: materialized.url,
          timestamp,
          error: {
            kind: "cors-or-network",
            message: err.message,
            isMixedContent: mixedContent,
          },
        },
      };
    }

    return {
      executed,
      response: {
        ok: false,
        status: 0,
        statusText: "Error",
        durationMs,
        sizeBytes: 0,
        contentType: "",
        bodyKind: "text",
        bodyText: "",
        headers: [],
        finalUrl: materialized.url,
        timestamp,
        error: {
          kind: "unknown",
          message: err instanceof Error ? err.message : String(err),
          isMixedContent: mixedContent,
        },
      },
    };
  } finally {
    if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    signal.removeEventListener("abort", onExternalAbort);
  }
}
