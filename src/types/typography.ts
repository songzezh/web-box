/**
 * @file Core data types for the Typography Lab (/design/typography).
 * Pure domain types decoupled from React UI and strictly in-memory (zero persistence).
 *
 * 字体排版实验室核心数据类型定义：与 React UI 完全解耦，纯内存态（零持久化）。
 */
import type { UniversalDesignTokens } from "./designTokens.ts";

export type ScaleMode = "static" | "fluid";

export type ScaleRatioPreset =
  | 1.067
  | 1.125
  | 1.2
  | 1.25
  | 1.333
  | 1.414
  | 1.5
  | 1.618;

export type TypographyLevelId =
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h5"
  | "h6"
  | "body"
  | "small"
  | "caption";

export type TypographySpecimenTab = "scale" | "editorial" | "ui" | "specimen";

export type TypographyExportFormat =
  | "css-vars"
  | "fluid-clamp"
  | "tailwind"
  | "design-md";

export type CjkFontCategory = "sans" | "serif" | "mono";

export interface TypographyPreviewColors {
  primary?: string;
  background?: string;
  surface?: string;
  text?: string;
  muted?: string;
  border?: string;
}

/**
 * Pure in-memory link context carried from Design.md Generator into Typography Lab.
 */
export interface TypographyLinkContext {
  source: "design-md";
  specId: string;
  specName: string;
  isPreset?: boolean;
  previewColors?: TypographyPreviewColors;
}

/**
 * Structured DesignSpec.typography contract shared by Design.md Generator and Typography Lab.
 */
export interface DesignMdTypographySpec {
  cjkCategory: CjkFontCategory;
  headingFontStack: string;
  bodyFontStack: string;
  monoFontStack: string;
  baseSizePx: number;
  lineHeight: number;
  letterSpacing: string;
  cjkRules: string[];
}

export interface DesignSpecTypographySource {
  id?: string;
  name?: string;
  isPreset?: boolean;
  colorMode?: "light" | "dark";
  typography?: Partial<DesignMdTypographySpec>;
}

export interface FluidScaleConfig {
  minViewportPx: number;
  maxViewportPx: number;
  minBaseSizePx: number;
  minScaleRatio: number;
}

export interface TypographyFontsConfig {
  headingStack: string;
  bodyStack: string;
  monoStack: string;
}

export interface HeadingStyleConfig {
  weight: number;
  lineHeight: number;
  letterSpacingEm: number;
}

export interface BodyStyleConfig {
  weight: number;
  lineHeight: number;
  letterSpacingEm: number;
  paragraphSpacingEm: number;
  measureCh: number;
  tabularNums: boolean;
}

export interface TypographyState {
  presetId: string;
  scaleMode: ScaleMode;
  baseSizePx: number;
  scaleRatio: number;
  fluid: FluidScaleConfig;
  previewViewportPx: number;
  fonts: TypographyFontsConfig;
  heading: HeadingStyleConfig;
  body: BodyStyleConfig;
  cjkRules: string[];
  previewTheme: "light" | "dark";
  activeSpecimen: TypographySpecimenTab;
}

export interface ComputedTypeLevel {
  id: TypographyLevelId;
  label: string;
  role: "heading" | "body";
  step: number;
  /** Desktop / static computed size in px */
  staticPx: number;
  /** Desktop / static computed size in rem (root 16px) */
  staticRem: number;
  /** Mobile / min-viewport computed size in px */
  minPx: number;
  /** Mobile / min-viewport computed size in rem */
  minRem: number;
  /** Actual size in px at current previewViewportPx (equals staticPx in static mode) */
  currentPx: number;
  /** Actual size in rem at current previewViewportPx */
  currentRem: number;
  /** Native CSS clamp() expression (always computed for fluid export) */
  clampCss: string;
  /** Effective CSS font-size value for the active scaleMode */
  cssValue: string;
  /** Computed recommended line-height for this level */
  lineHeight: number;
  /** Letter-spacing in em */
  letterSpacingEm: number;
  /** Font weight for this level */
  weight: number;
  /** CSS custom property name, e.g. --text-h1 */
  cssVarName: string;
}

export interface TypographyPreset {
  id: string;
  name: string;
  nameZh: string;
  description: string;
  descriptionZh: string;
  state: Omit<TypographyState, "presetId">;
}

export interface FontStackOption {
  id: string;
  label: string;
  labelZh: string;
  category: "heading" | "body" | "mono";
  stack: string;
}

/**
 * Route state passed from Design.md Generator or Font Studio to /design/typography (purely in-memory).
 */
export interface TypographyRouteState {
  source?: "design-md" | "font-studio";
  specId?: string;
  specName?: string;
  sourceTitle?: string;
  isPreset?: boolean;
  colorMode?: "light" | "dark";
  typography?: Partial<DesignMdTypographySpec>;
  previewColors?: TypographyPreviewColors;
  typographyPatch?: Partial<TypographyState>;
  designMdContent?: string;
  /** Runtime FontFace family name registered in memory by Font Studio */
  fontFamily?: string;
  /** Human-readable font display name from Font Studio */
  displayName?: string;
  /** Hint indicating the local font is monospaced */
  isMonoHint?: boolean;
}

/**
 * Route state passed from Typography Lab to /design/design-md (purely in-memory).
 */
export interface DesignMdTypographyWritebackState {
  source: "typography-writeback";
  targetSpecId: string;
  targetSpecName: string;
  isPreset?: boolean;
  typographyPatch: DesignMdTypographySpec;
  markdownSection: string;
  tokens: Partial<UniversalDesignTokens>;
}

export interface DesignMdTypographySendState {
  source: "typography-send";
  presetName: string;
  typographyPatch: DesignMdTypographySpec;
  markdownSection: string;
  tokens: Partial<UniversalDesignTokens>;
}

export type DesignMdRouteState =
  | DesignMdTypographyWritebackState
  | DesignMdTypographySendState;
