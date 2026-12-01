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
          { initialEntries: ["/image-prompts"] },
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
    (b) => b.textContent.trim() === text,
  );
const cards = () => document.querySelectorAll(".ip-card");

test("canonical route has correct title, parent navigation, pagination and no Resource seed side effects", () => {
  assert.match(document.title, /Image Prompts/);
  assert.match(
    document.querySelector(".breadcrumbs").textContent,
    /Image & Design.*Image Prompts/,
  );
  assert.equal(
    document.querySelector(".desktop-nav [aria-current=location]").textContent,
    "Image",
  );
  assert.equal(cards().length, 24);
  assert.match(
    document.querySelector(".ip-page [role=status]").textContent,
    /41 prompts/,
  );
  assert.equal(localStorage.getItem("web-box:resource-library:v1"), null);
  assert.equal(document.querySelector(".ip-page aside"), null);
  assert.equal(document.querySelectorAll(".ip-card-cover").length, 24);
  assert.ok(!document.querySelector(".ip-card .ip-media"));
});
test("global search, navigation, filters and progressive rendering combine", async () => {
  await click(button("Load more"));
  assert.equal(cards().length, 41);
  await click(button("Understanding"));
  assert.equal(cards().length, 6);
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
  await click(button("All"));
  const select = [...document.querySelectorAll(".ip-filter-panel label")]
    .find((l) => l.textContent.startsWith("Output Type"))
    .querySelector("select");
  await change(select, "text");
  assert.equal(cards().length, 4);
  await click(button("Reset filters"));
  assert.equal(cards().length, 24);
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
  await click(button("View Details", document.querySelector(".ip-card")));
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
  await click(button("+ Add Prompt"));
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
  await click(button("Edit", document.querySelector(".ip-card")));
  dialog = document.querySelector("dialog");
  await change(dialog.querySelector("input"), "Local revised idea");
  await click(button("Save", dialog));
  await change(
    document.querySelector(".ip-toolbar input[type=search]"),
    "Local revised idea",
  );
  assert.equal(cards().length, 1);
  await click(button("Duplicate", document.querySelector(".ip-card")));
  assert.equal(cards().length, 2);
  await click(button("Delete", document.querySelector(".ip-card")));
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
  assert.equal(document.querySelector(".ip-title").textContent, "图像提示词");
  assert.match(document.title, /图像提示词/);
  assert.match(
    document.querySelector(".ip-preview").textContent,
    /明确约束与可复用指令/,
  );
  await click(document.querySelector(".ip-card-main"));
  assert.match(document.querySelector("dialog pre").textContent, /Create|Use/);
  await click(document.querySelector("dialog .modal-window-header button"));
  assert.ok(button("理解") || button("图像理解"));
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
    "/src/features/image-prompts/storage.ts",
  );
  const domain = await server.ssrLoadModule(
    "/src/features/image-prompts/domain.ts",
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
  const parsed = domain.parseLibrary(JSON.parse(backup));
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
    "/src/features/image-prompts/components/PromptCardCover.tsx",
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
test("gallery card prefers description, limits tags, escapes text and keeps each action independent", async () => {
  const { PromptCard } = await server.ssrLoadModule(
    "/src/features/image-prompts/components/PromptCard.tsx",
  );
  const { newPrompt } = await server.ssrLoadModule(
    "/src/features/image-prompts/newPrompt.ts",
  );
  const { createRoot } = await import("react-dom/client");
  const host = document.createElement("div");
  document.body.append(host);
  const cardRoot = createRoot(host);
  const actions = { open: 0, copy: 0, edit: 0, duplicate: 0, remove: 0 };
  const props = {
    prompt: {
      ...newPrompt(),
      title: "A very long title ".repeat(20),
      description: "<strong>Readable purpose</strong>",
      prompt: "FULL ORIGINAL\n" + "prompt ".repeat(200),
      tags: ["one", "two", "three", "four", "five"],
    },
    ...Object.fromEntries(
      Object.keys(actions).map((key) => [key, () => actions[key]++]),
    ),
  };
  try {
    await act(async () => cardRoot.render(createElement(PromptCard, props)));
    assert.equal(
      host.querySelector(".ip-preview").textContent,
      props.prompt.description,
    );
    assert.equal(host.querySelector("strong"), null);
    assert.deepEqual(
      [...host.querySelectorAll(".ip-tags span")].map((x) => x.textContent),
      ["one", "two", "three", "+2"],
    );
    assert.equal(
      host.querySelector("button button,button summary,button a"),
      null,
    );
    await click(button("Copy Prompt", host));
    assert.equal(actions.copy, 1);
    assert.equal(actions.open, 0);
    await click(button("View Details", host));
    assert.equal(actions.open, 1);
    await click(host.querySelector(".ip-card-main"));
    assert.equal(actions.open, 2);
    for (const key of ["edit", "duplicate", "remove"])
      await click(
        button(
          { edit: "Edit", duplicate: "Duplicate", remove: "Delete" }[key],
          host,
        ),
      );
    assert.deepEqual(actions, {
      open: 2,
      copy: 1,
      edit: 1,
      duplicate: 1,
      remove: 1,
    });
    await act(async () =>
      cardRoot.render(
        createElement(PromptCard, {
          ...props,
          prompt: { ...props.prompt, description: "  " },
        }),
      ),
    );
    assert.equal(
      host.querySelector(".ip-preview").textContent,
      props.prompt.prompt,
    );
  } finally {
    await act(async () => cardRoot.unmount());
    host.remove();
  }
});
test("all existing tasks have stable cover themes without changing business taxonomy", async () => {
  const { getCoverTheme } = await server.ssrLoadModule(
    "/src/features/image-prompts/data/coverThemes.ts",
  );
  const { categories } = await server.ssrLoadModule(
    "/src/features/image-prompts/data/categories.ts",
  );
  assert.equal(
    new Set(categories.map((c) => getCoverTheme(c.id, c.children[0].id).scene))
      .size,
    8,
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
