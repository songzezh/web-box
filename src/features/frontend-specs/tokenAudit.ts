/**
 * @file Pure WCAG 2.1 contrast audit and live token override helpers for Frontend Specs.
 * Reuses `evaluateWcag` and `normalizeHex` from Color Palette's `colorMath.ts`.
 *
 * 前端规范与组件库实时对比度体检与令牌微调纯函数（复用配色工具 WCAG 2.1 算法，纯内存零持久化）。
 */
import { evaluateWcag, normalizeHex } from "../color-palette/colorMath.ts";
import type {
  DesignSpec,
  UniversalDesignTokens,
} from "../../types/designTokens.ts";

export interface QuickTokenOverrides {
  colorPrimary?: string;
  radiusMdPx?: number;
  fontSizeBasePx?: number;
}

export interface TokenContrastRow {
  id: string;
  labelEn: string;
  labelZh: string;
  fgHex: string;
  bgHex: string;
  ratio: number;
  level: string;
  passAA: boolean;
}

export interface TokenContrastSummary {
  rows: TokenContrastRow[];
  passCount: number;
  failCount: number;
  allPassAA: boolean;
}

function darkenHexSimple(hexColor: string, amount = 0.14): string {
  const norm = normalizeHex(hexColor);
  if (!norm) return hexColor;
  const shift = (c: number) =>
    Math.max(0, Math.min(255, Math.round(c * (1 - amount))));
  const r = shift(parseInt(norm.slice(1, 3), 16));
  const g = shift(parseInt(norm.slice(3, 5), 16));
  const b = shift(parseInt(norm.slice(5, 7), 16));
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/**
 * Parse a pixel value like "8px" or "14px" into a clamped number, or fallback.
 */
export function parsePxNumber(
  value: string | undefined,
  fallback: number,
): number {
  if (!value) return fallback;
  const match = value.trim().match(/^(\d+(?:\.\d+)?)px$/i);
  if (!match) return fallback;
  const n = Number.parseFloat(match[1]);
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

/**
 * Check if any quick token override is currently active.
 */
export function hasQuickOverrides(overrides: QuickTokenOverrides): boolean {
  return (
    overrides.colorPrimary !== undefined ||
    overrides.radiusMdPx !== undefined ||
    overrides.fontSizeBasePx !== undefined
  );
}

/**
 * Purely apply in-place quick overrides over a DesignSpec without mutating the source preset.
 */
export function applyQuickTokenOverrides(
  spec: DesignSpec,
  overrides: QuickTokenOverrides,
): DesignSpec {
  if (!hasQuickOverrides(overrides)) return spec;

  const nextTokens: Partial<UniversalDesignTokens> = { ...spec.tokens };

  if (overrides.colorPrimary) {
    nextTokens.colorPrimary = overrides.colorPrimary;
    nextTokens.colorPrimaryHover = darkenHexSimple(
      overrides.colorPrimary,
      0.14,
    );
  }

  if (overrides.radiusMdPx !== undefined) {
    const md = Math.max(0, Math.min(20, Math.round(overrides.radiusMdPx)));
    const sm = md === 0 ? 0 : Math.max(2, Math.round(md * 0.5));
    const lg = md === 0 ? 0 : Math.min(24, Math.round(md * 1.5));
    nextTokens.radiusSm = `${sm}px`;
    nextTokens.radiusMd = `${md}px`;
    nextTokens.radiusLg = `${lg}px`;
  }

  if (overrides.fontSizeBasePx !== undefined) {
    const sz = Math.max(12, Math.min(18, Math.round(overrides.fontSizeBasePx)));
    nextTokens.fontSizeBase = `${sz}px`;
  }

  return {
    ...spec,
    tokens: nextTokens,
  };
}

/**
 * Evaluate WCAG 2.1 contrast across the 4 core semantic pairings of UniversalDesignTokens.
 */
export function evaluateUniversalTokenContrast(
  tokens: UniversalDesignTokens,
): TokenContrastSummary {
  const pairs: Array<{
    id: string;
    labelEn: string;
    labelZh: string;
    fg: string;
    bg: string;
  }> = [
    {
      id: "text-bg",
      labelEn: "Text / Canvas",
      labelZh: "主文字 / 画布",
      fg: tokens.colorText,
      bg: tokens.colorBg,
    },
    {
      id: "text-surface",
      labelEn: "Text / Surface",
      labelZh: "主文字 / 卡片表面",
      fg: tokens.colorText,
      bg: tokens.colorSurface,
    },
    {
      id: "muted-bg",
      labelEn: "Muted / Canvas",
      labelZh: "次级文字 / 画布",
      fg: tokens.colorTextMuted,
      bg: tokens.colorBg,
    },
    {
      id: "white-primary",
      labelEn: "White / Primary",
      labelZh: "按钮白字 / 主色",
      fg: "#FFFFFF",
      bg: tokens.colorPrimary,
    },
  ];

  const rows: TokenContrastRow[] = pairs.map((pair) => {
    const fgHex = normalizeHex(pair.fg) ?? "#0F172A";
    const bgHex = normalizeHex(pair.bg) ?? "#FFFFFF";
    const res = evaluateWcag(fgHex, bgHex);
    return {
      id: pair.id,
      labelEn: pair.labelEn,
      labelZh: pair.labelZh,
      fgHex,
      bgHex,
      ratio: res.ratio,
      level: res.level,
      passAA: res.ratio >= 4.5,
    };
  });

  const passCount = rows.filter((r) => r.passAA).length;
  const failCount = rows.length - passCount;

  return {
    rows,
    passCount,
    failCount,
    allPassAA: failCount === 0,
  };
}
