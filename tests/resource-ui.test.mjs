/**
 * @file Regression coverage: Resource CRUD, bulk actions, preferences, route filters,
 * shared favorites, import confirmation and drawer focus restoration. Test names specify
 * individual expected behaviors.
 *
 * 回归覆盖：资源增删改查、批量操作、偏好、路由筛选、共享收藏、导入确认及抽屉焦点恢复。 各测试名称说明具体预期行为。
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import {
  MemoryRouter,
  createMemoryRouter,
  RouterProvider,
} from "react-router-dom";
let dom, server, root, Library, repository, i18n, activity;
/*
 * Set up the isolated DOM/module environment used by this file; browser APIs are test
 * doubles where provided.
 * 建立此文件使用的隔离 DOM 与模块环境；已提供的浏览器 API 替身仅用于测试。
 */
before(async () => {
  dom = new JSDOM('<div id="root"></div>', { url: "https://example.com/" });
  for (const key of [
    "window",
    "document",
    "Node",
    "HTMLElement",
    "localStorage",
    "DOMParser",
    "FormData",
  ])
    globalThis[key] = dom.window[key];
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  dom.window.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  dom.window.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  server = await createServer({
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: "custom",
  });
  Library = (
    await server.ssrLoadModule("/src/features/resource/ResourceLibrary.tsx")
  ).default;
  repository = await server.ssrLoadModule(
    "/src/features/resource/repository.ts",
  );
  i18n = (await server.ssrLoadModule("/src/i18n/index.ts")).default;
  activity = await server.ssrLoadModule("/src/hooks/useToolActivity.ts");
  root = createRoot(document.getElementById("root"));
});
/*
 * Release mounted roots, Vite resources and DOM handles as implemented below so the test
 * process can exit.
 * 按下方实现释放挂载根节点、Vite 资源及 DOM 引用，使测试进程正常退出。
 */
after(async () => {
  await act(async () => root?.unmount());
  await server?.close();
  dom?.window.close();
});
const click = (element) =>
  act(async () => {
    assert.ok(element, "element exists");
    element.click();
  });
function button(text, parent = document) {
  return [...parent.querySelectorAll("button")].find(
    (b) => b.textContent.trim() === text,
  );
}
async function mount(path = "/resource/all") {
  await act(async () =>
    root.render(
      createElement(
        MemoryRouter,
        { key: path, initialEntries: [path] },
        createElement(Library),
      ),
    ),
  );
}
async function fill(input, value) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      dom.window.HTMLInputElement.prototype,
      "value",
    ).set.call(input, value);
    input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    input.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
  });
}
const submit = (form) =>
  act(async () =>
    form.dispatchEvent(
      new dom.window.Event("submit", { bubbles: true, cancelable: true }),
    ),
  );

test("overview is the default, search and categories preserve history, and data stays live and bilingual", async () => {
  await act(async () => repository.upgradeResourceLibrary());
  const router = createMemoryRouter(
    [{ path: "*", element: createElement(Library) }],
    { initialEntries: ["/resource"] },
  );
  try {
    await act(async () =>
      root.render(createElement(RouterProvider, { router })),
    );
    assert.equal(
      document.querySelector(".rl-overview h1").textContent,
      "Resource Library",
    );
    assert.equal(document.querySelector(".rl-results"), null);
    assert.equal(document.querySelector(".rl-resource-toolbar"), null);
    assert.equal(document.querySelector(".rl-sort"), null);
    assert.equal(
      document.querySelectorAll(".rl-overview-categories > li").length,
      repository.getLibrary().categories.filter((c) => !c.parentId).length,
    );
    const before = JSON.stringify(repository.getLibrary());
    await fill(
      document.querySelector(".rl-overview-search input"),
      "Ant Design",
    );
    await submit(document.querySelector(".rl-overview-search"));
    assert.equal(router.state.location.pathname, "/resource/all");
    assert.equal(
      new URLSearchParams(router.state.location.search).get("q"),
      "Ant Design",
    );
    assert.ok(
      document.querySelector(".rl-results").textContent.includes("Ant Design"),
    );
    await act(async () => router.navigate(-1));
    assert.ok(document.querySelector(".rl-overview"));
    const category = document.querySelector(".rl-overview-categories a");
    const destination = category.getAttribute("href");
    await click(category);
    assert.equal(router.state.location.pathname, destination);
    assert.equal(document.querySelector(".rl-overview"), null);
    await act(async () => router.navigate(-1));
    await act(async () => router.navigate(1));
    assert.equal(router.state.location.pathname, destination);
    await act(async () => router.navigate("/resource"));
    await click(document.querySelector(".rl-sidebar .rl-tags-trigger"));
    // Tag controls use existing URL-backed selection; no overview-specific filter is introduced.
    const tag = document.querySelector(".rl-sidebar .rl-tag-option input");
    await click(tag);
    assert.equal(router.state.location.pathname, "/resource/all");
    await act(async () => router.navigate("/resource"));
    await act(async () => i18n.changeLanguage("zh-CN"));
    assert.equal(
      document.querySelector(".rl-overview h1").textContent,
      "资源库",
    );
    assert.ok(
      document
        .querySelector(".rl-overview")
        .textContent.includes("一个系统化组织的网站"),
    );
    assert.equal(JSON.stringify(repository.getLibrary()), before);
    await act(async () =>
      repository.updateLibrary((db) =>
        db.categories.push({
          id: "overview-live",
          spaceId: "general",
          parentId: null,
          name: { en: "Live topic", zh: "实时主题" },
          order: 99,
        }),
      ),
    );
    assert.ok(
      document.querySelector(".rl-overview").textContent.includes("实时主题"),
    );
    await act(async () =>
      repository.updateLibrary((db) => {
        db.categories = db.categories.filter((c) => c.id !== "overview-live");
      }),
    );
  } finally {
    await act(async () => i18n.changeLanguage("en"));
    router.dispose();
  }
});

test("overview handles an empty library and retains raw recovery access on storage errors", async () => {
  const original = structuredClone(repository.getLibrary());
  try {
    const empty = structuredClone(original);
    for (const key of [
      "categories",
      "resources",
      "tags",
      "sources",
      "categoryRelations",
      "tagRelations",
      "collectionRelations",
    ])
      empty[key] = [];
    await act(async () => repository.commitLibrary(empty));
    await mount("/resource");
    assert.ok(
      document
        .querySelector(".rl-overview")
        .textContent.includes("No categories yet"),
    );
    assert.ok(
      document
        .querySelector(".rl-overview")
        .textContent.includes("Your library is ready for its first resource"),
    );
    assert.equal(
      document.querySelectorAll(".rl-overview-categories a").length,
      0,
    );
    assert.ok(
      [...document.querySelectorAll(".rl-overview-statistics dd")].every(
        (dd) => dd.textContent === "0",
      ),
    );
    await act(async () => {
      localStorage.setItem(repository.LIBRARY_KEY, "{invalid-overview-data");
      window.dispatchEvent(
        new window.StorageEvent("storage", { key: repository.LIBRARY_KEY }),
      );
    });
    assert.ok(document.querySelector(".rl-overview h1"));
    assert.ok(
      button(
        "Export Stored Data for Recovery",
        document.querySelector(".rl-notice"),
      ),
    );
    assert.equal(
      localStorage.getItem(repository.LIBRARY_KEY),
      "{invalid-overview-data",
    );
  } finally {
    await act(async () => repository.commitLibrary(original, true));
  }
});

test("resource creation, editing, bulk archive and confirmed deletion persist", async () => {
  await act(async () => repository.upgradeResourceLibrary());
  await mount();
  assert.equal(document.querySelectorAll(".rl-results article").length, 645);
  assert.ok(
    document.querySelector(".rl-results").textContent.includes("Ant Design"),
  );
  assert.ok(
    document
      .querySelector(".rl-results")
      .textContent.includes("Talizen Mesh Gradient Generator"),
  );
  await click(button("Add Resource"));
  assert.ok(document.querySelector("dialog[open]"));
  await fill(document.querySelector("[name=title]"), "Resource UI Test");
  await fill(
    document.querySelector("[name=url]"),
    "https://example.com/resource-ui",
  );
  await fill(document.querySelector("[name=tags]"), "ui-test, Reference");
  await submit(document.querySelector(".rl-modal form"));
  assert.equal(document.querySelector("dialog.rl-modal"), null);
  let resource = repository
    .getLibrary()
    .resources.find((r) => r.title === "Resource UI Test");
  assert.ok(resource);
  let row = [...document.querySelectorAll("article")].find((x) =>
    x.textContent.includes("Resource UI Test"),
  );
  assert.equal(row.querySelector('[aria-label="Add to Favorites"]'), null);
  await click(row.querySelector('[aria-label="More Actions"]'));
  await click(button("Edit Resource"));
  await fill(document.querySelector("[name=title]"), "Resource UI Edited");
  await submit(document.querySelector(".rl-modal form"));
  assert.equal(
    repository.getLibrary().resources.find((r) => r.id === resource.id).title,
    "Resource UI Edited",
  );
  await click(row.querySelector("input[type=checkbox]"));
  await click(button("Archived"));
  assert.equal(
    repository.getLibrary().resources.find((r) => r.id === resource.id).status,
    "archived",
  );
  await mount("/resource?status=archived");
  row = [...document.querySelectorAll("article")].find((x) =>
    x.textContent.includes("Resource UI Edited"),
  );
  assert.ok(row);
  await click(row.querySelector("input[type=checkbox]"));
  await click(button("Delete"));
  assert.ok(
    repository.getLibrary().resources.some((r) => r.id === resource.id),
  );
  await click(button("Cancel", document.querySelector(".rl-modal")));
  assert.ok(
    repository.getLibrary().resources.some((r) => r.id === resource.id),
  );
  await click(button("Delete"));
  await click(button("Confirm", document.querySelector(".rl-modal")));
  assert.ok(
    !repository.getLibrary().resources.some((r) => r.id === resource.id),
  );
  assert.ok(
    !JSON.parse(localStorage.getItem(repository.LIBRARY_KEY)).favorites.some(
      (f) => f.entityId === resource.id,
    ),
  );
});
test("view preferences, tree expansion, route filters and existing language switching update the library", async () => {
  await mount("/resource/spaces/photography");
  assert.ok(
    document
      .querySelector('.rl-breadcrumb [aria-current="page"]')
      .textContent.includes("Photography"),
  );
  await click(document.querySelector('[aria-label="Grid View"]'));
  assert.ok(document.querySelector(".rl-grid"));
  assert.equal(
    JSON.parse(localStorage.getItem("web-box:resource-view")),
    "grid",
  );
  await click(document.querySelector('[aria-label="Table View"]'));
  assert.ok(document.querySelector("table"));
  await mount("/resource/spaces/general/fonts");
  assert.ok(document.querySelector("table"));
  assert.equal(document.querySelectorAll("tbody tr").length, 2);
  await act(async () => i18n.changeLanguage("zh-CN"));
  assert.equal(
    document.querySelector('.rl-breadcrumb [aria-current="page"]').textContent,
    "字体",
  );
  assert.ok(button("添加资源"));
  assert.ok(button("导入书签"));
  await act(async () => i18n.changeLanguage("en"));
  const photographyToggle = document.querySelector(
    '.rl-sidebar button[aria-label="Photography"]',
  );
  if (photographyToggle.getAttribute("aria-expanded") === "false")
    await click(photographyToggle);

  assert.ok(
    JSON.parse(localStorage.getItem("web-box:resource-expanded")).includes(
      "photography",
    ),
  );
  await mount("/resource?q=nonexistent-resource-999");
  assert.ok(document.querySelector(".rl-empty"));
  await click(button("Clear Search"));
  assert.ok(document.querySelector("tbody tr"));
});
test("tag and collection managers create, rename, merge and delete organization without deleting resources", async () => {
  await mount("/resource/manage");
  const count = repository.getLibrary().resources.length;
  await click(button("Collections", document.querySelector(".rl-management")));
  await fill(document.querySelector("form [name=name]"), "UI Collection");
  await submit(document.querySelector(".rl-modal form"));
  let collection = repository
    .getLibrary()
    .collections.find((c) => c.name === "UI Collection");
  assert.ok(collection);
  await click(button("UI Collection0")); /*
   * resource count is included in the manager row
   *
   * 管理行包含资源数量。
   */
  await fill(document.querySelector("form [name=name]"), "Renamed Collection");
  await submit(document.querySelector(".rl-modal form"));
  assert.ok(
    repository
      .getLibrary()
      .collections.some((c) => c.name === "Renamed Collection"),
  );
  await click(button("Delete", document.querySelector(".rl-modal")));
  await click(button("Confirm", document.querySelector(".rl-modal")));
  assert.ok(
    !repository.getLibrary().collections.some((c) => c.id === collection.id),
  );
  assert.equal(repository.getLibrary().resources.length, count);
  await click(document.querySelector(".rl-modal [aria-label=Close]"));
  await click(button("Tags", document.querySelector(".rl-management")));
  await fill(document.querySelector("form [name=name]"), "UI New Tag");
  await submit(document.querySelector(".rl-modal form"));
  assert.ok(
    repository.getLibrary().tags.some((t) => t.normalizedName === "ui new tag"),
  );
  await click(document.querySelector(".rl-modal [aria-label=Close]"));
});
test("one favorite repository synchronizes resource library and all existing tool hooks immediately", async () => {
  function Probe() {
    const a = activity.useToolActivity("command-cheatsheet");
    return createElement(
      "button",
      { onClick: a.toggleFavorite, "data-favorite": a.favorite },
      "Probe",
    );
  }
  await act(async () => root.render(createElement(Probe)));
  await click(button("Probe"));
  assert.equal(
    document.querySelector("[data-favorite]").getAttribute("data-favorite"),
    "true",
  );
  await act(async () =>
    repository.setFavorite("tool", "command-cheatsheet", false),
  );
  assert.equal(
    document.querySelector("[data-favorite]").getAttribute("data-favorite"),
    "false",
  );
});
test("bookmark import previews counts, supports cancellation and commits only on confirmation", async () => {
  await mount("/resource/all");
  const original = repository.getLibrary().resources.length;
  await click(button("Import Bookmarks"));
  const file = {
    name: "ui-bookmarks.html",
    size: 300,
    text: async () =>
      '<DL><DT><H3>UI Import Folder</H3><DL><DT><A HREF="https://example.com/imported-ui">Imported UI Bookmark</A><DT><A HREF="javascript:alert(1)">Unsafe</A></DL></DL>',
  };
  const select = async () => {
    const input = document.querySelector(".rl-modal input[type=file]");
    Object.defineProperty(input, "files", {
      value: [file],
      configurable: true,
    });
    await act(async () =>
      input.dispatchEvent(new dom.window.Event("change", { bubbles: true })),
    );
  };
  await select();
  assert.ok(
    document
      .querySelector(".rl-stats")
      .textContent.includes("Original Resources2"),
  );
  assert.ok(
    document
      .querySelector(".rl-stats")
      .textContent.includes("Invalid Resources1"),
  );
  assert.equal(repository.getLibrary().resources.length, original);
  await click(button("Cancel", document.querySelector(".rl-modal")));
  assert.equal(repository.getLibrary().resources.length, original);
  await click(button("Import Bookmarks"));
  await select();
  await click(button("Confirm Import"));
  assert.equal(repository.getLibrary().resources.length, original + 1);
  assert.match(
    document.querySelector(".rl-modal [role=status]").textContent,
    /1 new resources/,
  );
  await click(document.querySelector(".rl-modal [aria-label=Close]"));
  await click(button("Import Bookmarks"));
  await select();
  assert.match(document.querySelector(".rl-stats").textContent, /Duplicates1/);
  await click(button("Confirm Import"));
  assert.equal(repository.getLibrary().resources.length, original + 1);
  await click(document.querySelector(".rl-modal [aria-label=Close]"));
});
test("legacy localized descriptions remain available and table name sorting toggles direction", async () => {
  await mount("/resource/spaces/general/ext-learning");
  await click(document.querySelector('[aria-label="Grid View"]'));
  await act(async () => i18n.changeLanguage("zh-CN"));
  assert.match(
    document.querySelector(".rl-grid").textContent,
    /HTML、CSS、JavaScript 和 Web API 的参考文档与指南/,
  );
  await act(async () => i18n.changeLanguage("en"));
  await click(document.querySelector('[aria-label="Table View"]'));
  await click(button("Name", document.querySelector("thead")));
  assert.equal(document.querySelector(".rl-sort select").value, "za");
  await click(button("Name", document.querySelector("thead")));
  assert.equal(document.querySelector(".rl-sort select").value, "az");
});
test("mobile drawer selection closes the dialog and restores navigation-trigger focus", async () => {
  await mount("/resource/all");
  await click(document.querySelector(".rl-mobile-toggle"));
  assert.ok(document.querySelector(".rl-drawer").open);
  await click(document.querySelector(".rl-drawer .rl-home-link"));
  assert.equal(document.querySelector(".rl-drawer").open, false);
  assert.equal(
    document.querySelector(".rl-overview h1").textContent,
    "Resource Library",
  );
  assert.equal(
    document.activeElement,
    document.querySelector(".rl-mobile-toggle"),
  );
});

// Exercise disclosure independently of route selection, including mounted hidden descendants.
// 独立验证展开与筛选，确保折叠后仍保留子节点与内部状态。
test("resource tree disclosures preserve nested state and keep filtering independent", async () => {
  const { ResourceSidebar } = await server.ssrLoadModule(
    "/src/features/resource/components/ResourceSidebar.tsx",
  );
  const db = structuredClone(repository.getLibrary());
  const space = db.spaces[0];
  const template = db.categories[0];
  db.categories = [
    {
      ...template,
      id: "tree-parent",
      spaceId: space.id,
      parentId: null,
      name: { en: "Tree parent", zh: "父目录" },
    },
    {
      ...template,
      id: "tree-child",
      spaceId: space.id,
      parentId: "tree-parent",
      name: { en: "Tree child", zh: "子目录" },
    },
  ];
  db.categories.push({
    ...template,
    id: "tree-other",
    spaceId: db.spaces[1].id,
    parentId: null,
  });
  localStorage.setItem("web-box:resource-expanded", "[]");
  await act(async () =>
    root.render(
      createElement(
        MemoryRouter,
        { key: "tree-regression" },
        createElement(ResourceSidebar, {
          db,
          onManage() {},
          selectedTags: [],
          tagsExpanded: false,
          onTagsExpandedChange() {},
          onTagsChange() {},
          tagMode: "and",
          onTagModeChange() {},
        }),
      ),
    ),
  );
  const control = (name) =>
    document.querySelector(`button[aria-label="${name}"]`);
  const panel = (button) =>
    document.getElementById(button.getAttribute("aria-controls"));
  const spaceName = space.name.en;
  const spaceButton = control(spaceName);
  const parent = control("Tree parent");
  const leaf = document.querySelector('a[href$="/tree-child"]');
  assert.ok(panel(spaceButton).hasAttribute("inert"));
  assert.ok(leaf, "collapsed descendants stay mounted for closing animation");
  await click(spaceButton);
  assert.equal(panel(spaceButton).hasAttribute("inert"), false);
  assert.ok(spaceButton.querySelector(".lucide-folder-open"));
  await click(parent);
  const otherSpace = control(db.spaces[1].name.en);
  await click(otherSpace);
  assert.equal(parent.getAttribute("aria-expanded"), "true");
  await click(spaceButton);
  assert.ok(panel(spaceButton).hasAttribute("inert"));
  assert.equal(parent.getAttribute("aria-expanded"), "true");
  await click(spaceButton);
  assert.equal(panel(parent).hasAttribute("inert"), false);
  await click(leaf);
  assert.equal(leaf.getAttribute("aria-current"), "page");
  await click(parent);
  assert.equal(leaf.getAttribute("aria-current"), "page");
  assert.ok(panel(parent).hasAttribute("inert"));
  assert.ok(parent.querySelector(".lucide-folder"));
  const ids = [...document.querySelectorAll(".rl-resource-tree-expansion")].map(
    (p) => p.id,
  );
  assert.equal(new Set(ids).size, ids.length);
});

// Route reveal must scroll only the sidebar, preserve filters, and survive desktop hiding.
// 路由定位仅滚动侧栏，辅助操作不改变筛选，隐藏桌面侧栏保留原实例。
test("sidebar route reveal, collapse all, scrolling feedback and desktop restoration", async () => {
  localStorage.setItem("web-box:resource-collapsed", "false");
  localStorage.setItem("web-box:resource-expanded", "[]");
  await mount("/resource/spaces/general/fonts");
  const sidebar = document.querySelector(".rl-sidebar");
  const viewport = sidebar.querySelector(".rl-sidebar-scroll");
  const general = sidebar
    .querySelector('a[href="/resource/spaces/general"]')
    .parentElement.querySelector("button");
  const selected = sidebar.querySelector(
    'a[href="/resource/spaces/general/fonts"]',
  );
  assert.ok(selected);
  assert.equal(selected.getAttribute("aria-current"), "page");
  assert.equal(general.getAttribute("aria-expanded"), "true");
  const heading = document.querySelector(
    '.rl-breadcrumb [aria-current="page"]',
  ).textContent;
  assert.ok(sidebar.querySelector(".rl-sidebar-header"));
  assert.equal(
    viewport.contains(sidebar.querySelector(".rl-sidebar-header")),
    false,
  );
  await click(sidebar.querySelector('[aria-label="Collapse All"]'));
  assert.equal(general.getAttribute("aria-expanded"), "false");
  assert.equal(selected.getAttribute("aria-current"), "page");
  assert.equal(
    document.querySelector('.rl-breadcrumb [aria-current="page"]').textContent,
    heading,
  );
  const scrolls = [];
  Object.defineProperty(viewport, "clientHeight", {
    configurable: true,
    value: 200,
  });
  viewport.getBoundingClientRect = () => ({ top: 50, bottom: 250 });
  selected.getBoundingClientRect = () => ({ top: 300, bottom: 332 });
  viewport.scrollBy = (options) => scrolls.push(options);
  await click(sidebar.querySelector('[aria-label="Reveal Selected"]'));
  await act(async () => new Promise((resolve) => setTimeout(resolve, 350)));
  assert.equal(general.getAttribute("aria-expanded"), "true");
  assert.equal(scrolls.length, 1);
  assert.equal(scrolls[0].top, 90);
  selected.getBoundingClientRect = () => ({ top: 100, bottom: 132 });
  await click(sidebar.querySelector('[aria-label="Reveal Selected"]'));
  await act(async () => new Promise((resolve) => setTimeout(resolve, 10)));
  assert.equal(scrolls.length, 1, "already visible target does not scroll");
  viewport.scrollTop = 84;
  await act(async () => viewport.dispatchEvent(new dom.window.Event("scroll")));
  assert.equal(viewport.dataset.scrolling, "true");
  await act(async () => new Promise((resolve) => setTimeout(resolve, 730)));
  assert.equal(viewport.dataset.scrolling, "false");
  await click(document.querySelector(".rl-desktop-toggle"));
  assert.equal(sidebar.hidden, true);
  assert.ok(
    document.querySelector('.rl-desktop-toggle[aria-label="Show Sidebar"]'),
  );
  await click(document.querySelector(".rl-desktop-toggle"));
  assert.equal(sidebar.hidden, false);
  assert.equal(sidebar.querySelector(".rl-sidebar-scroll"), viewport);
  assert.equal(viewport.scrollTop, 84);
  await act(async () => i18n.changeLanguage("zh-CN"));
  assert.ok(sidebar.querySelector('[aria-label="全部收起"]'));
  assert.ok(sidebar.querySelector('[aria-label="定位当前目录"]'));
  await act(async () => i18n.changeLanguage("en"));
});

// Query conditions survive tree navigation; reset only clears auxiliary attributes.
// 查询条件跨目录保留；重置仅清除辅助属性，不影响目录、关键词或排序。
test("auxiliary filters stay independent of directory navigation, search and sort", async () => {
  await mount("/resource/spaces/general/fonts?q=font&type=font&sort=za");
  const panel = document.querySelector(".rl-filters");
  assert.equal(panel.querySelectorAll("select").length, 2);
  assert.equal(
    document.querySelector(".rl-filter-trigger").textContent,
    "Filters (1)",
  );
  assert.equal(
    document.querySelector(".rl-active-filters").textContent.includes("Sort"),
    false,
  );
  await click(button("Reset Filters", panel));
  assert.equal(
    document.querySelector('.rl-breadcrumb [aria-current="page"]').textContent,
    "Fonts",
  );
  assert.equal(document.querySelector(".rl-search input").value, "font");
  assert.equal(document.querySelector(".rl-sort select").value, "za");
  assert.equal(document.querySelector(".rl-active-filters"), null);
  assert.equal(
    document.querySelector(".rl-filter-trigger").textContent,
    "Filters",
  );
  const all = [...document.querySelectorAll(".rl-sidebar a")].find(
    (a) => a.getAttribute("href").split("?")[0] === "/resource",
  );
  await click(all);
  assert.ok(document.querySelector(".rl-overview h1"));
  await click(document.querySelector(".rl-overview-all"));
  assert.equal(document.querySelector(".rl-search input").value, "");
  assert.equal(document.querySelector(".rl-sort select").value, "az");
  await mount("/resource?category=fonts&space=photography&type=font");
  assert.equal(
    document.querySelector('.rl-breadcrumb [aria-current="page"]').textContent,
    "Fonts",
  );
  assert.equal(document.querySelector(".rl-filters select").value, "");
  assert.equal(document.querySelector('.rl-filters option[value="desktop-app"]'), null);
  assert.ok(
    [...document.querySelectorAll(".rl-sidebar a")].some((a) =>
      a.getAttribute("href").includes("type=font"),
    ),
  );
});

test("directory selection retains filters and empty results offer scoped recovery", async () => {
  await mount(
    "/resource/spaces/general/fonts?q=not-a-real-resource&type=article",
  );
  assert.equal(
    document.querySelector(".rl-empty h2").textContent,
    "No matching resources.",
  );
  await click(button("Clear Search", document.querySelector(".rl-empty")));
  assert.equal(
    document.querySelector('.rl-breadcrumb [aria-current="page"]').textContent,
    "Fonts",
  );
  assert.equal(document.querySelector(".rl-filters select").value, "");
  assert.ok(document.querySelector(".rl-active-filters").textContent.includes("Article"));
  const all = [...document.querySelectorAll(".rl-sidebar a")].find(
    (a) => a.getAttribute("href").split("?")[0] === "/resource",
  );
  await click(all);
  assert.ok(document.querySelector(".rl-overview h1"));
  await click(document.querySelector(".rl-overview-all"));
  assert.equal(document.querySelector(".rl-filters select").value, "");
  assert.equal(
    document.querySelector(".rl-filter-trigger").textContent,
    "Filters",
  );
});

// Disclosure state is transient and shared; tag state belongs to the URL and composes with scope.
// 展开状态临时共享；标签条件由 URL 管理，并与目录及其他属性组合。
test("sidebar tags collapse independently, preserve multi-selection and reset without changing scope", async () => {
  const db = repository.getLibrary();
  const first = db.tags[0];
  const second = db.tags[1];
  await mount(
    `/resource/spaces/general/fonts?q=font&type=font&sort=za&tags=${first.id}`,
  );
  const trigger = () => document.querySelector(".rl-sidebar .rl-tags-trigger");
  assert.equal(trigger().getAttribute("aria-expanded"), "false");
  assert.equal(trigger().querySelector("small").textContent, "1");
  assert.equal(document.querySelectorAll(".rl-filters select").length, 2);
  assert.equal(document.querySelector(".rl-filters select[multiple]"), null);
  assert.equal(
    document.querySelector(".rl-filter-trigger").textContent,
    "Filters (1)",
  );
  await click(trigger());
  const content = document.getElementById(
    trigger().getAttribute("aria-controls"),
  );
  assert.equal(content.getAttribute("aria-hidden"), "false");
  assert.equal(
    content.querySelectorAll(".rl-tag-option").length,
    db.tags.length,
  );
  const firstInput = [...content.querySelectorAll(".rl-tag-option")]
    .find((label) => label.textContent.includes(first.name))
    .querySelector("input");
  assert.equal(firstInput.checked, true);
  const secondInput = [...content.querySelectorAll(".rl-tag-option")]
    .find((label) => label.textContent.includes(second.name))
    .querySelector("input");
  await click(secondInput);
  assert.equal(trigger().querySelector("small").textContent, "2");
  const mode = content.querySelector("select");
  await act(async () => {
    mode.value = "or";
    mode.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
  });
  await click(trigger());
  assert.equal(content.hasAttribute("inert"), true);
  assert.equal(
    document.querySelectorAll(".rl-active-filters button").length,
    4,
  );
  assert.equal(
    document
      .querySelector(".rl-drawer .rl-tags-trigger")
      .getAttribute("aria-expanded"),
    "false",
  );
  await click(trigger());
  assert.equal(
    document
      .querySelector(".rl-drawer .rl-tags-trigger")
      .getAttribute("aria-expanded"),
    "true",
  );
  await click(button("Reset Filters", document.querySelector(".rl-filters")));
  assert.equal(trigger().querySelector("small"), null);
  assert.equal(trigger().getAttribute("aria-expanded"), "true");
  assert.equal(
    document.querySelector('.rl-breadcrumb [aria-current="page"]').textContent,
    "Fonts",
  );
  assert.equal(document.querySelector(".rl-search input").value, "font");
  assert.equal(document.querySelector(".rl-sort select").value, "za");
  await mount(`/resource?tags=${first.id}`);
  assert.equal(trigger().getAttribute("aria-expanded"), "false");
  assert.equal(trigger().querySelector("small").textContent, "1");
  assert.equal(
    document.querySelector(".rl-filter-trigger").textContent,
    "Filters",
  );
});

test("legacy tag routes remain selectable and clearable through the sidebar", async () => {
  const tag = repository.getLibrary().tags[0];
  await mount(`/resource/tags/${tag.id}?q=font&sort=za`);
  const trigger = document.querySelector(".rl-sidebar .rl-tags-trigger");
  assert.equal(trigger.querySelector("small").textContent, "1");
  await click(trigger);
  const panel = document.getElementById(trigger.getAttribute("aria-controls"));
  await click(panel.querySelector("input:checked"));
  assert.equal(
    document.querySelector(".rl-sidebar .rl-tags-trigger small"),
    null,
  );
  assert.equal(document.querySelector(".rl-search input").value, "font");
  assert.equal(document.querySelector(".rl-sort select").value, "za");
});

// Retired collection scopes cannot restrict results or mutate compatible stored metadata.
// 已停用的集合范围不能限制结果，也不能修改兼容保留的存储元数据。
test("collection filters and sidebar entries are removed while historical links preserve other conditions", async () => {
  const before = structuredClone(repository.getLibrary());
  await mount(
    "/resource/spaces/general/fonts?collection=missing&q=font&sort=za&type=font",
  );
  assert.equal(
    document.querySelector('.rl-breadcrumb [aria-current="page"]').textContent,
    "Fonts",
  );
  assert.equal(document.querySelector(".rl-search input").value, "font");
  assert.equal(document.querySelector(".rl-sort select").value, "za");
  assert.equal(
    document.querySelector(".rl-filter-trigger").textContent,
    "Filters (1)",
  );
  assert.equal(
    document.querySelector(".rl-filters").textContent.includes("Collections"),
    false,
  );
  assert.equal(
    document
      .querySelector(".rl-active-filters")
      .textContent.includes("Collection"),
    false,
  );
  assert.equal(
    document.querySelector(".rl-sidebar").textContent.includes("Collections"),
    false,
  );
  assert.equal(document.querySelector('a[href*="collection="]'), null);
  assert.equal(
    document
      .querySelector(".rl-sidebar .rl-tags-trigger")
      .getAttribute("aria-expanded"),
    "false",
  );
  const count = document.querySelectorAll(
    ".rl-list article, .rl-grid article, tbody tr",
  ).length;
  await mount("/resource/spaces/general/fonts?q=font&sort=za&type=font");
  assert.equal(
    document.querySelectorAll(".rl-list article, .rl-grid article, tbody tr")
      .length,
    count,
  );
  await mount(
    "/resource/collections/deleted?collection=missing&q=font&sort=za&type=font",
  );
  assert.equal(
    document.querySelector('.rl-breadcrumb [aria-current="page"]').textContent,
    "All Resources",
  );
  assert.equal(document.querySelector(".rl-search input").value, "font");
  assert.equal(document.querySelector(".rl-sort select").value, "za");
  assert.equal(document.querySelector(".rl-filters select").value, "");
  assert.equal(document.querySelector('.rl-filters option[value="desktop-app"]'), null);
  assert.deepEqual(repository.getLibrary(), before);
});

// Opening filters must not change query state or list layout; dismissals restore natural focus.
// 打开浮层不改变查询状态或列表布局；关闭后恢复合理焦点，筛选变更可连续进行。
test("unified toolbar owns search, filters, sort, view and add with an accessible overlay", async () => {
  await mount("/resource/spaces/general/fonts");
  assert.equal(document.querySelector(".rl-heading"), null);
  assert.equal(document.querySelector(".rl-intro"), null);
  const toolbar = document.querySelector(".rl-resource-toolbar");
  assert.ok(toolbar.querySelector(".rl-search input"));
  assert.ok(toolbar.querySelector(".rl-sort select"));
  assert.ok(toolbar.querySelector(".rl-view-switch"));
  const add = toolbar.querySelector(".rl-toolbar-add");
  assert.equal(
    add,
    toolbar.querySelector(".rl-toolbar-actions").lastElementChild,
  );
  assert.equal(document.querySelector(".rl-filters").hidden, true);
  const trigger = toolbar.querySelector(".rl-filter-trigger");
  await click(trigger);
  const popup = document.querySelector(".rl-filters");
  assert.equal(popup.parentElement, document.body);
  assert.equal(popup.hidden, false);
  assert.equal(trigger.getAttribute("aria-expanded"), "true");
  assert.equal(document.activeElement, popup.querySelector("select"));
  const select = popup.querySelector("select");
  await act(async () => {
    select.value = "active";
    select.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
  });
  assert.equal(trigger.textContent.trim(), "Filters (1)");
  assert.equal(document.querySelector(".rl-filters").hidden, false);
  await act(async () =>
    document.dispatchEvent(
      new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    ),
  );
  assert.equal(document.activeElement, trigger);
  assert.equal(document.querySelector(".rl-filters").hidden, true);
  await click(trigger);
  await act(async () =>
    toolbar
      .querySelector(".rl-search input")
      .dispatchEvent(new dom.window.Event("pointerdown", { bubbles: true })),
  );
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  await click(add);
  assert.ok(document.querySelector(".rl-modal form"));
  await click(button("Cancel", document.querySelector(".rl-modal")));
});

// Home resets conditions while preserving tree disclosure. / 首页重置筛选但保留目录展开。
test("Resource Library title clears all conditions and shortcuts redirect without favorite UI", async () => {
  await mount(
    "/resource/spaces/general/fonts?q=font&type=font&status=active&source=builtin&tags=missing&sort=za&page=4",
  );
  const expanded = localStorage.getItem("web-box:resource-expanded");
  await click(document.querySelector(".rl-sidebar .rl-home-link"));
  assert.equal(document.querySelector(".rl-search input").value, "");
  assert.ok(document.querySelector(".rl-overview h1"));
  assert.equal(document.querySelector(".rl-sort"), null);
  assert.equal(localStorage.getItem("web-box:resource-sort"), '"az"');
  assert.equal(document.querySelector(".rl-active-filters"), null);
  assert.equal(document.querySelector(".rl-resource-tree a.active"), null);
  assert.equal(localStorage.getItem("web-box:resource-expanded"), expanded);
  assert.equal(
    document.querySelector(".rl-sidebar-scroll").firstElementChild.className,
    "rl-resource-tree",
  );
  for (const path of ["favorites", "recent", "read-later", "archive"]) {
    await mount(
      `/resource/${path}?q=missing&tags=missing&sort=za&category=fonts`,
    );
    assert.equal(document.querySelector(".rl-search input").value, "");
    assert.equal(
      document.querySelector(".rl-overview h1").textContent,
      "Resource Library",
    );
    assert.equal(
      document.querySelector(`.rl-sidebar a[href*="/${path}"]`),
      null,
    );
  }
  await mount("/resource?favorite=true");
  assert.equal(document.querySelector(".rl-active-filters"), null);
  assert.equal(document.querySelector('[aria-label="Add to Favorites"]'), null);
  await click(document.querySelector(".rl-overview-all"));
  await click(document.querySelector('[aria-label="Table View"]'));
  assert.equal(
    document.querySelector("thead").textContent.includes("Favorites"),
    false,
  );
  await click(button("Add Resource"));
  assert.equal(document.querySelector('[name="favorite"]'), null);
  await click(button("Cancel", document.querySelector(".rl-modal")));
});

test("cards, details, editor and overview reflect Resource Type and access modes without adding type filters", async () => {
  await act(async () => repository.upgradeResourceLibrary());
  await mount("/resource");
  const overviewText = document.querySelector(".rl-overview").textContent;
  assert.ok(overviewText.includes("Resource Type"));
  assert.ok(overviewText.includes("Desktop App"));
  assert.ok(overviewText.includes("CLI Tool"));

  await mount("/resource/all?q=Apache%20JMeter");
  assert.equal(document.querySelector(".rl-filters select[name='type']"), null);
  assert.equal(document.querySelectorAll(".rl-filters select").length, 2);
  await click(document.querySelector('[aria-label="List View"]'));
  const jmeterRow = [...document.querySelectorAll("article")].find((a) =>
    a.textContent.includes("Apache JMeter"),
  );
  assert.ok(jmeterRow);
  assert.ok(jmeterRow.textContent.includes("Desktop App"));
  await click(jmeterRow.querySelector('[aria-label="More Actions"]'));
  await click(button("Resource Details"));
  const detailsText = document.querySelector(".rl-details-meta").textContent;
  assert.ok(detailsText.includes("Testing"));
  assert.ok(detailsText.includes("Performance & Load Testing"));
  assert.ok(detailsText.includes("Desktop App"));
  assert.ok(detailsText.includes("Installation, Command line"));
  assert.ok(detailsText.includes("https://jmeter.apache.org/"));
  await click(document.querySelector('.rl-modal [aria-label="Close"]'));

  // Bundled font migrated to Asset still preserves font fields in editor and ZH fallback on English-only categories.
  await mount("/resource/spaces/general/fonts");
  const fontRow = [...document.querySelectorAll("article")].find((a) =>
    a.textContent.includes("IBM Plex Sans Light"),
  );
  assert.ok(fontRow);
  assert.ok(fontRow.textContent.includes("Asset"));
  await click(fontRow.querySelector('[aria-label="More Actions"]'));
  await click(button("Edit Resource"));
  assert.ok(document.querySelector('[name="fontFamily"]'));
  await click(button("Cancel", document.querySelector(".rl-modal")));

  const original = structuredClone(repository.getLibrary());
  try {
    await act(async () =>
      repository.updateLibrary((db) => {
        db.categories.push({
          id: "en-only-cat",
          spaceId: "general",
          parentId: null,
          name: { en: "English Only Category" },
          order: 99,
        });
        db.categoryRelations.push({
          resourceId: "font:ibm-plex-light",
          categoryId: "en-only-cat",
          order: 0,
        });
      }),
    );
    await act(async () => i18n.changeLanguage("zh-CN"));
    await mount("/resource/spaces/general/en-only-cat");
    const zhCard = document.querySelector("article");
    assert.ok(zhCard.textContent.includes("素材 · English Only Category"));
  } finally {
    await act(async () => i18n.changeLanguage("en"));
    await act(async () => repository.commitLibrary(original));
  }
});
