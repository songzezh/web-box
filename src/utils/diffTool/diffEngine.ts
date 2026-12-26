/**
 * @file Pure-function Myers line-level & Unicode-safe inline diff engine for T-13 Text Diff.
 *
 * - Exact Myers O((N+M)D) shortest-edit-script algorithm with edit-distance guard.
 * - Preserves original 1-based line numbers across all options (`ignoreWhitespace`,
 *   `ignoreCase`, `ignoreEmptyLines`).
 * - Groups consecutive removed/added runs into aligned Split View rows and navigable Hunks.
 * - Computes Unicode-safe word/character inline segments for paired modified lines without
 *   ever splitting UTF-16 surrogate pairs.
 */
import {
  DIFF_TOOL_LIMITS,
  type DiffHunk,
  type DiffLine,
  type DiffOptions,
  type DiffOutcome,
  type DiffToolCapabilities,
  type DiffValidationConfig,
  type InlineSegment,
  type SplitRow,
} from "./types.ts";
import { checkDiffToolCapabilities, validateDiffInputs } from "./validation.ts";

interface IndexedLine {
  lineNumber: number;
  text: string;
  key: string;
}

type EditOp<T> =
  | { type: "unchanged"; left: T; right: T }
  | { type: "removed"; left: T }
  | { type: "added"; right: T };

function normalizeComparisonKey(text: string, options: DiffOptions): string {
  let key = text;
  if (options.ignoreWhitespace) {
    key = key.trim().replace(/[ \t]+/g, " ");
  }
  if (options.ignoreCase) {
    key = key.toLowerCase();
  }
  return key;
}

function isLineEmptyForFilter(text: string, options: DiffOptions): boolean {
  if (options.ignoreWhitespace) {
    return text.trim().length === 0;
  }
  return text.length === 0;
}

function buildIndexedLines(
  lines: string[],
  options: DiffOptions,
): IndexedLine[] {
  const result: IndexedLine[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const text = lines[i];
    if (options.ignoreEmptyLines && isLineEmptyForFilter(text, options)) {
      continue;
    }
    result.push({
      lineNumber: i + 1,
      text,
      key: normalizeComparisonKey(text, options),
    });
  }
  return result;
}

/**
 * Generic Myers O((N+M)D) shortest edit script with common prefix/suffix trimming.
 * Returns null if the edit distance exceeds `maxD`.
 */
function computeMyersOps<T>(
  left: readonly T[],
  right: readonly T[],
  equals: (a: T, b: T) => boolean,
  maxD: number,
): EditOp<T>[] | null {
  const nTotal = left.length;
  const mTotal = right.length;

  // Trim identical prefix
  let prefix = 0;
  while (
    prefix < nTotal &&
    prefix < mTotal &&
    equals(left[prefix], right[prefix])
  ) {
    prefix += 1;
  }

  // Trim identical suffix
  let suffix = 0;
  while (
    suffix < nTotal - prefix &&
    suffix < mTotal - prefix &&
    equals(left[nTotal - 1 - suffix], right[mTotal - 1 - suffix])
  ) {
    suffix += 1;
  }

  const aStart = prefix;
  const aEnd = nTotal - suffix;
  const bStart = prefix;
  const bEnd = mTotal - suffix;

  const n = aEnd - aStart;
  const m = bEnd - bStart;

  const ops: EditOp<T>[] = [];
  for (let i = 0; i < prefix; i += 1) {
    ops.push({ type: "unchanged", left: left[i], right: right[i] });
  }

  if (n === 0 && m === 0) {
    for (let i = 0; i < suffix; i += 1) {
      ops.push({
        type: "unchanged",
        left: left[aEnd + i],
        right: right[bEnd + i],
      });
    }
    return ops;
  }

  if (n === 0) {
    for (let j = bStart; j < bEnd; j += 1) {
      ops.push({ type: "added", right: right[j] });
    }
    for (let i = 0; i < suffix; i += 1) {
      ops.push({
        type: "unchanged",
        left: left[aEnd + i],
        right: right[bEnd + i],
      });
    }
    return ops;
  }

  if (m === 0) {
    for (let i = aStart; i < aEnd; i += 1) {
      ops.push({ type: "removed", left: left[i] });
    }
    for (let i = 0; i < suffix; i += 1) {
      ops.push({
        type: "unchanged",
        left: left[aEnd + i],
        right: right[bEnd + i],
      });
    }
    return ops;
  }

  const limit = Math.min(n + m, maxD);
  const offset = limit;
  const vSize = 2 * limit + 1;
  const v = new Int32Array(vSize);
  const trace: Int32Array[] = [];

  let foundD = -1;

  for (let d = 0; d <= limit; d += 1) {
    // Save snapshot of v before step d (all k in [-d, d] so d-1 parity diagonals k±1 are preserved)
    const snapshot = new Int32Array(2 * d + 1);
    for (let k = -d; k <= d; k += 1) {
      snapshot[k + d] = v[offset + k];
    }
    trace.push(snapshot);

    for (let k = -d; k <= d; k += 2) {
      let x: number;
      if (k === -d || (k !== d && v[offset + k - 1] < v[offset + k + 1])) {
        x = v[offset + k + 1];
      } else {
        x = v[offset + k - 1] + 1;
      }
      let y = x - k;

      while (x < n && y < m && equals(left[aStart + x], right[bStart + y])) {
        x += 1;
        y += 1;
      }

      v[offset + k] = x;

      if (x >= n && y >= m) {
        foundD = d;
        break;
      }
    }

    if (foundD !== -1) {
      break;
    }
  }

  if (foundD === -1) {
    return null;
  }

  // Backtrack from (n, m) using saved snapshots
  const middleReversed: EditOp<T>[] = [];
  let x = n;
  let y = m;

  for (let d = foundD; d > 0; d -= 1) {
    const prevV = trace[d];
    const k = x - y;
    const prevK =
      k === -d || (k !== d && prevV[k - 1 + d] < prevV[k + 1 + d])
        ? k + 1
        : k - 1;
    const prevX = prevV[prevK + d];
    const prevY = prevX - prevK;

    while (x > prevX && y > prevY) {
      middleReversed.push({
        type: "unchanged",
        left: left[aStart + x - 1],
        right: right[bStart + y - 1],
      });
      x -= 1;
      y -= 1;
    }

    if (x === prevX) {
      middleReversed.push({ type: "added", right: right[bStart + prevY] });
    } else {
      middleReversed.push({ type: "removed", left: left[aStart + prevX] });
    }

    x = prevX;
    y = prevY;
  }

  while (x > 0 && y > 0) {
    middleReversed.push({
      type: "unchanged",
      left: left[aStart + x - 1],
      right: right[bStart + y - 1],
    });
    x -= 1;
    y -= 1;
  }

  for (let i = middleReversed.length - 1; i >= 0; i -= 1) {
    ops.push(middleReversed[i]);
  }

  for (let i = 0; i < suffix; i += 1) {
    ops.push({
      type: "unchanged",
      left: left[aEnd + i],
      right: right[bEnd + i],
    });
  }

  return ops;
}

/**
 * Tokenize a single line into Unicode-safe segments for inline diffing:
 * - ASCII alphanumeric/underscore words stay grouped (`[A-Za-z0-9_]+`)
 * - Contiguous spaces/tabs stay grouped (`[ \t]+`)
 * - CJK characters, punctuation, and Emoji (full code points via Array.from) are individual tokens
 *   so surrogate pairs are never broken.
 */
export function tokenizeForInlineDiff(line: string): string[] {
  if (line.length === 0) return [];
  const codePoints = Array.from(line);
  const tokens: string[] = [];
  let i = 0;

  while (i < codePoints.length) {
    const ch = codePoints[i];
    if (/[A-Za-z0-9_]/.test(ch)) {
      let j = i + 1;
      while (j < codePoints.length && /[A-Za-z0-9_]/.test(codePoints[j])) {
        j += 1;
      }
      tokens.push(codePoints.slice(i, j).join(""));
      i = j;
    } else if (ch === " " || ch === "\t") {
      let j = i + 1;
      while (
        j < codePoints.length &&
        (codePoints[j] === " " || codePoints[j] === "\t")
      ) {
        j += 1;
      }
      tokens.push(codePoints.slice(i, j).join(""));
      i = j;
    } else {
      tokens.push(ch);
      i += 1;
    }
  }

  return tokens;
}

function mergeSegments(segments: InlineSegment[]): InlineSegment[] {
  const merged: InlineSegment[] = [];
  for (const seg of segments) {
    if (seg.text.length === 0) continue;
    const prev = merged[merged.length - 1];
    if (prev && prev.type === seg.type) {
      prev.text += seg.text;
    } else {
      merged.push({ type: seg.type, text: seg.text });
    }
  }
  return merged;
}

/**
 * Compute paired inline diff segments for a removed line and an added line.
 */
export function computeInlineDiff(
  oldText: string,
  newText: string,
  options: DiffOptions,
): { leftSegments: InlineSegment[]; rightSegments: InlineSegment[] } {
  if (oldText === newText) {
    return {
      leftSegments: oldText ? [{ type: "unchanged", text: oldText }] : [],
      rightSegments: newText ? [{ type: "unchanged", text: newText }] : [],
    };
  }

  const leftTokens = tokenizeForInlineDiff(oldText);
  const rightTokens = tokenizeForInlineDiff(newText);

  if (
    leftTokens.length > DIFF_TOOL_LIMITS.maxInlineTokens ||
    rightTokens.length > DIFF_TOOL_LIMITS.maxInlineTokens
  ) {
    return {
      leftSegments: oldText ? [{ type: "removed", text: oldText }] : [],
      rightSegments: newText ? [{ type: "added", text: newText }] : [],
    };
  }

  const tokenEquals = (a: string, b: string): boolean => {
    if (options.ignoreWhitespace && /^[ \t]+$/.test(a) && /^[ \t]+$/.test(b)) {
      return true;
    }
    if (options.ignoreCase) {
      return a.toLowerCase() === b.toLowerCase();
    }
    return a === b;
  };

  const ops = computeMyersOps(
    leftTokens,
    rightTokens,
    tokenEquals,
    leftTokens.length + rightTokens.length,
  );

  if (!ops) {
    return {
      leftSegments: oldText ? [{ type: "removed", text: oldText }] : [],
      rightSegments: newText ? [{ type: "added", text: newText }] : [],
    };
  }

  const leftRaw: InlineSegment[] = [];
  const rightRaw: InlineSegment[] = [];

  for (const op of ops) {
    if (op.type === "unchanged") {
      leftRaw.push({ type: "unchanged", text: op.left });
      rightRaw.push({ type: "unchanged", text: op.right });
    } else if (op.type === "removed") {
      leftRaw.push({ type: "removed", text: op.left });
    } else {
      rightRaw.push({ type: "added", text: op.right });
    }
  }

  return {
    leftSegments: mergeSegments(leftRaw),
    rightSegments: mergeSegments(rightRaw),
  };
}

/**
 * Execute full local text diff: validation -> line-level Myers diff -> hunk & split pairing ->
 * inline token highlighting -> summary metrics.
 */
export function computeTextDiff(
  left: string,
  right: string,
  rawOptions?: Partial<DiffOptions>,
  config: DiffValidationConfig = {},
  caps: DiffToolCapabilities = checkDiffToolCapabilities(),
): DiffOutcome {
  const validated = validateDiffInputs(left, right, rawOptions, config, caps);
  if (!validated.ok) {
    return validated;
  }

  const { leftLines, rightLines, leftUtf8Bytes, rightUtf8Bytes, options } =
    validated.payload;

  const leftIndexed = buildIndexedLines(leftLines, options);
  const rightIndexed = buildIndexedLines(rightLines, options);

  const ops = computeMyersOps(
    leftIndexed,
    rightIndexed,
    (a, b) => a.key === b.key,
    DIFF_TOOL_LIMITS.maxEditDistance,
  );

  if (!ops) {
    return {
      ok: false,
      error: { code: "DIFF_TOO_COMPLEX", side: "both" },
    };
  }

  const unifiedLines: DiffLine[] = [];
  const splitRows: SplitRow[] = [];
  const hunks: DiffHunk[] = [];

  let addedLines = 0;
  let removedLines = 0;
  let unchangedLines = 0;

  let i = 0;
  while (i < ops.length) {
    const current = ops[i];
    if (current.type === "unchanged") {
      const diffLine: DiffLine = {
        type: "unchanged",
        text: current.left.text,
        oldLineNumber: current.left.lineNumber,
        newLineNumber: current.right.lineNumber,
        hunkIndex: null,
      };
      const rightLine: DiffLine = {
        type: "unchanged",
        text: current.right.text,
        oldLineNumber: current.left.lineNumber,
        newLineNumber: current.right.lineNumber,
        hunkIndex: null,
      };
      unifiedLines.push(diffLine);
      splitRows.push({
        kind: "unchanged",
        left: diffLine,
        right: rightLine,
        hunkIndex: null,
      });
      unchangedLines += 1;
      i += 1;
      continue;
    }

    // Collect contiguous non-unchanged operations as a single Hunk
    const hunkIndex = hunks.length;
    const splitStartRow = splitRows.length;
    const unifiedStartLine = unifiedLines.length;
    const removedBatch: IndexedLine[] = [];
    const addedBatch: IndexedLine[] = [];

    while (i < ops.length && ops[i].type !== "unchanged") {
      const op = ops[i];
      if (op.type === "removed") {
        removedBatch.push(op.left);
      } else if (op.type === "added") {
        addedBatch.push(op.right);
      }
      i += 1;
    }

    const pairCount = Math.min(removedBatch.length, addedBatch.length);
    const removedDiffLines: DiffLine[] = [];
    const addedDiffLines: DiffLine[] = [];

    for (let r = 0; r < removedBatch.length; r += 1) {
      const item = removedBatch[r];
      removedDiffLines.push({
        type: "removed",
        text: item.text,
        oldLineNumber: item.lineNumber,
        newLineNumber: null,
        hunkIndex,
      });
    }

    for (let a = 0; a < addedBatch.length; a += 1) {
      const item = addedBatch[a];
      addedDiffLines.push({
        type: "added",
        text: item.text,
        oldLineNumber: null,
        newLineNumber: item.lineNumber,
        hunkIndex,
      });
    }

    // Compute inline diff for paired modified lines
    for (let p = 0; p < pairCount; p += 1) {
      const { leftSegments, rightSegments } = computeInlineDiff(
        removedDiffLines[p].text,
        addedDiffLines[p].text,
        options,
      );
      removedDiffLines[p].inlineSegments = leftSegments;
      addedDiffLines[p].inlineSegments = rightSegments;
    }

    // Emit unified lines: removed first, then added (standard Unified Diff order)
    const hunkLines: DiffLine[] = [...removedDiffLines, ...addedDiffLines];
    for (const line of hunkLines) {
      unifiedLines.push(line);
    }

    // Emit aligned Split View rows
    const maxBatch = Math.max(removedDiffLines.length, addedDiffLines.length);
    for (let row = 0; row < maxBatch; row += 1) {
      const leftLine =
        row < removedDiffLines.length ? removedDiffLines[row] : null;
      const rightLine =
        row < addedDiffLines.length ? addedDiffLines[row] : null;
      const kind =
        leftLine && rightLine ? "modified" : leftLine ? "removed" : "added";
      splitRows.push({
        kind,
        left: leftLine,
        right: rightLine,
        hunkIndex,
      });
    }

    removedLines += removedDiffLines.length;
    addedLines += addedDiffLines.length;

    const oldStart =
      removedDiffLines.length > 0
        ? (removedDiffLines[0].oldLineNumber ?? 1)
        : unifiedStartLine > 0
          ? (unifiedLines[unifiedStartLine - 1].oldLineNumber ?? 0)
          : 0;
    const newStart =
      addedDiffLines.length > 0
        ? (addedDiffLines[0].newLineNumber ?? 1)
        : unifiedStartLine > 0
          ? (unifiedLines[unifiedStartLine - 1].newLineNumber ?? 0)
          : 0;

    hunks.push({
      index: hunkIndex,
      oldStart,
      oldCount: removedDiffLines.length,
      newStart,
      newCount: addedDiffLines.length,
      splitStartRow,
      unifiedStartLine,
      lines: hunkLines,
    });
  }

  return {
    ok: true,
    result: {
      unifiedLines,
      splitRows,
      hunks,
      summary: {
        addedLines,
        removedLines,
        unchangedLines,
        hunkCount: hunks.length,
        isIdentical: addedLines === 0 && removedLines === 0,
        leftLineCount: leftLines.length,
        rightLineCount: rightLines.length,
        leftUtf8Bytes,
        rightUtf8Bytes,
      },
      options,
    },
  };
}
