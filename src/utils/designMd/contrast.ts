/**
 * @file WCAG 2.1 contrast evaluator for DesignSystemSpec.
 * Strictly reuses `evaluateWcag`, `getReadableTextColor`, and `normalizeHex` from
 * Color Palette's `colorMath.ts` to avoid duplicated color math logic.
 *
 * DesignSystemSpec 对比度校验纯函数：直接复用配色工具 `colorMath.ts` 中的 WCAG 2.1 算法。
 */
import {
  evaluateWcag,
  getReadableTextColor,
  normalizeHex,
} from "../../features/color-palette/colorMath.ts";
import type {
  DesignSystemSpec,
  SpecContrastCheckItem,
} from "../../types/designMd.ts";
import { getColorRoleHex } from "./tokens.ts";

/**
 * Compute readable ink color (#FFFFFF or #1C1917) on top of any hex surface/button color.
 */
export function resolveOnColorInk(
  backgroundHex: string,
): "#FFFFFF" | "#1C1917" {
  const safe = normalizeHex(backgroundHex) ?? "#2563EB";
  return getReadableTextColor(safe);
}

/**
 * Evaluate WCAG 2.1 contrast across key semantic foreground/background pairings
 * in a DesignSystemSpec.
 */
export function evaluateSpecContrast(
  spec: DesignSystemSpec,
): SpecContrastCheckItem[] {
  const bg = getColorRoleHex(
    spec,
    "background",
    spec.colorMode === "dark" ? "#0B1120" : "#FFFFFF",
  );
  const surface = getColorRoleHex(
    spec,
    "surface",
    spec.colorMode === "dark" ? "#111827" : "#F8FAFC",
  );
  const text = getColorRoleHex(
    spec,
    "text",
    spec.colorMode === "dark" ? "#F8FAFC" : "#0F172A",
  );
  const textMuted = getColorRoleHex(
    spec,
    "textMuted",
    spec.colorMode === "dark" ? "#94A3B8" : "#64748B",
  );
  const primary = getColorRoleHex(spec, "primary", "#2563EB");
  const danger = getColorRoleHex(spec, "danger", "#DC2626");
  const primaryInk = resolveOnColorInk(primary);

  const pairs: Array<{
    id: string;
    label: string;
    labelZh: string;
    foregroundRole: string;
    backgroundRole: string;
    fg: string;
    bg: string;
  }> = [
    {
      id: "text-on-bg",
      label: "Primary Text / Background",
      labelZh: "主文字 / 主画布",
      foregroundRole: "text",
      backgroundRole: "background",
      fg: text,
      bg,
    },
    {
      id: "muted-on-bg",
      label: "Muted Text / Background",
      labelZh: "辅助文字 / 主画布",
      foregroundRole: "textMuted",
      backgroundRole: "background",
      fg: textMuted,
      bg,
    },
    {
      id: "text-on-surface",
      label: "Primary Text / Surface",
      labelZh: "主文字 / 卡片表面",
      foregroundRole: "text",
      backgroundRole: "surface",
      fg: text,
      bg: surface,
    },
    {
      id: "ink-on-primary",
      label: "Auto Ink / Primary CTA",
      labelZh: "按钮文字 / 主强调色",
      foregroundRole: "onPrimary",
      backgroundRole: "primary",
      fg: primaryInk,
      bg: primary,
    },
    {
      id: "danger-on-bg",
      label: "Danger / Background",
      labelZh: "警示色 / 主画布",
      foregroundRole: "danger",
      backgroundRole: "background",
      fg: danger,
      bg,
    },
  ];

  return pairs.map((pair) => {
    const fgNorm = normalizeHex(pair.fg) ?? "#0F172A";
    const bgNorm = normalizeHex(pair.bg) ?? "#FFFFFF";
    const result = evaluateWcag(fgNorm, bgNorm);
    return {
      id: pair.id,
      label: pair.label,
      labelZh: pair.labelZh,
      foregroundRole: pair.foregroundRole,
      backgroundRole: pair.backgroundRole,
      foregroundHex: fgNorm,
      backgroundHex: bgNorm,
      ratio: result.ratio,
      level: result.level,
      recommendedForeground: getReadableTextColor(bgNorm),
    };
  });
}
