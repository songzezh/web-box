/**
 * @file Standardized Usage Scope data model for the Resource navigation module.
 * Strict 4-level hierarchy: Usage Scope → Primary Category (00~11) → SubCategory → Link.
 *
 * 按「使用范围（Usage Scope）」组织的资源导航标准数据模型：
 * 使用范围 → 一级分类（00~11）→ 二级子分类 → 资源链接。
 */

export interface ResourceLink {
  id: string;
  /** Decoded plain-text site title (e.g., "API & SDK", "O’Reilly Learning"). */
  title: string;
  /** Validated absolute http:// or https:// URL. */
  url: string;
  /** Optional concise description. */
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

export interface ResourceScope {
  /** Unique scope identifier, e.g. "daily-life" | "software-engineer" | "photographer". */
  id: string;
  /** Display name of the usage scope, e.g. "日常生活 Daily Life". */
  name: string;
  /** Optional one-sentence description of the scope. */
  description?: string;
  categories: ResourceCategory[];
}

/** Provenance path badge shown when deduplicating URLs during cross-scope search. */
export interface ResourceScopePathBadge {
  scopeId: string;
  scopeName: string;
  categoryId: string;
  categoryName: string;
  subCategoryId: string;
  subCategoryName: string;
}

/** Flattened link enriched with scope/category context for cross-scope deduplicated search. */
export interface EnrichedScopeLink {
  link: ResourceLink;
  normalizedUrl: string;
  scopeId: string;
  scopeName: string;
  categoryId: string;
  categoryName: string;
  subCategoryId: string;
  subCategoryName: string;
  paths: ResourceScopePathBadge[];
}
