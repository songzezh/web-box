/**
 * @file Core types, error codes, draft/format whitelists, and configurable limits
 * for the self-contained CSP-safe JSON Schema validation engine (T-28 / FEAT-T-28).
 *
 * 纯本地、零依赖、CSP 安全的 JSON Schema 校验引擎核心类型、错误码、白名单与上限配置。
 */
import type { JsonErrorCode, JsonPosition } from "../jsonTool/types.ts";

/** Supported JSON Schema drafts (A-016 explicit whitelist). */
export type JsonSchemaDraft = "2020-12" | "2019-09" | "draft-07";

/** User-selectable draft option including automatic detection from `$schema`. */
export type JsonSchemaDraftSelection = "auto" | JsonSchemaDraft;

export const SUPPORTED_DRAFTS: readonly JsonSchemaDraft[] = [
  "2020-12",
  "2019-09",
  "draft-07",
] as const;

/** Explicitly whitelisted `format` validators (A-016). */
export const SUPPORTED_FORMATS = [
  "email",
  "uri",
  "date",
  "time",
  "date-time",
  "uuid",
  "ipv4",
  "ipv6",
  "hostname",
  "json-pointer",
] as const;

export type SupportedFormat = (typeof SUPPORTED_FORMATS)[number];

/**
 * Configurable limits aligned with A-013 assumptions and DOM safety caps.
 *
 * 对齐 A-013 假设与大报文 DOM 防卡死上限的可配置常量。
 */
export const JSON_SCHEMA_TOOL_LIMITS = {
  /** Maximum Schema input size in UTF-8 bytes (2 MiB default). */
  maxSchemaBytes: 2 * 1024 * 1024,
  /** Maximum JSON instance data size in UTF-8 bytes (5 MiB default). */
  maxDataBytes: 5 * 1024 * 1024,
  /** Default maximum number of validation errors returned/displayed before truncation. */
  maxErrors: 1_000,
  /** Hard upper bound on recursion depth during schema evaluation. */
  maxRecursionDepth: 128,
  /** Hard upper bound on evaluation steps to protect against DoS/hangs. */
  maxValidationSteps: 500_000,
} as const;

export type ValidationStage =
  | "precheck"
  | "schema-syntax"
  | "schema-meta"
  | "data-syntax"
  | "instance-validation";

export type SchemaDiagnosticCode =
  | "CAPABILITY_UNAVAILABLE"
  | "INVALID_OPTIONS"
  | "BOTH_EMPTY"
  | "EMPTY_SCHEMA"
  | "EMPTY_DATA"
  | "SCHEMA_TOO_LARGE"
  | "DATA_TOO_LARGE"
  | "SCHEMA_INVALID_RAW_SURROGATE"
  | "DATA_INVALID_RAW_SURROGATE"
  | "SCHEMA_SYNTAX_ERROR"
  | "SCHEMA_DUPLICATE_KEY"
  | "UNSUPPORTED_DRAFT"
  | "SCHEMA_NOT_OBJECT_OR_BOOL"
  | "REMOTE_REF_BLOCKED"
  | "UNRESOLVABLE_REF"
  | "CIRCULAR_REF"
  | "DUPLICATE_SCHEMA_ID"
  | "INVALID_SCHEMA_KEYWORD"
  | "INVALID_SCHEMA_REGEX"
  | "DATA_SYNTAX_ERROR"
  | "DATA_DUPLICATE_KEY"
  | "RESOURCE_EXHAUSTED";

/**
 * Fatal diagnostic error returned when Stage 1, 2, or 3 fails, or runtime resources exhaust.
 * Never embeds sensitive user instance data.
 */
export interface SchemaDiagnosticError {
  stage: ValidationStage;
  target?: "schema" | "data" | "both";
  code: SchemaDiagnosticCode;
  /** Underlying RFC 8259 syntax error code when stage is schema-syntax or data-syntax. */
  syntaxErrorCode?: JsonErrorCode;
  /** 1-based line & Unicode code-point column in the target editor. */
  position?: JsonPosition;
  /** First occurrence position when reporting duplicate object keys. */
  firstPosition?: JsonPosition;
  /** Schema JSON Pointer where the meta-validation error occurred. */
  schemaPath?: string;
  /** Keyword name associated with the meta-validation error. */
  keyword?: string;
  /** Safe reference URI/pointer value for blocked or unresolvable $ref diagnostics. */
  refValue?: string;
  /** Safe `$schema` URI value when reporting an unsupported draft. */
  draftValue?: string;
  actualBytes?: number;
  maxBytes?: number;
  /** Safe technical detail (never raw user instance values). */
  detail?: string;
}

/**
 * Structured instance validation error (Stage 4).
 * Never embeds sensitive raw instance values.
 */
export interface SchemaValidationError {
  /** JSON Pointer to the failing instance node (root is "/"). */
  instancePath: string;
  /** Schema path that triggered the failure (e.g. "#/properties/age/minimum"). */
  schemaPath: string;
  /** Embedded resource `$id` if the rule comes from an embedded sub-schema. */
  schemaResourceId?: string;
  /** JSON Schema keyword that failed (e.g. "type", "required", "minimum", "format"). */
  keyword: string;
  /** Stable i18n message key for UI localization. */
  messageKey: string;
  /** Safe non-sensitive interpolation parameters (expected type, limits, property names). */
  messageParams?: Record<string, string | number>;
  /** Default human-readable fallback message (contains no sensitive instance values). */
  message: string;
  /** 1-based line & Unicode code-point column in the JSON instance editor. */
  location?: JsonPosition;
}

export interface SchemaValidationWarning {
  kind: "unknown-keyword";
  schemaPath: string;
  keyword: string;
}

export interface SchemaValidationOptions {
  draft?: JsonSchemaDraftSelection;
  validateFormats?: boolean;
  maxErrors?: number;
  maxSchemaBytes?: number;
  maxDataBytes?: number;
  maxRecursionDepth?: number;
  maxValidationSteps?: number;
  /** Optional hook to simulate capability unavailability in tests. */
  capabilityCheck?: () => boolean;
}

export interface SchemaValidationSuccess {
  ok: true;
  valid: boolean;
  effectiveDraft: JsonSchemaDraft;
  draftSource: "schema" | "manual" | "default";
  validateFormats: boolean;
  errors: SchemaValidationError[];
  totalErrors: number;
  errorsTruncated: boolean;
  maxErrors: number;
  warnings: SchemaValidationWarning[];
  schemaBomIgnored: boolean;
  dataBomIgnored: boolean;
  durationMs: number;
  checkedRules: number;
}

export interface SchemaValidationFailure {
  ok: false;
  valid: false;
  stage: ValidationStage;
  error: SchemaDiagnosticError;
  schemaBomIgnored: boolean;
  dataBomIgnored: boolean;
  durationMs: number;
}

export type SchemaValidationResult =
  | SchemaValidationSuccess
  | SchemaValidationFailure;
