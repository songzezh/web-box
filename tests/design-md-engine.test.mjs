/**
 * @file Unit tests for Design.md Generator WP-1 pure domain engine:
 * - Structured DesignSystemSpec presets & read-only Fork immutability
 * - Deterministic bilingual (en/zh) DESIGN.md serializer & JSON exporter
 * - UniversalDesignTokens / Frontend Specs / Typography / Scoped Preview projections
 * - WCAG 2.1 contrast auditing (reusing colorMath.ts)
 * - External Markdown & Japanese-to-English (awesome-design-md-jp) parser
 * - Lossless legacy DesignMdRecord adapter
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  DESIGN_MD_PRESETS,
  forkDesignSystemSpec,
  getDesignMdPresetById,
} from "../src/data/designMdPresets.ts";
import {
  applyPaletteColorsToSpec,
  buildDesignSpecShareUrl,
  decodeDesignSpecFromUrlParam,
  deriveHoverColor,
  designSystemSpecToCssVariables,
  designSystemSpecToDesignSpec,
  designSystemSpecToPreviewColors,
  designSystemSpecToScopedStyle,
  designSystemSpecToUniversalTokens,
  encodeDesignSpecToUrlParam,
  evaluateSpecContrast,
  getDesignMdSessionSnapshot,
  isJapaneseMarkdown,
  legacyRecordToDesignSystemSpec,
  mergeFrontendSpecIntoDesignSpec,
  parseDesignSpecJsonImport,
  parseMarkdownToDesignSpec,
  resetDesignMdSessionStore,
  resolveOnColorInk,
  serializeCopyForAi,
  serializeDesignSpecToDtcgJson,
  serializeDesignSpecToJson,
  serializeDesignSpecToMarkdown,
  serializeDesignSpecToTailwindV4,
  translateJapaneseDesignTermsToEnglish,
  updateDesignMdSession,
  validateDesignSystemSpec,
} from "../src/utils/designMd/index.ts";
import { parseDesignMdToTypographySpec } from "../src/utils/typography/designMdBridge.ts";

test("DESIGN_MD_PRESETS ships 6 zero-CDN read-only presets with WCAG-safe primary text contrast", () => {
  assert.equal(DESIGN_MD_PRESETS.length, 6);
  const ids = new Set(DESIGN_MD_PRESETS.map((p) => p.id));
  assert.equal(ids.size, 6);

  for (const preset of DESIGN_MD_PRESETS) {
    assert.equal(preset.isPreset, true);
    assert.ok(preset.name.length > 0);
    assert.ok(preset.nameZh && preset.nameZh.length > 0);
    assert.ok(preset.colors.length >= 8);
    assert.ok(preset.typography.cjkRules.length >= 3);
    assert.ok(!preset.typography.headingFontStack.includes("http"));
    assert.ok(!preset.typography.bodyFontStack.includes("http"));
    assert.ok(preset.dos.length >= 2);
    assert.ok(preset.donts.length >= 2);

    const checks = evaluateSpecContrast(preset);
    const textOnBg = checks.find((c) => c.id === "text-on-bg");
    assert.ok(textOnBg, `missing text-on-bg check for ${preset.id}`);
    assert.ok(
      textOnBg.ratio >= 7,
      `expected AAA contrast (>=7) for ${preset.id}, got ${textOnBg.ratio}`,
    );
  }
});

test("forkDesignSystemSpec creates an isolated mutable copy without mutating the read-only preset", () => {
  const source = getDesignMdPresetById("wafuu-editorial-serif");
  assert.ok(source);

  const forked = forkDesignSystemSpec(source, { id: "forked-1" });
  assert.equal(forked.id, "forked-1");
  assert.equal(forked.isPreset, false);
  assert.match(forked.name, /\(Copy\)$/);
  assert.match(forked.nameZh ?? "", /（副本）$/);

  forked.colors[0].hex = "#123456";
  forked.typography.baseSizePx = 20;
  assert.equal(source.colors[0].hex, "#B91C1C");
  assert.equal(source.typography.baseSizePx, 16);
  assert.equal(source.isPreset, true);
});

test("token projections align with UniversalDesignTokens, TypographyPreviewColors, and Scoped Preview", () => {
  const darkPreset = getDesignMdPresetById("dark-developer-terminal");
  assert.ok(darkPreset);

  const universal = designSystemSpecToUniversalTokens(darkPreset);
  assert.equal(universal.colorBg, "#0B1120");
  assert.equal(universal.colorPrimary, "#38BDF8");
  assert.equal(universal.fontSizeBase, "14px");
  assert.ok(universal.fontHeading && universal.fontHeading.length > 0);

  const frontendSpec = designSystemSpecToDesignSpec(darkPreset);
  assert.equal(frontendSpec.colorScheme, "dark");
  assert.equal(frontendSpec.tokens.colorPrimary, "#38BDF8");

  const previewColors = designSystemSpecToPreviewColors(darkPreset);
  assert.equal(previewColors.background, "#0B1120");
  assert.equal(previewColors.primary, "#38BDF8");

  // Bright cyan CTA must automatically pick dark ink for high contrast
  assert.equal(resolveOnColorInk("#38BDF8"), "#1C1917");
  assert.equal(resolveOnColorInk("#0F62FE"), "#FFFFFF");

  const cssVars = designSystemSpecToCssVariables(darkPreset);
  assert.match(cssVars, /--color-primary:\s*#38BDF8;/);
  assert.match(cssVars, /--font-heading:/);
  assert.match(cssVars, /--container-max-width:\s*1584px;/);

  const scoped = designSystemSpecToScopedStyle(darkPreset);
  assert.equal(scoped.colorScheme, "dark");
  assert.equal(scoped["--dm-color-on-primary"], "#1C1917");
  assert.equal(scoped["--dm-color-bg"], "#0B1120");
});

test("serializeDesignSpecToMarkdown supports deterministic en and zh export with lossless round-trip", () => {
  const carbon = getDesignMdPresetById("ibm-carbon-industrial");
  assert.ok(carbon);

  const enMd = serializeDesignSpecToMarkdown(carbon, "en");
  const zhMd = serializeDesignSpecToMarkdown(carbon, "zh");

  assert.match(enMd, /## 1\. Visual Theme & Atmosphere/);
  assert.match(enMd, /## 3\. Typography & CJK Rules/);
  assert.match(enMd, /--color-primary:\s*#0F62FE;/);
  assert.match(zhMd, /## 1\. 视觉主题与氛围/);
  assert.match(zhMd, /## 2\. 色彩系统与语义角色/);
  assert.match(zhMd, /## 6\. 推荐与禁止项/);

  // Round-trip English Markdown back into DesignSystemSpec
  const parsedEn = parseMarkdownToDesignSpec(enMd);
  assert.equal(parsedEn.translatedFromJapanese, false);
  assert.equal(parsedEn.spec.name, "IBM Carbon Industrial");
  assert.equal(parsedEn.spec.colorMode, "light");
  assert.equal(parsedEn.spec.layout.radiusSm, "0px");
  assert.equal(parsedEn.spec.layout.maxWidthPx, 1584);
  assert.equal(parsedEn.spec.layout.spacingUnitPx, 8);
  assert.equal(
    parsedEn.spec.colors.find((c) => c.role === "primary")?.hex,
    "#0F62FE",
  );
  assert.ok(parsedEn.spec.dos.length >= 2);
  assert.ok(parsedEn.spec.donts.length >= 2);

  // Also verify compatibility with Typography Lab's parser
  const parsedTypo = parseDesignMdToTypographySpec(enMd);
  assert.equal(parsedTypo.baseSizePx, 14);
  assert.equal(parsedTypo.lineHeight, 1.5);
  assert.ok(parsedTypo.cjkRules && parsedTypo.cjkRules.length >= 3);

  // JSON export is valid and strips preset lock
  const exportedJson = JSON.parse(serializeDesignSpecToJson(carbon));
  assert.equal(exportedJson.schema, "web-box:design-spec:v2");
  assert.equal(exportedJson.spec.isPreset, false);
  assert.equal(exportedJson.spec.id, "ibm-carbon-industrial");
});

test("parseMarkdownToDesignSpec detects Japanese templates and translates structure/terms to English", () => {
  const japaneseSample = `---
name: 和紙エディトリアル
---

# 和紙エディトリアル — DESIGN.md

## 1. ビジュアルテーマと雰囲気
和紙と墨色を基調とした落ち着いたデザインシステム。

## 2. カラーパレットと役割
\`\`\`css
:root {
  --color-primary: #b91c1c;
  --color-bg: #faf8f4;
  --color-surface: #f2efe9;
  --color-text: #1c1917;
  --color-border: #d6d3cd;
}
\`\`\`

## 3. タイポグラフィルール
- **見出しフォント**: 游明朝, Hiragino Mincho ProN, serif
- **本文フォント**: 游ゴシック, Hiragino Sans, sans-serif
- **等幅フォント**: IBM Plex Mono, monospace
- **ベースサイズ**: 16px

### 和文・欧文混排ルール
- 和文の斜体は禁止。
- 数字は等幅を使用すること。

## 4. レイアウト原則
- **ベーススペーシング**: 8px
- **最大コンテナ幅**: 1120px

## 5. コンポーネントスタイル
- **ボタン**: 角丸なしの朱色プライマリボタンを使用。
- **カード**: フラットな和紙サーフェスを使用。

## 6. 推奨事項と禁止事項

### 推奨事項
- 十分な余白とコントラスト比を維持すること。

### 禁止事項
- 重いドロップシャドウを避けること。
`;

  assert.equal(isJapaneseMarkdown(japaneseSample), true);
  assert.equal(isJapaneseMarkdown("# English DESIGN.md"), false);

  const normalizedHeading =
    translateJapaneseDesignTermsToEnglish("## 2. カラーパレットと役割");
  assert.match(normalizedHeading, /Color Palette & Roles/);

  const parsed = parseMarkdownToDesignSpec(japaneseSample);
  assert.equal(parsed.translatedFromJapanese, true);
  assert.ok(parsed.warnings.length >= 1);
  assert.equal(parsed.spec.colorMode, "light");
  assert.equal(
    parsed.spec.colors.find((c) => c.role === "primary")?.hex,
    "#B91C1C",
  );
  assert.equal(parsed.spec.typography.baseSizePx, 16);
  assert.match(parsed.spec.typography.headingFontStack, /Yu Mincho/);
  assert.match(parsed.spec.typography.bodyFontStack, /Yu Gothic/);
  assert.equal(parsed.spec.layout.spacingUnitPx, 8);
  assert.equal(parsed.spec.layout.maxWidthPx, 1120);
  assert.ok(parsed.spec.dos.some((d) => /contrast ratio/i.test(d)));
  assert.ok(parsed.spec.donts.some((d) => /must be avoided/i.test(d)));
  assert.ok(parsed.spec.tags.includes("imported-jp-to-en"));
});

test("legacyRecordToDesignSystemSpec losslessly adapts old DesignMdRecord while preserving raw content", () => {
  const legacyRecord = {
    id: "legacy-1",
    mode: "record",
    title: "Acme Legacy System",
    titleZh: "Acme 旧版规范",
    description: "Migrated from Prompt & Skill",
    categoryId: "design-tokens",
    tags: ["legacy", "tokens"],
    fileName: "DESIGN.md",
    content:
      "# Acme\n\n```css\n:root {\n  --color-primary: #fe551b;\n  --color-bg: #111827;\n}\n```\n",
    sourceUrl: "https://example.com/acme",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
  };

  const adapted = legacyRecordToDesignSystemSpec(legacyRecord);
  assert.equal(adapted.id, "legacy-1");
  assert.equal(adapted.name, "Acme Legacy System");
  assert.equal(adapted.nameZh, "Acme 旧版规范");
  assert.equal(adapted.isPreset, false);
  assert.equal(adapted.colorMode, "dark");
  assert.equal(
    adapted.colors.find((c) => c.role === "primary")?.hex,
    "#FE551B",
  );
  assert.equal(adapted.legacyRawContent, legacyRecord.content);
  assert.equal(adapted.sourceUrl, "https://example.com/acme");
});

test("applyPaletteColorsToSpec maps Color Palette swatches safely without breaking background/text contrast", () => {
  const base = forkDesignSystemSpec(
    getDesignMdPresetById("modern-compact-saas"),
    { id: "color-import-1" },
  );
  const bgBefore = base.colors.find((c) => c.role === "background")?.hex;
  const textBefore = base.colors.find((c) => c.role === "text")?.hex;

  const updated = applyPaletteColorsToSpec(base, [
    "#0ea5e9",
    "#10b981",
    "#f59e0b",
    "#0EA5E9", // duplicate ignored
  ]);

  assert.equal(
    updated.colors.find((c) => c.role === "primary")?.hex,
    "#0EA5E9",
  );
  assert.equal(
    updated.colors.find((c) => c.role === "primaryHover")?.hex,
    deriveHoverColor("#0EA5E9", "light"),
  );
  assert.equal(
    updated.colors.find((c) => c.role === "paletteAccent1")?.hex,
    "#10B981",
  );
  assert.equal(
    updated.colors.find((c) => c.role === "paletteAccent2")?.hex,
    "#F59E0B",
  );
  assert.equal(
    updated.colors.find((c) => c.role === "background")?.hex,
    bgBefore,
  );
  assert.equal(
    updated.colors.find((c) => c.role === "text")?.hex,
    textBefore,
  );
});

test("mergeFrontendSpecIntoDesignSpec routes component rules and deduplicates anti-patterns", () => {
  const base = forkDesignSystemSpec(
    getDesignMdPresetById("ibm-carbon-industrial"),
    { id: "fs-merge-1" },
  );
  const merged = mergeFrontendSpecIntoDesignSpec(base, {
    source: "frontend-specs-send",
    specTerm: "Combobox",
    specTitle: "可搜索下拉框",
    category: "components",
    summaryRule: "Support ArrowUp/ArrowDown and aria-activedescendant.",
    antiPatterns: [
      "Do not trap keyboard focus inside an open dropdown.",
      base.donts[0], // duplicate should not be added twice
    ],
    snippetMarkdown: "### Combobox",
  });

  assert.match(merged.components.inputs, /\[Combobox\]/);
  assert.ok(
    merged.donts.includes("Do not trap keyboard focus inside an open dropdown."),
  );
  assert.equal(
    merged.donts.filter((d) => d === base.donts[0]).length,
    1,
  );

  // Pure in-memory session store round-trip & reset
  resetDesignMdSessionStore();
  updateDesignMdSession((prev) => ({
    ...prev,
    customSpecs: [merged],
    activeSpecId: merged.id,
  }));
  assert.equal(getDesignMdSessionSnapshot().activeSpecId, "fs-merge-1");
  assert.equal(getDesignMdSessionSnapshot().customSpecs.length, 1);
  resetDesignMdSessionStore();
  assert.equal(getDesignMdSessionSnapshot().customSpecs.length, 0);
});

test("parseDesignSpecJsonImport handles single v2, batch bundle v2, and rejects malformed JSON safely", () => {
  const preset = getDesignMdPresetById("wafuu-editorial-serif");
  assert.ok(preset);

  // Single v2 round-trip
  const singleJson = serializeDesignSpecToJson(preset);
  const importedSingle = parseDesignSpecJsonImport(singleJson);
  assert.equal(importedSingle.length, 1);
  assert.equal(importedSingle[0].name, "Wafuu Editorial Serif");
  assert.equal(importedSingle[0].isPreset, false);

  // Batch bundle v2 round-trip (matches handleExportLegacyBackup format)
  const bundleJson = JSON.stringify({
    schema: "web-box:design-spec-bundle:v2",
    exportedAt: new Date().toISOString(),
    specs: [preset, getDesignMdPresetById("dark-developer-terminal")],
  });
  const importedBundle = parseDesignSpecJsonImport(bundleJson);
  assert.equal(importedBundle.length, 2);
  assert.equal(importedBundle[1].colorMode, "dark");

  // Partial v2 object safely fills missing nested fields without crashing
  const partialValidated = validateDesignSystemSpec({
    name: "Minimal Partial Spec",
    colorMode: "dark",
  });
  assert.equal(partialValidated.name, "Minimal Partial Spec");
  assert.ok(partialValidated.colors.length >= 8);
  assert.ok(partialValidated.components.navigation.length > 0);

  // Rejects invalid / nameless payloads
  assert.throws(() => validateDesignSystemSpec({}));
  assert.throws(() => parseDesignSpecJsonImport('{"schema":"unknown"}'));

  // Copy for AI bundles CSS vars, WCAG contrast baseline, and DESIGN.md
  const aiEn = serializeCopyForAi(preset, "en");
  const aiZh = serializeCopyForAi(preset, "zh");
  assert.match(aiEn, /# AI Design System Integration Spec:/);
  assert.match(aiEn, /--color-primary:/);
  assert.match(aiEn, /WCAG 2\.1 Contrast Baseline/);
  assert.match(aiZh, /# AI 设计系统集成指令：/);
  assert.match(aiZh, /WCAG 2\.1 对比度基线/);
});

test("Tailwind v4 @theme, W3C DTCG JSON, and Base64URL share links round-trip cleanly", () => {
  const saas = getDesignMdPresetById("modern-compact-saas");
  assert.ok(saas);

  const tw = serializeDesignSpecToTailwindV4(saas);
  assert.match(tw, /@import "tailwindcss";/);
  assert.match(tw, /@theme \{/);
  assert.match(tw, /--color-primary:\s*#4F46E5;/);
  assert.match(tw, /--font-heading:/);

  const dtcg = JSON.parse(serializeDesignSpecToDtcgJson(saas));
  assert.equal(dtcg.$schema, "https://tr.designtokens.org/format/");
  assert.equal(dtcg.color.primary.$value, "#4F46E5");
  assert.equal(dtcg.color.primary.$type, "color");
  assert.equal(dtcg.dimension.radiusMd.$value, "6px");

  // UTF-8 Base64URL round-trip preserves Chinese name & tokens
  const encoded = encodeDesignSpecToUrlParam(saas);
  assert.ok(!/[+/=]/.test(encoded));
  const decoded = decodeDesignSpecFromUrlParam(encoded);
  assert.ok(decoded);
  assert.equal(decoded.name, saas.name);
  assert.equal(decoded.nameZh, saas.nameZh);
  assert.equal(decoded.isPreset, false);
  assert.equal(
    decoded.colors.find((c) => c.role === "primary")?.hex,
    "#4F46E5",
  );

  // Tampered/invalid URL tokens safely return null
  assert.equal(decodeDesignSpecFromUrlParam("!!!invalid!!!"), null);
  assert.equal(decodeDesignSpecFromUrlParam(""), null);

  const shareUrl = buildDesignSpecShareUrl(
    saas,
    "https://example.com/web-box/#/design/design-md",
  );
  assert.match(
    shareUrl,
    /^https:\/\/example\.com\/web-box\/#\/design\/design-md\?spec=[A-Za-z0-9_-]+$/,
  );
});
