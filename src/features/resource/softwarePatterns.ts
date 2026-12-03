import seed from "./data/software-patterns.json";
import { ensureTag, stableId } from "./domain.ts";
import { resourceUrlKey } from "./urlIdentity.ts";
import type { Library, ResourceType } from "./types.ts";

// Explicit equivalent spellings only; broader topics such as AI and ML stay distinct.
const tagAliases: Record<string, string> = {
  designpattern: "designpatterns", objectorienteddesign: "objectoriented",
  softwarearchitectures: "softwarearchitecture", systemdesigns: "systemdesign",
  distributedsystem: "distributedsystems", microservice: "microservices",
  cloud: "cloudcomputing", ml: "machinelearning", frontenddevelopment: "frontend",
  opensourceprojects: "opensource", technicalbooks: "technicalbook",
  vue: "vuejs", node: "nodejs", iosdevelopment: "ios", androiddevelopment: "android",
  js: "javascript", ts: "typescript", golang: "go", csharp: "c#", cpp: "c++",
};
function tagKey(name: string) {
  const key = name.toLowerCase().replace(/[\s_-]+/g, "").replace(/\./g, "");
  return tagAliases[key] ?? key;
}

/** Seed revision 2: append only, protecting every existing entity and association.
 * 只做增量添加；已存在资源的字段、分类和标签全部保留。
 * Loaded on entering Resource, so global tool favorites do not load this dataset.
 */
export function addSoftwarePatterns(db: Library) {
  if (db.seedVersion >= 2) return;
  const entries = seed.resources;
  const aliases = new Map(
    entries.map((e) => [resourceUrlKey(e.originalUrl), resourceUrlKey(e.url)]),
  );
  const identity = (url: string) => {
    const key = resourceUrlKey(url);
    return aliases.get(key) ?? key;
  };
  const index = new Set(
    db.resources.flatMap((r) => (r.url ? [identity(r.url)] : [])),
  );
  const ids = new Set(db.resources.map((r) => r.id));
  const categories = new Map(db.categories.map((c) => [c.id, c]));
  const categoryAliases: Record<string, string> = {
    softwarearchitecture: "architecture", softwaredesignarchitecture: "architecture",
    frontenddevelopment: "frontend", technicalbooks: "books", database: "databases",
    machinelearning: "ml", cloudplatforms: "cloudproviders",
  };
  const categoryName = (name: string) => {
    const key = name.trim().toLowerCase().replace(/[\s_&-]+/g, "");
    return categoryAliases[key] ?? key;
  };
  const byPath = new Map<string, string>();
  const pathCache = new Map<string, string[]>();
  const path = (id: string): string[] => {
    if (pathCache.has(id)) return pathCache.get(id)!;
    const category = categories.get(id)!;
    const result = [...(category.parentId ? path(category.parentId) : []), categoryName(category.name.en)];
    pathCache.set(id, result);
    return result;
  };
  for (const category of db.categories)
    if (category.spaceId === "software-engineering") byPath.set(JSON.stringify(path(category.id)), category.id);
  const resolved = new Map<string, string | undefined>();
  for (const target of seed.categoryPaths) {
    // P0: stable existing ID. P1: the same semantic path after a user reimport.
    let id = categories.get(target.id)?.spaceId === "software-engineering" ? target.id : undefined;
    const names = target.path.map(categoryName);
    // P2/P3: nearest existing parent with topic tags; never recreate deleted nodes.
    for (let depth = names.length; !id && depth > 0; depth--)
      id = byPath.get(JSON.stringify(names.slice(0, depth)));
    resolved.set(target.id, id);
  }
  const tags = new Map(db.tags.map(tag => [tagKey(tag.name), tag]));
  const exactTags = new Map(db.tags.map(tag => [tag.normalizedName, tag]));
  let deferred = false;
  for (const entry of entries) {
    const key = identity(entry.url);
    const id = stableId("url:", key!);
    if (!key || index.has(key) || ids.has(id)) continue;
    const categoryIds = [...new Set(entry.categoryIds.map(id => resolved.get(id)).filter((id): id is string => !!id))];
    if (!categoryIds.length) {
      deferred = true;
      continue;
    }
    db.resources.push({
      id,
      title: entry.title,
      url: entry.url,
      description: entry.description,
      type: entry.type as ResourceType,
      status: "active",
      createdAt: "2026-12-03T00:00:00.000Z",
      updatedAt: "2026-12-03T00:00:00.000Z",
      visitCount: 0,
    });
    for (const categoryId of categoryIds)
      db.categoryRelations.push({
        resourceId: id,
        categoryId,
        order: db.categoryRelations.length,
      });
    const tagIds = new Set<string>();
    for (const name of entry.tags) {
      const key = tagKey(name);
      const tag = exactTags.get(name.toLowerCase()) ?? tags.get(key) ?? ensureTag(db, name);
      tags.set(key, tag);
      exactTags.set(tag.normalizedName, tag);
      tagIds.add(tag.id);
    }
    for (const tagId of tagIds) db.tagRelations.push({ resourceId: id, tagId });
    db.sources.push({
      id: stableId("source:software-patterns:", entry.originalUrl),
      resourceId: id,
      sourceType: "builtin",
      sourceFile:
        "Awesome Software and Architectural Design Patterns/README.md",
      originalTitle: entry.originalTitle,
      originalUrl: entry.originalUrl,
      originalPath: entry.originalPath,
    });
    index.add(key);
    ids.add(id);
  }
  // Unassigned entries can retry on a later entry after the user restores a suitable path.
  if (!deferred) db.seedVersion = 2;
}
