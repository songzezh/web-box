/**
 * @file Barrel export for T-19 Random Data Generator engine (FEAT-T-19).
 */

export {
  CsprngRuntimeError,
  CsprngUnavailableError,
  checkCsprngCapability,
  createCryptoRandomSource,
  createSeededRandomSource,
  generateRandomSeedToken,
} from "./rng.ts";

export {
  generateRandomData,
  reserializeDataset,
  validateRandomDataRequest,
} from "./engine.ts";

export { buildExportFileMeta, serializeRows } from "./serializers.ts";

export {
  SCHEMA_PRESETS,
  createDefaultField,
  createInitialFields,
} from "./presets.ts";

export {
  CSV_DELIMITERS,
  DATA_LOCALES,
  DATE_OUTPUT_FORMATS,
  DEFAULT_FORMAT_OPTIONS,
  FIELD_TYPES,
  FIELD_TYPE_GROUPS,
  IPV4_MODES,
  OUTPUT_FORMATS,
  RANDOM_DATA_LIMITS,
  SQL_BATCH_SIZES,
  SQL_QUOTE_STYLES,
  TEXT_UNITS,
} from "./types.ts";

export { RFC2606_DOMAINS } from "./wordlists.ts";

export type {
  CryptoProvider,
  CsprngCapability,
  CsvDelimiter,
  CsvFormatOptions,
  DataLocale,
  DateOutputFormat,
  ExportFileMeta,
  FieldDefinition,
  FieldType,
  FieldTypeGroup,
  FormatOptions,
  GenerateRandomDataFailure,
  GenerateRandomDataOutcome,
  GenerateRandomDataSuccess,
  Ipv4Mode,
  JsonFormatOptions,
  OutputFormat,
  RandomDataError,
  RandomDataErrorCode,
  RandomDataRequest,
  RandomSource,
  SchemaPreset,
  SqlBatchSize,
  SqlFormatOptions,
  SqlQuoteStyle,
  TextUnit,
} from "./types.ts";
