/**
 * @file Built-in HTML examples for T-31 HTML Formatter / Minifier.
 * Never auto-loaded on initial mount; only loaded when the user clicks "Example".
 */

export interface HtmlSampleItem {
  id: "full-document" | "mixed-pre-svg" | "fragment-script-comments";
  labelKey:
    | "sampleFullDocument"
    | "sampleMixedPreSvg"
    | "sampleFragmentScriptComments";
  content: string;
}

export const HTML_TOOL_SAMPLES: readonly HtmlSampleItem[] = [
  {
    id: "full-document",
    labelKey: "sampleFullDocument",
    content: `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Release Notes &amp; Changelog</title></head><body><header><nav aria-label="Primary"><a href="#summary">Summary</a> <a href="#metrics">Metrics</a></nav></header><main><section id="summary"><h1>Release &mdash; v2.4 &#169; 2026</h1><p>Includes <strong>local-only</strong> formatting &amp; safe minification.</p></section><section id="metrics"><table><thead><tr><th>Metric</th><th>Value</th></tr></thead><tbody><tr><td>Latency</td><td>&lt; 5ms</td></tr><tr><td>Network</td><td>0 bytes</td></tr></tbody></table></section></main></body></html>`,
  },
  {
    id: "mixed-pre-svg",
    labelKey: "sampleMixedPreSvg",
    content: `<article class="card" data-expr="a > b"><p>Hello <b>world</b> ! Visit <a href="#docs"><span>Docs</span></a> &nbsp;now.</p><pre><code>  function keepIndent(x) {
    if (x < 10) return "  exact   spaces  ";
  }</code></pre><svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" width="48" height="48"><defs><linearGradient id="g1"><stop offset="0%" stop-color="#b48c0f" /><stop offset="100%" stop-color="#000000" /></linearGradient></defs><path d="M10 10 H 90 V 90 H 10 Z" fill="url(#g1)" /></svg></article>`,
  },
  {
    id: "fragment-script-comments",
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
