/**
 * @file On-demand example payloads for T-33 Base / Radix Converter (FEAT-T-33).
 * Never auto-loaded on page mount; only applied when the user clicks "Load Example".
 */

/**
 * 128-bit hexadecimal literal (exceeds Number.MAX_SAFE_INTEGER = 2^53 - 1)
 * demonstrating lossless BigInt conversion, 0x prefix recognition, and underscore grouping.
 */
export const BASE_CONVERTER_SAMPLE = {
  radix: 16,
  value: "0xDEAD_BEEF_CAFE_BABE_1234_5678_9ABC_DEF0",
  customToRadix: 36,
} as const;
