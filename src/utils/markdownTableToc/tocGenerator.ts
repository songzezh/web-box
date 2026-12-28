/**
 * @file Pure TypeScript Markdown TOC (Table of Contents) engine for T-24 (FEAT-T-24).
 *
 * Capabilities:
 * - Accurate line-by-line ATX heading extraction (`#`..`######`) that strictly skips
 *   fenced code blocks (``` and ~~~ of arbitrary length >= 3).
 * - Inline Markdown stripping for clean display text (links, images, inline code, emphasis).
 * - GitHub-style Unicode/CJK anchor slugification with deterministic duplicate suffixing
 *   (`summary`, `summary-1`, `summary-2`).
 * - Configurable heading level range (minLevel..maxLevel) with automatic top-level indent
 *   normalization, list markers (`-`, `*`, `1.`), 2/4-space indentation, and optional link toggle.
 * - Full-document TOC insertion supporting `<!-- TOC -->` placeholder replacement.
 */
import {
  MAX_MARKDOWN_TABLE_TOC_BYTES,
  countPhysicalLines,
  validateTextInput,
  type HeadingLevel,
  type TocGenerateOptions,
  type TocGenerateOutcome,
  type TocHeading,
} from "./types.ts";

/**
 * Strip common inline Markdown formatting from a heading line to obtain clean display text.
 */
export function cleanHeadingDisplayText(raw: string): string {
  let text = raw.trim();
  // Strip optional closing ATX hashes: `## Title ##` -> `Title`
  text = text.replace(/\s+#+\s*$/, "").trim();
  // Images: ![alt](url) -> alt
  text = text.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1");
  // Inline links: [label](url) -> label
  text = text.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
  // Reference links: [label][ref] -> label
  text = text.replace(/\[([^\]]+)\]\[[^\]]*\]/g, "$1");
  // Inline code spans: `code` -> code
  text = text.replace(/`([^`]+)`/g, "$1");
  // Bold / italic / strikethrough markers
  text = text.replace(/(\*\*|__|~~)(.*?)\1/g, "$2");
  text = text.replace(/(\*|_)(.*?)\1/g, "$2");
  // Unescape backslash-escaped punctuation
  text = text.replace(/\\([\\`*_{}[\]()#+\-.!|])/g, "$1");
  return text.trim();
}

/**
 * Create a deterministic GitHub-style heading slugger supporting Unicode & CJK characters
 * and incremental deduplication (`summary`, `summary-1`, `summary-2`).
 */
export function createGithubSlugger(): (text: string) => string {
  const counts = new Map<string, number>();

  return (headingText: string): string => {
    const base =
      headingText
        .trim()
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s_-]/gu, "")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "") || "section";

    const seen = counts.get(base) ?? 0;
    counts.set(base, seen + 1);
    return seen === 0 ? base : `${base}-${seen}`;
  };
}

/**
 * Extract all ATX headings (`#` ~ `######`) from Markdown text while accurately skipping
 * fenced code blocks (``` or ~~~ of any length >= 3).
 */
export function extractHeadings(markdown: string): TocHeading[] {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const slugger = createGithubSlugger();
  const headings: TocHeading[] = [];

  let activeFenceChar: "`" | "~" | null = null;
  let activeFenceLen = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Check for fenced code block opening/closing (up to 3 leading spaces per CommonMark)
    const fenceMatch = line.match(/^[ ]{0,3}(`{3,}|~{3,})(.*)$/);
    if (fenceMatch) {
      const fenceSeq = fenceMatch[1];
      const fenceChar = fenceSeq[0] as "`" | "~";
      const fenceLen = fenceSeq.length;
      const rest = fenceMatch[2];

      if (activeFenceChar === null) {
        // Opening backtick fence cannot contain backticks in info string
        if (fenceChar === "~" || !rest.includes("`")) {
          activeFenceChar = fenceChar;
          activeFenceLen = fenceLen;
          continue;
        }
      } else if (
        fenceChar === activeFenceChar &&
        fenceLen >= activeFenceLen &&
        rest.trim().length === 0
      ) {
        activeFenceChar = null;
        activeFenceLen = 0;
        continue;
      }
    }

    if (activeFenceChar !== null) {
      continue;
    }

    // Match CommonMark ATX heading: up to 3 leading spaces, 1..6 #, followed by space/tab or EOL
    const headingMatch = line.match(/^[ ]{0,3}(#{1,6})(?:[ \t]+(.*)|[ \t]*)$/);
    if (!headingMatch) continue;

    const level = headingMatch[1].length as HeadingLevel;
    const rawText = (headingMatch[2] ?? "").trim();
    const text = cleanHeadingDisplayText(rawText);
    if (!text) continue;

    const slug = slugger(text);
    headings.push({
      level,
      text,
      rawText,
      slug,
      line: i + 1,
    });
  }

  return headings;
}

/**
 * Generate a Markdown Table of Contents (TOC) from Markdown source text.
 */
export function generateMarkdownToc(
  input: unknown,
  options: TocGenerateOptions = {},
): TocGenerateOutcome {
  const maxBytes = options.maxBytes ?? MAX_MARKDOWN_TABLE_TOC_BYTES;
  const validated = validateTextInput(input, maxBytes);
  if (!validated.ok) return validated;

  const minLevel = options.minLevel ?? 1;
  const maxLevel = options.maxLevel ?? 3;
  const listStyle = options.listStyle ?? "-";
  const indentSize = options.indentSize ?? 2;
  const includeLinks = options.includeLinks ?? true;

  if (
    minLevel < 1 ||
    minLevel > 6 ||
    maxLevel < 1 ||
    maxLevel > 6 ||
    minLevel > maxLevel
  ) {
    return {
      ok: false,
      error: { code: "INVALID_HEADING_RANGE" },
    };
  }

  const source = validated.text;
  const lineCount = countPhysicalLines(source);
  const allHeadings = extractHeadings(source);
  const filtered = allHeadings.filter(
    (h) => h.level >= minLevel && h.level <= maxLevel,
  );

  if (filtered.length === 0) {
    return {
      ok: true,
      markdown: "",
      headings: [],
      allHeadingCount: allHeadings.length,
      anchors: [],
      lineCount,
      warnings: [],
    };
  }

  // Normalize top-level indentation to the highest (smallest number) heading level present
  const baseLevel = filtered.reduce(
    (min, h) => (h.level < min ? h.level : min),
    filtered[0].level,
  );

  const lines = filtered.map((heading) => {
    const depth = Math.max(0, heading.level - baseLevel);
    const indent = " ".repeat(depth * indentSize);
    const label = includeLinks
      ? `[${heading.text}](#${heading.slug})`
      : heading.text;
    return `${indent}${listStyle} ${label}`;
  });

  return {
    ok: true,
    markdown: lines.join("\n"),
    headings: filtered,
    allHeadingCount: allHeadings.length,
    anchors: filtered.map((h) => h.slug),
    lineCount,
    warnings: [],
  };
}

/**
 * Insert generated TOC Markdown into a source Markdown document.
 * - If `<!-- TOC -->...<!-- /TOC -->` exists, replaces the block in place.
 * - Else if `<!-- TOC -->` exists, replaces the placeholder with the TOC.
 * - Otherwise prepends the TOC at the top of the document.
 */
export function insertTocIntoMarkdown(
  sourceMarkdown: string,
  tocMarkdown: string,
): string {
  if (!tocMarkdown.trim()) return sourceMarkdown;

  const blockPattern = /<!--\s*TOC\s*-->[\s\S]*?<!--\s*\/TOC\s*-->/i;
  if (blockPattern.test(sourceMarkdown)) {
    return sourceMarkdown.replace(
      blockPattern,
      `<!-- TOC -->\n${tocMarkdown}\n<!-- /TOC -->`,
    );
  }

  const singlePlaceholder = /<!--\s*TOC\s*-->/i;
  if (singlePlaceholder.test(sourceMarkdown)) {
    return sourceMarkdown.replace(singlePlaceholder, tocMarkdown);
  }

  if (!sourceMarkdown.trim()) {
    return tocMarkdown;
  }

  return `${tocMarkdown}\n\n${sourceMarkdown}`;
}
