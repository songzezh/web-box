/**
 * @file Regression coverage for interactive Header Navigation:
 * - Desktop click-to-expand module tool dropdowns (SSOT from registry)
 * - Mutual exclusion across modules, click-outside & Escape focus restoration
 * - Right-edge alignment & two-column layout for high-density modules
 * - Active tool and parent module highlighting
 * - Mobile accordion auto-expansion and auto-close on tool selection
 * - Zero localStorage writes from navigation interactions
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

let server;
let Header;
let registry;
let dom;
let root;

function LocationProbe() {
  const location = useLocation();
  return createElement("div", { id: "location-probe" }, location.pathname);
}

before(async () => {
  dom = new JSDOM(
    '<!doctype html><html><body><div id="root"></div><div id="outside">Outside</div></body></html>',
    { url: "https://example.com/web-box/" },
  );
  for (const name of [
    "window",
    "document",
    "Node",
    "HTMLElement",
    "Element",
    "localStorage",
  ]) {
    globalThis[name] = dom.window[name];
  }
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  globalThis.matchMedia = () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  });
  globalThis.requestAnimationFrame = (cb) => setTimeout(cb, 0);
  window.innerWidth = 1280;

  server = await createServer({
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
  });
  Header = (await server.ssrLoadModule("/src/components/Header.tsx")).default;
  registry = await server.ssrLoadModule("/src/registry/index.ts");
  root = createRoot(document.getElementById("root"));
});

after(async () => {
  if (root) await act(async () => root.unmount());
  await server?.close();
  dom?.window.close();
});

async function mountHeader(initialPath = "/") {
  await act(async () => {
    root.render(
      createElement(
        MemoryRouter,
        { key: initialPath, initialEntries: [initialPath] },
        createElement(Header),
        createElement(
          Routes,
          null,
          createElement(Route, {
            path: "*",
            element: createElement(LocationProbe),
          }),
        ),
      ),
    );
  });
}

test("desktop module dropdowns are SSOT-driven, mutually exclusive, navigate directly and auto-close", async () => {
  const storageWrites = [];
  const origSetItem = Object.getPrototypeOf(localStorage).setItem;
  Object.getPrototypeOf(localStorage).setItem = function (...args) {
    storageWrites.push(args);
    return origSetItem.apply(this, args);
  };

  try {
    await mountHeader("/");
    const dataTrigger = document.querySelector(
      '.desktop-nav button[aria-controls="nav-menu-data-format"]',
    );
    const designTrigger = document.querySelector(
      '.desktop-nav button[aria-controls="nav-menu-design"]',
    );
    assert.ok(dataTrigger);
    assert.ok(designTrigger);
    assert.equal(dataTrigger.getAttribute("aria-expanded"), "false");
    assert.equal(document.getElementById("nav-menu-data-format"), null);

    // Click Data -> opens Data dropdown with all registered Data tools
    await act(async () => dataTrigger.click());
    assert.equal(dataTrigger.getAttribute("aria-expanded"), "true");
    const dataMenu = document.getElementById("nav-menu-data-format");
    assert.ok(dataMenu);
    const dataTools = registry.getToolsByCategory("data-format");
    for (const tool of dataTools) {
      assert.ok(dataMenu.querySelector(`a[href="${tool.path}"]`));
    }
    assert.ok(dataMenu.querySelector('a[href="/data-format"]'));

    // Click Design -> mutually exclusive switch; uses 2-column & right-aligned panel
    await act(async () => designTrigger.click());
    assert.equal(dataTrigger.getAttribute("aria-expanded"), "false");
    assert.equal(document.getElementById("nav-menu-data-format"), null);
    assert.equal(designTrigger.getAttribute("aria-expanded"), "true");
    const designMenu = document.getElementById("nav-menu-design");
    assert.ok(designMenu);
    assert.ok(designMenu.classList.contains("nav-dropdown-panel--end"));
    assert.ok(designMenu.classList.contains("nav-dropdown-panel--wide"));
    assert.ok(designMenu.querySelector(".nav-dropdown-list--two-col"));
    for (const tool of registry.getToolsByCategory("design")) {
      assert.ok(designMenu.querySelector(`a[href="${tool.path}"]`));
    }

    // Click a specific tool -> navigates directly and auto-closes menu
    const paletteLink = designMenu.querySelector(
      'a[href="/design/color-palette"]',
    );
    await act(async () => paletteLink.click());
    assert.equal(
      document.getElementById("location-probe").textContent,
      "/design/color-palette",
    );
    assert.equal(document.getElementById("nav-menu-design"), null);
    assert.equal(designTrigger.getAttribute("aria-expanded"), "false");
    assert.equal(designTrigger.getAttribute("aria-current"), "location");

    // Re-open Design menu -> active tool inside panel has aria-current="page"
    await act(async () => designTrigger.click());
    const activeToolLink = document.querySelector(
      '#nav-menu-design a[href="/design/color-palette"]',
    );
    assert.equal(activeToolLink.getAttribute("aria-current"), "page");
    assert.ok(activeToolLink.classList.contains("active"));

    // Escape closes panel and returns focus to trigger button
    await act(async () => {
      document.dispatchEvent(
        new dom.window.KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true,
        }),
      );
    });
    assert.equal(document.getElementById("nav-menu-design"), null);
    assert.equal(document.activeElement, designTrigger);

    // Click outside closes open panel
    await act(async () => dataTrigger.click());
    assert.ok(document.getElementById("nav-menu-data-format"));
    await act(async () => {
      document.getElementById("outside").dispatchEvent(
        new dom.window.Event("pointerdown", { bubbles: true }),
      );
    });
    assert.equal(document.getElementById("nav-menu-data-format"), null);
    assert.equal(storageWrites.length, 0);
  } finally {
    Object.getPrototypeOf(localStorage).setItem = origSetItem;
  }
});

test("mobile drawer auto-expands active module accordion and closes after selecting a tool", async () => {
  window.innerWidth = 390;
  await mountHeader("/tools/json-formatter");
  const menuToggle = document.querySelector(".menu-toggle");
  await act(async () => menuToggle.click());

  const mobileNav = document.getElementById("mobile-navigation");
  assert.ok(mobileNav);

  // Data module is auto-expanded because current route is /tools/json-formatter
  const dataGroupBtn = mobileNav.querySelector(
    'button[aria-controls="mobile-nav-group-data-format"]',
  );
  assert.equal(dataGroupBtn.getAttribute("aria-expanded"), "true");
  assert.equal(dataGroupBtn.getAttribute("aria-current"), "location");
  const activeTool = mobileNav.querySelector(
    '#mobile-nav-group-data-format a[href="/tools/json-formatter"]',
  );
  assert.equal(activeTool.getAttribute("aria-current"), "page");

  // Toggle Time module accordion and click Unix Timestamp -> navigates & closes drawer
  const timeGroupBtn = mobileNav.querySelector(
    'button[aria-controls="mobile-nav-group-time-schedule"]',
  );
  await act(async () => timeGroupBtn.click());
  assert.equal(timeGroupBtn.getAttribute("aria-expanded"), "true");
  const timestampLink = mobileNav.querySelector(
    '#mobile-nav-group-time-schedule a[href="/tools/unix-timestamp"]',
  );
  assert.ok(timestampLink);
  await act(async () => timestampLink.click());

  assert.equal(
    document.getElementById("location-probe").textContent,
    "/tools/unix-timestamp",
  );
  assert.equal(document.getElementById("mobile-navigation"), null);
  window.innerWidth = 1280;
});
