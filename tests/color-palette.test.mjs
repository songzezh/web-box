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
} from "../src/features/color-palette/paletteCatalog.ts";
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

    // Strictly verify zero localStorage persistence from the color palette tool
    assert.equal(localStorage.length, 0);

    // Switch to Classic Palettes tab and wait for async JSON repository to load
    const classicsTab = host.querySelector(
      '.cp-view-tabs [role="tab"][aria-selected="false"]',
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
  } finally {
    await act(async () => root.unmount());
    host.remove();
    localStorage.clear();
  }
});
