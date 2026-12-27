/**
 * @file Pure functions for universal CSS variable generation, Design.md token extraction,
 * and built-in / curated Design.md style presets.
 *
 * 通用样式变量协议转换工具、Design.md 令牌解析器与内置样式预设库（纯函数、零持久化）。
 */
import type {
  DesignSpec,
  StyleThemePreset,
  UniversalDesignTokens,
} from "../../types/designTokens.ts";

export const DEFAULT_UNIVERSAL_TOKENS: Readonly<UniversalDesignTokens> = {
  colorPrimary: "#2563eb",
  colorPrimaryHover: "#1d4ed8",
  colorBg: "#ffffff",
  colorSurface: "#f8fafc",
  colorText: "#0f172a",
  colorTextMuted: "#64748b",
  colorBorder: "#e2e8f0",
  colorDanger: "#ef4444",
  fontSans:
    'system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif',
  fontMono: "ui-monospace, SFMono-Regular, Menlo, monospace",
  fontSizeBase: "14px",
  lineHeightBase: "1.6",
  radiusSm: "4px",
  radiusMd: "8px",
  radiusLg: "12px",
  shadowSm: "0 1px 3px rgba(0, 0, 0, 0.06), 0 1px 2px rgba(0, 0, 0, 0.04)",
  shadowMd: "0 4px 12px rgba(0, 0, 0, 0.08), 0 1px 3px rgba(0, 0, 0, 0.05)",
  shadowFloating:
    "0 8px 24px rgba(0, 0, 0, 0.10), 0 2px 6px rgba(0, 0, 0, 0.05)",
  shadowModal:
    "0 16px 48px rgba(0, 0, 0, 0.16), 0 4px 12px rgba(0, 0, 0, 0.08)",
  spacingUnit: "4px",
};

/**
 * Merge a partial DesignSpec over the universal token defaults.
 */
export function resolveUniversalTokens(
  spec?: DesignSpec | null,
): UniversalDesignTokens {
  return {
    ...DEFAULT_UNIVERSAL_TOKENS,
    ...(spec?.tokens ?? {}),
  };
}

/**
 * Convert any DesignSpec into a clean `:root { ... }` CSS custom property block.
 */
export function designSpecToCssVars(spec: DesignSpec): string {
  const t = resolveUniversalTokens(spec);
  const scheme = spec.colorScheme ?? inferColorScheme(t.colorBg);
  return `:root {
  color-scheme: ${scheme};

  /* 色彩系统 */
  --color-primary: ${t.colorPrimary};
  --color-primary-hover: ${t.colorPrimaryHover};
  --color-bg: ${t.colorBg};
  --color-surface: ${t.colorSurface};
  --color-text: ${t.colorText};
  --color-text-muted: ${t.colorTextMuted};
  --color-border: ${t.colorBorder};
  --color-danger: ${t.colorDanger};

  /* 排版系统 */
  --font-sans: ${t.fontSans};${t.fontHeading ? `\n  --font-heading: ${t.fontHeading};` : ""}
  --font-mono: ${t.fontMono};
  --font-size-base: ${t.fontSizeBase};
  --line-height-base: ${t.lineHeightBase};${t.textH1 ? `\n  --text-h1: ${t.textH1};` : ""}${t.textH2 ? `\n  --text-h2: ${t.textH2};` : ""}${t.textH3 ? `\n  --text-h3: ${t.textH3};` : ""}${t.textBody ? `\n  --text-body: ${t.textBody};` : ""}${t.textCaption ? `\n  --text-caption: ${t.textCaption};` : ""}${t.measureBody ? `\n  --measure-body: ${t.measureBody};` : ""}

  /* 形状、阴影与间距 */
  --radius-sm: ${t.radiusSm};
  --radius-md: ${t.radiusMd};
  --radius-lg: ${t.radiusLg};
  --shadow-sm: ${t.shadowSm};
  --shadow-md: ${t.shadowMd};${t.shadowFloating ? `\n  --shadow-floating: ${t.shadowFloating};` : ""}${t.shadowModal ? `\n  --shadow-modal: ${t.shadowModal};` : ""}
  --spacing-unit: ${t.spacingUnit};
}`;
}

/**
 * Infer light or dark color-scheme from a hex background color.
 */
export function inferColorScheme(hexColor?: string): "light" | "dark" {
  if (!hexColor) return "light";
  const match = hexColor.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!match) return "light";
  let hex = match[1];
  if (hex.length === 3) {
    hex = hex
      .split("")
      .map((ch) => ch + ch)
      .join("");
  }
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.45 ? "dark" : "light";
}

function darkenHex(hexColor: string, amount = 0.14): string {
  const match = hexColor.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!match) return hexColor;
  let hex = match[1];
  if (hex.length === 3) {
    hex = hex
      .split("")
      .map((ch) => ch + ch)
      .join("");
  }
  const shift = (channel: number) =>
    Math.max(0, Math.min(255, Math.round(channel * (1 - amount))));
  const r = shift(parseInt(hex.slice(0, 2), 16));
  const g = shift(parseInt(hex.slice(2, 4), 16));
  const b = shift(parseInt(hex.slice(4, 6), 16));
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

function sanitizeCssValue(value: string): string {
  return value.replace(/[;{}<>]/g, "").trim();
}

/**
 * Parse arbitrary DESIGN.md Markdown content (YAML frontmatter, CSS `:root` blocks,
 * or semantic Markdown bullet tokens) into a structured DesignSpec.
 */
export function parseDesignMdToSpec(
  content: string,
  title = "Design.md",
): DesignSpec {
  const tokens: Partial<UniversalDesignTokens> = {};

  // 1. Extract CSS custom properties from :root { ... } blocks if present
  const cssVarRegex = /--([\w-]+)\s*:\s*([^;\n}]+)/g;
  const cssVars = new Map<string, string>();
  let match: RegExpExecArray | null;
  while ((match = cssVarRegex.exec(content)) !== null) {
    const key = match[1].toLowerCase();
    const val = sanitizeCssValue(match[2]);
    if (val && !val.startsWith("var(")) {
      cssVars.set(key, val);
    }
  }

  const pickCssVar = (...names: string[]): string | undefined => {
    for (const name of names) {
      const found = cssVars.get(name);
      if (found) return found;
    }
    return undefined;
  };

  const cssPrimary = pickCssVar(
    "color-primary",
    "color-accent",
    "cds-button-primary",
    "cds-link-primary",
    "primary",
    "accent",
  );
  const cssPrimaryHover = pickCssVar(
    "color-primary-hover",
    "color-accent-hover",
    "cds-button-primary-hover",
  );
  const cssBg = pickCssVar(
    "color-bg",
    "color-background",
    "cds-background",
    "bg",
    "background",
  );
  const cssSurface = pickCssVar(
    "color-surface",
    "color-background-subtle",
    "cds-layer-01",
    "surface",
  );
  const cssText = pickCssVar(
    "color-text",
    "color-text-primary",
    "cds-text-primary",
    "ink",
  );
  const cssTextMuted = pickCssVar(
    "color-text-muted",
    "color-text-secondary",
    "cds-text-secondary",
    "ink-muted",
  );
  const cssBorder = pickCssVar(
    "color-border",
    "color-border-strong",
    "cds-border-subtle",
    "border",
  );
  const cssDanger = pickCssVar(
    "color-danger",
    "color-error",
    "cds-support-error",
  );
  const cssFontSans = pickCssVar("font-sans", "font-primary");
  const cssFontMono = pickCssVar("font-mono");
  const cssFontSize = pickCssVar("font-size-base");
  const cssLineHeight = pickCssVar("line-height-base");
  const cssFontHeading = pickCssVar("font-heading");
  const cssTextH1 = pickCssVar("text-h1");
  const cssTextH2 = pickCssVar("text-h2");
  const cssTextH3 = pickCssVar("text-h3");
  const cssTextBody = pickCssVar("text-body");
  const cssTextCaption = pickCssVar("text-caption");
  const cssMeasureBody = pickCssVar("measure-body");
  const cssRadiusSm = pickCssVar("radius-sm");
  const cssRadiusMd = pickCssVar("radius-md", "radius-control");
  const cssRadiusLg = pickCssVar("radius-lg", "radius-card");
  const cssShadowSm = pickCssVar("shadow-sm");
  const cssShadowMd = pickCssVar("shadow-md", "shadow-floating");
  const cssShadowFloating = pickCssVar("shadow-floating");
  const cssShadowModal = pickCssVar("shadow-modal");
  const cssSpacingUnit = pickCssVar("spacing-unit", "space-xxs");

  if (cssPrimary) tokens.colorPrimary = cssPrimary;
  if (cssPrimaryHover) tokens.colorPrimaryHover = cssPrimaryHover;
  if (cssBg) tokens.colorBg = cssBg;
  if (cssSurface) tokens.colorSurface = cssSurface;
  if (cssText) tokens.colorText = cssText;
  if (cssTextMuted) tokens.colorTextMuted = cssTextMuted;
  if (cssBorder) tokens.colorBorder = cssBorder;
  if (cssDanger) tokens.colorDanger = cssDanger;
  if (cssFontSans) tokens.fontSans = cssFontSans;
  if (cssFontMono) tokens.fontMono = cssFontMono;
  if (cssFontSize) tokens.fontSizeBase = cssFontSize;
  if (cssLineHeight) tokens.lineHeightBase = cssLineHeight;
  if (cssFontHeading) tokens.fontHeading = cssFontHeading;
  if (cssTextH1) tokens.textH1 = cssTextH1;
  if (cssTextH2) tokens.textH2 = cssTextH2;
  if (cssTextH3) tokens.textH3 = cssTextH3;
  if (cssTextBody) tokens.textBody = cssTextBody;
  if (cssTextCaption) tokens.textCaption = cssTextCaption;
  if (cssMeasureBody) tokens.measureBody = cssMeasureBody;
  if (cssRadiusSm) tokens.radiusSm = cssRadiusSm;
  if (cssRadiusMd) tokens.radiusMd = cssRadiusMd;
  if (cssRadiusLg) tokens.radiusLg = cssRadiusLg;
  if (cssShadowSm) tokens.shadowSm = cssShadowSm;
  if (cssShadowMd) tokens.shadowMd = cssShadowMd;
  if (cssShadowFloating) tokens.shadowFloating = cssShadowFloating;
  if (cssShadowModal) tokens.shadowModal = cssShadowModal;
  if (cssSpacingUnit) tokens.spacingUnit = cssSpacingUnit;

  // 2. Extract YAML frontmatter key/value tokens (compatible with awesome-design-md / DESIGN.md)
  const fmMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (fmMatch) {
    const fm = fmMatch[1];
    const readYamlValue = (key: string): string | undefined => {
      const re = new RegExp(
        `^\\s*${key}\\s*:\\s*["']?([^"'\\r\\n]+)["']?`,
        "m",
      );
      const m = fm.match(re);
      return m ? sanitizeCssValue(m[1]) : undefined;
    };

    if (!tokens.colorPrimary) {
      tokens.colorPrimary = readYamlValue("accent") ?? readYamlValue("blue-60");
    }
    if (!tokens.colorPrimaryHover) {
      tokens.colorPrimaryHover =
        readYamlValue("accent-alt") ?? readYamlValue("blue-70");
    }
    if (!tokens.colorBg) {
      tokens.colorBg = readYamlValue("background");
    }
    if (!tokens.colorSurface) {
      tokens.colorSurface = readYamlValue("surface");
    }
    if (!tokens.colorText) {
      tokens.colorText = readYamlValue("ink");
    }
    if (!tokens.colorTextMuted) {
      tokens.colorTextMuted = readYamlValue("ink-muted");
    }
    if (!tokens.colorBorder) {
      tokens.colorBorder = readYamlValue("border");
    }
    if (!tokens.colorDanger) {
      tokens.colorDanger = readYamlValue("red-60") ?? readYamlValue("danger");
    }

    const primaryFont = readYamlValue("primary");
    if (!tokens.fontSans && primaryFont && !primaryFont.startsWith("#")) {
      tokens.fontSans = `"${primaryFont}", system-ui, -apple-system, sans-serif`;
    }
    const monoFont = readYamlValue("mono");
    if (!tokens.fontMono && monoFont && !monoFont.startsWith("#")) {
      tokens.fontMono = `"${monoFont}", ui-monospace, SFMono-Regular, monospace`;
    }

    // Parse rounded section if present
    const roundedSection = fm.match(
      /rounded:\r?\n((?:\s+\w+:\s*[^\r\n]+\r?\n?)*)/,
    );
    if (roundedSection) {
      const block = roundedSection[1];
      const sm = block.match(/^\s*sm:\s*["']?([^"'\r\n]+)["']?/m)?.[1];
      const md = block.match(/^\s*md:\s*["']?([^"'\r\n]+)["']?/m)?.[1];
      const lg = block.match(/^\s*lg:\s*["']?([^"'\r\n]+)["']?/m)?.[1];
      if (!tokens.radiusSm && sm) tokens.radiusSm = sanitizeCssValue(sm);
      if (!tokens.radiusMd && md) tokens.radiusMd = sanitizeCssValue(md);
      if (!tokens.radiusLg && lg) tokens.radiusLg = sanitizeCssValue(lg);
    }

    // Parse shadows section if present
    const shadowsSection = fm.match(
      /shadows:\r?\n((?:\s+\w+:\s*[^\r\n]+\r?\n?)*)/,
    );
    if (shadowsSection) {
      const block = shadowsSection[1];
      const sm = block.match(/^\s*sm:\s*["']?([^"'\r\n]+)["']?/m)?.[1];
      const md = block.match(/^\s*md:\s*["']?([^"'\r\n]+)["']?/m)?.[1];
      if (!tokens.shadowSm && sm) tokens.shadowSm = sanitizeCssValue(sm);
      if (!tokens.shadowMd && md) tokens.shadowMd = sanitizeCssValue(md);
    }
  }

  // 3. Fallback Markdown prose extraction (e.g. "- Primary Font: ..." / "- Accent: #fe551b")
  if (!tokens.colorPrimary) {
    const primaryLine = content.match(
      /(?:Primary Color|Primary|Accent|主色|强调色)\*?\*?\s*[:：]\s*`?(#[0-9a-fA-F]{3,6})`?/i,
    );
    if (primaryLine) tokens.colorPrimary = primaryLine[1];
  }
  if (!tokens.fontSans) {
    const fontLine = content.match(
      /(?:Primary Font|Sans Font|主字体)\*?\*?\s*[:：]\s*`?([^`\r\n]+)`?/i,
    );
    if (fontLine) tokens.fontSans = sanitizeCssValue(fontLine[1]);
  }
  if (!tokens.fontMono) {
    const monoLine = content.match(
      /(?:Monospace Font|Mono Font|等宽字体)\*?\*?\s*[:：]\s*`?([^`\r\n]+)`?/i,
    );
    if (monoLine) tokens.fontMono = sanitizeCssValue(monoLine[1]);
  }
  if (!tokens.colorPrimaryHover && tokens.colorPrimary) {
    tokens.colorPrimaryHover = darkenHex(tokens.colorPrimary, 0.14);
  }

  const colorScheme = inferColorScheme(
    tokens.colorBg ?? DEFAULT_UNIVERSAL_TOKENS.colorBg,
  );

  // If dark background was detected without explicit dark text/surface/border, supply readable dark defaults
  if (colorScheme === "dark") {
    if (!tokens.colorSurface) tokens.colorSurface = "#1e293b";
    if (!tokens.colorText) tokens.colorText = "#f8fafc";
    if (!tokens.colorTextMuted) tokens.colorTextMuted = "#94a3b8";
    if (!tokens.colorBorder) tokens.colorBorder = "#334155";
  }

  return {
    id: "custom-design-md",
    name: title,
    colorScheme,
    tokens,
  };
}

/**
 * 4 built-in lightweight style presets + curated Design.md presets.
 */
export const BUILTIN_STYLE_PRESETS: readonly StyleThemePreset[] = [
  {
    id: "default-light",
    name: "Default Light",
    nameZh: "默认现代浅色",
    description:
      "Clean modern light surface with balanced spacing and blue accent.",
    descriptionZh: "清爽现代浅色主题，均衡间距与标准蓝主色。",
    source: "builtin",
    colorScheme: "light",
    spec: {
      id: "default-light",
      name: "Default Light",
      colorScheme: "light",
      tokens: { ...DEFAULT_UNIVERSAL_TOKENS },
    },
  },
  {
    id: "default-dark",
    name: "Default Dark",
    nameZh: "默认深色",
    description:
      "Low-glare slate dark palette with crisp contrast and subtle borders.",
    descriptionZh: "低眩光深灰暗色主题，高对比文字与细腻描边。",
    source: "builtin",
    colorScheme: "dark",
    spec: {
      id: "default-dark",
      name: "Default Dark",
      colorScheme: "dark",
      tokens: {
        colorPrimary: "#3b82f6",
        colorPrimaryHover: "#60a5fa",
        colorBg: "#0f172a",
        colorSurface: "#1e293b",
        colorText: "#f8fafc",
        colorTextMuted: "#94a3b8",
        colorBorder: "#334155",
        colorDanger: "#f87171",
        fontSans: DEFAULT_UNIVERSAL_TOKENS.fontSans,
        fontMono: DEFAULT_UNIVERSAL_TOKENS.fontMono,
        fontSizeBase: "14px",
        lineHeightBase: "1.6",
        radiusSm: "4px",
        radiusMd: "8px",
        radiusLg: "12px",
        shadowSm: "0 1px 2px rgba(0, 0, 0, 0.35)",
        shadowMd: "0 6px 18px rgba(0, 0, 0, 0.45)",
        spacingUnit: "4px",
      },
    },
  },
  {
    id: "high-contrast-editorial",
    name: "High-Contrast Editorial",
    nameZh: "高对比极简文档风",
    description:
      "Larger reading typography, sharp corners, and ink-on-paper contrast.",
    descriptionZh: "大字号、小圆角/直角与高对比纸墨质感，适合文档阅读。",
    source: "builtin",
    colorScheme: "light",
    spec: {
      id: "high-contrast-editorial",
      name: "High-Contrast Editorial",
      colorScheme: "light",
      tokens: {
        colorPrimary: "#111827",
        colorPrimaryHover: "#374151",
        colorBg: "#fffdf9",
        colorSurface: "#f5f3ee",
        colorText: "#09090b",
        colorTextMuted: "#52525b",
        colorBorder: "#d4d4d8",
        colorDanger: "#b91c1c",
        fontSans: 'Georgia, "Noto Serif SC", "Songti SC", "PingFang SC", serif',
        fontMono: '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace',
        fontSizeBase: "15px",
        lineHeightBase: "1.7",
        radiusSm: "2px",
        radiusMd: "2px",
        radiusLg: "4px",
        shadowSm: "none",
        shadowMd: "0 2px 6px rgba(9, 9, 11, 0.1)",
        spacingUnit: "4px",
      },
    },
  },
  {
    id: "compact-saas",
    name: "Compact SaaS",
    nameZh: "紧凑 SaaS 工具风",
    description:
      "High-density controls, micro-radii, and soft neutral gray surfaces.",
    descriptionZh: "微圆角、高密度与柔和灰底，面向专业效率工作台。",
    source: "builtin",
    colorScheme: "light",
    spec: {
      id: "compact-saas",
      name: "Compact SaaS",
      colorScheme: "light",
      tokens: {
        colorPrimary: "#4f46e5",
        colorPrimaryHover: "#4338ca",
        colorBg: "#fafafa",
        colorSurface: "#f1f5f9",
        colorText: "#18181b",
        colorTextMuted: "#71717a",
        colorBorder: "#d4d4d8",
        colorDanger: "#dc2626",
        fontSans:
          'Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif',
        fontMono: 'ui-monospace, "JetBrains Mono", Menlo, monospace',
        fontSizeBase: "13px",
        lineHeightBase: "1.5",
        radiusSm: "3px",
        radiusMd: "6px",
        radiusLg: "8px",
        shadowSm: "0 1px 2px rgba(15, 23, 42, 0.06)",
        shadowMd: "0 4px 10px rgba(15, 23, 42, 0.08)",
        spacingUnit: "4px",
      },
    },
  },
  {
    id: "design-md-ibm-carbon",
    name: "Design.md · IBM Carbon",
    nameZh: "Design.md · IBM Carbon 规范",
    description:
      "0px rectangular geometry, IBM Blue 60 accent, and flat gray-10 layering.",
    descriptionZh: "0px 锐利直角、IBM Blue 60 单一主色与扁平灰阶分层。",
    source: "design-md",
    colorScheme: "light",
    spec: {
      id: "design-md-ibm-carbon",
      name: "IBM Carbon",
      colorScheme: "light",
      tokens: {
        colorPrimary: "#0f62fe",
        colorPrimaryHover: "#0043ce",
        colorBg: "#ffffff",
        colorSurface: "#f4f4f4",
        colorText: "#161616",
        colorTextMuted: "#525252",
        colorBorder: "#c6c6c6",
        colorDanger: "#da1e28",
        fontSans: '"IBM Plex Sans", "Helvetica Neue", Arial, sans-serif',
        fontMono: '"IBM Plex Mono", Menlo, Consolas, monospace',
        fontSizeBase: "14px",
        lineHeightBase: "1.5",
        radiusSm: "0px",
        radiusMd: "0px",
        radiusLg: "0px",
        shadowSm: "none",
        shadowMd: "0 2px 6px rgba(0, 0, 0, 0.24)",
        spacingUnit: "4px",
      },
    },
  },
  {
    id: "design-md-webbox-warm",
    name: "Design.md · Web Box Warm",
    nameZh: "Design.md · Web Box 暖石白",
    description:
      "Starter DESIGN.md palette with warm stone surfaces and vermilion accent.",
    descriptionZh: "内置 DESIGN.md 模板配色：暖石白画布与朱红强调色。",
    source: "design-md",
    colorScheme: "light",
    spec: {
      id: "design-md-webbox-warm",
      name: "Web Box Warm",
      colorScheme: "light",
      tokens: {
        colorPrimary: "#fe551b",
        colorPrimaryHover: "#d9420e",
        colorBg: "#ffffff",
        colorSurface: "#fafaf9",
        colorText: "#1c1917",
        colorTextMuted: "#57534d",
        colorBorder: "#dddddb",
        colorDanger: "#b4232d",
        fontSans: '"IBM Plex Sans", system-ui, -apple-system, sans-serif',
        fontMono: '"Geist Mono", "IBM Plex Mono", ui-monospace, monospace',
        fontSizeBase: "14px",
        lineHeightBase: "1.55",
        radiusSm: "6px",
        radiusMd: "8px",
        radiusLg: "12px",
        shadowSm: "0 1px 2px rgba(28, 25, 23, 0.06)",
        shadowMd: "0 8px 24px rgba(28, 25, 23, 0.12)",
        spacingUnit: "4px",
      },
    },
  },
];
