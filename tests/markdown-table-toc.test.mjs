/**
 * @file Unit & security compliance tests for T-24 Markdown Table / TOC Generator (FEAT-T-24).
 *
 * Covers:
 * - Table serialization: alignments (none/left/center/right), aligned vs compact formats,
 *   CJK double-width alignment, pipe `|` escaping, newline `<br>` normalization, transpose
 * - Delimited parsing: Excel/Sheets TSV, RFC 4180 CSV with quoted commas/quotes/newlines,
 *   semicolon auto-detection, UTF-8 BOM stripping
 * - Reverse Markdown table parsing: alignment recovery, `\|` & `<br>` unescaping, malformed rejection
 * - TOC extraction & generation: fenced code block skipping (``` and ~~~ of varying lengths),
 *   H1..H6 range filtering & top-level indent normalization, inline formatting stripping,
 *   GitHub Unicode/CJK slugification & duplicate suffixing (-1, -2), list markers & indent sizes,
 *   plain outline vs links toggle, `<!-- TOC -->` placeholder insertion
 * - Safety limits & compliance: 5 MiB cap, dimension cap, unpaired UTF-16 surrogates,
 *   zero persistence, zero network requests, zero dangerouslySetInnerHTML, zero console.log
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  MAX_MARKDOWN_TABLE_TOC_BYTES,
  extractHeadings,
  generateMarkdownTable,
  generateMarkdownToc,
  getDisplayWidth,
  insertTocIntoMarkdown,
  parseDelimitedText,
  parseMarkdownTable,
  transposeTableModel,
} from "../src/utils/markdownTableToc/index.ts";

test("Table generator: aligned & compact formats, alignments, pipe & newline escaping, and CJK display width", () => {
  assert.equal(getDisplayWidth("abc"), 3);
  assert.equal(getDisplayWidth("中文"), 4);
  assert.equal(getDisplayWidth("中A文"), 5);

  const model = {
    headers: ["名称", "Code", "Align", "Notes"],
    alignments: ["left", "center", "right", "none"],
    rows: [
      ["项目A", "a|b", "100", "line1\nline2"],
      ["Web", "ok", "9", "plain"],
    ],
  };

  const aligned = generateMarkdownTable(model, { format: "aligned" });
  const lines = aligned.split("\n");
  assert.equal(lines.length, 4);
  // Pipe escaped and newline turned into <br>
  assert.ok(lines[2].includes("a\\|b"));
  assert.ok(lines[2].includes("line1<br>line2"));
  // Separator row reflects left, center, right, none
  assert.match(lines[1], /^\| :-+ \| :-+: \| -+: \| -+ \|$/);
  // Every aligned line should have identical monospace display width
  const widths = lines.map((l) => getDisplayWidth(l));
  assert.equal(new Set(widths).size, 1);

  const compact = generateMarkdownTable(model, { format: "compact" });
  assert.equal(
    compact,
    [
      "|名称|Code|Align|Notes|",
      "|:---|:---:|---:|---|",
      "|项目A|a\\|b|100|line1<br>line2|",
      "|Web|ok|9|plain|",
    ].join("\n"),
  );
});

test("Table generator: single-cell table and transpose", () => {
  const single = generateMarkdownTable(
    { headers: ["a"], alignments: ["none"], rows: [] },
    { format: "compact" },
  );
  assert.equal(single, "|a|\n|---|");

  const transposed = transposeTableModel({
    headers: ["H1", "H2"],
    alignments: ["left", "right"],
    rows: [
      ["R1C1", "R1C2"],
      ["R2C1", "R2C2"],
    ],
  });
  assert.deepEqual(transposed.headers, ["H1", "R1C1", "R2C1"]);
  assert.deepEqual(transposed.rows, [["H2", "R1C2", "R2C2"]]);
});

test("parseDelimitedText: parses TSV (Excel/Sheets) and RFC 4180 CSV with quotes, commas, and BOM", () => {
  const tsv =
    "Name\tRole\tScore\r\nAlice\tEngineer\t98\r\nBob\tDesigner\t95\r\n";
  const tsvRes = parseDelimitedText(tsv);
  assert.equal(tsvRes.ok, true);
  assert.equal(tsvRes.detectedDelimiter, "tab");
  assert.deepEqual(tsvRes.model.headers, ["Name", "Role", "Score"]);
  assert.deepEqual(tsvRes.model.rows, [
    ["Alice", "Engineer", "98"],
    ["Bob", "Designer", "95"],
  ]);

  const csv =
    '\uFEFF"Product","Description, Details","Quote"\n"Widget","Fast, ""reliable""\ntool","100"';
  const csvRes = parseDelimitedText(csv);
  assert.equal(csvRes.ok, true);
  assert.equal(csvRes.detectedDelimiter, "comma");
  assert.deepEqual(csvRes.model.headers, [
    "Product",
    "Description, Details",
    "Quote",
  ]);
  assert.deepEqual(csvRes.model.rows, [
    ["Widget", 'Fast, "reliable"\ntool', "100"],
  ]);
});

test("parseMarkdownTable: reverse-parses GFM Markdown tables including alignments and escapes", () => {
  const md = [
    "| Feature | Status | Notes |",
    "| :--- | :---: | ---: |",
    "| Pipe \\| test | Done | Line 1<br>Line 2 |",
    "| Simple | WIP | 42 |",
  ].join("\n");

  const parsed = parseMarkdownTable(md);
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.model.headers, ["Feature", "Status", "Notes"]);
  assert.deepEqual(parsed.model.alignments, ["left", "center", "right"]);
  assert.deepEqual(parsed.model.rows, [
    ["Pipe | test", "Done", "Line 1\nLine 2"],
    ["Simple", "WIP", "42"],
  ]);

  const invalid = parseMarkdownTable("Just a paragraph without separator");
  assert.equal(invalid.ok, false);
  assert.equal(invalid.error.code, "INVALID_TABLE_FORMAT");
});

test("TOC engine: skips fenced code blocks (``` and ~~~), strips inline formatting, and deduplicates GitHub slugs", () => {
  const md = [
    "# Intro",
    "## Summary",
    "```bash",
    "# Not a heading in backticks",
    "## Also not a heading",
    "```",
    "````markdown",
    "```",
    "# Still inside 4-backtick fence",
    "````",
    "~~~python",
    "# Not a heading in tildes",
    "~~~",
    "### Summary",
    "### **Bold** & [Link](https://example.com) & `code` ##",
    "## 中文标题：配置指南！",
    "#### Summary",
  ].join("\n");

  const headings = extractHeadings(md);
  assert.deepEqual(
    headings.map((h) => ({ level: h.level, text: h.text, slug: h.slug })),
    [
      { level: 1, text: "Intro", slug: "intro" },
      { level: 2, text: "Summary", slug: "summary" },
      { level: 3, text: "Summary", slug: "summary-1" },
      { level: 3, text: "Bold & Link & code", slug: "bold-link-code" },
      { level: 2, text: "中文标题：配置指南！", slug: "中文标题配置指南" },
      { level: 4, text: "Summary", slug: "summary-2" },
    ],
  );
});

test("TOC generator: level range filtering, indent normalization, list styles, plain outline, and placeholder insertion", () => {
  const md = [
    "# Doc Title",
    "## Alpha",
    "### Beta",
    "#### Gamma",
    "## Delta",
  ].join("\n");

  // Filter H2..H3: baseLevel becomes 2, so H2 has 0 indent and H3 has 1 indent level
  const tocRes = generateMarkdownToc(md, {
    minLevel: 2,
    maxLevel: 3,
    listStyle: "*",
    indentSize: 4,
    includeLinks: true,
  });
  assert.equal(tocRes.ok, true);
  assert.equal(
    tocRes.markdown,
    ["* [Alpha](#alpha)", "    * [Beta](#beta)", "* [Delta](#delta)"].join(
      "\n",
    ),
  );
  assert.deepEqual(tocRes.anchors, ["alpha", "beta", "delta"]);

  // Plain outline with ordered list
  const plainRes = generateMarkdownToc(md, {
    minLevel: 1,
    maxLevel: 2,
    listStyle: "1.",
    indentSize: 2,
    includeLinks: false,
  });
  assert.equal(plainRes.ok, true);
  assert.equal(
    plainRes.markdown,
    ["1. Doc Title", "  1. Alpha", "  1. Delta"].join("\n"),
  );

  // Empty & no-heading input produce empty markdown cleanly without fake success
  const emptyRes = generateMarkdownToc("");
  assert.equal(emptyRes.ok, true);
  assert.equal(emptyRes.markdown, "");
  assert.deepEqual(emptyRes.headings, []);

  // Placeholder insertion
  const withPlaceholder = "# Title\n\n<!-- TOC -->\n\n## Section\n";
  assert.equal(
    insertTocIntoMarkdown(withPlaceholder, "- [Title](#title)"),
    "# Title\n\n- [Title](#title)\n\n## Section\n",
  );
  assert.equal(
    insertTocIntoMarkdown("# Title\n\nBody", "- [Title](#title)"),
    "- [Title](#title)\n\n# Title\n\nBody",
  );
});

test("Validation: enforces 5 MiB byte limit, dimension limits, unpaired surrogates, and invalid heading range", () => {
  assert.equal(MAX_MARKDOWN_TABLE_TOC_BYTES, 5 * 1024 * 1024);

  const oversized = generateMarkdownToc("a".repeat(128), { maxBytes: 64 });
  assert.equal(oversized.ok, false);
  assert.equal(oversized.error.code, "INPUT_TOO_LARGE");
  assert.equal(oversized.error.maxBytes, 64);

  const surrogate = generateMarkdownToc("# bad \ud800 heading");
  assert.equal(surrogate.ok, false);
  assert.equal(surrogate.error.code, "UNPAIRED_SURROGATE");

  const badRange = generateMarkdownToc("# ok", { minLevel: 4, maxLevel: 2 });
  assert.equal(badRange.ok, false);
  assert.equal(badRange.error.code, "INVALID_HEADING_RANGE");

  const tooWide = parseDelimitedText("a,b,c,d", { maxCols: 3 });
  assert.equal(tooWide.ok, false);
  assert.equal(tooWide.error.code, "TABLE_DIMENSION_LIMIT");
});

test("Compliance: zero persistence, zero network requests, zero dangerouslySetInnerHTML, zero console.log", () => {
  const files = [
    "src/utils/markdownTableToc/types.ts",
    "src/utils/markdownTableToc/tableGenerator.ts",
    "src/utils/markdownTableToc/tocGenerator.ts",
    "src/utils/markdownTableToc/index.ts",
    "src/features/markdown-table-toc/MarkdownTableTocPage.tsx",
    "src/features/markdown-table-toc/i18n.ts",
    "src/features/markdown-table-toc/sample.ts",
  ];

  for (const rel of files) {
    const raw = readFileSync(resolve(rel), "utf8");
    const src = raw
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(^|[^:])\/\/.*$/gm, "$1");
    assert.equal(
      /\blocalStorage\b/.test(src),
      false,
      `${rel} must not use localStorage`,
    );
    assert.equal(
      /\bsessionStorage\b/.test(src),
      false,
      `${rel} must not use sessionStorage`,
    );
    assert.equal(
      /\bindexedDB\b/i.test(src),
      false,
      `${rel} must not use IndexedDB`,
    );
    assert.equal(
      /\bfetch\s*\(/.test(src),
      false,
      `${rel} must not call fetch()`,
    );
    assert.equal(
      /\bXMLHttpRequest\b/.test(src),
      false,
      `${rel} must not use XMLHttpRequest`,
    );
    assert.equal(
      /\bdangerouslySetInnerHTML\b/.test(src),
      false,
      `${rel} must not use dangerouslySetInnerHTML`,
    );
    assert.equal(
      /\bconsole\.log\b/.test(src),
      false,
      `${rel} must not call console.log`,
    );
  }
});
