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
  countResourceMemberships,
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
import {
  flattenSource,
  renderSourceHtml,
} from "../scripts/lib/bookmark-source.mjs";
import { resourceUrlKey } from "../src/features/resource/urlIdentity.ts";
import { resourceOverview } from "../src/features/resource/overview.ts";
import { parseDesignSystemReadme } from "../scripts/lib/design-system-source.mjs";
const source = JSON.parse(
  readFileSync(
    "src/features/resource/data/source/bookmarks.source.json",
    "utf8",
  ),
);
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

test("software pattern comparison keys retain meaningful distinctions and book editions", () => {
  assert.equal(
    resourceUrlKey(" http://GitHub.com:80/Example/Repo.git/?utm_source=x "),
    resourceUrlKey("https://github.com/example/repo"),
  );
  assert.equal(
    resourceUrlKey("https://example.com/article/?utm_medium=x&gclid=y"),
    resourceUrlKey("http://example.com/article"),
  );
  for (const [a, b] of [
    ["https://example.com/a?q=1", "https://example.com/a?q=2"],
    ["https://example.com/a#layout", "https://example.com/a#forms"],
    [
      "https://martinfowler.com/eaaCatalog",
      "https://martinfowler.com/articles/patterns-of-distributed-systems/",
    ],
    ["https://github.com/a/b", "https://github.com/a/b/blob/main/README.md"],
    [
      "https://amazon.com/name/dp/0134685997/ref=abc",
      "https://amazon.com/name/dp/0321356683/ref=abc",
    ],
  ])
    assert.notEqual(resourceUrlKey(a), resourceUrlKey(b));
  assert.equal(
    resourceUrlKey(
      "https://www.amazon.com/name/dp/0134685997/ref=abc?keywords=x",
    ),
    resourceUrlKey("https://amazon.com/dp/0134685997"),
  );
  assert.equal(resourceUrlKey("javascript:alert(1)"), undefined);
  assert.notEqual(
    resourceUrlKey("http://example.com/a", { preserveProtocol: true }),
    resourceUrlKey("https://example.com/a", { preserveProtocol: true }),
  );
});

test("software patterns append globally, preserve user data and remain idempotent across seed versions", async () => {
  const { addSoftwarePatterns } = await server.ssrLoadModule(
    "/src/features/resource/softwarePatterns.ts",
  );
  const entries = JSON.parse(
    readFileSync("src/features/resource/data/software-patterns.json"),
  ).resources;
  const db = repository.createLibrary();
  const before = structuredClone(db);
  addSoftwarePatterns(db);
  repository.validateLibrary(db);
  assert.equal(db.resources.length - before.resources.length, 111);
  assert.equal(db.categories.length, before.categories.length);
  assert.equal(db.tags.length - before.tags.length, 40);
  for (const key of [
    "resources",
    "categories",
    "tags",
    "categoryRelations",
    "tagRelations",
    "sources",
    "spaces",
    "collections",
    "collectionRelations",
    "favorites",
  ])
    assert.deepEqual(
      db[key].slice(0, before[key].length),
      before[key],
      key + " preserved",
    );
  const saved = structuredClone(db);
  addSoftwarePatterns(db);
  assert.deepEqual(db, saved);
  db.seedVersion = 1; // Same batch replay after a restored old revision marker.
  addSoftwarePatterns(db);
  assert.deepEqual(db, saved);
  const keys = db.resources
    .filter((r) => r.url)
    .map((r) => resourceUrlKey(r.url));
  assert.equal(keys.length, new Set(keys).size);
  // Assert the canonical dataset rather than an optional historical report artifact.
  assert.equal(entries.length, 111);
  for (const originalTitle of [
    "Django Design Patterns and Best Practices",
    "MongoDB Applied Design Patterns",
    "Design-Patterns-Elements-Reusable-Object-Oriented",
    "Head-First-Design-Patterns-Brain-Friendly",
    "Effective-Java-3rd-Joshua-Bloch",
    "Node.js Design Patterns",
    "Object Design Style Guide",
  ])
    assert.equal(
      entries.filter((e) => e.originalTitle === originalTitle).length,
      1,
    );
  assert.ok(
    entries.every(
      (e) =>
        /^https?:/.test(e.url) &&
        !e.url.includes("shields.io") &&
        !e.url.includes("creativecommons.org"),
    ),
  );
  for (const entry of entries) {
    const r = db.resources.find((r) => r.url === entry.url);
    assert.ok(filterResources(db, { q: r.title }).some((x) => x.id === r.id));
    assert.ok(
      filterResources(db, { category: entry.categoryIds[0] }).some(
        (x) => x.id === r.id,
      ),
    );
    const tag = db.tagRelations.find((t) => t.resourceId === r.id);
    assert.ok(
      filterResources(db, { tags: [tag.tagId] }).some((x) => x.id === r.id),
    );
  }
  // A custom resource in a different space using the legacy URL must win over its redirect.
  const custom = repository.createLibrary();
  const entry = entries.find((e) => e.originalUrl.includes("raywenderlich"));
  const r = {
    ...before.resources[0],
    id: "custom-existing",
    title: "My title",
    description: "My notes",
    url: entry.originalUrl,
  };
  custom.resources.push(r);
  custom.categoryRelations.push({
    resourceId: r.id,
    categoryId: "fonts",
    order: 999,
  });
  const relations = structuredClone(custom.categoryRelations);
  addSoftwarePatterns(custom);
  assert.deepEqual(
    custom.resources.find((x) => x.id === r.id),
    r,
  );
  assert.deepEqual(
    custom.categoryRelations.slice(0, relations.length),
    relations,
  );
  assert.ok(!custom.resources.some((x) => x.url === entry.url));
  assert.equal(custom.resources.length, before.resources.length + 111);
  repository.validateLibrary(custom);
});

test("incremental organization reuses current IDs, semantic tag aliases and parent folders without recreating a tree", async () => {
  const { addSoftwarePatterns } = await server.ssrLoadModule(
    "/src/features/resource/softwarePatterns.ts",
  );
  const seed = JSON.parse(
    readFileSync("src/features/resource/data/software-patterns.json"),
  );
  const original = repository.createLibrary();
  const patterns = original.categories.find(
    (c) => c.name.en === "Design Patterns",
  );
  const db = structuredClone(original);
  removeCategory(db, patterns.id);
  // Reimported category with a different ID, same existing path and custom display order.
  const frontend = db.categories.find((c) => c.name.en === "Frontend");
  const oldId = frontend.id;
  frontend.id = "user:frontend";
  frontend.name = { en: "Front-End Development", zh: "前端开发" };
  frontend.order = 999;
  db.categoryRelations.forEach((r) => {
    if (r.categoryId === oldId) r.categoryId = frontend.id;
  });
  const architecture = db.categories.find((c) => c.id === patterns.parentId);
  const architectureId = architecture.id;
  architecture.id = "user:architecture";
  architecture.name = { en: "Software Architecture", zh: "软件架构" };
  db.categories.forEach((c) => {
    if (c.parentId === architectureId) c.parentId = architecture.id;
  });
  db.categoryRelations.forEach((r) => {
    if (r.categoryId === architectureId) r.categoryId = architecture.id;
  });
  const equivalentTags = [
    "design_patterns",
    "technical-books",
    "ML",
    "frontend-development",
    "cloud",
    "node",
  ];
  for (const name of equivalentTags) ensureTag(db, name);
  const before = structuredClone(db);
  addSoftwarePatterns(db);
  repository.validateLibrary(db);
  assert.deepEqual(db.categories, before.categories);
  assert.deepEqual(db.spaces, before.spaces);
  assert.deepEqual(
    db.resources.slice(0, before.resources.length),
    before.resources,
  );
  assert.deepEqual(
    db.categoryRelations.slice(0, before.categoryRelations.length),
    before.categoryRelations,
  );
  assert.deepEqual(db.tags.slice(0, before.tags.length), before.tags);
  assert.equal(db.resources.length - before.resources.length, 111);
  const general = db.resources.find((r) => r.url === seed.resources[0].url);
  assert.ok(
    db.categoryRelations.some(
      (r) => r.resourceId === general.id && r.categoryId === architecture.id,
    ),
  );
  assert.ok(!db.categories.some((c) => c.id === patterns.id));
  assert.ok(
    db.categoryRelations.some(
      (r) =>
        r.categoryId === "user:frontend" &&
        !before.categoryRelations.some((x) => x.resourceId === r.resourceId),
    ),
  );
  for (const name of [
    "Design Patterns",
    "Technical Book",
    "Machine Learning",
    "Cloud Computing",
    "Node.js",
  ])
    assert.ok(
      !db.tags.some((t) => t.name === name),
      name + " reused its equivalent",
    );
  const saved = structuredClone(db);
  addSoftwarePatterns(db);
  assert.deepEqual(db, saved);
  const missing = structuredClone(original);
  for (const c of [...missing.categories].filter(
    (c) => c.spaceId === "software-engineering" && !c.parentId,
  ))
    removeCategory(missing, c.id);
  const missingBefore = structuredClone(missing);
  addSoftwarePatterns(missing);
  assert.deepEqual(missing, missingBefore); // No destination: defer, do not create a category or tag.
  assert.equal(missing.seedVersion, 1);
  missing.categories = structuredClone(original.categories);
  addSoftwarePatterns(missing);
  assert.equal(missing.seedVersion, 2);
  const alreadyUpgraded = structuredClone(original);
  alreadyUpgraded.seedVersion = 2;
  const upgradedBefore = structuredClone(alreadyUpgraded);
  addSoftwarePatterns(alreadyUpgraded);
  assert.deepEqual(alreadyUpgraded, upgradedBefore); // No movement of a previous batch.
});

test("software seed upgrade persists once, survives reload and protects stored data on quota failure", async () => {
  const original = structuredClone(repository.getLibrary());
  const baseline = repository.createLibrary();
  try {
    repository.commitLibrary(baseline);
    await Promise.all([
      repository.upgradeSoftwareResources(),
      repository.upgradeSoftwareResources(),
    ]);
    const raw = localStorage.getItem(repository.LIBRARY_KEY);
    assert.equal(JSON.parse(raw).seedVersion, 2);
    window.dispatchEvent(
      new window.StorageEvent("storage", { key: repository.LIBRARY_KEY }),
    );
    await repository.upgradeSoftwareResources();
    assert.equal(localStorage.getItem(repository.LIBRARY_KEY), raw);
    repository.commitLibrary(baseline);
    const stored = localStorage.getItem(repository.LIBRARY_KEY);
    const descriptor = Object.getOwnPropertyDescriptor(
      dom.window.Storage.prototype,
      "setItem",
    );
    try {
      dom.window.Storage.prototype.setItem = () => {
        throw Error("Quota");
      };
      await assert.rejects(repository.upgradeSoftwareResources(), /Quota/);
      assert.equal(localStorage.getItem(repository.LIBRARY_KEY), stored);
      assert.equal(repository.getLibrary().seedVersion, 1);
    } finally {
      Object.defineProperty(
        dom.window.Storage.prototype,
        "setItem",
        descriptor,
      );
    }
    await repository.upgradeSoftwareResources();
    assert.equal(repository.getLibrary().seedVersion, 2);
  } finally {
    repository.commitLibrary(original);
  }
});

test("design-system table parser preserves row semantics, unknown attributes and non-repository links", () => {
  const markdown = `![cover](/cover.png)
[Contribute](https://example.com/pulls)

| Name | Components | Voice & Tone | Designers Kit | Source code * |
| --- | --- | --- | --- | --- |
| [Kit](https://example.com/#/kit) | 👍 | | 👍 | [:octocat:](https://github.com/example) |
| [Guide](https://example.com/guide) | | 👍 | | :closed_lock_with_key: |
| [Repo](https://github.com/example/repo) | 👍 | | | [:octocat:](https://github.com/example/repo) |
| [Notes](https://example.com/docs) | | | | [:globe_with_meridians:](https://example.com/release-notes#latest) |
`;
  const parsed = parseDesignSystemReadme(markdown);
  assert.equal(parsed.rows.length, 4);
  assert.equal(parsed.excluded.length, 2);
  assert.equal(parsed.rows[0].primaryUrl, "https://example.com/#/kit");
  assert.equal(parsed.rows[0].components, "supported");
  assert.equal(parsed.rows[0].voiceAndTone, "not-specified");
  assert.equal(
    parsed.rows[0].relatedLinks[0].url,
    "https://github.com/example",
  );
  assert.equal(parsed.rows[1].sourceAccess, "restricted");
  assert.deepEqual(parsed.rows[1].relatedLinks, []);
  assert.equal(
    parsed.rows[3].relatedLinks[0].url,
    "https://example.com/release-notes#latest",
  );
  assert.throws(
    () =>
      parseDesignSystemReadme(
        markdown.replace("| 👍 | | 👍 |", "| No | | 👍 |"),
      ),
    /Unknown attribute/,
  );
  const source = JSON.parse(
    readFileSync(
      "src/features/resource/data/source/design-systems.source.json",
    ),
  );
  assert.equal(source.rows.length, 160);
  assert.equal(source.rows.flatMap((r) => r.relatedLinks).length, 115);
  assert.equal(source.excluded.length, 3);
  assert.ok(
    source.rows.every(
      (r) =>
        ["supported", "not-specified"].includes(r.components) &&
        ["supported", "not-specified"].includes(r.voiceAndTone) &&
        ["supported", "not-specified"].includes(r.designerResources),
    ),
  );
});

test("design systems preserve all existing data, distinct products and single-record related links", async () => {
  const { addSoftwarePatterns } = await server.ssrLoadModule(
    "/src/features/resource/softwarePatterns.ts",
  );
  const { addDesignSystems } = await server.ssrLoadModule(
    "/src/features/resource/designSystems.ts",
  );
  const seed = JSON.parse(
    readFileSync("src/features/resource/data/design-systems.json"),
  );
  const audit = JSON.parse(
    readFileSync("docs/resource/design-systems-audit.json"),
  );
  const db = repository.createLibrary();
  addSoftwarePatterns(db);
  const before = structuredClone(db);
  const result = addDesignSystems(db);
  assert.deepEqual(result, { added: 158, duplicates: 0, deferred: 0 });
  repository.validateLibrary(db);
  assert.equal(db.seedVersion, 3);
  assert.equal(db.resources.length, 639);
  assert.equal(db.tags.length - before.tags.length, 8);
  for (const key of Object.keys(before).filter((key) =>
    Array.isArray(before[key]),
  ))
    assert.deepEqual(
      db[key].slice(0, before[key].length),
      before[key],
      key + " preserves all historical data",
    );
  assert.deepEqual(db.categories, before.categories);
  assert.deepEqual(db.spaces, before.spaces);
  assert.equal(
    new Set(db.resources.filter((r) => r.url).map((r) => resourceUrlKey(r.url)))
      .size,
    db.resources.filter((r) => r.url).length,
  );
  const saved = structuredClone(db);
  addDesignSystems(db);
  assert.deepEqual(db, saved);
  db.seedVersion = 2;
  addDesignSystems(db);
  assert.deepEqual(db, saved);
  assert.equal(audit.summary.sourceTableRows, 160);
  assert.equal(
    seed.resources.length + audit.existing.length + audit.omitted.length,
    160,
  );
  const get = (title) => db.resources.find((r) => r.title === title);
  for (const [a, b] of [
    ["KoliBri — Public UI", "Kolibri Design System — Learning Equality"],
    ["Base UI", "MUI Material UI"],
    ["Fluent UI — Component Documentation", "Microsoft Fluent 2 Design System"],
    ["IBM Carbon Design System", "IBM Design Language"],
    ["IBM Design Language", "IBM Northstar"],
  ])
    assert.notEqual(get(a).id, get(b).id);
  for (const title of ["SAP Fundamental", "OpenUI5", "JB Design System"])
    assert.equal(db.resources.filter((r) => r.title === title).length, 1);
  assert.equal(get("JB Design System").type, "documentation");
  assert.ok(
    !db.resources.some(
      (r) => r.url === "https://github.com/microsoft/fluentui",
    ),
  );
  const fluent = seed.resources.filter((r) => r.title.includes("Fluent"));
  assert.ok(
    fluent.every((r) =>
      r.description.includes("https://github.com/microsoft/fluentui"),
    ),
  );
  assert.ok(
    get("GitHub Primer").description.includes(
      "Related organization: https://github.com/primer/",
    ),
  );
  assert.ok(
    get("Ontario Design System").description.includes("Related release notes:"),
  );
  assert.ok(get("Foyer Design System").description.includes("restricted"));
  assert.ok(get("AT UIKIT").url.endsWith("#/en"));
  assert.ok(get("Pinterest Gestalt").url.endsWith("#/"));
  assert.ok(seed.resources.every((r) => !r.tags.includes("Open Source")));
  const uiverse = before.resources.find((r) => r.title === "Uiverse");
  assert.deepEqual(
    db.resources.find((r) => r.id === uiverse.id),
    uiverse,
  );
  for (const entry of seed.resources) {
    const r = db.resources.find((r) => r.url === entry.url);
    assert.equal(
      r.id,
      "url:" +
        encodeURIComponent(
          resourceUrlKey(entry.url, { preserveProtocol: true }),
        ),
    );
    assert.ok(
      filterResources(db, { q: entry.title }).some((x) => x.id === r.id),
    );
    assert.ok(
      filterResources(db, { category: entry.categoryIds[0] }).some(
        (x) => x.id === r.id,
      ),
    );
    const relation = db.tagRelations.find((x) => x.resourceId === r.id);
    assert.ok(
      filterResources(db, { tags: [relation.tagId] }).some(
        (x) => x.id === r.id,
      ),
    );
  }
});

test("design project identities match custom repository and legacy URLs without merging organizations or different purposes", async () => {
  const { addSoftwarePatterns } = await server.ssrLoadModule(
    "/src/features/resource/softwarePatterns.ts",
  );
  const { addDesignSystems } = await server.ssrLoadModule(
    "/src/features/resource/designSystems.ts",
  );
  const db = repository.createLibrary();
  addSoftwarePatterns(db);
  const custom = (id, url) => ({
    ...db.resources[0],
    id,
    url,
    title: "User title " + id,
    description: "User notes",
    visitCount: 42,
  });
  const ant = custom(
    "custom-ant",
    " http://github.com/Ant-Design/Ant-Design.git/?utm_source=bookmark ",
  );
  ant.url = ant.url.trim(); // Valid serialized storage may retain noncanonical URL spelling.
  const oldHero = custom("custom-hero", "https://nextui.org/");
  const org = custom("custom-org", "https://github.com/primer/");
  const figmaRepo = custom(
    "custom-flowbite-repo",
    "https://github.com/themesberg/flowbite",
  );
  const sharedFluentRepo = custom(
    "custom-fluent-repo",
    "https://github.com/microsoft/fluentui",
  );
  db.resources.push(ant, oldHero, org, figmaRepo, sharedFluentRepo);
  for (const r of [ant, oldHero, org, figmaRepo, sharedFluentRepo])
    db.categoryRelations.push({
      resourceId: r.id,
      categoryId: "ext-data",
      order: 900,
    });
  ensureTag(db, "design-system");
  ensureTag(db, "voice-and-tone");
  ensureTag(db, "designer_resources");
  const before = structuredClone(db);
  const result = addDesignSystems(db);
  assert.equal(result.duplicates, 2);
  assert.equal(result.added, 156);
  repository.validateLibrary(db);
  for (const key of Object.keys(before).filter((key) =>
    Array.isArray(before[key]),
  ))
    assert.deepEqual(db[key].slice(0, before[key].length), before[key]);
  assert.ok(!db.resources.some((r) => r.title === "Ant Design"));
  assert.ok(!db.resources.some((r) => r.title === "HeroUI"));
  assert.ok(db.resources.some((r) => r.title === "GitHub Primer"));
  assert.ok(
    db.resources.some((r) => r.title === "Flowbite Design System — Figma Kit"),
  );
  assert.ok(
    db.resources.some((r) => r.title === "Fluent UI — Component Documentation"),
  );
  assert.ok(
    db.resources.some((r) => r.title === "Microsoft Fluent 2 Design System"),
  );
  assert.ok(
    !db.tags.some(
      (t) =>
        t.name === "Design Systems" ||
        t.name === "Voice & Tone" ||
        t.name === "Designer Resources",
    ),
  );
  const noTargets = repository.createLibrary();
  addSoftwarePatterns(noTargets);
  for (const c of [...noTargets.categories].filter((c) => !c.parentId))
    removeCategory(noTargets, c.id);
  const empty = structuredClone(noTargets);
  const deferred = addDesignSystems(noTargets);
  assert.equal(deferred.deferred, 158);
  assert.deepEqual(noTargets, empty);
});

test("ordered design upgrade persists revisions once, survives reload and rolls back quota failures", async () => {
  const original = structuredClone(repository.getLibrary());
  try {
    repository.commitLibrary(repository.createLibrary());
    await Promise.all([
      repository.upgradeResourceLibrary(),
      repository.upgradeResourceLibrary(),
    ]);
    const raw = localStorage.getItem(repository.LIBRARY_KEY);
    assert.equal(JSON.parse(raw).seedVersion, 5);
    assert.equal(JSON.parse(raw).resources.length, 645);
    window.dispatchEvent(
      new window.StorageEvent("storage", { key: repository.LIBRARY_KEY }),
    );
    await repository.upgradeResourceLibrary();
    assert.equal(localStorage.getItem(repository.LIBRARY_KEY), raw);
    const version2 = repository.createLibrary();
    const { addSoftwarePatterns } = await server.ssrLoadModule(
      "/src/features/resource/softwarePatterns.ts",
    );
    addSoftwarePatterns(version2);
    repository.commitLibrary(version2);
    const stored = localStorage.getItem(repository.LIBRARY_KEY);
    const descriptor = Object.getOwnPropertyDescriptor(
      dom.window.Storage.prototype,
      "setItem",
    );
    try {
      dom.window.Storage.prototype.setItem = () => {
        throw Error("Quota");
      };
      await assert.rejects(repository.upgradeResourceLibrary(), /Quota/);
      assert.equal(localStorage.getItem(repository.LIBRARY_KEY), stored);
      assert.equal(repository.getLibrary().seedVersion, 2);
    } finally {
      Object.defineProperty(
        dom.window.Storage.prototype,
        "setItem",
        descriptor,
      );
    }
    await repository.upgradeResourceLibrary();
    assert.equal(repository.getLibrary().seedVersion, 5);
  } finally {
    repository.commitLibrary(original);
  }
});

test("gradient tools append 10 Talizen resources with bilingual search keywords, valid categories and idempotency", async () => {
  const { addSoftwarePatterns } = await server.ssrLoadModule(
    "/src/features/resource/softwarePatterns.ts",
  );
  const { addDesignSystems } = await server.ssrLoadModule(
    "/src/features/resource/designSystems.ts",
  );
  const { applyTaxonomyRevision } = await server.ssrLoadModule(
    "/src/features/resource/taxonomy.ts",
  );
  const { addGradientTools } = await server.ssrLoadModule(
    "/src/features/resource/gradientTools.ts",
  );
  const db = repository.createLibrary();
  addSoftwarePatterns(db);
  addDesignSystems(db);
  applyTaxonomyRevision(db);
  const before = structuredClone(db);
  const summary = addGradientTools(db);
  repository.validateLibrary(db);
  assert.equal(summary.added, 10);
  assert.equal(summary.duplicates, 0);
  assert.equal(summary.deferred, 0);
  assert.equal(db.seedVersion, 5);
  assert.equal(db.resources.length - before.resources.length, 10);
  assert.equal(db.categories.length, before.categories.length);
  const expectedUrls = [
    "https://gradient.talizen.com/mesh-gradient",
    "https://gradient.talizen.com/grainy-gradient",
    "https://gradient.talizen.com/aurora-gradient",
    "https://gradient.talizen.com/liquid-gradient",
    "https://gradient.talizen.com/animated-backgrounds",
    "https://gradient.talizen.com/shader-backgrounds",
    "https://gradient.talizen.com/hero-backgrounds",
    "https://gradient.talizen.com/gradient-text",
    "https://gradient.talizen.com/gradient-wallpapers",
    "https://gradient.talizen.com/react-gradients",
  ];
  for (const url of expectedUrls) {
    assert.ok(
      db.resources.some((r) => r.url === url),
      "missing gradient tool URL: " + url,
    );
  }
  const keywordExpectations = [
    ["弥散渐变", "https://gradient.talizen.com/mesh-gradient"],
    ["噪点", "https://gradient.talizen.com/grainy-gradient"],
    ["极光", "https://gradient.talizen.com/aurora-gradient"],
    ["流体渐变", "https://gradient.talizen.com/liquid-gradient"],
    ["动态背景", "https://gradient.talizen.com/animated-backgrounds"],
    ["WebGL", "https://gradient.talizen.com/shader-backgrounds"],
    ["首屏背景", "https://gradient.talizen.com/hero-backgrounds"],
    ["渐变文字", "https://gradient.talizen.com/gradient-text"],
    ["壁纸", "https://gradient.talizen.com/gradient-wallpapers"],
    ["React", "https://gradient.talizen.com/react-gradients"],
  ];
  for (const [q, url] of keywordExpectations) {
    assert.ok(
      filterResources(db, { q }).some((r) => r.url === url),
      `search query "${q}" should match ${url}`,
    );
  }
  assert.equal(filterResources(db, { q: "Talizen" }).length, 10);
  const saved = structuredClone(db);
  addGradientTools(db);
  assert.deepEqual(db, saved);
  db.seedVersion = 4;
  const replay = addGradientTools(db);
  assert.equal(replay.added, 0);
  assert.equal(replay.duplicates, 10);
  assert.deepEqual(db, saved);
});

test("membership counts equal existing category and space filtering, including shared ancestors and tags", async () => {
  const db = repository.createLibrary();
  const { addSoftwarePatterns } = await server.ssrLoadModule(
    "/src/features/resource/softwarePatterns.ts",
  );
  const { addDesignSystems } = await server.ssrLoadModule(
    "/src/features/resource/designSystems.ts",
  );
  addSoftwarePatterns(db);
  addDesignSystems(db);
  const counts = countResourceMemberships(db);
  for (const c of db.categories)
    assert.equal(
      counts.categories.get(c.id),
      filterResources(db, { category: c.id }).length,
      c.name.en,
    );
  for (const s of db.spaces)
    assert.equal(
      counts.spaces.get(s.id),
      filterResources(db, { space: s.id }).length,
      s.name.en,
    );
  for (const t of db.tags)
    assert.equal(
      counts.tags.get(t.id),
      db.tagRelations.filter((r) => r.tagId === t.id).length,
      t.name,
    );
  const shared = db.resources.find(
    (r) => db.categoryRelations.filter((x) => x.resourceId === r.id).length > 1,
  );
  removeResources(db, [shared.id]);
  const changed = countResourceMemberships(db);
  for (const s of db.spaces)
    assert.equal(
      changed.spaces.get(s.id),
      filterResources(db, { space: s.id }).length,
    );
});

test("overview derives roots, descendants, real types and unique resource totals without mutating data", () => {
  const db = repository.createLibrary();
  const before = structuredClone(db);
  const data = resourceOverview(db);
  assert.deepEqual(db, before);
  assert.equal(data.statistics.resources, db.resources.length);
  assert.equal(
    data.statistics.categories,
    db.categories.filter((c) => c.parentId === null).length,
  );
  assert.equal(
    data.statistics.subcategories,
    db.categories.filter((c) => c.parentId !== null).length,
  );
  assert.equal(data.statistics.tags, db.tags.length);
  assert.deepEqual(
    new Set(data.groups.flatMap((g) => g.categories.map((c) => c.category.id))),
    new Set(db.categories.filter((c) => !c.parentId).map((c) => c.id)),
  );
  assert.deepEqual(
    new Set(data.types),
    new Set(db.resources.map((r) => r.type)),
  );
  const category = db.categories.find((c) => !c.parentId);
  category.name = { en: "Updated root", zh: "更新的分类" };
  db.categories.push({
    id: "new-root",
    spaceId: category.spaceId,
    parentId: null,
    name: { en: "New topic" },
    order: 99,
  });
  db.categories.push({
    id: "new-child",
    spaceId: category.spaceId,
    parentId: "new-root",
    name: { en: "New child" },
    order: 0,
  });
  db.resources.push({
    ...db.resources[0],
    id: "new-resource",
    title: "New reference",
  });
  db.categoryRelations.push(
    { resourceId: "new-resource", categoryId: "new-root", order: 0 },
    { resourceId: "new-resource", categoryId: "new-child", order: 0 },
  );
  const next = resourceOverview(db);
  assert.equal(next.statistics.resources, data.statistics.resources + 1);
  assert.equal(next.statistics.categories, data.statistics.categories + 1);
  assert.equal(
    next.statistics.subcategories,
    data.statistics.subcategories + 1,
  );
  const root = next.groups
    .flatMap((g) => g.categories)
    .find((c) => c.category.id === "new-root");
  assert.equal(root.count, 1);
  assert.equal(root.topics[0].en, "New child");
  assert.equal(
    next.groups
      .flatMap((g) => g.categories)
      .find((c) => c.category.id === category.id).category.name.en,
    "Updated root",
  );
});

test("all 408 source bookmarks round-trip through Netscape parsing and match generated seeds", () => {
  assert.equal(source.version, 1);
  assert.equal(source.libraries.length, 3);
  for (const [i, library] of source.libraries.entries()) {
    const seed = seeds[i];
    const parsed = parseBookmarks(
      renderSourceHtml(library),
      dom.window.DOMParser,
    );
    assert.equal(library.spaceId, seed.spaceId);
    assert.equal(library.file, seed.file);
    assert.equal(parsed.total, [150, 138, 120][i]);
    assert.equal(parsed.invalid, 0);
    assert.deepEqual(parsed, flattenSource(library));
    const { spaceId, file, ...expected } = seed;
    assert.deepEqual(JSON.parse(JSON.stringify(parsed)), expected);
    assert.ok(
      parsed.bookmarks.every(
        (b) => b.path.length >= 2 && Number.isFinite(Date.parse(b.addedAt)),
      ),
    );
  }
});

test("structured source rejects malformed nodes and unsafe URLs before seed generation", () => {
  for (const node of [
    { kind: "unknown" },
    { kind: "folder", name: "Broken", children: null },
    { kind: "bookmark", title: "Bad", url: "javascript:alert(1)" },
    {
      kind: "bookmark",
      title: "Bad date",
      url: "https://example.com/",
      addedAt: "invalid",
    },
  ])
    assert.throws(() => flattenSource({ children: [node] }));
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
  legacy.favorites.push({
    entityType: "resource",
    entityId: id,
    createdAt: legacy.resources[0].createdAt,
  });
  const backupService = await server.ssrLoadModule(
    "/src/features/resource/backup.ts",
  );
  const restored = backupService.parseBackup(legacy).library;
  assert.deepEqual(restored.resources, db.resources);
  assert.deepEqual(restored.favorites, db.favorites);
  // Reload old localStorage without rewriting unrelated keys or resource records.
  // 重载历史存储，不改写无关存储键和资源记录。
  const historical = structuredClone(db);
  historical.favorites.push({
    entityType: "resource",
    entityId: id,
    createdAt: db.resources[0].createdAt,
  });
  localStorage.setItem(repository.LIBRARY_KEY, JSON.stringify(historical));
  window.dispatchEvent(
    new window.StorageEvent("storage", { key: repository.LIBRARY_KEY }),
  );
  assert.deepEqual(repository.getLibrary().resources, db.resources);
  assert.deepEqual(repository.getLibrary().favorites, db.favorites);
  assert.equal(
    JSON.parse(localStorage.getItem(repository.LIBRARY_KEY)).favorites.length,
    2,
  );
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
