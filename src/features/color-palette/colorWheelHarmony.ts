/**
 * @file Pure TypeScript Color Wheel & Harmony Generator engine:
 * polar <-> (hue, saturation) coordinate mapping, 6 perceptually balanced color
 * harmony rules (Complementary, Analogous with adjustable spread, Triadic,
 * Split-Complementary, Tetradic/Square, Monochromatic), and CSS variables output.
 * Zero external color libraries; safe under achromatic / pure black / pure white edges.
 *
 * 色轮与色彩和谐算法引擎（纯函数）：实现色轮极坐标与（色相 H / 饱和度 S）双向映射、6 种视觉平衡色彩和谐规则（互补色、类似色含跨度微调、三角色、分裂互补、四角色/正方形、单色系）及 CSS 变量片段生成，对纯黑/纯白/低饱和度等边界无 NaN 异常。
 */
import { clamp, hslToHex, normalizeHue } from "./colorMath.ts";
import type { HarmonyRule, HslColor } from "./types.ts";

export const WHEEL_HARMONY_RULES: readonly HarmonyRule[] = [
  "analogous",
  "complementary",
  "split-complementary",
  "triadic",
  "tetradic",
  "compound",
  "shades",
  "monochromatic",
] as const;

export type WheelHarmonyModalRule = "custom" | HarmonyRule;

export const ALL_HARMONY_MODAL_RULES: readonly WheelHarmonyModalRule[] = [
  "custom",
  "analogous",
  "complementary",
  "split-complementary",
  "triadic",
  "tetradic",
  "compound",
  "shades",
  "monochromatic",
] as const;

export const DEFAULT_ANALOGOUS_SPREAD = 30;
export const MIN_ANALOGOUS_SPREAD = 15;
export const MAX_ANALOGOUS_SPREAD = 45;
export const MIN_FREE_PICK_COLORS = 1;
export const MAX_FREE_PICK_COLORS = 8;
export const MIN_PALETTE_BARS = 2;
export const MAX_PALETTE_BARS = 8;

export type WheelMode = "harmony" | "free";

export interface FreePickPoint {
  id: string;
  hsl: HslColor;
}

export type WheelRoleKey =
  | "wheelRoleBase"
  | "wheelRoleComplement"
  | "wheelRoleAccent"
  | "wheelRoleSupport"
  | "wheelRoleTint"
  | "wheelRoleShade"
  | "wheelRoleHarmony"
  | "wheelRoleCustom";

export interface WheelHarmonySwatch {
  id: string;
  roleKey: WheelRoleKey;
  roleIndex?: number;
  hex: string;
  hsl: HslColor;
  /** Signed or positive angular offset from base hue in degrees. */
  hueOffset: number;
  isBase: boolean;
  /** Whether this swatch is rendered as a geometric node on the color wheel. */
  showOnWheel: boolean;
  /** Whether the corresponding palette swatch is locked. */
  locked?: boolean;
}

export interface WheelPoint {
  x: number;
  y: number;
}

export interface WheelHarmonyOptions {
  /** Angular half-span for analogous rule in degrees (15..45, default 30). */
  analogousSpread?: number;
}

/**
 * Sanitize an HSL object so hue is in [0, 360), saturation and lightness are in [0, 100],
 * and non-finite inputs never produce NaN.
 */
export function sanitizeHsl(input: HslColor): HslColor {
  const h = Number.isFinite(input.h) ? normalizeHue(input.h) : 0;
  const s = Number.isFinite(input.s) ? clamp(input.s, 0, 100) : 0;
  const l = Number.isFinite(input.l) ? clamp(input.l, 0, 100) : 50;
  return {
    h: Math.round(h) % 360,
    s: Math.round(s),
    l: Math.round(l),
  };
}

/**
 * Map (hue [0..360), saturation [0..100]) to 2D Cartesian coordinates on a color wheel.
 * Convention: 0° (red) sits at 12 o'clock and increases clockwise.
 */
export function hueSaturationToCartesian(
  hue: number,
  saturation: number,
  centerX: number,
  centerY: number,
  radius: number,
): WheelPoint {
  const safeH = Number.isFinite(hue) ? normalizeHue(hue) : 0;
  const safeS = Number.isFinite(saturation) ? clamp(saturation, 0, 100) : 0;
  const safeR = Number.isFinite(radius) && radius > 0 ? radius : 0;
  const rad = ((safeH - 90) * Math.PI) / 180;
  const dist = (safeS / 100) * safeR;
  return {
    x: centerX + dist * Math.cos(rad),
    y: centerY + dist * Math.sin(rad),
  };
}

/**
 * Map 2D Cartesian coordinates on a color wheel back to (hue [0..360), saturation [0..100]).
 * Preserves `fallbackHue` when the pointer is exactly at the center (radius ~ 0).
 */
export function cartesianToHueSaturation(
  x: number,
  y: number,
  centerX: number,
  centerY: number,
  radius: number,
  fallbackHue = 0,
): { h: number; s: number } {
  if (!Number.isFinite(radius) || radius <= 0) {
    return {
      h:
        Math.round(
          normalizeHue(Number.isFinite(fallbackHue) ? fallbackHue : 0),
        ) % 360,
      s: 0,
    };
  }
  const dx = (Number.isFinite(x) ? x : centerX) - centerX;
  const dy = (Number.isFinite(y) ? y : centerY) - centerY;
  const dist = Math.hypot(dx, dy);
  const s = Math.round(clamp((dist / radius) * 100, 0, 100));
  if (dist < 1e-4) {
    return {
      h:
        Math.round(
          normalizeHue(Number.isFinite(fallbackHue) ? fallbackHue : 0),
        ) % 360,
      s: 0,
    };
  }
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  return {
    h: Math.round(normalizeHue(deg)) % 360,
    s,
  };
}

function balanceSecondarySaturation(baseS: number, delta: number): number {
  if (baseS <= 4) return clamp(baseS, 0, 100);
  // Gently tame ultra-high saturation on harmony companions to avoid harsh neon clashing
  const neonDampen = baseS > 86 ? -Math.round((baseS - 86) * 0.45) : 0;
  return Math.round(clamp(baseS + delta + neonDampen, 6, 98));
}

function balanceSecondaryLightness(baseL: number, delta: number): number {
  // Keep secondary colors visibly distinct and usable even if base is near extreme dark/light
  if (baseL < 18) {
    return Math.round(clamp(baseL + Math.max(delta, 8), 10, 92));
  }
  if (baseL > 86) {
    return Math.round(clamp(baseL + Math.min(delta, -8), 10, 94));
  }
  return Math.round(clamp(baseL + delta, 12, 92));
}

function makeSwatch(
  id: string,
  roleKey: WheelRoleKey,
  hsl: HslColor,
  hueOffset: number,
  isBase: boolean,
  showOnWheel: boolean,
  roleIndex?: number,
): WheelHarmonySwatch {
  const clean = sanitizeHsl(hsl);
  return {
    id,
    roleKey,
    roleIndex,
    hex: hslToHex(clean),
    hsl: clean,
    hueOffset,
    isBase,
    showOnWheel,
  };
}

/**
 * Generate a perceptually balanced color harmony palette from an HSL base color.
 * Preserves the exact base HSL at its base slot and returns 4 or 5 swatches depending
 * on the selected rule.
 */
export function generateWheelHarmonyPalette(
  baseInput: HslColor,
  rule: HarmonyRule,
  options: WheelHarmonyOptions = {},
): WheelHarmonySwatch[] {
  const base = sanitizeHsl(baseInput);
  const spread = clamp(
    Math.round(
      Number.isFinite(options.analogousSpread)
        ? (options.analogousSpread as number)
        : DEFAULT_ANALOGOUS_SPREAD,
    ),
    MIN_ANALOGOUS_SPREAD,
    MAX_ANALOGOUS_SPREAD,
  );

  const companion = (
    id: string,
    roleKey: WheelRoleKey,
    hueOffset: number,
    sDelta: number,
    lDelta: number,
    showOnWheel: boolean,
    roleIndex?: number,
  ): WheelHarmonySwatch =>
    makeSwatch(
      id,
      roleKey,
      {
        h: normalizeHue(base.h + hueOffset),
        s: balanceSecondarySaturation(base.s, sDelta),
        l: balanceSecondaryLightness(base.l, lDelta),
      },
      hueOffset,
      false,
      showOnWheel,
      roleIndex,
    );

  const baseSwatch = makeSwatch("base", "wheelRoleBase", base, 0, true, true);

  switch (rule) {
    case "complementary": {
      const baseTint = makeSwatch(
        "base-tint",
        "wheelRoleTint",
        {
          h: base.h,
          s: base.s <= 4 ? base.s : clamp(base.s - 12, 6, 94),
          l: clamp(base.l + 22, 68, 92),
        },
        0,
        false,
        false,
      );
      const comp = companion("comp", "wheelRoleComplement", 180, -4, 0, true);
      const compTint = makeSwatch(
        "comp-tint",
        "wheelRoleSupport",
        {
          h: normalizeHue(base.h + 180),
          s: base.s <= 4 ? base.s : clamp(base.s - 14, 6, 92),
          l: clamp(base.l + 20, 66, 90),
        },
        180,
        false,
        false,
      );
      const baseShade = makeSwatch(
        "base-shade",
        "wheelRoleShade",
        {
          h: base.h,
          s: base.s <= 4 ? base.s : clamp(base.s + 4, 8, 96),
          l: clamp(base.l - 22, 14, 36),
        },
        0,
        false,
        false,
      );
      return [baseSwatch, baseTint, comp, compTint, baseShade];
    }

    case "analogous": {
      const half = Math.round(spread / 2);
      return [
        companion(
          "analog-far-neg",
          "wheelRoleHarmony",
          -spread,
          -6,
          -4,
          true,
          1,
        ),
        companion("analog-near-neg", "wheelRoleHarmony", -half, -2, 4, true, 2),
        baseSwatch,
        companion("analog-near-pos", "wheelRoleHarmony", half, -2, 4, true, 3),
        companion(
          "analog-far-pos",
          "wheelRoleHarmony",
          spread,
          -6,
          -4,
          true,
          4,
        ),
      ];
    }

    case "triadic": {
      const triad1 = companion(
        "triad-1",
        "wheelRoleHarmony",
        120,
        -4,
        2,
        true,
        1,
      );
      const triad2 = companion(
        "triad-2",
        "wheelRoleHarmony",
        240,
        -4,
        -2,
        true,
        2,
      );
      const baseTint = makeSwatch(
        "triad-tint",
        "wheelRoleTint",
        {
          h: base.h,
          s: base.s <= 4 ? base.s : clamp(base.s - 12, 6, 94),
          l: clamp(base.l + 24, 68, 92),
        },
        0,
        false,
        false,
      );
      const triadShade = makeSwatch(
        "triad-shade",
        "wheelRoleShade",
        {
          h: normalizeHue(base.h + 120),
          s: base.s <= 4 ? base.s : clamp(base.s + 2, 8, 96),
          l: clamp(base.l - 20, 14, 38),
        },
        120,
        false,
        false,
      );
      return [baseSwatch, triad1, triad2, baseTint, triadShade];
    }

    case "split-complementary": {
      const split1 = companion(
        "split-1",
        "wheelRoleHarmony",
        150,
        -4,
        2,
        true,
        1,
      );
      const split2 = companion(
        "split-2",
        "wheelRoleHarmony",
        210,
        -4,
        -2,
        true,
        2,
      );
      const baseTint = makeSwatch(
        "split-tint",
        "wheelRoleTint",
        {
          h: base.h,
          s: base.s <= 4 ? base.s : clamp(base.s - 12, 6, 94),
          l: clamp(base.l + 24, 68, 92),
        },
        0,
        false,
        false,
      );
      const baseShade = makeSwatch(
        "split-shade",
        "wheelRoleShade",
        {
          h: base.h,
          s: base.s <= 4 ? base.s : clamp(base.s + 4, 8, 96),
          l: clamp(base.l - 22, 14, 36),
        },
        0,
        false,
        false,
      );
      return [baseSwatch, split1, split2, baseTint, baseShade];
    }

    case "tetradic": {
      const quad1 = companion("quad-1", "wheelRoleHarmony", 90, -5, 4, true, 1);
      const quad2 = companion(
        "quad-2",
        "wheelRoleComplement",
        180,
        -4,
        0,
        true,
      );
      const quad3 = companion(
        "quad-3",
        "wheelRoleHarmony",
        270,
        -5,
        -4,
        true,
        2,
      );
      const baseTint = makeSwatch(
        "quad-tint",
        "wheelRoleTint",
        {
          h: base.h,
          s: base.s <= 4 ? base.s : clamp(base.s - 14, 6, 92),
          l: clamp(base.l + 24, 68, 92),
        },
        0,
        false,
        false,
      );
      return [baseSwatch, quad1, quad2, quad3, baseTint];
    }

    case "compound": {
      const adj = companion("compound-adj", "wheelRoleAccent", 30, -4, 6, true);
      const flank1 = companion(
        "compound-flank-1",
        "wheelRoleHarmony",
        150,
        -4,
        2,
        true,
        1,
      );
      const flank2 = companion(
        "compound-flank-2",
        "wheelRoleHarmony",
        195,
        -6,
        -6,
        true,
        2,
      );
      const baseTint = makeSwatch(
        "compound-tint",
        "wheelRoleTint",
        {
          h: base.h,
          s: base.s <= 4 ? base.s : clamp(base.s - 14, 6, 92),
          l: clamp(base.l + 24, 70, 92),
        },
        0,
        false,
        false,
      );
      return [baseSwatch, adj, flank1, flank2, baseTint];
    }

    case "shades": {
      const tintL = clamp(base.l + 30, 78, 92);
      const lightL = clamp(base.l + 15, 60, 76);
      const darkL = clamp(base.l - 16, 26, 44);
      const deepL = clamp(base.l - 30, 12, 26);

      const shadeStep = (
        id: string,
        roleKey: WheelRoleKey,
        lVal: number,
        roleIndex?: number,
      ) =>
        makeSwatch(
          id,
          roleKey,
          {
            h: base.h,
            s: base.s,
            l: Math.round(lVal),
          },
          0,
          false,
          true,
          roleIndex,
        );

      return [
        shadeStep("shade-tint", "wheelRoleTint", tintL, 1),
        shadeStep("shade-light", "wheelRoleAccent", lightL, 2),
        baseSwatch,
        shadeStep("shade-dark", "wheelRoleSupport", darkL, 3),
        shadeStep("shade-deep", "wheelRoleShade", deepL, 4),
      ];
    }

    case "monochromatic": {
      const deepL = clamp(base.l - 24, 14, 34);
      const mutedL = clamp(base.l - 10, 28, 48);
      const softL = clamp(base.l + 16, 56, 76);
      const paleL = clamp(base.l + 28, 76, 92);

      const monoStep = (
        id: string,
        roleKey: WheelRoleKey,
        lVal: number,
        sShift: number,
        roleIndex?: number,
      ) =>
        makeSwatch(
          id,
          roleKey,
          {
            h: base.h,
            s: base.s <= 4 ? base.s : clamp(base.s + sShift, 6, 98),
            l: Math.round(lVal),
          },
          0,
          false,
          true,
          roleIndex,
        );

      return [
        monoStep("mono-deep", "wheelRoleShade", deepL, 8, 1),
        monoStep("mono-muted", "wheelRoleSupport", mutedL, -26, 2),
        baseSwatch,
        monoStep("mono-soft", "wheelRoleAccent", softL, -16, 3),
        monoStep("mono-pale", "wheelRoleTint", paleL, -34, 4),
      ];
    }
  }
}

/**
 * Compute a deterministic 5-color preview strip for any of the 9 Harmony Modal rules
 * based on the current wheel base color (and optional existing custom Free Pick points).
 */
export function getHarmonyModalPreviewColors(
  baseInput: HslColor,
  rule: WheelHarmonyModalRule,
  options: WheelHarmonyOptions & { customPoints?: readonly FreePickPoint[] } = {},
): string[] {
  const base = sanitizeHsl(baseInput);
  if (rule === "custom") {
    const existing = options.customPoints ?? [];
    if (existing.length >= 2) {
      const hexes = existing
        .slice(0, 5)
        .map((pt) => hslToHex(sanitizeHsl(pt.hsl)));
      if (hexes.length === 5) return hexes;
      const fallback = generateWheelHarmonyPalette(
        base,
        "compound",
        options,
      ).map((s) => s.hex);
      while (hexes.length < 5) {
        hexes.push(fallback[hexes.length] ?? hslToHex(base));
      }
      return hexes;
    }
    return [
      hslToHex(base),
      hslToHex({
        h: normalizeHue(base.h + 48),
        s: balanceSecondarySaturation(base.s, -6),
        l: balanceSecondaryLightness(base.l, 10),
      }),
      hslToHex({
        h: normalizeHue(base.h + 135),
        s: balanceSecondarySaturation(base.s, -10),
        l: balanceSecondaryLightness(base.l, -4),
      }),
      hslToHex({
        h: normalizeHue(base.h + 215),
        s: balanceSecondarySaturation(base.s, -8),
        l: balanceSecondaryLightness(base.l, 14),
      }),
      hslToHex({
        h: normalizeHue(base.h + 310),
        s: balanceSecondarySaturation(base.s, -4),
        l: balanceSecondaryLightness(base.l, -14),
      }),
    ];
  }

  return generateWheelHarmonyPalette(base, rule, options)
    .slice(0, 5)
    .map((swatch) => swatch.hex);
}

let freePointCounter = 0;

export function createFreePickPoint(
  hsl: HslColor,
  id?: string,
): FreePickPoint {
  freePointCounter += 1;
  return {
    id: id ?? `free-${freePointCounter}-${Math.random().toString(36).slice(2, 6)}`,
    hsl: sanitizeHsl(hsl),
  };
}

/**
 * Losslessly inherit current wheel harmony swatches as independent Free Pick points.
 */
export function inheritFreePointsFromSwatches(
  swatches: readonly WheelHarmonySwatch[],
): FreePickPoint[] {
  const source = swatches.slice(0, MAX_FREE_PICK_COLORS);
  if (source.length === 0) {
    return [createFreePickPoint({ h: 217, s: 91, l: 60 })];
  }
  return source.map((swatch, idx) =>
    createFreePickPoint(swatch.hsl, `free-init-${idx + 1}-${swatch.id}`),
  );
}

/**
 * Project Free Pick points into the shared `WheelHarmonySwatch[]` presentation model
 * with sequential 1-based numbering.
 */
export function freePointsToWheelSwatches(
  points: readonly FreePickPoint[],
): WheelHarmonySwatch[] {
  return points.map((point, idx) => {
    const clean = sanitizeHsl(point.hsl);
    return {
      id: point.id,
      roleKey: "wheelRoleCustom",
      roleIndex: idx + 1,
      hex: hslToHex(clean),
      hsl: clean,
      hueOffset: 0,
      isBase: idx === 0,
      showOnWheel: true,
    };
  });
}

/**
 * Append a new point in Free Pick mode up to `MAX_FREE_PICK_COLORS`.
 */
export function addFreePickPoint(
  points: readonly FreePickPoint[],
  hsl: HslColor,
  id?: string,
): { points: FreePickPoint[]; added: FreePickPoint | null; atLimit: boolean } {
  if (points.length >= MAX_FREE_PICK_COLORS) {
    return { points: [...points], added: null, atLimit: true };
  }
  const added = createFreePickPoint(hsl, id);
  return {
    points: [...points, added],
    added,
    atLimit: false,
  };
}

/**
 * Independently update one Free Pick point's HSL channels without affecting siblings.
 */
export function updateFreePickPoint(
  points: readonly FreePickPoint[],
  id: string,
  patch: Partial<HslColor>,
): FreePickPoint[] {
  return points.map((point) =>
    point.id === id
      ? {
          ...point,
          hsl: sanitizeHsl({
            h: patch.h ?? point.hsl.h,
            s: patch.s ?? point.hsl.s,
            l: patch.l ?? point.hsl.l,
          }),
        }
      : point,
  );
}

/**
 * Remove a Free Pick point while enforcing `MIN_FREE_PICK_COLORS` (at least 1 point).
 */
export function removeFreePickPoint(
  points: readonly FreePickPoint[],
  id: string,
): { points: FreePickPoint[]; removed: boolean; nextActiveId: string | null } {
  if (points.length <= MIN_FREE_PICK_COLORS) {
    return {
      points: [...points],
      removed: false,
      nextActiveId: points[0]?.id ?? null,
    };
  }
  const idx = points.findIndex((p) => p.id === id);
  if (idx === -1) {
    return {
      points: [...points],
      removed: false,
      nextActiveId: points[0]?.id ?? null,
    };
  }
  const next = [...points.slice(0, idx), ...points.slice(idx + 1)];
  const nextActive = next[Math.min(idx, next.length - 1)] ?? null;
  return {
    points: next,
    removed: true,
    nextActiveId: nextActive?.id ?? null,
  };
}

/**
 * Format a harmony or custom wheel palette as a clean `:root { --color-1: #...; }` CSS snippet.
 */
export function buildHarmonyCssVariables(
  swatches: readonly WheelHarmonySwatch[],
  ruleLabel: HarmonyRule | "custom",
): string {
  const lines = [
    `/* Color Wheel Palette: ${ruleLabel} */`,
    ":root {",
    ...swatches.map(
      (swatch, idx) =>
        `  --color-${idx + 1}: ${swatch.hex}; /* hsl(${swatch.hsl.h}, ${swatch.hsl.s}%, ${swatch.hsl.l}%) */`,
    ),
    "}",
  ];
  return lines.join("\n");
}
