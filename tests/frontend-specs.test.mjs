import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  BUILTIN_STYLE_PRESETS,
  designSpecToCssVars,
  parseDesignMdToSpec,
  resolveUniversalTokens,
} from "../src/utils/designTokens/index.ts";
import { typographyStateToUniversalTokens } from "../src/utils/typography/designMdBridge.ts";
import { TYPOGRAPHY_PRESETS } from "../src/data/typographyPresets.ts";
import {
  SANDBOX_TOKEN_MESSAGE_TYPE,
  buildSandboxSrcdoc,
  filterFrontendSpecs,
  formatCopyForAi,
  formatDesignMdSnippet,
} from "../src/features/frontend-specs/sandbox.ts";
import {
  applyQuickTokenOverrides,
  evaluateUniversalTokenContrast,
} from "../src/features/frontend-specs/tokenAudit.ts";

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

  const cssWithTypo = designSpecToCssVars({
    name: "Editorial Typo",
    colorScheme: "light",
    tokens: {
      fontHeading: 'Georgia, serif',
      textH1: "2.5rem",
      textH2: "1.875rem",
      textH3: "1.375rem",
      textBody: "1rem",
      textCaption: "0.75rem",
      measureBody: "68ch",
    },
  });
  assert.match(cssWithTypo, /--font-heading:\s*Georgia, serif;/);
  assert.match(cssWithTypo, /--text-h1:\s*2\.5rem;/);
  assert.match(cssWithTypo, /--text-caption:\s*0\.75rem;/);
  assert.match(cssWithTypo, /--measure-body:\s*68ch;/);
});

test("typographyStateToUniversalTokens forwards full type scale and measure variables", () => {
  const tokens = typographyStateToUniversalTokens(TYPOGRAPHY_PRESETS[0].state);
  assert.ok(tokens.fontSans);
  assert.ok(tokens.fontHeading);
  assert.ok(tokens.textH1);
  assert.ok(tokens.textH2);
  assert.ok(tokens.textH3);
  assert.ok(tokens.textBody);
  assert.ok(tokens.textCaption);
  assert.match(tokens.measureBody ?? "", /^\d+ch$/);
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
  assert.match(doc, /<style id="fs-tokens">/);
  assert.match(doc, new RegExp(SANDBOX_TOKEN_MESSAGE_TYPE));
  assert.match(doc, /--color-primary:/);
  assert.match(doc, /<dialog id="d"><\/dialog>/);
  assert.match(doc, /console\.log\('ok'\)/);

  const md = formatDesignMdSnippet(sampleItem);
  assert.match(md, /### Native Dialog Modal/);
  assert.match(md, /#### Anti-Patterns/);

  const ai = formatCopyForAi(sampleItem, cssVars, "Default Light");
  assert.match(ai, /## 1\. Active Design Tokens/);
  assert.match(ai, /## 5\. Native JavaScript Reference/);

  const scenarioItem = {
    ...sampleItem,
    id: "scenario-saas-dashboard",
    category: "scenario",
    subgroup: "system-scenarios",
  };
  const scenarioDoc = buildSandboxSrcdoc(scenarioItem, cssVars, {
    isFullPage: true,
    isMobileFrame: false,
  });
  assert.match(scenarioDoc, /padding:\s*0;/);
  const scenarioAi = formatCopyForAi(scenarioItem, cssVars, "Default Light");
  assert.match(scenarioAi, /full-page system scenario starter template/i);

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

test("evaluateUniversalTokenContrast and applyQuickTokenOverrides audit and tweak tokens purely", () => {
  const baseSpec = BUILTIN_STYLE_PRESETS[0].spec;
  const baseTokens = resolveUniversalTokens(baseSpec);
  const audit = evaluateUniversalTokenContrast(baseTokens);
  assert.equal(audit.rows.length, 4);
  assert.equal(audit.passCount + audit.failCount, 4);
  assert.equal(audit.allPassAA, true);

  const tweaked = applyQuickTokenOverrides(baseSpec, {
    colorPrimary: "#eab308",
    radiusMdPx: 0,
    fontSizeBasePx: 16,
  });
  assert.equal(tweaked.tokens.colorPrimary, "#eab308");
  assert.equal(tweaked.tokens.radiusSm, "0px");
  assert.equal(tweaked.tokens.radiusMd, "0px");
  assert.equal(tweaked.tokens.radiusLg, "0px");
  assert.equal(tweaked.tokens.fontSizeBase, "16px");
  // Low-contrast yellow primary with white button ink should flag AA warning
  const tweakedAudit = evaluateUniversalTokenContrast(
    resolveUniversalTokens(tweaked),
  );
  assert.equal(tweakedAudit.allPassAA, false);
  assert.ok(tweakedAudit.failCount >= 1);
});

test("Frontend Specs page and design token utils enforce zero persistence", () => {
  const files = [
    "src/features/frontend-specs/FrontendSpecsPage.tsx",
    "src/features/frontend-specs/sandbox.ts",
    "src/features/frontend-specs/tokenAudit.ts",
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
