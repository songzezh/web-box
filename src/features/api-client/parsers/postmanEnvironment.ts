/**
 * @file Postman Environment JSON parser and serializer.
 * Supports key, value, enabled, and secret variable type.
 *
 * Postman Environment JSON 解析与序列化模块：支持变量键值对、启用开关及 secret 敏感类型。
 */
import type { ApiEnvironment, VariableItem } from "../types.ts";
import { createEmptyVariable, createId } from "../utils/id.ts";

interface RawPostmanEnvValue {
  key?: unknown;
  value?: unknown;
  enabled?: unknown;
  type?: unknown;
}

function asString(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean")
    return String(value);
  return "";
}

/**
 * Check whether an unknown parsed JSON object conforms to a Postman Environment file.
 */
export function isPostmanEnvironmentJson(data: unknown): boolean {
  if (!data || typeof data !== "object" || Array.isArray(data)) return false;
  const obj = data as Record<string, unknown>;
  if (
    obj._postman_variable_scope === "environment" &&
    Array.isArray(obj.values)
  ) {
    return true;
  }
  if (
    typeof obj.name === "string" &&
    Array.isArray(obj.values) &&
    !("item" in obj)
  ) {
    return obj.values.every(
      (item) => item && typeof item === "object" && "key" in item,
    );
  }
  return false;
}

/**
 * Parse a Postman Environment JSON object into an in-memory ApiEnvironment.
 */
export function parsePostmanEnvironment(data: unknown): ApiEnvironment {
  if (!isPostmanEnvironmentJson(data)) {
    throw new Error("Invalid Postman Environment JSON format.");
  }

  const obj = data as Record<string, unknown>;
  const rawValues = Array.isArray(obj.values)
    ? (obj.values as RawPostmanEnvValue[])
    : [];
  const values: VariableItem[] = rawValues
    .filter((item) => item && typeof item === "object")
    .map((item) =>
      createEmptyVariable({
        key: asString(item.key),
        value: asString(item.value),
        enabled: item.enabled !== false,
        type:
          asString(item.type).toLowerCase() === "secret" ? "secret" : "default",
      }),
    );

  return {
    id: createId("env"),
    name: asString(obj.name) || "Imported Environment",
    values,
  };
}

/**
 * Export an in-memory ApiEnvironment to a standard Postman Environment JSON string.
 */
export function serializePostmanEnvironment(env: ApiEnvironment): string {
  const payload = {
    id: env.id,
    name: env.name,
    values: env.values.map((v) => ({
      key: v.key,
      value: v.value,
      type: v.type === "secret" ? "secret" : "default",
      enabled: v.enabled,
    })),
    _postman_variable_scope: "environment",
    _postman_exported_at: new Date().toISOString(),
    _postman_exported_using: "Web Box API Client",
  };
  return JSON.stringify(payload, null, 2);
}
