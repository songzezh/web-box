/**
 * @file UI & task-controller integration tests for T-02 JSON Formatter/Validator/Minifier.
 * Verifies monotonic taskId race-condition discarding, manual-only execution, immediate
 * result invalidation on input/indent edits, Clear resetting indent to 2 spaces,
 * independent read-only output, BOM & duplicate-key UI rendering, and zero persistence/network.
 *
 * T-02 JSON 工具 UI 交互与防竞态集成测试。
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import { createElement, act } from "react";
import { MemoryRouter } from "react-router-dom";
import { JsonTaskController } from "../src/features/json-formatter/taskController.ts";

let server;
let dom;
let root;
let JsonFormatterPage;
let i18n;

before(async () => {
  dom = new JSDOM(
    '<html><head></head><body><div id="root"></div></body></html>',
    { url: "https://example.com/web-box/#/tools/json-formatter" },
  );
  for (const name of [
    "window",
    "document",
    "Node",
    "HTMLElement",
    "HTMLTextAreaElement",
    "Event",
    "InputEvent",
    "localStorage",
    "sessionStorage",
  ]) {
    globalThis[name] = dom.window[name];
  }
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

  server = await createServer({
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
  });
  i18n = (await server.ssrLoadModule("/src/i18n/index.ts")).default;
  await i18n.changeLanguage("en");
  JsonFormatterPage = (
    await server.ssrLoadModule(
      "/src/features/json-formatter/JsonFormatterPage.tsx",
    )
  ).default;
  const { createRoot } = await import("react-dom/client");
  root = createRoot(document.getElementById("root"));
});

after(async () => {
  if (root) await act(async () => root.unmount());
  await server?.close();
  dom?.window.close();
});

function setTextareaValue(textarea, value) {
  const nativeSetter = Object.getOwnPropertyDescriptor(
    dom.window.HTMLTextAreaElement.prototype,
    "value",
  ).set;
  nativeSetter.call(textarea, value);
  textarea.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
}

async function flushTimers() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}

test("JsonTaskController discards stale tasks when invalidated or superseded", () => {
  const queue = [];
  const controller = new JsonTaskController((fn) => {
    const entry = { fn, cancelled: false };
    queue.push(entry);
    return () => {
      entry.cancelled = true;
    };
  });

  const completed = [];
  controller.submit('{ "a": 1 }', { operation: "format", indent: 2 }, {
    onComplete: (id, res) => completed.push({ id, op: res.operation, out: res.ok ? res.output : null }),
  });
  // Rapidly supersede with minify before first task runs
  controller.submit('{ "a": 1 }', { operation: "minify" }, {
    onComplete: (id, res) => completed.push({ id, op: res.operation, out: res.ok ? res.output : null }),
  });

  // Run all queued callbacks (even if an external scheduler didn't honor cancel)
  for (const item of queue) {
    item.fn();
  }

  assert.equal(completed.length, 1);
  assert.equal(completed[0].op, "minify");
  assert.equal(completed[0].out, '{"a":1}');

  // Submit another task then invalidate (simulating user edit mid-flight)
  controller.submit('{"b":2}', { operation: "format", indent: 4 }, {
    onComplete: (id, res) => completed.push({ id, op: res.operation, out: res.ok ? res.output : null }),
  });
  controller.invalidate();
  queue[queue.length - 1].fn();
  assert.equal(completed.length, 1);
});

test("UI starts empty, never overwrites input, invalidates on edit/indent change, resets indent on clear, and writes zero storage/network", async () => {
  let fetchCalls = 0;
  const origFetch = globalThis.fetch;
  globalThis.fetch = () => {
    fetchCalls += 1;
    throw new Error("Network call forbidden in T-02 JSON tool");
  };

  const origLocalSet = dom.window.localStorage.setItem.bind(dom.window.localStorage);
  const origSessionSet = dom.window.sessionStorage.setItem.bind(dom.window.sessionStorage);
  const storageWrites = [];
  dom.window.localStorage.setItem = (k, v) => {
    storageWrites.push(`local:${k}`);
    return origLocalSet(k, v);
  };
  dom.window.sessionStorage.setItem = (k, v) => {
    storageWrites.push(`session:${k}`);
    return origSessionSet(k, v);
  };

  try {
    await act(async () => {
      root.render(
        createElement(MemoryRouter, null, createElement(JsonFormatterPage)),
      );
    });

    const inputEl = document.querySelector('[data-testid="jf-input"]');
    const outputEl = document.querySelector('[data-testid="jf-output"]');
    const btnFormat = document.querySelector('[data-testid="jf-btn-format"]');
    const btnMinify = document.querySelector('[data-testid="jf-btn-minify"]');
    const btnClear = document.querySelector('[data-testid="jf-btn-clear"]');
    const btnSample = document.querySelector('[data-testid="jf-btn-sample"]');
    const btnCopy = document.querySelector('[data-testid="jf-btn-copy"]');
    const indent2 = document.querySelector('[data-testid="jf-indent-2"]');
    const indent4 = document.querySelector('[data-testid="jf-indent-4"]');

    // Starts empty with default 2-space indent and disabled copy button
    assert.equal(inputEl.value, "");
    assert.equal(outputEl.value, "");
    assert.equal(outputEl.readOnly, true);
    assert.equal(btnCopy.disabled, true);
    assert.equal(indent2.getAttribute("aria-checked"), "true");
    assert.equal(indent4.getAttribute("aria-checked"), "false");

    // Load sample populates input without auto-running
    await act(async () => btnSample.click());
    assert.ok(inputEl.value.includes("900719925474099312345"));
    assert.equal(outputEl.value, "");
    assert.equal(btnCopy.disabled, true);

    // Format preserves original input untouched and populates read-only output
    const sampleBefore = inputEl.value;
    await act(async () => btnFormat.click());
    await flushTimers();
    assert.equal(inputEl.value, sampleBefore);
    assert.ok(outputEl.value.includes('  "bigIntId": 900719925474099312345,'));
    assert.equal(btnCopy.disabled, false);

    // Switching indent to 4 spaces immediately clears old output
    await act(async () => indent4.click());
    assert.equal(indent4.getAttribute("aria-checked"), "true");
    assert.equal(outputEl.value, "");
    assert.equal(btnCopy.disabled, true);

    // Format with 4 spaces
    await act(async () => btnFormat.click());
    await flushTimers();
    assert.ok(outputEl.value.includes('    "bigIntId": 900719925474099312345,'));

    // Duplicate key + BOM test
    await act(async () => setTextareaValue(inputEl, '\uFEFF{"a": 1, "\\u0061": 2}'));
    assert.equal(outputEl.value, ""); // Editing input immediately cleared old output
    await act(async () => btnMinify.click());
    await flushTimers();
    assert.equal(outputEl.value, '{"a":1,"\\u0061":2}');
    assert.ok(document.querySelector('[data-testid="jf-bom-notice"]'));
    assert.ok(document.querySelector('[data-testid="jf-duplicate-warnings"]'));

    // Syntax error leaves output empty and disables Copy Result
    await act(async () => setTextareaValue(inputEl, "{"));
    await act(async () => btnFormat.click());
    await flushTimers();
    assert.equal(outputEl.value, "");
    assert.equal(btnCopy.disabled, true);
    assert.equal(
      document.querySelector('[data-testid="jf-error-position"]')?.textContent,
      "Line 1, Col 2",
    );

    // Clear empties input/output/errors and resets indent back to 2 spaces
    await act(async () => btnClear.click());
    assert.equal(inputEl.value, "");
    assert.equal(outputEl.value, "");
    assert.equal(document.querySelector('[data-testid="jf-error"]'), null);
    assert.equal(indent2.getAttribute("aria-checked"), "true");
    assert.equal(indent4.getAttribute("aria-checked"), "false");

    assert.equal(fetchCalls, 0);
    assert.deepEqual(storageWrites, []);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("supports click-to-jump from error/warning positions and tracks live cursor Ln/Col", async () => {
  await act(async () => {
    root.render(
      createElement(MemoryRouter, null, createElement(JsonFormatterPage)),
    );
  });

  const inputEl = document.querySelector('[data-testid="jf-input"]');
  const btnValidate = document.querySelector('[data-testid="jf-btn-validate"]');
  const cursorBadge = () =>
    document.querySelector('[data-testid="jf-cursor-position"]')?.textContent;

  // Starts at Ln 1, Col 1
  assert.equal(cursorBadge(), "Ln 1, Col 1");

  // 1. Duplicate key + unpaired surrogate escape jump
  const warnJson = '{\n  "a": "\\uD800",\n  "\\u0061": 2\n}';
  await act(async () => setTextareaValue(inputEl, warnJson));
  await act(async () => btnValidate.click());
  await flushTimers();

  const dupFirstBtn = document.querySelector('[data-testid="jf-dup-first-pos"]');
  const dupCurBtn = document.querySelector('[data-testid="jf-dup-current-pos"]');
  const surBtn = document.querySelector('[data-testid="jf-surrogate-pos"]');
  assert.ok(dupFirstBtn);
  assert.ok(dupCurBtn);
  assert.ok(surBtn);

  // Jump to duplicate key second occurrence: line 3, col 3 -> '"' of "\u0061"
  await act(async () => dupCurBtn.click());
  assert.equal(document.activeElement, inputEl);
  assert.equal(inputEl.selectionStart, warnJson.indexOf('"\\u0061"'));
  assert.equal(inputEl.selectionEnd, inputEl.selectionStart + 1);
  assert.equal(cursorBadge(), "Ln 3, Col 3");

  // Jump to first occurrence: line 2, col 3 -> '"' of "a"
  await act(async () => dupFirstBtn.click());
  assert.equal(inputEl.selectionStart, warnJson.indexOf('"a"'));
  assert.equal(cursorBadge(), "Ln 2, Col 3");

  // Jump to unpaired surrogate escape: line 2, col 9 -> '\' of \uD800
  await act(async () => surBtn.click());
  assert.equal(inputEl.selectionStart, warnJson.indexOf("\\uD800"));
  assert.equal(cursorBadge(), "Ln 2, Col 9");

  // 2. Syntax error after emoji (surrogate pair): '"' (0), '😀' (1..2), '"' (3), 'x' (4)
  const emojiErr = '"😀"x';
  await act(async () => setTextareaValue(inputEl, emojiErr));
  await act(async () => btnValidate.click());
  await flushTimers();

  const errPosBtn = document.querySelector('[data-testid="jf-error-position"]');
  assert.ok(errPosBtn);
  await act(async () => errPosBtn.click());
  assert.equal(document.activeElement, inputEl);
  assert.equal(inputEl.selectionStart, 4);
  assert.equal(inputEl.selectionEnd, 5);
  assert.equal(cursorBadge(), "Ln 1, Col 4");

  // 3. Clicking or keyup inside textarea updates live cursor Ln/Col (offset 3 = after emoji -> Col 3)
  await act(async () => {
    inputEl.setSelectionRange(3, 3);
    inputEl.dispatchEvent(new dom.window.Event("click", { bubbles: true }));
  });
  assert.equal(cursorBadge(), "Ln 1, Col 3");

  await act(async () => {
    inputEl.setSelectionRange(1, 1);
    inputEl.dispatchEvent(new dom.window.Event("keyup", { bubbles: true }));
  });
  assert.equal(cursorBadge(), "Ln 1, Col 2");

  // 4. EOF error on whitespace-only input places 0-width caret at EOF
  await act(async () => setTextareaValue(inputEl, "  "));
  await act(async () => btnValidate.click());
  await flushTimers();
  const eofErrBtn = document.querySelector('[data-testid="jf-error-position"]');
  await act(async () => eofErrBtn.click());
  assert.equal(inputEl.selectionStart, 2);
  assert.equal(inputEl.selectionEnd, 2);
  assert.equal(cursorBadge(), "Ln 1, Col 3");
});

test("places compact feedback bar above workspace with zero idle DOM, supports BOM+error, and collapses >5 warnings with jump badge", async () => {
  await act(async () => {
    root.render(
      createElement(MemoryRouter, null, createElement(JsonFormatterPage)),
    );
  });

  const btnClear = document.querySelector('[data-testid="jf-btn-clear"]');
  await act(async () => btnClear.click());

  const inputEl = document.querySelector('[data-testid="jf-input"]');
  const btnValidate = document.querySelector('[data-testid="jf-btn-validate"]');
  const toolbarEl = document.querySelector(".jf-toolbar");
  const workspaceEl = document.querySelector(".jf-workspace");

  // 1. Idle state renders zero feedback bar and zero warnings panel
  assert.equal(document.querySelector(".jf-feedback-bar"), null);
  assert.equal(document.querySelector('[data-testid="jf-warnings"]'), null);

  // 2. BOM-only input shows error bar ABOVE workspace with both error position and inline BOM notice
  await act(async () => setTextareaValue(inputEl, "\uFEFF"));
  await act(async () => btnValidate.click());
  await flushTimers();

  const feedbackBar = document.querySelector(".jf-feedback-bar");
  assert.ok(feedbackBar);
  assert.equal(feedbackBar.getAttribute("role"), "alert");
  // Verify DOM order: toolbar -> feedbackBar -> workspace
  assert.ok(
    toolbarEl.compareDocumentPosition(feedbackBar) &
      dom.window.Node.DOCUMENT_POSITION_FOLLOWING,
  );
  assert.ok(
    feedbackBar.compareDocumentPosition(workspaceEl) &
      dom.window.Node.DOCUMENT_POSITION_FOLLOWING,
  );
  assert.ok(document.querySelector('[data-testid="jf-bom-notice"]'));
  assert.equal(
    document.querySelector('[data-testid="jf-error-position"]')?.textContent,
    "Line 1, Col 2",
  );

  // Editing input immediately removes the top feedback bar (zero idle gap)
  await act(async () => setTextareaValue(inputEl, '{"a":1,"a":2}'));
  assert.equal(document.querySelector(".jf-feedback-bar"), null);

  // 3. <= 5 warnings (1 duplicate key) auto-expands the bottom drawer
  await act(async () => btnValidate.click());
  await flushTimers();
  const smallToggle = document.querySelector('[data-testid="jf-warnings-toggle"]');
  assert.equal(smallToggle?.getAttribute("aria-expanded"), "true");
  assert.ok(document.querySelector('[data-testid="jf-warnings-body"]'));

  // 4. > 5 warnings (7 duplicate keys) defaults to collapsed; clicking top warning badge expands & scrolls
  const manyDups = '{"k":1,"k":2,"k":3,"k":4,"k":5,"k":6,"k":7,"k":8}';
  await act(async () => setTextareaValue(inputEl, manyDups));
  await act(async () => btnValidate.click());
  await flushTimers();

  const largeToggle = document.querySelector('[data-testid="jf-warnings-toggle"]');
  assert.equal(largeToggle?.getAttribute("aria-expanded"), "false");
  assert.equal(document.querySelector('[data-testid="jf-warnings-body"]'), null);

  const warningsSection = document.querySelector('[data-testid="jf-warnings"]');
  let scrolledArgs = null;
  warningsSection.scrollIntoView = (opts) => {
    scrolledArgs = opts;
  };
  const origRaf = dom.window.requestAnimationFrame;
  dom.window.requestAnimationFrame = (cb) => {
    cb(0);
    return 0;
  };
  try {
    const jumpBadge = document.querySelector(
      '[data-testid="jf-warning-jump-badge"]',
    );
    assert.ok(jumpBadge);
    await act(async () => jumpBadge.click());
    assert.equal(
      document
        .querySelector('[data-testid="jf-warnings-toggle"]')
        ?.getAttribute("aria-expanded"),
      "true",
    );
    assert.ok(document.querySelector('[data-testid="jf-warnings-body"]'));
    assert.deepEqual(scrolledArgs, { behavior: "smooth", block: "nearest" });

    // Clicking duplicate position inside the newly expanded drawer jumps cursor
    const firstDupPosBtn = document.querySelector(
      '[data-testid="jf-dup-current-pos"]',
    );
    assert.ok(firstDupPosBtn);
    await act(async () => firstDupPosBtn.click());
    assert.equal(document.activeElement, inputEl);
    assert.equal(inputEl.selectionStart, manyDups.indexOf('"k":2'));
  } finally {
    dom.window.requestAnimationFrame = origRaf;
  }

  // 5. Clear removes top bar & warnings and resets collapsed state
  await act(async () => btnClear.click());
  assert.equal(document.querySelector(".jf-feedback-bar"), null);
  assert.equal(document.querySelector('[data-testid="jf-warnings"]'), null);
});

test("supports download .json, output word-wrap toggle, keyboard shortcuts with IME guard, radiogroup arrow nav, and pristine Clear disable", async () => {
  const storageWrites = [];
  const origLocalSet = dom.window.localStorage.setItem.bind(dom.window.localStorage);
  const origSessionSet = dom.window.sessionStorage.setItem.bind(dom.window.sessionStorage);
  dom.window.localStorage.setItem = (k, v) => {
    storageWrites.push(`local:${k}`);
    return origLocalSet(k, v);
  };
  dom.window.sessionStorage.setItem = (k, v) => {
    storageWrites.push(`session:${k}`);
    return origSessionSet(k, v);
  };

  const createdBlobs = [];
  const revokedUrls = [];
  const clickedDownloads = [];
  const origCreateObjectURL = globalThis.URL.createObjectURL;
  const origRevokeObjectURL = globalThis.URL.revokeObjectURL;
  const origAnchorClick = dom.window.HTMLAnchorElement.prototype.click;

  globalThis.URL.createObjectURL = (blob) => {
    const id = `blob:test-${createdBlobs.length + 1}`;
    createdBlobs.push({ id, blob });
    return id;
  };
  globalThis.URL.revokeObjectURL = (url) => {
    revokedUrls.push(url);
  };
  dom.window.HTMLAnchorElement.prototype.click = function () {
    clickedDownloads.push({ href: this.href, download: this.download });
  };

  try {
    await act(async () => {
      root.render(
        createElement(MemoryRouter, null, createElement(JsonFormatterPage)),
      );
    });

    const inputEl = document.querySelector('[data-testid="jf-input"]');
    const outputEl = document.querySelector('[data-testid="jf-output"]');
    const btnValidate = document.querySelector('[data-testid="jf-btn-validate"]');
    const btnMinify = document.querySelector('[data-testid="jf-btn-minify"]');
    const btnClear = document.querySelector('[data-testid="jf-btn-clear"]');
    const btnDownload = document.querySelector('[data-testid="jf-btn-download"]');
    const btnWrap = document.querySelector('[data-testid="jf-btn-wrap"]');
    const indent2 = document.querySelector('[data-testid="jf-indent-2"]');
    const indent4 = document.querySelector('[data-testid="jf-indent-4"]');

    // 1. Pristine state disables Clear, Copy, and Download; roving tabIndex on indent2
    assert.equal(btnClear.disabled, true);
    assert.equal(btnDownload.disabled, true);
    assert.equal(btnWrap.getAttribute("aria-pressed"), "false");
    assert.equal(outputEl.classList.contains("jf-editor--wrap"), false);
    assert.equal(indent2.tabIndex, 0);
    assert.equal(indent4.tabIndex, -1);

    // Clicking Validate on empty input creates error -> Clear becomes enabled (FR-047)
    await act(async () => btnValidate.click());
    await flushTimers();
    assert.equal(btnClear.disabled, false);
    assert.equal(btnDownload.disabled, true);
    await act(async () => btnClear.click());
    assert.equal(btnClear.disabled, true);

    // 2. Minify + Word-wrap toggle + Download .json (exact byte-level content, no BOM)
    await act(async () => setTextareaValue(inputEl, '{ "a": 1 }'));
    assert.equal(btnClear.disabled, false);
    await act(async () => btnMinify.click());
    await flushTimers();
    assert.equal(outputEl.value, '{"a":1}');
    assert.equal(btnDownload.disabled, false);

    // Toggle word wrap on: purely visual, never modifies output or persists
    await act(async () => btnWrap.click());
    assert.equal(btnWrap.getAttribute("aria-pressed"), "true");
    assert.equal(outputEl.classList.contains("jf-editor--wrap"), true);
    assert.equal(outputEl.value, '{"a":1}');

    await act(async () => btnDownload.click());
    await flushTimers();
    assert.equal(clickedDownloads.length, 1);
    assert.equal(clickedDownloads[0].download, "minified.json");
    assert.equal(await createdBlobs[0].blob.text(), '{"a":1}');
    assert.equal(createdBlobs[0].blob.type, "application/json;charset=utf-8");
    assert.deepEqual(revokedUrls, ["blob:test-1"]);

    // 3. Keyboard shortcuts: Shift+Alt+F formats; IME isComposing is ignored; Ctrl+Enter validates
    await act(async () => setTextareaValue(inputEl, '{ "b": 2 }'));
    assert.equal(outputEl.value, "");
    // Ignored during IME composition
    await act(async () => {
      const ev = new dom.window.KeyboardEvent("keydown", {
        key: "F",
        code: "KeyF",
        shiftKey: true,
        altKey: true,
        bubbles: true,
        cancelable: true,
      });
      Object.defineProperty(ev, "isComposing", { value: true });
      inputEl.dispatchEvent(ev);
    });
    await flushTimers();
    assert.equal(outputEl.value, "");

    // Shift+Alt+F formats -> download filename is formatted.json
    await act(async () => {
      inputEl.dispatchEvent(
        new dom.window.KeyboardEvent("keydown", {
          key: "F",
          code: "KeyF",
          shiftKey: true,
          altKey: true,
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    await flushTimers();
    assert.equal(outputEl.value, '{\n  "b": 2\n}');

    await act(async () => btnDownload.click());
    await flushTimers();
    assert.equal(clickedDownloads[1].download, "formatted.json");
    assert.equal(await createdBlobs[1].blob.text(), '{\n  "b": 2\n}');

    // Ctrl+Enter validates -> validate-only mode disables Download
    await act(async () => {
      inputEl.dispatchEvent(
        new dom.window.KeyboardEvent("keydown", {
          key: "Enter",
          ctrlKey: true,
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    await flushTimers();
    assert.equal(outputEl.value, "");
    assert.equal(btnDownload.disabled, true);
    assert.ok(document.querySelector('[data-testid="jf-status"]'));

    // 4. Radiogroup arrow-key navigation updates indent, roving tabIndex, focus, and invalidates result
    indent2.focus();
    await act(async () => {
      indent2.dispatchEvent(
        new dom.window.KeyboardEvent("keydown", {
          key: "ArrowRight",
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    assert.equal(indent4.getAttribute("aria-checked"), "true");
    assert.equal(indent4.tabIndex, 0);
    assert.equal(indent2.tabIndex, -1);
    assert.equal(document.activeElement, indent4);
    assert.equal(document.querySelector(".jf-feedback-bar"), null);

    // Clear resets indent to 2 and becomes disabled again
    await act(async () => btnClear.click());
    assert.equal(indent2.getAttribute("aria-checked"), "true");
    assert.equal(btnClear.disabled, true);

    // 5. Unified "?" help modal lists shortcuts from ToolGuide data
    const helpTrigger = document.querySelector(".page-help-trigger");
    await act(async () => helpTrigger.click());
    const helpModal = document.querySelector("dialog.tool-help-modal");
    assert.ok(helpModal?.classList.contains("modal-window-fixed"));
    assert.ok(helpModal?.textContent.includes("Shift + Alt + F"));
    assert.ok(helpModal?.textContent.includes("Ctrl / Cmd + Enter"));

    assert.deepEqual(storageWrites, []);
  } finally {
    globalThis.URL.createObjectURL = origCreateObjectURL;
    globalThis.URL.revokeObjectURL = origRevokeObjectURL;
    dom.window.HTMLAnchorElement.prototype.click = origAnchorClick;
  }
});

test("feature directory has zero persistence, network, or JSON.parse/stringify calls", () => {
  const dir = path.resolve("src/features/json-formatter");
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".ts") || f.endsWith(".tsx"));
  assert.ok(files.length >= 4);

  for (const file of files) {
    const content = fs.readFileSync(path.join(dir, file), "utf8");
    const codeOnly = content
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*$/gm, "");
    assert.doesNotMatch(codeOnly, /\bJSON\s*\.\s*(parse|stringify)\b/, file);
    assert.doesNotMatch(
      codeOnly,
      /\b(localStorage|sessionStorage|indexedDB|fetch|XMLHttpRequest|sendBeacon)\b/,
      file,
    );
  }
});
