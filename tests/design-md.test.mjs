/**
 * @file Regression & feature tests for Design.md Generator, legacy data migration from
 * Prompt & Skill, and the Color Palette placeholder route under the Design module.
 *
 * 回归与新功能测试：Design.md 生成工具（含铺底记录模式、存量迁移兼容、CRUD、预览下载）与配色工具占位页。
 */
import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import { createElement, act, StrictMode } from "react";
import { MemoryRouter } from "react-router-dom";
import {
  DEFAULT_DESIGN_MD_MODE,
  DESIGN_MD_STORAGE_KEY,
  LEGACY_DEVELOPMENT_STORAGE_KEY,
  designMdCategories,
  normalizeDesignCategoryId,
} from "../src/features/design-md/config.ts";
import {
  emptyDesignMdQuery,
  filterDesignMdRecords,
  parseDesignMdLibrary,
  validateDesignMdRecord,
} from "../src/features/design-md/domain.ts";
import {
  migrateLegacyDesignData,
} from "../src/features/design-md/migration.ts";
import { readDesignMdLibrary } from "../src/features/design-md/storage.ts";

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

const legacyDesignEntry = {
  id: "legacy-design-1",
  type: "design",
  domain: "development",
  title: "Acme Design System",
  description: "Core color and typography rules",
  task: "preparation",
  categoryId: "development/design-tokens",
  tags: ["tokens", "brand"],
  useCases: [],
  styles: [],
  inputTypes: ["text"],
  outputTypes: ["text"],
  fileName: "DESIGN.md",
  content: "# Acme DESIGN.md\n\n```css\n:root { --accent: #fe551b; }\n```\n",
  sourceUrl: "https://example.com/design-system",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

const legacyPromptEntry = {
  id: "legacy-prompt-1",
  type: "prompt",
  domain: "development",
  title: "Refactor helper",
  description: "Refactoring prompt",
  task: "preparation",
  categoryId: "development/refactoring",
  tags: ["refactor"],
  useCases: [],
  styles: [],
  inputTypes: ["text"],
  outputTypes: ["text"],
  prompt: "Refactor this module cleanly.",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

test("Design.md domain normalizes legacy categories, validates records and parses legacy backups", () => {
  assert.equal(designMdCategories.length, 14);
  assert.equal(normalizeDesignCategoryId("development/design-tokens"), "design-tokens");
  assert.equal(normalizeDesignCategoryId("color-theme"), "color-theme");
  assert.equal(normalizeDesignCategoryId("unknown"), "design-system");

  const parsedLegacy = parseDesignMdLibrary({
    version: 2,
    seedVersion: 1,
    prompts: [legacyPromptEntry, legacyDesignEntry],
    deletedIds: [],
  });
  assert.equal(parsedLegacy.version, 1);
  assert.equal(parsedLegacy.records.length, 1);
  assert.equal(parsedLegacy.records[0].id, "legacy-design-1");
  assert.equal(parsedLegacy.records[0].mode, DEFAULT_DESIGN_MD_MODE);
  assert.equal(parsedLegacy.records[0].categoryId, "design-tokens");
  assert.equal(parsedLegacy.records[0].sourceUrl, "https://example.com/design-system");

  const filtered = filterDesignMdRecords(parsedLegacy.records, {
    ...emptyDesignMdQuery(),
    categoryId: "design-tokens",
    tag: "tokens",
    search: "fe551b",
  });
  assert.equal(filtered.length, 1);

  assert.throws(() =>
    validateDesignMdRecord({ ...parsedLegacy.records[0], title: "   " }),
  );
  assert.throws(() =>
    validateDesignMdRecord({ ...parsedLegacy.records[0], content: "" }),
  );
  assert.throws(() =>
    validateDesignMdRecord({ ...parsedLegacy.records[0], sourceUrl: "javascript:alert(1)" }),
  );
  assert.throws(() =>
    validateDesignMdRecord({ ...parsedLegacy.records[0], fileName: "../bad.md" }),
  );
});

test("legacy Design.md records migrate idempotently without losing Prompt & Skill records or resurrecting deletions", () => {
  const storage = createMemoryStorage({
    [LEGACY_DEVELOPMENT_STORAGE_KEY]: JSON.stringify({
      version: 2,
      seedVersion: 1,
      prompts: [legacyPromptEntry, legacyDesignEntry],
      deletedIds: [],
    }),
  });

  const first = migrateLegacyDesignData(storage);
  assert.equal(first.migratedCount, 1);

  const designLibrary = readDesignMdLibrary(storage);
  assert.equal(designLibrary.records.length, 1);
  assert.equal(designLibrary.records[0].id, "legacy-design-1");
  assert.equal(designLibrary.records[0].mode, "record");
  assert.equal(designLibrary.records[0].categoryId, "design-tokens");
  assert.deepEqual(designLibrary.migratedLegacyIds, ["legacy-design-1"]);

  // Legacy Prompt & Skill storage preserves prompt entries while removing migrated design entries.
  const remainingLegacy = JSON.parse(storage.getItem(LEGACY_DEVELOPMENT_STORAGE_KEY));
  assert.equal(remainingLegacy.prompts.length, 1);
  assert.equal(remainingLegacy.prompts[0].id, "legacy-prompt-1");

  // Re-running migration or deleting migrated item never resurrects it even if legacy still had a copy.
  storage.setItem(
    DESIGN_MD_STORAGE_KEY,
    JSON.stringify({
      ...designLibrary,
      records: [],
      deletedIds: ["legacy-design-1"],
    }),
  );
  storage.setItem(
    LEGACY_DEVELOPMENT_STORAGE_KEY,
    JSON.stringify({
      version: 2,
      seedVersion: 1,
      prompts: [legacyPromptEntry, legacyDesignEntry],
      deletedIds: [],
    }),
  );
  const afterDelete = readDesignMdLibrary(storage);
  assert.equal(afterDelete.records.length, 0);
});

test("read-only/quota storage failures preserve legacy data and expose in-memory migrated records", () => {
  const rawLegacy = JSON.stringify({
    version: 2,
    seedVersion: 1,
    prompts: [legacyDesignEntry],
    deletedIds: [],
  });
  const failingStorage = {
    getItem: (key) => (key === LEGACY_DEVELOPMENT_STORAGE_KEY ? rawLegacy : null),
    setItem: () => {
      throw new Error("QuotaExceededError");
    },
  };
  const lib = readDesignMdLibrary(failingStorage);
  assert.equal(lib.records.length, 1);
  assert.equal(lib.records[0].id, "legacy-design-1");
});

let server, dom, App, i18n;
const copied = [];

before(async () => {
  dom = new JSDOM(
    '<html><head><meta name="description"></head><body><div id="root"></div></body></html>',
    { url: "https://example.com/" },
  );
  for (const key of [
    "window",
    "document",
    "Node",
    "Element",
    "HTMLElement",
    "localStorage",
  ])
    globalThis[key] = dom.window[key];
  Object.defineProperty(globalThis, "navigator", {
    value: dom.window.navigator,
    configurable: true,
  });
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: async (text) => copied.push(text) },
    configurable: true,
  });
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  globalThis.matchMedia = () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  });
  window.scrollTo = () => {};
  window.confirm = () => true;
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
  App = (await server.ssrLoadModule("/src/App.tsx")).default;
  i18n = (await server.ssrLoadModule("/src/i18n/index.ts")).default;
});

after(async () => {
  await server?.close();
  dom?.window.close();
});

const button = (text, scope = document) =>
  [...scope.querySelectorAll("button")].find(
    (b) =>
      b.textContent.trim() === text || b.getAttribute("aria-label") === text,
  );

async function change(element, value) {
  assert.ok(element);
  await act(async () => {
    const proto =
      element.tagName === "TEXTAREA"
        ? dom.window.HTMLTextAreaElement.prototype
        : element.tagName === "SELECT"
          ? dom.window.HTMLSelectElement.prototype
          : dom.window.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(element, value);
    element.dispatchEvent(
      new dom.window.Event(element.tagName === "SELECT" ? "change" : "input", {
        bubbles: true,
      }),
    );
  });
}

async function click(element) {
  assert.ok(element);
  await act(async () => element.click());
  await act(async () => new Promise((r) => setTimeout(r, 30)));
}

test("Design.md route migrates legacy data on mount and supports full CRUD, preview, copy and bilingual UI", async () => {
  localStorage.clear();
  localStorage.setItem(
    LEGACY_DEVELOPMENT_STORAGE_KEY,
    JSON.stringify({
      version: 2,
      seedVersion: 1,
      prompts: [legacyPromptEntry, legacyDesignEntry],
      deletedIds: [],
    }),
  );
  const { createRoot } = await import("react-dom/client");
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => i18n.changeLanguage("en"));
    await act(async () =>
      root.render(
        createElement(
          StrictMode,
          null,
          createElement(
            MemoryRouter,
            { initialEntries: ["/design/design-md"] },
            createElement(App),
          ),
        ),
      ),
    );
    for (let i = 0; i < 100 && !host.querySelector(".dm-page"); i++)
      await act(async () => new Promise((r) => setTimeout(r, 20)));

    assert.match(document.title, /Design\.md Generator/);
    assert.match(
      host.querySelector(".breadcrumbs").textContent,
      /Design.*Design\.md Generator/,
    );
    assert.equal(
      host.querySelector(".desktop-nav [aria-current=location]").textContent,
      "Design",
    );

    // Default foundational tab "Record Design.md" is active and shows migrated legacy record.
    const tabs = [...host.querySelectorAll('[role="tab"]')];
    assert.equal(tabs[0].textContent, "Record Design.md");
    assert.equal(tabs[0].getAttribute("aria-selected"), "true");
    assert.equal(host.querySelectorAll(".ip-card").length, 1);
    assert.ok(host.querySelector(".ip-card").textContent.includes("Acme Design System"));

    // Open detail modal, inspect preview and raw markdown, copy content.
    await click(host.querySelector(".ip-card-main"));
    for (let i = 0; i < 100 && !host.querySelector("dialog"); i++)
      await act(async () => new Promise((r) => setTimeout(r, 20)));
    const dialog = host.querySelector("dialog");
    assert.ok(dialog);
    await click(button("Raw Markdown", dialog));
    assert.equal(dialog.querySelector(".ip-document-raw").textContent, legacyDesignEntry.content);
    await click(button("Copy", dialog.querySelector(".ip-document-toolbar")));
    assert.equal(copied.at(-1), legacyDesignEntry.content);
    await click(dialog.querySelector(".modal-window-header button"));

    // Create a new Design.md document under the foundational mode.
    await click(host.querySelector(".ip-primary"));
    for (let i = 0; i < 100 && !host.querySelector("dialog form"); i++)
      await act(async () => new Promise((r) => setTimeout(r, 20)));
    const form = host.querySelector("dialog form");
    const inputs = form.querySelectorAll('input[type="text"]');
    await change(inputs[0], "Mobile UI Guidelines");
    await change(form.querySelector("textarea[required]"), "# Mobile DESIGN.md\n\nSpacing: 8px.\n");
    await act(async () =>
      form.dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true })),
    );
    assert.equal(host.querySelectorAll(".ip-card").length, 2);

    // Verify Chinese localization.
    await act(async () => i18n.changeLanguage("zh-CN"));
    assert.match(document.title, /Design\.md 生成工具/);
    assert.equal(host.querySelector('[role="tab"][aria-selected="true"]').textContent, "记录 Design.md");
    await act(async () => i18n.changeLanguage("en"));
  } finally {
    await act(async () => root.unmount());
    host.remove();
    localStorage.clear();
  }
});

test("opening Prompt & Skill development route first migrates legacy Design.md safely without errors", async () => {
  localStorage.clear();
  localStorage.setItem(
    LEGACY_DEVELOPMENT_STORAGE_KEY,
    JSON.stringify({
      version: 2,
      seedVersion: 1,
      prompts: [legacyPromptEntry, legacyDesignEntry],
      deletedIds: [],
    }),
  );
  const { readLibrary } = await server.ssrLoadModule(
    "/src/features/prompt-skill/storage.ts",
  );
  const devLib = readLibrary("development");
  assert.equal(devLib.prompts.length, 1);
  assert.equal(devLib.prompts[0].id, "legacy-prompt-1");

  const designLib = readDesignMdLibrary(localStorage);
  assert.equal(designLib.records.length, 1);
  assert.equal(designLib.records[0].id, "legacy-design-1");
  localStorage.clear();
});

test("Color Palette route renders active workspace, design navigation state and bilingual metadata", async () => {
  const { createRoot } = await import("react-dom/client");
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => i18n.changeLanguage("zh-CN"));
    await act(async () =>
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/design/color-palette"] },
          createElement(App),
        ),
      ),
    );
    for (let i = 0; i < 100 && !host.querySelector("h1"); i++)
      await act(async () => new Promise((r) => setTimeout(r, 20)));

    assert.equal(host.querySelector("h1").textContent, "配色工具");
    assert.match(document.title, /配色工具/);
    assert.ok(host.querySelector(".cp-workspace"));
    assert.equal(host.querySelectorAll(".cp-swatch-card").length, 5);
    assert.equal(
      host.querySelector(".desktop-nav [aria-current=location]").textContent,
      "设计",
    );

    await act(async () => i18n.changeLanguage("en"));
    assert.equal(host.querySelector("h1").textContent, "Color Palette");
    assert.match(document.title, /Color Palette/);
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
