/**
 * @file Type definitions for the Color Palette tool under the Design category.
 *
 * 配色工具的类型定义：涵盖色彩模型、配色算法、色块状态、WCAG 对比度、导出格式及基于 JSON Schema 的经典色卡契约；工具纯内存运行，不持久化数据。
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

export interface HsvColor {
  /** Hue in degrees [0, 360). */
  h: number;
  /** Saturation percentage [0, 100]. */
  s: number;
  /** Value / Brightness percentage [0, 100]. */
  v: number;
}

export interface CmykColor {
  /** Cyan percentage [0, 100]. */
  c: number;
  /** Magenta percentage [0, 100]. */
  m: number;
  /** Yellow percentage [0, 100]. */
  y: number;
  /** Key (black) percentage [0, 100]. */
  k: number;
}

export interface OklchColor {
  /** Perceived lightness [0, 1]. */
  l: number;
  /** Chroma [0, ~0.4]. */
  c: number;
  /** Hue angle in degrees [0, 360). */
  h: number;
}

export type ConverterColorFormat =
  | "hex"
  | "rgb"
  | "hsl"
  | "hsv"
  | "cmyk"
  | "oklch";

export interface ParsedColorResult {
  /** Canonical uppercase #RRGGBB color. */
  hex: string;
  /** Opacity in [0, 1]. */
  alpha: number;
  /** Detected source format. */
  format: ConverterColorFormat | "named";
}

export interface TintShadeStep {
  hex: string;
  step: number;
  isCurrent: boolean;
}

export type HarmonyRule =
  | "monochromatic"
  | "analogous"
  | "complementary"
  | "split-complementary"
  | "triadic"
  | "tetradic"
  | "compound"
  | "shades";

export type ColorFormat = "hex" | "rgb" | "hsl" | "hsv" | "cmyk" | "oklch";

export type PaletteDisplayFormat = "hex" | "rgb" | "hsl" | "hsv";

export type ExportFormat =
  | "css"
  | "tailwind-v4"
  | "tailwind"
  | "tokens"
  | "scss"
  | "json"
  | "svg";

export type WcagLevel = "AAA" | "AA" | "AA-Large" | "Fail";

export type PaletteWorkspaceTab =
  | "generator"
  | "converter"
  | "classics"
  | "singles"
  | "builder";

export type GeneratorViewMode = "palette" | "wheel";

export type ClassicDetailTab = "swatches" | "gradients" | "preview" | "export";

export type GradientDirection = "90deg" | "135deg" | "180deg" | "radial";

export interface ColorPairing {
  fg: string;
  bg: string;
  fgName?: string;
  bgName?: string;
  contrast: ContrastResult;
  cssSnippet: string;
}

export interface LocalizedText {
  zh: string;
  en: string;
}

export interface ClassicPaletteCategoryMeta {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  order: number;
}

export interface ClassicPaletteColor {
  hex: string;
  name?: LocalizedText;
}

export interface ClassicPalette {
  id: string;
  name: LocalizedText;
  category: string;
  tags: string[];
  description: LocalizedText;
  source?: string;
  author?: string;
  colors: ClassicPaletteColor[];
}

export interface PaletteCatalog {
  categories: ClassicPaletteCategoryMeta[];
  palettes: ClassicPalette[];
  warnings: string[];
}

export interface PaletteSwatch {
  id: string;
  hex: string;
  locked: boolean;
  /** Optional preserved HSL coordinates to avoid hue collapse at pure black/white/gray on the wheel. */
  hsl?: HslColor;
  /** Optional display name (e.g. from classic palette or single library). */
  name?: string;
}

export interface ContrastResult {
  ratio: number;
  aaNormal: boolean;
  aaaNormal: boolean;
  aaLarge: boolean;
  aaaLarge: boolean;
  level: WcagLevel;
}

export interface SingleColorGroupMeta {
  id: string;
  name: LocalizedText;
  order: number;
}

export interface SingleColorItem {
  hex: string;
  name: string;
  enName?: string;
  group: string;
  note?: string;
}

export interface SingleColorCardData {
  hex: string;
  name?: string;
  enName?: string;
  group?: string;
  note?: string;
}

export interface SingleColorCatalog {
  groups: SingleColorGroupMeta[];
  colors: SingleColorItem[];
  warnings: string[];
}

export type SavedColorSource =
  | "editor"
  | "wheel"
  | "palette"
  | "single-library"
  | "converter"
  | "gradient-studio"
  | "manual";

export interface SavedSingleColor {
  id: string;
  /** Canonical uppercase #RRGGBB value. */
  hex: string;
  /** Optional display name from single library, classic palette, or user. */
  name?: string;
  source?: SavedColorSource;
  createdAt: number;
}
