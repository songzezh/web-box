/**
 * @file Unit & integration tests for Dev-Only Resource Maintenance Mode:
 * - Vite dev writer middleware path-traversal interception, whitelist & schema checks
 * - JSON formatting preservation (indent, LF/CRLF, trailing newline) for minimal Git diff
 * - Pure-memory immutable deletion, empty category removal/pruning & undo stack
 * - ResourceWorkbench UI flow (default clean -> enter -> delete -> undo -> revert -> zero storage)
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createElement, act } from "react";
import { MemoryRouter } from "react-router-dom";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import {
  detectJsonFormatting,
  formatJsonPreservingStyle,
  handleResourceDevSave,
  resolveSafeResourceFilePath,
  validateResourceFileName,
  validateResourceScopeData,
} from "../scripts/viteResourceDevWriter.ts";
import {
  addLinkToScopes,
  cloneScopes,
  countEmptyCategoriesInScope,
  deleteLinksFromScopes,
  findDuplicateUrlMatches,
  generateUniqueLinkId,
  getDirtyScopeIds,
  isEditableKeyboardTarget,
  parseCommaSeparatedList,
  pruneEmptyCategoriesInScope,
  removeEmptyCategoryNode,
  shouldEnableMaintainFromUrl,
  updateLinkStatusInScopes,
} from "../src/features/resource/workbench/resourceMaintenanceDomain.ts";
import {
  filterScopeCategories,
  searchDeduplicatedScopes,
} from "../src/features/resource/workbench/workbenchDomain.ts";

function makeSampleScope(id = "sample-scope") {
  return {
    id,
    name: "示例范围 Sample Scope",
    categories: [
      {
        id: "cat-1",
        order: "00",
        name: "00 - 分类一 Cat One",
        subCategories: [
          {
            id: "sub-1",
            name: "子类一 Sub One",
            links: [
              { id: "link-1", title: "Site A", url: "https://a.example.com/" },
              { id: "link-2", title: "Site B", url: "https://b.example.com/" },
            ],
          },
          {
            id: "sub-2",
            name: "子类二 Sub Two",
            subCategories: [
              {
                id: "tert-1",
                name: "三级一 Tert One",
                links: [
                  { id: "link-3", title: "Site C", url: "https://c.example.com/" },
                ],
              },
            ],
          },
        ],
      },
    ],
  };
}

test("viteResourceDevWriter blocks path traversal, non-JSON, and non-existent target files", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "webbox-res-writer-"));
  try {
    const existingFile = path.join(tmpDir, "sample-scope.json");
    fs.writeFileSync(existingFile, JSON.stringify(makeSampleScope(), null, 2) + "\n", "utf8");

    // Path traversal attempts must return 403
    for (const bad of [
      "../../package.json",
      "../sample-scope.json",
      "sub/sample-scope.json",
      "sub\\sample-scope.json",
      "..\\..\\package.json",
      "sample-scope.json\0.txt",
    ]) {
      const check = resolveSafeResourceFilePath(tmpDir, bad);
      assert.equal(check.ok, false, `Expected '${bad}' to be rejected`);
      if (!check.ok) {
        assert.equal(check.status, 403);
      }
    }

    // Invalid extensions / empty names return 400
    for (const bad of ["", "   ", "index.ts", "daily-life.js", 123, null]) {
      const check = validateResourceFileName(bad);
      assert.equal(check.ok, false);
      if (!check.ok) {
        assert.equal(check.status, 400);
      }
    }

    // Non-existent file inside resourcesDir must be rejected with 403 (no arbitrary file creation)
    const missing = resolveSafeResourceFilePath(tmpDir, "new-file.json");
    assert.equal(missing.ok, false);
    if (!missing.ok) {
      assert.equal(missing.status, 403);
    }

    // Existing file passes
    const valid = resolveSafeResourceFilePath(tmpDir, "sample-scope.json");
    assert.equal(valid.ok, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("viteResourceDevWriter validates ResourceScope schema and preserves JSON formatting", () => {
  const scope = makeSampleScope("dev-scope");
  assert.equal(validateResourceScopeData(scope, "dev-scope.json").ok, true);
  assert.equal(validateResourceScopeData(scope, "other-scope.json").ok, false);
  assert.equal(validateResourceScopeData({}, "dev-scope.json").ok, false);
  assert.equal(validateResourceScopeData(null, "dev-scope.json").ok, false);
  assert.equal(
    validateResourceScopeData({ id: "dev-scope", name: "X", categories: "bad" }, "dev-scope.json").ok,
    false,
  );

  // ResourceLink status validation ("active" | "deprecated" | omitted)
  const deprecatedScope = cloneScopes([scope])[0];
  deprecatedScope.categories[0].subCategories[0].links[0].status = "deprecated";
  assert.equal(validateResourceScopeData(deprecatedScope, "dev-scope.json").ok, true);
  deprecatedScope.categories[0].subCategories[0].links[0].status = "active";
  assert.equal(validateResourceScopeData(deprecatedScope, "dev-scope.json").ok, true);
  deprecatedScope.categories[0].subCategories[0].links[0].status = "invalid-status";
  assert.equal(validateResourceScopeData(deprecatedScope, "dev-scope.json").ok, false);

  // 2-space LF with trailing newline
  const lfOriginal = JSON.stringify(scope, null, 2) + "\n";
  const lfMeta = detectJsonFormatting(lfOriginal);
  assert.equal(lfMeta.indent, "  ");
  assert.equal(lfMeta.eol, "\n");
  assert.equal(lfMeta.trailingNewline, true);
  assert.equal(formatJsonPreservingStyle(scope, lfOriginal), lfOriginal);

  // 4-space CRLF without trailing newline
  const crlfOriginal = JSON.stringify(scope, null, 4).replace(/\n/g, "\r\n");
  const crlfMeta = detectJsonFormatting(crlfOriginal);
  assert.equal(crlfMeta.indent, "    ");
  assert.equal(crlfMeta.eol, "\r\n");
  assert.equal(crlfMeta.trailingNewline, false);
  assert.equal(formatJsonPreservingStyle(scope, crlfOriginal), crlfOriginal);
});

test("handleResourceDevSave writes clean minimal diff to existing resource JSON", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "webbox-res-save-"));
  try {
    const scope = makeSampleScope("daily-life");
    const targetPath = path.join(tmpDir, "daily-life.json");
    const originalRaw = JSON.stringify(scope, null, 2) + "\n";
    fs.writeFileSync(targetPath, originalRaw, "utf8");

    const updatedScope = cloneScopes([scope])[0];
    updatedScope.categories[0].subCategories[0].links =
      updatedScope.categories[0].subCategories[0].links.filter((l) => l.id !== "link-2");

    const res = handleResourceDevSave(
      { fileName: "daily-life.json", data: updatedScope },
      tmpDir,
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
    if (res.body.ok) {
      assert.ok(res.body.bytesWritten > 0);
    }

    const written = fs.readFileSync(targetPath, "utf8");
    assert.ok(written.endsWith("\n"));
    assert.ok(!written.includes("\r\n"));
    assert.ok(!written.includes("Site B"));
    assert.ok(written.includes("Site A"));

    // Path traversal via handleResourceDevSave
    const blocked = handleResourceDevSave(
      { fileName: "../../package.json", data: updatedScope },
      tmpDir,
    );
    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.ok, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("resourceMaintenanceDomain handles immutable deletion, empty category pruning, dirty tracking, and guards", () => {
  const baseline = [makeSampleScope("daily-life")];

  // Delete direct link immutably
  const del1 = deleteLinksFromScopes(baseline, [
    {
      scopeId: "daily-life",
      categoryId: "cat-1",
      subCategoryId: "sub-1",
      linkId: "link-1",
    },
  ]);
  assert.equal(del1.changed, true);
  assert.equal(del1.removedLinks.length, 1);
  assert.deepEqual(del1.affectedScopeIds, ["daily-life"]);
  // Baseline remains untouched
  assert.equal(baseline[0].categories[0].subCategories[0].links.length, 2);
  assert.equal(del1.nextScopes[0].categories[0].subCategories[0].links.length, 1);
  assert.deepEqual(getDirtyScopeIds(del1.nextScopes, baseline), ["daily-life"]);

  // Delete tertiary link -> tertiary category becomes empty
  const del2 = deleteLinksFromScopes(del1.nextScopes, [
    {
      scopeId: "daily-life",
      categoryId: "cat-1",
      subCategoryId: "sub-2",
      tertiaryCategoryId: "tert-1",
      linkId: "link-3",
    },
  ]);
  assert.equal(del2.changed, true);
  assert.equal(countEmptyCategoriesInScope(del2.nextScopes[0]), 1);

  // Remove empty tertiary category
  const remTert = removeEmptyCategoryNode(del2.nextScopes, {
    scopeId: "daily-life",
    categoryId: "cat-1",
    subCategoryId: "sub-2",
    tertiaryCategoryId: "tert-1",
  });
  assert.equal(remTert.changed, true);
  assert.equal(remTert.removedName, "三级一 Tert One");
  // Now sub-2 has no links and no subCategories -> 1 empty subcategory
  assert.equal(countEmptyCategoriesInScope(remTert.nextScopes[0]), 1);

  // Prune all empty categories in scope
  const pruned = pruneEmptyCategoriesInScope(remTert.nextScopes, "daily-life");
  assert.equal(pruned.changed, true);
  assert.equal(pruned.removedCount, 1);
  assert.equal(countEmptyCategoriesInScope(pruned.nextScopes[0]), 0);

  // URL ?maintain=1 detection (both search and hash)
  assert.equal(shouldEnableMaintainFromUrl("?maintain=1", ""), true);
  assert.equal(shouldEnableMaintainFromUrl("", "#/resources?maintain=1"), true);
  assert.equal(shouldEnableMaintainFromUrl("?maintain=0", "#/resources"), false);
  assert.equal(shouldEnableMaintainFromUrl("", "#/resources"), false);

  // Editable target guard
  assert.equal(isEditableKeyboardTarget({ tagName: "INPUT" }), true);
  assert.equal(isEditableKeyboardTarget({ tagName: "TEXTAREA" }), true);
  assert.equal(isEditableKeyboardTarget({ tagName: "DIV", isContentEditable: true }), true);
  assert.equal(isEditableKeyboardTarget({ tagName: "BUTTON" }), false);
});

test("addLinkToScopes validates URLs, prevents normalized duplicates, omits empty optional fields, and supports level-2 & level-3 targets", () => {
  const baseline = [makeSampleScope("sample-scope")];

  // Reject invalid protocols & empty title
  const badProto = addLinkToScopes(
    baseline,
    { scopeId: "sample-scope", categoryId: "cat-1", subCategoryId: "sub-1" },
    { title: "Bad", url: "javascript:alert(1)" },
  );
  assert.equal(badProto.ok, false);
  if (!badProto.ok) assert.equal(badProto.errorCode, "invalid-url");

  const emptyUrl = addLinkToScopes(
    baseline,
    { scopeId: "sample-scope", categoryId: "cat-1", subCategoryId: "sub-1" },
    { title: "No URL", url: "   " },
  );
  assert.equal(emptyUrl.ok, false);
  if (!emptyUrl.ok) assert.equal(emptyUrl.errorCode, "invalid-url");

  const emptyTitle = addLinkToScopes(
    baseline,
    { scopeId: "sample-scope", categoryId: "cat-1", subCategoryId: "sub-1" },
    { title: "   ", url: "https://new.example.com/" },
  );
  assert.equal(emptyTitle.ok, false);
  if (!emptyTitle.ok) assert.equal(emptyTitle.errorCode, "empty-title");

  // Normalized URL duplicate check (www.a.example.com without trailing slash matches https://a.example.com/)
  const dup = addLinkToScopes(
    baseline,
    { scopeId: "sample-scope", categoryId: "cat-1", subCategoryId: "sub-1" },
    { title: "Dup Site A", url: "HTTPS://WWW.A.EXAMPLE.COM" },
  );
  assert.equal(dup.ok, false);
  if (!dup.ok) assert.equal(dup.errorCode, "duplicate-in-category");

  // Level-3 required when subcategory has subCategories
  const missingTert = addLinkToScopes(
    baseline,
    { scopeId: "sample-scope", categoryId: "cat-1", subCategoryId: "sub-2" },
    { title: "Site D", url: "https://d.example.com/" },
  );
  assert.equal(missingTert.ok, false);
  if (!missingTert.ok) assert.equal(missingTert.errorCode, "tertiary-required");

  // Level-2 add: empty optional fields must be omitted completely
  const addL2 = addLinkToScopes(
    baseline,
    { scopeId: "sample-scope", categoryId: "cat-1", subCategoryId: "sub-1" },
    {
      title: "  Vite Docs  ",
      url: "  https://vite.dev/  ",
      description: "   ",
      tags: [],
      techStack: [],
      toolType: "",
    },
  );
  assert.equal(addL2.ok, true);
  if (addL2.ok) {
    assert.equal(addL2.addedLink.title, "Vite Docs");
    assert.equal(addL2.addedLink.url, "https://vite.dev/");
    assert.deepEqual(Object.keys(addL2.addedLink), ["id", "title", "url"]);
    assert.equal("description" in addL2.addedLink, false);
    assert.equal("tags" in addL2.addedLink, false);
    assert.equal("techStack" in addL2.addedLink, false);
    assert.equal("toolType" in addL2.addedLink, false);
    // Baseline unchanged
    assert.equal(baseline[0].categories[0].subCategories[0].links.length, 2);
    assert.equal(addL2.nextScopes[0].categories[0].subCategories[0].links.length, 3);
  }

  // Level-3 add with optional metadata + unique ID collision handling
  const addL3 = addLinkToScopes(
    addL2.ok ? addL2.nextScopes : baseline,
    {
      scopeId: "sample-scope",
      categoryId: "cat-1",
      subCategoryId: "sub-2",
      tertiaryCategoryId: "tert-1",
    },
    {
      title: "Vite Docs",
      url: "https://cn.vite.dev/",
      description: "Next-gen frontend build tool.",
      techStack: parseCommaSeparatedList("Vite, TypeScript，vite"),
      toolType: "构建工具",
      tags: parseCommaSeparatedList("bundler, 构建"),
    },
  );
  assert.equal(addL3.ok, true);
  if (addL3.ok && addL2.ok) {
    assert.notEqual(addL3.addedLink.id, addL2.addedLink.id);
    assert.ok(addL3.addedLink.id.endsWith("-2"));
    assert.deepEqual(addL3.addedLink.techStack, ["Vite", "TypeScript"]);
    assert.equal(addL3.addedLink.toolType, "构建工具");
    assert.deepEqual(addL3.addedLink.tags, ["bundler", "构建"]);
    assert.equal(
      addL3.nextScopes[0].categories[0].subCategories[1].subCategories[0].links.length,
      2,
    );

    // Same-scope cross-category duplicate hint
    const crossHint = findDuplicateUrlMatches(addL3.nextScopes[0], "https://vite.dev/", {
      categoryId: "cat-1",
      subCategoryId: "sub-2",
      tertiaryCategoryId: "tert-1",
    });
    assert.equal(crossHint.inTargetCategory, false);
    assert.equal(crossHint.sameScopePaths.length, 1);

    // Unique ID generator never collides
    const thirdId = generateUniqueLinkId(addL3.nextScopes[0], "Vite Docs", "https://vite3.dev/");
    assert.ok(thirdId.endsWith("-3"));
  }
});

test("static compliance: zero browser storage & strict DEV isolation", () => {
  const hookSrc = fs.readFileSync(
    path.resolve("src/features/resource/workbench/useResourceMaintenance.ts"),
    "utf8",
  );
  const domainSrc = fs.readFileSync(
    path.resolve("src/features/resource/workbench/resourceMaintenanceDomain.ts"),
    "utf8",
  );
  const modalSrc = fs.readFileSync(
    path.resolve("src/features/resource/workbench/AddResourceModal.tsx"),
    "utf8",
  );
  const pluginSrc = fs.readFileSync(
    path.resolve("scripts/viteResourceDevWriter.ts"),
    "utf8",
  );

  for (const src of [hookSrc, domainSrc, modalSrc]) {
    const codeOnly = src
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*$/gm, "");
    assert.ok(!codeOnly.includes("localStorage"), "Must not reference localStorage");
    assert.ok(!codeOnly.includes("sessionStorage"), "Must not reference sessionStorage");
    assert.ok(!codeOnly.includes("indexedDB"), "Must not reference indexedDB");
  }
  assert.ok(hookSrc.includes("import.meta.env.DEV"), "Hook must guard with import.meta.env.DEV");
  assert.ok(pluginSrc.includes('apply: "serve"'), "Vite plugin must restrict apply: 'serve'");
});

// UI Integration test inside Vite dev SSR loader
let dom, server, ResourceWorkbench, i18n, createRoot;

before(async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
    url: "https://example.com/web-box/#/resources",
  });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.HTMLElement = dom.window.HTMLElement;
  globalThis.Node = dom.window.Node;
  globalThis.Event = dom.window.Event;
  globalThis.KeyboardEvent = dom.window.KeyboardEvent;
  globalThis.DOMParser = dom.window.DOMParser;
  globalThis.localStorage = dom.window.localStorage;
  globalThis.sessionStorage = dom.window.sessionStorage;

  ({ createRoot } = await import("react-dom/client"));

  server = await createServer({
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: "custom",
  });
  i18n = (await server.ssrLoadModule("/src/i18n/index.ts")).default;
  await i18n.changeLanguage("zh-CN");
  ResourceWorkbench = (
    await server.ssrLoadModule(
      "/src/features/resource/workbench/ResourceWorkbench.tsx",
    )
  ).default;
});

after(async () => {
  await server?.close();
  dom?.window.close();
});

test("ResourceWorkbench DEV maintenance UI: default clean -> enter -> delete -> undo -> revert -> zero storage", async () => {
  localStorage.clear();
  sessionStorage.clear();
  const container = document.getElementById("root");
  const root = createRoot(container);

  try {
    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/resources"] },
          createElement(ResourceWorkbench),
        ),
      );
    });

    // Default state: zero delete buttons, zero maintenance bar, zero add buttons
    assert.equal(container.querySelectorAll(".rw-card-delete-btn").length, 0);
    assert.equal(container.querySelectorAll(".rw-cat-quick-add-btn").length, 0);
    assert.equal(container.querySelector(".rw-maintain-bar"), null);

    const initialCardCount = container.querySelectorAll("article.rw-card").length;
    assert.ok(initialCardCount > 3);

    // Click lightweight maintenance toggle button
    const maintainToggle = container.querySelector("button.rw-maintain-toggle-btn");
    assert.ok(maintainToggle, "DEV maintenance toggle should be rendered in dev mode");
    await act(async () => {
      maintainToggle.click();
    });

    assert.ok(container.querySelector(".rw-maintain-bar"), "Maintenance status bar should appear");
    const deleteBtns = container.querySelectorAll(".rw-card-delete-btn");
    assert.equal(deleteBtns.length, initialCardCount);

    // Add a resource via the "+ 添加资源" modal -> verify live render + Undo + Revert All
    const addBtn = container.querySelector("button.rw-maintain-add-btn");
    assert.ok(addBtn, "Add Resource button should appear in maintenance bar");
    await act(async () => {
      addBtn.click();
    });
    assert.ok(container.querySelector('[role="dialog"].rw-add-modal'));

    const setInputValue = (el, val) => {
      const setter = Object.getOwnPropertyDescriptor(
        dom.window.HTMLInputElement.prototype,
        "value",
      ).set;
      setter.call(el, val);
      el.dispatchEvent(new dom.window.InputEvent("input", { bubbles: true, data: val }));
      el.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    };

    const titleInput = container.querySelector("#rw-add-title");
    const urlInput = container.querySelector("#rw-add-url");
    await act(async () => {
      setInputValue(titleInput, "Dev Test Resource");
      setInputValue(urlInput, "https://dev-test.example.com/");
    });
    const submitBtn = container.querySelector('.rw-add-modal button[type="submit"]');
    await act(async () => {
      submitBtn.click();
    });
    assert.equal(container.querySelector('[role="dialog"].rw-add-modal'), null);
    assert.equal(container.querySelectorAll("article.rw-card").length, initialCardCount + 1);
    assert.ok((container.querySelector(".rw-maintain-bar")?.textContent ?? "").includes("已新增 1 项 · 已修改 0 项 · 已删除 0 项"));

    // Undo the added item via Toast action -> back to initial count
    const addUndoBtn = container.querySelector("button.rw-toast-action");
    assert.ok(addUndoBtn);
    await act(async () => {
      addUndoBtn.click();
    });
    assert.equal(container.querySelectorAll("article.rw-card").length, initialCardCount);

    // Toggle deprecated status on first card -> verify it moves to the end of its sibling grid, shows badge, and Undo restores it
    const firstCardGrid = container.querySelector(".rw-card-grid");
    const firstCardTitle = firstCardGrid.querySelector("article.rw-card .rw-card-title")?.textContent;
    const firstStatusBtn = firstCardGrid.querySelectorAll(".rw-card-status-btn")[0];
    assert.ok(firstStatusBtn, "Status toggle button should appear in maintenance mode");
    await act(async () => {
      firstStatusBtn.click();
    });
    const gridCardsAfterDeprecate = container.querySelector(".rw-card-grid").querySelectorAll("article.rw-card");
    const lastCardAfterDeprecate = gridCardsAfterDeprecate[gridCardsAfterDeprecate.length - 1];
    assert.equal(lastCardAfterDeprecate.querySelector(".rw-card-title")?.textContent, firstCardTitle);
    assert.ok(lastCardAfterDeprecate.classList.contains("rw-card-deprecated"));
    assert.equal(lastCardAfterDeprecate.getAttribute("data-status"), "deprecated");
    assert.ok(lastCardAfterDeprecate.querySelector(".rw-micro-tag-deprecated"));
    assert.ok((container.querySelector(".rw-maintain-bar")?.textContent ?? "").includes("已新增 0 项 · 已修改 1 项 · 已删除 0 项"));

    // Undo deprecated status via Toast action -> back to active at original first position
    const statusUndoBtn = container.querySelector("button.rw-toast-action");
    assert.ok(statusUndoBtn);
    await act(async () => {
      statusUndoBtn.click();
    });
    const restoredFirstCard = container.querySelector(".rw-card-grid").querySelectorAll("article.rw-card")[0];
    assert.equal(restoredFirstCard.querySelector(".rw-card-title")?.textContent, firstCardTitle);
    assert.equal(restoredFirstCard.getAttribute("data-status"), "active");

    // Delete 2 items in memory
    await act(async () => {
      container.querySelectorAll(".rw-card-delete-btn")[0].click();
    });
    assert.equal(container.querySelectorAll("article.rw-card").length, initialCardCount - 1);
    assert.ok(container.querySelector(".rw-toast-action"), "Toast should show Undo button");

    await act(async () => {
      container.querySelectorAll(".rw-card-delete-btn")[0].click();
    });
    assert.equal(container.querySelectorAll("article.rw-card").length, initialCardCount - 2);
    assert.ok((container.querySelector(".rw-maintain-bar")?.textContent ?? "").includes("已新增 0 项 · 已修改 0 项 · 已删除 2 项"));

    // Undo via Toast action button -> restores 1 item
    const toastUndoBtn = container.querySelector("button.rw-toast-action");
    assert.ok(toastUndoBtn);
    await act(async () => {
      toastUndoBtn.click();
    });
    assert.equal(container.querySelectorAll("article.rw-card").length, initialCardCount - 1);
    assert.ok((container.querySelector(".rw-maintain-bar")?.textContent ?? "").includes("已新增 0 项 · 已修改 0 项 · 已删除 1 项"));

    // Click Revert All -> restores back to initial count
    const revertBtn = [...container.querySelectorAll(".rw-maintain-bar button")].find((b) =>
      b.textContent?.includes("全部还原"),
    );
    assert.ok(revertBtn);
    await act(async () => {
      revertBtn.click();
    });
    assert.equal(container.querySelectorAll("article.rw-card").length, initialCardCount);

    // Exit maintenance mode cleanly
    const exitBtn = [...container.querySelectorAll(".rw-maintain-bar button")].find((b) =>
      b.textContent?.includes("退出"),
    );
    await act(async () => {
      exitBtn.click();
    });
    assert.equal(container.querySelector(".rw-maintain-bar"), null);
    assert.equal(container.querySelectorAll(".rw-card-delete-btn").length, 0);

    // Strictly zero persistence
    assert.equal(localStorage.length, 0);
    assert.equal(sessionStorage.length, 0);
  } finally {
    await act(async () => {
      root.unmount();
    });
  }
});

test("updateLinkStatusInScopes immutably toggles deprecated status on level-2 and level-3 links", () => {
  const baseline = [makeSampleScope("daily-life")];

  // Mark level-2 link as deprecated
  const dep = updateLinkStatusInScopes(
    baseline,
    {
      scopeId: "daily-life",
      categoryId: "cat-1",
      subCategoryId: "sub-1",
      linkId: "link-1",
    },
    "deprecated",
  );
  assert.equal(dep.changed, true);
  assert.equal(dep.updatedLink?.status, "deprecated");
  assert.equal(baseline[0].categories[0].subCategories[0].links[0].status, undefined);
  assert.deepEqual(getDirtyScopeIds(dep.nextScopes, baseline), ["daily-life"]);

  // Idempotent when setting same status
  const noop = updateLinkStatusInScopes(
    dep.nextScopes,
    {
      scopeId: "daily-life",
      categoryId: "cat-1",
      subCategoryId: "sub-1",
      linkId: "link-1",
    },
    "deprecated",
  );
  assert.equal(noop.changed, false);

  // Restore to active omits `status` field for minimal JSON diff
  const restored = updateLinkStatusInScopes(
    dep.nextScopes,
    {
      scopeId: "daily-life",
      categoryId: "cat-1",
      subCategoryId: "sub-1",
      linkId: "link-1",
    },
    "active",
  );
  assert.equal(restored.changed, true);
  assert.equal("status" in (restored.updatedLink ?? {}), false);
  assert.deepEqual(getDirtyScopeIds(restored.nextScopes, baseline), []);

  // Mark level-3 link as deprecated
  const depTert = updateLinkStatusInScopes(
    baseline,
    {
      scopeId: "daily-life",
      categoryId: "cat-1",
      subCategoryId: "sub-2",
      tertiaryCategoryId: "tert-1",
      linkId: "link-3",
    },
    "deprecated",
  );
  assert.equal(depTert.changed, true);
  assert.equal(
    depTert.nextScopes[0].categories[0].subCategories[1].subCategories[0].links[0].status,
    "deprecated",
  );

  // filterScopeCategories & searchDeduplicatedScopes place deprecated items at the end of their group
  const filteredCats = filterScopeCategories(dep.nextScopes[0], { query: "" });
  assert.deepEqual(
    filteredCats[0].subCategories[0].links.map((l) => l.id),
    ["link-2", "link-1"],
  );
  const crossResults = searchDeduplicatedScopes(dep.nextScopes, "Site");
  assert.equal(crossResults[crossResults.length - 1].link.id, "link-1");
});
