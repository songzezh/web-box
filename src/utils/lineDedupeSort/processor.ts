/**
 * @file Pure TypeScript text line deduplication & sorting engine for T-21 (FEAT-T-21).
 *
 * Design guarantees:
 * - 100% deterministic, zero external dependencies, zero browser storage or network access.
 * - Handles mixed CRLF (\r\n), LF (\n), CR (\r), trailing newline preservation, and leading
 *   UTF-8 BOM (U+FEFF) stripping so the first line compares cleanly.
 * - Enforces A-013 UTF-8 byte & line count caps plus unpaired UTF-16 surrogate rejection
 *   without ever echoing raw user input in errors.
 * - Uses Intl.Collator for stable lexical & natural sorting, Unicode code-point counting for
 *   length sorting, and strict finite-number parsing (non-numeric lines placed stably at bottom).
 */
import {
  DEDUPE_MODES,
  DEFAULT_LINE_PROCESS_OPTIONS,
  LINE_ENDING_MODES,
  MAX_LINE_COUNT,
  MAX_LINE_INPUT_BYTES,
  SORT_MODES,
  type DedupeMode,
  type LineEndingMode,
  type LineProcessError,
  type LineProcessLimits,
  type LineProcessOptions,
  type LineProcessOutcome,
  type LineToolCapabilities,
  type SortMode,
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

export function checkLineToolCapabilities(env?: {
  TextEncoder?: unknown;
  Intl?: { Collator?: unknown };
}): LineToolCapabilities {
  const targetEncoder =
    env && "TextEncoder" in env
      ? env.TextEncoder
      : typeof TextEncoder === "function"
        ? TextEncoder
        : undefined;
  const targetIntl = env && "Intl" in env ? env.Intl : globalThis.Intl;

  return {
    textEncoder: typeof targetEncoder === "function",
    collator: typeof targetIntl?.Collator === "function",
  };
}

export function areLineToolCapabilitiesAvailable(
  caps: LineToolCapabilities = checkLineToolCapabilities(),
): boolean {
  return caps.textEncoder && caps.collator;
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

const VALID_DEDUPE_MODES = new Set<string>(DEDUPE_MODES);
const VALID_SORT_MODES = new Set<string>(SORT_MODES);
const VALID_LINE_ENDING_MODES = new Set<string>(LINE_ENDING_MODES);

function isValidDedupeMode(value: unknown): value is DedupeMode {
  return typeof value === "string" && VALID_DEDUPE_MODES.has(value);
}

function isValidSortMode(value: unknown): value is SortMode {
  return typeof value === "string" && VALID_SORT_MODES.has(value);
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
  raw?: Partial<LineProcessOptions>,
): LineProcessOptions | null {
  if (raw !== undefined && (typeof raw !== "object" || raw === null)) {
    return null;
  }
  const merged: LineProcessOptions = {
    ...DEFAULT_LINE_PROCESS_OPTIONS,
    ...raw,
  };
  if (
    !isValidDedupeMode(merged.dedupeMode) ||
    !isValidSortMode(merged.sortMode) ||
    !isValidLineEndingMode(merged.outputLineEnding) ||
    typeof merged.caseSensitive !== "boolean" ||
    typeof merged.trimWhitespace !== "boolean" ||
    typeof merged.removeEmptyLines !== "boolean" ||
    (merged.trimOutput !== undefined &&
      typeof merged.trimOutput !== "boolean") ||
    (merged.removeWhitespaceOnlyLines !== undefined &&
      typeof merged.removeWhitespaceOnlyLines !== "boolean")
  ) {
    return null;
  }
  return merged;
}

/**
 * Split text into physical lines handling mixed CRLF, LF, and CR.
 * Leading UTF-8 BOM (U+FEFF) is stripped before splitting.
 * Trailing newline is recorded without adding an extra empty line at the end.
 */
export function splitPhysicalLines(rawText: string): {
  lines: string[];
  hadBom: boolean;
  hadTrailingNewline: boolean;
} {
  let text = rawText;
  let hadBom = false;
  if (text.startsWith("\uFEFF")) {
    hadBom = true;
    text = text.slice(1);
  }

  if (text.length === 0) {
    return { lines: [], hadBom, hadTrailingNewline: false };
  }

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
    return { lines: [""], hadBom, hadTrailingNewline };
  }

  return {
    lines: text.split(/\r\n|\r|\n/),
    hadBom,
    hadTrailingNewline,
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

const STRICT_NUMBER_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

function parseStrictFiniteNumber(line: string): number | null {
  const trimmed = line.trim();
  if (trimmed.length === 0 || !STRICT_NUMBER_RE.test(trimmed)) {
    return null;
  }
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

interface LineEntry {
  text: string;
  key: string;
  originalIndex: number;
}

function buildCompareKey(
  line: string,
  trimWhitespace: boolean,
  caseSensitive: boolean,
): string {
  const base = trimWhitespace ? line.trim() : line;
  return caseSensitive ? base : base.toLowerCase();
}

function applyDedupe(
  entries: LineEntry[],
  mode: DedupeMode,
  counts: Map<string, number>,
): LineEntry[] {
  if (mode === "none") {
    return entries.slice();
  }

  if (mode === "keep-first") {
    const seen = new Set<string>();
    const result: LineEntry[] = [];
    for (const entry of entries) {
      if (!seen.has(entry.key)) {
        seen.add(entry.key);
        result.push(entry);
      }
    }
    return result;
  }

  if (mode === "keep-last") {
    const lastIndexByKey = new Map<string, number>();
    for (let i = 0; i < entries.length; i += 1) {
      lastIndexByKey.set(entries[i].key, i);
    }
    const result: LineEntry[] = [];
    for (let i = 0; i < entries.length; i += 1) {
      if (lastIndexByKey.get(entries[i].key) === i) {
        result.push(entries[i]);
      }
    }
    return result;
  }

  if (mode === "only-duplicates") {
    const seen = new Set<string>();
    const result: LineEntry[] = [];
    for (const entry of entries) {
      if ((counts.get(entry.key) ?? 0) >= 2 && !seen.has(entry.key)) {
        seen.add(entry.key);
        result.push(entry);
      }
    }
    return result;
  }

  // "only-unique": keep only lines that appeared exactly once
  return entries.filter((entry) => (counts.get(entry.key) ?? 0) === 1);
}

function applySort(
  entries: LineEntry[],
  sortMode: SortMode,
  caseSensitive: boolean,
  trimWhitespace: boolean,
): LineEntry[] {
  if (sortMode === "none" || entries.length <= 1) {
    return entries;
  }

  if (sortMode === "reverse") {
    return entries.slice().reverse();
  }

  if (
    sortMode === "lex-asc" ||
    sortMode === "lex-desc" ||
    sortMode === "natural-asc" ||
    sortMode === "natural-desc"
  ) {
    const isNatural = sortMode === "natural-asc" || sortMode === "natural-desc";
    const direction =
      sortMode === "lex-desc" || sortMode === "natural-desc" ? -1 : 1;
    const collator = new Intl.Collator("en", {
      usage: "sort",
      numeric: isNatural,
      sensitivity: caseSensitive ? "variant" : "accent",
      caseFirst: "upper",
    });

    const keyed = entries.map((entry) => ({
      entry,
      sortKey: trimWhitespace ? entry.text.trim() : entry.text,
    }));

    keyed.sort((a, b) => {
      const cmp = collator.compare(a.sortKey, b.sortKey);
      if (cmp !== 0) return cmp * direction;
      return a.entry.originalIndex - b.entry.originalIndex;
    });
    return keyed.map((item) => item.entry);
  }

  if (sortMode === "length-asc" || sortMode === "length-desc") {
    const direction = sortMode === "length-desc" ? -1 : 1;
    const keyed = entries.map((entry) => ({
      entry,
      length: countCodePoints(entry.text),
    }));

    keyed.sort((a, b) => {
      if (a.length !== b.length) {
        return (a.length - b.length) * direction;
      }
      return a.entry.originalIndex - b.entry.originalIndex;
    });
    return keyed.map((item) => item.entry);
  }

  // numeric-asc / numeric-desc: valid finite numbers sorted; non-numeric lines always placed stably at bottom
  const direction = sortMode === "numeric-desc" ? -1 : 1;
  const keyed = entries.map((entry) => ({
    entry,
    num: parseStrictFiniteNumber(entry.text),
  }));

  keyed.sort((a, b) => {
    const aNum = a.num;
    const bNum = b.num;
    if (aNum === null && bNum === null) {
      return a.entry.originalIndex - b.entry.originalIndex;
    }
    if (aNum === null) return 1;
    if (bNum === null) return -1;
    if (aNum !== bNum) {
      return (aNum - bNum) * direction;
    }
    return a.entry.originalIndex - b.entry.originalIndex;
  });
  return keyed.map((item) => item.entry);
}

function joinOutputLines(
  lines: string[],
  mode: LineEndingMode,
  hadTrailingNewline: boolean,
): string {
  if (lines.length === 0) return "";
  if (mode === "crlf") {
    return lines.join("\r\n");
  }
  const joined = lines.join("\n");
  if (mode === "preserve-lf" && hadTrailingNewline) {
    return `${joined}\n`;
  }
  return joined;
}

/**
 * Process multi-line text with deterministic deduplication, empty-line filtering,
 * whitespace trimming, and sorting.
 */
export function processTextLines(
  rawInput: unknown,
  rawOptions?: Partial<LineProcessOptions>,
  limits?: LineProcessLimits,
  caps: LineToolCapabilities = checkLineToolCapabilities(),
): LineProcessOutcome {
  if (!areLineToolCapabilitiesAvailable(caps)) {
    return { ok: false, error: { code: "CAPABILITY_UNAVAILABLE" } };
  }

  if (typeof rawInput !== "string") {
    return { ok: false, error: { code: "INVALID_OPTIONS" } };
  }

  const options = normalizeOptions(rawOptions);
  if (!options) {
    return { ok: false, error: { code: "INVALID_OPTIONS" } };
  }

  const maxBytes = resolveLimit(limits?.maxBytes, MAX_LINE_INPUT_BYTES);
  const maxLines = resolveLimit(limits?.maxLines, MAX_LINE_COUNT);
  if (maxBytes === null || maxLines === null) {
    return { ok: false, error: { code: "INVALID_OPTIONS" } };
  }

  const badSurrogatePos = findUnpairedSurrogatePosition(rawInput);
  if (badSurrogatePos !== null) {
    const error: LineProcessError = {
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

  const {
    lines: rawLines,
    hadBom,
    hadTrailingNewline,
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
        removedDuplicateCount: 0,
        removedEmptyCount: 0,
        uniqueCount: 0,
        inputByteSize,
        outputByteSize: 0,
        hadBom,
        hadTrailingNewline,
      },
    };
  }

  const shouldTrimOutput =
    options.trimWhitespace && options.trimOutput !== false;
  const shouldRemoveWhitespaceOnly =
    options.removeWhitespaceOnlyLines !== false;

  const entries: LineEntry[] = [];
  let removedEmptyCount = 0;

  for (let i = 0; i < rawLines.length; i += 1) {
    const rawLine = rawLines[i];
    const lineText = shouldTrimOutput ? rawLine.trim() : rawLine;

    if (options.removeEmptyLines) {
      const isEmpty = shouldRemoveWhitespaceOnly
        ? lineText.trim().length === 0
        : lineText.length === 0;
      if (isEmpty) {
        removedEmptyCount += 1;
        continue;
      }
    }

    const key = buildCompareKey(
      lineText,
      options.trimWhitespace,
      options.caseSensitive,
    );
    entries.push({
      text: lineText,
      key,
      originalIndex: i,
    });
  }

  const counts = new Map<string, number>();
  for (const entry of entries) {
    counts.set(entry.key, (counts.get(entry.key) ?? 0) + 1);
  }

  const deduped = applyDedupe(entries, options.dedupeMode, counts);
  const removedDuplicateCount = entries.length - deduped.length;

  const sorted = applySort(
    deduped,
    options.sortMode,
    options.caseSensitive,
    options.trimWhitespace,
  );

  const outputLines = sorted.map((entry) => entry.text);
  const output = joinOutputLines(
    outputLines,
    options.outputLineEnding,
    hadTrailingNewline,
  );
  const outputByteSize = measureUtf8Bytes(output);

  return {
    ok: true,
    output,
    lines: outputLines,
    stats: {
      inputLineCount: rawLines.length,
      outputLineCount: outputLines.length,
      removedDuplicateCount,
      removedEmptyCount,
      uniqueCount: counts.size,
      inputByteSize,
      outputByteSize,
      hadBom,
      hadTrailingNewline,
    },
  };
}
