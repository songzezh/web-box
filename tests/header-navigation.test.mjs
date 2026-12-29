/**
 * @file Regression coverage for interactive Header Navigation:
 * - Desktop hover-to-open module tool dropdowns with seamless hover bridge & debounced close
 * - Instant mutually exclusive switching across modules & single-click direct module navigation
 * - Keyboard focus/Escape focus restoration (without re-opening) & click-outside dismissal
 * - Right-edge alignment & two-column layout for high-density modules
 * - Active tool and parent module highlighting
 * - Mobile touch drawer click-based accordion & auto-close on tool/module selection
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
  return createElement(
    "div",
    { id: "location-probe" },
    `${location.pathname}${location.search}`,
  );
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

function hoverEnter(el, relatedTarget = document.getElementById("outside")) {
  el.dispatchEvent(
    new dom.window.MouseEvent("mouseover", {
      bubbles: true,
      relatedTarget,
    }),
  );
}

function hoverLeave(el, relatedTarget = document.getElementById("outside")) {
  el.dispatchEvent(
    new dom.window.MouseEvent("mouseout", {
      bubbles: true,
      relatedTarget,
    }),
  );
}

test("desktop header opens pure tool dropdowns on hover with debounced close, instant switch, single-click module navigation, and keyboard a11y", async () => {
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
    const dataWrapper = dataTrigger.closest(".nav-dropdown");
    const designWrapper = designTrigger.closest(".nav-dropdown");
    assert.ok(dataWrapper);
    assert.ok(designWrapper);

    // No chevron/arrow icons inside module triggers
    for (const trigger of document.querySelectorAll(".desktop-nav .nav-trigger")) {
      assert.equal(trigger.querySelector("svg"), null);
    }
    assert.equal(dataTrigger.getAttribute("aria-expanded"), "false");
    assert.equal(document.getElementById("nav-menu-data-format"), null);

    // Hover over Data -> opens pure tool dropdown inside hover-bridge popover (no overview link)
    await act(async () => hoverEnter(dataWrapper));
    assert.equal(dataTrigger.getAttribute("aria-expanded"), "true");
    assert.equal(document.getElementById("location-probe").textContent, "/");
    const dataMenu = document.getElementById("nav-menu-data-format");
    assert.ok(dataMenu);
    assert.ok(dataMenu.closest(".nav-dropdown-popover"));
    const dataTools = registry.getToolsByCategory("data-format");
    assert.equal(dataMenu.querySelectorAll("a").length, dataTools.length);
    for (const tool of dataTools) {
      assert.ok(dataMenu.querySelector(`a[href="${tool.path}"]`));
    }
    assert.equal(dataMenu.querySelector('a[href="/data-format"]'), null);

    // Leave briefly and re-enter within debounce window -> stays open without flicker
    await act(async () => hoverLeave(dataWrapper));
    await act(async () => new Promise((r) => setTimeout(r, 50)));
    assert.ok(document.getElementById("nav-menu-data-format"));
    await act(async () => hoverEnter(dataWrapper));
    await act(async () => new Promise((r) => setTimeout(r, 140)));
    assert.ok(document.getElementById("nav-menu-data-format"));

    // Leave completely -> closes after debounce delay (~140ms)
    await act(async () => hoverLeave(dataWrapper));
    await act(async () => new Promise((r) => setTimeout(r, 180)));
    assert.equal(document.getElementById("nav-menu-data-format"), null);
    assert.equal(dataTrigger.getAttribute("aria-expanded"), "false");

    // Hover Data then slide directly to Design -> instant mutually exclusive switch (no delay)
    await act(async () => hoverEnter(dataWrapper));
    assert.ok(document.getElementById("nav-menu-data-format"));
    await act(async () => {
      hoverLeave(dataWrapper, designWrapper);
      hoverEnter(designWrapper, dataWrapper);
    });
    assert.equal(dataTrigger.getAttribute("aria-expanded"), "false");
    assert.equal(document.getElementById("nav-menu-data-format"), null);
    assert.equal(designTrigger.getAttribute("aria-expanded"), "true");
    const designMenu = document.getElementById("nav-menu-design");
    assert.ok(designMenu);
    assert.ok(
      designMenu
        .closest(".nav-dropdown-popover")
        .classList.contains("nav-dropdown-popover--end"),
    );
    assert.ok(designMenu.classList.contains("nav-dropdown-panel--wide"));
    assert.ok(designMenu.querySelector(".nav-dropdown-list--two-col"));
    const designTools = registry.getToolsByCategory("design");
    assert.equal(designMenu.querySelectorAll("a").length, designTools.length);
    assert.equal(designMenu.querySelector('a[href="/design"]'), null);

    // Single click on Data module trigger -> navigates directly to /data-format and closes dropdown
    await act(async () => dataTrigger.click());
    assert.equal(
      document.getElementById("location-probe").textContent,
      "/data-format",
    );
    assert.equal(document.getElementById("nav-menu-design"), null);
    assert.equal(document.getElementById("nav-menu-data-format"), null);
    assert.equal(dataTrigger.getAttribute("aria-current"), "page");

    // Hover Design and click a specific tool -> navigates directly and auto-closes menu
    await act(async () => hoverEnter(designWrapper));
    const paletteLink = document.querySelector(
      '#nav-menu-design a[href="/design/color-palette"]',
    );
    assert.ok(paletteLink);
    await act(async () => paletteLink.click());
    assert.equal(
      document.getElementById("location-probe").textContent,
      "/design/color-palette",
    );
    assert.equal(document.getElementById("nav-menu-design"), null);
    assert.equal(designTrigger.getAttribute("aria-expanded"), "false");
    assert.equal(designTrigger.getAttribute("aria-current"), "location");

    // Re-open Design via hover -> active tool inside panel has aria-current="page"
    await act(async () => hoverEnter(designWrapper));
    const activeToolLink = document.querySelector(
      '#nav-menu-design a[href="/design/color-palette"]',
    );
    assert.equal(activeToolLink.getAttribute("aria-current"), "page");
    assert.ok(activeToolLink.classList.contains("active"));

    // Focus tool link inside panel then press Escape -> closes panel and restores focus without re-opening
    await act(async () => activeToolLink.focus());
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

    // Click outside closes open panel immediately
    await act(async () => hoverEnter(dataWrapper));
    assert.ok(document.getElementById("nav-menu-data-format"));
    await act(async () => {
      document.getElementById("outside").dispatchEvent(
        new dom.window.Event("pointerdown", { bubbles: true }),
      );
    });
    assert.equal(document.getElementById("nav-menu-data-format"), null);

    // Clicking brand link returns to "/" and closes any open dropdown (even when already on "/")
    await act(async () => hoverEnter(dataWrapper));
    assert.ok(document.getElementById("nav-menu-data-format"));
    await act(async () => brandLink.click());
    assert.equal(document.getElementById("location-probe").textContent, "/");
    assert.equal(document.getElementById("nav-menu-data-format"), null);

    await act(async () => hoverEnter(dataWrapper));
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

test("resources navigation shows usage-scope dropdown on desktop hover and click-accordion on mobile", async () => {
  window.innerWidth = 1280;
  await mountHeader("/");
  const resourcesTrigger = document.querySelector(
    '.desktop-nav button[aria-controls="nav-menu-resources"]',
  );
  assert.ok(resourcesTrigger);
  assert.equal(resourcesTrigger.querySelector("svg"), null);
  const resourcesWrapper = resourcesTrigger.closest(".nav-dropdown");
  assert.ok(resourcesWrapper);

  // Hover Resources -> opens right-aligned dropdown listing all 4 resource categories
  await act(async () => hoverEnter(resourcesWrapper));
  const resourcesMenu = document.getElementById("nav-menu-resources");
  assert.ok(resourcesMenu);
  assert.ok(
    resourcesMenu
      .closest(".nav-dropdown-popover")
      .classList.contains("nav-dropdown-popover--end"),
  );
  const scopeLinks = [...resourcesMenu.querySelectorAll("a")];
  assert.deepEqual(
    scopeLinks.map((a) => a.getAttribute("href")),
    [
      "/resources?scope=daily-life",
      "/resources?scope=software-engineering",
      "/resources?scope=photographer",
      "/resources?scope=video-editing",
    ],
  );

  // Click Video Editing category -> navigates to /resources?scope=video-editing and closes menu
  await act(async () => scopeLinks[3].click());
  assert.equal(
    document.getElementById("location-probe").textContent,
    "/resources?scope=video-editing",
  );
  assert.equal(document.getElementById("nav-menu-resources"), null);
  assert.equal(resourcesTrigger.getAttribute("aria-current"), "page");

  // Re-hover Resources -> Video Editing item is marked aria-current="page"
  await act(async () => hoverEnter(resourcesWrapper));
  const activeScopeLink = document.querySelector(
    '#nav-menu-resources a[href="/resources?scope=video-editing"]',
  );
  assert.equal(activeScopeLink.getAttribute("aria-current"), "page");

  // Single click on Resources trigger -> navigates to /resources and closes menu
  await act(async () => resourcesTrigger.click());
  assert.equal(
    document.getElementById("location-probe").textContent,
    "/resources",
  );
  assert.equal(document.getElementById("nav-menu-resources"), null);

  // Mobile drawer expands Resources group and navigates to selected scope
  window.innerWidth = 390;
  await mountHeader("/resources?scope=photographer");
  const menuToggle = document.querySelector(".menu-toggle");
  await act(async () => menuToggle.click());
  const mobileResBtn = document.querySelector(
    '#mobile-navigation button[aria-controls="mobile-nav-group-resources"]',
  );
  assert.ok(mobileResBtn);
  assert.equal(mobileResBtn.getAttribute("aria-expanded"), "true");
  const photoLink = document.querySelector(
    '#mobile-nav-group-resources a[href="/resources?scope=photographer"]',
  );
  assert.equal(photoLink.getAttribute("aria-current"), "page");
  const sweLink = document.querySelector(
    '#mobile-nav-group-resources a[href="/resources?scope=software-engineering"]',
  );
  await act(async () => sweLink.click());
  assert.equal(
    document.getElementById("location-probe").textContent,
    "/resources?scope=software-engineering",
  );
  assert.equal(document.getElementById("mobile-navigation"), null);
  window.innerWidth = 1280;
});
