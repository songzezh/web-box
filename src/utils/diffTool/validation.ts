/**
 * @file Input validation, A-013 boundary protection, and capability checks for T-13 Text Diff.
 *
 * Security invariants:
 * - Never echoes raw user text in any error object.
 * - Rejects unpaired UTF-16 surrogates, oversized payloads, and excessive line counts
 *   before the diff algorithm runs.
 */
import {
  DEFAULT_DIFF_OPTIONS,
  DIFF_TOOL_LIMITS,
  type DiffOptions,
  type DiffToolCapabilities,
  type DiffToolError,
  type DiffValidationConfig,
  type InputMetrics,
} from "./types.ts";

export function checkDiffToolCapabilities(
  env: { TextEncoder?: unknown } = globalThis,
): DiffToolCapabilities {
  return {
    textEncoder: typeof env.TextEncoder === "function",
  };
}

export function areDiffToolCapabilitiesAvailable(
  caps: DiffToolCapabilities,
): boolean {
  return caps.textEncoder;
}

/**
 * Split text into physical lines, normalizing CRLF, LF, and CR.
 * An empty string produces 0 lines; a single trailing newline does not add an extra line.
 */
export function splitPhysicalLines(input: string): string[] {
  if (input.length === 0) return [];
  const lines: string[] = [];
  let lineStart = 0;

  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (code === 0x0d) {
      lines.push(input.slice(lineStart, i));
      if (i + 1 < input.length && input.charCodeAt(i + 1) === 0x0a) {
        i += 1;
      }
      lineStart = i + 1;
    } else if (code === 0x0a) {
      lines.push(input.slice(lineStart, i));
      lineStart = i + 1;
    }
  }

  if (lineStart < input.length) {
    lines.push(input.slice(lineStart));
  }

  return lines;
}

/**
 * Count physical lines without allocating an intermediate array.
 */
export function countPhysicalLines(input: string): number {
  if (input.length === 0) return 0;
  let count = 0;
  let lineStart = 0;

  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (code === 0x0d) {
      count += 1;
      if (i + 1 < input.length && input.charCodeAt(i + 1) === 0x0a) {
        i += 1;
      }
      lineStart = i + 1;
    } else if (code === 0x0a) {
      count += 1;
      lineStart = i + 1;
    }
  }

  if (lineStart < input.length) {
    count += 1;
  }

  return count;
}

/**
 * Compute lightweight line count and UTF-8 byte length for a single input pane.
 */
export function measureInputMetrics(input: string): InputMetrics {
  if (input.length === 0) {
    return { lines: 0, utf8Bytes: 0 };
  }
  const utf8Bytes =
    typeof TextEncoder === "function"
      ? new TextEncoder().encode(input).byteLength
      : input.length;
  return {
    lines: countPhysicalLines(input),
    utf8Bytes,
  };
}

/**
 * Scan for unpaired UTF-16 high/low surrogates.
 * Returns the 1-based UTF-16 code unit position of the first invalid surrogate, or -1 if valid.
 */
export function findUnpairedSurrogate(input: string): number {
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = i + 1 < input.length ? input.charCodeAt(i + 1) : 0;
      if (next >= 0xdc00 && next <= 0xdfff) {
        i += 1;
      } else {
        return i + 1;
      }
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return i + 1;
    }
  }
  return -1;
}

export function normalizeDiffOptions(
  rawOptions?: Partial<DiffOptions>,
): { ok: true; options: DiffOptions } | { ok: false; error: DiffToolError } {
  if (rawOptions === undefined) {
    return { ok: true, options: { ...DEFAULT_DIFF_OPTIONS } };
  }
  if (typeof rawOptions !== "object" || rawOptions === null) {
    return { ok: false, error: { code: "INVALID_OPTIONS" } };
  }

  const allowedKeys = new Set([
    "ignoreWhitespace",
    "ignoreCase",
    "ignoreEmptyLines",
  ]);
  for (const key of Object.keys(rawOptions)) {
    if (!allowedKeys.has(key)) {
      return { ok: false, error: { code: "INVALID_OPTIONS" } };
    }
  }

  const ignoreWhitespace =
    rawOptions.ignoreWhitespace ?? DEFAULT_DIFF_OPTIONS.ignoreWhitespace;
  const ignoreCase = rawOptions.ignoreCase ?? DEFAULT_DIFF_OPTIONS.ignoreCase;
  const ignoreEmptyLines =
    rawOptions.ignoreEmptyLines ?? DEFAULT_DIFF_OPTIONS.ignoreEmptyLines;

  if (
    typeof ignoreWhitespace !== "boolean" ||
    typeof ignoreCase !== "boolean" ||
    typeof ignoreEmptyLines !== "boolean"
  ) {
    return { ok: false, error: { code: "INVALID_OPTIONS" } };
  }

  return {
    ok: true,
    options: { ignoreWhitespace, ignoreCase, ignoreEmptyLines },
  };
}

export interface ValidatedDiffPayload {
  leftLines: string[];
  rightLines: string[];
  leftUtf8Bytes: number;
  rightUtf8Bytes: number;
  options: DiffOptions;
}

export function validateDiffInputs(
  left: unknown,
  right: unknown,
  rawOptions?: Partial<DiffOptions>,
  config: DiffValidationConfig = {},
  caps: DiffToolCapabilities = checkDiffToolCapabilities(),
):
  | { ok: true; payload: ValidatedDiffPayload }
  | { ok: false; error: DiffToolError } {
  if (!areDiffToolCapabilitiesAvailable(caps)) {
    return { ok: false, error: { code: "CAPABILITY_UNAVAILABLE" } };
  }

  if (typeof left !== "string" || typeof right !== "string") {
    return { ok: false, error: { code: "INVALID_OPTIONS" } };
  }

  const normalized = normalizeDiffOptions(rawOptions);
  if (!normalized.ok) {
    return normalized;
  }

  if (left.length === 0 && right.length === 0) {
    return {
      ok: false,
      error: { code: "EMPTY_BOTH_INPUTS", side: "both" },
    };
  }

  const maxInputBytes = config.maxInputBytes ?? DIFF_TOOL_LIMITS.maxInputBytes;
  const maxTotalBytes = config.maxTotalBytes ?? DIFF_TOOL_LIMITS.maxTotalBytes;
  const maxLines = config.maxLines ?? DIFF_TOOL_LIMITS.maxLines;

  // Fast UTF-16 length guard before UTF-8 encoding
  if (left.length > maxInputBytes) {
    return {
      ok: false,
      error: {
        code: "INPUT_TOO_LARGE",
        side: "left",
        actualBytes: left.length,
        maxBytes: maxInputBytes,
      },
    };
  }
  if (right.length > maxInputBytes) {
    return {
      ok: false,
      error: {
        code: "INPUT_TOO_LARGE",
        side: "right",
        actualBytes: right.length,
        maxBytes: maxInputBytes,
      },
    };
  }

  const encoder = new TextEncoder();
  const leftUtf8Bytes = encoder.encode(left).byteLength;
  if (leftUtf8Bytes > maxInputBytes) {
    return {
      ok: false,
      error: {
        code: "INPUT_TOO_LARGE",
        side: "left",
        actualBytes: leftUtf8Bytes,
        maxBytes: maxInputBytes,
      },
    };
  }

  const rightUtf8Bytes = encoder.encode(right).byteLength;
  if (rightUtf8Bytes > maxInputBytes) {
    return {
      ok: false,
      error: {
        code: "INPUT_TOO_LARGE",
        side: "right",
        actualBytes: rightUtf8Bytes,
        maxBytes: maxInputBytes,
      },
    };
  }

  if (leftUtf8Bytes + rightUtf8Bytes > maxTotalBytes) {
    return {
      ok: false,
      error: {
        code: "INPUT_TOO_LARGE",
        side: "both",
        actualBytes: leftUtf8Bytes + rightUtf8Bytes,
        maxBytes: maxTotalBytes,
      },
    };
  }

  const leftBadSurrogate = findUnpairedSurrogate(left);
  if (leftBadSurrogate !== -1) {
    return {
      ok: false,
      error: {
        code: "INVALID_RAW_SURROGATE",
        side: "left",
        position: leftBadSurrogate,
      },
    };
  }

  const rightBadSurrogate = findUnpairedSurrogate(right);
  if (rightBadSurrogate !== -1) {
    return {
      ok: false,
      error: {
        code: "INVALID_RAW_SURROGATE",
        side: "right",
        position: rightBadSurrogate,
      },
    };
  }

  const leftLines = splitPhysicalLines(left);
  if (leftLines.length > maxLines) {
    return {
      ok: false,
      error: {
        code: "TOO_MANY_LINES",
        side: "left",
        actualLines: leftLines.length,
        maxLines,
      },
    };
  }

  const rightLines = splitPhysicalLines(right);
  if (rightLines.length > maxLines) {
    return {
      ok: false,
      error: {
        code: "TOO_MANY_LINES",
        side: "right",
        actualLines: rightLines.length,
        maxLines,
      },
    };
  }

  return {
    ok: true,
    payload: {
      leftLines,
      rightLines,
      leftUtf8Bytes,
      rightUtf8Bytes,
      options: normalized.options,
    },
  };
}
