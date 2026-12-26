/**
 * @file Pure-function multi-style naming format conversion engine for T-23 (FEAT-T-23).
 * Supports single-format batch conversion and all-13-format live comparison,
 * strictly preserving multi-line structure, blank lines, and non-ASCII characters.
 */
import {
  NAMING_FORMATS,
  type NamingConvertAllOutcome,
  type NamingConvertOptions,
  type NamingConvertSingleOutcome,
  type NamingConverterCapabilities,
  type NamingFormatId,
  type NamingFormatResultItem,
} from "./types.ts";
import { tokenizeIdentifier } from "./tokenizer.ts";
import {
  checkNamingCapabilities,
  isValidNamingFormat,
  measureUtf8Bytes,
  validateNamingInput,
} from "./validation.ts";

function isCasedChar(ch: string): boolean {
  return ch.toUpperCase() !== ch.toLowerCase();
}

/**
 * Capitalize the first cased letter of a token and lowercase the remaining letters.
 * Non-cased characters (digits, CJK, symbols) are preserved intact.
 */
export function capitalizeToken(token: string): string {
  let result = "";
  let capitalized = false;
  for (const ch of token) {
    if (!capitalized && isCasedChar(ch)) {
      result += ch.toUpperCase();
      capitalized = true;
    } else {
      result += ch.toLowerCase();
    }
  }
  return result;
}

/**
 * Format an ordered array of tokens into the requested naming convention.
 */
export function formatTokens(
  tokens: readonly string[],
  format: NamingFormatId,
): string {
  if (tokens.length === 0) return "";

  switch (format) {
    case "camel":
      return tokens
        .map((tok, index) =>
          index === 0 ? tok.toLowerCase() : capitalizeToken(tok),
        )
        .join("");
    case "pascal":
      return tokens.map((tok) => capitalizeToken(tok)).join("");
    case "snake":
      return tokens.map((tok) => tok.toLowerCase()).join("_");
    case "screaming-snake":
      return tokens.map((tok) => tok.toUpperCase()).join("_");
    case "kebab":
      return tokens.map((tok) => tok.toLowerCase()).join("-");
    case "cobol":
      return tokens.map((tok) => tok.toUpperCase()).join("-");
    case "train":
      return tokens.map((tok) => capitalizeToken(tok)).join("-");
    case "dot":
      return tokens.map((tok) => tok.toLowerCase()).join(".");
    case "path":
      return tokens.map((tok) => tok.toLowerCase()).join("/");
    case "title":
      return tokens.map((tok) => capitalizeToken(tok)).join(" ");
    case "sentence":
      return tokens
        .map((tok, index) =>
          index === 0 ? capitalizeToken(tok) : tok.toLowerCase(),
        )
        .join(" ");
    case "flat":
      return tokens.map((tok) => tok.toLowerCase()).join("");
    case "upper-flat":
      return tokens.map((tok) => tok.toUpperCase()).join("");
  }
}

interface ParsedLineSegment {
  isBreak: boolean;
  raw: string;
  leading: string;
  tokens: string[];
}

/**
 * Parse multi-line text once into line segments and tokens, preserving exact line breaks
 * (\r\n, \n, \r) and blank lines.
 */
function parseMultiLineTokens(
  text: string,
  options?: NamingConvertOptions,
): {
  segments: ParsedLineSegment[];
  nonEmptyLineCount: number;
  previewTokens: string[];
} {
  const trimLines = options?.trimLines !== false;
  const rawSegments = text.split(/(\r\n|\n|\r)/);
  const segments: ParsedLineSegment[] = [];
  let nonEmptyLineCount = 0;
  let previewTokens: string[] = [];

  for (let i = 0; i < rawSegments.length; i += 1) {
    const seg = rawSegments[i];
    if (i % 2 === 1) {
      segments.push({ isBreak: true, raw: seg, leading: "", tokens: [] });
      continue;
    }

    if (seg.trim().length === 0) {
      segments.push({
        isBreak: false,
        raw: trimLines ? "" : seg,
        leading: "",
        tokens: [],
      });
      continue;
    }

    nonEmptyLineCount += 1;
    let leading = "";
    let core: string;
    if (trimLines) {
      core = seg.trim();
    } else {
      const leadingMatch = seg.match(/^([ \t]*)/);
      leading = leadingMatch ? leadingMatch[1] : "";
      core = seg.slice(leading.length).trimEnd();
    }

    const tokens = tokenizeIdentifier(core, options);
    if (previewTokens.length === 0 && tokens.length > 0) {
      previewTokens = tokens;
    }
    segments.push({ isBreak: false, raw: seg, leading, tokens });
  }

  return { segments, nonEmptyLineCount, previewTokens };
}

function renderParsedSegments(
  segments: readonly ParsedLineSegment[],
  format: NamingFormatId,
): string {
  let output = "";
  for (const seg of segments) {
    if (seg.isBreak) {
      output += seg.raw;
    } else if (seg.tokens.length === 0) {
      output += seg.raw.trim().length === 0 ? seg.raw : "";
    } else {
      output += seg.leading + formatTokens(seg.tokens, format);
    }
  }
  return output;
}

/**
 * Convert single or multi-line identifier text into a single target naming format.
 */
export function convertNamingFormat(
  input: string,
  format: NamingFormatId,
  options?: NamingConvertOptions,
  caps: NamingConverterCapabilities = checkNamingCapabilities(),
): NamingConvertSingleOutcome {
  if (!isValidNamingFormat(format)) {
    return { ok: false, error: { code: "INVALID_OPTIONS" } };
  }

  const checked = validateNamingInput(input, options, caps);
  if (!checked.ok) {
    return checked;
  }

  const { segments, nonEmptyLineCount, previewTokens } = parseMultiLineTokens(
    checked.input,
    options,
  );
  const output = renderParsedSegments(segments, format);

  return {
    ok: true,
    format,
    output,
    lineCount: checked.lineCount,
    nonEmptyLineCount,
    inputBytes: checked.utf8Bytes,
    outputBytes: measureUtf8Bytes(output),
    previewTokens,
  };
}

/**
 * Convert single or multi-line identifier text into all 13 supported naming formats
 * in a single tokenization pass.
 */
export function convertAllNamingFormats(
  input: string,
  options?: NamingConvertOptions,
  caps: NamingConverterCapabilities = checkNamingCapabilities(),
): NamingConvertAllOutcome {
  const checked = validateNamingInput(input, options, caps);
  if (!checked.ok) {
    return checked;
  }

  const { segments, nonEmptyLineCount, previewTokens } = parseMultiLineTokens(
    checked.input,
    options,
  );

  const results: NamingFormatResultItem[] = NAMING_FORMATS.map((desc) => ({
    format: desc.id,
    label: desc.label,
    output: renderParsedSegments(segments, desc.id),
  }));

  return {
    ok: true,
    results,
    lineCount: checked.lineCount,
    nonEmptyLineCount,
    inputBytes: checked.utf8Bytes,
    previewTokens,
  };
}
