/**
 * @file Shared types, limits, and AST definitions for T-12 Markdown Preview (FEAT-T-12).
 *
 * Pure in-memory contract aligned with SRS-02 (FR-032, FR-033) and SDD-T12:
 * - Zero persistence, zero external network requests, zero raw HTML execution.
 * - Safe warning & error codes never embed raw user text.
 */

export const MAX_MARKDOWN_INPUT_BYTES = 5 * 1024 * 1024; // 5 MiB (A-013)

export const MARKDOWN_PREVIEW_LIMITS = {
  maxInputBytes: MAX_MARKDOWN_INPUT_BYTES,
} as const;

export type MarkdownErrorCode =
  | "INVALID_INPUT"
  | "INPUT_TOO_LARGE"
  | "UNPAIRED_SURROGATE";

export type MarkdownWarningCode =
  | "RAW_HTML_ESCAPED"
  | "UNSAFE_LINK_BLOCKED"
  | "UNSAFE_IMAGE_BLOCKED"
  | "EXTERNAL_IMAGE_BLOCKED";

export type TableAlign = "left" | "center" | "right" | null;

export interface TocItem {
  level: 1 | 2 | 3 | 4;
  text: string;
  id: string;
}

export interface MarkdownStats {
  words: number;
  characters: number;
  lines: number;
  bytes: number;
  readingTimeMinutes: number;
}

export type InlineNode =
  | { type: "text"; value: string }
  | { type: "code"; value: string }
  | { type: "strong"; children: InlineNode[] }
  | { type: "em"; children: InlineNode[] }
  | { type: "del"; children: InlineNode[] }
  | { type: "br" }
  | {
      type: "link";
      href: string | null;
      external: boolean;
      blocked: boolean;
      title?: string;
      children: InlineNode[];
    }
  | {
      type: "image";
      src: string | null;
      alt: string;
      title?: string;
      blockedReason: "external" | "unsafe" | null;
      originalUrl?: string;
    };

export interface ListItemNode {
  checked: boolean | null; // null = normal item, boolean = GFM task list item
  children: BlockNode[];
}

export type BlockNode =
  | {
      type: "heading";
      level: 1 | 2 | 3 | 4 | 5 | 6;
      id: string;
      text: string;
      children: InlineNode[];
    }
  | {
      type: "paragraph";
      children: InlineNode[];
    }
  | {
      type: "code";
      language: string;
      value: string;
    }
  | {
      type: "blockquote";
      children: BlockNode[];
    }
  | {
      type: "list";
      ordered: boolean;
      start: number;
      items: ListItemNode[];
    }
  | {
      type: "table";
      alignments: TableAlign[];
      headers: InlineNode[][];
      rows: InlineNode[][][];
    }
  | {
      type: "hr";
    };

export interface MarkdownPreviewSuccess {
  ok: true;
  ast: BlockNode[];
  sanitizedHtml: string;
  toc: TocItem[];
  stats: MarkdownStats;
  warnings: MarkdownWarningCode[];
}

export interface MarkdownPreviewFailure {
  ok: false;
  error: {
    code: MarkdownErrorCode;
    maxBytes?: number;
    actualBytes?: number;
    position?: number;
  };
}

export type MarkdownPreviewOutcome =
  | MarkdownPreviewSuccess
  | MarkdownPreviewFailure;
