/**
 * @file Structured state types for Gradient Studio (Phase 1) with clean extension hooks
 * reserved for Phase 2 modes (Aurora / Liquid / WebGL Shader) and GLSL code export.
 *
 * 渐变实验室（一期）结构化状态类型定义，同时为二期扩展（极光 Aurora / 流体 Liquid / GLSL Shader）预留清晰模式与导出扩展位。
 */

/** Active gradient synthesis mode. Phase 2 can extend with 'aurora' | 'liquid'. */
export type GradientMode = "basic" | "mesh" | "text";

/** Supported CSS basic gradient primitives. */
export type BasicGradientType = "linear" | "radial" | "conic";

/** Preview canvas scene inside the right workbench column. */
export type PreviewScene = "clean" | "hero" | "wallpaper";

/** Supported high-resolution PNG wallpaper export ratios. */
export type WallpaperAspect = "16:9" | "4k" | "9:16" | "1:1" | "3:4";

/** Supported code export formats. Phase 2 can extend with 'glsl'. */
export type GradientExportFormat = "css" | "tailwind" | "react";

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
  category: "mesh" | "grain" | "tech" | "warm" | "minimal";
  mode: GradientMode;
  basicType: BasicGradientType;
  angle: number;
  stops: { color: string; position: number }[];
  meshBaseColor: string;
  meshNodes: { color: string; x: number; y: number; spread: number }[];
  grain: GrainConfig;
}

export interface GradientStudioState {
  mode: GradientMode;
  basicType: BasicGradientType;
  angle: number;
  stops: GradientStop[];
  meshBaseColor: string;
  meshNodes: MeshNode[];
  grain: GrainConfig;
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
