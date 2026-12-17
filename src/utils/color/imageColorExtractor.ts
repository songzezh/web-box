/**
 * @file Zero-dependency browser image color palette extractor using offscreen Canvas
 * downsampling + deterministic Median-Cut / K-Means color quantization.
 * Always releases offscreen Canvas backing memory after sampling.
 *
 * 零依赖纯前端图片主色提取引擎：离屏缩图采样 + 确定性中位切分聚类（Median-Cut），提取 2～8 个高辨识度主色并在采样后立即释放 Canvas 内存。
 */
import { releaseCanvas } from "../browser/fileExport.ts";
import {
  clamp,
  rgbToHex,
  rgbToHsl,
} from "../../features/color-palette/colorMath.ts";

interface RgbSample {
  r: number;
  g: number;
  b: number;
}

interface ColorBox {
  samples: RgbSample[];
  rMin: number;
  rMax: number;
  gMin: number;
  gMax: number;
  bMin: number;
  bMax: number;
}

function createBox(samples: RgbSample[]): ColorBox {
  let rMin = 255;
  let rMax = 0;
  let gMin = 255;
  let gMax = 0;
  let bMin = 255;
  let bMax = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const s = samples[i];
    if (s.r < rMin) rMin = s.r;
    if (s.r > rMax) rMax = s.r;
    if (s.g < gMin) gMin = s.g;
    if (s.g > gMax) gMax = s.g;
    if (s.b < bMin) bMin = s.b;
    if (s.b > bMax) bMax = s.b;
  }
  return { samples, rMin, rMax, gMin, gMax, bMin, bMax };
}

function boxRange(box: ColorBox): number {
  return Math.max(
    box.rMax - box.rMin,
    box.gMax - box.gMin,
    box.bMax - box.bMin,
  );
}

function averageBox(box: ColorBox): RgbSample {
  let r = 0;
  let g = 0;
  let b = 0;
  const len = box.samples.length || 1;
  for (let i = 0; i < box.samples.length; i += 1) {
    r += box.samples[i].r;
    g += box.samples[i].g;
    b += box.samples[i].b;
  }
  return {
    r: Math.round(r / len),
    g: Math.round(g / len),
    b: Math.round(b / len),
  };
}

function rgbDistSq(a: RgbSample, b: RgbSample): number {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return dr * dr + dg * dg + db * db;
}

/**
 * Pure pixel-buffer color extractor (directly testable in Node without DOM Canvas).
 * Extracts `count` (clamped 2..8) deduplicated dominant HEX colors sorted by visual weight.
 */
export function extractPaletteFromRgba(
  rgba: Uint8ClampedArray | Uint8Array | number[],
  count: number = 5,
): string[] {
  const targetCount = clamp(Math.round(count), 2, 8);
  const samples: RgbSample[] = [];
  const totalPixels = Math.floor(rgba.length / 4);
  const stride = Math.max(1, Math.floor(totalPixels / 3600));

  for (let p = 0; p < totalPixels; p += stride) {
    const idx = p * 4;
    const alpha = rgba[idx + 3] ?? 255;
    if (alpha < 128) continue;
    samples.push({
      r: clamp(Math.round(rgba[idx] ?? 0), 0, 255),
      g: clamp(Math.round(rgba[idx + 1] ?? 0), 0, 255),
      b: clamp(Math.round(rgba[idx + 2] ?? 0), 0, 255),
    });
  }

  if (samples.length === 0) {
    return ["#3B82F6", "#1E293B"].slice(0, targetCount);
  }

  // Median-cut split into slightly more buckets than requested so near-duplicates can merge
  const maxBuckets = Math.min(samples.length, Math.max(targetCount * 2, 10));
  const boxes: ColorBox[] = [createBox(samples)];

  while (boxes.length < maxBuckets) {
    let splitIdx = -1;
    let bestScore = -1;
    for (let i = 0; i < boxes.length; i += 1) {
      const box = boxes[i];
      if (box.samples.length < 2) continue;
      const range = boxRange(box);
      if (range <= 4) continue;
      const score = range * Math.sqrt(box.samples.length);
      if (score > bestScore) {
        bestScore = score;
        splitIdx = i;
      }
    }
    if (splitIdx === -1) break;

    const target = boxes.splice(splitIdx, 1)[0];
    const rRange = target.rMax - target.rMin;
    const gRange = target.gMax - target.gMin;
    const bRange = target.bMax - target.bMin;

    const sorted = [...target.samples].sort((a, b) => {
      if (rRange >= gRange && rRange >= bRange) return a.r - b.r;
      if (gRange >= rRange && gRange >= bRange) return a.g - b.g;
      return a.b - b.b;
    });

    const mid = Math.floor(sorted.length / 2);
    if (mid <= 0 || mid >= sorted.length) {
      boxes.push(target);
      break;
    }
    boxes.push(createBox(sorted.slice(0, mid)));
    boxes.push(createBox(sorted.slice(mid)));
  }

  // Rank candidates by bucket population weighted gently by chroma
  const candidates = boxes
    .map((box) => {
      const avg = averageBox(box);
      const hsl = rgbToHsl(avg);
      const weight = box.samples.length * (1 + (hsl.s / 100) * 0.35);
      return { rgb: avg, hex: rgbToHex(avg), weight, lightness: hsl.l };
    })
    .sort((a, b) => b.weight - a.weight);

  // Deduplicate visually close colors (Euclidean RGB distance threshold)
  const picked: typeof candidates = [];
  const minDistSq = 28 * 28;
  for (const item of candidates) {
    if (picked.length >= targetCount) break;
    const tooClose = picked.some((p) => rgbDistSq(p.rgb, item.rgb) < minDistSq);
    if (!tooClose) {
      picked.push(item);
    }
  }

  // Fill remaining slots if image was nearly monochromatic
  for (const item of candidates) {
    if (picked.length >= targetCount) break;
    if (!picked.some((p) => p.hex === item.hex)) {
      picked.push(item);
    }
  }

  const hexes = picked
    .sort((a, b) => a.lightness - b.lightness)
    .map((c) => c.hex);

  if (hexes.length === 1) {
    hexes.push(hexes[0] === "#FFFFFF" ? "#161616" : "#FFFFFF");
  }
  return hexes.slice(0, targetCount);
}

/**
 * Extract dominant HEX colors from an uploaded or pasted image File/Blob in the browser.
 */
export async function extractPaletteFromImageFile(
  file: Blob,
  count: number = 5,
): Promise<{ colors: string[]; previewUrl: string }> {
  const previewUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.decoding = "async";
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Failed to decode image"));
      el.src = previewUrl;
    });

    const maxEdge = 120;
    const scale = Math.min(
      1,
      maxEdge / Math.max(img.naturalWidth || 1, img.naturalHeight || 1),
    );
    const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    try {
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) {
        throw new Error("Canvas 2D context is unavailable");
      }
      ctx.drawImage(img, 0, 0, width, height);
      const imageData = ctx.getImageData(0, 0, width, height);
      const colors = extractPaletteFromRgba(imageData.data, count);
      return { colors, previewUrl };
    } finally {
      releaseCanvas(canvas);
    }
  } catch (err) {
    URL.revokeObjectURL(previewUrl);
    throw err;
  }
}
