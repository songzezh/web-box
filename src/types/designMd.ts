/**
 * @file Core structured DesignSystemSpec data model for Design.md Generator (/design/design-md).
 * Serves as the single source of truth for curated presets, structured editing,
 * scoped live UI preview, deterministic bilingual (en/zh) DESIGN.md export,
 * and lossless bidirectional bridges with Typography Lab and Frontend Specs.
 *
 * Design.md 生成工具结构化单一数据源模型（纯内存态、与 UI 完全解耦）：
 * 统一承载预设库、结构化编辑、隔离实时 UI 预览、中英双语确定性导出与跨工具双向桥接。
 */
import type { DesignMdFrontendSpecSendState } from "./designTokens.ts";
import type {
  DesignMdRouteState,
  DesignMdTypographySpec,
} from "./typography.ts";

export type DesignMdInboundRouteState =
  | DesignMdRouteState
  | DesignMdFrontendSpecSendState;

export type DesignMdExportLocale = "en" | "zh";

export type DesignMdDensity = "compact" | "comfortable" | "spacious";

export type DesignMdStyleCategory =
  | "editorial"
  | "saas"
  | "enterprise"
  | "academic"
  | "reading"
  | "developer"
  | "custom";

export type CanonicalColorRoleKey =
  | "primary"
  | "primaryHover"
  | "background"
  | "surface"
  | "text"
  | "textMuted"
  | "border"
  | "danger"
  | "success"
  | "warning";

export interface DesignColorRole {
  /** Semantic role identifier (canonical key or custom token slug) */
  role: CanonicalColorRoleKey | (string & {});
  /** Human-readable English name */
  name: string;
  /** Human-readable Simplified Chinese name */
  nameZh?: string;
  /** Normalized HEX color value, e.g. "#0F62FE" */
  hex: string;
  /** English usage guidance */
  usage: string;
  /** Simplified Chinese usage guidance */
  usageZh?: string;
}

export interface DesignLayoutSpec {
  /** Base spacing rhythm unit in pixels (e.g. 4 or 8) */
  spacingUnitPx: number;
  /** Maximum content container width in pixels (e.g. 1200, 1280, 1584) */
  maxWidthPx: number;
  /** Information and control density */
  density: DesignMdDensity;
  /** Small border radius (tags, badges, micro controls) */
  radiusSm: string;
  /** Medium border radius (buttons, inputs) */
  radiusMd: string;
  /** Large border radius (cards, dialogs) */
  radiusLg: string;
  /** Subtle elevation shadow (or "none" for flat systems) */
  shadowSm: string;
  /** Floating/overlay elevation shadow */
  shadowMd: string;
}

export interface DesignComponentRules {
  buttons: string;
  cards: string;
  inputs: string;
  navigation: string;
}

export interface DesignSystemSpec {
  id: string;
  name: string;
  nameZh?: string;
  /** Visual theme, brand personality, and atmosphere positioning (English) */
  positioning: string;
  /** Visual theme, brand personality, and atmosphere positioning (Simplified Chinese) */
  positioningZh?: string;
  category: DesignMdStyleCategory;
  colorMode: "light" | "dark";
  /** Built-in presets are strictly read-only until forked into a mutable copy */
  isPreset: boolean;
  /** Optional reference URL */
  sourceUrl?: string;
  tags: string[];
  /** Ordered semantic color roles */
  colors: DesignColorRole[];
  /** Shared structured typography contract with Typography Lab */
  typography: DesignMdTypographySpec;
  /** Spacing, container width, density, radii, and elevation shadows */
  layout: DesignLayoutSpec;
  /** Component styling guidelines (Google Stitch Section 4) */
  components: DesignComponentRules;
  /** Positive design guardrails */
  dos: string[];
  /** Explicit anti-patterns and prohibitions */
  donts: string[];
  /** Preserved raw Markdown when imported from a legacy free-text record */
  legacyRawContent?: string;
  /** ISO-8601 timestamp of last modification in memory */
  updatedAt?: string;
}

export interface SpecContrastCheckItem {
  id: string;
  label: string;
  labelZh: string;
  foregroundRole: string;
  backgroundRole: string;
  foregroundHex: string;
  backgroundHex: string;
  ratio: number;
  level: "AAA" | "AA" | "AA-Large" | "Fail";
  recommendedForeground: "#FFFFFF" | "#1C1917";
}

export interface ParsedDesignMdResult {
  spec: DesignSystemSpec;
  /** True when Japanese headings/copy were detected and normalized into English */
  translatedFromJapanese: boolean;
  /** Non-fatal warnings collected during heuristic Markdown import */
  warnings: string[];
}
