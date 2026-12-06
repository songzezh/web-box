/**
 * @file Feature & regression tests for the Color Palette tool: color math, harmony
 * generation, lock preservation, WCAG 2.1 contrast, multi-format exporters, interactive
 * page flows, and strict non-persistence (no localStorage writes).
 *
 * 配色工具单元与集成测试：覆盖色彩转换解析、五种配色算法、锁定保活、WCAG 对比度、四格式导出、页面交互及无本地持久化约束。
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import { act, createElement } from "react";
import { MemoryRouter } from "react-router-dom";
import {
  HARMONY_RULES,
  applyHarmonyWithLocks,
  evaluateWcag,
  formatHsl,
  formatRgb,
  generateHarmonyColors,
  getContrastRatio,
  hexToHsl,
  hexToRgb,
  hslToHex,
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
  } finally {
    await act(async () => root.unmount());
    host.remove();
    localStorage.clear();
  }
});
