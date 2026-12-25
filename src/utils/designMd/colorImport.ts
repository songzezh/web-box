/**
 * @file Pure helpers for cross-tool integration:
 * 1. Smart mapping of Color Palette board / Single Color Tray hex arrays into
 *    DesignSystemSpec semantic roles (reusing `colorMath.ts` HSL & WCAG math).
 * 2. Merging Frontend Specs component guidelines and anti-patterns into DesignSystemSpec.
 *
 * 跨工具协同纯函数：
 * 1. 将配色工具画板或单色暂存条色值智能映射至 DesignSystemSpec 语义色板（复用 colorMath.ts）。
 * 2. 将前端规范与组件库的组件规则与防坑项合并至 DesignSystemSpec。
 */
import {
  clamp,
  hexToHsl,
  hslToHex,
  normalizeHex,
} from "../../features/color-palette/colorMath.ts";
import type { DesignSystemSpec } from "../../types/designMd.ts";
import type { DesignMdFrontendSpecSendState } from "../../types/designTokens.ts";

/**
 * Derive a perceptually balanced hover color from a primary hex using HSL lightness shift.
 * Darkens on light themes, lightens on dark themes.
 */
export function deriveHoverColor(
  hex: string,
  colorMode: "light" | "dark",
): string {
  const safe = normalizeHex(hex) ?? "#2563EB";
  const hsl = hexToHsl(safe);
  const delta = colorMode === "dark" ? 10 : -10;
  return hslToHex({
    h: hsl.h,
    s: hsl.s,
    l: clamp(hsl.l + delta, 8, 92),
  });
}

/**
 * Apply an array of HEX colors (from Color Palette board, favorites, or Single Color Tray)
 * onto a mutable DesignSystemSpec:
 * - First valid color -> `primary` + auto-derived `primaryHover`
 * - Additional distinct colors -> stored/updated as semantic accent roles (`accent2`, `accent3`, ...)
 * Preserves high-contrast `background` / `surface` / `text` / `textMuted` / `border` / `danger`
 * so WCAG legibility is never broken by an arbitrary palette import.
 */
export function applyPaletteColorsToSpec(
  spec: DesignSystemSpec,
  rawHexColors: readonly string[],
): DesignSystemSpec {
  const uniqueColors: string[] = [];
  const seen = new Set<string>();
  for (const raw of rawHexColors) {
    const normalized = normalizeHex(raw);
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      uniqueColors.push(normalized);
    }
  }
  if (uniqueColors.length === 0) return spec;

  const primaryHex = uniqueColors[0];
  const primaryHoverHex = deriveHoverColor(primaryHex, spec.colorMode);

  const nextColors = spec.colors.map((item) => {
    const role = item.role.toLowerCase();
    if (role === "primary") {
      return { ...item, hex: primaryHex };
    }
    if (role === "primaryhover") {
      return { ...item, hex: primaryHoverHex };
    }
    return { ...item };
  });

  // Append or update additional imported palette swatches as semantic accent tokens (max 4 extra)
  const extras = uniqueColors.slice(1, 5);
  extras.forEach((hex, idx) => {
    const roleKey = `paletteAccent${idx + 1}`;
    const existingIdx = nextColors.findIndex(
      (c) => c.role.toLowerCase() === roleKey.toLowerCase(),
    );
    const entry = {
      role: roleKey,
      name: `Palette Accent ${idx + 1}`,
      nameZh: `导入辅助色 ${idx + 1}`,
      hex,
      usage:
        "Imported from Color Palette for secondary accents, charts, or badges.",
      usageZh: "自配色工具导入，用于次级强调、图表或状态徽章。",
    };
    if (existingIdx >= 0) {
      nextColors[existingIdx] = entry;
    } else {
      nextColors.push(entry);
    }
  });

  return {
    ...spec,
    colors: nextColors,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Merge a Frontend Specs component guideline & anti-patterns into a mutable DesignSystemSpec.
 */
export function mergeFrontendSpecIntoDesignSpec(
  spec: DesignSystemSpec,
  payload: DesignMdFrontendSpecSendState,
): DesignSystemSpec {
  const termLower =
    `${payload.specTerm} ${payload.specTitle} ${payload.category}`.toLowerCase();
  const formattedRule = `[${payload.specTerm}] ${payload.summaryRule}`.trim();

  const appendRule = (current: string, addition: string): string => {
    if (!addition) return current;
    if (current.includes(`[${payload.specTerm}]`)) return current;
    return current.trim() ? `${current.trim()} | ${addition}` : addition;
  };

  const nextComponents = { ...spec.components };
  if (/button|cta|action|fab|toggle|switch|tab/.test(termLower)) {
    nextComponents.buttons = appendRule(nextComponents.buttons, formattedRule);
  } else if (
    /input|form|field|select|combobox|search|checkbox|radio|slider/.test(
      termLower,
    )
  ) {
    nextComponents.inputs = appendRule(nextComponents.inputs, formattedRule);
  } else if (
    /nav|menu|breadcrumb|header|sidebar|drawer|pagination/.test(termLower)
  ) {
    nextComponents.navigation = appendRule(
      nextComponents.navigation,
      formattedRule,
    );
  } else {
    nextComponents.cards = appendRule(nextComponents.cards, formattedRule);
  }

  // Deduplicate anti-patterns into spec.donts
  const existingDonts = new Set(spec.donts.map((d) => d.trim()));
  const nextDonts = [...spec.donts];
  for (const ap of payload.antiPatterns) {
    const trimmed = ap.trim();
    if (trimmed && !existingDonts.has(trimmed)) {
      existingDonts.add(trimmed);
      nextDonts.push(trimmed);
    }
  }

  return {
    ...spec,
    components: nextComponents,
    donts: nextDonts,
    updatedAt: new Date().toISOString(),
  };
}
