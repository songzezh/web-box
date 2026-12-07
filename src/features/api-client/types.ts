/**
 * @file Core in-memory domain types for the RESTful API Client tool.
 *
 * RESTful API 调试工具的纯内存核心领域类型定义。
 */

export const HTTP_METHODS = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
] as const;

export type HttpMethod = (typeof HTTP_METHODS)[number];

export interface KeyValueRow {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
  description?: string;
}

export type FormDataFieldType = "text" | "file";

export interface FormDataRow {
  id: string;
  key: string;
  value: string;
  type: FormDataFieldType;
  file?: File | null;
  fileName?: string;
  enabled: boolean;
  description?: string;
}

export type AuthType = "none" | "bearer" | "basic" | "apikey";

export type ApiKeyLocation = "header" | "query";

export interface AuthConfig {
  type: AuthType;
  bearerToken: string;
  basicUsername: string;
  basicPassword: string;
  apiKeyName: string;
  apiKeyValue: string;
  apiKeyIn: ApiKeyLocation;
}

export type BodyMode = "none" | "json" | "form-data" | "urlencoded" | "raw";

export type RawBodyLanguage = "text" | "xml" | "html";

export interface BodyConfig {
  mode: BodyMode;
  json: string;
  raw: string;
  rawLanguage: RawBodyLanguage;
  formData: FormDataRow[];
  urlencoded: KeyValueRow[];
}

export interface ApiRequest {
  id: string;
  name: string;
  method: HttpMethod;
  url: string;
  params: KeyValueRow[];
  headers: KeyValueRow[];
  auth: AuthConfig;
  body: BodyConfig;
  description?: string;
}

export interface CollectionFolder {
  id: string;
  kind: "folder";
  name: string;
  description?: string;
  auth?: AuthConfig;
  items: CollectionNode[];
}

export interface CollectionRequestItem {
  id: string;
  kind: "request";
  request: ApiRequest;
}

export type CollectionNode = CollectionFolder | CollectionRequestItem;

export type VariableType = "default" | "secret";

export interface VariableItem {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
  type: VariableType;
}

export interface ApiCollection {
  id: string;
  name: string;
  description?: string;
  schema?: string;
  auth?: AuthConfig;
  variables: VariableItem[];
  items: CollectionNode[];
}

export interface ApiEnvironment {
  id: string;
  name: string;
  values: VariableItem[];
}

export interface ResponseHeader {
  key: string;
  value: string;
}

export type ResponseErrorKind =
  | "cors-or-network"
  | "timeout"
  | "aborted"
  | "invalid-url"
  | "unknown";

export type ResponseBodyKind =
  | "json"
  | "xml"
  | "html"
  | "image"
  | "text"
  | "binary";

export interface ApiResponseData {
  ok: boolean;
  status: number;
  statusText: string;
  durationMs: number;
  sizeBytes: number;
  contentType: string;
  bodyKind: ResponseBodyKind;
  bodyText: string;
  /** Raw blob kept in memory for faithful download & image preview. */
  bodyBlob?: Blob;
  headers: ResponseHeader[];
  finalUrl: string;
  timestamp: string;
  error?: {
    kind: ResponseErrorKind;
    message: string;
    detail?: string;
    isMixedContent?: boolean;
  };
}

export interface ExecutedRequestSnapshot {
  method: HttpMethod;
  url: string;
  headers: ResponseHeader[];
  bodyMode: BodyMode;
  bodyPreview: string;
}

export interface SessionHistoryItem {
  id: string;
  timestamp: string;
  collectionId: string | null;
  requestId: string | null;
  requestSnapshot: ApiRequest;
  executed: ExecutedRequestSnapshot;
  response: ApiResponseData;
}

export interface VariableTokenInfo {
  raw: string;
  name: string;
  resolved: boolean;
  value: string;
  source: "environment" | "collection" | "unresolved";
  isSecret: boolean;
}

export interface VariableResolutionResult {
  text: string;
  tokens: VariableTokenInfo[];
  unresolvedNames: string[];
}

export interface ActiveRequestRef {
  collectionId: string;
  itemId: string;
}

export type SidebarTab = "collections" | "history";
export type RequestTab = "params" | "headers" | "auth" | "body";
export type ResponseTab = "body" | "headers";
export type ResponseBodyView = "pretty" | "raw" | "preview";
export type ExportModalTab = "report" | "curl" | "collection" | "environment";
