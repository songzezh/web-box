/**
 * @file Core data types for the Design Systems index (/design/design-systems).
 *
 * 设计系统索引工具核心数据类型定义。
 */

export type DesignSystemPlatform = "github" | "gitlab" | "figma" | "storybook";

export interface DesignSystemLinks {
  website: string;
  github?: string;
  gitlab?: string;
  figma?: string;
  storybook?: string;
}

export interface DesignSystemItem {
  /** Stable slug derived from name, e.g. "green-design-system". */
  id: string;
  /** Display name from data-name. */
  name: string;
  /** Organization / publisher from the card paragraph (omitted if empty). */
  organization?: string;
  /** Website primary URL plus up to 4 platform links. */
  links: DesignSystemLinks;
  /** Normalized list of actually present platforms for fast filtering. */
  platforms: DesignSystemPlatform[];
  /** Tech stack tags (e.g. React, Web Components, Tailwind CSS). */
  tech: string[];
  /** Feature and risk tags (e.g. Open source, Accessibility, Unmaintained). */
  features: string[];
  /** Component count from data-component-count (non-negative integer). */
  componentCount: number;
  /** Normalized YYYY-MM-DD date string from data-date. */
  updatedAt: string;
}

export type DesignSystemSortBy = "component-count" | "date" | "name";

export interface DesignSystemFilterState {
  query: string;
  platforms: DesignSystemPlatform[];
  tech: string[];
  features: string[];
  hideUnmaintained: boolean;
  sortBy: DesignSystemSortBy;
}

export interface FacetOption<T extends string = string> {
  value: T;
  count: number;
}
