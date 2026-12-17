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
  buildSingleColorCatalog,
  filterSingleColors,
  groupSingleColors,
} from "../src/features/color-palette/singleColorCatalog.ts";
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
  cmykToHex,
  cmykToRgb,
  evaluateWcag,
  formatCmyk,
  formatHex,
  formatHsl,
  formatHsv,
  formatOklch,
  formatRgb,
  generateColorPairings,
  generateHarmonyColors,
  generateTintsAndShades,
  getContrastRatio,
  hexToCmyk,
  hexToHsl,
  hexToHsv,
  hexToOklch,
  hexToRgb,
  hslToHex,
  hsvToHex,
  hsvToRgb,
  interpolateHexColors,
  normalizeHexWithAlpha,
  oklchToHex,
  oklchToRgb,
  parseColorInput,
  parseColorSmart,
  resizeSwatches,
  rgbToCmyk,
  rgbToHex,
  rgbToHsv,
  rgbToOklch,
} from "../src/features/color-palette/colorMath.ts";
import {
  MAX_TRAY_COLORS,
  addTrayColorState,
  removeTrayColorState,
  reorderTrayColorsState,
} from "../src/features/color-palette/colorTray.ts";
import {
  ALL_HARMONY_MODAL_RULES,
  MAX_FREE_PICK_COLORS,
  WHEEL_HARMONY_RULES,
  addFreePickPoint,
  buildHarmonyCssVariables,
  cartesianToHueSaturation,
  freePointsToWheelSwatches,
  generateWheelHarmonyPalette,
  getHarmonyModalPreviewColors,
  hueSaturationToCartesian,
  inheritFreePointsFromSwatches,
  removeFreePickPoint,
  sanitizeHsl,
  updateFreePickPoint,
} from "../src/features/color-palette/colorWheelHarmony.ts";
import {
  EXPORT_FORMATS,
  formatPaletteExport,
  getExportFileMeta,
} from "../src/features/color-palette/exporters.ts";
import {
  PALETTE_ASPECT_RATIOS,
  PALETTE_LABEL_MODES,
  clampPrimaryColorIndex,
  computePaletteImageLayout,
  copyPaletteImageToClipboard,
  getPaletteImageFileName,
  renderPaletteToCanvas,
  resolveCanvasLogicalSize,
  resolvePrimaryBgTokens,
} from "../src/features/color-palette/paletteImageExporter.ts";
import {
  COLOR_VISION_MODES,
  countSimulatedCollisions,
  simulateColorBlindness,
} from "../src/features/color-palette/colorBlindness.ts";
import {
  parsePaletteFromQuery,
  serializePaletteToQuery,
} from "../src/features/color-palette/paletteUrlState.ts";
import { HistoryStack } from "../src/hooks/useUndoRedo.ts";
import { extractPaletteFromRgba } from "../src/utils/color/imageColorExtractor.ts";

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

  // CMYK conversion & formatting (standard primaries + black/white + brand blue)
  assert.deepEqual(rgbToCmyk({ r: 0, g: 0, b: 0 }), { c: 0, m: 0, y: 0, k: 100 });
  assert.deepEqual(hexToCmyk("#FFFFFF"), { c: 0, m: 0, y: 0, k: 0 });
  assert.equal(formatCmyk("#000000"), "cmyk(0%, 0%, 0%, 100%)");
  assert.equal(formatCmyk("#FF0000"), "cmyk(0%, 100%, 100%, 0%)");
  assert.equal(formatCmyk("#00FFFF"), "cmyk(100%, 0%, 0%, 0%)");
  assert.equal(formatCmyk("#3B82F6"), "cmyk(76%, 47%, 0%, 4%)");
});

test("bidirectional color converter math handles HEX8, HSV, CMYK, OKLCH, smart paste, edge values, and 9-step tints/shades", () => {
  // Edge values: black, white, pure red, neutral gray, teal (#2A9D8F)
  for (const edgeHex of ["#000000", "#FFFFFF", "#FF0000", "#808080", "#2A9D8F"]) {
    const rgb = hexToRgb(edgeHex);
    const hsv = rgbToHsv(rgb);
    const cmyk = rgbToCmyk(rgb);
    const oklch = rgbToOklch(rgb);

    assert.ok(!Number.isNaN(hsv.h) && !Number.isNaN(hsv.s) && !Number.isNaN(hsv.v));
    assert.ok(!Number.isNaN(cmyk.c) && !Number.isNaN(cmyk.m) && !Number.isNaN(cmyk.y) && !Number.isNaN(cmyk.k));
    assert.ok(!Number.isNaN(oklch.l) && !Number.isNaN(oklch.c) && !Number.isNaN(oklch.h));

    // Round-trip within ±3 RGB tolerance due to integer rounding in HSV/CMYK/OKLCH
    for (const backRgb of [hsvToRgb(hsv), cmykToRgb(cmyk), oklchToRgb(oklch)]) {
      assert.ok(Math.abs(backRgb.r - rgb.r) <= 3, `${edgeHex} r mismatch`);
      assert.ok(Math.abs(backRgb.g - rgb.g) <= 3, `${edgeHex} g mismatch`);
      assert.ok(Math.abs(backRgb.b - rgb.b) <= 3, `${edgeHex} b mismatch`);
    }
  }

  assert.deepEqual(hexToHsv("#FF0000"), { h: 0, s: 100, v: 100 });
  assert.deepEqual(hexToHsv("#000000"), { h: 0, s: 0, v: 0 });
  assert.deepEqual(hexToHsv("#FFFFFF"), { h: 0, s: 0, v: 100 });
  assert.equal(hsvToHex({ h: 0, s: 100, v: 100 }), "#FF0000");
  assert.equal(cmykToHex({ c: 0, m: 100, y: 100, k: 0 }), "#FF0000");
  assert.equal(formatHsv("#2A9D8F"), "hsv(173, 73%, 62%)");
  assert.match(formatOklch("#2A9D8F"), /^oklch\(0\.6\d+ 0\.1\d+ 18\d\)$/);
  assert.equal(oklchToHex(hexToOklch("#FFFFFF")), "#FFFFFF");
  assert.equal(oklchToHex(hexToOklch("#000000")), "#000000");

  // 8-digit HEX & alpha formatting
  assert.deepEqual(normalizeHexWithAlpha("#2A9D8FCC"), { hex: "#2A9D8F", alpha: 0.8 });
  assert.equal(formatHex("#2A9D8F", 0.8), "#2A9D8FCC");
  assert.equal(formatRgb("#2A9D8F", 0.5), "rgba(42, 157, 143, 0.5)");
  assert.equal(formatHsl("#2A9D8F", 0.5), "hsla(173, 58%, 39%, 0.5)");

  // Smart paste parsing across all formats + CSS named colors
  assert.deepEqual(parseColorSmart("2a9d8f"), { hex: "#2A9D8F", alpha: 1, format: "hex" });
  assert.deepEqual(parseColorSmart("#2a9d8fcc"), { hex: "#2A9D8F", alpha: 0.8, format: "hex" });
  assert.deepEqual(parseColorSmart("rgb(42, 157, 143)"), { hex: "#2A9D8F", alpha: 1, format: "rgb" });
  assert.deepEqual(parseColorSmart("rgba(42, 157, 143, 0.5)"), { hex: "#2A9D8F", alpha: 0.5, format: "rgb" });
  assert.deepEqual(parseColorSmart("hsl(173, 58%, 39%)"), { hex: "#2A9D90", alpha: 1, format: "hsl" });
  assert.deepEqual(parseColorSmart("hsv(0, 100%, 100%)"), { hex: "#FF0000", alpha: 1, format: "hsv" });
  assert.deepEqual(parseColorSmart("cmyk(0%, 100%, 100%, 0%)"), { hex: "#FF0000", alpha: 1, format: "cmyk" });
  assert.equal(parseColorSmart("oklch(0.628 0.258 29)")?.format, "oklch");
  assert.deepEqual(parseColorSmart("coral"), { hex: "#FF7F50", alpha: 1, format: "named" });
  assert.deepEqual(parseColorSmart("RebeccaPurple"), { hex: "#663399", alpha: 1, format: "named" });
  assert.equal(parseColorSmart("invalid-color-xyz"), null);
  assert.equal(parseColorSmart("cmyk(120%, 0%, 0%, 0%)"), null);

  // 9-step tints & shades scale includes exact input color
  const scale = generateTintsAndShades("#2A9D8F");
  assert.equal(scale.length, 9);
  assert.equal(scale.filter((s) => s.isCurrent).length, 1);
  assert.ok(scale.some((s) => s.hex === "#2A9D8F" && s.isCurrent));
});

test("colorTray pure state helpers normalize, deduplicate, cap at 16, reorder, and remove", () => {
  let list = [];
  const first = addTrayColorState(list, { hex: "#2a9d8f", name: "Teal", source: "converter" }, 100);
  assert.equal(first.status, "added");
  assert.equal(first.item?.hex, "#2A9D8F");
  list = first.list;

  const dup = addTrayColorState(list, { hex: "rgb(42, 157, 143)", source: "editor" }, 101);
  assert.equal(dup.status, "duplicate");
  assert.equal(dup.list.length, 1);
  assert.equal(dup.item?.id, first.item?.id);

  const bad = addTrayColorState(list, { hex: "not-a-color" }, 102);
  assert.equal(bad.status, "invalid");
  assert.equal(bad.list.length, 1);

  const second = addTrayColorState(list, { hex: "coral", name: "Coral", source: "manual" }, 103);
  assert.equal(second.status, "added");
  assert.equal(second.item?.hex, "#FF7F50");
  list = second.list;

  const reordered = reorderTrayColorsState(list, 0, 1);
  assert.deepEqual(
    reordered.map((c) => c.hex),
    ["#FF7F50", "#2A9D8F"],
  );

  const removed = removeTrayColorState(reordered, first.item.id);
  assert.equal(removed.length, 1);
  assert.equal(removed[0].hex, "#FF7F50");

  // Fill up to MAX_TRAY_COLORS and confirm next unique color returns "full"
  let capped = [];
  for (let i = 0; i < MAX_TRAY_COLORS; i++) {
    const hex = `#${i.toString(16).padStart(2, "0")}4488`;
    const res = addTrayColorState(capped, { hex }, 200 + i);
    assert.equal(res.status, "added");
    capped = res.list;
  }
  assert.equal(capped.length, MAX_TRAY_COLORS);
  const overflow = addTrayColorState(capped, { hex: "#FFFFFF" }, 999);
  assert.equal(overflow.status, "full");
  assert.equal(overflow.list.length, MAX_TRAY_COLORS);
});

test("harmony generator produces valid hex palettes across all 8 rules and counts 2..8", () => {
  assert.equal(HARMONY_RULES.length, 8);
  for (const rule of HARMONY_RULES) {
    for (const count of [2, 3, 4, 5, 6, 7, 8]) {
      const colors = generateHarmonyColors("#3B82F6", rule, count);
      assert.equal(colors.length, count, `${rule} count=${count}`);
      for (const hex of colors) {
        assert.match(hex, /^#[0-9A-F]{6}$/, `${rule} invalid hex ${hex}`);
      }
    }
  }
});

test("colorWheelHarmony engine maps polar coordinates accurately and generates balanced palettes across all 6 rules and edge cases", () => {
  // Polar <-> Cartesian round-trip (0° top, 90° right, 180° bottom, 270° left)
  const cx = 132;
  const cy = 132;
  const r = 116;
  for (const [h, s] of [
    [0, 100],
    [90, 100],
    [180, 50],
    [270, 75],
    [315, 40],
  ]) {
    const pt = hueSaturationToCartesian(h, s, cx, cy, r);
    const back = cartesianToHueSaturation(pt.x, pt.y, cx, cy, r);
    assert.ok(Math.abs(back.h - h) <= 1, `hue mismatch for ${h}: got ${back.h}`);
    assert.ok(Math.abs(back.s - s) <= 1, `sat mismatch for ${s}: got ${back.s}`);
  }

  // Center & zero-radius guards preserve fallbackHue and never return NaN
  assert.deepEqual(cartesianToHueSaturation(cx, cy, cx, cy, r, 217), {
    h: 217,
    s: 0,
  });
  assert.deepEqual(cartesianToHueSaturation(10, 10, cx, cy, 0, 145), {
    h: 145,
    s: 0,
  });
  assert.deepEqual(sanitizeHsl({ h: Number.NaN, s: 150, l: -20 }), {
    h: 0,
    s: 100,
    l: 0,
  });

  // All 6 rules across vibrant, pure black, pure white, and neutral gray edges
  const edgeInputs = [
    { h: 217, s: 91, l: 60 },
    { h: 0, s: 0, l: 0 },
    { h: 0, s: 0, l: 100 },
    { h: 180, s: 0, l: 50 },
    { h: 120, s: 100, l: 50 },
  ];

  assert.equal(WHEEL_HARMONY_RULES.length, 8);
  assert.equal(ALL_HARMONY_MODAL_RULES.length, 9);
  for (const base of edgeInputs) {
    for (const rule of WHEEL_HARMONY_RULES) {
      const swatches = generateWheelHarmonyPalette(base, rule, {
        analogousSpread: 30,
      });
      assert.equal(swatches.length, 5, `${rule} length`);
      assert.equal(swatches.filter((sw) => sw.isBase).length, 1);
      for (const sw of swatches) {
        assert.match(sw.hex, /^#[0-9A-F]{6}$/);
        assert.ok(!Number.isNaN(sw.hsl.h) && !Number.isNaN(sw.hsl.s) && !Number.isNaN(sw.hsl.l));
      }
    }
    for (const modalRule of ALL_HARMONY_MODAL_RULES) {
      const preview = getHarmonyModalPreviewColors(base, modalRule);
      assert.equal(preview.length, 5, `modal ${modalRule} preview length`);
      for (const hex of preview) {
        assert.match(hex, /^#[0-9A-F]{6}$/);
      }
    }
  }

  // Shades keeps saturation steady while Monochromatic modulates saturation + lightness
  const shadesSwatches = generateWheelHarmonyPalette({ h: 200, s: 75, l: 50 }, "shades");
  assert.ok(shadesSwatches.every((sw) => sw.hsl.s === 75));
  const monoSwatches = generateWheelHarmonyPalette({ h: 200, s: 75, l: 50 }, "monochromatic");
  assert.ok(new Set(monoSwatches.map((sw) => sw.hsl.s)).size >= 3);

  // CSS variables output includes all generated swatch hexes
  const triadic = generateWheelHarmonyPalette({ h: 210, s: 80, l: 50 }, "triadic");
  const css = buildHarmonyCssVariables(triadic, "triadic");
  assert.ok(css.includes(":root {"));
  for (const sw of triadic) {
    assert.ok(css.includes(sw.hex));
  }

  // Free Pick pure state transitions: lossless inherit, independent update, cap at 8, min 1 remove
  let freePts = inheritFreePointsFromSwatches(triadic);
  assert.equal(freePts.length, 5);
  assert.deepEqual(
    freePointsToWheelSwatches(freePts).map((s) => s.hex),
    triadic.map((s) => s.hex),
  );

  // Independent lightness update on point #2 leaves point #1 untouched
  const p0Before = { ...freePts[0].hsl };
  freePts = updateFreePickPoint(freePts, freePts[1].id, { l: 82 });
  assert.deepEqual(freePts[0].hsl, p0Before);
  assert.equal(freePts[1].hsl.l, 82);

  // Add up to MAX_FREE_PICK_COLORS (8) then verify cap
  while (freePts.length < MAX_FREE_PICK_COLORS) {
    const res = addFreePickPoint(freePts, { h: 45, s: 70, l: 55 });
    assert.equal(res.atLimit, false);
    assert.ok(res.added);
    freePts = res.points;
  }
  const capped = addFreePickPoint(freePts, { h: 10, s: 80, l: 50 });
  assert.equal(capped.atLimit, true);
  assert.equal(capped.points.length, MAX_FREE_PICK_COLORS);

  // Remove down to 1 point -> final removal is rejected (min 1)
  while (freePts.length > 1) {
    const rm = removeFreePickPoint(freePts, freePts[0].id);
    assert.equal(rm.removed, true);
    freePts = rm.points;
  }
  const minGuard = removeFreePickPoint(freePts, freePts[0].id);
  assert.equal(minGuard.removed, false);
  assert.equal(minGuard.points.length, 1);
});

test("applyHarmonyWithLocks preserves locked swatches and resizeSwatches clamps to 2..8", () => {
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

  const grown = resizeSwatches(next, 8, "#FE551B", "triadic");
  assert.equal(grown.length, 8);
  assert.equal(grown[0].hex, "#111111");

  // 8-swatch locked preservation during harmony refresh
  const withLocked8 = grown.map((s, idx) =>
    idx === 7 ? { ...s, hex: "#ABCDEF", locked: true } : s,
  );
  const refreshed8 = applyHarmonyWithLocks("#FE551B", "analogous", withLocked8, 8);
  assert.equal(refreshed8.length, 8);
  assert.equal(refreshed8[7].hex, "#ABCDEF");
  assert.equal(refreshed8[7].locked, true);

  // Clamp min to 2 and max to 8
  const shrunk = resizeSwatches(grown, 1, "#FE551B", "triadic");
  assert.equal(shrunk.length, 2);
  const capped = resizeSwatches(grown, 12, "#FE551B", "triadic");
  assert.equal(capped.length, 8);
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

  // 7..8 swatches quote hyphenated keys in Tailwind export for valid JS syntax
  const eightCtx = {
    ...ctx,
    colors: [
      "#111111",
      "#222222",
      "#333333",
      "#444444",
      "#555555",
      "#666666",
      "#777777",
      "#888888",
    ],
  };
  const tw8 = formatPaletteExport(eightCtx, "tailwind");
  assert.ok(tw8.includes('"color-7": "#777777"'));
  assert.ok(tw8.includes('"color-8": "#888888"'));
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

test("single-colors JSON and schema validate cleanly with 4 groups, 40 typical colors, search, and resilient checks", () => {
  const dataDir = new URL("../src/features/color-palette/data/", import.meta.url);
  const schema = JSON.parse(
    readFileSync(new URL("./single-colors.schema.json", dataDir), "utf8"),
  );
  assert.equal(schema.type, "object");

  const rawSingles = JSON.parse(
    readFileSync(new URL("./single-colors.json", dataDir), "utf8"),
  );
  assert.equal(rawSingles.$schema, "./single-colors.schema.json");

  const catalog = buildSingleColorCatalog(rawSingles);
  assert.deepEqual(catalog.warnings, []);
  assert.equal(catalog.groups.length, 4);
  assert.equal(catalog.colors.length, 40);

  const grouped = groupSingleColors(catalog.groups, catalog.colors);
  assert.equal(grouped.length, 4);
  for (const row of grouped) {
    assert.equal(row.items.length, 10, `group ${row.group.id} should have 10 colors`);
  }

  assert.equal(filterSingleColors(catalog.colors, "all", "朱砂")[0]?.hex, "#B22C24");
  assert.equal(filterSingleColors(catalog.colors, "all", "Klein")[0]?.hex, "#002FA7");
  assert.equal(filterSingleColors(catalog.colors, "art-brand", "#81D8D0")[0]?.name, "蒂芙尼蓝");
  assert.equal(filterSingleColors(catalog.colors, "neutral-dark", "no-match-xyz").length, 0);

  const resilient = buildSingleColorCatalog({
    groups: [
      { id: "demo", name: { zh: "演示", en: "Demo" }, order: 1 },
      { id: "demo", name: { zh: "重复", en: "Dup" }, order: 2 },
    ],
    colors: [
      { hex: "#f0a", name: "亮粉", group: "demo" },
      { hex: "#FF00AA", name: "重复亮粉", group: "demo" },
      { hex: "#ZZZZZZ", name: "非法色", group: "demo" },
      { hex: "#112233", name: "未知组", group: "missing" },
    ],
  });
  assert.equal(resilient.groups.length, 1);
  assert.equal(resilient.colors.length, 1);
  assert.equal(resilient.colors[0].hex, "#FF00AA");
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

test("paletteImageExporter renders minimalist color bars across 5 aspect ratios, 2 layouts, 3 label modes, and 3/5/8 swatches", async () => {
  assert.equal(
    getPaletteImageFileName(
      { id: "forbidden-city-crimson", name: "故宫红墙" },
      "primary-bg",
      "9:16",
    ),
    "forbidden-city-crimson-primary-bg-9x16.png",
  );
  assert.equal(
    getPaletteImageFileName(
      { id: "forbidden-city-crimson", name: "故宫红墙" },
      "standard",
      "16:9",
    ),
    "forbidden-city-crimson-standard-16x9.png",
  );
  assert.equal(
    getPaletteImageFileName({ name: "故宫红墙" }, "standard", "auto"),
    "故宫红墙-standard-auto.png",
  );
  assert.equal(clampPrimaryColorIndex(10, 5), 4);
  assert.equal(clampPrimaryColorIndex(-2, 5), 0);

  // Exact 1x logical & 2x Retina pixel sizes for all 5 aspect ratios
  assert.deepEqual(resolveCanvasLogicalSize("auto", 5, "standard"), { width: 1080, height: 1350 });
  assert.deepEqual(resolveCanvasLogicalSize("auto", 8, "standard"), { width: 1080, height: 1630 });
  assert.deepEqual(resolveCanvasLogicalSize("auto", 5, "primary-bg"), { width: 1080, height: 640 });
  assert.deepEqual(resolveCanvasLogicalSize("16:9", 5), { width: 1280, height: 720 });
  assert.deepEqual(resolveCanvasLogicalSize("1:1", 5), { width: 1080, height: 1080 });
  assert.deepEqual(resolveCanvasLogicalSize("3:4", 5), { width: 1080, height: 1440 });
  assert.deepEqual(resolveCanvasLogicalSize("9:16", 5), { width: 1080, height: 1920 });

  const sample8 = {
    id: "eight-tone",
    name: "八色极简测试",
    colors: [
      { hex: "#264653", name: "黛青" },
      { hex: "#2A9D8F", name: "石绿" },
      { hex: "#E9C46A", name: "明黄" },
      { hex: "#F4A261", name: "杏橙" },
      { hex: "#E76F51", name: "朱红" },
      { hex: "#6D597A", name: "紫烟" },
      { hex: "#B56576", name: "梅红" },
      { hex: "#FFFFFF", name: "月白" },
    ],
  };

  // Exhaustive matrix: 5 ratios x 2 layouts x 3 label modes x (2, 5, 8 colors)
  for (const count of [2, 5, 8]) {
    const input = { ...sample8, colors: sample8.colors.slice(0, count) };
    for (const aspectRatio of PALETTE_ASPECT_RATIOS) {
      for (const layoutMode of ["standard", "primary-bg"]) {
        for (const labelMode of PALETTE_LABEL_MODES) {
          const layout = computePaletteImageLayout(input, {
            layout: layoutMode,
            aspectRatio,
            labelMode,
            primaryColorIndex: 0,
            scale: 2,
          });
          assert.equal(layout.bars.length, count);
          assert.equal(layout.pixelWidth, layout.logicalWidth * 2);
          assert.equal(layout.pixelHeight, layout.logicalHeight * 2);

          if (layoutMode === "standard") {
            // Editorial poster standard: full-bleed sharp bands (x=0, width=logicalWidth, radius=0) & unified left alignment axis
            assert.equal(layout.barRadius, 0);
            assert.ok(layout.standardMeta);
            const { marginX, headerHeight, footerHeight } = layout.standardMeta;
            assert.equal(layout.titleX, marginX);
            for (let i = 0; i < layout.bars.length; i += 1) {
              const bar = layout.bars[i];
              assert.equal(bar.x, 0);
              assert.equal(bar.width, layout.logicalWidth);
              assert.equal(bar.labelX, marginX);
              assert.ok(bar.y >= headerHeight);
              assert.ok(bar.y + bar.height <= layout.logicalHeight - footerHeight);
              if (i > 0) {
                assert.ok(bar.y > layout.bars[i - 1].y + layout.bars[i - 1].height);
              }
            }
          } else {
            // Primary-BG minimalist bars stay strictly inside canvas with breathing margins and outside labels
            for (let i = 0; i < layout.bars.length; i += 1) {
              const bar = layout.bars[i];
              assert.ok(bar.x > 0 && bar.x + bar.width < layout.logicalWidth);
              assert.ok(bar.y > 0 && bar.y + bar.height < layout.logicalHeight);
              if (layout.orientation === "vertical-bars") {
                assert.ok(bar.labelY > bar.y + bar.height);
                if (i > 0) {
                  assert.ok(bar.x > layout.bars[i - 1].x + layout.bars[i - 1].width);
                }
              } else {
                if (labelMode !== "none") {
                  assert.ok(bar.labelX > bar.x + bar.width);
                }
                if (i > 0) {
                  assert.ok(bar.y > layout.bars[i - 1].y + layout.bars[i - 1].height);
                }
              }
            }

            // 9:16 mobile wallpaper preserves spacious top clock-safe region
            if (aspectRatio === "9:16") {
              assert.ok(layout.bars[0].y >= 980);
            }
          }
        }
      }
    }
  }

  // Without ClipboardItem in Node, copyPaletteImageToClipboard degrades gracefully to "unsupported"
  const copyRes = await copyPaletteImageToClipboard({
    name: "Fallback Check",
    colors: [{ hex: "#264653" }, { hex: "#2A9D8F" }, { hex: "#E9C46A" }],
  });
  assert.equal(copyRes, "unsupported");
});

test("primary-bg minimalist canvas adapts contrast on ultra-light/ultra-dark primaries, guards active bar, and respects label modes", () => {
  for (const lightHex of ["#FFFFFF", "#F5F5DC"]) {
    const tokens = resolvePrimaryBgTokens(lightHex);
    assert.equal(tokens.isDark, false);
    assert.ok(tokens.hexColor.startsWith("rgba(20, 20, 19"));
    assert.ok(tokens.primaryBarStroke.startsWith("rgba(20, 20, 19"));
  }

  for (const darkHex of ["#000000", "#1A1A2E"]) {
    const tokens = resolvePrimaryBgTokens(darkHex);
    assert.equal(tokens.isDark, true);
    assert.ok(tokens.hexColor.startsWith("rgba(255, 255, 255"));
    assert.ok(tokens.primaryBarStroke.startsWith("rgba(255, 255, 255"));
  }

  const runDraw = (options) => {
    const texts = [];
    const strokes = [];
    const fillColors = [];
    let arcCalls = 0;
    const ctx = {
      font: "",
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      textBaseline: "top",
      textAlign: "left",
      save() {},
      restore() {},
      scale() {},
      beginPath() {},
      moveTo() {},
      lineTo() {},
      quadraticCurveTo() {},
      arc() {
        arcCalls += 1;
      },
      closePath() {},
      fill() {
        fillColors.push(this.fillStyle);
      },
      stroke() {
        strokes.push({ style: this.strokeStyle, width: this.lineWidth });
      },
      fillRect() {
        fillColors.push(this.fillStyle);
      },
      fillText(t) {
        texts.push(String(t));
      },
      measureText(t) {
        return { width: String(t).length * 7 };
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
        colors: [
          { hex: "#FFFFFF", name: "纯白" },
          { hex: "#000000", name: "玄黑" },
          { hex: "#F5F5DC", name: "米白" },
          { hex: "#1A1A2E", name: "夜蓝" },
          { hex: "#E94560", name: "绯红" },
        ],
      },
      options,
      canvas,
    );
    return { canvas, texts, strokes, fillColors, arcCalls };
  };

  // Pure white primary background (9:16 wallpaper, hex-name mode): anti-blend stroke + dot, NO RGB/HSL clutter
  const whiteWallpaper = runDraw({
    layout: "primary-bg",
    primaryColorIndex: 0,
    aspectRatio: "9:16",
    labelMode: "hex-name",
    scale: 2,
  });
  assert.equal(whiteWallpaper.canvas.width, 2160);
  assert.equal(whiteWallpaper.canvas.height, 3840);
  assert.equal(whiteWallpaper.fillColors[0], "#FFFFFF");
  assert.ok(whiteWallpaper.texts.includes("#FFFFFF"));
  assert.ok(whiteWallpaper.texts.includes("纯白"));
  assert.ok(whiteWallpaper.texts.includes("极浅与极深测试"));
  assert.equal(
    whiteWallpaper.texts.some((t) => t.startsWith("RGB(") || t.startsWith("HSL(")),
    false,
  );
  assert.ok(
    whiteWallpaper.strokes.some(
      (s) => s.width === 1.25 && s.style === "rgba(20, 20, 19, 0.58)",
    ),
  );
  assert.equal(whiteWallpaper.arcCalls, 1);

  // Pure black primary background (16:9 widescreen, pure "none" mode): zero text drawn anywhere, white anti-blend stroke intact
  const blackPure = runDraw({
    layout: "primary-bg",
    primaryColorIndex: 1,
    aspectRatio: "16:9",
    labelMode: "none",
    scale: 2,
  });
  assert.equal(blackPure.canvas.width, 2560);
  assert.equal(blackPure.canvas.height, 1440);
  assert.equal(blackPure.fillColors[0], "#000000");
  assert.deepEqual(blackPure.texts, []);
  assert.ok(
    blackPure.strokes.some(
      (s) => s.width === 1.25 && s.style === "rgba(255, 255, 255, 0.72)",
    ),
  );
  assert.equal(blackPure.arcCalls, 1);

  // Editorial poster standard light mode (hex only): pure #FFFFFF bg, single-line palette name, full-bleed bands, #E5E7EB anti-blend divider on #FFFFFF band, symmetric footer
  const standardHex = runDraw({
    layout: "standard",
    theme: "light",
    aspectRatio: "auto",
    labelMode: "hex",
    scale: 2,
  });
  assert.equal(standardHex.canvas.width, 2160);
  assert.equal(standardHex.canvas.height, 2700);
  assert.equal(standardHex.fillColors[0], "#FFFFFF");
  assert.equal(standardHex.texts.includes("PALETTE:"), false);
  assert.ok(standardHex.texts.includes("极浅与极深测试"));
  assert.ok(standardHex.texts.includes("#E94560"));
  assert.ok(standardHex.texts.includes("CUSTOM COLOR COLLECTION"));
  assert.ok(standardHex.texts.includes("WEB TOOLBOX"));
  assert.ok(standardHex.texts.includes("COLOR PALETTE"));
  assert.equal(standardHex.texts.includes("绯红"), false);
  assert.ok(standardHex.strokes.some((s) => s.style === "#E5E7EB" && s.width === 1));

  // Editorial poster standard dark mode (hex-name): #141416 bg, includes color names & rgba(255,255,255,0.12) anti-blend divider on #000000 band
  const standardDark = runDraw({
    layout: "standard",
    theme: "dark",
    aspectRatio: "1:1",
    labelMode: "hex-name",
    scale: 2,
  });
  assert.equal(standardDark.canvas.width, 2160);
  assert.equal(standardDark.canvas.height, 2160);
  assert.equal(standardDark.fillColors[0], "#141416");
  assert.ok(standardDark.texts.includes("绯红"));
  assert.ok(
    standardDark.strokes.some(
      (s) => s.style === "rgba(255, 255, 255, 0.12)" && s.width === 1,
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

    // Verify unified two-column skeleton: Left ColorParameterPanel + Right ColorSwatchRail & CompactQuickExport
    assert.ok(host.querySelector(".cp-gen-split"));
    assert.ok(host.querySelector(".cp-param-panel"));
    assert.ok(host.querySelector(".cp-gen-right .cp-rail-card"));
    assert.ok(host.querySelector(".cp-gen-right .cp-quick-export .cp-qe-code"));

    // Pressing Space while focused on left parameter HEX input must NOT shuffle colors
    const paramHexInput = host.querySelector("#cp-param-hex-input");
    assert.ok(paramHexInput);
    const hexesBeforeInputSpace = [
      ...host.querySelectorAll(".cp-swatch-hex-hero"),
    ].map((el) => el.textContent);
    await act(async () => {
      paramHexInput.dispatchEvent(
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

    // Grayscale Hue preservation in ColorParameterPanel: drag Lightness to 0% (#000000) and back to 50% -> Hue is preserved!
    const setRangeVal = (el, val) => {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      ).set;
      setter.call(el, String(val));
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    };
    const hueBeforeGray = Number(host.querySelector("#cp-param-hue").value);
    const lightSlider = host.querySelector("#cp-param-light");
    await act(async () => setRangeVal(lightSlider, 0));
    assert.equal(host.querySelector("#cp-param-hex-input").value, "#000000");
    await act(async () => setRangeVal(lightSlider, 50));
    assert.equal(Number(host.querySelector("#cp-param-hue").value), hueBeforeGray);
    // Restore original swatch #1 hex via HEX input
    await act(async () => setRangeVal(host.querySelector("#cp-param-hex-input"), firstHexBefore));

    // Clicking bar #2 on the right syncs left ColorParameterPanel immediately
    const bar2Hex = host.querySelector('[data-swatch-index="1"]').getAttribute("data-swatch-hex");
    await act(async () => host.querySelector('[data-swatch-index="1"]').click());
    assert.equal(host.querySelector("#cp-param-hex-input").value, bar2Hex);
    await act(async () => host.querySelector('[data-swatch-index="0"]').click());

    // Add color via vertical bar header button (5 -> 6) and remove 2 unlocked bars (6 -> 4)
    const addColorBtn = host.querySelector(".cp-vbars-add-btn");
    await act(async () => addColorBtn.click());
    assert.equal(host.querySelectorAll(".cp-swatch-card").length, 6);

    const removeBar2 = host.querySelector('[data-swatch-index="2"] .cp-vbar-remove');
    await act(async () => removeBar2.click());
    const removeBar2Again = host.querySelector('[data-swatch-index="2"] .cp-vbar-remove');
    await act(async () => removeBar2Again.click());
    assert.equal(host.querySelectorAll(".cp-swatch-card").length, 4);

    // Copy HEX value
    const copyHexBtn = host.querySelector(
      '[data-swatch-index="0"] .cp-copy-row',
    );
    await act(async () => copyHexBtn.click());
    assert.equal(copied[0], firstHexBefore);

    // Generator main canvas is streamlined: Color Tray is hidden, direct PreviewAndContrast is removed, and CompactQuickExport sits below ColorSwatchRail
    assert.equal(host.querySelector(".cp-tray-bar"), null);
    assert.equal(host.querySelector(".cp-preview-grid"), null);
    assert.ok(host.querySelector(".cp-rail-card"));
    assert.ok(host.querySelector(".cp-quick-export"));

    // CompactQuickExport switches CSS / Tailwind / SCSS / JSON cleanly & resets scroll
    const qeCode = host.querySelector(".cp-qe-code");
    assert.ok(qeCode);
    assert.ok(qeCode.textContent.includes(":root {"));
    qeCode.scrollTop = 40;
    const qeTwTab = host.querySelector('[data-qe-format="tailwind"]');
    await act(async () => qeTwTab.click());
    assert.equal(qeCode.scrollTop, 0);
    assert.ok(qeCode.textContent.includes("colors:"));
    const qeJsonTab = host.querySelector('[data-qe-format="json"]');
    await act(async () => qeJsonTab.click());
    assert.ok(qeCode.textContent.includes('"colors"'));

    // Click "More Export" in CompactQuickExport -> opens reused ClassicPaletteDetailModal directly on Export tab (source="editor" hides Apply to Editor)
    const moreExportBtn = host.querySelector(".cp-qe-more-btn");
    assert.ok(moreExportBtn);
    await act(async () => moreExportBtn.click());
    const editorDetailDialog = host.querySelector("dialog.cp-detail-dialog");
    assert.ok(editorDetailDialog);
    assert.equal(editorDetailDialog.querySelector(".cp-detail-apply-btn"), null);

    // Inside reused modal Export tab, switch to PNG Image with Primary BG / 9:16 / Pure
    const mainExportImgTab = [
      ...editorDetailDialog.querySelectorAll('.cp-tabs [role="tab"]'),
    ].find((btn) => btn.textContent.includes("PNG Image"));
    assert.ok(mainExportImgTab);
    await act(async () => mainExportImgTab.click());
    const mainImgExport = editorDetailDialog.querySelector(".cp-img-export");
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
    // Switch aspect ratio to 9:16 and label mode to Pure (none)
    const ratio916Btn = [...mainImgExport.querySelectorAll(".cp-seg-btn")].find(
      (btn) => btn.textContent.trim() === "9:16",
    );
    await act(async () => ratio916Btn.click());
    assert.equal(ratio916Btn.getAttribute("aria-pressed"), "true");
    const pureLabelBtn = [...mainImgExport.querySelectorAll(".cp-seg-btn")].find(
      (btn) => btn.textContent.trim() === "Pure",
    );
    await act(async () => pureLabelBtn.click());
    assert.equal(pureLabelBtn.getAttribute("aria-pressed"), "true");

    // Close editor detail modal
    await act(async () =>
      editorDetailDialog.querySelector('button[aria-label="Close dialog"]').click(),
    );
    assert.equal(host.querySelector("dialog.cp-detail-dialog"), null);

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

    // Switch to Gradients & Transitions tab and verify internal scroll container resets to top
    const detailBody = detailDialog.querySelector(".cp-detail-body");
    assert.ok(detailBody);
    detailBody.scrollTop = 180;
    const gradientsTab = [
      ...detailDialog.querySelectorAll('.cp-detail-tabs [role="tab"]'),
    ].find((btn) => btn.textContent.includes("Gradients"));
    await act(async () => gradientsTab.click());
    assert.equal(detailBody.scrollTop, 0);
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

    // Redundant footer bar has been removed; Apply to Editor lives inline beside detail tabs
    assert.equal(detailDialog.querySelector(".cp-detail-footer"), null);
    assert.ok(detailDialog.querySelector(".cp-detail-nav-row .cp-detail-apply-btn"));

    // Switch to Export tab directly to copy CSS variables and verify built-in PNG Image exporter
    const detailExportTab = [
      ...detailDialog.querySelectorAll('.cp-detail-tabs [role="tab"]'),
    ].find((btn) => btn.textContent.trim() === "Export");
    assert.ok(detailExportTab);
    await act(async () => detailExportTab.click());
    const copyCodeBtn = [
      ...detailDialog.querySelectorAll("button"),
    ].find((btn) => btn.textContent.includes("Copy code"));
    await act(async () => copyCodeBtn.click());
    assert.ok(copied.at(-1).includes(":root {"));
    assert.ok(copied.at(-1).includes("#B22C24"));

    // Verify PNG Image tab inside modal Export tab works with Dark/Primary BG/16:9/HEX + Name
    const modalPngTab = [
      ...detailDialog.querySelectorAll('.cp-tabs [role="tab"]'),
    ].find((btn) => btn.textContent.includes("PNG Image"));
    assert.ok(modalPngTab);
    await act(async () => modalPngTab.click());
    const modalImgExport = detailDialog.querySelector(".cp-img-export");
    assert.ok(modalImgExport);
    const darkThemeBtn = [...modalImgExport.querySelectorAll(".cp-seg-btn")].find(
      (btn) => btn.textContent.includes("Dark"),
    );
    await act(async () => darkThemeBtn.click());
    assert.equal(darkThemeBtn.getAttribute("aria-pressed"), "true");
    const modalPrimaryBtn = [...modalImgExport.querySelectorAll(".cp-seg-btn")].find(
      (btn) => btn.textContent.includes("Primary BG"),
    );
    await act(async () => modalPrimaryBtn.click());
    const modalDots = modalImgExport.querySelectorAll(".cp-img-primary-dot");
    assert.equal(modalDots.length, 5);
    await act(async () => modalDots[2].click());
    assert.equal(modalDots[2].getAttribute("aria-pressed"), "true");
    const modal169Btn = [...modalImgExport.querySelectorAll(".cp-seg-btn")].find(
      (btn) => btn.textContent.trim() === "16:9",
    );
    await act(async () => modal169Btn.click());
    assert.equal(modal169Btn.getAttribute("aria-pressed"), "true");
    const modalHexNameBtn = [...modalImgExport.querySelectorAll(".cp-seg-btn")].find(
      (btn) => btn.textContent.includes("HEX + Name"),
    );
    await act(async () => modalHexNameBtn.click());
    assert.equal(modalHexNameBtn.getAttribute("aria-pressed"), "true");
    assert.ok(
      [...modalImgExport.querySelectorAll("button")].some((b) =>
        b.textContent.includes("Download PNG"),
      ),
    );
    assert.ok(
      [...modalImgExport.querySelectorAll("button")].some((b) =>
        b.textContent.includes("Copy Image"),
      ),
    );

    // Apply Forbidden City Crimson into main editor from inline header/tab CTA
    const applyBtn = detailDialog.querySelector(
      ".cp-detail-nav-row .cp-detail-apply-btn",
    );
    assert.ok(applyBtn);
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

    // Switch to Single Colors (Dock Wave) tab and verify async load, filtering, copy, and Set as Base Color
    const singlesTab = [...host.querySelectorAll('.cp-view-tabs [role="tab"]')].find(
      (btn) => btn.textContent.includes("Single Colors"),
    );
    assert.ok(singlesTab);
    await act(async () => singlesTab.click());
    for (
      let i = 0;
      i < 100 && host.querySelectorAll(".cp-dock-color").length === 0;
      i++
    ) {
      await act(async () => new Promise((r) => setTimeout(r, 20)));
    }
    assert.equal(host.querySelector(".cp-singles h1"), null);
    assert.equal(host.querySelectorAll(".cp-dock-group").length, 4);
    assert.equal(host.querySelectorAll(".cp-dock-color").length, 40);
    assert.equal(
      host.querySelector('.cp-dock-color[data-color="#FAFAF9"]')?.getAttribute("data-edge"),
      "light",
    );
    assert.equal(
      host.querySelector('.cp-dock-color[data-color="#09090B"]')?.getAttribute("data-edge"),
      "dark",
    );

    // Filter by Iconic Art & Brands group and search Klein Blue
    const artGroupBtn = [...host.querySelectorAll(".cp-singles .cp-category-pills button")].find(
      (btn) => btn.textContent.includes("Iconic Art"),
    );
    await act(async () => artGroupBtn.click());
    assert.equal(host.querySelectorAll(".cp-dock-color").length, 10);

    const singlesSearch = host.querySelector(".cp-singles .cp-search-input");
    await act(async () => {
      setNativeValue(singlesSearch, "Klein");
    });
    assert.equal(host.querySelectorAll(".cp-dock-color").length, 1);

    // Click Klein Blue wave swatch -> opens Pantone-style single color detail modal
    const kleinBtn = host.querySelector('.cp-dock-color[data-color="#002FA7"]');
    assert.ok(kleinBtn);
    await act(async () => kleinBtn.click());
    const pantoneDialog = host.querySelector("dialog.cp-pantone-dialog");
    assert.ok(pantoneDialog);
    assert.equal(
      pantoneDialog.querySelector("#cp-pantone-title")?.textContent,
      "International Klein Blue",
    );
    assert.equal(pantoneDialog.querySelectorAll(".cp-pantone-value-row").length, 4);

    // Copy HEX, RGB, HSL, and CMYK directly from Pantone modal rows
    for (const [format, expected] of [
      ["hex", "#002FA7"],
      ["rgb", "rgb(0, 47, 167)"],
      ["hsl", "hsl(223, 100%, 33%)"],
      ["cmyk", "cmyk(100%, 72%, 0%, 35%)"],
    ]) {
      const rowBtn = pantoneDialog.querySelector(
        `.cp-pantone-value-row[data-format="${format}"]`,
      );
      assert.ok(rowBtn, `missing ${format} row`);
      await act(async () => rowBtn.click());
      assert.equal(copied.at(-1), expected);
    }

    // Click "Set as Base Color" inside Pantone modal -> closes modal & returns to generator with #002FA7 base
    const pantoneUseAsBaseBtn = pantoneDialog.querySelector(
      ".cp-pantone-btn-primary",
    );
    assert.ok(pantoneUseAsBaseBtn);
    await act(async () => pantoneUseAsBaseBtn.click());
    assert.equal(host.querySelector("dialog.cp-pantone-dialog"), null);
    assert.ok(
      [...host.querySelectorAll(".cp-rail-swatch")].some(
        (el) => el.getAttribute("data-swatch-hex") === "#002FA7",
      ),
    );

    // Switch to Color Converter tab -> test smart paste, invalid fault-tolerance, Pantone modal, and Apply to Editor
    const converterTabBtn = [...host.querySelectorAll(".cp-view-tab")].find(
      (btn) => btn.textContent.includes("Color Converter"),
    );
    assert.ok(converterTabBtn, "missing Color Converter tab");
    await act(async () => converterTabBtn.click());
    assert.ok(host.querySelector(".cp-converter"));
    assert.equal(host.querySelectorAll(".cp-conv-row").length, 6);
    assert.equal(host.querySelectorAll(".cp-conv-scale-step").length, 9);

    // Smart paste CSS named color "coral" -> updates all 6 format inputs
    const smartInput = host.querySelector("#cp-conv-smart-input");
    assert.ok(smartInput);
    await act(async () => {
      setNativeValue(smartInput, "coral");
    });
    assert.equal(host.querySelector('#cp-conv-field-hex')?.value, "#FF7F50");
    assert.equal(host.querySelector('#cp-conv-field-rgb')?.value, "rgb(255, 127, 80)");

    // Invalid input in HEX field does NOT clear user input or overwrite RGB/HSL/CMYK
    const hexField = host.querySelector("#cp-conv-field-hex");
    await act(async () => {
      setNativeValue(hexField, "#ZZZZ");
    });
    assert.equal(hexField.value, "#ZZZZ");
    assert.equal(hexField.getAttribute("aria-invalid"), "true");
    assert.equal(host.querySelector('#cp-conv-field-rgb')?.value, "rgb(255, 127, 80)");

    // Open Pantone preview modal from converter and close it
    const convPantoneBtn = [
      ...host.querySelectorAll(".cp-conv-actions .cp-btn-secondary"),
    ].find((btn) => btn.textContent.includes("Pantone Card Preview"));
    assert.ok(convPantoneBtn);
    await act(async () => convPantoneBtn.click());
    const convPantoneDialog = host.querySelector("dialog.cp-pantone-dialog");
    assert.ok(convPantoneDialog);
    await act(async () =>
      convPantoneDialog.querySelector(".cp-pantone-close").click(),
    );
    assert.equal(host.querySelector("dialog.cp-pantone-dialog"), null);

    // Apply to Editor -> returns to generator with #FF7F50 base color
    const convApplyBtn = host.querySelector(".cp-conv-actions .cp-btn-primary");
    assert.ok(convApplyBtn);
    await act(async () => convApplyBtn.click());
    assert.ok(
      [...host.querySelectorAll(".cp-rail-swatch")].some(
        (el) => el.getAttribute("data-swatch-hex") === "#FF7F50",
      ),
    );

    // Global Color Tray is hidden in Generator, visible in Converter/Classics/Singles; save palette from Rail toolbar then inspect in Converter
    assert.equal(host.querySelector(".cp-tray-bar"), null);
    const saveAllTrayBtn = host.querySelector(
      '.cp-rail-toolbar-actions button[aria-label*="Save All"]',
    );
    assert.ok(saveAllTrayBtn);
    await act(async () => saveAllTrayBtn.click());

    // Switch to Converter to verify tray bar is visible with saved swatches & deduplicates on re-save
    await act(async () => converterTabBtn.click());
    const trayBar = host.querySelector(".cp-tray-bar");
    assert.ok(trayBar);
    assert.equal(trayBar.classList.contains("is-empty"), false);
    const savedTrayCount = host.querySelectorAll(".cp-tray-swatch-btn").length;
    assert.ok(savedTrayCount >= 2);

    // Click first tray swatch -> Popover opens -> "Open in Converter" updates Converter with that HEX
    const firstTraySwatch = host.querySelectorAll(".cp-tray-swatch-btn")[0];
    const firstTrayHex = firstTraySwatch.getAttribute("data-tray-hex");
    await act(async () => firstTraySwatch.click());
    const popover = host.querySelector(".cp-tray-popover");
    assert.ok(popover);
    const openConverterItem = [...popover.querySelectorAll(".cp-tray-popover-item")].find(
      (btn) => btn.textContent.includes("Open in Converter"),
    );
    assert.ok(openConverterItem);
    await act(async () => openConverterItem.click());
    assert.ok(host.querySelector(".cp-converter"));
    assert.equal(host.querySelector("#cp-conv-field-hex")?.value, firstTrayHex);

    // Click tray swatch again -> "Pantone Card Preview" opens SingleColorPantoneModal
    await act(async () => host.querySelectorAll(".cp-tray-swatch-btn")[0].click());
    const pantoneItem = [...host.querySelectorAll(".cp-tray-popover-item")].find(
      (btn) => btn.textContent.includes("Pantone Card Preview"),
    );
    assert.ok(pantoneItem);
    await act(async () => pantoneItem.click());
    assert.ok(host.querySelector("dialog.cp-pantone-dialog"));
    await act(async () => host.querySelector("dialog.cp-pantone-dialog .cp-pantone-close").click());

    // Click "Build Palette" -> synthesizes tray colors into Generator swatches and switches back to Generator
    const buildPaletteBtn = host.querySelector(".cp-tray-actions .cp-tray-btn-primary");
    assert.ok(buildPaletteBtn);
    await act(async () => buildPaletteBtn.click());
    assert.equal(host.querySelectorAll(".cp-swatch-card").length, savedTrayCount);
    assert.equal(
      host.querySelector('[data-swatch-index="0"]')?.getAttribute("data-swatch-hex"),
      firstTrayHex,
    );

    // Verify top-level tabs are consolidated to 5 (no standalone Color Wheel top tab)
    assert.equal(host.querySelectorAll(".cp-view-tab").length, 5);
    assert.equal(
      [...host.querySelectorAll(".cp-view-tab")].some((btn) =>
        btn.textContent.includes("Color Wheel"),
      ),
      false,
    );

    // Verify ColorSwatchRail defaults to uppercase HEX and switches live across RGB / HSL / HSV with matching copy
    const firstBarValueBtn = host.querySelector('.cp-rail-swatch[data-swatch-index="0"] .cp-rail-value');
    assert.ok(firstBarValueBtn);
    assert.equal(firstBarValueBtn.textContent.trim(), firstTrayHex);

    const rgbFmtBtn = host.querySelector('[data-display-format="rgb"]');
    assert.ok(rgbFmtBtn);
    await act(async () => rgbFmtBtn.click());
    assert.match(firstBarValueBtn.textContent.trim(), /^rgb\(\d+, \d+, \d+\)$/);
    await act(async () => firstBarValueBtn.click());
    assert.equal(copied.at(-1), firstBarValueBtn.textContent.trim());

    const hslFmtBtn = host.querySelector('[data-display-format="hsl"]');
    await act(async () => hslFmtBtn.click());
    assert.match(firstBarValueBtn.textContent.trim(), /^hsl\(\d+, \d+%, \d+%\)$/);

    const hsvFmtBtn = host.querySelector('[data-display-format="hsv"]');
    await act(async () => hsvFmtBtn.click());
    assert.match(firstBarValueBtn.textContent.trim(), /^hsv\(\d+, \d+%, \d+%\)$/);

    const hexFmtBtn = host.querySelector('[data-display-format="hex"]');
    await act(async () => hexFmtBtn.click());
    assert.equal(firstBarValueBtn.textContent.trim(), firstTrayHex);

    // Anti-overwrite protection + zero-unmount right column: switching to Color Wheel keeps the exact same right column DOM node and preserves the custom colors!
    const rightColBefore = host.querySelector(".cp-gen-right");
    const wheelModeSwitchBtn = host.querySelector('[data-gen-mode="wheel"]');
    assert.ok(wheelModeSwitchBtn, "missing internal Color Wheel mode switcher");
    await act(async () => wheelModeSwitchBtn.click());
    assert.equal(host.querySelector(".cp-gen-right"), rightColBefore);
    assert.ok(host.querySelector(".cp-wheel-card"));
    assert.ok(host.querySelector(".cp-wheel-stage"));
    assert.equal(host.querySelector(".cp-wheel-stage")?.getAttribute("data-wheel-mode"), "free");
    assert.equal(host.querySelectorAll(".cp-rail-swatch").length, savedTrayCount);
    assert.equal(host.querySelectorAll(".cp-wheel-handle.is-free").length, savedTrayCount);
    assert.equal(host.querySelector("#cp-wheel-base-input")?.value, firstTrayHex);

    // No redundant "Apply to Editor" relay button exists in Color Wheel mode; right-column CompactQuickExport is live
    assert.equal(host.querySelector(".cp-wheel-workflow-bar"), null);
    assert.equal(host.querySelector(".cp-preview-grid"), null);
    assert.ok(host.querySelector(".cp-gen-right .cp-quick-export"));

    // Switch to Harmony mode -> 8 rules & 5 live rail swatches
    const harmonyModeBtn = host.querySelector('[data-wheel-mode-btn="harmony"]');
    assert.ok(harmonyModeBtn);
    await act(async () => harmonyModeBtn.click());
    assert.equal(host.querySelectorAll(".cp-wheel-rule-btn").length, 8);
    assert.equal(host.querySelectorAll(".cp-rail-swatch").length, 5);

    // Switch to Analogous -> spread slider appears
    const analogousRuleBtn = host.querySelector(
      '.cp-wheel-rule-btn[data-wheel-rule="analogous"]',
    );
    assert.ok(analogousRuleBtn);
    await act(async () => analogousRuleBtn.click());
    assert.ok(host.querySelector("#cp-wheel-spread"));

    // Open Color Harmony Modal -> verify 9 radio cards, roving tabIndex, arrow key nav, Cancel preserves rule, Apply updates SSOT to Compound
    const exploreRulesBtn = host.querySelector(".cp-wheel-explore-btn");
    assert.ok(exploreRulesBtn);
    await act(async () => exploreRulesBtn.click());
    const hmDialog = host.querySelector("dialog.cp-hm-dialog");
    assert.ok(hmDialog);
    const radioCards = hmDialog.querySelectorAll('[role="radio"]');
    assert.equal(radioCards.length, 9);
    assert.equal(hmDialog.querySelectorAll(".cp-hm-footer-swatch").length, 5);

    const analogousRadio = hmDialog.querySelector('[data-harmony-option="analogous"]');
    assert.equal(analogousRadio.getAttribute("aria-checked"), "true");
    assert.equal(analogousRadio.tabIndex, 0);
    await act(async () => {
      analogousRadio.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
      );
    });
    assert.equal(
      hmDialog.querySelector('[data-harmony-option="complementary"]')?.getAttribute("aria-checked"),
      "true",
    );
    await act(async () =>
      hmDialog.querySelector(".cp-hm-footer-actions .cp-btn-secondary").click(),
    );
    assert.equal(host.querySelector("dialog.cp-hm-dialog"), null);
    assert.equal(
      host.querySelector('.cp-wheel-rule-btn[data-wheel-rule="analogous"]')?.getAttribute("aria-pressed"),
      "true",
    );

    // Reopen modal, select Compound and click Apply Harmony -> main wheel & SSOT rail swatches update to Compound
    await act(async () => host.querySelector(".cp-wheel-explore-btn").click());
    const hmDialog2 = host.querySelector("dialog.cp-hm-dialog");
    await act(async () =>
      hmDialog2.querySelector('[data-harmony-option="compound"]').click(),
    );
    await act(async () =>
      hmDialog2.querySelector(".cp-hm-footer-actions .cp-btn-primary").click(),
    );
    assert.equal(host.querySelector("dialog.cp-hm-dialog"), null);
    assert.equal(
      host.querySelector('.cp-wheel-rule-btn[data-wheel-rule="compound"]')?.getAttribute("aria-pressed"),
      "true",
    );
    assert.equal(host.querySelectorAll(".cp-rail-swatch").length, 5);

    // Switch to Tetradic -> 5 shared rail swatches and 4 wheel handles
    const tetradicRuleBtn = host.querySelector(
      '.cp-wheel-rule-btn[data-wheel-rule="tetradic"]',
    );
    assert.ok(tetradicRuleBtn);
    await act(async () => tetradicRuleBtn.click());
    assert.equal(host.querySelectorAll(".cp-rail-swatch").length, 5);
    assert.equal(host.querySelectorAll(".cp-wheel-handle").length, 4);

    // Open Palette Details modal from ColorSwatchRail toolbar -> verify Pairings & UI Preview inside modal, then close
    const railDetailBtn = host.querySelector(".cp-rail-tool-btn.is-primary");
    assert.ok(railDetailBtn);
    await act(async () => railDetailBtn.click());
    const wheelDetailModal = host.querySelector("dialog.cp-detail-dialog");
    assert.ok(wheelDetailModal);
    assert.equal(wheelDetailModal.querySelector(".cp-detail-apply-btn"), null);
    const wheelDetailPreviewTab = [
      ...wheelDetailModal.querySelectorAll('.cp-detail-tabs [role="tab"]'),
    ].find((btn) => btn.textContent.includes("Pairings"));
    assert.ok(wheelDetailPreviewTab);
    await act(async () => wheelDetailPreviewTab.click());
    assert.ok(wheelDetailModal.querySelector(".cp-mini-banner"));
    await act(async () =>
      wheelDetailModal.querySelector('button[aria-label="Close dialog"]').click(),
    );
    assert.equal(host.querySelector("dialog.cp-detail-dialog"), null);

    // Switch to Free Pick mode -> inherits 5 tetradic colors directly in SSOT
    const freeModeBtn = host.querySelector('[data-wheel-mode-btn="free"]');
    assert.ok(freeModeBtn);
    await act(async () => freeModeBtn.click());
    assert.equal(host.querySelector(".cp-wheel-stage")?.getAttribute("data-wheel-mode"), "free");
    assert.equal(host.querySelectorAll(".cp-wheel-handle.is-free").length, 5);
    assert.equal(host.querySelectorAll(".cp-rail-swatch").length, 5);

    // Add 2 random points -> total 7 colors directly in SSOT
    const addRandomFreeBtn = host.querySelector(".cp-wheel-free-actions button:first-child");
    assert.ok(addRandomFreeBtn);
    for (let i = 0; i < 2; i++) {
      await act(async () => addRandomFreeBtn.click());
    }
    assert.equal(host.querySelectorAll(".cp-wheel-handle.is-free").length, 7);
    assert.equal(host.querySelectorAll(".cp-rail-swatch").length, 7);

    // Delete 1 point via rail remove button -> 6 colors remain with sequential numbering 1..6
    const firstRemoveBtn = host.querySelector(".cp-vbar-remove");
    assert.ok(firstRemoveBtn);
    await act(async () => firstRemoveBtn.click());
    assert.equal(host.querySelectorAll(".cp-rail-swatch").length, 6);
    assert.deepEqual(
      [...host.querySelectorAll(".cp-wheel-handle.is-free")].map((el) =>
        el.getAttribute("data-wheel-index"),
      ),
      ["1", "2", "3", "4", "5", "6"],
    );

    // Right-click a free handle on the wheel -> removes it (5 remain)
    const secondFreeHandle = host.querySelectorAll(".cp-wheel-handle.is-free")[1];
    await act(async () => {
      secondFreeHandle.dispatchEvent(
        new dom.window.MouseEvent("contextmenu", { bubbles: true, cancelable: true }),
      );
    });
    assert.equal(host.querySelectorAll(".cp-wheel-handle.is-free").length, 5);

    // Add 2 more -> 7 colors -> switch directly to Palette Mode -> exact same 7 colors live without any relay button!
    await act(async () => addRandomFreeBtn.click());
    await act(async () => addRandomFreeBtn.click());
    assert.equal(host.querySelectorAll(".cp-rail-swatch").length, 7);
    const expectedFreeHexes = [...host.querySelectorAll(".cp-rail-swatch")].map((el) =>
      el.getAttribute("data-swatch-hex"),
    );
    await act(async () => host.querySelector('[data-gen-mode="palette"]').click());
    const paletteHexes = [...host.querySelectorAll(".cp-rail-swatch")].map((el) =>
      el.getAttribute("data-swatch-hex"),
    );
    assert.deepEqual(paletteHexes, expectedFreeHexes);
    assert.equal(localStorage.length, 0);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    localStorage.clear();
  }
});

test("Stage B: Undo/Redo HistoryStack, URL sharing, image color clustering, CVD simulation, modern exports & gradient-card PNG", () => {
  // 1. HistoryStack undo/redo/dedupe/cap
  const stack = new HistoryStack({ maxHistory: 3 });
  assert.equal(stack.canUndo, false);
  stack.push(["#111111"]);
  stack.push(["#111111"]); // duplicate ignored
  assert.equal(stack.size, 1);
  stack.push(["#222222"]);
  stack.push(["#333333"]);
  stack.push(["#444444"]); // caps at 3
  assert.equal(stack.size, 3);
  const undone = stack.undo(["#555555"]);
  assert.deepEqual(undone, ["#444444"]);
  assert.equal(stack.canRedo, true);
  assert.deepEqual(stack.redo(["#444444"]), ["#555555"]);

  // 2. Palette URL sharing round-trip & malformed/oversized guard
  const query = serializePaletteToQuery({
    colors: ["#0F62FE", "#10B981", "#F59E0B"],
    rule: "triadic",
    name: "Brand Trio",
  });
  const parsedUrl = parsePaletteFromQuery(`?${query}`);
  assert.deepEqual(parsedUrl?.colors, ["#0F62FE", "#10B981", "#F59E0B"]);
  assert.equal(parsedUrl?.rule, "triadic");
  assert.equal(parsedUrl?.name, "Brand Trio");
  assert.equal(parsePaletteFromQuery("?p=INVALID"), null);
  assert.equal(parsePaletteFromQuery(`?p=${"FF0000-".repeat(120)}`), null);

  // 3. Pure RGBA median-cut image color extraction
  const rgba = new Uint8ClampedArray(300 * 4);
  for (let i = 0; i < 100; i += 1) {
    rgba[i * 4] = 220; rgba[i * 4 + 1] = 38; rgba[i * 4 + 2] = 38; rgba[i * 4 + 3] = 255;
  }
  for (let i = 100; i < 200; i += 1) {
    rgba[i * 4] = 15; rgba[i * 4 + 1] = 98; rgba[i * 4 + 2] = 254; rgba[i * 4 + 3] = 255;
  }
  for (let i = 200; i < 300; i += 1) {
    rgba[i * 4] = 16; rgba[i * 4 + 1] = 185; rgba[i * 4 + 2] = 129; rgba[i * 4 + 3] = 255;
  }
  const extracted = extractPaletteFromRgba(rgba, 3);
  assert.equal(extracted.length, 3);
  for (const hex of extracted) {
    assert.match(hex, /^#[0-9A-F]{6}$/);
  }

  // 4. Color Vision Deficiency simulation (all 5 modes)
  assert.equal(COLOR_VISION_MODES.length, 5);
  assert.equal(simulateColorBlindness("#FF0000", "normal"), "#FF0000");
  const achrom = simulateColorBlindness("#FF0000", "achromatopsia");
  assert.equal(achrom.slice(1, 3), achrom.slice(3, 5));
  assert.equal(achrom.slice(3, 5), achrom.slice(5, 7));
  for (const mode of COLOR_VISION_MODES) {
    assert.match(simulateColorBlindness("#2A9D8F", mode), /^#[0-9A-F]{6}$/);
  }
  assert.ok(countSimulatedCollisions(["#CC3333", "#339933"], "achromatopsia") >= 0);

  // 5. Modern exporters: Tailwind v4 @theme, W3C Design Tokens (DTCG), SVG swatches
  const expCtx = {
    name: "Sunset",
    harmony: "analogous",
    baseColor: "#F97316",
    colors: ["#F97316", "#EC4899", "#8B5CF6"],
  };
  const tw4 = formatPaletteExport(expCtx, "tailwind-v4");
  assert.ok(tw4.includes("@theme {") && tw4.includes("--color-palette-primary: #F97316;"));
  const tokens = JSON.parse(formatPaletteExport(expCtx, "tokens"));
  assert.equal(tokens.palette.primary.$type, "color");
  assert.equal(tokens.palette.primary.$value, "#F97316");
  const svg = formatPaletteExport(expCtx, "svg");
  assert.ok(svg.startsWith("<svg ") && svg.includes('fill="#F97316"'));

  // 6. Gradient-card PNG layout render (with mocked 2D context)
  const ops = [];
  const fakeCanvas = {
    width: 0,
    height: 0,
    getContext: () => ({
      save: () => {},
      restore: () => {},
      scale: () => {},
      fillRect: () => ops.push("fillRect"),
      strokeRect: () => {},
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      quadraticCurveTo: () => {},
      closePath: () => {},
      arc: () => ops.push("arc"),
      fill: () => ops.push("fill"),
      stroke: () => {},
      fillText: () => ops.push("fillText"),
      measureText: (s) => ({ width: s.length * 8 }),
      createLinearGradient: () => ({ addColorStop: () => ops.push("stop") }),
    }),
  };
  renderPaletteToCanvas(
    { name: "Sunset", colors: [{ hex: "#F97316" }, { hex: "#EC4899" }] },
    { layout: "gradient-card", aspectRatio: "16:9", scale: 2 },
    fakeCanvas,
  );
  assert.ok(ops.includes("stop") && ops.includes("arc") && ops.includes("fillText"));
});
