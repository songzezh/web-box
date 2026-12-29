/**
 * @file Type contracts and candidate A-013/A-016 limits for T-54 User-Agent Parser (FEAT-T-54).
 *
 * Self-hosted, versioned rule engine contracts aligned with SDD-T54 (DTO-T-54-IN / DTO-T-54-OUT).
 */

export const UA_RULES_VERSION = "web-box-ua-rules@2026.12.1";

/**
 * Candidate A-013 safety limits (pending formal target-device verification & Q-03 freeze).
 */
export const UA_LIMITS = {
  MAX_SINGLE_INPUT_BYTES: 16 * 1024, // 16 KiB for a single User-Agent header
  MAX_BATCH_INPUT_BYTES: 512 * 1024, // 512 KiB for batch log parsing
  MAX_BATCH_LINES: 500,
  MAX_TOKENS: 64,
} as const;

export type UaContractErrorCode = "ERR-001" | "ERR-002" | "ERR-007" | "ERR-010";

export type UaErrorCode =
  | "INVALID_REQUEST"
  | "UNKNOWN_OPTION"
  | "EMPTY_INPUT"
  | "INVALID_TYPE"
  | "INVALID_UNICODE"
  | "INPUT_TOO_LARGE"
  | "BATCH_LINE_LIMIT"
  | "CANCELLED";

export interface UaError {
  code: UaErrorCode;
  contractCode: UaContractErrorCode;
  field?: string;
  limit?: number;
  actual?: number;
}

export type UaWarningCode =
  | "INFERRED_NOT_FACT"
  | "UA_REDUCTION_FROZEN"
  | "WINDOWS_10_11_AMBIGUOUS"
  | "MACOS_VERSION_FROZEN"
  | "IPADOS_DESKTOP_MASK"
  | "BOT_OR_AUTOMATION_DETECTED"
  | "CLI_OR_LIBRARY_CLIENT"
  | "UNRECOGNIZED_UA_FORMAT"
  | "CONTROL_CHARS_NORMALIZED"
  | "TOKENS_TRUNCATED";

export type BrowserCategory =
  | "browser"
  | "in-app"
  | "headless"
  | "bot"
  | "cli"
  | "unknown";

export type DeviceType =
  | "desktop"
  | "mobile"
  | "tablet"
  | "bot"
  | "cli"
  | "tv"
  | "console"
  | "wearable"
  | "embedded"
  | "unknown";

export type ConfidenceLevel = "high" | "medium" | "low" | "none";

export interface UaBrowserInfo {
  name: string;
  version: string;
  major: string;
  category: BrowserCategory;
}

export interface UaEngineInfo {
  name: string;
  version: string;
}

export interface UaOsInfo {
  name: string;
  version: string;
  platform: string;
}

export interface UaDeviceInfo {
  type: DeviceType;
  vendor: string;
  model: string;
}

export interface UaCpuInfo {
  architecture: string;
}

export interface UaBotInfo {
  isBot: boolean;
  name: string;
  category: string;
}

export interface UaClientHintsInfo {
  isFrozenUa: boolean;
  notes: UaWarningCode[];
}

export interface UaToken {
  product: string;
  version: string;
  comment: string;
}

export interface UaConfidence {
  level: ConfidenceLevel;
  score: number;
  matchedDimensions: readonly string[];
  unknownDimensions: readonly string[];
  disclaimerCode: "INFERRED_NOT_FACT";
}

/**
 * DTO-T-54-IN
 */
export interface UaParseInput {
  source: string;
}

export interface UaLimitPolicy {
  maxSingleInputBytes?: number;
  maxBatchInputBytes?: number;
  maxBatchLines?: number;
}

export interface UaExecutionContext {
  signal?: AbortSignal;
  limitPolicy?: UaLimitPolicy;
}

/**
 * DTO-T-54-OUT
 */
export interface UaParseResult {
  raw: string;
  byteLength: number;
  browser: UaBrowserInfo;
  engine: UaEngineInfo;
  os: UaOsInfo;
  device: UaDeviceInfo;
  cpu: UaCpuInfo;
  bot: UaBotInfo;
  clientHints: UaClientHintsInfo;
  tokens: UaToken[];
  confidence: UaConfidence;
  rulesVersion: string;
  warnings: UaWarningCode[];
}

export type UaResult<T> =
  | { ok: true; result: T }
  | { ok: false; error: UaError };

export interface UaBatchItem {
  lineNumber: number;
  raw: string;
  ok: boolean;
  result?: UaParseResult;
  error?: UaError;
}

export interface UaBatchSummary {
  totalLines: number;
  parsedCount: number;
  errorCount: number;
  botCount: number;
  frozenCount: number;
  byDeviceType: Record<string, number>;
  byBrowser: Record<string, number>;
  byOs: Record<string, number>;
}

export interface UaBatchResult {
  items: UaBatchItem[];
  summary: UaBatchSummary;
  rulesVersion: string;
  warnings: UaWarningCode[];
}

export interface UaPreset {
  id: string;
  labelEn: string;
  labelZh: string;
  category: "desktop" | "mobile" | "bot" | "cli";
  ua: string;
}

export interface UaExportMeta {
  filename: string;
  mimeType: string;
}
