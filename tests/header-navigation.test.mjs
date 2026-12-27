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

test("desktop header removes Home nav item, uses brand link to go home, has no chevron arrows, and supports two-step click module navigation", async () => {
  const storageWrites = [];
  const origSetItem = Object.getPrototypeOf(localStorage).setItem;
  Object.getPrototypeOf(localStorage).setItem = function (...args) {
    storageWrites.push(args);
    return origSetItem.apply(this, args);
  };

  try {
    await mountHeader("/");
    // No standalone Home entry in desktop nav
    assert.equal(document.querySelector('.desktop-nav a[href="/"]'), null);
    const brandLink = document.querySelector(".brand");
    assert.ok(brandLink);
    assert.equal(brandLink.getAttribute("href"), "/");
    assert.ok(brandLink.getAttribute("aria-label"));

    const dataTrigger = document.querySelector(
      '.desktop-nav button[aria-controls="nav-menu-data-format"]',
    );
    const designTrigger = document.querySelector(
      '.desktop-nav button[aria-controls="nav-menu-design"]',
    );
    assert.ok(dataTrigger);
    assert.ok(designTrigger);
    // No chevron/arrow icons inside module triggers
    for (const trigger of document.querySelectorAll(".desktop-nav .nav-trigger")) {
      assert.equal(trigger.querySelector("svg"), null);
    }
    assert.equal(dataTrigger.getAttribute("aria-expanded"), "false");
    assert.equal(document.getElementById("nav-menu-data-format"), null);

    // 1st click on Data -> opens Data dropdown with ONLY registered Data tools (no overview link)
    await act(async () => dataTrigger.click());
    assert.equal(dataTrigger.getAttribute("aria-expanded"), "true");
    assert.equal(document.getElementById("location-probe").textContent, "/");
    const dataMenu = document.getElementById("nav-menu-data-format");
    assert.ok(dataMenu);
    const dataTools = registry.getToolsByCategory("data-format");
    assert.equal(dataMenu.querySelectorAll("a").length, dataTools.length);
    for (const tool of dataTools) {
      assert.ok(dataMenu.querySelector(`a[href="${tool.path}"]`));
    }
    assert.equal(dataMenu.querySelector('a[href="/data-format"]'), null);

    // 2nd click on already-expanded Data trigger -> navigates directly to /data-format and closes dropdown
    await act(async () => dataTrigger.click());
    assert.equal(
      document.getElementById("location-probe").textContent,
      "/data-format",
    );
    assert.equal(document.getElementById("nav-menu-data-format"), null);
    assert.equal(dataTrigger.getAttribute("aria-expanded"), "false");
    assert.equal(dataTrigger.getAttribute("aria-current"), "page");

    // Click Data then Design -> mutually exclusive switch; uses 2-column & right-aligned panel with ONLY tools
    await act(async () => dataTrigger.click());
    assert.ok(document.getElementById("nav-menu-data-format"));
    await act(async () => designTrigger.click());
    assert.equal(dataTrigger.getAttribute("aria-expanded"), "false");
    assert.equal(document.getElementById("nav-menu-data-format"), null);
    assert.equal(designTrigger.getAttribute("aria-expanded"), "true");
    const designMenu = document.getElementById("nav-menu-design");
    assert.ok(designMenu);
    assert.ok(designMenu.classList.contains("nav-dropdown-panel--end"));
    assert.ok(designMenu.classList.contains("nav-dropdown-panel--wide"));
    assert.ok(designMenu.querySelector(".nav-dropdown-list--two-col"));
    const designTools = registry.getToolsByCategory("design");
    assert.equal(designMenu.querySelectorAll("a").length, designTools.length);
    for (const tool of designTools) {
      assert.ok(designMenu.querySelector(`a[href="${tool.path}"]`));
    }
    assert.equal(designMenu.querySelector('a[href="/design"]'), null);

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

    // Clicking brand link returns to "/" and closes any open dropdown (even when already on "/")
    await act(async () => dataTrigger.click());
    assert.ok(document.getElementById("nav-menu-data-format"));
    await act(async () => brandLink.click());
    assert.equal(document.getElementById("location-probe").textContent, "/");
    assert.equal(document.getElementById("nav-menu-data-format"), null);

    // Even while already on "/", clicking brand dismisses an open dropdown
    await act(async () => dataTrigger.click());
    assert.ok(document.getElementById("nav-menu-data-format"));
    await act(async () => brandLink.click());
    assert.equal(document.getElementById("location-probe").textContent, "/");
    assert.equal(document.getElementById("nav-menu-data-format"), null);

    assert.equal(storageWrites.length, 0);
  } finally {
    Object.getPrototypeOf(localStorage).setItem = origSetItem;
  }
});

test("mobile drawer removes Home, shows pure tool lists without arrows, and supports two-step click to module page", async () => {
  window.innerWidth = 390;
  await mountHeader("/tools/json-formatter");
  const menuToggle = document.querySelector(".menu-toggle");
  await act(async () => menuToggle.click());

  const mobileNav = document.getElementById("mobile-navigation");
  assert.ok(mobileNav);
  assert.equal(mobileNav.querySelector('a[href="/"]'), null);
  for (const trigger of mobileNav.querySelectorAll(".mobile-nav-group-trigger")) {
    assert.equal(trigger.querySelector("svg"), null);
  }

  // Data module is auto-expanded because current route is /tools/json-formatter
  const dataGroupBtn = mobileNav.querySelector(
    'button[aria-controls="mobile-nav-group-data-format"]',
  );
  assert.equal(dataGroupBtn.getAttribute("aria-expanded"), "true");
  assert.equal(dataGroupBtn.getAttribute("aria-current"), "location");
  const dataPanel = mobileNav.querySelector("#mobile-nav-group-data-format");
  assert.equal(
    dataPanel.querySelectorAll("a").length,
    registry.getToolsByCategory("data-format").length,
  );
  assert.equal(dataPanel.querySelector('a[href="/data-format"]'), null);
  const activeTool = dataPanel.querySelector('a[href="/tools/json-formatter"]');
  assert.equal(activeTool.getAttribute("aria-current"), "page");

  // 1st click on Time -> expands Time tool list (only tools, no overview link)
  const timeGroupBtn = mobileNav.querySelector(
    'button[aria-controls="mobile-nav-group-time-schedule"]',
  );
  await act(async () => timeGroupBtn.click());
  assert.equal(timeGroupBtn.getAttribute("aria-expanded"), "true");
  const timePanel = mobileNav.querySelector("#mobile-nav-group-time-schedule");
  assert.equal(
    timePanel.querySelectorAll("a").length,
    registry.getToolsByCategory("time-schedule").length,
  );
  const timestampLink = timePanel.querySelector('a[href="/tools/unix-timestamp"]');
  assert.ok(timestampLink);
  await act(async () => timestampLink.click());

  assert.equal(
    document.getElementById("location-probe").textContent,
    "/tools/unix-timestamp",
  );
  assert.equal(document.getElementById("mobile-navigation"), null);

  // Re-open drawer: Time is expanded -> clicking Time header again navigates to /time-schedule and closes drawer
  await act(async () => menuToggle.click());
  const reopenedTimeBtn = document.querySelector(
    '#mobile-navigation button[aria-controls="mobile-nav-group-time-schedule"]',
  );
  assert.equal(reopenedTimeBtn.getAttribute("aria-expanded"), "true");
  await act(async () => reopenedTimeBtn.click());
  assert.equal(
    document.getElementById("location-probe").textContent,
    "/time-schedule",
  );
  assert.equal(document.getElementById("mobile-navigation"), null);

  window.innerWidth = 1280;
});
