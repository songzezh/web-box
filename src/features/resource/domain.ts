/**
 * @file Resource transformations shared by UI/imports: URL identity, folder membership,
 * tag normalization, filters and ordering. Except importBookmarks, mutation helpers
 * operate on a caller-provided draft; persistence belongs to repository.ts.
 *
 * UI 与导入共用的资源转换：URL 标识、文件夹归属、标签规范化、筛选及排序。除 importBookmarks 外，变更辅助函数操作调用方草稿；持久化由 repository.ts 负责。
 */
import { localizedName, normalizeUrl } from "./bookmarkParser.ts";
import type { Library, ParsedBookmarks, Resource, Tag } from "./types.ts";
/**
 * Create a random entity/file ID using browser crypto; requires randomUUID support.
 *
 * 通过浏览器 crypto 创建随机实体或文件 ID，需要 randomUUID 支持。
 */
export const uid = () => crypto.randomUUID();
/**
 * Return the current UTC time in ISO format for persisted timestamps.
 *
 * 返回用于持久化时间戳的当前 UTC ISO 时间。
 */
export const now = () => new Date().toISOString();
/**
 * Stable URL/path IDs encode the full identity rather than a collision-prone short hash.
 *
 * URL 与路径的稳定 ID 编码完整标识，避免使用易碰撞的短哈希。
 */
export const stableId = (prefix: string, value: string) =>
  prefix + encodeURIComponent(value);
/**
 * Collect a category and all descendants by repeated expansion. The starting ID remains
 * in the set even if absent; the fixed-point loop terminates once no IDs are added.
 *
 * 通过反复扩展收集分类及全部后代。即使起始 ID 不存在也保留它，集合不再增长时结束循环。
 */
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
/**
 * Clone the input library and merge normalized URLs globally across spaces. Reuse
 * matching sibling folders, optionally strip a recognized single root, preserve
 * provenance, and attach category relations; skip ignores all associations for duplicate
 * URLs.
 * @param input - Snapshot to clone; never mutated. / 要克隆的快照，不会修改。
 * @param parsed - Parsed folders/bookmarks and source counts. / 解析后的文件夹、书签与来源计数。
 * @param spaceId - Existing destination space. / 已存在的目标空间。
 * @param file - Provenance filename, not a filesystem read target. / 来源文件名，不用于读取文件。
 * @param strategy - Merge associations or skip duplicate URLs. / 合并关联或跳过重复 URL。
 * @returns A draft library and import counts; persistence is separate. / 草稿资源库与导入计数，持久化另行处理。
 * @throws Error if the destination space is unknown. / 目标空间未知时抛出 Error。
 *
 * 克隆输入资源库，在所有空间中按规范化 URL 合并实体。复用同级同名文件夹，可移除已识别的单个根目录，保留来源并关联分类；skip 策略跳过重复 URL 的所有关联处理。
 */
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
/**
 * Mutate a draft to remove resources and their memberships, provenance and resource
 * associations; binary cleanup occurs only after repository commit.
 *
 * 从草稿删除资源及其归属、来源；二进制清理仅在仓库提交后进行。
 */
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
}
/**
 * Remove the selected category subtree and its relations in place; retain resources even
 * when they become uncategorized.
 *
 * 原地删除分类子树及关联；即使资源不再归属任何分类也保留实体。
 */
export function removeCategory(db: Library, id: string) {
  const ids = descendants(db, id);
  db.categories = db.categories.filter((c) => !ids.has(c.id));
  db.categoryRelations = db.categoryRelations.filter(
    (r) => !ids.has(r.categoryId),
  );
}
/**
 * Remove collection metadata and memberships from a draft while retaining resource entities.
 *
 * 从草稿删除集合元数据及归属关系，保留资源实体。
 */
export function removeCollection(db: Library, id: string) {
  db.collections = db.collections.filter((c) => c.id !== id);
  db.collectionRelations = db.collectionRelations.filter(
    (r) => r.collectionId !== id,
  );
}
/**
 * Trim/collapse whitespace and reuse case-insensitive tag identity. Mutate the draft only
 * when creating a tag; empty names throw Error.
 *
 * 去除首尾并合并连续空白，按不区分大小写的标识复用标签。仅新建标签时修改草稿，空名称抛出 Error。
 */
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
/**
 * Redirect source-tag memberships to an existing target and deduplicate resource/tag
 * pairs; same IDs or missing targets are no-ops.
 *
 * 将源标签关联转向已存在目标并对资源标签对去重；相同 ID 或目标不存在时不处理。
 */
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
/**
 * Optional resource-query constraints; route/query state supplies strings, tags default
 * to AND unless tagMode is or, and unknown sort values use title order.
 *
 * 可选资源查询约束；路由及查询状态提供字符串，标签默认 AND，仅 tagMode 为 or 时取 OR，未知排序值按标题排序。
 */
export interface Filters {
  /**
   * Trimmed case-insensitive substring query across resource/organization labels.
   * 针对资源与组织名称去除首尾空白后进行不区分大小写的子串查询。
   */
  q?: string;
  /**
   * Limit to resources associated with any category in this space.
   * 限定为与此空间任一分类有关联的资源。
   */
  space?: string;
  /**
   * Include this category and all descendants.
   * 包含此分类及其所有后代。
   */
  category?: string;
  /**
   * Required tag IDs, interpreted using tagMode.
   * 根据 tagMode 解释的所需标签 ID。
   */
  tags?: string[];
  /**
   * Only or means any tag; every other value requires all selected tags.
   * 仅 or 表示任一标签，其他值要求全部选中标签。
   */
  tagMode?: string;
  /**
   * Exact resource-kind match; empty values do not restrict it.
   * 精确匹配资源种类，空值不限制。
   */
  type?: string;
  /**
   * Exact workflow-state match.
   * 精确工作流状态匹配。
   */
  status?: string;
  /**
   * Require at least one provenance record with this sourceType.
   * 要求至少一条来源记录具有此 sourceType。
   */
  source?: string;
  /**
   * Select title/date/count/manual order; unknown values default to ascending title.
   * 选择标题、日期、次数或手动顺序，未知值默认按标题升序。
   */
  sort?: string;
}
/** Count unique memberships once; ancestors and spaces share entities without double-counting.
 * 一次统计资源归属；同一资源在祖先分类和空间内只计一次，不执行搜索或排序。
 */
export function countResourceMemberships(db: Library) {
  const resources = new Set(db.resources.map((resource) => resource.id));
  const categories = new Map(
    db.categories.map((category) => [category.id, category]),
  );
  const categoryMembers = new Map(
    db.categories.map((category) => [category.id, new Set<string>()]),
  );
  const spaceMembers = new Map(
    db.spaces.map((space) => [space.id, new Set<string>()]),
  );
  const tags = new Map(db.tags.map((tag) => [tag.id, 0]));
  for (const relation of db.categoryRelations) {
    if (!resources.has(relation.resourceId)) continue;
    let category = categories.get(relation.categoryId);
    if (category) spaceMembers.get(category.spaceId)?.add(relation.resourceId);
    while (category) {
      categoryMembers.get(category.id)?.add(relation.resourceId);
      category = category.parentId
        ? categories.get(category.parentId)
        : undefined;
    }
  }
  for (const relation of db.tagRelations)
    if (resources.has(relation.resourceId) && tags.has(relation.tagId))
      tags.set(relation.tagId, tags.get(relation.tagId)! + 1);
  return {
    categories: new Map(
      [...categoryMembers].map(([id, members]) => [id, members.size]),
    ),
    spaces: new Map(
      [...spaceMembers].map(([id, members]) => [id, members.size]),
    ),
    tags,
  };
}

/**
 * Intersect space/category-subtree/type/status/source/tag scope, apply substring search,
 * then independent attribute filters. Return a newly sorted array without mutating the library.
 * 先限定空间与分类子树，再搜索资源和关联名称，最后按独立属性取交集；返回新数组。
 */
export function filterResources(db: Library, f: Filters): Resource[] {
  const cats = f.category ? descendants(db, f.category) : undefined;
  const results = db.resources.filter((r) => {
    const categoryIds = db.categoryRelations
      .filter((x) => x.resourceId === r.id)
      .map((x) => x.categoryId);
    const tags = db.tagRelations
      .filter((x) => x.resourceId === r.id)
      .map((x) => x.tagId);
    // Collection labels remain searchable metadata for historical data, never a scope predicate.
    // 集合名称保留为历史数据的可搜索元数据，不再作为范围筛选条件。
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
    // Scope → text search → independent attributes → sorting, without duplicate category passes.
    // 范围 → 文本搜索 → 独立属性 → 排序；分类仅判断一次，结果数组独立于原始数据。
    if (f.q?.trim()) {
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
      if (!text.includes(f.q.toLowerCase().trim())) return false;
    }
    if ((f.type && r.type !== f.type) || (f.status && r.status !== f.status))
      return false;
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
    return true;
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
/**
 * Reorder in the selected category subtree without changing another category's order.
 *
 * 仅调整所选分类子树的顺序，不改变其他分类顺序。
 */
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
