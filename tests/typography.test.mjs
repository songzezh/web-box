/**
 * @file Unit tests for Typography Lab scale calculator, fluid clamp() interpolation,
 * presets, multi-format exporters, typographyAdapter bidirectional mapping,
 * and Design.md / Frontend Specs pure in-memory bridge.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  TYPOGRAPHY_PRESETS,
  FONT_STACK_OPTIONS,
  SCALE_RATIO_OPTIONS,
  createStateFromPreset,
} from "../src/data/typographyPresets.ts";
import {
  buildFluidClampCss,
  buildPreviewCssVars,
  computeStepPx,
  computeTypeScale,
  evaluateFluidPxAtViewport,
} from "../src/utils/typography/scaleCalculator.ts";
import {
  exportCopyForAi,
  exportCssVariables,
  exportDesignMdSection,
  exportFluidClampCss,
  exportTailwindConfig,
} from "../src/utils/typography/codeExporter.ts";
import {
  designSpecTypographyToState,
  extractPreviewColorsFromDesignMd,
  formatLetterSpacingEm,
  inferCjkCategory,
  mergeManagedCjkRules,
  parseLetterSpacingEm,
  typographyStateToDesignSpecPatch,
} from "../src/utils/typography/typographyAdapter.ts";
import {
  buildDesignMdRouteState,
  buildFrontendSpecsRouteState,
  buildTypographyRouteStateFromDesignMd,
  hydrateTypographyState,
  mergeTypographySectionIntoDesignMd,
  parseDesignMdToTypographySpec,
} from "../src/utils/typography/designMdBridge.ts";

test("built-in typography presets are complete, zero-dependency, and well-formed", () => {
  assert.ok(TYPOGRAPHY_PRESETS.length >= 6);
  assert.ok(FONT_STACK_OPTIONS.length >= 9);
  assert.equal(SCALE_RATIO_OPTIONS.length, 8);

  for (const preset of TYPOGRAPHY_PRESETS) {
    const state = createStateFromPreset(preset.id);
    assert.equal(state.presetId, preset.id);
    assert.ok(state.baseSizePx >= 12 && state.baseSizePx <= 22);
    assert.ok(state.fonts.headingStack.length > 0);
    assert.ok(state.fonts.bodyStack.length > 0);
    assert.ok(state.fonts.monoStack.length > 0);
    assert.ok(state.cjkRules.length >= 3);
    assert.ok(!state.fonts.headingStack.includes("http"));
    assert.ok(!state.fonts.bodyStack.includes("http"));
  }
});

test("computeTypeScale produces 9 strictly ordered levels in static mode", () => {
  const state = createStateFromPreset("modern-sans-cjk");
  state.scaleMode = "static";
  state.baseSizePx = 16;
  state.scaleRatio = 1.25;

  const levels = computeTypeScale(state);
  assert.equal(levels.length, 9);
  assert.deepEqual(
    levels.map((l) => l.id),
    ["h1", "h2", "h3", "h4", "h5", "h6", "body", "small", "caption"],
  );

  const body = levels.find((l) => l.id === "body");
  assert.ok(body);
  assert.equal(body.staticPx, 16);
  assert.equal(body.staticRem, 1);
  assert.equal(body.currentPx, 16);
  assert.equal(body.cssValue, "1rem");

  const h5 = levels.find((l) => l.id === "h5");
  assert.ok(h5);
  assert.equal(h5.staticPx, 20);
  assert.equal(h5.cssValue, "1.25rem");

  for (let i = 0; i < levels.length - 1; i++) {
    assert.ok(
      levels[i].staticPx > levels[i + 1].staticPx,
      `Expected ${levels[i].id} (${levels[i].staticPx}) > ${levels[i + 1].id} (${levels[i + 1].staticPx})`,
    );
  }
});

test("fluid clamp() expression and viewport evaluation match linear interpolation", () => {
  const clampExpr = buildFluidClampCss(16, 32, 375, 1280);
  assert.ok(clampExpr.startsWith("clamp(1rem, "));
  assert.ok(clampExpr.endsWith(", 2rem)"));
  assert.ok(clampExpr.includes("vw"));

  assert.equal(evaluateFluidPxAtViewport(16, 32, 375, 1280, 320), 16);
  assert.equal(evaluateFluidPxAtViewport(16, 32, 375, 1280, 375), 16);
  assert.equal(evaluateFluidPxAtViewport(16, 32, 375, 1280, 827.5), 24);
  assert.equal(evaluateFluidPxAtViewport(16, 32, 375, 1280, 1280), 32);
  assert.equal(evaluateFluidPxAtViewport(16, 32, 375, 1280, 1600), 32);

  assert.equal(buildFluidClampCss(16, 16, 375, 1280), "1rem");
  assert.equal(computeStepPx(12, 1.5, -2), 10);
});

test("computeTypeScale updates currentPx smoothly when previewViewportPx changes in fluid mode", () => {
  const state = createStateFromPreset("marketing-display-fluid");
  assert.equal(state.scaleMode, "fluid");

  const atMobile = computeTypeScale({ ...state, previewViewportPx: 375 });
  const atMid = computeTypeScale({ ...state, previewViewportPx: 827 });
  const atDesktop = computeTypeScale({ ...state, previewViewportPx: 1280 });

  const h1Mobile = atMobile.find((l) => l.id === "h1");
  const h1Mid = atMid.find((l) => l.id === "h1");
  const h1Desktop = atDesktop.find((l) => l.id === "h1");

  assert.ok(h1Mobile && h1Mid && h1Desktop);
  assert.ok(h1Mobile.currentPx < h1Mid.currentPx);
  assert.ok(h1Mid.currentPx < h1Desktop.currentPx);
  assert.ok(h1Desktop.cssValue.startsWith("clamp("));

  const vars = buildPreviewCssVars(state, atDesktop);
  assert.equal(vars["--typo-size-h1"], `${h1Desktop.currentPx}px`);
  assert.equal(vars["--typo-measure"], `${state.body.measureCh}ch`);
});

test("typographyAdapter maps DesignSpec.typography bidirectionally and deduplicates managed CJK rules", () => {
  assert.equal(parseLetterSpacingEm("0.02em"), 0.02);
  assert.equal(parseLetterSpacingEm("-0.015em"), -0.015);
  assert.equal(parseLetterSpacingEm("invalid-value"), 0);
  assert.equal(formatLetterSpacingEm(0.02), "0.02em");

  assert.equal(
    inferCjkCategory("Georgia, Songti SC, serif", "Georgia, serif"),
    "serif",
  );
  assert.equal(
    inferCjkCategory("Inter, sans-serif", "JetBrains Mono, monospace"),
    "mono",
  );
  assert.equal(
    inferCjkCategory("Inter, PingFang SC, sans-serif", "system-ui, sans-serif"),
    "sans",
  );

  const fallback = createStateFromPreset("modern-sans-cjk");
  const hydrated = designSpecTypographyToState(
    {
      colorMode: "dark",
      typography: {
        headingFontStack: '"Songti SC", Georgia, serif',
        bodyFontStack: 'Georgia, "Noto Serif SC", serif',
        monoFontStack: '"IBM Plex Mono", monospace',
        baseSizePx: 18,
        lineHeight: 1.8,
        letterSpacing: "0.02em",
        cjkRules: ["自定义保留规则：标题禁用斜体。"],
      },
    },
    fallback,
  );

  assert.equal(hydrated.previewTheme, "dark");
  assert.equal(hydrated.baseSizePx, 18);
  assert.equal(hydrated.body.lineHeight, 1.8);
  assert.equal(hydrated.body.letterSpacingEm, 0.02);
  assert.equal(hydrated.scaleRatio, fallback.scaleRatio);

  // Reverse patch generates only typography fields & deduplicates managed rules across repeated calls
  const patch1 = typographyStateToDesignSpecPatch(hydrated);
  assert.equal(patch1.cjkCategory, "serif");
  assert.equal(patch1.baseSizePx, 18);
  assert.equal(patch1.lineHeight, 1.8);
  assert.equal(patch1.letterSpacing, "0.02em");

  const mergedAgain = mergeManagedCjkRules(patch1.cjkRules, {
    ...hydrated,
    scaleMode: "fluid",
    body: { ...hydrated.body, measureCh: 70 },
  });
  const scaleRuleCount = mergedAgain.filter(
    (r) => r.startsWith("字阶比例：") || r.startsWith("流式字阶："),
  ).length;
  const measureRuleCount = mergedAgain.filter((r) =>
    r.startsWith("最佳阅读行宽："),
  ).length;
  assert.equal(scaleRuleCount, 1);
  assert.equal(measureRuleCount, 1);
  assert.ok(mergedAgain.includes("自定义保留规则：标题禁用斜体。"));
});

test("exporters align with universal designTokens protocol and output valid snippets", () => {
  const state = createStateFromPreset("tech-docs-mono");

  const cssVars = exportCssVariables(state);
  assert.ok(cssVars.includes("--font-sans:"));
  assert.ok(cssVars.includes("--font-mono:"));
  assert.ok(cssVars.includes("--font-size-base: 15px;"));
  assert.ok(cssVars.includes("--line-height-base: 1.65;"));
  assert.ok(cssVars.includes("--text-h1:"));
  assert.ok(cssVars.includes("--text-caption:"));
  assert.ok(cssVars.includes("--measure-body: 70ch;"));

  const fluidCss = exportFluidClampCss(state);
  assert.ok(fluidCss.includes("clamp("));
  assert.ok(fluidCss.includes("font-variant-numeric: tabular-nums;"));

  const tw = exportTailwindConfig(state);
  assert.ok(tw.includes("fontFamily:"));
  assert.ok(tw.includes("fontSize:"));
  assert.ok(tw.includes('"h1":'));
  assert.ok(tw.includes('"caption":'));

  const md = exportDesignMdSection(state);
  assert.ok(md.startsWith("## Typography"));
  assert.ok(md.includes("### Font Families"));
  assert.ok(md.includes("### Type Scale Hierarchy"));
  assert.ok(md.includes("### CJK & Mixed-Script Rules"));

  const ai = exportCopyForAi(state);
  assert.ok(ai.includes("# Typography Integration Spec"));
  assert.ok(ai.includes("Do NOT load external Google Fonts"));
});

test("Design.md writeback & Frontend Specs bridge preserve non-typography sections and linkContext", () => {
  const originalDoc = `# DESIGN.md

## Color & Theme
\`\`\`css
:root {
  --color-bg: #111827;
  --color-text: #f9fafb;
  --color-primary: #3b82f6;
}
\`\`\`

## Typography
- Primary Font: Arial, sans-serif
- Base Size: 15px

## Do's and Don'ts
- Always keep 0px border-radius on primary CTA buttons.
`;

  const { colorMode, previewColors } =
    extractPreviewColorsFromDesignMd(originalDoc);
  assert.equal(colorMode, "dark");
  assert.equal(previewColors.background, "#111827");
  assert.equal(previewColors.primary, "#3b82f6");

  // Forward jump from Design.md -> Typography
  const forwardState = buildTypographyRouteStateFromDesignMd({
    specId: "spec-custom-1",
    specName: "Enterprise Dark",
    content: originalDoc,
    isPreset: false,
  });
  const hydrated = hydrateTypographyState(forwardState);
  assert.equal(hydrated.linkContext?.specId, "spec-custom-1");
  assert.equal(hydrated.linkContext?.specName, "Enterprise Dark");
  assert.equal(hydrated.linkContext?.isPreset, false);
  assert.equal(hydrated.state.baseSizePx, 15);
  assert.equal(hydrated.state.previewTheme, "dark");

  // User tunes typography in lab and clicks Write Back
  const tunedState = {
    ...hydrated.state,
    baseSizePx: 17,
    scaleRatio: 1.25,
    body: { ...hydrated.state.body, lineHeight: 1.75, measureCh: 64 },
  };
  const writeback = buildDesignMdRouteState(
    tunedState,
    true,
    hydrated.linkContext,
  );
  assert.equal(writeback.source, "typography-writeback");
  assert.equal(writeback.targetSpecId, "spec-custom-1");
  assert.equal(writeback.typographyPatch.baseSizePx, 17);

  // Partial merge preserves Color & Theme and Do's and Don'ts untouched
  const mergedDoc = mergeTypographySectionIntoDesignMd(
    originalDoc,
    writeback.markdownSection,
  );
  assert.ok(mergedDoc.includes("--color-bg: #111827;"));
  assert.ok(
    mergedDoc.includes("Always keep 0px border-radius on primary CTA buttons."),
  );
  assert.ok(mergedDoc.includes("`17px`"));
  assert.ok(!mergedDoc.includes("Primary Font: Arial, sans-serif"));

  // Standalone send without linkContext uses source: "typography-send"
  const standaloneSend = buildDesignMdRouteState(tunedState, false, null);
  assert.equal(standaloneSend.source, "typography-send");

  // Frontend Specs bridge carries linkContext colors + typography tokens
  const fsState = buildFrontendSpecsRouteState(
    tunedState,
    true,
    hydrated.linkContext,
  );
  assert.equal(fsState.designSpec?.tokens.fontSizeBase, "17px");
  assert.equal(fsState.designSpec?.tokens.colorPrimary, "#3b82f6");

  // Parse back verifies round-trip fidelity
  const parsedBack = parseDesignMdToTypographySpec(mergedDoc);
  assert.equal(parsedBack.baseSizePx, 17);

  // Direct visit fallback without route state
  const fallback = hydrateTypographyState(null);
  assert.equal(fallback.state.presetId, "modern-sans-cjk");
  assert.equal(fallback.linkContext, null);
});

test("DesignMdGenerator consumes typography-writeback reliably under React.StrictMode (in-place & preset fork)", async () => {
  const { createServer } = await import("vite");
  const { createElement, StrictMode, act } = await import("react");
  const { createRoot } = await import("react-dom/client");
  const { MemoryRouter, Route, Routes } = await import("react-router-dom");
  const { JSDOM } = await import("jsdom");

  const server = await createServer({
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
  });

  const dom = new JSDOM(
    "<!doctype html><html><body><div id='root'></div></body></html>",
    {
      url: "https://example.test/",
    },
  );
  const origWindow = globalThis.window;
  const origDocument = globalThis.document;
  const origHTMLElement = globalThis.HTMLElement;
  const origNode = globalThis.Node;
  const origLocalStorage = globalThis.localStorage;
  const origMatchMedia = globalThis.matchMedia;
  const origActEnv = globalThis.IS_REACT_ACT_ENVIRONMENT;

  const store = new Map();
  const storageStub = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
  const matchMediaStub = () => ({
    matches: false,
    media: "",
    addEventListener: () => {},
    removeEventListener: () => {},
  });

  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.HTMLElement = dom.window.HTMLElement;
  globalThis.Node = dom.window.Node;
  globalThis.localStorage = storageStub;
  globalThis.matchMedia = matchMediaStub;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  Object.defineProperty(dom.window, "localStorage", { value: storageStub });
  Object.defineProperty(dom.window, "matchMedia", { value: matchMediaStub });

  try {
    const DesignMdGenerator = (
      await server.ssrLoadModule("/src/features/design-md/index.tsx")
    ).default;
    const { DESIGN_MD_STORAGE_KEY } = await server.ssrLoadModule(
      "/src/features/design-md/config.ts",
    );

    const now = new Date().toISOString();
    const initialLibrary = {
      version: 1,
      records: [
        {
          id: "rec-custom-1",
          mode: "record",
          title: "My Custom Spec",
          categoryId: "design-system",
          tags: ["custom"],
          fileName: "DESIGN.md",
          content:
            "# DESIGN.md\n\n## Color & Theme\n- Accent: #fe551b\n\n## Typography\n- Primary Font: Arial\n\n## Do's and Don'ts\n- Keep 0px radius.\n",
          createdAt: now,
          updatedAt: now,
        },
        {
          id: "rec-preset-1",
          mode: "record",
          title: "IBM Carbon Preset",
          categoryId: "design-system",
          tags: ["preset"],
          fileName: "DESIGN.md",
          content:
            "# DESIGN.md\n\n## Color & Theme\n- Accent: #0f62fe\n\n## Typography\n- Primary Font: IBM Plex Sans\n",
          createdAt: now,
          updatedAt: now,
        },
      ],
      deletedIds: [],
      migratedLegacyIds: [],
    };
    const initialStorageRaw = JSON.stringify(initialLibrary);
    storageStub.setItem(DESIGN_MD_STORAGE_KEY, initialStorageRaw);

    const tunedState = createStateFromPreset("editorial-serif");
    const writebackCustom = buildDesignMdRouteState(tunedState, false, {
      source: "design-md",
      specId: "rec-custom-1",
      specName: "My Custom Spec",
      isPreset: false,
    });

    const container = dom.window.document.getElementById("root");
    const root = createRoot(container);

    // 1. In-place partial writeback under StrictMode (pure in-memory, zero localStorage writes)
    await act(async () => {
      root.render(
        createElement(
          StrictMode,
          null,
          createElement(
            MemoryRouter,
            {
              initialEntries: [
                { pathname: "/design/design-md", state: writebackCustom },
              ],
            },
            createElement(
              Routes,
              null,
              createElement(Route, {
                path: "/design/design-md",
                element: createElement(DesignMdGenerator),
              }),
            ),
          ),
        ),
      );
      await new Promise((r) => setTimeout(r, 30));
    });

    // localStorage must remain completely untouched
    assert.equal(storageStub.getItem(DESIGN_MD_STORAGE_KEY), initialStorageRaw);
    const selectAfterCustom = container.querySelector(".dm-preset-select");
    assert.ok(selectAfterCustom);
    assert.equal(selectAfterCustom.value, "rec-custom-1");
    // Color token (#FE551B) preserved while typography was patched in-place
    const canvasCustom = container.querySelector(".dm-scoped-canvas");
    assert.ok(canvasCustom);
    assert.equal(
      canvasCustom.style.getPropertyValue("--dm-color-primary").toUpperCase(),
      "#FE551B",
    );
    assert.equal(
      canvasCustom.style.getPropertyValue("--dm-font-size-base"),
      `${tunedState.baseSizePx}px`,
    );

    await act(async () => root.unmount());

    // 2. Read-only preset writeback forks an in-memory copy without mutating built-in preset
    const writebackPreset = buildDesignMdRouteState(tunedState, false, {
      source: "design-md",
      specId: "ibm-carbon-industrial",
      specName: "IBM Carbon Industrial",
      isPreset: true,
    });

    const root2 = createRoot(container);
    await act(async () => {
      root2.render(
        createElement(
          StrictMode,
          null,
          createElement(
            MemoryRouter,
            {
              initialEntries: [
                { pathname: "/design/design-md", state: writebackPreset },
              ],
            },
            createElement(
              Routes,
              null,
              createElement(Route, {
                path: "/design/design-md",
                element: createElement(DesignMdGenerator),
              }),
            ),
          ),
        ),
      );
      await new Promise((r) => setTimeout(r, 30));
    });

    assert.equal(storageStub.getItem(DESIGN_MD_STORAGE_KEY), initialStorageRaw);
    const selectAfterPreset = container.querySelector(".dm-preset-select");
    assert.ok(selectAfterPreset);
    assert.notEqual(selectAfterPreset.value, "ibm-carbon-industrial");
    const selectedOption = selectAfterPreset.selectedOptions[0];
    assert.ok(selectedOption);
    assert.match(selectedOption.textContent, /IBM Carbon Industrial \(Copy\)/);
    // Original IBM Blue 60 preserved while typography baseSize updated
    const canvasPreset = container.querySelector(".dm-scoped-canvas");
    assert.ok(canvasPreset);
    assert.equal(
      canvasPreset.style.getPropertyValue("--dm-color-primary").toUpperCase(),
      "#0F62FE",
    );
    assert.equal(
      canvasPreset.style.getPropertyValue("--dm-font-size-base"),
      `${tunedState.baseSizePx}px`,
    );

    await act(async () => root2.unmount());
  } finally {
    await server.close();
    globalThis.window = origWindow;
    globalThis.document = origDocument;
    globalThis.HTMLElement = origHTMLElement;
    globalThis.Node = origNode;
    globalThis.localStorage = origLocalStorage;
    globalThis.matchMedia = origMatchMedia;
    globalThis.IS_REACT_ACT_ENVIRONMENT = origActEnv;
  }
});
