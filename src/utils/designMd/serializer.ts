/**
 * @file Deterministic bilingual (English / Simplified Chinese) DESIGN.md serializer
 * and JSON exporter for DesignSystemSpec.
 * Follows the Google Stitch DESIGN.md section structure and stays 100% round-trip
 * compatible with `parseDesignMdToSpec` and `parseDesignMdToTypographySpec`.
 *
 * 确定性双语（英文 / 简体中文）DESIGN.md 序列化器与 JSON 导出器：
 * 遵循 Google Stitch 章节结构，与 `parseDesignMdToSpec` 及 `Typography Lab` 完全双向兼容。
 */
import type {
  DesignMdExportLocale,
  DesignSystemSpec,
} from "../../types/designMd.ts";
import { evaluateSpecContrast } from "./contrast.ts";
import {
  designSystemSpecToCssVariables,
  designSystemSpecToUniversalTokens,
} from "./tokens.ts";

function formatYamlString(value: string): string {
  const escaped = value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return `"${escaped}"`;
}

function getDensityLabel(
  density: DesignSystemSpec["layout"]["density"],
  locale: DesignMdExportLocale,
): string {
  if (locale === "zh") {
    switch (density) {
      case "compact":
        return "紧凑（Compact）";
      case "spacious":
        return "舒展（Spacious）";
      default:
        return "均衡（Comfortable）";
    }
  }
  switch (density) {
    case "compact":
      return "Compact";
    case "spacious":
      return "Spacious";
    default:
      return "Comfortable";
  }
}

/**
 * Deterministically serialize a DesignSystemSpec into a standardized DESIGN.md document
 * in either English ("en") or Simplified Chinese ("zh").
 */
export function serializeDesignSpecToMarkdown(
  spec: DesignSystemSpec,
  locale: DesignMdExportLocale = "en",
): string {
  const isZh = locale === "zh";
  const tokens = designSystemSpecToUniversalTokens(spec);
  const cssVars = designSystemSpecToCssVariables(spec);
  const displayName = isZh ? spec.nameZh || spec.name : spec.name;
  const displayPositioning = isZh
    ? spec.positioningZh || spec.positioning
    : spec.positioning;

  const frontmatter = [
    "---",
    `name: ${formatYamlString(spec.name)}`,
    `category: ${spec.category}`,
    `colorMode: ${spec.colorMode}`,
    `density: ${spec.layout.density}`,
    "colors:",
    `  background: ${formatYamlString(tokens.colorBg)}`,
    `  surface: ${formatYamlString(tokens.colorSurface)}`,
    `  ink: ${formatYamlString(tokens.colorText)}`,
    `  ink-muted: ${formatYamlString(tokens.colorTextMuted)}`,
    `  accent: ${formatYamlString(tokens.colorPrimary)}`,
    `  accent-alt: ${formatYamlString(tokens.colorPrimaryHover)}`,
    `  border: ${formatYamlString(tokens.colorBorder)}`,
    `  danger: ${formatYamlString(tokens.colorDanger)}`,
    "rounded:",
    `  sm: ${formatYamlString(spec.layout.radiusSm)}`,
    `  md: ${formatYamlString(spec.layout.radiusMd)}`,
    `  lg: ${formatYamlString(spec.layout.radiusLg)}`,
    "shadows:",
    `  sm: ${formatYamlString(spec.layout.shadowSm)}`,
    `  md: ${formatYamlString(spec.layout.shadowMd)}`,
    "---",
  ].join("\n");

  const colorRows = spec.colors
    .map((c) => {
      const label = isZh ? c.nameZh || c.name : c.name;
      const usage = isZh ? c.usageZh || c.usage : c.usage;
      return `| \`${c.role}\` | ${label} | \`${c.hex}\` | ${usage} |`;
    })
    .join("\n");

  const cjkRulesLines = (
    spec.typography.cjkRules.length > 0
      ? spec.typography.cjkRules
      : [
          isZh
            ? "严禁依赖外部字体 CDN，使用跨平台系统与 CJK 字体栈。"
            : "Use zero-dependency cross-platform system and CJK font stacks.",
        ]
  )
    .map((rule) => `- ${rule}`)
    .join("\n");

  const dosLines = (
    spec.dos.length > 0 ? spec.dos : ["Maintain visual consistency."]
  )
    .map((item) => `- ${item}`)
    .join("\n");

  const dontsLines = (
    spec.donts.length > 0
      ? spec.donts
      : ["Avoid arbitrary un-tokenized styles."]
  )
    .map((item) => `- ${item}`)
    .join("\n");

  if (isZh) {
    return `${frontmatter}

# ${displayName} — DESIGN.md

## 1. 视觉主题与氛围

${displayPositioning}

- **主题模式**：\`${spec.colorMode === "dark" ? "dark（深色）" : "light（浅色）"}\`
- **风格分类**：\`${spec.category}\`
- **信息密度**：${getDensityLabel(spec.layout.density, "zh")}${
      spec.sourceUrl ? `\n- **参考来源**：${spec.sourceUrl}` : ""
    }

## 2. 色彩系统与语义角色

| 语义角色 | 名称 | 色值 | 使用场景 |
| --- | --- | --- | --- |
${colorRows}

\`\`\`css
${cssVars}
\`\`\`

## 3. Typography（字体与 CJK 排版规范）

### 字体栈
- **标题字体（Heading Font）**：\`${spec.typography.headingFontStack}\`
- **主字体（Primary Font）**：\`${spec.typography.bodyFontStack}\`
- **等宽字体（Monospace Font）**：\`${spec.typography.monoFontStack}\`
- **CJK 字体倾向**：\`${spec.typography.cjkCategory}\`
- **基准字号（Base Size）**：\`${spec.typography.baseSizePx}px\` · **基础行高**：\`${spec.typography.lineHeight}\` · **基础字距**：\`${spec.typography.letterSpacing}\`

### CJK 排版与混排细则
${cjkRulesLines}

## 4. 布局、间距与层级

- **基础间距单位**：\`${spec.layout.spacingUnitPx}px\`
- **容器最大宽度**：\`${spec.layout.maxWidthPx}px\`
- **信息密度**：${getDensityLabel(spec.layout.density, "zh")}
- **圆角梯度**：小 \`${spec.layout.radiusSm}\` / 中 \`${spec.layout.radiusMd}\` / 大 \`${spec.layout.radiusLg}\`
- **阴影层级**：轻阴影 \`${spec.layout.shadowSm}\` / 浮层阴影 \`${spec.layout.shadowMd}\`

## 5. 核心组件规范

- **按钮（Buttons）**：${spec.components.buttons}
- **卡片与容器（Cards）**：${spec.components.cards}
- **表单与输入（Inputs）**：${spec.components.inputs}
- **导航与工具栏（Navigation）**：${spec.components.navigation}

## 6. 推荐与禁止项（Do's & Don'ts）

### Do（推荐做法）
${dosLines}

### Don't（严禁事项）
${dontsLines}
`;
  }

  return `${frontmatter}

# ${displayName} — DESIGN.md

## 1. Visual Theme & Atmosphere

${displayPositioning}

- **Color Mode**: \`${spec.colorMode}\`
- **Style Category**: \`${spec.category}\`
- **Density**: ${getDensityLabel(spec.layout.density, "en")}${
    spec.sourceUrl ? `\n- **Reference Source**: ${spec.sourceUrl}` : ""
  }

## 2. Color Palette & Roles

| Role | Name | Hex | Usage |
| --- | --- | --- | --- |
${colorRows}

\`\`\`css
${cssVars}
\`\`\`

## 3. Typography & CJK Rules

### Font Families
- **Heading Font**: \`${spec.typography.headingFontStack}\`
- **Primary Font**: \`${spec.typography.bodyFontStack}\`
- **Monospace Font**: \`${spec.typography.monoFontStack}\`
- **CJK Category**: \`${spec.typography.cjkCategory}\`
- **Base Size**: \`${spec.typography.baseSizePx}px\` · **Line Height**: \`${spec.typography.lineHeight}\` · **Letter Spacing**: \`${spec.typography.letterSpacing}\`

### CJK & Mixed-Script Rules
${cjkRulesLines}

## 4. Layout, Spacing & Elevation

- **Spacing Base Unit**: \`${spec.layout.spacingUnitPx}px\`
- **Max Container Width**: \`${spec.layout.maxWidthPx}px\`
- **Density**: ${getDensityLabel(spec.layout.density, "en")}
- **Border Radius**: sm \`${spec.layout.radiusSm}\` / md \`${spec.layout.radiusMd}\` / lg \`${spec.layout.radiusLg}\`
- **Elevation Shadows**: sm \`${spec.layout.shadowSm}\` / md \`${spec.layout.shadowMd}\`

## 5. Component Stylings

- **Buttons**: ${spec.components.buttons}
- **Cards & Containers**: ${spec.components.cards}
- **Inputs & Forms**: ${spec.components.inputs}
- **Navigation**: ${spec.components.navigation}

## 6. Do's and Don'ts

### Do
${dosLines}

### Don't
${dontsLines}
`;
}

/**
 * Serialize a DesignSystemSpec into a clean, versioned JSON snapshot for file export.
 */
export function serializeDesignSpecToJson(spec: DesignSystemSpec): string {
  const payload = {
    schema: "web-box:design-spec:v2",
    exportedAt: new Date().toISOString(),
    spec: {
      ...structuredClone(spec),
      isPreset: false,
    },
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Build a structured Copy-for-AI integration prompt bundling the active DESIGN.md spec,
 * `:root` CSS custom properties, WCAG 2.1 contrast summary, and non-destructive guardrails.
 */
export function serializeCopyForAi(
  spec: DesignSystemSpec,
  locale: DesignMdExportLocale = "en",
): string {
  const md = serializeDesignSpecToMarkdown(spec, locale);
  const cssVars = designSystemSpecToCssVariables(spec);
  const contrastLines = evaluateSpecContrast(spec)
    .map(
      (c) =>
        `- ${locale === "zh" ? c.labelZh : c.label}: ${c.ratio.toFixed(2)}:1 (${c.level})`,
    )
    .join("\n");

  if (locale === "zh") {
    return `# AI 设计系统集成指令：${spec.nameZh || spec.name}

> 由 Web Box · Design.md Generator 生成。请严格遵循以下设计令牌、CJK 排版规范与红线约束，切勿覆盖宿主项目无关样式，严禁引入外部 Google Fonts / CDN 字体请求。

## 1. 通用 CSS 变量令牌（:root）
\`\`\`css
${cssVars}
\`\`\`

## 2. WCAG 2.1 对比度基线
${contrastLines}

## 3. 完整 DESIGN.md 规范
${md}
`;
  }

  return `# AI Design System Integration Spec: ${spec.name}

> Generated by Web Box · Design.md Generator. Strictly apply the semantic tokens, CJK typography rules, and Do/Don't guardrails below without overwriting unrelated project styles or adding external font CDN requests.

## 1. Universal CSS Custom Properties (:root)
\`\`\`css
${cssVars}
\`\`\`

## 2. WCAG 2.1 Contrast Baseline
${contrastLines}

## 3. Full DESIGN.md Specification
${md}
`;
}

function toTokenSlug(raw: string): string {
  return raw
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Export Tailwind CSS v4 `@theme` configuration block aligned with DesignSystemSpec tokens.
 */
export function serializeDesignSpecToTailwindV4(
  spec: DesignSystemSpec,
): string {
  const tokens = designSystemSpecToUniversalTokens(spec);
  const colorLines = spec.colors
    .map((c) => `  --color-${toTokenSlug(c.role)}: ${c.hex};`)
    .join("\n");

  return `/* Tailwind CSS v4 @theme — ${spec.name} */
@import "tailwindcss";

@theme {
  /* Semantic Colors */
${colorLines}

  /* Typography */
  --font-sans: ${tokens.fontSans};
  --font-heading: ${tokens.fontHeading ?? tokens.fontSans};
  --font-mono: ${tokens.fontMono};
  --text-base: ${tokens.fontSizeBase};
  --leading-base: ${tokens.lineHeightBase};
  --tracking-base: ${spec.typography.letterSpacing || "0em"};

  /* Shape, Spacing & Elevation */
  --spacing-unit: ${tokens.spacingUnit};
  --container-content: ${spec.layout.maxWidthPx}px;
  --radius-sm: ${tokens.radiusSm};
  --radius-md: ${tokens.radiusMd};
  --radius-lg: ${tokens.radiusLg};
  --shadow-sm: ${tokens.shadowSm};
  --shadow-md: ${tokens.shadowMd};
}
`;
}

/**
 * Export W3C Design Tokens Community Group (DTCG) `.tokens.json` format.
 */
export function serializeDesignSpecToDtcgJson(spec: DesignSystemSpec): string {
  const tokens = designSystemSpecToUniversalTokens(spec);
  const colorGroup: Record<string, { $value: string; $type: "color"; $description: string }> = {};
  for (const c of spec.colors) {
    colorGroup[toTokenSlug(c.role)] = {
      $value: c.hex,
      $type: "color",
      $description: c.usage,
    };
  }

  const dtcg = {
    $schema: "https://tr.designtokens.org/format/",
    $description: `${spec.name} — ${spec.positioning}`,
    color: colorGroup,
    fontFamily: {
      heading: {
        $value: tokens.fontHeading ?? tokens.fontSans,
        $type: "fontFamily",
      },
      sans: {
        $value: tokens.fontSans,
        $type: "fontFamily",
      },
      mono: {
        $value: tokens.fontMono,
        $type: "fontFamily",
      },
    },
    dimension: {
      fontSizeBase: { $value: tokens.fontSizeBase, $type: "dimension" },
      spacingUnit: { $value: tokens.spacingUnit, $type: "dimension" },
      containerMaxWidth: {
        $value: `${spec.layout.maxWidthPx}px`,
        $type: "dimension",
      },
      radiusSm: { $value: tokens.radiusSm, $type: "dimension" },
      radiusMd: { $value: tokens.radiusMd, $type: "dimension" },
      radiusLg: { $value: tokens.radiusLg, $type: "dimension" },
    },
    number: {
      lineHeightBase: {
        $value: spec.typography.lineHeight,
        $type: "number",
      },
    },
    shadow: {
      sm: { $value: tokens.shadowSm, $type: "shadow" },
      md: { $value: tokens.shadowMd, $type: "shadow" },
    },
  };

  return JSON.stringify(dtcg, null, 2);
}
