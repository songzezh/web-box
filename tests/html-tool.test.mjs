/**
 * @file Comprehensive unit, boundary, HTML5 semantics, whitespace/raw-text
 * protection, safe minification, race-protection, and static security/privacy
 * audit tests for T-31 HTML Formatter / Minifier / Validator (FEAT-T-31).
 *
 * Covers UT-T-31-N, UT-T-31-B, UT-T-31-E, UT-T-31-S, and IT-T-31-C from SDD-T31.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  HTML_CANDIDATE_WHITELIST,
  HTML_TOOL_LIMITS,
  processHtml,
  shouldDegradeHighlight,
  tokenizeHtmlForHighlight,
} from "../src/utils/htmlTool/index.ts";
import { HtmlTaskController } from "../src/features/html-formatter/taskController.ts";

test("UT-T-31-N: full HTML5 document vs partial fragment (never auto-wraps fragments)", () => {
  const docHtml =
    '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>Demo</title></head><body><main><h1>Hi</h1></main></body></html>';
  const docRes = processHtml(docHtml, { operation: "format" });
  assert.equal(docRes.ok, true);
  if (!docRes.ok) return;
  assert.equal(docRes.stats.documentKind, "document");
  assert.equal(docRes.output.includes("\r"), false);
  assert.ok(docRes.output.startsWith('<!DOCTYPE html>\n<html lang="en">\n'));
  assert.ok(
    docRes.output.includes(
      '  <head>\n    <meta charset="UTF-8">\n    <title>Demo</title>\n  </head>',
    ),
  );

  const fragHtml = "<div><p>hi</p></div>";
  const fragRes = processHtml(fragHtml, { operation: "format" });
  assert.equal(fragRes.ok, true);
  if (!fragRes.ok) return;
  assert.equal(fragRes.stats.documentKind, "fragment");
  assert.equal(fragRes.output, "<div>\n  <p>hi</p>\n</div>");
  assert.equal(fragRes.output.includes("<html"), false);
  assert.equal(fragRes.output.includes("<head"), false);
  assert.equal(fragRes.output.includes("<body"), false);

  const valRes = processHtml(fragHtml, { operation: "validate" });
  assert.equal(valRes.ok, true);
  if (valRes.ok) {
    assert.equal(valRes.output, undefined);
    assert.equal(valRes.stats.documentKind, "fragment");
  }
});

test("UT-T-31-N: all 14 HTML5 void elements and case-sensitive <svg>/<math> preservation", () => {
  const voidHtml =
    '<div><area alt="a"><base href="/"><br><col><embed src="a"><hr><img src="a.png"><input type="text"><link rel="icon"><meta charset="utf-8"><param name="a" value="1"><source src="a.mp4"><track src="a.vtt"><wbr></div>';
  const voidRes = processHtml(voidHtml, { operation: "validate" });
  assert.equal(voidRes.ok, true);
  if (voidRes.ok) {
    assert.equal(voidRes.warnings.length, 0);
  }

  const svgHtml =
    '<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet"><defs><linearGradient id="g"><stop offset="0%"/></linearGradient><clipPath id="c"><rect width="10" height="10"/></clipPath></defs><path d="M0 0"/></svg>';
  const svgFmt = processHtml(svgHtml, {
    operation: "format",
    voidSlash: "html5", // must NOT strip self-closing slash inside <svg>
  });
  assert.equal(svgFmt.ok, true);
  if (!svgFmt.ok) return;
  assert.ok(svgFmt.output.includes('viewBox="0 0 100 100"'));
  assert.ok(svgFmt.output.includes('preserveAspectRatio="xMidYMid meet"'));
  assert.ok(svgFmt.output.includes('<linearGradient id="g">'));
  assert.ok(svgFmt.output.includes("</linearGradient>"));
  assert.ok(svgFmt.output.includes('<clipPath id="c">'));
  assert.ok(svgFmt.output.includes('<stop offset="0%" />'));
  assert.ok(svgFmt.output.includes('<path d="M0 0" />'));
});

test("UT-T-31-N: raw text (<script>/<style>/<textarea>/<title>) and whitespace-sensitive (<pre><code>) protection", () => {
  const rawHtml = [
    "<div>",
    "  <script>",
    '    if (a < b && c > d) { const s = "</div></span>"; } // comment',
    '    const cmt = "<!-- not a real html comment -->";',
    "  </script>",
    "  <style>",
    "    .a > .b::after { content: '</div><!-- x -->'; }",
    "  </style>",
    "  <textarea>  keep  <b>raw</b>\n  lines  </textarea>",
    "  <pre><code>  keep  \n  indent</code></pre>",
    "</div>",
  ].join("\n");

  const fmt = processHtml(rawHtml, { operation: "format" });
  assert.equal(fmt.ok, true);
  if (!fmt.ok) return;
  assert.ok(
    fmt.output.includes(
      'if (a < b && c > d) { const s = "</div></span>"; } // comment',
    ),
  );
  assert.ok(fmt.output.includes("  keep  \n  indent"));
  assert.ok(fmt.output.includes("  keep  <b>raw</b>\n  lines  "));

  const min = processHtml(rawHtml, {
    operation: "minify",
    minifyComments: "remove",
  });
  assert.equal(min.ok, true);
  if (!min.ok) return;
  // Must preserve verbatim content inside script, style, textarea, pre/code
  assert.ok(
    min.output.includes('const cmt = "<!-- not a real html comment -->";'),
  );
  assert.ok(min.output.includes("content: '</div><!-- x -->'"));
  assert.ok(min.output.includes("<pre><code>  keep  \n  indent</code></pre>"));
  assert.ok(
    min.output.includes("<textarea>  keep  <b>raw</b>\n  lines  </textarea>"),
  );
});

test("UT-T-31-N: inline mixed content formatting & safe minification anti-sticking", () => {
  const mixed = "<p>Hello <b>world</b> !</p>";
  const fmtMixed = processHtml(mixed, { operation: "format" });
  assert.equal(fmtMixed.ok, true);
  if (fmtMixed.ok) {
    assert.equal(fmtMixed.output, "<p>Hello <b>world</b> !</p>");
  }

  const adjacentInline = "<div>\n  <span>foo</span>   <span>bar</span>\n</div>";
  const minAdjacent = processHtml(adjacentInline, { operation: "minify" });
  assert.equal(minAdjacent.ok, true);
  if (minAdjacent.ok) {
    assert.equal(
      minAdjacent.output,
      "<div><span>foo</span> <span>bar</span></div>",
    );
  }

  const textAndInline = "<p>Hello   <b>world</b></p>";
  const minTextInline = processHtml(textAndInline, { operation: "minify" });
  assert.equal(minTextInline.ok, true);
  if (minTextInline.ok) {
    assert.equal(minTextInline.output, "<p>Hello <b>world</b></p>");
  }
});

test("UT-T-31-N: entities, special attributes, and modern template directives preserved", () => {
  const tplHtml =
    '<button type=submit data-expr="a > b && c < d" :class="{ on: ok }" @click="run()" v-if="show" [ngClass]="cls" (click)="go()" *ngIf="ok" hx-get="/api" disabled>Save &amp; Copy &nbsp; &#169; &#x27;</button>';
  const fmt = processHtml(tplHtml, { operation: "format" });
  assert.equal(fmt.ok, true);
  if (!fmt.ok) return;
  assert.ok(fmt.output.includes("type=submit"));
  assert.ok(fmt.output.includes('data-expr="a > b && c < d"'));
  assert.ok(fmt.output.includes(':class="{ on: ok }"'));
  assert.ok(fmt.output.includes('@click="run()"'));
  assert.ok(fmt.output.includes('v-if="show"'));
  assert.ok(fmt.output.includes('[ngClass]="cls"'));
  assert.ok(fmt.output.includes('(click)="go()"'));
  assert.ok(fmt.output.includes('*ngIf="ok"'));
  assert.ok(fmt.output.includes('hx-get="/api"'));
  assert.ok(fmt.output.includes("disabled>"));
  assert.ok(fmt.output.includes("&amp; Copy &nbsp; &#169; &#x27;"));
});

test("UT-T-31-N: minify comment strategies (normal vs conditional vs license vs attribute literal)", () => {
  const html = [
    "<!--! MIT License -->",
    "<!-- normal note -->",
    "<!--[if IE]><div>IE</div><![endif]-->",
    '<div data-note="<!-- keep inside attr -->">ok</div>',
  ].join("\n");

  const minRemove = processHtml(html, {
    operation: "minify",
    minifyComments: "remove",
  });
  assert.equal(minRemove.ok, true);
  if (minRemove.ok) {
    assert.equal(minRemove.output.includes("normal note"), false);
    assert.ok(minRemove.output.includes("<!--! MIT License -->"));
    assert.ok(
      minRemove.output.includes("<!--[if IE]><div>IE</div><![endif]-->"),
    );
    assert.ok(
      minRemove.output.includes('data-note="<!-- keep inside attr -->"'),
    );
  }

  const minKeep = processHtml(html, {
    operation: "minify",
    minifyComments: "keep",
  });
  assert.equal(minKeep.ok, true);
  if (minKeep.ok) {
    assert.ok(minKeep.output.includes("<!-- normal note -->"));
  }
});

test("UT-T-31-N: candidate whitelist options (indent, voidSlash, attributeWrap, attributeQuotes)", () => {
  assert.equal(HTML_CANDIDATE_WHITELIST.freezeStatus, "candidate-unfrozen");
  assert.equal(HTML_CANDIDATE_WHITELIST.defaultIndent, "2spaces");
  assert.equal(HTML_CANDIDATE_WHITELIST.executeHtml, false);
  assert.equal(HTML_CANDIDATE_WHITELIST.livePreview, false);

  const sample =
    "<div id='app' class=box data-quote='say \"hi\"'><img src='a.png' /></div>";

  const indent4 = processHtml(sample, {
    operation: "format",
    indent: "4spaces",
  });
  assert.equal(indent4.ok, true);
  if (indent4.ok) {
    assert.ok(indent4.output.includes("\n    <img"));
  }

  const indentTab = processHtml(sample, { operation: "format", indent: "tab" });
  assert.equal(indentTab.ok, true);
  if (indentTab.ok) {
    assert.ok(indentTab.output.includes("\n\t<img"));
  }

  const html5Void = processHtml(sample, {
    operation: "format",
    voidSlash: "html5",
  });
  assert.equal(html5Void.ok, true);
  if (html5Void.ok) {
    assert.ok(html5Void.output.includes("<img src='a.png'>"));
  }

  const xhtmlVoid = processHtml("<div><br></div>", {
    operation: "format",
    voidSlash: "xhtml",
  });
  assert.equal(xhtmlVoid.ok, true);
  if (xhtmlVoid.ok) {
    assert.ok(xhtmlVoid.output.includes("<br />"));
  }

  const multiAttrAndDouble = processHtml(sample, {
    operation: "format",
    attributeWrap: "multi-line",
    attributeQuotes: "double",
  });
  assert.equal(multiAttrAndDouble.ok, true);
  if (multiAttrAndDouble.ok) {
    assert.ok(
      multiAttrAndDouble.output.includes(
        '<div\n  id="app"\n  class="box"\n  data-quote=\'say "hi"\'\n>',
      ),
    );
  }
});

test("UT-T-31-B & UT-T-31-E: fatal errors, precise Ln/Col (CRLF + CJK/Emoji), optional closing tags, BOM, surrogates, limits, capabilities", () => {
  // Empty & whitespace-only
  const empty = processHtml("", { operation: "format" });
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.error.code, "EMPTY_INPUT");

  const ws = processHtml("   \r\n\t  ", { operation: "format" });
  assert.equal(ws.ok, false);
  if (!ws.ok) assert.equal(ws.error.code, "EMPTY_INPUT");

  // UTF-8 BOM ignored & output without BOM
  const withBom = "\uFEFF<div>ok</div>";
  const bomRes = processHtml(withBom, { operation: "format" });
  assert.equal(bomRes.ok, true);
  if (bomRes.ok) {
    assert.equal(bomRes.bomIgnored, true);
    assert.equal(bomRes.output.startsWith("\uFEFF"), false);
  }

  // Unpaired UTF-16 surrogate rejected
  const badSurrogate = "<div>\uD800</div>";
  const surRes = processHtml(badSurrogate, { operation: "validate" });
  assert.equal(surRes.ok, false);
  if (!surRes.ok) {
    assert.equal(surRes.error.code, "INVALID_RAW_SURROGATE");
    assert.deepEqual(surRes.error.position, { line: 1, column: 6 });
  }

  // Fatal syntax errors with precise 1-based Unicode code-point Ln/Col under CRLF + CJK/Emoji
  const unclosedComment = "<div>\r\n  中文😀<!-- secret_token";
  const cmtErr = processHtml(unclosedComment, { operation: "validate" });
  assert.equal(cmtErr.ok, false);
  if (!cmtErr.ok) {
    assert.equal(cmtErr.error.code, "UNTERMINATED_COMMENT");
    assert.deepEqual(cmtErr.error.position, { line: 2, column: 6 });
    assert.equal(JSON.stringify(cmtErr).includes("secret_token"), false);
  }

  const unclosedQuote = '<div title="secret_value>';
  const qErr = processHtml(unclosedQuote, { operation: "validate" });
  assert.equal(qErr.ok, false);
  if (!qErr.ok) {
    assert.equal(qErr.error.code, "UNTERMINATED_ATTRIBUTE_QUOTE");
    assert.equal(JSON.stringify(qErr).includes("secret_value"), false);
  }

  const mismatch = "<div><span></div></span>";
  const mErr = processHtml(mismatch, { operation: "validate" });
  assert.equal(mErr.ok, false);
  if (!mErr.ok) {
    assert.equal(mErr.error.code, "MISMATCHED_CLOSING_TAG");
    assert.deepEqual(mErr.error.position, { line: 1, column: 12 });
  }

  const stray = "<div>ok</div></span>";
  const sErr = processHtml(stray, { operation: "validate" });
  assert.equal(sErr.ok, false);
  if (!sErr.ok) {
    assert.equal(sErr.error.code, "STRAY_CLOSING_TAG");
    assert.deepEqual(sErr.error.position, { line: 1, column: 14 });
  }

  const unclosedScript = "<script>const x = 1;";
  const rawErr = processHtml(unclosedScript, { operation: "validate" });
  assert.equal(rawErr.ok, false);
  if (!rawErr.ok) {
    assert.equal(rawErr.error.code, "UNCLOSED_RAW_TEXT");
    assert.deepEqual(rawErr.error.position, { line: 1, column: 1 });
  }

  // HTML5 optional closing tags: warn (default) vs strict error
  const optionalHtml = "<ul><li>One<li>Two</ul>";
  const optWarn = processHtml(optionalHtml, {
    operation: "format",
    optionalClosingTags: "warn",
  });
  assert.equal(optWarn.ok, true);
  if (optWarn.ok) {
    assert.equal(optWarn.warnings.length, 2);
    assert.equal(optWarn.warnings[0].tagName, "li");
    assert.equal(optWarn.output.includes("</li>"), false);
  }

  const optError = processHtml(optionalHtml, {
    operation: "validate",
    optionalClosingTags: "error",
  });
  assert.equal(optError.ok, false);
  if (!optError.ok) {
    assert.equal(optError.error.code, "UNCLOSED_OPTIONAL_TAG");
  }

  // A-013 limits: bytes, depth, nodes
  const tooLarge = processHtml("<div>1234567890</div>", {
    operation: "format",
    limits: { maxInputBytes: 10 },
  });
  assert.equal(tooLarge.ok, false);
  if (!tooLarge.ok) assert.equal(tooLarge.error.code, "INPUT_TOO_LARGE");

  const tooDeep = processHtml("<div><div><div>ok</div></div></div>", {
    operation: "validate",
    limits: { maxDepth: 2 },
  });
  assert.equal(tooDeep.ok, false);
  if (!tooDeep.ok) assert.equal(tooDeep.error.code, "MAX_DEPTH_EXCEEDED");

  const tooManyNodes = processHtml("<div><a>1</a><b>2</b><c>3</c></div>", {
    operation: "validate",
    limits: { maxNodes: 3 },
  });
  assert.equal(tooManyNodes.ok, false);
  if (!tooManyNodes.ok)
    assert.equal(tooManyNodes.error.code, "MAX_NODES_EXCEEDED");

  // IT-T-31-C: Capability unavailable produces no fake output
  const noCap = processHtml("<div>ok</div>", {
    operation: "format",
    capabilitiesOverride: { textEncoder: false },
  });
  assert.equal(noCap.ok, false);
  if (!noCap.ok) {
    assert.equal(noCap.error.code, "CAPABILITY_UNAVAILABLE");
    assert.equal("output" in noCap, false);
  }

  // Invalid option rejected
  const badOpt = processHtml("<div>ok</div>", {
    operation: "format",
    indent: "3spaces",
  });
  assert.equal(badOpt.ok, false);
  if (!badOpt.ok) assert.equal(badOpt.error.code, "INVALID_OPTION");
});

test("UT-T-31-E: HtmlTaskController monotonic taskId drops stale results & highlighter fallback", () => {
  const queue = [];
  const controller = new HtmlTaskController((fn) => {
    queue.push(fn);
    return () => {};
  }, false);

  const completed = [];
  controller.submit(
    "<div>first</div>",
    { operation: "format" },
    {
      onComplete: (id) => completed.push(id),
    },
  );
  const secondId = controller.submit(
    "<div>second</div>",
    { operation: "format" },
    {
      onComplete: (id) => completed.push(id),
    },
  );

  // Run both scheduled tasks; only the second should commit
  for (const fn of queue) fn();
  assert.deepEqual(completed, [secondId]);

  // Highlighter produces clean tokens & degrades above thresholds
  const tokens = tokenizeHtmlForHighlight(
    '<!DOCTYPE html><div id="a">&amp;<!-- c --></div>',
  );
  assert.ok(tokens.some((t) => t.kind === "doctype"));
  assert.ok(tokens.some((t) => t.kind === "tag" && t.text === "div"));
  assert.ok(tokens.some((t) => t.kind === "attr-name" && t.text === "id"));
  assert.ok(tokens.some((t) => t.kind === "attr-value" && t.text === '"a"'));
  assert.ok(tokens.some((t) => t.kind === "entity" && t.text === "&amp;"));
  assert.ok(tokens.some((t) => t.kind === "comment"));

  assert.equal(shouldDegradeHighlight("<div>small</div>"), false);
  assert.equal(
    shouldDegradeHighlight(
      "x".repeat(HTML_TOOL_LIMITS.highlightThresholdBytes + 1),
    ),
    true,
  );
  assert.equal(
    shouldDegradeHighlight(
      "\n".repeat(HTML_TOOL_LIMITS.highlightThresholdLines + 1),
    ),
    true,
  );
});

test("UT-T-31-S: malicious HTML payloads stay pure text and static source audit passes", () => {
  const xssPayload =
    '<img src="https://example.com/pixel.png" onerror="alert(1)"><script src="https://example.com/x.js"></script><link rel="stylesheet" href="https://example.com/a.css"><iframe src="https://example.com/f"></iframe><meta http-equiv="refresh" content="0;url=https://example.com">';
  const res = processHtml(xssPayload, { operation: "format" });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.ok(res.output.includes('onerror="alert(1)"'));
    assert.ok(res.output.includes('src="https://example.com/x.js"'));
  }

  const filesToAudit = [
    "src/utils/htmlTool/types.ts",
    "src/utils/htmlTool/capabilities.ts",
    "src/utils/htmlTool/parser.ts",
    "src/utils/htmlTool/formatter.ts",
    "src/utils/htmlTool/highlighter.ts",
    "src/utils/htmlTool/index.ts",
    "src/utils/htmlTool/htmlWorker.ts",
    "src/features/html-formatter/HtmlFormatterPage.tsx",
    "src/features/html-formatter/taskController.ts",
    "src/features/html-formatter/i18n.ts",
    "src/features/html-formatter/samples.ts",
  ];

  const forbiddenPatterns = [
    /\bDOMParser\b/,
    /\binnerHTML\b/,
    /\bouterHTML\b/,
    /\bdocument\.write\b/,
    /\bdangerouslySetInnerHTML\b/,
    /\beval\s*\(/,
    /\bnew\s+Function\b/,
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
    /\bindexedDB\b/,
    /\bconsole\.(log|info|warn|error|debug)\b/,
    /\bfetch\s*\(/,
    /\bXMLHttpRequest\b/,
  ];

  for (const relPath of filesToAudit) {
    const content = readFileSync(
      new URL(`../${relPath}`, import.meta.url),
      "utf8",
    );
    // Strip block and line comments before checking code tokens
    const codeOnly = content
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/[^\n]*/g, "");
    for (const pat of forbiddenPatterns) {
      assert.equal(
        pat.test(codeOnly),
        false,
        `Forbidden pattern ${pat} found in ${relPath}`,
      );
    }
  }
});
