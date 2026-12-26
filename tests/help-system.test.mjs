/**
 * @file Regression tests for the unified Tool Guides data registry,
 * global Help Center collapsible module tree, search linkage, route auto-expand,
 * and zero-persistence guarantees.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { createElement, act } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { JSDOM } from "jsdom";

let server;
let registry;
let toolGuides;
let HelpCenterPage;

before(async () => {
  server = await createServer({
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
  });
  registry = await server.ssrLoadModule("/src/registry/index.ts");
  toolGuides = await server.ssrLoadModule("/src/data/toolGuides/index.ts");
  HelpCenterPage = (await server.ssrLoadModule("/src/pages/HelpCenterPage.tsx"))
    .default;
});

after(async () => {
  await server?.close();
});

test("every available tool in registry has complete en and zh-CN structured guides", () => {
  const availableTools = registry.tools.filter((t) => t.status === "available");
  assert.ok(availableTools.length >= 8);

  const enGuides = toolGuides.getToolGuides("en");
  const zhGuides = toolGuides.getToolGuides("zh-CN");
  assert.equal(enGuides.length, availableTools.length + 1);
  assert.equal(zhGuides.length, availableTools.length + 1);
  assert.ok(toolGuides.getToolGuideById("resources", "en"));
  assert.ok(toolGuides.getToolGuideById("resources", "zh-CN"));

  for (const tool of availableTools) {
    for (const locale of ["en", "zh-CN"]) {
      const guide = toolGuides.getToolGuideById(tool.id, locale);
      assert.ok(guide, `Missing ${locale} guide for ${tool.id}`);
      assert.equal(guide.toolId, tool.id);
      assert.equal(guide.module, tool.categoryId);
      assert.ok(guide.name.trim().length > 0);
      assert.ok(guide.summary.trim().length > 0);
      assert.ok(
        guide.quickStart.length >= 3 && guide.quickStart.length <= 5,
        `quickStart for ${tool.id} (${locale}) should have 3-5 steps`,
      );
      assert.ok(guide.features.length >= 3);
      assert.ok(guide.tipsOrLimits && guide.tipsOrLimits.length >= 2);
    }
  }
});

test("HelpCenterPage renders collapsible module tree for all available tools and direct /help/:toolId deep links", () => {
  const html = renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/help/api-client"] },
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: "/help/:toolId",
          element: createElement(HelpCenterPage),
        }),
      ),
    ),
  );

  assert.ok(html.includes("API Client"));
  assert.ok(html.includes('href="/dev/api-client"'));
  assert.ok(html.includes("Ctrl / Cmd + Enter"));
  assert.ok(html.includes('aria-expanded="true"'));
  assert.ok(html.includes('aria-current="page"'));
  for (const guide of toolGuides.getToolGuides("en")) {
    const escapedName = guide.name.replace(/&/g, "&amp;");
    assert.ok(
      html.includes(escapedName),
      `Expected HelpCenterPage to include ${guide.name}`,
    );
  }
});

test("HelpCenterPage tree supports independent collapse, expand/collapse all, search auto-expand & restore, and zero persistence", async () => {
  const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", {
    url: "https://example.test/",
  });
  const origWindow = globalThis.window;
  const origDocument = globalThis.document;
  const origHTMLElement = globalThis.HTMLElement;
  const origNode = globalThis.Node;
  const origActEnv = globalThis.IS_REACT_ACT_ENVIRONMENT;

  const storageWrites = [];
  const storageStub = {
    getItem: () => null,
    setItem: (k, v) => storageWrites.push([k, v]),
    removeItem: () => {},
    clear: () => {},
  };

  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.HTMLElement = dom.window.HTMLElement;
  globalThis.Node = dom.window.Node;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  Object.defineProperty(dom.window, "localStorage", { value: storageStub });
  Object.defineProperty(dom.window, "sessionStorage", { value: storageStub });

  const container = dom.window.document.getElementById("root");
  const { createRoot } = await import("react-dom/client");
  const root = createRoot(container);

  let navigateTo;
  function RouteDriver() {
    navigateTo = useNavigate();
    return null;
  }

  try {
    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/help/json-formatter"] },
          createElement(RouteDriver),
          createElement(
            Routes,
            null,
            createElement(Route, {
              path: "/help",
              element: createElement(HelpCenterPage),
            }),
            createElement(Route, {
              path: "/help/:toolId",
              element: createElement(HelpCenterPage),
            }),
          ),
        ),
      );
    });

    const getGroupButtons = () =>
      Array.from(container.querySelectorAll(".hc-sidebar .hc-tree-group-btn"));

    const initialGroups = getGroupButtons();
    assert.equal(initialGroups.length, 8);
    assert.ok(
      initialGroups.every((btn) => btn.getAttribute("aria-expanded") === "true"),
    );

    // 1. Collapse all modules
    const collapseAllBtn = container.querySelector(
      '.hc-sidebar button[aria-label="Collapse all modules"]',
    );
    const expandAllBtn = container.querySelector(
      '.hc-sidebar button[aria-label="Expand all modules"]',
    );
    assert.ok(collapseAllBtn && expandAllBtn);
    assert.equal(expandAllBtn.disabled, true);
    assert.equal(collapseAllBtn.disabled, false);

    await act(async () => collapseAllBtn.click());
    assert.ok(
      getGroupButtons().every(
        (btn) => btn.getAttribute("aria-expanded") === "false",
      ),
    );
    assert.equal(collapseAllBtn.disabled, true);
    assert.equal(expandAllBtn.disabled, false);

    // 2. Toggle one module open manually (e.g., first module)
    await act(async () => getGroupButtons()[0].click());
    assert.equal(getGroupButtons()[0].getAttribute("aria-expanded"), "true");
    assert.equal(getGroupButtons()[1].getAttribute("aria-expanded"), "false");
    assert.equal(getGroupButtons()[2].getAttribute("aria-expanded"), "false");

    // 3. Search for "Color Palette" (inside collapsed Design module): auto-expands matching module & hides others
    const searchInput = container.querySelector("#hc-search-input");
    const nativeValueSetter = Object.getOwnPropertyDescriptor(
      dom.window.HTMLInputElement.prototype,
      "value",
    ).set;

    await act(async () => {
      nativeValueSetter.call(searchInput, "OKLCH");
      searchInput.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });

    const matchedGroups = getGroupButtons();
    assert.equal(matchedGroups.length, 1);
    assert.equal(matchedGroups[0].getAttribute("aria-expanded"), "true");
    assert.ok(container.querySelector(".hc-sidebar").textContent.includes("Color Palette"));

    // 4. Clear search: restores pre-search manual collapse state (only module 0 expanded; modules 1 & 2 still collapsed)
    const clearBtn = container.querySelector(".hc-search-clear");
    assert.ok(clearBtn);
    await act(async () => clearBtn.click());

    const restoredGroups = getGroupButtons();
    assert.equal(restoredGroups.length, 8);
    assert.equal(restoredGroups[0].getAttribute("aria-expanded"), "true");
    assert.equal(restoredGroups[1].getAttribute("aria-expanded"), "false");
    assert.equal(restoredGroups[2].getAttribute("aria-expanded"), "false");
    assert.equal(restoredGroups[3].getAttribute("aria-expanded"), "false");
    assert.equal(restoredGroups[4].getAttribute("aria-expanded"), "false");
    assert.equal(restoredGroups[5].getAttribute("aria-expanded"), "false");
    assert.equal(restoredGroups[6].getAttribute("aria-expanded"), "false");
    assert.equal(restoredGroups[7].getAttribute("aria-expanded"), "false");

    // 5. Navigating via route to a tool in a collapsed module (color-palette in Design) auto-expands that module
    await act(async () => navigateTo("/help/color-palette"));
    const afterRouteGroups = getGroupButtons();
    assert.equal(afterRouteGroups[6].getAttribute("aria-expanded"), "true");
    assert.equal(
      container.querySelector('.hc-sidebar .hc-nav-item[aria-current="page"]')
        ?.textContent,
      "Color Palette",
    );

    // 6. Expand all restores all groups expanded
    await act(async () => expandAllBtn.click());
    assert.ok(
      getGroupButtons().every(
        (btn) => btn.getAttribute("aria-expanded") === "true",
      ),
    );

    assert.deepEqual(storageWrites, []);
  } finally {
    await act(async () => root.unmount());
    globalThis.window = origWindow;
    globalThis.document = origDocument;
    globalThis.HTMLElement = origHTMLElement;
    globalThis.Node = origNode;
    globalThis.IS_REACT_ACT_ENVIRONMENT = origActEnv;
  }
});
