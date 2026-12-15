/**
 * @file Pure color math utilities: HEX/RGB/HSL conversion, input parsing, harmony palette
 * generation with lock preservation, and WCAG 2.1 contrast calculation.
 *
 * 纯函数色彩计算工具：支持 HEX/RGB/HSL 互转与解析、五种色彩理论配色算法、锁定色块保持及 WCAG 2.1 对比度计算。
 */
import type {
  CmykColor,
  ColorPairing,
  ContrastResult,
  GradientDirection,
  HarmonyRule,
  HslColor,
  PaletteSwatch,
  RgbColor,
  WcagLevel,
} from "./types.ts";

export const GRADIENT_DIRECTIONS: readonly GradientDirection[] = [
  "90deg",
  "135deg",
  "180deg",
  "radial",
] as const;

export const MIN_SWATCH_COUNT = 3;
export const MAX_SWATCH_COUNT = 6;
export const DEFAULT_SWATCH_COUNT = 5;
export const DEFAULT_BASE_COLOR = "#3B82F6";

export const HARMONY_RULES: readonly HarmonyRule[] = [
  "monochromatic",
  "analogous",
  "complementary",
  "split-complementary",
  "triadic",
] as const;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function normalizeHue(hue: number): number {
  const mod = hue % 360;
  return mod < 0 ? mod + 360 : mod;
}

export function normalizeHex(hex: string): string | null {
  const cleaned = hex.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split("")
      .map((ch) => ch + ch)
      .join("")
      .toUpperCase();
    return `#${expanded}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  return null;
}

export function hexToRgb(hex: string): RgbColor {
  const normalized = normalizeHex(hex) ?? DEFAULT_BASE_COLOR;
  const intVal = Number.parseInt(normalized.slice(1), 16);
  return {
    r: (intVal >> 16) & 255,
    g: (intVal >> 8) & 255,
    b: intVal & 255,
  };
}

export function rgbToHex({ r, g, b }: RgbColor): string {
  const toByte = (n: number) =>
    clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`.toUpperCase();
}

export function rgbToHsl({ r, g, b }: RgbColor): HslColor {
  const rn = clamp(r, 0, 255) / 255;
  const gn = clamp(g, 0, 255) / 255;
  const bn = clamp(b, 0, 255) / 255;

  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  const l = (max + min) / 2;

  let h = 0;
  let s = 0;

  if (delta !== 0) {
    s = delta / (1 - Math.abs(2 * l - 1));
    switch (max) {
      case rn:
        h = 60 * (((gn - bn) / delta) % 6);
        break;
      case gn:
        h = 60 * ((bn - rn) / delta + 2);
        break;
      default:
        h = 60 * ((rn - gn) / delta + 4);
        break;
    }
  }

  return {
    h: Math.round(normalizeHue(h)) % 360,
    s: Math.round(clamp(s * 100, 0, 100)),
    l: Math.round(clamp(l * 100, 0, 100)),
  };
}

export function hslToRgb({ h, s, l }: HslColor): RgbColor {
  const hn = normalizeHue(h);
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;

  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (hn < 60) {
    r1 = c;
    g1 = x;
  } else if (hn < 120) {
    r1 = x;
    g1 = c;
  } else if (hn < 180) {
    g1 = c;
    b1 = x;
  } else if (hn < 240) {
    g1 = x;
    b1 = c;
  } else if (hn < 300) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }

  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

export function hexToHsl(hex: string): HslColor {
  return rgbToHsl(hexToRgb(hex));
}

export function hslToHex(hsl: HslColor): string {
  return rgbToHex(hslToRgb(hsl));
}

export function formatRgb(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgb(${r}, ${g}, ${b})`;
}

export function formatHsl(hex: string): string {
  const { h, s, l } = hexToHsl(hex);
  return `hsl(${h}, ${s}%, ${l}%)`;
}

export function rgbToCmyk({ r, g, b }: RgbColor): CmykColor {
  const rn = clamp(r, 0, 255) / 255;
  const gn = clamp(g, 0, 255) / 255;
  const bn = clamp(b, 0, 255) / 255;
  const k = 1 - Math.max(rn, gn, bn);
  if (k >= 1) {
    return { c: 0, m: 0, y: 0, k: 100 };
  }
  const denom = 1 - k;
  return {
    c: Math.round(clamp(((1 - rn - k) / denom) * 100, 0, 100)),
    m: Math.round(clamp(((1 - gn - k) / denom) * 100, 0, 100)),
    y: Math.round(clamp(((1 - bn - k) / denom) * 100, 0, 100)),
    k: Math.round(clamp(k * 100, 0, 100)),
  };
}

export function hexToCmyk(hex: string): CmykColor {
  return rgbToCmyk(hexToRgb(hex));
}

export function formatCmyk(hex: string): string {
  const { c, m, y, k } = hexToCmyk(hex);
  return `cmyk(${c}%, ${m}%, ${y}%, ${k}%)`;
}

/**
 * Parse HEX (#RGB / #RRGGBB), RGB (rgb(r, g, b) or r, g, b), or HSL (hsl(h, s%, l%))
 * strings into a canonical #RRGGBB value; invalid strings return null.
 *
 * 解析用户输入的 HEX、RGB 或 HSL 颜色字符串并规范化为 #RRGGBB；无效时返回 null。
 */
export function parseColorInput(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const directHex = normalizeHex(trimmed);
  if (directHex) return directHex;

  const rgbMatch = trimmed.match(
    /^rgba?\(\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})(?:\s*[,/]\s*[\d.%]+)?\s*\)$/i,
  );
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);
    if (r <= 255 && g <= 255 && b <= 255) {
      return rgbToHex({ r, g, b });
    }
    return null;
  }

  const hslMatch = trimmed.match(
    /^hsla?\(\s*(-?\d+(?:\.\d+)?)(?:deg)?\s*[,\s]\s*(\d+(?:\.\d+)?)%\s*[,\s]\s*(\d+(?:\.\d+)?)%(?:\s*[,/]\s*[\d.%]+)?\s*\)$/i,
  );
  if (hslMatch) {
    const h = Number(hslMatch[1]);
    const s = Number(hslMatch[2]);
    const l = Number(hslMatch[3]);
    if (s >= 0 && s <= 100 && l >= 0 && l <= 100) {
      return hslToHex({ h, s, l });
    }
    return null;
  }

  return null;
}

/**
 * WCAG 2.1 relative luminance for an sRGB color.
 *
 * 按 WCAG 2.1 规范计算 sRGB 相对亮度。
 */
export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const linearize = (channel: number) => {
    const srgb = channel / 255;
    return srgb <= 0.03928
      ? srgb / 12.92
      : Math.pow((srgb + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

/**
 * WCAG 2.1 contrast ratio between two HEX colors, rounded to 2 decimals.
 *
 * 计算两个 HEX 颜色之间的 WCAG 2.1 对比度。
 */
export function getContrastRatio(
  foregroundHex: string,
  backgroundHex: string,
): number {
  const l1 = getRelativeLuminance(foregroundHex);
  const l2 = getRelativeLuminance(backgroundHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

export function evaluateWcag(
  foregroundHex: string,
  backgroundHex: string,
): ContrastResult {
  const ratio = getContrastRatio(foregroundHex, backgroundHex);
  const aaaNormal = ratio >= 7;
  const aaNormal = ratio >= 4.5;
  const aaaLarge = ratio >= 4.5;
  const aaLarge = ratio >= 3;

  let level: WcagLevel = "Fail";
  if (aaaNormal) level = "AAA";
  else if (aaNormal) level = "AA";
  else if (aaLarge) level = "AA-Large";

  return {
    ratio,
    aaNormal,
    aaaNormal,
    aaLarge,
    aaaLarge,
    level,
  };
}

/**
 * Pick high-contrast ink color (#1C1917 or #FFFFFF) for labels placed on top of a swatch.
 *
 * 为色块上的前景文字自动选择对比度更高的深色或白色。
 */
export function getReadableTextColor(
  backgroundHex: string,
): "#FFFFFF" | "#1C1917" {
  const whiteContrast = getContrastRatio("#FFFFFF", backgroundHex);
  const darkContrast = getContrastRatio("#1C1917", backgroundHex);
  return whiteContrast >= darkContrast ? "#FFFFFF" : "#1C1917";
}

/**
 * Generate a balanced color palette using classical color harmony rules.
 *
 * 基于指定主色、配色理论与色块数量生成协调色板（支持 3～6 个色块）。
 */
export function generateHarmonyColors(
  baseHex: string,
  rule: HarmonyRule,
  count: number = DEFAULT_SWATCH_COUNT,
): string[] {
  const targetCount = clamp(
    Math.round(count),
    MIN_SWATCH_COUNT,
    MAX_SWATCH_COUNT,
  );
  const normalizedBase = normalizeHex(baseHex) ?? DEFAULT_BASE_COLOR;
  const base = hexToHsl(normalizedBase);
  const safeS = base.s < 8 ? 12 : base.s;

  const make = (hOffset: number, sDelta: number, lValue: number): string =>
    hslToHex({
      h: normalizeHue(base.h + hOffset),
      s: clamp(safeS + sDelta, 8, 96),
      l: clamp(lValue, 12, 92),
    });

  let candidates: string[];

  switch (rule) {
    case "monochromatic": {
      const lStepsByCount: Record<number, number[]> = {
        3: [clamp(base.l - 22, 14, 42), base.l, clamp(base.l + 24, 58, 90)],
        4: [
          clamp(base.l - 26, 14, 34),
          clamp(base.l - 10, 26, 48),
          base.l,
          clamp(base.l + 24, 62, 90),
        ],
        5: [
          clamp(base.l - 28, 12, 30),
          clamp(base.l - 14, 24, 44),
          base.l,
          clamp(base.l + 16, 56, 78),
          clamp(base.l + 30, 74, 92),
        ],
        6: [
          clamp(base.l - 30, 12, 26),
          clamp(base.l - 18, 22, 38),
          clamp(base.l - 6, 34, 50),
          base.l,
          clamp(base.l + 16, 58, 76),
          clamp(base.l + 30, 76, 92),
        ],
      };
      const steps = lStepsByCount[targetCount];
      candidates = steps.map((lVal, index) => {
        if (
          Math.abs(lVal - base.l) < 1 &&
          index === Math.floor(steps.length / 2)
        ) {
          return normalizedBase;
        }
        const sShift = lVal > 75 ? -10 : lVal < 25 ? 6 : 0;
        return hslToHex({
          h: base.h,
          s: clamp(base.s + sShift, 4, 98),
          l: lVal,
        });
      });
      // Ensure exact base color appears cleanly.
      const baseIndex = Math.floor(targetCount / 2);
      candidates[baseIndex] = normalizedBase;
      return candidates;
    }

    case "analogous": {
      const offsets: Record<number, number[]> = {
        3: [-30, 0, 30],
        4: [-36, -12, 12, 36],
        5: [-40, -20, 0, 20, 40],
        6: [-45, -27, -9, 9, 27, 45],
      };
      const hues = offsets[targetCount];
      candidates = hues.map((offset, idx) => {
        if (offset === 0) return normalizedBase;
        const lAdjust = idx % 2 === 0 ? -4 : 6;
        return make(
          offset,
          idx === 0 || idx === hues.length - 1 ? -6 : 2,
          base.l + lAdjust,
        );
      });
      if (targetCount === 4) candidates[1] = normalizedBase;
      if (targetCount === 6) candidates[2] = normalizedBase;
      return candidates;
    }

    case "complementary": {
      const baseLight = make(0, -10, clamp(base.l + 24, 66, 90));
      const baseDark = make(0, 6, clamp(base.l - 18, 16, 40));
      const compMain = make(180, 0, clamp(base.l, 32, 62));
      const compLight = make(180, -8, clamp(base.l + 22, 66, 88));
      const compDark = make(180, 6, clamp(base.l - 18, 18, 42));
      const full = [
        normalizedBase,
        baseLight,
        compMain,
        compLight,
        baseDark,
        compDark,
      ];
      return full.slice(0, targetCount);
    }

    case "split-complementary": {
      const splitA = make(150, 0, clamp(base.l, 34, 64));
      const splitB = make(210, 0, clamp(base.l, 34, 64));
      const baseTint = make(0, -12, clamp(base.l + 24, 68, 90));
      const baseShade = make(0, 6, clamp(base.l - 20, 16, 38));
      const splitATint = make(150, -10, clamp(base.l + 20, 64, 86));
      const full = [
        normalizedBase,
        splitA,
        splitB,
        baseTint,
        baseShade,
        splitATint,
      ];
      return full.slice(0, targetCount);
    }

    case "triadic": {
      const triadA = make(120, 0, clamp(base.l, 34, 64));
      const triadB = make(240, 0, clamp(base.l, 34, 64));
      const baseTint = make(0, -10, clamp(base.l + 24, 68, 90));
      const triadATint = make(120, -10, clamp(base.l + 20, 64, 86));
      const triadBShade = make(240, 4, clamp(base.l - 18, 18, 42));
      const full = [
        normalizedBase,
        triadA,
        triadB,
        baseTint,
        triadATint,
        triadBShade,
      ];
      return full.slice(0, targetCount);
    }
  }
}

/**
 * Generate a vibrant, well-balanced random HEX color suitable as a palette seed.
 *
 * 生成饱和度与亮度均衡的随机主色，避免过灰或纯黑/纯白。
 */
export function generateRandomHex(random: () => number = Math.random): string {
  const h = Math.floor(random() * 360);
  const s = Math.floor(42 + random() * 44);
  const l = Math.floor(34 + random() * 28);
  return hslToHex({ h, s, l });
}

export function createSwatchId(index: number): string {
  return `swatch-${index + 1}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Regenerate palette swatches while preserving any locked swatches in place.
 *
 * 根据主色、配色方案和目标数量刷新色板，同时保留已锁定色块的颜色与锁定状态。
 */
export function applyHarmonyWithLocks(
  baseHex: string,
  rule: HarmonyRule,
  current: PaletteSwatch[],
  targetCount: number = current.length || DEFAULT_SWATCH_COUNT,
): PaletteSwatch[] {
  const count = clamp(targetCount, MIN_SWATCH_COUNT, MAX_SWATCH_COUNT);
  const generated = generateHarmonyColors(baseHex, rule, count);

  return generated.map((hex, idx) => {
    const existing = current[idx];
    if (existing?.locked) {
      return existing;
    }
    return {
      id: existing?.id ?? createSwatchId(idx),
      hex,
      locked: false,
    };
  });
}

/**
 * Resize the current palette between 3 and 6 swatches while keeping existing swatches intact.
 *
 * 调整色板色块数量（3～6 个），尽量保留现有色块与锁定状态。
 */
export function resizeSwatches(
  current: PaletteSwatch[],
  targetCount: number,
  baseHex: string,
  rule: HarmonyRule,
): PaletteSwatch[] {
  const count = clamp(targetCount, MIN_SWATCH_COUNT, MAX_SWATCH_COUNT);
  if (count === current.length) return current;
  if (count < current.length) {
    return current.slice(0, count);
  }
  const generated = generateHarmonyColors(baseHex, rule, count);
  const next = [...current];
  for (let idx = current.length; idx < count; idx++) {
    next.push({
      id: createSwatchId(idx),
      hex: generated[idx] ?? generateRandomHex(),
      locked: false,
    });
  }
  return next;
}

/**
 * Build a CSS gradient value (linear or radial) for an ordered list of HEX colors.
 *
 * 根据颜色列表、方向/类型及是否反转，生成 CSS `linear-gradient` 或 `radial-gradient` 表达式。
 */
export function buildGradientValue(
  colors: readonly string[],
  direction: GradientDirection = "135deg",
  reversed = false,
): string {
  const ordered = reversed ? [...colors].reverse() : [...colors];
  const stops = ordered.length > 0 ? ordered : [DEFAULT_BASE_COLOR];
  if (stops.length === 1) return stops[0];
  if (direction === "radial") {
    return `radial-gradient(circle, ${stops.join(", ")})`;
  }
  return `linear-gradient(${direction}, ${stops.join(", ")})`;
}

export function buildGradientCss(
  colors: readonly string[],
  direction: GradientDirection = "135deg",
  reversed = false,
): string {
  return `background: ${buildGradientValue(colors, direction, reversed)};`;
}

/**
 * Interpolate `steps` discrete HEX colors between `startHex` and `endHex` (clamped 2..12).
 * Uses smooth sRGB linear interpolation or shortest-arc HSL interpolation.
 *
 * 在起止色之间生成指定阶数的离散过渡色（默认 sRGB 线性插值，可选最短弧 HSL 插值）。
 */
export function interpolateHexColors(
  startHex: string,
  endHex: string,
  steps = 7,
  mode: "rgb" | "hsl" = "rgb",
): string[] {
  const count = clamp(Math.round(steps), 2, 12);
  const startNorm = normalizeHex(startHex) ?? DEFAULT_BASE_COLOR;
  const endNorm = normalizeHex(endHex) ?? DEFAULT_BASE_COLOR;

  if (mode === "hsl") {
    const a = hexToHsl(startNorm);
    const b = hexToHsl(endNorm);
    let deltaH = b.h - a.h;
    if (deltaH > 180) deltaH -= 360;
    if (deltaH < -180) deltaH += 360;

    return Array.from({ length: count }, (_, idx) => {
      if (idx === 0) return startNorm;
      if (idx === count - 1) return endNorm;
      const t = idx / (count - 1);
      return hslToHex({
        h: normalizeHue(a.h + deltaH * t),
        s: a.s + (b.s - a.s) * t,
        l: a.l + (b.l - a.l) * t,
      });
    });
  }

  const a = hexToRgb(startNorm);
  const b = hexToRgb(endNorm);
  return Array.from({ length: count }, (_, idx) => {
    if (idx === 0) return startNorm;
    if (idx === count - 1) return endNorm;
    const t = idx / (count - 1);
    return rgbToHex({
      r: a.r + (b.r - a.r) * t,
      g: a.g + (b.g - a.g) * t,
      b: a.b + (b.b - a.b) * t,
    });
  });
}

/**
 * Generate all ordered foreground/background pairings within a palette, evaluated with
 * WCAG 2.1 contrast and sorted from highest contrast ratio to lowest.
 *
 * 枚举色板内全部两两前景/背景组合并计算 WCAG 2.1 对比度，按对比度从高到低排序。
 */
export function generateColorPairings(
  colors: readonly { hex: string; name?: string }[],
): ColorPairing[] {
  const normalized = colors.map((item) => ({
    hex: normalizeHex(item.hex) ?? DEFAULT_BASE_COLOR,
    name: item.name,
  }));
  const pairings: ColorPairing[] = [];
  for (let bgIdx = 0; bgIdx < normalized.length; bgIdx++) {
    for (let fgIdx = 0; fgIdx < normalized.length; fgIdx++) {
      if (bgIdx === fgIdx) continue;
      const bg = normalized[bgIdx];
      const fg = normalized[fgIdx];
      pairings.push({
        fg: fg.hex,
        bg: bg.hex,
        fgName: fg.name,
        bgName: bg.name,
        contrast: evaluateWcag(fg.hex, bg.hex),
        cssSnippet: `background-color: ${bg.hex};\ncolor: ${fg.hex};`,
      });
    }
  }
  return pairings.sort((a, b) => b.contrast.ratio - a.contrast.ratio);
}
