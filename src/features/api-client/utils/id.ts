/**
 * @file Pure in-memory ID generator and factory helpers for API Client state.
 *
 * API 调试工具的纯内存 ID 生成与对象工厂函数。
 */
import type {
  ApiCollection,
  ApiEnvironment,
  ApiRequest,
  AuthConfig,
  BodyConfig,
  FormDataRow,
  HttpMethod,
  KeyValueRow,
  VariableItem,
} from "../types.ts";

let counter = 0;

export function createId(prefix = "ac"): string {
  counter += 1;
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${counter}_${rand}`;
}

export function createEmptyKeyValueRow(
  partial?: Partial<KeyValueRow>,
): KeyValueRow {
  return {
    id: createId("kv"),
    key: "",
    value: "",
    enabled: true,
    ...partial,
  };
}

export function createEmptyFormDataRow(
  partial?: Partial<FormDataRow>,
): FormDataRow {
  return {
    id: createId("fd"),
    key: "",
    value: "",
    type: "text",
    file: null,
    fileName: "",
    enabled: true,
    ...partial,
  };
}

export function createEmptyVariable(
  partial?: Partial<VariableItem>,
): VariableItem {
  return {
    id: createId("var"),
    key: "",
    value: "",
    enabled: true,
    type: "default",
    ...partial,
  };
}

export function createDefaultAuth(partial?: Partial<AuthConfig>): AuthConfig {
  return {
    type: "none",
    bearerToken: "",
    basicUsername: "",
    basicPassword: "",
    apiKeyName: "X-Api-Key",
    apiKeyValue: "",
    apiKeyIn: "header",
    ...partial,
  };
}

export function createDefaultBody(partial?: Partial<BodyConfig>): BodyConfig {
  return {
    mode: "none",
    json: "",
    raw: "",
    rawLanguage: "text",
    formData: [],
    urlencoded: [],
    ...partial,
  };
}

export function createEmptyRequest(partial?: Partial<ApiRequest>): ApiRequest {
  return {
    id: createId("req"),
    name: "Untitled Request",
    method: "GET",
    url: "",
    params: [],
    headers: [],
    auth: createDefaultAuth(),
    body: createDefaultBody(),
    ...partial,
  };
}

export function createEmptyCollection(
  name: string,
  partial?: Partial<ApiCollection>,
): ApiCollection {
  return {
    id: createId("col"),
    name,
    description: "",
    variables: [],
    items: [],
    ...partial,
  };
}

export function createEmptyEnvironment(
  name: string,
  partial?: Partial<ApiEnvironment>,
): ApiEnvironment {
  return {
    id: createId("env"),
    name,
    values: [],
    ...partial,
  };
}

export function cloneRequest(request: ApiRequest): ApiRequest {
  return {
    ...request,
    params: request.params.map((row) => ({ ...row })),
    headers: request.headers.map((row) => ({ ...row })),
    auth: { ...request.auth },
    body: {
      ...request.body,
      formData: request.body.formData.map((row) => ({ ...row })),
      urlencoded: request.body.urlencoded.map((row) => ({ ...row })),
    },
  };
}

export function normalizeHttpMethod(raw?: string): HttpMethod {
  const upper = (raw ?? "GET").trim().toUpperCase();
  switch (upper) {
    case "GET":
    case "POST":
    case "PUT":
    case "PATCH":
    case "DELETE":
    case "HEAD":
    case "OPTIONS":
      return upper;
    default:
      return "GET";
  }
}
