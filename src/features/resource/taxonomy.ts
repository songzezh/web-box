import review from "./data/taxonomy-review.json";
import { removeResources } from "./domain.ts";
import type { Category, Library, ResourceAccessMode } from "./types.ts";

interface MergeRule {
  fromId: string;
  intoId: string;
  fromUrl: string;
  intoUrl: string;
}

interface RemovalRule {
  id: string;
  title: string;
  url: string;
  description: string;
  beforeType: string;
}

/** Revision 4 reviews known seed identities only. Never infer types from domains.
 * 原子提交由 repository 管理；自定义资源、用户编辑和删除均不被恢复或覆盖。
 */
export function applyTaxonomyRevision(db: Library) {
  if (db.seedVersion !== 3) return;
  const sameName = (a: Category["name"], b: Category["name"]) =>
    a.en === b.en && a.zh === b.zh;
  const parents = new Set(
    review.parents
      .filter((original) => {
        const current = db.categories.find((c) => c.id === original.id);
        return (
          current &&
          current.parentId === original.parentId &&
          current.spaceId === original.spaceId &&
          sameName(current.name, original.name)
        );
      })
      .map((c) => c.id),
  );
  const target = (id: string) => {
    const spec = review.categories.find((c) => c.id === id)!;
    if (!parents.has(spec.parentId)) return;
    const existing = db.categories.find(
      (c) =>
        c.id === id ||
        (c.parentId === spec.parentId &&
          c.spaceId === spec.spaceId &&
          c.name.en.toLowerCase() === spec.name.en.toLowerCase()),
    );
    if (existing)
      return existing.parentId === spec.parentId &&
        existing.spaceId === spec.spaceId
        ? existing.id
        : undefined;
    db.categories.push(structuredClone(spec));
    return id;
  };
  for (const entry of review.resources) {
    const resource = db.resources.find((r) => r.id === entry.id);
    if (
      !resource ||
      resource.title !== entry.title ||
      (resource.url ?? null) !== (entry.url ?? null) ||
      resource.description !== entry.description ||
      resource.type !== entry.beforeType ||
      db.sources.some(
        (s) => s.resourceId === entry.id && s.sourceType === "custom",
      )
    )
      continue;
    resource.type = entry.type as typeof resource.type;
    const modes = (entry as { accessModes?: ResourceAccessMode[] }).accessModes;
    if (modes?.length && !resource.accessModes)
      resource.accessModes = [...modes];
    const relations = db.categoryRelations.filter(
      (r) => r.resourceId === entry.id,
    );
    if (
      relations.length !== entry.categoryIds.length ||
      relations.some((r) => !entry.categoryIds.includes(r.categoryId))
    )
      continue;
    for (const move of entry.moves) {
      const id = target(move.after);
      if (id)
        relations.find((r) => r.categoryId === move.before)!.categoryId = id;
    }
  }
  const merges = ((review as { merges?: MergeRule[] }).merges ?? []);
  for (const merge of merges) {
    const source = db.resources.find((r) => r.id === merge.fromId);
    const dest = db.resources.find((r) => r.id === merge.intoId);
    if (
      !source ||
      !dest ||
      source.url !== merge.fromUrl ||
      source.description !== "" ||
      dest.url !== merge.intoUrl ||
      db.sources.some(
        (s) => s.resourceId === merge.fromId && s.sourceType === "custom",
      )
    )
      continue;
    if (!dest.description && source.description)
      dest.description = source.description;
    dest.visitCount += source.visitCount;
    if (
      source.lastVisitedAt &&
      (!dest.lastVisitedAt || source.lastVisitedAt > dest.lastVisitedAt)
    )
      dest.lastVisitedAt = source.lastVisitedAt;
    if (source.createdAt < dest.createdAt) dest.createdAt = source.createdAt;
    if (source.accessModes?.length) {
      const combined = [
        ...new Set([...(dest.accessModes ?? []), ...source.accessModes]),
      ];
      if (combined.length) dest.accessModes = combined;
    }
    for (const rel of db.categoryRelations) {
      if (rel.resourceId === merge.fromId) rel.resourceId = merge.intoId;
    }
    db.categoryRelations = db.categoryRelations.filter(
      (r, i, arr) =>
        arr.findIndex(
          (x) => x.resourceId === r.resourceId && x.categoryId === r.categoryId,
        ) === i,
    );
    for (const rel of db.tagRelations) {
      if (rel.resourceId === merge.fromId) rel.resourceId = merge.intoId;
    }
    db.tagRelations = db.tagRelations.filter(
      (r, i, arr) =>
        arr.findIndex(
          (x) => x.resourceId === r.resourceId && x.tagId === r.tagId,
        ) === i,
    );
    for (const rel of db.collectionRelations) {
      if (rel.resourceId === merge.fromId) rel.resourceId = merge.intoId;
    }
    db.collectionRelations = db.collectionRelations.filter(
      (r, i, arr) =>
        arr.findIndex(
          (x) =>
            x.resourceId === r.resourceId && x.collectionId === r.collectionId,
        ) === i,
    );
    for (const src of db.sources) {
      if (src.resourceId === merge.fromId) src.resourceId = merge.intoId;
    }
    db.resources = db.resources.filter((r) => r.id !== merge.fromId);
  }
  const removals = ((review as { removals?: RemovalRule[] }).removals ?? []);
  for (const removal of removals) {
    const resource = db.resources.find((r) => r.id === removal.id);
    if (
      !resource ||
      resource.title !== removal.title ||
      resource.url !== removal.url ||
      resource.description !== removal.description ||
      resource.type !== removal.beforeType ||
      db.sources.some(
        (s) => s.resourceId === removal.id && s.sourceType === "custom",
      ) ||
      db.tagRelations.some((t) => t.resourceId === removal.id) ||
      db.collectionRelations.some((c) => c.resourceId === removal.id)
    )
      continue;
    removeResources(db, [removal.id]);
  }
  for (const rename of review.renames) {
    const category = db.categories.find((c) => c.id === rename.id);
    if (category && sameName(category.name, rename.before))
      category.name = structuredClone(rename.after);
  }
  // Original category IDs remain as ancestor entry points for bookmarked routes.
  // Children are created only for actual moved resources; no empty taxonomy scaffolding.
  db.seedVersion = review.revision;
}
