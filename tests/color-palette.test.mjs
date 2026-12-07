/**
 * @file Feature & regression tests for the Color Palette tool: color math, harmony
 * generation, lock preservation, WCAG 2.1 contrast, multi-format exporters, interactive
 * page flows, and strict non-persistence (no localStorage writes).
 *
 * 配色工具单元与集成测试：覆盖色彩转换解析、五种配色算法、锁定保活、WCAG 对比度、四格式导出、页面交互及无本地持久化约束。
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import { act, createElement } from "react";
import { MemoryRouter } from "react-router-dom";
import {
  buildPaletteCatalog,
  filterClassicPalettes,
  validatePalette,
} from "../src/features/color-palette/paletteCatalog.ts";
import {
  CUSTOM_CATEGORY_VALUE,
  PALETTE_COLLECTION_SCHEMA_REF,
  createInitialBuilderDraft,
  extractHexColorsFromText,
  getBuilderDownloadFileName,
  parseImportedPaletteFile,
  serializePaletteExportJson,
  slugifyPaletteId,
  validateBuilderDraft,
} from "../src/features/color-palette/paletteBuilder.ts";
import {
  HARMONY_RULES,
  applyHarmonyWithLocks,
  buildGradientCss,
  evaluateWcag,
  formatHsl,
  formatRgb,
  generateColorPairings,
  generateHarmonyColors,
  getContrastRatio,
  hexToHsl,
  hexToRgb,
  hslToHex,
  interpolateHexColors,
  parseColorInput,
  resizeSwatches,
  rgbToHex,
} from "../src/features/color-palette/colorMath.ts";
import {
  EXPORT_FORMATS,
  formatPaletteExport,
  getExportFileMeta,
} from "../src/features/color-palette/exporters.ts";
import {
  clampPrimaryColorIndex,
  computePaletteImageLayout,
  copyPaletteImageToClipboard,
  formatHslLabel,
  formatRgbLabel,
  getPaletteImageFileName,
  renderPaletteToCanvas,
  resolveGridColumns,
  resolvePrimaryBgTokens,
  wrapCanvasTextLines,
} from "../src/features/color-palette/paletteImageExporter.ts";

test("color math converts and parses HEX, RGB, and HSL values accurately", () => {
  assert.deepEqual(hexToRgb("#3B82F6"), { r: 59, g: 130, b: 246 });
  assert.equal(rgbToHex({ r: 59, g: 130, b: 246 }), "#3B82F6");
  assert.equal(formatRgb("#3B82F6"), "rgb(59, 130, 246)");

  const hsl = hexToHsl("#3B82F6");
  assert.equal(hsl.h, 217);
  assert.ok(hsl.s >= 90 && hsl.s <= 92);
  assert.ok(hsl.l >= 59 && hsl.l <= 61);
  assert.match(formatHsl("#3B82F6"), /^hsl\(217, \d+%, \d+%\)$/);

  assert.equal(parseColorInput("#f0a"), "#FF00AA");
  assert.equal(parseColorInput("  3b82f6 "), "#3B82F6");
  assert.equal(parseColorInput("rgb(59, 130, 246)"), "#3B82F6");
  assert.equal(parseColorInput("hsl(0, 100%, 50%)"), "#FF0000");
  assert.equal(parseColorInput("not-a-color"), null);
  assert.equal(parseColorInput("rgb(300, 0, 0)"), null);
  assert.equal(hslToHex({ h: 120, s: 100, l: 50 }), "#00FF00");
});

test("harmony generator produces valid hex palettes across all 5 rules and counts 3..6", () => {
  for (const rule of HARMONY_RULES) {
    for (const count of [3, 4, 5, 6]) {
      const colors = generateHarmonyColors("#3B82F6", rule, count);
      assert.equal(colors.length, count, `${rule} count=${count}`);
      for (const hex of colors) {
        assert.match(hex, /^#[0-9A-F]{6}$/, `${rule} invalid hex ${hex}`);
      }
    }
  }
});

test("applyHarmonyWithLocks preserves locked swatches and resizeSwatches clamps to 3..6", () => {
  const initial = [
    { id: "s1", hex: "#111111", locked: true },
    { id: "s2", hex: "#222222", locked: false },
    { id: "s3", hex: "#333333", locked: true },
    { id: "s4", hex: "#444444", locked: false },
  ];
  const next = applyHarmonyWithLocks("#FE551B", "triadic", initial, 4);
  assert.equal(next[0].hex, "#111111");
  assert.equal(next[0].locked, true);
  assert.equal(next[2].hex, "#333333");
  assert.equal(next[2].locked, true);
  assert.notEqual(next[1].hex, "#222222");

  const grown = resizeSwatches(next, 6, "#FE551B", "triadic");
  assert.equal(grown.length, 6);
  assert.equal(grown[0].hex, "#111111");

  const shrunk = resizeSwatches(grown, 2, "#FE551B", "triadic");
  assert.equal(shrunk.length, 3);
});

test("WCAG 2.1 contrast calculation classifies AAA, AA, AA-Large and Fail accurately", () => {
  assert.equal(getContrastRatio("#000000", "#FFFFFF"), 21);
  assert.equal(evaluateWcag("#000000", "#FFFFFF").level, "AAA");
  assert.equal(evaluateWcag("#FFFFFF", "#FFFFFF").level, "Fail");

  const mid = evaluateWcag("#57534D", "#FFFFFF");
  assert.ok(mid.ratio >= 4.5 && mid.aaNormal);

  const largeOnly = evaluateWcag("#949494", "#FFFFFF");
  assert.ok(largeOnly.ratio >= 3 && largeOnly.ratio < 4.5);
  assert.equal(largeOnly.level, "AA-Large");
});

test("gradient builder, color interpolation, and pairwise contrast generator behave accurately", () => {
  assert.equal(
    buildGradientCss(["#111111", "#FFFFFF"], "135deg", false),
    "background: linear-gradient(135deg, #111111, #FFFFFF);",
  );
  assert.equal(
    buildGradientCss(["#111111", "#FFFFFF"], "radial", true),
    "background: radial-gradient(circle, #FFFFFF, #111111);",
  );

  const rgbSteps = interpolateHexColors("#000000", "#FFFFFF", 5, "rgb");
  assert.equal(rgbSteps.length, 5);
  assert.equal(rgbSteps[0], "#000000");
  assert.equal(rgbSteps[2], "#808080");
  assert.equal(rgbSteps[4], "#FFFFFF");

  const hslSteps = interpolateHexColors("#FF0000", "#0000FF", 7, "hsl");
  assert.equal(hslSteps.length, 7);
  assert.equal(hslSteps[0], "#FF0000");
  assert.equal(hslSteps[6], "#0000FF");
  for (const hex of hslSteps) {
    assert.match(hex, /^#[0-9A-F]{6}$/);
  }

  const pairings = generateColorPairings([
    { hex: "#000000", name: "Black" },
    { hex: "#FFFFFF", name: "White" },
    { hex: "#777777", name: "Gray" },
  ]);
  assert.equal(pairings.length, 6);
  assert.equal(pairings[0].contrast.ratio, 21);
  assert.ok(pairings[0].cssSnippet.includes("background-color:"));
  assert.ok(pairings[0].cssSnippet.includes("color:"));
});

test("exporters produce valid CSS, Tailwind, SCSS, and JSON outputs", () => {
  const ctx = {
    name: "Ocean Breeze",
    harmony: "analogous",
    baseColor: "#3B82F6",
    colors: ["#1D4ED8", "#3B82F6", "#60A5FA"],
  };

  for (const format of EXPORT_FORMATS) {
    const out = formatPaletteExport(ctx, format);
    assert.ok(out.includes("#1D4ED8"));
    const meta = getExportFileMeta(format, ctx.name);
    assert.ok(meta.fileName.startsWith("ocean-breeze."));
  }

  assert.ok(formatPaletteExport(ctx, "css").includes(":root {"));
  assert.ok(formatPaletteExport(ctx, "tailwind").includes("export default"));
  assert.ok(formatPaletteExport(ctx, "scss").includes("$palette: ("));

  const parsed = JSON.parse(formatPaletteExport(ctx, "json"));
  assert.equal(parsed.name, "Ocean Breeze");
  assert.equal(parsed.colors.length, 3);
  assert.equal(parsed.colors[1].hex, "#3B82F6");
});

test("JSON palette files and schemas validate cleanly with 5 categories, 25 palettes, and resilient runtime checks", () => {
  const dataDir = new URL("../src/features/color-palette/data/", import.meta.url);
  const palettesDir = new URL("./palettes/", dataDir);

  const schema = JSON.parse(readFileSync(new URL("./schema.json", dataDir), "utf8"));
  const categoriesSchema = JSON.parse(
    readFileSync(new URL("./categories.schema.json", dataDir), "utf8"),
  );
  assert.equal(schema.type, "object");
  assert.equal(categoriesSchema.type, "object");

  const rawCategories = JSON.parse(
    readFileSync(new URL("./categories.json", dataDir), "utf8"),
  );
  assert.equal(rawCategories.$schema, "./categories.schema.json");

  const paletteFiles = readdirSync(palettesDir)
    .filter((f) => f.endsWith(".json"))
    .sort();
  assert.equal(paletteFiles.length, 5);

  const rawCollections = paletteFiles.map((file) => {
    const parsed = JSON.parse(readFileSync(new URL(file, palettesDir), "utf8"));
    assert.equal(parsed.$schema, "../schema.json", `${file} missing $schema`);
    return parsed;
  });

  const catalog = buildPaletteCatalog(rawCategories, rawCollections);
  assert.deepEqual(catalog.warnings, []);
  assert.equal(catalog.categories.length, 5);
  assert.equal(catalog.palettes.length, 25);
  assert.equal(new Set(catalog.palettes.map((p) => p.id)).size, 25);

  for (const cat of catalog.categories) {
    const items = filterClassicPalettes(catalog.palettes, cat.id, "");
    assert.equal(items.length, 5, `category ${cat.id} should have 5 palettes`);
  }

  for (const palette of catalog.palettes) {
    assert.ok(palette.name.zh.trim() && palette.name.en.trim());
    assert.ok(palette.colors.length >= 3 && palette.colors.length <= 6);
    for (const color of palette.colors) {
      assert.match(color.hex, /^#[0-9A-F]{6}$/);
      if (palette.category === "chinese-traditional") {
        assert.ok(color.name?.zh.trim(), `${palette.id} missing traditional name`);
      }
    }
  }

  assert.equal(
    filterClassicPalettes(catalog.palettes, "all", "朱砂")[0]?.id,
    "forbidden-city-crimson",
  );
  assert.equal(
    filterClassicPalettes(catalog.palettes, "all", "morandi")[0]?.id,
    "morandi-muted",
  );
  assert.equal(
    filterClassicPalettes(catalog.palettes, "japanese-style", "浮世绘")[0]?.id,
    "great-wave-kanagawa",
  );
  assert.equal(
    filterClassicPalettes(catalog.palettes, "all", "no-such-palette-xyz").length,
    0,
  );

  // Runtime validation filters invalid HEX, unknown category, wrong swatch count, and duplicate IDs
  const resilient = buildPaletteCatalog(
    {
      categories: [
        { id: "demo", name: { zh: "示例", en: "Demo" }, description: { zh: "描述", en: "Desc" }, order: 1 },
        { id: "demo", name: { zh: "重复", en: "Dup" }, description: { zh: "描述", en: "Desc" }, order: 2 },
      ],
    },
    [
      {
        palettes: [
          {
            id: "valid-one",
            name: { zh: "有效", en: "Valid" },
            category: "demo",
            tags: ["ok"],
            description: { zh: "描述", en: "Desc" },
            colors: [{ hex: "#f0a" }, { hex: "#112233" }, { hex: "#445566" }],
          },
          {
            id: "valid-one",
            name: { zh: "重复", en: "Dup" },
            category: "demo",
            tags: ["dup"],
            description: { zh: "描述", en: "Desc" },
            colors: [{ hex: "#000000" }, { hex: "#111111" }, { hex: "#222222" }],
          },
          {
            id: "bad-hex",
            name: { zh: "坏色", en: "Bad" },
            category: "demo",
            tags: ["bad"],
            description: { zh: "描述", en: "Desc" },
            colors: [{ hex: "#GGGGGG" }, { hex: "#111111" }, { hex: "#222222" }],
          },
          {
            id: "unknown-cat",
            name: { zh: "未知分类", en: "Unknown" },
            category: "missing-cat",
            tags: ["bad"],
            description: { zh: "描述", en: "Desc" },
            colors: [{ hex: "#000000" }, { hex: "#111111" }, { hex: "#222222" }],
          },
        ],
      },
    ],
  );
  assert.equal(resilient.categories.length, 1);
  assert.equal(resilient.palettes.length, 1);
  assert.equal(resilient.palettes[0].colors[0].hex, "#FF00AA");
  assert.equal(resilient.warnings.length, 4);
});

test("paletteBuilder helpers slugify IDs, extract batch HEX, validate schema, serialize and round-trip JSON", () => {
  assert.equal(slugifyPaletteId("  Forbidden City Crimson! "), "forbidden-city-crimson");
  assert.equal(slugifyPaletteId("Café Crème 2026"), "cafe-creme-2026");

  assert.deepEqual(
    extractHexColorsFromText("#264653, #2a9d8f | #f0a #e9c46a #f4a261 #e76f51 #111111"),
    ["#264653", "#2A9D8F", "#FF00AA", "#E9C46A", "#F4A261", "#E76F51"],
  );
  assert.deepEqual(extractHexColorsFromText("no hex colors here"), []);

  const draft = createInitialBuilderDraft("chinese-traditional", [
    "#B22C24",
    "#D9A84E",
    "#264653",
  ]);
  const emptyCheck = validateBuilderDraft(draft, new Set(["forbidden-city-crimson"]));
  assert.equal(emptyCheck.hasErrors, true);
  assert.equal(emptyCheck.palette, null);
  assert.equal(emptyCheck.errors.id, "required");
  assert.equal(emptyCheck.errors.nameZh, "required");
  assert.equal(emptyCheck.errors.tags, "required");

  // Fill valid fields and check duplicate ID warning + schema compatibility
  const validDraft = {
    ...draft,
    id: "bamboo-ink-mist",
    idTouched: true,
    nameZh: "竹影墨雾",
    nameEn: "Bamboo Ink Mist",
    tags: ["水墨", "国风"],
    descriptionZh: "清雅竹青与宣纸素白的传统东方配色。",
    descriptionEn: "Refined bamboo teal paired with ink wash tones.",
    source: "宋代文人画",
    author: "Demo Author",
    colors: [
      { key: "c1", hex: "#2f4f4f", nameZh: "墨青", nameEn: "Ink Teal" },
      { key: "c2", hex: "#73937e", nameZh: "竹青", nameEn: "" },
      { key: "c3", hex: "#f2efe9", nameZh: "", nameEn: "" },
    ],
  };

  const dupResult = validateBuilderDraft(validDraft, new Set(["bamboo-ink-mist"]));
  assert.equal(dupResult.hasErrors, false);
  assert.equal(dupResult.isDuplicateId, true);
  assert.ok(dupResult.palette);
  assert.deepEqual(dupResult.palette.colors[1].name, { zh: "竹青", en: "竹青" });
  assert.equal(dupResult.palette.colors[2].name, undefined);

  // Must pass catalog runtime validator cleanly
  assert.ok(validatePalette(dupResult.palette));

  const collectionJson = serializePaletteExportJson("collection", dupResult.palette, []);
  const parsedCollection = JSON.parse(collectionJson);
  assert.equal(parsedCollection.$schema, PALETTE_COLLECTION_SCHEMA_REF);
  assert.equal(parsedCollection.palettes.length, 1);
  assert.equal(parsedCollection.palettes[0].id, "bamboo-ink-mist");

  const singleJson = serializePaletteExportJson("single", dupResult.palette, []);
  const parsedSingle = JSON.parse(singleJson);
  assert.equal(parsedSingle.id, "bamboo-ink-mist");
  assert.equal(parsedSingle.$schema, undefined);

  // Validate against buildPaletteCatalog using actual categories.json
  const rawCategories = JSON.parse(
    readFileSync(
      new URL("../src/features/color-palette/data/categories.json", import.meta.url),
      "utf8",
    ),
  );
  const loaded = buildPaletteCatalog(rawCategories, [parsedCollection]);
  assert.deepEqual(loaded.warnings, []);
  assert.equal(loaded.palettes.length, 1);

  // Round-trip import from serialized collection & single JSON, plus invalid input rejection
  const importedCol = parseImportedPaletteFile(collectionJson);
  assert.equal(importedCol.error, false);
  assert.equal(importedCol.palettes.length, 1);
  assert.equal(importedCol.palettes[0].id, "bamboo-ink-mist");

  const importedSingle = parseImportedPaletteFile(singleJson);
  assert.equal(importedSingle.error, false);
  assert.equal(importedSingle.palettes.length, 1);

  assert.equal(parseImportedPaletteFile("not json").error, true);
  assert.equal(parseImportedPaletteFile('{"palettes": []}').error, true);

  // Custom category & filename derivation
  const customDraft = {
    ...validDraft,
    category: CUSTOM_CATEGORY_VALUE,
    customCategory: "seasonal-pastel",
  };
  assert.equal(
    getBuilderDownloadFileName("collection", customDraft, []),
    "seasonal-pastel.json",
  );
  assert.equal(
    getBuilderDownloadFileName("single", customDraft, []),
    "bamboo-ink-mist.json",
  );
});

test("paletteImageExporter computes adaptive 3/5/8-swatch Retina layouts, wraps long text, and draws Canvas 2D accurately", async () => {
  assert.equal(resolveGridColumns(3), 3);
  assert.equal(resolveGridColumns(5), 5);
  assert.equal(resolveGridColumns(6), 6);
  assert.equal(resolveGridColumns(8), 4);

  assert.equal(
    getPaletteImageFileName({ id: "forbidden-city-crimson", name: "故宫红墙" }),
    "forbidden-city-crimson-palette.png",
  );
  assert.equal(
    getPaletteImageFileName({ name: "故宫红墙" }),
    "故宫红墙-palette.png",
  );
  assert.equal(
    getPaletteImageFileName({ id: "custom-palette", name: "Custom" }),
    "custom-palette.png",
  );

  assert.equal(formatRgbLabel("#2A9D8F"), "RGB(42, 157, 143)");
  assert.equal(formatHslLabel("#2A9D8F"), "HSL(173°, 58%, 39%)");

  // Long CJK + Latin text wraps into at most 2 lines with ellipsis and never exceeds maxWidth
  const measureFixed = (s) => s.length * 10;
  const wrappedLong = wrapCanvasTextLines(
    "这是一段非常非常长的经典色卡描述文本，用于测试在高清画布导出时超长中英文描述是否会正确换行并在第二行末尾自动截断不溢出。",
    220,
    2,
    measureFixed,
  );
  assert.equal(wrappedLong.length, 2);
  assert.ok(wrappedLong[1].endsWith("…"));
  assert.ok(measureFixed(wrappedLong[0]) <= 220);
  assert.ok(measureFixed(wrappedLong[1]) <= 220);

  // Verify 3-color, 5-color (with names), and 8-color (multi-row) layouts have zero overlap & 2x pixel density
  const layout3 = computePaletteImageLayout(
    {
      name: "Minimal Trio",
      colors: [{ hex: "#111111" }, { hex: "#666666" }, { hex: "#FFFFFF" }],
    },
    { showDetails: false },
  );
  assert.equal(layout3.columns, 3);
  assert.equal(layout3.rows, 1);
  assert.equal(layout3.hasAnyColorName, false);
  assert.equal(layout3.pixelWidth, 2160);
  assert.equal(layout3.pixelHeight, layout3.logicalHeight * 2);

  const layout8 = computePaletteImageLayout({
    name: "Eight Color Set",
    description: "Extended 8-color system",
    colors: [
      { hex: "#264653", name: "黛青" },
      { hex: "#2A9D8F", name: "石绿" },
      { hex: "#E9C46A" },
      { hex: "#F4A261" },
      { hex: "#E76F51" },
      { hex: "#6D597A" },
      { hex: "#B56576" },
      { hex: "#FFFFFF", name: "月白" },
    ],
  });
  assert.equal(layout8.columns, 4);
  assert.equal(layout8.rows, 2);
  assert.equal(layout8.hasAnyColorName, true);
  assert.equal(layout8.swatches.length, 8);
  assert.ok(layout8.swatches[4].y > layout8.swatches[0].y + layout8.swatches[0].height);
  assert.ok(layout8.swatches[1].x > layout8.swatches[0].x + layout8.swatches[0].width);

  // Render onto a mocked Canvas 2D context for both light (with details) and dark (compact) themes
  const createMockCanvas = () => {
    const drawnTexts = [];
    const fillColors = [];
    let strokeRectCalls = 0;
    const ctx = {
      font: "",
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      textBaseline: "top",
      textAlign: "left",
      shadowColor: "",
      shadowBlur: 0,
      shadowOffsetY: 0,
      save() {},
      restore() {},
      scale() {},
      beginPath() {},
      moveTo() {},
      lineTo() {},
      quadraticCurveTo() {},
      closePath() {},
      clip() {},
      fill() {
        fillColors.push(this.fillStyle);
      },
      stroke() {},
      fillRect() {
        fillColors.push(this.fillStyle);
      },
      strokeRect() {
        strokeRectCalls += 1;
      },
      fillText(text) {
        drawnTexts.push(String(text));
      },
      measureText(text) {
        return { width: String(text).length * 7.5 };
      },
    };
    const canvas = {
      width: 0,
      height: 0,
      getContext(type) {
        return type === "2d" ? ctx : null;
      },
    };
    return { canvas, drawnTexts, fillColors, getStrokeRectCalls: () => strokeRectCalls };
  };

  const lightMock = createMockCanvas();
  renderPaletteToCanvas(
    {
      id: "forbidden-city-crimson",
      name: "故宫红墙",
      categoryLabel: "中国传统色",
      description: "朱红宫墙配琉璃瓦黄与月白，呈现东方古典建筑秩序感。",
      colors: [
        { hex: "#B22C24", name: "朱砂" },
        { hex: "#D9A84E", name: "琉璃黄" },
        { hex: "#FFFFFF", name: "月白" },
      ],
      countLabel: "共 3 色",
    },
    { theme: "light", showDetails: true, scale: 2 },
    lightMock.canvas,
  );
  assert.equal(lightMock.canvas.width, 2160);
  assert.ok(lightMock.canvas.height > 600);
  assert.ok(lightMock.drawnTexts.includes("故宫红墙"));
  assert.ok(lightMock.drawnTexts.includes("中国传统色"));
  assert.ok(lightMock.drawnTexts.includes("朱砂"));
  assert.ok(lightMock.drawnTexts.includes("#B22C24"));
  assert.ok(lightMock.drawnTexts.includes("RGB(178, 44, 36)"));
  assert.ok(lightMock.drawnTexts.some((t) => t.startsWith("HSL(")));
  assert.ok(lightMock.drawnTexts.includes("共 3 色"));
  // Pure white swatch on light card triggers low-contrast hairline stroke
  assert.ok(lightMock.getStrokeRectCalls() >= 1);

  const darkCompactMock = createMockCanvas();
  renderPaletteToCanvas(
    {
      name: "Dark Compact",
      colors: [{ hex: "#18191D" }, { hex: "#3B82F6" }, { hex: "#22D3EE" }],
    },
    { theme: "dark", showDetails: false, scale: 2 },
    darkCompactMock.canvas,
  );
  assert.ok(darkCompactMock.fillColors.includes("#111214"));
  assert.ok(darkCompactMock.drawnTexts.includes("#3B82F6"));
  assert.equal(
    darkCompactMock.drawnTexts.some((t) => t.startsWith("RGB(")),
    false,
  );
  assert.ok(darkCompactMock.getStrokeRectCalls() >= 1);

  // Without ClipboardItem in Node, copyPaletteImageToClipboard degrades gracefully to "unsupported"
  const copyRes = await copyPaletteImageToClipboard({
    name: "Fallback Check",
    colors: [{ hex: "#264653" }, { hex: "#2A9D8F" }, { hex: "#E9C46A" }],
  });
  assert.equal(copyRes, "unsupported");
});

test("primary-bg layout adapts contrast on ultra-light/ultra-dark primaries, guards active swatch visibility, and aligns 3/5/8 colors", () => {
  // Filename distinguishes primary-bg layout cleanly
  assert.equal(
    getPaletteImageFileName(
      { id: "forbidden-city-crimson", name: "故宫红墙" },
      "primary-bg",
    ),
    "forbidden-city-crimson-primary-palette.png",
  );
  assert.equal(clampPrimaryColorIndex(10, 5), 4);
  assert.equal(clampPrimaryColorIndex(-2, 5), 0);

  // Ultra-light primaries (#FFFFFF, #F5F5DC) -> dark foreground ink & crisp dark borders
  for (const lightHex of ["#FFFFFF", "#F5F5DC"]) {
    const tokens = resolvePrimaryBgTokens(lightHex);
    assert.equal(tokens.isDark, false);
    assert.equal(tokens.titleColor, "#141413");
    assert.equal(tokens.bgChipText, "#FFFFFF");
  }

  // Ultra-dark primaries (#000000, #1A1A2E) -> pure white foreground ink & crisp light borders
  for (const darkHex of ["#000000", "#1A1A2E"]) {
    const tokens = resolvePrimaryBgTokens(darkHex);
    assert.equal(tokens.isDark, true);
    assert.equal(tokens.titleColor, "#FFFFFF");
    assert.equal(tokens.bgChipText, "#141413");
  }

  // Geometry check for 3, 5, and 8 colors in primary-bg layout (both details on and off)
  const layout3Compact = computePaletteImageLayout(
    {
      name: "Trio Primary",
      colors: [{ hex: "#FFFFFF" }, { hex: "#1A1A2E" }, { hex: "#E9C46A" }],
    },
    { layout: "primary-bg", primaryColorIndex: 0, showDetails: false },
  );
  assert.equal(layout3Compact.layoutMode, "primary-bg");
  assert.equal(layout3Compact.columns, 3);
  assert.equal(layout3Compact.rows, 1);
  assert.equal(layout3Compact.pixelWidth, 2160);

  const layout8Details = computePaletteImageLayout(
    {
      name: "Eight Primary",
      categoryLabel: "Modern UI",
      description: "Extended 8-swatch palette on a deep primary canvas.",
      colors: [
        { hex: "#1A1A2E", name: "Midnight" },
        { hex: "#16213E", name: "Deep Sea" },
        { hex: "#0F3460" },
        { hex: "#E94560" },
        { hex: "#F5F5DC" },
        { hex: "#FFFFFF" },
        { hex: "#2A9D8F" },
        { hex: "#E9C46A" },
      ],
    },
    { layout: "primary-bg", primaryColorIndex: 0, showDetails: true },
  );
  assert.equal(layout8Details.columns, 4);
  assert.equal(layout8Details.rows, 2);
  assert.ok(
    layout8Details.swatches[4].y >
      layout8Details.swatches[0].y + layout8Details.swatches[0].height,
  );
  assert.ok(layout8Details.logicalHeight > layout3Compact.logicalHeight);

  // Canvas draw verification for ultra-light (#FFFFFF) & ultra-dark (#000000) primaries
  const runDraw = (primaryIndex, showDetails) => {
    const texts = [];
    const strokes = [];
    const fillColors = [];
    const ctx = {
      font: "",
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      textBaseline: "top",
      textAlign: "left",
      shadowColor: "",
      shadowBlur: 0,
      shadowOffsetY: 0,
      save() {},
      restore() {},
      scale() {},
      beginPath() {},
      moveTo() {},
      lineTo() {},
      quadraticCurveTo() {},
      closePath() {},
      clip() {},
      fill() {
        fillColors.push(this.fillStyle);
      },
      stroke() {
        strokes.push({ style: this.strokeStyle, width: this.lineWidth });
      },
      fillRect() {
        fillColors.push(this.fillStyle);
      },
      strokeRect() {},
      fillText(t) {
        texts.push(String(t));
      },
      measureText(t) {
        return { width: String(t).length * 7.5 };
      },
    };
    const canvas = {
      width: 0,
      height: 0,
      getContext(type) {
        return type === "2d" ? ctx : null;
      },
    };
    renderPaletteToCanvas(
      {
        id: "contrast-edge",
        name: "极浅与极深测试",
        categoryLabel: "测试分类",
        description: "验证纯白与纯黑主色背景下的对比度与同色防融合描边。",
        primaryBadgeLabel: "主色",
        colors: [
          { hex: "#FFFFFF", name: "纯白" },
          { hex: "#000000", name: "玄黑" },
          { hex: "#F5F5DC", name: "米白" },
          { hex: "#1A1A2E", name: "夜蓝" },
          { hex: "#E94560", name: "绯红" },
        ],
      },
      { layout: "primary-bg", primaryColorIndex: primaryIndex, showDetails },
      canvas,
    );
    return { canvas, texts, strokes, fillColors };
  };

  // Pure white background (#FFFFFF)
  const whiteBgDraw = runDraw(0, true);
  assert.equal(whiteBgDraw.canvas.width, 2160);
  assert.equal(whiteBgDraw.fillColors[0], "#FFFFFF");
  assert.ok(whiteBgDraw.texts.includes("主色"));
  assert.ok(whiteBgDraw.texts.includes("极浅与极深测试"));
  assert.ok(whiteBgDraw.texts.includes("RGB(255, 255, 255)"));
  // Active swatch receives 1.75px contrast stroke so #FFFFFF swatch does not vanish on #FFFFFF canvas
  assert.ok(
    whiteBgDraw.strokes.some(
      (s) => s.width === 1.75 && s.style === "rgba(20, 20, 19, 0.76)",
    ),
  );

  // Pure black background (#000000) with details off
  const blackBgDraw = runDraw(1, false);
  assert.equal(blackBgDraw.fillColors[0], "#000000");
  assert.ok(blackBgDraw.texts.includes("#000000"));
  assert.ok(blackBgDraw.texts.includes("主色"));
  assert.equal(
    blackBgDraw.texts.some((t) => t.startsWith("HSL(")),
    false,
  );
  assert.ok(
    blackBgDraw.strokes.some(
      (s) => s.width === 1.75 && s.style === "rgba(255, 255, 255, 0.9)",
    ),
  );
});

let dom;
let server;
let App;
let i18n;

before(async () => {
  dom = new JSDOM(
    '<html><head><meta name="description"></head><body><div id="root"></div></body></html>',
    { url: "https://example.com/" },
  );
  for (const name of [
    "window",
    "document",
    "Node",
    "HTMLElement",
    "HTMLInputElement",
    "HTMLSelectElement",
    "HTMLButtonElement",
    "KeyboardEvent",
    "Event",
    "localStorage",
  ]) {
    globalThis[name] = dom.window[name];
  }
  Object.defineProperty(globalThis, "navigator", {
    value: dom.window.navigator,
    configurable: true,
  });
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  globalThis.matchMedia = () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  });
  window.scrollTo = () => {};

  server = await createServer({
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
  });
  i18n = (await server.ssrLoadModule("/src/i18n/index.ts")).default;
  App = (await server.ssrLoadModule("/src/App.tsx")).default;
});

after(async () => {
  await server?.close();
  dom?.window.close();
});

test("ColorPalettePage supports locking, Space shortcut gating, swatch resizing, and never writes to localStorage", async () => {
  const { createRoot } = await import("react-dom/client");
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  localStorage.clear();

  const copied = [];
  Object.defineProperty(navigator, "clipboard", {
    value: {
      writeText: async (text) => {
        copied.push(text);
      },
    },
    configurable: true,
  });

  try {
    await act(async () => i18n.changeLanguage("en"));
    // Clear language preference written by changeLanguage so we only observe ColorPalettePage side effects.
    localStorage.clear();

    await act(async () =>
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/design/color-palette"] },
          createElement(App),
        ),
      ),
    );
    for (let i = 0; i < 100 && !host.querySelector(".cp-workspace"); i++) {
      await act(async () => new Promise((r) => setTimeout(r, 20)));
    }

    assert.equal(host.querySelectorAll(".cp-swatch-card").length, 5);
    assert.equal(host.querySelector(".cp-save-form"), null);

    // Lock swatch #1
    const firstHexBefore = host.querySelector(
      '[data-swatch-index="0"] .cp-swatch-hex-hero',
    ).textContent;
    const lockBtn = host.querySelector(
      '[data-swatch-index="0"] button[aria-label="Lock swatch"]',
    );
    await act(async () => lockBtn.click());
    assert.equal(lockBtn.getAttribute("aria-pressed"), "true");

    // Pressing Space while focused on base color input must NOT shuffle colors
    const baseTextInput = host.querySelector("#cp-base-color-text");
    const hexesBeforeInputSpace = [
      ...host.querySelectorAll(".cp-swatch-hex-hero"),
    ].map((el) => el.textContent);
    await act(async () => {
      baseTextInput.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: " ",
          code: "Space",
          bubbles: true,
        }),
      );
    });
    const hexesAfterInputSpace = [
      ...host.querySelectorAll(".cp-swatch-hex-hero"),
    ].map((el) => el.textContent);
    assert.deepEqual(hexesAfterInputSpace, hexesBeforeInputSpace);

    // Pressing Space on document body shuffles unlocked swatches while keeping locked swatch #1
    await act(async () => {
      document.body.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: " ",
          code: "Space",
          bubbles: true,
        }),
      );
    });
    const firstHexAfter = host.querySelector(
      '[data-swatch-index="0"] .cp-swatch-hex-hero',
    ).textContent;
    assert.equal(firstHexAfter, firstHexBefore);

    // Increase swatch count to 6 and decrease back to 4
    const incBtn = host.querySelector('button[aria-label="Add a swatch"]');
    await act(async () => incBtn.click());
    assert.equal(host.querySelectorAll(".cp-swatch-card").length, 6);
    assert.equal(incBtn.disabled, true);

    const decBtn = host.querySelector('button[aria-label="Remove a swatch"]');
    await act(async () => decBtn.click());
    await act(async () => decBtn.click());
    assert.equal(host.querySelectorAll(".cp-swatch-card").length, 4);

    // Copy HEX value
    const copyHexBtn = host.querySelector(
      '[data-swatch-index="0"] .cp-copy-row',
    );
    await act(async () => copyHexBtn.click());
    assert.equal(copied[0], firstHexBefore);

    // Main editor ExportPanel supports switching to PNG Image tab with Standard/Primary BG layouts
    const mainExportImgTab = [
      ...host.querySelectorAll('.cp-tabs [role="tab"]'),
    ].find((btn) => btn.textContent.includes("PNG Image"));
    assert.ok(mainExportImgTab);
    await act(async () => mainExportImgTab.click());
    const mainImgExport = host.querySelector(".cp-img-export");
    assert.ok(mainImgExport);
    const mainPrimaryBgBtn = [...mainImgExport.querySelectorAll(".cp-seg-btn")].find(
      (btn) => btn.textContent.includes("Primary BG"),
    );
    await act(async () => mainPrimaryBgBtn.click());
    assert.equal(mainPrimaryBgBtn.getAttribute("aria-pressed"), "true");
    // Primary color dot picker appears & Light/Dark toggle hides to prevent conflicting options
    const mainPrimaryDots = mainImgExport.querySelectorAll(".cp-img-primary-dot");
    assert.equal(mainPrimaryDots.length, 4);
    assert.equal(mainPrimaryDots[0].getAttribute("aria-pressed"), "true");
    await act(async () => mainPrimaryDots[1].click());
    assert.equal(mainPrimaryDots[1].getAttribute("aria-pressed"), "true");
    assert.equal(
      [...mainImgExport.querySelectorAll(".cp-seg-btn")].some((b) =>
        b.textContent.includes("Light"),
      ),
      false,
    );
    const mainDetailToggle = mainImgExport.querySelector(
      '.cp-img-detail-toggle input[type="checkbox"]',
    );
    assert.equal(mainDetailToggle.checked, true);
    await act(async () => mainDetailToggle.click());
    assert.equal(mainDetailToggle.checked, false);

    // Strictly verify zero localStorage persistence from the color palette tool
    assert.equal(localStorage.length, 0);

    // Switch to Classic Palettes tab and wait for async JSON repository to load
    const classicsTab = [...host.querySelectorAll('.cp-view-tabs [role="tab"]')].find(
      (btn) => btn.textContent.includes("Classic Palettes"),
    );
    await act(async () => classicsTab.click());
    for (
      let i = 0;
      i < 100 && host.querySelectorAll(".cp-classic-card:not(.cp-classic-skeleton)").length === 0;
      i++
    ) {
      await act(async () => new Promise((r) => setTimeout(r, 20)));
    }
    assert.equal(
      host.querySelectorAll(".cp-classic-card:not(.cp-classic-skeleton)").length,
      25,
    );

    // Filter by category (Chinese Traditional)
    const chineseFilter = [...host.querySelectorAll(".cp-category-pills button")].find(
      (btn) => btn.textContent.includes("Chinese Traditional"),
    );
    await act(async () => chineseFilter.click());
    assert.equal(host.querySelectorAll(".cp-classic-card").length, 5);

    // Click first swatch of Forbidden City Crimson directly on compact card to copy HEX
    const firstClassicSwatch = host.querySelector(
      '[data-classic-id="forbidden-city-crimson"] .cp-classic-swatch',
    );
    await act(async () => firstClassicSwatch.click());
    assert.equal(copied.at(-1), "#B22C24");

    // Click bottom "..." button to open Classic Palette Detail Modal
    const moreBtn = host.querySelector(
      '[data-classic-id="forbidden-city-crimson"] .cp-classic-more-btn',
    );
    await act(async () => moreBtn.click());
    const detailDialog = host.querySelector("dialog.cp-detail-dialog");
    assert.ok(detailDialog);
    assert.equal(
      detailDialog.querySelector("#cp-detail-dialog-title").textContent,
      "Forbidden City Crimson",
    );
    assert.equal(detailDialog.querySelectorAll(".cp-detail-swatch-row").length, 5);

    // Switch to Gradients & Transitions tab
    const gradientsTab = [
      ...detailDialog.querySelectorAll('.cp-detail-tabs [role="tab"]'),
    ].find((btn) => btn.textContent.includes("Gradients"));
    await act(async () => gradientsTab.click());
    assert.ok(detailDialog.querySelector(".cp-grad-canvas"));
    assert.equal(detailDialog.querySelectorAll(".cp-trans-step-btn").length, 7);

    // Click an intermediate transition swatch to copy HEX
    const midStepBtn = detailDialog.querySelectorAll(".cp-trans-step-btn")[3];
    await act(async () => midStepBtn.click());
    assert.match(copied.at(-1), /^#[0-9A-F]{6}$/);

    // Copy full gradient CSS
    const copyGradBtn = [
      ...detailDialog.querySelectorAll("button"),
    ].find((btn) => btn.textContent.trim() === "Copy CSS");
    await act(async () => copyGradBtn.click());
    assert.ok(copied.at(-1).startsWith("background: linear-gradient("));

    // Switch to Pairings & UI Preview tab
    const previewTab = [
      ...detailDialog.querySelectorAll('.cp-detail-tabs [role="tab"]'),
    ].find((btn) => btn.textContent.includes("Pairings"));
    await act(async () => previewTab.click());
    assert.ok(detailDialog.querySelector(".cp-mini-banner"));
    const allPairCards = detailDialog.querySelectorAll(".cp-pairing-card");
    assert.equal(allPairCards.length, 20);

    // Toggle AA+ filter and click a pairing card to copy background/color CSS
    const aaCheckbox = detailDialog.querySelector('.cp-aa-filter-toggle input[type="checkbox"]');
    await act(async () => aaCheckbox.click());
    const passPairCards = detailDialog.querySelectorAll(".cp-pairing-card");
    assert.ok(passPairCards.length > 0 && passPairCards.length < 20);
    await act(async () => passPairCards[0].click());
    assert.ok(copied.at(-1).includes("background-color:"));
    assert.ok(copied.at(-1).includes("color:"));

    // Open sticky footer Export Image popover inside detail modal and toggle theme/details
    const footerImageBtn = [
      ...detailDialog.querySelectorAll(".cp-detail-footer button"),
    ].find((btn) => btn.textContent.includes("Export Image"));
    assert.ok(footerImageBtn);
    await act(async () => footerImageBtn.click());
    const imgPopover = detailDialog.querySelector(".cp-detail-img-popover");
    assert.ok(imgPopover);
    const darkThemeBtn = [...imgPopover.querySelectorAll(".cp-seg-btn")].find(
      (btn) => btn.textContent.includes("Dark"),
    );
    await act(async () => darkThemeBtn.click());
    assert.equal(darkThemeBtn.getAttribute("aria-pressed"), "true");
    // Switch popover layout to Primary BG and pick 3rd color dot
    const popoverPrimaryBtn = [...imgPopover.querySelectorAll(".cp-seg-btn")].find(
      (btn) => btn.textContent.includes("Primary BG"),
    );
    await act(async () => popoverPrimaryBtn.click());
    const popoverDots = imgPopover.querySelectorAll(".cp-img-primary-dot");
    assert.equal(popoverDots.length, 5);
    await act(async () => popoverDots[2].click());
    assert.equal(popoverDots[2].getAttribute("aria-pressed"), "true");
    assert.ok(
      [...imgPopover.querySelectorAll("button")].some((b) =>
        b.textContent.includes("Download PNG"),
      ),
    );
    assert.ok(
      [...imgPopover.querySelectorAll("button")].some((b) =>
        b.textContent.includes("Copy Image"),
      ),
    );

    // Use sticky footer "Export Code" button to switch to Export tab and copy CSS variables
    const footerExportBtn = [
      ...detailDialog.querySelectorAll(".cp-detail-footer button"),
    ].find((btn) => btn.textContent.includes("Export Code"));
    await act(async () => footerExportBtn.click());
    const copyCodeBtn = [
      ...detailDialog.querySelectorAll("button"),
    ].find((btn) => btn.textContent.includes("Copy code"));
    await act(async () => copyCodeBtn.click());
    assert.ok(copied.at(-1).includes(":root {"));
    assert.ok(copied.at(-1).includes("#B22C24"));

    // Apply Forbidden City Crimson into main editor from sticky footer
    const applyBtn = [
      ...detailDialog.querySelectorAll(".cp-detail-footer button"),
    ].find((btn) => btn.textContent.includes("Apply to Editor"));
    await act(async () => applyBtn.click());

    // Modal closed and switched back to generator tab with applied colors
    assert.equal(host.querySelector("dialog.cp-detail-dialog"), null);
    assert.equal(host.querySelectorAll(".cp-swatch-card").length, 5);
    assert.equal(
      host.querySelector('[data-swatch-index="0"] .cp-swatch-hex-hero')
        .textContent,
      "#B22C24",
    );
    assert.equal(
      host.querySelector(".cp-active-preset-badge").textContent,
      "Forbidden City Crimson",
    );
    assert.equal(localStorage.length, 0);

    // Switch to Data Builder tab and verify compact viewport-first layout + JSON export flow
    const builderTab = [...host.querySelectorAll('.cp-view-tabs [role="tab"]')].find(
      (btn) => btn.textContent.includes("Data Builder"),
    );
    await act(async () => builderTab.click());
    assert.ok(host.querySelector(".cp-builder-grid"));
    assert.equal(host.querySelector(".cp-builder h1"), null);
    assert.ok(host.querySelector(".cp-builder-preview-col .cp-classic-card"));

    // Toggle Batch Paste HEX and extract 4 colors
    const batchToggleBtn = [...host.querySelectorAll(".cp-builder-toolbar button")].find(
      (btn) => btn.textContent.includes("Batch Paste HEX"),
    );
    await act(async () => batchToggleBtn.click());
    const batchInput = host.querySelector(".cp-batch-box input");
    const setNativeValue = (el, val) => {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      ).set;
      setter.call(el, val);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    };
    await act(async () => {
      setNativeValue(batchInput, "#264653, #2a9d8f, #e9c46a, #f4a261");
    });
    const extractBtn = host.querySelector(".cp-batch-box button");
    await act(async () => extractBtn.click());
    assert.equal(host.querySelectorAll(".cp-builder-color-row").length, 4);

    // Fill required metadata fields
    const findLabeledInput = (labelPrefix) =>
      [...host.querySelectorAll(".cp-builder-form label.cp-control-group")].find((lbl) =>
        lbl.textContent.includes(labelPrefix),
      )?.querySelector("input");

    await act(async () => {
      setNativeValue(findLabeledInput("Chinese name"), "江南烟雨");
      setNativeValue(findLabeledInput("English name"), "Jiangnan Mist");
      setNativeValue(findLabeledInput("Chinese description"), "江南水乡黛瓦青烟。");
      setNativeValue(findLabeledInput("English description"), "Misty canal roofs in Jiangnan.");
    });

    // Auto-generated slug should match English name
    assert.equal(findLabeledInput("Unique ID").value, "jiangnan-mist");

    // Add a style tag via Enter key
    const tagInput = host.querySelector("#cp-builder-tags");
    await act(async () => {
      setNativeValue(tagInput, "国风");
    });
    await act(async () => {
      tagInput.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
    });
    assert.equal(host.querySelectorAll(".cp-tag-chip").length, 1);

    // Schema-valid status badge should now appear
    assert.ok(host.querySelector(".cp-builder-ready-status"));

    // Copy JSON and verify it parses cleanly and passes buildPaletteCatalog
    const copyBuilderJsonBtn = [
      ...host.querySelectorAll(".cp-builder-export-actions button"),
    ].find((btn) => btn.textContent.includes("Copy JSON"));
    await act(async () => copyBuilderJsonBtn.click());
    const copiedBuilderPayload = JSON.parse(copied.at(-1));
    assert.equal(copiedBuilderPayload.$schema, "../schema.json");
    assert.equal(copiedBuilderPayload.palettes.length, 1);
    assert.equal(copiedBuilderPayload.palettes[0].id, "jiangnan-mist");
    assert.equal(copiedBuilderPayload.palettes[0].colors.length, 4);

    // Add to export queue and verify staged item renders
    const addQueueBtn = [...host.querySelectorAll(".cp-builder-queue-bar button")].find(
      (btn) => btn.textContent.includes("Add to Export Queue"),
    );
    await act(async () => addQueueBtn.click());
    assert.equal(host.querySelectorAll(".cp-builder-staged-item").length, 1);

    // Strictly verify zero localStorage persistence across all tabs including Data Builder
    assert.equal(localStorage.length, 0);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    localStorage.clear();
  }
});
