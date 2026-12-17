/**
 * @file Standardized hierarchical data model for the in-memory, file-driven Resource workbench.
 *
 * 纯内存、文件驱动的多场景资源工作台标准化层级数据模型。
 */

export interface ResourceLink {
  id: string;
  /** Decoded plain-text site title (e.g., "API & SDK", "O’Reilly Learning"). */
  title: string;
  /** Validated absolute http:// or https:// URL. */
  url: string;
  /** Optional concise note. */
  description?: string;
  /** Optional search tags (supports Chinese & English keywords). */
  tags?: string[];
  /** Optional Unix timestamp in seconds (compatible with Chrome ADD_DATE). */
  addedAt?: number;
}

export interface ResourceSubCategory {
  id: string;
  /** Bilingual subcategory name (e.g., "前端 Frontend", "日出日落 Golden Hour"). */
  name: string;
  links: ResourceLink[];
}

export interface ResourceCategory {
  id: string;
  /** Ordering prefix (e.g., "00" ~ "11"). */
  order: string;
  /** Primary category name (e.g., "00 - 工作台 Workspace"). */
  name: string;
  subCategories: ResourceSubCategory[];
}

export interface ResourceCollection {
  /** Collection identifier (e.g., "daily-life" | "software-engineer" | "photographer" | imported ID). */
  id: string;
  /** Display name of the scene/workspace. */
  name: string;
  /** Distinguishes built-in presets from session-imported or custom collections. */
  isPreset?: boolean;
  categories: ResourceCategory[];
}

/** Provenance path used when deduplicating links across collections during global search. */
export interface ResourcePathBadge {
  collectionId: string;
  collectionName: string;
  categoryId: string;
  categoryName: string;
  subCategoryId: string;
  subCategoryName: string;
}

/** Flattened entry enriched with collection/category context for search & pinned views. */
export interface EnrichedResourceLink {
  link: ResourceLink;
  normalizedUrl: string;
  collectionId: string;
  collectionName: string;
  categoryId: string;
  categoryName: string;
  subCategoryId: string;
  subCategoryName: string;
  paths: ResourcePathBadge[];
}
