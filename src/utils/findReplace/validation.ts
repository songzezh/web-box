/**
 * @file Input validation, capability checks, UTF-8 byte measurement, and unpaired surrogate
 * detection for T-25 Text Find & Replace (FEAT-T-25).
 *
 * All errors strictly omit raw user input to prevent sensitive data leakage.
 */
import {
  DEFAULT_FIND_REPLACE_OPTIONS,
  FIND_REPLACE_LIMITS,
  type FindReplaceCapabilities,
  type FindReplaceError,
  type FindReplaceErrorField,
  type FindReplaceLimits,
  type FindReplaceOptions,
  type InputPreviewMetrics,
  type ReplaceScope,
} from "./types.ts";

const VALID_REPLACE_SCOPES = new Set<ReplaceScope>(["all", "first"]);

const ALLOWED_OPTION_KEYS = new Set<string>([
  "useRegex",
  "caseSensitive",
  "wholeWord",
  "multiline",
  "dotAll",
  "interpretEscapes",
  "replaceScope",
]);

let sharedEncoder: TextEncoder | null = null;

function getTextEncoder(): TextEncoder | null {
  if (typeof TextEncoder !== "function") {
    return null;
  }
  if (!sharedEncoder) {
    sharedEncoder = new TextEncoder();
  }
  return sharedEncoder;
}

export function checkFindReplaceCapabilities(
  env: { TextEncoder?: unknown } = globalThis,
): FindReplaceCapabilities {
  return {
    textEncoder: typeof env.TextEncoder === "function",
  };
}

export function areFindReplaceCapabilitiesAvailable(
  caps: FindReplaceCapabilities,
): boolean {
  return caps.textEncoder;
}

/**
 * Measure exact UTF-8 byte length of a string without BOM or Unicode normalization.
 */
export function getUtf8ByteLength(text: string): number {
  if (text.length === 0) return 0;
  const encoder = getTextEncoder();
  if (encoder) {
    return encoder.encode(text).byteLength;
  }
  // Fallback UTF-8 byte calculation if TextEncoder is unavailable
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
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
        continue;
      }
      bytes += 3;
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

/**
 * Detect unpaired UTF-16 surrogate code units.
 * Returns 1-based UTF-16 position of the first invalid unit, or -1 if valid.
 */
export function findUnpairedSurrogatePosition(text: string): number {
  const len = text.length;
  for (let i = 0; i < len; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      if (i + 1 < len) {
        const next = text.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) {
          i += 1;
          continue;
        }
      }
      return i + 1;
    }
    if (code >= 0xdc00 && code <= 0xdfff) {
      return i + 1;
    }
  }
  return -1;
}

/**
 * Count physical lines following SRS-02 rules:
 * - Empty text = 0 lines
 * - CRLF, LF, and CR are each a single line break
 * - A trailing line break does not create an extra empty line
 */
export function countPhysicalLines(text: string): number {
  if (text.length === 0) return 0;
  let lines = 1;
  const len = text.length;
  for (let i = 0; i < len; i++) {
    const ch = text.charCodeAt(i);
    if (ch === 13) {
      // \r or \r\n
      if (i + 1 < len && text.charCodeAt(i + 1) === 10) {
        i += 1;
      }
      if (i + 1 < len) {
        lines += 1;
      }
    } else if (ch === 10) {
      // \n
      if (i + 1 < len) {
        lines += 1;
      }
    }
  }
  return lines;
}

/**
 * Compute lightweight preview metrics (lines, Unicode code-point count, UTF-8 bytes).
 */
export function computeInputPreviewMetrics(text: string): InputPreviewMetrics {
  if (text.length === 0) {
    return { lines: 0, chars: 0, bytes: 0 };
  }
  let chars = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        i += 1;
      }
    }
    chars += 1;
  }
  return {
    lines: countPhysicalLines(text),
    chars,
    bytes: getUtf8ByteLength(text),
  };
}

/**
 * Normalize and strictly validate FindReplaceOptions (rejects unknown keys and wrong types).
 */
export function normalizeAndValidateOptions(
  rawOptions?: Partial<FindReplaceOptions>,
):
  | { ok: true; options: Required<FindReplaceOptions> }
  | { ok: false; error: FindReplaceError } {
  if (rawOptions === undefined) {
    return { ok: true, options: { ...DEFAULT_FIND_REPLACE_OPTIONS } };
  }
  if (
    typeof rawOptions !== "object" ||
    rawOptions === null ||
    Array.isArray(rawOptions)
  ) {
    return { ok: false, error: { code: "INVALID_OPTIONS", field: "options" } };
  }

  for (const key of Object.keys(rawOptions)) {
    if (!ALLOWED_OPTION_KEYS.has(key)) {
      return {
        ok: false,
        error: { code: "INVALID_OPTIONS", field: "options" },
      };
    }
  }

  const merged: Required<FindReplaceOptions> = {
    useRegex: rawOptions.useRegex ?? DEFAULT_FIND_REPLACE_OPTIONS.useRegex,
    caseSensitive:
      rawOptions.caseSensitive ?? DEFAULT_FIND_REPLACE_OPTIONS.caseSensitive,
    wholeWord: rawOptions.wholeWord ?? DEFAULT_FIND_REPLACE_OPTIONS.wholeWord,
    multiline: rawOptions.multiline ?? DEFAULT_FIND_REPLACE_OPTIONS.multiline,
    dotAll: rawOptions.dotAll ?? DEFAULT_FIND_REPLACE_OPTIONS.dotAll,
    interpretEscapes:
      rawOptions.interpretEscapes ??
      DEFAULT_FIND_REPLACE_OPTIONS.interpretEscapes,
    replaceScope:
      rawOptions.replaceScope ?? DEFAULT_FIND_REPLACE_OPTIONS.replaceScope,
  };

  if (
    typeof merged.useRegex !== "boolean" ||
    typeof merged.caseSensitive !== "boolean" ||
    typeof merged.wholeWord !== "boolean" ||
    typeof merged.multiline !== "boolean" ||
    typeof merged.dotAll !== "boolean" ||
    typeof merged.interpretEscapes !== "boolean" ||
    !VALID_REPLACE_SCOPES.has(merged.replaceScope)
  ) {
    return { ok: false, error: { code: "INVALID_OPTIONS", field: "options" } };
  }

  return { ok: true, options: merged };
}

/**
 * Validate a single string field against A-013 byte limit and unpaired UTF-16 surrogates.
 */
export function validateTextField(
  value: unknown,
  field: FindReplaceErrorField,
  limits: FindReplaceLimits = FIND_REPLACE_LIMITS,
): { ok: true; byteLength: number } | { ok: false; error: FindReplaceError } {
  if (typeof value !== "string") {
    return { ok: false, error: { code: "INVALID_OPTIONS", field } };
  }
  const byteLength = getUtf8ByteLength(value);
  if (byteLength > limits.maxInputBytes) {
    return {
      ok: false,
      error: {
        code: "INPUT_TOO_LARGE",
        field,
        maxBytes: limits.maxInputBytes,
        actualBytes: byteLength,
      },
    };
  }
  const badPos = findUnpairedSurrogatePosition(value);
  if (badPos !== -1) {
    return {
      ok: false,
      error: {
        code: "INVALID_RAW_SURROGATE",
        field,
        position: badPos,
      },
    };
  }
  return { ok: true, byteLength };
}
