/**
 * @file Own the versioned localStorage snapshot, seed initialization, legacy favorite
 * migration and React subscriptions. File bytes use IndexedDB; commits publish only after
 * metadata writes succeed. Cross-tab updates use last-write-wins, without conflict
 * merging.
 *
 * 管理版本化 localStorage 快照、种子初始化、旧收藏迁移和 React 订阅。文件内容使用 IndexedDB，元数据写入成功后才发布快照。跨标签页采用后写覆盖，不合并冲突。
 */
import { useSyncExternalStore } from "react";
import { externalResourceCategories, resources } from "../../registry/index.ts";
import seeds from "./data/bookmarks.json";
import { importBookmarks, now, stableId } from "./domain.ts";
import { normalizeUrl } from "./bookmarkParser.ts";
import { resourceAccessModes, resourceTypes } from "./presentation.ts";
import type { Library } from "./types.ts";
/**
 * Versioned metadata key; schema and seed versions inside the snapshot have separate
 * meanings.
 *
 * 版本化元数据键；快照内部结构版本与种子版本含义不同。
 */
export const LIBRARY_KEY = "web-box:resource-library:v1";

/** Load the incremental seed only in Resource. Re-read after await to preserve concurrent edits. */
export async function upgradeSoftwareResources() {
  if (getLibrary().seedVersion >= 2 || failure) return;
  const { addSoftwarePatterns } = await import("./softwarePatterns.ts");
  if (getLibrary().seedVersion >= 2 || failure) return;
  updateLibrary(addSoftwarePatterns);
}

/** Apply ordered revisions, loading each dataset only when the stored library needs it. */
export async function upgradeResourceLibrary() {
  await upgradeSoftwareResources();
  if (getLibrary().seedVersion === 2 && !failure) {
  const { addDesignSystems } = await import("./designSystems.ts");
  if (getLibrary().seedVersion !== 2 || failure) return;
  updateLibrary(addDesignSystems);
  }
  if (getLibrary().seedVersion === 3 && !failure) {
    const { applyTaxonomyRevision } = await import("./taxonomy.ts");
    if (getLibrary().seedVersion !== 3 || failure) return;
    updateLibrary(applyTaxonomyRevision);
  }
  if (getLibrary().seedVersion === 4 && !failure) {
    const { addGradientTools } = await import("./gradientTools.ts");
    if (getLibrary().seedVersion !== 4 || failure) return;
    updateLibrary(addGradientTools);
  }
  if (getLibrary().seedVersion >= 8 || failure) return;
  const { addComponentGallery } = await import("./componentGallery.ts");
  if (getLibrary().seedVersion >= 8 || failure) return;
  updateLibrary(addComponentGallery);
}
/**
 * Build a fresh library from bundled bookmarks, legacy links, font references and
 * suggested tags. Used only when storage is absent or as a recovery fallback; does not
 * itself persist or overwrite an existing library.
 *
 * 根据内置书签、旧链接、字体引用和建议标签创建新资源库。仅在存储缺失或恢复回退时使用，本身不持久化或覆盖已有资源库。
 */
export function createLibrary(): Library {
  let db: Library = {
    version: 1,
    seedVersion: 1,
    spaces: [
      {
        id: "software-engineering",
        name: { en: "Software Engineering", zh: "软件工程" },
        order: 0,
      },
      { id: "photography", name: { en: "Photography", zh: "摄影" }, order: 1 },
      {
        id: "daily-life",
        name: { en: "Daily Life", zh: "日常生活" },
        order: 2,
      },
      {
        id: "general",
        name: { en: "General Resources", zh: "通用资源" },
        order: 3,
      },
    ],
    categories: [],
    resources: [],
    tags: [],
    collections: [],
    categoryRelations: [],
    tagRelations: [],
    collectionRelations: [],
    favorites: [],
    sources: [],
  };
  for (const seed of seeds)
    db = importBookmarks(db, seed, seed.spaceId, seed.file).db;
  const names = [
    "开发与工程",
    "数据与格式",
    "设计与图形",
    "安全与隐私",
    "效率与办公",
    "学习与文档",
    "开源与社区",
    "官方资源",
  ];
  externalResourceCategories.forEach((c, i) =>
    db.categories.push({
      id: c.id,
      spaceId: "general",
      parentId: null,
      name: { en: c.name, zh: names[i] },
      order: i,
    }),
  );
  db.categories.push({
    id: "fonts",
    spaceId: "general",
    parentId: null,
    name: { en: "Fonts", zh: "字体" },
    order: 8,
  });
  for (const legacy of resources) {
    let r = db.resources.find(
      (r) => r.url && normalizeUrl(r.url) === normalizeUrl(legacy.url),
    );
    if (!r) {
      r = {
        id: legacy.id,
        title: legacy.name,
        url: legacy.url,
        description: legacy.description,
        type: "website",
        status: "active",
        visitCount: 0,
        createdAt: now(),
        updatedAt: now(),
      };
      db.resources.push(r);
    }
    if (!r.description) r.description = legacy.description;
    db.categoryRelations.push({
      resourceId: r.id,
      categoryId: legacy.categoryId,
      order: db.categoryRelations.length,
    });
    db.sources.push({
      id: "legacy:" + legacy.id,
      resourceId: r.id,
      sourceType: "builtin",
      originalTitle: legacy.name,
      originalUrl: legacy.url,
    });
  }
  for (const [style, weight] of [
    ["Light", 300],
    ["Regular", 400],
  ] as const) {
    const id = "font:ibm-plex-" + style.toLowerCase();
    db.resources.push({
      id,
      title: "IBM Plex Sans " + style,
      fileRef: "builtin:IBMPlexSans-" + style + ".woff2",
      description: "IBM Plex Sans · SIL Open Font License",
      type: "font",
      status: "active",
      visitCount: 0,
      createdAt: now(),
      updatedAt: now(),
      font: {
        family: "IBM Plex Sans",
        style,
        weight,
        format: "woff2",
        license: "SIL OFL 1.1",
      },
    });
    db.categoryRelations.push({
      resourceId: id,
      categoryId: "fonts",
      order: weight,
    });
    db.sources.push({ id, resourceId: id, sourceType: "builtin" });
  }
  for (const name of [
    "Official",
    "Documentation",
    "Reference",
    "Tutorial",
    "Course",
    "Open Source",
    "Online Tool",
    "Community",
    "News",
    "Design",
    "Typography",
    "Photography",
    "Frontend",
    "Backend",
    "AI",
    "Productivity",
    "UK",
  ])
    db.tags.push({
      id: stableId("tag:", name.toLowerCase()),
      name,
      normalizedName: name.toLowerCase(),
      createdAt: now(),
    });
  return db;
}
/**
 * Fail closed on malformed backups. Check every entity and relation before committing.
 *
 * 提交前校验实体与关系；格式错误的备份会被拒绝。
 */
export function validateLibrary(value: unknown): asserts value is Library {
  if (!value || typeof value !== "object") throw new Error("Invalid backup");
  const db = value as Library;
  if (db.version !== 1 || !Number.isInteger(db.seedVersion))
    throw new Error("Unsupported backup version");
  const keys = [
    "spaces",
    "categories",
    "resources",
    "tags",
    "collections",
    "sources",
    "favorites",
    "categoryRelations",
    "tagRelations",
    "collectionRelations",
  ] as const;
  for (const key of keys)
    if (
      !Array.isArray(db[key]) ||
      db[key].some((x) => !x || typeof x !== "object")
    )
      throw new Error("Invalid " + key);
  for (const items of [
    db.spaces,
    db.categories,
    db.resources,
    db.tags,
    db.collections,
    db.sources,
  ]) {
    if (
      items.some((x) => typeof x.id !== "string" || !x.id) ||
      new Set(items.map((x) => x.id)).size !== items.length
    )
      throw new Error("Duplicate or invalid ID");
  }
  const text = (v: unknown) => typeof v === "string";
  const localized = (v: unknown) =>
    !!v &&
    typeof v === "object" &&
    text(
      (
        v as {
          en?: unknown;
        }
      ).en,
    ) &&
    ((
      v as {
        zh?: unknown;
      }
    ).zh === undefined ||
      text(
        (
          v as {
            zh?: unknown;
          }
        ).zh,
      ));
  if (db.spaces.some((s) => !localized(s.name) || !Number.isFinite(s.order)))
    throw new Error("Invalid space");
  for (const c of db.categories) {
    if (
      !localized(c.name) ||
      !Number.isFinite(c.order) ||
      !db.spaces.some((s) => s.id === c.spaceId)
    )
      throw new Error("Invalid category");
    const seen = new Set([c.id]);
    let parent = c.parentId;
    while (parent !== null) {
      const p = db.categories.find((x) => x.id === parent);
      if (!p || p.spaceId !== c.spaceId || seen.has(parent))
        throw new Error("Invalid category tree");
      seen.add(parent);
      parent = p.parentId;
    }
  }
  for (const r of db.resources) {
    if (
      !text(r.title) ||
      !text(r.description) ||
      !resourceTypes.includes(r.type) ||
      !["active", "read-later", "archived"].includes(r.status) ||
      !Number.isFinite(r.visitCount) ||
      r.visitCount < 0 ||
      !Number.isFinite(Date.parse(r.createdAt)) ||
      !Number.isFinite(Date.parse(r.updatedAt))
    )
      throw new Error("Invalid resource");
    if (
      r.url !== undefined &&
      (typeof r.url !== "string" || !normalizeUrl(r.url))
    )
      throw new Error("Unsafe URL");
    if (
      r.fileRef !== undefined &&
      (typeof r.fileRef !== "string" ||
        !/^(builtin:IBMPlexSans-(Light|Regular)\.woff2|idb:[a-zA-Z0-9-]+)$/.test(
          r.fileRef,
        ))
    )
      throw new Error("Invalid file reference");
    if (!r.url && !r.fileRef) throw new Error("Missing resource reference");
    if (
      r.lastVisitedAt !== undefined &&
      (typeof r.lastVisitedAt !== "string" ||
        !Number.isFinite(Date.parse(r.lastVisitedAt)))
    )
      throw new Error("Invalid visit date");
    if (
      r.accessModes !== undefined &&
      (!Array.isArray(r.accessModes) ||
        r.accessModes.length === 0 ||
        r.accessModes.some((mode) => !resourceAccessModes.includes(mode)) ||
        new Set(r.accessModes).size !== r.accessModes.length)
    )
      throw new Error("Invalid access modes");
    if (
      r.font &&
      (typeof r.font !== "object" ||
        !text(r.font.family) ||
        !text(r.font.style) ||
        !text(r.font.format) ||
        !text(r.font.license) ||
        !Number.isFinite(r.font.weight))
    )
      throw new Error("Invalid font metadata");
  }
  const urls = db.resources
    .filter((r) => r.url)
    .map((r) => normalizeUrl(r.url!));
  if (new Set(urls).size !== urls.length) throw new Error("Duplicate URL");
  if (
    db.tags.some(
      (t) =>
        !text(t.name) ||
        t.normalizedName !== t.name.trim().replace(/\s+/g, " ").toLowerCase(),
    ) ||
    new Set(db.tags.map((t) => t.normalizedName)).size !== db.tags.length
  )
    throw new Error("Invalid tags");
  if (db.collections.some((c) => !text(c.name) || !Number.isFinite(c.order)))
    throw new Error("Invalid collection");
  for (const [relations, targets, key] of [
    [db.categoryRelations, db.categories, "categoryId"],
    [db.tagRelations, db.tags, "tagId"],
    [db.collectionRelations, db.collections, "collectionId"],
  ] as const) {
    const identities = new Set<string>();
    for (const relation of relations) {
      const target = (relation as unknown as Record<string, string>)[key];
      const identity = JSON.stringify([relation.resourceId, target]);
      if (
        !db.resources.some((r) => r.id === relation.resourceId) ||
        !targets.some((t) => t.id === target) ||
        identities.has(identity)
      )
        throw new Error("Invalid relation");
      identities.add(identity);
    }
  }
  const favorites = new Set<string>();
  for (const f of db.favorites) {
    const key = JSON.stringify([f.entityType, f.entityId]);
    if (f.entityType !== "tool" || !text(f.entityId) || favorites.has(key))
      throw new Error("Invalid favorite");
    favorites.add(key);
  }
  if (
    db.sources.some(
      (s) =>
        !db.resources.some((r) => r.id === s.resourceId) ||
        !["builtin", "imported", "custom"].includes(s.sourceType) ||
        (s.originalPath &&
          (!Array.isArray(s.originalPath) ||
            s.originalPath.some((p) => !text(p)))),
    )
  )
    throw new Error("Invalid source");
}
/**
 * Stable shared snapshot identity required by useSyncExternalStore; replace after
 * successful writes or cross-tab invalidation.
 *
 * useSyncExternalStore 所需的稳定共享快照引用；成功写入或跨标签页失效后替换。
 */
let snapshot: Library | undefined;
/**
 * Last storage/validation failure; ordinary commits are blocked until explicit recovery.
 *
 * 最近的存储或验证错误；显式恢复前阻止普通提交。
 */
let failure = "";
/**
 * Same-window subscribers notified after committed snapshot changes.
 *
 * 已提交快照变化后通知的同窗口订阅者。
 */
const listeners = new Set<() => void>();
/**
 * Notify registered same-window subscribers synchronously.
 *
 * 同步通知已注册的同窗口订阅者。
 */
function emit() {
  listeners.forEach((fn) => fn());
}
/** Drop retired references at input boundaries without touching resources or tool favorites.
 * 输入边界丢弃旧资源收藏引用，不修改资源记录及工具收藏；下次正常提交时持久化清理。
 */
export function discardResourceFavorites(value: unknown) {
  if (!value || typeof value !== "object" || !("favorites" in value)) return;
  if (Array.isArray(value.favorites))
    value.favorites = value.favorites.filter(
      (entry: unknown) =>
        !entry ||
        typeof entry !== "object" ||
        !("entityType" in entry) ||
        entry.entityType !== "resource",
    );
}

/**
 * Lazily read/validate metadata or seed an absent library and migrate legacy tool
 * favorites once. Cache the snapshot; failures retain original stored data and expose a
 * fallback plus error to the UI.
 *
 * 延迟读取并验证元数据，存储缺失时初始化并一次性迁移旧工具收藏。缓存快照；失败时保留原存储数据，并向 UI 提供回退数据与错误。
 */
export function getLibrary(): Library {
  if (snapshot) return snapshot;
  try {
    const raw = localStorage.getItem(LIBRARY_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      discardResourceFavorites(parsed);
      validateLibrary(parsed);
      snapshot = parsed;
      failure = "";
    } else {
      snapshot = createLibrary();
      let old: unknown = [];
      try {
        old = JSON.parse(localStorage.getItem("web-box:favorites") ?? "[]");
      } catch {
        /*
         * Match the previous hook's tolerant reader; preserve the original legacy key. 沿用先前 Hook 的容错读取方式，保留原始旧存储键。
         */
      }
      if (Array.isArray(old))
        snapshot.favorites = [
          ...new Set(old.filter((x): x is string => typeof x === "string")),
        ].map((entityId) => ({
          entityType: "tool",
          entityId,
          createdAt: now(),
        }));
      localStorage.setItem(LIBRARY_KEY, JSON.stringify(snapshot));
      failure = "";
    }
  } catch (error) {
    failure = String(error);
    snapshot ??= createLibrary();
  }
  return snapshot;
}
/**
 * Validate and write one complete metadata snapshot before publishing it. Recovery must
 * be explicitly enabled after storage failure; file deletion is best-effort after
 * success, not an atomic transaction with IndexedDB.
 * @param next - Complete library draft. / 完整资源库草稿。
 * @param recovery - Permit replacing storage after a prior failure; defaults to false. / 允许在先前失败后替换存储，默认 false。
 * @throws Validation or storage errors; no new snapshot is published. / 验证或存储异常，不发布新快照。
 *
 * 先验证并完整写入元数据快照，再发布更新。存储失败后须显式启用恢复；成功后的文件删除尽力执行，不与 IndexedDB 组成原子事务。
 */
export function commitLibrary(next: Library, recovery = false) {
  getLibrary();
  if (failure && !recovery)
    throw new Error("Storage recovery required: " + failure);
  discardResourceFavorites(next);
  validateLibrary(next);
  /*
   * One atomic localStorage write: failures leave the last committed snapshot intact.
   *
   * 通过一次 localStorage 写入提交，失败时保留上次已提交快照。
   */
  const oldFiles = new Set(
    snapshot?.resources
      .map((r) => r.fileRef)
      .filter((ref): ref is string => !!ref?.startsWith("idb:")),
  );
  localStorage.setItem(LIBRARY_KEY, JSON.stringify(next));
  snapshot = next;
  failure = "";
  emit();
  /*
   * File cleanup follows the successful metadata commit; shared file references remain intact.
   *
   * 元数据成功提交后再清理文件，仍被共享引用的文件保留。
   */
  for (const ref of oldFiles)
    if (!next.resources.some((r) => r.fileRef === ref))
      void deleteFile(ref.slice(4)).catch(() => {});
}
/**
 * Clone the current snapshot, invoke a synchronous draft mutation and commit it; thrown
 * mutation/commit errors propagate without publishing a partial draft.
 *
 * 克隆当前快照，执行同步草稿修改后提交；修改或提交异常向上传播，不发布部分草稿。
 */
export function updateLibrary(mutate: (db: Library) => void) {
  const next = structuredClone(getLibrary());
  mutate(next);
  commitLibrary(next);
}
/**
 * Set or toggle a tool favorite in the shared library; omit enabled to invert
 * its current membership. Repository validation checks tool identities.
 *
 * 在共享资源库设置或切换工具收藏；省略 enabled 则反转当前状态。仓库验证工具标识。
 */
export function setFavorite(
  entityType: "tool",
  entityId: string,
  enabled?: boolean,
) {
  if (entityType !== "tool")
    throw new Error("Only tool favorites are supported");
  updateLibrary((db) => {
    const exists = db.favorites.some(
      (f) => f.entityType === entityType && f.entityId === entityId,
    );
    db.favorites = db.favorites.filter(
      (f) => f.entityType !== entityType || f.entityId !== entityId,
    );
    if (enabled ?? !exists)
      db.favorites.push({ entityType, entityId, createdAt: now() });
  });
}
/**
 * Register a React external-store listener and return idempotent removal.
 *
 * 注册 React 外部存储监听器并返回可重复调用的移除函数。
 */
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
/**
 * Subscribe React to the stable metadata snapshot and expose the last storage error; no
 * separate component copy of library state is maintained.
 *
 * 让 React 订阅稳定元数据快照并暴露最近存储错误，不额外维护组件级资源库副本。
 */
export function useLibrary() {
  const db = useSyncExternalStore(subscribe, getLibrary, getLibrary);
  return { db, error: failure };
}
/*
 * Invalidate the cached snapshot when another document updates or clears library storage;
 * same-window writes notify subscribers directly.
 * 其他文档更新或清空资源库存储时使缓存失效；同窗口写入直接通知订阅者。
 */
if (typeof window !== "undefined")
  window.addEventListener("storage", (event) => {
    if (event.key === LIBRARY_KEY || event.key === null) {
      snapshot = undefined;
      getLibrary();
      emit();
    }
  });
/**
 * Open the version-1 files database and create its object store on upgrade; callers must
 * close successful connections.
 *
 * 打开版本 1 的文件数据库并在升级时创建对象仓库；调用方须关闭成功打开的连接。
 */
function fileDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("web-box-resource-files", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("files");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
/**
 * Store a Blob under an unprefixed file ID; resolve on transaction completion and always
 * close the connection. Database/transaction errors reject.
 *
 * 按不带前缀的文件 ID 保存 Blob，事务完成后才成功返回，始终关闭连接；数据库或事务错误使 Promise 拒绝。
 */
export async function storeFile(id: string, file: Blob) {
  const db = await fileDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("files", "readwrite");
      tx.objectStore("files").put(file, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
/**
 * Read a Blob by unprefixed file ID; missing files reject rather than returning an empty
 * Blob. Always close the connection.
 *
 * 按不带前缀的文件 ID 读取 Blob；文件缺失时拒绝，不返回空 Blob，始终关闭连接。
 */
export async function loadFile(id: string): Promise<Blob> {
  const db = await fileDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction("files").objectStore("files").get(id);
      request.onsuccess = () =>
        request.result
          ? resolve(request.result)
          : reject(new Error("File missing"));
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}
/**
 * Delete a file by unprefixed ID and wait for transaction completion; close the
 * connection on success or failure.
 *
 * 按不带前缀的 ID 删除文件并等待事务完成，成功或失败均关闭连接。
 */
export async function deleteFile(id: string) {
  const db = await fileDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("files", "readwrite");
      tx.objectStore("files").delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
