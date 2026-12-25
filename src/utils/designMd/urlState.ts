/**
 * @file Pure in-memory UTF-8 Base64URL share protocol (`?spec=<base64url>`) for Design.md Generator.
 * Zero localStorage/sessionStorage/IndexedDB persistence; validates decoded payloads via
 * `validateDesignSystemSpec` so tampered or truncated links fail safely.
 *
 * Design.md 生成工具纯内存 URL 分享协议（`?spec=<base64url>`）：零本地持久化，
 * 解码后经 `validateDesignSystemSpec` 严格校验，损坏链接安全降级不崩溃。
 */
import type { DesignSystemSpec } from "../../types/designMd.ts";
import { validateDesignSystemSpec } from "./parser.ts";

export const DESIGN_SPEC_URL_PARAM = "spec";

function utf8ToBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToUtf8(encoded: string): string {
  const normalized = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + "=".repeat(padLen);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Encode a DesignSystemSpec (stripping legacyRawContent to keep URLs compact)
 * into a URL-safe Base64URL token.
 */
export function encodeDesignSpecToUrlParam(spec: DesignSystemSpec): string {
  const compact: Omit<DesignSystemSpec, "legacyRawContent" | "updatedAt"> = {
    id: spec.id,
    name: spec.name,
    nameZh: spec.nameZh,
    positioning: spec.positioning,
    positioningZh: spec.positioningZh,
    category: spec.category,
    colorMode: spec.colorMode,
    isPreset: false,
    sourceUrl: spec.sourceUrl,
    tags: spec.tags,
    colors: spec.colors,
    typography: spec.typography,
    layout: spec.layout,
    components: spec.components,
    dos: spec.dos,
    donts: spec.donts,
  };
  return utf8ToBase64Url(JSON.stringify(compact));
}

/**
 * Decode and validate a `?spec=<base64url>` parameter back into a mutable DesignSystemSpec.
 * Returns null if the token is missing, malformed, or fails schema validation.
 */
export function decodeDesignSpecFromUrlParam(
  encoded: string | null | undefined,
): DesignSystemSpec | null {
  if (!encoded || !encoded.trim()) return null;
  try {
    const jsonText = base64UrlToUtf8(encoded.trim());
    const parsed = JSON.parse(jsonText) as unknown;
    return validateDesignSystemSpec(parsed);
  } catch {
    return null;
  }
}

/**
 * Build a full HashRouter-compatible share URL for the current DesignSystemSpec.
 */
export function buildDesignSpecShareUrl(
  spec: DesignSystemSpec,
  baseHref?: string,
): string {
  const token = encodeDesignSpecToUrlParam(spec);
  const href =
    baseHref ??
    (typeof window !== "undefined" ? window.location.href : "https://example.com/#/design/design-md");
  const originAndPath = href.split("#")[0];
  return `${originAndPath}#/design/design-md?${DESIGN_SPEC_URL_PARAM}=${token}`;
}
