/**
 * @file Pure TypeScript Find & Replace engine for T-25 (FEAT-T-25).
 *
 * Key guarantees:
 * - Zero external dependencies, zero network calls, zero persistence, zero console logging.
 * - A-013 input byte limits and match count caps with recoverable errors that never leak raw input.
 * - Regex compilation in Unicode (`u`) mode with sanitized syntax error reporting.
 * - Zero-width match infinite-loop protection that advances by full Unicode code points
 *   (never splitting UTF-16 surrogate pairs / Emoji).
 * - ECMAScript-compliant capture group substitution ($1, $&, $`, $', $<name>, $$) in regex mode;
 *   verbatim literal replacement in plain text mode (preventing accidental `$` swallowing).
 * - Preserves mixed CRLF / LF / CR line endings verbatim.
 */
import {
  FIND_REPLACE_LIMITS,
  type FindReplaceCapabilities,
  type FindReplaceLimits,
  type FindReplaceOptions,
  type FindReplaceOutcome,
  type MatchItem,
} from "./types.ts";
import {
  areFindReplaceCapabilitiesAvailable,
  checkFindReplaceCapabilities,
  countPhysicalLines,
  getUtf8ByteLength,
  normalizeAndValidateOptions,
  validateTextField,
} from "./validation.ts";

/**
 * Escape all ECMAScript RegExp metacharacters for literal text matching.
 */
export function escapeRegExpLiteral(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Unescape replacement escape sequences in a single left-to-right pass (A-016 whitelist):
 * - `\\` -> `\`
 * - `\n` -> LF (`\n`)
 * - `\r` -> CR (`\r`)
 * - `\t` -> TAB (`\t`)
 * Any other `\x` sequence is preserved verbatim.
 */
export function unescapeReplacementText(value: string): string {
  if (!value.includes("\\")) return value;
  let result = "";
  const len = value.length;
  for (let i = 0; i < len; i++) {
    const ch = value[i];
    if (ch === "\\" && i + 1 < len) {
      const next = value[i + 1];
      if (next === "n") {
        result += "\n";
        i += 1;
        continue;
      }
      if (next === "r") {
        result += "\r";
        i += 1;
        continue;
      }
      if (next === "t") {
        result += "\t";
        i += 1;
        continue;
      }
      if (next === "\\") {
        result += "\\";
        i += 1;
        continue;
      }
    }
    result += ch;
  }
  return result;
}

/**
 * Expand ECMAScript replacement string tokens ($&, $`, $', $$, $n, $nn, $<name>)
 * against a single RegExpExecArray match.
 */
export function expandRegexReplacement(
  template: string,
  match: RegExpExecArray,
  source: string,
): string {
  if (!template.includes("$")) return template;
  const matched = match[0];
  const matchIndex = match.index;
  const captureCount = match.length - 1;
  const groups = match.groups;

  let out = "";
  const len = template.length;
  for (let i = 0; i < len; i++) {
    const ch = template[i];
    if (ch !== "$" || i + 1 >= len) {
      out += ch;
      continue;
    }

    const next = template[i + 1];
    if (next === "$") {
      out += "$";
      i += 1;
      continue;
    }
    if (next === "&") {
      out += matched;
      i += 1;
      continue;
    }
    if (next === "`") {
      out += source.slice(0, matchIndex);
      i += 1;
      continue;
    }
    if (next === "'") {
      out += source.slice(matchIndex + matched.length);
      i += 1;
      continue;
    }
    if (next === "<") {
      if (groups === undefined) {
        out += "$<";
        i += 1;
        continue;
      }
      const closeIdx = template.indexOf(">", i + 2);
      if (closeIdx === -1) {
        out += "$<";
        i += 1;
        continue;
      }
      const groupName = template.slice(i + 2, closeIdx);
      if (Object.prototype.hasOwnProperty.call(groups, groupName)) {
        out += groups[groupName] ?? "";
      }
      i = closeIdx;
      continue;
    }

    // Numbered capture groups: $1..$99 (ECMAScript GetSubstitution semantics)
    if (next >= "0" && next <= "9") {
      const d1 = next.charCodeAt(0) - 48;
      let d2 = -1;
      if (i + 2 < len) {
        const c2 = template.charCodeAt(i + 2);
        if (c2 >= 48 && c2 <= 57) {
          d2 = c2 - 48;
        }
      }

      if (d2 !== -1) {
        const twoDigit = d1 * 10 + d2;
        if (twoDigit >= 1 && twoDigit <= captureCount) {
          out += match[twoDigit] ?? "";
          i += 2;
          continue;
        }
      }
      if (d1 >= 1 && d1 <= captureCount) {
        out += match[d1] ?? "";
        i += 1;
        continue;
      }
      // Out-of-range numbered reference stays literal per ECMAScript spec
      out += "$";
      continue;
    }

    out += "$";
  }
  return out;
}

/**
 * Advance a UTF-16 index by exactly one Unicode code point so surrogate pairs
 * (e.g. Emoji / non-BMP characters) are never split during zero-width match advancement.
 */
export function advanceCodePointIndex(text: string, index: number): number {
  if (index >= text.length) {
    return text.length + 1;
  }
  const code = text.charCodeAt(index);
  if (code >= 0xd800 && code <= 0xdbff && index + 1 < text.length) {
    const next = text.charCodeAt(index + 1);
    if (next >= 0xdc00 && next <= 0xdfff) {
      return index + 2;
    }
  }
  return index + 1;
}

/**
 * Build sorted array of 0-based UTF-16 start offsets for each physical line.
 * Treats CRLF, LF, and CR as single line breaks.
 */
function buildLineStartOffsets(text: string): number[] {
  const starts: number[] = [0];
  const len = text.length;
  for (let i = 0; i < len; i++) {
    const ch = text.charCodeAt(i);
    if (ch === 13) {
      if (i + 1 < len && text.charCodeAt(i + 1) === 10) {
        i += 1;
      }
      if (i + 1 < len) {
        starts.push(i + 1);
      }
    } else if (ch === 10) {
      if (i + 1 < len) {
        starts.push(i + 1);
      }
    }
  }
  return starts;
}

/**
 * Binary-search 1-based line and column for a UTF-16 offset.
 */
function offsetToLineColumn(
  lineStarts: number[],
  offset: number,
): { line: number; column: number } {
  let lo = 0;
  let hi = lineStarts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >>> 1;
    if (lineStarts[mid] <= offset) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return {
    line: lo + 1,
    column: offset - lineStarts[lo] + 1,
  };
}

/**
 * Sanitize RegExp SyntaxError message so it never echoes the user's raw pattern or source text.
 */
function sanitizeRegexErrorHint(err: unknown): string {
  if (!(err instanceof Error) || typeof err.message !== "string") {
    return "Invalid regular expression syntax";
  }
  // V8/SpiderMonkey messages look like: "Invalid regular expression: /pattern/gu: Unterminated group"
  const lastColon = err.message.lastIndexOf(":");
  if (lastColon !== -1 && lastColon + 1 < err.message.length) {
    const tail = err.message.slice(lastColon + 1).trim();
    if (tail.length > 0 && tail.length <= 120) {
      return tail;
    }
  }
  return "Invalid regular expression syntax";
}

function buildCompiledRegExp(
  find: string,
  options: Required<FindReplaceOptions>,
): { ok: true; regex: RegExp } | { ok: false; regexHint: string } {
  let pattern = options.useRegex ? find : escapeRegExpLiteral(find);
  if (options.wholeWord) {
    pattern = `(?<![A-Za-z0-9_])(?:${pattern})(?![A-Za-z0-9_])`;
  }

  let flags = "gu";
  if (!options.caseSensitive) flags += "i";
  if (options.useRegex && options.multiline) flags += "m";
  if (options.useRegex && options.dotAll) flags += "s";

  try {
    return { ok: true, regex: new RegExp(pattern, flags) };
  } catch (err) {
    return { ok: false, regexHint: sanitizeRegexErrorHint(err) };
  }
}

/**
 * Execute local in-memory Find & Replace with full validation, regex safety,
 * zero-width infinite-loop protection, and accurate line/column & byte statistics.
 */
export function runFindReplace(
  source: string,
  find: string,
  replacement: string,
  rawOptions?: Partial<FindReplaceOptions>,
  limitsOverride?: Partial<FindReplaceLimits>,
  capabilities?: FindReplaceCapabilities,
): FindReplaceOutcome {
  const caps = capabilities ?? checkFindReplaceCapabilities();
  if (!areFindReplaceCapabilitiesAvailable(caps)) {
    return {
      ok: false,
      error: { code: "CAPABILITY_UNAVAILABLE" },
    };
  }

  const optResult = normalizeAndValidateOptions(rawOptions);
  if (!optResult.ok) {
    return optResult;
  }
  const options = optResult.options;

  const limits: FindReplaceLimits = {
    maxInputBytes:
      limitsOverride?.maxInputBytes ?? FIND_REPLACE_LIMITS.maxInputBytes,
    maxMatchCount:
      limitsOverride?.maxMatchCount ?? FIND_REPLACE_LIMITS.maxMatchCount,
    maxHighlightMatches:
      limitsOverride?.maxHighlightMatches ??
      FIND_REPLACE_LIMITS.maxHighlightMatches,
    executionBudgetMs:
      limitsOverride?.executionBudgetMs ??
      FIND_REPLACE_LIMITS.executionBudgetMs,
  };

  const sourceCheck = validateTextField(source, "source", limits);
  if (!sourceCheck.ok) return sourceCheck;

  const findCheck = validateTextField(find, "find", limits);
  if (!findCheck.ok) return findCheck;

  const replacementCheck = validateTextField(
    replacement,
    "replacement",
    limits,
  );
  if (!replacementCheck.ok) return replacementCheck;

  const inputByteSize = sourceCheck.byteLength;
  const inputLineCount = countPhysicalLines(source);

  // Empty find pattern: idle / guidance state (never fake-replace)
  if (find.length === 0) {
    return {
      ok: true,
      status: source.length === 0 ? "idle" : "empty-find",
      output: "",
      matches: [],
      highlightTruncated: false,
      stats: {
        matchCount: 0,
        replacedCount: 0,
        affectedLineCount: 0,
        inputLineCount,
        outputLineCount: 0,
        inputByteSize,
        outputByteSize: 0,
      },
    };
  }

  // Compile & validate pattern (even when source is empty, per SRS-02)
  const compiled = buildCompiledRegExp(find, options);
  if (!compiled.ok) {
    return {
      ok: false,
      error: {
        code: "INVALID_REGEX",
        field: "find",
        regexHint: compiled.regexHint,
      },
    };
  }

  // Empty source text with valid non-empty find pattern: 0 matches, empty output (per SRS-02)
  if (source.length === 0) {
    return {
      ok: true,
      status: "empty-source",
      output: "",
      matches: [],
      highlightTruncated: false,
      stats: {
        matchCount: 0,
        replacedCount: 0,
        affectedLineCount: 0,
        inputLineCount: 0,
        outputLineCount: 0,
        inputByteSize: 0,
        outputByteSize: 0,
      },
    };
  }

  const regex = compiled.regex;
  const effectiveReplacement = options.interpretEscapes
    ? unescapeReplacementText(replacement)
    : replacement;

  const lineStarts = buildLineStartOffsets(source);
  const matches: MatchItem[] = [];
  const affectedLines = new Set<number>();
  const outputChunks: string[] = [];

  let cursor = 0;
  let replacedCount = 0;
  const startTime = Date.now();

  let execMatch: RegExpExecArray | null;
  while ((execMatch = regex.exec(source)) !== null) {
    if (matches.length >= limits.maxMatchCount) {
      return {
        ok: false,
        error: {
          code: "TOO_MANY_MATCHES",
          maxMatches: limits.maxMatchCount,
        },
      };
    }

    if (
      (matches.length & 255) === 255 &&
      Date.now() - startTime > limits.executionBudgetMs
    ) {
      return {
        ok: false,
        error: {
          code: "EXECUTION_TIMEOUT",
        },
      };
    }

    const matchIndex = execMatch.index;
    const matchedText = execMatch[0];
    const matchEnd = matchIndex + matchedText.length;

    const shouldReplace = options.replaceScope === "all" || replacedCount === 0;

    const replacedText = shouldReplace
      ? options.useRegex
        ? expandRegexReplacement(effectiveReplacement, execMatch, source)
        : effectiveReplacement
      : matchedText;

    const startPos = offsetToLineColumn(lineStarts, matchIndex);

    if (shouldReplace) {
      replacedCount += 1;
      const endOffsetForLine =
        matchEnd > matchIndex ? matchEnd - 1 : matchIndex;
      const endPos = offsetToLineColumn(lineStarts, endOffsetForLine);
      for (let ln = startPos.line; ln <= endPos.line; ln++) {
        affectedLines.add(ln);
      }
      outputChunks.push(source.slice(cursor, matchIndex), replacedText);
      cursor = matchEnd;
    }

    matches.push({
      index: matches.length,
      start: matchIndex,
      end: matchEnd,
      line: startPos.line,
      column: startPos.column,
      matchedText,
      replacedText,
      replaced: shouldReplace,
    });

    // Zero-width match infinite-loop protection (Unicode surrogate-pair safe)
    if (matchedText.length === 0) {
      if (matchIndex >= source.length) {
        break;
      }
      regex.lastIndex = advanceCodePointIndex(source, matchIndex);
    }
  }

  outputChunks.push(source.slice(cursor));
  const output = outputChunks.join("");

  return {
    ok: true,
    status: "ready",
    output,
    matches,
    highlightTruncated: matches.length > limits.maxHighlightMatches,
    stats: {
      matchCount: matches.length,
      replacedCount,
      affectedLineCount: affectedLines.size,
      inputLineCount,
      outputLineCount: countPhysicalLines(output),
      inputByteSize,
      outputByteSize: getUtf8ByteLength(output),
    },
  };
}
