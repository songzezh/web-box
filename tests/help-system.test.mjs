/**
 * @file Regression tests for the unified Tool Guides data registry,
 * global Help Center page (/help and /help/:toolId), and ToolHelpButton modal.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";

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
  assert.equal(enGuides.length, availableTools.length);
  assert.equal(zhGuides.length, availableTools.length);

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

test("HelpCenterPage renders directory for all available tools and direct /help/:toolId deep links", () => {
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
  for (const guide of toolGuides.getToolGuides("en")) {
    const escapedName = guide.name.replace(/&/g, "&amp;");
    assert.ok(html.includes(escapedName), `Expected HelpCenterPage to include ${guide.name}`);
  }
});
