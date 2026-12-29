/**
 * @file Regression coverage: Mounted command-page interactions, clipboard feedback,
 * filtering, localization and native-dialog lifecycle including delayed close events.
 * Test names specify individual expected behaviors.
 *
 * 回归覆盖：挂载命令页的交互、复制反馈、筛选、本地化及包含延迟关闭事件的原生对话框生命周期。 各测试名称说明具体预期行为。
 */
import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFile } from "node:fs/promises";
import { createServer } from "vite";
import { createElement, act, StrictMode } from "react";
import { MemoryRouter } from "react-router-dom";
let server, dom, root, App, i18n;
/*
 * Set up the isolated DOM/module environment used by this file; browser APIs are test
 * doubles where provided.
 * 建立此文件使用的隔离 DOM 与模块环境；已提供的浏览器 API 替身仅用于测试。
 */
before(async () => {
  dom = new JSDOM(
    '<html><head></head><body><div id="root"></div></body></html>',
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
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  globalThis.matchMedia = () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  });
  window.scrollTo = () => {};
  /*
   * jsdom does not implement the browser's native dialog top layer.
   *
   * jsdom 未实现浏览器原生对话框顶层机制。
   */
  dom.window.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  dom.window.HTMLDialogElement.prototype.close = function () {
    const wasOpen = this.open;
    this.open = false;
    /*
     * Match native close(): the close event is queued, not dispatched inline.
     *
     * 模拟原生 close()：关闭事件进入队列，而非同步派发。
     */
    if (wasOpen)
      queueMicrotask(() => this.dispatchEvent(new dom.window.Event("close")));
  };
  server = await createServer({
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
  });
  App = (await server.ssrLoadModule("/src/App.tsx")).default;
  i18n = (await server.ssrLoadModule("/src/i18n/index.ts")).default;
  const { createRoot } = await import("react-dom/client");
  root = createRoot(document.getElementById("root"));
  // Resolve the route inside act so lazy loading is covered without racing assertions.
  // 在 act 内等待路由解析，避免懒加载与断言竞争。
  await act(async () =>
    root.render(
      createElement(
        StrictMode,
        null,
        createElement(
          MemoryRouter,
          { initialEntries: ["/tools/command-cheatsheet"] },
          createElement(App),
        ),
      ),
    ),
  );
  for (
    let attempt = 0;
    !document.querySelector("#command-search") && attempt < 100;
    attempt++
  ) {
    await act(async () => new Promise((resolve) => setTimeout(resolve, 20)));
  }
  assert.ok(
    document.querySelector("#command-search"),
    "lazy command route becomes ready",
  );
});
/*
 * Release mounted roots, Vite resources and DOM handles as implemented below so the test
 * process can exit.
 * 按下方实现释放挂载根节点、Vite 资源及 DOM 引用，使测试进程正常退出。
 */
after(async () => {
  await act(async () => root?.unmount());
  await server?.close();
  dom?.window.close();
});
const click = (element) => act(async () => element.click());
const rows = () => document.querySelectorAll(".command-row");
const chooseCategory = async (index) => {
  await click(
    document.querySelectorAll(".command-category-list button")[index],
  );
};
const search = async (value) =>
  act(async () => {
    const input = document.querySelector("#command-search");
    Object.getOwnPropertyDescriptor(
      dom.window.HTMLInputElement.prototype,
      "value",
    ).set.call(input, value);
    input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  });
test("registered route renders all commands, category navigation, metadata and local recent visit", () => {
  assert.equal(rows().length, 22);
  assert.match(document.title, /Command Cheat Sheet/);
  assert.ok(document.querySelector('.breadcrumbs a[href="/dev-test"]'));
  assert.deepEqual(JSON.parse(localStorage.getItem("web-box:recent-tools")), [
    "command-cheatsheet",
  ]);
  assert.ok(document.querySelector('.desktop-nav [aria-current="location"]'));
});
test("live filtering, clear, empty state and shortcut work together", async () => {
  await chooseCategory(0);
  assert.equal(rows().length, 22);
  await search("工作区状态");
  assert.equal(rows().length, 1);
  await search("no-result-123");
  assert.equal(rows().length, 0);
  assert.match(
    document.querySelector(".empty-state").textContent,
    /No matching/,
  );
  await click(document.querySelector(".command-search button"));
  assert.equal(rows().length, 22);
  document.querySelector("h1").focus();
  await act(async () =>
    document.dispatchEvent(
      new dom.window.KeyboardEvent("keydown", { key: "/", bubbles: true }),
    ),
  );
  assert.equal(document.activeElement.id, "command-search");
  const editable = document.createElement("textarea");
  document.body.append(editable);
  editable.focus();
  await act(async () =>
    editable.dispatchEvent(
      new dom.window.KeyboardEvent("keydown", { key: "/", bubbles: true }),
    ),
  );
  assert.equal(document.activeElement, editable);
  editable.remove();
  await chooseCategory(0);
});
test("copy success, denied and unavailable feedback; details and dangerous warnings", async () => {
  let copied;
  Object.defineProperty(navigator, "clipboard", {
    value: {
      writeText: async (value) => {
        copied = value;
      },
    },
    configurable: true,
  });
  await click(document.querySelector(".command-code button"));
  assert.equal(copied, "git init");
  assert.equal(
    document.querySelector(".command-code button").textContent.trim(),
    "",
  );
  assert.match(
    document.querySelector(".command-code button").getAttribute("aria-label"),
    /Copied/,
  );
  assert.ok(document.querySelector(".command-code button .lucide-check"));
  Object.defineProperty(navigator, "clipboard", {
    value: {
      writeText: async () => {
        throw Error("denied");
      },
    },
    configurable: true,
  });
  await click(document.querySelector(".command-code button"));
  assert.match(
    document.querySelector('[role="alert"]').textContent,
    /Copy failed/,
  );
  Object.defineProperty(navigator, "clipboard", {
    value: undefined,
    configurable: true,
  });
  await click(document.querySelector(".command-code button"));
  assert.ok(document.querySelector('[role="alert"]'));
  assert.equal(document.querySelector("details"), null);
  assert.equal(
    document.querySelectorAll(".command-details-trigger").length,
    22,
  );
  await click(document.querySelector(".command-details-trigger"));
  assert.equal(document.querySelector(".command-dialog").open, true);
  assert.equal(
    document.querySelector("#command-dialog-title").textContent,
    "Initialize repository",
  );
  assert.equal(document.querySelector("#command-parameters-title"), null);
  assert.equal(document.querySelector("#command-examples-title"), null);
  await click(document.querySelector(".command-dialog-close"));
  assert.equal(document.querySelector(".command-dialog"), null);
  assert.match(
    document.querySelector(".command-sheet").textContent,
    /Permanently discards/,
  );
});
test("favorite persists and global language switch updates UI without changing command syntax", async () => {
  await click(document.querySelector(".command-favorite"));
  assert.deepEqual(
    JSON.parse(localStorage.getItem("web-box:resource-library:v1"))
      .favorites.filter((f) => f.entityType === "tool")
      .map((f) => f.entityId),
    ["command-cheatsheet"],
  );
  assert.equal(
    document.querySelector(".command-favorite").getAttribute("aria-pressed"),
    "true",
  );
  await act(async () => i18n.changeLanguage("zh-CN"));
  assert.equal(document.querySelector("h1").textContent, "常用命令速查");
  assert.match(
    document.querySelector(".command-favorite").getAttribute("aria-label"),
    /取消收藏/,
  );
  assert.equal(
    document.querySelector(".command-code code").textContent,
    "git init",
  );
  assert.match(
    document.querySelector(".command-category-list").textContent,
    /Git 版本控制/,
  );
  assert.match(
    document.querySelector(".command-sheet").textContent,
    /永久丢弃/,
  );
  await click(document.querySelector(".command-favorite"));
  assert.deepEqual(
    JSON.parse(localStorage.getItem("web-box:resource-library:v1"))
      .favorites.filter((f) => f.entityType === "tool")
      .map((f) => f.entityId),
    [],
  );
});

test("existing theme control switches themes while command content stays mounted", async () => {
  // Theme changes must preserve the open native window and its scroll position.
  // 主题变化必须保留已打开的原生窗口及其滚动位置。
  await click(document.querySelector(".command-details-trigger"));
  const modal = document.querySelector("dialog.command-dialog");
  const body = modal.querySelector(".modal-window-body");
  body.scrollTop = 25;
  assert.equal(modal.querySelectorAll(".modal-dot").length, 3);
  assert.equal(
    modal.querySelector(".modal-window-controls").getAttribute("aria-hidden"),
    "true",
  );
  const beforeTheme = localStorage.getItem("web-box-theme");
  await click(document.querySelector(".theme-toggle:not(.language-toggle)"));
  assert.notEqual(localStorage.getItem("web-box-theme"), beforeTheme);
  assert.equal(document.querySelector("dialog.command-dialog"), modal);
  assert.equal(body.scrollTop, 25);
  assert.equal(modal.open, true);
  assert.equal(rows().length, 22);
  assert.equal(
    document.querySelector(".command-code code").textContent,
    "git init",
  );
  await click(document.querySelector(".theme-toggle:not(.language-toggle)"));
  await click(modal.querySelector(".command-dialog-close"));
});

test("persistent categories filter without a drawer or background scroll lock", async () => {
  await act(async () => i18n.changeLanguage("en"));
  assert.equal(document.querySelector("dialog"), null);
  assert.equal(document.querySelector(".command-category-trigger"), null);
  const sidebar = document.querySelector(".command-sidebar");
  assert.ok(sidebar);
  assert.equal(
    document.querySelector(".command-content").parentElement,
    sidebar.parentElement,
  );
  const buttons = sidebar.querySelectorAll("button");
  assert.equal(buttons.length, 13);
  assert.equal(document.querySelector('option[value="all"]'), null);
  assert.doesNotMatch(sidebar.textContent, /All commands/);
  assert.equal(buttons[0].getAttribute("aria-pressed"), "true");
  document.body.style.overflow = "scroll";
  await search("verify");
  await chooseCategory(8); /*
   * OpenSSL, generated from the catalog.
   *
   * 从目录生成的 OpenSSL 数量。
   */
  assert.equal(document.querySelector("#command-search").value, "verify");
  assert.equal(buttons[8].getAttribute("aria-pressed"), "true");
  assert.equal(buttons[0].getAttribute("aria-pressed"), "false");
  assert.equal(
    document.querySelector("#command-category-select").value,
    "openssl",
  );
  assert.equal(document.body.style.overflow, "scroll");
  assert.ok(rows().length > 0 && rows().length < 40);
  assert.ok(
    [...document.querySelectorAll(".command-code code")].every((code) =>
      code.textContent.startsWith("openssl "),
    ),
  );
  await chooseCategory(0);
  await search("");
  document.body.style.overflow = "";
});

test("PowerShell group renders 8 functional subcategories, filters chips, hides empty groups on search, and copies exact commands", async () => {
  await act(async () => i18n.changeLanguage("zh-CN"));
  await search("");
  await chooseCategory(10);
  const subChips = document.querySelectorAll(".command-subcategory-chip");
  assert.equal(subChips.length, 9);
  assert.equal(
    document.querySelectorAll(".command-group--subtitled").length,
    8,
  );
  assert.equal(rows().length, 61);
  // Click the 7th functional category (Archive & Checksum: index 7 after "All")
  await click(subChips[7]);
  assert.equal(
    document.querySelectorAll(".command-group--subtitled").length,
    1,
  );
  assert.equal(rows().length, 3);
  // Reset back to All and search by Chinese keyword
  await click(subChips[0]);
  await search("执行策略");
  assert.equal(
    document.querySelectorAll(".command-group--subtitled").length,
    1,
  );
  assert.equal(rows().length, 3);
  // Verify exact copy of first matching PowerShell command
  let copied;
  Object.defineProperty(navigator, "clipboard", {
    value: {
      writeText: async (value) => {
        copied = value;
      },
    },
    configurable: true,
  });
  await click(document.querySelector(".command-code .command-copy"));
  assert.equal(copied, "Get-ExecutionPolicy -List");
  // Reset back to default state for subsequent tests
  await search("");
  await chooseCategory(0);
  await act(async () => i18n.changeLanguage("en"));
});

test("HTTP Status Codes and MIME Types groups render subcategories, filter locally, and copy exact values", async () => {
  await act(async () => i18n.changeLanguage("zh-CN"));
  await search("");
  // HTTP Status Codes is index 11
  await chooseCategory(11);
  const httpChips = document.querySelectorAll(".command-subcategory-chip");
  assert.equal(httpChips.length, 6);
  assert.equal(
    document.querySelectorAll(".command-group--subtitled").length,
    5,
  );
  await search("404");
  assert.equal(rows().length, 1);
  assert.equal(
    document.querySelector(".command-code code").textContent,
    "404 Not Found",
  );
  let copied;
  Object.defineProperty(navigator, "clipboard", {
    value: {
      writeText: async (value) => {
        copied = value;
      },
    },
    configurable: true,
  });
  await click(document.querySelector(".command-code .command-copy"));
  assert.equal(copied, "404 Not Found");

  // MIME Types is index 12
  await search("");
  await chooseCategory(12);
  const mimeChips = document.querySelectorAll(".command-subcategory-chip");
  assert.equal(mimeChips.length, 7);
  assert.equal(
    document.querySelectorAll(".command-group--subtitled").length,
    6,
  );
  await search(".wasm");
  assert.equal(rows().length, 1);
  assert.equal(
    document.querySelector(".command-code code").textContent,
    "application/wasm",
  );
  await click(document.querySelector(".command-code .command-copy"));
  assert.equal(copied, "application/wasm");

  // Reset back to default state for subsequent tests
  await search("");
  await chooseCategory(0);
  await act(async () => i18n.changeLanguage("en"));
});

test("mobile selection shares category state, search and translated names with the sidebar", async () => {
  await act(async () => i18n.changeLanguage("zh-CN"));
  const select = document.querySelector("#command-category-select");
  assert.equal(
    document.querySelector("label[for=command-category-select]").textContent,
    "分类",
  );
  assert.equal(
    document.querySelector(".command-sidebar h2").textContent,
    "分类",
  );
  const buttons = document.querySelectorAll(".command-category-list button");
  assert.equal(select.options.length, buttons.length);
  for (const [index, option] of [...select.options].entries()) {
    assert.ok(
      buttons[index].textContent.includes(
        option.textContent.replace(/ \(\d+\)$/, ""),
      ),
    );
  }
  await search("p12");
  select.focus();
  await act(async () =>
    select.dispatchEvent(
      new dom.window.KeyboardEvent("keydown", { key: "/", bubbles: true }),
    ),
  );
  assert.equal(document.activeElement, select);
  await act(async () => {
    select.value = "keytool";
    select.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
  });
  assert.equal(document.querySelector("#command-search").value, "p12");
  assert.equal(buttons[9].getAttribute("aria-pressed"), "true");
  assert.ok(rows().length > 0);
  assert.ok(
    [...document.querySelectorAll(".command-code code")].every((code) =>
      code.textContent.startsWith("keytool "),
    ),
  );
  assert.match(
    document.querySelector(".command-code button").getAttribute("aria-label"),
    /复制命令/,
  );
  assert.ok(
    [...document.querySelectorAll(".command-code button")].every(
      (button) => button.textContent.trim() === "",
    ),
  );
  await act(async () => i18n.changeLanguage("en"));
  assert.equal(select.value, "keytool");
  assert.equal(
    document.querySelector(".command-sidebar h2").textContent,
    "Categories",
  );
  assert.match(select.options[0].textContent, /Git/);
  await chooseCategory(0);
  assert.equal(select.value, "git");
  await search("");
  assert.equal(rows().length, 22);
});

test("details dialog preserves filtering, restores focus and scroll, and copies command/examples independently", async () => {
  await chooseCategory(0);
  await search("git switch -c");
  const trigger = document.querySelector(".command-details-trigger");
  document.body.style.overflow = "scroll";
  const scrollPosition = window.scrollY;
  let copied = [];
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: async (value) => copied.push(value) },
    configurable: true,
  });
  trigger.focus();
  await click(trigger);
  const dialog = document.querySelector(".command-dialog");
  assert.equal(document.querySelectorAll("dialog").length, 1);
  assert.equal(dialog.getAttribute("aria-modal"), "true");
  const terminal = dialog.querySelector(".command-code");
  assert.ok(dialog.querySelectorAll(".command-code").length >= 1);
  assert.equal(
    terminal.querySelector("code").textContent,
    "git switch -c <branch-name>",
  );
  assert.equal(dialog.querySelector(".command-example .terminal-prompt"), null);
  assert.equal(document.activeElement.id, "command-dialog-title");
  assert.equal(document.body.style.overflow, "hidden");
  assert.match(
    document.querySelector("#command-parameters-title").textContent,
    /Parameters/,
  );
  assert.match(dialog.textContent, /<branch-name>/);
  assert.match(
    document.querySelector("#command-examples-title").textContent,
    /Examples/,
  );
  assert.match(dialog.textContent, /feature\/login/);
  assert.deepEqual(copied, []); /*
   * Details does not copy.
   *
   * 打开详情不会复制命令。
   */
  await click(dialog.querySelector(".command-copy"));
  await click(dialog.querySelector(".command-example .command-copy"));
  assert.deepEqual(copied, [
    "git switch -c <branch-name>",
    "git switch -c feature/login",
  ]);
  assert.ok(copied.every((value) => !value.startsWith("$")));
  Object.defineProperty(navigator, "clipboard", {
    value: {
      writeText: async () => {
        throw Error("denied");
      },
    },
    configurable: true,
  });
  await click(terminal.querySelector(".command-copy"));
  assert.match(
    terminal.querySelector('[role="alert"]').textContent,
    /Copy failed/,
  );
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: async (value) => copied.push(value) },
    configurable: true,
  });
  await click(terminal.querySelector(".command-copy"));
  await act(async () =>
    dialog.dispatchEvent(
      new dom.window.KeyboardEvent("keydown", { key: "/", bubbles: true }),
    ),
  );
  assert.notEqual(document.activeElement.id, "command-search");
  await act(async () => i18n.changeLanguage("zh-CN"));
  assert.match(
    document.querySelector("#command-parameters-title").textContent,
    /参数说明/,
  );
  assert.equal(
    document.querySelector(".command-dialog-close").getAttribute("aria-label"),
    "关闭",
  );
  assert.match(
    dialog.querySelector(".command-copy").getAttribute("aria-label"),
    /已复制/,
  );
  await act(async () =>
    dialog.dispatchEvent(new dom.window.Event("cancel", { cancelable: true })),
  );
  assert.equal(document.querySelector(".command-dialog"), null);
  assert.equal(document.body.style.overflow, "scroll");
  assert.equal(document.activeElement, trigger);
  assert.equal(window.scrollY, scrollPosition);
  assert.equal(
    document.querySelector("#command-search").value,
    "git switch -c",
  );
  assert.equal(document.querySelector("#command-category-select").value, "git");
  await click(trigger);
  const reopened = document.querySelector(".command-dialog");
  await act(async () =>
    reopened.dispatchEvent(
      new dom.window.MouseEvent("click", {
        bubbles: true,
        clientX: -1,
        clientY: -1,
      }),
    ),
  );
  assert.equal(document.querySelector(".command-dialog"), null);
  assert.equal(document.activeElement, trigger);
  await search("git reset --hard");
  await click(document.querySelector(".command-details-trigger"));
  assert.match(
    document.querySelector(".command-dialog .command-warning").textContent,
    /永久丢弃/,
  );
  await click(document.querySelector(".command-dialog-close"));
  await act(async () => i18n.changeLanguage("en"));
  await search("");
  await chooseCategory(0);
  document.body.style.overflow = "";
});

test("StrictMode and delayed native close events do not dismiss an open details modal", async () => {
  const trigger = document.querySelector(".command-details-trigger");
  await click(trigger);
  const dialog = document.querySelector(".command-dialog");
  assert.ok(dialog?.open);
  assert.equal(document.activeElement.id, "command-dialog-title");
  await act(async () => dialog.dispatchEvent(new dom.window.Event("close")));
  assert.equal(document.querySelector(".command-dialog"), dialog);
  assert.equal(document.body.style.overflow, "hidden");
  /*
   * A genuine native close must still synchronize the page selection state.
   *
   * 真正的原生关闭事件仍需同步页面选择状态。
   */
  await act(async () => dialog.close());
  assert.equal(document.querySelector(".command-dialog"), null);
  assert.equal(document.activeElement, trigger);
  assert.notEqual(document.body.style.overflow, "hidden");
  await click(trigger);
  assert.ok(document.querySelector(".command-dialog")?.open);
  await click(document.querySelector(".command-dialog-close"));
  assert.equal(document.querySelector(".command-dialog"), null);
});

test("shared command component preserves multiline commands and copies without shell decoration", async () => {
  const CommandCode = (
    await server.ssrLoadModule("/src/components/ui/CommandCode/CommandCode.tsx")
  ).default;
  const { createRoot } = await import("react-dom/client");
  const host = document.createElement("div");
  document.body.append(host);
  const isolatedRoot = createRoot(host);
  const command =
    'Get-ChildItem -Path "$env:USERPROFILE"\n  # preserve indentation\n' +
    "x".repeat(500);
  let copied;
  Object.defineProperty(navigator, "clipboard", {
    value: {
      writeText: async (value) => {
        copied = value;
      },
    },
    configurable: true,
  });
  try {
    await act(async () =>
      isolatedRoot.render(
        createElement(CommandCode, {
          code: command,
          language: "powershell",
          highlight: true,
        }),
      ),
    );
    assert.equal(host.querySelector("pre code").textContent, command);
    assert.equal(
      host.querySelector(
        ".command-terminal-header, .terminal-dot, .terminal-prompt",
      ),
      null,
    );
    assert.ok(host.querySelector(".command-code > .command-copy"));
    await click(host.querySelector(".command-copy"));
    assert.equal(copied, command);
    assert.ok(host.querySelector(".lucide-check"));
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async () => {
          throw Error("denied");
        },
      },
      configurable: true,
    });
    await click(host.querySelector(".command-copy"));
    assert.equal(host.querySelector(".lucide-check"), null);
    assert.ok(host.querySelector('[role="alert"]'));
  } finally {
    await act(async () => isolatedRoot.unmount());
    host.remove();
  }
});

test("public command API supports density, wrapping, plain text, callbacks and optional copy", async () => {
  const { CommandCode } = await server.ssrLoadModule(
    "/src/components/ui/CommandCode/index.ts",
  );
  const { createRoot } = await import("react-dom/client");
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const code = "<script> & $HOME\r\n\tgit status  ";
  const writes = [];
  const callbacks = [];
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: async (text) => writes.push(text) },
    configurable: true,
  });
  try {
    await act(async () =>
      root.render(
        createElement(CommandCode, {
          code,
          highlight: false,
          copyable: false,
          wrap: true,
          size: "lg",
          className: "custom-command",
        }),
      ),
    );
    assert.equal(host.querySelector("code").textContent, code);
    assert.equal(host.querySelector("script, button, .command-token"), null);
    assert.ok(
      host.querySelector(".command-code--lg.command-code--wrap.custom-command"),
    );
    await act(async () =>
      root.render(
        createElement(CommandCode, {
          code,
          language: "unsupported",
          onCopy: (text) => callbacks.push(text),
        }),
      ),
    );
    assert.equal(host.querySelector("code").textContent, code);
    assert.ok(host.querySelector(".command-code--md.command-code--copyable"));
    await click(host.querySelector("button"));
    assert.deepEqual(writes, [code]);
    assert.deepEqual(callbacks, [code]);
    Object.defineProperty(navigator, "clipboard", {
      value: undefined,
      configurable: true,
    });
    await click(host.querySelector("button"));
    assert.ok(host.querySelector('[role="alert"]'));
    assert.deepEqual(callbacks, [code]);
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

test("all command categories keep details in an independent header and override page button defaults", async () => {
  const styles = document.createElement("style");
  styles.textContent = await readFile(
    new URL("../src/features/command-cheatsheet/commands.css", import.meta.url),
    "utf8",
  );
  document.head.append(styles);
  try {
    await search("");
    const categories = document.querySelectorAll(
      ".command-category-list button",
    ).length;
    for (let index = 0; index < categories; index++) {
      await chooseCategory(index);
      assert.ok(rows().length > 0);
      for (const row of rows()) {
        const header = row.querySelector(":scope > .command-heading");
        const body = row.querySelector(":scope > .command-row-body");
        const details = header.querySelector(".command-details-trigger");
        assert.equal(header.nextElementSibling, body);
        assert.equal(details.parentElement, header);
        assert.ok(body.querySelector(":scope > .command-code"));
        assert.equal(body.querySelector(".command-details-trigger"), null);
        assert.equal(header.querySelector(".command-copy"), null);
        assert.equal(details.getAttribute("aria-haspopup"), "dialog");
        const buttonStyle = window.getComputedStyle(details);
        assert.equal(buttonStyle.width, "32px");
        assert.equal(buttonStyle.minHeight, "32px");
        assert.equal(buttonStyle.padding, "0px");
        assert.equal(buttonStyle.flexShrink, "0");
        const titleStyle = window.getComputedStyle(header.querySelector("h3"));
        assert.equal(titleStyle.minWidth, "0px");
        assert.equal(titleStyle.flexGrow, "1");
        assert.equal(window.getComputedStyle(body).minWidth, "0px");
      }
    }
  } finally {
    styles.remove();
    await chooseCategory(0);
  }
});

test("shared command layout resets content and isolates copy geometry from page defaults and feedback", async () => {
  const { CommandCode } = await server.ssrLoadModule(
    "/src/components/ui/CommandCode/index.ts",
  );
  const { createRoot } = await import("react-dom/client");
  const styles = document.createElement("style");
  styles.textContent =
    (await readFile(
      new URL(
        "../src/components/ui/CommandCode/CommandCode.css",
        import.meta.url,
      ),
      "utf8",
    )) +
    (await readFile(
      new URL(
        "../src/features/command-cheatsheet/commands.css",
        import.meta.url,
      ),
      "utf8",
    ));
  document.head.append(styles);
  const host = document.createElement("div");
  host.className = "command-sheet";
  document.body.append(host);
  const isolated = createRoot(host);
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: async () => {} },
  });
  try {
    await act(async () =>
      isolated.render(
        createElement(CommandCode, {
          code: "git status",
          size: "sm",
          highlight: false,
        }),
      ),
    );
    const container = host.querySelector(".command-code");
    const content = container.querySelector(".command-code__content");
    const pre = content.querySelector("pre");
    const button = container.querySelector("button");
    const geometry = () => {
      const style = window.getComputedStyle(button);
      return [
        style.position,
        style.width,
        style.height,
        style.minHeight,
        style.padding,
      ];
    };
    const original = geometry();
    assert.equal(original[1], "32px");
    assert.equal(original[3], "32px");
    assert.notEqual(original[0], "absolute");
    assert.equal(
      window.getComputedStyle(container).paddingTop,
      window.getComputedStyle(container).paddingBottom,
    );
    assert.equal(window.getComputedStyle(container).display, "grid");
    assert.equal(window.getComputedStyle(content).overflowX, "auto");
    assert.equal(window.getComputedStyle(pre).margin, "0px");
    assert.equal(window.getComputedStyle(pre).padding, "0px");
    await click(button);
    assert.ok(button.querySelector(".lucide-check"));
    assert.deepEqual(geometry(), original);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: undefined,
    });
    await click(button);
    const alert = container.querySelector('[role="alert"]');
    assert.equal(button.getAttribute("aria-describedby"), alert.id);
    assert.equal(window.getComputedStyle(alert).position, "absolute");
    assert.deepEqual(geometry(), original);
  } finally {
    await act(async () => isolated.unmount());
    styles.remove();
    host.remove();
  }
});
