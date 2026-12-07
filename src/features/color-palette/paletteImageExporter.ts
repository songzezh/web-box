/**
 * @file Zero-dependency HTML5 Canvas 2D palette card image renderer & exporter.
 * Draws high-DPI (2x default) PNG cards in two visual layouts:
 * - `standard`: clean light/dark surface card with adaptive single/multi-row swatches.
 * - `primary-bg`: full-bleed primary color canvas with WCAG-adaptive text/dividers,
 *   active primary spotlight, and anti-blend bordered swatch matrix.
 *
 * 零依赖原生 Canvas 2D 高清色卡图片渲染与导出引擎：支持「标准信息卡」与「主色背景」双版式、2x 高清绘制、单行/多行网格自适应、WCAG 对比度自动适配、中英文文本换行截断及 PNG 下载/剪贴板复制。
 */
import {
  DEFAULT_BASE_COLOR,
  getContrastRatio,
  getReadableTextColor,
  hexToHsl,
  hexToRgb,
  normalizeHex,
} from "./colorMath.ts";
import { slugifyPaletteId } from "./paletteBuilder.ts";

export interface PaletteImageColor {
  hex: string;
  name?: string;
}

export interface PaletteImageInput {
  id?: string;
  name: string;
  categoryLabel?: string;
  description?: string;
  colors: readonly PaletteImageColor[];
  countLabel?: string;
  brandLabel?: string;
  primaryBadgeLabel?: string;
}

export type PaletteImageTheme = "light" | "dark";
export type PaletteImageLayoutMode = "standard" | "primary-bg";

export interface PaletteImageOptions {
  layout?: PaletteImageLayoutMode;
  primaryColorIndex?: number;
  theme?: PaletteImageTheme;
  showDetails?: boolean;
  scale?: number;
  logicalWidth?: number;
}

export interface PrimaryBgThemeTokens {
  primaryHex: string;
  isDark: boolean;
  titleColor: string;
  descColor: string;
  mutedColor: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  dividerColor: string;
  swatchStroke: string;
  primarySwatchStroke: string;
  infoPanelBg: string;
  infoPanelTitle: string;
  infoPanelMuted: string;
  bgChipBg: string;
  bgChipText: string;
}

export interface SwatchRectLayout {
  index: number;
  row: number;
  col: number;
  x: number;
  y: number;
  width: number;
  height: number;
  colorHeight: number;
  infoHeight: number;
}

export interface PaletteImageLayout {
  layoutMode: PaletteImageLayoutMode;
  primaryColorIndex: number;
  logicalWidth: number;
  logicalHeight: number;
  scale: number;
  pixelWidth: number;
  pixelHeight: number;
  padding: number;
  columns: number;
  rows: number;
  hasAnyColorName: boolean;
  showDetails: boolean;
  headerY: number;
  descriptionY: number;
  descriptionLineCount: number;
  gridY: number;
  footerY: number;
  swatches: SwatchRectLayout[];
}

export type CopyImageResult = "copied" | "unsupported" | "failed";

const DEFAULT_LOGICAL_WIDTH = 1080;
const DEFAULT_SCALE = 2;
const OUTER_PADDING = 44;
const PRIMARY_BG_PADDING = 52;
const CARD_GAP = 14;
const CARD_RADIUS = 8;
const OUTER_RADIUS = 12;

const SANS_FONT_STACK =
  'system-ui, -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Segoe UI", sans-serif';
const MONO_FONT_STACK =
  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace';

interface CanvasThemeTokens {
  canvasBg: string;
  cardBg: string;
  cardBorder: string;
  swatchInfoBg: string;
  swatchHairline: string;
  titleColor: string;
  descColor: string;
  mutedColor: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  dividerColor: string;
}

const THEME_TOKENS: Record<PaletteImageTheme, CanvasThemeTokens> = {
  light: {
    canvasBg: "#F7F7F5",
    cardBg: "#FFFFFF",
    cardBorder: "#E5E5E0",
    swatchInfoBg: "#FFFFFF",
    swatchHairline: "rgba(17, 24, 39, 0.14)",
    titleColor: "#141413",
    descColor: "#57534E",
    mutedColor: "#78716C",
    badgeBg: "#F3F2EE",
    badgeBorder: "#E2E0D8",
    badgeText: "#44403C",
    dividerColor: "#E7E5E0",
  },
  dark: {
    canvasBg: "#111214",
    cardBg: "#18191D",
    cardBorder: "#2A2C32",
    swatchInfoBg: "#1C1E24",
    swatchHairline: "rgba(255, 255, 255, 0.18)",
    titleColor: "#F5F5F4",
    descColor: "#A8A29E",
    mutedColor: "#78716C",
    badgeBg: "#25272E",
    badgeBorder: "#343741",
    badgeText: "#D6D3D1",
    dividerColor: "#2A2C32",
  },
};

export function formatRgbLabel(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  return `RGB(${r}, ${g}, ${b})`;
}

export function formatHslLabel(hex: string): string {
  const { h, s, l } = hexToHsl(hex);
  return `HSL(${h}°, ${s}%, ${l}%)`;
}

export function clampPrimaryColorIndex(
  index: number | undefined,
  colorCount: number,
): number {
  const safeCount = Math.max(1, colorCount);
  if (typeof index !== "number" || !Number.isFinite(index)) return 0;
  return Math.min(safeCount - 1, Math.max(0, Math.floor(index)));
}

/**
 * Derive high-contrast foreground, divider, badge, and anti-blend stroke tokens for
 * the `primary-bg` layout based on the primary background color's WCAG luminance.
 *
 * 基于主背景色的 WCAG 相对亮度，自动推导高对比文字、分割线、磨砂信息条及防融合描边配色。
 */
export function resolvePrimaryBgTokens(
  primaryHex: string,
): PrimaryBgThemeTokens {
  const normalized = normalizeHex(primaryHex) ?? DEFAULT_BASE_COLOR;
  const isDark = getReadableTextColor(normalized) === "#FFFFFF";

  if (isDark) {
    return {
      primaryHex: normalized,
      isDark: true,
      titleColor: "#FFFFFF",
      descColor: "rgba(255, 255, 255, 0.84)",
      mutedColor: "rgba(255, 255, 255, 0.68)",
      badgeBg: "rgba(255, 255, 255, 0.14)",
      badgeBorder: "rgba(255, 255, 255, 0.34)",
      badgeText: "#FFFFFF",
      dividerColor: "rgba(255, 255, 255, 0.24)",
      swatchStroke: "rgba(255, 255, 255, 0.28)",
      primarySwatchStroke: "rgba(255, 255, 255, 0.9)",
      infoPanelBg: "rgba(12, 14, 18, 0.42)",
      infoPanelTitle: "#FFFFFF",
      infoPanelMuted: "rgba(255, 255, 255, 0.8)",
      bgChipBg: "rgba(255, 255, 255, 0.92)",
      bgChipText: "#141413",
    };
  }

  return {
    primaryHex: normalized,
    isDark: false,
    titleColor: "#141413",
    descColor: "rgba(20, 20, 19, 0.78)",
    mutedColor: "rgba(20, 20, 19, 0.6)",
    badgeBg: "rgba(20, 20, 19, 0.08)",
    badgeBorder: "rgba(20, 20, 19, 0.24)",
    badgeText: "#1C1917",
    dividerColor: "rgba(20, 20, 19, 0.18)",
    swatchStroke: "rgba(20, 20, 19, 0.18)",
    primarySwatchStroke: "rgba(20, 20, 19, 0.76)",
    infoPanelBg: "rgba(255, 255, 255, 0.78)",
    infoPanelTitle: "#141413",
    infoPanelMuted: "rgba(20, 20, 19, 0.68)",
    bgChipBg: "rgba(20, 20, 19, 0.86)",
    bgChipText: "#FFFFFF",
  };
}

/**
 * Derive a safe download filename:
 * - `standard`: `${idOrName}-palette.png`
 * - `primary-bg`: `${idOrName}-primary-palette.png`
 *
 * 规范化导出的 PNG 文件名，并区分标准信息卡与主色背景版式。
 */
export function getPaletteImageFileName(
  input: Pick<PaletteImageInput, "id" | "name">,
  layout: PaletteImageLayoutMode = "standard",
): string {
  const suffix = layout === "primary-bg" ? "-primary-palette.png" : "-palette.png";
  const idSlug = input.id ? slugifyPaletteId(input.id) : "";
  if (idSlug) {
    const base = idSlug.replace(/-palette$/, "");
    return `${base || idSlug}${suffix}`;
  }
  const asciiSlug = slugifyPaletteId(input.name);
  if (asciiSlug) {
    const base = asciiSlug.replace(/-palette$/, "");
    return `${base || asciiSlug}${suffix}`;
  }
  const safeUnicode = input.name
    .trim()
    .replace(/[\\/:*?"<>|\s]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `${safeUnicode || "color"}${suffix}`;
}

/**
 * Compute adaptive grid column count: 1..6 colors render in a single horizontal row;
 * >6 colors wrap into balanced multi-row grids (up to 4 columns) to keep labels crisp.
 *
 * 计算自适应列数：1～6 色水平单行等宽排布；超过 6 色自动折为最多 4 列的多行网格，避免文字挤压。
 */
export function resolveGridColumns(colorCount: number): number {
  const safeCount = Math.max(1, colorCount);
  if (safeCount <= 6) return safeCount;
  const rows = Math.ceil(safeCount / 4);
  return Math.min(4, Math.ceil(safeCount / rows));
}

/**
 * Character- and word-aware text wrapping with ellipsis truncation on the final line.
 * Accepts a custom width measurer so layout logic can be verified in Node without DOM.
 *
 * 兼容中英文的文本换行与末行省略截断函数，可注入宽度测量器以支持纯 Node 单元测试。
 */
export function wrapCanvasTextLines(
  text: string,
  maxWidth: number,
  maxLines: number,
  measureWidth: (segment: string) => number,
): string[] {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned || maxWidth <= 0 || maxLines <= 0) return [];

  if (measureWidth(cleaned) <= maxWidth) {
    return [cleaned];
  }

  const lines: string[] = [];
  let remaining = cleaned;

  while (remaining.length > 0 && lines.length < maxLines) {
    const isLastLine = lines.length === maxLines - 1;
    if (measureWidth(remaining) <= maxWidth) {
      lines.push(remaining);
      break;
    }

    if (isLastLine) {
      lines.push(truncateCanvasText(remaining, maxWidth, measureWidth));
      break;
    }

    let low = 1;
    let high = remaining.length;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (measureWidth(remaining.slice(0, mid)) <= maxWidth) {
        low = mid;
      } else {
        high = mid - 1;
      }
    }

    let splitAt = low;
    const slice = remaining.slice(0, splitAt);
    const nextChar = remaining[splitAt] ?? "";
    if (
      /[A-Za-z0-9]/.test(slice[slice.length - 1] ?? "") &&
      /[A-Za-z0-9]/.test(nextChar)
    ) {
      const lastSpace = slice.lastIndexOf(" ");
      if (lastSpace > Math.floor(splitAt * 0.45)) {
        splitAt = lastSpace;
      }
    }

    lines.push(remaining.slice(0, splitAt).trimEnd());
    remaining = remaining.slice(splitAt).trimStart();
  }

  return lines;
}

export function truncateCanvasText(
  text: string,
  maxWidth: number,
  measureWidth: (segment: string) => number,
): string {
  const cleaned = text.trim();
  if (!cleaned) return "";
  if (measureWidth(cleaned) <= maxWidth) return cleaned;

  const ellipsis = "…";
  let low = 0;
  let high = cleaned.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (
      measureWidth(`${cleaned.slice(0, mid).trimEnd()}${ellipsis}`) <= maxWidth
    ) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }
  return low > 0 ? `${cleaned.slice(0, low).trimEnd()}${ellipsis}` : ellipsis;
}

/**
 * Pure geometry calculation for both `standard` and `primary-bg` layouts so dimensions
 * and bounding boxes are deterministic across previews, exports, and automated tests.
 *
 * 纯几何排版计算：同时支持「标准信息卡」与「主色背景」双版式，确保尺寸与坐标稳定可测。
 */
export function computePaletteImageLayout(
  input: PaletteImageInput,
  options: PaletteImageOptions = {},
  descriptionLinesCount?: number,
): PaletteImageLayout {
  const layoutMode: PaletteImageLayoutMode = options.layout ?? "standard";
  const logicalWidth = options.logicalWidth ?? DEFAULT_LOGICAL_WIDTH;
  const scale = options.scale ?? DEFAULT_SCALE;
  const showDetails = options.showDetails ?? true;

  const colorCount = Math.max(1, input.colors.length);
  const primaryColorIndex = clampPrimaryColorIndex(
    options.primaryColorIndex,
    colorCount,
  );
  const columns = resolveGridColumns(colorCount);
  const rows = Math.ceil(colorCount / columns);
  const hasAnyColorName = input.colors.some((c) => Boolean(c.name?.trim()));

  const hasDescription = Boolean(input.description?.trim());
  const descLines = hasDescription
    ? Math.max(1, Math.min(2, descriptionLinesCount ?? 1))
    : 0;

  if (layoutMode === "primary-bg") {
    const padding = PRIMARY_BG_PADDING;
    const contentWidth = logicalWidth - padding * 2;
    const hasCategory = Boolean(input.categoryLabel?.trim());

    const headerY = padding;
    const titleY = headerY + (hasCategory ? 34 : 0);
    const titleHeight = 40;
    const descriptionY = titleY + titleHeight + (hasDescription ? 8 : 0);
    const descriptionHeight = descLines > 0 ? descLines * 22 : 0;

    // Guarantee breathing room for the hero area & right-hand primary HEX spotlight
    const heroBottom = Math.max(
      titleY + titleHeight + (hasDescription ? 8 + descriptionHeight : 0),
      headerY + 96,
    );
    const gridY = heroBottom + 36;

    const swatchColorHeight = rows === 1 ? 156 : 114;
    const swatchInfoHeight =
      24 + (hasAnyColorName ? 22 : 0) + 22 + (showDetails ? 38 : 0);
    const cardHeight = swatchColorHeight + swatchInfoHeight;

    const colWidth = (contentWidth - CARD_GAP * (columns - 1)) / columns;
    const startX = padding;

    const swatches: SwatchRectLayout[] = Array.from(
      { length: colorCount },
      (_, index) => {
        const row = Math.floor(index / columns);
        const col = index % columns;
        return {
          index,
          row,
          col,
          x: startX + col * (colWidth + CARD_GAP),
          y: gridY + row * (cardHeight + CARD_GAP),
          width: colWidth,
          height: cardHeight,
          colorHeight: swatchColorHeight,
          infoHeight: swatchInfoHeight,
        };
      },
    );

    const gridTotalHeight = rows * cardHeight + (rows - 1) * CARD_GAP;
    const footerY = gridY + gridTotalHeight + 28;
    const logicalHeight = footerY + 28 + padding - 8;

    return {
      layoutMode,
      primaryColorIndex,
      logicalWidth,
      logicalHeight,
      scale,
      pixelWidth: Math.round(logicalWidth * scale),
      pixelHeight: Math.round(logicalHeight * scale),
      padding,
      columns,
      rows,
      hasAnyColorName,
      showDetails,
      headerY,
      descriptionY,
      descriptionLineCount: descLines,
      gridY,
      footerY,
      swatches,
    };
  }

  // Standard card layout
  const padding = OUTER_PADDING;
  const innerPadding = 32;
  const contentWidth = logicalWidth - padding * 2 - innerPadding * 2;

  const headerY = padding + innerPadding;
  const titleBlockHeight = 36;
  const descriptionY = headerY + titleBlockHeight + (hasDescription ? 10 : 0);
  const descriptionHeight = descLines > 0 ? descLines * 22 : 0;

  const gridY =
    headerY +
    titleBlockHeight +
    (hasDescription ? 10 + descriptionHeight : 0) +
    24;

  const swatchColorHeight = rows === 1 ? 182 : 126;
  const swatchInfoHeight =
    24 + (hasAnyColorName ? 22 : 0) + 22 + (showDetails ? 38 : 0);
  const cardHeight = swatchColorHeight + swatchInfoHeight;

  const colWidth = (contentWidth - CARD_GAP * (columns - 1)) / columns;
  const startX = padding + innerPadding;

  const swatches: SwatchRectLayout[] = Array.from(
    { length: colorCount },
    (_, index) => {
      const row = Math.floor(index / columns);
      const col = index % columns;
      return {
        index,
        row,
        col,
        x: startX + col * (colWidth + CARD_GAP),
        y: gridY + row * (cardHeight + CARD_GAP),
        width: colWidth,
        height: cardHeight,
        colorHeight: swatchColorHeight,
        infoHeight: swatchInfoHeight,
      };
    },
  );

  const gridTotalHeight = rows * cardHeight + (rows - 1) * CARD_GAP;
  const footerDividerY = gridY + gridTotalHeight + 24;
  const footerHeight = 30;
  const logicalHeight =
    footerDividerY + footerHeight + innerPadding + padding - 6;

  return {
    layoutMode,
    primaryColorIndex,
    logicalWidth,
    logicalHeight,
    scale,
    pixelWidth: Math.round(logicalWidth * scale),
    pixelHeight: Math.round(logicalHeight * scale),
    padding,
    columns,
    rows,
    hasAnyColorName,
    showDetails,
    headerY,
    descriptionY,
    descriptionLineCount: descLines,
    gridY,
    footerY: footerDividerY,
    swatches,
  };
}

/**
 * Draw a rounded rectangle path with per-corner radii without relying on ctx.roundRect.
 *
 * 兼容性圆角矩形路径封装（不依赖 CanvasRenderingContext2D.roundRect），支持四角独立半径。
 */
function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radii: number | readonly [number, number, number, number],
): void {
  const [tlRaw, trRaw, brRaw, blRaw] =
    typeof radii === "number" ? [radii, radii, radii, radii] : radii;
  const maxR = Math.min(width / 2, height / 2);
  const tl = Math.min(Math.max(0, tlRaw), maxR);
  const tr = Math.min(Math.max(0, trRaw), maxR);
  const br = Math.min(Math.max(0, brRaw), maxR);
  const bl = Math.min(Math.max(0, blRaw), maxR);

  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + width - tr, y);
  if (tr > 0) ctx.quadraticCurveTo(x + width, y, x + width, y + tr);
  ctx.lineTo(x + width, y + height - br);
  if (br > 0)
    ctx.quadraticCurveTo(x + width, y + height, x + width - br, y + height);
  ctx.lineTo(x + bl, y + height);
  if (bl > 0) ctx.quadraticCurveTo(x, y + height, x, y + height - bl);
  ctx.lineTo(x, y + tl);
  if (tl > 0) ctx.quadraticCurveTo(x, y, x + tl, y);
  ctx.closePath();
}

function renderPrimaryBgCanvas(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  input: PaletteImageInput,
  options: PaletteImageOptions,
): HTMLCanvasElement {
  const safeColors =
    input.colors.length > 0
      ? input.colors
      : [{ hex: DEFAULT_BASE_COLOR, name: undefined }];
  const logicalWidth = options.logicalWidth ?? DEFAULT_LOGICAL_WIDTH;
  const contentWidth = logicalWidth - PRIMARY_BG_PADDING * 2;
  const primaryIdx = clampPrimaryColorIndex(
    options.primaryColorIndex,
    safeColors.length,
  );
  const primaryItem = safeColors[primaryIdx];
  const primaryHex =
    normalizeHex(primaryItem?.hex ?? DEFAULT_BASE_COLOR) ?? DEFAULT_BASE_COLOR;
  const primaryName = primaryItem?.name?.trim() ?? "";
  const tokens = resolvePrimaryBgTokens(primaryHex);

  // Reserve right spotlight width (~250px) so hero description never collides with spotlight
  const heroLeftWidth = contentWidth - 260;
  ctx.font = `400 14.5px ${SANS_FONT_STACK}`;
  const descriptionLines = input.description?.trim()
    ? wrapCanvasTextLines(input.description, heroLeftWidth, 2, (s) =>
        ctx.measureText(s).width,
      )
    : [];

  const layout = computePaletteImageLayout(
    input,
    { ...options, layout: "primary-bg", primaryColorIndex: primaryIdx },
    descriptionLines.length,
  );

  canvas.width = layout.pixelWidth;
  canvas.height = layout.pixelHeight;

  ctx.save();
  ctx.scale(layout.scale, layout.scale);
  ctx.textBaseline = "top";

  // 1. Full-bleed primary color background
  ctx.fillStyle = tokens.primaryHex;
  ctx.fillRect(0, 0, layout.logicalWidth, layout.logicalHeight);

  // 2. Top visual hero area (left: category pill, bold title, wrapped description)
  const contentX = layout.padding;
  const categoryText = input.categoryLabel?.trim() ?? "";
  let titleY = layout.headerY;

  if (categoryText) {
    ctx.font = `600 12px ${SANS_FONT_STACK}`;
    const textW = Math.min(ctx.measureText(categoryText).width, 220);
    const badgeW = textW + 24;
    const badgeH = 26;

    traceRoundedRect(ctx, contentX, layout.headerY, badgeW, badgeH, 6);
    ctx.fillStyle = tokens.badgeBg;
    ctx.fill();
    ctx.strokeStyle = tokens.badgeBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = tokens.badgeText;
    ctx.fillText(
      truncateCanvasText(categoryText, badgeW - 20, (s) =>
        ctx.measureText(s).width,
      ),
      contentX + 12,
      layout.headerY + 6.5,
    );
    titleY = layout.headerY + 34;
  }

  ctx.font = `700 32px ${SANS_FONT_STACK}`;
  ctx.fillStyle = tokens.titleColor;
  ctx.fillText(
    truncateCanvasText(
      input.name.trim() || "Color Palette",
      heroLeftWidth,
      (s) => ctx.measureText(s).width,
    ),
    contentX,
    titleY,
  );

  if (descriptionLines.length > 0) {
    ctx.font = `400 14.5px ${SANS_FONT_STACK}`;
    ctx.fillStyle = tokens.descColor;
    descriptionLines.forEach((line, idx) => {
      ctx.fillText(line, contentX, layout.descriptionY + idx * 22);
    });
  }

  // Right-aligned primary color spotlight (large HEX + color name / RGB)
  const rightEdge = contentX + contentWidth;
  ctx.textAlign = "right";
  ctx.font = `700 30px ${MONO_FONT_STACK}`;
  ctx.fillStyle = tokens.titleColor;
  ctx.fillText(primaryHex, rightEdge, titleY + 2);

  ctx.font = `500 13px ${SANS_FONT_STACK}`;
  ctx.fillStyle = tokens.descColor;
  const spotlightSub = primaryName
    ? `${primaryName} · ${input.primaryBadgeLabel ?? "BG"}`
    : `${input.primaryBadgeLabel ?? "BG"} · ${formatRgbLabel(primaryHex)}`;
  ctx.fillText(
    truncateCanvasText(spotlightSub, 240, (s) => ctx.measureText(s).width),
    rightEdge,
    titleY + 40,
  );
  ctx.textAlign = "left";

  // Subtle divider above swatch showcase
  ctx.fillStyle = tokens.dividerColor;
  ctx.fillRect(contentX, layout.gridY - 18, contentWidth, 1);

  // 3. Swatch cards matrix floating over primary background
  layout.swatches.forEach((rect, idx) => {
    const item = safeColors[idx];
    const hex =
      normalizeHex(item?.hex ?? DEFAULT_BASE_COLOR) ?? DEFAULT_BASE_COLOR;
    const colorName = item?.name?.trim() ?? "";
    const isSelectedPrimary = idx === primaryIdx;

    // Soft elevation shadow so floating swatch cards separate gracefully from the canvas
    ctx.save();
    ctx.shadowColor = tokens.isDark
      ? "rgba(0, 0, 0, 0.34)"
      : "rgba(20, 20, 19, 0.12)";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    traceRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, CARD_RADIUS);
    ctx.fillStyle = hex;
    ctx.fill();
    ctx.restore();

    // Clip card body and render pure color block + frosted detail strip
    ctx.save();
    traceRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, CARD_RADIUS);
    ctx.clip();

    // Top pure swatch color area
    ctx.fillStyle = hex;
    ctx.fillRect(rect.x, rect.y, rect.width, rect.colorHeight);

    // Anti-blend "BG" badge on the selected background swatch so it is unmistakably visible
    if (isSelectedPrimary) {
      const chipLabel = input.primaryBadgeLabel ?? "BG";
      ctx.font = `700 10.5px ${SANS_FONT_STACK}`;
      const chipW = Math.max(30, ctx.measureText(chipLabel).width + 14);
      const chipH = 20;
      const chipX = rect.x + rect.width - chipW - 8;
      const chipY = rect.y + 8;

      traceRoundedRect(ctx, chipX, chipY, chipW, chipH, 4);
      ctx.fillStyle = tokens.bgChipBg;
      ctx.fill();

      ctx.fillStyle = tokens.bgChipText;
      ctx.textAlign = "center";
      ctx.fillText(chipLabel, chipX + chipW / 2, chipY + 4.5);
      ctx.textAlign = "left";
    }

    // Bottom translucent high-contrast info panel
    const infoY = rect.y + rect.colorHeight;
    ctx.fillStyle = tokens.primaryHex;
    ctx.fillRect(rect.x, infoY, rect.width, rect.infoHeight);
    ctx.fillStyle = tokens.infoPanelBg;
    ctx.fillRect(rect.x, infoY, rect.width, rect.infoHeight);

    ctx.fillStyle = tokens.dividerColor;
    ctx.fillRect(rect.x, infoY, rect.width, 1);

    const textPadX = rect.width < 165 ? 10 : 12;
    const textX = rect.x + textPadX;
    const maxTextW = rect.width - textPadX * 2;
    let cursorY = infoY + 12;

    if (layout.hasAnyColorName) {
      if (colorName) {
        ctx.font = `600 13px ${SANS_FONT_STACK}`;
        ctx.fillStyle = tokens.infoPanelTitle;
        ctx.fillText(
          truncateCanvasText(colorName, maxTextW, (s) =>
            ctx.measureText(s).width,
          ),
          textX,
          cursorY,
        );
      }
      cursorY += 22;
    }

    const hexFontSize = rect.width < 165 ? 13 : 14;
    ctx.font = `700 ${hexFontSize}px ${MONO_FONT_STACK}`;
    ctx.fillStyle = tokens.infoPanelTitle;
    ctx.fillText(
      truncateCanvasText(hex, maxTextW, (s) => ctx.measureText(s).width),
      textX,
      cursorY,
    );
    cursorY += 22;

    if (layout.showDetails) {
      const detailFontSize = rect.width < 165 ? 10 : 11;
      ctx.font = `400 ${detailFontSize}px ${MONO_FONT_STACK}`;
      ctx.fillStyle = tokens.infoPanelMuted;

      ctx.fillText(
        truncateCanvasText(formatRgbLabel(hex), maxTextW, (s) =>
          ctx.measureText(s).width,
        ),
        textX,
        cursorY,
      );
      cursorY += 18;

      ctx.fillText(
        truncateCanvasText(formatHslLabel(hex), maxTextW, (s) =>
          ctx.measureText(s).width,
        ),
        textX,
        cursorY,
      );
    }

    ctx.restore();

    // Crisp outer stroke: stronger high-contrast stroke for the selected primary swatch or near-identical hues
    const lowContrastWithBg =
      isSelectedPrimary || getContrastRatio(hex, tokens.primaryHex) < 1.35;
    traceRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, CARD_RADIUS);
    ctx.strokeStyle = isSelectedPrimary
      ? tokens.primarySwatchStroke
      : lowContrastWithBg
        ? tokens.primarySwatchStroke
        : tokens.swatchStroke;
    ctx.lineWidth = isSelectedPrimary ? 1.75 : 1;
    ctx.stroke();
  });

  // 4. Minimal footer
  ctx.fillStyle = tokens.dividerColor;
  ctx.fillRect(contentX, layout.footerY, contentWidth, 1);

  ctx.font = `500 12px ${SANS_FONT_STACK}`;
  ctx.fillStyle = tokens.mutedColor;
  const countText = input.countLabel ?? `${safeColors.length} Colors`;
  const brandText = input.brandLabel ?? "Web Toolbox · Color Palette";

  ctx.textAlign = "left";
  ctx.fillText(countText, contentX, layout.footerY + 12);

  ctx.textAlign = "right";
  ctx.fillText(brandText, contentX + contentWidth, layout.footerY + 12);
  ctx.textAlign = "left";

  ctx.restore();
  return canvas;
}

/**
 * Render a high-DPI palette card onto an HTMLCanvasElement using native Canvas 2D API.
 *
 * 使用原生 HTML5 Canvas 2D API 绘制高清色卡（支持「标准信息卡」与「主色背景」双版式，默认 2x 分辨率）。
 */
export function renderPaletteToCanvas(
  input: PaletteImageInput,
  options: PaletteImageOptions = {},
  targetCanvas?: HTMLCanvasElement,
): HTMLCanvasElement {
  const canvas = targetCanvas ?? document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context is unavailable.");
  }

  if (options.layout === "primary-bg") {
    return renderPrimaryBgCanvas(ctx, canvas, input, options);
  }

  const themeKey: PaletteImageTheme = options.theme ?? "light";
  const tokens = THEME_TOKENS[themeKey];
  const logicalWidth = options.logicalWidth ?? DEFAULT_LOGICAL_WIDTH;
  const innerPadding = 32;
  const contentWidth = logicalWidth - OUTER_PADDING * 2 - innerPadding * 2;

  ctx.font = `400 14px ${SANS_FONT_STACK}`;
  const measureDesc = (segment: string) => ctx.measureText(segment).width;
  const descriptionLines = input.description?.trim()
    ? wrapCanvasTextLines(input.description, contentWidth, 2, measureDesc)
    : [];

  const layout = computePaletteImageLayout(
    input,
    { ...options, layout: "standard" },
    descriptionLines.length,
  );

  canvas.width = layout.pixelWidth;
  canvas.height = layout.pixelHeight;

  ctx.save();
  ctx.scale(layout.scale, layout.scale);
  ctx.textBaseline = "top";

  // 1. Outer ambient background
  ctx.fillStyle = tokens.canvasBg;
  ctx.fillRect(0, 0, layout.logicalWidth, layout.logicalHeight);

  // 2. Main card surface with subtle elevation border
  const frameX = layout.padding;
  const frameY = layout.padding;
  const frameW = layout.logicalWidth - layout.padding * 2;
  const frameH = layout.logicalHeight - layout.padding * 2;

  ctx.save();
  ctx.shadowColor =
    themeKey === "dark" ? "rgba(0, 0, 0, 0.42)" : "rgba(20, 20, 19, 0.08)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  traceRoundedRect(ctx, frameX, frameY, frameW, frameH, OUTER_RADIUS);
  ctx.fillStyle = tokens.cardBg;
  ctx.fill();
  ctx.restore();

  traceRoundedRect(ctx, frameX, frameY, frameW, frameH, OUTER_RADIUS);
  ctx.strokeStyle = tokens.cardBorder;
  ctx.lineWidth = 1;
  ctx.stroke();

  // 3. Header: Palette Name + optional Category Badge + optional wrapped Description
  const contentX = frameX + innerPadding;
  let badgeWidth = 0;
  const categoryText = input.categoryLabel?.trim() ?? "";

  if (categoryText) {
    ctx.font = `600 12px ${SANS_FONT_STACK}`;
    const textW = Math.min(ctx.measureText(categoryText).width, 220);
    badgeWidth = textW + 24;
    const badgeH = 26;
    const badgeX = contentX + contentWidth - badgeWidth;
    const badgeY = layout.headerY + 4;

    traceRoundedRect(ctx, badgeX, badgeY, badgeWidth, badgeH, 6);
    ctx.fillStyle = tokens.badgeBg;
    ctx.fill();
    ctx.strokeStyle = tokens.badgeBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    const fittedBadge = truncateCanvasText(
      categoryText,
      badgeWidth - 20,
      (s) => ctx.measureText(s).width,
    );
    ctx.fillStyle = tokens.badgeText;
    ctx.textAlign = "center";
    ctx.fillText(fittedBadge, badgeX + badgeWidth / 2, badgeY + 6.5);
    ctx.textAlign = "left";
  }

  const maxTitleWidth =
    badgeWidth > 0 ? contentWidth - badgeWidth - 16 : contentWidth;
  ctx.font = `700 25px ${SANS_FONT_STACK}`;
  const fittedTitle = truncateCanvasText(
    input.name.trim() || "Color Palette",
    maxTitleWidth,
    (s) => ctx.measureText(s).width,
  );
  ctx.fillStyle = tokens.titleColor;
  ctx.fillText(fittedTitle, contentX, layout.headerY + 2);

  if (descriptionLines.length > 0) {
    ctx.font = `400 14px ${SANS_FONT_STACK}`;
    ctx.fillStyle = tokens.descColor;
    descriptionLines.forEach((line, idx) => {
      ctx.fillText(line, contentX, layout.descriptionY + idx * 22);
    });
  }

  // 4. Swatch cards grid
  const safeColors =
    input.colors.length > 0
      ? input.colors
      : [{ hex: DEFAULT_BASE_COLOR, name: undefined }];

  layout.swatches.forEach((rect, idx) => {
    const item = safeColors[idx];
    const hex =
      normalizeHex(item?.hex ?? DEFAULT_BASE_COLOR) ?? DEFAULT_BASE_COLOR;
    const colorName = item?.name?.trim() ?? "";

    ctx.save();
    traceRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, CARD_RADIUS);
    ctx.fillStyle = tokens.swatchInfoBg;
    ctx.fill();
    ctx.clip();

    ctx.fillStyle = hex;
    ctx.fillRect(rect.x, rect.y, rect.width, rect.colorHeight);

    if (getContrastRatio(hex, tokens.cardBg) < 1.35) {
      ctx.strokeStyle = tokens.swatchHairline;
      ctx.lineWidth = 1;
      ctx.strokeRect(
        rect.x + 0.5,
        rect.y + 0.5,
        rect.width - 1,
        rect.colorHeight - 1,
      );
    }

    ctx.fillStyle = tokens.dividerColor;
    ctx.fillRect(rect.x, rect.y + rect.colorHeight, rect.width, 1);

    const textPadX = rect.width < 165 ? 10 : 12;
    const textX = rect.x + textPadX;
    const maxTextW = rect.width - textPadX * 2;
    let cursorY = rect.y + rect.colorHeight + 12;

    if (layout.hasAnyColorName) {
      if (colorName) {
        ctx.font = `600 13px ${SANS_FONT_STACK}`;
        ctx.fillStyle = tokens.titleColor;
        const fittedName = truncateCanvasText(colorName, maxTextW, (s) =>
          ctx.measureText(s).width,
        );
        ctx.fillText(fittedName, textX, cursorY);
      }
      cursorY += 22;
    }

    const hexFontSize = rect.width < 165 ? 13 : 14;
    ctx.font = `700 ${hexFontSize}px ${MONO_FONT_STACK}`;
    ctx.fillStyle = tokens.titleColor;
    ctx.fillText(
      truncateCanvasText(hex, maxTextW, (s) => ctx.measureText(s).width),
      textX,
      cursorY,
    );
    cursorY += 22;

    if (layout.showDetails) {
      const detailFontSize = rect.width < 165 ? 10 : 11;
      ctx.font = `400 ${detailFontSize}px ${MONO_FONT_STACK}`;
      ctx.fillStyle = tokens.mutedColor;

      const rgbText = formatRgbLabel(hex);
      ctx.fillText(
        truncateCanvasText(rgbText, maxTextW, (s) => ctx.measureText(s).width),
        textX,
        cursorY,
      );
      cursorY += 18;

      const hslText = formatHslLabel(hex);
      ctx.fillText(
        truncateCanvasText(hslText, maxTextW, (s) => ctx.measureText(s).width),
        textX,
        cursorY,
      );
    }

    ctx.restore();

    traceRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, CARD_RADIUS);
    ctx.strokeStyle = tokens.cardBorder;
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  // 5. Minimal footer
  ctx.fillStyle = tokens.dividerColor;
  ctx.fillRect(contentX, layout.footerY, contentWidth, 1);

  ctx.font = `500 12px ${SANS_FONT_STACK}`;
  ctx.fillStyle = tokens.mutedColor;
  const countText = input.countLabel ?? `${safeColors.length} Colors`;
  const brandText = input.brandLabel ?? "Web Toolbox · Color Palette";

  ctx.textAlign = "left";
  ctx.fillText(countText, contentX, layout.footerY + 12);

  ctx.textAlign = "right";
  ctx.fillText(brandText, contentX + contentWidth, layout.footerY + 12);
  ctx.textAlign = "left";

  ctx.restore();
  return canvas;
}

export function renderPaletteToDataUrl(
  input: PaletteImageInput,
  options: PaletteImageOptions = {},
): string {
  const canvas = renderPaletteToCanvas(input, options);
  return canvas.toDataURL("image/png");
}

export function exportPaletteCanvasToBlob(
  canvas: HTMLCanvasElement,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    if (typeof canvas.toBlob !== "function") {
      reject(new Error("Canvas toBlob is unavailable."));
      return;
    }
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("Failed to encode PNG image blob."));
      }
    }, "image/png");
  });
}

export async function downloadPaletteImage(
  input: PaletteImageInput,
  options: PaletteImageOptions = {},
): Promise<string> {
  const canvas = renderPaletteToCanvas(input, options);
  const blob = await exportPaletteCanvasToBlob(canvas);
  const fileName = getPaletteImageFileName(input, options.layout ?? "standard");
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } finally {
    URL.revokeObjectURL(url);
  }
  return fileName;
}

export function isClipboardImageSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.clipboard?.write === "function" &&
    typeof ClipboardItem !== "undefined"
  );
}

export async function copyPaletteImageToClipboard(
  input: PaletteImageInput,
  options: PaletteImageOptions = {},
): Promise<CopyImageResult> {
  if (!isClipboardImageSupported()) {
    return "unsupported";
  }
  try {
    const canvas = renderPaletteToCanvas(input, options);
    const blob = await exportPaletteCanvasToBlob(canvas);
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    return "copied";
  } catch {
    return "failed";
  }
}
