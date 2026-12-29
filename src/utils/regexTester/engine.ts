/**
 * @file Pure local ECMAScript RegExp execution engine for T-06 (FEAT-T-06).
 *
 * Guarantees:
 * - Zero external dependencies, 100% unit-testable in Node and Web Worker.
 * - Strict A-013/A-016 pre-validation before RegExp compilation.
 * - Accurate g / non-g / y / g+y execution semantics.
 * - Zero-width infinite-loop protection with UTF-16 surrogate-pair safety (u/v).
 * - Strict distinction between non-participating groups (participated: false, value: null)
 *   and empty-string captures (participated: true, value: "").
 * - Pure data HighlightSlice[] output (zero HTML string construction / zero XSS).
 * - Never logs or echoes raw sensitive test input in error objects.
 */
import {
  isHighSurrogate,
  isLowSurrogate,
} from "../jsonTool/position.ts";
import { validateAndNormalizeFlags } from "./flags.ts";
import {
  MAX_MATCH_COUNT,
  MAX_PATTERN_CHARS,
  MAX_REPLACE_TEMPLATE_CHARS,
  MAX_SPLIT_PARTS,
  MAX_TEST_INPUT_BYTES,
  type HighlightSlice,
  type RegexCaptureGroup,
  type RegexMatchItem,
  type RegexTestInput,
  type RegexTestResult,
  type SplitPartItem,
} from "./types.ts";

export function getUtf8ByteLength(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const cu = text.charCodeAt(i);
    if (cu <= 0x7f) {
      bytes += 1;
    } else if (cu <= 0x7ff) {
      bytes += 2;
    } else if (isHighSurrogate(cu) && i + 1 < text.length && isLowSurrogate(text.charCodeAt(i + 1))) {
      bytes += 4;
      i++;
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

/**
 * Advance index after a zero-width match without splitting a UTF-16 surrogate
 * pair when Unicode mode (`u` or `v`) is active.
 */
export function advanceZeroWidthIndex(
  text: string,
  index: number,
  unicodeMode: boolean,
): number {
  if (
    unicodeMode &&
    index + 1 < text.length &&
    isHighSurrogate(text.charCodeAt(index)) &&
    isLowSurrogate(text.charCodeAt(index + 1))
  ) {
    return index + 2;
  }
  return index + 1;
}

/**
 * Unescape `\n`, `\r`, `\t`, and `\\` in replacement templates in a single pass.
 */
export function unescapeReplacementTemplate(template: string): string {
  let out = "";
  for (let i = 0; i < template.length; i++) {
    const ch = template[i];
    if (ch === "\\" && i + 1 < template.length) {
      const next = template[i + 1];
      if (next === "n") {
        out += "\n";
        i++;
        continue;
      }
      if (next === "r") {
        out += "\r";
        i++;
        continue;
      }
      if (next === "t") {
        out += "\t";
        i++;
        continue;
      }
      if (next === "\\") {
        out += "\\";
        i++;
        continue;
      }
    }
    out += ch;
  }
  return out;
}

/**
 * Extract 1-based capturing group index -> group name mapping from pattern source,
 * skipping character classes, escaped parens, non-capturing groups, and lookarounds.
 */
export function extractGroupNameByIndex(pattern: string): Map<number, string> {
  const map = new Map<number, string>();
  let inCharClass = false;
  let groupIndex = 0;

  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === "\\" && i + 1 < pattern.length) {
      i++;
      continue;
    }
    if (ch === "[" && !inCharClass) {
      inCharClass = true;
      continue;
    }
    if (ch === "]" && inCharClass) {
      inCharClass = false;
      continue;
    }
    if (inCharClass || ch !== "(") continue;

    if (pattern[i + 1] === "?") {
      if (
        pattern.startsWith("(?:", i) ||
        pattern.startsWith("(?=", i) ||
        pattern.startsWith("(?!", i) ||
        pattern.startsWith("(?<=", i) ||
        pattern.startsWith("(?<!", i)
      ) {
        continue;
      }
      if (pattern.startsWith("(?<", i)) {
        const close = pattern.indexOf(">", i + 3);
        if (close !== -1) {
          groupIndex++;
          const name = pattern.slice(i + 3, close);
          if (name) {
            map.set(groupIndex, name);
          }
          i = close;
          continue;
        }
      }
      // Other modifier groups like (?i:...) are non-capturing
      continue;
    }

    groupIndex++;
  }

  return map;
}

/**
 * Precomputed line-start UTF-16 offset table for fast O(log L) 1-based
 * `{ line, column }` lookups (CRLF / LF / CR = 1 line break, Unicode code-point columns).
 */
class LinePositionIndex {
  private readonly text: string;
  private readonly lineStarts: number[];

  constructor(text: string) {
    this.text = text;
    this.lineStarts = [0];
    const len = text.length;
    for (let i = 0; i < len; ) {
      const cu = text.charCodeAt(i);
      if (cu === 0x0d) {
        if (i + 1 < len && text.charCodeAt(i + 1) === 0x0a) {
          i += 2;
        } else {
          i += 1;
        }
        this.lineStarts.push(i);
      } else if (cu === 0x0a) {
        i += 1;
        this.lineStarts.push(i);
      } else {
        i += 1;
      }
    }
  }

  locate(offset: number): { line: number; column: number } {
    const len = this.text.length;
    const clamped = Math.max(0, Math.min(len, offset));
    let lo = 0;
    let hi = this.lineStarts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.lineStarts[mid] <= clamped) {
        lo = mid;
      } else {
        hi = mid - 1;
      }
    }
    const lineStart = this.lineStarts[lo];
    let column = 1;
    for (let i = lineStart; i < clamped; ) {
      const cu = this.text.charCodeAt(i);
      if (
        isHighSurrogate(cu) &&
        i + 1 < len &&
        isLowSurrogate(this.text.charCodeAt(i + 1))
      ) {
        if (i + 2 > clamped) break;
        i += 2;
      } else {
        i += 1;
      }
      column += 1;
    }
    return { line: lo + 1, column };
  }
}

/**
 * Expand ECMAScript replacement template (`$$`, `$&`, `` $` ``, `$'`, `$n`, `$nn`, `$<name>`).
 */
export function expandReplacementTemplate(
  template: string,
  match: RegExpExecArray,
  source: string,
): string {
  const matchStart = match.index;
  const matchEnd = matchStart + match[0].length;
  const groupCount = match.length - 1;
  const namedGroups = match.groups;

  let out = "";
  for (let i = 0; i < template.length; i++) {
    const ch = template[i];
    if (ch !== "$" || i + 1 >= template.length) {
      out += ch;
      continue;
    }

    const next = template[i + 1];
    if (next === "$") {
      out += "$";
      i++;
      continue;
    }
    if (next === "&") {
      out += match[0];
      i++;
      continue;
    }
    if (next === "`") {
      out += source.slice(0, matchStart);
      i++;
      continue;
    }
    if (next === "'") {
      out += source.slice(matchEnd);
      i++;
      continue;
    }
    if (next === "<") {
      const close = template.indexOf(">", i + 2);
      if (close !== -1 && namedGroups !== undefined) {
        const name = template.slice(i + 2, close);
        out += namedGroups[name] ?? "";
        i = close;
        continue;
      }
      out += "$";
      continue;
    }
    if (next >= "0" && next <= "9") {
      const d1 = next;
      const d2 = i + 2 < template.length ? template[i + 2] : "";
      if (d2 >= "0" && d2 <= "9") {
        const twoDigit = Number(d1 + d2);
        if (twoDigit >= 1 && twoDigit <= groupCount) {
          out += match[twoDigit] ?? "";
          i += 2;
          continue;
        }
      }
      const oneDigit = Number(d1);
      if (oneDigit >= 1 && oneDigit <= groupCount) {
        out += match[oneDigit] ?? "";
        i += 1;
        continue;
      }
      out += "$";
      continue;
    }

    out += "$";
  }

  return out;
}

/**
 * Sanitize RegExp SyntaxError messages so they never accidentally echo large or
 * sensitive fragments while remaining helpful to developers.
 */
function sanitizeRegexErrorDetail(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  // Strip leading "Invalid regular expression: /.../: " prefix to keep only the concise reason.
  const colonIdx = raw.lastIndexOf(": ");
  const reason = colonIdx !== -1 ? raw.slice(colonIdx + 2).trim() : raw.trim();
  if (!reason) return "Invalid regular expression syntax";
  return reason.length > 160 ? `${reason.slice(0, 157)}...` : reason;
}

/**
 * Build pure React-ready highlight slices from match items without generating HTML.
 */
export function buildHighlightSlices(
  text: string,
  matches: RegexMatchItem[],
): HighlightSlice[] {
  if (text.length === 0 && matches.length === 0) {
    return [];
  }

  const slices: HighlightSlice[] = [];
  let cursor = 0;

  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    if (m.start > cursor) {
      slices.push({
        kind: "plain",
        text: text.slice(cursor, m.start),
        start: cursor,
        end: m.start,
      });
    }

    if (m.isZeroWidth) {
      slices.push({
        kind: "zero-width-caret",
        text: "",
        start: m.start,
        end: m.end,
        matchIndex: m.index,
      });
    } else if (m.start >= cursor) {
      slices.push({
        kind: i % 2 === 0 ? "match-even" : "match-odd",
        text: text.slice(m.start, m.end),
        start: m.start,
        end: m.end,
        matchIndex: m.index,
      });
      cursor = m.end;
    }
  }

  if (cursor < text.length) {
    slices.push({
      kind: "plain",
      text: text.slice(cursor),
      start: cursor,
      end: text.length,
    });
  }

  return slices;
}

/**
 * Run T-06 regex test / replace / split synchronously (called inside Web Worker
 * in production and directly in unit tests).
 */
export function executeRegexTest(input: RegexTestInput): RegexTestResult {
  const startTime =
    typeof performance !== "undefined" && typeof performance.now === "function"
      ? performance.now()
      : Date.now();
  const elapsed = () => {
    const now =
      typeof performance !== "undefined" && typeof performance.now === "function"
        ? performance.now()
        : Date.now();
    return Math.max(0, Number((now - startTime).toFixed(2)));
  };

  const maxPatternChars = input.limits?.maxPatternChars ?? MAX_PATTERN_CHARS;
  const maxTestInputBytes =
    input.limits?.maxTestInputBytes ?? MAX_TEST_INPUT_BYTES;
  const maxReplaceChars =
    input.limits?.maxReplaceTemplateChars ?? MAX_REPLACE_TEMPLATE_CHARS;
  const maxMatchCount = input.limits?.maxMatchCount ?? MAX_MATCH_COUNT;
  const maxSplitParts = input.limits?.maxSplitParts ?? MAX_SPLIT_PARTS;

  // 1. Validate limits (A-013) before compilation or execution
  if (input.pattern.length > maxPatternChars) {
    return {
      ok: false,
      error: {
        code: "PATTERN_TOO_LONG",
        actual: input.pattern.length,
        limit: maxPatternChars,
      },
      elapsedMs: elapsed(),
    };
  }

  const inputBytes = getUtf8ByteLength(input.testText);
  if (inputBytes > maxTestInputBytes) {
    return {
      ok: false,
      error: {
        code: "TEST_INPUT_TOO_LARGE",
        actual: inputBytes,
        limit: maxTestInputBytes,
      },
      elapsedMs: elapsed(),
    };
  }

  const replacementRaw = input.replacement ?? "";
  if (replacementRaw.length > maxReplaceChars) {
    return {
      ok: false,
      error: {
        code: "REPLACEMENT_TOO_LONG",
        actual: replacementRaw.length,
        limit: maxReplaceChars,
      },
      elapsedMs: elapsed(),
    };
  }

  // 2. Validate flags whitelist & capabilities
  const flagValidation = validateAndNormalizeFlags(input.flags);
  if (!flagValidation.ok) {
    return {
      ok: false,
      error: {
        code: flagValidation.code,
        flag: flagValidation.flag,
        detail: flagValidation.detail,
      },
      elapsedMs: elapsed(),
    };
  }

  const { normalizedFlags, flagsState } = flagValidation;

  // 3. Empty pattern returns clean idle state (never produces pseudo zero-width matches)
  if (input.pattern.length === 0) {
    return {
      ok: true,
      output: {
        isEmptyPattern: true,
        mode: input.mode,
        normalizedFlags,
        matches: [],
        slices: input.testText
          ? [
              {
                kind: "plain",
                text: input.testText,
                start: 0,
                end: input.testText.length,
              },
            ]
          : [],
        truncated: false,
        zeroWidthCount: 0,
        groupNames: [],
        maxGroupIndex: 0,
        replacedText: input.mode === "replace" ? input.testText : undefined,
        replacementCount: input.mode === "replace" ? 0 : undefined,
        splitParts: input.mode === "split" ? [] : undefined,
        splitTruncated: input.mode === "split" ? false : undefined,
        elapsedMs: elapsed(),
        warnings: [],
      },
    };
  }

  // 4. Compile RegExp safely
  let regex: RegExp;
  try {
    regex = new RegExp(input.pattern, normalizedFlags);
  } catch (err) {
    return {
      ok: false,
      error: {
        code: "INVALID_REGEX_SYNTAX",
        detail: sanitizeRegexErrorDetail(err),
      },
      elapsedMs: elapsed(),
    };
  }

  const groupNameByIndex = extractGroupNameByIndex(input.pattern);
  const groupNames = Array.from(groupNameByIndex.values());
  const posIndex = new LinePositionIndex(input.testText);
  const unicodeMode = flagsState.u || flagsState.v;
  const warnings: string[] = [];

  const matches: RegexMatchItem[] = [];
  let truncated = false;
  let zeroWidthCount = 0;
  let maxGroupIndex = 0;

  // Replace buffer (built in the same single pass when mode === "replace")
  const replaceTemplate =
    input.mode === "replace"
      ? input.interpretEscapes
        ? unescapeReplacementTemplate(replacementRaw)
        : replacementRaw
      : "";
  const replaceChunks: string[] = [];
  let replaceCursor = 0;
  let replacementCount = 0;

  const recordMatch = (m: RegExpExecArray) => {
    const start = m.index;
    const end = start + m[0].length;
    const isZeroWidth = m[0].length === 0;
    if (isZeroWidth) zeroWidthCount++;

    const startPos = posIndex.locate(start);
    const endPos = isZeroWidth ? startPos : posIndex.locate(end);
    const indices = (
      m as RegExpExecArray & {
        indices?: Array<[number, number] | undefined>;
      }
    ).indices;

    const groups: RegexCaptureGroup[] = [];
    const groupCount = m.length - 1;
    if (groupCount > maxGroupIndex) {
      maxGroupIndex = groupCount;
    }

    for (let g = 1; g <= groupCount; g++) {
      const rawVal = m[g];
      const participated = rawVal !== undefined;
      const name = groupNameByIndex.get(g);
      const span = indices?.[g];
      groups.push({
        groupIndex: g,
        name,
        participated,
        value: participated ? rawVal : null,
        start: span ? span[0] : undefined,
        end: span ? span[1] : undefined,
      });
    }

    const namedGroups: Record<string, string | null> = {};
    if (m.groups) {
      for (const [key, val] of Object.entries(m.groups)) {
        namedGroups[key] = val !== undefined ? val : null;
      }
    }

    matches.push({
      index: matches.length,
      start,
      end,
      line: startPos.line,
      column: startPos.column,
      endLine: endPos.line,
      endColumn: endPos.column,
      text: m[0],
      isZeroWidth,
      groups,
      namedGroups,
    });

    if (input.mode === "replace") {
      if (start >= replaceCursor) {
        replaceChunks.push(input.testText.slice(replaceCursor, start));
      }
      replaceChunks.push(
        expandReplacementTemplate(replaceTemplate, m, input.testText),
      );
      replaceCursor = end;
      replacementCount++;
    }
  };

  // 5. Execute match loop with exact g / non-g / y / g+y semantics
  if (flagsState.g) {
    regex.lastIndex = 0;
    while (true) {
      const m = regex.exec(input.testText);
      if (m === null) break;

      if (matches.length >= maxMatchCount) {
        truncated = true;
        warnings.push("MATCH_COUNT_TRUNCATED");
        break;
      }

      recordMatch(m);

      if (m[0].length === 0) {
        if (regex.lastIndex >= input.testText.length) {
          break;
        }
        regex.lastIndex = advanceZeroWidthIndex(
          input.testText,
          regex.lastIndex,
          unicodeMode,
        );
      }
    }
  } else {
    regex.lastIndex = 0;
    const m = regex.exec(input.testText);
    if (m !== null) {
      recordMatch(m);
    }
  }

  let replacedText: string | undefined;
  if (input.mode === "replace") {
    replaceChunks.push(input.testText.slice(replaceCursor));
    replacedText = replaceChunks.join("");
  }

  // 6. Controlled split mode (respects MAX_SPLIT_PARTS, preserves captured separators)
  let splitParts: SplitPartItem[] | undefined;
  let splitTruncated: boolean | undefined;

  if (input.mode === "split") {
    splitParts = [];
    splitTruncated = false;

    const splitFlags = flagsState.g ? normalizedFlags : `${normalizedFlags}g`;
    const splitRegex = new RegExp(input.pattern, splitFlags);
    splitRegex.lastIndex = 0;

    let lastEnd = 0;
    const pushPart = (text: string, isCapturedSeparator: boolean): boolean => {
      if (splitParts!.length >= maxSplitParts) {
        splitTruncated = true;
        if (!warnings.includes("SPLIT_PARTS_TRUNCATED")) {
          warnings.push("SPLIT_PARTS_TRUNCATED");
        }
        return false;
      }
      splitParts!.push({
        index: splitParts!.length,
        text,
        length: text.length,
        isEmpty: text.length === 0,
        isCapturedSeparator,
      });
      return true;
    };

    if (input.testText.length === 0) {
      const m = splitRegex.exec("");
      if (m === null) {
        pushPart("", false);
      }
    } else {
      let stopped = false;
      while (true) {
        const m = splitRegex.exec(input.testText);
        if (m === null) break;

        // Avoid emitting spurious zero-width split at the very start/end or same position
        if (m[0].length === 0 && m.index === lastEnd) {
          if (splitRegex.lastIndex >= input.testText.length) {
            break;
          }
          splitRegex.lastIndex = advanceZeroWidthIndex(
            input.testText,
            splitRegex.lastIndex,
            unicodeMode,
          );
          continue;
        }

        if (!pushPart(input.testText.slice(lastEnd, m.index), false)) {
          stopped = true;
          break;
        }

        // Preserve capturing groups per ECMAScript String.prototype.split
        for (let g = 1; g < m.length; g++) {
          if (m[g] !== undefined) {
            if (!pushPart(m[g], true)) {
              stopped = true;
              break;
            }
          }
        }
        if (stopped) break;

        lastEnd = m.index + m[0].length;

        if (m[0].length === 0) {
          if (splitRegex.lastIndex >= input.testText.length) {
            break;
          }
          splitRegex.lastIndex = advanceZeroWidthIndex(
            input.testText,
            splitRegex.lastIndex,
            unicodeMode,
          );
        }
      }

      if (!stopped) {
        pushPart(input.testText.slice(lastEnd), false);
      }
    }
  }

  const slices = buildHighlightSlices(input.testText, matches);

  return {
    ok: true,
    output: {
      isEmptyPattern: false,
      mode: input.mode,
      normalizedFlags,
      matches,
      slices,
      truncated,
      zeroWidthCount,
      groupNames,
      maxGroupIndex,
      replacedText,
      replacementCount: input.mode === "replace" ? replacementCount : undefined,
      splitParts,
      splitTruncated,
      elapsedMs: elapsed(),
      warnings,
    },
  };
}

/**
 * Extract full matches or a specific capture group (`"full"`, `"1"`, `"name:foo"`)
 * as plain newline-delimited text or a formatted JSON array.
 */
export function extractMatchesText(
  matches: RegexMatchItem[],
  selector: string,
  format: "lines" | "json",
): string {
  const values: Array<string | null> = matches.map((m) => {
    if (selector === "full") {
      return m.text;
    }
    if (selector.startsWith("name:")) {
      const name = selector.slice(5);
      return Object.prototype.hasOwnProperty.call(m.namedGroups, name)
        ? m.namedGroups[name]
        : null;
    }
    const idx = Number(selector);
    if (Number.isInteger(idx) && idx >= 1) {
      const found = m.groups.find((g) => g.groupIndex === idx);
      return found ? found.value : null;
    }
    return m.text;
  });

  if (format === "json") {
    return JSON.stringify(values, null, 2);
  }
  return values.map((v) => v ?? "").join("\n");
}
