/**
 * @file Input validation, slugification, TOC extraction, and bilingual text statistics
 * for T-12 Markdown Preview.
 */
import type {
  BlockNode,
  MarkdownErrorCode,
  MarkdownStats,
  TocItem,
} from "./types.ts";
import { MAX_MARKDOWN_INPUT_BYTES } from "./types.ts";

const utf8Encoder = new TextEncoder();

export function getUtf8ByteLength(text: string): number {
  return utf8Encoder.encode(text).byteLength;
}

/**
 * Find the first unpaired UTF-16 surrogate index (0-based), or -1 if valid Unicode.
 */
export function findUnpairedSurrogateIndex(text: string): number {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      if (i + 1 >= text.length) return i;
      const next = text.charCodeAt(i + 1);
      if (next < 0xdc00 || next > 0xdfff) return i;
      i++;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return i;
    }
  }
  return -1;
}

export function validateMarkdownInput(
  source: unknown,
  maxBytes: number = MAX_MARKDOWN_INPUT_BYTES,
):
  | { ok: true; source: string; bytes: number }
  | {
      ok: false;
      code: MarkdownErrorCode;
      maxBytes?: number;
      actualBytes?: number;
      position?: number;
    } {
  if (typeof source !== "string") {
    return { ok: false, code: "INVALID_INPUT" };
  }
  const unpaired = findUnpairedSurrogateIndex(source);
  if (unpaired !== -1) {
    return { ok: false, code: "UNPAIRED_SURROGATE", position: unpaired + 1 };
  }
  const bytes = getUtf8ByteLength(source);
  if (bytes > maxBytes) {
    return {
      ok: false,
      code: "INPUT_TOO_LARGE",
      maxBytes,
      actualBytes: bytes,
    };
  }
  return { ok: true, source, bytes };
}

/**
 * Normalize CRLF and CR line endings to LF for consistent parsing.
 */
export function normalizeLineEndings(text: string): string {
  return text.replace(/\r\n?/g, "\n");
}

/**
 * Count physical lines (CRLF, LF, CR normalized; trailing newline does not add an extra line).
 */
export function countLines(text: string): number {
  if (text.length === 0) return 0;
  const normalized = normalizeLineEndings(text);
  const trimmedTrailing = normalized.endsWith("\n")
    ? normalized.slice(0, -1)
    : normalized;
  if (trimmedTrailing.length === 0) {
    // Only newline characters
    return normalized.length;
  }
  let count = 1;
  for (let i = 0; i < trimmedTrailing.length; i++) {
    if (trimmedTrailing.charCodeAt(i) === 10) count++;
  }
  return count;
}

/**
 * Real-time Markdown document statistics supporting mixed CJK and Latin text.
 */
export function getMarkdownStats(markdown: string): MarkdownStats {
  if (!markdown) {
    return {
      words: 0,
      characters: 0,
      lines: 0,
      bytes: 0,
      readingTimeMinutes: 0,
    };
  }

  const bytes = getUtf8ByteLength(markdown);
  const lines = countLines(markdown);

  // Count Unicode code points for characters
  let characters = 0;
  for (let i = 0; i < markdown.length; i++) {
    const code = markdown.charCodeAt(i);
    characters++;
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < markdown.length) {
      const next = markdown.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) i++;
    }
  }

  // CJK characters count as 1 word each; contiguous Latin/digit sequences count as 1 word
  const cjkMatches = markdown.match(
    /[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af]/g,
  );
  const cjkCount = cjkMatches ? cjkMatches.length : 0;

  const nonCjkText = markdown.replace(
    /[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af]/g,
    " ",
  );
  const latinMatches = nonCjkText.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g);
  const latinCount = latinMatches ? latinMatches.length : 0;

  const words = cjkCount + latinCount;
  const readingTimeMinutes =
    words === 0 ? 0 : Math.max(1, Math.ceil(words / 250));

  return {
    words,
    characters,
    lines,
    bytes,
    readingTimeMinutes,
  };
}

/**
 * Deterministic GitHub-style heading slug generator (supports Unicode & CJK).
 */
export function createSlugger(): (text: string) => string {
  const counts = new Map<string, number>();

  return (rawText: string): string => {
    const base =
      rawText
        .trim()
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s-]/gu, "")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "") || "section";

    const seen = counts.get(base) ?? 0;
    counts.set(base, seen + 1);
    return seen === 0 ? base : `${base}-${seen}`;
  };
}

/**
 * Extract H1~H4 Table of Contents items from parsed AST blocks.
 */
export function extractTocFromAst(blocks: readonly BlockNode[]): TocItem[] {
  const toc: TocItem[] = [];

  const visit = (nodes: readonly BlockNode[]) => {
    for (const node of nodes) {
      if (node.type === "heading" && node.level <= 4) {
        toc.push({
          level: node.level as 1 | 2 | 3 | 4,
          text: node.text,
          id: node.id,
        });
      } else if (node.type === "blockquote") {
        visit(node.children);
      } else if (node.type === "list") {
        for (const item of node.items) {
          visit(item.children);
        }
      }
    }
  };

  visit(blocks);
  return toc;
}
