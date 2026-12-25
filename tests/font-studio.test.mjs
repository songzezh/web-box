/**
 * @file Unit tests for Font Studio core engine:
 * - glyphSvgExporter (Y-axis flip, bounds, standalone SVG, filenames, JSON summary)
 * - fontParser (format magic detection, opentype.js binary parsing, lazy glyph lookup, WOFF2 graceful fallback)
 * - Font Studio -> Typography pure in-memory handoff via hydrateTypographyState
 */
import test from "node:test";
import assert from "node:assert/strict";
import opentype from "opentype.js";
import {
  buildGlyphSvgFilename,
  computeGlyphSvgBounds,
  exportFontSummaryJson,
  exportGlyphToStandaloneSvg,
  formatUnicodeHex,
  glyphCommandsToSvgPath,
} from "../src/utils/fontStudio/glyphSvgExporter.ts";
import {
  FontLruCache,
  detectFontFormat,
  detectFontMagicFormat,
  formatFileSize,
  loadFontFile,
  parseFontBufferToDocument,
} from "../src/utils/fontStudio/fontParser.ts";
import {
  buildDirectoryMetadata,
  buildFontTreeFromEntries,
  filterFontTree,
  flattenVisibleFontNodes,
  parseFontDirectoryMetadata,
  reconcileDirectoryChunked,
} from "../src/utils/fontStudio/directoryScanner.ts";
import { hydrateTypographyState } from "../src/utils/typography/designMdBridge.ts";

test("glyphCommandsToSvgPath converts M/L/Q/C/Z commands and flips Y-axis accurately", () => {
  const commands = [
    { type: "M", x: 100, y: 0 },
    { type: "L", x: 300, y: 700 },
    { type: "Q", x1: 400, y1: 750, x: 500, y: 700 },
    { type: "C", x1: 550, y1: 500, x2: 520, y2: 200, x: 500, y: 0 },
    { type: "Z" },
  ];

  // With yOffset = 800, yFont=0 -> 800, yFont=700 -> 100, yFont=750 -> 50
  const flipped = glyphCommandsToSvgPath(commands, {
    flipY: true,
    yOffset: 800,
    precision: 2,
  });
  assert.equal(
    flipped,
    "M100 800 L300 100 Q400 50 500 100 C550 300 520 600 500 800 Z",
  );

  // Without flipY, coordinates stay in font Y-up space
  const unflipped = glyphCommandsToSvgPath(commands, { flipY: false });
  assert.equal(
    unflipped,
    "M100 0 L300 700 Q400 750 500 700 C550 500 520 200 500 0 Z",
  );
});

test("exportGlyphToStandaloneSvg produces unclipped, well-formed standalone SVG markup", () => {
  const glyph = {
    index: 36,
    name: "A",
    unicode: 0x0041,
    unicodes: [0x0041],
    char: "A",
    advanceWidth: 600,
    leftSideBearing: 20,
    rightSideBearing: 20,
    bbox: { x1: -10, y1: -20, x2: 610, y2: 720 },
    commands: [
      { type: "M", x: 20, y: 0 },
      { type: "L", x: 300, y: 720 },
      { type: "L", x: 580, y: 0 },
      { type: "Z" },
    ],
  };
  const metrics = { unitsPerEm: 1000, ascender: 800, descender: -200 };

  const bounds = computeGlyphSvgBounds(glyph, metrics, 50);
  assert.equal(bounds.minX, -60); // -10 - 50
  assert.equal(bounds.yOffset, 850); // 800 + 50
  assert.ok(bounds.width >= 720);
  assert.ok(bounds.height >= 1100);

  const svg = exportGlyphToStandaloneSvg(glyph, metrics, {
    fill: "#111111",
    padding: 50,
  });
  assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(svg.includes("<title>A (U+0041)</title>"));
  assert.ok(svg.includes('fill="#111111"'));
  assert.ok(svg.includes('<path d="M20 850 L300 130 L580 850 Z" />'));
  assert.ok(svg.endsWith("</svg>"));

  assert.equal(formatUnicodeHex(0x0041), "U+0041");
  assert.equal(formatUnicodeHex(0x4e2d), "U+4E2D");
  assert.equal(formatUnicodeHex(undefined), "—");
  assert.equal(
    buildGlyphSvgFilename("IBM Plex Sans", glyph),
    "ibm-plex-sans-u0041.svg",
  );
});

test("detectFontFormat identifies TTF, OTF, WOFF, and WOFF2 magic bytes accurately", () => {
  const fromBytes = (bytes) => new Uint8Array(bytes).buffer;
  assert.equal(
    detectFontFormat(fromBytes([0x00, 0x01, 0x00, 0x00]), "sample.bin"),
    "ttf",
  );
  assert.equal(
    detectFontFormat(fromBytes([0x4f, 0x54, 0x54, 0x4f]), "sample.bin"),
    "otf",
  );
  assert.equal(
    detectFontFormat(fromBytes([0x77, 0x4f, 0x46, 0x46]), "sample.bin"),
    "woff",
  );
  assert.equal(
    detectFontFormat(fromBytes([0x77, 0x4f, 0x46, 0x32]), "sample.bin"),
    "woff2",
  );
  assert.equal(detectFontFormat(new ArrayBuffer(2), "fallback.otf"), "otf");
  assert.equal(detectFontFormat(new ArrayBuffer(2), "unknown.txt"), "unknown");
  assert.equal(formatFileSize(512), "512 B");
  assert.equal(formatFileSize(2048), "2.0 KB");
});

test("parseFontBufferToDocument parses a synthetic OpenType buffer with lazy glyph inspection and search", () => {
  const notdefGlyph = new opentype.Glyph({
    name: ".notdef",
    advanceWidth: 650,
    path: new opentype.Path(),
  });

  const aPath = new opentype.Path();
  aPath.moveTo(50, 0);
  aPath.lineTo(300, 700);
  aPath.lineTo(550, 0);
  aPath.close();

  const aGlyph = new opentype.Glyph({
    name: "A",
    unicode: 65,
    advanceWidth: 600,
    path: aPath,
  });

  const cjkPath = new opentype.Path();
  cjkPath.moveTo(100, 0);
  cjkPath.lineTo(900, 0);
  cjkPath.lineTo(900, 800);
  cjkPath.lineTo(100, 800);
  cjkPath.close();

  const cjkGlyph = new opentype.Glyph({
    name: "uni4E2D",
    unicode: 0x4e2d,
    advanceWidth: 1000,
    path: cjkPath,
  });

  const syntheticFont = new opentype.Font({
    familyName: "StudioTestSans",
    styleName: "Regular",
    unitsPerEm: 1000,
    ascender: 800,
    descender: -200,
    glyphs: [notdefGlyph, aGlyph, cjkGlyph],
  });

  const arrayBuffer = syntheticFont.toArrayBuffer();
  const doc = parseFontBufferToDocument({
    id: "font-test-1",
    fileName: "StudioTestSans-Regular.otf",
    fileSize: arrayBuffer.byteLength,
    buffer: arrayBuffer,
    runtimeFamilyName: "font-studio-test1",
  });

  assert.equal(doc.vectorSupported, true);
  assert.equal(doc.metadata.familyName, "StudioTestSans");
  assert.equal(doc.metrics.unitsPerEm, 1000);
  assert.equal(doc.metrics.ascender, 800);
  assert.equal(doc.metrics.descender, -200);
  assert.equal(doc.metrics.glyphCount, 3);
  assert.ok(doc.unicodeBlocks.some((b) => b.id === "basic-latin"));
  assert.ok(doc.unicodeBlocks.some((b) => b.id === "cjk-unified"));

  // Search by character, U+XXXX hex, and block filter
  const byChar = doc.searchGlyphs("A");
  assert.equal(byChar.length, 1);
  const glyphA = doc.getGlyphAt(byChar[0]);
  assert.ok(glyphA);
  assert.equal(glyphA.name, "A");
  assert.equal(glyphA.advanceWidth, 600);
  assert.ok(glyphA.commands.length >= 3);

  const byHex = doc.searchGlyphs("U+4E2D");
  assert.equal(byHex.length, 1);
  const glyphCjk = doc.getGlyphAt(byHex[0]);
  assert.ok(glyphCjk);
  assert.equal(glyphCjk.char, "中");

  const cjkOnly = doc.searchGlyphs("", "cjk-unified");
  assert.equal(cjkOnly.length, 1);

  const jsonSummary = JSON.parse(exportFontSummaryJson(doc));
  assert.equal(jsonSummary.metadata.familyName, "StudioTestSans");
  assert.equal(jsonSummary.metrics.unitsPerEm, 1000);
});

test("parseFontBufferToDocument gracefully degrades WOFF2 without throwing", () => {
  const woff2Bytes = new Uint8Array([
    0x77, 0x4f, 0x46, 0x32, 0x00, 0x01, 0x00, 0x00,
  ]);
  const doc = parseFontBufferToDocument({
    id: "font-woff2-1",
    fileName: "Inter-Variable.woff2",
    fileSize: woff2Bytes.byteLength,
    buffer: woff2Bytes.buffer,
    runtimeFamilyName: "font-studio-woff2",
  });

  assert.equal(doc.format, "woff2");
  assert.equal(doc.vectorSupported, false);
  assert.equal(doc.metadata.familyName, "Inter-Variable");
  assert.ok(doc.parseNotice && doc.parseNotice.includes("WOFF2"));
  assert.equal(doc.getGlyphAt(0), null);
  assert.deepEqual(doc.searchGlyphs("A"), []);
});

test("Font Studio -> Typography pure in-memory handoff prepends local FontFace family cleanly", () => {
  const hydrated = hydrateTypographyState({
    source: "font-studio",
    fontFamily: "font-studio-xyz9",
    displayName: "My Custom Serif",
    isMonoHint: false,
  });

  assert.equal(hydrated.fromFontStudioName, "My Custom Serif");
  assert.equal(hydrated.linkContext, null);
  assert.ok(
    hydrated.state.fonts.headingStack.startsWith('"font-studio-xyz9", '),
  );
  assert.ok(hydrated.state.fonts.bodyStack.startsWith('"font-studio-xyz9", '));
  assert.ok(!hydrated.state.fonts.monoStack.startsWith('"font-studio-xyz9"'));

  const hydratedMono = hydrateTypographyState({
    source: "font-studio",
    fontFamily: "font-studio-mono1",
    displayName: "Local Code Mono",
    isMonoHint: true,
  });
  assert.ok(
    hydratedMono.state.fonts.monoStack.startsWith('"font-studio-mono1", '),
  );
});

test("directoryScanner parses/builds font-studio.meta.json, prunes empty dirs, and filters tree", () => {
  const rawMeta = JSON.stringify({
    schemaVersion: 1,
    rootName: "MyFonts",
    generatedAt: "2026-12-24T00:00:00.000Z",
    totalFonts: 2,
    entries: [
      {
        relativePath: "Sans/Inter-Regular.ttf",
        fileName: "Inter-Regular.ttf",
        fileSize: 120000,
        lastModified: 1700000000000,
        format: "ttf",
        familyName: "Inter",
        isVariable: true,
        axesTags: ["wght"],
      },
      {
        relativePath: "Serif/SourceHan/NotoSerif-Regular.otf",
        fileName: "NotoSerif-Regular.otf",
        fileSize: 5400000,
        lastModified: 1700000000500,
        format: "otf",
        familyName: "Noto Serif SC",
      },
    ],
  });

  const parsed = parseFontDirectoryMetadata(rawMeta);
  assert.ok(parsed);
  assert.equal(parsed.rootName, "MyFonts");
  assert.equal(parsed.entries.length, 2);
  assert.equal(parseFontDirectoryMetadata('{"schemaVersion":99}'), null);
  assert.equal(parseFontDirectoryMetadata("not-json"), null);

  const tree = buildFontTreeFromEntries(parsed.entries);
  assert.equal(tree.length, 2);
  assert.equal(tree[0].name, "Sans");
  assert.equal(tree[0].fontCount, 1);
  assert.equal(tree[1].name, "Serif");
  assert.equal(tree[1].fontCount, 1);

  // Natural sorting: folders first, numeric filename order (Font-2 before Font-10)
  const naturalTree = buildFontTreeFromEntries([
    {
      relativePath: "Font-10.ttf",
      fileName: "Font-10.ttf",
      fileSize: 10,
      lastModified: 1,
      format: "ttf",
    },
    {
      relativePath: "Font-2.ttf",
      fileName: "Font-2.ttf",
      fileSize: 10,
      lastModified: 1,
      format: "ttf",
    },
    {
      relativePath: "Sub/A.otf",
      fileName: "A.otf",
      fileSize: 10,
      lastModified: 1,
      format: "otf",
    },
  ]);
  assert.deepEqual(
    naturalTree.map((n) => n.name),
    ["Sub", "Font-2.ttf", "Font-10.ttf"],
  );

  // Filter by cached family name auto-expands matching branch
  const { filtered, autoExpandIds } = filterFontTree(tree, "Noto Serif");
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].name, "Serif");
  assert.ok(autoExpandIds.has("dir:Serif"));
  assert.ok(autoExpandIds.has("dir:Serif/SourceHan"));

  const visible = flattenVisibleFontNodes(filtered, autoExpandIds);
  assert.equal(visible.length, 1);
  assert.equal(
    visible[0].relativePath,
    "Serif/SourceHan/NotoSerif-Regular.otf",
  );

  // Exporting metadata automatically excludes missing entries
  const statusMap = new Map([
    ["Sans/Inter-Regular.ttf", "verified"],
    ["Serif/SourceHan/NotoSerif-Regular.otf", "missing"],
  ]);
  const exported = buildDirectoryMetadata("MyFonts", parsed.entries, statusMap);
  assert.equal(exported.totalFonts, 1);
  assert.equal(exported.entries[0].relativePath, "Sans/Inter-Regular.ttf");
});

test("reconcileDirectoryChunked accurately detects verified, added, modified, and missing files", async () => {
  const cachedMetadata = {
    schemaVersion: 1,
    rootName: "Library",
    generatedAt: "2026-12-24T00:00:00.000Z",
    totalFonts: 3,
    entries: [
      {
        relativePath: "Sans/Same.ttf",
        fileName: "Same.ttf",
        fileSize: 100,
        lastModified: 1000,
        format: "ttf",
        familyName: "SameFamily",
      },
      {
        relativePath: "Sans/Changed.ttf",
        fileName: "Changed.ttf",
        fileSize: 200,
        lastModified: 2000,
        format: "ttf",
        familyName: "OldFamilyName",
      },
      {
        relativePath: "Old/Removed.otf",
        fileName: "Removed.otf",
        fileSize: 300,
        lastModified: 3000,
        format: "otf",
        familyName: "RemovedFamily",
      },
    ],
  };

  const makeFakeFile = (name, size, lastModified) => ({
    name,
    size,
    lastModified,
  });

  const progressEvents = [];
  const result = await reconcileDirectoryChunked({
    rootName: "Library",
    cachedMetadata,
    chunkSize: 1,
    realFiles: [
      {
        relativePath: "Sans/Same.ttf",
        file: makeFakeFile("Same.ttf", 100, 1000),
      },
      {
        relativePath: "Sans/Changed.ttf",
        file: makeFakeFile("Changed.ttf", 250, 2500),
      },
      {
        relativePath: "Mono/Added.woff2",
        file: makeFakeFile("Added.woff2", 400, 4000),
      },
    ],
    onProgress: (p) => progressEvents.push(p),
  });

  assert.equal(result.hasMetadataFile, true);
  assert.equal(result.hasDiff, true);
  assert.deepEqual(result.stats, {
    total: 4,
    verified: 1,
    added: 1,
    modified: 1,
    missing: 1,
  });
  assert.equal(result.statusByPath.get("Sans/Same.ttf"), "verified");
  assert.equal(
    result.entriesByPath.get("Sans/Same.ttf")?.familyName,
    "SameFamily",
  );
  assert.equal(result.statusByPath.get("Sans/Changed.ttf"), "modified");
  // Modified file clears stale cached summary
  assert.equal(
    result.entriesByPath.get("Sans/Changed.ttf")?.familyName,
    undefined,
  );
  assert.equal(result.statusByPath.get("Mono/Added.woff2"), "added");
  assert.equal(result.statusByPath.get("Old/Removed.otf"), "missing");
  assert.ok(progressEvents.some((p) => p.phase === "done"));
});

test("FontLruCache evicts least-recently-used entries while protecting pinned fonts", () => {
  const cache = new FontLruCache(2);
  const makeDoc = (id) => ({ id });

  cache.set("a", makeDoc("a"));
  cache.set("b", makeDoc("b"));
  // Access 'a' so 'b' becomes LRU
  assert.equal(cache.get("a")?.id, "a");
  cache.set("c", makeDoc("c"));
  assert.equal(cache.has("b"), false);
  assert.equal(cache.has("a"), true);
  assert.equal(cache.has("c"), true);

  // Pin 'a' (e.g. handed off to Typography), then add 'd' -> 'c' should be evicted instead of 'a'
  cache.pin("a");
  cache.set("d", makeDoc("d"));
  assert.equal(cache.has("a"), true);
  assert.equal(cache.has("c"), false);
  assert.equal(cache.has("d"), true);
});

test("loadFontFile rejects corrupted/spoofed fonts and empty files cleanly while allowing WOFF2 fallback", async () => {
  const plainTextBytes = new TextEncoder().encode("Hello, this is not a font!");
  assert.equal(detectFontMagicFormat(plainTextBytes.buffer), "unknown");

  const brokenFile = {
    name: "broken.ttf",
    size: plainTextBytes.byteLength,
    arrayBuffer: async () => plainTextBytes.buffer,
  };
  await assert.rejects(
    () => loadFontFile(brokenFile),
    /Corrupted or invalid font file "broken\.ttf"/,
  );

  const emptyFile = {
    name: "empty.otf",
    size: 0,
    arrayBuffer: async () => new ArrayBuffer(0),
  };
  await assert.rejects(() => loadFontFile(emptyFile), /empty \(0 bytes\)/);

  // Truncated/corrupted TTF header passes magic check but fails opentype.parse -> must throw
  const badTtfBytes = new Uint8Array([0x00, 0x01, 0x00, 0x00, 0xff, 0xff]);
  const badTtfFile = {
    name: "corrupt-header.ttf",
    size: badTtfBytes.byteLength,
    arrayBuffer: async () => badTtfBytes.buffer,
  };
  await assert.rejects(
    () => loadFontFile(badTtfFile),
    /Failed to parse font binary "corrupt-header\.ttf"/,
  );

  // Valid WOFF2 magic bytes still degrade gracefully without throwing
  const woff2Bytes = new Uint8Array([
    0x77, 0x4f, 0x46, 0x32, 0x00, 0x01, 0x00, 0x00,
  ]);
  const woff2File = {
    name: "valid.woff2",
    size: woff2Bytes.byteLength,
    arrayBuffer: async () => woff2Bytes.buffer,
  };
  const woff2Doc = await loadFontFile(woff2File);
  assert.equal(woff2Doc.format, "woff2");
  assert.equal(woff2Doc.vectorSupported, false);
});
