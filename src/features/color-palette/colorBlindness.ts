/**
 * @file Zero-dependency Color Vision Deficiency (CVD) simulation engine based on
 * linear-light Viénot (1999) / Brettel 3×3 transformation matrices.
 * Supports Normal, Protanopia, Deuteranopia, Tritanopia, and Achromatopsia.
 *
 * 零依赖色盲/色觉障碍模拟引擎：基于线性 sRGB 光域 3×3 矩阵变换（Viénot / Brettel 近似模型），支持正常视觉、红色盲、绿色盲、蓝色盲与全色盲实时模拟及可区分度评估。
 */
import { clamp, getContrastRatio, hexToRgb, normalizeHex, rgbToHex } from "./colorMath.ts";

export type ColorVisionMode =
  | "normal"
  | "protanopia"
  | "deuteranopia"
  | "tritanopia"
  | "achromatopsia";

export const COLOR_VISION_MODES: readonly ColorVisionMode[] = [
  "normal",
  "protanopia",
  "deuteranopia",
  "tritanopia",
  "achromatopsia",
] as const;

type Matrix3x3 = readonly [
  readonly [number, number, number],
  readonly [number, number, number],
  readonly [number, number, number],
];

/**
 * Standard linear-sRGB simulation matrices (Viénot 1999 for Protan/Deutan;
 * Machado/Brettel linear approximation for Tritan; Rec.709 luminance for Achromatopsia).
 */
const CVD_MATRICES: Record<Exclude<ColorVisionMode, "normal">, Matrix3x3> = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
  achromatopsia: [
    [0.2126, 0.7152, 0.0722],
    [0.2126, 0.7152, 0.0722],
    [0.2126, 0.7152, 0.0722],
  ],
};

function srgbChannelToLinear(c255: number): number {
  const v = clamp(c255, 0, 255) / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function linearToSrgbChannel(lin: number): number {
  const v = clamp(lin, 0, 1);
  const s = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  return Math.round(clamp(s, 0, 1) * 255);
}

/**
 * Simulate how a canonical `#RRGGBB` color appears under a given color vision mode.
 */
export function simulateColorBlindness(
  hex: string,
  mode: ColorVisionMode,
): string {
  const normalized = normalizeHex(hex) ?? "#3B82F6";
  if (mode === "normal") return normalized;

  const { r, g, b } = hexToRgb(normalized);
  const lr = srgbChannelToLinear(r);
  const lg = srgbChannelToLinear(g);
  const lb = srgbChannelToLinear(b);

  const m = CVD_MATRICES[mode];
  const sr = m[0][0] * lr + m[0][1] * lg + m[0][2] * lb;
  const sg = m[1][0] * lr + m[1][1] * lg + m[1][2] * lb;
  const sb = m[2][0] * lr + m[2][1] * lg + m[2][2] * lb;

  return rgbToHex({
    r: linearToSrgbChannel(sr),
    g: linearToSrgbChannel(sg),
    b: linearToSrgbChannel(sb),
  });
}

/**
 * Detect whether any two distinct colors in a palette collapse into near-identical
 * shades under the active color vision simulation mode.
 */
export function countSimulatedCollisions(
  colors: readonly string[],
  mode: ColorVisionMode,
): number {
  if (mode === "normal" || colors.length < 2) return 0;
  const simulated = colors.map((c) => simulateColorBlindness(c, mode));
  let collisions = 0;
  for (let i = 0; i < simulated.length; i += 1) {
    for (let j = i + 1; j < simulated.length; j += 1) {
      if (colors[i].toUpperCase() === colors[j].toUpperCase()) continue;
      if (getContrastRatio(simulated[i], simulated[j]) < 1.15) {
        collisions += 1;
      }
    }
  }
  return collisions;
}
