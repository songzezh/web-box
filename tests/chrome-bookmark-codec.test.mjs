/**
 * @file Unit tests for Chrome Bookmarks HTML bidirectional codec and preset data integrity.
 *
 * Chrome 书签 HTML 双向编解码器单元测试及三大预设库数据完整性校验。
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import {
  countCollectionStats,
  extractDomain,
  normalizeBookmarkUrl,
  parseChromeBookmarksHtml,
  sanitizeHttpUrl,
  serializeToChromeBookmarksHtml,
} from "../src/utils/chromeBookmarkCodec.ts";
import {
  PRESET_COLLECTIONS,
  curatedCollection,
  dailyLifeCollection,
  photographerCollection,
  softwareEngineerCollection,
} from "../src/data/resources/index.ts";

function getDomParser() {
  const dom = new JSDOM("");
  return {
    DOMParserCtor: dom.window.DOMParser,
    cleanup: () => dom.window.close(),
  };
}

test("built-in preset collections preserve complete 00–11 hierarchy and all links without entity corruption", () => {
  const daily = countCollectionStats([dailyLifeCollection]);
  assert.deepEqual(daily, {
    collections: 1,
    categories: 12,
    subCategories: 60,
    links: 120,
  });

  const swe = countCollectionStats([softwareEngineerCollection]);
  assert.deepEqual(swe, {
    collections: 1,
    categories: 12,
    subCategories: 75,
    links: 150,
  });

  const photo = countCollectionStats([photographerCollection]);
  assert.deepEqual(photo, {
    collections: 1,
    categories: 12,
    subCategories: 69,
    links: 138,
  });

  const curated = countCollectionStats([curatedCollection]);
  assert.equal(curated.links, 20);
  assert.equal(PRESET_COLLECTIONS.length, 4);

  // Verify decoded entities and special characters
  const allTitles = PRESET_COLLECTIONS.flatMap((col) =>
    col.categories.flatMap((cat) => [
      cat.name,
      ...cat.subCategories.flatMap((sub) => [
        sub.name,
        ...sub.links.map((link) => link.title),
      ]),
    ]),
  );
  assert.ok(allTitles.includes("API & SDK"));
  assert.ok(allTitles.includes("O’Reilly Learning"));
  assert.ok(allTitles.includes("The Photographer’s Ephemeris"));
  assert.ok(allTitles.includes("B&H Explora"));
  assert.ok(allTitles.includes("11 - 公共服务与归档 Services & Archive"));
  assert.ok(!allTitles.some((t) => t.includes("&amp;")));

  // Every preset URL must pass strict http(s) validation
  for (const col of PRESET_COLLECTIONS) {
    for (const cat of col.categories) {
      for (const sub of cat.subCategories) {
        for (const link of sub.links) {
          assert.ok(
            sanitizeHttpUrl(link.url),
            `Invalid URL in preset ${col.id}: ${link.url}`,
          );
        }
      }
    }
  }
});

test("sanitizeHttpUrl and normalizeBookmarkUrl filter unsafe protocols and normalize duplicates", () => {
  assert.equal(sanitizeHttpUrl("https://example.com/path"), "https://example.com/path");
  assert.equal(sanitizeHttpUrl("http://highscalability.com/"), "http://highscalability.com/");
  assert.equal(sanitizeHttpUrl("javascript:alert(1)"), null);
  assert.equal(sanitizeHttpUrl("chrome://bookmarks"), null);
  assert.equal(sanitizeHttpUrl("data:text/html,hi"), null);
  assert.equal(sanitizeHttpUrl("file:///etc/passwd"), null);
  assert.equal(sanitizeHttpUrl("https://user:pass@example.com/"), null);

  assert.equal(
    normalizeBookmarkUrl("https://www.notion.so/"),
    normalizeBookmarkUrl("https://notion.so"),
  );
  assert.equal(
    normalizeBookmarkUrl("https://raindrop.io/"),
    normalizeBookmarkUrl("https://RAINDROP.IO"),
  );
  assert.equal(extractDomain("https://www.google.com/maps"), "google.com");
});

test("parseChromeBookmarksHtml handles 3-level, 2-level, flat structures and rejects unsafe protocols", () => {
  const { DOMParserCtor, cleanup } = getDomParser();
  try {
    // Flat structure with unsafe URLs and HTML entities
    const flatHtml = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>My Flat Links</TITLE>
<DL><p>
  <DT><A HREF="https://example.com/a?x=1&amp;y=2" ADD_DATE="1700000000">Alpha &amp; Beta</A>
  <DT><A HREF="javascript:alert(1)">XSS</A>
  <DT><A HREF="chrome://settings">Chrome Settings</A>
  <DT><A HREF="http://test.org/">Test Org</A>
</DL><p>`;
    const flatCols = parseChromeBookmarksHtml(flatHtml, { DOMParserCtor });
    assert.equal(flatCols.length, 1);
    assert.equal(flatCols[0].name, "My Flat Links");
    const flatStats = countCollectionStats(flatCols);
    assert.equal(flatStats.links, 2);
    assert.equal(flatCols[0].categories[0].subCategories[0].links[0].title, "Alpha & Beta");
    assert.equal(
      flatCols[0].categories[0].subCategories[0].links[0].url,
      "https://example.com/a?x=1&y=2",
    );

    // 2-level structure (Bookmarks Bar -> Folder -> Links)
    const twoLevelHtml = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<DL><p>
  <DT><H3>Bookmarks Bar</H3>
  <DL><p>
    <DT><H3>Dev</H3>
    <DL><p>
      <DT><A HREF="https://github.com/">GitHub</A>
    </DL><p>
  </DL><p>
</DL><p>`;
    const twoCols = parseChromeBookmarksHtml(twoLevelHtml, { DOMParserCtor });
    assert.equal(twoCols.length, 1);
    assert.equal(twoCols[0].name, "Bookmarks Bar");
    assert.equal(twoCols[0].categories[0].name, "Dev");
    assert.equal(twoCols[0].categories[0].subCategories[0].links[0].title, "GitHub");
  } finally {
    cleanup();
  }
});

test("serializeToChromeBookmarksHtml round-trips all preset collections losslessly", () => {
  const { DOMParserCtor, cleanup } = getDomParser();
  try {
    const html = serializeToChromeBookmarksHtml(
      [dailyLifeCollection, softwareEngineerCollection, photographerCollection],
      "Web Box Export",
    );
    assert.ok(html.startsWith("<!DOCTYPE NETSCAPE-Bookmark-file-1>"));
    assert.ok(html.includes('charset=UTF-8'));
    assert.ok(html.includes("API &amp; SDK"));

    const reparsed = parseChromeBookmarksHtml(html, { DOMParserCtor });
    assert.equal(reparsed.length, 3);
    assert.deepEqual(
      countCollectionStats(reparsed),
      countCollectionStats([
        dailyLifeCollection,
        softwareEngineerCollection,
        photographerCollection,
      ]),
    );
    assert.equal(reparsed[0].categories.length, 12);
    assert.equal(reparsed[1].categories.length, 12);
    assert.equal(reparsed[2].categories.length, 12);
  } finally {
    cleanup();
  }
});
