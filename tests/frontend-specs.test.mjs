import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  BUILTIN_STYLE_PRESETS,
  designSpecToCssVars,
  parseDesignMdToSpec,
} from "../src/utils/designTokens/index.ts";
import {
  buildSandboxSrcdoc,
  filterFrontendSpecs,
  formatCopyForAi,
  formatDesignMdSnippet,
} from "../src/features/frontend-specs/sandbox.ts";

test("designSpecToCssVars emits all required universal CSS custom properties", () => {
  const css = designSpecToCssVars({
    name: "Test Spec",
    colorScheme: "dark",
    tokens: {
      colorPrimary: "#0f62fe",
      radiusMd: "0px",
    },
  });
  assert.match(css, /color-scheme:\s*dark;/);
  assert.match(css, /--color-primary:\s*#0f62fe;/);
  assert.match(css, /--radius-md:\s*0px;/);
  assert.match(css, /--font-sans:/);
  assert.match(css, /--shadow-md:/);
  assert.match(css, /--spacing-unit:/);
});

test("parseDesignMdToSpec extracts tokens from :root CSS blocks and YAML frontmatter", () => {
  const mdFromCss = `# DESIGN.md
\`\`\`css
:root {
  --color-background: #0f172a;
  --color-accent: #fe551b;
  --radius-control: 6px;
}
\`\`\``;
  const specA = parseDesignMdToSpec(mdFromCss, "Dark Starter");
  assert.equal(specA.colorScheme, "dark");
  assert.equal(specA.tokens.colorPrimary, "#fe551b");
  assert.equal(specA.tokens.colorBg, "#0f172a");
  assert.equal(specA.tokens.radiusMd, "6px");

  const mdFromYaml = `---
name: IBM
colors:
  accent: "#0f62fe"
  background: "#ffffff"
  surface: "#f4f4f4"
  ink: "#161616"
rounded:
  sm: "0px"
  md: "0px"
  lg: "0px"
---
# IBM`;
  const specB = parseDesignMdToSpec(mdFromYaml, "IBM");
  assert.equal(specB.colorScheme, "light");
  assert.equal(specB.tokens.colorPrimary, "#0f62fe");
  assert.equal(specB.tokens.colorSurface, "#f4f4f4");
  assert.equal(specB.tokens.radiusMd, "0px");
});

test("BUILTIN_STYLE_PRESETS includes built-in and Design.md presets", () => {
  assert.ok(BUILTIN_STYLE_PRESETS.length >= 5);
  assert.ok(BUILTIN_STYLE_PRESETS.some((p) => p.source === "builtin"));
  assert.ok(BUILTIN_STYLE_PRESETS.some((p) => p.source === "design-md"));
});

test("sandbox builders generate isolated srcdoc, DESIGN.md snippet, and AI prompt", () => {
  const sampleItem = {
    id: "sample",
    term: "Native Dialog Modal",
    title: "原生模态框",
    category: "component",
    subgroup: "basic-controls",
    platforms: ["web", "desktop"],
    tags: ["原生API", "A11y"],
    summary: "固定外框原生模态框。",
    summaryEn: "Native dialog modal.",
    browserSupport: "Baseline 2022+",
    specs: {
      states: ["Open / Closed"],
      accessibility: ["Esc dismiss"],
      antiPatterns: ["Avoid max-height only"],
    },
    files: {
      html: '<dialog id="d"></dialog>',
      css: "dialog { color: var(--color-text, #0f172a); }",
      js: "console.log('ok');",
    },
  };
  const cssVars = designSpecToCssVars(BUILTIN_STYLE_PRESETS[0].spec);
  const doc = buildSandboxSrcdoc(sampleItem, cssVars);
  assert.match(doc, /<!doctype html>/i);
  assert.match(doc, /--color-primary:/);
  assert.match(doc, /<dialog id="d"><\/dialog>/);
  assert.match(doc, /console\.log\('ok'\)/);

  const md = formatDesignMdSnippet(sampleItem);
  assert.match(md, /### Native Dialog Modal/);
  assert.match(md, /#### Anti-Patterns/);

  const ai = formatCopyForAi(sampleItem, cssVars, "Default Light");
  assert.match(ai, /## 1\. Active Design Tokens/);
  assert.match(ai, /## 5\. Native JavaScript Reference/);

  const mobileOnly = {
    ...sampleItem,
    id: "mobile-only",
    platforms: ["mobile"],
  };
  assert.equal(
    filterFrontendSpecs([sampleItem, mobileOnly], "all", "", "mobile").length,
    1,
  );
  assert.equal(
    filterFrontendSpecs([sampleItem, mobileOnly], "all", "", "web").length,
    1,
  );
  assert.equal(
    filterFrontendSpecs([sampleItem, mobileOnly], "all", "", "desktop").length,
    1,
  );
});

test("Frontend Specs page and design token utils enforce zero persistence", () => {
  const files = [
    "src/features/frontend-specs/FrontendSpecsPage.tsx",
    "src/features/frontend-specs/sandbox.ts",
    "src/utils/designTokens/index.ts",
  ];
  for (const file of files) {
    const src = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    assert.doesNotMatch(
      src,
      /\b(?:localStorage|sessionStorage|indexedDB)\s*[.[\(]/,
    );
  }
});
