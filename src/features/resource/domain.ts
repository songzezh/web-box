import { localizedName, normalizeUrl } from "./bookmarkParser.ts";
import type { Library, ParsedBookmarks, Resource, Tag } from "./types.ts";
export const uid = () => crypto.randomUUID();
export const now = () => new Date().toISOString();
/** Stable URL/path IDs encode the full identity rather than a collision-prone short hash. */
export const stableId = (prefix: string, value: string) =>
  prefix + encodeURIComponent(value);
export function descendants(db: Library, id: string): Set<string> {
  const found = new Set([id]);
  let size = 0;
  while (size !== found.size) {
    size = found.size;
    db.categories.forEach((c) => {
      if (c.parentId && found.has(c.parentId)) found.add(c.id);
    });
  }
  return found;
}
export function importBookmarks(
  input: Library,
  parsed: ParsedBookmarks,
  spaceId: string,
  file: string,
  strategy: "merge" | "skip" = "merge",
) {
  const db = structuredClone(input);
  const summary = {
    total: parsed.total,
    added: 0,
    duplicates: 0,
    invalid: parsed.invalid,
  };
  if (!db.spaces.some((s) => s.id === spaceId))
    throw new Error("Unknown space");
  const root = parsed.folders.filter((f) => f.path.length === 1);
  const stripRoot =
    root.length === 1 &&
    /^(Software Engineer(?:ing)?|Photographer|Photography|Daily Life)$/i.test(
      root[0].path[0],
    );
  const category = (original: string[]) => {
    const path = stripRoot ? original.slice(1) : [...original];
    if (!path.length) path.push("Inbox");
    let parentId: string | null = null;
    path.forEach((name, i) => {
      const label = localizedName(name);
      const existing = db.categories.find(
        (c) =>
          c.spaceId === spaceId &&
          c.parentId === parentId &&
          c.name.en.toLowerCase() === label.en.toLowerCase(),
      );
      const id =
        existing?.id ??
        stableId(
          "cat:",
          JSON.stringify([
            spaceId,
            ...path.slice(0, i + 1).map((x) => localizedName(x).en),
          ]),
        );
      const folderPath = stripRoot
        ? [root[0].path[0], ...path.slice(0, i + 1)]
        : path.slice(0, i + 1);
      const folder = parsed.folders.find(
        (f) => JSON.stringify(f.path) === JSON.stringify(folderPath),
      );
      if (!existing)
        db.categories.push({
          id,
          spaceId,
          parentId,
          name: label,
          order: db.categories.filter(
            (c) => c.spaceId === spaceId && c.parentId === parentId,
          ).length,
          modifiedAt: folder?.modifiedAt,
          createdAt: folder?.addedAt,
        });
      parentId = id;
    });
    return parentId!;
  };
  parsed.folders.forEach((f) => {
    if (!(stripRoot && f.path.length === 1)) category(f.path);
  });
  for (const bookmark of parsed.bookmarks) {
    const normalized = normalizeUrl(bookmark.url);
    if (!normalized) {
      summary.invalid++;
      continue;
    }
    let resource = db.resources.find(
      (r) => r.url && normalizeUrl(r.url) === normalized,
    );
    if (resource) {
      summary.duplicates++;
      if (strategy === "skip") continue;
    } else {
      resource = {
        id: stableId("url:", normalized),
        title: bookmark.title,
        url: bookmark.url,
        description: "",
        type: "website",
        status: "active",
        createdAt: bookmark.addedAt ?? now(),
        updatedAt: now(),
        visitCount: 0,
      };
      db.resources.push(resource);
      summary.added++;
    }
    const categoryId = category(bookmark.path);
    if (
      !db.categoryRelations.some(
        (r) => r.resourceId === resource.id && r.categoryId === categoryId,
      )
    )
      db.categoryRelations.push({
        resourceId: resource.id,
        categoryId,
        order: db.categoryRelations.length,
      });
    const id = stableId(
      "source:",
      JSON.stringify([
        file,
        bookmark.path,
        bookmark.title,
        bookmark.url,
        bookmark.addedAt,
      ]),
    );
    if (!db.sources.some((s) => s.id === id))
      db.sources.push({
        id,
        resourceId: resource.id,
        sourceType: "imported",
        sourceFile: file,
        originalTitle: bookmark.title,
        originalUrl: bookmark.url,
        originalPath: bookmark.path,
        originalAddedAt: bookmark.addedAt,
        ...(bookmark.icon ? { originalIcon: bookmark.icon } : {}),
      });
  }
  return { db, summary };
}
export function removeResources(db: Library, ids: string[]) {
  const set = new Set(ids);
  db.resources = db.resources.filter((r) => !set.has(r.id));
  db.categoryRelations = db.categoryRelations.filter(
    (r) => !set.has(r.resourceId),
  );
  db.tagRelations = db.tagRelations.filter((r) => !set.has(r.resourceId));
  db.collectionRelations = db.collectionRelations.filter(
    (r) => !set.has(r.resourceId),
  );
  db.sources = db.sources.filter((r) => !set.has(r.resourceId));
  db.favorites = db.favorites.filter(
    (f) => f.entityType !== "resource" || !set.has(f.entityId),
  );
}
export function removeCategory(db: Library, id: string) {
  const ids = descendants(db, id);
  db.categories = db.categories.filter((c) => !ids.has(c.id));
  db.categoryRelations = db.categoryRelations.filter(
    (r) => !ids.has(r.categoryId),
  );
}
export function removeCollection(db: Library, id: string) {
  db.collections = db.collections.filter((c) => c.id !== id);
  db.collectionRelations = db.collectionRelations.filter(
    (r) => r.collectionId !== id,
  );
}
export function ensureTag(db: Library, name: string): Tag {
  name = name.trim().replace(/\s+/g, " ");
  if (!name) throw new Error("Empty tag");
  const normalizedName = name.toLowerCase();
  let tag = db.tags.find((t) => t.normalizedName === normalizedName);
  if (!tag) {
    tag = { id: uid(), name, normalizedName, createdAt: now() };
    db.tags.push(tag);
  }
  return tag;
}
export function mergeTags(db: Library, from: string, into: string) {
  if (from === into || !db.tags.some((t) => t.id === into)) return;
  db.tagRelations.forEach((r) => {
    if (r.tagId === from) r.tagId = into;
  });
  db.tagRelations = db.tagRelations.filter(
    (r, i, a) =>
      a.findIndex(
        (x) => x.resourceId === r.resourceId && x.tagId === r.tagId,
      ) === i,
  );
  db.tags = db.tags.filter((t) => t.id !== from);
}
export interface Filters {
  q?: string;
  space?: string;
  category?: string;
  tags?: string[];
  tagMode?: string;
  collection?: string;
  type?: string;
  status?: string;
  source?: string;
  favorite?: boolean;
  recent?: boolean;
  sort?: string;
}
export function filterResources(db: Library, f: Filters): Resource[] {
  const cats = f.category ? descendants(db, f.category) : undefined;
  const results = db.resources.filter((r) => {
    const categoryIds = db.categoryRelations
      .filter((x) => x.resourceId === r.id)
      .map((x) => x.categoryId);
    const tags = db.tagRelations
      .filter((x) => x.resourceId === r.id)
      .map((x) => x.tagId);
    const collections = db.collectionRelations
      .filter((x) => x.resourceId === r.id)
      .map((x) => x.collectionId);
    if (cats && !categoryIds.some((id) => cats.has(id))) return false;
    if (
      f.space &&
      !db.categories.some(
        (c) => c.spaceId === f.space && categoryIds.includes(c.id),
      )
    )
      return false;
    if (
      (f.type && r.type !== f.type) ||
      (f.status && r.status !== f.status) ||
      (f.recent && !r.lastVisitedAt)
    )
      return false;
    if (
      f.favorite &&
      !db.favorites.some(
        (x) => x.entityType === "resource" && x.entityId === r.id,
      )
    )
      return false;
    if (f.collection && !collections.includes(f.collection)) return false;
    if (
      f.source &&
      !db.sources.some(
        (s) => s.resourceId === r.id && s.sourceType === f.source,
      )
    )
      return false;
    if (
      f.tags?.length &&
      !(f.tagMode === "or"
        ? f.tags.some((t) => tags.includes(t))
        : f.tags.every((t) => tags.includes(t)))
    )
      return false;
    if (!f.q?.trim()) return true;
    const text = [
      r.title,
      r.url,
      r.description,
      ...db.categories
        .filter((c) => categoryIds.includes(c.id))
        .flatMap((c) => Object.values(c.name)),
      ...db.tags.filter((t) => tags.includes(t.id)).map((t) => t.name),
      ...db.collections
        .filter((c) => collections.includes(c.id))
        .map((c) => c.name),
    ]
      .join(" ")
      .toLowerCase();
    return !f.q || text.includes(f.q.toLowerCase().trim());
  });
  return results.sort((a, b) => {
    switch (f.sort) {
      case "za":
        return b.title.localeCompare(a.title);
      case "added":
        return b.createdAt.localeCompare(a.createdAt);
      case "updated":
        return b.updatedAt.localeCompare(a.updatedAt);
      case "visited":
        return (b.lastVisitedAt ?? "").localeCompare(a.lastVisitedAt ?? "");
      case "visits":
        return b.visitCount - a.visitCount;
      case "manual": {
        const order = (id: string) =>
          Math.min(
            ...db.categoryRelations
              .filter((x) => x.resourceId === id && cats?.has(x.categoryId))
              .map((x) => x.order),
          );
        return f.category
          ? order(a.id) - order(b.id)
          : db.resources.indexOf(a) - db.resources.indexOf(b);
      }
      default:
        return a.title.localeCompare(b.title);
    }
  });
}
/** Reorder in the selected category subtree without changing another category's order. */
export function reorderResource(
  db: Library,
  id: string,
  visibleIds: string[],
  direction: "up" | "down",
  categoryId?: string,
) {
  const index = visibleIds.indexOf(id);
  const targetId = visibleIds[index + (direction === "up" ? -1 : 1)];
  if (index < 0 || !targetId) return;
  if (!categoryId) {
    const a = db.resources.findIndex((r) => r.id === id);
    const b = db.resources.findIndex((r) => r.id === targetId);
    if (a >= 0 && b >= 0)
      [db.resources[a], db.resources[b]] = [db.resources[b], db.resources[a]];
    return;
  }
  const scope = descendants(db, categoryId);
  const ordered = filterResources(db, {
    category: categoryId,
    sort: "manual",
  }).map((r) => r.id);
  const a = ordered.indexOf(id),
    b = ordered.indexOf(targetId);
  if (a < 0 || b < 0) return;
  [ordered[a], ordered[b]] = [ordered[b], ordered[a]];
  db.categoryRelations.forEach((relation) => {
    if (scope.has(relation.categoryId))
      relation.order = ordered.indexOf(relation.resourceId);
  });
}
