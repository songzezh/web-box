/**
 * @file Unified pure TypeScript engine for T-38 Base32 / Base58 Encode & Decode.
 *
 * Security & correctness guarantees:
 * - Pure in-memory execution; zero network I/O, zero browser storage, zero console logs.
 * - Pre-checks runtime capabilities, empty input, A-013 graded size limits, and
 *   unpaired UTF-16 surrogates (with 1-based Unicode code-point positions).
 * - Strict UTF-8 decoding (`fatal: true`): valid Base32/Base58 payloads containing
 *   non-UTF-8 raw bytes (e.g. TOTP secrets or crypto hashes) return `NON_UTF8_BINARY`
 *   instead of silently producing U+FFFD replacement characters.
 */
import { isHighSurrogate, isLowSurrogate } from "../jsonTool/position.ts";
import { decodeBase32ToBytes, encodeBase32Bytes } from "./base32.ts";
import { decodeBase58ToBytes, encodeBase58Bytes } from "./base58.ts";
import { getMissingBase32Base58Capabilities } from "./capabilities.ts";
import { formatBytesToHex, parseHexStrictWithPosition } from "./hex.ts";
import {
  BASE32_BASE58_LIMITS,
  DEFAULT_BASE32_BASE58_OPTIONS,
  type Base32Base58CapabilityEnv,
  type Base32Base58Error,
  type Base32Base58InputMetrics,
  type Base32Base58Options,
  type Base32Base58Outcome,
  type Base32Base58WarningCode,
  type CodecDirection,
  type DataFormat,
} from "./types.ts";

function nowMs(): number {
  return typeof performance !== "undefined" &&
    typeof performance.now === "function"
    ? performance.now()
    : Date.now();
}

function getMaxInputBytes(algorithm: "base32" | "base58"): number {
  return algorithm === "base32"
    ? BASE32_BASE58_LIMITS.maxBase32InputBytes
    : BASE32_BASE58_LIMITS.maxBase58InputBytes;
}

/**
 * Single-pass UTF-8 byte measurement and unpaired UTF-16 surrogate validator.
 */
function validateUtf8EncodeSource(
  source: string,
  maxBytes: number,
): { ok: true; utf8Bytes: number } | { ok: false; error: Base32Base58Error } {
  const len = source.length;
  if (len === 0) {
    return { ok: false, error: { code: "EMPTY_INPUT" } };
  }

  // Fast-path: UTF-8 byte length is always >= UTF-16 code-unit length
  if (len > maxBytes) {
    return {
      ok: false,
      error: { code: "INPUT_TOO_LARGE", actualBytes: len, maxBytes },
    };
  }

  let utf8Bytes = 0;
  let line = 1;
  let column = 1;

  for (let i = 0; i < len; ) {
    const cu = source.charCodeAt(i);

    if (isHighSurrogate(cu)) {
      if (i + 1 < len && isLowSurrogate(source.charCodeAt(i + 1))) {
        utf8Bytes += 4;
        if (utf8Bytes > maxBytes) {
          return {
            ok: false,
            error: {
              code: "INPUT_TOO_LARGE",
              actualBytes: utf8Bytes,
              maxBytes,
            },
          };
        }
        i += 2;
        column += 1;
        continue;
      }
      return {
        ok: false,
        error: { code: "INVALID_RAW_SURROGATE", position: { line, column } },
      };
    }

    if (isLowSurrogate(cu)) {
      return {
        ok: false,
        error: { code: "INVALID_RAW_SURROGATE", position: { line, column } },
      };
    }

    if (cu <= 0x7f) {
      utf8Bytes += 1;
    } else if (cu <= 0x7ff) {
      utf8Bytes += 2;
    } else {
      utf8Bytes += 3;
    }

    if (utf8Bytes > maxBytes) {
      return {
        ok: false,
        error: { code: "INPUT_TOO_LARGE", actualBytes: utf8Bytes, maxBytes },
      };
    }

    if (cu === 0x0d) {
      if (i + 1 < len && source.charCodeAt(i + 1) === 0x0a) {
        utf8Bytes += 1;
        if (utf8Bytes > maxBytes) {
          return {
            ok: false,
            error: {
              code: "INPUT_TOO_LARGE",
              actualBytes: utf8Bytes,
              maxBytes,
            },
          };
        }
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
    } else {
      i += 1;
      column += 1;
    }
  }

  return { ok: true, utf8Bytes };
}

/**
 * Measure UTF-8 byte length of a string (for A-013 size guard on decode input).
 */
function checkEncodedStringSize(
  source: string,
  maxBytes: number,
): { ok: true } | { ok: false; error: Base32Base58Error } {
  const len = source.length;
  if (len === 0) {
    return { ok: false, error: { code: "EMPTY_INPUT" } };
  }
  if (len > maxBytes) {
    return {
      ok: false,
      error: { code: "INPUT_TOO_LARGE", actualBytes: len, maxBytes },
    };
  }
  let utf8Bytes = 0;
  for (let i = 0; i < len; i += 1) {
    const cu = source.charCodeAt(i);
    if (cu <= 0x7f) {
      utf8Bytes += 1;
    } else if (cu <= 0x7ff) {
      utf8Bytes += 2;
    } else if (
      isHighSurrogate(cu) &&
      i + 1 < len &&
      isLowSurrogate(source.charCodeAt(i + 1))
    ) {
      utf8Bytes += 4;
      i += 1;
    } else {
      utf8Bytes += 3;
    }
    if (utf8Bytes > maxBytes) {
      return {
        ok: false,
        error: { code: "INPUT_TOO_LARGE", actualBytes: utf8Bytes, maxBytes },
      };
    }
  }
  return { ok: true };
}

function mergeOptions(
  partial?: Partial<Base32Base58Options>,
): Base32Base58Options {
  return {
    algorithm: partial?.algorithm ?? DEFAULT_BASE32_BASE58_OPTIONS.algorithm,
    dataFormat: partial?.dataFormat ?? DEFAULT_BASE32_BASE58_OPTIONS.dataFormat,
    hexCase: partial?.hexCase ?? DEFAULT_BASE32_BASE58_OPTIONS.hexCase,
    hexSpaced: partial?.hexSpaced ?? DEFAULT_BASE32_BASE58_OPTIONS.hexSpaced,
    base32: {
      ...DEFAULT_BASE32_BASE58_OPTIONS.base32,
      ...(partial?.base32 ?? {}),
    },
    base58: {
      ...DEFAULT_BASE32_BASE58_OPTIONS.base58,
      ...(partial?.base58 ?? {}),
    },
  };
}

/**
 * Execute Base32 or Base58 encode/decode purely in memory.
 */
export function processBase32Base58(
  source: string,
  direction: CodecDirection,
  partialOptions?: Partial<Base32Base58Options>,
  env?: Base32Base58CapabilityEnv,
): Base32Base58Outcome {
  const start = nowMs();
  const options = mergeOptions(partialOptions);
  const { algorithm, dataFormat } = options;
  const variant =
    algorithm === "base32" ? options.base32.variant : options.base58.variant;
  const requireSha256 =
    algorithm === "base58" && options.base58.variant === "base58check";

  const missingCaps = getMissingBase32Base58Capabilities(requireSha256, env);
  if (missingCaps.length > 0) {
    return {
      ok: false,
      algorithm,
      variant,
      direction,
      dataFormat,
      warnings: [],
      error: {
        code: "CAPABILITY_UNAVAILABLE",
        missingCapabilities: missingCaps,
      },
    };
  }

  const maxBytes = getMaxInputBytes(algorithm);
  const warnings: Base32Base58WarningCode[] = [];

  try {
    if (direction === "encode") {
      let rawBytes: Uint8Array;

      if (dataFormat === "utf8") {
        const precheck = validateUtf8EncodeSource(source, maxBytes);
        if (!precheck.ok) {
          return {
            ok: false,
            algorithm,
            variant,
            direction,
            dataFormat,
            warnings,
            error: precheck.error,
          };
        }
        const encoder = new TextEncoder();
        rawBytes = encoder.encode(source);
      } else {
        const hexResult = parseHexStrictWithPosition(source, maxBytes);
        if (hexResult.bomIgnored) {
          warnings.push("BOM_IGNORED");
        }
        if (!hexResult.ok) {
          return {
            ok: false,
            algorithm,
            variant,
            direction,
            dataFormat,
            warnings,
            error: hexResult.error,
          };
        }
        rawBytes = hexResult.bytes;
      }

      if (algorithm === "base32") {
        const output = encodeBase32Bytes(rawBytes, options.base32);
        return {
          ok: true,
          algorithm,
          variant,
          direction,
          dataFormat,
          output,
          warnings,
          stats: {
            inputLength: source.length,
            outputLength: output.length,
            byteLength: rawBytes.length,
            elapsedMs: Math.max(0, Number((nowMs() - start).toFixed(2))),
          },
        };
      }

      const b58Result = encodeBase58Bytes(rawBytes, options.base58.variant);
      return {
        ok: true,
        algorithm,
        variant,
        direction,
        dataFormat,
        output: b58Result.output,
        warnings,
        stats: {
          inputLength: source.length,
          outputLength: b58Result.output.length,
          byteLength: rawBytes.length,
          elapsedMs: Math.max(0, Number((nowMs() - start).toFixed(2))),
          checksumVerified: b58Result.checksumAppended ? true : undefined,
          leadingZeroBytes: b58Result.leadingZeroBytes,
        },
      };
    }

    // Decode direction
    const sizeCheck = checkEncodedStringSize(source, maxBytes);
    if (!sizeCheck.ok) {
      return {
        ok: false,
        algorithm,
        variant,
        direction,
        dataFormat,
        warnings,
        error: sizeCheck.error,
      };
    }

    let decodedBytes: Uint8Array;
    let checksumVerified: boolean | undefined;
    let leadingZeroBytes: number | undefined;

    if (algorithm === "base32") {
      const dec = decodeBase32ToBytes(source, options.base32);
      if (dec.bomIgnored) warnings.push("BOM_IGNORED");
      if (!dec.ok) {
        return {
          ok: false,
          algorithm,
          variant,
          direction,
          dataFormat,
          warnings,
          error: dec.error,
        };
      }
      decodedBytes = dec.bytes;
    } else {
      const dec = decodeBase58ToBytes(source, options.base58);
      if (dec.bomIgnored) warnings.push("BOM_IGNORED");
      if (!dec.ok) {
        return {
          ok: false,
          algorithm,
          variant,
          direction,
          dataFormat,
          warnings,
          error: dec.error,
        };
      }
      decodedBytes = dec.bytes;
      checksumVerified = dec.checksumVerified ? true : undefined;
      leadingZeroBytes = dec.leadingZeroBytes;
    }

    let output: string;
    if (dataFormat === "hex") {
      output = formatBytesToHex(
        decodedBytes,
        options.hexCase,
        options.hexSpaced,
      );
    } else {
      try {
        const decoder = new TextDecoder("utf-8", { fatal: true });
        output = decoder.decode(decodedBytes);
      } catch {
        return {
          ok: false,
          algorithm,
          variant,
          direction,
          dataFormat,
          warnings,
          error: {
            code: "NON_UTF8_BINARY",
            byteLength: decodedBytes.length,
          },
        };
      }
    }

    return {
      ok: true,
      algorithm,
      variant,
      direction,
      dataFormat,
      output,
      warnings,
      stats: {
        inputLength: source.length,
        outputLength: output.length,
        byteLength: decodedBytes.length,
        elapsedMs: Math.max(0, Number((nowMs() - start).toFixed(2))),
        checksumVerified,
        leadingZeroBytes,
      },
    };
  } catch {
    return {
      ok: false,
      algorithm,
      variant,
      direction,
      dataFormat,
      warnings,
      error: { code: "RUNTIME_ERROR" },
    };
  }
}

export function encodeBase32Base58(
  source: string,
  options?: Partial<Base32Base58Options>,
  env?: Base32Base58CapabilityEnv,
): Base32Base58Outcome {
  return processBase32Base58(source, "encode", options, env);
}

export function decodeBase32Base58(
  source: string,
  options?: Partial<Base32Base58Options>,
  env?: Base32Base58CapabilityEnv,
): Base32Base58Outcome {
  return processBase32Base58(source, "decode", options, env);
}

/**
 * Lightweight input metrics for the workbench status bar.
 */
export function computeBase32Base58InputMetrics(
  source: string,
  dataFormat: DataFormat,
): Base32Base58InputMetrics {
  const len = source.length;
  if (len === 0) {
    return {
      chars: 0,
      utf8Bytes: 0,
      hexBytes: dataFormat === "hex" ? 0 : null,
      lines: 1,
    };
  }

  let chars = 0;
  let utf8Bytes = 0;
  let lines = 1;
  let hexNibbles = 0;
  let hexValid = dataFormat === "hex";

  let startIdx = 0;
  if (hexValid) {
    let probe = source.charCodeAt(0) === 0xfeff ? 1 : 0;
    while (probe < len) {
      const c = source.charCodeAt(probe);
      if (c === 0x20 || c === 0x09 || c === 0x0a || c === 0x0d) {
        probe += 1;
      } else {
        break;
      }
    }
    if (
      probe + 1 < len &&
      source.charCodeAt(probe) === 0x30 &&
      (source.charCodeAt(probe + 1) === 0x78 ||
        source.charCodeAt(probe + 1) === 0x58)
    ) {
      startIdx = probe + 2;
    }
  }

  for (let i = 0; i < len; ) {
    const cu = source.charCodeAt(i);
    if (
      isHighSurrogate(cu) &&
      i + 1 < len &&
      isLowSurrogate(source.charCodeAt(i + 1))
    ) {
      chars += 1;
      utf8Bytes += 4;
      if (hexValid && i >= startIdx) hexValid = false;
      i += 2;
      continue;
    }

    chars += 1;
    if (cu <= 0x7f) utf8Bytes += 1;
    else if (cu <= 0x7ff) utf8Bytes += 2;
    else utf8Bytes += 3;

    if (cu === 0x0d) {
      lines += 1;
      if (i + 1 < len && source.charCodeAt(i + 1) === 0x0a) {
        utf8Bytes += 1;
        chars += 1;
        i += 2;
        continue;
      }
    } else if (cu === 0x0a) {
      lines += 1;
    }

    if (hexValid && i >= startIdx) {
      const isHexDigit =
        (cu >= 0x30 && cu <= 0x39) ||
        (cu >= 0x41 && cu <= 0x46) ||
        (cu >= 0x61 && cu <= 0x66);
      const isSep =
        cu === 0x20 ||
        cu === 0x09 ||
        cu === 0x0a ||
        cu === 0x0d ||
        cu === 0x3a ||
        cu === 0x2d ||
        (i === 0 && cu === 0xfeff);
      if (isHexDigit) {
        hexNibbles += 1;
      } else if (!isSep) {
        hexValid = false;
      }
    }

    i += 1;
  }

  const hexBytes =
    dataFormat === "hex" && hexValid && hexNibbles % 2 === 0
      ? hexNibbles / 2
      : null;

  return { chars, utf8Bytes, hexBytes, lines };
}
