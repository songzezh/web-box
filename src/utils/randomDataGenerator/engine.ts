/**
 * @file Core pure-TypeScript Random Data Generator engine for T-19 (FEAT-T-19).
 *
 * Invariants:
 * - Zero UI dependencies, zero console logging, zero network requests, zero storage writes.
 * - Zero insecure PRNG fallback, zero dynamic code evaluation.
 * - Fail-closed validation before generation; atomic failure without partial output.
 * - Hard retry cap (`MAX_UNIQUE_ATTEMPTS_PER_ROW`) + upfront cardinality check prevents infinite loops.
 */

import {
  CsprngRuntimeError,
  CsprngUnavailableError,
  createCryptoRandomSource,
  createSeededRandomSource,
} from "./rng.ts";
import { serializeRows } from "./serializers.ts";
import {
  DATE_OUTPUT_FORMATS,
  DEFAULT_FORMAT_OPTIONS,
  FIELD_TYPES,
  RANDOM_DATA_LIMITS,
  type CryptoProvider,
  type DataLocale,
  type DateOutputFormat,
  type FieldDefinition,
  type FieldType,
  type FormatOptions,
  type GenerateRandomDataOutcome,
  type OutputFormat,
  type RandomDataError,
  type RandomDataRequest,
  type RandomSource,
} from "./types.ts";
import {
  EN_CITIES,
  EN_COMPANIES,
  EN_FIRST_NAMES,
  EN_JOB_TITLES,
  EN_LAST_NAMES,
  EN_WORDS,
  RFC2606_DOMAINS,
  URL_PATH_SEGMENTS,
  USERNAME_ADJECTIVES,
  USERNAME_NOUNS,
  ZH_CITIES,
  ZH_COMPANIES,
  ZH_GIVEN_NAMES,
  ZH_JOB_TITLES,
  ZH_SURNAMES,
  ZH_WORDS,
} from "./wordlists.ts";

const FIELD_TYPE_SET = new Set<string>(FIELD_TYPES);
const DATE_FORMAT_SET = new Set<string>(DATE_OUTPUT_FORMATS);

const HEX_CHARS = "0123456789abcdef";
const UPPER_ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const LOWER_ALPHA = "abcdefghijklmnopqrstuvwxyz";
const ALPHANUM =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

interface ValidatedField {
  name: string;
  type: FieldType;
  nullRate: number;
  unique: boolean;
  sequenceStart: number;
  sequenceStep: number;
  min: number;
  max: number;
  precision: number;
  trueRatio: number;
  enumList: string[];
  dateStartMs: number;
  dateEndMs: number;
  dateFormat: DateOutputFormat;
  template: string;
  textUnit: "words" | "sentence" | "paragraph";
  textMin: number;
  textMax: number;
  ipv4Mode: "rfc5737" | "private" | "unicast";
}

interface ValidatedRequest {
  rowCount: number;
  locale: DataLocale;
  seed: string | null;
  fields: ValidatedField[];
  outputFormat: OutputFormat;
  formatOptions: FormatOptions;
}

function parseStrictInt(value: number | string): number | null {
  if (typeof value === "number") {
    return Number.isInteger(value) ? value : null;
  }
  const trimmed = value.trim();
  if (!/^-?\d+$/.test(trimmed)) {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function parseIsoDateUtcMs(
  dateStr: string | undefined,
  endOfDay: boolean,
): number | null {
  if (!dateStr || typeof dateStr !== "string") return null;
  const trimmed = dateStr.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(
    Date.UTC(
      year,
      month - 1,
      day,
      endOfDay ? 23 : 0,
      endOfDay ? 59 : 0,
      endOfDay ? 59 : 0,
      endOfDay ? 999 : 0,
    ),
  );
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return d.getTime();
}

function parseEnumItems(raw: string | undefined): string[] {
  if (!raw || typeof raw !== "string") return [];
  return raw
    .split(/[,\n\r]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function mergeFormatOptions(
  partial?: RandomDataRequest["formatOptions"],
): FormatOptions {
  return {
    json: {
      ...DEFAULT_FORMAT_OPTIONS.json,
      ...(partial?.json ?? {}),
    },
    csv: {
      ...DEFAULT_FORMAT_OPTIONS.csv,
      ...(partial?.csv ?? {}),
    },
    sql: {
      ...DEFAULT_FORMAT_OPTIONS.sql,
      ...(partial?.sql ?? {}),
    },
  };
}

function hasControlChars(str: string): boolean {
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) {
      return true;
    }
  }
  return false;
}

/**
 * Validate request configuration against A-013 bounds and semantic invariants.
 */
export function validateRandomDataRequest(
  request: RandomDataRequest,
):
  | { ok: true; value: ValidatedRequest }
  | { ok: false; error: RandomDataError } {
  // 1. Row count
  const rowCount = parseStrictInt(request.rowCount);
  if (rowCount === null) {
    return { ok: false, error: { code: "INVALID_ROW_COUNT" } };
  }
  if (
    rowCount < RANDOM_DATA_LIMITS.MIN_ROW_COUNT ||
    rowCount > RANDOM_DATA_LIMITS.MAX_ROW_COUNT
  ) {
    return {
      ok: false,
      error: {
        code: "ROW_COUNT_OUT_OF_RANGE",
        maxLimit: RANDOM_DATA_LIMITS.MAX_ROW_COUNT,
      },
    };
  }

  // 2. Seed length
  const rawSeed = typeof request.seed === "string" ? request.seed.trim() : "";
  if (rawSeed.length > RANDOM_DATA_LIMITS.MAX_SEED_LENGTH) {
    return {
      ok: false,
      error: {
        code: "SEED_TOO_LONG",
        maxLimit: RANDOM_DATA_LIMITS.MAX_SEED_LENGTH,
      },
    };
  }

  // 3. Fields array bounds
  if (
    !Array.isArray(request.fields) ||
    request.fields.length < RANDOM_DATA_LIMITS.MIN_FIELD_COUNT
  ) {
    return { ok: false, error: { code: "EMPTY_FIELDS" } };
  }
  if (request.fields.length > RANDOM_DATA_LIMITS.MAX_FIELD_COUNT) {
    return {
      ok: false,
      error: {
        code: "TOO_MANY_FIELDS",
        maxLimit: RANDOM_DATA_LIMITS.MAX_FIELD_COUNT,
      },
    };
  }

  // 4. SQL table name check when SQL output is requested
  const formatOptions = mergeFormatOptions(request.formatOptions);
  if (request.outputFormat === "sql") {
    const tableName = formatOptions.sql.tableName.trim();
    if (
      tableName.length === 0 ||
      tableName.length > RANDOM_DATA_LIMITS.MAX_SQL_TABLE_NAME_LENGTH ||
      hasControlChars(tableName) ||
      /['";`]/.test(tableName)
    ) {
      return {
        ok: false,
        error: {
          code: "INVALID_SQL_TABLE_NAME",
          maxLimit: RANDOM_DATA_LIMITS.MAX_SQL_TABLE_NAME_LENGTH,
        },
      };
    }
  }

  // 5. Per-field validation
  const seenNames = new Set<string>();
  const validatedFields: ValidatedField[] = [];

  for (let i = 0; i < request.fields.length; i++) {
    const f: FieldDefinition = request.fields[i];
    const name = typeof f.name === "string" ? f.name.trim() : "";
    if (name.length === 0) {
      return {
        ok: false,
        error: { code: "EMPTY_FIELD_NAME", fieldIndex: i },
      };
    }
    if (name.length > RANDOM_DATA_LIMITS.MAX_FIELD_NAME_LENGTH) {
      return {
        ok: false,
        error: {
          code: "FIELD_NAME_TOO_LONG",
          fieldIndex: i,
          maxLimit: RANDOM_DATA_LIMITS.MAX_FIELD_NAME_LENGTH,
        },
      };
    }
    if (seenNames.has(name)) {
      return {
        ok: false,
        error: { code: "DUPLICATE_FIELD_NAME", fieldName: name, fieldIndex: i },
      };
    }
    seenNames.add(name);

    if (!FIELD_TYPE_SET.has(f.type)) {
      return {
        ok: false,
        error: { code: "INVALID_FIELD_TYPE", fieldName: name, fieldIndex: i },
      };
    }

    const nullRate = f.nullRate ?? 0;
    if (
      typeof nullRate !== "number" ||
      !Number.isFinite(nullRate) ||
      nullRate < RANDOM_DATA_LIMITS.MIN_NULL_RATE ||
      nullRate > RANDOM_DATA_LIMITS.MAX_NULL_RATE
    ) {
      return {
        ok: false,
        error: {
          code: "INVALID_NULL_RATE",
          fieldName: name,
          fieldIndex: i,
          maxLimit: RANDOM_DATA_LIMITS.MAX_NULL_RATE,
        },
      };
    }

    const unique = Boolean(f.unique);
    const sequenceStart = f.sequenceStart ?? 1;
    const sequenceStep = f.sequenceStep ?? 1;
    const min = f.min ?? (f.type === "float" ? 0 : 1);
    const max = f.max ?? 1000;
    const precision = f.precision ?? 2;
    const trueRatio = f.trueRatio ?? 50;
    const enumList = parseEnumItems(f.enumValues);
    const dateFormat: DateOutputFormat =
      f.dateFormat && DATE_FORMAT_SET.has(f.dateFormat)
        ? f.dateFormat
        : f.type === "date"
          ? "date"
          : "iso8601";
    const template = typeof f.template === "string" ? f.template : "";
    const textUnit = f.textUnit ?? "words";
    const textMin = f.textMin ?? 3;
    const textMax = f.textMax ?? 6;
    const ipv4Mode = f.ipv4Mode ?? "rfc5737";

    let dateStartMs = 0;
    let dateEndMs = 0;

    if (f.type === "sequence") {
      if (
        !Number.isSafeInteger(sequenceStart) ||
        !Number.isSafeInteger(sequenceStep)
      ) {
        return {
          ok: false,
          error: {
            code: "INVALID_SEQUENCE_CONFIG",
            fieldName: name,
            fieldIndex: i,
          },
        };
      }
      if (unique && sequenceStep === 0 && rowCount > 1 && nullRate === 0) {
        return {
          ok: false,
          error: {
            code: "UNIQUE_SPACE_EXHAUSTED",
            fieldName: name,
            fieldIndex: i,
          },
        };
      }
    }

    if (f.type === "integer" || f.type === "float") {
      if (
        typeof min !== "number" ||
        typeof max !== "number" ||
        !Number.isFinite(min) ||
        !Number.isFinite(max) ||
        min > max
      ) {
        return {
          ok: false,
          error: {
            code: "INVALID_NUMBER_RANGE",
            fieldName: name,
            fieldIndex: i,
          },
        };
      }
      if (f.type === "integer") {
        if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max)) {
          return {
            ok: false,
            error: {
              code: "INVALID_NUMBER_RANGE",
              fieldName: name,
              fieldIndex: i,
            },
          };
        }
        const span = max - min + 1;
        if (unique && nullRate === 0 && rowCount > span) {
          return {
            ok: false,
            error: {
              code: "UNIQUE_SPACE_EXHAUSTED",
              fieldName: name,
              fieldIndex: i,
            },
          };
        }
      } else {
        if (
          !Number.isInteger(precision) ||
          precision < RANDOM_DATA_LIMITS.MIN_PRECISION ||
          precision > RANDOM_DATA_LIMITS.MAX_PRECISION
        ) {
          return {
            ok: false,
            error: {
              code: "INVALID_PRECISION",
              fieldName: name,
              fieldIndex: i,
              maxLimit: RANDOM_DATA_LIMITS.MAX_PRECISION,
            },
          };
        }
        if (unique && nullRate === 0 && min === max && rowCount > 1) {
          return {
            ok: false,
            error: {
              code: "UNIQUE_SPACE_EXHAUSTED",
              fieldName: name,
              fieldIndex: i,
            },
          };
        }
      }
    }

    if (f.type === "boolean") {
      if (
        typeof trueRatio !== "number" ||
        !Number.isFinite(trueRatio) ||
        trueRatio < 0 ||
        trueRatio > 100
      ) {
        return {
          ok: false,
          error: { code: "INVALID_TRUE_RATIO", fieldName: name, fieldIndex: i },
        };
      }
      const distinctBoolValues = trueRatio === 0 || trueRatio === 100 ? 1 : 2;
      if (unique && nullRate === 0 && rowCount > distinctBoolValues) {
        return {
          ok: false,
          error: {
            code: "UNIQUE_SPACE_EXHAUSTED",
            fieldName: name,
            fieldIndex: i,
          },
        };
      }
    }

    if (f.type === "enum") {
      if (enumList.length === 0) {
        return {
          ok: false,
          error: { code: "EMPTY_ENUM_VALUES", fieldName: name, fieldIndex: i },
        };
      }
      if (enumList.length > RANDOM_DATA_LIMITS.MAX_ENUM_ITEMS) {
        return {
          ok: false,
          error: {
            code: "TOO_MANY_ENUM_VALUES",
            fieldName: name,
            fieldIndex: i,
            maxLimit: RANDOM_DATA_LIMITS.MAX_ENUM_ITEMS,
          },
        };
      }
      if (unique && nullRate === 0) {
        const distinctEnumCount = new Set(enumList).size;
        if (rowCount > distinctEnumCount) {
          return {
            ok: false,
            error: {
              code: "UNIQUE_SPACE_EXHAUSTED",
              fieldName: name,
              fieldIndex: i,
            },
          };
        }
      }
    }

    if (f.type === "date" || f.type === "datetime") {
      const startMs = parseIsoDateUtcMs(f.dateStart ?? "2024-01-01", false);
      const endMs = parseIsoDateUtcMs(
        f.dateEnd ?? "2026-12-31",
        f.type === "datetime",
      );
      if (startMs === null || endMs === null || startMs > endMs) {
        return {
          ok: false,
          error: { code: "INVALID_DATE_RANGE", fieldName: name, fieldIndex: i },
        };
      }
      dateStartMs = startMs;
      dateEndMs = endMs;
      if (
        unique &&
        nullRate === 0 &&
        f.type === "date" &&
        dateFormat === "date"
      ) {
        const totalDays = Math.floor((endMs - startMs) / 86_400_000) + 1;
        if (rowCount > totalDays) {
          return {
            ok: false,
            error: {
              code: "UNIQUE_SPACE_EXHAUSTED",
              fieldName: name,
              fieldIndex: i,
            },
          };
        }
      }
    }

    if (f.type === "template") {
      if (template.length === 0) {
        return {
          ok: false,
          error: { code: "EMPTY_TEMPLATE", fieldName: name, fieldIndex: i },
        };
      }
      if (template.length > RANDOM_DATA_LIMITS.MAX_TEMPLATE_LENGTH) {
        return {
          ok: false,
          error: {
            code: "TEMPLATE_TOO_LONG",
            fieldName: name,
            fieldIndex: i,
            maxLimit: RANDOM_DATA_LIMITS.MAX_TEMPLATE_LENGTH,
          },
        };
      }
    }

    if (f.type === "text") {
      const maxForUnit =
        textUnit === "words"
          ? RANDOM_DATA_LIMITS.MAX_TEXT_WORDS
          : textUnit === "sentence"
            ? RANDOM_DATA_LIMITS.MAX_TEXT_SENTENCES
            : RANDOM_DATA_LIMITS.MAX_TEXT_PARAGRAPHS;
      if (
        !Number.isInteger(textMin) ||
        !Number.isInteger(textMax) ||
        textMin < RANDOM_DATA_LIMITS.MIN_TEXT_COUNT ||
        textMax > maxForUnit ||
        textMin > textMax
      ) {
        return {
          ok: false,
          error: {
            code: "INVALID_TEXT_RANGE",
            fieldName: name,
            fieldIndex: i,
            maxLimit: maxForUnit,
          },
        };
      }
    }

    validatedFields.push({
      name,
      type: f.type,
      nullRate,
      unique,
      sequenceStart,
      sequenceStep,
      min,
      max,
      precision,
      trueRatio,
      enumList,
      dateStartMs,
      dateEndMs,
      dateFormat,
      template,
      textUnit,
      textMin,
      textMax,
      ipv4Mode,
    });
  }

  return {
    ok: true,
    value: {
      rowCount,
      locale: request.locale,
      seed: rawSeed.length > 0 ? rawSeed : null,
      fields: validatedFields,
      outputFormat: request.outputFormat,
      formatOptions,
    },
  };
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function pad4(n: number): string {
  return String(n).padStart(4, "0");
}

function randomIntInclusive(
  rng: RandomSource,
  min: number,
  max: number,
): number {
  if (min === max) return min;
  const span = max - min + 1;
  if (span <= 0x100000000) {
    return min + rng.nextInt(span);
  }
  // Safe large integer range using two 32-bit draws via BigInt rejection sampling
  const bigSpan = BigInt(max) - BigInt(min) + 1n;
  const max64 = 1n << 64n;
  const limit = (max64 / bigSpan) * bigSpan;
  while (true) {
    const hi = BigInt(rng.nextUint32());
    const lo = BigInt(rng.nextUint32());
    const val = (hi << 32n) | lo;
    if (val < limit) {
      return Number(BigInt(min) + (val % bigSpan));
    }
  }
}

function generateUuidV4(rng: RandomSource): string {
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 16; i += 4) {
    const w = rng.nextUint32();
    bytes[i] = (w >>> 24) & 0xff;
    bytes[i + 1] = (w >>> 16) & 0xff;
    bytes[i + 2] = (w >>> 8) & 0xff;
    bytes[i + 3] = w & 0xff;
  }
  // RFC 9562 / RFC 4122 version 4 and variant 10xx (8, 9, a, b)
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  let hex = "";
  for (let i = 0; i < 16; i++) {
    hex += HEX_CHARS[(bytes[i] >>> 4) & 0x0f] + HEX_CHARS[bytes[i] & 0x0f];
  }
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function formatUtcDate(ms: number, format: DateOutputFormat): string | number {
  if (format === "unix-s") {
    return Math.floor(ms / 1000);
  }
  if (format === "unix-ms") {
    return ms;
  }
  const d = new Date(ms);
  const y = pad4(d.getUTCFullYear());
  const m = pad2(d.getUTCMonth() + 1);
  const day = pad2(d.getUTCDate());
  if (format === "date") {
    return `${y}-${m}-${day}`;
  }
  const hh = pad2(d.getUTCHours());
  const mm = pad2(d.getUTCMinutes());
  const ss = pad2(d.getUTCSeconds());
  if (format === "datetime") {
    return `${y}-${m}-${day} ${hh}:${mm}:${ss}`;
  }
  return `${y}-${m}-${day}T${hh}:${mm}:${ss}Z`;
}

function expandTemplate(rng: RandomSource, template: string): string {
  let out = "";
  for (let i = 0; i < template.length; i++) {
    const ch = template[i];
    if (ch === "\\" && i + 1 < template.length) {
      out += template[i + 1];
      i++;
      continue;
    }
    if (ch === "#") {
      out += String(rng.nextInt(10));
    } else if (ch === "A") {
      out += UPPER_ALPHA[rng.nextInt(UPPER_ALPHA.length)];
    } else if (ch === "a") {
      out += LOWER_ALPHA[rng.nextInt(LOWER_ALPHA.length)];
    } else if (ch === "*") {
      out += ALPHANUM[rng.nextInt(ALPHANUM.length)];
    } else {
      out += ch;
    }
  }
  return out;
}

function pickEffectiveLocale(
  rng: RandomSource,
  locale: DataLocale,
): "zh-CN" | "en-US" {
  if (locale === "mixed") {
    return rng.nextInt(2) === 0 ? "zh-CN" : "en-US";
  }
  return locale;
}

function generateText(
  rng: RandomSource,
  locale: DataLocale,
  unit: "words" | "sentence" | "paragraph",
  minCount: number,
  maxCount: number,
): string {
  const lang = pickEffectiveLocale(rng, locale);
  const count = randomIntInclusive(rng, minCount, maxCount);

  const makeSentence = (): string => {
    const wordCount = randomIntInclusive(rng, 5, 11);
    if (lang === "zh-CN") {
      let s = "";
      for (let i = 0; i < wordCount; i++) {
        s += rng.pick(ZH_WORDS);
      }
      return `${s}。`;
    }
    const words: string[] = [];
    for (let i = 0; i < wordCount; i++) {
      words.push(rng.pick(EN_WORDS));
    }
    words[0] = words[0][0].toUpperCase() + words[0].slice(1);
    return `${words.join(" ")}.`;
  };

  if (unit === "words") {
    if (lang === "zh-CN") {
      let s = "";
      for (let i = 0; i < count; i++) {
        s += rng.pick(ZH_WORDS);
      }
      return s;
    }
    const words: string[] = [];
    for (let i = 0; i < count; i++) {
      words.push(rng.pick(EN_WORDS));
    }
    return words.join(" ");
  }

  if (unit === "sentence") {
    const sentences: string[] = [];
    for (let i = 0; i < count; i++) {
      sentences.push(makeSentence());
    }
    return sentences.join(lang === "zh-CN" ? "" : " ");
  }

  // paragraph
  const paragraphs: string[] = [];
  for (let p = 0; p < count; p++) {
    const sc = randomIntInclusive(rng, 2, 4);
    const sentences: string[] = [];
    for (let i = 0; i < sc; i++) {
      sentences.push(makeSentence());
    }
    paragraphs.push(sentences.join(lang === "zh-CN" ? "" : " "));
  }
  return paragraphs.join(" ");
}

function generateIpv4(
  rng: RandomSource,
  mode: "rfc5737" | "private" | "unicast",
): string {
  if (mode === "rfc5737") {
    // RFC 5737 TEST-NET-1/2/3 documentation & test subnets
    const prefixes = [
      [192, 0, 2],
      [198, 51, 100],
      [203, 0, 113],
    ] as const;
    const p = rng.pick(prefixes);
    return `${p[0]}.${p[1]}.${p[2]}.${randomIntInclusive(rng, 1, 254)}`;
  }
  if (mode === "private") {
    if (rng.nextInt(2) === 0) {
      return `10.${rng.nextInt(256)}.${rng.nextInt(256)}.${randomIntInclusive(rng, 1, 254)}`;
    }
    return `192.168.${rng.nextInt(256)}.${randomIntInclusive(rng, 1, 254)}`;
  }
  // General unicast (avoid 0, 10, 127, >=224)
  const validFirstOctets = [
    11, 23, 31, 45, 52, 64, 72, 81, 93, 104, 118, 138, 151, 162, 185, 203,
  ];
  return `${rng.pick(validFirstOctets)}.${rng.nextInt(256)}.${rng.nextInt(256)}.${randomIntInclusive(rng, 1, 254)}`;
}

function generateIpv6(rng: RandomSource): string {
  // RFC 3849 documentation prefix 2001:db8::/32 for safe synthetic IPv6
  const groups = ["2001", "0db8"];
  for (let i = 0; i < 6; i++) {
    const val = rng.nextInt(0x10000);
    groups.push(val.toString(16).padStart(4, "0"));
  }
  return groups.join(":");
}

function generateMac(rng: RandomSource): string {
  // Locally administered unicast MAC (02:xx:xx:xx:xx:xx)
  const octets = ["02"];
  for (let i = 0; i < 5; i++) {
    octets.push(rng.nextInt(256).toString(16).padStart(2, "0"));
  }
  return octets.join(":");
}

function generateFieldValue(
  rng: RandomSource,
  field: ValidatedField,
  rowIndex: number,
  locale: DataLocale,
): unknown {
  switch (field.type) {
    case "sequence":
      return field.sequenceStart + rowIndex * field.sequenceStep;

    case "uuid":
      return generateUuidV4(rng);

    case "integer":
      return randomIntInclusive(rng, field.min, field.max);

    case "float": {
      if (field.min === field.max) {
        return Number(field.min.toFixed(field.precision));
      }
      const raw = field.min + rng.nextFloat() * (field.max - field.min);
      return Number(raw.toFixed(field.precision));
    }

    case "boolean": {
      if (field.trueRatio <= 0) return false;
      if (field.trueRatio >= 100) return true;
      return rng.nextInt(100) < field.trueRatio;
    }

    case "enum":
      return rng.pick(field.enumList);

    case "date": {
      const totalDays = Math.floor(
        (field.dateEndMs - field.dateStartMs) / 86_400_000,
      );
      const offsetDays =
        totalDays > 0 ? randomIntInclusive(rng, 0, totalDays) : 0;
      const ms = field.dateStartMs + offsetDays * 86_400_000;
      return formatUtcDate(ms, field.dateFormat);
    }

    case "datetime": {
      const ms = randomIntInclusive(rng, field.dateStartMs, field.dateEndMs);
      return formatUtcDate(ms, field.dateFormat);
    }

    case "template":
      return expandTemplate(rng, field.template);

    case "text":
      return generateText(
        rng,
        locale,
        field.textUnit,
        field.textMin,
        field.textMax,
      );

    case "fullName": {
      const lang = pickEffectiveLocale(rng, locale);
      if (lang === "zh-CN") {
        return `${rng.pick(ZH_SURNAMES)}${rng.pick(ZH_GIVEN_NAMES)}`;
      }
      return `${rng.pick(EN_FIRST_NAMES)} ${rng.pick(EN_LAST_NAMES)}`;
    }

    case "username": {
      const adj = rng.pick(USERNAME_ADJECTIVES);
      const noun = rng.pick(USERNAME_NOUNS);
      const num = randomIntInclusive(rng, 10, 9999);
      return `${adj}_${noun}_${num}`;
    }

    case "email": {
      const adj = rng.pick(USERNAME_ADJECTIVES);
      const noun = rng.pick(USERNAME_NOUNS);
      const num = randomIntInclusive(rng, 10, 9999);
      const domain = rng.pick(RFC2606_DOMAINS);
      return `${adj}.${noun}${num}@${domain}`;
    }

    case "phone": {
      const lang = pickEffectiveLocale(rng, locale);
      if (lang === "zh-CN") {
        // Synthetic reserved-style test number (199-0000-xxxx)
        const suffix = String(rng.nextInt(10000)).padStart(4, "0");
        return `199-0000-${suffix}`;
      }
      // NANP reserved fictional range 555-0100..555-0199
      const line = String(randomIntInclusive(rng, 100, 199)).padStart(4, "0");
      return `+1-555-${line}`;
    }

    case "city": {
      const lang = pickEffectiveLocale(rng, locale);
      return lang === "zh-CN" ? rng.pick(ZH_CITIES) : rng.pick(EN_CITIES);
    }

    case "company": {
      const lang = pickEffectiveLocale(rng, locale);
      return lang === "zh-CN" ? rng.pick(ZH_COMPANIES) : rng.pick(EN_COMPANIES);
    }

    case "jobTitle": {
      const lang = pickEffectiveLocale(rng, locale);
      return lang === "zh-CN"
        ? rng.pick(ZH_JOB_TITLES)
        : rng.pick(EN_JOB_TITLES);
    }

    case "ipv4":
      return generateIpv4(rng, field.ipv4Mode);

    case "ipv6":
      return generateIpv6(rng);

    case "mac":
      return generateMac(rng);

    case "url": {
      const domain = rng.pick(RFC2606_DOMAINS);
      const seg1 = rng.pick(URL_PATH_SEGMENTS);
      const seg2 = rng.pick(URL_PATH_SEGMENTS);
      const id = randomIntInclusive(rng, 100, 9999);
      return `https://${domain}/${seg1}/${seg2}/${id}`;
    }

    case "hexColor": {
      const rgb = rng.nextInt(0x1000000);
      return `#${rgb.toString(16).padStart(6, "0")}`;
    }
  }
}

function measureUtf8Bytes(text: string): number {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(text).byteLength;
  }
  return text.length;
}

/**
 * Generate structured random mock data and serialize to the requested output format.
 */
export function generateRandomData(
  request: RandomDataRequest,
  options?: { cryptoProvider?: CryptoProvider | null },
): GenerateRandomDataOutcome {
  const startTime =
    typeof performance !== "undefined" ? performance.now() : Date.now();

  const validation = validateRandomDataRequest(request);
  if (!validation.ok) {
    return validation;
  }
  const cfg = validation.value;

  let rng: RandomSource;
  if (cfg.seed !== null) {
    rng = createSeededRandomSource(cfg.seed);
  } else {
    try {
      rng = createCryptoRandomSource(options?.cryptoProvider);
    } catch (err) {
      if (err instanceof CsprngUnavailableError) {
        return { ok: false, error: { code: "CRYPTO_UNAVAILABLE" } };
      }
      return { ok: false, error: { code: "CSPRNG_FAILED" } };
    }
  }

  const columns = cfg.fields.map((f) => f.name);
  const uniqueSets: Array<Set<string> | null> = cfg.fields.map((f) =>
    f.unique ? new Set<string>() : null,
  );
  const rows: Record<string, unknown>[] = [];

  try {
    for (let r = 0; r < cfg.rowCount; r++) {
      const row: Record<string, unknown> = {};
      for (let c = 0; c < cfg.fields.length; c++) {
        const field = cfg.fields[c];

        // Nullable check
        if (field.nullRate > 0 && rng.nextInt(100) < field.nullRate) {
          row[field.name] = null;
          continue;
        }

        const uniqueSet = uniqueSets[c];
        if (!uniqueSet) {
          row[field.name] = generateFieldValue(rng, field, r, cfg.locale);
          continue;
        }

        // Unique value generation with hard retry cap
        let accepted = false;
        for (
          let attempt = 0;
          attempt < RANDOM_DATA_LIMITS.MAX_UNIQUE_ATTEMPTS_PER_ROW;
          attempt++
        ) {
          const candidate = generateFieldValue(rng, field, r, cfg.locale);
          const key = `${typeof candidate}:${String(candidate)}`;
          if (!uniqueSet.has(key)) {
            uniqueSet.add(key);
            row[field.name] = candidate;
            accepted = true;
            break;
          }
        }
        if (!accepted) {
          return {
            ok: false,
            error: {
              code: "UNIQUE_COLLISION_LIMIT",
              fieldName: field.name,
              fieldIndex: c,
              maxLimit: RANDOM_DATA_LIMITS.MAX_UNIQUE_ATTEMPTS_PER_ROW,
            },
          };
        }
      }
      rows.push(row);
    }
  } catch (err) {
    if (err instanceof CsprngUnavailableError) {
      return { ok: false, error: { code: "CRYPTO_UNAVAILABLE" } };
    }
    if (err instanceof CsprngRuntimeError) {
      return { ok: false, error: { code: "CSPRNG_FAILED" } };
    }
    return { ok: false, error: { code: "CSPRNG_FAILED" } };
  }

  const serialized = serializeRows(
    rows,
    columns,
    cfg.outputFormat,
    cfg.formatOptions,
  );
  const byteLength = measureUtf8Bytes(serialized);
  const endTime =
    typeof performance !== "undefined" ? performance.now() : Date.now();

  return {
    ok: true,
    rows,
    columns,
    serialized,
    byteLength,
    durationMs: Math.max(0, Number((endTime - startTime).toFixed(1))),
    mode: rng.mode,
    seedUsed: cfg.seed,
    outputFormat: cfg.outputFormat,
  };
}

/**
 * Re-serialize an existing in-memory dataset when switching format or format options
 * without regenerating the underlying random values.
 */
export function reserializeDataset(
  rows: readonly Record<string, unknown>[],
  columns: readonly string[],
  outputFormat: OutputFormat,
  formatOptions: FormatOptions,
):
  | { ok: true; serialized: string; byteLength: number }
  | { ok: false; error: RandomDataError } {
  if (outputFormat === "sql") {
    const tableName = formatOptions.sql.tableName.trim();
    if (
      tableName.length === 0 ||
      tableName.length > RANDOM_DATA_LIMITS.MAX_SQL_TABLE_NAME_LENGTH ||
      hasControlChars(tableName) ||
      /['";`]/.test(tableName)
    ) {
      return {
        ok: false,
        error: {
          code: "INVALID_SQL_TABLE_NAME",
          maxLimit: RANDOM_DATA_LIMITS.MAX_SQL_TABLE_NAME_LENGTH,
        },
      };
    }
  }
  const serialized = serializeRows(rows, columns, outputFormat, formatOptions);
  return {
    ok: true,
    serialized,
    byteLength: measureUtf8Bytes(serialized),
  };
}
