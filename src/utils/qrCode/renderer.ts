/**
 * @file Pure local SVG & Canvas PNG renderers for T-15 QR Code Generator.
 *
 * - SVG renderer emits clean, script-free vector markup with explicit viewBox and background rect.
 * - PNG renderer enforces SRS-08 integer module width (>= 2 px) and centered alignment within
 *   the requested pixel dimensions, and releases offscreen Canvas buffers in `finally`.
 */

import { canvasToPngBlob, releaseCanvas } from "../browser/fileExport.ts";
import { QR_LIMITS, type QrMatrix } from "./types.ts";

export interface QrRenderOptions {
  size: number;
  margin: number;
  foreground: string;
  background: string;
}

/**
 * Render a QR matrix to a clean, self-contained SVG string with merged horizontal dark runs.
 */
export function renderQrSvg(
  matrix: QrMatrix,
  options: QrRenderOptions,
): string {
  const { size, margin, foreground, background } = options;
  const n = matrix.size;
  const total = n + margin * 2;
  const parts: string[] = [];

  for (let y = 0; y < n; y++) {
    let x = 0;
    while (x < n) {
      if (!matrix.modules[y * n + x]) {
        x++;
        continue;
      }
      const startX = x;
      while (x < n && matrix.modules[y * n + x]) {
        x++;
      }
      const runLen = x - startX;
      parts.push(`M${startX + margin} ${y + margin}h${runLen}v1h-${runLen}z`);
    }
  }

  const pathData = parts.join("");
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges" role="img" aria-label="QR Code">`,
    `<rect width="${total}" height="${total}" fill="${background}"/>`,
    `<path fill="${foreground}" d="${pathData}"/>`,
    `</svg>`,
  ].join("");
}

/**
 * Compute integer module pixel size for PNG export (SRS-08: must be >= 2 px per module).
 */
export function computePngModulePx(
  size: number,
  matrixSize: number,
  margin: number,
): number {
  const totalModules = matrixSize + margin * 2;
  if (totalModules <= 0) return 0;
  return Math.floor(size / totalModules);
}

/**
 * Draw a QR matrix onto an HTMLCanvasElement with integer module pixel width centered in `size x size`.
 * Returns `false` if PNG module pixel size is below the SRS-08 minimum (2 px) or 2D context is unavailable.
 */
export function renderQrToCanvas(
  matrix: QrMatrix,
  canvas: HTMLCanvasElement,
  options: QrRenderOptions,
): boolean {
  const { size, margin, foreground, background } = options;
  const n = matrix.size;
  const totalModules = n + margin * 2;
  const modulePx = computePngModulePx(size, n, margin);
  if (modulePx < QR_LIMITS.minPngModulePx) {
    return false;
  }

  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;

  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, size, size);

  const drawSize = modulePx * totalModules;
  const offset = Math.floor((size - drawSize) / 2);

  ctx.fillStyle = foreground;
  for (let y = 0; y < n; y++) {
    let x = 0;
    while (x < n) {
      if (!matrix.modules[y * n + x]) {
        x++;
        continue;
      }
      const startX = x;
      while (x < n && matrix.modules[y * n + x]) {
        x++;
      }
      const runLen = x - startX;
      ctx.fillRect(
        offset + (startX + margin) * modulePx,
        offset + (y + margin) * modulePx,
        runLen * modulePx,
        modulePx,
      );
    }
  }

  return true;
}

/**
 * Render a QR matrix onto a temporary offscreen canvas, export a PNG Blob, and release the canvas.
 */
export async function exportQrPngBlob(
  matrix: QrMatrix,
  options: QrRenderOptions,
): Promise<Blob | null> {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  try {
    const ok = renderQrToCanvas(matrix, canvas, options);
    if (!ok) return null;
    return await canvasToPngBlob(canvas);
  } finally {
    releaseCanvas(canvas);
  }
}
