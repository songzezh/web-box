/**
 * @file Pure-function Unicode Escape / Unescape engine for T-34 (FEAT-T-34).
 *
 * Key guarantees:
 * - Zero external dependencies, zero network calls, zero browser persistence, zero console.log.
 * - Preserves original Unicode code point sequences without NFC/NFD normalization.
 * - Rejects empty input, A-013 oversized input (> 5 MiB UTF-8), and unpaired UTF-16 surrogates
 *   before producing any output (no pseudo-success results, no raw input echoed in errors).
 * - Multi-format A-016 whitelist:
 *   - `js-u4`:     \uXXXX (BMP 4-digit hex; non-BMP split into UTF-16 surrogate pair \uD83D\uDE00)
 *   - `es6-brace`: \u{XXXX} / \u{XXXXX} (BMP 4-digit zero-padded; non-BMP full code point)
 *   - `python-u8`: \uXXXX for BMP; \UXXXXXXXX (8-digit zero-padded) for non-BMP
 *   - `codepoint`: U+XXXX / U+XXXXX standard Unicode code point notation
 * - Backslash boundary rule (aligned with SRS-04):
 *   Single-pass left-to-right scan. Non-Unicode backslash sequences (e.g. `\n`, `\t`, `\\`)
 *   are preserved as literal text; for consecutive backslashes before `u`/`U` (e.g. `\\u0041`),
 *   preceding backslashes remain literal and the last `\u0041` is unescaped (`\\u0041` -> `\A`).
 */
import {
  type UnicodeDirection,
  type UnicodeError,
  type UnicodeEscapeFormat,
  type UnicodeEscapeOptions,
  type UnicodeEscapeOutcome,
  type UnicodeEscapeScope,
  type UnicodeHexCase,
  type UnicodeToolCapabilities,
  type UnicodeWarningCode,
} from "./types.ts";
import {
  areUnicodeToolCapabilitiesAvailable,
  checkUnicodeToolCapabilities,
  countCodePoints,
  findFirstUnpairedSurrogate,
  hasControlCharacters,
  measureUtf8Bytes,
  resolveUnicodeOptions,
} from "./validation.ts";

function fail(
  direction: UnicodeDirection,
  error: UnicodeError,
): UnicodeEscapeOutcome {
  return { ok: false, direction, error };
}

function isHexCharCode(cu: number): boolean {
  return (
    (cu >= 0x30 && cu <= 0x39) || // 0-9
    (cu >= 0x41 && cu <= 0x46) || // A-F
    (cu >= 0x61 && cu <= 0x66) // a-f
  );
}

function isAsciiAlphaCode(cu: number): boolean {
  return (cu >= 0x41 && cu <= 0x5a) || (cu >= 0x61 && cu <= 0x7a);
}

function formatHex(
  value: number,
  minWidth: number,
  hexCase: UnicodeHexCase,
): string {
  const raw = value.toString(16).padStart(minWidth, "0");
  return hexCase === "upper" ? raw.toUpperCase() : raw.toLowerCase();
}

function shouldEscapeCodePoint(cp: number, scope: UnicodeEscapeScope): boolean {
  if (scope === "all") return true;
  if (scope === "non-ascii-and-control") {
    return cp > 0x7f || cp < 0x20 || cp === 0x7f;
  }
  return cp > 0x7f;
}

function escapeSingleCodePoint(
  cp: number,
  format: UnicodeEscapeFormat,
  hexCase: UnicodeHexCase,
): string {
  if (format === "js-u4") {
    if (cp <= 0xffff) {
      return `\\u${formatHex(cp, 4, hexCase)}`;
    }
    const offset = cp - 0x10000;
    const high = 0xd800 + (offset >> 10);
    const low = 0xdc00 + (offset & 0x3ff);
    return `\\u${formatHex(high, 4, hexCase)}\\u${formatHex(low, 4, hexCase)}`;
  }

  if (format === "es6-brace") {
    return `\\u{${formatHex(cp, 4, hexCase)}}`;
  }

  if (format === "python-u8") {
    if (cp <= 0xffff) {
      return `\\u${formatHex(cp, 4, hexCase)}`;
    }
    return `\\U${formatHex(cp, 8, hexCase)}`;
  }

  // codepoint: U+XXXX (4 digits for BMP, 5-6 digits for non-BMP)
  return `U+${formatHex(cp, 4, hexCase)}`;
}

/**
 * Parse exactly 4 hex digits starting at `startIndex`.
 * Returns numeric value (0x0000..0xFFFF) or error code.
 */
function parseFixedHex(
  input: string,
  startIndex: number,
  length: number,
):
  | { ok: true; value: number }
  | {
      ok: false;
      code: "INCOMPLETE_ESCAPE_SEQUENCE" | "INVALID_ESCAPE_SEQUENCE";
    } {
  if (startIndex + length > input.length) {
    return { ok: false, code: "INCOMPLETE_ESCAPE_SEQUENCE" };
  }
  let value = 0;
  for (let offset = 0; offset < length; offset += 1) {
    const cu = input.charCodeAt(startIndex + offset);
    if (!isHexCharCode(cu)) {
      return { ok: false, code: "INVALID_ESCAPE_SEQUENCE" };
    }
    const digit =
      cu <= 0x39 ? cu - 0x30 : cu <= 0x46 ? cu - 0x41 + 10 : cu - 0x61 + 10;
    value = value * 16 + digit;
  }
  return { ok: true, value };
}

/**
 * Determine whether `input` consists exclusively of `U+...` tokens separated by ASCII spaces/tabs.
 * When true, inter-token spaces act as separators (matching `codepoint` + `scope: "all"` output
 * and standard `U+4E2D U+1F600` notation) rather than literal spaces.
 */
function isPureCodepointTokenList(input: string): boolean {
  let i = 0;
  let tokenCount = 0;
  const len = input.length;

  while (
    i < len &&
    (input.charCodeAt(i) === 0x20 || input.charCodeAt(i) === 0x09)
  ) {
    i += 1;
  }
  if (i >= len) return false;

  while (i < len) {
    if (
      input.charCodeAt(i) !== 0x55 ||
      i + 1 >= len ||
      input.charCodeAt(i + 1) !== 0x2b
    ) {
      return false;
    }
    i += 2;
    let hexCount = 0;
    while (i < len && isHexCharCode(input.charCodeAt(i))) {
      i += 1;
      hexCount += 1;
    }
    if (hexCount === 0) {
      return false;
    }
    tokenCount += 1;

    // Next must be space/tab, another immediately adjacent U+, or end of string
    if (i < len) {
      const next = input.charCodeAt(i);
      if (next === 0x20 || next === 0x09) {
        while (
          i < len &&
          (input.charCodeAt(i) === 0x20 || input.charCodeAt(i) === 0x09)
        ) {
          i += 1;
        }
      } else if (
        !(next === 0x55 && i + 1 < len && input.charCodeAt(i + 1) === 0x2b)
      ) {
        return false;
      }
    }
  }

  return tokenCount > 0;
}

/**
 * Escape raw Unicode text according to the selected A-016 format, scope, and hex casing.
 */
export function escapeUnicode(
  input: string,
  options?: UnicodeEscapeOptions,
  caps?: UnicodeToolCapabilities,
): UnicodeEscapeOutcome {
  const effectiveCaps = caps ?? checkUnicodeToolCapabilities();
  if (!areUnicodeToolCapabilitiesAvailable(effectiveCaps)) {
    return fail("escape", { code: "CAPABILITY_UNAVAILABLE" });
  }

  const resolved = resolveUnicodeOptions(options);
  if (!resolved) {
    return fail("escape", { code: "INVALID_OPTIONS" });
  }

  if (typeof input !== "string") {
    return fail("escape", { code: "INVALID_OPTIONS" });
  }

  if (input.length === 0) {
    return fail("escape", { code: "EMPTY_INPUT" });
  }

  const inputBytes = measureUtf8Bytes(input);
  if (inputBytes > resolved.maxBytes) {
    return fail("escape", {
      code: "INPUT_TOO_LARGE",
      maxBytes: resolved.maxBytes,
      actualBytes: inputBytes,
    });
  }

  const badSurrogate = findFirstUnpairedSurrogate(input);
  if (badSurrogate) {
    return fail("escape", {
      code: "INVALID_RAW_SURROGATE",
      line: badSurrogate.line,
      column: badSurrogate.column,
      position: badSurrogate.position,
    });
  }

  try {
    const parts: string[] = [];
    let transformedCount = 0;
    let inputCodePoints = 0;

    for (let i = 0; i < input.length; ) {
      const cp = input.codePointAt(i)!;
      const step = cp > 0xffff ? 2 : 1;
      inputCodePoints += 1;

      if (shouldEscapeCodePoint(cp, resolved.scope)) {
        parts.push(
          escapeSingleCodePoint(cp, resolved.format, resolved.hexCase),
        );
        transformedCount += 1;
      } else {
        parts.push(step === 2 ? input.slice(i, i + 2) : input[i]);
      }

      i += step;
    }

    const output =
      resolved.format === "codepoint" && resolved.scope === "all"
        ? parts.join(" ")
        : parts.join("");

    const outputBytes = measureUtf8Bytes(output);
    const outputCodePoints = countCodePoints(output);

    return {
      ok: true,
      direction: "escape",
      format: resolved.format,
      scope: resolved.scope,
      hexCase: resolved.hexCase,
      output,
      transformedCount,
      inputUnits: input.length,
      inputCodePoints,
      inputBytes,
      outputUnits: output.length,
      outputCodePoints,
      outputBytes,
      warnings: [],
    };
  } catch {
    return fail("escape", { code: "RESOURCE_EXHAUSTED" });
  }
}

/**
 * Strictly unescape Unicode sequences in the selected A-016 format back to Unicode text.
 * Rejects incomplete, non-hex, out-of-range, or unpaired surrogate escapes without
 * producing partial or garbled output.
 */
export function unescapeUnicode(
  input: string,
  options?: UnicodeEscapeOptions,
  caps?: UnicodeToolCapabilities,
): UnicodeEscapeOutcome {
  const effectiveCaps = caps ?? checkUnicodeToolCapabilities();
  if (!areUnicodeToolCapabilitiesAvailable(effectiveCaps)) {
    return fail("unescape", { code: "CAPABILITY_UNAVAILABLE" });
  }

  const resolved = resolveUnicodeOptions(options);
  if (!resolved) {
    return fail("unescape", { code: "INVALID_OPTIONS" });
  }

  if (typeof input !== "string") {
    return fail("unescape", { code: "INVALID_OPTIONS" });
  }

  if (input.length === 0) {
    return fail("unescape", { code: "EMPTY_INPUT" });
  }

  const inputBytes = measureUtf8Bytes(input);
  if (inputBytes > resolved.maxBytes) {
    return fail("unescape", {
      code: "INPUT_TOO_LARGE",
      maxBytes: resolved.maxBytes,
      actualBytes: inputBytes,
    });
  }

  const badSurrogate = findFirstUnpairedSurrogate(input);
  if (badSurrogate) {
    return fail("unescape", {
      code: "INVALID_RAW_SURROGATE",
      line: badSurrogate.line,
      column: badSurrogate.column,
      position: badSurrogate.position,
    });
  }

  try {
    const parts: string[] = [];
    let transformedCount = 0;
    let line = 1;
    let column = 1;
    let position = 1;
    let i = 0;
    const len = input.length;

    const pureCodepointList =
      resolved.format === "codepoint" && isPureCodepointTokenList(input);

    const parseU4AtCurrent = ():
      | { ok: true; text: string; consumed: number }
      | { ok: false; error: UnicodeError } => {
      const startLine = line;
      const startCol = column;
      const startPos = position;

      const first = parseFixedHex(input, i + 2, 4);
      if (!first.ok) {
        return {
          ok: false,
          error: {
            code: first.code,
            line: startLine,
            column: startCol,
            position: startPos,
          },
        };
      }

      const unit = first.value;

      // High surrogate must be immediately followed by a valid low surrogate \uXXXX
      if (unit >= 0xd800 && unit <= 0xdbff) {
        const nextIdx = i + 6;
        if (
          nextIdx + 1 >= len ||
          input.charCodeAt(nextIdx) !== 0x5c ||
          input.charCodeAt(nextIdx + 1) !== 0x75
        ) {
          return {
            ok: false,
            error: {
              code: "UNPAIRED_SURROGATE_ESCAPE",
              line: startLine,
              column: startCol,
              position: startPos,
            },
          };
        }

        // If followed by \u{...}, that's not a valid low surrogate pair
        if (nextIdx + 2 < len && input.charCodeAt(nextIdx + 2) === 0x7b) {
          return {
            ok: false,
            error: {
              code: "UNPAIRED_SURROGATE_ESCAPE",
              line: startLine,
              column: startCol,
              position: startPos,
            },
          };
        }

        const second = parseFixedHex(input, nextIdx + 2, 4);
        if (!second.ok) {
          return {
            ok: false,
            error: {
              code: second.code,
              line: startLine,
              column: startCol + 6,
              position: startPos + 6,
            },
          };
        }

        const low = second.value;
        if (low < 0xdc00 || low > 0xdfff) {
          return {
            ok: false,
            error: {
              code: "UNPAIRED_SURROGATE_ESCAPE",
              line: startLine,
              column: startCol,
              position: startPos,
            },
          };
        }

        const cp = 0x10000 + ((unit - 0xd800) << 10) + (low - 0xdc00);
        return {
          ok: true,
          text: String.fromCodePoint(cp),
          consumed: 12,
        };
      }

      // Isolated or reversed low surrogate
      if (unit >= 0xdc00 && unit <= 0xdfff) {
        return {
          ok: false,
          error: {
            code: "UNPAIRED_SURROGATE_ESCAPE",
            line: startLine,
            column: startCol,
            position: startPos,
          },
        };
      }

      return {
        ok: true,
        text: String.fromCharCode(unit),
        consumed: 6,
      };
    };

    while (i < len) {
      const cu = input.charCodeAt(i);

      // --- Format: codepoint (U+XXXX) ---
      if (resolved.format === "codepoint") {
        if (pureCodepointList && (cu === 0x20 || cu === 0x09)) {
          i += 1;
          column += 1;
          position += 1;
          continue;
        }

        if (cu === 0x55 && i + 1 < len && input.charCodeAt(i + 1) === 0x2b) {
          const startLine = line;
          const startCol = column;
          const startPos = position;

          let j = i + 2;
          while (j < len && isHexCharCode(input.charCodeAt(j))) {
            j += 1;
          }
          const hexLen = j - (i + 2);

          // Check for trailing non-hex ASCII letters that are not the start of another `U+`
          if (j < len) {
            const trailing = input.charCodeAt(j);
            const isNextToken =
              trailing === 0x55 &&
              j + 1 < len &&
              input.charCodeAt(j + 1) === 0x2b;
            if (!isNextToken && isAsciiAlphaCode(trailing)) {
              return fail("unescape", {
                code: "INVALID_ESCAPE_SEQUENCE",
                line: startLine,
                column: startCol,
                position: startPos,
              });
            }
          }

          if (hexLen < 4) {
            return fail("unescape", {
              code: "INCOMPLETE_ESCAPE_SEQUENCE",
              line: startLine,
              column: startCol,
              position: startPos,
            });
          }

          if (hexLen > 6) {
            return fail("unescape", {
              code: "CODE_POINT_OUT_OF_RANGE",
              line: startLine,
              column: startCol,
              position: startPos,
            });
          }

          const cp = Number.parseInt(input.slice(i + 2, j), 16);
          if (cp > 0x10ffff) {
            return fail("unescape", {
              code: "CODE_POINT_OUT_OF_RANGE",
              line: startLine,
              column: startCol,
              position: startPos,
            });
          }

          if (cp >= 0xd800 && cp <= 0xdfff) {
            return fail("unescape", {
              code: "UNPAIRED_SURROGATE_ESCAPE",
              line: startLine,
              column: startCol,
              position: startPos,
            });
          }

          parts.push(String.fromCodePoint(cp));
          transformedCount += 1;
          const consumed = j - i;
          i = j;
          column += consumed;
          position += consumed;
          continue;
        }
      } else if (cu === 0x5c && i + 1 < len) {
        // --- Backslash-based formats: js-u4, es6-brace, python-u8 ---
        const nextCu = input.charCodeAt(i + 1);

        // `\u...`
        if (nextCu === 0x75) {
          // `\u{...}`
          if (i + 2 < len && input.charCodeAt(i + 2) === 0x7b) {
            if (resolved.format !== "es6-brace") {
              return fail("unescape", {
                code: "UNSUPPORTED_ESCAPE_SYNTAX",
                line,
                column,
                position,
              });
            }

            const startLine = line;
            const startCol = column;
            const startPos = position;

            let j = i + 3;
            let foundClose = false;
            while (j < len) {
              const ch = input.charCodeAt(j);
              if (ch === 0x7d) {
                foundClose = true;
                break;
              }
              if (ch === 0x0a || ch === 0x0d) {
                break;
              }
              j += 1;
            }

            if (!foundClose) {
              return fail("unescape", {
                code: "INCOMPLETE_ESCAPE_SEQUENCE",
                line: startLine,
                column: startCol,
                position: startPos,
              });
            }

            const hexLen = j - (i + 3);
            if (hexLen === 0) {
              return fail("unescape", {
                code: "INVALID_ESCAPE_SEQUENCE",
                line: startLine,
                column: startCol,
                position: startPos,
              });
            }

            let cp = 0;
            let overflow = false;
            for (let k = i + 3; k < j; k += 1) {
              const hcu = input.charCodeAt(k);
              if (!isHexCharCode(hcu)) {
                return fail("unescape", {
                  code: "INVALID_ESCAPE_SEQUENCE",
                  line: startLine,
                  column: startCol,
                  position: startPos,
                });
              }
              const digit =
                hcu <= 0x39
                  ? hcu - 0x30
                  : hcu <= 0x46
                    ? hcu - 0x41 + 10
                    : hcu - 0x61 + 10;
              cp = cp * 16 + digit;
              if (cp > 0x10ffff) {
                overflow = true;
              }
            }

            if (overflow || cp > 0x10ffff) {
              return fail("unescape", {
                code: "CODE_POINT_OUT_OF_RANGE",
                line: startLine,
                column: startCol,
                position: startPos,
              });
            }

            if (cp >= 0xd800 && cp <= 0xdfff) {
              return fail("unescape", {
                code: "UNPAIRED_SURROGATE_ESCAPE",
                line: startLine,
                column: startCol,
                position: startPos,
              });
            }

            parts.push(String.fromCodePoint(cp));
            transformedCount += 1;
            const consumed = j + 1 - i;
            i = j + 1;
            column += consumed;
            position += consumed;
            continue;
          }

          // `\uXXXX`
          const res = parseU4AtCurrent();
          if (!res.ok) {
            return fail("unescape", res.error);
          }
          parts.push(res.text);
          transformedCount += 1;
          i += res.consumed;
          column += res.consumed;
          position += res.consumed;
          continue;
        }

        // `\UXXXXXXXX` (python-u8 format only; in js-u4/es6-brace `\U` stays plain text per SRS-04)
        if (nextCu === 0x55 && resolved.format === "python-u8") {
          const parsed = parseFixedHex(input, i + 2, 8);
          if (!parsed.ok) {
            return fail("unescape", {
              code: parsed.code,
              line,
              column,
              position,
            });
          }

          const cp = parsed.value;
          if (cp > 0x10ffff) {
            return fail("unescape", {
              code: "CODE_POINT_OUT_OF_RANGE",
              line,
              column,
              position,
            });
          }

          if (cp >= 0xd800 && cp <= 0xdfff) {
            return fail("unescape", {
              code: "UNPAIRED_SURROGATE_ESCAPE",
              line,
              column,
              position,
            });
          }

          parts.push(String.fromCodePoint(cp));
          transformedCount += 1;
          i += 10;
          column += 10;
          position += 10;
          continue;
        }
      }

      // --- Ordinary character (preserve verbatim, including CRLF/LF/CR and surrogate pairs) ---
      if (cu === 0x0d) {
        if (i + 1 < len && input.charCodeAt(i + 1) === 0x0a) {
          parts.push("\r\n");
          i += 2;
          position += 2;
        } else {
          parts.push("\r");
          i += 1;
          position += 1;
        }
        line += 1;
        column = 1;
        continue;
      }

      if (cu === 0x0a) {
        parts.push("\n");
        i += 1;
        line += 1;
        column = 1;
        position += 1;
        continue;
      }

      if (cu >= 0xd800 && cu <= 0xdbff && i + 1 < len) {
        parts.push(input.slice(i, i + 2));
        i += 2;
        column += 1;
        position += 1;
        continue;
      }

      parts.push(input[i]);
      i += 1;
      column += 1;
      position += 1;
    }

    const output = parts.join("");
    const warnings: UnicodeWarningCode[] = hasControlCharacters(output)
      ? ["CONTAINS_CONTROL_CHARS"]
      : [];

    return {
      ok: true,
      direction: "unescape",
      format: resolved.format,
      scope: resolved.scope,
      hexCase: resolved.hexCase,
      output,
      transformedCount,
      inputUnits: input.length,
      inputCodePoints: countCodePoints(input),
      inputBytes,
      outputUnits: output.length,
      outputCodePoints: countCodePoints(output),
      outputBytes: measureUtf8Bytes(output),
      warnings,
    };
  } catch {
    return fail("unescape", { code: "RESOURCE_EXHAUSTED" });
  }
}
