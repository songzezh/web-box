/**
 * @file Pure TypeScript whitespace & empty-line cleaning engine for T-22 (FEAT-T-22).
 *
 * Design guarantees:
 * - 100% deterministic, zero external dependencies, zero storage or network access.
 * - Strictly enforces A-013 UTF-8 byte & line count caps and unpaired UTF-16 surrogate
 *   rejection before core processing without ever echoing raw user input in errors.
 * - Handles leading UTF-8 BOM (U+FEFF) and mixed CRLF (\r\n), LF (\n), CR (\r) line breaks.
 * - Executes a fixed, testable A-016 deterministic pipeline:
 *   1) Pre-validation (capabilities, options whitelist, surrogates, byte & line caps)
 *   2) BOM stripping & physical line splitting
 *   3) Unicode special whitespace normalization (optional)
 *   4) Tab <-> spaces conversion (optional)
 *   5) Line-edge trimming & inline whitespace collapsing (optional)
 *   6) Empty line removal/collapse & document edge trimming (optional)
 *   7) Line-ending assembly & exact UTF-8/code-point statistics
 */
import {
  DEFAULT_WHITESPACE_CLEAN_OPTIONS,
  EMPTY_LINE_MODES,
  LINE_ENDING_MODES,
  LINE_TRIM_MODES,
  MAX_WHITESPACE_INPUT_BYTES,
  MAX_WHITESPACE_LINE_COUNT,
  TAB_HANDLING_MODES,
  TAB_SIZES,
  type EmptyLineMode,
  type LineEndingMode,
  type LineTrimMode,
  type TabHandlingMode,
  type TabSize,
  type WhitespaceCleanError,
  type WhitespaceCleanLimits,
  type WhitespaceCleanOptions,
  type WhitespaceCleanOutcome,
  type WhitespaceToolCapabilities,
} from "./types.ts";

let sharedTextEncoder: TextEncoder | null = null;

function getTextEncoder(): TextEncoder | null {
  if (typeof TextEncoder !== "function") {
    return null;
  }
  if (!sharedTextEncoder) {
    sharedTextEncoder = new TextEncoder();
  }
  return sharedTextEncoder;
}

export function checkWhitespaceToolCapabilities(env?: {
  TextEncoder?: unknown;
}): WhitespaceToolCapabilities {
  const targetEncoder =
    env && "TextEncoder" in env
      ? env.TextEncoder
      : typeof TextEncoder === "function"
        ? TextEncoder
        : undefined;
  return {
    textEncoder: typeof targetEncoder === "function",
  };
}

export function areWhitespaceToolCapabilitiesAvailable(
  caps: WhitespaceToolCapabilities = checkWhitespaceToolCapabilities(),
): boolean {
  return caps.textEncoder;
}

/**
 * Measure exact UTF-8 byte length of a string without BOM or Unicode normalization.
 */
export function measureUtf8Bytes(text: string): number {
  if (text.length === 0) return 0;
  const encoder = getTextEncoder();
  if (encoder) {
    return encoder.encode(text).byteLength;
  }
  let bytes = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 0x80) {
      bytes += 1;
    } else if (code < 0x800) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        i += 1;
      } else {
        bytes += 3;
      }
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

/**
 * Scan UTF-16 code units for unpaired surrogates.
 * Returns 1-based UTF-16 index of the first unpaired surrogate, or null if valid.
 */
export function findUnpairedSurrogatePosition(text: string): number | null {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      if (i + 1 >= text.length) {
        return i + 1;
      }
      const next = text.charCodeAt(i + 1);
      if (next < 0xdc00 || next > 0xdfff) {
        return i + 1;
      }
      i += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return i + 1;
    }
  }
  return null;
}

/**
 * Count Unicode code points (treating surrogate pairs such as Emoji as 1).
 */
export function countCodePoints(text: string): number {
  let count = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        i += 1;
      }
    }
    count += 1;
  }
  return count;
}

const VALID_EMPTY_LINE_MODES = new Set<string>(EMPTY_LINE_MODES);
const VALID_LINE_TRIM_MODES = new Set<string>(LINE_TRIM_MODES);
const VALID_TAB_HANDLING_MODES = new Set<string>(TAB_HANDLING_MODES);
const VALID_TAB_SIZES = new Set<number>(TAB_SIZES);
const VALID_LINE_ENDING_MODES = new Set<string>(LINE_ENDING_MODES);

const ALLOWED_OPTION_KEYS = new Set<string>([
  "emptyLineMode",
  "treatWhitespaceOnlyAsEmpty",
  "lineTrimMode",
  "collapseInlineSpaces",
  "normalizeUnicodeSpaces",
  "tabHandling",
  "tabSize",
  "trimDocumentEdges",
  "outputLineEnding",
]);

function isValidEmptyLineMode(value: unknown): value is EmptyLineMode {
  return typeof value === "string" && VALID_EMPTY_LINE_MODES.has(value);
}

function isValidLineTrimMode(value: unknown): value is LineTrimMode {
  return typeof value === "string" && VALID_LINE_TRIM_MODES.has(value);
}

function isValidTabHandlingMode(value: unknown): value is TabHandlingMode {
  return typeof value === "string" && VALID_TAB_HANDLING_MODES.has(value);
}

function isValidTabSize(value: unknown): value is TabSize {
  return typeof value === "number" && VALID_TAB_SIZES.has(value);
}

function isValidLineEndingMode(value: unknown): value is LineEndingMode {
  return typeof value === "string" && VALID_LINE_ENDING_MODES.has(value);
}

function resolveLimit(
  value: number | undefined,
  fallback: number,
): number | null {
  if (value === undefined) return fallback;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return null;
  }
  return Math.floor(value);
}

function normalizeOptions(
  raw?: Partial<WhitespaceCleanOptions>,
): WhitespaceCleanOptions | null {
  if (raw !== undefined) {
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
      return null;
    }
    for (const key of Object.keys(raw)) {
      if (!ALLOWED_OPTION_KEYS.has(key)) {
        return null;
      }
    }
  }

  const merged: WhitespaceCleanOptions = {
    ...DEFAULT_WHITESPACE_CLEAN_OPTIONS,
    ...raw,
  };

  if (
    !isValidEmptyLineMode(merged.emptyLineMode) ||
    !isValidLineTrimMode(merged.lineTrimMode) ||
    !isValidTabHandlingMode(merged.tabHandling) ||
    !isValidTabSize(merged.tabSize) ||
    !isValidLineEndingMode(merged.outputLineEnding) ||
    typeof merged.treatWhitespaceOnlyAsEmpty !== "boolean" ||
    typeof merged.collapseInlineSpaces !== "boolean" ||
    typeof merged.normalizeUnicodeSpaces !== "boolean" ||
    typeof merged.trimDocumentEdges !== "boolean"
  ) {
    return null;
  }

  return merged;
}

export type DetectedLineEnding = "\n" | "\r\n" | "\r";

/**
 * Split text into physical lines handling mixed CRLF, LF, and CR.
 * Leading UTF-8 BOM (U+FEFF) is stripped before splitting.
 * Trailing newline is recorded without adding an extra empty line at the end.
 */
export function splitPhysicalLines(rawText: string): {
  lines: string[];
  hadBom: boolean;
  hadTrailingNewline: boolean;
  detectedLineEnding: DetectedLineEnding;
} {
  let text = rawText;
  let hadBom = false;
  if (text.startsWith("\uFEFF")) {
    hadBom = true;
    text = text.slice(1);
  }

  if (text.length === 0) {
    return {
      lines: [],
      hadBom,
      hadTrailingNewline: false,
      detectedLineEnding: "\n",
    };
  }

  const firstEolMatch = /\r\n|\r|\n/.exec(text);
  const detectedLineEnding: DetectedLineEnding =
    firstEolMatch?.[0] === "\r\n"
      ? "\r\n"
      : firstEolMatch?.[0] === "\r"
        ? "\r"
        : "\n";

  let hadTrailingNewline = false;
  if (text.endsWith("\r\n")) {
    hadTrailingNewline = true;
    text = text.slice(0, -2);
  } else if (text.endsWith("\n") || text.endsWith("\r")) {
    hadTrailingNewline = true;
    text = text.slice(0, -1);
  }

  if (text.length === 0) {
    // Input was a single newline ("\n", "\r\n", or "\r") -> 1 empty physical line
    return {
      lines: [""],
      hadBom,
      hadTrailingNewline,
      detectedLineEnding,
    };
  }

  return {
    lines: text.split(/\r\n|\r|\n/),
    hadBom,
    hadTrailingNewline,
    detectedLineEnding,
  };
}

/**
 * Quick, non-throwing input metrics for the editor footer (lines, code points, UTF-8 bytes).
 */
export function computeInputPreviewMetrics(text: string): {
  lines: number;
  chars: number;
  bytes: number;
} {
  if (text.length === 0) {
    return { lines: 0, chars: 0, bytes: 0 };
  }
  const { lines } = splitPhysicalLines(text);
  return {
    lines: lines.length,
    chars: countCodePoints(text),
    bytes: measureUtf8Bytes(text),
  };
}

/**
 * Unicode horizontal space separators (full-width \u3000, NBSP \u00A0, Ogham/En/Em/Thin/Hair/Narrow/Math spaces).
 */
const UNICODE_HORIZONTAL_SPACE_RE =
  /[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g;

/**
 * Zero-width invisible space characters stripped when normalizeUnicodeSpaces is enabled.
 */
const ZERO_WIDTH_SPACE_RE = /[\u200B\uFEFF]/g;

function normalizeLineUnicodeSpaces(line: string): string {
  return line
    .replace(UNICODE_HORIZONTAL_SPACE_RE, " ")
    .replace(ZERO_WIDTH_SPACE_RE, "");
}

function applyTabHandling(
  line: string,
  mode: TabHandlingMode,
  tabSize: TabSize,
): string {
  if (mode === "keep") return line;
  if (mode === "tab-to-spaces") {
    if (!line.includes("\t")) return line;
    return line.replace(/\t/g, " ".repeat(tabSize));
  }
  // spaces-to-tab: convert leading indentation spaces only
  return line.replace(/^( +)/, (match) => {
    const tabCount = Math.floor(match.length / tabSize);
    const remainder = match.length % tabSize;
    return "\t".repeat(tabCount) + " ".repeat(remainder);
  });
}

function applyLineTrim(line: string, mode: LineTrimMode): string {
  if (mode === "none") return line;
  if (mode === "trim-start") return line.replace(/^[ \t]+/, "");
  if (mode === "trim-end") return line.replace(/[ \t]+$/, "");
  // trim-both
  return line.replace(/^[ \t]+|[ \t]+$/g, "");
}

function applyInlineCollapse(line: string): string {
  return line.replace(/[ \t]+/g, " ");
}

function isLineEmpty(
  line: string,
  treatWhitespaceOnlyAsEmpty: boolean,
): boolean {
  if (line.length === 0) return true;
  if (!treatWhitespaceOnlyAsEmpty) return false;
  return /^[ \t]+$/.test(line);
}

function resolveLineEndingSeparator(
  mode: LineEndingMode,
  detected: DetectedLineEnding,
): string {
  if (mode === "lf") return "\n";
  if (mode === "crlf") return "\r\n";
  return detected;
}

/**
 * Clean empty lines and normalize whitespace purely in browser memory using a
 * deterministic, testable pipeline.
 */
export function cleanWhitespace(
  rawInput: unknown,
  rawOptions?: Partial<WhitespaceCleanOptions>,
  limits?: WhitespaceCleanLimits,
  caps: WhitespaceToolCapabilities = checkWhitespaceToolCapabilities(),
): WhitespaceCleanOutcome {
  // 1. Pre-validation (A-013 & capability check)
  if (!areWhitespaceToolCapabilitiesAvailable(caps)) {
    return { ok: false, error: { code: "CAPABILITY_UNAVAILABLE" } };
  }

  if (typeof rawInput !== "string") {
    return { ok: false, error: { code: "INVALID_OPTIONS" } };
  }

  const options = normalizeOptions(rawOptions);
  if (!options) {
    return { ok: false, error: { code: "INVALID_OPTIONS" } };
  }

  const maxBytes = resolveLimit(limits?.maxBytes, MAX_WHITESPACE_INPUT_BYTES);
  const maxLines = resolveLimit(limits?.maxLines, MAX_WHITESPACE_LINE_COUNT);
  if (maxBytes === null || maxLines === null) {
    return { ok: false, error: { code: "INVALID_OPTIONS" } };
  }

  const badSurrogatePos = findUnpairedSurrogatePosition(rawInput);
  if (badSurrogatePos !== null) {
    const error: WhitespaceCleanError = {
      code: "INVALID_RAW_SURROGATE",
      position: badSurrogatePos,
    };
    return { ok: false, error };
  }

  const inputByteSize = measureUtf8Bytes(rawInput);
  if (inputByteSize > maxBytes) {
    return {
      ok: false,
      error: {
        code: "INPUT_TOO_LARGE",
        maxBytes,
        actualBytes: inputByteSize,
      },
    };
  }

  // 2. BOM & physical line splitting
  const {
    lines: rawLines,
    hadBom,
    hadTrailingNewline,
    detectedLineEnding,
  } = splitPhysicalLines(rawInput);

  if (rawLines.length > maxLines) {
    return {
      ok: false,
      error: {
        code: "TOO_MANY_LINES",
        maxLines,
        actualLines: rawLines.length,
      },
    };
  }

  if (rawLines.length === 0) {
    return {
      ok: true,
      output: "",
      lines: [],
      stats: {
        inputLineCount: 0,
        outputLineCount: 0,
        removedEmptyLineCount: 0,
        modifiedLineCount: 0,
        removedCharCount: 0,
        inputByteSize,
        outputByteSize: 0,
        hadBom,
        hadTrailingNewline,
      },
    };
  }

  // 3–5. Per-line deterministic transformations
  const transformed: Array<{ raw: string; text: string }> = new Array(
    rawLines.length,
  );
  for (let i = 0; i < rawLines.length; i += 1) {
    const rawLine = rawLines[i];
    let current = rawLine;

    // 3. Unicode special whitespace normalization
    if (options.normalizeUnicodeSpaces) {
      current = normalizeLineUnicodeSpaces(current);
    }

    // 4. Tab / spaces conversion
    if (options.tabHandling !== "keep") {
      current = applyTabHandling(current, options.tabHandling, options.tabSize);
    }

    // 5. Line trim & inline space collapse
    if (options.lineTrimMode !== "none") {
      current = applyLineTrim(current, options.lineTrimMode);
    }
    if (options.collapseInlineSpaces) {
      current = applyInlineCollapse(current);
    }

    transformed[i] = { raw: rawLine, text: current };
  }

  // 6. Empty line removal / collapse
  let kept: Array<{ raw: string; text: string }> = [];
  let removedEmptyLineCount = 0;

  if (options.emptyLineMode === "keep") {
    kept = transformed;
  } else if (options.emptyLineMode === "remove-all") {
    for (let i = 0; i < transformed.length; i += 1) {
      const item = transformed[i];
      if (isLineEmpty(item.text, options.treatWhitespaceOnlyAsEmpty)) {
        removedEmptyLineCount += 1;
      } else {
        kept.push(item);
      }
    }
  } else {
    // collapse: merge consecutive empty lines into a single empty line
    let previousWasEmpty = false;
    for (let i = 0; i < transformed.length; i += 1) {
      const item = transformed[i];
      const empty = isLineEmpty(item.text, options.treatWhitespaceOnlyAsEmpty);
      if (empty) {
        if (!previousWasEmpty) {
          kept.push({
            raw: item.raw,
            text: options.treatWhitespaceOnlyAsEmpty ? "" : item.text,
          });
          previousWasEmpty = true;
        } else {
          removedEmptyLineCount += 1;
        }
      } else {
        kept.push(item);
        previousWasEmpty = false;
      }
    }
  }

  // Optional document edge empty-line trimming
  if (options.trimDocumentEdges && kept.length > 0) {
    let start = 0;
    while (
      start < kept.length &&
      isLineEmpty(kept[start].text, options.treatWhitespaceOnlyAsEmpty)
    ) {
      start += 1;
    }
    let end = kept.length;
    while (
      end > start &&
      isLineEmpty(kept[end - 1].text, options.treatWhitespaceOnlyAsEmpty)
    ) {
      end -= 1;
    }
    const trimmedEdges = start + (kept.length - end);
    if (trimmedEdges > 0) {
      removedEmptyLineCount += trimmedEdges;
      kept = kept.slice(start, end);
    }
  }

  // 7. Assemble output & calculate statistics
  let modifiedLineCount = 0;
  const outputLines: string[] = new Array(kept.length);
  for (let i = 0; i < kept.length; i += 1) {
    outputLines[i] = kept[i].text;
    if (kept[i].text !== kept[i].raw) {
      modifiedLineCount += 1;
    }
  }

  let output = "";
  if (outputLines.length > 0) {
    const separator = resolveLineEndingSeparator(
      options.outputLineEnding,
      detectedLineEnding,
    );
    output = outputLines.join(separator);
    if (hadTrailingNewline && !options.trimDocumentEdges) {
      output += separator;
    }
  }

  const inputCharCount = countCodePoints(rawInput);
  const outputCharCount = countCodePoints(output);
  const removedCharCount = Math.max(0, inputCharCount - outputCharCount);
  const outputByteSize = measureUtf8Bytes(output);

  return {
    ok: true,
    output,
    lines: outputLines,
    stats: {
      inputLineCount: rawLines.length,
      outputLineCount: outputLines.length,
      removedEmptyLineCount,
      modifiedLineCount,
      removedCharCount,
      inputByteSize,
      outputByteSize,
      hadBom,
      hadTrailingNewline,
    },
  };
}
