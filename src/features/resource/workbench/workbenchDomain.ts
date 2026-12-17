/**
 * @file Pure-function domain logic for the in-memory Resource workbench:
 * cross-collection fuzzy search with URL deduplication, deterministic domain badges
 * (zero third-party favicon requests), and immutable in-memory CRUD mutations.
 *
 * 纯内存资源工作台领域逻辑：跨场景模糊搜索与 URL 去重、确定性字母配色徽标（零第三方 Favicon 请求）
 * 以及不可变内存增删改辅助函数。
 */
import type {
  EnrichedResourceLink,
  ResourceCategory,
  ResourceCollection,
  ResourceLink,
  ResourcePathBadge,
  ResourceSubCategory,
} from "../../../types/resource.ts";
import {
  extractDomain,
  normalizeBookmarkUrl,
  sanitizeHttpUrl,
} from "../../../utils/chromeBookmarkCodec.ts";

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
 * Derive a deterministic monogram and color index from domain/title without
 * making any external network or favicon requests.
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

/** Check whether a link + its hierarchy context matches a fuzzy search query (space-separated tokens). */
export function matchesResourceQuery(
  entry: {
    link: ResourceLink;
    collectionName: string;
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
    entry.collectionName,
    entry.categoryName,
    entry.subCategoryName,
  ]
    .join(" ")
    .toLowerCase();

  return tokens.every((token) => haystack.includes(token));
}

/**
 * Flatten and deduplicate links across the supplied collections by normalized URL,
 * attaching all matching collection/category/subcategory paths to each deduplicated item.
 */
export function searchDeduplicatedLinks(
  collections: readonly ResourceCollection[],
  rawQuery: string,
  pinnedOnly = false,
  pinnedUrls?: ReadonlySet<string>,
): EnrichedResourceLink[] {
  const map = new Map<string, EnrichedResourceLink>();

  for (const col of collections) {
    for (const cat of col.categories) {
      for (const sub of cat.subCategories) {
        for (const link of sub.links) {
          const norm = normalizeBookmarkUrl(link.url);
          if (pinnedOnly && (!pinnedUrls || !pinnedUrls.has(norm))) {
            continue;
          }
          if (
            rawQuery.trim() &&
            !matchesResourceQuery(
              {
                link,
                collectionName: col.name,
                categoryName: cat.name,
                subCategoryName: sub.name,
              },
              rawQuery,
            )
          ) {
            continue;
          }

          const pathBadge: ResourcePathBadge = {
            collectionId: col.id,
            collectionName: col.name,
            categoryId: cat.id,
            categoryName: cat.name,
            subCategoryId: sub.id,
            subCategoryName: sub.name,
          };

          const existing = map.get(norm);
          if (existing) {
            const dupPath = existing.paths.some(
              (p) =>
                p.collectionId === pathBadge.collectionId &&
                p.categoryId === pathBadge.categoryId &&
                p.subCategoryId === pathBadge.subCategoryId,
            );
            if (!dupPath) {
              existing.paths.push(pathBadge);
            }
          } else {
            map.set(norm, {
              link,
              normalizedUrl: norm,
              collectionId: col.id,
              collectionName: col.name,
              categoryId: cat.id,
              categoryName: cat.name,
              subCategoryId: sub.id,
              subCategoryName: sub.name,
              paths: [pathBadge],
            });
          }
        }
      }
    }
  }

  return Array.from(map.values());
}

/** Filter collections while preserving hierarchy; omits empty subcategories/categories when filtering. */
export function filterCollectionTree(
  collections: readonly ResourceCollection[],
  options: {
    query: string;
    selectedCategoryId?: string | null;
    selectedSubCategoryId?: string | null;
    pinnedOnly?: boolean;
    pinnedUrls?: ReadonlySet<string>;
  },
): ResourceCollection[] {
  const { query, selectedCategoryId, selectedSubCategoryId, pinnedOnly, pinnedUrls } =
    options;
  const hasFilter =
    Boolean(query.trim()) ||
    Boolean(selectedCategoryId) ||
    Boolean(selectedSubCategoryId) ||
    Boolean(pinnedOnly);

  const result: ResourceCollection[] = [];

  for (const col of collections) {
    const nextCategories: ResourceCategory[] = [];
    for (const cat of col.categories) {
      if (selectedCategoryId && cat.id !== selectedCategoryId) continue;

      const nextSubs: ResourceSubCategory[] = [];
      for (const sub of cat.subCategories) {
        if (selectedSubCategoryId && sub.id !== selectedSubCategoryId) continue;

        const nextLinks = sub.links.filter((link) => {
          if (pinnedOnly) {
            const norm = normalizeBookmarkUrl(link.url);
            if (!pinnedUrls?.has(norm)) return false;
          }
          if (query.trim()) {
            return matchesResourceQuery(
              {
                link,
                collectionName: col.name,
                categoryName: cat.name,
                subCategoryName: sub.name,
              },
              query,
            );
          }
          return true;
        });

        if (nextLinks.length > 0 || !hasFilter) {
          nextSubs.push({ ...sub, links: nextLinks });
        }
      }

      if (nextSubs.length > 0 || !hasFilter) {
        nextCategories.push({ ...cat, subCategories: nextSubs });
      }
    }

    if (nextCategories.length > 0 || !hasFilter) {
      result.push({ ...col, categories: nextCategories });
    }
  }

  return result;
}

export interface UpsertResourceInput {
  collectionId: string;
  categoryId?: string;
  newCategoryName?: string;
  subCategoryId?: string;
  newSubCategoryName?: string;
  linkId?: string;
  title: string;
  url: string;
  description?: string;
  tags?: string[];
}

function makeRuntimeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

/** Add or update a resource link in memory, creating a new category/subcategory when requested. */
export function upsertResourceInCollections(
  collections: readonly ResourceCollection[],
  input: UpsertResourceInput,
): { collections: ResourceCollection[]; error?: string } {
  const safeUrl = sanitizeHttpUrl(input.url);
  if (!safeUrl) {
    return { collections: [...collections], error: "INVALID_URL" };
  }
  const cleanTitle = input.title.trim();
  if (!cleanTitle) {
    return { collections: [...collections], error: "INVALID_TITLE" };
  }

  const next = collections.map((col) => {
    // First remove old entry if we are moving an existing link across collections/categories
    const strippedCategories = input.linkId
      ? col.categories.map((cat) => ({
          ...cat,
          subCategories: cat.subCategories.map((sub) => ({
            ...sub,
            links: sub.links.filter((l) => l.id !== input.linkId),
          })),
        }))
      : col.categories;

    if (col.id !== input.collectionId) {
      return input.linkId ? { ...col, categories: strippedCategories } : col;
    }

    const categories = strippedCategories.map((cat) => ({
      ...cat,
      subCategories: cat.subCategories.map((sub) => ({
        ...sub,
        links: [...sub.links],
      })),
    }));

    let targetCategory = input.categoryId
      ? categories.find((c) => c.id === input.categoryId)
      : undefined;

    if (!targetCategory) {
      const catName =
        input.newCategoryName?.trim() ||
        `${String(categories.length).padStart(2, "0")} - 自定义 Custom`;
      const orderMatch = catName.match(/^(\d{2})\s*[-–—]/);
      targetCategory = {
        id: makeRuntimeId(`${col.id}-cat`),
        order: orderMatch ? orderMatch[1] : String(categories.length).padStart(2, "0"),
        name: catName,
        subCategories: [],
      };
      categories.push(targetCategory);
    }

    let targetSub = input.subCategoryId
      ? targetCategory.subCategories.find((s) => s.id === input.subCategoryId)
      : undefined;

    if (!targetSub) {
      const subName = input.newSubCategoryName?.trim() || "常用 General";
      targetSub = {
        id: makeRuntimeId(`${col.id}-sub`),
        name: subName,
        links: [],
      };
      targetCategory.subCategories.push(targetSub);
    }

    const linkObj: ResourceLink = {
      id: input.linkId ?? makeRuntimeId(`${col.id}-link`),
      title: cleanTitle,
      url: safeUrl,
      ...(input.description?.trim()
        ? { description: input.description.trim() }
        : {}),
      ...(input.tags && input.tags.length > 0 ? { tags: input.tags } : {}),
      addedAt: Math.floor(Date.now() / 1000),
    };

    targetSub.links.unshift(linkObj);
    return { ...col, categories };
  });

  return { collections: next };
}

/** Delete a resource link by ID from all collections in memory. */
export function deleteResourceFromCollections(
  collections: readonly ResourceCollection[],
  linkId: string,
): ResourceCollection[] {
  return collections.map((col) => ({
    ...col,
    categories: col.categories.map((cat) => ({
      ...cat,
      subCategories: cat.subCategories.map((sub) => ({
        ...sub,
        links: sub.links.filter((link) => link.id !== linkId),
      })),
    })),
  }));
}

/** Format a compact localized collection label (prefers Chinese in zh-CN and English in en). */
export function formatBilingualLabel(name: string, isZh: boolean): string {
  const trimmed = name.trim();
  // Match patterns like "日常生活 Daily Life" or "软件工程师 Software Engineer"
  const match = trimmed.match(/^([\u4e00-\u9fa5\s、&]+?)\s+([A-Za-z0-9].*)$/);
  if (!match) return trimmed;
  return isZh ? match[1].trim() : match[2].trim();
}
