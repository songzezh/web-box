/**
 * @file Pure TypeScript CommonMark + GFM parser producing a safe, typed AST.
 *
 * Security guarantees (SDD-T12 / FR-032 / FR-033):
 * - Raw HTML tags are never parsed as executable DOM nodes; they remain escaped literal text
 *   and emit a safe `RAW_HTML_ESCAPED` warning code.
 * - Links are protocol-filtered against an explicit allowlist (`https:`, `http:`, `mailto:`,
 *   fragment `#`, or relative paths). `javascript:`, `vbscript:`, `data:`, etc. are blocked.
 * - External images (`http:` / `https:`) are never auto-fetched; they emit an
 *   `EXTERNAL_IMAGE_BLOCKED` warning and render as safe non-fetching placeholders.
 */
import type {
  BlockNode,
  InlineNode,
  ListItemNode,
  MarkdownWarningCode,
  TableAlign,
} from "./types.ts";
import { createSlugger, normalizeLineEndings } from "./analysis.ts";

interface ParseContext {
  slugify: (text: string) => string;
  warnings: Set<MarkdownWarningCode>;
}

const RAW_HTML_TAG_PATTERN =
  /<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s[^<>]*)?\/?>|<!--[\s\S]*?-->/;

/**
 * Validate link URL against safe protocol allowlist.
 */
export function evaluateLinkUrl(rawUrl: string): {
  href: string | null;
  external: boolean;
  blocked: boolean;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { href: null, external: false, blocked: false };
  }

  // Strip ASCII control characters and whitespace when inspecting scheme
  // eslint-disable-next-line no-control-regex
  const normalizedSchemeProbe = trimmed.replace(/[\u0000-\u0020\u007f]+/g, "");

  if (
    trimmed.startsWith("#") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("./") ||
    trimmed.startsWith("../")
  ) {
    // Reject protocol-relative URLs like //evil.example
    if (trimmed.startsWith("//")) {
      return { href: null, external: false, blocked: true };
    }
    return { href: trimmed, external: false, blocked: false };
  }

  const schemeMatch = normalizedSchemeProbe.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/);
  if (!schemeMatch) {
    // Relative path without leading slash (e.g. docs/guide.md)
    return { href: trimmed, external: false, blocked: false };
  }

  const scheme = schemeMatch[1].toLowerCase();
  if (scheme === "https" || scheme === "http") {
    return { href: trimmed, external: true, blocked: false };
  }
  if (scheme === "mailto") {
    return { href: trimmed, external: false, blocked: false };
  }

  return { href: null, external: false, blocked: true };
}

/**
 * Validate image URL:
 * - Block dangerous schemes (`javascript:`, `vbscript:`, `data:image/svg+xml`, `data:text/html`, etc.).
 * - Block automatic external image requests (`http:`, `https:`, protocol-relative `//`) per SDD-T12.
 * - Allow only safe local relative paths or safe raster `data:image/(png|jpeg|jpg|gif|webp);base64,...`.
 */
export function evaluateImageUrl(rawUrl: string): {
  src: string | null;
  blockedReason: "external" | "unsafe" | null;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { src: null, blockedReason: "unsafe" };
  }

  // eslint-disable-next-line no-control-regex
  const normalized = trimmed.replace(/[\u0000-\u0020\u007f]+/g, "");

  if (trimmed.startsWith("//")) {
    return { src: null, blockedReason: "external" };
  }

  const schemeMatch = normalized.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/);
  if (!schemeMatch) {
    return { src: trimmed, blockedReason: null };
  }

  const scheme = schemeMatch[1].toLowerCase();
  if (scheme === "http" || scheme === "https") {
    return { src: null, blockedReason: "external" };
  }

  if (scheme === "data") {
    if (
      /^data:image\/(png|jpeg|jpg|gif|webp);base64,[A-Za-z0-9+/=]+$/i.test(
        normalized,
      )
    ) {
      return { src: trimmed, blockedReason: null };
    }
    return { src: null, blockedReason: "unsafe" };
  }

  return { src: null, blockedReason: "unsafe" };
}

/**
 * Extract plain text from inline AST nodes (used for heading TOC text & slug generation).
 */
export function inlineNodesToPlainText(nodes: readonly InlineNode[]): string {
  let out = "";
  for (const node of nodes) {
    switch (node.type) {
      case "text":
      case "code":
        out += node.value;
        break;
      case "br":
        out += " ";
        break;
      case "image":
        out += node.alt;
        break;
      case "strong":
      case "em":
      case "del":
      case "link":
        out += inlineNodesToPlainText(node.children);
        break;
    }
  }
  return out;
}

/**
 * Find closing delimiter for inline link/image destination `(url "title")`,
 * supporting one level of balanced parentheses inside the URL.
 */
function parseLinkDestination(
  text: string,
  startIdx: number,
): { url: string; title?: string; endIdx: number } | null {
  if (text[startIdx] !== "(") return null;
  let i = startIdx + 1;
  while (i < text.length && (text[i] === " " || text[i] === "\t")) i++;

  let url: string;
  if (text[i] === "<") {
    const closeAngle = text.indexOf(">", i + 1);
    if (closeAngle === -1) return null;
    url = text.slice(i + 1, closeAngle);
    i = closeAngle + 1;
  } else {
    let depth = 0;
    const urlStart = i;
    while (i < text.length) {
      const ch = text[i];
      if (ch === "\\" && i + 1 < text.length) {
        i += 2;
        continue;
      }
      if (ch === "(") {
        depth++;
      } else if (ch === ")") {
        if (depth === 0) break;
        depth--;
      } else if (ch === " " || ch === "\t" || ch === "\n") {
        break;
      }
      i++;
    }
    url = text.slice(urlStart, i).replace(/\\([()\\])/g, "$1");
  }

  while (i < text.length && (text[i] === " " || text[i] === "\t")) i++;

  let title: string | undefined;
  if (text[i] === '"' || text[i] === "'") {
    const quote = text[i];
    i++;
    const titleStart = i;
    while (i < text.length && text[i] !== quote) {
      if (text[i] === "\\" && i + 1 < text.length) {
        i += 2;
        continue;
      }
      i++;
    }
    if (i >= text.length) return null;
    title = text.slice(titleStart, i);
    i++;
    while (i < text.length && (text[i] === " " || text[i] === "\t")) i++;
  }

  if (text[i] !== ")") return null;
  return { url, title, endIdx: i + 1 };
}

/**
 * Find matching closing bracket `]` accounting for nested brackets and escapes.
 */
function findClosingBracket(text: string, openIdx: number): number {
  let depth = 0;
  for (let i = openIdx; i < text.length; i++) {
    const ch = text[i];
    if (ch === "\\" && i + 1 < text.length) {
      i++;
      continue;
    }
    if (ch === "`") {
      // Skip inline code span inside brackets
      let ticks = 1;
      while (text[i + ticks] === "`") ticks++;
      const closeTick = text.indexOf("`".repeat(ticks), i + ticks);
      if (closeTick !== -1) {
        i = closeTick + ticks - 1;
        continue;
      }
    }
    if (ch === "[") depth++;
    else if (ch === "]") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/**
 * Parse inline Markdown + GFM constructs into safe InlineNode[].
 */
export function parseInlines(text: string, ctx: ParseContext): InlineNode[] {
  if (!text) return [];
  const nodes: InlineNode[] = [];

  const pushText = (val: string) => {
    if (!val) return;
    if (RAW_HTML_TAG_PATTERN.test(val)) {
      ctx.warnings.add("RAW_HTML_ESCAPED");
    }
    const prev = nodes[nodes.length - 1];
    if (prev && prev.type === "text") {
      prev.value += val;
    } else {
      nodes.push({ type: "text", value: val });
    }
  };

  let i = 0;
  while (i < text.length) {
    const ch = text[i];

    // Hard line break: two spaces + \n, or backslash + \n
    if (ch === "\n") {
      const prev = nodes[nodes.length - 1];
      if (prev && prev.type === "text" && prev.value.endsWith("  ")) {
        prev.value = prev.value.replace(/ +$/, "");
        nodes.push({ type: "br" });
      } else {
        pushText("\n");
      }
      i++;
      continue;
    }

    // Backslash escape
    if (ch === "\\" && i + 1 < text.length) {
      const next = text[i + 1];
      if (next === "\n") {
        nodes.push({ type: "br" });
        i += 2;
        continue;
      }
      if (/[\\`*_{}[\]()#+\-.!~|<>]/.test(next)) {
        pushText(next);
        i += 2;
        continue;
      }
    }

    // Inline code span
    if (ch === "`") {
      let tickCount = 1;
      while (text[i + tickCount] === "`") tickCount++;
      const delim = "`".repeat(tickCount);
      const closeIdx = text.indexOf(delim, i + tickCount);
      if (closeIdx !== -1) {
        let codeVal = text.slice(i + tickCount, closeIdx);
        if (
          codeVal.length >= 2 &&
          codeVal.startsWith(" ") &&
          codeVal.endsWith(" ") &&
          codeVal.trim().length > 0
        ) {
          codeVal = codeVal.slice(1, -1);
        }
        nodes.push({ type: "code", value: codeVal });
        i = closeIdx + tickCount;
        continue;
      }
      pushText(delim);
      i += tickCount;
      continue;
    }

    // Image: ![alt](url "title")
    if (ch === "!" && text[i + 1] === "[") {
      const closeBracket = findClosingBracket(text, i + 1);
      if (closeBracket !== -1 && text[closeBracket + 1] === "(") {
        const dest = parseLinkDestination(text, closeBracket + 1);
        if (dest) {
          const alt = text.slice(i + 2, closeBracket);
          const evaluated = evaluateImageUrl(dest.url);
          if (evaluated.blockedReason === "external") {
            ctx.warnings.add("EXTERNAL_IMAGE_BLOCKED");
          } else if (evaluated.blockedReason === "unsafe") {
            ctx.warnings.add("UNSAFE_IMAGE_BLOCKED");
          }
          nodes.push({
            type: "image",
            src: evaluated.src,
            alt,
            title: dest.title,
            blockedReason: evaluated.blockedReason,
            originalUrl: dest.url.trim(),
          });
          i = dest.endIdx;
          continue;
        }
      }
    }

    // Link: [label](url "title")
    if (ch === "[") {
      const closeBracket = findClosingBracket(text, i);
      if (closeBracket !== -1 && text[closeBracket + 1] === "(") {
        const dest = parseLinkDestination(text, closeBracket + 1);
        if (dest) {
          const labelRaw = text.slice(i + 1, closeBracket);
          const evaluated = evaluateLinkUrl(dest.url);
          if (evaluated.blocked) {
            ctx.warnings.add("UNSAFE_LINK_BLOCKED");
          }
          nodes.push({
            type: "link",
            href: evaluated.href,
            external: evaluated.external,
            blocked: evaluated.blocked,
            title: dest.title,
            children: parseInlines(labelRaw, ctx),
          });
          i = dest.endIdx;
          continue;
        }
      }
    }

    // Autolink <https://...> or <mailto:...> or raw HTML tag detection
    if (ch === "<") {
      const closeAngle = text.indexOf(">", i + 1);
      if (closeAngle !== -1) {
        const inside = text.slice(i + 1, closeAngle);
        if (/^https?:\/\/[^\s<>]+$/i.test(inside)) {
          nodes.push({
            type: "link",
            href: inside,
            external: true,
            blocked: false,
            children: [{ type: "text", value: inside }],
          });
          i = closeAngle + 1;
          continue;
        }
        if (/^mailto:[^\s<>@]+@[^\s<>@]+$/i.test(inside)) {
          nodes.push({
            type: "link",
            href: inside,
            external: false,
            blocked: false,
            children: [{ type: "text", value: inside.slice(7) }],
          });
          i = closeAngle + 1;
          continue;
        }
        if (/^(?:javascript|vbscript|data):/i.test(inside)) {
          ctx.warnings.add("UNSAFE_LINK_BLOCKED");
          pushText(text.slice(i, closeAngle + 1));
          i = closeAngle + 1;
          continue;
        }
        // Raw HTML tag: keep as literal escaped text and flag warning
        if (/^\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s[^<>]*)?\/?$/.test(inside)) {
          ctx.warnings.add("RAW_HTML_ESCAPED");
          pushText(text.slice(i, closeAngle + 1));
          i = closeAngle + 1;
          continue;
        }
      }
    }

    // GFM Strikethrough ~~text~~
    if (ch === "~" && text[i + 1] === "~") {
      const closeIdx = text.indexOf("~~", i + 2);
      if (closeIdx !== -1 && closeIdx > i + 2) {
        const inner = text.slice(i + 2, closeIdx);
        nodes.push({
          type: "del",
          children: parseInlines(inner, ctx),
        });
        i = closeIdx + 2;
        continue;
      }
    }

    // Bold + Italic ***text*** or ___text___
    if (
      (ch === "*" || ch === "_") &&
      text[i + 1] === ch &&
      text[i + 2] === ch
    ) {
      const delim = ch.repeat(3);
      const closeIdx = text.indexOf(delim, i + 3);
      if (closeIdx !== -1 && closeIdx > i + 3) {
        const inner = text.slice(i + 3, closeIdx);
        nodes.push({
          type: "strong",
          children: [{ type: "em", children: parseInlines(inner, ctx) }],
        });
        i = closeIdx + 3;
        continue;
      }
    }

    // Bold **text** or __text__
    if ((ch === "*" || ch === "_") && text[i + 1] === ch) {
      const delim = ch + ch;
      const closeIdx = text.indexOf(delim, i + 2);
      if (closeIdx !== -1 && closeIdx > i + 2) {
        const inner = text.slice(i + 2, closeIdx);
        if (inner.trim().length > 0) {
          nodes.push({
            type: "strong",
            children: parseInlines(inner, ctx),
          });
          i = closeIdx + 2;
          continue;
        }
      }
    }

    // Italic *text* or _text_
    if (ch === "*" || ch === "_") {
      // Avoid intraword underscores like snake_case_var
      const prevChar = i > 0 ? text[i - 1] : "";
      const isIntrawordUnderscore =
        ch === "_" && /[A-Za-z0-9]/.test(prevChar);
      if (!isIntrawordUnderscore && text[i + 1] !== " " && text[i + 1] !== ch) {
        let closeIdx = -1;
        for (let j = i + 1; j < text.length; j++) {
          if (text[j] === "\\" && j + 1 < text.length) {
            j++;
            continue;
          }
          if (text[j] === ch && text[j - 1] !== " ") {
            if (ch === "_" && /[A-Za-z0-9]/.test(text[j + 1] ?? "")) {
              continue;
            }
            closeIdx = j;
            break;
          }
        }
        if (closeIdx !== -1 && closeIdx > i + 1) {
          const inner = text.slice(i + 1, closeIdx);
          nodes.push({
            type: "em",
            children: parseInlines(inner, ctx),
          });
          i = closeIdx + 1;
          continue;
        }
      }
    }

    // GFM bare autolink (https://... or http://...)
    if (
      (ch === "h" || ch === "H") &&
      (i === 0 || /[\s([{'"]/.test(text[i - 1]))
    ) {
      const slice = text.slice(i);
      const urlMatch = slice.match(/^https?:\/\/[^\s<>()]+/i);
      if (urlMatch) {
        let matched = urlMatch[0];
        // Strip trailing punctuation commonly following a bare URL
        while (/[.,;:!?]$/.test(matched)) {
          matched = matched.slice(0, -1);
        }
        nodes.push({
          type: "link",
          href: matched,
          external: true,
          blocked: false,
          children: [{ type: "text", value: matched }],
        });
        i += matched.length;
        continue;
      }
    }

    pushText(ch);
    i++;
  }

  return nodes;
}

/**
 * Split a GFM table row into raw cell strings, respecting escaped pipes `\|` and inline code.
 */
function splitTableRow(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|") && !trimmed.endsWith("\\|")) {
    trimmed = trimmed.slice(0, -1);
  }

  const cells: string[] = [];
  let current = "";
  let inCode = false;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === "`") {
      inCode = !inCode;
      current += ch;
      continue;
    }
    if (!inCode && ch === "\\" && trimmed[i + 1] === "|") {
      current += "|";
      i++;
      continue;
    }
    if (!inCode && ch === "|") {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

/**
 * Parse GFM table alignment delimiter line (e.g. `| :--- | :---: | ---: |`).
 */
function parseTableDelimiterRow(line: string): TableAlign[] | null {
  if (!line.includes("|") && !/^[\s:-]+$/.test(line)) return null;
  const cells = splitTableRow(line);
  if (cells.length === 0) return null;

  const alignments: TableAlign[] = [];
  for (const cell of cells) {
    const c = cell.trim();
    if (!/^:?-{1,}:?$/.test(c)) return null;
    const left = c.startsWith(":");
    const right = c.endsWith(":");
    if (left && right) alignments.push("center");
    else if (right) alignments.push("right");
    else if (left) alignments.push("left");
    else alignments.push(null);
  }
  return alignments;
}

function isHorizontalRule(line: string): boolean {
  return /^\s{0,3}(?:(\*[ \t]*){3,}|(-[ \t]*){3,}|(_[ \t]*){3,})$/.test(line);
}

function matchAtxHeading(line: string): { level: 1 | 2 | 3 | 4 | 5 | 6; raw: string } | null {
  const m = line.match(/^\s{0,3}(#{1,6})(?:[ \t]+(.*?))?[ \t]*#*$/);
  if (!m) return null;
  return {
    level: m[1].length as 1 | 2 | 3 | 4 | 5 | 6,
    raw: (m[2] ?? "").trim(),
  };
}

function matchFenceOpen(
  line: string,
): { marker: string; length: number; language: string } | null {
  const m = line.match(/^\s{0,3}(`{3,}|~{3,})([^\n]*)$/);
  if (!m) return null;
  const fence = m[1];
  const info = m[2].trim();
  // Backtick info string cannot contain backticks
  if (fence[0] === "`" && info.includes("`")) return null;
  const language = info.split(/\s+/)[0] ?? "";
  return { marker: fence[0], length: fence.length, language };
}

function matchListLine(line: string): {
  indent: number;
  ordered: boolean;
  start: number;
  markerLen: number;
  content: string;
} | null {
  const unordered = line.match(/^([ \t]*)([-+*])[ \t]+(.*)$/);
  if (unordered) {
    const indent = unordered[1].replace(/\t/g, "  ").length;
    return {
      indent,
      ordered: false,
      start: 1,
      markerLen: unordered[2].length + 1,
      content: unordered[3],
    };
  }
  const ordered = line.match(/^([ \t]*)(\d{1,9})([.)])[ \t]+(.*)$/);
  if (ordered) {
    const indent = ordered[1].replace(/\t/g, "  ").length;
    return {
      indent,
      ordered: true,
      start: Number.parseInt(ordered[2], 10),
      markerLen: ordered[2].length + 2,
      content: ordered[4],
    };
  }
  return null;
}

function isBlockStart(lines: string[], idx: number): boolean {
  const line = lines[idx];
  if (line.trim() === "") return true;
  if (matchAtxHeading(line)) return true;
  if (matchFenceOpen(line)) return true;
  if (isHorizontalRule(line)) return true;
  if (/^\s{0,3}>/.test(line)) return true;
  if (matchListLine(line)) return true;
  // GFM Table lookahead
  if (
    line.includes("|") &&
    idx + 1 < lines.length &&
    parseTableDelimiterRow(lines[idx + 1]) !== null
  ) {
    return true;
  }
  return false;
}

function parseBlocksFromLines(lines: string[], ctx: ParseContext): BlockNode[] {
  const blocks: BlockNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Blank line
    if (line.trim() === "") {
      i++;
      continue;
    }

    // Fenced code block
    const fence = matchFenceOpen(line);
    if (fence) {
      i++;
      const codeLines: string[] = [];
      const closeRe = new RegExp(
        `^\\s{0,3}${fence.marker}{${fence.length},}[ \\t]*$`,
      );
      while (i < lines.length && !closeRe.test(lines[i])) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++; // consume closing fence
      blocks.push({
        type: "code",
        language: fence.language,
        value: codeLines.join("\n"),
      });
      continue;
    }

    // ATX heading
    const atx = matchAtxHeading(line);
    if (atx) {
      const children = parseInlines(atx.raw, ctx);
      const plainText = inlineNodesToPlainText(children).trim();
      blocks.push({
        type: "heading",
        level: atx.level,
        id: ctx.slugify(plainText),
        text: plainText,
        children,
      });
      i++;
      continue;
    }

    // Horizontal rule
    if (isHorizontalRule(line)) {
      blocks.push({ type: "hr" });
      i++;
      continue;
    }

    // Blockquote
    if (/^\s{0,3}>/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^\s{0,3}>/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s{0,3}> ?/, ""));
        i++;
      }
      blocks.push({
        type: "blockquote",
        children: parseBlocksFromLines(quoteLines, ctx),
      });
      continue;
    }

    // GFM Table
    if (line.includes("|") && i + 1 < lines.length) {
      const alignments = parseTableDelimiterRow(lines[i + 1]);
      if (alignments) {
        const headerCellsRaw = splitTableRow(line);
        if (headerCellsRaw.length === alignments.length) {
          const headers = headerCellsRaw.map((c) => parseInlines(c, ctx));
          i += 2;
          const rows: InlineNode[][][] = [];
          while (
            i < lines.length &&
            lines[i].trim() !== "" &&
            lines[i].includes("|") &&
            !matchFenceOpen(lines[i])
          ) {
            const rawCells = splitTableRow(lines[i]);
            const normalizedRow: InlineNode[][] = [];
            for (let c = 0; c < alignments.length; c++) {
              normalizedRow.push(parseInlines(rawCells[c] ?? "", ctx));
            }
            rows.push(normalizedRow);
            i++;
          }
          blocks.push({
            type: "table",
            alignments,
            headers,
            rows,
          });
          continue;
        }
      }
    }

    // Ordered / Unordered / Task List (supports nested lists)
    const listHead = matchListLine(line);
    if (listHead) {
      const ordered = listHead.ordered;
      const start = listHead.start;
      const baseIndent = listHead.indent;
      const items: ListItemNode[] = [];

      while (i < lines.length) {
        const current = matchListLine(lines[i]);
        if (!current || current.indent !== baseIndent || current.ordered !== ordered) {
          break;
        }

        // Check for GFM task list prefix `[ ] ` or `[x] ` or `[X] `
        let checked: boolean | null = null;
        let firstLineContent = current.content;
        const taskMatch = firstLineContent.match(/^\[([ xX])\](?:\s+(.*)|$)/);
        if (taskMatch) {
          checked = taskMatch[1].toLowerCase() === "x";
          firstLineContent = taskMatch[2] ?? "";
        }

        const itemLines: string[] = [firstLineContent];
        i++;

        // Collect continuation lines & nested sub-lists
        const minChildIndent = baseIndent + 2;
        while (i < lines.length) {
          const nextLine = lines[i];
          if (nextLine.trim() === "") {
            // Blank line: keep if followed by indented continuation
            if (
              i + 1 < lines.length &&
              (lines[i + 1].replace(/\t/g, "  ").match(/^ +/)?.[0].length ??
                0) >= minChildIndent
            ) {
              itemLines.push("");
              i++;
              continue;
            }
            break;
          }

          const expanded = nextLine.replace(/\t/g, "  ");
          const leadingSpaces = expanded.match(/^ */)?.[0].length ?? 0;

          if (leadingSpaces >= minChildIndent) {
            itemLines.push(expanded.slice(minChildIndent));
            i++;
            continue;
          }

          // Stop if another list item at same/lower indent or another block starts
          if (matchListLine(nextLine) || isBlockStart(lines, i)) {
            break;
          }

          // Lazy paragraph continuation
          itemLines.push(nextLine.trim());
          i++;
        }

        items.push({
          checked,
          children: parseBlocksFromLines(itemLines, ctx),
        });
      }

      blocks.push({
        type: "list",
        ordered,
        start,
        items,
      });
      continue;
    }

    // Setext heading (next line is === or ---)
    if (i + 1 < lines.length) {
      const next = lines[i + 1];
      if (/^\s{0,3}={2,}[ \t]*$/.test(next)) {
        const children = parseInlines(line.trim(), ctx);
        const plainText = inlineNodesToPlainText(children).trim();
        blocks.push({
          type: "heading",
          level: 1,
          id: ctx.slugify(plainText),
          text: plainText,
          children,
        });
        i += 2;
        continue;
      }
      if (/^\s{0,3}-{2,}[ \t]*$/.test(next) && !isHorizontalRule(line)) {
        const children = parseInlines(line.trim(), ctx);
        const plainText = inlineNodesToPlainText(children).trim();
        blocks.push({
          type: "heading",
          level: 2,
          id: ctx.slugify(plainText),
          text: plainText,
          children,
        });
        i += 2;
        continue;
      }
    }

    // Paragraph: collect until blank line or next block start
    const paraLines: string[] = [line];
    i++;
    while (i < lines.length && !isBlockStart(lines, i)) {
      // Stop before a Setext underline belonging to the next line
      paraLines.push(lines[i]);
      i++;
    }

    const paraRaw = paraLines.join("\n").trim();
    if (paraRaw) {
      blocks.push({
        type: "paragraph",
        children: parseInlines(paraRaw, ctx),
      });
    }
  }

  return blocks;
}

export function parseMarkdownToAst(markdown: string): {
  ast: BlockNode[];
  warnings: MarkdownWarningCode[];
} {
  const ctx: ParseContext = {
    slugify: createSlugger(),
    warnings: new Set<MarkdownWarningCode>(),
  };
  const normalized = normalizeLineEndings(markdown);
  const lines = normalized.split("\n");
  const ast = parseBlocksFromLines(lines, ctx);
  return {
    ast,
    warnings: Array.from(ctx.warnings),
  };
}
