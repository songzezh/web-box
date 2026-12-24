/**
 * @file Multi-format engineering exporters for Typography Lab:
 * - CSS Variables (strictly aligned with UniversalDesignTokens protocol)
 * - Fluid CSS clamp() stylesheet
 * - Tailwind CSS config (`theme.extend.fontFamily` & `fontSize`)
 * - DESIGN.md Typography section (Google Stitch + CJK rules)
 * - Copy for AI structured integration prompt
 *
 * 多格式工程化导出引擎：CSS Variables、Fluid clamp()、Tailwind Config、DESIGN.md 章节与 Copy for AI。
 */
import type {
  TypographyExportFormat,
  TypographyState,
} from "../../types/typography.ts";
import { getPresetById } from "../../data/typographyPresets.ts";
import { computeTypeScale, formatTrimmedNumber } from "./scaleCalculator.ts";

function formatEm(val: number): string {
  if (Math.abs(val) < 0.0005) return "0em";
  return `${formatTrimmedNumber(val, 3)}em`;
}

/**
 * Split a CSS font-family stack string into clean Tailwind fontFamily array entries.
 */
function parseFontStackToArray(stack: string): string[] {
  return stack
    .split(",")
    .map((part) => part.trim().replace(/^["']|["']$/g, ""))
    .filter(Boolean);
}

/**
 * Export `:root` CSS variables strictly compatible with `src/types/designTokens.ts`
 * (`--font-sans`, `--font-mono`, `--font-size-base`, `--line-height-base`) plus full
 * modular type scale tokens (`--text-h1`..`--text-caption`, `--measure-body`).
 */
export function exportCssVariables(state: TypographyState): string {
  const levels = computeTypeScale(state);
  const bodyLevel = levels.find((l) => l.id === "body")!;

  const scaleLines = levels
    .map(
      (level) =>
        `  ${level.cssVarName}: ${level.cssValue}; /* ${level.staticPx}px · lh ${level.lineHeight} */`,
    )
    .join("\n");

  return `:root {
  /* Universal Design Tokens (aligned with designTokens.ts) */
  --font-sans: ${state.fonts.bodyStack};
  --font-heading: ${state.fonts.headingStack};
  --font-mono: ${state.fonts.monoStack};
  --font-size-base: ${state.baseSizePx}px;
  --line-height-base: ${state.body.lineHeight};

  /* Type Scale (${state.scaleMode === "fluid" ? `Fluid ${state.fluid.minViewportPx}px–${state.fluid.maxViewportPx}px` : `Static · Ratio ${state.scaleRatio}`}) */
${scaleLines}

  /* Rhythm & Reading Measure */
  --heading-weight: ${state.heading.weight};
  --heading-line-height: ${state.heading.lineHeight};
  --heading-letter-spacing: ${formatEm(state.heading.letterSpacingEm)};
  --body-weight: ${state.body.weight};
  --body-line-height: ${bodyLevel.lineHeight};
  --body-letter-spacing: ${formatEm(state.body.letterSpacingEm)};
  --paragraph-spacing: ${formatTrimmedNumber(state.body.paragraphSpacingEm, 2)}em;
  --measure-body: ${Math.round(state.body.measureCh)}ch;
  --font-numeric: ${state.body.tabularNums ? "tabular-nums" : "normal"};
}`;
}

/**
 * Export native CSS `clamp()` responsive fluid scale tokens and base utility rules.
 */
export function exportFluidClampCss(state: TypographyState): string {
  const levels = computeTypeScale(state);
  const lines = levels
    .map(
      (level) =>
        `  ${level.cssVarName}: ${level.clampCss}; /* ${level.minPx}px @ ${state.fluid.minViewportPx}px -> ${level.staticPx}px @ ${state.fluid.maxViewportPx}px */`,
    )
    .join("\n");

  return `/* Fluid Typography Scale (${state.fluid.minViewportPx}px -> ${state.fluid.maxViewportPx}px) */
:root {
  --font-heading: ${state.fonts.headingStack};
  --font-sans: ${state.fonts.bodyStack};
  --font-mono: ${state.fonts.monoStack};
  --font-size-base: ${levels.find((l) => l.id === "body")!.clampCss};
  --line-height-base: ${state.body.lineHeight};
${lines}
  --measure-body: ${Math.round(state.body.measureCh)}ch;
}

body {
  font-family: var(--font-sans);
  font-size: var(--text-body);
  font-weight: ${state.body.weight};
  line-height: var(--line-height-base);
  letter-spacing: ${formatEm(state.body.letterSpacingEm)};${
    state.body.tabularNums ? "\n  font-variant-numeric: tabular-nums;" : ""
  }
}

h1, h2, h3, h4, h5, h6 {
  font-family: var(--font-heading);
  font-weight: ${state.heading.weight};
  letter-spacing: ${formatEm(state.heading.letterSpacingEm)};
}`;
}

/**
 * Export Tailwind CSS `theme.extend` snippet with `fontFamily` and `fontSize` tuples.
 */
export function exportTailwindConfig(state: TypographyState): string {
  const levels = computeTypeScale(state);
  const headingArr = parseFontStackToArray(state.fonts.headingStack);
  const bodyArr = parseFontStackToArray(state.fonts.bodyStack);
  const monoArr = parseFontStackToArray(state.fonts.monoStack);

  const fontSizeEntries = levels
    .map((level) => {
      const tuple = `["${level.cssValue}", { lineHeight: "${level.lineHeight}", letterSpacing: "${formatEm(level.letterSpacingEm)}", fontWeight: "${level.weight}" }]`;
      return `        "${level.id}": ${tuple},`;
    })
    .join("\n");

  return `// tailwind.config.js (or .ts)
export default {
  theme: {
    extend: {
      fontFamily: {
        heading: ${JSON.stringify(headingArr)},
        sans: ${JSON.stringify(bodyArr)},
        mono: ${JSON.stringify(monoArr)},
      },
      fontSize: {
${fontSizeEntries}
      },
      maxWidth: {
        prose: "${Math.round(state.body.measureCh)}ch",
      },
    },
  },
};`;
}

/**
 * Export a standardized `## Typography` Markdown section compatible with Design.md Generator
 * (Google Stitch + CJK specification format).
 */
export function exportDesignMdSection(state: TypographyState): string {
  const levels = computeTypeScale(state);
  const preset = getPresetById(state.presetId);

  const tableRows = levels
    .map(
      (level) =>
        `| ${level.label} | \`${level.cssVarName}\` | \`${level.cssValue}\` (${level.staticPx}px) | ${level.weight} | ${level.lineHeight} | ${formatEm(level.letterSpacingEm)} |`,
    )
    .join("\n");

  const cjkRulesList = state.cjkRules.map((rule) => `- ${rule}`).join("\n");

  return `## Typography

### Font Families
- **Heading Font**: \`${state.fonts.headingStack}\`
- **Primary Font**: \`${state.fonts.bodyStack}\`
- **Monospace Font**: \`${state.fonts.monoStack}\`

### Scale Parameters
- **Preset**: ${preset.name} (${preset.nameZh})
- **Scale Mode**: \`${state.scaleMode}\`${
    state.scaleMode === "fluid"
      ? ` (${state.fluid.minViewportPx}px → ${state.fluid.maxViewportPx}px, mobile base ${state.fluid.minBaseSizePx}px / ratio ${state.fluid.minScaleRatio})`
      : ""
  }
- **Base Size**: \`${state.baseSizePx}px\` · **Ratio**: \`${state.scaleRatio}\`
- **Reading Measure**: \`${Math.round(state.body.measureCh)}ch\` · **Paragraph Spacing**: \`${formatTrimmedNumber(state.body.paragraphSpacingEm, 2)}em\`
- **Numeric Figures**: \`${state.body.tabularNums ? "tabular-nums" : "proportional-nums"}\`

### Type Scale Hierarchy

| Role | Token | Size | Weight | Line Height | Letter Spacing |
| ---- | ----- | ---- | ------ | ----------- | -------------- |
${tableRows}

### CJK & Mixed-Script Rules
${cjkRulesList}`;
}

/**
 * Export a structured AI integration prompt containing scale parameters, CSS variables / clamp(),
 * CJK typography constraints, and non-destructive integration guardrails.
 */
export function exportCopyForAi(state: TypographyState): string {
  const preset = getPresetById(state.presetId);
  const cssCode =
    state.scaleMode === "fluid"
      ? exportFluidClampCss(state)
      : exportCssVariables(state);
  const cjkRules = state.cjkRules
    .map((rule, idx) => `${idx + 1}. ${rule}`)
    .join("\n");

  return `# Typography Integration Spec (from Web Box Typography Lab)

## 1. Summary
- **Preset**: ${preset.name} (${preset.nameZh})
- **Mode**: ${state.scaleMode === "fluid" ? `Fluid CSS clamp() (${state.fluid.minViewportPx}px–${state.fluid.maxViewportPx}px)` : "Static rem modular scale"}
- **Base / Ratio**: ${state.baseSizePx}px / ${state.scaleRatio}
- **Reading Measure**: ${Math.round(state.body.measureCh)}ch · **Tabular Nums**: ${state.body.tabularNums ? "Enabled" : "Disabled"}

## 2. CSS Tokens & Type Scale
\`\`\`css
${cssCode}
\`\`\`

## 3. CJK & Mixed-Script Constraints
${cjkRules}

## 4. Integration Rules (Important)
- Do NOT load external Google Fonts or third-party font CDNs; keep the zero-dependency cross-platform system + CJK font stacks above.
- Scope or map these CSS custom properties to the project's existing design token file without overwriting unrelated color, spacing, or layout tokens.
- Apply \`font-variant-numeric: tabular-nums\` on KPI numbers, tables, badges, and timestamps when enabled.`;
}

/**
 * Dispatch exporter by selected quick-export tab format.
 */
export function exportTypographyByFormat(
  state: TypographyState,
  format: TypographyExportFormat,
): string {
  switch (format) {
    case "css-vars":
      return exportCssVariables(state);
    case "fluid-clamp":
      return exportFluidClampCss(state);
    case "tailwind":
      return exportTailwindConfig(state);
    case "design-md":
      return exportDesignMdSection(state);
  }
}
