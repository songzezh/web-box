/**
 * @file Pure functions for converting FontGlyphModel vector commands into SVG paths,
 * standalone SVG documents, and structured JSON metadata summaries.
 *
 * 单字矢量 SVG 导出工具：将字体坐标系（Y 轴向上）转换为标准 SVG 坐标系（Y 轴向下），
 * 生成标准 <path d="..." /> 字符串与独立可打开的 <svg> 文件代码。
 */
import type {
  FontDocument,
  FontGlyphModel,
  FontMetrics,
  GlyphPathCommand,
} from "../../types/fontStudio.ts";

export interface SvgPathOptions {
  /** Flip Y axis from font space (Y-up) to SVG space (Y-down). Default: true */
  flipY?: boolean;
  /** Vertical origin offset applied when flipY is true: ySvg = yOffset - yFont. Default: 0 */
  yOffset?: number;
  /** Decimal precision for coordinates. Default: 2 */
  precision?: number;
}

export interface StandaloneSvgOptions {
  /** Fill color for the exported glyph path. Default: "currentColor" */
  fill?: string;
  /** Extra margin in font units around the glyph/metrics bounds. Default: 64 */
  padding?: number;
  /** Decimal precision for coordinates. Default: 2 */
  precision?: number;
}

function roundNum(value: number, precision: number): string {
  if (!Number.isFinite(value)) return "0";
  const factor = 10 ** precision;
  const rounded = Math.round(value * factor) / factor;
  // Normalize -0 to 0
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

/**
 * Convert unified GlyphPathCommand[] into an SVG path `d` attribute string.
 */
export function glyphCommandsToSvgPath(
  commands: readonly GlyphPathCommand[],
  options: SvgPathOptions = {},
): string {
  const { flipY = true, yOffset = 0, precision = 2 } = options;
  const tx = (x = 0) => roundNum(x, precision);
  const ty = (y = 0) => roundNum(flipY ? yOffset - y : y, precision);

  const parts: string[] = [];
  for (const cmd of commands) {
    switch (cmd.type) {
      case "M":
        parts.push(`M${tx(cmd.x)} ${ty(cmd.y)}`);
        break;
      case "L":
        parts.push(`L${tx(cmd.x)} ${ty(cmd.y)}`);
        break;
      case "Q":
        parts.push(`Q${tx(cmd.x1)} ${ty(cmd.y1)} ${tx(cmd.x)} ${ty(cmd.y)}`);
        break;
      case "C":
        parts.push(
          `C${tx(cmd.x1)} ${ty(cmd.y1)} ${tx(cmd.x2)} ${ty(cmd.y2)} ${tx(cmd.x)} ${ty(cmd.y)}`,
        );
        break;
      case "Z":
        parts.push("Z");
        break;
    }
  }
  return parts.join(" ");
}

/**
 * Compute an unclipped SVG viewBox and Y-flip baseline offset for a glyph.
 */
export function computeGlyphSvgBounds(
  glyph: Pick<FontGlyphModel, "advanceWidth" | "bbox">,
  metrics: Pick<FontMetrics, "ascender" | "descender" | "unitsPerEm">,
  padding = 64,
): {
  minX: number;
  minY: number;
  width: number;
  height: number;
  yOffset: number;
} {
  const safeAsc = Number.isFinite(metrics.ascender)
    ? metrics.ascender
    : Math.round((metrics.unitsPerEm || 1000) * 0.8);
  const safeDesc = Number.isFinite(metrics.descender)
    ? metrics.descender
    : -Math.round((metrics.unitsPerEm || 1000) * 0.2);

  const x1 = Math.min(0, glyph.bbox.x1);
  const x2 = Math.max(glyph.advanceWidth || 0, glyph.bbox.x2, x1 + 100);
  const topY = Math.max(safeAsc, glyph.bbox.y2);
  const bottomY = Math.min(safeDesc, glyph.bbox.y1);

  const minX = Math.floor(x1 - padding);
  const maxX = Math.ceil(x2 + padding);
  const topWithPad = Math.ceil(topY + padding);
  const bottomWithPad = Math.floor(bottomY - padding);

  return {
    minX,
    minY: 0,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, topWithPad - bottomWithPad),
    yOffset: topWithPad,
  };
}

/**
 * Export a single glyph as a standalone, browser-openable SVG markup string.
 */
export function exportGlyphToStandaloneSvg(
  glyph: FontGlyphModel,
  metrics: Pick<FontMetrics, "ascender" | "descender" | "unitsPerEm">,
  options: StandaloneSvgOptions = {},
): string {
  const { fill = "currentColor", padding = 64, precision = 2 } = options;
  const bounds = computeGlyphSvgBounds(glyph, metrics, padding);
  const d = glyphCommandsToSvgPath(glyph.commands, {
    flipY: true,
    yOffset: bounds.yOffset,
    precision,
  });

  const safeTitle = escapeXml(
    glyph.unicode !== undefined
      ? `${glyph.name} (U+${glyph.unicode.toString(16).toUpperCase().padStart(4, "0")})`
      : glyph.name || `glyph-${glyph.index}`,
  );

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.height}" fill="${escapeXml(fill)}">`,
    `  <title>${safeTitle}</title>`,
    `  <path d="${d}" />`,
    `</svg>`,
  ].join("\n");
}

/**
 * Format a Unicode codepoint as U+XXXX (at least 4 uppercase hex digits).
 */
export function formatUnicodeHex(unicode?: number): string {
  if (unicode === undefined || !Number.isFinite(unicode) || unicode < 0) {
    return "—";
  }
  return `U+${unicode.toString(16).toUpperCase().padStart(4, "0")}`;
}

/**
 * Build a sanitized filename for downloading a single glyph SVG.
 */
export function buildGlyphSvgFilename(
  familyName: string,
  glyph: Pick<FontGlyphModel, "index" | "name" | "unicode">,
): string {
  const slugFamily =
    familyName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "font";
  const glyphPart =
    glyph.unicode !== undefined
      ? `u${glyph.unicode.toString(16).toUpperCase().padStart(4, "0")}`
      : (glyph.name || `gid-${glyph.index}`).replace(/[^a-zA-Z0-9_-]+/g, "_");
  return `${slugFamily}-${glyphPart}.svg`;
}

/**
 * Serialize a FontDocument's metadata, metrics, axes, features, and tables to pretty JSON.
 */
export function exportFontSummaryJson(doc: FontDocument): string {
  return JSON.stringify(
    {
      fileName: doc.fileName,
      fileSize: doc.fileSize,
      format: doc.format,
      vectorSupported: doc.vectorSupported,
      metadata: doc.metadata,
      metrics: doc.metrics,
      axes: doc.axes,
      features: doc.features,
      tables: doc.tables,
    },
    null,
    2,
  );
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
