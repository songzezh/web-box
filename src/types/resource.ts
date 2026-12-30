/**
 * @file Standardized Usage Scope data model for the Resource navigation module.
 * Supports optional Level-3 subcategories and dual-axis metadata (techStack & toolType).
 *
 * 按「使用范围（Usage Scope）」组织的资源导航标准数据模型：
 * 支持可选三级子类与「技术栈（techStack）+ 工具类型（toolType）」双维度元数据。
 */

export type CategoryAxis = "tech-stack" | "tool-type";

/**
 * Lifecycle status of a resource link.
 * Omitted or "active" means normal; "deprecated" marks a verified resource that
 * does not meet usage expectations while temporarily retaining its entry.
 */
export type ResourceLinkStatus = "active" | "deprecated";

export interface ResourceLink {
  id: string;
  /** Decoded plain-text site title (e.g., "API & SDK", "O’Reilly Learning"). */
  title: string;
  /** Validated absolute http:// or https:// URL. */
  url: string;
  /** Optional concise one-sentence description. */
  description?: string;
  /** Optional bilingual search tags. */
  tags?: string[];
  /** Optional technology stacks (e.g., ["TypeScript", "React"], ["Rust"]). */
  techStack?: string[];
  /** Optional tool category label (e.g., "官方文档", "框架/库", "构建工具", "AI 编码"). */
  toolType?: string;
  /** Optional lifecycle status; omitted or "active" for normal entries, "deprecated" for retained-entry deprecated items. */
  status?: ResourceLinkStatus;
  /** Optional Unix timestamp in seconds (compatible with Chrome ADD_DATE). */
  addedAt?: number;
}

export interface ResourceTertiaryCategory {
  id: string;
  /** Bilingual tertiary category name (e.g., "样式与 UI Styling & UI"). */
  name: string;
  /** Optional axis indicator ("tech-stack" | "tool-type"). */
  axis?: CategoryAxis;
  links: ResourceLink[];
}

export interface ResourceSubCategory {
  id: string;
  /** Bilingual subcategory name (e.g., "前端技术栈 Frontend"). */
  name: string;
  /** Optional axis indicator ("tech-stack" | "tool-type"). */
  axis?: CategoryAxis;
  /** Direct links when no tertiary subdivision is used (or ungrouped direct links). */
  links?: ResourceLink[];
  /** Optional level-3 subcategories; omitted when a subcategory stays flat. */
  subCategories?: ResourceTertiaryCategory[];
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
  /** Display name of the usage scope, e.g. "软件工程师 Software Engineer". */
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
  tertiaryCategoryId?: string;
  tertiaryCategoryName?: string;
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
  tertiaryCategoryId?: string;
  tertiaryCategoryName?: string;
  paths: ResourceScopePathBadge[];
}
