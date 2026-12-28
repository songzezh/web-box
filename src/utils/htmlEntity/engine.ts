/**
 * @file Pure TypeScript, zero-DOM HTML Entity Encode & Single-Pass Decode engine
 * for T-35 (FEAT-T-35).
 *
 * Security & correctness guarantees:
 * - Zero DOM API usage (no innerHTML, DOMParser, document.createElement, etc.).
 * - Zero eval / new Function, zero network calls, zero console logging, zero persistence.
 * - Full Unicode code-point iteration (non-BMP characters like 🚀 / 𠮷 encode as
 *   single complete code-point entities, never split UTF-16 surrogates).
 * - Strict single-pass left-to-right decoding (&amp;lt; -> &lt;, never double-unescaped).
 * - Case-sensitive WHATWG HTML5 named entity lookup (2,125 semicolon-terminated entries).
 * - Exact 1-based Unicode code-point line/column diagnostics (reusing T-02 position.ts).
 */
import {
  isHighSurrogate,
  isLowSurrogate,
  precheckJsonInput,
} from "../jsonTool/position.ts";
import { areHtmlEntityCapabilitiesAvailable } from "./capabilities.ts";
import { ENCODE_NAMED_MAP, NAMED_ENTITIES } from "./namedEntities.ts";
import {
  DEFAULT_HTML_ENTITY_OPTIONS,
  HTML_ENTITY_LIMITS,
  type HtmlEntityCapabilities,
  type HtmlEntityDecodeOptions,
  type HtmlEntityEncodeOptions,
  type HtmlEntityInputMetrics,
  type HtmlEntityOutcome,
  type HtmlEntityWarning,
} from "./types.ts";

const HAS_OWN = Object.prototype.hasOwnProperty;
const MAX_NAMED_ENTITY_LEN = 40;
const MAX_NUMERIC_SCAN_LEN = 64;

function nowMs(): number {
  if (
    typeof performance !== "undefined" &&
    typeof performance.now === "function"
  ) {
    return performance.now();
  }
  return Date.now();
}

function isAsciiLetter(cu: number): boolean {
  return (cu >= 0x41 && cu <= 0x5a) || (cu >= 0x61 && cu <= 0x7a);
}

function isAsciiDigit(cu: number): boolean {
  return cu >= 0x30 && cu <= 0x39;
}

function isAsciiAlnum(cu: number): boolean {
  return isAsciiLetter(cu) || isAsciiDigit(cu);
}

function isAsciiHex(cu: number): boolean {
  return (
    isAsciiDigit(cu) || (cu >= 0x41 && cu <= 0x46) || (cu >= 0x61 && cu <= 0x66)
  );
}

function isSpecialHtmlCodePoint(cp: number): boolean {
  return (
    cp === 0x26 || cp === 0x3c || cp === 0x3e || cp === 0x22 || cp === 0x27
  );
}

function formatNumericEntity(
  cp: number,
  kind: "decimal" | "hex",
  hexCase: "upper" | "lower",
): string {
  if (kind === "decimal") {
    return `&#${cp};`;
  }
  const rawHex = cp.toString(16);
  const hex = hexCase === "lower" ? rawHex : rawHex.toUpperCase();
  return `&#x${hex};`;
}

function parseNumericDigits(
  source: string,
  start: number,
  end: number,
  radix: 10 | 16,
): number {
  let pos = start;
  while (pos < end && source.charCodeAt(pos) === 0x30) {
    pos += 1;
  }
  if (pos === end) {
    return 0;
  }
  const significantLen = end - pos;
  // Max valid Unicode code point is 0x10FFFF (6 hex digits / 7 decimal digits: 1,114,111)
  if (radix === 16 && significantLen > 6) {
    return 0x110000;
  }
  if (radix === 10 && significantLen > 7) {
    return 0x110000;
  }
  return Number.parseInt(source.slice(pos, end), radix);
}

/**
 * Inspect whether `source` starting at `startIndex` (which must point to `&`)
 * begins with a valid, semicolon-terminated HTML entity (named or numeric).
 * Returns the exclusive end index (past `;`) if valid, or -1 otherwise.
 */
function matchValidExistingEntityEnd(
  source: string,
  startIndex: number,
): number {
  const len = source.length;
  if (startIndex + 2 >= len || source.charCodeAt(startIndex) !== 0x26) {
    return -1;
  }

  const next = source.charCodeAt(startIndex + 1);
  if (next === 0x23) {
    // Numeric entity: &#digits; or &#xhex; / &#Xhex;
    const scanLimit = Math.min(len, startIndex + MAX_NUMERIC_SCAN_LEN);
    let semi = -1;
    for (let j = startIndex + 2; j < scanLimit; j += 1) {
      const ch = source.charCodeAt(j);
      if (ch === 0x3b) {
        semi = j;
        break;
      }
      if (ch === 0x26 || ch <= 0x20) {
        return -1;
      }
    }
    if (semi === -1 || semi === startIndex + 2) {
      return -1;
    }

    const first = source.charCodeAt(startIndex + 2);
    let cp: number;
    if (first === 0x78 || first === 0x58) {
      const hexStart = startIndex + 3;
      if (hexStart >= semi) return -1;
      for (let j = hexStart; j < semi; j += 1) {
        if (!isAsciiHex(source.charCodeAt(j))) return -1;
      }
      cp = parseNumericDigits(source, hexStart, semi, 16);
    } else {
      for (let j = startIndex + 2; j < semi; j += 1) {
        if (!isAsciiDigit(source.charCodeAt(j))) return -1;
      }
      cp = parseNumericDigits(source, startIndex + 2, semi, 10);
    }

    if (cp <= 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) {
      return -1;
    }
    return semi + 1;
  }

  if (isAsciiLetter(next)) {
    const scanLimit = Math.min(len, startIndex + 1 + MAX_NAMED_ENTITY_LEN);
    let j = startIndex + 2;
    while (j < scanLimit && isAsciiAlnum(source.charCodeAt(j))) {
      j += 1;
    }
    if (j < len && source.charCodeAt(j) === 0x3b) {
      const name = source.slice(startIndex + 1, j);
      if (HAS_OWN.call(NAMED_ENTITIES, name)) {
        return j + 1;
      }
    }
  }

  return -1;
}

/**
 * Compute lightweight UTF-16 char, Unicode code-point, UTF-8 byte, and line metrics
 * in a single O(n) pass.
 */
export function computeHtmlEntityMetrics(
  source: string,
): HtmlEntityInputMetrics {
  const len = source.length;
  if (len === 0) {
    return { chars: 0, codePoints: 0, bytes: 0, lines: 0 };
  }

  let codePoints = 0;
  let bytes = 0;
  let lines = 1;

  for (let i = 0; i < len; ) {
    const cu = source.charCodeAt(i);
    if (
      isHighSurrogate(cu) &&
      i + 1 < len &&
      isLowSurrogate(source.charCodeAt(i + 1))
    ) {
      bytes += 4;
      codePoints += 1;
      i += 2;
      continue;
    }

    if (cu <= 0x7f) {
      bytes += 1;
    } else if (cu <= 0x7ff) {
      bytes += 2;
    } else {
      bytes += 3;
    }
    codePoints += 1;

    if (cu === 0x0d) {
      if (i + 1 < len && source.charCodeAt(i + 1) === 0x0a) {
        bytes += 1;
        codePoints += 1;
        i += 2;
      } else {
        i += 1;
      }
      lines += 1;
    } else if (cu === 0x0a) {
      i += 1;
      lines += 1;
    } else {
      i += 1;
    }
  }

  return { chars: len, codePoints, bytes, lines };
}

function measureOutputStats(output: string): {
  bytes: number;
  codePoints: number;
} {
  let bytes = 0;
  let codePoints = 0;
  const len = output.length;

  for (let i = 0; i < len; ) {
    const cu = output.charCodeAt(i);
    if (
      isHighSurrogate(cu) &&
      i + 1 < len &&
      isLowSurrogate(output.charCodeAt(i + 1))
    ) {
      bytes += 4;
      codePoints += 1;
      i += 2;
    } else {
      if (cu <= 0x7f) bytes += 1;
      else if (cu <= 0x7ff) bytes += 2;
      else bytes += 3;
      codePoints += 1;
      i += 1;
    }
  }

  return { bytes, codePoints };
}

function containsControlChars(text: string): boolean {
  const len = text.length;
  for (let i = 0; i < len; i += 1) {
    const cu = text.charCodeAt(i);
    if (cu <= 0x1f || (cu >= 0x7f && cu <= 0x9f)) {
      return true;
    }
  }
  return false;
}

/**
 * Pure TypeScript HTML Entity Encoder.
 */
export function encodeHtmlEntities(
  source: string,
  options?: HtmlEntityEncodeOptions,
  runtimeOverrides?: {
    maxInputBytes?: number;
    capabilities?: Partial<HtmlEntityCapabilities>;
  },
): HtmlEntityOutcome {
  const startedAt = nowMs();

  if (!areHtmlEntityCapabilitiesAvailable(runtimeOverrides?.capabilities)) {
    return {
      ok: false,
      direction: "encode",
      bomIgnored: false,
      error: { code: "CAPABILITY_UNAVAILABLE" },
    };
  }

  const maxInputBytes =
    runtimeOverrides?.maxInputBytes ?? HTML_ENTITY_LIMITS.maxInputBytes;
  const precheck = precheckJsonInput(source, maxInputBytes);
  if (!precheck.ok) {
    const code =
      precheck.error.code === "EMPTY_INPUT"
        ? "EMPTY_INPUT"
        : precheck.error.code === "INPUT_TOO_LARGE"
          ? "INPUT_TOO_LARGE"
          : "INVALID_RAW_SURROGATE";
    return {
      ok: false,
      direction: "encode",
      bomIgnored: precheck.bomIgnored,
      error: {
        code,
        position: precheck.error.position,
        maxBytes: precheck.error.maxBytes,
        actualBytes: precheck.error.actualBytes,
      },
    };
  }

  const scope = options?.scope ?? DEFAULT_HTML_ENTITY_OPTIONS.scope;
  const format = options?.format ?? DEFAULT_HTML_ENTITY_OPTIONS.format;
  const namedFallback =
    options?.namedFallback ?? DEFAULT_HTML_ENTITY_OPTIONS.namedFallback;
  const aposStyle = options?.aposStyle ?? DEFAULT_HTML_ENTITY_OPTIONS.aposStyle;
  const hexCase = options?.hexCase ?? DEFAULT_HTML_ENTITY_OPTIONS.hexCase;
  const skipExistingEntities =
    options?.skipExistingEntities ??
    DEFAULT_HTML_ENTITY_OPTIONS.skipExistingEntities;
  const preserveNewlines =
    options?.preserveNewlines ?? DEFAULT_HTML_ENTITY_OPTIONS.preserveNewlines;

  try {
    const warnings: HtmlEntityWarning[] = [];
    if (precheck.bomIgnored) {
      warnings.push({ code: "BOM_IGNORED" });
    }

    const startOffset = precheck.bomIgnored ? 1 : 0;
    const len = source.length;
    const chunks: string[] = [];
    let sliceStart = startOffset;
    let convertedCount = 0;
    let skippedExistingCount = 0;

    for (let i = startOffset; i < len; ) {
      const cu = source.charCodeAt(i);

      if (skipExistingEntities && cu === 0x26) {
        const entityEnd = matchValidExistingEntityEnd(source, i);
        if (entityEnd !== -1) {
          skippedExistingCount += 1;
          i = entityEnd;
          continue;
        }
      }

      const cp = source.codePointAt(i)!;
      const step = cp > 0xffff ? 2 : 1;

      let shouldEncode = false;
      if (scope === "special") {
        shouldEncode = isSpecialHtmlCodePoint(cp);
      } else if (scope === "non-ascii") {
        shouldEncode = isSpecialHtmlCodePoint(cp) || cp > 0x7f;
      } else {
        // scope === "all"
        shouldEncode = !(preserveNewlines && (cp === 0x0d || cp === 0x0a));
      }

      if (shouldEncode) {
        if (i > sliceStart) {
          chunks.push(source.slice(sliceStart, i));
        }

        let encoded: string;
        if (format === "decimal") {
          encoded = formatNumericEntity(cp, "decimal", hexCase);
        } else if (format === "hex") {
          encoded = formatNumericEntity(cp, "hex", hexCase);
        } else {
          // format === "named"
          if (cp === 0x27) {
            encoded = aposStyle === "named" ? "&apos;" : "&#39;";
          } else {
            const named = ENCODE_NAMED_MAP.get(cp);
            if (named !== undefined) {
              encoded = `&${named};`;
            } else {
              encoded = formatNumericEntity(cp, namedFallback, hexCase);
            }
          }
        }

        chunks.push(encoded);
        convertedCount += 1;
        i += step;
        sliceStart = i;
      } else {
        i += step;
      }
    }

    if (sliceStart < len) {
      chunks.push(source.slice(sliceStart));
    }

    const output = chunks.length === 0 ? "" : chunks.join("");
    const inputMetrics = computeHtmlEntityMetrics(source);
    const outStats = measureOutputStats(output);

    return {
      ok: true,
      direction: "encode",
      output,
      warnings,
      bomIgnored: precheck.bomIgnored,
      stats: {
        inputBytes: precheck.utf8Bytes,
        outputBytes: outStats.bytes,
        inputChars: inputMetrics.chars,
        inputCodePoints: inputMetrics.codePoints,
        outputCodePoints: outStats.codePoints,
        inputLines: inputMetrics.lines,
        convertedCount,
        skippedExistingCount,
        unknownNamedCount: 0,
        durationMs: Math.max(0, nowMs() - startedAt),
      },
    };
  } catch {
    return {
      ok: false,
      direction: "encode",
      bomIgnored: precheck.bomIgnored,
      error: { code: "RUNTIME_ERROR" },
    };
  }
}

/**
 * Pure TypeScript, Zero-DOM, Single-Pass HTML Entity Decoder.
 */
export function decodeHtmlEntities(
  source: string,
  options?: HtmlEntityDecodeOptions,
  runtimeOverrides?: {
    maxInputBytes?: number;
    capabilities?: Partial<HtmlEntityCapabilities>;
  },
): HtmlEntityOutcome {
  const startedAt = nowMs();

  if (!areHtmlEntityCapabilitiesAvailable(runtimeOverrides?.capabilities)) {
    return {
      ok: false,
      direction: "decode",
      bomIgnored: false,
      error: { code: "CAPABILITY_UNAVAILABLE" },
    };
  }

  const maxInputBytes =
    runtimeOverrides?.maxInputBytes ?? HTML_ENTITY_LIMITS.maxInputBytes;
  const precheck = precheckJsonInput(source, maxInputBytes);
  if (!precheck.ok) {
    const code =
      precheck.error.code === "EMPTY_INPUT"
        ? "EMPTY_INPUT"
        : precheck.error.code === "INPUT_TOO_LARGE"
          ? "INPUT_TOO_LARGE"
          : "INVALID_RAW_SURROGATE";
    return {
      ok: false,
      direction: "decode",
      bomIgnored: precheck.bomIgnored,
      error: {
        code,
        position: precheck.error.position,
        maxBytes: precheck.error.maxBytes,
        actualBytes: precheck.error.actualBytes,
      },
    };
  }

  const unknownNamedEntity =
    options?.unknownNamedEntity ??
    DEFAULT_HTML_ENTITY_OPTIONS.unknownNamedEntity;

  try {
    const warnings: HtmlEntityWarning[] = [];
    if (precheck.bomIgnored) {
      warnings.push({ code: "BOM_IGNORED" });
    }

    const startOffset = precheck.bomIgnored ? 1 : 0;
    const len = source.length;
    const chunks: string[] = [];
    let sliceStart = startOffset;
    let line = 1;
    let column = precheck.bomIgnored ? 2 : 1;
    let convertedCount = 0;
    let unknownNamedCount = 0;
    let recordedUnknownWarnings = 0;

    for (let i = startOffset; i < len; ) {
      const cu = source.charCodeAt(i);

      if (cu === 0x26) {
        // '&' at (line, column)
        const ampLine = line;
        const ampCol = column;

        if (i + 1 < len && source.charCodeAt(i + 1) === 0x23) {
          // Potential numeric character reference: &#...;
          const scanLimit = Math.min(len, i + MAX_NUMERIC_SCAN_LEN);
          let semi = -1;
          for (let j = i + 2; j < scanLimit; j += 1) {
            const ch = source.charCodeAt(j);
            if (ch === 0x3b) {
              semi = j;
              break;
            }
            if (ch === 0x26 || ch <= 0x20) {
              break;
            }
          }

          if (semi !== -1) {
            const bodyStart = i + 2;
            if (bodyStart === semi) {
              return {
                ok: false,
                direction: "decode",
                bomIgnored: precheck.bomIgnored,
                error: {
                  code: "EMPTY_NUMERIC_ENTITY",
                  position: { line: ampLine, column: ampCol },
                },
              };
            }

            const first = source.charCodeAt(bodyStart);
            let cp: number;

            if (first === 0x78 || first === 0x58) {
              const hexStart = bodyStart + 1;
              if (hexStart === semi) {
                return {
                  ok: false,
                  direction: "decode",
                  bomIgnored: precheck.bomIgnored,
                  error: {
                    code: "EMPTY_NUMERIC_ENTITY",
                    position: { line: ampLine, column: ampCol },
                  },
                };
              }
              for (let j = hexStart; j < semi; j += 1) {
                if (!isAsciiHex(source.charCodeAt(j))) {
                  return {
                    ok: false,
                    direction: "decode",
                    bomIgnored: precheck.bomIgnored,
                    error: {
                      code: "INVALID_NUMERIC_ENTITY",
                      position: { line: ampLine, column: ampCol },
                    },
                  };
                }
              }
              cp = parseNumericDigits(source, hexStart, semi, 16);
            } else {
              for (let j = bodyStart; j < semi; j += 1) {
                if (!isAsciiDigit(source.charCodeAt(j))) {
                  return {
                    ok: false,
                    direction: "decode",
                    bomIgnored: precheck.bomIgnored,
                    error: {
                      code: "INVALID_NUMERIC_ENTITY",
                      position: { line: ampLine, column: ampCol },
                    },
                  };
                }
              }
              cp = parseNumericDigits(source, bodyStart, semi, 10);
            }

            if (cp === 0) {
              return {
                ok: false,
                direction: "decode",
                bomIgnored: precheck.bomIgnored,
                error: {
                  code: "NULL_CHAR_ENTITY",
                  position: { line: ampLine, column: ampCol },
                },
              };
            }
            if (cp >= 0xd800 && cp <= 0xdfff) {
              return {
                ok: false,
                direction: "decode",
                bomIgnored: precheck.bomIgnored,
                error: {
                  code: "SURROGATE_CHAR_ENTITY",
                  position: { line: ampLine, column: ampCol },
                },
              };
            }
            if (cp > 0x10ffff) {
              return {
                ok: false,
                direction: "decode",
                bomIgnored: precheck.bomIgnored,
                error: {
                  code: "CODEPOINT_OUT_OF_RANGE",
                  position: { line: ampLine, column: ampCol },
                },
              };
            }

            if (i > sliceStart) {
              chunks.push(source.slice(sliceStart, i));
            }
            chunks.push(String.fromCodePoint(cp));
            convertedCount += 1;
            const consumed = semi + 1 - i;
            i = semi + 1;
            sliceStart = i;
            column += consumed;
            continue;
          }
        } else if (i + 1 < len && isAsciiLetter(source.charCodeAt(i + 1))) {
          // Potential named character reference: &Name;
          const scanLimit = Math.min(len, i + 1 + MAX_NAMED_ENTITY_LEN);
          let j = i + 2;
          while (j < scanLimit && isAsciiAlnum(source.charCodeAt(j))) {
            j += 1;
          }

          if (j < len && source.charCodeAt(j) === 0x3b) {
            const name = source.slice(i + 1, j);
            if (HAS_OWN.call(NAMED_ENTITIES, name)) {
              if (i > sliceStart) {
                chunks.push(source.slice(sliceStart, i));
              }
              chunks.push(NAMED_ENTITIES[name]);
              convertedCount += 1;
              const consumed = j + 1 - i;
              i = j + 1;
              sliceStart = i;
              column += consumed;
              continue;
            }

            // Unknown semicolon-terminated named entity
            if (unknownNamedEntity === "strict") {
              return {
                ok: false,
                direction: "decode",
                bomIgnored: precheck.bomIgnored,
                error: {
                  code: "UNKNOWN_NAMED_ENTITY",
                  position: { line: ampLine, column: ampCol },
                },
              };
            }

            unknownNamedCount += 1;
            if (
              recordedUnknownWarnings <
              HTML_ENTITY_LIMITS.maxRecordedUnknownWarnings
            ) {
              warnings.push({
                code: "UNKNOWN_NAMED_ENTITY_PRESERVED",
                position: { line: ampLine, column: ampCol },
              });
              recordedUnknownWarnings += 1;
            }
            const consumed = j + 1 - i;
            i = j + 1;
            column += consumed;
            continue;
          }
        }

        // Bare '&' or unterminated reference: preserve literally
        i += 1;
        column += 1;
        continue;
      }

      // Advance non-'&' character with exact 1-based Unicode code-point position tracking
      if (cu === 0x0d) {
        if (i + 1 < len && source.charCodeAt(i + 1) === 0x0a) {
          i += 2;
        } else {
          i += 1;
        }
        line += 1;
        column = 1;
      } else if (cu === 0x0a) {
        i += 1;
        line += 1;
        column = 1;
      } else if (
        isHighSurrogate(cu) &&
        i + 1 < len &&
        isLowSurrogate(source.charCodeAt(i + 1))
      ) {
        i += 2;
        column += 1;
      } else {
        i += 1;
        column += 1;
      }
    }

    if (sliceStart < len) {
      chunks.push(source.slice(sliceStart));
    }

    const output = chunks.length === 0 ? "" : chunks.join("");
    if (containsControlChars(output)) {
      warnings.push({ code: "CONTROL_CHARS_PRESENT" });
    }

    const inputMetrics = computeHtmlEntityMetrics(source);
    const outStats = measureOutputStats(output);

    return {
      ok: true,
      direction: "decode",
      output,
      warnings,
      bomIgnored: precheck.bomIgnored,
      stats: {
        inputBytes: precheck.utf8Bytes,
        outputBytes: outStats.bytes,
        inputChars: inputMetrics.chars,
        inputCodePoints: inputMetrics.codePoints,
        outputCodePoints: outStats.codePoints,
        inputLines: inputMetrics.lines,
        convertedCount,
        skippedExistingCount: 0,
        unknownNamedCount,
        durationMs: Math.max(0, nowMs() - startedAt),
      },
    };
  } catch {
    return {
      ok: false,
      direction: "decode",
      bomIgnored: precheck.bomIgnored,
      error: { code: "RUNTIME_ERROR" },
    };
  }
}
