/**
 * @file Pure-function multi-mode case & developer naming style converter for T-01 (FEAT-T-01).
 *
 * Supported modes:
 * - Basic cases (preserve non-letter characters such as CJK, digits, punctuation, whitespace):
 *   - upper: UPPERCASE
 *   - lower: lowercase
 *   - title: Title Case (capitalize first cased letter of each word, lowercase remaining letters)
 *   - sentence: Sentence case (capitalize first cased letter of each sentence / new line)
 *   - toggle: tOGGLE cASE (invert uppercase <-> lowercase per Unicode code point)
 * - Developer naming styles (line-preserving smart identifier tokenization):
 *   - camel: camelCase
 *   - pascal: PascalCase
 *   - snake: snake_case
 *   - screaming-snake: SCREAMING_SNAKE_CASE
 *   - kebab: kebab-case
 */
import type {
  NamingCaseMode,
  TextCaseMode,
  TextCaseOutcome,
  TextToolCapabilities,
  TextToolOptions,
} from "./types.ts";
import {
  capitalizeToken,
  tokenizeIdentifier,
} from "../namingConverter/index.ts";
import {
  checkTextToolCapabilities,
  countCodePoints,
  isValidTextCaseMode,
  measureUtf8Bytes,
  validateTextInput,
} from "./validation.ts";

const WORD_FOR_TITLE_RE = /\p{L}+(?:['’]\p{L}+)*/gu;
const SENTENCE_TERMINATOR_RE = /[.!?。！？…]/u;

function isCasedChar(ch: string): boolean {
  return ch.toUpperCase() !== ch.toLowerCase();
}

function toTitleCase(text: string): string {
  return text.replace(WORD_FOR_TITLE_RE, (word) => capitalizeToken(word));
}

function toSentenceCase(text: string): string {
  let result = "";
  let atSentenceStart = true;

  for (const ch of text) {
    if (ch === "\n" || ch === "\r") {
      result += ch;
      atSentenceStart = true;
      continue;
    }
    if (SENTENCE_TERMINATOR_RE.test(ch)) {
      result += ch;
      atSentenceStart = true;
      continue;
    }
    if (isCasedChar(ch)) {
      if (atSentenceStart) {
        result += ch.toUpperCase();
        atSentenceStart = false;
      } else {
        result += ch.toLowerCase();
      }
      continue;
    }
    result += ch;
  }

  return result;
}

function toToggleCase(text: string): string {
  let result = "";
  for (const ch of text) {
    const lower = ch.toLowerCase();
    const upper = ch.toUpperCase();
    if (ch !== lower) {
      result += lower;
    } else if (ch !== upper) {
      result += upper;
    } else {
      result += ch;
    }
  }
  return result;
}

/**
 * Split a single line (without line-break characters) into semantic identifier tokens.
 * Reuses the shared T-23 smart tokenizer (`src/utils/namingConverter/tokenizer.ts`).
 */
export function tokenizeIdentifierLine(line: string): string[] {
  return tokenizeIdentifier(line, { splitDigits: false });
}

function formatNamingLine(line: string, mode: NamingCaseMode): string {
  if (line.trim().length === 0) {
    return line;
  }

  const leadingMatch = line.match(/^([ \t]*)/);
  const leading = leadingMatch ? leadingMatch[1] : "";
  const core = line.slice(leading.length).trimEnd();
  const tokens = tokenizeIdentifierLine(core);

  if (tokens.length === 0) {
    return line;
  }

  let formatted: string;
  switch (mode) {
    case "camel":
      formatted = tokens
        .map((tok, index) =>
          index === 0 ? tok.toLowerCase() : capitalizeToken(tok),
        )
        .join("");
      break;
    case "pascal":
      formatted = tokens.map((tok) => capitalizeToken(tok)).join("");
      break;
    case "snake":
      formatted = tokens.map((tok) => tok.toLowerCase()).join("_");
      break;
    case "screaming-snake":
      formatted = tokens.map((tok) => tok.toUpperCase()).join("_");
      break;
    case "kebab":
      formatted = tokens.map((tok) => tok.toLowerCase()).join("-");
      break;
  }

  return leading + formatted;
}

function convertNamingMultiLine(text: string, mode: NamingCaseMode): string {
  // Split preserving exact line-ending tokens (\r\n, \n, \r)
  const segments = text.split(/(\r\n|\n|\r)/);
  let output = "";
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    if (i % 2 === 1) {
      output += seg;
    } else {
      output += formatNamingLine(seg, mode);
    }
  }
  return output;
}

/**
 * Convert text according to the selected case or developer naming mode.
 * Rejects empty input, unpaired UTF-16 surrogates, invalid mode, or inputs exceeding A-013 limit.
 */
export function convertTextCase(
  input: string,
  mode: TextCaseMode,
  options?: TextToolOptions,
  caps: TextToolCapabilities = checkTextToolCapabilities(),
): TextCaseOutcome {
  if (!isValidTextCaseMode(mode)) {
    return { ok: false, error: { code: "INVALID_OPTIONS" } };
  }

  const checked = validateTextInput(input, options, caps, true);
  if (!checked.ok) {
    return checked;
  }

  const text = checked.input;
  let output: string;

  switch (mode) {
    case "upper":
      output = text.toUpperCase();
      break;
    case "lower":
      output = text.toLowerCase();
      break;
    case "title":
      output = toTitleCase(text);
      break;
    case "sentence":
      output = toSentenceCase(text);
      break;
    case "toggle":
      output = toToggleCase(text);
      break;
    case "camel":
    case "pascal":
    case "snake":
    case "screaming-snake":
    case "kebab":
      output = convertNamingMultiLine(text, mode);
      break;
  }

  return {
    ok: true,
    mode,
    output,
    inputChars: countCodePoints(text),
    outputChars: countCodePoints(output),
    inputBytes: checked.utf8Bytes,
    outputBytes: measureUtf8Bytes(output),
  };
}
