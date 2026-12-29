/**
 * @file Built-in HTML, CSS, and JavaScript examples for the merged
 * T-31 + T-55 HTML / CSS / JS Formatter & Minifier tool.
 * Never auto-loaded on initial mount; only loaded when the user clicks "Example".
 */
import type { CodeLanguage } from "../../utils/codeFormatter/index.ts";

export interface CodeSampleItem {
  id: string;
  language: CodeLanguage;
  labelKey:
    | "sampleFullDocument"
    | "sampleMixedPreSvg"
    | "sampleFragmentScriptComments"
    | "sampleCssTokensResponsive"
    | "sampleCssCalcNesting"
    | "sampleJsAsyncModule"
    | "sampleJsRegexTemplateAsi";
  content: string;
}

export type HtmlSampleItem = CodeSampleItem;

export const HTML_TOOL_SAMPLES: readonly CodeSampleItem[] = [
  {
    id: "full-document",
    language: "html",
    labelKey: "sampleFullDocument",
    content: `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Release Notes &amp; Changelog</title></head><body><header><nav aria-label="Primary"><a href="#summary">Summary</a> <a href="#metrics">Metrics</a></nav></header><main><section id="summary"><h1>Release &mdash; v2.4 &#169; 2026</h1><p>Includes <strong>local-only</strong> formatting &amp; safe minification.</p></section><section id="metrics"><table><thead><tr><th>Metric</th><th>Value</th></tr></thead><tbody><tr><td>Latency</td><td>&lt; 5ms</td></tr><tr><td>Network</td><td>0 bytes</td></tr></tbody></table></section></main></body></html>`,
  },
  {
    id: "mixed-pre-svg",
    language: "html",
    labelKey: "sampleMixedPreSvg",
    content: `<article class="card" data-expr="a > b"><p>Hello <b>world</b> ! Visit <a href="#docs"><span>Docs</span></a> &nbsp;now.</p><pre><code>  function keepIndent(x) {
    if (x < 10) return "  exact   spaces  ";
  }</code></pre><svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" width="48" height="48"><defs><linearGradient id="g1"><stop offset="0%" stop-color="#b48c0f" /><stop offset="100%" stop-color="#000000" /></linearGradient></defs><path d="M10 10 H 90 V 90 H 10 Z" fill="url(#g1)" /></svg></article>`,
  },
  {
    id: "fragment-script-comments",
    language: "html",
    labelKey: "sampleFragmentScriptComments",
    content: `<!--! License: MIT (preserved on minify) -->
<!-- Normal build note (stripped on minify by default) -->
<!--[if IE]><div class="legacy">Legacy browser notice</div><![endif]-->
<div class="widget" :class="{ active: isReady }" @click="toggle" data-state=open disabled>
  <span>Item A</span>   <span>Item B</span>
  <script>
    // Single-line comment with </div> and "</span>" inside script
    const ok = 1 < 2 && 3 > 1;
    const html = "<!-- keep literal inside script -->";
  </script>
</div>`,
  },
];

export const CSS_TOOL_SAMPLES: readonly CodeSampleItem[] = [
  {
    id: "css-tokens-responsive",
    language: "css",
    labelKey: "sampleCssTokensResponsive",
    content: `/*! Design Tokens v1.0 | MIT License */
/* Stripped on minify by default */
:root{--surface:#f8f9fa;--ink:#161616;--accent:#0f62fe;}
.card,.panel{display:grid;gap:12px;padding:16px 20px;background:var(--surface);color:var(--ink);border:1px solid rgba(22,22,22,0.12);}
@media (max-width:768px){.card{padding:12px;gap:8px;}}`,
  },
  {
    id: "css-calc-nesting",
    language: "css",
    labelKey: "sampleCssCalcNesting",
    content: `.toolbar{display:flex;align-items:center;width:calc(100% - 2rem);min-height:clamp(36px, 2.5vw + 12px, 44px);background-image:url("data:image/svg+xml,%3Csvg/%3E");& > button:hover{color:#0f62fe;}}`,
  },
];

export const JS_TOOL_SAMPLES: readonly CodeSampleItem[] = [
  {
    id: "js-async-module",
    language: "js",
    labelKey: "sampleJsAsyncModule",
    content: `/*! Local Utility | MIT */
// Formatting & conservative minification never executes this code
export function summarizeMetrics(items,threshold=10){const passed=[];for(let i=0;i<items.length;i++){const item=items[i];if(item.score>=threshold){passed.push({id:item.id,label:\`\${item.name}: \${item.score}\`});}}return passed;}`,
  },
  {
    id: "js-regex-template-asi",
    language: "js",
    labelKey: "sampleJsRegexTemplateAsi",
    content: `// Regex literal vs division, template literal, and ASI-sensitive lines
const pattern = /^https?:\\/\\/[\\w.-]+\\/\\d+$/i
const ratio = total / count
const msg = \`Matched \${pattern.source} (ratio=\${ratio})\`
function compute(x) {
  return
  x + 1
}`,
  },
];

export function getSamplesForLanguage(
  language: CodeLanguage,
): readonly CodeSampleItem[] {
  if (language === "css") return CSS_TOOL_SAMPLES;
  if (language === "js") return JS_TOOL_SAMPLES;
  return HTML_TOOL_SAMPLES;
}
