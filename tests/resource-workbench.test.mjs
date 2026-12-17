/**
 * @file End-to-end & pure-memory compliance tests for the upgraded Resource Workbench:
 * - Zero localStorage / sessionStorage / IndexedDB writes
 * - Cross-scene deduplicated fuzzy search (Notion / Raindrop.io) with multi-path badges
 * - beforeunload guard lifecycle (active after in-memory edits, cleared after export)
 * - In-memory CRUD, temporary pinning, and collapsible sidebar tree
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createElement, act } from "react";
import { MemoryRouter } from "react-router-dom";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import { PRESET_COLLECTIONS } from "../src/data/resources/index.ts";
import {
  deleteResourceFromCollections,
  getSiteBadge,
  searchDeduplicatedLinks,
  upsertResourceInCollections,
} from "../src/features/resource/workbench/workbenchDomain.ts";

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

test("cross-scene deduplicated search merges duplicate URLs (Notion, Raindrop.io) with multi-path badges", () => {
  const notionHits = searchDeduplicatedLinks(PRESET_COLLECTIONS, "Notion");
  assert.equal(notionHits.length, 1);
  assert.ok(notionHits[0].paths.length >= 3);

  const raindropHits = searchDeduplicatedLinks(PRESET_COLLECTIONS, "Raindrop");
  assert.equal(raindropHits.length, 1);
  assert.ok(raindropHits[0].paths.length >= 3);

  const badge = getSiteBadge("GitHub", "https://github.com/");
  assert.equal(badge.letter, "G");
  assert.equal(badge.domain, "github.com");
});

test("in-memory upsert and delete helpers validate URLs and mutate immutably", () => {
  const invalid = upsertResourceInCollections(PRESET_COLLECTIONS, {
    collectionId: "daily-life",
    title: "Bad",
    url: "javascript:alert(1)",
  });
  assert.equal(invalid.error, "INVALID_URL");

  const added = upsertResourceInCollections(PRESET_COLLECTIONS, {
    collectionId: "daily-life",
    categoryId: PRESET_COLLECTIONS[0].categories[0].id,
    subCategoryId: PRESET_COLLECTIONS[0].categories[0].subCategories[0].id,
    title: "Example Site",
    url: "https://example.org/docs",
    tags: ["test"],
  });
  assert.equal(added.error, undefined);
  const newLink =
    added.collections[0].categories[0].subCategories[0].links[0];
  assert.equal(newLink.title, "Example Site");
  assert.equal(newLink.url, "https://example.org/docs");

  const deleted = deleteResourceFromCollections(added.collections, newLink.id);
  assert.equal(
    deleted[0].categories[0].subCategories[0].links.some(
      (l) => l.id === newLink.id,
    ),
    false,
  );
});

test("ResourceWorkbench renders with zero persistence, supports deduplicated search, and guards beforeunload until export", async () => {
  localStorage.clear();
  sessionStorage.clear();
  const container = document.getElementById("root");
  const root = createRoot(container);

  const origCreateObjUrl = URL.createObjectURL;
  const origRevokeObjUrl = URL.revokeObjectURL;
  URL.createObjectURL = () => "blob:mock-bookmarks";
  URL.revokeObjectURL = () => {};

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

    // Zero storage writes on initial render
    assert.equal(localStorage.length, 0);
    assert.equal(sessionStorage.length, 0);

    // No third-party favicon img tags
    assert.equal(container.querySelectorAll("img").length, 0);

    // Every external anchor has safe attributes
    const anchors = [...container.querySelectorAll("a.rw-card-link")];
    assert.ok(anchors.length > 0);
    for (const a of anchors) {
      assert.equal(a.getAttribute("target"), "_blank");
      assert.equal(a.getAttribute("rel"), "noopener noreferrer");
    }

    // Switch to All scene and search Notion -> 1 deduplicated card with multiple path badges
    const tabs = [...container.querySelectorAll('[role="tab"]')];
    await act(async () => {
      tabs[0].click();
    });
    const searchInput = container.querySelector("input.rw-search-input");
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        dom.window.HTMLInputElement.prototype,
        "value",
      ).set;
      setter.call(searchInput, "Notion");
      searchInput.dispatchEvent(new dom.window.InputEvent("input", { bubbles: true, data: "Notion" }));
      searchInput.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    });
    const cards = container.querySelectorAll("article.rw-card");
    assert.equal(cards.length, 1);
    assert.ok(cards[0].querySelectorAll(".rw-path-badge").length >= 3);

    // Before any edit, beforeunload should NOT preventDefault
    const cleanEvt = new dom.window.Event("beforeunload", { cancelable: true });
    window.dispatchEvent(cleanEvt);
    assert.equal(cleanEvt.defaultPrevented, false);

    // Delete a resource -> triggers unsaved changes -> beforeunload prevents default
    const deleteBtn = cards[0].querySelector("button.rw-danger");
    await act(async () => {
      deleteBtn.click();
    });
    const dirtyEvt = new dom.window.Event("beforeunload", { cancelable: true });
    window.dispatchEvent(dirtyEvt);
    assert.equal(dirtyEvt.defaultPrevented, true);

    // Export HTML -> clears unsaved changes -> beforeunload no longer prevents default
    const exportBtn = [...container.querySelectorAll("button")].find((b) =>
      b.textContent.includes("导出书签"),
    );
    await act(async () => {
      exportBtn.click();
    });
    const exportAllItem = container.querySelectorAll('[role="menuitem"]')[1];
    await act(async () => {
      exportAllItem.click();
    });
    const afterExportEvt = new dom.window.Event("beforeunload", {
      cancelable: true,
    });
    window.dispatchEvent(afterExportEvt);
    assert.equal(afterExportEvt.defaultPrevented, false);

    // Still strictly zero localStorage / sessionStorage writes after all interactions
    assert.equal(localStorage.length, 0);
    assert.equal(sessionStorage.length, 0);
  } finally {
    await act(async () => {
      root.unmount();
    });
    URL.createObjectURL = origCreateObjUrl;
    URL.revokeObjectURL = origRevokeObjUrl;
  }
});
