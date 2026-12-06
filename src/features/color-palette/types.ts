/**
 * @file Type definitions for the Color Palette tool under the Design category.
 *
 * 配色工具的类型定义：涵盖色彩模型、配色算法、色块状态、WCAG 对比度与导出格式；工具纯内存运行，不持久化数据。
 */

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface HslColor {
  /** Hue in degrees [0, 360). */
  h: number;
  /** Saturation percentage [0, 100]. */
  s: number;
  /** Lightness percentage [0, 100]. */
  l: number;
}

export type HarmonyRule =
  | "monochromatic"
  | "analogous"
  | "complementary"
  | "split-complementary"
  | "triadic";

export type ColorFormat = "hex" | "rgb" | "hsl";

export type ExportFormat = "css" | "tailwind" | "scss" | "json";

export type WcagLevel = "AAA" | "AA" | "AA-Large" | "Fail";

export interface PaletteSwatch {
  id: string;
  hex: string;
  locked: boolean;
}

export interface ContrastResult {
  ratio: number;
  aaNormal: boolean;
  aaaNormal: boolean;
  aaLarge: boolean;
  aaaLarge: boolean;
  level: WcagLevel;
}
