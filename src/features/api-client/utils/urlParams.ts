/**
 * @file URL and query parameter bidirectional sync, protocol completion,
 * mixed-content detection, and browser-restricted header checks.
 *
 * URL 与查询参数双向同步、协议补全、混合内容检测及浏览器受限请求头检查。
 */
import type { KeyValueRow } from "../types.ts";
import { createEmptyKeyValueRow } from "./id.ts";

export const COMMON_HEADER_NAMES: readonly string[] = [
  "Accept",
  "Accept-Language",
  "Authorization",
  "Cache-Control",
  "Content-Type",
  "If-Match",
  "If-None-Match",
  "Pragma",
  "X-Api-Key",
  "X-Correlation-Id",
  "X-Request-Id",
  "X-Requested-With",
];

export const COMMON_CONTENT_TYPES: readonly string[] = [
  "application/json",
  "application/x-www-form-urlencoded",
  "text/plain",
  "application/xml",
  "text/html",
];

const FORBIDDEN_HEADER_EXACT = new Set([
  "accept-charset",
  "accept-encoding",
  "access-control-request-headers",
  "access-control-request-method",
  "connection",
  "content-length",
  "cookie",
  "cookie2",
  "date",
  "dnt",
  "expect",
  "host",
  "keep-alive",
  "origin",
  "referer",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "user-agent",
  "via",
]);

/**
 * Check whether a header name is forbidden by the Fetch API specification.
 * 检查请求头是否属于浏览器 Fetch API 规范禁止设置的受限头。
 */
export function isBrowserForbiddenHeader(name: string): boolean {
  const lower = name.trim().toLowerCase();
  if (!lower) return false;
  if (FORBIDDEN_HEADER_EXACT.has(lower)) return true;
  return lower.startsWith("proxy-") || lower.startsWith("sec-");
}

/**
 * Find all enabled headers that are restricted by the browser Fetch API.
 */
export function findForbiddenHeaders(headers: KeyValueRow[]): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  for (const h of headers) {
    if (!h.enabled) continue;
    const trimmed = h.key.trim();
    if (!trimmed) continue;
    if (isBrowserForbiddenHeader(trimmed)) {
      const lower = trimmed.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        found.push(trimmed);
      }
    }
  }
  return found;
}

/**
 * Split a URL string into base (before '?'), query string (between '?' and '#'), and hash (including '#').
 * Preserves {{var}} templates without throwing on invalid URL syntax.
 */
export function splitUrlParts(rawUrl: string): {
  base: string;
  query: string;
  hash: string;
} {
  const hashIdx = rawUrl.indexOf("#");
  const withoutHash = hashIdx >= 0 ? rawUrl.slice(0, hashIdx) : rawUrl;
  const hash = hashIdx >= 0 ? rawUrl.slice(hashIdx) : "";
  const queryIdx = withoutHash.indexOf("?");
  if (queryIdx < 0) {
    return { base: withoutHash, query: "", hash };
  }
  return {
    base: withoutHash.slice(0, queryIdx),
    query: withoutHash.slice(queryIdx + 1),
    hash,
  };
}

function safeDecodeComponent(value: string): string {
  // Keep {{var}} intact and avoid URIError on partial/malformed percent sequences
  try {
    return decodeURIComponent(value.replace(/\+/g, " "));
  } catch {
    return value;
  }
}

/**
 * Encode query component while preserving {{variableName}} placeholders verbatim.
 */
function encodePreservingVariables(value: string): string {
  const parts = value.split(/(\{\{[^}]+\}\})/g);
  return parts
    .map((part) => {
      if (/^\{\{[^}]+\}\}$/.test(part)) return part;
      return encodeURIComponent(part);
    })
    .join("");
}

/**
 * Parse query string segments into enabled KeyValueRow items, keeping existing disabled rows.
 */
export function syncParamsFromUrl(
  rawUrl: string,
  existingParams: KeyValueRow[],
): KeyValueRow[] {
  const { query } = splitUrlParts(rawUrl);
  const disabledRows = existingParams.filter((row) => !row.enabled);
  const enabledExisting = existingParams.filter((row) => row.enabled);

  if (!query) {
    return disabledRows;
  }

  const segments = query.split("&").filter((seg) => seg.length > 0);
  const parsedEnabled: KeyValueRow[] = segments.map((segment, index) => {
    const eqIdx = segment.indexOf("=");
    const rawKey = eqIdx >= 0 ? segment.slice(0, eqIdx) : segment;
    const rawValue = eqIdx >= 0 ? segment.slice(eqIdx + 1) : "";
    const key = safeDecodeComponent(rawKey);
    const value = safeDecodeComponent(rawValue);
    const reuse = enabledExisting[index];
    return reuse
      ? { ...reuse, key, value, enabled: true }
      : createEmptyKeyValueRow({ key, value, enabled: true });
  });

  return [...parsedEnabled, ...disabledRows];
}

/**
 * Rebuild URL query string from the current Params rows (preserving base URL and hash).
 */
export function syncUrlFromParams(
  rawUrl: string,
  params: KeyValueRow[],
): string {
  const { base, hash } = splitUrlParts(rawUrl);
  const activePairs = params
    .filter((row) => row.enabled && row.key.trim().length > 0)
    .map((row) => {
      const encodedKey = encodePreservingVariables(row.key.trim());
      if (row.value === "") {
        return `${encodedKey}=`;
      }
      return `${encodedKey}=${encodePreservingVariables(row.value)}`;
    });

  if (activePairs.length === 0) {
    return `${base}${hash}`;
  }
  return `${base}?${activePairs.join("&")}${hash}`;
}

/**
 * Append extra query parameters (e.g. API Key in query) to an already resolved URL.
 */
export function appendQueryParam(
  resolvedUrl: string,
  key: string,
  value: string,
): string {
  if (!key.trim()) return resolvedUrl;
  const { base, query, hash } = splitUrlParts(resolvedUrl);
  const pair = `${encodeURIComponent(key.trim())}=${encodeURIComponent(value)}`;
  const nextQuery = query ? `${query}&${pair}` : pair;
  return `${base}?${nextQuery}${hash}`;
}

/**
 * Auto-prepend https:// when URL is non-empty, lacks a protocol scheme,
 * does not start with a {{var}} placeholder, and is not a root-relative path.
 */
export function ensureUrlProtocol(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("{{")) return trimmed;
  if (trimmed.startsWith("/")) return trimmed;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)) return trimmed;
  // Localhost / 127.0.0.1 defaults to http:// only if user explicitly types http,
  // per requirement: auto-complete https:// when missing protocol and not starting with {{var}}.
  return `https://${trimmed}`;
}

/**
 * Detect HTTPS page calling non-localhost HTTP endpoint (browser Mixed Content block).
 */
export function isMixedContentUrl(resolvedUrl: string): boolean {
  if (typeof window === "undefined") return false;
  if (window.location.protocol !== "https:") return false;
  try {
    const parsed = new URL(resolvedUrl);
    if (parsed.protocol !== "http:") return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host !== "localhost" &&
      host !== "127.0.0.1" &&
      host !== "::1" &&
      host !== "[::1]"
    );
  } catch {
    return false;
  }
}
