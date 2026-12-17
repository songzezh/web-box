/**
 * @file Pure gradient synthesis & math utilities for Gradient Studio:
 * Basic (Linear / Radial / Conic), Mesh Gradient, Grainy SVG Data URI,
 * Gradient Text, WCAG average background color estimation, and palette color extraction.
 *
 * 渐变实验室纯函数核心引擎：支持基础渐变、弥散网格渐变、内联 SVG 噪点 Data URI、渐变文字、平均亮度 WCAG 评估及色组提取（零 DOM 依赖，便于纯 Node 单测）。
 */
import {
  clamp,
  DEFAULT_BASE_COLOR,
  evaluateWcag,
  hexToRgb,
  normalizeHex,
  rgbToHex,
} from "../../features/color-palette/colorMath.ts";
import type { ContrastResult } from "../../features/color-palette/types.ts";
import type {
  AnimationConfig,
  BasicGradientType,
  GrainConfig,
  GradientMode,
  GradientPreset,
  GradientRatioIndex,
  GradientStop,
  GradientStudioState,
  GradientTextConfig,
  MeshNode,
  WallpaperAspect,
  WallpaperResolution,
} from "../../types/gradientStudio.ts";

export const MIN_GRADIENT_STOPS = 2;
export const MAX_GRADIENT_STOPS = 8;
export const MAX_SHADER_COLORS = 6;
export const MIN_MESH_NODES = 3;
export const MAX_MESH_NODES = 6;

export const DEFAULT_ANIMATION_CONFIG: AnimationConfig = {
  enabled: true,
  speed: 1.0,
  complexity: 2.6,
  scale: 1.2,
  seed: 42,
  zoom: 100,
};

export function isShaderMode(mode: GradientMode): mode is "aurora" | "liquid" {
  return mode === "aurora" || mode === "liquid";
}

export function prefersReducedMotion(): boolean {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return false;
  }
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

export function normalizeAnimationConfig(
  anim: Partial<AnimationConfig> | undefined,
  fallback: AnimationConfig = DEFAULT_ANIMATION_CONFIG,
): AnimationConfig {
  return {
    enabled: anim?.enabled ?? fallback.enabled,
    speed: Math.round(clamp(anim?.speed ?? fallback.speed, 0.1, 3.0) * 10) / 10,
    complexity:
      Math.round(
        clamp(anim?.complexity ?? fallback.complexity, 1.0, 5.0) * 10,
      ) / 10,
    scale: Math.round(clamp(anim?.scale ?? fallback.scale, 0.5, 2.5) * 10) / 10,
    seed: Math.round(clamp(anim?.seed ?? fallback.seed, 0, 999)),
    zoom: Math.round(clamp(anim?.zoom ?? fallback.zoom, 100, 300)),
  };
}

/**
 * Extract 2..6 canonical HEX colors for WebGL shader uniforms.
 */
export function getShaderColors(state: GradientStudioState): string[] {
  const ordered = getEffectiveStops(state)
    .map((s) => normalizeHex(s.color))
    .filter((c): c is string => Boolean(c))
    .slice(0, MAX_SHADER_COLORS);
  if (ordered.length >= 2) return ordered;
  return [ordered[0] ?? "#0F172A", "#4F46E5"];
}

export const WALLPAPER_RESOLUTIONS: readonly WallpaperResolution[] = [
  { aspect: "16:9", width: 1920, height: 1080, label: "16:9 (FHD)" },
  { aspect: "1:1", width: 1440, height: 1440, label: "1:1 (Square)" },
  { aspect: "4:5", width: 1080, height: 1350, label: "4:5 (Social)" },
  { aspect: "9:16", width: 1080, height: 1920, label: "9:16 (Mobile)" },
  { aspect: "3:4", width: 1440, height: 1920, label: "3:4 (Poster)" },
  { aspect: "4k", width: 3840, height: 2160, label: "4K (UHD)" },
] as const;

export function aspectToRatioIndex(aspect: WallpaperAspect): GradientRatioIndex {
  switch (aspect) {
    case "1:1":
      return 1;
    case "4:5":
    case "3:4":
      return 2;
    case "9:16":
      return 3;
    case "16:9":
    case "4k":
    default:
      return 0;
  }
}

export function ratioIndexToAspect(ratio: GradientRatioIndex): WallpaperAspect {
  switch (ratio) {
    case 1:
      return "1:1";
    case 2:
      return "4:5";
    case 3:
      return "9:16";
    case 0:
    default:
      return "16:9";
  }
}

export function roundTime4(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds < 0) return 0;
  return Math.round(seconds * 10000) / 10000;
}

export function blendHexColors(baseHex: string, targetHex: string, t: number): string {
  const f = clamp(t, 0, 1);
  if (f <= 0.001) return normalizeHex(baseHex) ?? DEFAULT_BASE_COLOR;
  if (f >= 0.999) return normalizeHex(targetHex) ?? DEFAULT_BASE_COLOR;
  const a = hexToRgb(baseHex);
  const b = hexToRgb(targetHex);
  return rgbToHex({
    r: a.r + (b.r - a.r) * f,
    g: a.g + (b.g - a.g) * f,
    b: a.b + (b.b - a.b) * f,
  });
}

export function getEffectiveStops(state: GradientStudioState): GradientStop[] {
  const ordered = sortStops(state.stops);
  const baseList = state.presetBaseColors;
  if (!baseList || baseList.length === 0) return ordered;
  const t = clamp(state.mix ?? 100, 0, 100) / 100;
  return ordered.map((stop, idx) => {
    const baseHex = baseList[idx % baseList.length] ?? stop.color;
    return {
      ...stop,
      color: blendHexColors(baseHex, stop.color, t),
    };
  });
}

export const QUICK_ANGLES: readonly number[] = [
  0, 45, 90, 135, 180, 225, 270, 315,
] as const;

export const DEFAULT_TEXT_CONFIG: GradientTextConfig = {
  text: "Design with Light & Color",
  fontSize: 56,
  fontWeight: 600,
  angle: 135,
  canvasBg: "dark",
};

const MESH_ANCHOR_LAYOUTS: readonly { x: number; y: number; spread: number }[] =
  [
    { x: 18, y: 22, spread: 58 },
    { x: 82, y: 20, spread: 56 },
    { x: 78, y: 80, spread: 60 },
    { x: 22, y: 78, spread: 58 },
    { x: 50, y: 48, spread: 52 },
    { x: 48, y: 18, spread: 50 },
  ];

export function getWallpaperResolution(
  aspect: WallpaperAspect,
): WallpaperResolution {
  return (
    WALLPAPER_RESOLUTIONS.find((r) => r.aspect === aspect) ??
    WALLPAPER_RESOLUTIONS[0]
  );
}

export function createGradientId(prefix: string, index: number): string {
  return `${prefix}-${index + 1}-${Math.random().toString(36).slice(2, 7)}`;
}

export function sortStops(stops: readonly GradientStop[]): GradientStop[] {
  return [...stops].sort((a, b) => a.position - b.position);
}

export function reverseStops(stops: readonly GradientStop[]): GradientStop[] {
  const reversed = [...stops].reverse();
  const count = reversed.length;
  return reversed.map((stop, idx) => ({
    ...stop,
    position: count <= 1 ? 0 : Math.round((idx / (count - 1)) * 100),
  }));
}

export function createStopsFromColors(
  colors: readonly string[],
): GradientStop[] {
  const valid = colors
    .map((c) => normalizeHex(c))
    .filter((c): c is string => Boolean(c))
    .slice(0, MAX_GRADIENT_STOPS);

  const safe =
    valid.length >= MIN_GRADIENT_STOPS
      ? valid
      : [valid[0] ?? DEFAULT_BASE_COLOR, "#8B5CF6"];

  return safe.map((color, idx) => ({
    id: createGradientId("stop", idx),
    color,
    position: Math.round((idx / (safe.length - 1)) * 100),
  }));
}

export function createMeshNodesFromColors(colors: readonly string[]): {
  meshBaseColor: string;
  meshNodes: MeshNode[];
} {
  const valid = colors
    .map((c) => normalizeHex(c))
    .filter((c): c is string => Boolean(c));

  const safe =
    valid.length >= 2 ? valid : [valid[0] ?? "#0F172A", "#3B82F6", "#A855F7"];

  // Pick the darkest or first color as base, and distribute 3..6 nodes
  const meshBaseColor = safe[0];
  const nodeColors =
    safe.length >= 4 ? safe.slice(1, MAX_MESH_NODES + 1) : safe;
  const targetCount = clamp(
    Math.max(MIN_MESH_NODES, nodeColors.length),
    MIN_MESH_NODES,
    MAX_MESH_NODES,
  );

  const meshNodes: MeshNode[] = Array.from(
    { length: targetCount },
    (_, idx) => {
      const anchor = MESH_ANCHOR_LAYOUTS[idx % MESH_ANCHOR_LAYOUTS.length];
      return {
        id: createGradientId("mesh", idx),
        color: nodeColors[idx % nodeColors.length],
        x: anchor.x,
        y: anchor.y,
        spread: anchor.spread,
      };
    },
  );

  return { meshBaseColor, meshNodes };
}

export function randomizeMeshPositions(
  nodes: readonly MeshNode[],
  random: () => number = Math.random,
): MeshNode[] {
  return nodes.map((node) => ({
    ...node,
    x: Math.round(8 + random() * 84),
    y: Math.round(8 + random() * 84),
    spread: Math.round(42 + random() * 34),
  }));
}

/**
 * Build standard CSS gradient string for Linear, Radial, or Conic basic modes.
 */
export function buildBasicGradientCss(
  type: BasicGradientType,
  angle: number,
  stops: readonly GradientStop[],
): string {
  const ordered = sortStops(stops);
  const safeAngle = Math.round(clamp(angle, 0, 360));
  const stopTokens = ordered
    .map(
      (s) =>
        `${normalizeHex(s.color) ?? DEFAULT_BASE_COLOR} ${Math.round(clamp(s.position, 0, 100))}%`,
    )
    .join(", ");

  if (ordered.length === 0) return DEFAULT_BASE_COLOR;
  if (ordered.length === 1) return ordered[0].color;

  switch (type) {
    case "radial":
      return `radial-gradient(circle at center, ${stopTokens})`;
    case "conic":
      return `conic-gradient(from ${safeAngle}deg at 50% 50%, ${stopTokens})`;
    case "linear":
    default:
      return `linear-gradient(${safeAngle}deg, ${stopTokens})`;
  }
}

/**
 * Build layered CSS radial-gradient expressions for Mesh Gradient mode.
 */
export function buildMeshGradientLayers(nodes: readonly MeshNode[]): string[] {
  return nodes.map((node) => {
    const hex = normalizeHex(node.color) ?? DEFAULT_BASE_COLOR;
    const x = Math.round(clamp(node.x, 0, 100));
    const y = Math.round(clamp(node.y, 0, 100));
    const spread = Math.round(clamp(node.spread, 25, 85));
    return `radial-gradient(at ${x}% ${y}%, ${hex} 0px, transparent ${spread}%)`;
  });
}

export function buildMeshGradientCssValue(nodes: readonly MeshNode[]): string {
  const layers = buildMeshGradientLayers(nodes);
  return layers.length > 0 ? layers.join(", ") : "none";
}

/**
 * Build inline lightweight SVG Data URI for Grainy / Noise overlay (`feTurbulence`).
 */
export function buildGrainSvgDataUri(scale: number = 1): string {
  const safeScale = clamp(scale, 0.5, 2.0);
  const baseFreq = (0.72 / safeScale).toFixed(2);
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220' viewBox='0 0 220 220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='${baseFreq}' numOctaves='3' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/**
 * Build CSS linear-gradient string for Gradient Text mode.
 */
export function buildTextGradientCss(
  angle: number,
  stops: readonly GradientStop[],
): string {
  return buildBasicGradientCss("linear", angle, stops);
}

/**
 * Compute CSS background properties for rendering the active gradient surface.
 */
export function getActiveGradientBackground(state: GradientStudioState): {
  backgroundColor: string;
  backgroundImage: string;
} {
  if (state.mode === "mesh") {
    return {
      backgroundColor: normalizeHex(state.meshBaseColor) ?? "#0F172A",
      backgroundImage: buildMeshGradientCssValue(state.meshNodes),
    };
  }
  if (isShaderMode(state.mode)) {
    const effectiveStops = getEffectiveStops(state);
    const shaderColors = getShaderColors(state);
    return {
      backgroundColor: shaderColors[0] ?? "#0B1026",
      backgroundImage: buildBasicGradientCss(
        "linear",
        state.angle,
        effectiveStops,
      ),
    };
  }
  const effectiveStops = getEffectiveStops(state);
  const primary = effectiveStops[0]?.color ?? DEFAULT_BASE_COLOR;
  return {
    backgroundColor: normalizeHex(primary) ?? DEFAULT_BASE_COLOR,
    backgroundImage:
      state.mode === "text"
        ? buildTextGradientCss(state.textConfig.angle, effectiveStops)
        : buildBasicGradientCss(state.basicType, state.angle, effectiveStops),
  };
}

/**
 * Estimate average RGB color of the current gradient for WCAG contrast reference in Hero preview.
 */
export function estimateAverageGradientHex(state: GradientStudioState): string {
  const hexes =
    state.mode === "mesh"
      ? [state.meshBaseColor, ...state.meshNodes.map((n) => n.color)]
      : getEffectiveStops(state).map((s) => s.color);

  const valid = hexes
    .map((h) => normalizeHex(h))
    .filter((h): h is string => Boolean(h));

  if (valid.length === 0) return DEFAULT_BASE_COLOR;

  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  for (const hex of valid) {
    const { r, g, b } = hexToRgb(hex);
    rSum += r;
    gSum += g;
    bSum += b;
  }

  return rgbToHex({
    r: rSum / valid.length,
    g: gSum / valid.length,
    b: bSum / valid.length,
  });
}

/**
 * Evaluate WCAG 2.1 contrast for Scene UI text against estimated average gradient surface,
 * optionally alpha-composited with the active Overlay scrim (0..75%).
 */
export function evaluateHeroContrast(
  state: GradientStudioState,
  textTheme: "light" | "dark",
  overlayOpacityPct: number = 0,
): { avgBgHex: string; textHex: string; result: ContrastResult } {
  const baseAvgHex = estimateAverageGradientHex(state);
  const alpha = clamp(overlayOpacityPct, 0, 75) / 100;
  let avgBgHex = baseAvgHex;
  if (alpha > 0.001) {
    const baseRgb = hexToRgb(baseAvgHex);
    const scrimVal = textTheme === "light" ? 0 : 255;
    avgBgHex = rgbToHex({
      r: baseRgb.r * (1 - alpha) + scrimVal * alpha,
      g: baseRgb.g * (1 - alpha) + scrimVal * alpha,
      b: baseRgb.b * (1 - alpha) + scrimVal * alpha,
    });
  }
  const textHex = textTheme === "light" ? "#FFFFFF" : "#161616";
  return {
    avgBgHex,
    textHex,
    result: evaluateWcag(textHex, avgBgHex),
  };
}

/**
 * Extract deduplicated HEX colors (2..8) from current gradient state to send back to Color Palette.
 */
export function extractColorsForPalette(state: GradientStudioState): string[] {
  const raw =
    state.mode === "mesh"
      ? [state.meshBaseColor, ...state.meshNodes.map((n) => n.color)]
      : sortStops(getEffectiveStops(state)).map((s) => s.color);

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const hex of raw) {
    const norm = normalizeHex(hex);
    if (norm && !seen.has(norm)) {
      seen.add(norm);
      unique.push(norm);
    }
    if (unique.length >= MAX_GRADIENT_STOPS) break;
  }

  if (unique.length === 1) {
    unique.push(unique[0] === "#FFFFFF" ? "#161616" : "#FFFFFF");
  }
  return unique;
}

/**
 * Convert a GradientPreset into a live GradientStudioState.
 */
export function stateFromPreset(
  preset: GradientPreset,
  preserveText?: GradientTextConfig,
  reducedMotion: boolean = false,
  presetIndex: number = 0,
): GradientStudioState {
  const defaultAnimEnabled = isShaderMode(preset.mode) ? !reducedMotion : false;
  const normalizedStops = preset.stops.map((s, idx) => ({
    id: createGradientId("stop", idx),
    color: normalizeHex(s.color) ?? DEFAULT_BASE_COLOR,
    position: clamp(s.position, 0, 100),
  }));
  return {
    mode: preset.mode,
    basicType: preset.basicType,
    angle: preset.angle,
    stops: normalizedStops,
    presetBaseColors: normalizedStops.map((s) => s.color),
    mix: 0,
    presetIndex,
    meshBaseColor: normalizeHex(preset.meshBaseColor) ?? "#0F172A",
    meshNodes: preset.meshNodes.map((n, idx) => ({
      id: createGradientId("mesh", idx),
      color: normalizeHex(n.color) ?? DEFAULT_BASE_COLOR,
      x: clamp(n.x, 0, 100),
      y: clamp(n.y, 0, 100),
      spread: clamp(n.spread, 25, 85),
    })),
    grain: {
      enabled: preset.grain.enabled,
      opacity: clamp(preset.grain.opacity, 0, 0.45),
      scale: clamp(preset.grain.scale, 0.5, 2.0),
    },
    animation: normalizeAnimationConfig(preset.animation, {
      ...DEFAULT_ANIMATION_CONFIG,
      enabled: defaultAnimEnabled,
    }),
    textConfig: preserveText
      ? { ...preserveText, angle: preset.angle }
      : { ...DEFAULT_TEXT_CONFIG, angle: preset.angle },
  };
}

export function applyPaletteColorsToState(
  prev: GradientStudioState,
  colors: readonly string[],
  targetMode?: GradientMode,
): GradientStudioState {
  const stops = createStopsFromColors(colors);
  const { meshBaseColor, meshNodes } = createMeshNodesFromColors(colors);
  return {
    ...prev,
    mode: targetMode ?? prev.mode,
    stops,
    mix: 100,
    meshBaseColor,
    meshNodes,
  };
}

export function normalizeGrainConfig(grain: GrainConfig): GrainConfig {
  return {
    enabled: Boolean(grain.enabled),
    opacity: Math.round(clamp(grain.opacity, 0, 0.45) * 100) / 100,
    scale: Math.round(clamp(grain.scale, 0.5, 2.0) * 10) / 10,
  };
}
