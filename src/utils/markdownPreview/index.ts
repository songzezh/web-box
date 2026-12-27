/**
 * @file Public barrel for T-12 Markdown Preview core engine (FEAT-T-12).
 *
 * Pure functions decoupled from React UI:
 * - `previewMarkdown(source)` — validates input, parses CommonMark + GFM AST,
 *   sanitizes HTML, extracts TOC & stats, and returns safe warnings.
 * - `renderMarkdownToHtml(markdown)` — convenience sanitized HTML renderer.
 * - `extractToc(markdown)` — extracts H1~H4 headings with stable anchor IDs.
 * - `getMarkdownStats(markdown)` — word, char, line, byte & reading time stats.
 * - `buildStandaloneHtml(renderedHtml, title)` — offline standalone HTML exporter.
 * - `sanitizeHtml(html)` — defense-in-depth strict allowlist HTML sanitizer.
 */
import type {
  MarkdownPreviewOutcome,
  TocItem,
} from "./types.ts";
import { MAX_MARKDOWN_INPUT_BYTES } from "./types.ts";
import {
  extractTocFromAst,
  getMarkdownStats,
  validateMarkdownInput,
} from "./analysis.ts";
import { parseMarkdownToAst } from "./parser.ts";
import { renderAstToSafeHtml } from "./sanitizer.ts";

export {
  MAX_MARKDOWN_INPUT_BYTES,
  MARKDOWN_PREVIEW_LIMITS,
  type BlockNode,
  type InlineNode,
  type ListItemNode,
  type MarkdownErrorCode,
  type MarkdownPreviewFailure,
  type MarkdownPreviewOutcome,
  type MarkdownPreviewSuccess,
  type MarkdownStats,
  type MarkdownWarningCode,
  type TableAlign,
  type TocItem,
} from "./types.ts";

export {
  countLines,
  createSlugger,
  extractTocFromAst,
  findUnpairedSurrogateIndex,
  getMarkdownStats,
  getUtf8ByteLength,
  normalizeLineEndings,
  validateMarkdownInput,
} from "./analysis.ts";

export {
  evaluateImageUrl,
  evaluateLinkUrl,
  inlineNodesToPlainText,
  parseInlines,
  parseMarkdownToAst,
} from "./parser.ts";

export {
  buildStandaloneHtml,
  escapeHtml,
  renderAstToSafeHtml,
  sanitizeHtml,
} from "./sanitizer.ts";

/**
 * Full pipeline: validate -> parse CommonMark + GFM AST -> sanitize HTML -> TOC & stats.
 */
export function previewMarkdown(
  source: unknown,
  maxBytes: number = MAX_MARKDOWN_INPUT_BYTES,
): MarkdownPreviewOutcome {
  const checked = validateMarkdownInput(source, maxBytes);
  if (!checked.ok) {
    return {
      ok: false,
      error: {
        code: checked.code,
        maxBytes: checked.maxBytes,
        actualBytes: checked.actualBytes,
        position: checked.position,
      },
    };
  }

  if (checked.source.length === 0) {
    return {
      ok: true,
      ast: [],
      sanitizedHtml: "",
      toc: [],
      stats: getMarkdownStats(""),
      warnings: [],
    };
  }

  const { ast, warnings } = parseMarkdownToAst(checked.source);
  const sanitizedHtml = renderAstToSafeHtml(ast);
  const toc = extractTocFromAst(ast);
  const stats = getMarkdownStats(checked.source);

  return {
    ok: true,
    ast,
    sanitizedHtml,
    toc,
    stats,
    warnings,
  };
}

/**
 * Convenience function: parse Markdown and return strictly sanitized HTML string.
 */
export function renderMarkdownToHtml(markdown: string): string {
  const outcome = previewMarkdown(markdown);
  return outcome.ok ? outcome.sanitizedHtml : "";
}

/**
 * Extract H1~H4 Table of Contents directly from a Markdown string.
 */
export function extractToc(markdown: string): TocItem[] {
  const checked = validateMarkdownInput(markdown);
  if (!checked.ok || checked.source.length === 0) return [];
  const { ast } = parseMarkdownToAst(checked.source);
  return extractTocFromAst(ast);
}
