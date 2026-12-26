/**
 * @file Standard Unified Diff (.patch / .diff) serializer for T-13 Text Diff.
 *
 * Emits standard headers (`--- Original`, `+++ Modified`), merged context hunks
 * (`@@ -a,b +c,d @@`), and space/`-`/`+` line prefixes.
 */
import type { DiffLine, DiffResult, UnifiedPatchOptions } from "./types.ts";

interface ContextHunkRange {
  start: number;
  end: number;
}

function formatHunkRange(start: number, count: number): string {
  if (count === 1) return `${start}`;
  return `${start},${count}`;
}

/**
 * Serialize a computed `DiffResult` into a standard Unified Diff patch string.
 * Returns an empty string when there are no differences.
 */
export function exportUnifiedDiff(
  result: DiffResult,
  patchOptions: UnifiedPatchOptions = {},
): string {
  if (result.summary.isIdentical || result.hunks.length === 0) {
    return "";
  }

  const oldHeader = patchOptions.oldHeader ?? "Original";
  const newHeader = patchOptions.newHeader ?? "Modified";
  const contextLines = Math.max(0, patchOptions.contextLines ?? 3);
  const lines = result.unifiedLines;

  // Build index windows around each change line and merge overlapping windows
  const windows: ContextHunkRange[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].type === "unchanged") continue;
    const start = Math.max(0, i - contextLines);
    const end = Math.min(lines.length - 1, i + contextLines);
    const prev = windows[windows.length - 1];
    if (prev && start <= prev.end + 1) {
      prev.end = Math.max(prev.end, end);
    } else {
      windows.push({ start, end });
    }
  }

  const output: string[] = [`--- ${oldHeader}`, `+++ ${newHeader}`];

  for (const win of windows) {
    const slice: DiffLine[] = lines.slice(win.start, win.end + 1);

    let oldCount = 0;
    let newCount = 0;
    let firstOld: number | null = null;
    let firstNew: number | null = null;

    for (const line of slice) {
      if (line.type === "unchanged" || line.type === "removed") {
        oldCount += 1;
        if (firstOld === null && line.oldLineNumber !== null) {
          firstOld = line.oldLineNumber;
        }
      }
      if (line.type === "unchanged" || line.type === "added") {
        newCount += 1;
        if (firstNew === null && line.newLineNumber !== null) {
          firstNew = line.newLineNumber;
        }
      }
    }

    // Standard Unified Diff convention: when a side has 0 lines in the hunk, start is 0
    // (or the preceding line number if inserting after existing lines).
    let oldStart = firstOld ?? 0;
    if (oldCount === 0 && win.start > 0) {
      const prevLine = lines[win.start - 1];
      oldStart = prevLine.oldLineNumber ?? 0;
    }

    let newStart = firstNew ?? 0;
    if (newCount === 0 && win.start > 0) {
      const prevLine = lines[win.start - 1];
      newStart = prevLine.newLineNumber ?? 0;
    }

    output.push(
      `@@ -${formatHunkRange(oldStart, oldCount)} +${formatHunkRange(newStart, newCount)} @@`,
    );

    for (const line of slice) {
      const prefix =
        line.type === "added" ? "+" : line.type === "removed" ? "-" : " ";
      output.push(`${prefix}${line.text}`);
    }
  }

  return `${output.join("\n")}\n`;
}
