/**
 * @file Public API for T-54 User-Agent Parser pure engine (FEAT-T-54).
 */

export {
  UA_LIMITS,
  UA_RULES_VERSION,
  type BrowserCategory,
  type ConfidenceLevel,
  type DeviceType,
  type UaBatchItem,
  type UaBatchResult,
  type UaBatchSummary,
  type UaBotInfo,
  type UaBrowserInfo,
  type UaClientHintsInfo,
  type UaConfidence,
  type UaContractErrorCode,
  type UaCpuInfo,
  type UaDeviceInfo,
  type UaEngineInfo,
  type UaError,
  type UaErrorCode,
  type UaExecutionContext,
  type UaExportMeta,
  type UaLimitPolicy,
  type UaOsInfo,
  type UaParseInput,
  type UaParseResult,
  type UaPreset,
  type UaResult,
  type UaToken,
  type UaWarningCode,
} from "./types.ts";

export { UA_PRESETS } from "./rules.ts";

export {
  buildUaExportMeta,
  execute54,
  formatUaSummary,
  getUtf8ByteLength,
  hasUnpairedSurrogate,
  parseUserAgent,
  parseUserAgentAsync,
  parseUserAgentBatch,
  serializeUaBatchCsv,
  tokenizeUserAgent,
  validate54Input,
  validateUaInput,
} from "./engine.ts";
