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
export type PaletteImageLayoutMode = "standard" | "primary-bg";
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
  titleColor: string;
  hexColor: string;
  nameColor: string;
  hairlineStroke: string;
}

const STANDARD_THEME_TOKENS: Record<PaletteImageTheme, StandardThemeTokens> = {
  light: {
    canvasBg: "#FAFAFA",
    titleColor: "rgba(20, 20, 19, 0.56)",
    hexColor: "rgba(20, 20, 19, 0.72)",
    nameColor: "rgba(20, 20, 19, 0.52)",
    hairlineStroke: "rgba(20, 20, 19, 0.14)",
  },
  dark: {
    canvasBg: "#141416",
    titleColor: "rgba(245, 245, 244, 0.54)",
    hexColor: "rgba(245, 245, 244, 0.74)",
    nameColor: "rgba(245, 245, 244, 0.5)",
    hairlineStroke: "rgba(255, 255, 255, 0.18)",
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
      const width = safeCount >= 7 ? 1160 : 1080;
      return { width, height: 640 };
    }
  }
}

/**
 * Pure deterministic layout engine for all 5 aspect ratios, 2 layouts, 3 label modes,
 * and arbitrary swatch counts (2..8+). Ensures refined slim bar proportions, generous
 * breathing room, and strictly non-overlapping outside labels.
 *
 * 纯几何排版引擎：适配 5 种画布比例、2 种版式、3 种文字标记模式及 2～8+ 色块数量，保证留白充裕、条块利落且文字绝不压盖色块。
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
    resolveCanvasLogicalSize(aspectRatio, colorCount);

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
 * Render a minimalist 2x high-DPI palette PNG onto an HTMLCanvasElement using native
 * Canvas 2D API. Zero heavy dependencies, zero text overlaid on swatches.
 *
 * 使用原生 HTML5 Canvas 2D API 绘制极简高清色卡图，文字仅轻排于条形色块外侧边缘，绝不压盖色块中央。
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

  const isPrimaryBg = layout.layoutMode === "primary-bg";
  const primaryHex =
    normalizeHex(
      safeColors[layout.primaryColorIndex]?.hex ?? DEFAULT_BASE_COLOR,
    ) ?? DEFAULT_BASE_COLOR;

  const stdTokens = STANDARD_THEME_TOKENS[options.theme ?? "light"];
  const bgTokens = resolvePrimaryBgTokens(primaryHex);

  const canvasBg = isPrimaryBg ? bgTokens.primaryHex : stdTokens.canvasBg;
  const titleColor = isPrimaryBg ? bgTokens.titleColor : stdTokens.titleColor;
  const hexColor = isPrimaryBg ? bgTokens.hexColor : stdTokens.hexColor;
  const nameColor = isPrimaryBg ? bgTokens.nameColor : stdTokens.nameColor;

  canvas.width = layout.pixelWidth;
  canvas.height = layout.pixelHeight;

  ctx.save();
  ctx.scale(layout.scale, layout.scale);

  // 1. Pure serene canvas background
  ctx.fillStyle = canvasBg;
  ctx.fillRect(0, 0, layout.logicalWidth, layout.logicalHeight);

  // 2. Refined slim color bars + whisper-quiet outside labels
  layout.bars.forEach((bar, idx) => {
    const item = safeColors[idx];
    const hex =
      normalizeHex(item?.hex ?? DEFAULT_BASE_COLOR) ?? DEFAULT_BASE_COLOR;
    const colorName = item?.name?.trim() ?? "";
    const isSelectedPrimary = isPrimaryBg && idx === layout.primaryColorIndex;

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
      ctx.strokeStyle = isPrimaryBg
        ? isSelectedPrimary
          ? bgTokens.primaryBarStroke
          : bgTokens.barStroke
        : stdTokens.hairlineStroke;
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

  // 3. Quiet corner palette title (only when labelMode !== "none")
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

    if (isPrimaryBg) {
      ctx.font = `400 12px ${MONO_FONT_STACK}`;
      ctx.fillStyle = titleColor;
      ctx.textAlign = "right";
      ctx.fillText(primaryHex, layout.primaryCaptionX, layout.primaryCaptionY);
    }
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
  const fileName = getPaletteImageFileName(
    input,
    options.layout ?? "standard",
    options.aspectRatio ?? "auto",
  );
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
