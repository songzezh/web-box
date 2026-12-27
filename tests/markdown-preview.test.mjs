/**
 * @file Unit & security compliance tests for T-12 Markdown Preview (FEAT-T-12).
 * Covers:
 * - CommonMark + GFM parsing: headings + stable anchors, bold/italic/strikethrough,
 *   nested lists, task lists, aligned GFM tables, blockquotes, hr, inline & fenced code blocks
 * - Strict XSS sanitization: <script>, <img onerror>, <iframe>, <object>, javascript: links,
 *   dangerous data: URLs, external link rel="noopener noreferrer", and external image blocking
 * - TOC extraction (H1–H4, duplicate heading suffixing, CJK support)
 * - Mixed CJK/English stats & reading time
 * - Standalone HTML serialization (offline-safe, escaped title, sanitized body)
 * - Input limits (5 MiB), unpaired UTF-16 surrogates, zero persistence & zero network/console.log compliance
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  MAX_MARKDOWN_INPUT_BYTES,
  buildStandaloneHtml,
  extractToc,
  getMarkdownStats,
  previewMarkdown,
  renderMarkdownToHtml,
  sanitizeHtml,
} from "../src/utils/markdownPreview.ts";

test("CommonMark + GFM core rendering: headings, tables, task lists, nested lists, code blocks", () => {
  const md = [
    "# A",
    "",
    "Paragraph with **bold**, *italic*, ~~strike~~, and `inline()`.",
    "",
    "> Quoted line",
    "",
    "- [x] Done task",
    "- [ ] Pending task",
    "  - Nested bullet",
    "",
    "| Col A | Col B | Col C |",
    "| :--- | :---: | ---: |",
    "| left | mid | right |",
    "",
    "```typescript",
    "const x: number = 42;",
    "```",
    "",
    "---",
  ].join("\n");

  const res = previewMarkdown(md);
  assert.equal(res.ok, true);
  assert.equal(res.warnings.length, 0);

  // Heading H1 with stable anchor
  assert.match(res.sanitizedHtml, /<h1 id="a">A<\/h1>/);
  // Inline formatting
  assert.match(res.sanitizedHtml, /<strong>bold<\/strong>/);
  assert.match(res.sanitizedHtml, /<em>italic<\/em>/);
  assert.match(res.sanitizedHtml, /<del>strike<\/del>/);
  assert.match(res.sanitizedHtml, /<code>inline\(\)<\/code>/);
  // Blockquote & HR
  assert.match(res.sanitizedHtml, /<blockquote><p>Quoted line<\/p><\/blockquote>/);
  assert.match(res.sanitizedHtml, /<hr \/>/);
  // Task list & nested list
  assert.match(res.sanitizedHtml, /<input type="checkbox" disabled checked \/>/);
  assert.match(res.sanitizedHtml, /<input type="checkbox" disabled \/>/);
  assert.match(res.sanitizedHtml, /<li><p>Nested bullet<\/p><\/li>/);
  // GFM table with alignments & scroll wrapper
  assert.match(res.sanitizedHtml, /<div class="md-table-wrap"><table>/);
  assert.match(res.sanitizedHtml, /<th style="text-align:left">Col A<\/th>/);
  assert.match(res.sanitizedHtml, /<th style="text-align:center">Col B<\/th>/);
  assert.match(res.sanitizedHtml, /<th style="text-align:right">Col C<\/th>/);
  // Fenced code block preserves language
  assert.match(
    res.sanitizedHtml,
    /<pre data-lang="typescript"><code class="language-typescript">const x: number = 42;<\/code><\/pre>/,
  );
});

test("XSS security defense: blocks script, img onerror, iframe, object, javascript: & dangerous data: URLs", () => {
  const maliciousMd = [
    '<script>alert(1)</script>',
    '<img src=x onerror=alert(1)>',
    '<iframe src="https://evil.example"></iframe>',
    '<object data="evil.swf"></object>',
    '[xss](javascript:alert(1))',
    '[data-xss](data:text/html,<script>alert(1)</script>)',
    '[safe](https://example.com)',
    '![ext](https://example.com/pixel.png)',
    '![js-img](javascript:alert(1))',
    '![svg](data:image/svg+xml;base64,PHN2Zz4=)',
  ].join("\n\n");

  const res = previewMarkdown(maliciousMd);
  assert.equal(res.ok, true);

  // Must never contain executable HTML tags, tag event attributes, or javascript: href
  assert.equal(/<script\b/i.test(res.sanitizedHtml), false);
  assert.equal(/<iframe\b/i.test(res.sanitizedHtml), false);
  assert.equal(/<object\b/i.test(res.sanitizedHtml), false);
  assert.equal(/<[^>]*\bonerror\s*=/i.test(res.sanitizedHtml), false);
  assert.equal(/<[^>]*\bonclick\s*=/i.test(res.sanitizedHtml), false);
  assert.equal(/href="javascript:/i.test(res.sanitizedHtml), false);
  assert.equal(/href="data:/i.test(res.sanitizedHtml), false);
  // Raw HTML tags must be safely entity-escaped
  assert.match(res.sanitizedHtml, /&lt;script&gt;/);
  assert.match(res.sanitizedHtml, /&lt;img src=x onerror=alert\(1\)&gt;/);
  // External image must not emit <img src="https://...">
  assert.equal(/<img\b[^>]*https:\/\/example\.com/i.test(res.sanitizedHtml), false);

  // Safe external link must include target="_blank" rel="noopener noreferrer"
  assert.match(
    res.sanitizedHtml,
    /<a href="https:\/\/example\.com" target="_blank" rel="noopener noreferrer">safe<\/a>/,
  );

  // Safe warning codes recorded without raw payload leakage
  assert.ok(res.warnings.includes("RAW_HTML_ESCAPED"));
  assert.ok(res.warnings.includes("UNSAFE_LINK_BLOCKED"));
  assert.ok(res.warnings.includes("EXTERNAL_IMAGE_BLOCKED"));
  assert.ok(res.warnings.includes("UNSAFE_IMAGE_BLOCKED"));

  // Direct sanitizeHtml defense-in-depth check
  const directCleaned = sanitizeHtml(
    '<p onclick="alert(1)">ok</p><script>alert(1)</script><img src=x onerror=alert(1)><iframe src="x"></iframe><a href="javascript:alert(1)">bad</a><a href="https://example.org">good</a>',
  );
  assert.equal(/<script/i.test(directCleaned), false);
  assert.equal(/<iframe/i.test(directCleaned), false);
  assert.equal(/onerror/i.test(directCleaned), false);
  assert.equal(/onclick/i.test(directCleaned), false);
  assert.equal(/javascript:/i.test(directCleaned), false);
  assert.match(
    directCleaned,
    /<a href="https:\/\/example\.org" target="_blank" rel="noopener noreferrer">good<\/a>/,
  );
});

test("extractToc extracts H1–H4 with unique stable Unicode/CJK anchor IDs", () => {
  const md = [
    "# 概览",
    "## Setup",
    "### Setup",
    "#### Deep Dive",
    "##### Ignored H5",
    "###### Ignored H6",
    "```md",
    "# Not A Heading Inside Code Block",
    "```",
  ].join("\n");

  const toc = extractToc(md);
  assert.deepEqual(toc, [
    { level: 1, text: "概览", id: "概览" },
    { level: 2, text: "Setup", id: "setup" },
    { level: 3, text: "Setup", id: "setup-1" },
    { level: 4, text: "Deep Dive", id: "deep-dive" },
  ]);
});

test("getMarkdownStats counts mixed CJK/English words, characters, lines, bytes, and reading time", () => {
  assert.deepEqual(getMarkdownStats(""), {
    words: 0,
    characters: 0,
    lines: 0,
    bytes: 0,
    readingTimeMinutes: 0,
  });

  const mixed = "你好世界 hello world\r\n第二行 🚀\r\n";
  const stats = getMarkdownStats(mixed);
  // 4 CJK chars + 2 English words + 3 CJK chars = 9 words
  assert.equal(stats.words, 9);
  assert.equal(stats.lines, 2);
  assert.equal(stats.readingTimeMinutes, 1);
  assert.ok(stats.bytes > stats.characters);
});

test("buildStandaloneHtml wraps sanitized HTML with offline styles and escapes title", () => {
  const rendered = renderMarkdownToHtml("# Hello\n\nBody text");
  const doc = buildStandaloneHtml(rendered, '<script>bad</script> "Doc"');
  assert.match(doc, /^<!DOCTYPE html>/);
  assert.match(doc, /<title>&lt;script&gt;bad&lt;\/script&gt; &quot;Doc&quot;<\/title>/);
  assert.match(doc, /<h1 id="hello">Hello<\/h1>/);
  assert.equal(/<script>bad<\/script>/.test(doc), false);
  assert.equal(/https?:\/\//.test(doc), false);
});

test("validation rejects oversized inputs, unpaired surrogates, and non-strings cleanly", () => {
  const invalid = previewMarkdown(null);
  assert.equal(invalid.ok, false);
  assert.equal(invalid.error.code, "INVALID_INPUT");

  const surrogate = previewMarkdown("hello \ud800 world");
  assert.equal(surrogate.ok, false);
  assert.equal(surrogate.error.code, "UNPAIRED_SURROGATE");
  assert.equal(surrogate.error.position, 7);

  const oversized = previewMarkdown("a".repeat(128), 64);
  assert.equal(oversized.ok, false);
  assert.equal(oversized.error.code, "INPUT_TOO_LARGE");
  assert.equal(oversized.error.maxBytes, 64);
  assert.equal(MAX_MARKDOWN_INPUT_BYTES, 5 * 1024 * 1024);
});

test("compliance: zero persistence, zero network requests, zero dangerouslySetInnerHTML, zero console.log", () => {
  const files = [
    "src/utils/markdownPreview/types.ts",
    "src/utils/markdownPreview/analysis.ts",
    "src/utils/markdownPreview/parser.ts",
    "src/utils/markdownPreview/sanitizer.ts",
    "src/utils/markdownPreview/index.ts",
    "src/features/markdown-preview/MarkdownPreviewPage.tsx",
    "src/features/markdown-preview/MarkdownAstRenderer.tsx",
    "src/features/markdown-preview/i18n.ts",
  ];

  for (const rel of files) {
    const raw = readFileSync(resolve(rel), "utf8");
    const src = raw
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(^|[^:])\/\/.*$/gm, "$1");
    assert.equal(/\blocalStorage\b/.test(src), false, `${rel} must not use localStorage`);
    assert.equal(/\bsessionStorage\b/.test(src), false, `${rel} must not use sessionStorage`);
    assert.equal(/\bindexedDB\b/i.test(src), false, `${rel} must not use IndexedDB`);
    assert.equal(/\bfetch\s*\(/.test(src), false, `${rel} must not call fetch()`);
    assert.equal(/\bXMLHttpRequest\b/.test(src), false, `${rel} must not use XMLHttpRequest`);
    assert.equal(/\bdangerouslySetInnerHTML\b/.test(src), false, `${rel} must not use dangerouslySetInnerHTML`);
    assert.equal(/\bconsole\.log\b/.test(src), false, `${rel} must not call console.log`);
  }
});
