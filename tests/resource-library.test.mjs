/**
 * @file Regression coverage: Canonical seeds, inert imports, identity/deduplication,
 * relation cleanup, persistence, binary backup rollback and scoped ordering. Test names
 * specify individual expected behaviors.
 *
 * 回归覆盖：规范种子、惰性导入、标识去重、关系清理、持久化、二进制备份回滚及范围内排序。 各测试名称说明具体预期行为。
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import {
  parseBookmarks,
  normalizeUrl,
  localizedName,
} from "../src/features/resource/bookmarkParser.ts";
import {
  importBookmarks,
  descendants,
  ensureTag,
  mergeTags,
  filterResources,
  removeCategory,
  removeCollection,
  removeResources,
  reorderResource,
} from "../src/features/resource/domain.ts";
import {
  csvCell,
  exportHtml,
  exportCsv,
} from "../src/features/resource/exporter.ts";
import { flattenSource, renderSourceHtml } from '../scripts/lib/bookmark-source.mjs';
const source = JSON.parse(readFileSync('src/features/resource/data/source/bookmarks.source.json', 'utf8'));
const seeds = JSON.parse(
  readFileSync("src/features/resource/data/bookmarks.json", "utf8"),
);
let server, repository, dom;
/*
 * Set up the isolated DOM/module environment used by this file; browser APIs are test
 * doubles where provided.
 * 建立此文件使用的隔离 DOM 与模块环境；已提供的浏览器 API 替身仅用于测试。
 */
before(async () => {
  dom = new JSDOM('<div id="root"></div>', {
    url: "https://example.com/web-box/",
  });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.localStorage = dom.window.localStorage;
  localStorage.setItem(
    "web-box:favorites",
    '["command-cheatsheet","command-cheatsheet"]',
  );
  server = await createServer({
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: "custom",
  });
  repository = await server.ssrLoadModule(
    "/src/features/resource/repository.ts",
  );
});
/*
 * Release mounted roots, Vite resources and DOM handles as implemented below so the test
 * process can exit.
 * 按下方实现释放挂载根节点、Vite 资源及 DOM 引用，使测试进程正常退出。
 */
after(async () => {
  await server?.close();
  dom?.window.close();
});

test("all 408 source bookmarks round-trip through Netscape parsing and match generated seeds", () => {
  assert.equal(source.version, 1);
  assert.equal(source.libraries.length, 3);
  for (const [i, library] of source.libraries.entries()) {
    const seed = seeds[i];
    const parsed = parseBookmarks(renderSourceHtml(library), dom.window.DOMParser);
    assert.equal(library.spaceId, seed.spaceId);
    assert.equal(library.file, seed.file);
    assert.equal(parsed.total, [150, 138, 120][i]);
    assert.equal(parsed.invalid, 0);
    assert.deepEqual(parsed, flattenSource(library));
    const { spaceId, file, ...expected } = seed;
    assert.deepEqual(JSON.parse(JSON.stringify(parsed)), expected);
    assert.ok(parsed.bookmarks.every(b => b.path.length >= 2 && Number.isFinite(Date.parse(b.addedAt))));
  }
});

test("structured source rejects malformed nodes and unsafe URLs before seed generation", () => {
  for (const node of [
    { kind: 'unknown' },
    { kind: 'folder', name: 'Broken', children: null },
    { kind: 'bookmark', title: 'Bad', url: 'javascript:alert(1)' },
    { kind: 'bookmark', title: 'Bad date', url: 'https://example.com/', addedAt: 'invalid' },
  ]) assert.throws(() => flattenSource({ children: [node] }));
});

test("inert Netscape parser decodes entities, hierarchy, unsafe protocols and folder dates", () => {
  const parsed = parseBookmarks(
    '<DL><p><DT><H3 LAST_MODIFIED="1000">01 - 技术 Development</H3><DL><p><DT><H3>Child &amp; Other</H3><DL><p><DT><A HREF="https://example.com/?a=1&amp;b=2" ADD_DATE="1000">A &lt; B</A><DT><A HREF="javascript:alert(1)">Bad</A><script>globalThis.bookmarkExecuted=true</script></DL></DL></DL>',
    dom.window.DOMParser,
  );
  assert.equal(parsed.total, 2);
  assert.equal(parsed.invalid, 1);
  assert.deepEqual(parsed.bookmarks[0].path, [
    "01 - 技术 Development",
    "Child & Other",
  ]);
  assert.equal(parsed.bookmarks[0].title, "A < B");
  assert.equal(parsed.bookmarks[0].url, "https://example.com/?a=1&b=2");
  assert.equal(globalThis.bookmarkExecuted, undefined);
  assert.deepEqual(localizedName("01 - 技术 Development"), {
    en: "Development",
    zh: "技术",
  });
});
test("conservative URL identity preserves meaningful URL components and protocol", () => {
  assert.equal(normalizeUrl("HTTPS://EXAMPLE.COM:443"), "https://example.com/");
  assert.notEqual(
    normalizeUrl("http://example.com"),
    normalizeUrl("https://example.com"),
  );
  assert.notEqual(
    normalizeUrl("https://example.com/A?q=1#x"),
    normalizeUrl("https://example.com/a?q=1#x"),
  );
  for (const value of [
    "javascript:alert(1)",
    "data:text/html,x",
    "file:///tmp/a",
    "https://user:pw@example.com",
    "//example.com",
    "bad",
  ])
    assert.equal(normalizeUrl(value), undefined);
});
test("folder identity distinguishes separators inside names, and optional icons remain inert source metadata", () => {
  const parsed = parseBookmarks(
    '<DL><DT><H3>A/B</H3><DL><DT><A HREF="https://example.com/one" ICON="data:image/png;base64,AAAA">One</A></DL><DT><H3>A</H3><DL><DT><H3>B</H3><DL><DT><A HREF="https://example.com/two">Two</A></DL></DL></DL>',
    dom.window.DOMParser,
  );
  assert.equal(parsed.bookmarks[0].icon, "data:image/png;base64,AAAA");
  const { db } = importBookmarks(
    repository.createLibrary(),
    parsed,
    "general",
    "nested.html",
  );
  const categoryIds = [
    "https://example.com/one",
    "https://example.com/two",
  ].map((url) => {
    const resource = db.resources.find((r) => r.url === url);
    return db.categoryRelations.find((x) => x.resourceId === resource.id)
      .categoryId;
  });
  assert.notEqual(categoryIds[0], categoryIds[1]);
  repository.validateLibrary(db);
  assert.equal(
    db.sources.find(
      (s) => s.sourceFile === "nested.html" && s.originalTitle === "One",
    ).originalIcon,
    "data:image/png;base64,AAAA",
  );
  const rootless = parseBookmarks(
    '<DL><DT><A HREF="https://example.com/rootless">Rootless</A></DL>',
    dom.window.DOMParser,
  );
  const imported = importBookmarks(db, rootless, "general", "rootless.html").db;
  assert.deepEqual(rootless.bookmarks[0].path, []);
  assert.deepEqual(
    imported.sources.find((s) => s.sourceFile === "rootless.html").originalPath,
    [],
  );
});
test("seeds deduplicate URLs across spaces, preserve every source and import idempotently", () => {
  const db = repository.createLibrary();
  repository.validateLibrary(db);
  assert.equal(
    db.sources.filter((s) => s.sourceType === "imported").length,
    408,
  );
  const calendar = db.resources.filter(
    (r) => r.url === "https://calendar.google.com/",
  );
  assert.equal(calendar.length, 1);
  const spaces = new Set(
    db.categoryRelations
      .filter((x) => x.resourceId === calendar[0].id)
      .map((x) => db.categories.find((c) => c.id === x.categoryId).spaceId),
  );
  assert.ok(spaces.has("software-engineering"));
  assert.ok(spaces.has("daily-life"));
  let next = db;
  for (const seed of seeds)
    next = importBookmarks(next, seed, seed.spaceId, seed.file).db;
  assert.deepEqual(next, db);
  const original = db.resources.find((r) => r.url === "https://github.com/");
  original.description = "User description";
  const imported = importBookmarks(
    db,
    seeds[0],
    seeds[0].spaceId,
    seeds[0].file,
  );
  assert.equal(
    imported.db.resources.find((r) => r.id === original.id).description,
    "User description",
  );
  console.log(
    "RESOURCE AUDIT",
    JSON.stringify({
      originals: 408,
      bookmarkUnique: new Set(
        seeds.flatMap((s) => s.bookmarks.map((b) => normalizeUrl(b.url))),
      ).size,
      total: db.resources.length,
      categories: db.categories.length,
      legacySources: db.sources.filter((s) => s.id.startsWith("legacy:"))
        .length,
      fonts: db.resources.filter((r) => r.type === "font").length,
    }),
  );
});
test("tag normalization, merge and multi-tag AND/OR filtering are independent of categories", () => {
  const db = repository.createLibrary();
  const r = db.resources[0];
  const a = ensureTag(db, "  Test   TAG ");
  assert.equal(ensureTag(db, "test tag").id, a.id);
  const b = ensureTag(db, "Another");
  const c = ensureTag(db, "Third");
  db.tagRelations.push(
    { resourceId: r.id, tagId: a.id },
    { resourceId: r.id, tagId: b.id },
  );
  assert.equal(filterResources(db, { tags: [a.id, c.id] }).length, 0);
  assert.equal(
    filterResources(db, { tags: [a.id, c.id], tagMode: "or" }).length,
    1,
  );
  mergeTags(db, a.id, b.id);
  assert.equal(db.tagRelations.filter((x) => x.resourceId === r.id).length, 1);
  assert.ok(!db.tags.some((t) => t.id === a.id));
  repository.validateLibrary(db);
});
test("category and collection deletion preserve resource entities; resource deletion cleans references", () => {
  const db = repository.createLibrary();
  const count = db.resources.length;
  const id = db.categories.find((c) => c.parentId === null).id;
  const tree = descendants(db, id);
  removeCategory(db, id);
  assert.equal(db.resources.length, count);
  assert.ok(db.categoryRelations.every((r) => !tree.has(r.categoryId)));
  const r = db.resources[0];
  db.collections.push({
    id: "collection",
    name: "Test",
    order: 0,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  });
  db.collectionRelations.push({
    resourceId: r.id,
    collectionId: "collection",
    order: 0,
  });
  removeCollection(db, "collection");
  assert.equal(db.resources.length, count);
  removeResources(db, [r.id]);
  assert.ok(db.sources.every((s) => s.resourceId !== r.id));
  assert.ok(!db.favorites.some((f) => f.entityId === r.id));
  repository.validateLibrary(db);
});
test("legacy tool favorites migrate once; unified favorites persist and reject unsafe transactions", async () => {
  const db = repository.getLibrary();
  assert.deepEqual(
    db.favorites.map((f) => [f.entityType, f.entityId]),
    [["tool", "command-cheatsheet"]],
  );
  const id = db.resources[0].id;
  assert.throws(() => repository.setFavorite("resource", id, true));
  const legacy = structuredClone(db);
  legacy.favorites.push({ entityType: "resource", entityId: id, createdAt: legacy.resources[0].createdAt });
  const backupService = await server.ssrLoadModule("/src/features/resource/backup.ts");
  const restored = backupService.parseBackup(legacy).library;
  assert.deepEqual(restored.resources, db.resources);
  assert.deepEqual(restored.favorites, db.favorites);
  // Reload old localStorage without rewriting unrelated keys or resource records.
  // 重载历史存储，不改写无关存储键和资源记录。
  const historical = structuredClone(db);
  historical.favorites.push({ entityType: "resource", entityId: id, createdAt: db.resources[0].createdAt });
  localStorage.setItem(repository.LIBRARY_KEY, JSON.stringify(historical));
  window.dispatchEvent(new window.StorageEvent("storage", { key: repository.LIBRARY_KEY }));
  assert.deepEqual(repository.getLibrary().resources, db.resources);
  assert.deepEqual(repository.getLibrary().favorites, db.favorites);
  assert.equal(JSON.parse(localStorage.getItem(repository.LIBRARY_KEY)).favorites.length, 2);
  repository.setFavorite("tool", "command-cheatsheet", false);
  assert.ok(
    !repository.getLibrary().favorites.some((f) => f.entityType === "tool"),
  );
  const saved = localStorage.getItem(repository.LIBRARY_KEY);
  const bad = structuredClone(repository.getLibrary());
  bad.resources[0].url = "javascript:bad";
  assert.throws(() => repository.commitLibrary(bad));
  assert.equal(localStorage.getItem(repository.LIBRARY_KEY), saved);
  const cyclic = structuredClone(repository.getLibrary());
  cyclic.categories[0].parentId = cyclic.categories[0].id;
  assert.throws(() => repository.commitLibrary(cyclic));
  repository.validateLibrary(JSON.parse(saved));
  assert.ok(localStorage.getItem("web-box:favorites"));
});
test("JSON roundtrip is lossless; HTML roundtrip preserves folder links; CSV escapes formulas", () => {
  const db = repository.createLibrary();
  const restored = JSON.parse(JSON.stringify(db));
  repository.validateLibrary(restored);
  assert.deepEqual(restored, db);
  const html = exportHtml(db, db.resources);
  const parsed = parseBookmarks(html, dom.window.DOMParser);
  const expected = new Set(
    db.resources.filter((r) => r.url).map((r) => normalizeUrl(r.url)),
  );
  assert.deepEqual(
    new Set(parsed.bookmarks.map((b) => normalizeUrl(b.url))),
    expected,
  );
  assert.equal(parsed.invalid, 0);
  assert.equal(csvCell(" =1+1"), '"\' =1+1"');
  assert.ok(
    exportCsv(db, [
      { ...db.resources[0], title: '=HYPERLINK("bad")' },
    ]).includes('"\'=HYPERLINK(""bad"")"'),
  );
});
test("search spans category, tags, collections and descendants, returning unique entities", () => {
  const db = repository.createLibrary();
  const r = db.resources[0];
  const tag = ensureTag(db, "Unique Search Tag");
  db.tagRelations.push({ resourceId: r.id, tagId: tag.id });
  assert.equal(filterResources(db, { q: "Unique Search Tag" }).length, 1);
  const category = db.categories.find((c) => c.parentId === null);
  const all = filterResources(db, { category: category.id });
  assert.equal(new Set(all.map((r) => r.id)).size, all.length);
  assert.ok(all.length > 0);
});
test("backup envelope validates binary references and recovery is explicit", async () => {
  const backupService = await server.ssrLoadModule(
    "/src/features/resource/backup.ts",
  );
  const db = repository.createLibrary();
  const backup = await backupService.createBackup(db);
  assert.deepEqual(
    backupService.parseBackup(JSON.parse(JSON.stringify(backup))),
    backup,
  );
  const broken = structuredClone(backup);
  broken.library.resources[0].fileRef = "idb:test-file";
  assert.throws(() => backupService.parseBackup(broken));
  const damaged = structuredClone(db);
  damaged.categories[0].name.zh = { bad: true };
  assert.throws(() => repository.validateLibrary(damaged));
  await backupService.restoreBackup(backup);
  assert.deepEqual(repository.getLibrary(), db);
});
test("quota failures and corrupt storage preserve the last saved data without partial imports", () => {
  const original = localStorage.getItem(repository.LIBRARY_KEY);
  const snapshot = repository.getLibrary();
  const descriptor = Object.getOwnPropertyDescriptor(
    dom.window.Storage.prototype,
    "setItem",
  );
  try {
    dom.window.Storage.prototype.setItem = () => {
      throw new Error("QuotaExceededError");
    };
    const next = structuredClone(snapshot);
    next.resources[0].title = "Must roll back";
    assert.throws(() => repository.commitLibrary(next));
    assert.equal(repository.getLibrary(), snapshot);
  } finally {
    Object.defineProperty(dom.window.Storage.prototype, "setItem", descriptor);
  }
  assert.equal(localStorage.getItem(repository.LIBRARY_KEY), original);
  localStorage.setItem(repository.LIBRARY_KEY, "{corrupt");
  window.dispatchEvent(
    new dom.window.StorageEvent("storage", { key: repository.LIBRARY_KEY }),
  );
  assert.throws(
    () => repository.commitLibrary(repository.createLibrary()),
    /recovery/,
  );
  assert.equal(localStorage.getItem(repository.LIBRARY_KEY), "{corrupt");
  repository.commitLibrary(snapshot, true);
  assert.deepEqual(repository.getLibrary(), snapshot);
});
test("binary backup restores exact file bytes and rolls staged files back on metadata failure", async () => {
  const service = await server.ssrLoadModule(
    "/src/features/resource/backup.ts",
  );
  const blobs = new Map([
    [
      "fixture",
      new Blob([new Uint8Array([0, 1, 127, 128, 255])], { type: "font/woff2" }),
    ],
  ]);
  const binaryStore = {
    get: async (id) => {
      if (!blobs.has(id)) throw Error("Missing");
      return blobs.get(id);
    },
    put: async (id, blob) => {
      blobs.set(id, blob);
    },
    remove: async (id) => {
      blobs.delete(id);
    },
  };
  const db = repository.createLibrary();
  db.resources[0].fileRef = "idb:fixture";
  const backup = await service.createBackup(db, binaryStore);
  assert.equal(backup.files["idb:fixture"].data, "AAF/gP8=");
  await service.restoreBackup(backup, binaryStore);
  const ref = repository.getLibrary().resources[0].fileRef;
  assert.notEqual(ref, "idb:fixture");
  assert.deepEqual(
    [...new Uint8Array(await blobs.get(ref.slice(4)).arrayBuffer())],
    [0, 1, 127, 128, 255],
  );
  const size = blobs.size;
  const saved = localStorage.getItem(repository.LIBRARY_KEY);
  const descriptor = Object.getOwnPropertyDescriptor(
    dom.window.Storage.prototype,
    "setItem",
  );
  try {
    dom.window.Storage.prototype.setItem = () => {
      throw Error("Quota");
    };
    await assert.rejects(service.restoreBackup(backup, binaryStore));
    assert.equal(blobs.size, size);
    assert.equal(localStorage.getItem(repository.LIBRARY_KEY), saved);
  } finally {
    Object.defineProperty(dom.window.Storage.prototype, "setItem", descriptor);
  }
});

test("manual category ordering includes descendants and preserves other category and global orders", () => {
  const db = repository.createLibrary();
  const category = db.categories.find((c) => c.parentId === null);
  const before = filterResources(db, {
    category: category.id,
    sort: "manual",
  }).map((r) => r.id);
  assert.ok(before.length > 1);
  const globalOrder = db.resources.map((r) => r.id);
  const scope = descendants(db, category.id);
  const unrelated = db.categoryRelations
    .filter((r) => !scope.has(r.categoryId))
    .map((r) => ({ ...r }));
  reorderResource(db, before[1], before, "up", category.id);
  const after = filterResources(db, {
    category: category.id,
    sort: "manual",
  }).map((r) => r.id);
  assert.equal(after[0], before[1]);
  assert.equal(after[1], before[0]);
  assert.deepEqual(
    db.resources.map((r) => r.id),
    globalOrder,
  );
  assert.deepEqual(
    db.categoryRelations.filter((r) => !scope.has(r.categoryId)),
    unrelated,
  );
});
