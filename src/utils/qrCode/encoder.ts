/**
 * @file Zero-dependency pure TypeScript ISO/IEC 18004 QR Code encoder (Versions 1–40, ECC L/M/Q/H).
 *
 * Features:
 * - Automatic minimal version selection (1..40) for exact UTF-8 byte stream
 * - Byte mode (0100) with UTF-8 ECI header (0111 + 00011010 = ECI 26) for non-ASCII UTF-8 bytes,
 *   while preserving exact Version 40 Byte capacities (2953/2331/1663/1273) for ASCII payloads
 * - Exact GF(256) (polynomial 0x11D) Reed-Solomon error correction and block interleaving
 * - Exact ISO/IEC 18004 finder, separator, timing, alignment, format BCH, and version Golay patterns
 * - All 8 mask patterns evaluated using the 4 standard penalty rules (N1–N4)
 */

import type { QrErrorCorrectionLevel, QrMatrix } from "./types.ts";

const MIN_VERSION = 1;
const MAX_VERSION = 40;

/** Format bits index: L=0 (bits 01), M=1 (bits 00), Q=2 (bits 11), H=3 (bits 10). */
const ECC_INDEX: Readonly<Record<QrErrorCorrectionLevel, number>> = {
  L: 0,
  M: 1,
  Q: 2,
  H: 3,
};

const ECC_FORMAT_BITS: readonly number[] = [1, 0, 3, 2];

/**
 * ISO/IEC 18004 Table 9: Number of ECC codewords per block.
 * Indexed by [eccIndex][version] (index 0 unused).
 */
const ECC_CODEWORDS_PER_BLOCK: readonly (readonly number[])[] = [
  // L
  [
    -1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30,
    28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
    30, 30, 30,
  ],
  // M
  [
    -1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26,
    26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28,
    28, 28, 28,
  ],
  // Q
  [
    -1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28,
    26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
    30, 30, 30,
  ],
  // H
  [
    -1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28,
    26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
    30, 30, 30,
  ],
];

/**
 * ISO/IEC 18004 Table 9: Total number of error correction blocks.
 * Indexed by [eccIndex][version] (index 0 unused).
 */
const NUM_ERROR_CORRECTION_BLOCKS: readonly (readonly number[])[] = [
  // L
  [
    -1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10,
    12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25,
  ],
  // M
  [
    -1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17,
    17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49,
  ],
  // Q
  [
    -1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23,
    23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68,
  ],
  // H
  [
    -1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25,
    25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77,
    81,
  ],
];

const PENALTY_N1 = 3;
const PENALTY_N2 = 3;
const PENALTY_N3 = 40;
const PENALTY_N4 = 10;

/** Total raw data + ECC bits available in a QR symbol of the given version. */
function getNumRawDataModules(version: number): number {
  let result = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const numAlign = Math.floor(version / 7) + 2;
    result -= (25 * numAlign - 10) * numAlign - 55;
    if (version >= 7) {
      result -= 36;
    }
  }
  return result;
}

/** Total data codewords (excluding ECC codewords) for a version & ECC level. */
export function getNumDataCodewords(
  version: number,
  ecc: QrErrorCorrectionLevel,
): number {
  const eccIdx = ECC_INDEX[ecc];
  return (
    Math.floor(getNumRawDataModules(version) / 8) -
    ECC_CODEWORDS_PER_BLOCK[eccIdx][version] *
      NUM_ERROR_CORRECTION_BLOCKS[eccIdx][version]
  );
}

/** Character count indicator bit length in Byte mode (ISO/IEC 18004 Table 3). */
function getByteModeCountBits(version: number): number {
  return version <= 9 ? 8 : 16;
}

/** Check whether a byte array contains any non-ASCII byte (>= 0x80). */
export function containsNonAsciiBytes(bytes: Uint8Array): boolean {
  for (let i = 0; i < bytes.length; i++) {
    if (bytes[i] >= 0x80) return true;
  }
  return false;
}

/**
 * Maximum payload bytes supported at Version 40 for the given ECC level.
 * When UTF-8 ECI header (12 bits) is included for non-ASCII content, capacity is 1 byte less.
 */
export function getMaxPayloadBytes(
  ecc: QrErrorCorrectionLevel,
  withUtf8Eci: boolean,
): number {
  const totalBits = getNumDataCodewords(MAX_VERSION, ecc) * 8;
  const headerBits =
    (withUtf8Eci ? 12 : 0) + 4 + getByteModeCountBits(MAX_VERSION);
  return Math.floor((totalBits - headerBits) / 8);
}

/** Multiply two elements in GF(256) modulo 0x11D. */
function reedSolomonMultiply(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z;
}

/** Compute Reed-Solomon generator polynomial of degree `degree` (excluding leading 1). */
function reedSolomonComputeDivisor(degree: number): Uint8Array {
  const result = new Uint8Array(degree);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      result[j] = reedSolomonMultiply(result[j], root);
      if (j + 1 < degree) {
        result[j] ^= result[j + 1];
      }
    }
    root = reedSolomonMultiply(root, 0x02);
  }
  return result;
}

/** Compute Reed-Solomon remainder of `data` divided by `divisor`. */
function reedSolomonComputeRemainder(
  data: Uint8Array,
  divisor: Uint8Array,
): Uint8Array {
  const result = new Uint8Array(divisor.length);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ result[0];
    result.copyWithin(0, 1);
    result[result.length - 1] = 0;
    for (let j = 0; j < divisor.length; j++) {
      result[j] ^= reedSolomonMultiply(divisor[j], factor);
    }
  }
  return result;
}

/** Append `len` bits of `val` (MSB first) to bit buffer. */
function appendBits(val: number, len: number, bb: number[]): void {
  for (let i = len - 1; i >= 0; i--) {
    bb.push((val >>> i) & 1);
  }
}

/** Get alignment pattern center coordinates for a version (ISO/IEC 18004 Annex E). */
function getAlignmentPatternPositions(version: number): number[] {
  if (version === 1) return [];
  const numAlign = Math.floor(version / 7) + 2;
  const step =
    version === 32 ? 26 : Math.ceil((version * 4 + 4) / (numAlign * 2 - 2)) * 2;
  const result: number[] = [6];
  for (let pos = version * 4 + 10; result.length < numAlign; pos -= step) {
    result.splice(1, 0, pos);
  }
  return result;
}

/** Add Reed-Solomon ECC and interleave blocks into the final codeword stream. */
function addEccAndInterleave(
  data: Uint8Array,
  version: number,
  ecc: QrErrorCorrectionLevel,
): Uint8Array {
  const eccIdx = ECC_INDEX[ecc];
  const numBlocks = NUM_ERROR_CORRECTION_BLOCKS[eccIdx][version];
  const blockEccLen = ECC_CODEWORDS_PER_BLOCK[eccIdx][version];
  const rawCodewords = Math.floor(getNumRawDataModules(version) / 8);
  const numShortBlocks = numBlocks - (rawCodewords % numBlocks);
  const shortBlockLen = Math.floor(rawCodewords / numBlocks);

  const blocks: Uint8Array[] = [];
  const rsDiv = reedSolomonComputeDivisor(blockEccLen);
  let k = 0;
  for (let i = 0; i < numBlocks; i++) {
    const dataLen = shortBlockLen - blockEccLen + (i < numShortBlocks ? 0 : 1);
    const dat = data.subarray(k, k + dataLen);
    k += dataLen;
    const eccBytes = reedSolomonComputeRemainder(dat, rsDiv);
    const block = new Uint8Array(dataLen + blockEccLen);
    block.set(dat, 0);
    block.set(eccBytes, dataLen);
    blocks.push(block);
  }

  const result = new Uint8Array(rawCodewords);
  let outIdx = 0;
  // Interleave data codewords
  const maxDataLen = shortBlockLen - blockEccLen + 1;
  for (let i = 0; i < maxDataLen; i++) {
    for (let j = 0; j < numBlocks; j++) {
      const dataLen =
        shortBlockLen - blockEccLen + (j < numShortBlocks ? 0 : 1);
      if (i < dataLen) {
        result[outIdx++] = blocks[j][i];
      }
    }
  }
  // Interleave ECC codewords
  for (let i = 0; i < blockEccLen; i++) {
    for (let j = 0; j < numBlocks; j++) {
      const dataLen =
        shortBlockLen - blockEccLen + (j < numShortBlocks ? 0 : 1);
      result[outIdx++] = blocks[j][dataLen + i];
    }
  }
  return result;
}

/** Compute finder-like pattern penalty count in a single row/column run history. */
function finderPenaltyCountPatterns(runHistory: readonly number[]): number {
  const n = runHistory[1];
  const core =
    n > 0 &&
    runHistory[2] === n &&
    runHistory[3] === n * 3 &&
    runHistory[4] === n &&
    runHistory[5] === n;
  return (
    (core && runHistory[0] >= n * 4 && runHistory[6] >= n ? 1 : 0) +
    (core && runHistory[6] >= n * 4 && runHistory[0] >= n ? 1 : 0)
  );
}

function finderPenaltyAddHistory(
  currentRunLength: number,
  runHistory: number[],
): void {
  let len = currentRunLength;
  if (runHistory[0] === 0) {
    len += 0; // Handled by caller
  }
  runHistory.pop();
  runHistory.unshift(len);
}

function finderPenaltyTerminateAndCount(
  currentRunColor: boolean,
  currentRunLength: number,
  runHistory: number[],
  size: number,
): number {
  let len = currentRunLength;
  if (currentRunColor) {
    finderPenaltyAddHistory(len, runHistory);
    len = 0;
  }
  len += size;
  finderPenaltyAddHistory(len, runHistory);
  return finderPenaltyCountPatterns(runHistory);
}

function getPenaltyScore(modules: readonly boolean[], size: number): number {
  let result = 0;

  // Adjacent modules in row having same color, and finder-like patterns
  for (let y = 0; y < size; y++) {
    let runColor = false;
    let runX = 0;
    const runHistory = [0, 0, 0, 0, 0, 0, 0];
    for (let x = 0; x < size; x++) {
      const m = modules[y * size + x];
      if (m === runColor) {
        runX++;
        if (runX === 5) result += PENALTY_N1;
        else if (runX > 5) result++;
      } else {
        if (runHistory[0] === 0) runX += size;
        finderPenaltyAddHistory(runX, runHistory);
        if (!runColor)
          result += finderPenaltyCountPatterns(runHistory) * PENALTY_N3;
        runColor = m;
        runX = 1;
      }
    }
    result +=
      finderPenaltyTerminateAndCount(runColor, runX, runHistory, size) *
      PENALTY_N3;
  }

  // Adjacent modules in column having same color, and finder-like patterns
  for (let x = 0; x < size; x++) {
    let runColor = false;
    let runY = 0;
    const runHistory = [0, 0, 0, 0, 0, 0, 0];
    for (let y = 0; y < size; y++) {
      const m = modules[y * size + x];
      if (m === runColor) {
        runY++;
        if (runY === 5) result += PENALTY_N1;
        else if (runY > 5) result++;
      } else {
        if (runHistory[0] === 0) runY += size;
        finderPenaltyAddHistory(runY, runHistory);
        if (!runColor)
          result += finderPenaltyCountPatterns(runHistory) * PENALTY_N3;
        runColor = m;
        runY = 1;
      }
    }
    result +=
      finderPenaltyTerminateAndCount(runColor, runY, runHistory, size) *
      PENALTY_N3;
  }

  // 2x2 blocks of modules having same color
  for (let y = 0; y < size - 1; y++) {
    for (let x = 0; x < size - 1; x++) {
      const color = modules[y * size + x];
      if (
        color === modules[y * size + x + 1] &&
        color === modules[(y + 1) * size + x] &&
        color === modules[(y + 1) * size + x + 1]
      ) {
        result += PENALTY_N2;
      }
    }
  }

  // Balance of dark and light modules
  let dark = 0;
  for (let i = 0; i < modules.length; i++) {
    if (modules[i]) dark++;
  }
  const total = size * size;
  const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
  if (k > 0) result += k * PENALTY_N4;

  return result;
}

function applyMask(
  modules: boolean[],
  isFunction: readonly boolean[],
  size: number,
  mask: number,
): void {
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      if (isFunction[idx]) continue;
      let invert = false;
      switch (mask) {
        case 0:
          invert = (x + y) % 2 === 0;
          break;
        case 1:
          invert = y % 2 === 0;
          break;
        case 2:
          invert = x % 3 === 0;
          break;
        case 3:
          invert = (x + y) % 3 === 0;
          break;
        case 4:
          invert = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
          break;
        case 5:
          invert = ((x * y) % 2) + ((x * y) % 3) === 0;
          break;
        case 6:
          invert = (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
          break;
        case 7:
          invert = (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
          break;
      }
      if (invert) {
        modules[idx] = !modules[idx];
      }
    }
  }
}

export interface EncodeQrOutput {
  matrix: QrMatrix;
  eciUtf8: boolean;
}

/**
 * Encode raw UTF-8 bytes into an ISO/IEC 18004 QR Code matrix.
 * Returns `null` if the byte payload exceeds Version 40 capacity for `ecc`.
 */
export function encodeQrBytes(
  bytes: Uint8Array,
  ecc: QrErrorCorrectionLevel,
): EncodeQrOutput | null {
  const useEci = containsNonAsciiBytes(bytes);

  // 1. Select minimal version 1..40 that accommodates the bit stream
  let version = -1;
  for (let v = MIN_VERSION; v <= MAX_VERSION; v++) {
    const dataCapacityBits = getNumDataCodewords(v, ecc) * 8;
    const neededBits =
      (useEci ? 12 : 0) + 4 + getByteModeCountBits(v) + bytes.length * 8;
    if (neededBits <= dataCapacityBits) {
      version = v;
      break;
    }
  }
  if (version === -1) return null;

  // 2. Build data bit stream (optional ECI 26 + Byte mode 0100 + count + payload)
  const bb: number[] = [];
  if (useEci) {
    appendBits(0x7, 4, bb); // ECI mode indicator
    appendBits(26, 8, bb); // ECI assignment 26 = UTF-8
  }
  appendBits(0x4, 4, bb); // Byte mode indicator
  appendBits(bytes.length, getByteModeCountBits(version), bb);
  for (let i = 0; i < bytes.length; i++) {
    appendBits(bytes[i], 8, bb);
  }

  // Terminator and pad to byte boundary
  const dataCapacityBits = getNumDataCodewords(version, ecc) * 8;
  appendBits(0, Math.min(4, dataCapacityBits - bb.length), bb);
  appendBits(0, (8 - (bb.length % 8)) % 8, bb);

  // Alternate pad codewords 0xEC and 0x11
  for (
    let padByte = 0xec;
    bb.length < dataCapacityBits;
    padByte ^= 0xec ^ 0x11
  ) {
    appendBits(padByte, 8, bb);
  }

  // Pack bits into data codewords
  const dataCodewords = new Uint8Array(bb.length >>> 3);
  for (let i = 0; i < bb.length; i++) {
    dataCodewords[i >>> 3] |= bb[i] << (7 - (i & 7));
  }

  // 3. Add Reed-Solomon ECC and interleave blocks
  const allCodewords = addEccAndInterleave(dataCodewords, version, ecc);

  // 4. Construct module grid and draw function patterns
  const size = version * 4 + 17;
  const modules = new Array<boolean>(size * size).fill(false);
  const isFunction = new Array<boolean>(size * size).fill(false);

  const setFunctionModule = (x: number, y: number, isDark: boolean) => {
    const idx = y * size + x;
    modules[idx] = isDark;
    isFunction[idx] = true;
  };

  // Timing patterns
  for (let i = 0; i < size; i++) {
    setFunctionModule(6, i, i % 2 === 0);
    setFunctionModule(i, 6, i % 2 === 0);
  }

  // Finder patterns + 1-module separators
  const drawFinder = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const xx = cx + dx;
        const yy = cy + dy;
        if (xx >= 0 && xx < size && yy >= 0 && yy < size) {
          const dist = Math.max(Math.abs(dx), Math.abs(dy));
          setFunctionModule(xx, yy, dist !== 2 && dist !== 4);
        }
      }
    }
  };
  drawFinder(3, 3);
  drawFinder(size - 4, 3);
  drawFinder(3, size - 4);

  // Alignment patterns
  const alignPos = getAlignmentPatternPositions(version);
  const numAlign = alignPos.length;
  for (let i = 0; i < numAlign; i++) {
    for (let j = 0; j < numAlign; j++) {
      if (
        (i === 0 && j === 0) ||
        (i === 0 && j === numAlign - 1) ||
        (i === numAlign - 1 && j === 0)
      ) {
        continue;
      }
      const cx = alignPos[i];
      const cy = alignPos[j];
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          setFunctionModule(
            cx + dx,
            cy + dy,
            Math.max(Math.abs(dx), Math.abs(dy)) !== 1,
          );
        }
      }
    }
  }

  // Reserve format info modules (drawn with actual mask later)
  const drawFormatBits = (mask: number) => {
    const data = (ECC_FORMAT_BITS[ECC_INDEX[ecc]] << 3) | mask;
    let rem = data;
    for (let i = 0; i < 10; i++) {
      rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    }
    const bits = ((data << 10) | rem) ^ 0x5412;

    for (let i = 0; i <= 5; i++)
      setFunctionModule(8, i, ((bits >>> i) & 1) !== 0);
    setFunctionModule(8, 7, ((bits >>> 6) & 1) !== 0);
    setFunctionModule(8, 8, ((bits >>> 7) & 1) !== 0);
    setFunctionModule(7, 8, ((bits >>> 8) & 1) !== 0);
    for (let i = 9; i < 15; i++) {
      setFunctionModule(14 - i, 8, ((bits >>> i) & 1) !== 0);
    }

    for (let i = 0; i < 8; i++) {
      setFunctionModule(size - 1 - i, 8, ((bits >>> i) & 1) !== 0);
    }
    for (let i = 8; i < 15; i++) {
      setFunctionModule(8, size - 15 + i, ((bits >>> i) & 1) !== 0);
    }
    setFunctionModule(8, size - 8, true); // Always dark module
  };
  drawFormatBits(0);

  // Version info (versions 7..40)
  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i++) {
      rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    }
    const bits = (version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const bit = ((bits >>> i) & 1) !== 0;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFunctionModule(a, b, bit);
      setFunctionModule(b, a, bit);
    }
  }

  // 5. Place data + ECC bits in standard zigzag order
  let bitIdx = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        const idx = y * size + x;
        if (!isFunction[idx] && bitIdx < allCodewords.length * 8) {
          modules[idx] =
            ((allCodewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) !== 0;
          bitIdx++;
        }
      }
    }
  }

  // 6. Choose optimal mask pattern (0..7) with lowest penalty score
  let bestMask = 0;
  let minPenalty = Number.MAX_SAFE_INTEGER;
  for (let mask = 0; mask < 8; mask++) {
    applyMask(modules, isFunction, size, mask);
    drawFormatBits(mask);
    const penalty = getPenaltyScore(modules, size);
    if (penalty < minPenalty) {
      minPenalty = penalty;
      bestMask = mask;
    }
    applyMask(modules, isFunction, size, mask); // Undo mask
  }

  applyMask(modules, isFunction, size, bestMask);
  drawFormatBits(bestMask);

  return {
    matrix: {
      version,
      size,
      modules,
    },
    eciUtf8: useEci,
  };
}
