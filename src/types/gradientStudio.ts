/**
 * @file Structured state types for Gradient Studio (Phase 1 + Phase 2 + Phase 3):
 * supports Basic, Mesh, WebGL Aurora, WebGL Liquid, and Gradient Text modes,
 * extended real-world scenes (Glass / App / Poster) with Overlay tuning,
 * Zoom uniform, and CSS / Tailwind / React / GLSL / HTML code export.
 *
 * 渐变实验室结构化状态类型定义（一/二/三期）：支持五种渐变模式、扩展实景预览与遮罩微调、WebGL Zoom 缩放与五格式工程化导出。
 */

/** Active gradient synthesis mode. */
export type GradientMode = "basic" | "mesh" | "aurora" | "liquid" | "text";

/** Supported CSS basic gradient primitives. */
export type BasicGradientType = "linear" | "radial" | "conic";

/** Preview canvas scene inside the right workbench column. */
export type PreviewScene =
  | "clean"
  | "hero"
  | "wallpaper"
  | "glass"
  | "droplet"
  | "pass"
  | "app"
  | "poster";

/** Standard ratio index: 0 (16:9), 1 (1:1), 2 (4:5), 3 (9:16). */
export type GradientRatioIndex = 0 | 1 | 2 | 3;

/** Supported high-resolution PNG wallpaper export ratios. */
export type WallpaperAspect = "16:9" | "4k" | "1:1" | "4:5" | "3:4" | "9:16";

/** Supported code export formats (Phase 3 adds standalone 'html'). */
export type GradientExportFormat = "css" | "tailwind" | "react" | "glsl" | "html";
export type ExportCodeFormat = GradientExportFormat;

/** Supported WebM video recording durations in seconds. */
export type VideoDurationSeconds = 5 | 10;

export interface GradientStop {
  id: string;
  color: string; // Canonical #RRGGBB
  position: number; // 0 ~ 100 (%)
}

export interface MeshNode {
  id: string;
  color: string; // Canonical #RRGGBB
  x: number; // 0 ~ 100 (%) horizontal canvas coordinate
  y: number; // 0 ~ 100 (%) vertical canvas coordinate
  spread: number; // 25 ~ 85 (%) diffusion radius
}

export interface GrainConfig {
  enabled: boolean;
  opacity: number; // 0 ~ 0.45 grain strength
  scale: number; // 0.5 ~ 2.0 grain fineness
}

export interface AnimationConfig {
  enabled: boolean; // Whether dynamic motion is playing
  speed: number; // 0.1 ~ 3.0 flow speed multiplier
  complexity: number; // 1.0 ~ 5.0 aurora curtain / liquid warp complexity
  scale: number; // 0.5 ~ 2.5 texture zoom scale
  seed: number; // Random phase offset seed (0 ~ 999)
  zoom: number; // 100 ~ 300 (%) WebGL viewport zoom around center
}

export interface SceneOverlayConfig {
  theme: "light" | "dark";
  title: string;
  subtitle: string;
  overlayOpacity: number; // 0 ~ 75 (%) scrim opacity between gradient and UI text
}

export interface GradientTextConfig {
  text: string;
  fontSize: number; // 28 ~ 96 (px)
  fontWeight: 300 | 400 | 600 | 800;
  angle: number; // 0 ~ 360 (deg)
  canvasBg: "light" | "dark";
}

export interface WallpaperResolution {
  aspect: WallpaperAspect;
  width: number;
  height: number;
  label: string;
}

export interface GradientPreset {
  id: string;
  name: { zh: string; en: string };
  category:
    | "mesh"
    | "grain"
    | "tech"
    | "warm"
    | "minimal"
    | "aurora"
    | "liquid";
  mode: GradientMode;
  basicType: BasicGradientType;
  angle: number;
  stops: { color: string; position: number }[];
  meshBaseColor: string;
  meshNodes: { color: string; x: number; y: number; spread: number }[];
  grain: GrainConfig;
  animation?: Partial<AnimationConfig>;
}

export interface GradientStudioState {
  mode: GradientMode;
  basicType: BasicGradientType;
  angle: number;
  stops: GradientStop[];
  /** Original preset colors used as the 0% anchor for the `mix` slider. */
  presetBaseColors: string[];
  /** Blend factor (0 ~ 100%) between `presetBaseColors` (0%) and custom `stops` (100%). */
  mix: number;
  /** Active preset index in GRADIENT_PRESETS. */
  presetIndex: number;
  meshBaseColor: string;
  meshNodes: MeshNode[];
  grain: GrainConfig;
  animation: AnimationConfig;
  textConfig: GradientTextConfig;
}

/** Unified Base64URL serialized state snapshot for `?edit=<base64url>` and Copy for AI. */
export interface SerializedGradientSnapshot {
  slug: string;
  language: "zh" | "en";
  params: {
    uniforms: Record<string, number>;
    preset: number;
    mix: number; // 0 ~ 100
    colors: string[]; // HEX array
    zoom: number; // 100 ~ 300
    grain: number; // 0 ~ 100
    speed: number; // 0 ~ 250 (100 = 1.00x)
  };
  paused: boolean;
  ratio: GradientRatioIndex;
  time: number; // 4-decimal captured animation timestamp
}

/** Route state payload when navigating from Color Palette -> Gradient Studio. */
export interface GradientStudioRouteState {
  colors?: string[];
  paletteName?: string;
  source?: "color-palette" | "classic-detail";
}

/** Route state payload when navigating from Gradient Studio -> Color Palette. */
export interface ColorPaletteRouteState {
  importColors?: string[];
  paletteName?: string;
  source?: "gradient-studio";
}
