/**
 * @file Parser & runtime FontFace manager for Font Studio (/design/font-studio).
 * Strictly pure in-memory (ArrayBuffer + FontFace API, zero persistence, zero upload).
 *
 * 字体二进制解析与浏览器内存注册层：
 * 1. 通过原生 FontFace API 将本地字体注册到 document.fonts，供实时测试台与 Typography 联动使用；
 * 2. 通过 opentype.js 解析 name / OS/2 / head / hhea / fvar / GSUB / GPOS 与单字矢量路径；
 * 3. 对 CJK 大字库采用按需懒解析（getGlyphAt）与轻量摘要索引，避免主线程卡顿；
 * 4. 对 .woff2 提供优雅降级：仍可通过原生 FontFace 完成实时文本测试与 Typography 联动。
 */
import opentype from "opentype.js";
import type {
  FontAxisModel,
  FontDocument,
  FontFileFormat,
  FontGlyphBBox,
  FontGlyphModel,
  FontGlyphSummary,
  FontMetadata,
  FontMetrics,
  FontTableRow,
  FontTablesInspect,
  FontUnicodeBlock,
  GlyphPathCommand,
} from "../../types/fontStudio.ts";
import { AXIS_NAME_FALLBACK, matchUnicodeBlock } from "./featureMeta.ts";

/** Default safety limit for local font files (50 MB). */
export const MAX_FONT_FILE_SIZE_BYTES = 50 * 1024 * 1024;

const ACCEPTED_EXTENSIONS = new Set(["ttf", "otf", "woff", "woff2"]);

/** Track registered FontFace instances by FontDocument.id for deterministic cleanup. */
const runtimeFontFaceRegistry = new Map<string, FontFace>();

let fontIdCounter = 0;

function createShortId(): string {
  fontIdCounter += 1;
  const rand = Math.random().toString(36).slice(2, 6);
  return `${Date.now().toString(36).slice(-4)}${fontIdCounter.toString(36)}${rand}`;
}

/**
 * Detect font container format strictly from binary magic bytes.
 * Returns "unknown" if the file header does not match TTF, OTF, WOFF, or WOFF2.
 */
export function detectFontMagicFormat(buffer: ArrayBuffer): FontFileFormat {
  if (buffer.byteLength < 4) return "unknown";
  const view = new Uint8Array(buffer, 0, 4);
  const sig = String.fromCharCode(view[0], view[1], view[2], view[3]);
  if (sig === "wOF2") return "woff2";
  if (sig === "wOFF") return "woff";
  if (sig === "OTTO") return "otf";
  if (
    (view[0] === 0x00 &&
      view[1] === 0x01 &&
      view[2] === 0x00 &&
      view[3] === 0x00) ||
    sig === "true"
  ) {
    return "ttf";
  }
  return "unknown";
}

/**
 * Detect font container format from magic bytes with filename extension fallback.
 */
export function detectFontFormat(
  buffer: ArrayBuffer,
  fileName: string,
): FontFileFormat {
  const fromMagic = detectFontMagicFormat(buffer);
  if (fromMagic !== "unknown") return fromMagic;
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (ACCEPTED_EXTENSIONS.has(ext)) {
    return ext as FontFileFormat;
  }
  return "unknown";
}

function stripFileExtension(fileName: string): string {
  return fileName.replace(/\.(ttf|otf|woff2?|ttc)$/i, "") || fileName;
}

function pickLocalizedName(
  record?: Record<string, string> | string | null,
): string {
  if (!record) return "";
  if (typeof record === "string") return record.trim();
  const preferredKeys = ["en", "en-US", "zh", "zh-CN", "zh-Hans"];
  for (const key of preferredKeys) {
    const val = record[key];
    if (typeof val === "string" && val.trim()) return val.trim();
  }
  for (const val of Object.values(record)) {
    if (typeof val === "string" && val.trim()) return val.trim();
  }
  return "";
}

function stringifyTableVal(val: unknown): string {
  if (val === undefined || val === null) return "—";
  if (typeof val === "boolean") return val ? "true" : "false";
  if (typeof val === "number") return Number.isFinite(val) ? String(val) : "—";
  if (typeof val === "string") return val || "—";
  if (Array.isArray(val)) return val.join(", ");
  return String(val);
}

type RawOpenTypeFont = Omit<opentype.Font, "tables"> & {
  tables: {
    name?: Record<string, Record<string, string>>;
    os2?: Record<string, unknown>;
    head?: Record<string, unknown>;
    hhea?: Record<string, unknown>;
    post?: Record<string, unknown>;
    fvar?: {
      axes?: Array<{
        tag: string;
        name?: Record<string, string> | string;
        minValue: number;
        defaultValue: number;
        maxValue: number;
      }>;
    };
    gsub?: {
      features?: Array<{ tag: string }>;
    };
    gpos?: {
      features?: Array<{ tag: string }>;
    };
  };
};

function readNameField(names: Record<string, unknown>, field: string): string {
  const direct = names[field];
  if (direct) {
    const val = pickLocalizedName(direct as Record<string, string> | string);
    if (val) return val;
  }
  for (const platform of ["windows", "unicode", "macintosh"]) {
    const bucket = names[platform];
    if (bucket && typeof bucket === "object") {
      const entry = (bucket as Record<string, unknown>)[field];
      if (entry) {
        const val = pickLocalizedName(entry as Record<string, string> | string);
        if (val) return val;
      }
    }
  }
  return "";
}

function extractMetadata(
  font: RawOpenTypeFont,
  fallbackName: string,
): FontMetadata {
  const names = (font.names ?? {}) as unknown as Record<string, unknown>;
  const familyName =
    readNameField(names, "preferredFamily") ||
    readNameField(names, "fontFamily") ||
    fallbackName;
  const subfamilyName =
    readNameField(names, "preferredSubfamily") ||
    readNameField(names, "fontSubfamily") ||
    "Regular";
  const fullName =
    readNameField(names, "fullName") || `${familyName} ${subfamilyName}`.trim();
  const postScriptName = readNameField(names, "postScriptName") || familyName;
  const version = readNameField(names, "version") || "—";

  return {
    familyName,
    subfamilyName,
    fullName,
    postScriptName,
    version,
    designer: readNameField(names, "designer") || undefined,
    designerUrl: readNameField(names, "designerURL") || undefined,
    manufacturer: readNameField(names, "manufacturer") || undefined,
    manufacturerUrl: readNameField(names, "manufacturerURL") || undefined,
    copyright: readNameField(names, "copyright") || undefined,
    trademark: readNameField(names, "trademark") || undefined,
    description: readNameField(names, "description") || undefined,
    license: readNameField(names, "license") || undefined,
    licenseUrl: readNameField(names, "licenseURL") || undefined,
    sampleText: readNameField(names, "sampleText") || undefined,
  };
}

function extractMetrics(font: RawOpenTypeFont): FontMetrics {
  const os2 = font.tables?.os2;
  const hhea = font.tables?.hhea;
  const post = font.tables?.post;

  const numOrUndef = (v: unknown): number | undefined =>
    typeof v === "number" && Number.isFinite(v) ? v : undefined;

  const ascender =
    numOrUndef(hhea?.ascender) ??
    numOrUndef(os2?.sTypoAscender) ??
    font.ascender ??
    800;
  const descender =
    numOrUndef(hhea?.descender) ??
    numOrUndef(os2?.sTypoDescender) ??
    font.descender ??
    -200;
  const lineGap =
    numOrUndef(hhea?.lineGap) ?? numOrUndef(os2?.sTypoLineGap) ?? 0;

  return {
    unitsPerEm: font.unitsPerEm || 1000,
    ascender,
    descender,
    lineGap,
    capHeight: numOrUndef(os2?.sCapHeight),
    xHeight: numOrUndef(os2?.sxHeight),
    weightClass: numOrUndef(os2?.usWeightClass),
    widthClass: numOrUndef(os2?.usWidthClass),
    italicAngle: numOrUndef(post?.italicAngle),
    underlinePosition: numOrUndef(post?.underlinePosition),
    underlineThickness: numOrUndef(post?.underlineThickness),
    isFixedPitch: Boolean(post?.isFixedPitch),
    glyphCount: font.numGlyphs || 0,
  };
}

function extractAxes(font: RawOpenTypeFont): FontAxisModel[] {
  const rawAxes = font.tables?.fvar?.axes;
  if (!Array.isArray(rawAxes) || rawAxes.length === 0) return [];
  return rawAxes.map((axis) => {
    const tag = String(axis.tag || "");
    const fallback = AXIS_NAME_FALLBACK[tag]?.en ?? tag;
    return {
      tag,
      name: pickLocalizedName(axis.name) || fallback,
      minValue: Number(axis.minValue ?? 0),
      defaultValue: Number(axis.defaultValue ?? 0),
      maxValue: Number(axis.maxValue ?? 0),
    };
  });
}

function extractFeatures(font: RawOpenTypeFont): string[] {
  const tagSet = new Set<string>();
  const gsubFeatures = font.tables?.gsub?.features ?? [];
  const gposFeatures = font.tables?.gpos?.features ?? [];
  for (const feat of [...gsubFeatures, ...gposFeatures]) {
    if (feat && typeof feat.tag === "string" && feat.tag.trim()) {
      tagSet.add(feat.tag.trim());
    }
  }
  return Array.from(tagSet).sort();
}

function extractTablesInspect(
  font: RawOpenTypeFont,
  metadata: FontMetadata,
): FontTablesInspect {
  const nameRows: FontTableRow[] = [
    { key: "fontFamily", value: metadata.familyName },
    { key: "fontSubfamily", value: metadata.subfamilyName },
    { key: "fullName", value: metadata.fullName },
    { key: "postScriptName", value: metadata.postScriptName },
    { key: "version", value: metadata.version },
    ...(metadata.designer
      ? [{ key: "designer", value: metadata.designer }]
      : []),
    ...(metadata.manufacturer
      ? [{ key: "manufacturer", value: metadata.manufacturer }]
      : []),
    ...(metadata.copyright
      ? [{ key: "copyright", value: metadata.copyright }]
      : []),
    ...(metadata.license ? [{ key: "license", value: metadata.license }] : []),
    ...(metadata.licenseUrl
      ? [{ key: "licenseURL", value: metadata.licenseUrl }]
      : []),
    ...(metadata.trademark
      ? [{ key: "trademark", value: metadata.trademark }]
      : []),
  ];

  const os2 = font.tables?.os2 ?? {};
  const os2Keys = [
    "version",
    "xAvgCharWidth",
    "usWeightClass",
    "usWidthClass",
    "fsType",
    "sTypoAscender",
    "sTypoDescender",
    "sTypoLineGap",
    "usWinAscent",
    "usWinDescent",
    "sxHeight",
    "sCapHeight",
    "fsSelection",
  ];
  const os2Rows: FontTableRow[] = os2Keys
    .filter((k) => os2[k] !== undefined)
    .map((k) => ({ key: k, value: stringifyTableVal(os2[k]) }));

  const head = font.tables?.head ?? {};
  const headKeys = [
    "fontRevision",
    "unitsPerEm",
    "xMin",
    "yMin",
    "xMax",
    "yMax",
    "macStyle",
    "lowestRecPPEM",
    "indexToLocFormat",
  ];
  const headRows: FontTableRow[] = headKeys
    .filter((k) => head[k] !== undefined)
    .map((k) => ({ key: k, value: stringifyTableVal(head[k]) }));

  const hhea = font.tables?.hhea ?? {};
  const hheaKeys = [
    "ascender",
    "descender",
    "lineGap",
    "advanceWidthMax",
    "minLeftSideBearing",
    "minRightSideBearing",
    "xMaxExtent",
    "caretSlopeRise",
    "caretSlopeRun",
    "numberOfHMetrics",
  ];
  const hheaRows: FontTableRow[] = hheaKeys
    .filter((k) => hhea[k] !== undefined)
    .map((k) => ({ key: k, value: stringifyTableVal(hhea[k]) }));

  return {
    name: nameRows,
    os2: os2Rows,
    head: headRows,
    hhea: hheaRows,
  };
}

function computeBBoxFromCommands(commands: GlyphPathCommand[]): FontGlyphBBox {
  let x1 = Infinity;
  let y1 = Infinity;
  let x2 = -Infinity;
  let y2 = -Infinity;

  const visit = (x?: number, y?: number) => {
    if (typeof x === "number" && Number.isFinite(x)) {
      if (x < x1) x1 = x;
      if (x > x2) x2 = x;
    }
    if (typeof y === "number" && Number.isFinite(y)) {
      if (y < y1) y1 = y;
      if (y > y2) y2 = y;
    }
  };

  for (const cmd of commands) {
    visit(cmd.x, cmd.y);
    visit(cmd.x1, cmd.y1);
    visit(cmd.x2, cmd.y2);
  }

  if (!Number.isFinite(x1)) {
    return { x1: 0, y1: 0, x2: 0, y2: 0 };
  }
  return { x1, y1, x2, y2 };
}

function safeFromCodePoint(codepoint?: number): string {
  if (
    codepoint === undefined ||
    !Number.isInteger(codepoint) ||
    codepoint < 0 ||
    codepoint > 0x10ffff
  ) {
    return "";
  }
  try {
    return String.fromCodePoint(codepoint);
  } catch {
    return "";
  }
}

/**
 * Parse a local font ArrayBuffer into a unified FontDocument.
 * Does not touch DOM/FontFace directly — pure parser helper usable in unit tests too.
 */
export function parseFontBufferToDocument(params: {
  id: string;
  fileName: string;
  fileSize: number;
  buffer: ArrayBuffer;
  runtimeFamilyName: string;
}): FontDocument {
  const { id, fileName, fileSize, buffer, runtimeFamilyName } = params;
  const format = detectFontFormat(buffer, fileName);
  const baseName = stripFileExtension(fileName);

  // Graceful fallback for WOFF2 (browser FontFace still renders text & variable axes)
  if (format === "woff2") {
    return buildDegradedFontDocument({
      id,
      fileName,
      fileSize,
      format,
      runtimeFamilyName,
      familyName: baseName,
      parseNotice:
        "WOFF2 uses Brotli compression; browser-native FontFace preview & Typography handoff work normally, while binary table inspection & vector outlines require .ttf, .otf, or .woff.",
    });
  }

  let font: RawOpenTypeFont;
  try {
    font = opentype.parse(buffer) as unknown as RawOpenTypeFont;
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to parse font binary "${fileName}": ${reason}`, {
      cause: err,
    });
  }

  const metadata = extractMetadata(font, baseName);
  const metrics = extractMetrics(font);
  const axes = extractAxes(font);
  const features = extractFeatures(font);
  const tables = extractTablesInspect(font, metadata);

  // Build lightweight glyph index summaries without eagerly parsing outline paths
  const totalGlyphs = font.numGlyphs || 0;
  const summaries: FontGlyphSummary[] = new Array(totalGlyphs);
  const blockCounts = new Map<
    string,
    { def: ReturnType<typeof matchUnicodeBlock>; count: number }
  >();
  let otherCount = 0;

  for (let i = 0; i < totalGlyphs; i += 1) {
    const rawGlyph = font.glyphs.get(i);
    const unicode =
      typeof rawGlyph.unicode === "number" && Number.isFinite(rawGlyph.unicode)
        ? rawGlyph.unicode
        : undefined;
    const name = rawGlyph.name || `gid${i}`;
    const char = safeFromCodePoint(unicode);
    summaries[i] = { index: i, name, unicode, char };

    if (unicode !== undefined) {
      const block = matchUnicodeBlock(unicode);
      if (block) {
        const prev = blockCounts.get(block.id);
        if (prev) {
          prev.count += 1;
        } else {
          blockCounts.set(block.id, { def: block, count: 1 });
        }
      } else {
        otherCount += 1;
      }
    }
  }

  const unicodeBlocks: FontUnicodeBlock[] = [];
  for (const entry of blockCounts.values()) {
    if (entry.def && entry.count > 0) {
      unicodeBlocks.push({
        id: entry.def.id,
        label: entry.def.label,
        labelZh: entry.def.labelZh,
        start: entry.def.start,
        end: entry.def.end,
        count: entry.count,
      });
    }
  }
  unicodeBlocks.sort((a, b) => a.start - b.start);
  if (otherCount > 0) {
    unicodeBlocks.push({
      id: "other",
      label: "Other Unicode",
      labelZh: "其他 Unicode 字符",
      start: 0,
      end: 0x10ffff,
      count: otherCount,
    });
  }

  // Lazy glyph outline cache (bounded LRU-like map for smooth browsing of huge CJK fonts)
  const glyphCache = new Map<number, FontGlyphModel>();
  const MAX_CACHE = 400;

  const getGlyphSummaryAt = (index: number): FontGlyphSummary | null => {
    if (index < 0 || index >= totalGlyphs) return null;
    return summaries[index] ?? null;
  };

  const getGlyphAt = (index: number): FontGlyphModel | null => {
    if (index < 0 || index >= totalGlyphs) return null;
    const cached = glyphCache.get(index);
    if (cached) return cached;

    const rawGlyph = font.glyphs.get(index);
    if (!rawGlyph) return null;

    const rawCommands = rawGlyph.path?.commands ?? [];
    const commands: GlyphPathCommand[] = rawCommands.map((cmd) => {
      switch (cmd.type) {
        case "M":
        case "L":
          return { type: cmd.type, x: cmd.x, y: cmd.y };
        case "Q":
          return {
            type: "Q",
            x1: cmd.x1,
            y1: cmd.y1,
            x: cmd.x,
            y: cmd.y,
          };
        case "C":
          return {
            type: "C",
            x1: cmd.x1,
            y1: cmd.y1,
            x2: cmd.x2,
            y2: cmd.y2,
            x: cmd.x,
            y: cmd.y,
          };
        default:
          return { type: "Z" };
      }
    });

    let bbox: FontGlyphBBox;
    try {
      const gb = rawGlyph.getBoundingBox();
      if (
        Number.isFinite(gb.x1) &&
        Number.isFinite(gb.y1) &&
        Number.isFinite(gb.x2) &&
        Number.isFinite(gb.y2)
      ) {
        bbox = { x1: gb.x1, y1: gb.y1, x2: gb.x2, y2: gb.y2 };
      } else {
        bbox = computeBBoxFromCommands(commands);
      }
    } catch {
      bbox = computeBBoxFromCommands(commands);
    }

    const advanceWidth =
      typeof rawGlyph.advanceWidth === "number" &&
      Number.isFinite(rawGlyph.advanceWidth)
        ? rawGlyph.advanceWidth
        : 0;
    const leftSideBearing =
      typeof rawGlyph.leftSideBearing === "number" &&
      Number.isFinite(rawGlyph.leftSideBearing)
        ? rawGlyph.leftSideBearing
        : Math.round(bbox.x1);
    const rightSideBearing = Math.round(advanceWidth - bbox.x2);

    const unicode =
      typeof rawGlyph.unicode === "number" && Number.isFinite(rawGlyph.unicode)
        ? rawGlyph.unicode
        : undefined;
    const unicodes = Array.isArray(rawGlyph.unicodes)
      ? rawGlyph.unicodes.filter((u) => typeof u === "number")
      : unicode !== undefined
        ? [unicode]
        : [];

    const model: FontGlyphModel = {
      index,
      name: rawGlyph.name || `gid${index}`,
      unicode,
      unicodes,
      char: safeFromCodePoint(unicode),
      advanceWidth,
      leftSideBearing,
      rightSideBearing,
      bbox,
      commands,
    };

    if (glyphCache.size >= MAX_CACHE) {
      const oldestKey = glyphCache.keys().next().value;
      if (oldestKey !== undefined) glyphCache.delete(oldestKey);
    }
    glyphCache.set(index, model);
    return model;
  };

  const searchGlyphs = (query: string, blockId?: string): number[] => {
    const trimmed = query.trim();
    const lower = trimmed.toLowerCase();
    const hexMatch = lower.match(/^(?:u\+|0x)?([0-9a-f]{4,6})$/i);
    const targetCodepoint = hexMatch ? parseInt(hexMatch[1], 16) : null;
    const exactSingleChar =
      trimmed.length > 0 && Array.from(trimmed).length === 1
        ? trimmed.codePointAt(0)
        : null;

    const results: number[] = [];
    for (let i = 0; i < totalGlyphs; i += 1) {
      const item = summaries[i];
      if (!item) continue;

      if (blockId && blockId !== "all") {
        if (item.unicode === undefined) continue;
        const matchedBlock = matchUnicodeBlock(item.unicode);
        if (blockId === "other") {
          if (matchedBlock) continue;
        } else if (!matchedBlock || matchedBlock.id !== blockId) {
          continue;
        }
      }

      if (trimmed) {
        const matchesChar =
          exactSingleChar !== null && item.unicode === exactSingleChar;
        const matchesHex =
          targetCodepoint !== null && item.unicode === targetCodepoint;
        const matchesName = item.name.toLowerCase().includes(lower);
        const matchesIndex = lower === String(item.index);
        if (!matchesChar && !matchesHex && !matchesName && !matchesIndex) {
          continue;
        }
      }

      results.push(i);
    }
    return results;
  };

  return {
    id,
    fileName,
    fileSize,
    format,
    runtimeFamilyName,
    vectorSupported: true,
    metadata,
    metrics,
    axes,
    features,
    unicodeBlocks,
    tables,
    getGlyphSummaryAt,
    getGlyphAt,
    searchGlyphs,
  };
}

function buildDegradedFontDocument(params: {
  id: string;
  fileName: string;
  fileSize: number;
  format: FontFileFormat;
  runtimeFamilyName: string;
  familyName: string;
  parseNotice: string;
}): FontDocument {
  const {
    id,
    fileName,
    fileSize,
    format,
    runtimeFamilyName,
    familyName,
    parseNotice,
  } = params;
  return {
    id,
    fileName,
    fileSize,
    format,
    runtimeFamilyName,
    vectorSupported: false,
    parseNotice,
    metadata: {
      familyName,
      subfamilyName: "—",
      fullName: familyName,
      postScriptName: familyName,
      version: "—",
    },
    metrics: {
      unitsPerEm: 1000,
      ascender: 800,
      descender: -200,
      lineGap: 0,
      glyphCount: 0,
    },
    axes: [],
    features: [],
    unicodeBlocks: [],
    tables: {
      name: [{ key: "fontFamily", value: familyName }],
      os2: [],
      head: [],
      hhea: [],
    },
    getGlyphSummaryAt: () => null,
    getGlyphAt: () => null,
    searchGlyphs: () => [],
  };
}

/**
 * Load a local File into browser memory (FontFace API + opentype.js parser).
 * Throws a descriptive Error if the file exceeds size limits or fails to load.
 */
export async function loadFontFile(file: File): Promise<FontDocument> {
  if (file.size === 0) {
    throw new Error(`File "${file.name}" is empty (0 bytes).`);
  }
  if (file.size > MAX_FONT_FILE_SIZE_BYTES) {
    throw new Error(
      `File "${file.name}" exceeds the ${Math.round(MAX_FONT_FILE_SIZE_BYTES / (1024 * 1024))}MB safety limit.`,
    );
  }

  let buffer: ArrayBuffer;
  try {
    buffer = await file.arrayBuffer();
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new Error(`Unable to read file "${file.name}": ${reason}`, {
      cause: err,
    });
  }

  const magicFormat = detectFontMagicFormat(buffer);
  if (magicFormat === "unknown") {
    throw new Error(
      `Corrupted or invalid font file "${file.name}" (unrecognized font header).`,
    );
  }

  const shortId = createShortId();
  const id = `font-${shortId}`;
  const runtimeFamilyName = `font-studio-${shortId}`;

  // Register with browser native FontFace API for live rendering & Typography handoff
  if (
    typeof FontFace !== "undefined" &&
    typeof document !== "undefined" &&
    document.fonts
  ) {
    try {
      const face = new FontFace(runtimeFamilyName, buffer.slice(0));
      const loadedFace = await face.load();
      document.fonts.add(loadedFace);
      runtimeFontFaceRegistry.set(id, loadedFace);
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      throw new Error(
        `Browser failed to decode font "${file.name}": ${reason}`,
        {
          cause: err,
        },
      );
    }
  }

  try {
    return parseFontBufferToDocument({
      id,
      fileName: file.name,
      fileSize: file.size,
      buffer,
      runtimeFamilyName,
    });
  } catch (err) {
    // Clean up FontFace if binary table parsing failed for TTF/OTF/WOFF
    unregisterFontDocument({ id });
    throw err;
  }
}

/**
 * Unregister a FontDocument's runtime FontFace from document.fonts to free memory.
 * Call when the user explicitly removes a loaded font from Font Studio.
 */
export function unregisterFontDocument(doc: Pick<FontDocument, "id">): void {
  const face = runtimeFontFaceRegistry.get(doc.id);
  if (face && typeof document !== "undefined" && document.fonts) {
    document.fonts.delete(face);
  }
  runtimeFontFaceRegistry.delete(doc.id);
}

/**
 * Format bytes into human-readable KB / MB string.
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Lightweight LRU cache for parsed FontDocuments (default capacity: 12).
 * Automatically unregisters least-recently-used FontFace instances from document.fonts
 * while protecting pinned fonts (e.g. handed off to Typography Lab).
 */
export class FontLruCache {
  private readonly capacity: number;
  private readonly cache = new Map<string, FontDocument>();
  private readonly pinnedKeys = new Set<string>();

  constructor(capacity = 12) {
    this.capacity = Math.max(1, capacity);
  }

  get size(): number {
    return this.cache.size;
  }

  has(key: string): boolean {
    return this.cache.has(key);
  }

  get(key: string): FontDocument | undefined {
    const doc = this.cache.get(key);
    if (!doc) return undefined;
    // Refresh recency
    this.cache.delete(key);
    this.cache.set(key, doc);
    return doc;
  }

  set(key: string, doc: FontDocument): void {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    }
    this.cache.set(key, doc);
    this.evictIfNeeded();
  }

  pin(key: string): void {
    this.pinnedKeys.add(key);
  }

  delete(key: string): void {
    const doc = this.cache.get(key);
    if (doc && !this.pinnedKeys.has(key)) {
      unregisterFontDocument(doc);
    }
    this.cache.delete(key);
  }

  clear(): void {
    for (const [key, doc] of this.cache.entries()) {
      if (!this.pinnedKeys.has(key)) {
        unregisterFontDocument(doc);
      }
    }
    this.cache.clear();
  }

  private evictIfNeeded(): void {
    while (this.cache.size > this.capacity) {
      let evictedKey: string | undefined;
      for (const candidateKey of this.cache.keys()) {
        if (!this.pinnedKeys.has(candidateKey)) {
          evictedKey = candidateKey;
          break;
        }
      }
      if (!evictedKey) break;
      const evictedDoc = this.cache.get(evictedKey);
      this.cache.delete(evictedKey);
      if (evictedDoc) {
        unregisterFontDocument(evictedDoc);
      }
    }
  }
}

export const fontDocumentLruCache = new FontLruCache(12);
