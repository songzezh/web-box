/**
 * @file Pure-function domain helpers for the Usage-Scope Resource Workbench:
 * scope-level & cross-scope fuzzy search (including optional level-3 categories)
 * with normalized URL deduplication, deterministic domain monogram badges,
 * and bilingual label formatting.
 */
import type {
  EnrichedScopeLink,
  ResourceCategory,
  ResourceLink,
  ResourceScope,
  ResourceScopePathBadge,
  ResourceSubCategory,
  ResourceTertiaryCategory,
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

/** Derive a deterministic monogram and color index locally from domain/title. */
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

/** Check whether a link and its hierarchy context (up to optional level-3) match query tokens. */
export function matchesScopeQuery(
  entry: {
    link: ResourceLink;
    scopeName: string;
    categoryName: string;
    subCategoryName: string;
    tertiaryCategoryName?: string;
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
    ...(entry.link.techStack ?? []),
    entry.link.toolType ?? "",
    entry.link.status === "deprecated" ? "deprecated 废弃" : "",
    entry.scopeName,
    entry.categoryName,
    entry.subCategoryName,
    entry.tertiaryCategoryName ?? "",
  ]
    .join(" ")
    .toLowerCase();

  return tokens.every((token) => haystack.includes(token));
}

/**
 * Search across multiple ResourceScopes (including optional level-3 subcategories),
 * deduplicating links by normalized URL and collecting all provenance paths.
 */
export function searchDeduplicatedScopes(
  scopes: readonly ResourceScope[],
  rawQuery: string,
): EnrichedScopeLink[] {
  const map = new Map<string, EnrichedScopeLink>();

  const visitLink = (
    link: ResourceLink,
    ctx: {
      scope: ResourceScope;
      cat: ResourceCategory;
      sub: ResourceSubCategory;
      tert?: ResourceTertiaryCategory;
    },
  ) => {
    if (
      rawQuery.trim() &&
      !matchesScopeQuery(
        {
          link,
          scopeName: ctx.scope.name,
          categoryName: ctx.cat.name,
          subCategoryName: ctx.sub.name,
          tertiaryCategoryName: ctx.tert?.name,
        },
        rawQuery,
      )
    ) {
      return;
    }

    const norm = normalizeBookmarkUrl(link.url);
    const badge: ResourceScopePathBadge = {
      scopeId: ctx.scope.id,
      scopeName: ctx.scope.name,
      categoryId: ctx.cat.id,
      categoryName: ctx.cat.name,
      subCategoryId: ctx.sub.id,
      subCategoryName: ctx.sub.name,
      ...(ctx.tert
        ? {
            tertiaryCategoryId: ctx.tert.id,
            tertiaryCategoryName: ctx.tert.name,
          }
        : {}),
    };

    const existing = map.get(norm);
    if (existing) {
      const dup = existing.paths.some(
        (p) =>
          p.scopeId === badge.scopeId &&
          p.categoryId === badge.categoryId &&
          p.subCategoryId === badge.subCategoryId &&
          p.tertiaryCategoryId === badge.tertiaryCategoryId,
      );
      if (!dup) existing.paths.push(badge);
    } else {
      map.set(norm, {
        link,
        normalizedUrl: norm,
        scopeId: ctx.scope.id,
        scopeName: ctx.scope.name,
        categoryId: ctx.cat.id,
        categoryName: ctx.cat.name,
        subCategoryId: ctx.sub.id,
        subCategoryName: ctx.sub.name,
        ...(ctx.tert
          ? {
              tertiaryCategoryId: ctx.tert.id,
              tertiaryCategoryName: ctx.tert.name,
            }
          : {}),
        paths: [badge],
      });
    }
  };

  for (const scope of scopes) {
    for (const cat of scope.categories) {
      for (const sub of cat.subCategories) {
        for (const link of sub.links ?? []) {
          visitLink(link, { scope, cat, sub });
        }
        for (const tert of sub.subCategories ?? []) {
          for (const link of tert.links) {
            visitLink(link, { scope, cat, sub, tert });
          }
        }
      }
    }
  }

  return Array.from(map.values()).sort(
    (a, b) =>
      Number(a.link.status === "deprecated") -
      Number(b.link.status === "deprecated"),
  );
}

/** Stably sort links so active entries appear first and deprecated entries appear last. */
export function sortLinksWithDeprecatedLast(
  links: readonly ResourceLink[],
): ResourceLink[] {
  return links
    .slice()
    .sort(
      (a, b) =>
        Number(a.status === "deprecated") - Number(b.status === "deprecated"),
    );
}

/** Collect unique techStack & toolType facet options sorted by frequency descending. */
export function collectFacetOptions(categories: readonly ResourceCategory[]): {
  techStacks: string[];
  toolTypes: string[];
} {
  const stackCounts = new Map<string, number>();
  const typeCounts = new Map<string, number>();

  const record = (link: ResourceLink) => {
    for (const s of link.techStack ?? []) {
      const trimmed = s.trim();
      if (!trimmed || trimmed === "General") continue;
      stackCounts.set(trimmed, (stackCounts.get(trimmed) ?? 0) + 1);
    }
    const tt = link.toolType?.trim();
    if (tt) {
      typeCounts.set(tt, (typeCounts.get(tt) ?? 0) + 1);
    }
  };

  for (const cat of categories) {
    for (const sub of cat.subCategories) {
      for (const l of sub.links ?? []) record(l);
      for (const t of sub.subCategories ?? []) {
        for (const l of t.links) record(l);
      }
    }
  }

  const sortByFreq = (map: Map<string, number>) =>
    Array.from(map.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([key]) => key);

  return {
    techStacks: sortByFreq(stackCounts),
    toolTypes: sortByFreq(typeCounts),
  };
}

/** Filter a single scope's category tree (supporting optional level-3 & techStack/toolType facets). */
export function filterScopeCategories(
  scope: ResourceScope,
  options: {
    query: string;
    selectedCategoryId?: string | null;
    selectedSubCategoryId?: string | null;
    selectedTertiaryCategoryId?: string | null;
    selectedTechStack?: string;
    selectedToolType?: string;
  },
): ResourceCategory[] {
  const {
    query,
    selectedCategoryId,
    selectedSubCategoryId,
    selectedTertiaryCategoryId,
    selectedTechStack,
    selectedToolType,
  } = options;
  const hasFilter =
    Boolean(query.trim()) ||
    Boolean(selectedCategoryId) ||
    Boolean(selectedSubCategoryId) ||
    Boolean(selectedTertiaryCategoryId) ||
    Boolean(selectedTechStack) ||
    Boolean(selectedToolType);

  const matchesFacets = (link: ResourceLink): boolean => {
    if (
      selectedTechStack &&
      !(link.techStack ?? []).includes(selectedTechStack)
    ) {
      return false;
    }
    if (selectedToolType && link.toolType !== selectedToolType) {
      return false;
    }
    return true;
  };

  const result: ResourceCategory[] = [];

  for (const cat of scope.categories) {
    if (selectedCategoryId && cat.id !== selectedCategoryId) continue;

    const nextSubs: ResourceSubCategory[] = [];
    for (const sub of cat.subCategories) {
      if (selectedSubCategoryId && sub.id !== selectedSubCategoryId) continue;

      const hasTertiaries = Boolean(sub.subCategories && sub.subCategories.length > 0);

      // Direct links (hidden if user explicitly selected a tertiary category)
      const directLinks =
        selectedTertiaryCategoryId || !sub.links
          ? undefined
          : sortLinksWithDeprecatedLast(
              sub.links.filter(
                (link) =>
                  matchesFacets(link) &&
                  (!query.trim() ||
                    matchesScopeQuery(
                      {
                        link,
                        scopeName: scope.name,
                        categoryName: cat.name,
                        subCategoryName: sub.name,
                      },
                      query,
                    )),
              ),
            );

      // Optional level-3 subcategories
      let nextTertiaries: ResourceTertiaryCategory[] | undefined;
      if (hasTertiaries && sub.subCategories) {
        const filteredTerts: ResourceTertiaryCategory[] = [];
        for (const tert of sub.subCategories) {
          if (selectedTertiaryCategoryId && tert.id !== selectedTertiaryCategoryId) {
            continue;
          }
          const nextTertLinks = sortLinksWithDeprecatedLast(
            tert.links.filter(
              (link) =>
                matchesFacets(link) &&
                (!query.trim() ||
                  matchesScopeQuery(
                    {
                      link,
                      scopeName: scope.name,
                      categoryName: cat.name,
                      subCategoryName: sub.name,
                      tertiaryCategoryName: tert.name,
                    },
                    query,
                  )),
            ),
          );
          if (nextTertLinks.length > 0 || !hasFilter) {
            filteredTerts.push({ ...tert, links: nextTertLinks });
          }
        }
        nextTertiaries = filteredTerts;
      }

      const totalMatched =
        (directLinks?.length ?? 0) +
        (nextTertiaries?.reduce((sum, t) => sum + t.links.length, 0) ?? 0);

      if (totalMatched > 0 || !hasFilter) {
        const entry: ResourceSubCategory = {
          id: sub.id,
          name: sub.name,
          ...(sub.axis ? { axis: sub.axis } : {}),
          ...(directLinks && (directLinks.length > 0 || !hasTertiaries)
            ? { links: directLinks }
            : {}),
          ...(nextTertiaries && nextTertiaries.length > 0
            ? { subCategories: nextTertiaries }
            : {}),
        };
        nextSubs.push(entry);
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
