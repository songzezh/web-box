/**
 * @file Types, A-013 safety boundaries, and A-016 candidate whitelists for T-53 Lorem Ipsum Generator (FEAT-T-53).
 *
 * All limits and defaults are explicit, testable candidate contracts pending formal Q-03 freeze.
 */

export const LOREM_UNITS = ["paragraphs", "sentences", "words"] as const;
export type LoremUnit = (typeof LOREM_UNITS)[number];

export const LOREM_LANGUAGES = ["latin", "zh-CN", "en-US"] as const;
export type LoremLanguage = (typeof LOREM_LANGUAGES)[number];

export const LOREM_OUTPUT_FORMATS = ["plain", "html", "markdown"] as const;
export type LoremOutputFormat = (typeof LOREM_OUTPUT_FORMATS)[number];

export const LOREM_LENGTH_PRESETS = ["short", "medium", "long"] as const;
export type LoremLengthPreset = (typeof LOREM_LENGTH_PRESETS)[number];

export const LOREM_LIMITS = {
  MIN_COUNT: 1,
  MAX_PARAGRAPHS: 100,
  MAX_SENTENCES: 500,
  MAX_WORDS: 5000,
  DEFAULT_PARAGRAPHS: 3,
  DEFAULT_SENTENCES: 5,
  DEFAULT_WORDS: 50,
  MAX_SEED_LENGTH: 128,
} as const;

export const ALLOWED_REQUEST_KEYS: ReadonlySet<string> = new Set([
  "unit",
  "count",
  "language",
  "outputFormat",
  "startWithLorem",
  "sentenceLength",
  "paragraphLength",
  "seed",
]);

export interface LoremIpsumRequest {
  unit: LoremUnit;
  count: number;
  language?: LoremLanguage;
  outputFormat?: LoremOutputFormat;
  startWithLorem?: boolean;
  sentenceLength?: LoremLengthPreset;
  paragraphLength?: LoremLengthPreset;
  seed?: string;
}

export interface LoremStats {
  paragraphs: number;
  sentences: number;
  words: number;
  characters: number;
  bytes: number;
}

export interface LoremIpsumResult {
  text: string;
  plainText: string;
  blocks: readonly string[];
  actualCount: number;
  unit: LoremUnit;
  language: LoremLanguage;
  outputFormat: LoremOutputFormat;
  startWithLorem: boolean;
  seedUsed: string;
  stats: LoremStats;
  warnings: readonly string[];
}

export type LoremErrorCode =
  | "INVALID_REQUEST"
  | "UNKNOWN_OPTION"
  | "INVALID_UNIT"
  | "INVALID_COUNT"
  | "COUNT_OUT_OF_RANGE"
  | "INVALID_LANGUAGE"
  | "INVALID_FORMAT"
  | "INVALID_LENGTH_PRESET"
  | "INVALID_START_WITH_LOREM"
  | "INVALID_SEED"
  | "SEED_TOO_LONG"
  | "CORPUS_UNAVAILABLE";

export interface LoremContractError {
  code: LoremErrorCode;
  field?: string;
  limit?: number;
  min?: number;
  max?: number;
  message: string;
}

export type GenerateLoremOutcome =
  | {
      ok: true;
      result: LoremIpsumResult;
    }
  | {
      ok: false;
      error: LoremContractError;
    };

export interface LoremExportFileMeta {
  filename: string;
  mimeType: string;
  extension: string;
}
