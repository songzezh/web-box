/**
 * @file Pure-function domain helpers for the Usage-Scope Resource Workbench:
 * scope-level & cross-scope fuzzy search with normalized URL deduplication,
 * deterministic domain monogram badges (zero third-party favicon requests),
 * and bilingual label formatting.
 *
 * 按使用范围组织的资源工作台纯函数领域逻辑：范围过滤、跨范围 URL 去重模糊检索、
 * 本地确定性字母配色徽标（零第三方 Favicon 请求）与双语名称格式化。
 */
import type {
  EnrichedScopeLink,
  ResourceCategory,
  ResourceLink,
  ResourceScope,
  ResourceScopePathBadge,
  ResourceSubCategory,
} from "../../../types/resource.ts";
import {
  extractDomain,
  normalizeBookmarkUrl,
} from "../../../utils/resourceBookmarkImporter.ts";

/** Carbon-aligned muted palette for deterministic site monogram badges. */
const BADGE_PALETTE = [
  { bg: "#edf5ff", fg: "#0043ce", darkBg: "#1b2e4b", darkFg: "#78a9ff" },
  { bg: "#e5f6ff", fg: "#00539a", darkBg: "#153243", darkFg: "#82cfff" },
  { bg: "#defbe6", fg: "#0e6027", darkBg: "#153624", darkFg: "#6fdc8c" },
  { bg: "#f6f2ff", fg: "#491d8b", darkBg: "#2c1e4a", darkFg: "#d4bbff" },
  { bg: "#fff1f1", fg: "#a2191f", darkBg: "#421d20", darkFg: "#ffb3b8" },
  { bg: "#fcf4d6", fg: "#684e00", darkBg: "#3d3214", darkFg: "#f1c21b" },
  { bg: "#d9fbfb", fg: "#005d5d", darkBg: "#123838", darkFg: "#3ddbd9" },
  { bg: "#ffd6e8", fg: "#9f1853", darkBg: "#421c2e", darkFg: "#ff7eb6" },
] as const;

export interface SiteBadgeInfo {
  letter: string;
  colorIndex: number;
  domain: string;
}

/**
 * Derive a deterministic monogram and color index locally from domain/title
 * without issuing any external network or favicon requests.
 */
export function getSiteBadge(title: string, url: string): SiteBadgeInfo {
  const domain = extractDomain(url);
  let hash = 0;
  for (let i = 0; i < domain.length; i++) {
    hash = (hash * 31 + domain.charCodeAt(i)) >>> 0;
  }
  const cleanTitle = title.trim();
  const letter = (cleanTitle[0] ?? domain[0] ?? "?").toUpperCase();
  return {
    letter,
    colorIndex: hash % BADGE_PALETTE.length,
    domain,
  };
}

export function getBadgeColors(colorIndex: number) {
  return BADGE_PALETTE[colorIndex % BADGE_PALETTE.length];
}

/** Check whether a link and its scope/category context match space-separated query tokens. */
export function matchesScopeQuery(
  entry: {
    link: ResourceLink;
    scopeName: string;
    categoryName: string;
    subCategoryName: string;
  },
  rawQuery: string,
): boolean {
  const tokens = rawQuery
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return true;

  const haystack = [
    entry.link.title,
    entry.link.url,
    extractDomain(entry.link.url),
    entry.link.description ?? "",
    ...(entry.link.tags ?? []),
    entry.scopeName,
    entry.categoryName,
    entry.subCategoryName,
  ]
    .join(" ")
    .toLowerCase();

  return tokens.every((token) => haystack.includes(token));
}

/**
 * Search across multiple ResourceScopes, deduplicating links by normalized URL and
 * collecting every scope/category provenance path onto each unique result.
 */
export function searchDeduplicatedScopes(
  scopes: readonly ResourceScope[],
  rawQuery: string,
): EnrichedScopeLink[] {
  const map = new Map<string, EnrichedScopeLink>();

  for (const scope of scopes) {
    for (const cat of scope.categories) {
      for (const sub of cat.subCategories) {
        for (const link of sub.links) {
          if (
            rawQuery.trim() &&
            !matchesScopeQuery(
              {
                link,
                scopeName: scope.name,
                categoryName: cat.name,
                subCategoryName: sub.name,
              },
              rawQuery,
            )
          ) {
            continue;
          }

          const norm = normalizeBookmarkUrl(link.url);
          const badge: ResourceScopePathBadge = {
            scopeId: scope.id,
            scopeName: scope.name,
            categoryId: cat.id,
            categoryName: cat.name,
            subCategoryId: sub.id,
            subCategoryName: sub.name,
          };

          const existing = map.get(norm);
          if (existing) {
            const dup = existing.paths.some(
              (p) =>
                p.scopeId === badge.scopeId &&
                p.categoryId === badge.categoryId &&
                p.subCategoryId === badge.subCategoryId,
            );
            if (!dup) existing.paths.push(badge);
          } else {
            map.set(norm, {
              link,
              normalizedUrl: norm,
              scopeId: scope.id,
              scopeName: scope.name,
              categoryId: cat.id,
              categoryName: cat.name,
              subCategoryId: sub.id,
              subCategoryName: sub.name,
              paths: [badge],
            });
          }
        }
      }
    }
  }

  return Array.from(map.values());
}

/** Filter a single scope's category tree by search query and optional selected category/subcategory. */
export function filterScopeCategories(
  scope: ResourceScope,
  options: {
    query: string;
    selectedCategoryId?: string | null;
    selectedSubCategoryId?: string | null;
  },
): ResourceCategory[] {
  const { query, selectedCategoryId, selectedSubCategoryId } = options;
  const hasFilter =
    Boolean(query.trim()) ||
    Boolean(selectedCategoryId) ||
    Boolean(selectedSubCategoryId);

  const result: ResourceCategory[] = [];

  for (const cat of scope.categories) {
    if (selectedCategoryId && cat.id !== selectedCategoryId) continue;

    const nextSubs: ResourceSubCategory[] = [];
    for (const sub of cat.subCategories) {
      if (selectedSubCategoryId && sub.id !== selectedSubCategoryId) continue;

      const nextLinks = query.trim()
        ? sub.links.filter((link) =>
            matchesScopeQuery(
              {
                link,
                scopeName: scope.name,
                categoryName: cat.name,
                subCategoryName: sub.name,
              },
              query,
            ),
          )
        : sub.links;

      if (nextLinks.length > 0 || !hasFilter) {
        nextSubs.push({ ...sub, links: nextLinks });
      }
    }

    if (nextSubs.length > 0 || !hasFilter) {
      result.push({ ...cat, subCategories: nextSubs });
    }
  }

  return result;
}

/** Format bilingual scope label ("日常生活 Daily Life" -> "日常生活" in zh-CN, "Daily Life" in en). */
export function formatBilingualLabel(name: string, isZh: boolean): string {
  const trimmed = name.trim();
  const match = trimmed.match(/^([\u4e00-\u9fa5\s、&]+?)\s+([A-Za-z0-9].*)$/);
  if (!match) return trimmed;
  return isZh ? match[1].trim() : match[2].trim();
}
