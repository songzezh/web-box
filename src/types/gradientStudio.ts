/**
 * @file Structured state types for Gradient Studio (Phase 1 + Phase 2):
 * supports Basic, Mesh, WebGL Aurora, WebGL Liquid, and Gradient Text modes,
 * plus AnimationConfig and GLSL / React Shader code export.
 *
 * 渐变实验室结构化状态类型定义（一期 + 二期）：支持基础、弥散、原生 WebGL 极光/流体与渐变文字五种模式，含动态参数与 GLSL 导出契约。
 */

/** Active gradient synthesis mode (Phase 2 adds 'aurora' and 'liquid'). */
export type GradientMode = "basic" | "mesh" | "aurora" | "liquid" | "text";

/** Supported CSS basic gradient primitives. */
export type BasicGradientType = "linear" | "radial" | "conic";

/** Preview canvas scene inside the right workbench column. */
export type PreviewScene = "clean" | "hero" | "wallpaper";

/** Supported high-resolution PNG wallpaper export ratios. */
export type WallpaperAspect = "16:9" | "4k" | "9:16" | "1:1" | "3:4";

/** Supported code export formats (Phase 2 adds 'glsl'). */
export type GradientExportFormat = "css" | "tailwind" | "react" | "glsl";
export type ExportCodeFormat = GradientExportFormat;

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
}

export interface GradientTextConfig {
  text: string;
  fontSize: number; // 28 ~ 96 (px)
  fontWeight: 300 | 400 | 600 | 800;
  angle: number; // 0 ~ 360 (deg)
  canvasBg: "light" | "dark";
}

export interface HeroPreviewConfig {
  badge: string;
  headline: string;
  subtitle: string;
  primaryCta: string;
  secondaryCta: string;
  textTheme: "light" | "dark";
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
  meshBaseColor: string;
  meshNodes: MeshNode[];
  grain: GrainConfig;
  animation: AnimationConfig;
  textConfig: GradientTextConfig;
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
