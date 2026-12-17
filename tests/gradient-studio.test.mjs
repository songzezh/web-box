/**
 * @file Unit tests for Gradient Studio engine, presets, code generation,
 * palette bidirectional bridge, and shared in-memory Color Tray.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  applyPaletteColorsToState,
  aspectToRatioIndex,
  buildBasicGradientCss,
  buildGrainSvgDataUri,
  buildMeshGradientLayers,
  buildTextGradientCss,
  createMeshNodesFromColors,
  createStopsFromColors,
  evaluateHeroContrast,
  extractColorsForPalette,
  getEffectiveStops,
  getWallpaperResolution,
  randomizeMeshPositions,
  ratioIndexToAspect,
  reverseStops,
  stateFromPreset,
} from "../src/utils/gradientStudio/engine.ts";
import { generateGradientCode } from "../src/utils/gradientStudio/codeGenerator.ts";
import {
  buildGradientAiSnapshot,
  generateAiIntegrationPrompt,
  resolveSemanticComponentName,
} from "../src/utils/gradientStudio/aiPromptGenerator.ts";
import { GRADIENT_PRESETS } from "../src/utils/gradientStudio/presets.ts";
import { getWallpaperFileName } from "../src/utils/gradientStudio/gradientImageExporter.ts";
import { hexColorsToFloatArray } from "../src/utils/gradientStudio/webgl/shaderRenderer.ts";
import {
  buildShareableGradientUrl,
  decodeBase64Url,
  encodeBase64Url,
  parseGradientFromQuery,
  serializeGradientToQuery,
} from "../src/utils/gradientStudio/urlState.ts";
import { getVideoFileName } from "../src/utils/gradientStudio/videoRecorder.ts";
import {
  getRecentPaletteSnapshot,
  isFavoritePalette,
  resetColorBridgeStore,
  setRecentPaletteSnapshot,
  toggleFavoritePalette,
} from "../src/features/color-palette/colorBridge.ts";

test("curated presets provide at least 8 valid presets and convert cleanly to state", () => {
  assert.ok(GRADIENT_PRESETS.length >= 8);
  for (const preset of GRADIENT_PRESETS) {
    const state = stateFromPreset(preset);
    assert.ok(state.stops.length >= 2);
    assert.ok(state.meshNodes.length >= 3);
    assert.ok(state.grain.opacity >= 0 && state.grain.opacity <= 0.45);
    assert.ok(state.grain.scale >= 0.5 && state.grain.scale <= 2.0);
  }
});

test("basic gradient CSS generation handles linear, radial, conic, and stop reversal", () => {
  const stops = createStopsFromColors(["#0F62FE", "#6929C4", "#1192E8"]);
  assert.equal(stops.length, 3);
  assert.equal(stops[0].position, 0);
  assert.equal(stops[1].position, 50);
  assert.equal(stops[2].position, 100);

  assert.equal(
    buildBasicGradientCss("linear", 135, stops),
    "linear-gradient(135deg, #0F62FE 0%, #6929C4 50%, #1192E8 100%)",
  );
  assert.equal(
    buildBasicGradientCss("radial", 90, stops),
    "radial-gradient(circle at center, #0F62FE 0%, #6929C4 50%, #1192E8 100%)",
  );
  assert.equal(
    buildBasicGradientCss("conic", 45, stops),
    "conic-gradient(from 45deg at 50% 50%, #0F62FE 0%, #6929C4 50%, #1192E8 100%)",
  );

  const rev = reverseStops(stops);
  assert.equal(rev[0].color, "#1192E8");
  assert.equal(rev[2].color, "#0F62FE");
});

test("mesh gradient layers, position shuffling, and SVG grain URI stay valid", () => {
  const { meshBaseColor, meshNodes } = createMeshNodesFromColors([
    "#0F172A",
    "#3B82F6",
    "#A855F7",
    "#06B6D4",
  ]);
  assert.equal(meshBaseColor, "#0F172A");
  assert.equal(meshNodes.length, 3);

  const layers = buildMeshGradientLayers(meshNodes);
  assert.equal(layers.length, 3);
  assert.ok(layers[0].startsWith("radial-gradient(at "));
  assert.ok(layers[0].includes("#3B82F6 0px, transparent "));

  const shuffled = randomizeMeshPositions(meshNodes, () => 0.5);
  assert.equal(shuffled[0].x, 50);
  assert.equal(shuffled[0].y, 50);

  const uri = buildGrainSvgDataUri(1.0);
  assert.ok(uri.startsWith("data:image/svg+xml,"));
  assert.ok(uri.includes("feTurbulence"));
});

test("code generator produces valid CSS, Tailwind, and React output across all modes", () => {
  const meshState = stateFromPreset(GRADIENT_PRESETS[0]);
  const meshCss = generateGradientCode(meshState, "css");
  assert.ok(meshCss.includes(".gradient-bg {"));
  assert.ok(meshCss.includes(".gradient-bg::after {"));
  assert.ok(meshCss.includes("radial-gradient("));

  const meshTailwind = generateGradientCode(meshState, "tailwind");
  assert.ok(meshTailwind.includes("mix-blend-overlay"));
  assert.ok(meshTailwind.includes("background-image:"));

  const meshReact = generateGradientCode(meshState, "react");
  assert.ok(meshReact.includes("export function GradientSurface("));
  assert.ok(meshReact.includes("mixBlendMode"));

  const textState = { ...meshState, mode: "text" };
  assert.ok(
    buildTextGradientCss(135, textState.stops).startsWith("linear-gradient("),
  );
  const textCss = generateGradientCode(textState, "css");
  assert.ok(textCss.includes("background-clip: text;"));
  const textTw = generateGradientCode(textState, "tailwind");
  assert.ok(textTw.includes("bg-clip-text text-transparent"));
  const textReact = generateGradientCode(textState, "react");
  assert.ok(textReact.includes("export function GradientText("));
});

test("hero WCAG contrast, palette extraction, wallpaper resolution, and in-memory colorBridge work accurately", () => {
  const darkMesh = stateFromPreset(GRADIENT_PRESETS[0]);
  const contrast = evaluateHeroContrast(darkMesh, "light");
  assert.ok(contrast.result.ratio > 3);

  const applied = applyPaletteColorsToState(darkMesh, [
    "#111827",
    "#3B82F6",
    "#10B981",
    "#3B82F6",
  ]);
  const extracted = extractColorsForPalette(applied);
  assert.equal(new Set(extracted).size, extracted.length);
  assert.ok(extracted.length >= 2 && extracted.length <= 8);

  const res4k = getWallpaperResolution("4k");
  assert.equal(res4k.width, 3840);
  assert.equal(res4k.height, 2160);
  assert.equal(getWallpaperFileName("mesh", "4k"), "gradient-mesh-4k.png");
  assert.equal(
    getWallpaperFileName("basic", "16:9"),
    "gradient-basic-16x9.png",
  );

  resetColorBridgeStore();
  assert.equal(getRecentPaletteSnapshot(), null);
  setRecentPaletteSnapshot(["#ff0000", "#00ff00"], "Test Board");
  assert.deepEqual(getRecentPaletteSnapshot()?.colors, ["#FF0000", "#00FF00"]);
  const mockPalette = {
    id: "test-classic",
    name: { zh: "测试", en: "Test" },
    category: "modern-ui",
    tags: ["test"],
    description: { zh: "描述", en: "Desc" },
    colors: [{ hex: "#112233" }, { hex: "#445566" }, { hex: "#778899" }],
  };
  assert.equal(toggleFavoritePalette(mockPalette), true);
  assert.equal(isFavoritePalette("test-classic"), true);
  assert.equal(toggleFavoritePalette(mockPalette), false);
  assert.equal(isFavoritePalette("test-classic"), false);
  resetColorBridgeStore();
});

test("Phase 2 Aurora & Liquid presets, WebGL color float packing, GLSL/React Shader & CSS keyframes codegen work", () => {
  const auroraPresets = GRADIENT_PRESETS.filter((p) => p.mode === "aurora");
  const liquidPresets = GRADIENT_PRESETS.filter((p) => p.mode === "liquid");
  assert.ok(auroraPresets.length >= 3);
  assert.ok(liquidPresets.length >= 3);

  const { data, count } = hexColorsToFloatArray(["#FF0000", "#00FF00", "#0000FF"]);
  assert.equal(count, 3);
  assert.equal(data.length, 18);
  assert.equal(data[0], 1);
  assert.equal(data[4], 1);
  assert.equal(data[8], 1);

  const auroraState = stateFromPreset(auroraPresets[0]);
  const auroraGlsl = generateGradientCode(auroraState, "glsl");
  assert.ok(auroraGlsl.includes("Aurora Fragment Shader"));
  assert.ok(auroraGlsl.includes("uniform float u_time;"));

  const auroraReact = generateGradientCode(auroraState, "react");
  assert.ok(auroraReact.includes("export function AuroraGradient("));
  assert.ok(auroraReact.includes("gl.deleteProgram"));

  const liquidState = stateFromPreset(liquidPresets[0]);
  const liquidGlsl = generateGradientCode(liquidState, "glsl");
  assert.ok(liquidGlsl.includes("Liquid Domain-Warping Fragment Shader"));
  const liquidReact = generateGradientCode(liquidState, "react");
  assert.ok(liquidReact.includes("export function LiquidGradient("));

  // Basic animated CSS includes @keyframes
  const basicPreset = GRADIENT_PRESETS.find((p) => p.mode === "basic");
  assert.ok(basicPreset);
  const animatedBasic = {
    ...stateFromPreset(basicPreset),
    animation: { enabled: true, speed: 1.5, complexity: 2.0, scale: 1.0, seed: 10 },
  };
  const animatedCss = generateGradientCode(animatedBasic, "css");
  assert.ok(animatedCss.includes("@keyframes gradient-flow"));
  assert.ok(animatedCss.includes("background-size: 200% 200%;"));

  assert.equal(getWallpaperFileName("aurora", "4k"), "gradient-aurora-4k.png");
  assert.equal(getWallpaperFileName("liquid", "9:16"), "gradient-liquid-9x16.png");
});

test("Phase 3 URL state round-trip, malformed fallback, HTML export, Copy for AI, Overlay contrast & zoom work", () => {
  const auroraPreset = GRADIENT_PRESETS.find((p) => p.mode === "aurora");
  assert.ok(auroraPreset);
  const state = {
    ...stateFromPreset(auroraPreset),
    animation: {
      enabled: true,
      speed: 1.7,
      complexity: 3.5,
      scale: 1.4,
      seed: 321,
      zoom: 185,
    },
  };
  const overlay = {
    theme: "light",
    title: "Luminous UI",
    subtitle: "Subtle depth",
    overlayOpacity: 40,
  };

  const query = serializeGradientToQuery({
    state,
    slug: "halo",
    language: "zh",
    ratio: 3,
    time: 89.7945,
    scene: "glass",
    overlay,
  });
  assert.ok(query.includes("edit="));
  assert.ok(query.includes("sc=glass"));
  assert.ok(query.includes("ov=40"));

  // UTF-8 Base64URL safety
  const utf8RoundTrip = decodeBase64Url(encodeBase64Url('{"name":"渐变实验室"}'));
  assert.equal(utf8RoundTrip, '{"name":"渐变实验室"}');

  const url = buildShareableGradientUrl(
    {
      state,
      slug: "halo",
      language: "zh",
      ratio: 3,
      time: 89.7945,
      scene: "glass",
      overlay,
    },
    "https://example.test/",
  );
  assert.ok(url.startsWith("https://example.test/#/design/gradient-studio?edit="));

  const parsed = parseGradientFromQuery(query, stateFromPreset(GRADIENT_PRESETS[0]));
  assert.ok(parsed);
  assert.equal(parsed.state.mode, "aurora");
  assert.equal(parsed.slug, "halo");
  assert.equal(parsed.ratio, 3);
  assert.equal(parsed.aspectRatio, "9:16");
  assert.equal(parsed.initialTime, 89.7945);
  assert.equal(parsed.state.animation.zoom, 185);
  assert.equal(parsed.state.animation.seed, 321);
  assert.equal(parsed.scene, "glass");
  assert.equal(parsed.overlayPatch?.overlayOpacity, 40);

  // Droplet refractive scene URL round-trip
  const dropletQuery = serializeGradientToQuery({
    state,
    scene: "droplet",
    overlay,
  });
  const parsedDroplet = parseGradientFromQuery(
    dropletQuery,
    stateFromPreset(GRADIENT_PRESETS[0]),
  );
  assert.ok(parsedDroplet);
  assert.equal(parsedDroplet.scene, "droplet");

  // Malformed Base64URL and legacy malformed query safely fall back without throwing
  assert.equal(parseGradientFromQuery("?edit=!!!not-valid-base64!!!", state), null);
  const malformed = parseGradientFromQuery(
    "?m=invalid&c=ZZZZZZ&an=bad,NaN,999,-5,abc,9999&ov=999",
    stateFromPreset(GRADIENT_PRESETS[0]),
  );
  assert.ok(malformed);
  assert.equal(malformed.state.animation.zoom, 300);
  assert.equal(malformed.overlayPatch?.overlayOpacity, 75);
  assert.equal(parseGradientFromQuery("?unrelated=1", state), null);

  // Overlay scrim increases light-text contrast on light gradients
  const lightPreset = GRADIENT_PRESETS.find((p) => p.id === "alpine-minimal-mist");
  assert.ok(lightPreset);
  const lightState = stateFromPreset(lightPreset);
  const noOverlay = evaluateHeroContrast(lightState, "light", 0);
  const withOverlay = evaluateHeroContrast(lightState, "light", 60);
  assert.ok(withOverlay.result.ratio > noOverlay.result.ratio);

  // HTML standalone export & Copy for AI & GLSL ZOOM constant
  const glsl = generateGradientCode(state, "glsl");
  assert.ok(glsl.includes("const float ZOOM = 1.85;"));
  const html = generateGradientCode(state, "html");
  assert.ok(html.includes("<!DOCTYPE html>"));
  assert.ok(html.includes('gl.getUniformLocation(prog, "u_zoom")'));
  assert.equal(getVideoFileName("liquid", 10), "gradient-liquid-10s.webm");
});

test("Copy for AI 5-section engineering prompt covers all 5 modes in en and zh with valid JSON snapshot", () => {
  const base = stateFromPreset(GRADIENT_PRESETS[0]);
  const modes = [
    { mode: "basic", expectedName: "LinearGradientBackground" },
    { mode: "mesh", expectedName: "MeshGradientBackground" },
    { mode: "aurora", expectedName: "AuroraGradientBackground" },
    { mode: "liquid", expectedName: "LiquidGradientBackground" },
    { mode: "text", expectedName: "GradientText" },
  ];

  for (const { mode, expectedName } of modes) {
    const modeState = {
      ...base,
      mode,
      basicType: "linear",
      animation: { ...base.animation, zoom: 165, speed: 1.4, seed: 77 },
    };
    assert.equal(resolveSemanticComponentName(modeState), expectedName);
    const snap = buildGradientAiSnapshot(modeState, {
      aspectRatio: "4:5",
      time: 103.3192,
    });
    assert.equal(snap.ratio, 2);
    assert.equal(snap.time, 103.3192);
    assert.equal(snap.params.zoom, 165);

    for (const lang of ["en", "zh"]) {
      const prompt = generateAiIntegrationPrompt(modeState, {
        lang,
        aspectRatio: "4:5",
        time: 103.3192,
      });
      assert.ok(prompt.includes("Keep the existing layout, copy and links."));
      assert.ok(prompt.includes(`${expectedName}.tsx`));
      assert.ok(prompt.includes(`export default ${expectedName};`));
      assert.ok(prompt.includes(`import ${expectedName} from "./${expectedName}";`));
      assert.ok(prompt.includes('flag: "wx"'));

      // Verify embedded JSON snapshot is valid single-line JSON with exact ratio & time
      const jsonMatch = prompt.match(/```json\n([^\n]+)\n```/);
      assert.ok(jsonMatch, `Expected single-line JSON snapshot for ${mode}/${lang}`);
      const parsed = JSON.parse(jsonMatch[1]);
      assert.equal(parsed.ratio, 2);
      assert.equal(parsed.time, 103.3192);

      if (mode === "aurora" || mode === "liquid") {
        assert.ok(prompt.includes("initialTime = 103.3192"));
      }
      if (mode === "text") {
        assert.ok(prompt.includes(`<${expectedName}>`));
      } else {
        assert.ok(prompt.includes('pointerEvents: "none"'));
      }
    }
  }

  // Halo preset, ratio mapping, and mix color blending
  const halo = GRADIENT_PRESETS.find((p) => p.id === "halo");
  assert.ok(halo);
  assert.deepEqual(
    halo.stops.map((s) => s.color),
    ["#211642", "#BB68EE", "#FFDFB9"],
  );
  const haloState = stateFromPreset(halo);
  assert.equal(resolveSemanticComponentName(haloState, "halo"), "HaloGradientBackground");
  const customMixed = {
    ...haloState,
    stops: haloState.stops.map((s) => ({ ...s, color: "#FFFFFF" })),
    mix: 50,
  };
  const blended = getEffectiveStops(customMixed);
  assert.notEqual(blended[0].color, "#211642");
  assert.notEqual(blended[0].color, "#FFFFFF");
  assert.equal(aspectToRatioIndex("16:9"), 0);
  assert.equal(aspectToRatioIndex("1:1"), 1);
  assert.equal(aspectToRatioIndex("4:5"), 2);
  assert.equal(aspectToRatioIndex("9:16"), 3);
  assert.equal(ratioIndexToAspect(2), "4:5");

  // Pass scene URL round-trip
  const passQuery = serializeGradientToQuery({
    state: haloState,
    slug: "halo",
    language: "zh",
    ratio: 0,
    time: 12.3456,
    scene: "pass",
    overlay: { theme: "light", overlayOpacity: 20 },
  });
  const passParsed = parseGradientFromQuery(passQuery, haloState);
  assert.equal(passParsed?.scene, "pass");
  assert.equal(passParsed?.overlayPatch?.overlayOpacity, 20);

  // Stage A regressions: mix round-trip does not double-blend, speed preserves 3.0x, oversized query rejected
  const mixedWithHighSpeed = {
    ...customMixed,
    animation: { ...customMixed.animation, speed: 3.0 },
  };
  const mixedQuery = serializeGradientToQuery({
    state: mixedWithHighSpeed,
    slug: "halo",
    language: "en",
    ratio: 0,
    time: 1.5,
  });
  const mixedRestored = parseGradientFromQuery(mixedQuery, haloState);
  assert.ok(mixedRestored);
  assert.equal(mixedRestored.state.stops[0].color, "#FFFFFF");
  assert.equal(mixedRestored.state.mix, 50);
  assert.equal(mixedRestored.state.animation.speed, 3.0);
  assert.equal(decodeBase64Url("A".repeat(9000)), null);

  // extractColorsForPalette consumes effective mixed stops
  const extractedMixed = extractColorsForPalette(customMixed);
  assert.equal(extractedMixed[0], blended[0].color);

  // Tailwind & HTML code export escape user text safely, and React shader uses stable DEFAULT_COLORS
  const xssTextState = {
    ...haloState,
    mode: "text",
    textConfig: { ...haloState.textConfig, text: "A & B <script>alert(1)</script>" },
  };
  const twEscaped = generateGradientCode(xssTextState, "tailwind");
  assert.ok(twEscaped.includes("&lt;script&gt;"));
  assert.ok(!twEscaped.includes("<script>"));
  const htmlEscaped = generateGradientCode(xssTextState, "html");
  assert.ok(htmlEscaped.includes("&lt;script&gt;"));
  assert.ok(!htmlEscaped.includes("<script>alert(1)</script>"));
  const reactAurora = generateGradientCode(haloState, "react");
  assert.ok(reactAurora.includes("const DEFAULT_COLORS: string[] ="));
  assert.ok(reactAurora.includes("colors = DEFAULT_COLORS"));
});
