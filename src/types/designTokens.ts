/**
 * @file Universal CSS custom property protocol and DesignSpec token types shared between
 * Design.md Generator and Frontend Specs.
 *
 * 通用 CSS 变量协议与 DesignSpec 令牌类型定义：作为样式层与原生组件/交互层的解耦桥梁，
 * 供 Design.md Generator 与前端规范与组件库共同消费。
 */

/**
 * Minimal, framework-agnostic semantic CSS variable tokens.
 * All native HTML/CSS/JS snippets consume these tokens with safe fallbacks.
 */
export interface UniversalDesignTokens {
  colorPrimary: string;
  colorPrimaryHover: string;
  colorBg: string;
  colorSurface: string;
  colorText: string;
  colorTextMuted: string;
  colorBorder: string;
  colorDanger: string;
  fontSans: string;
  fontHeading?: string;
  fontMono: string;
  fontSizeBase: string;
  lineHeightBase: string;
  textH1?: string;
  textH2?: string;
  textH3?: string;
  textBody?: string;
  textCaption?: string;
  measureBody?: string;
  radiusSm: string;
  radiusMd: string;
  radiusLg: string;
  shadowSm: string;
  shadowMd: string;
  shadowFloating?: string;
  shadowModal?: string;
  spacingUnit: string;
}

/**
 * Structured design specification snapshot transferable from Design.md Generator
 * or curated presets into the Frontend Specs sandbox.
 */
export interface DesignSpec {
  id?: string;
  name: string;
  description?: string;
  colorScheme?: "light" | "dark";
  tokens: Partial<UniversalDesignTokens>;
}

export type StylePresetSource = "builtin" | "design-md" | "custom";

export interface StyleThemePreset {
  id: string;
  name: string;
  nameZh: string;
  description: string;
  descriptionZh: string;
  source: StylePresetSource;
  colorScheme: "light" | "dark";
  spec: DesignSpec;
}

/**
 * Route state payload passed from Design.md Generator to /dev/frontend-specs
 * via React Router location.state (strictly in-memory, zero persistence).
 */
export interface FrontendSpecsRouteState {
  designSpec?: DesignSpec;
  sourceTitle?: string;
}

/**
 * Route state payload passed from /dev/frontend-specs back to /design/design-md
 * via React Router location.state (strictly in-memory, zero persistence).
 */
export interface DesignMdFrontendSpecSendState {
  source: "frontend-specs-send";
  specTerm: string;
  specTitle: string;
  category: string;
  summaryRule: string;
  antiPatterns: string[];
  snippetMarkdown: string;
}
