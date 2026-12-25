/**
 * @file External Markdown (.md) parser with automatic Japanese-to-English normalization
 * (for awesome-design-md-jp templates) and lossless legacy DesignMdRecord adapter.
 *
 * 外部 DESIGN.md 解析转换器（支持自动检测日文模板并将其结构、色板角色、排版与规则术语
 * 翻译规范化为英文）及旧版 DesignMdRecord 无损适配器。
 */
import { normalizeHex } from "../../features/color-palette/colorMath.ts";
import { parseDesignMdLibrary } from "../../features/design-md/domain.ts";
import type { DesignMdRecord } from "../../features/design-md/types.ts";
import { DESIGN_MD_PRESETS } from "../../data/designMdPresets.ts";
import type {
  DesignColorRole,
  DesignMdDensity,
  DesignMdStyleCategory,
  DesignSystemSpec,
  ParsedDesignMdResult,
} from "../../types/designMd.ts";
import {
  parseDesignMdToSpec,
  resolveUniversalTokens,
} from "../designTokens/index.ts";
import { parseDesignMdToTypographySpec } from "../typography/designMdBridge.ts";
import { inferCjkCategory } from "../typography/typographyAdapter.ts";

/**
 * Detect whether a Markdown document contains Japanese kana (Hiragana / Katakana).
 */
export function isJapaneseMarkdown(content: string): boolean {
  return /[\u3040-\u309F\u30A0-\u30FF]/.test(content);
}

/**
 * Ordered Japanese-to-English dictionary for awesome-design-md-jp headings,
 * color roles, typography tokens, layout labels, and common design rules.
 * Longest/most-specific phrases come first to prevent partial replacement corruption.
 */
const JA_TO_EN_PHRASES: ReadonlyArray<readonly [RegExp, string]> = [
  // Section headings
  [
    /ビジュアルテーマと雰囲気|ビジュアルテーマ|デザインコンセプト|雰囲気と方向性/g,
    "Visual Theme & Atmosphere",
  ],
  [
    /カラーパレットと役割|カラーパレット|配色システム|カラーシステム/g,
    "Color Palette & Roles",
  ],
  [
    /タイポグラフィルール|タイポグラフィとフォント|タイポグラフィ|文字組み/g,
    "Typography & CJK Rules",
  ],
  [
    /コンポーネントスタイル|コンポーネント設計|コンポーネント規約|コンポーネント/g,
    "Component Stylings",
  ],
  [
    /レイアウト原則|レイアウトと余白|レイアウトシステム|レイアウト/g,
    "Layout, Spacing & Elevation",
  ],
  [/エレベーションと影|奥行きと影|シャドウと高さ/g, "Elevation & Shadows"],
  [
    /推奨事項と禁止事項|ガイドライン（推奨・禁止）|やってよいこと・やってはいけないこと/g,
    "Do's and Don'ts",
  ],
  [/推奨事項|推奨ルール|推奨|やるべきこと/g, "Do"],
  [/禁止事項|アンチパターン|避けるべきこと|禁止/g, "Don't"],
  [
    /和文・欧文混排ルール|和文タイポグラフィ|日本語タイポグラフィ|CJKルール/g,
    "CJK & Mixed-Script Rules",
  ],
  // Typography & Font labels
  [/見出しフォント|見出し用フォント/g, "Heading Font"],
  [
    /本文フォント|メインフォント|プライマリフォント|基本フォント/g,
    "Primary Font",
  ],
  [/等幅フォント|コードフォント|モノスペース/g, "Monospace Font"],
  [/ベースサイズ|基準サイズ|基本サイズ|本文サイズ/g, "Base Size"],
  [/行間|ラインハイト|行の高さ/g, "Line Height"],
  [/字間|文字間隔|レタースペーシング/g, "Letter Spacing"],
  [/明朝体/g, "Mincho Serif"],
  [/ゴシック体/g, "Gothic Sans"],
  [/游明朝/g, "Yu Mincho"],
  [/游ゴシック/g, "Yu Gothic"],
  [/ヒラギノ明朝/g, "Hiragino Mincho ProN"],
  [/ヒラギノ角ゴ/g, "Hiragino Sans"],
  [/禁則処理/g, "line-breaking kinsoku rules"],
  [/和文/g, "CJK"],
  [/欧文/g, "Latin"],
  [/数字は等幅|等幅数字/g, "tabular-nums"],
  // Color roles
  [
    /プライマリホバー|プライマリ（ホバー）|メインカラー（ホバー）/g,
    "Primary Hover",
  ],
  [/プライマリカラー|プライマリ|メインカラー/g, "Primary"],
  [/アクセントカラー|アクセント/g, "Accent"],
  [/背景色|メイン背景|ページ背景|背景/g, "Background"],
  [/サーフェス|カード背景|サブ背景|表面色/g, "Surface"],
  [
    /メインテキスト|プライマリテキスト|本文テキスト|テキスト色|文字色/g,
    "Primary Text",
  ],
  [/サブテキスト|補助テキスト|ミュートテキスト/g, "Muted Text"],
  [/ボーダー色|枠線|ボーダー|区切り線/g, "Border"],
  [/エラー色|デンジャー|警告色|エラー/g, "Danger"],
  [/成功色|サクセス/g, "Success"],
  // Layout & Components
  [
    /ベーススペーシング|余白の基本単位|スペース単位|余白グリッド/g,
    "Spacing Base Unit",
  ],
  [/最大コンテナ幅|最大幅|コンテナ幅/g, "Max Container Width"],
  [/角丸|ボーダーラディウス/g, "Border Radius"],
  [/シャドウ|ドロップシャドウ|影/g, "Shadow"],
  [/プライマリボタン|ボタン/g, "Buttons"],
  [/カードとコンテナ|カード/g, "Cards"],
  [/入力フォーム|インプット|フォーム/g, "Inputs"],
  [/ナビゲーション|ヘッダー/g, "Navigation"],
  [/ダークモード|ダークテーマ/g, "dark"],
  [/ライトモード|ライトテーマ/g, "light"],
  [/コンパクト/g, "compact"],
  [/ゆったり|スペーシャス/g, "spacious"],
  // Common sentence fragments in Japanese rules
  [/を使用すること|を使用する|を使用します|を使用/g, " should be used"],
  [
    /を避けること|を避ける|は禁止|を使用しないこと|を使用しない|を使わない/g,
    " must be avoided",
  ],
  [/を維持すること|を維持する|を保つこと|を保つ/g, " should be maintained"],
  [/に設定すること|に設定する/g, " should be set"],
  [/コントラスト比/g, "contrast ratio"],
  [/視認性/g, "legibility"],
  [/可読性/g, "readability"],
  [/斜体/g, "italic"],
  [/太字/g, "bold"],
  [/余白/g, "whitespace"],
  [/角丸なし/g, "0px sharp corners"],
  [/フラットデザイン|フラット/g, "flat"],
  [/和紙/g, "washi paper"],
  [/墨色/g, "sumi ink"],
  [/朱色/g, "vermilion"],
  [/紺色/g, "navy"],
  [/。/g, ". "],
  [/、/g, ", "],
  [/：/g, ": "],
  [/（/g, " ("],
  [/）/g, ")"],
];

/**
 * Translate Japanese design-system headings, labels, and common terms into clean English.
 */
export function translateJapaneseDesignTermsToEnglish(text: string): string {
  let result = text;
  for (const [pattern, replacement] of JA_TO_EN_PHRASES) {
    result = result.replace(pattern, replacement);
  }
  return result
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+\./g, ".")
    .replace(/\s+,/g, ",")
    .trim();
}

function extractSection(content: string, headingPattern: RegExp): string {
  const lines = content.split(/\r?\n/);
  let capturing = false;
  const collected: string[] = [];

  for (const line of lines) {
    if (/^##\s+/.test(line)) {
      if (capturing) break;
      if (headingPattern.test(line)) {
        capturing = true;
      }
      continue;
    }
    if (capturing) {
      collected.push(line);
    }
  }
  return collected.join("\n").trim();
}

function extractBulletList(section: string): string[] {
  return section
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /^[-*]\s+/.test(line))
    .map((line) => line.replace(/^[-*]\s+/, "").trim())
    .filter(Boolean);
}

function extractSubSection(section: string, subHeadingPattern: RegExp): string {
  const lines = section.split(/\r?\n/);
  let capturing = false;
  const collected: string[] = [];

  for (const line of lines) {
    if (/^###\s+/.test(line)) {
      if (capturing) break;
      if (subHeadingPattern.test(line)) {
        capturing = true;
      }
      continue;
    }
    if (capturing) {
      collected.push(line);
    }
  }
  return collected.join("\n").trim();
}

function inferCategory(
  content: string,
  colorMode: "light" | "dark",
): DesignMdStyleCategory {
  const lower = content.toLowerCase();
  if (
    colorMode === "dark" ||
    /\bterminal\b|\bdevtools\b|\bdeveloper\b/.test(lower)
  ) {
    return "developer";
  }
  if (/\bcarbon\b|\benterprise\b|\bindustrial\b/.test(lower)) {
    return "enterprise";
  }
  if (/\bacademic\b|\buniversity\b|\binstitution\b|\bscholarly\b/.test(lower)) {
    return "academic";
  }
  if (/\breading\b|\bparchment\b|\blong-form\b/.test(lower)) {
    return "reading";
  }
  if (/\bsaas\b|\bworkbench\b|\bdashboard\b/.test(lower)) {
    return "saas";
  }
  if (/\beditorial\b|\bwafuu\b|\bmincho\b|\bserif\b/.test(lower)) {
    return "editorial";
  }
  return "custom";
}

function inferDensity(content: string): DesignMdDensity {
  if (
    /\bdensity\s*[:：]\s*`?compact`?/i.test(content) ||
    /\bcompact\b|\bhigh-density\b/i.test(content)
  ) {
    return "compact";
  }
  if (
    /\bdensity\s*[:：]\s*`?spacious`?/i.test(content) ||
    /\bspacious\b|\bgenerous\b/i.test(content)
  ) {
    return "spacious";
  }
  return "comfortable";
}

function safeHex(value: string | undefined, fallback: string): string {
  if (typeof value === "string") {
    const normalized = normalizeHex(value);
    if (normalized) return normalized;
  }
  return fallback;
}

function buildCanonicalColorRoles(
  tokens: ReturnType<typeof resolveUniversalTokens>,
  colorSection: string,
): DesignColorRole[] {
  const canonical: DesignColorRole[] = [
    {
      role: "primary",
      name: "Primary",
      nameZh: "主强调色",
      hex: safeHex(tokens.colorPrimary, "#2563EB"),
      usage: "Primary actions, links, and active indicators.",
      usageZh: "主操作按钮、链接与激活指示。",
    },
    {
      role: "primaryHover",
      name: "Primary Hover",
      nameZh: "主色悬停态",
      hex: safeHex(tokens.colorPrimaryHover, "#1D4ED8"),
      usage: "Hover and pressed states for primary interactive controls.",
      usageZh: "主交互控件的悬停与按压态。",
    },
    {
      role: "background",
      name: "Background",
      nameZh: "页面主背景",
      hex: safeHex(tokens.colorBg, "#FFFFFF"),
      usage: "Default page canvas background.",
      usageZh: "页面底层画布背景。",
    },
    {
      role: "surface",
      name: "Surface",
      nameZh: "卡片表面",
      hex: safeHex(tokens.colorSurface, "#F8FAFC"),
      usage: "Cards, panels, sidebars, and elevated containers.",
      usageZh: "卡片、面板、侧栏与容器表面。",
    },
    {
      role: "text",
      name: "Primary Text",
      nameZh: "主文字色",
      hex: safeHex(tokens.colorText, "#0F172A"),
      usage: "Headings and primary body copy.",
      usageZh: "标题与核心正文。",
    },
    {
      role: "textMuted",
      name: "Muted Text",
      nameZh: "辅助文字色",
      hex: safeHex(tokens.colorTextMuted, "#64748B"),
      usage: "Captions, helper copy, and secondary metadata.",
      usageZh: "辅助说明、图注与次级元信息。",
    },
    {
      role: "border",
      name: "Border",
      nameZh: "边框分隔线",
      hex: safeHex(tokens.colorBorder, "#E2E8F0"),
      usage: "Dividers, card outlines, and input borders.",
      usageZh: "分隔线、卡片边框与输入框描边。",
    },
    {
      role: "danger",
      name: "Danger",
      nameZh: "警示危险色",
      hex: safeHex(tokens.colorDanger, "#EF4444"),
      usage: "Destructive actions and validation errors.",
      usageZh: "危险操作与错误状态提示。",
    },
  ];

  // Enrich names/usage from Markdown color table rows when available
  const tableRowRegex =
    /^\|\s*`?([\w-]+)`?\s*\|\s*([^|]+)\|\s*`?(#[0-9a-fA-F]{3,6})`?\s*\|\s*([^|]+)\|$/gm;
  let rowMatch: RegExpExecArray | null;
  while ((rowMatch = tableRowRegex.exec(colorSection)) !== null) {
    const roleKey = rowMatch[1].trim();
    const displayName = rowMatch[2].trim();
    const hex = normalizeHex(rowMatch[3].trim());
    const usage = rowMatch[4].trim();
    if (!hex || /^role$/i.test(roleKey)) continue;

    const existing = canonical.find(
      (c) => c.role.toLowerCase() === roleKey.toLowerCase(),
    );
    if (existing) {
      existing.hex = hex;
      if (displayName) existing.name = displayName;
      if (usage) existing.usage = usage;
    } else {
      canonical.push({
        role: roleKey,
        name: displayName || roleKey,
        hex,
        usage: usage || "Custom semantic color role.",
      });
    }
  }

  return canonical;
}

/**
 * Parse arbitrary external DESIGN.md Markdown into a structured DesignSystemSpec.
 * If Japanese text is detected (e.g. from awesome-design-md-jp), headings, color roles,
 * typography terms, and common rules are automatically translated/normalized into English.
 */
export function parseMarkdownToDesignSpec(
  markdown: string,
  options?: {
    title?: string;
    id?: string;
    sourceUrl?: string;
    tags?: string[];
  },
): ParsedDesignMdResult {
  const warnings: string[] = [];
  const translatedFromJapanese = isJapaneseMarkdown(markdown);
  const workingMd = translatedFromJapanese
    ? translateJapaneseDesignTermsToEnglish(markdown)
    : markdown;

  // Title extraction: explicit option > YAML name > first H1 > fallback
  const yamlName = workingMd
    .match(/^---\r?\n[\s\S]*?^\s*name\s*:\s*["']?([^"'\r\n]+)["']?/m)?.[1]
    ?.trim();
  const h1Title = workingMd
    .match(/^#\s+(.+)$/m)?.[1]
    ?.replace(/\s*[—–-]\s*DESIGN\.md$/i, "")
    .replace(/^Design System Inspiration of\s+/i, "")
    .trim();
  const name =
    options?.title?.trim() || yamlName || h1Title || "Imported Design System";

  const baseSpec = parseDesignMdToSpec(workingMd, name);
  const resolvedTokens = resolveUniversalTokens(baseSpec);
  const parsedTypo = parseDesignMdToTypographySpec(workingMd);
  const colorMode = baseSpec.colorScheme ?? "light";

  // Visual theme / positioning
  const themeSection = extractSection(
    workingMd,
    /^##\s+(?:\d+\.\s*)?(?:Visual Theme|Overview|视觉主题|概述)/i,
  );
  const positioningLines = themeSection
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !/^[-*]\s+\*\*/.test(line) && !/^#/.test(line));
  const positioning =
    positioningLines[0] ||
    (translatedFromJapanese
      ? `Imported and English-normalized design system specification for ${name}.`
      : `Structured design system specification for ${name}.`);

  const colorSection = extractSection(
    workingMd,
    /^##\s+(?:\d+\.\s*)?(?:Color|色彩)/i,
  );
  const colors = buildCanonicalColorRoles(resolvedTokens, colorSection);

  const headingFontStack =
    parsedTypo.headingFontStack ||
    resolvedTokens.fontHeading ||
    resolvedTokens.fontSans;
  const bodyFontStack = parsedTypo.bodyFontStack || resolvedTokens.fontSans;
  const monoFontStack = parsedTypo.monoFontStack || resolvedTokens.fontMono;
  const baseSizePx = parsedTypo.baseSizePx ?? 14;
  const lineHeight = parsedTypo.lineHeight ?? 1.6;
  const letterSpacing = parsedTypo.letterSpacing ?? "0.00em";
  const cjkCategory =
    parsedTypo.cjkCategory ?? inferCjkCategory(headingFontStack, bodyFontStack);
  const cjkRules =
    parsedTypo.cjkRules && parsedTypo.cjkRules.length > 0
      ? parsedTypo.cjkRules
      : [
          "Use zero-dependency system and CJK font stacks with readable contrast.",
          "Apply tabular-nums on numeric tables, badges, and KPI metrics.",
        ];

  // Layout parameters
  const spacingMatch = workingMd.match(
    /(?:Spacing Base Unit|Base grid|Base unit|基础间距单位)\*?\*?\s*[:：]\s*`?(\d+)\s*px`?/i,
  );
  const maxWidthMatch = workingMd.match(
    /(?:Max Container Width|Max content width|Content max-width|容器最大宽度)\*?\*?\s*[:：]\s*`?(\d+)\s*px`?/i,
  );
  const spacingUnitPx = spacingMatch
    ? Math.max(2, Math.min(16, Number(spacingMatch[1])))
    : Number.parseInt(resolvedTokens.spacingUnit, 10) || 4;
  const maxWidthPx = maxWidthMatch
    ? Math.max(640, Math.min(2000, Number(maxWidthMatch[1])))
    : 1280;

  // Component guidelines
  const componentSection = extractSection(
    workingMd,
    /^##\s+(?:\d+\.\s*)?(?:Component|核心组件|组件)/i,
  );
  const extractComponentRule = (pattern: RegExp, fallback: string) => {
    const match = componentSection.match(pattern);
    return match?.[1]?.trim() || fallback;
  };
  const components = {
    buttons: extractComponentRule(
      /(?:Buttons|按钮[^:：]*)\*?\*?\s*[:：]\s*([^\r\n]+)/i,
      `Primary fill ${resolvedTokens.colorPrimary} with ${resolvedTokens.radiusMd} border-radius and clear keyboard focus ring.`,
    ),
    cards: extractComponentRule(
      /(?:Cards(?:\s*&\s*Containers)?|卡片[^:：]*)\*?\*?\s*[:：]\s*([^\r\n]+)/i,
      `Surface ${resolvedTokens.colorSurface} with 1px ${resolvedTokens.colorBorder} border and ${resolvedTokens.radiusLg} radius.`,
    ),
    inputs: extractComponentRule(
      /(?:Inputs(?:\s*&\s*Forms)?|表单[^:：]*|输入[^:：]*)\*?\*?\s*[:：]\s*([^\r\n]+)/i,
      `1px ${resolvedTokens.colorBorder} border, ${resolvedTokens.radiusMd} radius, and high-contrast focus indicator.`,
    ),
    navigation: extractComponentRule(
      /(?:Navigation|导航[^:：]*)\*?\*?\s*[:：]\s*([^\r\n]+)/i,
      "Compact single-row navigation bar with clear active state indicator and keyboard support.",
    ),
  };

  // Do's and Don'ts
  const guidelinesSection = extractSection(
    workingMd,
    /^##\s+(?:\d+\.\s*)?(?:Do's|推荐与禁止)/i,
  );
  const doSub = extractSubSection(guidelinesSection, /^###\s*Do(?:\b|（)/i);
  const dontSub = extractSubSection(
    guidelinesSection,
    /^###\s*Don't(?:\b|（)/i,
  );
  const dos = extractBulletList(doSub);
  const donts = extractBulletList(dontSub);

  if (translatedFromJapanese) {
    warnings.push(
      "Japanese template detected: headings and standard design tokens were translated/normalized to English.",
    );
  }

  const nextId =
    options?.id ??
    (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `imported-${Date.now()}`);

  const spec: DesignSystemSpec = {
    id: nextId,
    name,
    positioning,
    category: inferCategory(workingMd, colorMode),
    colorMode,
    isPreset: false,
    sourceUrl: options?.sourceUrl,
    tags: options?.tags?.length
      ? [...options.tags]
      : [colorMode, translatedFromJapanese ? "imported-jp-to-en" : "imported"],
    colors,
    typography: {
      cjkCategory,
      headingFontStack,
      bodyFontStack,
      monoFontStack,
      baseSizePx,
      lineHeight,
      letterSpacing,
      cjkRules,
    },
    layout: {
      spacingUnitPx,
      maxWidthPx,
      density: inferDensity(workingMd),
      radiusSm: resolvedTokens.radiusSm,
      radiusMd: resolvedTokens.radiusMd,
      radiusLg: resolvedTokens.radiusLg,
      shadowSm: resolvedTokens.shadowSm,
      shadowMd: resolvedTokens.shadowMd,
    },
    components,
    dos:
      dos.length > 0
        ? dos
        : [
            "Maintain WCAG AA (>= 4.5:1) contrast ratios across all text and interactive controls.",
            "Keep spacing and radii aligned with the defined design tokens.",
          ],
    donts:
      donts.length > 0
        ? donts
        : [
            "Do not hardcode arbitrary hex colors outside the semantic palette.",
            "Do not remove visible keyboard focus indicators.",
          ],
    legacyRawContent: markdown,
    updatedAt: new Date().toISOString(),
  };

  return {
    spec,
    translatedFromJapanese,
    warnings,
  };
}

/**
 * Losslessly adapt a legacy free-text `DesignMdRecord` (from Prompt & Skill migration or v1 storage)
 * into a structured `DesignSystemSpec` while keeping `legacyRawContent` intact for fallback viewing.
 */
export function legacyRecordToDesignSystemSpec(
  record: DesignMdRecord,
): DesignSystemSpec {
  const parsed = parseMarkdownToDesignSpec(record.content, {
    id: record.id,
    title: record.title,
    sourceUrl: record.sourceUrl,
    tags: record.tags,
  });

  return {
    ...parsed.spec,
    name: record.title || parsed.spec.name,
    nameZh: record.titleZh,
    positioning: record.description?.trim() || parsed.spec.positioning,
    positioningZh: record.descriptionZh?.trim() || undefined,
    isPreset: false,
    legacyRawContent: record.content,
    updatedAt: record.updatedAt || record.createdAt,
  };
}

const VALID_CATEGORIES = new Set<DesignMdStyleCategory>([
  "editorial",
  "saas",
  "enterprise",
  "academic",
  "reading",
  "developer",
  "custom",
]);

const VALID_DENSITIES = new Set<DesignMdDensity>([
  "compact",
  "comfortable",
  "spacious",
]);

/**
 * Runtime validator & normalizer for untrusted/imported DesignSystemSpec JSON objects.
 * Prevents malformed or partial JSON from crashing the workbench UI.
 */
export function validateDesignSystemSpec(raw: unknown): DesignSystemSpec {
  if (!raw || typeof raw !== "object") {
    throw new Error("Invalid DesignSystemSpec object");
  }
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === "string" ? obj.name.trim() : "";
  if (!name) {
    throw new Error("DesignSystemSpec missing required name");
  }

  const fallback = DESIGN_MD_PRESETS[0];
  const colorMode: "light" | "dark" =
    obj.colorMode === "dark" ? "dark" : "light";
  const category: DesignMdStyleCategory =
    typeof obj.category === "string" &&
    VALID_CATEGORIES.has(obj.category as DesignMdStyleCategory)
      ? (obj.category as DesignMdStyleCategory)
      : "custom";

  const rawColors = Array.isArray(obj.colors) ? obj.colors : [];
  const colors: DesignColorRole[] = rawColors
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item, idx) => {
      const hex = safeHex(
        typeof item.hex === "string" ? item.hex : undefined,
        fallback.colors[idx % fallback.colors.length].hex,
      );
      return {
        role:
          typeof item.role === "string" && item.role.trim()
            ? item.role.trim()
            : `color${idx + 1}`,
        name:
          typeof item.name === "string" && item.name.trim()
            ? item.name.trim()
            : `Color ${idx + 1}`,
        nameZh: typeof item.nameZh === "string" ? item.nameZh : undefined,
        hex,
        usage:
          typeof item.usage === "string" ? item.usage : "Semantic color role.",
        usageZh: typeof item.usageZh === "string" ? item.usageZh : undefined,
      };
    });

  const rawTypo =
    obj.typography && typeof obj.typography === "object"
      ? (obj.typography as Record<string, unknown>)
      : {};
  const typography = {
    cjkCategory:
      rawTypo.cjkCategory === "serif" ||
      rawTypo.cjkCategory === "mono" ||
      rawTypo.cjkCategory === "sans"
        ? rawTypo.cjkCategory
        : fallback.typography.cjkCategory,
    headingFontStack:
      typeof rawTypo.headingFontStack === "string" &&
      rawTypo.headingFontStack.trim()
        ? rawTypo.headingFontStack.trim()
        : fallback.typography.headingFontStack,
    bodyFontStack:
      typeof rawTypo.bodyFontStack === "string" && rawTypo.bodyFontStack.trim()
        ? rawTypo.bodyFontStack.trim()
        : fallback.typography.bodyFontStack,
    monoFontStack:
      typeof rawTypo.monoFontStack === "string" && rawTypo.monoFontStack.trim()
        ? rawTypo.monoFontStack.trim()
        : fallback.typography.monoFontStack,
    baseSizePx:
      typeof rawTypo.baseSizePx === "number" &&
      Number.isFinite(rawTypo.baseSizePx)
        ? Math.max(12, Math.min(22, Math.round(rawTypo.baseSizePx)))
        : fallback.typography.baseSizePx,
    lineHeight:
      typeof rawTypo.lineHeight === "number" &&
      Number.isFinite(rawTypo.lineHeight)
        ? Math.max(1.2, Math.min(2.2, rawTypo.lineHeight))
        : fallback.typography.lineHeight,
    letterSpacing:
      typeof rawTypo.letterSpacing === "string"
        ? rawTypo.letterSpacing
        : fallback.typography.letterSpacing,
    cjkRules: Array.isArray(rawTypo.cjkRules)
      ? rawTypo.cjkRules.filter((r): r is string => typeof r === "string" && r.trim().length > 0)
      : [...fallback.typography.cjkRules],
  };

  const rawLayout =
    obj.layout && typeof obj.layout === "object"
      ? (obj.layout as Record<string, unknown>)
      : {};
  const layout = {
    spacingUnitPx:
      typeof rawLayout.spacingUnitPx === "number" &&
      Number.isFinite(rawLayout.spacingUnitPx)
        ? Math.max(2, Math.min(16, Math.round(rawLayout.spacingUnitPx)))
        : fallback.layout.spacingUnitPx,
    maxWidthPx:
      typeof rawLayout.maxWidthPx === "number" &&
      Number.isFinite(rawLayout.maxWidthPx)
        ? Math.max(640, Math.min(2000, Math.round(rawLayout.maxWidthPx)))
        : fallback.layout.maxWidthPx,
    density:
      typeof rawLayout.density === "string" &&
      VALID_DENSITIES.has(rawLayout.density as DesignMdDensity)
        ? (rawLayout.density as DesignMdDensity)
        : fallback.layout.density,
    radiusSm:
      typeof rawLayout.radiusSm === "string" && rawLayout.radiusSm.trim()
        ? rawLayout.radiusSm.trim()
        : fallback.layout.radiusSm,
    radiusMd:
      typeof rawLayout.radiusMd === "string" && rawLayout.radiusMd.trim()
        ? rawLayout.radiusMd.trim()
        : fallback.layout.radiusMd,
    radiusLg:
      typeof rawLayout.radiusLg === "string" && rawLayout.radiusLg.trim()
        ? rawLayout.radiusLg.trim()
        : fallback.layout.radiusLg,
    shadowSm:
      typeof rawLayout.shadowSm === "string"
        ? rawLayout.shadowSm
        : fallback.layout.shadowSm,
    shadowMd:
      typeof rawLayout.shadowMd === "string"
        ? rawLayout.shadowMd
        : fallback.layout.shadowMd,
  };

  const rawComp =
    obj.components && typeof obj.components === "object"
      ? (obj.components as Record<string, unknown>)
      : {};
  const components = {
    buttons:
      typeof rawComp.buttons === "string" && rawComp.buttons.trim()
        ? rawComp.buttons.trim()
        : fallback.components.buttons,
    cards:
      typeof rawComp.cards === "string" && rawComp.cards.trim()
        ? rawComp.cards.trim()
        : fallback.components.cards,
    inputs:
      typeof rawComp.inputs === "string" && rawComp.inputs.trim()
        ? rawComp.inputs.trim()
        : fallback.components.inputs,
    navigation:
      typeof rawComp.navigation === "string" && rawComp.navigation.trim()
        ? rawComp.navigation.trim()
        : fallback.components.navigation,
  };

  const nextId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `imported-${Date.now()}`;

  return {
    id: nextId,
    name,
    nameZh: typeof obj.nameZh === "string" ? obj.nameZh : undefined,
    positioning:
      typeof obj.positioning === "string" && obj.positioning.trim()
        ? obj.positioning.trim()
        : `Imported design system specification for ${name}.`,
    positioningZh:
      typeof obj.positioningZh === "string" ? obj.positioningZh : undefined,
    category,
    colorMode,
    isPreset: false,
    sourceUrl: typeof obj.sourceUrl === "string" ? obj.sourceUrl : undefined,
    tags: Array.isArray(obj.tags)
      ? obj.tags.filter((t): t is string => typeof t === "string" && t.trim().length > 0)
      : [colorMode, "imported"],
    colors: colors.length > 0 ? colors : structuredClone(fallback.colors),
    typography,
    layout,
    components,
    dos: Array.isArray(obj.dos)
      ? obj.dos.filter((d): d is string => typeof d === "string" && d.trim().length > 0)
      : [...fallback.dos],
    donts: Array.isArray(obj.donts)
      ? obj.donts.filter((d): d is string => typeof d === "string" && d.trim().length > 0)
      : [...fallback.donts],
    legacyRawContent:
      typeof obj.legacyRawContent === "string" ? obj.legacyRawContent : undefined,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Parse any supported Design.md JSON file:
 * - Single v2 spec (`schema: "web-box:design-spec:v2"`)
 * - Batch v2 backup bundle (`schema: "web-box:design-spec-bundle:v2"`)
 * - Legacy v1 Design.md library or v2 Prompt & Skill backup
 */
export function parseDesignSpecJsonImport(rawText: string): DesignSystemSpec[] {
  const parsed = JSON.parse(rawText) as unknown;
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Invalid JSON payload");
  }
  const obj = parsed as Record<string, unknown>;

  if (obj.schema === "web-box:design-spec:v2" && obj.spec) {
    return [validateDesignSystemSpec(obj.spec)];
  }

  if (obj.schema === "web-box:design-spec-bundle:v2" && Array.isArray(obj.specs)) {
    const validated = obj.specs.map((item) => validateDesignSystemSpec(item));
    if (validated.length === 0) {
      throw new Error("Empty spec bundle");
    }
    return validated;
  }

  const legacyLib = parseDesignMdLibrary(parsed);
  if (legacyLib.records.length === 0) {
    throw new Error("No design records found in backup");
  }
  return legacyLib.records.map((rec) => legacyRecordToDesignSystemSpec(rec));
}
