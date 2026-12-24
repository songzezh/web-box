/**
 * @file Pure modular type scale and native CSS fluid clamp() calculation engine.
 * Generates 9 standardized levels (H1..H6, Body, Small, Caption) with exact px/rem
 * values, fluid clamp(min, intercept + slope*vw, max) expressions, and live viewport
 * interpolation. Zero React or DOM dependencies.
 *
 * 字阶比例尺与原生 CSS 流式 clamp() 纯函数计算引擎：生成 9 级标准字阶与实时视口计算值。
 */
import type {
  ComputedTypeLevel,
  TypographyLevelId,
  TypographyState,
} from "../../types/typography.ts";

export const ROOT_FONT_SIZE_PX = 16;

interface LevelSpec {
  id: TypographyLevelId;
  label: string;
  role: "heading" | "body";
  step: number;
  cssVarName: string;
  lineHeightOffset: number;
}

export const TYPE_LEVEL_SPECS: readonly LevelSpec[] = [
  {
    id: "h1",
    label: "H1",
    role: "heading",
    step: 5,
    cssVarName: "--text-h1",
    lineHeightOffset: 0,
  },
  {
    id: "h2",
    label: "H2",
    role: "heading",
    step: 4,
    cssVarName: "--text-h2",
    lineHeightOffset: 0.04,
  },
  {
    id: "h3",
    label: "H3",
    role: "heading",
    step: 3,
    cssVarName: "--text-h3",
    lineHeightOffset: 0.08,
  },
  {
    id: "h4",
    label: "H4",
    role: "heading",
    step: 2,
    cssVarName: "--text-h4",
    lineHeightOffset: 0.12,
  },
  {
    id: "h5",
    label: "H5",
    role: "heading",
    step: 1,
    cssVarName: "--text-h5",
    lineHeightOffset: 0.16,
  },
  {
    id: "h6",
    label: "H6",
    role: "heading",
    step: 0.5,
    cssVarName: "--text-h6",
    lineHeightOffset: 0.2,
  },
  {
    id: "body",
    label: "Body",
    role: "body",
    step: 0,
    cssVarName: "--text-body",
    lineHeightOffset: 0,
  },
  {
    id: "small",
    label: "Small",
    role: "body",
    step: -1,
    cssVarName: "--text-small",
    lineHeightOffset: -0.1,
  },
  {
    id: "caption",
    label: "Caption",
    role: "body",
    step: -1.5,
    cssVarName: "--text-caption",
    lineHeightOffset: -0.2,
  },
] as const;

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

export function formatTrimmedNumber(value: number, decimals = 3): string {
  return String(Number(roundTo(value, decimals).toFixed(decimals)));
}

/**
 * Compute pixel size for a modular scale step with legibility floor protection.
 */
export function computeStepPx(
  baseSizePx: number,
  scaleRatio: number,
  step: number,
): number {
  const safeBase = clampNumber(baseSizePx, 10, 32);
  const safeRatio = clampNumber(scaleRatio, 1.01, 2.0);
  const raw = safeBase * Math.pow(safeRatio, step);
  // Protect small/caption readability while preserving monotonic ordering
  const minFloor = step <= -1.5 ? 10 : step < 0 ? 11 : 10;
  return roundTo(Math.max(minFloor, raw), 2);
}

/**
 * Build a native CSS clamp(minRem, interceptRem + slopeVw, maxRem) expression
 * interpolating linearly between [minViewportPx, maxViewportPx].
 */
export function buildFluidClampCss(
  minPxInput: number,
  maxPxInput: number,
  minViewportPx: number,
  maxViewportPx: number,
): string {
  const loPx = Math.min(minPxInput, maxPxInput);
  const hiPx = Math.max(minPxInput, maxPxInput);
  const loRem = loPx / ROOT_FONT_SIZE_PX;
  const hiRem = hiPx / ROOT_FONT_SIZE_PX;

  const minVw = Math.min(minViewportPx, maxViewportPx);
  const maxVw = Math.max(minViewportPx, maxViewportPx);
  const vwSpan = maxVw - minVw;

  if (vwSpan < 1 || Math.abs(hiPx - loPx) < 0.05) {
    return `${formatTrimmedNumber(hiRem, 4)}rem`;
  }

  const slopePxPerPx = (hiPx - loPx) / vwSpan;
  const slopeVw = slopePxPerPx * 100;
  const interceptPx = loPx - slopePxPerPx * minVw;
  const interceptRem = interceptPx / ROOT_FONT_SIZE_PX;

  const loStr = `${formatTrimmedNumber(loRem, 4)}rem`;
  const hiStr = `${formatTrimmedNumber(hiRem, 4)}rem`;
  const slopeStr = `${formatTrimmedNumber(slopeVw, 3)}vw`;

  let preferred: string;
  if (Math.abs(interceptRem) < 0.0005) {
    preferred = slopeStr;
  } else if (interceptRem > 0) {
    preferred = `${formatTrimmedNumber(interceptRem, 4)}rem + ${slopeStr}`;
  } else {
    preferred = `${slopeStr} - ${formatTrimmedNumber(Math.abs(interceptRem), 4)}rem`;
  }

  return `clamp(${loStr}, ${preferred}, ${hiStr})`;
}

/**
 * Evaluate the exact pixel size at a given viewport width for a fluid clamp() range.
 */
export function evaluateFluidPxAtViewport(
  minPxInput: number,
  maxPxInput: number,
  minViewportPx: number,
  maxViewportPx: number,
  viewportPx: number,
): number {
  const loPx = Math.min(minPxInput, maxPxInput);
  const hiPx = Math.max(minPxInput, maxPxInput);
  const minVw = Math.min(minViewportPx, maxViewportPx);
  const maxVw = Math.max(minViewportPx, maxViewportPx);
  const vwSpan = maxVw - minVw;

  if (vwSpan < 1 || Math.abs(hiPx - loPx) < 0.01) {
    return roundTo(hiPx, 2);
  }
  const clampedVw = clampNumber(viewportPx, minVw, maxVw);
  const t = (clampedVw - minVw) / vwSpan;
  return roundTo(loPx + (hiPx - loPx) * t, 2);
}

/**
 * Compute recommended line-height for a given level based on heading/body base line-heights.
 */
export function computeLevelLineHeight(
  spec: LevelSpec,
  state: TypographyState,
): number {
  if (spec.role === "heading") {
    return roundTo(
      clampNumber(state.heading.lineHeight + spec.lineHeightOffset, 1.0, 1.6),
      2,
    );
  }
  if (spec.id === "body") {
    return roundTo(clampNumber(state.body.lineHeight, 1.2, 2.2), 2);
  }
  const floor = spec.id === "caption" ? 1.25 : 1.35;
  return roundTo(
    clampNumber(state.body.lineHeight + spec.lineHeightOffset, floor, 1.9),
    2,
  );
}

/**
 * Compute all 9 standardized typography scale levels for the given TypographyState.
 */
export function computeTypeScale(state: TypographyState): ComputedTypeLevel[] {
  const minVw = clampNumber(state.fluid.minViewportPx, 240, 1920);
  const maxVw = clampNumber(
    Math.max(state.fluid.maxViewportPx, minVw + 40),
    minVw + 40,
    2560,
  );

  return TYPE_LEVEL_SPECS.map((spec) => {
    const staticPx = computeStepPx(
      state.baseSizePx,
      state.scaleRatio,
      spec.step,
    );
    const staticRem = roundTo(staticPx / ROOT_FONT_SIZE_PX, 4);

    const minPx = computeStepPx(
      state.fluid.minBaseSizePx,
      state.fluid.minScaleRatio,
      spec.step,
    );
    const minRem = roundTo(minPx / ROOT_FONT_SIZE_PX, 4);

    const clampCss = buildFluidClampCss(minPx, staticPx, minVw, maxVw);
    const currentPx =
      state.scaleMode === "fluid"
        ? evaluateFluidPxAtViewport(
            minPx,
            staticPx,
            minVw,
            maxVw,
            state.previewViewportPx,
          )
        : staticPx;
    const currentRem = roundTo(currentPx / ROOT_FONT_SIZE_PX, 4);

    const cssValue =
      state.scaleMode === "fluid"
        ? clampCss
        : `${formatTrimmedNumber(staticRem, 4)}rem`;

    const lineHeight = computeLevelLineHeight(spec, state);
    const letterSpacingEm =
      spec.role === "heading"
        ? roundTo(state.heading.letterSpacingEm, 3)
        : roundTo(state.body.letterSpacingEm, 3);
    const weight =
      spec.role === "heading" ? state.heading.weight : state.body.weight;

    return {
      id: spec.id,
      label: spec.label,
      role: spec.role,
      step: spec.step,
      staticPx,
      staticRem,
      minPx,
      minRem,
      currentPx,
      currentRem,
      clampCss,
      cssValue,
      lineHeight,
      letterSpacingEm,
      weight,
      cssVarName: spec.cssVarName,
    };
  });
}

/**
 * Build isolated local CSS custom properties (`--typo-*`) for the right-hand preview stage.
 * Guarantees zero leakage to the outer application chrome.
 */
export function buildPreviewCssVars(
  state: TypographyState,
  levels: readonly ComputedTypeLevel[],
): Record<string, string> {
  const vars: Record<string, string> = {
    "--typo-font-heading": state.fonts.headingStack,
    "--typo-font-body": state.fonts.bodyStack,
    "--typo-font-mono": state.fonts.monoStack,
    "--typo-heading-weight": String(state.heading.weight),
    "--typo-heading-lh": String(state.heading.lineHeight),
    "--typo-heading-ls": `${formatTrimmedNumber(state.heading.letterSpacingEm, 3)}em`,
    "--typo-body-weight": String(state.body.weight),
    "--typo-body-lh": String(state.body.lineHeight),
    "--typo-body-ls": `${formatTrimmedNumber(state.body.letterSpacingEm, 3)}em`,
    "--typo-paragraph-gap": `${formatTrimmedNumber(state.body.paragraphSpacingEm, 2)}em`,
    "--typo-measure": `${Math.round(state.body.measureCh)}ch`,
    "--typo-numeric": state.body.tabularNums ? "tabular-nums" : "normal",
  };

  for (const level of levels) {
    vars[`--typo-size-${level.id}`] = `${level.currentPx}px`;
    vars[`--typo-lh-${level.id}`] = String(level.lineHeight);
  }

  return vars;
}
