/**
 * @file Pure in-memory bridge helpers connecting Typography Lab with Design.md Generator
 * and Frontend Specs (zero persistence).
 *
 * 字体排版实验室与 Design.md Generator、Frontend Specs 的纯内存双向桥接函数（零持久化）。
 */
import type {
  DesignSpec,
  FrontendSpecsRouteState,
  UniversalDesignTokens,
} from "../../types/designTokens.ts";
import type {
  DesignMdRouteState,
  DesignMdTypographySpec,
  TypographyLinkContext,
  TypographyRouteState,
  TypographyState,
} from "../../types/typography.ts";
import {
  createStateFromPreset,
  getPresetById,
} from "../../data/typographyPresets.ts";
import { parseDesignMdToSpec } from "../designTokens/index.ts";
import { exportDesignMdSection } from "./codeExporter.ts";
import { clampNumber, computeTypeScale } from "./scaleCalculator.ts";
import {
  designSpecTypographyToState,
  extractPreviewColorsFromDesignMd,
  formatLetterSpacingEm,
  inferCjkCategory,
  typographyStateToDesignSpecPatch,
} from "./typographyAdapter.ts";

/**
 * Map a TypographyState to UniversalDesignTokens (compatible with Frontend Specs & Design.md).
 */
export function typographyStateToUniversalTokens(
  state: TypographyState,
  linkContext?: TypographyLinkContext | null,
): Partial<UniversalDesignTokens> {
  const isDark = state.previewTheme === "dark";
  const linked = linkContext?.previewColors;
  const levels = computeTypeScale(state);
  const byId = (id: string) => levels.find((l) => l.id === id)?.cssValue;
  return {
    fontSans: state.fonts.bodyStack,
    fontHeading: state.fonts.headingStack,
    fontMono: state.fonts.monoStack,
    fontSizeBase: `${state.baseSizePx}px`,
    lineHeightBase: String(state.body.lineHeight),
    textH1: byId("h1"),
    textH2: byId("h2"),
    textH3: byId("h3"),
    textBody: byId("body"),
    textCaption: byId("caption"),
    measureBody: `${Math.round(state.body.measureCh)}ch`,
    ...(isDark
      ? {
          colorBg: linked?.background ?? "#0f172a",
          colorSurface: linked?.surface ?? "#1e293b",
          colorText: linked?.text ?? "#f8fafc",
          colorTextMuted: linked?.muted ?? "#94a3b8",
          colorBorder: linked?.border ?? "#334155",
          colorPrimary: linked?.primary ?? "#3b82f6",
          colorPrimaryHover: "#60a5fa",
        }
      : {
          colorBg: linked?.background ?? "#ffffff",
          colorSurface: linked?.surface ?? "#f8fafc",
          colorText: linked?.text ?? "#0f172a",
          colorTextMuted: linked?.muted ?? "#64748b",
          colorBorder: linked?.border ?? "#e2e8f0",
          colorPrimary: linked?.primary ?? "#2563eb",
          colorPrimaryHover: "#1d4ed8",
        }),
  };
}

/**
 * Build route state for navigating from Typography Lab to /dev/frontend-specs.
 */
export function buildFrontendSpecsRouteState(
  state: TypographyState,
  isZh: boolean,
  linkContext?: TypographyLinkContext | null,
): FrontendSpecsRouteState {
  const preset = getPresetById(state.presetId);
  const title = linkContext
    ? `${linkContext.specName} · ${isZh ? "排版验证" : "Typography"}`
    : isZh
      ? `排版实验室 · ${preset.nameZh}`
      : `Typography · ${preset.name}`;
  const designSpec: DesignSpec = {
    id: linkContext
      ? `typography-${linkContext.specId}`
      : `typography-${state.presetId}`,
    name: title,
    colorScheme: state.previewTheme,
    tokens: typographyStateToUniversalTokens(state, linkContext),
  };
  return {
    designSpec,
    sourceTitle: title,
  };
}

/**
 * Build route state for navigating from Typography Lab back to /design/design-md.
 * Uses `typography-writeback` when a Design.md linkContext is active, or `typography-send` otherwise.
 */
export function buildDesignMdRouteState(
  state: TypographyState,
  isZh: boolean,
  linkContext?: TypographyLinkContext | null,
): DesignMdRouteState {
  const typographyPatch = typographyStateToDesignSpecPatch(state);
  const markdownSection = exportDesignMdSection({
    ...state,
    cjkRules: typographyPatch.cjkRules,
  });
  const tokens = typographyStateToUniversalTokens(state, linkContext);

  if (linkContext && linkContext.specId) {
    return {
      source: "typography-writeback",
      targetSpecId: linkContext.specId,
      targetSpecName: linkContext.specName,
      isPreset: linkContext.isPreset,
      typographyPatch,
      markdownSection,
      tokens,
    };
  }

  const preset = getPresetById(state.presetId);
  const presetName = isZh ? preset.nameZh : preset.name;
  return {
    source: "typography-send",
    presetName,
    typographyPatch,
    markdownSection,
    tokens,
  };
}

/**
 * Replace or append ONLY the `## Typography` section inside a DESIGN.md document cleanly,
 * preserving all surrounding colors, radii, shadows, components, and Do's/Don'ts untouched.
 */
export function mergeTypographySectionIntoDesignMd(
  templateOrDoc: string,
  typographyMarkdown: string,
): string {
  const cleanSection = typographyMarkdown.trim();
  const headingRegex =
    /^##\s+(?:\d+\.\s*)?(?:Typography|字体|排版)[^\r\n]*(?:\r?\n(?!##\s)[^\r\n]*)*/im;
  if (headingRegex.test(templateOrDoc)) {
    return templateOrDoc.replace(headingRegex, cleanSection);
  }
  const trimmed = templateOrDoc.trimEnd();
  return trimmed ? `${trimmed}\n\n${cleanSection}\n` : `${cleanSection}\n`;
}

/**
 * Parse arbitrary DESIGN.md Markdown content into a structured DesignMdTypographySpec
 * so Design.md Generator can jump into Typography Lab with full field fidelity.
 */
export function parseDesignMdToTypographySpec(
  content: string,
): Partial<DesignMdTypographySpec> {
  const spec = parseDesignMdToSpec(content);
  const result: Partial<DesignMdTypographySpec> = {};

  const headingFontMatch = content.match(
    /(?:Heading Font|标题字体)\*?\*?\s*[:：]\s*`?([^`\r\n]+)`?/i,
  );
  if (headingFontMatch) {
    result.headingFontStack = headingFontMatch[1].trim();
  } else if (spec.tokens.fontSans) {
    result.headingFontStack = spec.tokens.fontSans;
  }

  if (spec.tokens.fontSans) {
    result.bodyFontStack = spec.tokens.fontSans;
  }
  if (spec.tokens.fontMono) {
    result.monoFontStack = spec.tokens.fontMono;
  }

  if (result.headingFontStack || result.bodyFontStack) {
    result.cjkCategory = inferCjkCategory(
      result.headingFontStack ?? "",
      result.bodyFontStack ?? "",
    );
  }

  const baseSizeStr =
    spec.tokens.fontSizeBase ??
    content.match(
      /(?:Base Size|基准字号)\*?\*?\s*[:：]\s*`?(\d+(?:\.\d+)?)\s*px`?/i,
    )?.[1];
  if (baseSizeStr) {
    const pxMatch = baseSizeStr.match(/(\d+(?:\.\d+)?)\s*px/i);
    const remMatch = baseSizeStr.match(/(\d+(?:\.\d+)?)\s*rem/i);
    const numMatch = baseSizeStr.match(/^(\d+(?:\.\d+)?)$/);
    const parsedPx = pxMatch
      ? Number(pxMatch[1])
      : remMatch
        ? Number(remMatch[1]) * 16
        : numMatch
          ? Number(numMatch[1])
          : NaN;
    if (Number.isFinite(parsedPx)) {
      result.baseSizePx = Math.round(clampNumber(parsedPx, 12, 22));
    }
  }

  const lhNum = spec.tokens.lineHeightBase
    ? Number(spec.tokens.lineHeightBase)
    : NaN;
  if (Number.isFinite(lhNum)) {
    result.lineHeight = clampNumber(lhNum, 1.2, 2.2);
  }

  const lsMatch = content.match(/--body-letter-spacing\s*:\s*([^;\r\n}]+)/i);
  if (lsMatch) {
    result.letterSpacing = lsMatch[1].trim();
  } else {
    result.letterSpacing = formatLetterSpacingEm(0);
  }

  // Extract CJK rules bullet points if present
  const cjkSectionMatch = content.match(
    /###\s*CJK[^\r\n]*\r?\n((?:\s*-\s*[^\r\n]+\r?\n?)+)/i,
  );
  if (cjkSectionMatch) {
    const rules = cjkSectionMatch[1]
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s*-\s*/, "").trim())
      .filter(Boolean);
    if (rules.length > 0) {
      result.cjkRules = rules;
    }
  }

  return result;
}

/**
 * Build TypographyRouteState from a Design.md record so Design.md Generator can open
 * Typography Lab with full linkContext, previewColors, and structured typography fields.
 */
export function buildTypographyRouteStateFromDesignMd(params: {
  specId: string;
  specName: string;
  content: string;
  isPreset?: boolean;
}): TypographyRouteState {
  const { colorMode, previewColors } = extractPreviewColorsFromDesignMd(
    params.content,
  );
  const typography = parseDesignMdToTypographySpec(params.content);
  return {
    source: "design-md",
    specId: params.specId,
    specName: params.specName,
    sourceTitle: params.specName,
    isPreset: Boolean(params.isPreset),
    colorMode,
    previewColors,
    typography,
    designMdContent: params.content,
  };
}

/**
 * Hydrate initial TypographyState and optional TypographyLinkContext from React Router location.state.
 * Safely falls back to the default preset on direct visit or page refresh.
 */
export function hydrateTypographyState(
  routeState?: TypographyRouteState | null,
): {
  state: TypographyState;
  linkContext: TypographyLinkContext | null;
  fromDesignMdTitle?: string;
  fromFontStudioName?: string;
} {
  const fallback = createStateFromPreset("modern-sans-cjk");
  if (!routeState) {
    return { state: fallback, linkContext: null };
  }

  // Pure in-memory handoff from Font Studio (/design/font-studio)
  if (routeState.source === "font-studio" && routeState.fontFamily) {
    const safeFamily = routeState.fontFamily.replace(/["\\]/g, "").trim();
    const quoted = `"${safeFamily}"`;
    const nextFonts = {
      headingStack: `${quoted}, ${fallback.fonts.headingStack}`,
      bodyStack: `${quoted}, ${fallback.fonts.bodyStack}`,
      monoStack: routeState.isMonoHint
        ? `${quoted}, ${fallback.fonts.monoStack}`
        : fallback.fonts.monoStack,
    };
    return {
      state: {
        ...fallback,
        fonts: nextFonts,
      },
      linkContext: null,
      fromFontStudioName: routeState.displayName || safeFamily,
    };
  }

  const specName = routeState.specName ?? routeState.sourceTitle ?? "";
  const linkContext: TypographyLinkContext | null =
    routeState.source === "design-md" && routeState.specId
      ? {
          source: "design-md",
          specId: routeState.specId,
          specName: specName || "Design.md",
          isPreset: routeState.isPreset,
          previewColors: routeState.previewColors,
        }
      : null;

  const structuredTypo =
    routeState.typography ??
    (routeState.designMdContent
      ? parseDesignMdToTypographySpec(routeState.designMdContent)
      : undefined);

  let hydrated = structuredTypo
    ? designSpecTypographyToState(
        {
          id: routeState.specId,
          name: specName,
          isPreset: routeState.isPreset,
          colorMode: routeState.colorMode,
          typography: structuredTypo,
        },
        fallback,
      )
    : fallback;

  // Also respect explicit Scale / Ratio lines from Markdown if present
  if (routeState.designMdContent) {
    const ratioMatch = routeState.designMdContent.match(
      /(?:Ratio|字阶比例)\*?\*?\s*[:：]\s*`?(\d+\.\d+)`?/i,
    );
    if (ratioMatch) {
      const ratio = Number(ratioMatch[1]);
      if (Number.isFinite(ratio) && ratio >= 1.05 && ratio <= 1.8) {
        hydrated = { ...hydrated, scaleRatio: ratio };
      }
    }
    if (
      /Scale Mode\*?\*?\s*[:：]\s*`?fluid`?/i.test(
        routeState.designMdContent,
      ) ||
      /clamp\([^)]+vw[^)]+\)/i.test(routeState.designMdContent)
    ) {
      hydrated = { ...hydrated, scaleMode: "fluid" };
    }
    const measureMatch = routeState.designMdContent.match(
      /(?:Reading Measure|阅读行宽)\*?\*?\s*[:：]\s*`?(\d+)\s*ch`?/i,
    );
    if (measureMatch) {
      hydrated = {
        ...hydrated,
        body: {
          ...hydrated.body,
          measureCh: Math.round(clampNumber(Number(measureMatch[1]), 45, 85)),
        },
      };
    }
  }

  if (routeState.typographyPatch) {
    hydrated = {
      ...hydrated,
      ...routeState.typographyPatch,
      fluid: { ...hydrated.fluid, ...(routeState.typographyPatch.fluid ?? {}) },
      fonts: { ...hydrated.fonts, ...(routeState.typographyPatch.fonts ?? {}) },
      heading: {
        ...hydrated.heading,
        ...(routeState.typographyPatch.heading ?? {}),
      },
      body: { ...hydrated.body, ...(routeState.typographyPatch.body ?? {}) },
    };
  }

  return {
    state: hydrated,
    linkContext,
    fromDesignMdTitle: specName || undefined,
  };
}
