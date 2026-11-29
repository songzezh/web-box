import { useSyncExternalStore } from "react";
import { externalResourceCategories, resources } from "../../registry/index.ts";
import seeds from "./data/bookmarks.json";
import { importBookmarks, now, stableId } from "./domain.ts";
import { normalizeUrl } from "./bookmarkParser.ts";
import type { Library } from "./types.ts";
export const LIBRARY_KEY = "web-box:resource-library:v1";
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
/** Fail closed on malformed backups. Check every entity and relation before committing. */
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
  const types = [
    "website",
    "documentation",
    "article",
    "repository",
    "online-tool",
    "file",
    "font",
    "other",
  ];
  for (const r of db.resources) {
    if (
      !text(r.title) ||
      !text(r.description) ||
      !types.includes(r.type) ||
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
    if (
      !["tool", "resource"].includes(f.entityType) ||
      !text(f.entityId) ||
      favorites.has(key) ||
      (f.entityType === "resource" &&
        !db.resources.some((r) => r.id === f.entityId))
    )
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
let snapshot: Library | undefined;
let failure = "";
const listeners = new Set<() => void>();
function emit() {
  listeners.forEach((fn) => fn());
}
export function getLibrary(): Library {
  if (snapshot) return snapshot;
  try {
    const raw = localStorage.getItem(LIBRARY_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      validateLibrary(parsed);
      snapshot = parsed;
      failure = "";
    } else {
      snapshot = createLibrary();
      let old: unknown = [];
      try {
        old = JSON.parse(localStorage.getItem("web-box:favorites") ?? "[]");
      } catch {
        /* Match the previous hook's tolerant reader; preserve the original legacy key. */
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
export function commitLibrary(next: Library, recovery = false) {
  getLibrary();
  if (failure && !recovery)
    throw new Error("Storage recovery required: " + failure);
  validateLibrary(next);
  // One atomic localStorage write: failures leave the last committed snapshot intact.
  const oldFiles = new Set(
    snapshot?.resources
      .map((r) => r.fileRef)
      .filter((ref): ref is string => !!ref?.startsWith("idb:")),
  );
  localStorage.setItem(LIBRARY_KEY, JSON.stringify(next));
  snapshot = next;
  failure = "";
  emit();
  // File cleanup follows the successful metadata commit; shared file references remain intact.
  for (const ref of oldFiles)
    if (!next.resources.some((r) => r.fileRef === ref))
      void deleteFile(ref.slice(4)).catch(() => {});
}
export function updateLibrary(mutate: (db: Library) => void) {
  const next = structuredClone(getLibrary());
  mutate(next);
  commitLibrary(next);
}
export function setFavorite(
  entityType: "tool" | "resource",
  entityId: string,
  enabled?: boolean,
) {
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
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
export function useLibrary() {
  const db = useSyncExternalStore(subscribe, getLibrary, getLibrary);
  return { db, error: failure };
}
if (typeof window !== "undefined")
  window.addEventListener("storage", (event) => {
    if (event.key === LIBRARY_KEY || event.key === null) {
      snapshot = undefined;
      getLibrary();
      emit();
    }
  });
function fileDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("web-box-resource-files", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("files");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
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
