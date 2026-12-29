/**
 * @file End-to-end & pure-memory compliance tests for the Usage-Scope Resource Workbench:
 * - Zero Pinned / Curated remnants
 * - Zero localStorage / sessionStorage writes & zero external favicon <img> tags
 * - Cross-scope deduplicated fuzzy search (Notion / Raindrop.io) with multi-scope badges
 * - Import & Parse HTML modal renders fixed-size workflow cleanly
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createElement, act } from "react";
import { MemoryRouter } from "react-router-dom";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import { RESOURCE_SCOPES } from "../src/data/resources/index.ts";
import {
  getSiteBadge,
  searchDeduplicatedScopes,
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

test("cross-scope deduplicated search merges overlapping URLs (Notion, Raindrop.io) with multi-scope badges", () => {
  const notionHits = searchDeduplicatedScopes(RESOURCE_SCOPES, "Notion");
  assert.equal(notionHits.length, 1);
  assert.ok(notionHits[0].paths.length >= 3);

  const raindropHits = searchDeduplicatedScopes(RESOURCE_SCOPES, "Raindrop");
  assert.equal(raindropHits.length, 1);
  assert.ok(raindropHits[0].paths.length >= 3);

  // Pinterest (www.pinterest.com) overlaps photographer & video-editing -> deduplicated into 1 card with both scope paths
  const pinterestHits = searchDeduplicatedScopes(RESOURCE_SCOPES, "Pinterest");
  const mainPinterest = pinterestHits.find(
    (h) => h.link.url === "https://www.pinterest.com/",
  );
  assert.ok(mainPinterest);
  assert.ok(mainPinterest.paths.some((p) => p.scopeId === "photographer"));
  assert.ok(mainPinterest.paths.some((p) => p.scopeId === "video-editing"));

  // Video Editing specific keywords: AE, Twixtor, 音效, 去水印, @valxoaudios
  assert.ok(searchDeduplicatedScopes(RESOURCE_SCOPES, "Twixtor").some((h) => h.scopeId === "video-editing"));
  assert.ok(searchDeduplicatedScopes(RESOURCE_SCOPES, "去水印").some((h) => h.scopeId === "video-editing"));
  assert.ok(searchDeduplicatedScopes(RESOURCE_SCOPES, "@valxoaudios").some((h) => h.link.title === "VALXO"));

  const badge = getSiteBadge("GitHub", "https://github.com/");
  assert.equal(badge.letter, "G");
  assert.equal(badge.domain, "github.com");
});

test("ResourceWorkbench renders 4 usage scopes with no Pinned/Curated UI, zero persistence, cross-scope search, and import modal", async () => {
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

    // Strictly 4 Usage Scope tabs (no Pinned, no Curated)
    const tabs = [...container.querySelectorAll('[role="tab"]')];
    assert.equal(tabs.length, 4);
    const fullText = container.textContent ?? "";
    assert.ok(!fullText.includes("本次置顶"));
    assert.ok(!fullText.includes("Pinned"));
    assert.ok(!fullText.includes("Curated"));
    assert.ok(!fullText.includes("精选工具"));

    // Zero storage writes & zero external favicon <img> tags
    assert.equal(localStorage.length, 0);
    assert.equal(sessionStorage.length, 0);
    assert.equal(container.querySelectorAll("img").length, 0);

    // Every external anchor has safe attributes
    const anchors = [...container.querySelectorAll("a.rw-card-link")];
    assert.ok(anchors.length > 0);
    for (const a of anchors) {
      assert.equal(a.getAttribute("target"), "_blank");
      assert.equal(a.getAttribute("rel"), "noopener noreferrer");
    }

    // Enable cross-scope search and query "Notion" -> 1 deduplicated card with >= 3 scope badges
    const crossToggle = container.querySelector("button.rw-scope-toggle-btn");
    await act(async () => {
      crossToggle.click();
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

    // Open "导入 HTML 解析" fixed-dimension modal
    const importBtn = [...container.querySelectorAll("button")].find((b) =>
      b.textContent.includes("导入 HTML 解析"),
    );
    await act(async () => {
      importBtn.click();
    });
    assert.ok(container.querySelector('[role="dialog"].rw-import-modal'));
    // Upload a minimal Chrome bookmark HTML to reveal Step 2 target scope selector and verify video-editing is listed
    const fileInput = container.querySelector('.rw-import-modal input[type="file"]');
    const sampleHtml = `<!DOCTYPE NETSCAPE-Bookmark-file-1><DL><p><DT><A HREF="https://example.com/">Example</A></DL><p>`;
    const mockFile = {
      name: "sample.html",
      text: async () => sampleHtml,
    };
    await act(async () => {
      Object.defineProperty(fileInput, "files", {
        value: [mockFile],
        configurable: true,
      });
      fileInput.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 20));
    });
    const scopeOptions = [
      ...container.querySelectorAll("#rw-target-scope-select option"),
    ].map((opt) => opt.getAttribute("value"));
    assert.ok(scopeOptions.includes("video-editing"));

    // Close modal, clear search, switch to Software Engineer scope & verify selective level-3 tree
    const closeBtn = container.querySelector('.rw-import-modal .rw-sidebar-icon-btn');
    await act(async () => {
      closeBtn.click();
    });
    const clearSearchBtn = container.querySelector("button.rw-search-clear");
    await act(async () => {
      clearSearchBtn.click();
    });
    await act(async () => {
      crossToggle.click(); // back to single-scope search
    });
    await act(async () => {
      tabs[1].click(); // Software Engineer
    });
    // Compact dual-axis facet selects render for Software Engineer
    assert.equal(container.querySelectorAll("select.rw-facet-select").length, 2);

    // Expand 02 - 应用开发技术栈 Application Development
    const appDevToggle = [...container.querySelectorAll(".rw-tree-toggle")].find(
      (btn) => btn.getAttribute("aria-label")?.includes("02 - 应用开发技术栈"),
    );
    await act(async () => {
      appDevToggle.click();
    });
    // Exactly 4 subcategories under 02 have expand toggles (Frontend, Design Systems, Backend, Mobile); flat ones have none
    const subToggles = [...container.querySelectorAll(".rw-tree-sub-toggle")];
    assert.equal(subToggles.length, 4);
    assert.ok(subToggles.some((b) => b.getAttribute("aria-label") === "前端技术栈 Frontend"));
    assert.ok(subToggles.some((b) => b.getAttribute("aria-label") === "设计系统与组件库 Design Systems"));
    assert.ok(subToggles.some((b) => b.getAttribute("aria-label") === "后端技术栈 Backend"));
    assert.ok(subToggles.some((b) => b.getAttribute("aria-label") === "移动端开发 Mobile"));

    // Search a level-3 / tech-stack keyword ("Cross-Platform") -> auto-expands & matches Flutter / React Native / Expo
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        dom.window.HTMLInputElement.prototype,
        "value",
      ).set;
      setter.call(searchInput, "Cross-Platform");
      searchInput.dispatchEvent(new dom.window.InputEvent("input", { bubbles: true, data: "Cross-Platform" }));
      searchInput.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    });
    const tertHeadings = [...container.querySelectorAll("h4.rw-tert-heading")];
    assert.equal(tertHeadings.length, 1);
    assert.ok(tertHeadings[0].textContent.includes("跨平台 Cross-Platform"));
    assert.ok(container.querySelectorAll("article.rw-card").length >= 3);

    // Switch to Video Editing scope and verify keywords ("AE", "音效") & zero <img> tags
    await act(async () => {
      tabs[3].click(); // Video Editing
    });
    assert.equal(container.querySelectorAll("img").length, 0);
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        dom.window.HTMLInputElement.prototype,
        "value",
      ).set;
      setter.call(searchInput, "音效");
      searchInput.dispatchEvent(new dom.window.InputEvent("input", { bubbles: true, data: "音效" }));
      searchInput.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    });
    assert.ok((container.textContent ?? "").includes("BBC SFX"));

    // Still strictly zero localStorage / sessionStorage writes
    assert.equal(localStorage.length, 0);
    assert.equal(sessionStorage.length, 0);
  } finally {
    await act(async () => {
      root.unmount();
    });
  }
});
