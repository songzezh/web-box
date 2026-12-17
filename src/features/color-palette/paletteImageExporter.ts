/**
 * @file Zero-dependency HTML5 Canvas 2D minimalist palette image renderer & exporter.
 * Celebrates pure color rhythm using restrained, slim rounded color bars, generous
 * breathing whitespace (or full-bleed primary color canvas), whisper-quiet outside
 * labels (`hex` | `hex-name` | `none`), and 5 adaptive aspect ratios (`auto` | `16:9` |
 * `1:1` | `3:4` | `9:16`) at 2x Retina pixel density.
 *
 * 零依赖原生 Canvas 2D 极简高清色卡渲染与导出引擎：采用比例克制的精致条形色块与低侵略性外侧文字标记，支持「极简标准 / 主色背景」双版式、5 种自适应画布比例、3 种文字标记模式及 2x 高清 PNG 导出/复制。
 */
import {
  copyBlobImageToClipboard,
  downloadBlob,
  isClipboardImageSupported,
  releaseCanvas,
} from "../../utils/browser/fileExport.ts";
import {
  DEFAULT_BASE_COLOR,
  getContrastRatio,
  getReadableTextColor,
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
  /** Kept optional for caller compatibility; omitted from minimalist canvas output. */
  categoryLabel?: string;
  /** Kept optional for caller compatibility; omitted from minimalist canvas output. */
  description?: string;
  colors: readonly PaletteImageColor[];
}

export type PaletteImageTheme = "light" | "dark";
export type PaletteImageLayoutMode = "standard" | "primary-bg" | "gradient-card";
export type PaletteImageAspectRatio = "auto" | "16:9" | "1:1" | "3:4" | "9:16";
export type PaletteImageLabelMode = "hex" | "hex-name" | "none";
export type PaletteBarOrientation = "vertical-bars" | "horizontal-bars";

export const PALETTE_ASPECT_RATIOS: readonly PaletteImageAspectRatio[] = [
  "auto",
  "16:9",
  "1:1",
  "3:4",
  "9:16",
] as const;

export const PALETTE_LABEL_MODES: readonly PaletteImageLabelMode[] = [
  "hex",
  "hex-name",
  "none",
] as const;

export interface PaletteImageOptions {
  layout?: PaletteImageLayoutMode;
  primaryColorIndex?: number;
  theme?: PaletteImageTheme;
  aspectRatio?: PaletteImageAspectRatio;
  labelMode?: PaletteImageLabelMode;
  scale?: number;
}

export interface PrimaryBgThemeTokens {
  primaryHex: string;
  isDark: boolean;
  titleColor: string;
  hexColor: string;
  nameColor: string;
  barStroke: string;
  primaryBarStroke: string;
  indicatorDotColor: string;
}

export interface BarRectLayout {
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
  labelX: number;
  labelY: number;
  labelMaxWidth: number;
  labelAlign: "center" | "left";
}

export interface StandardPosterMeta {
  marginX: number;
  headerHeight: number;
  footerHeight: number;
  footerY: number;
  bandGap: number;
  titleY: number;
  titleFontSize: number;
  hexFontSize: number;
  footerFontSize: number;
}

export interface PaletteImageLayout {
  layoutMode: PaletteImageLayoutMode;
  aspectRatio: PaletteImageAspectRatio;
  labelMode: PaletteImageLabelMode;
  orientation: PaletteBarOrientation;
  primaryColorIndex: number;
  logicalWidth: number;
  logicalHeight: number;
  scale: number;
  pixelWidth: number;
  pixelHeight: number;
  barRadius: number;
  titleX: number;
  titleY: number;
  titleAlign: "left" | "center";
  primaryCaptionX: number;
  primaryCaptionY: number;
  bars: BarRectLayout[];
  standardMeta?: StandardPosterMeta;
}

export type CopyImageResult = "copied" | "unsupported" | "failed";

const DEFAULT_SCALE = 2;
const BAR_RADIUS = 5;

const SANS_FONT_STACK =
  'system-ui, -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Segoe UI", sans-serif';
const MONO_FONT_STACK =
  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace';

interface StandardThemeTokens {
  canvasBg: string;
  headlineColor: string;
  subtitleColor: string;
  footerColor: string;
  footerMutedColor: string;
  dividerStroke: string;
}

const STANDARD_THEME_TOKENS: Record<PaletteImageTheme, StandardThemeTokens> = {
  light: {
    canvasBg: "#FFFFFF",
    headlineColor: "#0F172A",
    subtitleColor: "#334155",
    footerColor: "#0F172A",
    footerMutedColor: "#64748B",
    dividerStroke: "#E5E7EB",
  },
  dark: {
    canvasBg: "#141416",
    headlineColor: "#F4F4F5",
    subtitleColor: "#CBD5E1",
    footerColor: "#F4F4F5",
    footerMutedColor: "#94A3B8",
    dividerStroke: "rgba(255, 255, 255, 0.12)",
  },
};

export function clampPrimaryColorIndex(
  index: number | undefined,
  colorCount: number,
): number {
  const safeCount = Math.max(1, colorCount);
  if (typeof index !== "number" || !Number.isFinite(index)) return 0;
  return Math.min(safeCount - 1, Math.max(0, Math.floor(index)));
}

/**
 * Derive quiet, WCAG-legible typography and subtle anti-blend stroke tokens for the
 * `primary-bg` layout so both ultra-light (#FFFFFF/#F5F5DC) and ultra-dark
 * (#000000/#1A1A2E) backgrounds stay refined and readable.
 *
 * 基于背景主色的 WCAG 相对亮度，推导柔和且清晰的文字透明度、同色防融合极细描边及圆点标记颜色。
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
      titleColor: "rgba(255, 255, 255, 0.62)",
      hexColor: "rgba(255, 255, 255, 0.78)",
      nameColor: "rgba(255, 255, 255, 0.56)",
      barStroke: "rgba(255, 255, 255, 0.18)",
      primaryBarStroke: "rgba(255, 255, 255, 0.72)",
      indicatorDotColor: "rgba(255, 255, 255, 0.76)",
    };
  }

  return {
    primaryHex: normalized,
    isDark: false,
    titleColor: "rgba(20, 20, 19, 0.58)",
    hexColor: "rgba(20, 20, 19, 0.76)",
    nameColor: "rgba(20, 20, 19, 0.54)",
    barStroke: "rgba(20, 20, 19, 0.14)",
    primaryBarStroke: "rgba(20, 20, 19, 0.58)",
    indicatorDotColor: "rgba(20, 20, 19, 0.64)",
  };
}

/**
 * Derive a deterministic PNG filename reflecting layout and aspect ratio,
 * e.g. `forbidden-city-crimson-primary-bg-9x16.png`.
 *
 * 生成包含版式与画布比例的规范 PNG 文件名。
 */
export function getPaletteImageFileName(
  input: Pick<PaletteImageInput, "id" | "name">,
  layout: PaletteImageLayoutMode = "standard",
  aspectRatio: PaletteImageAspectRatio = "auto",
): string {
  const ratioSlug = aspectRatio.replace(":", "x");
  const idSlug = input.id ? slugifyPaletteId(input.id) : "";
  const asciiSlug = idSlug || slugifyPaletteId(input.name);
  const base = asciiSlug
    ? asciiSlug.replace(/-palette$/, "") || asciiSlug
    : input.name
        .trim()
        .replace(/[\\/:*?"<>|\s]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 48) || "color";

  return `${base}-${layout}-${ratioSlug}.png`;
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
 * Resolve 1x logical canvas dimensions for each aspect ratio.
 *
 * 解析各画布比例的 1x 逻辑像素尺寸（导出时默认按 2x 高清缩放）。
 */
export function resolveCanvasLogicalSize(
  aspectRatio: PaletteImageAspectRatio,
  colorCount: number,
  layoutMode: PaletteImageLayoutMode = "standard",
): { width: number; height: number } {
  switch (aspectRatio) {
    case "16:9":
      return { width: 1280, height: 720 };
    case "1:1":
      return { width: 1080, height: 1080 };
    case "3:4":
      return { width: 1080, height: 1440 };
    case "9:16":
      return { width: 1080, height: 1920 };
    case "auto":
    default: {
      const safeCount = Math.max(1, colorCount);
      if (layoutMode === "standard") {
        const extraRows = Math.max(0, safeCount - 6);
        return { width: 1080, height: 1350 + extraRows * 140 };
      }
      const width = safeCount >= 7 ? 1160 : 1080;
      return { width, height: 640 };
    }
  }
}

/**
 * Pure deterministic layout engine for all 5 aspect ratios, 2 layouts, 3 label modes,
 * and arbitrary swatch counts (2..8+).
 * - `standard`: editorial magazine poster with left alignment axis (`marginX = 9%`),
 *   two-line header, full-bleed sharp horizontal color bands with interior bold HEX,
 *   and symmetric signature footer.
 * - `primary-bg`: full-bleed primary color canvas with slim rounded bars and outside labels.
 *
 * 纯几何排版引擎：标准版式采用杂志海报风（9% 左对齐网格、双行标题、通栏直角水平色带内置粗体 HEX 与底部左右对称落款）；主色背景版式保持原有极简条形色块与外侧文字排版。
 */
export function computePaletteImageLayout(
  input: PaletteImageInput,
  options: PaletteImageOptions = {},
): PaletteImageLayout {
  const layoutMode: PaletteImageLayoutMode = options.layout ?? "standard";
  const aspectRatio: PaletteImageAspectRatio = options.aspectRatio ?? "auto";
  const labelMode: PaletteImageLabelMode = options.labelMode ?? "hex";
  const scale = options.scale ?? DEFAULT_SCALE;

  const colorCount = Math.max(1, input.colors.length);
  const primaryColorIndex = clampPrimaryColorIndex(
    options.primaryColorIndex,
    colorCount,
  );
  const { width: logicalWidth, height: logicalHeight } =
    resolveCanvasLogicalSize(aspectRatio, colorCount, layoutMode);

  if (layoutMode === "standard") {
    const marginX = Math.round(logicalWidth * 0.09);
    const isShortCanvas = logicalHeight <= 760;
    const headerHeight = Math.round(
      logicalHeight * (isShortCanvas ? 0.2 : 0.185),
    );
    const footerHeight = Math.round(
      logicalHeight * (isShortCanvas ? 0.135 : 0.12),
    );
    const availableBandHeight = Math.max(
      120,
      logicalHeight - headerHeight - footerHeight,
    );

    // Uniform background-colored gap between full-bleed bands
    const baseGap = isShortCanvas
      ? colorCount >= 7
        ? 10
        : 14
      : Math.round(
          Math.min(
            24,
            Math.max(14, logicalHeight * (colorCount >= 7 ? 0.013 : 0.017)),
          ),
        );
    const maxGapBySpace =
      colorCount > 1
        ? Math.max(
            6,
            Math.floor((availableBandHeight * 0.24) / (colorCount - 1)),
          )
        : 0;
    const bandGap = colorCount > 1 ? Math.min(baseGap, maxGapBySpace) : 0;

    const rawBarHeight = Math.floor(
      (availableBandHeight - bandGap * Math.max(0, colorCount - 1)) /
        colorCount,
    );
    const maxBarHeight = Math.round(
      Math.min(availableBandHeight * 0.36, isShortCanvas ? 150 : 250),
    );
    const barHeight = Math.max(28, Math.min(rawBarHeight, maxBarHeight));
    const totalBandsHeight =
      colorCount * barHeight + Math.max(0, colorCount - 1) * bandGap;
    const startY = Math.round(
      headerHeight + Math.max(0, (availableBandHeight - totalBandsHeight) / 2),
    );

    const bars: BarRectLayout[] = [];
    for (let index = 0; index < colorCount; index += 1) {
      const y = startY + index * (barHeight + bandGap);
      bars.push({
        index,
        x: 0,
        y,
        width: logicalWidth,
        height: barHeight,
        labelX: marginX,
        labelY: y + barHeight / 2,
        labelMaxWidth: logicalWidth - marginX * 2,
        labelAlign: "left",
      });
    }

    const titleFontSize = Math.round(
      Math.max(24, Math.min(50, headerHeight * 0.25)),
    );
    const titleY = Math.round(headerHeight * 0.54);

    const hexFontSize = Math.round(
      Math.max(16, Math.min(34, barHeight * 0.38, logicalWidth * 0.032)),
    );
    const footerFontSize = Math.round(
      Math.max(12, Math.min(18, footerHeight * 0.13)),
    );
    const footerY = Math.round(logicalHeight - footerHeight * 0.5);

    return {
      layoutMode,
      aspectRatio,
      labelMode,
      orientation: "horizontal-bars",
      primaryColorIndex,
      logicalWidth,
      logicalHeight,
      scale,
      pixelWidth: Math.round(logicalWidth * scale),
      pixelHeight: Math.round(logicalHeight * scale),
      barRadius: 0,
      titleX: marginX,
      titleY,
      titleAlign: "left",
      primaryCaptionX: logicalWidth - marginX,
      primaryCaptionY: footerY,
      bars,
      standardMeta: {
        marginX,
        headerHeight,
        footerHeight,
        footerY,
        bandGap,
        titleY,
        titleFontSize,
        hexFontSize,
        footerFontSize,
      },
    };
  }

  const isHorizontalStack = aspectRatio === "3:4" || aspectRatio === "9:16";
  const orientation: PaletteBarOrientation = isHorizontalStack
    ? "horizontal-bars"
    : "vertical-bars";

  const bars: BarRectLayout[] = [];
  let titleX: number;
  let titleY: number;
  const titleAlign: "left" | "center" = "left";
  let primaryCaptionX: number;
  let primaryCaptionY: number;

  if (orientation === "vertical-bars") {
    // Sleek vertical bars arranged horizontally with generous museum-style whitespace
    const maxGroupWidthRatio =
      aspectRatio === "16:9" ? 0.62 : aspectRatio === "1:1" ? 0.66 : 0.72;
    const maxGroupWidth = logicalWidth * maxGroupWidthRatio;

    const gap =
      colorCount <= 3
        ? 30
        : colorCount <= 5
          ? 24
          : colorCount <= 6
            ? 20
            : 16;

    const idealBarWidth =
      colorCount <= 3
        ? 72
        : colorCount <= 5
          ? 64
          : colorCount <= 6
            ? 58
            : 52;
    const maxFittingBarWidth = Math.floor(
      (maxGroupWidth - gap * (colorCount - 1)) / colorCount,
    );
    const barWidth = Math.max(40, Math.min(idealBarWidth, maxFittingBarWidth));

    const barHeight =
      aspectRatio === "16:9"
        ? layoutMode === "primary-bg"
          ? 210
          : 236
        : aspectRatio === "1:1"
          ? layoutMode === "primary-bg"
            ? 320
            : 350
          : layoutMode === "primary-bg"
            ? 220
            : 250;

    const totalGroupWidth = colorCount * barWidth + (colorCount - 1) * gap;
    const startX = Math.round((logicalWidth - totalGroupWidth) / 2);

    const labelBlockHeight =
      labelMode === "none" ? 0 : labelMode === "hex-name" ? 44 : 26;

    // Give primary-bg slightly lower gravity in 16:9 to open up upper breathing space
    const verticalCenterBias =
      aspectRatio === "16:9" && layoutMode === "primary-bg" ? 0.55 : 0.5;
    const groupTotalHeight = barHeight + labelBlockHeight;
    const barY = Math.round(
      logicalHeight * verticalCenterBias - groupTotalHeight / 2,
    );

    const labelSlotWidth = barWidth + Math.floor(gap * 0.75);
    for (let index = 0; index < colorCount; index += 1) {
      const x = startX + index * (barWidth + gap);
      bars.push({
        index,
        x,
        y: barY,
        width: barWidth,
        height: barHeight,
        labelX: x + barWidth / 2,
        labelY: barY + barHeight + 16,
        labelMaxWidth: Math.max(barWidth + 10, labelSlotWidth),
        labelAlign: "center",
      });
    }

    if (aspectRatio === "16:9") {
      titleX = 64;
      titleY = 50;
      primaryCaptionX = logicalWidth - 64;
      primaryCaptionY = 50;
    } else if (aspectRatio === "1:1") {
      titleX = 68;
      titleY = logicalHeight - 62;
      primaryCaptionX = logicalWidth - 68;
      primaryCaptionY = logicalHeight - 62;
    } else {
      titleX = 56;
      titleY = logicalHeight - 48;
      primaryCaptionX = logicalWidth - 56;
      primaryCaptionY = logicalHeight - 48;
    }
  } else {
    // Vertical poster (3:4) & Mobile wallpaper (9:16): slim horizontal strips stacked vertically
    const isWallpaper = aspectRatio === "9:16";
    const hasLabels = labelMode !== "none";
    const labelColWidth = hasLabels ? (labelMode === "hex-name" ? 176 : 104) : 0;
    const labelGap = hasLabels ? 24 : 0;

    const barWidth = isWallpaper
      ? hasLabels
        ? 470
        : 580
      : hasLabels
        ? 500
        : 620;

    const totalUnitWidth = barWidth + labelGap + labelColWidth;
    const barX = Math.round((logicalWidth - totalUnitWidth) / 2);

    const barHeight =
      colorCount <= 3
        ? 44
        : colorCount <= 5
          ? 38
          : colorCount <= 6
            ? 34
            : 28;
    const rowGap =
      colorCount <= 4 ? 24 : colorCount <= 6 ? 20 : 16;

    const totalStackHeight =
      colorCount * barHeight + (colorCount - 1) * rowGap;

    // 9:16 keeps top ~54% clear for lock-screen clock; 3:4 leaves ~42% top breathing room
    const minTopY = isWallpaper ? 980 : 540;
    const bottomSafe = isWallpaper ? 200 : 140;
    const availableBandHeight = logicalHeight - minTopY - bottomSafe;
    const startY = Math.round(
      minTopY + Math.max(0, (availableBandHeight - totalStackHeight) / 2),
    );

    for (let index = 0; index < colorCount; index += 1) {
      const y = startY + index * (barHeight + rowGap);
      bars.push({
        index,
        x: barX,
        y,
        width: barWidth,
        height: barHeight,
        labelX: barX + barWidth + labelGap,
        labelY: y + barHeight / 2,
        labelMaxWidth: labelColWidth,
        labelAlign: "left",
      });
    }

    titleX = 72;
    titleY = isWallpaper ? logicalHeight - 96 : logicalHeight - 68;
    primaryCaptionX = logicalWidth - 72;
    primaryCaptionY = titleY;
  }

  return {
    layoutMode,
    aspectRatio,
    labelMode,
    orientation,
    primaryColorIndex,
    logicalWidth,
    logicalHeight,
    scale,
    pixelWidth: Math.round(logicalWidth * scale),
    pixelHeight: Math.round(logicalHeight * scale),
    barRadius: BAR_RADIUS,
    titleX,
    titleY,
    titleAlign,
    primaryCaptionX,
    primaryCaptionY,
    bars,
  };
}

/**
 * Draw a rounded rectangle path without relying on ctx.roundRect.
 *
 * 兼容性圆角矩形路径封装（不依赖 CanvasRenderingContext2D.roundRect）。
 */
function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(Math.max(0, radius), width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  if (r > 0) ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  if (r > 0) ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  if (r > 0) ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  if (r > 0) ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Draw the minimalist geometric vector emblem for the standard poster bottom-right signature.
 *
 * 使用原生 Canvas 路径绘制极简几何菱形调色徽标。
 */
function drawBrandEmblem(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  size: number,
  strokeColor: string,
): void {
  const half = size / 2;
  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = Math.max(1.25, size * 0.08);
  ctx.lineJoin = "miter";

  // Outer crisp diamond
  ctx.beginPath();
  ctx.moveTo(centerX, centerY - half);
  ctx.lineTo(centerX + half, centerY);
  ctx.lineTo(centerX, centerY + half);
  ctx.lineTo(centerX - half, centerY);
  ctx.closePath();
  ctx.stroke();

  // Inner concentric facet diamond
  const inner = half * 0.45;
  ctx.beginPath();
  ctx.moveTo(centerX, centerY - inner);
  ctx.lineTo(centerX + inner, centerY);
  ctx.lineTo(centerX, centerY + inner);
  ctx.lineTo(centerX - inner, centerY);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function formatCollectionLabel(categoryLabel?: string): string {
  const cleaned = categoryLabel?.trim();
  if (!cleaned) return "CUSTOM COLOR COLLECTION";
  const hasCjk = /[\u4e00-\u9fff]/.test(cleaned);
  if (hasCjk) return cleaned;
  const upper = cleaned.toUpperCase();
  return upper.includes("COLLECTION") ? upper : `${upper} COLLECTION`;
}

/**
 * Render the editorial magazine-poster `standard` layout onto a scaled 2D context.
 *
 * 绘制杂志海报风「标准版式」色卡：干净底色、统一左对齐网格、双行标题、通栏直角水平色带（内置左对齐粗体 HEX 与防融合上下细线）及底部左右对称落款。
 */
function renderStandardPoster(
  ctx: CanvasRenderingContext2D,
  input: PaletteImageInput,
  safeColors: readonly PaletteImageColor[],
  layout: PaletteImageLayout,
  theme: PaletteImageTheme,
): void {
  const stdTokens = STANDARD_THEME_TOKENS[theme];
  const meta = layout.standardMeta!;

  // 1. Clean poster canvas background (#FFFFFF light / #141416 dark)
  ctx.fillStyle = stdTokens.canvasBg;
  ctx.fillRect(0, 0, layout.logicalWidth, layout.logicalHeight);

  // 2. Top-left single-line palette name (omitted when empty or in pure "none" mode)
  if (layout.labelMode !== "none") {
    const paletteName = input.name.trim();
    if (paletteName) {
      const maxTitleWidth = layout.logicalWidth - meta.marginX * 2;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.font = `800 ${meta.titleFontSize}px ${SANS_FONT_STACK}`;
      ctx.fillStyle = stdTokens.headlineColor;
      ctx.fillText(
        truncateCanvasText(paletteName, maxTitleWidth, (s) =>
          ctx.measureText(s).width,
        ),
        meta.marginX,
        meta.titleY,
      );
    }
  }

  // 3. Full-bleed sharp horizontal color bands with interior bold HEX & anti-blend dividers
  layout.bars.forEach((bar, idx) => {
    const item = safeColors[idx];
    const hex =
      normalizeHex(item?.hex ?? DEFAULT_BASE_COLOR) ?? DEFAULT_BASE_COLOR;
    const colorName = item?.name?.trim() ?? "";

    // Full-bleed edge-to-edge sharp rectangle (x = 0, width = logicalWidth, borderRadius = 0)
    ctx.fillStyle = hex;
    ctx.fillRect(bar.x, bar.y, bar.width, bar.height);

    // Anti-blend top/bottom 1px hairline dividers when band blends into canvas background
    if (getContrastRatio(hex, stdTokens.canvasBg) < 1.25) {
      ctx.beginPath();
      ctx.moveTo(0, bar.y + 0.5);
      ctx.lineTo(bar.width, bar.y + 0.5);
      ctx.moveTo(0, bar.y + bar.height - 0.5);
      ctx.lineTo(bar.width, bar.y + bar.height - 0.5);
      ctx.strokeStyle = stdTokens.dividerStroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    if (layout.labelMode === "none") return;

    const isDarkBand = getReadableTextColor(hex) === "#FFFFFF";
    const bandInk = isDarkBand ? "#FFFFFF" : "#0F172A";
    const bandSubInk = isDarkBand
      ? "rgba(255, 255, 255, 0.78)"
      : "rgba(15, 23, 42, 0.72)";

    // Left-aligned bold uppercase HEX on the unified marginX axis
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = `800 ${meta.hexFontSize}px ${SANS_FONT_STACK}`;
    ctx.fillStyle = bandInk;
    ctx.fillText(hex, bar.labelX, bar.labelY);

    // Optional right-aligned color name in hex-name mode
    if (layout.labelMode === "hex-name" && colorName) {
      const hexWidth = ctx.measureText(hex).width;
      const nameMaxWidth = Math.max(
        40,
        bar.labelMaxWidth - hexWidth - 24,
      );
      const nameFontSize = Math.round(
        Math.max(13, Math.min(22, meta.hexFontSize * 0.62)),
      );
      ctx.textAlign = "right";
      ctx.font = `500 ${nameFontSize}px ${SANS_FONT_STACK}`;
      ctx.fillStyle = bandSubInk;
      ctx.fillText(
        truncateCanvasText(colorName, nameMaxWidth, (s) =>
          ctx.measureText(s).width,
        ),
        layout.logicalWidth - meta.marginX,
        bar.labelY,
      );
    }
  });

  // 4. Bottom symmetric signature bar (omitted in pure "none" mode)
  if (layout.labelMode !== "none") {
    const collectionText = formatCollectionLabel(input.categoryLabel);
    const maxCollectionWidth = layout.logicalWidth * 0.46;

    // Left: collection / category label along marginX
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = `700 ${meta.footerFontSize}px ${SANS_FONT_STACK}`;
    ctx.fillStyle = stdTokens.footerColor;
    ctx.fillText(
      truncateCanvasText(collectionText, maxCollectionWidth, (s) =>
        ctx.measureText(s).width,
      ),
      meta.marginX,
      meta.footerY,
    );

    // Right: geometric emblem + two-line brand signature aligned to right marginX
    const rightEdge = layout.logicalWidth - meta.marginX;
    const brandMainSize = Math.max(11, Math.round(meta.footerFontSize * 0.88));
    const brandSubSize = Math.max(10, Math.round(meta.footerFontSize * 0.72));
    const lineOffset = Math.round(brandMainSize * 0.64);

    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.font = `700 ${brandMainSize}px ${SANS_FONT_STACK}`;
    const mainWidth = ctx.measureText("WEB TOOLBOX").width;
    ctx.fillStyle = stdTokens.footerColor;
    ctx.fillText("WEB TOOLBOX", rightEdge, meta.footerY - lineOffset);

    ctx.font = `400 ${brandSubSize}px ${SANS_FONT_STACK}`;
    const subWidth = ctx.measureText("COLOR PALETTE").width;
    ctx.fillStyle = stdTokens.footerMutedColor;
    ctx.fillText("COLOR PALETTE", rightEdge, meta.footerY + lineOffset);

    const textBlockWidth = Math.max(mainWidth, subWidth);
    const emblemSize = Math.round(Math.max(18, Math.min(28, brandMainSize * 1.65)));
    const emblemGap = Math.round(Math.max(10, emblemSize * 0.48));
    const emblemCenterX = rightEdge - textBlockWidth - emblemGap - emblemSize / 2;
    drawBrandEmblem(
      ctx,
      emblemCenterX,
      meta.footerY,
      emblemSize,
      stdTokens.footerColor,
    );
  }
}

/**
 * Render the "gradient-card" layout: top smooth multi-color gradient hero banner
 * paired with a clean bottom swatch strip showing circular color chips + HEX/name labels.
 */
function renderGradientCardPoster(
  ctx: CanvasRenderingContext2D,
  input: PaletteImageInput,
  safeColors: readonly PaletteImageColor[],
  layout: PaletteImageLayout,
  theme: PaletteImageTheme,
): void {
  const tokens = STANDARD_THEME_TOKENS[theme];
  const W = layout.logicalWidth;
  const H = layout.logicalHeight;
  const pad = Math.round(Math.min(W, H) * 0.06);
  const cardBg = tokens.canvasBg;

  ctx.fillStyle = cardBg;
  ctx.fillRect(0, 0, W, H);

  const hasLabels = layout.labelMode !== "none";
  const footerH = hasLabels ? Math.round(Math.max(116, Math.min(180, H * 0.28))) : Math.round(Math.max(56, H * 0.14));
  const heroX = pad;
  const heroY = pad;
  const heroW = W - pad * 2;
  const heroH = Math.max(120, H - pad * 2 - footerH - Math.round(pad * 0.45));
  const heroRadius = Math.round(Math.max(14, Math.min(28, Math.min(W, H) * 0.025)));

  // 1. Multi-color smooth linear gradient hero card
  const grad = ctx.createLinearGradient(heroX, heroY, heroX + heroW, heroY + heroH);
  const hexes = safeColors.map(
    (c) => normalizeHex(c.hex ?? DEFAULT_BASE_COLOR) ?? DEFAULT_BASE_COLOR,
  );
  if (hexes.length === 1) {
    grad.addColorStop(0, hexes[0]);
    grad.addColorStop(1, hexes[0]);
  } else {
    hexes.forEach((hex, idx) => {
      grad.addColorStop(idx / (hexes.length - 1), hex);
    });
  }

  traceRoundedRect(ctx, heroX, heroY, heroW, heroH, heroRadius);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle =
    theme === "dark" ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Optional title badge inside top-left of gradient card
  const paletteName = input.name.trim();
  if (hasLabels && paletteName) {
    const titleSize = Math.round(Math.max(20, Math.min(34, Math.min(W, H) * 0.036)));
    ctx.font = `700 ${titleSize}px ${SANS_FONT_STACK}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    const textColor = getReadableTextColor(hexes[0]);
    ctx.fillStyle = textColor;
    ctx.fillText(
      truncateCanvasText(paletteName, heroW - pad * 1.4, (s) => ctx.measureText(s).width),
      heroX + Math.round(pad * 0.65),
      heroY + Math.round(pad * 0.55),
    );
  }

  // 2. Bottom swatch chips row
  const stripY = heroY + heroH + Math.round(pad * 0.5);
  const count = safeColors.length;
  const colW = heroW / count;
  const chipRadius = Math.round(Math.max(14, Math.min(26, Math.min(colW * 0.28, footerH * 0.26))));
  const chipCy = stripY + chipRadius + 8;

  safeColors.forEach((item, idx) => {
    const hex = hexes[idx];
    const cx = heroX + colW * idx + colW / 2;

    ctx.beginPath();
    ctx.arc(cx, chipCy, chipRadius, 0, Math.PI * 2);
    ctx.fillStyle = hex;
    ctx.fill();
    if (getContrastRatio(hex, cardBg) < 1.35) {
      ctx.strokeStyle =
        theme === "dark" ? "rgba(255,255,255,0.28)" : "rgba(0,0,0,0.18)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    if (hasLabels) {
      const hexSize = Math.round(Math.max(11, Math.min(16, colW * 0.14)));
      ctx.font = `700 ${hexSize}px ${MONO_FONT_STACK}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = tokens.headlineColor;
      ctx.fillText(hex, cx, chipCy + chipRadius + 10);

      if (layout.labelMode === "hex-name" && item.name?.trim()) {
        const nameSize = Math.round(Math.max(10, hexSize - 2));
        ctx.font = `500 ${nameSize}px ${SANS_FONT_STACK}`;
        ctx.fillStyle = tokens.footerMutedColor;
        ctx.fillText(
          truncateCanvasText(item.name.trim(), colW - 8, (s) => ctx.measureText(s).width),
          cx,
          chipCy + chipRadius + 14 + hexSize,
        );
      }
    }
  });
}

/**
 * Render a 2x high-DPI palette PNG onto an HTMLCanvasElement using native Canvas 2D API.
 * - `standard`: editorial magazine poster with full-bleed bands and left-aligned grid.
 * - `primary-bg`: full-bleed primary color canvas with slim rounded bars & outside labels.
 * - `gradient-card`: multi-color smooth gradient hero paired with bottom swatch chips.
 *
 * 使用原生 HTML5 Canvas 2D API 绘制 2x 高清色卡图（支持「极简标准」「主色背景」「渐变色卡」三版式）。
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

  const safeColors =
    input.colors.length > 0
      ? input.colors
      : [{ hex: DEFAULT_BASE_COLOR, name: undefined }];

  const layout = computePaletteImageLayout(
    { ...input, colors: safeColors },
    options,
  );

  canvas.width = layout.pixelWidth;
  canvas.height = layout.pixelHeight;

  ctx.save();
  ctx.scale(layout.scale, layout.scale);

  if (layout.layoutMode === "standard") {
    renderStandardPoster(
      ctx,
      input,
      safeColors,
      layout,
      options.theme ?? "light",
    );
    ctx.textAlign = "left";
    ctx.restore();
    return canvas;
  }

  if (layout.layoutMode === "gradient-card") {
    renderGradientCardPoster(
      ctx,
      input,
      safeColors,
      layout,
      options.theme ?? "light",
    );
    ctx.textAlign = "left";
    ctx.restore();
    return canvas;
  }

  // Primary-BG layout (preserved unchanged)
  const primaryHex =
    normalizeHex(
      safeColors[layout.primaryColorIndex]?.hex ?? DEFAULT_BASE_COLOR,
    ) ?? DEFAULT_BASE_COLOR;
  const bgTokens = resolvePrimaryBgTokens(primaryHex);
  const canvasBg = bgTokens.primaryHex;
  const titleColor = bgTokens.titleColor;
  const hexColor = bgTokens.hexColor;
  const nameColor = bgTokens.nameColor;

  // 1. Full-bleed primary canvas background
  ctx.fillStyle = canvasBg;
  ctx.fillRect(0, 0, layout.logicalWidth, layout.logicalHeight);

  // 2. Refined slim color bars + whisper-quiet outside labels
  layout.bars.forEach((bar, idx) => {
    const item = safeColors[idx];
    const hex =
      normalizeHex(item?.hex ?? DEFAULT_BASE_COLOR) ?? DEFAULT_BASE_COLOR;
    const colorName = item?.name?.trim() ?? "";
    const isSelectedPrimary = idx === layout.primaryColorIndex;

    // Fill crisp slim rounded bar
    traceRoundedRect(ctx, bar.x, bar.y, bar.width, bar.height, layout.barRadius);
    ctx.fillStyle = hex;
    ctx.fill();

    // Anti-blend hairline stroke when bar matches or closely approaches background luminance
    const blendsWithBg =
      isSelectedPrimary || getContrastRatio(hex, canvasBg) < 1.3;
    if (blendsWithBg) {
      traceRoundedRect(
        ctx,
        bar.x + 0.5,
        bar.y + 0.5,
        bar.width - 1,
        bar.height - 1,
        layout.barRadius,
      );
      ctx.strokeStyle = isSelectedPrimary
        ? bgTokens.primaryBarStroke
        : bgTokens.barStroke;
      ctx.lineWidth = isSelectedPrimary ? 1.25 : 1;
      ctx.stroke();
    }

    // Subtle outside dot marker for the active background color in primary-bg mode (never covers bar interior)
    if (isSelectedPrimary) {
      ctx.beginPath();
      const dotX =
        layout.orientation === "vertical-bars"
          ? bar.x + bar.width / 2
          : bar.x - 14;
      const dotY =
        layout.orientation === "vertical-bars"
          ? bar.y - 12
          : bar.y + bar.height / 2;
      ctx.arc(dotX, dotY, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = bgTokens.indicatorDotColor;
      ctx.fill();
    }

    // Quiet outside labels (skipped entirely in pure "none" mode)
    if (layout.labelMode === "none") return;

    const showName = layout.labelMode === "hex-name" && Boolean(colorName);
    const hexFontSize =
      layout.orientation === "vertical-bars" && bar.width < 56 ? 11 : 12.5;

    ctx.textAlign = bar.labelAlign;
    ctx.font = `400 ${hexFontSize}px ${MONO_FONT_STACK}`;
    ctx.fillStyle = hexColor;

    if (layout.orientation === "vertical-bars") {
      ctx.textBaseline = "top";
      ctx.fillText(
        truncateCanvasText(hex, bar.labelMaxWidth, (s) =>
          ctx.measureText(s).width,
        ),
        bar.labelX,
        bar.labelY,
      );

      if (showName) {
        ctx.font = `400 11px ${SANS_FONT_STACK}`;
        ctx.fillStyle = nameColor;
        ctx.fillText(
          truncateCanvasText(colorName, bar.labelMaxWidth, (s) =>
            ctx.measureText(s).width,
          ),
          bar.labelX,
          bar.labelY + 19,
        );
      }
    } else {
      // Horizontal stacked strips: align labels cleanly to the right of the strip
      if (showName) {
        ctx.textBaseline = "middle";
        const hexText = hex;
        const hexW = ctx.measureText(hexText).width;
        const canFitInline = hexW + 14 + 44 <= bar.labelMaxWidth;
        if (canFitInline && bar.height < 34) {
          ctx.fillText(hexText, bar.labelX, bar.labelY);
          ctx.font = `400 11.5px ${SANS_FONT_STACK}`;
          ctx.fillStyle = nameColor;
          ctx.fillText(
            truncateCanvasText(
              colorName,
              bar.labelMaxWidth - hexW - 12,
              (s) => ctx.measureText(s).width,
            ),
            bar.labelX + hexW + 12,
            bar.labelY,
          );
        } else {
          ctx.fillText(hexText, bar.labelX, bar.labelY - 8);
          ctx.font = `400 11.5px ${SANS_FONT_STACK}`;
          ctx.fillStyle = nameColor;
          ctx.fillText(
            truncateCanvasText(colorName, bar.labelMaxWidth, (s) =>
              ctx.measureText(s).width,
            ),
            bar.labelX,
            bar.labelY + 9,
          );
        }
      } else {
        ctx.textBaseline = "middle";
        ctx.fillText(
          truncateCanvasText(hex, bar.labelMaxWidth, (s) =>
            ctx.measureText(s).width,
          ),
          bar.labelX,
          bar.labelY,
        );
      }
    }
  });

  // 3. Quiet corner palette title & primary HEX caption (only when labelMode !== "none")
  if (layout.labelMode !== "none") {
    const paletteTitle = input.name.trim();
    ctx.textBaseline = "middle";
    if (paletteTitle) {
      ctx.font = `400 14px ${SANS_FONT_STACK}`;
      ctx.fillStyle = titleColor;
      ctx.textAlign = layout.titleAlign;
      ctx.fillText(
        truncateCanvasText(paletteTitle, layout.logicalWidth * 0.55, (s) =>
          ctx.measureText(s).width,
        ),
        layout.titleX,
        layout.titleY,
      );
    }

    ctx.font = `400 12px ${MONO_FONT_STACK}`;
    ctx.fillStyle = titleColor;
    ctx.textAlign = "right";
    ctx.fillText(primaryHex, layout.primaryCaptionX, layout.primaryCaptionY);
  }

  ctx.textAlign = "left";
  ctx.restore();
  return canvas;
}

export function renderPaletteToDataUrl(
  input: PaletteImageInput,
  options: PaletteImageOptions = {},
): string {
  const canvas = renderPaletteToCanvas(input, options);
  try {
    return canvas.toDataURL("image/png");
  } finally {
    releaseCanvas(canvas);
  }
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
  try {
    const blob = await exportPaletteCanvasToBlob(canvas);
    const fileName = getPaletteImageFileName(
      input,
      options.layout ?? "standard",
      options.aspectRatio ?? "auto",
    );
    downloadBlob(blob, fileName);
    return fileName;
  } finally {
    releaseCanvas(canvas);
  }
}

export { isClipboardImageSupported };

export async function copyPaletteImageToClipboard(
  input: PaletteImageInput,
  options: PaletteImageOptions = {},
): Promise<CopyImageResult> {
  if (!isClipboardImageSupported()) {
    return "unsupported";
  }
  const canvas = renderPaletteToCanvas(input, options);
  try {
    const blob = await exportPaletteCanvasToBlob(canvas);
    const copied = await copyBlobImageToClipboard(blob);
    return copied ? "copied" : "failed";
  } catch {
    return "failed";
  } finally {
    releaseCanvas(canvas);
  }
}
