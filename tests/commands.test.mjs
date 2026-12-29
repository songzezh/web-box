/**
 * @file Regression coverage: Catalog metadata integrity, bilingual substring filtering,
 * clipboard failures and slash-key input exclusions. Test names specify individual
 * expected behaviors.
 *
 * 回归覆盖：目录元数据完整性、双语子串筛选、剪贴板失败及斜杠键输入排除条件。 各测试名称说明具体预期行为。
 */
import test from "node:test";
import { copyCommand } from "../src/components/ui/CommandCode/clipboard.ts";
import assert from "node:assert/strict";
import {
  commands,
  commandCategories,
  commandSubcategoriesByCategory,
} from "../src/features/command-cheatsheet/data.ts";
import {
  filterCommands,
  shouldFocusSearch,
} from "../src/features/command-cheatsheet/filter.ts";

test("catalog has unique IDs, all categories, bilingual descriptions and valid platform metadata", () => {
  assert.ok(commands.length >= 80);
  assert.equal(
    new Set(commands.map((entry) => entry.id)).size,
    commands.length,
  );
  assert.equal(
    new Set(commands.map((entry) => entry.command)).size,
    commands.length,
  );
  for (const category of commandCategories)
    assert.ok(
      commands.filter((entry) => entry.category === category.id).length >= 8,
    );
  for (const entry of commands) {
    assert.ok(
      commandCategories.some((category) => category.id === entry.category),
    );
    for (const text of [
      entry.name,
      entry.description,
      ...(entry.parameters ?? []).map((p) => p.description),
      ...(entry.examples ?? []).map((e) => e.description),
    ]) {
      assert.ok(text.en.trim());
      assert.ok(text.zh.trim());
    }
    assert.ok(entry.platforms.length);
    assert.ok(
      entry.platforms.every((platform) =>
        ["linux", "macos", "windows"].includes(platform),
      ),
    );
    if (entry.risk === "danger")
      assert.ok(entry.warning?.en && entry.warning?.zh);
    for (const placeholder of entry.command.match(/<[a-z][a-z0-9-]*>/gi) ?? [])
      assert.ok(
        entry.parameters?.some((parameter) => parameter.name === placeholder),
      );
    for (const example of entry.examples ?? [])
      assert.ok(!/<[a-z][a-z0-9-]*>/i.test(example.command));
  }
  assert.deepEqual(
    commands.find((entry) => entry.id === "system-memory").platforms,
    ["linux"],
  );
  assert.deepEqual(
    commands.find((entry) => entry.id === "network-ping-win").platforms,
    ["windows"],
  );
});
test("search combines categories with case-insensitive partial matches across both languages, tags and keywords", () => {
  assert.equal(filterCommands(commands, "").length, commands.length);
  assert.ok(
    filterCommands(commands, "GIT STA").some(
      (entry) => entry.id === "git-status",
    ),
  );
  assert.ok(
    filterCommands(commands, "工作区状态").some(
      (entry) => entry.id === "git-status",
    ),
  );
  assert.ok(
    filterCommands(commands, "changed and staged").some(
      (entry) => entry.id === "git-status",
    ),
  );
  assert.equal(filterCommands(commands, "git", "docker").length, 0);
  assert.equal(filterCommands(commands, "  ", "git").length, 22);
  assert.deepEqual(filterCommands(commands, "not-a-real-command"), []);
  assert.ok(filterCommands(commands, "danger").length >= 3);
});
test("copy preserves exact command and propagates unavailable/denied clipboard failures", async () => {
  let copied;
  await copyCommand("git switch -c <branch-name>", {
    writeText: async (value) => {
      copied = value;
    },
  });
  assert.equal(copied, "git switch -c <branch-name>");
  await assert.rejects(copyCommand("test"), /unavailable/);
  await assert.rejects(
    copyCommand("test", {
      writeText: async () => {
        throw Error("denied");
      },
    }),
    /denied/,
  );
});
test("slash shortcut avoids editable controls, modifiers and IME composition", () => {
  const event = {
    key: "/",
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    isComposing: false,
  };
  assert.ok(shouldFocusSearch(event, null));
  assert.equal(shouldFocusSearch(event, { closest: () => ({}) }), false);
  for (const flag of ["ctrlKey", "metaKey", "altKey", "isComposing"])
    assert.equal(shouldFocusSearch({ ...event, [flag]: true }, null), false);
});
test("PowerShell dataset covers 8 functional subcategories and supports Cmdlet, alias, and Chinese keyword search", () => {
  const psSubcategories = commandSubcategoriesByCategory.powershell;
  assert.equal(psSubcategories.length, 8);
  const psEntries = commands.filter((entry) => entry.category === "powershell");
  assert.equal(psEntries.length, 61);
  for (const sub of psSubcategories) {
    assert.ok(
      psEntries.filter((entry) => entry.subcategory === sub.id).length >= 3,
      `subcategory ${sub.id} should be populated`,
    );
  }
  assert.ok(
    filterCommands(commands, "Get-NetTCPConnection", "powershell").some(
      (entry) => entry.id === "ps-get-nettcpconnection-port",
    ),
  );
  assert.ok(
    filterCommands(commands, "irm", "powershell").some(
      (entry) => entry.id === "ps-invoke-restmethod",
    ),
  );
  assert.ok(
    filterCommands(commands, "tail", "powershell").some(
      (entry) => entry.id === "ps-tail-log",
    ),
  );
  assert.ok(
    filterCommands(commands, "grep", "powershell").some(
      (entry) => entry.id === "ps-select-string-grep",
    ),
  );
  assert.ok(
    filterCommands(commands, "端口", "powershell").some(
      (entry) => entry.id === "ps-get-nettcpconnection-port",
    ),
  );
  assert.ok(
    filterCommands(commands, "解压", "powershell").some(
      (entry) => entry.id === "ps-expand-archive",
    ),
  );
  assert.ok(
    filterCommands(commands, "执行策略", "powershell").some(
      (entry) => entry.id === "ps-set-execution-policy",
    ),
  );
});

test("HTTP status code dataset (merged T-51) covers 1xx-5xx subcategories and supports numeric, reason phrase, and Chinese search", () => {
  const httpSubcategories = commandSubcategoriesByCategory["http-status"];
  assert.equal(httpSubcategories.length, 5);
  const httpEntries = commands.filter(
    (entry) => entry.category === "http-status",
  );
  assert.ok(httpEntries.length >= 45);
  for (const sub of httpSubcategories) {
    assert.ok(
      httpEntries.filter((entry) => entry.subcategory === sub.id).length >= 4,
      `subcategory ${sub.id} should be populated`,
    );
  }
  assert.ok(
    filterCommands(commands, "404", "http-status").some(
      (entry) => entry.id === "http-status-404",
    ),
  );
  assert.ok(
    filterCommands(commands, "Too Many Requests", "http-status").some(
      (entry) => entry.id === "http-status-429",
    ),
  );
  assert.ok(
    filterCommands(commands, "限流", "http-status").some(
      (entry) => entry.id === "http-status-429",
    ),
  );
  assert.ok(
    filterCommands(commands, "网关超时", "http-status").some(
      (entry) => entry.id === "http-status-504",
    ),
  );
  assert.deepEqual(filterCommands(commands, "999", "http-status"), []);
});

test("MIME type dataset (merged T-52) covers 6 subcategories and supports bidirectional extension/MIME and one-to-many search", () => {
  const mimeSubcategories = commandSubcategoriesByCategory["mime-types"];
  assert.equal(mimeSubcategories.length, 6);
  const mimeEntries = commands.filter(
    (entry) => entry.category === "mime-types",
  );
  assert.ok(mimeEntries.length >= 50);
  for (const sub of mimeSubcategories) {
    assert.ok(
      mimeEntries.filter((entry) => entry.subcategory === sub.id).length >= 5,
      `subcategory ${sub.id} should be populated`,
    );
  }
  // Extension without leading dot & case-insensitive
  assert.ok(
    filterCommands(commands, "TXT", "mime-types").some(
      (entry) => entry.command === "text/plain",
    ),
  );
  // Extension with leading dot
  assert.ok(
    filterCommands(commands, ".json", "mime-types").some(
      (entry) => entry.command === "application/json",
    ),
  );
  // Reverse lookup by MIME type
  assert.ok(
    filterCommands(commands, "image/svg+xml", "mime-types").some(
      (entry) => entry.id === "mime-image-svg-xml",
    ),
  );
  // One-to-many extension mapping (.xml -> application/xml and text/xml)
  const xmlMatches = filterCommands(commands, ".xml", "mime-types").map(
    (entry) => entry.command,
  );
  assert.ok(xmlMatches.includes("application/xml"));
  assert.ok(xmlMatches.includes("text/xml"));
  // Chinese keyword search
  assert.ok(
    filterCommands(commands, "网页字体", "mime-types").some(
      (entry) => entry.command === "font/woff2",
    ),
  );
  assert.deepEqual(
    filterCommands(commands, ".unknown-ext-xyz", "mime-types"),
    [],
  );
});
