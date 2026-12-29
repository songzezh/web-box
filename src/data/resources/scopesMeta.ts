/**
 * @file Lightweight metadata for Resource usage scopes consumed by global navigation
 * so the header dropdown stays SSOT-aligned without pulling large JSON catalogs into
 * the initial entry bundle.
 *
 * 资源模块使用范围的轻量导航元数据：供全局头部导航直接消费，
 * 避免将完整资源 JSON 链接清单打入首屏同步包。
 */

export type ResourceScopeId =
  | "daily-life"
  | "software-engineering"
  | "photographer"
  | "video-editing";

export interface ResourceScopeNavItem {
  readonly id: ResourceScopeId;
  readonly path: string;
}

export const RESOURCE_SCOPE_NAV_ITEMS: readonly ResourceScopeNavItem[] = [
  { id: "daily-life", path: "/resources?scope=daily-life" },
  { id: "software-engineering", path: "/resources?scope=software-engineering" },
  { id: "photographer", path: "/resources?scope=photographer" },
  { id: "video-editing", path: "/resources?scope=video-editing" },
];
