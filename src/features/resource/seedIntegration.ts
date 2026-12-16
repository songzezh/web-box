import { ensureTag, stableId } from "./domain.ts";
import { resourceUrlKey } from "./urlIdentity.ts";
import type { Library, ResourceAccessMode, ResourceType } from "./types.ts";

// Explicit equivalent spellings only; broader topics such as AI and ML stay distinct.
const tagAliases: Record<string, string> = {
  designpattern: "designpatterns",
  objectorienteddesign: "objectoriented",
  softwarearchitectures: "softwarearchitecture",
  systemdesigns: "systemdesign",
  distributedsystem: "distributedsystems",
  microservice: "microservices",
  cloud: "cloudcomputing",
  ml: "machinelearning",
  frontenddevelopment: "frontend",
  opensourceprojects: "opensource",
  technicalbooks: "technicalbook",
  vue: "vuejs",
  node: "nodejs",
  iosdevelopment: "ios",
  androiddevelopment: "android",
  js: "javascript",
  ts: "typescript",
  golang: "go",
  csharp: "c#",
  cpp: "c++",
  designsystem: "designsystems",
  uicomponents: "components",
  componentlibrary: "components",
  componentlibraries: "components",
  designguideline: "designguidelines",
  brandguideline: "brandguidelines",
  voiceandtone: "voice&tone",
  designerresource: "designerresources",
  designresources: "designerresources",
};
function tagKey(name: string) {
  const key = name
    .toLowerCase()
    .replace(/[\s_-]+/g, "")
    .replace(/\./g, "");
  return tagAliases[key] ?? key;
}

export interface IncrementalResourceSeed {
  preserveProtocol?: boolean;
  createdAt?: string;
  categoryPaths: { id: string; path: string[]; spaceId?: string }[];
  resources: {
    title: string;
    url: string;
    description: string;
    type: string;
    accessModes?: ResourceAccessMode[];
    categoryIds: string[];
    tags: string[];
    originalTitle: string;
    originalUrl: string;
    originalPath: string[];
    identityUrls?: string[];
  }[];
}

/** Apply a bundled revision through the existing Library model, without changing existing entities. */
export function applyResourceSeed(
  db: Library,
  seed: IncrementalResourceSeed,
  revision: number,
  sourceFile: string,
  sourcePrefix: string,
) {
  const summary = { added: 0, duplicates: 0, deferred: 0 };
  if (db.seedVersion >= revision) return summary;
  const entries = seed.resources;
  const urlKey = (value: string) =>
    resourceUrlKey(value, { preserveProtocol: seed.preserveProtocol });
  const aliases = new Map(
    entries.map((e) => [urlKey(e.originalUrl), urlKey(e.url)]),
  );
  const identity = (url: string) => {
    const key = urlKey(url);
    return aliases.get(key) ?? key;
  };
  const index = new Set(
    db.resources.flatMap((r) => (r.url ? [identity(r.url)] : [])),
  );
  const ids = new Set(db.resources.map((r) => r.id));
  const categories = new Map(db.categories.map((c) => [c.id, c]));
  const categoryAliases: Record<string, string> = {
    softwarearchitecture: "architecture",
    softwaredesignarchitecture: "architecture",
    frontenddevelopment: "frontend",
    technicalbooks: "books",
    database: "databases",
    machinelearning: "ml",
    cloudplatforms: "cloudproviders",
  };
  const categoryName = (name: string) => {
    const key = name
      .trim()
      .toLowerCase()
      .replace(/[\s_&-]+/g, "");
    return categoryAliases[key] ?? key;
  };
  const byPath = new Map<string, string>();
  const pathCache = new Map<string, string[]>();
  const path = (id: string): string[] => {
    if (pathCache.has(id)) return pathCache.get(id)!;
    const category = categories.get(id)!;
    const result = [
      ...(category.parentId ? path(category.parentId) : []),
      categoryName(category.name.en),
    ];
    pathCache.set(id, result);
    return result;
  };
  for (const category of db.categories)
    byPath.set(
      JSON.stringify([category.spaceId, ...path(category.id)]),
      category.id,
    );
  const resolved = new Map<string, string | undefined>();
  for (const target of seed.categoryPaths) {
    // P0: stable existing ID. P1: the same semantic path after a user reimport.
    const spaceId = target.spaceId ?? "software-engineering";
    let id =
      categories.get(target.id)?.spaceId === spaceId ? target.id : undefined;
    const names = target.path.map(categoryName);
    // P2/P3: nearest existing parent with topic tags; never recreate deleted nodes.
    for (let depth = names.length; !id && depth > 0; depth--)
      id = byPath.get(JSON.stringify([spaceId, ...names.slice(0, depth)]));
    resolved.set(target.id, id);
  }
  const tags = new Map(db.tags.map((tag) => [tagKey(tag.name), tag]));
  const exactTags = new Map(db.tags.map((tag) => [tag.normalizedName, tag]));
  let deferred = false;
  for (const entry of entries) {
    const key = identity(entry.url);
    const id = stableId("url:", key!);
    const identities = [key, ...(entry.identityUrls ?? []).map(identity)];
    if (!key || identities.some((value) => index.has(value)) || ids.has(id)) {
      summary.duplicates++;
      continue;
    }
    const categoryIds = [
      ...new Set(
        entry.categoryIds
          .map((id) => resolved.get(id))
          .filter((id): id is string => !!id),
      ),
    ];
    if (!categoryIds.length) {
      deferred = true;
      summary.deferred++;
      continue;
    }
    const timestamp = seed.createdAt ?? "2026-12-03T00:00:00.000Z";
    db.resources.push({
      id,
      title: entry.title,
      url: entry.url,
      description: entry.description,
      type: entry.type as ResourceType,
      ...(entry.accessModes?.length
        ? { accessModes: [...entry.accessModes] }
        : {}),
      status: "active",
      createdAt: timestamp,
      updatedAt: timestamp,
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
      const tag =
        exactTags.get(name.toLowerCase()) ??
        tags.get(key) ??
        ensureTag(db, name);
      tags.set(key, tag);
      exactTags.set(tag.normalizedName, tag);
      tagIds.add(tag.id);
    }
    for (const tagId of tagIds) db.tagRelations.push({ resourceId: id, tagId });
    db.sources.push({
      id: stableId(sourcePrefix, entry.originalUrl),
      resourceId: id,
      sourceType: "builtin",
      sourceFile,
      originalTitle: entry.originalTitle,
      originalUrl: entry.originalUrl,
      originalPath: entry.originalPath,
    });
    identities.forEach((value) => index.add(value));
    ids.add(id);
    summary.added++;
  }
  // Unassigned entries can retry on a later entry after the user restores a suitable path.
  if (!deferred) db.seedVersion = revision;
  return summary;
}
