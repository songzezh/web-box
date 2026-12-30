/**
 * @file Pure-function domain helpers for dev-only Resource Maintenance Mode:
 * immutable in-memory link deletion, empty category pruning, dirty-scope tracking,
 * URL query detection, and keyboard target guards. Zero browser storage usage.
 */
import type {
  ResourceCategory,
  ResourceLink,
  ResourceLinkStatus,
  ResourceScope,
  ResourceSubCategory,
  ResourceTertiaryCategory,
} from "../../../types/resource.ts";
import {
  extractDomain,
  normalizeBookmarkUrl,
  sanitizeHttpUrl,
  toKebabId,
} from "../../../utils/resourceBookmarkImporter.ts";

export interface LinkDeleteTarget {
  scopeId: string;
  categoryId: string;
  subCategoryId: string;
  tertiaryCategoryId?: string;
  linkId: string;
}

export type LinkStatusTarget = LinkDeleteTarget;

export interface AddResourceTarget {
  scopeId: string;
  categoryId: string;
  subCategoryId: string;
  tertiaryCategoryId?: string;
}

export interface AddResourceInput {
  title: string;
  url: string;
  description?: string;
  tags?: string[];
  techStack?: string[];
  toolType?: string;
}

export type AddLinkErrorCode =
  | "empty-title"
  | "invalid-url"
  | "target-not-found"
  | "tertiary-required"
  | "duplicate-in-category";

export interface EmptyCategoryTarget {
  scopeId: string;
  categoryId: string;
  subCategoryId?: string;
  tertiaryCategoryId?: string;
}

export type MaintenanceActionKind =
  | "add-link"
  | "delete-link"
  | "update-link-status"
  | "remove-empty-category"
  | "prune-empty-categories";

export interface MaintenanceUndoEntry {
  kind: MaintenanceActionKind;
  scopeIds: string[];
  label: string;
  addedLinksCount: number;
  removedLinksCount: number;
  updatedLinksCount: number;
  previousScopes: ResourceScope[];
}

/** Deep-clone an array of ResourceScope objects purely in memory. */
export function cloneScopes(scopes: readonly ResourceScope[]): ResourceScope[] {
  if (typeof structuredClone === "function") {
    return structuredClone(scopes) as ResourceScope[];
  }
  return JSON.parse(JSON.stringify(scopes)) as ResourceScope[];
}

/** Remove one or more link targets immutably from scopes. */
export function deleteLinksFromScopes(
  scopes: readonly ResourceScope[],
  targets: readonly LinkDeleteTarget[],
): {
  nextScopes: ResourceScope[];
  removedLinks: ResourceLink[];
  affectedScopeIds: string[];
  changed: boolean;
} {
  if (targets.length === 0) {
    return {
      nextScopes: scopes as ResourceScope[],
      removedLinks: [],
      affectedScopeIds: [],
      changed: false,
    };
  }

  const removedLinks: ResourceLink[] = [];
  const affectedSet = new Set<string>();
  let anyChanged = false;

  const nextScopes = scopes.map((scope) => {
    const scopeTargets = targets.filter((t) => t.scopeId === scope.id);
    if (scopeTargets.length === 0) return scope;

    let scopeChanged = false;
    const nextCategories: ResourceCategory[] = scope.categories.map((cat) => {
      const catTargets = scopeTargets.filter((t) => t.categoryId === cat.id);
      if (catTargets.length === 0) return cat;

      let catChanged = false;
      const nextSubs: ResourceSubCategory[] = cat.subCategories.map((sub) => {
        const subTargets = catTargets.filter((t) => t.subCategoryId === sub.id);
        if (subTargets.length === 0) return sub;

        let subChanged = false;
        let nextDirectLinks = sub.links;
        const directTargetIds = new Set(
          subTargets.filter((t) => !t.tertiaryCategoryId).map((t) => t.linkId),
        );

        if (directTargetIds.size > 0 && sub.links) {
          const kept: ResourceLink[] = [];
          for (const link of sub.links) {
            if (directTargetIds.has(link.id)) {
              removedLinks.push(link);
              subChanged = true;
            } else {
              kept.push(link);
            }
          }
          if (subChanged) {
            nextDirectLinks = kept;
          }
        }

        let nextTertiaries = sub.subCategories;
        const tertTargets = subTargets.filter((t) =>
          Boolean(t.tertiaryCategoryId),
        );
        if (tertTargets.length > 0 && sub.subCategories) {
          let tertListChanged = false;
          const mappedTerts: ResourceTertiaryCategory[] = sub.subCategories.map(
            (tert) => {
              const tertLinkIds = new Set(
                tertTargets
                  .filter((t) => t.tertiaryCategoryId === tert.id)
                  .map((t) => t.linkId),
              );
              if (tertLinkIds.size === 0) return tert;

              const kept: ResourceLink[] = [];
              let tertChanged = false;
              for (const link of tert.links) {
                if (tertLinkIds.has(link.id)) {
                  removedLinks.push(link);
                  tertChanged = true;
                } else {
                  kept.push(link);
                }
              }
              if (!tertChanged) return tert;
              tertListChanged = true;
              return { ...tert, links: kept };
            },
          );
          if (tertListChanged) {
            subChanged = true;
            nextTertiaries = mappedTerts;
          }
        }

        if (!subChanged) return sub;
        catChanged = true;
        return {
          ...sub,
          ...(nextDirectLinks !== undefined ? { links: nextDirectLinks } : {}),
          ...(nextTertiaries !== undefined
            ? { subCategories: nextTertiaries }
            : {}),
        };
      });

      if (!catChanged) return cat;
      scopeChanged = true;
      return { ...cat, subCategories: nextSubs };
    });

    if (!scopeChanged) return scope;
    anyChanged = true;
    affectedSet.add(scope.id);
    return { ...scope, categories: nextCategories };
  });

  return {
    nextScopes: anyChanged ? nextScopes : (scopes as ResourceScope[]),
    removedLinks,
    affectedScopeIds: Array.from(affectedSet),
    changed: anyChanged,
  };
}

/** Update a single link's lifecycle status immutably; omits `status` when restored to "active". */
export function updateLinkStatusInScopes(
  scopes: readonly ResourceScope[],
  target: LinkStatusTarget,
  nextStatus: ResourceLinkStatus,
): {
  nextScopes: ResourceScope[];
  updatedLink: ResourceLink | null;
  changed: boolean;
} {
  let updatedLink: ResourceLink | null = null;
  let changed = false;

  const applyStatus = (link: ResourceLink): ResourceLink => {
    const currentStatus: ResourceLinkStatus =
      link.status === "deprecated" ? "deprecated" : "active";
    if (currentStatus === nextStatus) {
      return link;
    }
    changed = true;
    if (nextStatus === "deprecated") {
      updatedLink = { ...link, status: "deprecated" };
      return updatedLink;
    }
    const nextLink = { ...link };
    delete nextLink.status;
    updatedLink = nextLink;
    return updatedLink;
  };

  const nextScopes = scopes.map((scope) => {
    if (scope.id !== target.scopeId) return scope;
    let scopeChanged = false;
    const nextCategories = scope.categories.map((cat) => {
      if (cat.id !== target.categoryId) return cat;
      let catChanged = false;
      const nextSubs = cat.subCategories.map((sub) => {
        if (sub.id !== target.subCategoryId) return sub;
        if (target.tertiaryCategoryId) {
          if (!sub.subCategories) return sub;
          let tertListChanged = false;
          const nextTerts = sub.subCategories.map((tert) => {
            if (tert.id !== target.tertiaryCategoryId) return tert;
            let tertChanged = false;
            const nextLinks = tert.links.map((link) => {
              if (link.id !== target.linkId) return link;
              const next = applyStatus(link);
              if (next !== link) tertChanged = true;
              return next;
            });
            if (!tertChanged) return tert;
            tertListChanged = true;
            return { ...tert, links: nextLinks };
          });
          if (!tertListChanged) return sub;
          catChanged = true;
          return { ...sub, subCategories: nextTerts };
        }

        if (!sub.links) return sub;
        let subChanged = false;
        const nextLinks = sub.links.map((link) => {
          if (link.id !== target.linkId) return link;
          const next = applyStatus(link);
          if (next !== link) subChanged = true;
          return next;
        });
        if (!subChanged) return sub;
        catChanged = true;
        return { ...sub, links: nextLinks };
      });
      if (!catChanged) return cat;
      scopeChanged = true;
      return { ...cat, subCategories: nextSubs };
    });
    if (!scopeChanged) return scope;
    return { ...scope, categories: nextCategories };
  });

  return {
    nextScopes: changed ? nextScopes : (scopes as ResourceScope[]),
    updatedLink,
    changed,
  };
}

export function isSubCategoryEmpty(sub: ResourceSubCategory): boolean {
  const directCount = sub.links?.length ?? 0;
  const tertCount = sub.subCategories?.length ?? 0;
  if (directCount > 0) return false;
  if (tertCount === 0) return true;
  return sub.subCategories!.every((t) => t.links.length === 0);
}

export function isCategoryEmpty(cat: ResourceCategory): boolean {
  return (
    cat.subCategories.length === 0 ||
    cat.subCategories.every((sub) => isSubCategoryEmpty(sub))
  );
}

/** Count empty tertiary, secondary, and primary categories in a scope. */
export function countEmptyCategoriesInScope(scope: ResourceScope): number {
  let count = 0;
  for (const cat of scope.categories) {
    if (cat.subCategories.length === 0) {
      count += 1;
      continue;
    }
    let allSubsEmpty = true;
    for (const sub of cat.subCategories) {
      const hasDirect = (sub.links?.length ?? 0) > 0;
      const tertiaries = sub.subCategories ?? [];
      let subHasAnyLink = hasDirect;
      for (const tert of tertiaries) {
        if (tert.links.length === 0) {
          count += 1;
        } else {
          subHasAnyLink = true;
        }
      }
      if (!subHasAnyLink && tertiaries.length === 0) {
        count += 1;
      }
      if (subHasAnyLink) {
        allSubsEmpty = false;
      }
    }
    if (allSubsEmpty && cat.subCategories.length > 0 && count === 0) {
      count += 1;
    }
  }
  return count;
}

/** Remove a specific empty tertiary, secondary, or primary category node. */
export function removeEmptyCategoryNode(
  scopes: readonly ResourceScope[],
  target: EmptyCategoryTarget,
): {
  nextScopes: ResourceScope[];
  removedName: string;
  changed: boolean;
} {
  let removedName = "";
  let changed = false;

  const nextScopes = scopes.map((scope) => {
    if (scope.id !== target.scopeId) return scope;

    // Case 1: Remove empty primary category
    if (!target.subCategoryId && !target.tertiaryCategoryId) {
      const nextCats = scope.categories.filter((cat) => {
        if (cat.id === target.categoryId && isCategoryEmpty(cat)) {
          removedName = cat.name;
          changed = true;
          return false;
        }
        return true;
      });
      return changed ? { ...scope, categories: nextCats } : scope;
    }

    const nextCats = scope.categories.map((cat) => {
      if (cat.id !== target.categoryId) return cat;

      // Case 2: Remove empty subcategory
      if (target.subCategoryId && !target.tertiaryCategoryId) {
        const nextSubs = cat.subCategories.filter((sub) => {
          if (sub.id === target.subCategoryId && isSubCategoryEmpty(sub)) {
            removedName = sub.name;
            changed = true;
            return false;
          }
          return true;
        });
        return changed ? { ...cat, subCategories: nextSubs } : cat;
      }

      // Case 3: Remove empty tertiary category
      const nextSubs = cat.subCategories.map((sub) => {
        if (sub.id !== target.subCategoryId || !sub.subCategories) return sub;
        const nextTerts = sub.subCategories.filter((tert) => {
          if (
            tert.id === target.tertiaryCategoryId &&
            tert.links.length === 0
          ) {
            removedName = tert.name;
            changed = true;
            return false;
          }
          return true;
        });
        if (!changed) return sub;
        const updatedSub: ResourceSubCategory = { ...sub };
        if (nextTerts.length > 0) {
          updatedSub.subCategories = nextTerts;
        } else {
          delete updatedSub.subCategories;
        }
        return updatedSub;
      });

      return changed ? { ...cat, subCategories: nextSubs } : cat;
    });

    return changed ? { ...scope, categories: nextCats } : scope;
  });

  return {
    nextScopes: changed ? nextScopes : (scopes as ResourceScope[]),
    removedName,
    changed,
  };
}

/** Prune all empty tertiary, secondary, and primary categories within a scope. */
export function pruneEmptyCategoriesInScope(
  scopes: readonly ResourceScope[],
  scopeId: string,
): {
  nextScopes: ResourceScope[];
  removedCount: number;
  changed: boolean;
} {
  let removedCount = 0;

  const nextScopes = scopes.map((scope) => {
    if (scope.id !== scopeId) return scope;

    const nextCats: ResourceCategory[] = [];
    for (const cat of scope.categories) {
      const nextSubs: ResourceSubCategory[] = [];
      for (const sub of cat.subCategories) {
        let nextTerts: ResourceTertiaryCategory[] | undefined;
        if (sub.subCategories) {
          const keptTerts = sub.subCategories.filter((t) => {
            if (t.links.length === 0) {
              removedCount += 1;
              return false;
            }
            return true;
          });
          nextTerts = keptTerts.length > 0 ? keptTerts : undefined;
        }

        const hasDirect = (sub.links?.length ?? 0) > 0;
        const hasTerts = (nextTerts?.length ?? 0) > 0;
        if (!hasDirect && !hasTerts) {
          removedCount += 1;
          continue;
        }

        const updatedSub: ResourceSubCategory = {
          id: sub.id,
          name: sub.name,
          ...(sub.axis ? { axis: sub.axis } : {}),
          ...(sub.links !== undefined ? { links: sub.links } : {}),
          ...(nextTerts ? { subCategories: nextTerts } : {}),
        };
        nextSubs.push(updatedSub);
      }

      if (nextSubs.length === 0) {
        removedCount += 1;
        continue;
      }
      nextCats.push({ ...cat, subCategories: nextSubs });
    }

    if (removedCount === 0) return scope;
    return { ...scope, categories: nextCats };
  });

  return {
    nextScopes: removedCount > 0 ? nextScopes : (scopes as ResourceScope[]),
    removedCount,
    changed: removedCount > 0,
  };
}

/** Compute which scope IDs have diverged from their on-disk baseline. */
export function getDirtyScopeIds(
  currentScopes: readonly ResourceScope[],
  baselineScopes: readonly ResourceScope[],
): string[] {
  const baselineById = new Map(baselineScopes.map((s) => [s.id, s]));
  const dirty: string[] = [];
  for (const scope of currentScopes) {
    const base = baselineById.get(scope.id);
    if (!base || JSON.stringify(scope) !== JSON.stringify(base)) {
      dirty.push(scope.id);
    }
  }
  return dirty;
}

/** Check whether `?maintain=1` is present in either location.search or location.hash. */
export function shouldEnableMaintainFromUrl(
  search: string,
  hash: string,
): boolean {
  const checkParams = (raw: string): boolean => {
    if (!raw) return false;
    const queryIndex = raw.indexOf("?");
    const queryStr = queryIndex >= 0 ? raw.slice(queryIndex + 1) : raw;
    const params = new URLSearchParams(queryStr);
    return params.get("maintain") === "1";
  };

  return checkParams(search) || (hash.includes("?") && checkParams(hash));
}

/** Avoid hijacking shortcuts when focus is inside an editable form element. */
export function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== "object") return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  if (el.isContentEditable) return true;
  const tag = el.tagName?.toUpperCase();
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

/** Parse a comma-separated string (EN/ZH commas) into a deduplicated, trimmed array. */
export function parseCommaSeparatedList(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(/[,，]/)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

/** Collect all existing link IDs inside a scope. */
export function collectScopeLinkIds(scope: ResourceScope): Set<string> {
  const ids = new Set<string>();
  for (const cat of scope.categories) {
    for (const sub of cat.subCategories) {
      for (const link of sub.links ?? []) ids.add(link.id);
      for (const tert of sub.subCategories ?? []) {
        for (const link of tert.links) ids.add(link.id);
      }
    }
  }
  return ids;
}

/** Generate a unique kebab-case link ID matching the scope's existing naming convention. */
export function generateUniqueLinkId(
  scope: ResourceScope,
  title: string,
  url: string,
): string {
  const existingIds = collectScopeLinkIds(scope);
  let prefix = `${scope.id}-link`;
  const firstId = existingIds.values().next().value as string | undefined;
  if (firstId) {
    const match = firstId.match(/^([a-z0-9-]+-link)-/i);
    if (match) {
      prefix = match[1];
    }
  }

  const domainSlug = toKebabId(extractDomain(url), "site");
  const slug = toKebabId(title, domainSlug);
  const base = `${prefix}-${slug}`;
  if (!existingIds.has(base)) return base;

  let suffix = 2;
  while (existingIds.has(`${base}-${suffix}`)) {
    suffix += 1;
  }
  return `${base}-${suffix}`;
}

/** Inspect whether a normalized URL already exists in the target category or elsewhere in the scope. */
export function findDuplicateUrlMatches(
  scope: ResourceScope,
  rawUrl: string,
  target?: {
    categoryId?: string;
    subCategoryId?: string;
    tertiaryCategoryId?: string;
  },
): {
  validUrl: string | null;
  inTargetCategory: boolean;
  sameScopePaths: string[];
} {
  const validUrl = sanitizeHttpUrl(rawUrl);
  if (!validUrl) {
    return { validUrl: null, inTargetCategory: false, sameScopePaths: [] };
  }
  const targetNorm = normalizeBookmarkUrl(validUrl);
  let inTargetCategory = false;
  const sameScopePaths: string[] = [];

  for (const cat of scope.categories) {
    for (const sub of cat.subCategories) {
      for (const link of sub.links ?? []) {
        if (normalizeBookmarkUrl(link.url) === targetNorm) {
          const isTarget =
            target?.categoryId === cat.id &&
            target?.subCategoryId === sub.id &&
            !target?.tertiaryCategoryId;
          if (isTarget) {
            inTargetCategory = true;
          } else {
            sameScopePaths.push(`${cat.name} / ${sub.name}`);
          }
        }
      }
      for (const tert of sub.subCategories ?? []) {
        for (const link of tert.links) {
          if (normalizeBookmarkUrl(link.url) === targetNorm) {
            const isTarget =
              target?.categoryId === cat.id &&
              target?.subCategoryId === sub.id &&
              target?.tertiaryCategoryId === tert.id;
            if (isTarget) {
              inTargetCategory = true;
            } else {
              sameScopePaths.push(`${cat.name} / ${sub.name} / ${tert.name}`);
            }
          }
        }
      }
    }
  }

  return { validUrl, inTargetCategory, sameScopePaths };
}

/** Add a validated, deduplicated ResourceLink immutably into the target category/subcategory/tertiary. */
export function addLinkToScopes(
  scopes: readonly ResourceScope[],
  target: AddResourceTarget,
  input: AddResourceInput,
):
  | { ok: true; nextScopes: ResourceScope[]; addedLink: ResourceLink }
  | { ok: false; errorCode: AddLinkErrorCode } {
  const title = input.title.trim();
  if (!title) {
    return { ok: false, errorCode: "empty-title" };
  }

  const safeUrl = sanitizeHttpUrl(input.url);
  if (!safeUrl) {
    return { ok: false, errorCode: "invalid-url" };
  }

  const scope = scopes.find((s) => s.id === target.scopeId);
  if (!scope) return { ok: false, errorCode: "target-not-found" };

  const cat = scope.categories.find((c) => c.id === target.categoryId);
  if (!cat) return { ok: false, errorCode: "target-not-found" };

  const sub = cat.subCategories.find((s) => s.id === target.subCategoryId);
  if (!sub) return { ok: false, errorCode: "target-not-found" };

  const hasTertiaries = Boolean(sub.subCategories && sub.subCategories.length > 0);
  if (hasTertiaries) {
    if (!target.tertiaryCategoryId) {
      return { ok: false, errorCode: "tertiary-required" };
    }
    const tert = sub.subCategories!.find((t) => t.id === target.tertiaryCategoryId);
    if (!tert) {
      return { ok: false, errorCode: "target-not-found" };
    }
  }

  const dupCheck = findDuplicateUrlMatches(scope, safeUrl, {
    categoryId: target.categoryId,
    subCategoryId: target.subCategoryId,
    tertiaryCategoryId: hasTertiaries ? target.tertiaryCategoryId : undefined,
  });
  if (dupCheck.inTargetCategory) {
    return { ok: false, errorCode: "duplicate-in-category" };
  }

  const description = input.description?.trim();
  const tags = (input.tags ?? []).map((t) => t.trim()).filter(Boolean);
  const techStack = (input.techStack ?? []).map((t) => t.trim()).filter(Boolean);
  const toolType = input.toolType?.trim();

  // Build link in canonical key order, omitting empty optional fields
  const addedLink: ResourceLink = {
    id: generateUniqueLinkId(scope, title, safeUrl),
    title,
    url: safeUrl,
    ...(description ? { description } : {}),
    ...(tags.length > 0 ? { tags } : {}),
    ...(techStack.length > 0 ? { techStack } : {}),
    ...(toolType ? { toolType } : {}),
  };

  const nextScopes = scopes.map((s) => {
    if (s.id !== target.scopeId) return s;
    return {
      ...s,
      categories: s.categories.map((c) => {
        if (c.id !== target.categoryId) return c;
        return {
          ...c,
          subCategories: c.subCategories.map((sc) => {
            if (sc.id !== target.subCategoryId) return sc;
            if (hasTertiaries && sc.subCategories) {
              return {
                ...sc,
                subCategories: sc.subCategories.map((t) =>
                  t.id === target.tertiaryCategoryId
                    ? { ...t, links: [...t.links, addedLink] }
                    : t,
                ),
              };
            }
            return {
              ...sc,
              links: [...(sc.links ?? []), addedLink],
            };
          }),
        };
      }),
    };
  });

  return { ok: true, nextScopes, addedLink };
}
