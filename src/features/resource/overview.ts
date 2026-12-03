import { countResourceMemberships } from "./domain.ts";
import { resourceTypes } from "./presentation.ts";
import type { Library } from "./types.ts";

/** Derive the landing page from the current snapshot; never maintain a second taxonomy.
 * 从当前快照派生首页数据，不另建分类配置；统计实体而非关联，避免跨目录重复计数。
 */
export function resourceOverview(db: Library) {
  const counts = countResourceMemberships(db);
  const children = new Map<string, typeof db.categories>();
  const roots = new Map<string, typeof db.categories>();
  const examples = new Map<string, string[]>();
  const resources = new Map(
    db.resources.map((resource) => [resource.id, resource]),
  );
  const types = new Set(db.resources.map((resource) => resource.type));
  for (const category of db.categories) {
    const index = category.parentId ? children : roots;
    const key = category.parentId ?? category.spaceId;
    const siblings = index.get(key) ?? [];
    siblings.push(category);
    index.set(key, siblings);
  }
  for (const relation of db.categoryRelations) {
    const titles = examples.get(relation.categoryId) ?? [];
    const resource = resources.get(relation.resourceId);
    if (resource && titles.length < 2 && !titles.includes(resource.title))
      titles.push(resource.title);
    examples.set(relation.categoryId, titles);
  }
  return {
    statistics: {
      resources: resources.size,
      categories: new Set(
        db.categories
          .filter((category) => !category.parentId)
          .map((category) => category.id),
      ).size,
      subcategories: new Set(
        db.categories
          .filter((category) => category.parentId)
          .map((category) => category.id),
      ).size,
      tags: new Set(db.tags.map((tag) => tag.id)).size,
    },
    types: resourceTypes.filter((type) => types.has(type)),
    groups: db.spaces
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((space) => ({
        space,
        categories: (roots.get(space.id) ?? [])
          .slice()
          .sort((a, b) => a.order - b.order)
          .map((category) => ({
            category,
            count: counts.categories.get(category.id) ?? 0,
            topics: (children.get(category.id) ?? [])
              .slice()
              .sort((a, b) => a.order - b.order)
              .slice(0, 3)
              .map((child) => child.name),
            examples: examples.get(category.id) ?? [],
          })),
      })),
  };
}
