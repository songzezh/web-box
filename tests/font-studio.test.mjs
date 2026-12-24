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
  detectFontFormat,
  formatFileSize,
  parseFontBufferToDocument,
} from "../src/utils/fontStudio/fontParser.ts";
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
