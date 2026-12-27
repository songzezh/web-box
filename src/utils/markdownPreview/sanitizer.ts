/**
 * @file Defense-in-depth HTML sanitizer, AST-to-HTML renderer, and standalone offline
 * HTML document exporter for T-12 Markdown Preview.
 */
import type { BlockNode, InlineNode } from "./types.ts";
import { evaluateImageUrl, evaluateLinkUrl } from "./parser.ts";

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderInlineToHtml(node: InlineNode): string {
  switch (node.type) {
    case "text":
      return escapeHtml(node.value).replace(/\n/g, "<br />");
    case "code":
      return `<code>${escapeHtml(node.value)}</code>`;
    case "br":
      return "<br />";
    case "strong":
      return `<strong>${node.children.map(renderInlineToHtml).join("")}</strong>`;
    case "em":
      return `<em>${node.children.map(renderInlineToHtml).join("")}</em>`;
    case "del":
      return `<del>${node.children.map(renderInlineToHtml).join("")}</del>`;
    case "link": {
      const inner = node.children.map(renderInlineToHtml).join("");
      if (!node.href || node.blocked) {
        return `<span class="md-blocked-link" data-blocked="true">${inner}</span>`;
      }
      const titleAttr = node.title ? ` title="${escapeHtml(node.title)}"` : "";
      const targetAttr = node.external
        ? ` target="_blank" rel="noopener noreferrer"`
        : "";
      return `<a href="${escapeHtml(node.href)}"${titleAttr}${targetAttr}>${inner}</a>`;
    }
    case "image": {
      if (node.src && !node.blockedReason) {
        const titleAttr = node.title
          ? ` title="${escapeHtml(node.title)}"`
          : "";
        return `<img src="${escapeHtml(node.src)}" alt="${escapeHtml(node.alt)}"${titleAttr} />`;
      }
      const label = escapeHtml(node.alt || node.originalUrl || "Image");
      const reason = node.blockedReason === "external" ? "external-blocked" : "unsafe-blocked";
      return `<span class="md-blocked-image" data-reason="${reason}">[Image: ${label}]</span>`;
    }
  }
}

function renderBlockToHtml(node: BlockNode): string {
  switch (node.type) {
    case "heading": {
      const tag = `h${node.level}`;
      const inner = node.children.map(renderInlineToHtml).join("");
      return `<${tag} id="${escapeHtml(node.id)}">${inner}</${tag}>`;
    }
    case "paragraph":
      return `<p>${node.children.map(renderInlineToHtml).join("")}</p>`;
    case "hr":
      return "<hr />";
    case "code": {
      const langClass = node.language
        ? ` class="language-${escapeHtml(node.language)}"`
        : "";
      const langAttr = node.language
        ? ` data-lang="${escapeHtml(node.language)}"`
        : "";
      return `<pre${langAttr}><code${langClass}>${escapeHtml(node.value)}</code></pre>`;
    }
    case "blockquote":
      return `<blockquote>${node.children.map(renderBlockToHtml).join("\n")}</blockquote>`;
    case "list": {
      const tag = node.ordered ? "ol" : "ul";
      const startAttr =
        node.ordered && node.start !== 1 ? ` start="${node.start}"` : "";
      const hasTask = node.items.some((item) => item.checked !== null);
      const classAttr = hasTask ? ` class="contains-task-list"` : "";
      const itemsHtml = node.items
        .map((item) => {
          const inner = item.children.map(renderBlockToHtml).join("\n");
          if (item.checked !== null) {
            const checkedAttr = item.checked ? " checked" : "";
            return `<li class="task-list-item"><input type="checkbox" disabled${checkedAttr} /> ${inner}</li>`;
          }
          return `<li>${inner}</li>`;
        })
        .join("\n");
      return `<${tag}${startAttr}${classAttr}>\n${itemsHtml}\n</${tag}>`;
    }
    case "table": {
      const headCells = node.headers
        .map((cell, idx) => {
          const align = node.alignments[idx];
          const alignAttr = align ? ` style="text-align:${align}"` : "";
          return `<th${alignAttr}>${cell.map(renderInlineToHtml).join("")}</th>`;
        })
        .join("");
      const bodyRows = node.rows
        .map((row) => {
          const cells = row
            .map((cell, idx) => {
              const align = node.alignments[idx];
              const alignAttr = align ? ` style="text-align:${align}"` : "";
              return `<td${alignAttr}>${cell.map(renderInlineToHtml).join("")}</td>`;
            })
            .join("");
          return `<tr>${cells}</tr>`;
        })
        .join("\n");
      return `<div class="md-table-wrap"><table><thead><tr>${headCells}</tr></thead><tbody>${bodyRows}</tbody></table></div>`;
    }
  }
}

const ALLOWED_TAGS = new Set([
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "p",
  "br",
  "hr",
  "strong",
  "em",
  "del",
  "code",
  "pre",
  "blockquote",
  "ul",
  "ol",
  "li",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "a",
  "img",
  "span",
  "div",
  "input",
]);

const STRIP_WITH_CONTENT_TAGS = [
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "applet",
  "form",
  "svg",
  "math",
  "template",
  "noscript",
];

const ALLOWED_ATTRS_BY_TAG: Record<string, Set<string>> = {
  h1: new Set(["id"]),
  h2: new Set(["id"]),
  h3: new Set(["id"]),
  h4: new Set(["id"]),
  h5: new Set(["id"]),
  h6: new Set(["id"]),
  a: new Set(["href", "title", "target", "rel"]),
  img: new Set(["src", "alt", "title"]),
  ol: new Set(["start", "class"]),
  ul: new Set(["class"]),
  li: new Set(["class"]),
  code: new Set(["class"]),
  pre: new Set(["data-lang"]),
  div: new Set(["class"]),
  span: new Set(["class", "data-blocked", "data-reason"]),
  th: new Set(["style"]),
  td: new Set(["style"]),
  input: new Set(["type", "disabled", "checked"]),
};

/**
 * Defense-in-depth strict allowlist HTML sanitizer.
 * Strips dangerous tags (script/iframe/object/svg/style/etc.), all `on*` event handlers,
 * unsafe protocols (`javascript:`, `vbscript:`, dangerous `data:`), and unauthorized attributes.
 */
export function sanitizeHtml(html: string): string {
  if (!html) return "";

  let cleaned = html;

  // 1. Remove HTML comments
  cleaned = cleaned.replace(/<!--[\s\S]*?-->/g, "");

  // 2. Strip high-risk tags together with their inner content
  for (const tag of STRIP_WITH_CONTENT_TAGS) {
    const pairedRe = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, "gi");
    cleaned = cleaned.replace(pairedRe, "");
    const selfRe = new RegExp(`<${tag}\\b[^>]*\\/?>`, "gi");
    cleaned = cleaned.replace(selfRe, "");
  }

  // 3. Filter remaining tags and attributes against strict allowlist
  cleaned = cleaned.replace(
    /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)([^>]*)>/g,
    (_match, slash: string, rawTag: string, rawAttrs: string) => {
      const tag = rawTag.toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) {
        return "";
      }
      if (slash === "/") {
        return `</${tag}>`;
      }

      const selfClosing = /\/\s*$/.test(rawAttrs);
      const allowedAttrs = ALLOWED_ATTRS_BY_TAG[tag];
      const safeAttrs: string[] = [];

      if (allowedAttrs) {
        const attrRe =
          /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
        let attrMatch: RegExpExecArray | null;
        let isExternalLink = false;
        let isCheckboxInput = false;

        while ((attrMatch = attrRe.exec(rawAttrs)) !== null) {
          const name = attrMatch[1].toLowerCase();
          const val = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? "";

          // Never allow inline event handlers
          if (name.startsWith("on")) continue;
          if (!allowedAttrs.has(name)) continue;

          if (tag === "a" && name === "href") {
            const evalLink = evaluateLinkUrl(val);
            if (!evalLink.href || evalLink.blocked) continue;
            isExternalLink = evalLink.external;
            safeAttrs.push(`href="${escapeHtml(evalLink.href)}"`);
            continue;
          }

          if (tag === "a" && (name === "target" || name === "rel")) {
            // Re-applied deterministically below for external links
            continue;
          }

          if (tag === "img" && name === "src") {
            const evalImg = evaluateImageUrl(val);
            if (!evalImg.src || evalImg.blockedReason) {
              return "";
            }
            safeAttrs.push(`src="${escapeHtml(evalImg.src)}"`);
            continue;
          }

          if ((tag === "th" || tag === "td") && name === "style") {
            const alignMatch = val
              .trim()
              .match(/^text-align\s*:\s*(left|center|right)\s*;?$/i);
            if (alignMatch) {
              safeAttrs.push(`style="text-align:${alignMatch[1].toLowerCase()}"`);
            }
            continue;
          }

          if (tag === "input") {
            if (name === "type") {
              if (val.toLowerCase() !== "checkbox") return "";
              isCheckboxInput = true;
              safeAttrs.push('type="checkbox"');
            } else if (name === "disabled") {
              safeAttrs.push("disabled");
            } else if (name === "checked") {
              safeAttrs.push("checked");
            }
            continue;
          }

          safeAttrs.push(`${name}="${escapeHtml(val)}"`);
        }

        if (tag === "input" && !isCheckboxInput) {
          return "";
        }

        if (tag === "a" && isExternalLink) {
          safeAttrs.push('target="_blank"', 'rel="noopener noreferrer"');
        }
      }

      const attrStr = safeAttrs.length > 0 ? ` ${safeAttrs.join(" ")}` : "";
      const closeSlash =
        selfClosing || tag === "br" || tag === "hr" || tag === "img" || tag === "input"
          ? " /"
          : "";
      return `<${tag}${attrStr}${closeSlash}>`;
    },
  );

  return cleaned;
}

/**
 * Render parsed Markdown AST into strict sanitized HTML.
 */
export function renderAstToSafeHtml(blocks: readonly BlockNode[]): string {
  const raw = blocks.map(renderBlockToHtml).join("\n");
  return sanitizeHtml(raw);
}

/**
 * Wrap rendered HTML into a self-contained offline `.html` document
 * with light/dark adaptive typography styles and zero external requests.
 */
export function buildStandaloneHtml(
  renderedHtml: string,
  title: string = "Markdown Preview",
): string {
  const safeBody = sanitizeHtml(renderedHtml);
  const safeTitle = escapeHtml(title.trim() || "Markdown Preview");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    :root {
      color-scheme: light dark;
      --bg: #ffffff;
      --surface: #f6f6f5;
      --text: #1c1917;
      --muted: #57534d;
      --border: #e5e5e4;
      --accent: #0f62fe;
      --code-bg: #f4f4f3;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #141311;
        --surface: #1f1e1c;
        --text: #f5f5f4;
        --muted: #a8a29e;
        --border: #2e2c29;
        --accent: #78a9ff;
        --code-bg: #242220;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 32px 20px 64px;
      background: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "IBM Plex Sans", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 15px;
      line-height: 1.7;
    }
    main {
      max-width: 820px;
      margin: 0 auto;
    }
    h1, h2, h3, h4, h5, h6 {
      margin: 1.5em 0 0.6em;
      font-weight: 600;
      line-height: 1.3;
    }
    h1 { font-size: 1.9em; padding-bottom: 0.3em; border-bottom: 1px solid var(--border); }
    h2 { font-size: 1.45em; padding-bottom: 0.25em; border-bottom: 1px solid var(--border); }
    h3 { font-size: 1.2em; }
    p { margin: 0.8em 0; }
    a { color: var(--accent); text-decoration: underline; text-underline-offset: 2px; }
    blockquote {
      margin: 1em 0;
      padding: 0.5em 1em;
      border-left: 3px solid var(--accent);
      background: var(--surface);
      color: var(--muted);
    }
    blockquote > :first-child { margin-top: 0; }
    blockquote > :last-child { margin-bottom: 0; }
    code {
      font-family: ui-monospace, SFMono-Regular, "IBM Plex Mono", Menlo, Consolas, monospace;
      font-size: 0.88em;
      padding: 0.15em 0.35em;
      background: var(--code-bg);
      border-radius: 4px;
    }
    pre {
      margin: 1em 0;
      padding: 14px 16px;
      background: var(--code-bg);
      border: 1px solid var(--border);
      overflow-x: auto;
      line-height: 1.5;
    }
    pre code { padding: 0; background: transparent; border-radius: 0; font-size: 0.86em; }
    ul, ol { margin: 0.75em 0; padding-left: 1.6em; }
    ul.contains-task-list { list-style: none; padding-left: 0.4em; }
    li.task-list-item { display: flex; align-items: baseline; gap: 0.5em; }
    li.task-list-item > p { margin: 0.2em 0; }
    hr { border: 0; border-top: 1px solid var(--border); margin: 1.6em 0; }
    .md-table-wrap { width: 100%; overflow-x: auto; margin: 1em 0; }
    table { border-collapse: collapse; width: 100%; min-width: 420px; }
    th, td { border: 1px solid var(--border); padding: 8px 12px; text-align: left; }
    thead th { background: var(--surface); font-weight: 600; }
    .md-blocked-image, .md-blocked-link {
      display: inline-block;
      padding: 2px 6px;
      font-size: 0.85em;
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--muted);
    }
    @media print {
      body { padding: 0; background: #ffffff; color: #111111; }
      pre, blockquote, table { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <main>
${safeBody}
  </main>
</body>
</html>
`;
}
