/** Mounted workflows use real route imports and persistence; dialog/clipboard APIs are doubles.
 * 挂载测试使用真实路由及持久化，仅替代 DOM 缺失的 Dialog 与剪贴板。 */
import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import { createElement, act, StrictMode } from "react";

import { MemoryRouter } from "react-router-dom";
let server, dom, root, i18n, App;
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
  const { createRoot } = await import("react-dom/client");
  root = createRoot(document.getElementById("root"));
  await act(async () =>
    root.render(
      createElement(
        StrictMode,
        null,
        createElement(
          MemoryRouter,
          { initialEntries: ["/prompt-skill"] },
          createElement(App),
        ),
      ),
    ),
  );
  for (
    let attempt = 0;
    attempt < 150 && !document.querySelector(".ip-card");
    attempt++
  )
    await act(async () => new Promise((resolve) => setTimeout(resolve, 20)));
  assert.ok(document.querySelector(".ip-card"));
});
after(async () => {
  await act(async () => root?.unmount());
  await server?.close();
  dom?.window.close();
});
const click = async (element) => {
  assert.ok(element);
  await act(async () => element.click());
  // Lazy detail/editor chunks settle before asserting the mounted workflow.
  // 等待按需加载的详情与编辑组件，再验证挂载后的交互。
  for (
    let i = 0;
    i < 150 &&
    [...document.querySelectorAll(".ip-page p")].some((p) =>
      /^Loading prompts…$/.test(p.textContent),
    );
    i++
  )
    await act(async () => new Promise((resolve) => setTimeout(resolve, 10)));
};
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
const button = (text, scope = document) =>
  [...scope.querySelectorAll("button")].find(
    (b) =>
      b.textContent.trim() === text || b.getAttribute("aria-label") === text,
  );
const cards = () => document.querySelectorAll(".ip-card");

test("canonical route has correct title, parent navigation, pagination and no Resource seed side effects", () => {
  assert.match(document.title, /Prompt & Skill/);
  assert.match(
    document.querySelector(".breadcrumbs").textContent,
    /Design.*Prompt & Skill/,
  );
  assert.equal(
    document.querySelector(".desktop-nav [aria-current=location]").textContent,
    "Design",
  );
  assert.equal(cards().length, 24);
  assert.match(
    document.querySelector(".ip-page [role=status]").textContent,
    /37 resources/,
  );
  assert.equal(
    [...document.querySelectorAll(".ip-sidebar .sidebar-navigation-item")].some(
      (node) => node.textContent === "Design",
    ),
    false,
  );
  assert.equal(localStorage.getItem("web-box:resource-library:v1"), null);
  assert.ok(document.querySelector(".ip-page .ip-sidebar"));
  assert.equal(document.querySelectorAll(".ip-card-cover").length, 24);
  assert.ok(!document.querySelector(".ip-card .ip-media"));
});
test("global search, navigation, filters and progressive rendering combine", async () => {
  await click(button("Prompt"));
  await click(button("Load more"));
  assert.equal(cards().length, 36);
  await click([...document.querySelectorAll(".sidebar-navigation-item")].find((node) => node.textContent === "Understanding"));
  assert.equal(cards().length, 6);
  const disclosure = document.querySelector('.ip-sidebar button[aria-label="Understanding"]');
  const childPanel = document.getElementById(disclosure.getAttribute("aria-controls"));
  await click(disclosure);
  assert.equal(disclosure.getAttribute("aria-expanded"), "false");
  assert.ok(childPanel.hasAttribute("inert"));
  assert.equal(cards().length, 6, "collapse is independent from category selection");
  await click(disclosure);
  assert.equal(childPanel.hasAttribute("inert"), false);
  const viewport = document.querySelector(".ip-sidebar .rl-sidebar-scroll");
  await act(async () => viewport.dispatchEvent(new dom.window.Event("scroll")));
  assert.equal(viewport.dataset.scrolling, "true");
  await change(
    document.querySelector(".ip-toolbar input[type=search]"),
    "without markdown",
  );
  assert.equal(cards().length, 1);
  await click(document.querySelector(".ip-card-main"));
  assert.match(document.querySelector("dialog").textContent, /Example Output/);
  await click(document.querySelector("dialog .modal-window-header button"));
  assert.equal(document.querySelector("dialog"), null);
  await change(document.querySelector(".ip-toolbar input[type=search]"), "");
  await click(document.querySelector(".ip-sidebar .sidebar-home-action"));
  const tagsToggle = document.querySelector(".ip-sidebar .rl-tags-trigger");
  assert.equal(tagsToggle.getAttribute("aria-expanded"), "false");
  await click(tagsToggle);
  const tag = document.querySelector(".ip-sidebar .rl-tag-option input");
  await click(tag);
  assert.equal(document.querySelector(".ip-sidebar .rl-tag-option input:checked"), tag);
  assert.ok(cards().length > 0);
  await click(button("Clear tags"));
  assert.equal(cards().length, 24);
  assert.equal(document.querySelector(".ip-filter-panel"), null);
  assert.equal(document.querySelector(".ip-toolbar select"), null);
});
test("template preview preserves original text, required variables and clipboard content", async () => {
  await change(
    document.querySelector(".ip-toolbar input[type=search]"),
    "Universal Text-to-Image Generation",
  );
  await click(button("Copy Prompt", document.querySelector(".ip-card")));
  assert.ok(copied.at(-1).includes("{{subject}}"));
  assert.ok(copied.at(-1).includes("{{requirements}}"));
  assert.equal(document.querySelector("dialog"), null);
  assert.match(
    document.querySelector(".ip-page [role=status]").textContent,
    /Copied/,
  );
  assert.equal(document.querySelector(".ip-card-copy").dataset.copied, "true");
  await act(async () => new Promise((resolve) => setTimeout(resolve, 2100)));
  assert.ok(
    !document
      .querySelector(".ip-page [role=status]")
      .textContent.includes("Copied"),
  );
  assert.equal(document.querySelector(".ip-card-copy").dataset.copied, "false");
  await click(document.querySelector(".ip-card-main"));
  const dialog = document.querySelector("dialog");
  const fields = [...dialog.querySelectorAll(".ip-field input")];
  assert.equal(fields.length, 8);
  const copyButtons = [...dialog.querySelectorAll("button")].filter(
    (b) => b.textContent === "Copy",
  );
  assert.ok(copyButtons.at(-1).disabled);
  for (const field of fields) await change(field, "$& blue");
  assert.equal(copyButtons.at(-1).disabled, false);
  await click(copyButtons.at(-1));
  assert.ok(copied.at(-1).includes("$& blue"));
  assert.ok(!copied.at(-1).includes("{{subject}}"));
  await click(copyButtons[0]);
  assert.ok(copied.at(-1).includes("{{subject}}"));
  await click(dialog.querySelector(".modal-window-header button"));
});
test("create, edit, duplicate and delete persist only the independent overlay", async () => {
  await change(document.querySelector(".ip-toolbar input[type=search]"), "");
  await click(button("+ Add"));
  let dialog = document.querySelector("dialog");
  await change(dialog.querySelector("input"), "Local image idea");
  await change(
    [...dialog.querySelectorAll("textarea")].find((t) => t.required),
    "Create a calm geometric landscape in blue with a clear horizon.",
  );
  await click(button("Save", dialog));
  assert.equal(document.querySelector("dialog"), null);
  await change(
    document.querySelector(".ip-toolbar input[type=search]"),
    "Local image idea",
  );
  assert.equal(cards().length, 1);
  await click(document.querySelector(".ip-card-main"));
  await click(button("Edit", document.querySelector("dialog")));
  dialog = document.querySelector("dialog");
  await change(dialog.querySelector("input"), "Local revised idea");
  await click(button("Save", dialog));
  await change(
    document.querySelector(".ip-toolbar input[type=search]"),
    "Local revised idea",
  );
  assert.equal(cards().length, 1);
  await click(document.querySelector(".ip-card-main"));
  await click(button("Duplicate", document.querySelector("dialog")));
  assert.equal(cards().length, 2);
  await click(document.querySelector(".ip-card-main"));
  await click(button("Delete", document.querySelector("dialog")));
  assert.equal(cards().length, 1);
  const data = JSON.parse(localStorage.getItem("web-box:image-prompts:v2"));
  assert.equal(data.prompts.length, 1);
  assert.equal(data.deletedIds.length, 1);
  assert.equal(localStorage.getItem("web-box:resource-library:v1"), null);
});
test("Chinese UI and theme switch retain original prompt language and local records", async () => {
  await change(
    document.querySelector(".ip-toolbar input[type=search]"),
    "Universal Text-to-Image Generation",
  );
  await act(async () => i18n.changeLanguage("zh-CN"));
  assert.equal(
    document.querySelector(".ip-page").getAttribute("aria-label"),
    "Prompt & Skill",
  );
  assert.match(document.title, /Prompt & Skill/);
  assert.match(
    document.querySelector(".ip-preview").textContent,
    /明确约束与可复用指令/,
  );
  await click(document.querySelector(".ip-card-main"));
  assert.match(document.querySelector("dialog pre").textContent, /Create|Use/);
  await click(document.querySelector("dialog .modal-window-header button"));
  assert.ok([...document.querySelectorAll(".ip-sidebar .sidebar-navigation-item")].some((node) => node.textContent === "图像理解"));
  const theme = document.querySelector(".theme-toggle");
  await click(theme);
  assert.ok(document.documentElement.dataset.theme);
  await act(async () => i18n.changeLanguage("en"));
});

test("binary backup exports recoverable bytes and restores independent IndexedDB references", async () => {
  const bytes = new Map();
  globalThis.indexedDB = {
    open() {
      const request = {};
      queueMicrotask(() => {
        request.result = {
          close() {},
          transaction(_name, mode) {
            const tx = {
              objectStore() {
                return {
                  put(blob, id) {
                    const req = {};
                    queueMicrotask(() => {
                      bytes.set(id, blob);
                      req.result = id;
                      tx.oncomplete?.();
                    });
                    return req;
                  },
                  get(id) {
                    const req = {};
                    queueMicrotask(() => {
                      req.result = bytes.get(id);
                      tx.oncomplete?.();
                    });
                    return req;
                  },
                };
              },
            };
            return tx;
          },
        };
        request.onsuccess?.();
      });
      return request;
    },
  };
  globalThis.FileReader = class {
    readAsDataURL(blob) {
      void blob.arrayBuffer().then((buffer) => {
        this.result = `data:${blob.type};base64,${Buffer.from(buffer).toString("base64")}`;
        this.onload();
      });
    }
  };
  const storage = await server.ssrLoadModule(
    "/src/features/prompt-skill/storage.ts",
  );
  const domain = await server.ssrLoadModule(
    "/src/features/prompt-skill/domain.ts",
  );
  const local = JSON.parse(localStorage.getItem("web-box:image-prompts:v2"));
  const p = local.prompts[0];
  const source = new Uint8Array([137, 80, 78, 71, 0, 255, 12]);
  await storage.mediaStore(
    "fixture",
    new Blob([source], { type: "image/png" }),
  );
  const backup = await storage.exportLibrary(
    [
      {
        ...p,
        media: [{ id: "fixture", role: "reference", src: "idb:fixture" }],
      },
    ],
    ["deleted-seed"],
  );
  const parsed = domain.parseResourceLibrary(JSON.parse(backup));
  assert.ok(
    parsed.prompts[0].media[0].src.startsWith("data:image/png;base64,"),
  );
  const restored = await storage.restoreMedia(parsed);
  const ref = restored.prompts[0].media[0].src;
  assert.ok(ref.startsWith("idb:"));
  assert.notEqual(ref, "idb:fixture");
  assert.deepEqual(
    new Uint8Array(
      await (await storage.mediaStore(ref.slice(4))).arrayBuffer(),
    ),
    source,
  );
  assert.deepEqual(restored.deletedIds, ["deleted-seed"]);
  await assert.rejects(
    storage.exportLibrary(
      [{ ...p, media: [{ id: "missing", role: "input", src: "idb:missing" }] }],
      [],
    ),
    /Missing media/,
  );
  await assert.rejects(
    storage.restoreMedia({
      version: 2,
      seedVersion: 1,
      prompts: [
        { ...p, media: [{ id: "missing", role: "input", src: "idb:missing" }] },
      ],
      deletedIds: [],
    }),
    /missing media bytes/,
  );
});

// Covers are presentation-only: exercise fallback and independent actions on real components.
// 封面仅负责展示：直接挂载组件验证回退和操作事件相互独立。
test("card cover selects result media, recovers failed images and resets for a new source", async () => {
  const { PromptCardCover } = await server.ssrLoadModule(
    "/src/features/prompt-skill/components/PromptCardCover.tsx",
  );
  const { createRoot } = await import("react-dom/client");
  const host = document.createElement("div");
  document.body.append(host);
  const cardRoot = createRoot(host);
  const props = {
    task: "generation",
    categoryId: "generation/text-to-image",
    category: "Generation",
    media: [
      {
        id: "ref",
        role: "reference",
        src: "https://example.com/reference.png",
      },
      { id: "bad", role: "example", src: "javascript:alert(1)" },
      {
        id: "out",
        role: "output",
        src: "https://example.com/result.png",
        alt: "Result preview",
      },
    ],
  };
  try {
    await act(async () =>
      cardRoot.render(createElement(PromptCardCover, props)),
    );
    assert.equal(
      host.querySelector("img").getAttribute("src"),
      props.media[2].src,
    );
    assert.equal(host.querySelector("img").getAttribute("loading"), "lazy");
    assert.equal(
      host.querySelector("img").getAttribute("alt"),
      "Result preview",
    );
    assert.equal(
      host.querySelector(".ip-card-cover").dataset.scene,
      "landscape",
    );
    await act(async () =>
      host.querySelector("img").dispatchEvent(new dom.window.Event("error")),
    );
    assert.equal(host.querySelector("img"), null);
    assert.equal(
      host.querySelector(".ip-card-cover").dataset.scene,
      "abstract",
    );
    await act(async () =>
      cardRoot.render(
        createElement(PromptCardCover, {
          ...props,
          media: [{ ...props.media[2], src: "https://example.com/next.png" }],
        }),
      ),
    );
    assert.equal(
      host.querySelector("img").getAttribute("src"),
      "https://example.com/next.png",
    );
    assert.equal(
      host.querySelector(".ip-card-cover").dataset.scene,
      "landscape",
    );
    await act(async () =>
      cardRoot.render(
        createElement(PromptCardCover, {
          ...props,
          media: [
            { id: "invalid", role: "example", src: "javascript:alert(1)" },
          ],
        }),
      ),
    );
    assert.equal(host.querySelector("img"), null);
    assert.equal(
      host.querySelector(".ip-card-cover").dataset.scene,
      "landscape",
    );
    await act(async () =>
      cardRoot.render(
        createElement(PromptCardCover, {
          ...props,
          task: "unknown",
          media: [],
        }),
      ),
    );
    assert.equal(
      host.querySelector(".ip-card-cover").dataset.scene,
      "abstract",
    );
    assert.ok(host.querySelector("svg[aria-hidden=true]"));
  } finally {
    await act(async () => cardRoot.unmount());
    host.remove();
  }
});
test("compact card exposes only core content and keeps the full prompt out of its preview", async () => {
  const { PromptSkillCard } = await server.ssrLoadModule(
    "/src/features/prompt-skill/components/PromptSkillCard.tsx",
  );
  const { newPrompt } = await server.ssrLoadModule(
    "/src/features/prompt-skill/newPrompt.ts",
  );
  const { createRoot } = await import("react-dom/client");
  const host = document.createElement("div");
  document.body.append(host);
  const cardRoot = createRoot(host);
  const actions = { open: 0, copy: 0, bubbled: 0 };
  const bubble = () => actions.bubbled++;
  document.body.addEventListener("click", bubble);
  const props = {
    prompt: {
      ...newPrompt(),
      title: "A long title ".repeat(20),
      description: "<strong>Readable purpose</strong>",
      prompt: "PRIVATE FULL ORIGINAL\n" + "prompt ".repeat(200),
      negativePrompt: "PRIVATE NEGATIVE",
      tags: ["hidden-tag"],
      models: ["hidden-model"],
    },
    open: () => actions.open++,
    copy: () => actions.copy++,
  };
  try {
    await act(async () =>
      cardRoot.render(createElement(PromptSkillCard, props)),
    );
    assert.equal(
      host.querySelector(".ip-preview").textContent,
      props.prompt.description,
    );
    assert.equal(host.querySelector("strong"), null);
    assert.equal(
      host.querySelector(".ip-card-category").textContent,
      "Prompt · Generation",
    );
    assert.equal(host.querySelectorAll("button").length, 2);
    assert.equal(
      host.querySelector(
        "button button, button a, .ip-tags, .ip-flow, .ip-actions, details, footer, .ip-cover-metadata",
      ),
      null,
    );
    for (const text of [
      "PRIVATE FULL ORIGINAL",
      "PRIVATE NEGATIVE",
      "hidden-tag",
      "hidden-model",
      "View Details",
    ])
      assert.ok(!host.textContent.includes(text));
    const trigger = host.querySelector(".ip-card-main");
    assert.equal(trigger.tagName, "BUTTON");
    assert.equal(trigger.getAttribute("aria-haspopup"), "dialog");
    assert.ok(trigger.getAttribute("aria-label").includes(props.prompt.title));
    await click(button("Copy Prompt", host));
    assert.deepEqual(actions, { open: 0, copy: 1, bubbled: 0 });
    await click(trigger);
    assert.equal(actions.open, 1);
    await act(async () =>
      cardRoot.render(
        createElement(PromptSkillCard, {
          ...props,
          prompt: { ...props.prompt, description: "  " },
        }),
      ),
    );
    assert.equal(host.querySelector(".ip-preview").textContent, "");
    assert.ok(!host.textContent.includes("PRIVATE FULL ORIGINAL"));
  } finally {
    document.body.removeEventListener("click", bubble);
    await act(async () => cardRoot.unmount());
    host.remove();
  }
});
test("all existing tasks have stable cover themes without changing business taxonomy", async () => {
  const { getCoverTheme } = await server.ssrLoadModule(
    "/src/features/prompt-skill/data/coverThemes.ts",
  );
  const { categories } = await server.ssrLoadModule(
    "/src/features/prompt-skill/data/categories.ts",
  );
  assert.equal(
    new Set(categories.map((c) => getCoverTheme(c.id, c.children[0].id).scene))
      .size,
    7,
  );
  for (const category of categories)
    assert.deepEqual(
      getCoverTheme(category.id, category.children[0].id),
      getCoverTheme(category.id, category.children[0].id),
    );
  assert.equal(
    getCoverTheme("enhancement", "enhancement/image-restoration").scene,
    "restoration",
  );
  assert.equal(
    getCoverTheme("transformation", "transformation/sketch-to-image").scene,
    "illustration",
  );
  assert.equal(
    getCoverTheme("editing", "editing/image-composition").scene,
    "composition",
  );
});

test("source URL form supports validation, persistence, editing, clearing and bilingual hints without changing cards", async () => {
  await change(document.querySelector(".ip-toolbar input[type=search]"), "");
  await click(button("+ Add"));
  let dialog = document.querySelector("dialog");
  await change(dialog.querySelector("input"), "Source lifecycle record");
  await change(
    [...dialog.querySelectorAll("textarea")].find((t) => t.required),
    "Create a reusable visual concept with clear composition.",
  );
  let source = dialog.querySelector("input[type=url]");
  assert.equal(source.required, false);
  assert.equal(source.placeholder, "https://example.com");
  assert.match(dialog.textContent, /Source URL/);
  assert.match(
    dialog.textContent,
    /Original source or reference link \(optional\)\./,
  );
  for (const invalid of ["https://", "javascript:alert(1)"]) {
    await change(source, invalid);
    await click(button("Save", dialog));
    assert.ok(document.querySelector("dialog"));
    assert.match(
      dialog.querySelector("[role=alert]").textContent,
      /Please enter a valid HTTP or HTTPS URL\./,
    );
    assert.equal(source.getAttribute("aria-invalid"), "true");
  }
  const original = "https://example.com/reference?x=1&y=two#original";
  await change(source, "  " + original + "  ");
  assert.equal(source.value, original);
  await click(button("Save", dialog));
  await change(
    document.querySelector(".ip-toolbar input[type=search]"),
    "Source lifecycle record",
  );
  assert.equal(cards().length, 1);
  assert.ok(!document.querySelector(".ip-card").textContent.includes(original));
  assert.equal(document.querySelector(".ip-card a"), null);
  await click(document.querySelector(".ip-card-main"));
  dialog = document.querySelector("dialog");
  let link = dialog.querySelector(".ip-source-link");
  assert.equal(dialog.querySelector(".ip-source h3").textContent, "Source");
  assert.equal(link.getAttribute("href"), original);
  assert.equal(link.target, "_blank");
  assert.ok(link.rel.split(" ").includes("noopener"));
  assert.ok(link.rel.split(" ").includes("noreferrer"));
  assert.match(link.getAttribute("aria-label"), /^Open source:/);
  assert.ok(link.querySelector("svg[aria-hidden=true]"));
  await click(button("Edit", dialog));
  dialog = document.querySelector("dialog");
  source = dialog.querySelector("input[type=url]");
  assert.equal(source.value, original);
  const updated =
    "http://example.com/" +
    "long-resource-path/".repeat(60) +
    "?keep=%2F#section";
  await change(source, updated);
  await click(button("Save", dialog));
  const storage = await server.ssrLoadModule(
    "/src/features/prompt-skill/storage.ts",
  );
  const domain = await server.ssrLoadModule(
    "/src/features/prompt-skill/domain.ts",
  );
  let record = storage
    .readLibrary()
    .prompts.find((p) => p.title === "Source lifecycle record");
  assert.equal(record.sourceUrl, updated);
  const backup = await storage.exportLibrary([record], []);
  assert.equal(
    domain.parseResourceLibrary(JSON.parse(backup)).prompts[0].sourceUrl,
    updated,
  );
  await click(document.querySelector(".ip-card-main"));
  dialog = document.querySelector("dialog");
  assert.equal(
    dialog.querySelector(".ip-source-link").getAttribute("href"),
    updated,
  );
  await click(button("Edit", dialog));
  dialog = document.querySelector("dialog");
  await act(async () => i18n.changeLanguage("zh-CN"));
  assert.match(dialog.textContent, /来源链接/);
  assert.match(dialog.textContent, /提示词的原始出处或参考链接（选填）。/);
  source = dialog.querySelector("input[type=url]");
  await change(source, "data:text/html,test");
  await click(button("保存", dialog));
  assert.match(
    dialog.querySelector("[role=alert]").textContent,
    /请输入有效的 HTTP 或 HTTPS 链接。/,
  );
  await change(source, "");
  await click(button("保存", dialog));
  record = storage
    .readLibrary()
    .prompts.find((p) => p.title === "Source lifecycle record");
  assert.ok(!Object.hasOwn(record, "sourceUrl"));
  await click(document.querySelector(".ip-card-main"));
  dialog = document.querySelector("dialog");
  assert.equal(dialog.querySelector(".ip-source"), null);
  await click(dialog.querySelector(".modal-window-header button"));
  await act(async () => i18n.changeLanguage("en"));
});

test("detail source guard hides missing, malformed and unsafe links before rendering anchors", async () => {
  const { PromptDetail } = await server.ssrLoadModule(
    "/src/features/prompt-skill/components/PromptDetail.tsx",
  );
  const { newPrompt } = await server.ssrLoadModule(
    "/src/features/prompt-skill/newPrompt.ts",
  );
  const { createRoot } = await import("react-dom/client");
  const host = document.createElement("div");
  document.body.append(host);
  const detailRoot = createRoot(host);
  const props = {
    close() {},
    copy() {},
    edit() {},
    duplicate() {},
    remove() {},
    canManage: true,
  };
  try {
    for (const sourceUrl of [
      undefined,
      "",
      "  ",
      "https://",
      "javascript:alert(1)",
      "data:text/html,test",
    ]) {
      await act(async () =>
        detailRoot.render(
          createElement(PromptDetail, {
            ...props,
            prompt: { ...newPrompt(), title: "Source guard", sourceUrl },
          }),
        ),
      );
      assert.equal(host.querySelector(".ip-source"), null);
    }
    await act(async () =>
      detailRoot.render(
        createElement(PromptDetail, {
          ...props,
          prompt: {
            ...newPrompt(),
            title: "Source guard",
            sourceUrl: "https://example.com/reference",
          },
        }),
      ),
    );
    await act(async () => i18n.changeLanguage("zh-CN"));
    assert.equal(host.querySelector(".ip-source h3").textContent, "来源");
    assert.match(
      host.querySelector(".ip-source-link").getAttribute("aria-label"),
      /^打开来源:/,
    );
    await act(async () => i18n.changeLanguage("en"));
  } finally {
    await act(async () => detailRoot.unmount());
    host.remove();
  }
});

test("skill preview, raw copy, UTF-8 download and source links preserve inert Markdown", async () => {
  await change(document.querySelector(".ip-toolbar input[type=search]"), "");
  await click(button("All", document.querySelector(".ip-type-tabs")));
  await click(button("Skill"));
  assert.equal(cards().length, 1);
  await click(button("Copy Skill", cards()[0]));
  const raw = copied.at(-1);
  assert.ok(raw.startsWith("---\nname:"));
  assert.equal(document.querySelector("dialog"), null);
  await click(document.querySelector(".ip-card-main"));
  const dialog = document.querySelector("dialog");
  assert.ok(dialog.querySelector(".ip-markdown h1"));
  assert.ok(dialog.querySelector(".ip-markdown table"));
  assert.ok(
    dialog.querySelector(".ip-markdown pre").textContent.includes("name:"),
  );
  await click(button("Raw Markdown", dialog));
  assert.equal(dialog.querySelector(".ip-section pre").textContent, raw);
  await click(button("Copy Skill", dialog));
  assert.equal(copied.at(-1), raw);
  const oldCreate = URL.createObjectURL,
    oldRevoke = URL.revokeObjectURL;
  const oldClick = dom.window.HTMLAnchorElement.prototype.click;
  let blob, filename;
  URL.createObjectURL = (value) => {
    blob = value;
    return "blob:test";
  };
  URL.revokeObjectURL = () => {};
  dom.window.HTMLAnchorElement.prototype.click = function () {
    filename = this.download;
  };
  try {
    await click(button("Download SKILL.md", dialog));
    assert.equal(filename, "SKILL.md");
    assert.equal(await blob.text(), raw);
    assert.equal(blob.type, "text/markdown;charset=utf-8");
  } finally {
    URL.createObjectURL = oldCreate;
    URL.revokeObjectURL = oldRevoke;
    dom.window.HTMLAnchorElement.prototype.click = oldClick;
  }
  await click(dialog.querySelector(".modal-window-header button"));
  await change(document.querySelector(".ip-toolbar input[type=search]"), "");
  await click(button("All", document.querySelector(".ip-type-tabs")));
});

test("resource type switching preserves drafts and saves skills with independent semantics", async () => {
  await click(button("+ Add"));
  let dialog = document.querySelector("dialog");
  await change(dialog.querySelector("input"), "Prompt draft");
  await change(
    dialog.querySelector("textarea[required]"),
    "Keep this prompt draft",
  );
  await change(dialog.querySelector("select"), "skill");
  let form = [...dialog.querySelectorAll("form")].find(
    (f) => !f.closest("[hidden]"),
  );
  await change(form.querySelector("input"), "Skill draft");
  await change(
    form.querySelector("textarea[required]"),
    "# Independent Skill\n\nDo not execute commands.",
  );
  await change(form.querySelector("select"), "prompt");
  assert.equal(dialog.querySelector("input").value, "Prompt draft");
  assert.equal(
    dialog.querySelector("textarea[required]").value,
    "Keep this prompt draft",
  );
  await change(dialog.querySelector("select"), "skill");
  form = [...dialog.querySelectorAll("form")].find(
    (f) => !f.closest("[hidden]"),
  );
  assert.equal(form.querySelector("input").value, "Skill draft");
  await click(button("Save", form));
  assert.equal(document.querySelector("dialog"), null);
  const p = JSON.parse(
    localStorage.getItem("web-box:image-prompts:v2"),
  ).prompts.find((p) => p.title === "Skill draft");
  assert.equal(p.type, "skill");
  assert.equal(p.content, "# Independent Skill\n\nDo not execute commands.");
  assert.equal(Object.hasOwn(p, "prompt"), false);
});

test("Markdown escapes HTML, blocks unsafe links and avoids automatic image requests", async () => {
  const Markdown = (
    await server.ssrLoadModule(
      "/src/features/prompt-skill/components/SkillMarkdown.tsx",
    )
  ).default;
  const { createRoot } = await import("react-dom/client");
  const host = document.createElement("div");
  document.body.append(host);
  const mdRoot = createRoot(host);
  try {
    await act(async () =>
      mdRoot.render(
        createElement(Markdown, {
          content:
            "# Heading\n\n<script>alert(1)</script>\n\n[bad](javascript:alert%281%29)\n\n[good](https://example.com)\n\n![remote](https://example.com/image.png)\n\n> Quote\n\n1. First\n\n`inline`\n\n```sh\necho test\n```",
        }),
      ),
    );
    assert.equal(host.querySelector("script"), null);
    assert.equal(host.querySelector("img"), null);
    assert.equal(host.querySelectorAll("a").length, 1);
    assert.equal(
      host.querySelector("a").getAttribute("rel"),
      "noopener noreferrer",
    );
    assert.ok(host.querySelector("blockquote"));
    assert.ok(host.querySelector("ol"));
    assert.ok(host.querySelector("pre code"));
  } finally {
    await act(async () => mdRoot.unmount());
    host.remove();
  }
});

test("legacy image prompt routes redirect to the canonical resource route", async () => {
  const { useLocation } = await import("react-router-dom");
  const { createRoot } = await import("react-dom/client");
  let pathname;
  function LocationProbe() {
    pathname = useLocation().pathname;
    return null;
  }
  const host = document.createElement("div");
  document.body.append(host);
  const routeRoot = createRoot(host);
  try {
    for (const path of [
      "/prompt-skill",
      "/tools/prompt-skill",
      "/tools/image-design-prompt-skill",
      "/image-design/prompt-skill",
      "/image-prompts",
      "/tools/image-prompts",
    ]) {
      await act(async () =>
        routeRoot.render(
          createElement(
            MemoryRouter,
            { key: path, initialEntries: [path] },
            createElement(LocationProbe),
            createElement(App),
          ),
        ),
      );
      for (let i = 0; i < 150 && !host.querySelector(".ip-card"); i++)
        await act(
          async () => new Promise((resolve) => setTimeout(resolve, 10)),
        );
      assert.equal(pathname, "/design/prompt-skill");
      assert.equal(
        host.querySelector(".ip-page").getAttribute("aria-label"),
        "Prompt & Skill",
      );
    }
    for (const path of ["/image-design", "/category/image-design"]) {
      await act(async () =>
        routeRoot.render(
          createElement(
            MemoryRouter,
            { key: path, initialEntries: [path] },
            createElement(LocationProbe),
            createElement(App),
          ),
        ),
      );
      assert.equal(pathname, "/design");
    }
  } finally {
    await act(async () => routeRoot.unmount());
    host.remove();
  }
});

test("development route creates and reloads Skill while isolating image data and excluding migrated Design type", async () => {
  const { createRoot } = await import("react-dom/client");
  const host = document.createElement("div");
  document.body.append(host);
  const routeRoot = createRoot(host);
  const imageBefore = localStorage.getItem("web-box:image-prompts:v2");
  try {
    const render = async (key) => {
      await act(async () =>
        routeRoot.render(
          createElement(
            MemoryRouter,
            { key, initialEntries: ["/development/prompt-skill"] },
            createElement(App),
          ),
        ),
      );
      for (let i = 0; i < 100 && !host.querySelector(".ip-card"); i++)
        await act(async () => new Promise((r) => setTimeout(r, 10)));
    };
    await act(async () => i18n.changeLanguage("en"));
    await render("create");
    assert.match(
      host.querySelector(".breadcrumbs").textContent,
      /Development.*Prompt & Skill/,
    );
    assert.equal(button("Design", host), undefined);
    assert.equal(host.querySelectorAll(".ip-card").length, 18);
    assert.equal(host.querySelectorAll(".ip-card-cover").length, 0);
    assert.equal(host.querySelectorAll(".ip-card-typographic").length, 18);
    assert.equal(host.querySelector(".ip-card-title").textContent, "Unslop");
    assert.equal(host.querySelector(".ip-card-subtitle").textContent, "unslop");
    assert.equal(
      host.querySelector(".ip-card-cta").textContent.trim(),
      "Copy Skill",
    );
    await act(async () => i18n.changeLanguage("zh-CN"));
    assert.equal(host.querySelector(".ip-card-title").textContent, "Unslop");
    assert.equal(
      host.querySelector(".ip-card-subtitle").textContent,
      "清理 AI 网页粗糙感",
    );
    assert.equal(
      host.querySelector(".ip-card-cta").textContent.trim(),
      "复制技能",
    );
    await act(async () => i18n.changeLanguage("en"));
    await change(host.querySelector('input[type="search"]'), "立体云层");
    assert.equal(host.querySelectorAll(".ip-card").length, 1);
    await change(host.querySelector('input[type="search"]'), "");
    assert.equal(host.querySelectorAll(".ip-card").length, 18);
    await click(host.querySelector(".ip-primary"));
    const form = host.querySelector("form");
    await change(form.querySelector("select"), "skill");
    const fields = form.querySelectorAll('input[type="text"]');
    await change(fields[0], "Code Review Skill");
    const category = [...form.querySelectorAll("select")].at(-1);
    await change(category, category.options[1].value);
    const content = "# SKILL.md\n\nReview changes carefully.\n";
    await change(form.querySelector("textarea"), content);
    await act(async () =>
      form.dispatchEvent(
        new dom.window.Event("submit", { bubbles: true, cancelable: true }),
      ),
    );
    assert.equal(host.querySelectorAll(".ip-card").length, 19);
    const stored = JSON.parse(
      localStorage.getItem("web-box:prompt-skill:development:v2"),
    );
    assert.equal(stored.prompts[0].type, "skill");
    assert.equal(stored.prompts[0].content, content);
    assert.equal(localStorage.getItem("web-box:image-prompts:v2"), imageBefore);
    await render("reload");
    for (let i = 0; i < 100 && host.querySelectorAll(".ip-card").length < 19; i++)
      await act(async () => new Promise((r) => setTimeout(r, 10)));
    assert.equal(host.querySelectorAll(".ip-card").length, 19);
    await click(button("Prompt", host) ?? button("Prompts", host));
    assert.equal(host.querySelectorAll(".ip-card").length, 0);
    await click(button("Skill", host));
    assert.equal(host.querySelectorAll(".ip-card").length, 19);
  } finally {
    await act(async () => routeRoot.unmount());
    host.remove();
  }
});

test("all document types share a fixed management footer and exact raw source", async () => {
  const Detail = (
    await server.ssrLoadModule(
      "/src/features/prompt-skill/components/ResourceDetailModal.tsx",
    )
  ).default;
  const { newPrompt } = await server.ssrLoadModule(
    "/src/features/prompt-skill/newPrompt.ts",
  );
  const { createRoot } = await import("react-dom/client");
  const host = document.createElement("div");
  document.body.append(host);
  const readerRoot = createRoot(host);
  const source =
    "---\nname: example\n---\n# Tokens\n\n```css\n:root { --accent: #2563eb; }\n```\n";
  let copiedSource;
  try {
    for (const type of ["prompt", "skill"]) {
      await act(async () =>
        readerRoot.render(
          createElement(Detail, {
            key: type,
            prompt: {
              ...newPrompt(),
              type,
              domain: "development",
              title: "Document overview",
              prompt: source,
              content: source,
            },
            close() {},
            copy(value) {
              copiedSource = value;
            },
            edit() {},
            duplicate() {},
            remove() {},
            canManage: true,
          }),
        ),
      );
      const dialog = host.querySelector("dialog");
      assert.ok(dialog.classList.contains("ip-document-modal"));
      assert.equal(
        dialog.querySelector(".ip-document-overview h1").textContent,
        "Document overview",
      );
      assert.equal(
        dialog.querySelector(".ip-document-footer").parentElement,
        dialog,
      );
      assert.ok(
        !dialog
          .querySelector(".ip-document-footer")
          .textContent.includes("Download"),
      );
      assert.ok(button("Edit", dialog.querySelector(".ip-document-footer")));
      await click(button("Raw Markdown", dialog));
      assert.equal(
        dialog.querySelector(".ip-document-raw").textContent,
        source,
      );
      await click(
        button(
          type === "skill" ? "Copy Skill" : "Copy",
          dialog.querySelector(".ip-document-toolbar"),
        ),
      );
      assert.equal(copiedSource, source);
    }
  } finally {
    await act(async () => readerRoot.unmount());
    host.remove();
  }
});

test("type tabs reconcile categories and tags, keyboard navigation and mobile navigation share state", async () => {
  const Page = (await server.ssrLoadModule("/src/features/prompt-skill/index.tsx")).default;
  const { newPrompt } = await server.ssrLoadModule("/src/features/prompt-skill/newPrompt.ts");
  const { categoriesFor } = await server.ssrLoadModule("/src/features/prompt-skill/config.ts");
  const key = "web-box:prompt-skill:development:v2";
  const previous = localStorage.getItem(key);
  const base = { ...newPrompt(), domain: "development", task: "preparation", title: "Shared dashboard", tags: ["React"], categoryId: categoriesFor("development", "prompt")[0].children[0].id };
  localStorage.setItem(key, JSON.stringify({ version: 2, seedVersion: 1, deletedIds: [], prompts: [
    { ...base, id: "nav-prompt", prompt: "dashboard prompt" },
    { ...base, id: "nav-skill", type: "skill", content: "dashboard skill" },
  ] }));
  const host = document.createElement("div");
  document.body.append(host);
  const { createRoot } = await import("react-dom/client");
  const pageRoot = createRoot(host);
  try {
    await act(async () => pageRoot.render(createElement(Page, { domain: "development" })));
    for (let i = 0; i < 100 && host.querySelectorAll(".ip-card").length < 20; i++)
      await act(async () => new Promise((r) => setTimeout(r, 10)));
    const tab = (text) => [...host.querySelectorAll('[role="tab"]')].find((node) => node.textContent === text);
    assert.deepEqual([...host.querySelectorAll('[role="tab"]')].map((node) => node.textContent), ["All", "Prompt", "Skill"]);
    await change(host.querySelector('input[type="search"]'), "dashboard");
    await click(tab("Prompt"));
    await click(button("Code Generation", host));
    await click(host.querySelector(".ip-sidebar .rl-tags-trigger"));
    await click(
      [...host.querySelectorAll(".rl-tag-option")].find(
        (node) => node.textContent.trim() === "React",
      ).querySelector("input"),
    );
    await click(tab("Skill"));
    assert.equal(button("Code Generation", host).getAttribute("aria-current"), "true");
    assert.equal(
      [...host.querySelectorAll(".rl-tag-option")].find(
        (node) => node.textContent.trim() === "React",
      ).querySelector("input").checked,
      true,
    );
    assert.equal(host.querySelectorAll(".ip-card").length, 1);
    await click(host.querySelector(".sidebar-home-action"));
    assert.equal(tab("Skill").getAttribute("aria-selected"), "true");
    assert.equal(host.querySelector('input[type="search"]').value, "dashboard");
    assert.equal(
      [...host.querySelectorAll(".rl-tag-option")].find(
        (node) => node.textContent.trim() === "React",
      ).querySelector("input").checked,
      true,
    );
    assert.equal(host.querySelector('.sidebar-navigation-item[aria-current="true"]'), null);
    assert.equal(host.querySelector(".ip-sidebar").textContent.includes("All Categories"), false);
    await act(async () => tab("Skill").dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true })));
    assert.equal(tab("Prompt").getAttribute("aria-selected"), "true");
    assert.equal(document.activeElement, tab("Prompt"));
    const trigger = host.querySelector(".ip-navigation-trigger");
    trigger.focus();
    await click(trigger);
    assert.ok(host.querySelector("dialog").open);
    await click(button("Code Generation", host.querySelector("dialog")));
    assert.equal(host.querySelector("dialog"), null);
    assert.equal(document.activeElement, trigger);
    assert.equal(button("Code Generation", host).getAttribute("aria-current"), "true");
    await change(host.querySelector('input[type="search"]'), "missing-result");
    assert.ok(host.querySelector(".ip-empty"));
    await click(button("Reset filters", host));
    assert.equal(tab("All").getAttribute("aria-selected"), "true");
    assert.equal(host.querySelectorAll(".ip-card").length, 20);
  } finally {
    await act(async () => pageRoot.unmount());
    host.remove();
    if (previous === null) localStorage.removeItem(key); else localStorage.setItem(key, previous);
  }
});
