/**
 * @file Zero-dependency HTML5 Canvas 2D high-resolution wallpaper renderer & exporter
 * for Gradient Studio. Reuses blob/clipboard helpers from paletteImageExporter.ts.
 *
 * 渐变实验室原生 Canvas 高清壁纸导出引擎：支持 16:9 / 4K / 9:16 / 1:1 / 3:4 全分辨率渲染，精准还原基础渐变、弥散网格多层叠加、渐变文字及离屏噪点颗粒纹理，复用剪贴板与 Blob 下载封装。
 */
import {
  clamp,
  DEFAULT_BASE_COLOR,
  hexToRgb,
  normalizeHex,
} from "../../features/color-palette/colorMath.ts";
import {
  exportPaletteCanvasToBlob,
  isClipboardImageSupported,
  type CopyImageResult,
} from "../../features/color-palette/paletteImageExporter.ts";
import type {
  GradientStudioState,
  WallpaperAspect,
} from "../../types/gradientStudio.ts";
import { getWallpaperResolution, isShaderMode, sortStops } from "./engine.ts";
import { renderShaderToOffscreenCanvas } from "./webgl/shaderRenderer.ts";

export { isClipboardImageSupported };
export type { CopyImageResult };

export function getWallpaperFileName(
  mode: GradientStudioState["mode"],
  aspect: WallpaperAspect,
): string {
  const ratioSlug = aspect.replace(":", "x");
  return `gradient-${mode}-${ratioSlug}.png`;
}

/**
 * Compute start & end coordinates matching CSS `linear-gradient(<angle>deg, ...)`.
 */
function computeLinearGradientCoords(
  width: number,
  height: number,
  angleDeg: number,
): [number, number, number, number] {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const halfLen = (Math.abs(width * cos) + Math.abs(height * sin)) / 2;
  const cx = width / 2;
  const cy = height / 2;
  return [
    cx - cos * halfLen,
    cy - sin * halfLen,
    cx + cos * halfLen,
    cy + sin * halfLen,
  ];
}

/**
 * Create a fast tileable offscreen grayscale noise texture for Canvas grain compositing.
 */
function createGrainTileCanvas(scale: number): HTMLCanvasElement {
  const tileSize = Math.round(clamp(160 * scale, 96, 320));
  const noiseCanvas = document.createElement("canvas");
  noiseCanvas.width = tileSize;
  noiseCanvas.height = tileSize;
  const nCtx = noiseCanvas.getContext("2d");
  if (!nCtx) return noiseCanvas;

  const imageData = nCtx.createImageData(tileSize, tileSize);
  const data = imageData.data;
  // Deterministic fast LCG PRNG so exports stay crisp and flicker-free
  let seed = 0x9e3779b9;
  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = (seed >>> 24) & 0xff;
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
  nCtx.putImageData(imageData, 0, 0);
  return noiseCanvas;
}

function drawGrainOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  opacity: number,
  scale: number,
): void {
  if (opacity <= 0) return;
  const tile = createGrainTileCanvas(scale);
  const pattern = ctx.createPattern(tile, "repeat");
  if (!pattern) return;

  ctx.save();
  ctx.globalAlpha = clamp(opacity, 0, 0.45);
  ctx.globalCompositeOperation = "overlay";
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

/**
 * Render the active GradientStudioState onto an HTMLCanvasElement at the exact target resolution.
 */
export function renderGradientToCanvas(
  state: GradientStudioState,
  aspect: WallpaperAspect = "16:9",
): HTMLCanvasElement {
  const { width, height } = getWallpaperResolution(aspect);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context is unavailable.");
  }

  if (state.mode === "mesh") {
    ctx.fillStyle = normalizeHex(state.meshBaseColor) ?? "#0F172A";
    ctx.fillRect(0, 0, width, height);

    const diag = Math.hypot(width, height);
    // CSS background-image stacks index 0 on top, so draw from last to first
    for (let idx = state.meshNodes.length - 1; idx >= 0; idx -= 1) {
      const node = state.meshNodes[idx];
      const hex = normalizeHex(node.color) ?? DEFAULT_BASE_COLOR;
      const { r, g, b } = hexToRgb(hex);
      const cx = (clamp(node.x, 0, 100) / 100) * width;
      const cy = (clamp(node.y, 0, 100) / 100) * height;
      const radius = Math.max(
        10,
        (clamp(node.spread, 25, 85) / 100) * diag * 0.62,
      );

      const radial = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      radial.addColorStop(0, `rgba(${r}, ${g}, ${b}, 1)`);
      radial.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.45)`);
      radial.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, width, height);
    }

    if (state.grain.enabled) {
      drawGrainOverlay(
        ctx,
        width,
        height,
        state.grain.opacity,
        state.grain.scale,
      );
    }
    return canvas;
  }

  const ordered = sortStops(state.stops);

  if (state.mode === "text") {
    ctx.fillStyle =
      state.textConfig.canvasBg === "dark" ? "#141311" : "#FFFFFF";
    ctx.fillRect(0, 0, width, height);

    const [x0, y0, x1, y1] = computeLinearGradientCoords(
      width,
      height,
      state.textConfig.angle,
    );
    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const stop of ordered) {
      grad.addColorStop(
        clamp(stop.position, 0, 100) / 100,
        normalizeHex(stop.color) ?? DEFAULT_BASE_COLOR,
      );
    }

    const scaledFontSize = Math.round(
      (state.textConfig.fontSize / 56) * Math.min(width, height) * 0.14,
    );
    ctx.font = `${state.textConfig.fontWeight} ${scaledFontSize}px "IBM Plex Sans", system-ui, -apple-system, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = grad;
    ctx.fillText(
      state.textConfig.text || "Gradient Studio",
      width / 2,
      height / 2,
      width * 0.86,
    );
    return canvas;
  }

  // Basic gradient: linear / radial / conic
  if (state.basicType === "radial") {
    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.hypot(width, height) / 2;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    for (const stop of ordered) {
      grad.addColorStop(
        clamp(stop.position, 0, 100) / 100,
        normalizeHex(stop.color) ?? DEFAULT_BASE_COLOR,
      );
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (
    state.basicType === "conic" &&
    typeof ctx.createConicGradient === "function"
  ) {
    const startAngleRad = ((state.angle - 90) * Math.PI) / 180;
    const grad = ctx.createConicGradient(startAngleRad, width / 2, height / 2);
    for (const stop of ordered) {
      grad.addColorStop(
        clamp(stop.position, 0, 100) / 100,
        normalizeHex(stop.color) ?? DEFAULT_BASE_COLOR,
      );
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else {
    const [x0, y0, x1, y1] = computeLinearGradientCoords(
      width,
      height,
      state.angle,
    );
    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const stop of ordered) {
      grad.addColorStop(
        clamp(stop.position, 0, 100) / 100,
        normalizeHex(stop.color) ?? DEFAULT_BASE_COLOR,
      );
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  if (state.grain.enabled) {
    drawGrainOverlay(
      ctx,
      width,
      height,
      state.grain.opacity,
      state.grain.scale,
    );
  }

  return canvas;
}

async function encodeGradientStateToBlob(
  state: GradientStudioState,
  aspect: WallpaperAspect,
  timeSeconds: number = 0,
): Promise<Blob> {
  if (isShaderMode(state.mode)) {
    const { width, height } = getWallpaperResolution(aspect);
    const offscreen = renderShaderToOffscreenCanvas(
      state,
      state.mode,
      width,
      height,
      timeSeconds,
    );
    if (offscreen) {
      try {
        return await exportPaletteCanvasToBlob(offscreen.canvas);
      } finally {
        offscreen.release();
      }
    }
  }
  const canvas = renderGradientToCanvas(state, aspect);
  return exportPaletteCanvasToBlob(canvas);
}

export async function downloadGradientWallpaper(
  state: GradientStudioState,
  aspect: WallpaperAspect = "16:9",
  timeSeconds: number = 0,
): Promise<string> {
  const blob = await encodeGradientStateToBlob(state, aspect, timeSeconds);
  const fileName = getWallpaperFileName(state.mode, aspect);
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

export async function copyGradientWallpaperToClipboard(
  state: GradientStudioState,
  aspect: WallpaperAspect = "16:9",
  timeSeconds: number = 0,
): Promise<CopyImageResult> {
  if (!isClipboardImageSupported()) {
    return "unsupported";
  }
  try {
    const blob = await encodeGradientStateToBlob(state, aspect, timeSeconds);
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    return "copied";
  } catch {
    return "failed";
  }
}
