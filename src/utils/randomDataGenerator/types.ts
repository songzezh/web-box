/**
 * @file Types, A-013 safety boundaries, and A-016 candidate whitelists for T-19 Random Data Generator (FEAT-T-19).
 *
 * All constants are explicit, testable candidate contracts pending formal Q-03 freeze.
 */

export const RANDOM_DATA_LIMITS = {
  MIN_ROW_COUNT: 1,
  MAX_ROW_COUNT: 1000,
  DEFAULT_ROW_COUNT: 10,
  MIN_FIELD_COUNT: 1,
  MAX_FIELD_COUNT: 30,
  MAX_FIELD_NAME_LENGTH: 64,
  MAX_STRING_LENGTH: 256,
  MAX_ENUM_ITEMS: 100,
  MAX_TEMPLATE_LENGTH: 128,
  MAX_SEED_LENGTH: 128,
  MAX_SQL_TABLE_NAME_LENGTH: 64,
  MAX_UNIQUE_ATTEMPTS_PER_ROW: 50,
  MIN_PRECISION: 0,
  MAX_PRECISION: 6,
  MIN_NULL_RATE: 0,
  MAX_NULL_RATE: 50,
  MIN_TEXT_COUNT: 1,
  MAX_TEXT_WORDS: 60,
  MAX_TEXT_SENTENCES: 10,
  MAX_TEXT_PARAGRAPHS: 5,
  PREVIEW_MAX_ROWS: 200,
  PREVIEW_MAX_BYTES: 256 * 1024,
} as const;

export const DATA_LOCALES = ["zh-CN", "en-US", "mixed"] as const;
export type DataLocale = (typeof DATA_LOCALES)[number];

export const OUTPUT_FORMATS = ["json", "jsonl", "csv", "sql"] as const;
export type OutputFormat = (typeof OUTPUT_FORMATS)[number];

export const FIELD_TYPES = [
  // Basic & structural
  "sequence",
  "uuid",
  "integer",
  "float",
  "boolean",
  "enum",
  "date",
  "datetime",
  "template",
  "text",
  // Person & business (synthetic harmless data)
  "fullName",
  "username",
  "email",
  "phone",
  "city",
  "company",
  "jobTitle",
  // Network & dev
  "ipv4",
  "ipv6",
  "mac",
  "url",
  "hexColor",
] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export type FieldTypeGroup = "basic" | "business" | "network";

export const FIELD_TYPE_GROUPS: Record<FieldTypeGroup, readonly FieldType[]> = {
  basic: [
    "sequence",
    "uuid",
    "integer",
    "float",
    "boolean",
    "enum",
    "date",
    "datetime",
    "template",
    "text",
  ],
  business: [
    "fullName",
    "username",
    "email",
    "phone",
    "city",
    "company",
    "jobTitle",
  ],
  network: ["ipv4", "ipv6", "mac", "url", "hexColor"],
};

export const DATE_OUTPUT_FORMATS = [
  "date",
  "iso8601",
  "datetime",
  "unix-s",
  "unix-ms",
] as const;
export type DateOutputFormat = (typeof DATE_OUTPUT_FORMATS)[number];

export const TEXT_UNITS = ["words", "sentence", "paragraph"] as const;
export type TextUnit = (typeof TEXT_UNITS)[number];

export const IPV4_MODES = ["rfc5737", "private", "unicast"] as const;
export type Ipv4Mode = (typeof IPV4_MODES)[number];

export const CSV_DELIMITERS = [",", "\t", ";"] as const;
export type CsvDelimiter = (typeof CSV_DELIMITERS)[number];

export const SQL_QUOTE_STYLES = ["ansi", "mysql", "none"] as const;
export type SqlQuoteStyle = (typeof SQL_QUOTE_STYLES)[number];

export const SQL_BATCH_SIZES = [1, 10, 50] as const;
export type SqlBatchSize = (typeof SQL_BATCH_SIZES)[number];

export interface CryptoProvider {
  getRandomValues<T extends ArrayBufferView<ArrayBuffer>>(array: T): T;
}

export interface CsprngCapability {
  available: boolean;
}

export interface RandomSource {
  readonly mode: "csprng" | "seeded";
  nextUint32(): number;
  nextInt(maxExclusive: number): number;
  nextFloat(): number;
  pick<T>(list: readonly T[]): T;
}

export interface FieldDefinition {
  id: string;
  name: string;
  type: FieldType;
  nullRate?: number;
  unique?: boolean;
  // sequence
  sequenceStart?: number;
  sequenceStep?: number;
  // integer / float
  min?: number;
  max?: number;
  precision?: number;
  // boolean
  trueRatio?: number;
  // enum
  enumValues?: string;
  // date / datetime
  dateStart?: string;
  dateEnd?: string;
  dateFormat?: DateOutputFormat;
  // template
  template?: string;
  // text
  textUnit?: TextUnit;
  textMin?: number;
  textMax?: number;
  // ipv4
  ipv4Mode?: Ipv4Mode;
}

export interface JsonFormatOptions {
  pretty: boolean;
}

export interface CsvFormatOptions {
  includeHeader: boolean;
  delimiter: CsvDelimiter;
}

export interface SqlFormatOptions {
  tableName: string;
  quoteStyle: SqlQuoteStyle;
  batchSize: SqlBatchSize;
}

export interface FormatOptions {
  json: JsonFormatOptions;
  csv: CsvFormatOptions;
  sql: SqlFormatOptions;
}

export const DEFAULT_FORMAT_OPTIONS: FormatOptions = {
  json: { pretty: true },
  csv: { includeHeader: true, delimiter: "," },
  sql: { tableName: "mock_records", quoteStyle: "ansi", batchSize: 10 },
};

export interface RandomDataRequest {
  rowCount: number | string;
  locale: DataLocale;
  seed?: string;
  fields: readonly FieldDefinition[];
  outputFormat: OutputFormat;
  formatOptions?: {
    json?: Partial<JsonFormatOptions>;
    csv?: Partial<CsvFormatOptions>;
    sql?: Partial<SqlFormatOptions>;
  };
}

export type RandomDataErrorCode =
  | "CRYPTO_UNAVAILABLE"
  | "CSPRNG_FAILED"
  | "INVALID_ROW_COUNT"
  | "ROW_COUNT_OUT_OF_RANGE"
  | "EMPTY_FIELDS"
  | "TOO_MANY_FIELDS"
  | "EMPTY_FIELD_NAME"
  | "FIELD_NAME_TOO_LONG"
  | "DUPLICATE_FIELD_NAME"
  | "INVALID_FIELD_TYPE"
  | "INVALID_NULL_RATE"
  | "INVALID_SEQUENCE_CONFIG"
  | "INVALID_NUMBER_RANGE"
  | "INVALID_PRECISION"
  | "INVALID_TRUE_RATIO"
  | "EMPTY_ENUM_VALUES"
  | "TOO_MANY_ENUM_VALUES"
  | "INVALID_DATE_RANGE"
  | "EMPTY_TEMPLATE"
  | "TEMPLATE_TOO_LONG"
  | "INVALID_TEXT_RANGE"
  | "INVALID_SQL_TABLE_NAME"
  | "SEED_TOO_LONG"
  | "UNIQUE_SPACE_EXHAUSTED"
  | "UNIQUE_COLLISION_LIMIT";

export interface RandomDataError {
  code: RandomDataErrorCode;
  fieldName?: string;
  fieldIndex?: number;
  maxLimit?: number;
}

export interface GenerateRandomDataSuccess {
  ok: true;
  rows: Record<string, unknown>[];
  columns: string[];
  serialized: string;
  byteLength: number;
  durationMs: number;
  mode: "csprng" | "seeded";
  seedUsed: string | null;
  outputFormat: OutputFormat;
}

export interface GenerateRandomDataFailure {
  ok: false;
  error: RandomDataError;
}

export type GenerateRandomDataOutcome =
  | GenerateRandomDataSuccess
  | GenerateRandomDataFailure;

export interface SchemaPreset {
  id: "users" | "orders" | "accessLogs";
  sqlTableName: string;
  fields: readonly FieldDefinition[];
}

export interface ExportFileMeta {
  extension: string;
  mimeType: string;
  filename: string;
}
