/**
 * @file Core validation, generation, and formatting engine for T-53 Lorem Ipsum Generator (FEAT-T-53).
 *
 * Implements DTO-T-53-IN validation, ALG-T-53 local corpus generation, DTO-T-53-OUT mapping,
 * and safe plain-text / HTML / Markdown output formatting without network or persistence side effects.
 */

import { LOREM_CORPORA, type LoremCorpus } from "./corpora.ts";
import { createLoremPrng, type LoremPrng } from "./prng.ts";
import {
  ALLOWED_REQUEST_KEYS,
  LOREM_LANGUAGES,
  LOREM_LENGTH_PRESETS,
  LOREM_LIMITS,
  LOREM_OUTPUT_FORMATS,
  LOREM_UNITS,
  type GenerateLoremOutcome,
  type LoremContractError,
  type LoremExportFileMeta,
  type LoremIpsumRequest,
  type LoremLanguage,
  type LoremLengthPreset,
  type LoremOutputFormat,
  type LoremUnit,
} from "./types.ts";

const UNIT_SET = new Set<string>(LOREM_UNITS);
const LANGUAGE_SET = new Set<string>(LOREM_LANGUAGES);
const FORMAT_SET = new Set<string>(LOREM_OUTPUT_FORMATS);
const LENGTH_PRESET_SET = new Set<string>(LOREM_LENGTH_PRESETS);

const DEFAULT_SEED = "lorem-classic-v1";

const SENTENCE_WORD_RANGES: Record<
  LoremLengthPreset,
  readonly [number, number]
> = {
  short: [5, 9],
  medium: [9, 16],
  long: [16, 24],
};

const PARAGRAPH_SENTENCE_RANGES: Record<
  LoremLengthPreset,
  readonly [number, number]
> = {
  short: [2, 3],
  medium: [4, 6],
  long: [7, 10],
};

export interface ValidatedLoremRequest {
  unit: LoremUnit;
  count: number;
  language: LoremLanguage;
  outputFormat: LoremOutputFormat;
  startWithLorem: boolean;
  sentenceLength: LoremLengthPreset;
  paragraphLength: LoremLengthPreset;
  seed: string;
}

export function getMaxCountForUnit(unit: LoremUnit): number {
  if (unit === "paragraphs") return LOREM_LIMITS.MAX_PARAGRAPHS;
  if (unit === "sentences") return LOREM_LIMITS.MAX_SENTENCES;
  return LOREM_LIMITS.MAX_WORDS;
}

export function getDefaultCountForUnit(unit: LoremUnit): number {
  if (unit === "paragraphs") return LOREM_LIMITS.DEFAULT_PARAGRAPHS;
  if (unit === "sentences") return LOREM_LIMITS.DEFAULT_SENTENCES;
  return LOREM_LIMITS.DEFAULT_WORDS;
}

export function validateLoremInput(
  rawInput: unknown,
):
  | { ok: true; value: ValidatedLoremRequest }
  | { ok: false; error: LoremContractError } {
  if (!rawInput || typeof rawInput !== "object" || Array.isArray(rawInput)) {
    return {
      ok: false,
      error: {
        code: "INVALID_REQUEST",
        message: "Request must be a valid object.",
      },
    };
  }

  const record = rawInput as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (!ALLOWED_REQUEST_KEYS.has(key)) {
      return {
        ok: false,
        error: {
          code: "UNKNOWN_OPTION",
          field: key,
          message: `Unknown option field: ${key}.`,
        },
      };
    }
  }

  const rawUnit = record.unit;
  if (typeof rawUnit !== "string" || !UNIT_SET.has(rawUnit)) {
    return {
      ok: false,
      error: {
        code: "INVALID_UNIT",
        field: "unit",
        message: "Unit must be paragraphs, sentences, or words.",
      },
    };
  }
  const unit = rawUnit as LoremUnit;

  const rawCount = record.count;
  if (
    typeof rawCount !== "number" ||
    !Number.isFinite(rawCount) ||
    !Number.isInteger(rawCount)
  ) {
    return {
      ok: false,
      error: {
        code: "INVALID_COUNT",
        field: "count",
        message: "Count must be a positive integer.",
      },
    };
  }

  const maxCount = getMaxCountForUnit(unit);
  if (rawCount < LOREM_LIMITS.MIN_COUNT || rawCount > maxCount) {
    return {
      ok: false,
      error: {
        code: "COUNT_OUT_OF_RANGE",
        field: "count",
        min: LOREM_LIMITS.MIN_COUNT,
        max: maxCount,
        limit: maxCount,
        message: `Count must be between ${LOREM_LIMITS.MIN_COUNT} and ${maxCount}.`,
      },
    };
  }

  const rawLanguage = record.language ?? "latin";
  if (typeof rawLanguage !== "string" || !LANGUAGE_SET.has(rawLanguage)) {
    return {
      ok: false,
      error: {
        code: "INVALID_LANGUAGE",
        field: "language",
        message: "Unsupported corpus language.",
      },
    };
  }
  const language = rawLanguage as LoremLanguage;

  const rawFormat = record.outputFormat ?? "plain";
  if (typeof rawFormat !== "string" || !FORMAT_SET.has(rawFormat)) {
    return {
      ok: false,
      error: {
        code: "INVALID_FORMAT",
        field: "outputFormat",
        message: "Unsupported output format.",
      },
    };
  }
  const outputFormat = rawFormat as LoremOutputFormat;

  const rawStart = record.startWithLorem ?? true;
  if (typeof rawStart !== "boolean") {
    return {
      ok: false,
      error: {
        code: "INVALID_START_WITH_LOREM",
        field: "startWithLorem",
        message: "startWithLorem must be a boolean.",
      },
    };
  }

  const rawSentenceLength = record.sentenceLength ?? "medium";
  if (
    typeof rawSentenceLength !== "string" ||
    !LENGTH_PRESET_SET.has(rawSentenceLength)
  ) {
    return {
      ok: false,
      error: {
        code: "INVALID_LENGTH_PRESET",
        field: "sentenceLength",
        message: "Invalid sentenceLength preset.",
      },
    };
  }

  const rawParagraphLength = record.paragraphLength ?? "medium";
  if (
    typeof rawParagraphLength !== "string" ||
    !LENGTH_PRESET_SET.has(rawParagraphLength)
  ) {
    return {
      ok: false,
      error: {
        code: "INVALID_LENGTH_PRESET",
        field: "paragraphLength",
        message: "Invalid paragraphLength preset.",
      },
    };
  }

  const rawSeed = record.seed ?? "";
  if (typeof rawSeed !== "string") {
    return {
      ok: false,
      error: {
        code: "INVALID_SEED",
        field: "seed",
        message: "Seed must be a string.",
      },
    };
  }
  const trimmedSeed = rawSeed.trim();
  if (trimmedSeed.length > LOREM_LIMITS.MAX_SEED_LENGTH) {
    return {
      ok: false,
      error: {
        code: "SEED_TOO_LONG",
        field: "seed",
        limit: LOREM_LIMITS.MAX_SEED_LENGTH,
        message: `Seed length cannot exceed ${LOREM_LIMITS.MAX_SEED_LENGTH} characters.`,
      },
    };
  }

  return {
    ok: true,
    value: {
      unit,
      count: rawCount,
      language,
      outputFormat,
      startWithLorem: rawStart,
      sentenceLength: rawSentenceLength as LoremLengthPreset,
      paragraphLength: rawParagraphLength as LoremLengthPreset,
      seed: trimmedSeed || DEFAULT_SEED,
    },
  };
}

function capitalizeWord(word: string): string {
  if (!word) return word;
  return word[0].toUpperCase() + word.slice(1);
}

function pickNonRepeatingWord(
  rng: LoremPrng,
  words: readonly string[],
  previousWord: string,
): string {
  let candidate = rng.pick(words);
  if (
    words.length > 1 &&
    candidate.toLowerCase() === previousWord.toLowerCase()
  ) {
    candidate = rng.pick(words);
  }
  return candidate;
}

function buildSentence(
  rng: LoremPrng,
  corpus: LoremCorpus,
  lengthPreset: LoremLengthPreset,
): string {
  const [minW, maxW] = SENTENCE_WORD_RANGES[lengthPreset];
  const wordCount = rng.nextIntInclusive(minW, maxW);
  const tokens: string[] = [];
  let prev = "";

  for (let i = 0; i < wordCount; i++) {
    const picked = pickNonRepeatingWord(rng, corpus.words, prev);
    prev = picked;
    tokens.push(picked);
  }

  if (corpus.id === "zh-CN") {
    // Insert a natural Chinese comma for longer sentences
    if (tokens.length >= 9) {
      const splitAt = rng.nextIntInclusive(
        Math.floor(tokens.length / 3),
        Math.floor((tokens.length * 2) / 3),
      );
      const firstHalf = tokens.slice(0, splitAt).join("");
      const secondHalf = tokens.slice(splitAt).join("");
      return `${firstHalf}${corpus.clauseSeparator}${secondHalf}${corpus.sentenceEnd}`;
    }
    return `${tokens.join("")}${corpus.sentenceEnd}`;
  }

  tokens[0] = capitalizeWord(tokens[0]);

  if (tokens.length >= 10) {
    const splitAt = rng.nextIntInclusive(
      Math.floor(tokens.length / 3),
      Math.floor((tokens.length * 2) / 3),
    );
    const firstHalf = tokens.slice(0, splitAt).join(" ");
    const secondHalf = tokens.slice(splitAt).join(" ");
    return `${firstHalf}${corpus.clauseSeparator}${secondHalf}${corpus.sentenceEnd}`;
  }

  return `${tokens.join(" ")}${corpus.sentenceEnd}`;
}

function generateWords(
  rng: LoremPrng,
  corpus: LoremCorpus,
  count: number,
  startWithLorem: boolean,
): string {
  const tokens: string[] = [];
  let prev = "";

  if (startWithLorem) {
    const opening = corpus.classicOpeningWords;
    const take = Math.min(count, opening.length);
    for (let i = 0; i < take; i++) {
      tokens.push(opening[i]);
      prev = opening[i];
    }
  }

  while (tokens.length < count) {
    const picked = pickNonRepeatingWord(rng, corpus.words, prev);
    prev = picked;
    tokens.push(picked);
  }

  // Always whitespace-delimited so `words` count matches exact whitespace-separated tokens
  return tokens.join(corpus.wordSeparator);
}

function generateSentences(
  rng: LoremPrng,
  corpus: LoremCorpus,
  count: number,
  startWithLorem: boolean,
  sentenceLength: LoremLengthPreset,
): readonly string[] {
  const sentences: string[] = [];
  for (let i = 0; i < count; i++) {
    if (i === 0 && startWithLorem) {
      sentences.push(corpus.classicOpeningSentence);
    } else {
      sentences.push(buildSentence(rng, corpus, sentenceLength));
    }
  }
  return sentences;
}

function generateParagraphs(
  rng: LoremPrng,
  corpus: LoremCorpus,
  count: number,
  startWithLorem: boolean,
  sentenceLength: LoremLengthPreset,
  paragraphLength: LoremLengthPreset,
): readonly string[] {
  const [minS, maxS] = PARAGRAPH_SENTENCE_RANGES[paragraphLength];
  const joiner = corpus.id === "zh-CN" ? "" : " ";
  const paragraphs: string[] = [];

  for (let p = 0; p < count; p++) {
    const sentenceCount = rng.nextIntInclusive(minS, maxS);
    const sentences: string[] = [];
    for (let s = 0; s < sentenceCount; s++) {
      if (p === 0 && s === 0 && startWithLorem) {
        sentences.push(corpus.classicOpeningSentence);
      } else {
        sentences.push(buildSentence(rng, corpus, sentenceLength));
      }
    }
    paragraphs.push(sentences.join(joiner));
  }

  return paragraphs;
}

function escapeHtmlText(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function formatBlocks(
  blocks: readonly string[],
  outputFormat: LoremOutputFormat,
): string {
  if (outputFormat === "html") {
    return blocks.map((block) => `<p>${escapeHtmlText(block)}</p>`).join("\n");
  }
  // Both plain and markdown separate paragraphs cleanly with a blank LF line
  return blocks.join("\n\n");
}

function countStats(
  text: string,
  blocks: readonly string[],
  unit: LoremUnit,
  language: LoremLanguage,
  actualSentenceCount: number,
  actualWordCount: number,
) {
  const bytes = new TextEncoder().encode(text).length;
  const characters = Array.from(text).length;

  let words = actualWordCount;
  if (unit !== "words") {
    if (language === "zh-CN") {
      // Count CJK characters + non-CJK words
      const cjkMatches = text.match(/[\u4e00-\u9fff]/g);
      const latinMatches = text.match(/[A-Za-z0-9]+/g);
      words = (cjkMatches?.length ?? 0) + (latinMatches?.length ?? 0);
    } else {
      const plain = blocks.join(" ");
      words = plain
        .trim()
        .split(/\s+/)
        .filter((token) => token.length > 0).length;
    }
  }

  return {
    paragraphs: unit === "paragraphs" ? blocks.length : 1,
    sentences: actualSentenceCount,
    words,
    characters,
    bytes,
  };
}

export function generateLoremIpsum(rawInput: unknown): GenerateLoremOutcome {
  const validated = validateLoremInput(rawInput);
  if (!validated.ok) {
    return validated;
  }

  const req = validated.value;
  const corpus = LOREM_CORPORA[req.language];
  if (!corpus || corpus.words.length === 0) {
    return {
      ok: false,
      error: {
        code: "CORPUS_UNAVAILABLE",
        field: "language",
        message: "Self-hosted corpus is unavailable.",
      },
    };
  }

  const rng = createLoremPrng(
    `${req.seed}|${req.language}|${req.unit}|${req.sentenceLength}|${req.paragraphLength}`,
  );

  let blocks: readonly string[];
  let actualSentenceCount = 0;
  let actualWordCount = 0;

  if (req.unit === "words") {
    const line = generateWords(rng, corpus, req.count, req.startWithLorem);
    blocks = [line];
    actualWordCount = req.count;
  } else if (req.unit === "sentences") {
    const sentences = generateSentences(
      rng,
      corpus,
      req.count,
      req.startWithLorem,
      req.sentenceLength,
    );
    const joiner = corpus.id === "zh-CN" ? "" : " ";
    blocks = [sentences.join(joiner)];
    actualSentenceCount = sentences.length;
  } else {
    blocks = generateParagraphs(
      rng,
      corpus,
      req.count,
      req.startWithLorem,
      req.sentenceLength,
      req.paragraphLength,
    );
    // Count sentences across generated paragraphs by terminal punctuation
    const endRegex = corpus.id === "zh-CN" ? /。/g : /\./g;
    actualSentenceCount = blocks.reduce(
      (sum, p) => sum + (p.match(endRegex)?.length ?? 0),
      0,
    );
  }

  const plainText = blocks.join("\n\n");
  const text = formatBlocks(blocks, req.outputFormat);
  const stats = countStats(
    text,
    blocks,
    req.unit,
    req.language,
    actualSentenceCount,
    actualWordCount,
  );

  return {
    ok: true,
    result: {
      text,
      plainText,
      blocks,
      actualCount: req.count,
      unit: req.unit,
      language: req.language,
      outputFormat: req.outputFormat,
      startWithLorem: req.startWithLorem,
      seedUsed: req.seed,
      stats,
      warnings: [],
    },
  };
}

export function buildLoremExportMeta(
  outputFormat: LoremOutputFormat,
): LoremExportFileMeta {
  if (outputFormat === "html") {
    return {
      filename: "lorem-ipsum.html",
      mimeType: "text/html;charset=utf-8",
      extension: ".html",
    };
  }
  if (outputFormat === "markdown") {
    return {
      filename: "lorem-ipsum.md",
      mimeType: "text/markdown;charset=utf-8",
      extension: ".md",
    };
  }
  return {
    filename: "lorem-ipsum.txt",
    mimeType: "text/plain;charset=utf-8",
    extension: ".txt",
  };
}

export type { LoremIpsumRequest };
