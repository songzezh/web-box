/**
 * @file Pure-function multi-dimensional text statistics engine for T-01 (FEAT-T-01).
 *
 * Metrics & Counting Specification:
 * - charsWithSpaces / charsWithoutSpaces: Unicode code points (surrogate pairs count as 1).
 * - graphemes: Extended grapheme clusters via Intl.Segmenter when available (e.g. 👨‍👩‍👧‍👦 = 1).
 * - utf8Bytes: Exact UTF-8 byte count (TextEncoder, no BOM, no normalization).
 * - cjkChars: Han, Hiragana, Katakana, and Hangul characters.
 * - englishWords: Non-CJK alphanumeric words (with internal apostrophe support).
 * - totalWords: cjkChars + englishWords.
 * - totalLines: Physical lines normalizing CRLF/LF/CR; empty text = 0; trailing newline does
 *   not add an extra line (e.g. "a" and "a\n" are 1 line; "\n\n" is 2 lines).
 * - nonEmptyLines: Physical lines containing at least one non-whitespace character.
 * - paragraphs: Contiguous blocks of non-empty lines.
 * - readingTimeSeconds: Estimated reading duration (300 CJK chars/min + 200 English words/min).
 */
import type {
  TextStats,
  TextStatsOutcome,
  TextToolCapabilities,
  TextToolOptions,
} from "./types.ts";
import { checkTextToolCapabilities, validateTextInput } from "./validation.ts";

const WHITESPACE_RE = /\s/u;
const CJK_CHAR_RE =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
const ENGLISH_WORD_TOKEN_RE =
  /(?:(?![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}])[\p{L}\p{N}])+(?:['’](?:(?![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}])[\p{L}\p{N}])+)*/gu;

let sharedGraphemeSegmenter: Intl.Segmenter | null = null;

function countGraphemes(text: string, canSegment: boolean): number {
  if (text.length === 0) return 0;
  if (!canSegment || typeof Intl?.Segmenter !== "function") {
    let fallback = 0;
    for (const _cp of text) {
      void _cp;
      fallback += 1;
    }
    return fallback;
  }
  if (!sharedGraphemeSegmenter) {
    sharedGraphemeSegmenter = new Intl.Segmenter(undefined, {
      granularity: "grapheme",
    });
  }
  let count = 0;
  for (const _seg of sharedGraphemeSegmenter.segment(text)) {
    void _seg;
    count += 1;
  }
  return count;
}

export const EMPTY_TEXT_STATS: TextStats = {
  charsWithSpaces: 0,
  charsWithoutSpaces: 0,
  graphemes: 0,
  utf8Bytes: 0,
  cjkChars: 0,
  englishWords: 0,
  totalWords: 0,
  totalLines: 0,
  nonEmptyLines: 0,
  paragraphs: 0,
  readingTimeSeconds: 0,
};

/**
 * Compute comprehensive text statistics with A-013 size and Unicode surrogate protection.
 * Empty input returns zeroed stats (never fails on empty text).
 */
export function computeTextStats(
  input: string,
  options?: TextToolOptions,
  caps: TextToolCapabilities = checkTextToolCapabilities(),
): TextStatsOutcome {
  const checked = validateTextInput(input, options, caps, false);
  if (!checked.ok) {
    return checked;
  }

  const text = checked.input;
  if (text.length === 0) {
    return {
      ok: true,
      stats: { ...EMPTY_TEXT_STATS },
    };
  }

  let charsWithSpaces = 0;
  let charsWithoutSpaces = 0;
  let cjkChars = 0;

  for (const ch of text) {
    charsWithSpaces += 1;
    if (!WHITESPACE_RE.test(ch)) {
      charsWithoutSpaces += 1;
      if (CJK_CHAR_RE.test(ch)) {
        cjkChars += 1;
      }
    }
  }

  const englishMatches = text.match(ENGLISH_WORD_TOKEN_RE);
  const englishWords = englishMatches ? englishMatches.length : 0;
  const totalWords = cjkChars + englishWords;

  // Normalize CRLF and CR to LF; trailing newline does not add an extra physical line.
  const normalized = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const effectiveForLines = normalized.endsWith("\n")
    ? normalized.slice(0, -1)
    : normalized;
  const lines = effectiveForLines.split("\n");
  const totalLines = lines.length;

  let nonEmptyLines = 0;
  let paragraphs = 0;
  let inParagraph = false;

  for (let i = 0; i < lines.length; i += 1) {
    const isNonEmpty = lines[i].trim().length > 0;
    if (isNonEmpty) {
      nonEmptyLines += 1;
      if (!inParagraph) {
        paragraphs += 1;
        inParagraph = true;
      }
    } else {
      inParagraph = false;
    }
  }

  const graphemes = countGraphemes(text, caps.graphemeSegmenter);
  const readingTimeSeconds =
    totalWords === 0
      ? 0
      : Math.max(1, Math.ceil((cjkChars / 300 + englishWords / 200) * 60));

  return {
    ok: true,
    stats: {
      charsWithSpaces,
      charsWithoutSpaces,
      graphemes,
      utf8Bytes: checked.utf8Bytes,
      cjkChars,
      englishWords,
      totalWords,
      totalLines,
      nonEmptyLines,
      paragraphs,
      readingTimeSeconds,
    },
  };
}
