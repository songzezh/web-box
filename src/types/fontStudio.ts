/**
 * @file Unified in-memory domain model for Font Studio (/design/font-studio).
 * Decouples binary parser output (Parser) from the vector canvas renderer (GlyphCanvas)
 * and UI workbench, reserving clean extension seams for future editing (Undo/Redo,
 * anchor dragging, and font binary serialization).
 *
 * 字体工坊统一内存领域模型：将底层解析层与矢量画布渲染层、UI 彻底解耦，
 * 为二期字体设计器（命令栈、锚点编辑、序列化导出）预留演进接口。
 */

export interface GlyphPathCommand {
  type: "M" | "L" | "Q" | "C" | "Z";
  x?: number;
  y?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
}

export interface FontGlyphBBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface FontGlyphModel {
  index: number;
  name: string;
  unicode?: number;
  unicodes: number[];
  char: string;
  advanceWidth: number;
  leftSideBearing: number;
  rightSideBearing: number;
  bbox: FontGlyphBBox;
  /** Unified vector commands in font units (Y-up); editable in Phase 2 */
  commands: GlyphPathCommand[];
}

export interface FontAxisModel {
  /** 4-character OpenType axis tag, e.g. 'wght', 'wdth', 'slnt', 'opsz' */
  tag: string;
  name: string;
  minValue: number;
  defaultValue: number;
  maxValue: number;
}

export interface FontUnicodeBlock {
  id: string;
  label: string;
  labelZh: string;
  start: number;
  end: number;
  count: number;
}

export interface FontMetadata {
  familyName: string;
  subfamilyName: string;
  fullName: string;
  postScriptName: string;
  version: string;
  designer?: string;
  designerUrl?: string;
  manufacturer?: string;
  manufacturerUrl?: string;
  copyright?: string;
  trademark?: string;
  description?: string;
  license?: string;
  licenseUrl?: string;
  sampleText?: string;
}

export interface FontMetrics {
  unitsPerEm: number;
  ascender: number;
  descender: number;
  lineGap: number;
  capHeight?: number;
  xHeight?: number;
  weightClass?: number;
  widthClass?: number;
  italicAngle?: number;
  underlinePosition?: number;
  underlineThickness?: number;
  isFixedPitch?: boolean;
  glyphCount: number;
}

export interface FontTableRow {
  key: string;
  value: string;
}

export interface FontTablesInspect {
  name: FontTableRow[];
  os2: FontTableRow[];
  head: FontTableRow[];
  hhea: FontTableRow[];
}

export type FontFileFormat = "ttf" | "otf" | "woff" | "woff2" | "unknown";

export type FontStudioViewTab = "tester" | "glyphs" | "inspector" | "tables";

export interface FontGlyphSummary {
  index: number;
  name: string;
  unicode?: number;
  char: string;
}

export interface FontDocument {
  id: string;
  fileName: string;
  fileSize: number;
  format: FontFileFormat;
  /** Unique safe CSS font-family name registered in document.fonts */
  runtimeFamilyName: string;
  /** True when binary tables & glyph outlines were parsed (false for WOFF2 fallback) */
  vectorSupported: boolean;
  /** Optional hint explaining degraded capabilities (e.g. WOFF2 fallback) */
  parseNotice?: string;
  metadata: FontMetadata;
  metrics: FontMetrics;
  axes: FontAxisModel[];
  /** OpenType GSUB/GPOS feature tags, e.g. ['liga', 'kern', 'tnum', 'smcp'] */
  features: string[];
  unicodeBlocks: FontUnicodeBlock[];
  tables: FontTablesInspect;
  /** Lightweight glyph header lookup for fast grid pagination without parsing outlines */
  getGlyphSummaryAt: (index: number) => FontGlyphSummary | null;
  /** Lazy-loaded single-glyph vector model (prevents main-thread stall on 20k+ CJK fonts) */
  getGlyphAt: (index: number) => FontGlyphModel | null;
  /** Returns matching glyph indices filtered by query string and/or Unicode block ID */
  searchGlyphs: (query: string, blockId?: string) => number[];
}

/**
 * Pure in-memory handoff state sent from Font Studio -> /design/typography.
 */
export interface FontStudioToTypographyState {
  source: "font-studio";
  fontFamily: string;
  displayName: string;
  isMonoHint?: boolean;
}

/**
 * Directory metadata index schema (font-studio.meta.json) and nested tree model.
 */
export const FONT_STUDIO_META_FILENAME = "font-studio.meta.json";
export const FONT_STUDIO_META_VERSION = 1;

export type FontSyncStatus =
  | "cached"
  | "verified"
  | "added"
  | "modified"
  | "missing";

export interface FontNodeLoadError {
  status: "error";
  reason: string;
}

export interface FontMetaEntry {
  /** Normalized '/' separated relative path, e.g. "Sans/Inter-Regular.ttf" */
  relativePath: string;
  fileName: string;
  fileSize: number;
  lastModified: number;
  format: FontFileFormat;
  /** Lightweight summary populated once parsed or loaded from metadata file */
  familyName?: string;
  subfamilyName?: string;
  glyphCount?: number;
  isVariable?: boolean;
  axesTags?: string[];
}

export interface FontDirectoryMetadata {
  schemaVersion: number;
  rootName: string;
  generatedAt: string;
  totalFonts: number;
  entries: FontMetaEntry[];
}

export interface FontTreeNode {
  id: string;
  name: string;
  relativePath: string;
  type: "directory" | "font";
  children?: FontTreeNode[];
  /** Recursive count of font files inside this directory */
  fontCount?: number;
  entry?: FontMetaEntry;
  /** Lazily read real File handle (only present for real scanned/selected files) */
  fileRef?: File;
  syncStatus?: FontSyncStatus;
}

export interface DirectoryScanProgress {
  phase: "collecting" | "verifying" | "done" | "cancelled";
  scanned: number;
  total: number;
  added: number;
  modified: number;
  missing: number;
  verified: number;
}

export interface DirectorySyncResult {
  rootName: string;
  tree: FontTreeNode[];
  entriesByPath: Map<string, FontMetaEntry>;
  filesByPath: Map<string, File>;
  statusByPath: Map<string, FontSyncStatus>;
  hasMetadataFile: boolean;
  hasDiff: boolean;
  stats: {
    total: number;
    verified: number;
    added: number;
    modified: number;
    missing: number;
  };
}
