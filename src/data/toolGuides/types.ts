/**
 * @file Standardized schema for structured tool usage guides shared by the
 * in-tool "?" quick-help modal and the global Help Center page.
 *
 * 统一的工具使用指南数据结构：作为工具内 "?" 快捷帮助弹窗与全局帮助中心页面的单一数据源。
 */

export interface ToolGuideFeature {
  title: string;
  description: string;
}

export interface ToolGuideShortcut {
  /** Key combination string, e.g. "Shift + Alt + F" or "Ctrl / Cmd + Enter". */
  keys: string;
  /** Concise description of what the shortcut does. */
  action: string;
}

export interface ToolGuideFaq {
  q: string;
  a: string;
}

export interface ToolGuide {
  /** Matches ToolDefinition.id in src/registry/index.ts. */
  toolId: string;
  /** Matches ToolDefinition.categoryId (e.g., "data-format", "dev-test", "design"). */
  module: string;
  /** Tool display name aligned with registry/i18n naming. */
  name: string;
  /** One-sentence core positioning of the tool. */
  summary: string;
  /** 3–5 step quick-start workflow. */
  quickStart: string[];
  /** Core features and sub-views actually implemented in code. */
  features: ToolGuideFeature[];
  /** Implemented keyboard shortcuts (optional). */
  shortcuts?: ToolGuideShortcut[];
  /** Important caveats, browser limits, and storage/privacy boundaries. */
  tipsOrLimits?: string[];
  /** Frequently asked questions (optional). */
  faq?: ToolGuideFaq[];
}

export interface LocalizedToolGuide {
  en: ToolGuide;
  "zh-CN": ToolGuide;
}
