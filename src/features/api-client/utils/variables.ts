/**
 * @file {{variable}} substitution engine with precedence (Active Environment > Collection Variables),
 * secret tracking, token inspection, and sensitive value masking.
 *
 * {{variable}} 变量替换引擎：优先级为「当前激活环境变量 > 当前集合变量」，支持敏感变量追踪与脱敏。
 */
import type {
  ApiCollection,
  ApiEnvironment,
  VariableResolutionResult,
  VariableTokenInfo,
} from "../types.ts";

export const VARIABLE_TOKEN_REGEX = /\{\{\s*([^{}\s][^{}]*?)\s*\}\}/g;

export interface ResolvedVariableEntry {
  key: string;
  value: string;
  source: "environment" | "collection";
  isSecret: boolean;
}

export interface VariableScope {
  map: Map<string, ResolvedVariableEntry>;
  secretValues: string[];
}

/**
 * Build effective variable lookup map:
 * Priority: Active Environment enabled variables > Active Collection enabled variables.
 */
export function buildVariableScope(
  activeEnvironment: ApiEnvironment | null,
  activeCollection: ApiCollection | null,
): VariableScope {
  const map = new Map<string, ResolvedVariableEntry>();

  // Lower priority: collection variables
  if (activeCollection) {
    for (const item of activeCollection.variables) {
      if (!item.enabled) continue;
      const key = item.key.trim();
      if (!key) continue;
      map.set(key, {
        key,
        value: item.value,
        source: "collection",
        isSecret: item.type === "secret",
      });
    }
  }

  // Higher priority: active environment variables
  if (activeEnvironment) {
    for (const item of activeEnvironment.values) {
      if (!item.enabled) continue;
      const key = item.key.trim();
      if (!key) continue;
      map.set(key, {
        key,
        value: item.value,
        source: "environment",
        isSecret: item.type === "secret",
      });
    }
  }

  const secretSet = new Set<string>();
  for (const entry of map.values()) {
    if (entry.isSecret && entry.value.length > 0) {
      secretSet.add(entry.value);
    }
  }

  // Sort secret values longest-first to avoid partial replacement artifacts
  const secretValues = Array.from(secretSet).sort(
    (a, b) => b.length - a.length,
  );
  return { map, secretValues };
}

/**
 * Resolve all {{variable}} placeholders in a string and collect token metadata for UI feedback.
 */
export function resolveVariables(
  input: string,
  scope: VariableScope,
  options?: { maskSecrets?: boolean },
): VariableResolutionResult {
  if (!input || !input.includes("{{")) {
    return { text: input, tokens: [], unresolvedNames: [] };
  }

  const tokens: VariableTokenInfo[] = [];
  const unresolvedSet = new Set<string>();
  const maskSecrets = options?.maskSecrets ?? false;

  const text = input.replace(
    VARIABLE_TOKEN_REGEX,
    (raw, capturedName: string) => {
      const name = capturedName.trim();
      const entry = scope.map.get(name);
      if (!entry) {
        tokens.push({
          raw,
          name,
          resolved: false,
          value: "",
          source: "unresolved",
          isSecret: false,
        });
        unresolvedSet.add(name);
        return raw;
      }

      tokens.push({
        raw,
        name,
        resolved: true,
        value: entry.value,
        source: entry.source,
        isSecret: entry.isSecret,
      });

      if (maskSecrets && entry.isSecret) {
        return "***";
      }
      return entry.value;
    },
  );

  return {
    text,
    tokens,
    unresolvedNames: Array.from(unresolvedSet),
  };
}

/**
 * Split a string into plain text and {{variable}} segments for rich inline preview rendering.
 */
export interface PreviewSegment {
  kind: "text" | "variable";
  text: string;
  token?: VariableTokenInfo;
}

export function splitPreviewSegments(
  input: string,
  scope: VariableScope,
): PreviewSegment[] {
  if (!input) return [];
  const segments: PreviewSegment[] = [];
  const regex = new RegExp(VARIABLE_TOKEN_REGEX.source, "g");
  let lastIndex = 0;
  let match: RegExpExecArray | null = regex.exec(input);

  while (match !== null) {
    if (match.index > lastIndex) {
      segments.push({
        kind: "text",
        text: input.slice(lastIndex, match.index),
      });
    }
    const raw = match[0];
    const name = match[1].trim();
    const entry = scope.map.get(name);
    const token: VariableTokenInfo = entry
      ? {
          raw,
          name,
          resolved: true,
          value: entry.value,
          source: entry.source,
          isSecret: entry.isSecret,
        }
      : {
          raw,
          name,
          resolved: false,
          value: "",
          source: "unresolved",
          isSecret: false,
        };
    segments.push({ kind: "variable", text: raw, token });
    lastIndex = match.index + raw.length;
    match = regex.exec(input);
  }

  if (lastIndex < input.length) {
    segments.push({ kind: "text", text: input.slice(lastIndex) });
  }
  return segments;
}

const SENSITIVE_HEADER_KEYS = new Set([
  "authorization",
  "proxy-authorization",
  "cookie",
  "set-cookie",
  "x-api-key",
  "api-key",
  "apikey",
  "x-auth-token",
  "x-access-token",
  "x-secret-key",
  "x-token",
]);

export function isSensitiveHeaderKey(key: string): boolean {
  const lower = key.trim().toLowerCase();
  if (!lower) return false;
  if (SENSITIVE_HEADER_KEYS.has(lower)) return true;
  return (
    lower.includes("token") ||
    lower.includes("secret") ||
    lower.includes("api-key") ||
    lower.includes("apikey") ||
    lower.includes("password")
  );
}

/**
 * Mask secret variable values inside arbitrary strings (URL, body, etc.).
 */
export function maskSecretValuesInText(
  text: string,
  secretValues: string[],
): string {
  if (!text || secretValues.length === 0) return text;
  let result = text;
  for (const secret of secretValues) {
    if (!secret) continue;
    result = result.split(secret).join("***");
  }
  return result;
}
