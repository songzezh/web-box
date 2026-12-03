/** Theme preference, Header structure and subscription regressions.
 * 主题偏好、Header 结构与订阅回归测试。
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import { act, createElement, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";

test("one stable Header control cycles preferences and shares system updates", async () => {
  const dom = new JSDOM('<div id="root"></div>', {
    url: "https://example.com",
  });
  for (const key of [
    "window",
    "document",
    "Node",
    "HTMLElement",
    "localStorage",
  ])
    globalThis[key] = dom.window[key];
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const changes = new Set();
  const media = {
    matches: false,
    addEventListener: (_, listener) => changes.add(listener),
    removeEventListener: (_, listener) => changes.delete(listener),
  };
  globalThis.matchMedia = () => media;
  const system = async (dark) =>
    act(async () => {
      media.matches = dark;
      for (const listener of [...changes]) listener();
    });
  const server = await createServer({
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
  });
  const root = createRoot(document.getElementById("root"));
  try {
    const Header = (await server.ssrLoadModule("/src/components/Header.tsx"))
      .default;
    const { useTheme } = await server.ssrLoadModule("/src/hooks/useTheme.ts");
    const i18n = (await server.ssrLoadModule("/src/i18n/index.ts")).default;
    function Consumer() {
      const { preference, resolvedTheme } = useTheme();
      return createElement("output", null, `${preference}:${resolvedTheme}`);
    }
    await act(async () =>
      root.render(
        createElement(
          StrictMode,
          null,
          createElement(
            MemoryRouter,
            null,
            createElement(Header),
            createElement(Consumer),
          ),
        ),
      ),
    );
    const button = document.querySelector(
      ".theme-toggle:not(.language-toggle)",
    );
    const controls = document.querySelector(".header-inner").children.length;
    const check = (preference, resolved, icon) => {
      assert.equal(
        document.querySelectorAll(".theme-toggle:not(.language-toggle)").length,
        1,
      );
      assert.equal(
        document.querySelector(".header-inner").children.length,
        controls,
      );
      assert.equal(
        document.querySelector(".theme-toggle:not(.language-toggle)"),
        button,
      );
      assert.ok(button.querySelector(`.lucide-${icon}`));
      assert.equal(button.title, button.getAttribute("aria-label"));
      assert.equal(
        document.querySelector("output").textContent,
        `${preference}:${resolved}`,
      );
      assert.equal(document.documentElement.dataset.theme, resolved);
      assert.equal(changes.size, preference === "system" ? 1 : 0);
    };
    check("system", "light", "monitor");
    await system(true);
    check("system", "dark", "monitor");
    await act(async () => button.click());
    check("light", "light", "sun");
    await system(false);
    await system(true);
    check("light", "light", "sun");
    await act(async () => button.click());
    check("dark", "dark", "moon");
    await system(false);
    check("dark", "dark", "moon");
    await act(async () => button.click());
    check("system", "light", "monitor");
    assert.equal(localStorage.getItem("web-box-theme"), "system");
    for (const language of ["en", "zh-CN"]) {
      await act(async () => i18n.changeLanguage(language));
      assert.match(
        button.title,
        language === "en"
          ? /Switch theme: Follow system theme/
          : /切换主题：跟随系统主题/,
      );
    }
    // Existing values and cross-tab changes use the same preference state.
    // 历史存储值与跨标签页变化使用同一偏好状态。
    for (const [saved, preference, resolved, icon] of [
      ["dark", "dark", "dark", "moon"],
      ["light", "light", "light", "sun"],
      ["system", "system", "light", "monitor"],
      [null, "system", "light", "monitor"],
      ["invalid", "system", "light", "monitor"],
    ]) {
      await act(async () => {
        if (saved === null) localStorage.removeItem("web-box-theme");
        else localStorage.setItem("web-box-theme", saved);
        window.dispatchEvent(
          new dom.window.StorageEvent("storage", { key: "web-box-theme" }),
        );
      });
      check(preference, resolved, icon);
      // Execute the actual pre-paint script to verify refresh resolution.
      // 执行实际首屏脚本，验证刷新时的主题解析。
      const html = readFileSync("index.html", "utf8");
      const script = html.match(/<script>(.*?)<\/script>/s)[1];
      new Function("localStorage", "document", "matchMedia", script)(
        localStorage,
        document,
        globalThis.matchMedia,
      );
      assert.equal(document.documentElement.dataset.theme, resolved);
    }
    for (const width of [390, 1280]) {
      window.innerWidth = width;
      await act(async () =>
        window.dispatchEvent(new dom.window.Event("resize")),
      );
      check("system", "light", "monitor");
    }
    window.innerWidth = 390;
    await act(async () => document.querySelector(".menu-toggle").click());
    assert.ok(document.getElementById("mobile-navigation"));
    check("system", "light", "monitor");
    window.innerWidth = 1280;
    await act(async () => window.dispatchEvent(new dom.window.Event("resize")));
    assert.equal(document.getElementById("mobile-navigation"), null);
    check("system", "light", "monitor");
    const prototype = Object.getPrototypeOf(localStorage);
    const original = prototype.setItem;
    prototype.setItem = () => {
      throw Error("restricted");
    };
    try {
      await act(async () => button.click());
      check("light", "light", "sun");
    } finally {
      prototype.setItem = original;
    }
  } finally {
    await act(async () => root.unmount());
    assert.equal(changes.size, 0);
    await server.close();
    dom.window.close();
  }
});
