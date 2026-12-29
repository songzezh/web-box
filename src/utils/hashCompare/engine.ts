/**
 * @file Constant-time pair comparison, byte/bit-level mismatch diagnostics,
 * Hamming distance (popcount table), prefix truncation detection, and
 * batch (line-by-line & GNU/BSD manifest) reconciliation + RFC 4180 CSV/JSON export
 * for T-43 Hash Result Comparison (`FEAT-T-43`).
 *
 * Reuses:
 * - `measureUtf8Bytes` from `../hashTool/encoding.ts`
 * - `timingSafeEqualBytes`, `findUnpairedSurrogatePosition` from `../hmacTool/encoding.ts`
 * - `parseChecksumManifest` from `../fileChecksum/manifest.ts`
 * - `BOM_CODE_UNIT` from `../jsonTool/position.ts`
 */

import { measureUtf8Bytes } from "../hashTool/encoding.ts";
import {
  findUnpairedSurrogatePosition,
  timingSafeEqualBytes,
} from "../hmacTool/encoding.ts";
import { parseChecksumManifest } from "../fileChecksum/manifest.ts";
import { BOM_CODE_UNIT } from "../jsonTool/position.ts";
import { parseHashDigest } from "./parser.ts";
import {
  MAX_BATCH_INPUT_BYTES,
  MAX_BATCH_LINES,
  MAX_SINGLE_HASH_CHARS,
  type BatchCompareOptions,
  type BatchCompareOutcome,
  type BatchCompareRow,
  type BatchCompareSummary,
  type DiffSegment,
  type HammingDiagnosis,
  type HammingInterpretation,
  type HashCompareError,
  type MismatchDiagnostics,
  type PairCompareOptions,
  type PairCompareResult,
  type ParsedHashDigest,
} from "./types.ts";

/** Precomputed 256-entry popcount lookup table for exact O(n) Hamming distance. */
const POPCOUNT_TABLE = new Uint8Array(256);
for (let i = 0; i < 256; i += 1) {
  let x = i;
  let c = 0;
  while (x > 0) {
    c += x & 1;
    x >>>= 1;
  }
  POPCOUNT_TABLE[i] = c;
}

const UTF8_ENCODER = new TextEncoder();

/**
 * Compute exact bit-level Hamming distance between two equal-length byte arrays.
 */
export function computeHammingDistance(
  leftBytes: Uint8Array,
  rightBytes: Uint8Array,
): HammingDiagnosis | null {
  if (leftBytes.length === 0 || leftBytes.length !== rightBytes.length) {
    return null;
  }
  let hammingBits = 0;
  let diffBytes = 0;
  for (let i = 0; i < leftBytes.length; i += 1) {
    const xor = leftBytes[i] ^ rightBytes[i];
    if (xor !== 0) {
      diffBytes += 1;
      hammingBits += POPCOUNT_TABLE[xor];
    }
  }
  const totalBits = leftBytes.length * 8;
  const ratio = totalBits > 0 ? hammingBits / totalBits : 0;
  const percentage = Math.round(ratio * 10000) / 100;

  let interpretation: HammingInterpretation;
  if (hammingBits === totalBits) {
    interpretation = "all-inverted";
  } else if (diffBytes <= 2 && ratio < 0.15) {
    interpretation = "minor-typo";
  } else if (ratio >= 0.35 && ratio <= 0.65) {
    interpretation = "avalanche";
  } else {
    interpretation = "moderate";
  }

  return {
    hammingBits,
    totalBits,
    ratio,
    percentage,
    interpretation,
  };
}

function buildAlignedSegments(
  leftStr: string,
  rightStr: string,
): {
  segments: DiffSegment[];
  firstDiffCharIndex: number;
  diffCharCount: number;
} {
  const minLen = Math.min(leftStr.length, rightStr.length);
  const segments: DiffSegment[] = [];
  let firstDiffCharIndex = -1;
  let diffCharCount = 0;

  let curKind: "equal" | "diff" | null = null;
  let curStart = 0;

  for (let i = 0; i < minLen; i += 1) {
    const same = leftStr[i] === rightStr[i];
    const kind = same ? "equal" : "diff";
    if (!same) {
      if (firstDiffCharIndex < 0) firstDiffCharIndex = i;
      diffCharCount += 1;
    }
    if (kind !== curKind) {
      if (curKind !== null) {
        segments.push({
          kind: curKind,
          leftText: leftStr.slice(curStart, i),
          rightText: rightStr.slice(curStart, i),
          startIndex: curStart,
        });
      }
      curKind = kind;
      curStart = i;
    }
  }

  if (curKind !== null && minLen > curStart) {
    segments.push({
      kind: curKind,
      leftText: leftStr.slice(curStart, minLen),
      rightText: rightStr.slice(curStart, minLen),
      startIndex: curStart,
    });
  }

  if (leftStr.length > minLen) {
    if (firstDiffCharIndex < 0) firstDiffCharIndex = minLen;
    diffCharCount += leftStr.length - minLen;
    segments.push({
      kind: "extra-left",
      leftText: leftStr.slice(minLen),
      rightText: "",
      startIndex: minLen,
    });
  } else if (rightStr.length > minLen) {
    if (firstDiffCharIndex < 0) firstDiffCharIndex = minLen;
    diffCharCount += rightStr.length - minLen;
    segments.push({
      kind: "extra-right",
      leftText: "",
      rightText: rightStr.slice(minLen),
      startIndex: minLen,
    });
  }

  return {
    segments,
    firstDiffCharIndex: firstDiffCharIndex < 0 ? 0 : firstDiffCharIndex,
    diffCharCount,
  };
}

function buildCanonicalDiagnostics(
  left: ParsedHashDigest,
  right: ParsedHashDigest,
  algorithmConflict: { left: string; right: string } | null,
): MismatchDiagnostics {
  const leftHex = left.normalized.hexLower;
  const rightHex = right.normalized.hexLower;
  const { segments, firstDiffCharIndex, diffCharCount } = buildAlignedSegments(
    leftHex,
    rightHex,
  );

  const minBytes = Math.min(left.bytes.length, right.bytes.length);
  const maxBytes = Math.max(left.bytes.length, right.bytes.length);
  let firstDiffByteIndex = -1;
  let diffByteCount = 0;

  for (let i = 0; i < minBytes; i += 1) {
    if (left.bytes[i] !== right.bytes[i]) {
      if (firstDiffByteIndex < 0) firstDiffByteIndex = i;
      diffByteCount += 1;
    }
  }
  if (left.bytes.length !== right.bytes.length) {
    if (firstDiffByteIndex < 0) firstDiffByteIndex = minBytes;
    diffByteCount += maxBytes - minBytes;
  }

  const hamming = computeHammingDistance(left.bytes, right.bytes);

  // Prefix truncation check (minimum 6 hex chars; NEVER treated as match)
  let isPrefixTruncation = false;
  let prefixTruncationLength: number | null = null;
  if (leftHex.length !== rightHex.length) {
    const shorter = leftHex.length < rightHex.length ? leftHex : rightHex;
    const longer = leftHex.length < rightHex.length ? rightHex : leftHex;
    if (shorter.length >= 6 && longer.startsWith(shorter)) {
      isPrefixTruncation = true;
      prefixTruncationLength = shorter.length;
    }
  }

  return {
    unit: "hex",
    leftDisplay: leftHex,
    rightDisplay: rightHex,
    segments,
    firstDiffCharIndex,
    firstDiffCharPosition: firstDiffCharIndex + 1,
    firstDiffByteIndex: firstDiffByteIndex < 0 ? null : firstDiffByteIndex,
    diffCharCount,
    totalCompareChars: Math.max(leftHex.length, rightHex.length),
    diffByteCount,
    totalCompareBytes: maxBytes,
    lengthDiffChars: leftHex.length - rightHex.length,
    lengthDiffBytes: left.bytes.length - right.bytes.length,
    hamming,
    isPrefixTruncation,
    prefixTruncationLength,
    algorithmConflict,
  };
}

function buildStrictTextDiagnostics(
  leftText: string,
  rightText: string,
): MismatchDiagnostics {
  const { segments, firstDiffCharIndex, diffCharCount } = buildAlignedSegments(
    leftText,
    rightText,
  );

  let isPrefixTruncation = false;
  let prefixTruncationLength: number | null = null;
  if (leftText.length !== rightText.length) {
    const shorter = leftText.length < rightText.length ? leftText : rightText;
    const longer = leftText.length < rightText.length ? rightText : leftText;
    if (shorter.length >= 6 && longer.startsWith(shorter)) {
      isPrefixTruncation = true;
      prefixTruncationLength = shorter.length;
    }
  }

  return {
    unit: "char",
    leftDisplay: leftText,
    rightDisplay: rightText,
    segments,
    firstDiffCharIndex,
    firstDiffCharPosition: firstDiffCharIndex + 1,
    firstDiffByteIndex: null,
    diffCharCount,
    totalCompareChars: Math.max(leftText.length, rightText.length),
    diffByteCount: null,
    totalCompareBytes: null,
    lengthDiffChars: leftText.length - rightText.length,
    lengthDiffBytes: null,
    hamming: null,
    isPrefixTruncation,
    prefixTruncationLength,
    algorithmConflict: null,
  };
}

function nowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

/**
 * Compare two hash digests using constant-time byte comparison (`timingSafeEqualBytes`).
 * Never produces pseudo-success results on empty, invalid, or oversized inputs.
 */
export function compareHashPair(
  leftRaw: string,
  rightRaw: string,
  options: PairCompareOptions = {},
): PairCompareResult {
  const started = nowMs();
  const mode = options.mode ?? "canonical";
  const trimStrictWhitespace = options.trimStrictWhitespace ?? false;
  const stripSingleLineManifest = options.stripSingleLineManifest ?? true;

  const leftEmpty = leftRaw.trim().length === 0;
  const rightEmpty = rightRaw.trim().length === 0;

  if (leftEmpty || rightEmpty) {
    const code =
      leftEmpty && rightEmpty
        ? "EMPTY_BOTH"
        : leftEmpty
          ? "EMPTY_LEFT"
          : "EMPTY_RIGHT";
    return {
      status: "INVALID",
      mode,
      equal: false,
      left: null,
      right: null,
      normalizationNotes: [],
      diagnostics: null,
      errors: [
        {
          code,
          side: leftEmpty && !rightEmpty ? "left" : !leftEmpty && rightEmpty ? "right" : undefined,
        },
      ],
      warnings: [],
      durationMs: Math.max(0, nowMs() - started),
    };
  }

  // Strict text comparison mode
  if (mode === "strict-text") {
    const errors: HashCompareError[] = [];
    if (leftRaw.length > MAX_SINGLE_HASH_CHARS) {
      errors.push({
        code: "SINGLE_INPUT_TOO_LONG",
        side: "left",
        maxChars: MAX_SINGLE_HASH_CHARS,
        actualChars: leftRaw.length,
      });
    }
    if (rightRaw.length > MAX_SINGLE_HASH_CHARS) {
      errors.push({
        code: "SINGLE_INPUT_TOO_LONG",
        side: "right",
        maxChars: MAX_SINGLE_HASH_CHARS,
        actualChars: rightRaw.length,
      });
    }
    if (errors.length === 0) {
      const badLeft = findUnpairedSurrogatePosition(leftRaw);
      if (badLeft) {
        errors.push({
          code: "INVALID_RAW_SURROGATE",
          side: "left",
          position: badLeft,
        });
      }
      const badRight = findUnpairedSurrogatePosition(rightRaw);
      if (badRight) {
        errors.push({
          code: "INVALID_RAW_SURROGATE",
          side: "right",
          position: badRight,
        });
      }
    }
    if (errors.length > 0) {
      return {
        status: "INVALID",
        mode,
        equal: false,
        left: null,
        right: null,
        normalizationNotes: [],
        diagnostics: null,
        errors,
        warnings: [],
        durationMs: Math.max(0, nowMs() - started),
      };
    }

    const leftText = trimStrictWhitespace ? leftRaw.trim() : leftRaw;
    const rightText = trimStrictWhitespace ? rightRaw.trim() : rightRaw;
    const leftBytes = UTF8_ENCODER.encode(leftText);
    const rightBytes = UTF8_ENCODER.encode(rightText);
    const equal = timingSafeEqualBytes(leftBytes, rightBytes);

    // Best-effort parse for metadata display only
    const parsedLeft = parseHashDigest(leftRaw, {
      encodingHint: options.leftEncodingHint ?? "auto",
      stripSingleLineManifest,
    });
    const parsedRight = parseHashDigest(rightRaw, {
      encodingHint: options.rightEncodingHint ?? "auto",
      stripSingleLineManifest,
    });

    return {
      status: equal ? "MATCH_EXACT" : "MISMATCH",
      mode,
      equal,
      left: parsedLeft.ok ? parsedLeft.digest : null,
      right: parsedRight.ok ? parsedRight.digest : null,
      normalizationNotes: [],
      diagnostics: equal ? null : buildStrictTextDiagnostics(leftText, rightText),
      errors: [],
      warnings: [],
      durationMs: Math.max(0, nowMs() - started),
    };
  }

  // Canonical smart byte-equivalence mode
  const leftRes = parseHashDigest(leftRaw, {
    encodingHint: options.leftEncodingHint ?? "auto",
    stripSingleLineManifest,
  });
  const rightRes = parseHashDigest(rightRaw, {
    encodingHint: options.rightEncodingHint ?? "auto",
    stripSingleLineManifest,
  });

  const errors: HashCompareError[] = [];
  if (!leftRes.ok) errors.push({ ...leftRes.error, side: "left" });
  if (!rightRes.ok) errors.push({ ...rightRes.error, side: "right" });

  if (!leftRes.ok || !rightRes.ok) {
    return {
      status: "INVALID",
      mode,
      equal: false,
      left: leftRes.ok ? leftRes.digest : null,
      right: rightRes.ok ? rightRes.digest : null,
      normalizationNotes: [],
      diagnostics: null,
      errors,
      warnings: [],
      durationMs: Math.max(0, nowMs() - started),
    };
  }

  const left = leftRes.digest;
  const right = rightRes.digest;
  const warnings: string[] = [];

  if (
    left.algorithmInfo.securityTier === "legacy-weak" ||
    right.algorithmInfo.securityTier === "legacy-weak"
  ) {
    warnings.push("WEAK_CRYPTO_ALGORITHM");
  }
  if (
    left.algorithmInfo.securityTier === "non-crypto" ||
    right.algorithmInfo.securityTier === "non-crypto"
  ) {
    warnings.push("NON_CRYPTO_CHECKSUM");
  }
  if (left.isAmbiguous64HexVsSha384Base64 || right.isAmbiguous64HexVsSha384Base64) {
    warnings.push("AMBIGUOUS_64_HEX_VS_SHA384_BASE64");
  }

  // Explicit algorithm prefix conflict check (e.g. sha256:<hex> vs sha3-256:<same-hex>)
  if (
    left.explicitAlgorithm &&
    right.explicitAlgorithm &&
    left.explicitAlgorithm !== right.explicitAlgorithm
  ) {
    warnings.push("ALGORITHM_PREFIX_CONFLICT");
    return {
      status: "MISMATCH",
      mode,
      equal: false,
      left,
      right,
      normalizationNotes: [],
      diagnostics: buildCanonicalDiagnostics(left, right, {
        left: left.explicitAlgorithm,
        right: right.explicitAlgorithm,
      }),
      errors: [],
      warnings,
      durationMs: Math.max(0, nowMs() - started),
    };
  }

  // Constant-time byte comparison
  const bytesEqual = timingSafeEqualBytes(left.bytes, right.bytes);

  if (!bytesEqual) {
    return {
      status: "MISMATCH",
      mode,
      equal: false,
      left,
      right,
      normalizationNotes: [],
      diagnostics: buildCanonicalDiagnostics(left, right, null),
      errors: [],
      warnings,
      durationMs: Math.max(0, nowMs() - started),
    };
  }

  // Bytes match 100%; determine exact vs equivalent normalization details
  const leftTrimmed = leftRaw.replace(/^\uFEFF/, "").trim();
  const rightTrimmed = rightRaw.replace(/^\uFEFF/, "").trim();
  const rawIdentical = leftTrimmed === rightTrimmed;

  const notes: string[] = [];
  if (left.detectedEncoding !== right.detectedEncoding) {
    notes.push(`ENCODING_DIFF:${left.detectedEncoding}->${right.detectedEncoding}`);
  }
  if (left.wrapperKind !== right.wrapperKind) {
    notes.push(`WRAPPER_DIFF:${left.wrapperKind}->${right.wrapperKind}`);
  }
  if (!rawIdentical && notes.length === 0) {
    notes.push("CASE_OR_FORMAT_DIFF");
  }
  if (left.strippedFileName || right.strippedFileName) {
    notes.push("MANIFEST_LINE_STRIPPED");
  }

  return {
    status: rawIdentical ? "MATCH_EXACT" : "MATCH_EQUIVALENT",
    mode,
    equal: true,
    left,
    right,
    normalizationNotes: notes,
    diagnostics: null,
    errors: [],
    warnings,
    durationMs: Math.max(0, nowMs() - started),
  };
}

// ============================================================================
// Batch Compare (Line-by-Line & GNU/BSD Manifest Reconciliation)
// ============================================================================

function findDuplicateStrings(values: readonly string[]): string[] {
  const counts = new Map<string, number>();
  const dups: string[] = [];
  for (const v of values) {
    const next = (counts.get(v) ?? 0) + 1;
    counts.set(v, next);
    if (next === 2) dups.push(v);
  }
  return dups;
}

function summarizeRows(rows: readonly BatchCompareRow[]): BatchCompareSummary {
  const summary: BatchCompareSummary = {
    total: rows.length,
    match: 0,
    matchEquivalent: 0,
    changed: 0,
    onlyLeft: 0,
    onlyRight: 0,
    invalid: 0,
  };
  for (const row of rows) {
    if (row.status === "MATCH") {
      summary.match += 1;
      if (row.matchKind === "equivalent") summary.matchEquivalent += 1;
    } else if (row.status === "CHANGED") {
      summary.changed += 1;
    } else if (row.status === "ONLY_LEFT") {
      summary.onlyLeft += 1;
    } else if (row.status === "ONLY_RIGHT") {
      summary.onlyRight += 1;
    } else {
      summary.invalid += 1;
    }
  }
  return summary;
}

/**
 * Compare two multi-line hash lists or checksum manifests (GNU Coreutils / BSD / OpenSSL).
 */
export function compareHashBatch(
  leftText: string,
  rightText: string,
  options: BatchCompareOptions = {},
): BatchCompareOutcome {
  const started = nowMs();
  const alignMode = options.alignMode ?? "manifest";
  const compareMode = options.compareMode ?? "canonical";
  const ignoreEmptyLines = options.ignoreEmptyLines ?? true;
  const maxBytes = options.maxBytes ?? MAX_BATCH_INPUT_BYTES;
  const maxLines = options.maxLines ?? MAX_BATCH_LINES;

  const leftEmpty = leftText.trim().length === 0;
  const rightEmpty = rightText.trim().length === 0;
  if (leftEmpty && rightEmpty) {
    return {
      ok: false,
      error: { code: "EMPTY_BOTH" },
    };
  }
  if (leftEmpty) {
    return {
      ok: false,
      error: { code: "EMPTY_LEFT", side: "left" },
    };
  }
  if (rightEmpty) {
    return {
      ok: false,
      error: { code: "EMPTY_RIGHT", side: "right" },
    };
  }

  const leftBytes = measureUtf8Bytes(leftText);
  const rightBytes = measureUtf8Bytes(rightText);
  const totalBytes = leftBytes + rightBytes;
  if (totalBytes > maxBytes) {
    return {
      ok: false,
      error: {
        code: "BATCH_INPUT_TOO_LARGE",
        maxBytes,
        actualBytes: totalBytes,
      },
    };
  }

  const badLeftSur = findUnpairedSurrogatePosition(leftText);
  if (badLeftSur) {
    return {
      ok: false,
      error: {
        code: "INVALID_RAW_SURROGATE",
        side: "left",
        position: badLeftSur,
      },
    };
  }
  const badRightSur = findUnpairedSurrogatePosition(rightText);
  if (badRightSur) {
    return {
      ok: false,
      error: {
        code: "INVALID_RAW_SURROGATE",
        side: "right",
        position: badRightSur,
      },
    };
  }

  const leftHadBom = leftText.charCodeAt(0) === BOM_CODE_UNIT;
  const rightHadBom = rightText.charCodeAt(0) === BOM_CODE_UNIT;
  const cleanLeft = leftHadBom ? leftText.slice(1) : leftText;
  const cleanRight = rightHadBom ? rightText.slice(1) : rightText;

  const leftRawLines = cleanLeft.split(/\r\n|\n|\r/);
  const rightRawLines = cleanRight.split(/\r\n|\n|\r/);

  if (leftRawLines.length > maxLines || rightRawLines.length > maxLines) {
    const isLeft = leftRawLines.length >= rightRawLines.length;
    return {
      ok: false,
      error: {
        code: "BATCH_TOO_MANY_LINES",
        side: isLeft ? "left" : "right",
        maxLines,
        actualLines: Math.max(leftRawLines.length, rightRawLines.length),
      },
    };
  }

  const warnings: string[] = [];
  if (leftHadBom || rightHadBom) warnings.push("LEADING_BOM_STRIPPED");

  if (alignMode === "line-by-line") {
    interface IndexedLine {
      line: number;
      text: string;
    }
    const leftItems: IndexedLine[] = [];
    const rightItems: IndexedLine[] = [];

    for (let i = 0; i < leftRawLines.length; i += 1) {
      if (ignoreEmptyLines && leftRawLines[i].trim() === "") continue;
      leftItems.push({ line: i + 1, text: leftRawLines[i] });
    }
    for (let i = 0; i < rightRawLines.length; i += 1) {
      if (ignoreEmptyLines && rightRawLines[i].trim() === "") continue;
      rightItems.push({ line: i + 1, text: rightRawLines[i] });
    }

    const totalPairs = Math.max(leftItems.length, rightItems.length);
    const rows: BatchCompareRow[] = [];
    const leftHexList: string[] = [];
    const rightHexList: string[] = [];

    for (let i = 0; i < totalPairs; i += 1) {
      const l = leftItems[i];
      const r = rightItems[i];

      if (l && !r) {
        const parsed = parseHashDigest(l.text, {
          encodingHint: options.leftEncodingHint ?? "auto",
        });
        if (parsed.ok) leftHexList.push(parsed.digest.normalized.hexLower);
        rows.push({
          rowId: `line-${i + 1}`,
          key: `#${i + 1}`,
          leftLine: l.line,
          rightLine: null,
          status: parsed.ok ? "ONLY_LEFT" : "INVALID",
          matchKind: null,
          leftDigestPreview: parsed.ok ? parsed.digest.normalized.hexLower : null,
          rightDigestPreview: null,
          leftAlgorithmLabel: parsed.ok ? parsed.digest.algorithmInfo.primaryLabel : null,
          rightAlgorithmLabel: null,
          diagnostics: null,
          errorCode: parsed.ok ? null : parsed.error.code,
          warnings: [],
        });
        continue;
      }

      if (!l && r) {
        const parsed = parseHashDigest(r.text, {
          encodingHint: options.rightEncodingHint ?? "auto",
        });
        if (parsed.ok) rightHexList.push(parsed.digest.normalized.hexLower);
        rows.push({
          rowId: `line-${i + 1}`,
          key: `#${i + 1}`,
          leftLine: null,
          rightLine: r.line,
          status: parsed.ok ? "ONLY_RIGHT" : "INVALID",
          matchKind: null,
          leftDigestPreview: null,
          rightDigestPreview: parsed.ok ? parsed.digest.normalized.hexLower : null,
          leftAlgorithmLabel: null,
          rightAlgorithmLabel: parsed.ok ? parsed.digest.algorithmInfo.primaryLabel : null,
          diagnostics: null,
          errorCode: parsed.ok ? null : parsed.error.code,
          warnings: [],
        });
        continue;
      }

      const pair = compareHashPair(l!.text, r!.text, {
        mode: compareMode,
        leftEncodingHint: options.leftEncodingHint ?? "auto",
        rightEncodingHint: options.rightEncodingHint ?? "auto",
      });
      if (pair.left) leftHexList.push(pair.left.normalized.hexLower);
      if (pair.right) rightHexList.push(pair.right.normalized.hexLower);

      const status =
        pair.status === "MATCH_EXACT" || pair.status === "MATCH_EQUIVALENT"
          ? "MATCH"
          : pair.status === "MISMATCH"
            ? "CHANGED"
            : "INVALID";

      rows.push({
        rowId: `line-${i + 1}`,
        key: `#${i + 1}`,
        leftLine: l!.line,
        rightLine: r!.line,
        status,
        matchKind:
          pair.status === "MATCH_EXACT"
            ? "exact"
            : pair.status === "MATCH_EQUIVALENT"
              ? "equivalent"
              : null,
        leftDigestPreview: pair.left?.normalized.hexLower ?? null,
        rightDigestPreview: pair.right?.normalized.hexLower ?? null,
        leftAlgorithmLabel: pair.left?.algorithmInfo.primaryLabel ?? null,
        rightAlgorithmLabel: pair.right?.algorithmInfo.primaryLabel ?? null,
        diagnostics: pair.diagnostics,
        errorCode: pair.errors[0]?.code ?? null,
        warnings: pair.warnings,
      });
    }

    const duplicateLeftHashes = findDuplicateStrings(leftHexList);
    const duplicateRightHashes = findDuplicateStrings(rightHexList);
    if (duplicateLeftHashes.length > 0 || duplicateRightHashes.length > 0) {
      warnings.push("DUPLICATE_HASH_DETECTED");
    }

    return {
      ok: true,
      alignMode,
      compareMode,
      rows,
      summary: summarizeRows(rows),
      duplicateLeftKeys: [],
      duplicateRightKeys: [],
      duplicateLeftHashes,
      duplicateRightHashes,
      leftHadBom,
      rightHadBom,
      warnings,
      durationMs: Math.max(0, nowMs() - started),
    };
  }

  // Manifest mode: reuse T-40 `parseChecksumManifest` (GNU Coreutils / BSD / OpenSSL / SFV)
  const leftManifest = parseChecksumManifest(leftText, maxBytes);
  if (!leftManifest.ok) {
    return {
      ok: false,
      error: {
        code: "BATCH_INPUT_TOO_LARGE",
        side: "left",
        maxBytes,
        actualBytes: leftBytes,
      },
    };
  }
  const rightManifest = parseChecksumManifest(rightText, maxBytes);
  if (!rightManifest.ok) {
    return {
      ok: false,
      error: {
        code: "BATCH_INPUT_TOO_LARGE",
        side: "right",
        maxBytes,
        actualBytes: rightBytes,
      },
    };
  }

  const rows: BatchCompareRow[] = [];
  const leftMap = new Map<string, (typeof leftManifest.entries)[number]>();
  const rightMap = new Map<string, (typeof rightManifest.entries)[number]>();

  const leftHexList: string[] = [];
  const rightHexList: string[] = [];

  for (const entry of leftManifest.entries) {
    leftHexList.push(entry.expectedHexLower);
    if (!leftMap.has(entry.normalizedPath)) {
      leftMap.set(entry.normalizedPath, entry);
    }
  }
  for (const entry of rightManifest.entries) {
    rightHexList.push(entry.expectedHexLower);
    if (!rightMap.has(entry.normalizedPath)) {
      rightMap.set(entry.normalizedPath, entry);
    }
  }

  const leftDupSet = new Set(leftManifest.duplicateNames);
  const rightDupSet = new Set(rightManifest.duplicateNames);

  if (leftManifest.duplicateNames.length > 0 || rightManifest.duplicateNames.length > 0) {
    warnings.push("DUPLICATE_MANIFEST_FILENAME");
  }

  const visitedPaths = new Set<string>();

  for (const [path, leftEntry] of leftMap.entries()) {
    visitedPaths.add(path);
    const rightEntry = rightMap.get(path);
    const rowWarnings: string[] = [];
    if (leftDupSet.has(path)) rowWarnings.push("DUPLICATE_LEFT_FILENAME");
    if (rightDupSet.has(path)) rowWarnings.push("DUPLICATE_RIGHT_FILENAME");

    if (!rightEntry) {
      rows.push({
        rowId: `manifest-left-${leftEntry.line}-${path}`,
        key: path,
        leftLine: leftEntry.line,
        rightLine: null,
        status: "ONLY_LEFT",
        matchKind: null,
        leftDigestPreview: leftEntry.expectedHexLower,
        rightDigestPreview: null,
        leftAlgorithmLabel: leftEntry.algorithm,
        rightAlgorithmLabel: null,
        diagnostics: null,
        errorCode: null,
        warnings: rowWarnings,
      });
      continue;
    }

    const pair = compareHashPair(
      leftEntry.expectedHexLower,
      rightEntry.expectedHexLower,
      {
        mode: compareMode,
        leftEncodingHint: "hex",
        rightEncodingHint: "hex",
        stripSingleLineManifest: false,
      },
    );

    const status =
      pair.status === "MATCH_EXACT" || pair.status === "MATCH_EQUIVALENT"
        ? "MATCH"
        : pair.status === "MISMATCH"
          ? "CHANGED"
          : "INVALID";

    rows.push({
      rowId: `manifest-both-${leftEntry.line}-${rightEntry.line}-${path}`,
      key: path,
      leftLine: leftEntry.line,
      rightLine: rightEntry.line,
      status,
      matchKind:
        pair.status === "MATCH_EXACT"
          ? "exact"
          : pair.status === "MATCH_EQUIVALENT"
            ? "equivalent"
            : null,
      leftDigestPreview: leftEntry.expectedHexLower,
      rightDigestPreview: rightEntry.expectedHexLower,
      leftAlgorithmLabel: leftEntry.algorithm,
      rightAlgorithmLabel: rightEntry.algorithm,
      diagnostics: pair.diagnostics,
      errorCode: pair.errors[0]?.code ?? null,
      warnings: [...rowWarnings, ...pair.warnings],
    });
  }

  for (const [path, rightEntry] of rightMap.entries()) {
    if (visitedPaths.has(path)) continue;
    const rowWarnings: string[] = [];
    if (rightDupSet.has(path)) rowWarnings.push("DUPLICATE_RIGHT_FILENAME");
    rows.push({
      rowId: `manifest-right-${rightEntry.line}-${path}`,
      key: path,
      leftLine: null,
      rightLine: rightEntry.line,
      status: "ONLY_RIGHT",
      matchKind: null,
      leftDigestPreview: null,
      rightDigestPreview: rightEntry.expectedHexLower,
      leftAlgorithmLabel: null,
      rightAlgorithmLabel: rightEntry.algorithm,
      diagnostics: null,
      errorCode: null,
      warnings: rowWarnings,
    });
  }

  // Append malformed manifest lines as INVALID rows with exact 1-based line numbers
  for (const diag of leftManifest.diagnostics) {
    rows.push({
      rowId: `manifest-invalid-left-${diag.line}`,
      key: `A:L${diag.line}`,
      leftLine: diag.line,
      rightLine: null,
      status: "INVALID",
      matchKind: null,
      leftDigestPreview: null,
      rightDigestPreview: null,
      leftAlgorithmLabel: null,
      rightAlgorithmLabel: null,
      diagnostics: null,
      errorCode:
        diag.code === "ALGORITHM_LENGTH_MISMATCH"
          ? "PREFIX_LENGTH_MISMATCH"
          : "MANIFEST_MALFORMED_LINE",
      warnings: [],
    });
  }

  for (const diag of rightManifest.diagnostics) {
    rows.push({
      rowId: `manifest-invalid-right-${diag.line}`,
      key: `B:L${diag.line}`,
      leftLine: null,
      rightLine: diag.line,
      status: "INVALID",
      matchKind: null,
      leftDigestPreview: null,
      rightDigestPreview: null,
      leftAlgorithmLabel: null,
      rightAlgorithmLabel: null,
      diagnostics: null,
      errorCode:
        diag.code === "ALGORITHM_LENGTH_MISMATCH"
          ? "PREFIX_LENGTH_MISMATCH"
          : "MANIFEST_MALFORMED_LINE",
      warnings: [],
    });
  }

  const duplicateLeftHashes = findDuplicateStrings(leftHexList);
  const duplicateRightHashes = findDuplicateStrings(rightHexList);
  if (duplicateLeftHashes.length > 0 || duplicateRightHashes.length > 0) {
    warnings.push("DUPLICATE_HASH_DETECTED");
  }

  return {
    ok: true,
    alignMode,
    compareMode,
    rows,
    summary: summarizeRows(rows),
    duplicateLeftKeys: leftManifest.duplicateNames,
    duplicateRightKeys: rightManifest.duplicateNames,
    duplicateLeftHashes,
    duplicateRightHashes,
    leftHadBom,
    rightHadBom,
    warnings,
    durationMs: Math.max(0, nowMs() - started),
  };
}

// ============================================================================
// Pure-Memory Exporters (LF line endings, zero BOM)
// ============================================================================

/**
 * Format batch comparison result as JSON (LF, no BOM).
 */
export function formatBatchDiffJson(
  report: Extract<BatchCompareOutcome, { ok: true }>,
): string {
  return (
    JSON.stringify(
      {
        alignMode: report.alignMode,
        compareMode: report.compareMode,
        summary: report.summary,
        duplicateLeftKeys: report.duplicateLeftKeys,
        duplicateRightKeys: report.duplicateRightKeys,
        warnings: report.warnings,
        items: report.rows.map((row) => ({
          key: row.key,
          leftLine: row.leftLine,
          rightLine: row.rightLine,
          status: row.status,
          matchKind: row.matchKind,
          leftAlgorithm: row.leftAlgorithmLabel,
          rightAlgorithm: row.rightAlgorithmLabel,
          leftDigest: row.leftDigestPreview,
          rightDigest: row.rightDigestPreview,
          firstDiffCharPosition: row.diagnostics?.firstDiffCharPosition ?? null,
          hammingBits: row.diagnostics?.hamming?.hammingBits ?? null,
          totalBits: row.diagnostics?.hamming?.totalBits ?? null,
          errorCode: row.errorCode,
          warnings: row.warnings,
        })),
      },
      null,
      2,
    ) + "\n"
  );
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Format batch comparison result as RFC 4180 CSV (LF, no BOM).
 */
export function formatBatchDiffCsv(
  report: Extract<BatchCompareOutcome, { ok: true }>,
): string {
  const header = [
    "key",
    "leftLine",
    "rightLine",
    "status",
    "matchKind",
    "leftAlgorithm",
    "rightAlgorithm",
    "leftDigest",
    "rightDigest",
    "firstDiffPos",
    "hammingBits",
    "totalBits",
    "errorCode",
  ].join(",");

  const lines = [header];
  for (const row of report.rows) {
    lines.push(
      [
        escapeCsvCell(row.key),
        row.leftLine !== null ? String(row.leftLine) : "",
        row.rightLine !== null ? String(row.rightLine) : "",
        row.status,
        row.matchKind ?? "",
        escapeCsvCell(row.leftAlgorithmLabel ?? ""),
        escapeCsvCell(row.rightAlgorithmLabel ?? ""),
        row.leftDigestPreview ?? "",
        row.rightDigestPreview ?? "",
        row.diagnostics ? String(row.diagnostics.firstDiffCharPosition) : "",
        row.diagnostics?.hamming ? String(row.diagnostics.hamming.hammingBits) : "",
        row.diagnostics?.hamming ? String(row.diagnostics.hamming.totalBits) : "",
        row.errorCode ?? "",
      ].join(","),
    );
  }

  return `${lines.join("\n")}\n`;
}
