/**
 * @file Pure bidirectional adapter between Design.md Generator's DesignSpec.typography
 * and Typography Lab's TypographyState (zero React/DOM dependencies, zero persistence).
 *
 * Design.md Generator 与字体排版实验室的纯函数双向适配器：
 * - 正向：将 DesignSpec.typography 无损映射至 TypographyState（含 letterSpacing 解析与 colorMode 同步）。
 * - 反向：仅生成 DesignSpec['typography'] 局部补丁，自动推断 cjkCategory 并将字阶/行宽/等宽数字规则去重合并至 cjkRules。
 */
import type {
  CjkFontCategory,
  DesignMdTypographySpec,
  DesignSpecTypographySource,
  TypographyPreviewColors,
  TypographyState,
} from "../../types/typography.ts";
import { SCALE_RATIO_OPTIONS } from "../../data/typographyPresets.ts";
import { parseDesignMdToSpec } from "../designTokens/index.ts";
import { clampNumber, roundTo } from "./scaleCalculator.ts";

/**
 * Parse a CSS letter-spacing value (e.g. "0.02em", "-0.015em", "0") into a safe em number.
 * Invalid or non-numeric strings safely fall back to 0.
 */
export function parseLetterSpacingEm(raw?: string): number {
  if (!raw || typeof raw !== "string") return 0;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "normal") return 0;
  const emMatch = trimmed.match(/^(-?\d+(?:\.\d+)?)\s*em$/i);
  if (emMatch) {
    return roundTo(clampNumber(Number(emMatch[1]), -0.1, 0.25), 3);
  }
  const pxMatch = trimmed.match(/^(-?\d+(?:\.\d+)?)\s*px$/i);
  if (pxMatch) {
    return roundTo(clampNumber(Number(pxMatch[1]) / 16, -0.1, 0.25), 3);
  }
  const bare = Number(trimmed);
  if (Number.isFinite(bare)) {
    return roundTo(clampNumber(bare, -0.1, 0.25), 3);
  }
  return 0;
}

/**
 * Format an em numeric value into a standardized CSS string (e.g. "0.02em", "0.00em").
 */
export function formatLetterSpacingEm(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toFixed(2)}em`;
}

/**
 * Infer CJK font category ("serif" | "mono" | "sans") from heading and body stacks.
 */
export function inferCjkCategory(
  headingStack: string,
  bodyStack: string,
): CjkFontCategory {
  const bodyLower = bodyStack.toLowerCase();
  const headingLower = headingStack.toLowerCase();

  if (
    /\bmonospace\b|mono\b|consolas|menlo|fira code|jetbrains/i.test(bodyLower)
  ) {
    return "mono";
  }

  const isSerif = (s: string) =>
    /(?:^|[\s,"'])(?:serif|georgia|songti|noto serif|source han serif|stsong|simsun|mincho|times new roman)/i.test(
      s,
    ) && !/sans-serif/i.test(s);

  if (isSerif(bodyLower) || isSerif(headingLower)) {
    return "serif";
  }
  return "sans";
}

function getRatioDisplayLabel(ratio: number): string {
  const matched = SCALE_RATIO_OPTIONS.find(
    (opt) => Math.abs(opt.value - ratio) < 0.001,
  );
  if (matched) {
    const englishName = matched.name.split("·")[1]?.trim() ?? "";
    return `${ratio.toFixed(3)} (${englishName})`;
  }
  return ratio.toFixed(3);
}

const MANAGED_RULE_PREFIXES = [
  /^字阶比例[:：]/,
  /^流式字阶[:：]/,
  /^最佳阅读行宽[:：]/,
  /^数字对齐[:：]/,
];

/**
 * Merge engineering typography rules (scale ratio / fluid clamp, reading measure, tabular-nums)
 * into cjkRules while deduplicating previously managed entries so repeated writebacks stay clean.
 */
export function mergeManagedCjkRules(
  existingRules: readonly string[],
  state: TypographyState,
): string[] {
  const userRules = existingRules.filter(
    (rule) =>
      rule.trim().length > 0 &&
      !MANAGED_RULE_PREFIXES.some((re) => re.test(rule.trim())),
  );

  const scaleRule =
    state.scaleMode === "fluid"
      ? `流式字阶：Fluid clamp(${state.fluid.minViewportPx}px–${state.fluid.maxViewportPx}px)，桌面比例 ${getRatioDisplayLabel(state.scaleRatio)}`
      : `字阶比例：${getRatioDisplayLabel(state.scaleRatio)}（基准 ${state.baseSizePx}px）`;

  const measureRule = `最佳阅读行宽：${Math.round(state.body.measureCh)}ch，段落间距 ${state.body.paragraphSpacingEm.toFixed(2)}em`;
  const numericRule = `数字对齐：${state.body.tabularNums ? "启用 font-variant-numeric: tabular-nums 等宽对齐" : "使用默认比例数字（proportional-nums）"}`;

  return [...userRules, scaleRule, measureRule, numericRule];
}

/**
 * Forward adapter: map DesignSpec.typography into a complete TypographyState,
 * filling missing engineering parameters from fallbackState.
 */
export function designSpecTypographyToState(
  spec: DesignSpecTypographySource,
  fallbackState: TypographyState,
): TypographyState {
  const typo = spec.typography ?? {};
  const next = structuredClone(fallbackState);

  if (typo.headingFontStack?.trim()) {
    next.fonts.headingStack = typo.headingFontStack.trim();
  }
  if (typo.bodyFontStack?.trim()) {
    next.fonts.bodyStack = typo.bodyFontStack.trim();
  }
  if (typo.monoFontStack?.trim()) {
    next.fonts.monoStack = typo.monoFontStack.trim();
  }
  if (typeof typo.baseSizePx === "number" && Number.isFinite(typo.baseSizePx)) {
    next.baseSizePx = Math.round(clampNumber(typo.baseSizePx, 12, 22));
  }
  if (typeof typo.lineHeight === "number" && Number.isFinite(typo.lineHeight)) {
    next.body.lineHeight = roundTo(clampNumber(typo.lineHeight, 1.2, 2.2), 2);
  }
  if (typeof typo.letterSpacing === "string") {
    next.body.letterSpacingEm = parseLetterSpacingEm(typo.letterSpacing);
  }
  if (Array.isArray(typo.cjkRules) && typo.cjkRules.length > 0) {
    next.cjkRules = typo.cjkRules.filter(
      (r): r is string => typeof r === "string" && r.trim().length > 0,
    );

    // Recover scale ratio, fluid mode, measureCh, and tabular-nums if embedded in managed rules
    for (const rule of next.cjkRules) {
      const ratioMatch = rule.match(/(?:字阶比例|桌面比例)[：:\s]*(\d+\.\d+)/);
      if (ratioMatch) {
        const parsed = Number(ratioMatch[1]);
        if (Number.isFinite(parsed) && parsed >= 1.05 && parsed <= 1.8) {
          next.scaleRatio = parsed;
        }
      }
      if (/Fluid\s*clamp\(/i.test(rule)) {
        next.scaleMode = "fluid";
      }
      const measureMatch = rule.match(/(\d+)\s*ch/i);
      if (measureMatch) {
        next.body.measureCh = Math.round(
          clampNumber(Number(measureMatch[1]), 45, 85),
        );
      }
      if (/tabular-nums/i.test(rule)) {
        next.body.tabularNums = !/默认比例数字|proportional-nums/i.test(rule);
      }
    }
  }
  if (spec.colorMode === "light" || spec.colorMode === "dark") {
    next.previewTheme = spec.colorMode;
  }

  return next;
}

/**
 * Reverse adapter: generate ONLY the partial `DesignSpec['typography']` patch from TypographyState.
 */
export function typographyStateToDesignSpecPatch(
  state: TypographyState,
): DesignMdTypographySpec {
  return {
    cjkCategory: inferCjkCategory(
      state.fonts.headingStack,
      state.fonts.bodyStack,
    ),
    headingFontStack: state.fonts.headingStack,
    bodyFontStack: state.fonts.bodyStack,
    monoFontStack: state.fonts.monoStack,
    baseSizePx: state.baseSizePx,
    lineHeight: roundTo(state.body.lineHeight, 2),
    letterSpacing: formatLetterSpacingEm(state.body.letterSpacingEm),
    cjkRules: mergeManagedCjkRules(state.cjkRules, state),
  };
}

/**
 * Extract structured preview colors from a DESIGN.md Markdown document
 * so Typography Lab can preview typography in the source spec's actual color palette.
 */
export function extractPreviewColorsFromDesignMd(content: string): {
  colorMode: "light" | "dark";
  previewColors: TypographyPreviewColors;
} {
  const spec = parseDesignMdToSpec(content);
  const t = spec.tokens;
  const previewColors: TypographyPreviewColors = {};
  if (t.colorPrimary) previewColors.primary = t.colorPrimary;
  if (t.colorBg) previewColors.background = t.colorBg;
  if (t.colorSurface) previewColors.surface = t.colorSurface;
  if (t.colorText) previewColors.text = t.colorText;
  if (t.colorTextMuted) previewColors.muted = t.colorTextMuted;
  if (t.colorBorder) previewColors.border = t.colorBorder;

  return {
    colorMode: spec.colorScheme ?? "light",
    previewColors,
  };
}
