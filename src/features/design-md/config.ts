/**
 * @file Configuration, extensible mode registry and category taxonomy for Design.md Generator.
 *
 * Design.md 生成工具的模式注册表、存储键与分类配置。
 */
import type {
  DesignMdCategory,
  DesignMdMode,
  DesignMdModeDefinition,
} from "./types.ts";

export const DESIGN_MD_STORAGE_KEY = "web-box:design-md:v1";
export const LEGACY_DEVELOPMENT_STORAGE_KEY =
  "web-box:prompt-skill:development:v2";
export const DEFAULT_DESIGN_MD_MODE: DesignMdMode = "record";
export const DEFAULT_DESIGN_MD_FILE_NAME = "DESIGN.md";

/**
 * Registered tool modes; add future modes (e.g. "generate", "template") here
 * to extend tabs, filters and creation workflows without rewriting the page shell.
 *
 * 已注册的模式定义；后续接入“自动生成”等新类型时在此扩展即可平滑接入 Tab、筛选与创建流程。
 */
export const designMdModes: readonly DesignMdModeDefinition[] = [
  {
    id: "record",
    labelKey: "mode.record",
    descriptionKey: "mode.recordDescription",
    defaultFileName: DEFAULT_DESIGN_MD_FILE_NAME,
    enabled: true,
  },
];

export const enabledDesignMdModes = designMdModes.filter((m) => m.enabled);

export function getDesignMdModeConfig(mode: DesignMdMode) {
  return designMdModes.find((item) => item.id === mode) ?? designMdModes[0];
}

/**
 * Design.md categories extracted from the legacy Prompt & Skill development domain,
 * enriched with bilingual display labels.
 *
 * 从原 Prompt & Skill 开发域剥离的 14 个 Design.md 分类，补充中英双语文案。
 */
export const designMdCategories: readonly DesignMdCategory[] = [
  { id: "design-system", en: "Design System", zh: "设计系统" },
  { id: "design-tokens", en: "Design Tokens", zh: "设计令牌" },
  { id: "ui-guidelines", en: "UI Guidelines", zh: "UI 规范" },
  { id: "ux-guidelines", en: "UX Guidelines", zh: "UX 规范" },
  { id: "component-guidelines", en: "Component Guidelines", zh: "组件规范" },
  { id: "visual-identity", en: "Visual Identity", zh: "视觉识别" },
  { id: "typography", en: "Typography", zh: "字体排版" },
  { id: "color-theme", en: "Color & Theme", zh: "色彩与主题" },
  { id: "layout-spacing", en: "Layout & Spacing", zh: "布局与间距" },
  { id: "responsive-design", en: "Responsive Design", zh: "响应式设计" },
  { id: "accessibility", en: "Accessibility", zh: "无障碍设计" },
  { id: "motion-interaction", en: "Motion & Interaction", zh: "动效与交互" },
  { id: "application-design", en: "Application Design", zh: "应用设计" },
  { id: "design-engineering", en: "Design Engineering", zh: "设计工程" },
];

export const DEFAULT_DESIGN_MD_CATEGORY_ID = designMdCategories[0].id;

/**
 * Normalize legacy Prompt & Skill category IDs (e.g. "development/design-system")
 * to canonical Design.md category IDs.
 *
 * 将旧版 Prompt & Skill 分类 ID（如 "development/design-system"）规范化为 Design.md 分类 ID。
 */
export function normalizeDesignCategoryId(categoryId?: string): string {
  if (!categoryId || typeof categoryId !== "string")
    return DEFAULT_DESIGN_MD_CATEGORY_ID;
  const trimmed = categoryId.trim();
  const stripped = trimmed.startsWith("development/")
    ? trimmed.slice("development/".length)
    : trimmed;
  if (designMdCategories.some((c) => c.id === stripped)) return stripped;
  return DEFAULT_DESIGN_MD_CATEGORY_ID;
}

export function getDesignMdCategory(categoryId: string) {
  return (
    designMdCategories.find((c) => c.id === categoryId) ?? designMdCategories[0]
  );
}

export const designMdStarterTemplate = `# DESIGN.md

## Overview
Describe the product visual language, brand personality, and core design principles.

## Color & Theme
\`\`\`css
:root {
  --color-background: #ffffff;
  --color-surface: #fafaf9;
  --color-text-primary: #1c1917;
  --color-accent: #fe551b;
}
\`\`\`

## Typography
- Primary Font: IBM Plex Sans, system-ui, sans-serif
- Monospace Font: Geist Mono, ui-monospace, monospace
- Scale: 12 / 14 / 16 / 20 / 24 / 32px

## Spacing & Layout
- Base grid: 4px / 8px rhythm
- Content max-width: 1280px
- Border radius: 8px (controls), 12px (cards), 16px (modals)

## Components & Accessibility
- Maintain WCAG AA contrast ratios across light and dark themes.
- Preserve visible keyboard focus rings on all interactive elements.
`;
