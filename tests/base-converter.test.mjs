/**
 * @file Unit & security regression tests for T-33 Base / Radix Converter (FEAT-T-33).
 * Covers zero/-0/signed integers, 2/8/10/16 & 2..36 radices, arbitrary-precision BigInt
 * round-trips (128-bit & 256-bit hashes), prefix/grouping/casing rules, strict invalid
 * character rejection, A-013 length cap, and zero-persistence/no-console-log/no-network guarantees.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  BASE_CONVERTER_LIMITS,
  MAX_BASE_INPUT_LENGTH,
  computeBitLength,
  convertAllCommonBases,
  formatBigIntToRadix,
  groupDigits,
  isValidRadix,
  parseBigIntByRadix,
} from "../src/utils/baseConverter/index.ts";

test("handles 0, -0, +0, signed integers, leading zeros, and common/boundary radices (2, 8, 10, 16, 36)", () => {
  for (const raw of ["0", "-0", "+0", "0000", "-0x0000"]) {
    const radix = raw.includes("x") ? 16 : 10;
    const res = convertAllCommonBases(raw, radix, { customToRadix: 36 });
    assert.equal(res.ok, true, `Expected ${raw} to parse`);
    assert.equal(res.value, 0n);
    assert.equal(res.isNegative, false);
    assert.equal(res.bitLength, 1);
    assert.equal(res.byteLength, 1);
    assert.equal(res.common[2].displayValue, "0");
    assert.equal(res.common[8].displayValue, "0");
    assert.equal(res.common[10].displayValue, "0");
    assert.equal(res.common[16].displayValue, "0");
    assert.equal(res.custom?.displayValue, "0");
  }

  // Positive & negative signed conversion
  const pos = convertAllCommonBases("+255", 10, { customToRadix: 36 });
  assert.equal(pos.ok, true);
  assert.equal(pos.common[2].displayValue, "11111111");
  assert.equal(pos.common[8].displayValue, "377");
  assert.equal(pos.common[10].displayValue, "255");
  assert.equal(pos.common[16].displayValue, "FF");
  assert.equal(pos.custom?.displayValue, "73");
  assert.equal(pos.bitLength, 8);
  assert.equal(pos.byteLength, 1);

  const neg = convertAllCommonBases("-15", 10, { customToRadix: 36 });
  assert.equal(neg.ok, true);
  assert.equal(neg.isNegative, true);
  assert.equal(neg.common[2].displayValue, "-1111");
  assert.equal(neg.common[8].displayValue, "-17");
  assert.equal(neg.common[10].displayValue, "-15");
  assert.equal(neg.common[16].displayValue, "-F");
  assert.equal(neg.custom?.displayValue, "-F");

  // Same-radix normalization (leading zeros + lowercase -> canonical uppercase)
  const same = convertAllCommonBases("0x00ff", 16);
  assert.equal(same.ok, true);
  assert.equal(same.common[16].displayValue, "FF");

  // Base 36 max digit 'Z' = 35
  const b36 = parseBigIntByRadix("z", 36);
  assert.equal(b36.ok, true);
  assert.equal(b36.value, 35n);
  assert.equal(formatBigIntToRadix(35n, 36, { letterCase: "upper" }), "Z");
  assert.equal(formatBigIntToRadix(35n, 36, { letterCase: "lower" }), "z");
});

test("preserves 100% lossless BigInt precision well beyond Number.MAX_SAFE_INTEGER (128-bit & 256-bit)", () => {
  // 2^53 + 1 = 9007199254740993 (JS Number loses precision here)
  const overSafe = convertAllCommonBases("9007199254740993", 10);
  assert.equal(overSafe.ok, true);
  assert.equal(overSafe.value, 9007199254740993n);
  assert.equal(overSafe.common[16].displayValue, "20000000000001");
  assert.equal(
    overSafe.common[2].displayValue,
    "100000000000000000000000000000000000000000000000000001",
  );

  // 256-bit SHA-256 style hex round-trip: 16 -> 10 -> 2 -> 8 -> 36 -> 16
  const hash256 =
    "E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855";
  const fromHex = convertAllCommonBases(hash256, 16, { customToRadix: 36 });
  assert.equal(fromHex.ok, true);
  assert.equal(fromHex.bitLength, 256);
  assert.equal(fromHex.byteLength, 32);

  const fromDec = convertAllCommonBases(fromHex.common[10].cleanValue, 10, {
    customToRadix: 36,
  });
  assert.equal(fromDec.ok, true);
  assert.equal(fromDec.common[16].cleanValue, hash256);

  const fromBin = convertAllCommonBases(fromDec.common[2].cleanValue, 2);
  assert.equal(fromBin.ok, true);
  assert.equal(fromBin.common[16].cleanValue, hash256);

  const fromOct = convertAllCommonBases(fromBin.common[8].cleanValue, 8);
  assert.equal(fromOct.ok, true);
  assert.equal(fromOct.common[16].cleanValue, hash256);

  const fromB36 = convertAllCommonBases(fromHex.custom.cleanValue, 36);
  assert.equal(fromB36.ok, true);
  assert.equal(fromB36.common[16].cleanValue, hash256);
});

test("supports matching radix prefixes, underscore/space grouping, casing, and clean vs grouped output", () => {
  // Prefixes + underscores + spaces
  const binRes = parseBigIntByRadix("  0b1010_0101  ", 2);
  assert.equal(binRes.ok, true);
  assert.equal(binRes.value, 0b10100101n);
  assert.equal(binRes.prefixStripped, "0b");

  const octRes = parseBigIntByRadix("-0O755", 8);
  assert.equal(octRes.ok, true);
  assert.equal(octRes.value, -0o755n);
  assert.equal(octRes.prefixStripped, "0o");

  const hexRes = parseBigIntByRadix("0xDEAD BEEF_cafe", 16);
  assert.equal(hexRes.ok, true);
  assert.equal(hexRes.value, 0xdeadbeefcafen);
  assert.equal(hexRes.prefixStripped, "0x");

  // '0b' in base 16 is hex 0B = 11 (must NOT be misread as binary prefix)
  const hexZeroB = parseBigIntByRadix("0b", 16);
  assert.equal(hexZeroB.ok, true);
  assert.equal(hexZeroB.value, 11n);
  assert.equal(hexZeroB.prefixStripped, null);

  // '0x10' in base 36 is valid base-36 digits (0, x=33, 1, 0)
  const b36ZeroX = parseBigIntByRadix("0x10", 36);
  assert.equal(b36ZeroX.ok, true);
  assert.equal(b36ZeroX.value, 33n * 36n * 36n + 36n);
  assert.equal(b36ZeroX.prefixStripped, null);

  // Formatting options: lowercase + prefix + grouping
  const formatted = convertAllCommonBases("0xDEADBEEF", 16, {
    letterCase: "lower",
    showPrefix: true,
    grouping: true,
    customToRadix: 36,
  });
  assert.equal(formatted.ok, true);
  assert.equal(formatted.common[16].displayValue, "0xdead beef");
  assert.equal(formatted.common[16].cleanValue, "0xdeadbeef");
  assert.equal(formatted.common[16].plainValue, "deadbeef");
  assert.equal(formatted.common[10].displayValue, "3,735,928,559");
  assert.equal(formatted.common[10].cleanValue, "3735928559");
  assert.equal(
    formatted.common[2].displayValue,
    "0b1101 1110 1010 1101 1011 1110 1110 1111",
  );
  assert.equal(formatted.common[8].displayValue, "0o33 653 337 357");
  // Custom base 36 has no standard prefix (0xDEADBEEF in base 36 = 1ps9wxb)
  assert.equal(formatted.custom?.cleanValue, "1ps9wxb");
  assert.equal(groupDigits("1234567", 10), "1,234,567");
  assert.equal(computeBitLength(0n), 1);
  assert.equal(computeBitLength(-0xdeadbeefn), 32);
});

test("strictly rejects empty input, invalid characters, decimals, newlines, mismatched prefixes, bad radices, and A-013 overflow", () => {
  // Empty / whitespace-only
  assert.equal(parseBigIntByRadix("", 10).error?.code, "EMPTY_INPUT");
  assert.equal(parseBigIntByRadix("   \t  ", 16).error?.code, "EMPTY_INPUT");

  // Missing digits after sign or prefix
  assert.equal(parseBigIntByRadix("-", 10).error?.code, "MISSING_DIGITS");
  assert.equal(parseBigIntByRadix("+", 10).error?.code, "MISSING_DIGITS");
  assert.equal(parseBigIntByRadix("0x", 16).error?.code, "MISSING_DIGITS");
  assert.equal(parseBigIntByRadix("-0b___", 2).error?.code, "MISSING_DIGITS");

  // Sign after prefix
  assert.equal(
    parseBigIntByRadix("0x-FF", 16).error?.code,
    "INVALID_CHARACTER",
  );

  // Strict illegal characters (must NOT truncate like parseInt)
  const badBin = parseBigIntByRadix("102", 2);
  assert.equal(badBin.ok, false);
  assert.equal(badBin.error.code, "INVALID_CHARACTER");
  assert.equal(badBin.error.position, 3);
  assert.equal(badBin.error.radix, 2);

  const badDec = parseBigIntByRadix("12A", 10);
  assert.equal(badDec.ok, false);
  assert.equal(badDec.error.code, "INVALID_CHARACTER");
  assert.equal(badDec.error.position, 3);

  const badHex = parseBigIntByRadix("1G", 16);
  assert.equal(badHex.ok, false);
  assert.equal(badHex.error.code, "INVALID_CHARACTER");

  // Decimals & multiline rejected
  assert.equal(
    parseBigIntByRadix("12.34", 10).error?.code,
    "DECIMAL_NOT_SUPPORTED",
  );
  assert.equal(
    parseBigIntByRadix("12\n34", 10).error?.code,
    "MULTILINE_NOT_SUPPORTED",
  );

  // Prefix mismatch
  assert.equal(parseBigIntByRadix("0xFF", 10).error?.code, "PREFIX_MISMATCH");
  assert.equal(parseBigIntByRadix("0b101", 10).error?.code, "PREFIX_MISMATCH");
  assert.equal(parseBigIntByRadix("0o755", 16).error?.code, "PREFIX_MISMATCH");

  // Invalid radices
  for (const badRadix of [0, 1, -2, 37, 100, 10.5, Number.NaN]) {
    assert.equal(isValidRadix(badRadix), false);
    assert.equal(
      parseBigIntByRadix("10", badRadix).error?.code,
      "INVALID_RADIX",
    );
    assert.throws(() => formatBigIntToRadix(10n, badRadix), RangeError);
  }
  assert.equal(
    convertAllCommonBases("10", 10, { customToRadix: 37 }).error?.code,
    "INVALID_RADIX",
  );

  // A-013 input length boundary
  const exactMax = "1".repeat(MAX_BASE_INPUT_LENGTH);
  const okBoundary = parseBigIntByRadix(exactMax, 2);
  assert.equal(okBoundary.ok, true);

  const overMax = "1".repeat(MAX_BASE_INPUT_LENGTH + 1);
  const failBoundary = parseBigIntByRadix(overMax, 2);
  assert.equal(failBoundary.ok, false);
  assert.equal(failBoundary.error.code, "INPUT_TOO_LARGE");
  assert.equal(
    failBoundary.error.maxLength,
    BASE_CONVERTER_LIMITS.maxInputLength,
  );
});

test("security & privacy static guarantees: zero storage, zero console.log, zero network, zero parseInt/Number in engine", () => {
  const engineFiles = [
    "src/utils/baseConverter/types.ts",
    "src/utils/baseConverter/engine.ts",
    "src/utils/baseConverter/index.ts",
  ];
  const featureFiles = [
    "src/features/base-converter/BaseConverterPage.tsx",
    "src/features/base-converter/i18n.ts",
    "src/features/base-converter/sample.ts",
  ];

  for (const relPath of [...engineFiles, ...featureFiles]) {
    const rawSrc = readFileSync(resolve(process.cwd(), relPath), "utf8");
    const codeOnly = rawSrc
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*$/gm, "");
    assert.ok(
      !codeOnly.includes("localStorage"),
      `${relPath} must not use localStorage`,
    );
    assert.ok(
      !codeOnly.includes("sessionStorage"),
      `${relPath} must not use sessionStorage`,
    );
    assert.ok(
      !codeOnly.includes("indexedDB"),
      `${relPath} must not use indexedDB`,
    );
    assert.ok(
      !codeOnly.includes("console.log"),
      `${relPath} must not call console.log`,
    );
    assert.ok(
      !/\bfetch\s*\(/.test(codeOnly),
      `${relPath} must not call fetch()`,
    );
    assert.ok(
      !codeOnly.includes("XMLHttpRequest"),
      `${relPath} must not use XMLHttpRequest`,
    );
    assert.ok(
      !/\bparseInt\s*\(/.test(codeOnly),
      `${relPath} must not use parseInt()`,
    );
  }

  // Engine itself must not convert numeric values via Number(...)
  for (const relPath of engineFiles) {
    const rawSrc = readFileSync(resolve(process.cwd(), relPath), "utf8");
    const codeOnly = rawSrc
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*$/gm, "");
    assert.ok(
      !/\bNumber\s*\(/.test(codeOnly),
      `${relPath} must not call Number()`,
    );
  }
});
