/**
 * @file Deterministic token projection helpers from DesignSystemSpec to:
 * - UniversalDesignTokens & DesignSpec (for Frontend Specs iframe sandbox)
 * - TypographyPreviewColors (for Typography Lab live preview)
 * - `:root` CSS custom properties block
 * - Strictly scoped inline CSS variables for isolated live preview
 *
 * DesignSystemSpec 令牌映射纯函数：负责向通用 CSS 变量协议、Frontend Specs、
 * Typography Lab 配色上下文以及隔离式局部实时预览变量进行确定性转换。
 */
import {
  getReadableTextColor,
  normalizeHex,
} from "../../features/color-palette/colorMath.ts";
import type { DesignSystemSpec } from "../../types/designMd.ts";
import type {
  DesignSpec,
  UniversalDesignTokens,
} from "../../types/designTokens.ts";
import type { TypographyPreviewColors } from "../../types/typography.ts";
import {
  DEFAULT_UNIVERSAL_TOKENS,
  designSpecToCssVars,
} from "../designTokens/index.ts";

/**
 * Look up a semantic color role by key (case-insensitive) and return a normalized HEX value.
 */
export function getColorRoleHex(
  spec: DesignSystemSpec,
  role: string,
  fallback: string,
): string {
  const target = role.toLowerCase();
  const matched = spec.colors.find((c) => c.role.toLowerCase() === target);
  if (matched) {
    const normalized = normalizeHex(matched.hex);
    if (normalized) return normalized;
  }
  return normalizeHex(fallback) ?? fallback;
}

/**
 * Project a full DesignSystemSpec onto the shared UniversalDesignTokens contract.
 */
export function designSystemSpecToUniversalTokens(
  spec: DesignSystemSpec,
): UniversalDesignTokens {
  const isDark = spec.colorMode === "dark";
  const primary = getColorRoleHex(
    spec,
    "primary",
    isDark ? "#38BDF8" : DEFAULT_UNIVERSAL_TOKENS.colorPrimary,
  );
  const primaryHover = getColorRoleHex(
    spec,
    "primaryHover",
    isDark ? "#7DD3FC" : DEFAULT_UNIVERSAL_TOKENS.colorPrimaryHover,
  );
  const bg = getColorRoleHex(
    spec,
    "background",
    isDark ? "#0B1120" : DEFAULT_UNIVERSAL_TOKENS.colorBg,
  );
  const surface = getColorRoleHex(
    spec,
    "surface",
    isDark ? "#111827" : DEFAULT_UNIVERSAL_TOKENS.colorSurface,
  );
  const text = getColorRoleHex(
    spec,
    "text",
    isDark ? "#F8FAFC" : DEFAULT_UNIVERSAL_TOKENS.colorText,
  );
  const textMuted = getColorRoleHex(
    spec,
    "textMuted",
    isDark ? "#94A3B8" : DEFAULT_UNIVERSAL_TOKENS.colorTextMuted,
  );
  const border = getColorRoleHex(
    spec,
    "border",
    isDark ? "#334155" : DEFAULT_UNIVERSAL_TOKENS.colorBorder,
  );
  const danger = getColorRoleHex(
    spec,
    "danger",
    isDark ? "#F87171" : DEFAULT_UNIVERSAL_TOKENS.colorDanger,
  );

  return {
    colorPrimary: primary,
    colorPrimaryHover: primaryHover,
    colorBg: bg,
    colorSurface: surface,
    colorText: text,
    colorTextMuted: textMuted,
    colorBorder: border,
    colorDanger: danger,
    fontSans:
      spec.typography.bodyFontStack.trim() || DEFAULT_UNIVERSAL_TOKENS.fontSans,
    fontHeading:
      spec.typography.headingFontStack.trim() ||
      spec.typography.bodyFontStack.trim() ||
      DEFAULT_UNIVERSAL_TOKENS.fontSans,
    fontMono:
      spec.typography.monoFontStack.trim() || DEFAULT_UNIVERSAL_TOKENS.fontMono,
    fontSizeBase: `${spec.typography.baseSizePx}px`,
    lineHeightBase: String(spec.typography.lineHeight),
    radiusSm: spec.layout.radiusSm || DEFAULT_UNIVERSAL_TOKENS.radiusSm,
    radiusMd: spec.layout.radiusMd || DEFAULT_UNIVERSAL_TOKENS.radiusMd,
    radiusLg: spec.layout.radiusLg || DEFAULT_UNIVERSAL_TOKENS.radiusLg,
    shadowSm: spec.layout.shadowSm || DEFAULT_UNIVERSAL_TOKENS.shadowSm,
    shadowMd: spec.layout.shadowMd || DEFAULT_UNIVERSAL_TOKENS.shadowMd,
    spacingUnit: `${spec.layout.spacingUnitPx || 4}px`,
  };
}

/**
 * Convert a DesignSystemSpec into the lightweight DesignSpec payload expected by
 * `/dev/frontend-specs`.
 */
export function designSystemSpecToDesignSpec(
  spec: DesignSystemSpec,
): DesignSpec {
  return {
    id: spec.id,
    name: spec.name,
    description: spec.positioning,
    colorScheme: spec.colorMode,
    tokens: designSystemSpecToUniversalTokens(spec),
  };
}

/**
 * Convert a DesignSystemSpec's semantic colors into TypographyPreviewColors for
 * Typography Lab's contextual preview stage.
 */
export function designSystemSpecToPreviewColors(
  spec: DesignSystemSpec,
): TypographyPreviewColors {
  const tokens = designSystemSpecToUniversalTokens(spec);
  return {
    primary: tokens.colorPrimary,
    background: tokens.colorBg,
    surface: tokens.colorSurface,
    text: tokens.colorText,
    muted: tokens.colorTextMuted,
    border: tokens.colorBorder,
  };
}

/**
 * Generate a deterministic `:root { ... }` CSS variables block aligned with
 * `src/types/designTokens.ts` plus additional custom color roles if present.
 */
export function designSystemSpecToCssVariables(spec: DesignSystemSpec): string {
  const baseBlock = designSpecToCssVars(designSystemSpecToDesignSpec(spec));
  const canonicalKeys = new Set([
    "primary",
    "primaryhover",
    "background",
    "surface",
    "text",
    "textmuted",
    "border",
    "danger",
  ]);
  const extraColors = spec.colors.filter(
    (c) => !canonicalKeys.has(c.role.toLowerCase()),
  );
  const extraLines: string[] = [
    `  --letter-spacing-base: ${spec.typography.letterSpacing || "0em"};`,
    `  --container-max-width: ${spec.layout.maxWidthPx}px;`,
  ];
  for (const color of extraColors) {
    const slug = color.role
      .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-|-$/g, "");
    const hex = normalizeHex(color.hex) ?? color.hex;
    if (slug) {
      extraLines.push(`  --color-${slug}: ${hex};`);
    }
  }
  return baseBlock.replace(
    /\n\}$/,
    `\n\n  /* 扩展规范令牌 */\n${extraLines.join("\n")}\n}`,
  );
}

/**
 * Build strictly scoped inline CSS custom properties for isolated live UI preview containers.
 * Never mutates global `:root` so host light/dark themes remain completely unaffected.
 */
export function designSystemSpecToScopedStyle(
  spec: DesignSystemSpec,
): Record<string, string> {
  const t = designSystemSpecToUniversalTokens(spec);
  const onPrimary = getReadableTextColor(t.colorPrimary);
  const onDanger = getReadableTextColor(t.colorDanger);
  const densityPadding =
    spec.layout.density === "compact"
      ? "10px 12px"
      : spec.layout.density === "spacious"
        ? "18px 20px"
        : "14px 16px";
  const densityGap =
    spec.layout.density === "compact"
      ? "8px"
      : spec.layout.density === "spacious"
        ? "16px"
        : "12px";

  return {
    colorScheme: spec.colorMode,
    "--dm-color-primary": t.colorPrimary,
    "--dm-color-primary-hover": t.colorPrimaryHover,
    "--dm-color-on-primary": onPrimary,
    "--dm-color-bg": t.colorBg,
    "--dm-color-surface": t.colorSurface,
    "--dm-color-text": t.colorText,
    "--dm-color-text-muted": t.colorTextMuted,
    "--dm-color-border": t.colorBorder,
    "--dm-color-danger": t.colorDanger,
    "--dm-color-on-danger": onDanger,
    "--dm-font-sans": t.fontSans,
    "--dm-font-heading": t.fontHeading ?? t.fontSans,
    "--dm-font-mono": t.fontMono,
    "--dm-font-size-base": t.fontSizeBase,
    "--dm-line-height-base": t.lineHeightBase,
    "--dm-letter-spacing-base": spec.typography.letterSpacing || "0em",
    "--dm-radius-sm": t.radiusSm,
    "--dm-radius-md": t.radiusMd,
    "--dm-radius-lg": t.radiusLg,
    "--dm-shadow-sm": t.shadowSm,
    "--dm-shadow-md": t.shadowMd,
    "--dm-spacing-unit": t.spacingUnit,
    "--dm-max-width": `${spec.layout.maxWidthPx}px`,
    "--dm-card-padding": densityPadding,
    "--dm-gap": densityGap,
  };
}
