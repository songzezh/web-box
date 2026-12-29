/**
 * @file Unit tests for resourceBookmarkImporter.ts (HTML parsing, protocol filtering,
 * scope merging with URL deduplication, system JSON/TS serialization, Chrome HTML export)
 * and integrity verification of the three built-in Usage Scope JSON datasets.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import {
  countScopeStats,
  extractDomain,
  mergeResourceScopes,
  normalizeBookmarkUrl,
  parseChromeBookmarksHtml,
  parseChromeBookmarksHtmlDetailed,
  sanitizeHttpUrl,
  serializeScopesToChromeHtml,
  serializeScopeToSystemJson,
  serializeScopeToSystemTs,
} from "../src/utils/resourceBookmarkImporter.ts";
import {
  RESOURCE_SCOPES,
  dailyLifeScope,
  photographerScope,
  softwareEngineerScope,
  videoEditingScope,
} from "../src/data/resources/index.ts";

function getDomParser() {
  const dom = new JSDOM("");
  return {
    DOMParserCtor: dom.window.DOMParser,
    cleanup: () => dom.window.close(),
  };
}

test("built-in usage scope JSON files preserve complete hierarchy and all links without entity corruption", () => {
  assert.equal(RESOURCE_SCOPES.length, 4);
  assert.deepEqual(
    RESOURCE_SCOPES.map((s) => s.id),
    ["daily-life", "software-engineering", "photographer", "video-editing"],
  );

  const daily = countScopeStats([dailyLifeScope]);
  assert.deepEqual(daily, {
    scopes: 1,
    categories: 12,
    subCategories: 60,
    tertiaryCategories: 0,
    links: 120,
  });

  const swe = countScopeStats([softwareEngineerScope]);
  assert.deepEqual(swe, {
    scopes: 1,
    categories: 12,
    subCategories: 74,
    tertiaryCategories: 19,
    links: 331,
  });

  const photo = countScopeStats([photographerScope]);
  assert.deepEqual(photo, {
    scopes: 1,
    categories: 12,
    subCategories: 69,
    tertiaryCategories: 0,
    links: 138,
  });

  const videoEditing = countScopeStats([videoEditingScope]);
  assert.deepEqual(videoEditing, {
    scopes: 1,
    categories: 8,
    subCategories: 20,
    tertiaryCategories: 0,
    links: 215,
  });

  // Verify video-editing excludes commercial promo & contact links and has no relative avatar paths
  const videoEditingJson = JSON.stringify(videoEditingScope);
  assert.ok(!videoEditingJson.includes("wp-content"));
  assert.ok(!videoEditingJson.includes("/api.php"));
  assert.ok(!videoEditingJson.includes("Color Library"));
  assert.ok(!videoEditingJson.includes("lyr124423132"));
  assert.ok(!videoEditingJson.includes("space.bilibili.com/8667019"));

  // Verify every link in softwareEngineerScope carries techStack and toolType metadata
  for (const cat of softwareEngineerScope.categories) {
    for (const sub of cat.subCategories) {
      assert.ok(
        sub.axis === "tech-stack" || sub.axis === "tool-type",
        `Missing axis on ${sub.name}`,
      );
      for (const link of sub.links ?? []) {
        assert.ok(link.techStack && link.techStack.length > 0, `Missing techStack on ${link.title}`);
        assert.ok(link.toolType && link.toolType.length > 0, `Missing toolType on ${link.title}`);
      }
      for (const tert of sub.subCategories ?? []) {
        assert.ok(tert.links.length >= 2, `${tert.name} must have >= 2 links`);
        for (const link of tert.links) {
          assert.ok(link.techStack && link.techStack.length > 0, `Missing techStack on ${link.title}`);
          assert.ok(link.toolType && link.toolType.length > 0, `Missing toolType on ${link.title}`);
        }
      }
    }
  }

  const allLabels = RESOURCE_SCOPES.flatMap((scope) =>
    scope.categories.flatMap((cat) => [
      cat.name,
      ...cat.subCategories.flatMap((sub) => [
        sub.name,
        ...(sub.links ?? []).map((link) => link.title),
        ...(sub.subCategories ?? []).flatMap((t) => [
          t.name,
          ...t.links.map((link) => link.title),
        ]),
      ]),
    ]),
  );
  for (const expected of [
    "O’Reilly Learning",
    "The Photographer’s Ephemeris",
    "B&H Explora",
    "Talizen Mesh Gradient Generator",
    "The Rust Programming Language",
    "Go Official Docs",
    "FastAPI",
    "ClickHouse Docs",
    "Vitest",
    "Playwright",
    "Model Context Protocol (MCP)",
    "PHP Manual",
    "Ruby Documentation",
    "cppreference.com",
    "C# Documentation",
    "LookAE",
    "RingWitDa",
    "BBC SFX",
    "VALXO",
    "megaawrld",
  ]) {
    assert.ok(allLabels.includes(expected), `Missing expected label: ${expected}`);
  }
  assert.ok(!allLabels.some((label) => label.includes("&amp;")));

  for (const scope of RESOURCE_SCOPES) {
    for (const cat of scope.categories) {
      for (const sub of cat.subCategories) {
        for (const link of sub.links ?? []) {
          assert.ok(sanitizeHttpUrl(link.url), `Invalid URL: ${link.url}`);
        }
        for (const tert of sub.subCategories ?? []) {
          for (const link of tert.links) {
            assert.ok(sanitizeHttpUrl(link.url), `Invalid URL: ${link.url}`);
          }
        }
      }
    }
  }
});

test("sanitizeHttpUrl and normalizeBookmarkUrl filter unsafe protocols and normalize URLs", () => {
  assert.equal(sanitizeHttpUrl("https://example.com/a"), "https://example.com/a");
  assert.equal(sanitizeHttpUrl("http://highscalability.com/"), "http://highscalability.com/");
  assert.equal(sanitizeHttpUrl("javascript:alert(1)"), null);
  assert.equal(sanitizeHttpUrl("chrome://bookmarks"), null);
  assert.equal(sanitizeHttpUrl("data:text/html,hi"), null);
  assert.equal(sanitizeHttpUrl("https://user:pass@example.com/"), null);

  assert.equal(
    normalizeBookmarkUrl("https://www.notion.so/"),
    normalizeBookmarkUrl("https://notion.so"),
  );
  assert.equal(extractDomain("https://www.google.com/maps"), "google.com");
});

test("parseChromeBookmarksHtmlDetailed handles 1/2/3-level trees and counts filtered unsafe links", () => {
  const { DOMParserCtor, cleanup } = getDomParser();
  try {
    const flatHtml = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>My Flat Links</TITLE>
<DL><p>
  <DT><A HREF="https://example.com/a?x=1&amp;y=2" ADD_DATE="1700000000">Alpha &amp; Beta</A>
  <DT><A HREF="javascript:alert(1)">XSS</A>
  <DT><A HREF="chrome://settings">Chrome Settings</A>
  <DT><A HREF="http://test.org/">Test Org</A>
</DL><p>`;
    const parsed = parseChromeBookmarksHtmlDetailed(flatHtml, { DOMParserCtor });
    assert.equal(parsed.scopes.length, 1);
    assert.equal(parsed.stats.validLinks, 2);
    assert.equal(parsed.stats.filteredInvalidLinks, 2);
    assert.equal(
      parsed.scopes[0].categories[0].subCategories[0].links[0].title,
      "Alpha & Beta",
    );
  } finally {
    cleanup();
  }
});

test("mergeResourceScopes deduplicates against existing scopes, preserves custom metadata, and serializes valid system JSON/TS", () => {
  const { DOMParserCtor, cleanup } = getDomParser();
  try {
    // Round-trip existing dailyLifeScope into Chrome HTML and merge back -> 0 added, 120 skipped duplicates
    const exportedHtml = serializeScopesToChromeHtml([dailyLifeScope], "Daily Life");
    const reparsed = parseChromeBookmarksHtml(exportedHtml, { DOMParserCtor });
    const dupMerge = mergeResourceScopes(RESOURCE_SCOPES, reparsed, {
      mode: "merge-into-existing",
      targetScopeId: "daily-life",
    });
    assert.equal(dupMerge.stats.addedLinks, 0);
    assert.equal(dupMerge.stats.skippedDuplicates, 120);

    // Merge incremental HTML containing 1 duplicate (with trailing slash variance) + 1 new link + 1 new category
    const deltaHtml = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<DL><p>
  <DT><H3>Daily Life</H3>
  <DL><p>
    <DT><H3>00 - 日常工作台 Dashboard</H3>
    <DL><p>
      <DT><H3>搜索与导航 Search</H3>
      <DL><p>
        <DT><A HREF="https://google.com">Google Duplicate</A>
        <DT><A HREF="https://kagi.com/">Kagi Search</A>
      </DL><p>
    </DL><p>
    <DT><H3>12 - 家庭相册 Family</H3>
    <DL><p>
      <DT><H3>云相册 Photos</H3>
      <DL><p>
        <DT><A HREF="https://photos.google.com/">Google Photos</A>
      </DL><p>
    </DL><p>
  </DL><p>
</DL><p>`;
    const deltaScopes = parseChromeBookmarksHtml(deltaHtml, { DOMParserCtor });
    const merged = mergeResourceScopes(RESOURCE_SCOPES, deltaScopes, {
      mode: "merge-into-existing",
      targetScopeId: "daily-life",
    });
    assert.equal(merged.stats.addedCategories, 1);
    assert.equal(merged.stats.addedSubCategories, 1);
    assert.equal(merged.stats.addedLinks, 2);
    assert.equal(merged.stats.skippedDuplicates, 1);

    // Serialized JSON parses cleanly back into an identical ResourceScope
    const jsonText = serializeScopeToSystemJson(merged.outputScope);
    const parsedJson = JSON.parse(jsonText);
    assert.deepEqual(parsedJson, merged.outputScope);

    // Standalone mode with TS output
    const standalone = mergeResourceScopes(RESOURCE_SCOPES, deltaScopes, {
      mode: "standalone",
      standaloneId: "my-custom",
      standaloneName: "自定义范围 Custom",
    });
    assert.equal(standalone.outputScope.id, "my-custom");
    assert.equal(standalone.stats.addedLinks, 3);
    const tsText = serializeScopeToSystemTs(standalone.outputScope);
    assert.ok(tsText.includes('import type { ResourceScope } from "../../types/resource";'));
    assert.ok(tsText.includes("export const myCustomScope: ResourceScope ="));
  } finally {
    cleanup();
  }
});

test("4-level Chrome Bookmarks HTML round-trips optional level-3 categories and merges with deduplication", () => {
  const { DOMParserCtor, cleanup } = getDomParser();
  try {
    // Round-trip softwareEngineerScope (mixed flat level-2 and optional level-3)
    const html = serializeScopesToChromeHtml([softwareEngineerScope], "Software Engineer");
    const reparsed = parseChromeBookmarksHtml(html, { DOMParserCtor });
    assert.equal(reparsed.length, 1);
    assert.deepEqual(
      countScopeStats(reparsed),
      countScopeStats([softwareEngineerScope]),
    );

    // Merging exported softwareEngineerScope back yields 0 added links and 331 skipped duplicates
    // while preserving existing techStack, toolType, description, and axis metadata
    const dupMerge = mergeResourceScopes(RESOURCE_SCOPES, reparsed, {
      mode: "merge-into-existing",
      targetScopeId: "software-engineering",
    });
    assert.equal(dupMerge.stats.addedLinks, 0);
    assert.equal(dupMerge.stats.skippedDuplicates, 422);
    const viteLink = dupMerge.outputScope.categories
      .find((c) => c.order === "02")
      ?.subCategories.find((s) => s.name === "前端技术栈 Frontend")
      ?.subCategories?.find((t) => t.name === "构建与包管理 Build & Package Tools")
      ?.links.find((l) => l.title === "Vite");
    assert.deepEqual(viteLink?.techStack, ["TypeScript", "Web"]);
    assert.equal(viteLink?.toolType, "构建工具");

    // 4-level incremental HTML targeting a level-3 subcategory
    const level4Delta = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<DL><p>
  <DT><H3>Software Engineer</H3>
  <DL><p>
    <DT><H3>02 - 应用开发技术栈 Application Development</H3>
    <DL><p>
      <DT><H3>前端技术栈 Frontend</H3>
      <DL><p>
        <DT><H3>构建与包管理 Build &amp; Package Tools</H3>
        <DL><p>
          <DT><A HREF="https://vite.dev">Vite Duplicate</A>
          <DT><A HREF="https://parceljs.org/">Parcel</A>
        </DL><p>
      </DL><p>
    </DL><p>
  </DL><p>
</DL><p>`;
    const parsed4 = parseChromeBookmarksHtml(level4Delta, { DOMParserCtor });
    const merged4 = mergeResourceScopes(RESOURCE_SCOPES, parsed4, {
      mode: "merge-into-existing",
      targetScopeId: "software-engineering",
    });
    assert.equal(merged4.stats.addedLinks, 1);
    assert.equal(merged4.stats.skippedDuplicates, 1);
    const frontendSub = merged4.outputScope.categories
      .find((c) => c.order === "02")
      ?.subCategories.find((s) => s.name === "前端技术栈 Frontend");
    const buildTert = frontendSub?.subCategories?.find(
      (t) => t.name === "构建与包管理 Build & Package Tools",
    );
    assert.ok(buildTert?.links.some((l) => l.url === "https://parceljs.org/"));

    // Round-trip videoEditingScope into Chrome HTML and merge back -> 0 added, 215 skipped duplicates
    const veHtml = serializeScopesToChromeHtml([videoEditingScope], videoEditingScope.name);
    const veReparsed = parseChromeBookmarksHtml(veHtml, { DOMParserCtor });
    assert.deepEqual(countScopeStats(veReparsed), countScopeStats([videoEditingScope]));
    const veMerge = mergeResourceScopes(RESOURCE_SCOPES, veReparsed, {
      mode: "merge-into-existing",
      targetScopeId: "video-editing",
    });
    assert.equal(veMerge.stats.addedLinks, 0);
    assert.equal(veMerge.stats.skippedDuplicates, 215);
  } finally {
    cleanup();
  }
});
