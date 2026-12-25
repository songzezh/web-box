/**
 * @file Curated, read-only structured DesignSystemSpec preset library for Design.md Generator.
 * Inspired by Google Stitch DESIGN.md structure and awesome-design-md-jp CJK typography rules.
 * Strictly zero external font CDN dependencies and completely decoupled from React UI.
 *
 * Design.md 生成工具内置只读结构化预设库（6 套风格）：参考 Google Stitch 结构与
 * awesome-design-md-jp CJK 排版细则，零外链系统字体栈，与 UI 完全解耦。
 */
import type { DesignSystemSpec } from "../types/designMd.ts";

export const DESIGN_MD_PRESETS: readonly DesignSystemSpec[] = [
  {
    id: "wafuu-editorial-serif",
    name: "Wafuu Editorial Serif",
    nameZh: "和风明朝编辑风",
    positioning:
      "Calm, print-inspired Japanese editorial aesthetic combining warm washi paper surfaces, deep sumi ink typography, restrained vermilion accents, and generous CJK vertical rhythm.",
    positioningZh:
      "克制的纸媒与和风编辑质感：暖和纸画布、墨黑明朝体标题、低饱和朱红点缀与舒展的中日文行间韵律。",
    category: "editorial",
    colorMode: "light",
    isPreset: true,
    tags: ["editorial", "serif", "cjk", "wafuu", "light"],
    colors: [
      {
        role: "primary",
        name: "Vermilion Seal",
        nameZh: "朱印红",
        hex: "#B91C1C",
        usage: "Primary CTA, editorial highlights, and active section markers.",
        usageZh: "主操作按钮、编辑重点强调与当前章节指示。",
      },
      {
        role: "primaryHover",
        name: "Deep Vermilion",
        nameZh: "深朱红",
        hex: "#991B1B",
        usage: "Hover and pressed state for primary interactive elements.",
        usageZh: "主按钮与强调链接的悬停与按压态。",
      },
      {
        role: "background",
        name: "Washi Paper",
        nameZh: "和纸白",
        hex: "#FAF8F4",
        usage: "Primary page canvas evoking natural uncoated paper.",
        usageZh: "页面主画布，呈现柔和无涂布纸张质感。",
      },
      {
        role: "surface",
        name: "Warm Linen",
        nameZh: "亚麻浅灰",
        hex: "#F2EFE9",
        usage: "Secondary cards, pull-quotes, and sidebars.",
        usageZh: "次级卡片、引言块与侧边信息容器。",
      },
      {
        role: "text",
        name: "Sumi Ink",
        nameZh: "墨黑",
        hex: "#1C1917",
        usage: "Primary headlines and body copy with high readability.",
        usageZh: "主标题与正文主色，确保纸面级高对比度。",
      },
      {
        role: "textMuted",
        name: "Stone Gray",
        nameZh: "石青灰",
        hex: "#57534E",
        usage: "Captions, metadata, dates, and secondary notes.",
        usageZh: "图注、元信息、时间戳与辅助说明文字。",
      },
      {
        role: "border",
        name: "Hairline Sand",
        nameZh: "细砂描边",
        hex: "#D6D3CD",
        usage: "Hairline rules separating editorial sections and tables.",
        usageZh: "章节分隔细线与表格边框。",
      },
      {
        role: "danger",
        name: "Crimson Alert",
        nameZh: "警示绯红",
        hex: "#DC2626",
        usage: "Destructive actions and validation errors.",
        usageZh: "危险操作与表单校验错误提示。",
      },
    ],
    typography: {
      cjkCategory: "serif",
      headingFontStack:
        '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif SC", "Songti SC", Georgia, serif',
      bodyFontStack:
        '"Hiragino Sans", "Yu Gothic", "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif',
      monoFontStack:
        '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
      baseSizePx: 16,
      lineHeight: 1.8,
      letterSpacing: "0.02em",
      cjkRules: [
        "Headings use Mincho/Serif CJK stacks with 0.03em tracking; body copy uses neutral Gothic/Sans for screen legibility.",
        "Maintain generous 1.75–1.85 line-height for CJK long-form reading and keep line length within 35–42 CJK characters (~64ch).",
        "Avoid synthetic italic (`font-style: italic`) on CJK glyphs; express emphasis via weight contrast or subtle underlines.",
        "Apply `font-variant-numeric: tabular-nums` on dates, page indices, and editorial metrics.",
      ],
    },
    layout: {
      spacingUnitPx: 8,
      maxWidthPx: 1120,
      density: "spacious",
      radiusSm: "2px",
      radiusMd: "4px",
      radiusLg: "8px",
      shadowSm: "none",
      shadowMd: "0 4px 16px rgba(28, 25, 23, 0.08)",
    },
    components: {
      buttons:
        "Sharp 4px corners, 1px hairline borders on secondary buttons, solid Vermilion Seal fill reserved strictly for the single primary CTA per view.",
      cards:
        "Flat Warm Linen surface with 1px Hairline Sand border and zero drop shadow; separate hierarchy via whitespace and rule lines.",
      inputs:
        "Clean 1px bottom-border or subtle hairline frame on Washi Paper background, clear 2px focus ring in Vermilion Seal.",
      navigation:
        "Minimalist single-row top bar with subtle bottom divider, serif brand mark, and underlined active link state.",
    },
    dos: [
      "Use generous vertical breathing room (24px–48px) between editorial sections.",
      "Keep Vermilion Seal strictly below 10% of viewport area as a deliberate focal accent.",
      "Preserve WCAG AA (>= 4.5:1) text contrast on both Washi Paper and Warm Linen surfaces.",
    ],
    donts: [
      "Do not apply heavy drop shadows, neon gradients, or glossy glassmorphism.",
      "Do not use pure #000000 black or pure #FFFFFF white that breaks the warm paper tone.",
      "Do not italicize CJK body copy or squeeze line-height below 1.6.",
    ],
  },
  {
    id: "modern-compact-saas",
    name: "Modern Compact SaaS",
    nameZh: "紧凑现代 SaaS 工作台",
    positioning:
      "High-density productivity workbench with crisp neutral surfaces, disciplined indigo accents, micro-radii, and tabular data alignment for complex web applications.",
    positioningZh:
      "面向效率工具与专业工作台的高密度设计语言：清爽中性灰分层、克制靛蓝主色、微圆角与等宽数据对齐。",
    category: "saas",
    colorMode: "light",
    isPreset: true,
    tags: ["saas", "compact", "workbench", "sans", "light"],
    colors: [
      {
        role: "primary",
        name: "Indigo 600",
        nameZh: "靛蓝主色",
        hex: "#4F46E5",
        usage:
          "Primary actions, active tabs, focus rings, and selected controls.",
        usageZh: "主操作按钮、激活标签、焦点环与选中态控件。",
      },
      {
        role: "primaryHover",
        name: "Indigo 700",
        nameZh: "深靛蓝",
        hex: "#4338CA",
        usage: "Hover and active state for primary buttons and links.",
        usageZh: "主按钮与交互链接的悬停/按压态。",
      },
      {
        role: "background",
        name: "Zinc 50",
        nameZh: "纯净浅灰画布",
        hex: "#FAFAFA",
        usage: "Base application canvas and toolbar backdrop.",
        usageZh: "应用底层画布与工具栏背景。",
      },
      {
        role: "surface",
        name: "Pure White",
        nameZh: "纯白浮层",
        hex: "#FFFFFF",
        usage: "Elevated workbench panels, cards, inputs, and modals.",
        usageZh: "工作台面板、卡片、输入框与弹窗表面。",
      },
      {
        role: "text",
        name: "Zinc 900",
        nameZh: "深炭黑",
        hex: "#18181B",
        usage: "Primary UI labels, headings, and table values.",
        usageZh: "主界面标签、标题与表格核心数值。",
      },
      {
        role: "textMuted",
        name: "Zinc 500",
        nameZh: "中性灰",
        hex: "#71717A",
        usage: "Secondary descriptions, column headers, and keyboard hints.",
        usageZh: "辅助说明、表头标签与快捷键提示。",
      },
      {
        role: "border",
        name: "Zinc 200",
        nameZh: "细腻边框",
        hex: "#E4E4E7",
        usage: "1px panel dividers, card outlines, and input borders.",
        usageZh: "1px 面板分隔线、卡片边框与输入框描边。",
      },
      {
        role: "danger",
        name: "Red 600",
        nameZh: "危险红",
        hex: "#DC2626",
        usage:
          "Destructive buttons, error badges, and failed status indicators.",
        usageZh: "删除操作、错误徽章与失败状态指示。",
      },
    ],
    typography: {
      cjkCategory: "sans",
      headingFontStack:
        'Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans", "Microsoft YaHei", sans-serif',
      bodyFontStack:
        'Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans", "Microsoft YaHei", sans-serif',
      monoFontStack:
        '"JetBrains Mono", "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
      baseSizePx: 14,
      lineHeight: 1.5,
      letterSpacing: "0.00em",
      cjkRules: [
        "Use compact 14px base text with 1.5 line-height for high information density without crowding CJK strokes.",
        "Always enforce `font-variant-numeric: tabular-nums` on KPI metrics, tables, badge counts, and timestamps.",
        "Keep mixed CJK/Latin UI labels crisp with system sans stacks; avoid heavy bold (>600) on 12px–13px CJK labels.",
      ],
    },
    layout: {
      spacingUnitPx: 4,
      maxWidthPx: 1440,
      density: "compact",
      radiusSm: "4px",
      radiusMd: "6px",
      radiusLg: "10px",
      shadowSm: "0 1px 2px rgba(15, 23, 42, 0.05)",
      shadowMd: "0 6px 18px rgba(15, 23, 42, 0.08)",
    },
    components: {
      buttons:
        "32px–36px compact height, 6px border-radius, crisp 1px border on secondary actions, 13px–14px medium (500) label.",
      cards:
        "Pure White surface over Zinc 50 canvas with 1px Zinc 200 border, 10px radius, and subtle 1px elevation shadow.",
      inputs:
        "34px height, 6px radius, 1px Zinc 200 border transitioning to Indigo 600 with 2px soft focus ring.",
      navigation:
        "Single-row 44px compact toolbar with segmented mode switches and right-aligned utility icons; zero oversized hero headers.",
    },
    dos: [
      "Prioritize above-the-fold workspace utility over decorative banners.",
      "Snap all padding and gaps to the 4px micro-grid (4, 8, 12, 16, 24px).",
      "Lock modal dimensions with internal scrollbars and `scrollbar-gutter: stable` to prevent layout shift.",
    ],
    donts: [
      "Do not stack oversized marketing headings or multi-line intros above tool workspaces.",
      "Do not mix more than one chromatic accent hue in the core chrome.",
      "Do not allow horizontal scrollbars or shifting tab heights when switching views.",
    ],
  },
  {
    id: "ibm-carbon-industrial",
    name: "IBM Carbon Industrial",
    nameZh: "IBM Carbon 工业直角",
    positioning:
      "Enterprise engineering precision built on 0px rectangular geometry, background-color surface layering without shadows, a single IBM Blue 60 accent, and light-weight display typography.",
    positioningZh:
      "工业级企业精密规范：坚持 0px 锐利直角、通过灰阶背景分层替代阴影、单一 IBM Blue 60 交互强调色与克制字阶。",
    category: "enterprise",
    colorMode: "light",
    isPreset: true,
    tags: ["enterprise", "carbon", "flat", "0px-radius", "light"],
    colors: [
      {
        role: "primary",
        name: "IBM Blue 60",
        nameZh: "IBM 蓝 60",
        hex: "#0F62FE",
        usage:
          "Singular interactive color for primary buttons, links, and focus rings.",
        usageZh: "唯一交互主色，用于主按钮、链接与焦点描边。",
      },
      {
        role: "primaryHover",
        name: "IBM Blue 70",
        nameZh: "IBM 蓝 70",
        hex: "#0043CE",
        usage: "Hover state for primary buttons and links.",
        usageZh: "主按钮与链接悬停态。",
      },
      {
        role: "background",
        name: "White",
        nameZh: "纯白底色",
        hex: "#FFFFFF",
        usage: "Level 0 default page canvas.",
        usageZh: "Level 0 页面主背景。",
      },
      {
        role: "surface",
        name: "Gray 10",
        nameZh: "灰阶 10 表面",
        hex: "#F4F4F4",
        usage: "Level 01 flat cards, tiles, and input backgrounds.",
        usageZh: "Level 01 扁平卡片、瓷贴与输入框背景。",
      },
      {
        role: "text",
        name: "Gray 100",
        nameZh: "灰阶 100 主字色",
        hex: "#161616",
        usage: "Primary headings, body copy, and dark masthead.",
        usageZh: "主标题、正文与深色导航栏底色。",
      },
      {
        role: "textMuted",
        name: "Gray 70",
        nameZh: "灰阶 70 辅助字色",
        hex: "#525252",
        usage: "Secondary helper text, labels, and descriptions.",
        usageZh: "辅助说明、表单标签与次级描述。",
      },
      {
        role: "border",
        name: "Gray 30",
        nameZh: "灰阶 30 分隔线",
        hex: "#C6C6C6",
        usage: "Divider lines and input bottom borders.",
        usageZh: "分隔线与输入框底部描边。",
      },
      {
        role: "danger",
        name: "Red 60",
        nameZh: "警示红 60",
        hex: "#DA1E28",
        usage: "Error states and destructive actions.",
        usageZh: "错误状态与危险操作按钮。",
      },
    ],
    typography: {
      cjkCategory: "sans",
      headingFontStack:
        '"IBM Plex Sans", "PingFang SC", "Hiragino Sans", "Microsoft YaHei", "Helvetica Neue", Arial, sans-serif',
      bodyFontStack:
        '"IBM Plex Sans", "PingFang SC", "Hiragino Sans", "Microsoft YaHei", "Helvetica Neue", Arial, sans-serif',
      monoFontStack:
        '"IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace',
      baseSizePx: 14,
      lineHeight: 1.5,
      letterSpacing: "0.01em",
      cjkRules: [
        "Limit functional weights to 300 (display), 400 (body), and 600 (emphasis); avoid weight 700.",
        "Apply subtle micro-tracking (0.16px at 14px, 0.32px at 12px) for compact UI labels while keeping display headlines at 0 tracking.",
        "Use IBM Plex Mono for tokens, technical IDs, and tabular data.",
      ],
    },
    layout: {
      spacingUnitPx: 8,
      maxWidthPx: 1584,
      density: "compact",
      radiusSm: "0px",
      radiusMd: "0px",
      radiusLg: "0px",
      shadowSm: "none",
      shadowMd: "0 2px 6px rgba(0, 0, 0, 0.24)",
    },
    components: {
      buttons:
        "0px sharp rectangle, 40px–48px height, solid IBM Blue 60 fill for primary and Gray 80 (#393939) for secondary.",
      cards:
        "Flat Gray 10 (#F4F4F4) surface with 0px radius, zero shadow, and hover shift to #E8E8E8.",
      inputs:
        "Bottom-border only (2px solid Gray 30 default, 2px solid IBM Blue 60 on focus) on Gray 10 fill, 0px radius.",
      navigation:
        "48px full-width masthead with crisp active bottom-border indicator and 8px spacing grid.",
    },
    dos: [
      "Enforce 0px border-radius across buttons, inputs, cards, and panels.",
      "Create visual depth through background layering (White -> Gray 10 -> Gray 20) instead of shadows.",
      "Follow the strict 8px spacing grid with 2px/4px micro-adjustments only.",
    ],
    donts: [
      "Do not round button or card corners (only pill tags may use 24px radius).",
      "Do not add box shadows to static cards or introduce secondary brand accent colors.",
      "Do not use boxed 4-side borders on standard form inputs.",
    ],
  },
  {
    id: "academic-institution",
    name: "Academic & Institutional",
    nameZh: "学术与机构规范",
    positioning:
      "Authoritative, structured design language for research portals, university libraries, and technical documentation with deep navy trust tones and clear typographic hierarchy.",
    positioningZh:
      "庄重严谨的学术机构与知识库风格：深海藏青主色、衬线标题配无衬线正文、清晰引用层级与高可访问性对比度。",
    category: "academic",
    colorMode: "light",
    isPreset: true,
    tags: ["academic", "institution", "docs", "serif", "light"],
    colors: [
      {
        role: "primary",
        name: "Institutional Navy",
        nameZh: "机构藏青",
        hex: "#1E3A5F",
        usage:
          "Primary navigation, section headers, links, and primary buttons.",
        usageZh: "主导航、重点标题、链接与主操作按钮。",
      },
      {
        role: "primaryHover",
        name: "Deep Navy",
        nameZh: "深藏青",
        hex: "#152944",
        usage: "Hover and active state for institutional links and CTAs.",
        usageZh: "主按钮与导航链接悬停态。",
      },
      {
        role: "background",
        name: "Archival White",
        nameZh: "档案白",
        hex: "#FFFFFF",
        usage: "Main reading canvas for papers, specifications, and tables.",
        usageZh: "论文、规范文档与数据表主阅读背景。",
      },
      {
        role: "surface",
        name: "Cool Slate 50",
        nameZh: "冷石板灰",
        hex: "#F3F6F9",
        usage: "Abstract callouts, TOC sidebars, and table headers.",
        usageZh: "摘要提示框、目录侧栏与表头背景。",
      },
      {
        role: "text",
        name: "Charcoal Ink",
        nameZh: "炭黑正文",
        hex: "#1A202C",
        usage: "High-contrast primary body text (>= 12:1 on white).",
        usageZh: "高对比度正文与章节标题。",
      },
      {
        role: "textMuted",
        name: "Slate 600",
        nameZh: "石板灰",
        hex: "#4A5568",
        usage: "Citations, footnotes, affiliations, and table captions.",
        usageZh: "参考文献、脚注、机构署名与表注。",
      },
      {
        role: "border",
        name: "Slate 200",
        nameZh: "冷灰细线",
        hex: "#CBD5E0",
        usage: "Structured table rules and callout borders.",
        usageZh: "表格横线与提示块描边。",
      },
      {
        role: "danger",
        name: "Burgundy Error",
        nameZh: "暗红警示",
        hex: "#9B2C2C",
        usage: "Errata notices, retracted markers, and form errors.",
        usageZh: "勘误提示、失效标记与表单错误。",
      },
    ],
    typography: {
      cjkCategory: "serif",
      headingFontStack:
        'Georgia, "Noto Serif SC", "Songti SC", "Hiragino Mincho ProN", serif',
      bodyFontStack:
        'system-ui, -apple-system, "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif',
      monoFontStack:
        '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
      baseSizePx: 16,
      lineHeight: 1.7,
      letterSpacing: "0.01em",
      cjkRules: [
        "Pair Serif headings for scholarly authority with Sans-serif body copy for crisp digital scanning.",
        "Keep body text >= 16px with >= WCAG AA (4.5:1) contrast on footnotes and citations.",
        "Format statistical tables, equation indices, and dates with `font-variant-numeric: tabular-nums`.",
      ],
    },
    layout: {
      spacingUnitPx: 8,
      maxWidthPx: 1200,
      density: "comfortable",
      radiusSm: "2px",
      radiusMd: "4px",
      radiusLg: "6px",
      shadowSm: "none",
      shadowMd: "0 2px 8px rgba(30, 58, 95, 0.10)",
    },
    components: {
      buttons:
        "Restrained 4px radius, solid Institutional Navy primary button and 1px bordered outline secondary button.",
      cards:
        "Cool Slate 50 callout panels with a 3px left accent border in Institutional Navy for abstracts and notes.",
      inputs:
        "Clear 1px Slate 200 border, explicit top labels, high-contrast focus outline for WCAG 2.1 AA compliance.",
      navigation:
        "Structured top bar with persistent breadcrumb trail and collapsible multi-level table of contents.",
    },
    dos: [
      "Provide clear visual hierarchy for H1–H4 headings, blockquotes, and structured tables.",
      "Preserve keyboard focus indicators and semantic landmarks for screen readers.",
      "Keep line length around 65ch–72ch for comfortable technical reading.",
    ],
    donts: [
      "Do not use playful pill shapes, bright neon accents, or decorative animations.",
      "Do not hide critical metadata (authors, version, dates) behind hover-only interactions.",
    ],
  },
  {
    id: "soft-editorial-reading",
    name: "Soft Editorial Reading",
    nameZh: "柔和纸感长文阅读",
    positioning:
      "Low-glare, eye-friendly reading system designed for essays, digital magazines, and knowledge gardens with warm parchment surfaces, botanical forest accents, and relaxed typographic rhythm.",
    positioningZh:
      "低眩光护眼长文阅读规范：暖羊皮纸画布、松林绿克制点缀、1.85 舒展行高与柔和圆角卡片，专为深度阅读打造。",
    category: "reading",
    colorMode: "light",
    isPreset: true,
    tags: ["reading", "soft", "warm", "editorial", "light"],
    colors: [
      {
        role: "primary",
        name: "Forest Sage",
        nameZh: "松林绿",
        hex: "#2F6F4E",
        usage: "Reading progress, inline links, bookmarks, and primary CTA.",
        usageZh: "阅读进度、正文链接、收藏标记与主操作按钮。",
      },
      {
        role: "primaryHover",
        name: "Deep Pine",
        nameZh: "深松绿",
        hex: "#23533A",
        usage: "Hover state for links and primary actions.",
        usageZh: "链接与主按钮悬停态。",
      },
      {
        role: "background",
        name: "Soft Parchment",
        nameZh: "暖羊皮纸",
        hex: "#FBF9F5",
        usage: "Low-glare primary reading background.",
        usageZh: "低眩光长文阅读主背景。",
      },
      {
        role: "surface",
        name: "Warm Oat",
        nameZh: "燕麦浅底",
        hex: "#F3EFE6",
        usage: "Summary cards, note callouts, and code blocks.",
        usageZh: "摘要卡片、笔记提示块与代码区块底色。",
      },
      {
        role: "text",
        name: "Espresso Ink",
        nameZh: "深焙墨色",
        hex: "#26231F",
        usage: "Soft-black body copy reducing eye fatigue.",
        usageZh: "柔和深焙黑正文，降低长时阅读眼部疲劳。",
      },
      {
        role: "textMuted",
        name: "Warm Umber",
        nameZh: "暖褐灰",
        hex: "#6B655B",
        usage: "Reading time, tags, captions, and secondary labels.",
        usageZh: "预计阅读时长、标签、图注与辅助文字。",
      },
      {
        role: "border",
        name: "Sandstone",
        nameZh: "砂岩细边",
        hex: "#E5DFD3",
        usage: "Subtle section dividers and card outlines.",
        usageZh: "温和区块分隔线与卡片细边。",
      },
      {
        role: "danger",
        name: "Terracotta Red",
        nameZh: "陶土红",
        hex: "#C2410C",
        usage: "Warnings and destructive confirmations.",
        usageZh: "警告与删除确认态。",
      },
    ],
    typography: {
      cjkCategory: "serif",
      headingFontStack:
        '"Noto Serif SC", "Songti SC", "Hiragino Mincho ProN", Georgia, serif',
      bodyFontStack:
        '"PingFang SC", "Hiragino Sans", "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif',
      monoFontStack: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
      baseSizePx: 17,
      lineHeight: 1.85,
      letterSpacing: "0.02em",
      cjkRules: [
        "Set body size to 17px with 1.85 line-height and 1.25em paragraph spacing for effortless CJK long-form scanning.",
        "Constrain prose column width to 62ch–66ch centered with generous side margins.",
        "Avoid harsh pure white (#FFFFFF) containers that create glare against Soft Parchment.",
      ],
    },
    layout: {
      spacingUnitPx: 8,
      maxWidthPx: 960,
      density: "spacious",
      radiusSm: "6px",
      radiusMd: "10px",
      radiusLg: "16px",
      shadowSm: "0 1px 3px rgba(38, 35, 31, 0.05)",
      shadowMd: "0 8px 24px rgba(38, 35, 31, 0.08)",
    },
    components: {
      buttons:
        "Gentle 10px radius, comfortable 40px height, Forest Sage fill for primary and Warm Oat subtle fill for secondary.",
      cards:
        "Warm Oat rounded cards (16px radius) with 1px Sandstone border and spacious 20px–24px internal padding.",
      inputs:
        "Soft 10px radius on Warm Oat fill with subtle Sandstone border and Forest Sage focus ring.",
      navigation:
        "Distraction-free single-row header with subtle reading progress bar and clean typography controls.",
    },
    dos: [
      "Maintain warm neutral harmony across all surfaces, borders, and shadows.",
      "Leave ample paragraph spacing and quiet margins around long-form articles.",
    ],
    donts: [
      "Do not use cold blue-gray surfaces (#F1F5F9) alongside warm parchment tones.",
      "Do not clutter the reading column with dense floating sidebars or noisy badges.",
    ],
  },
  {
    id: "dark-developer-terminal",
    name: "Dark Developer Terminal",
    nameZh: "深色开发者终端",
    positioning:
      "Low-glare dark engineering interface engineered for CLI tools, API consoles, and developer dashboards with crisp slate layering, cyan signal accents, and precision monospace alignment.",
    positioningZh:
      "低眩光深色工程控制台规范：深石板层级画布、青蓝信号主色、高可读描边与等宽代码/数据精准对齐。",
    category: "developer",
    colorMode: "dark",
    isPreset: true,
    tags: ["dark", "developer", "terminal", "mono", "devtools"],
    colors: [
      {
        role: "primary",
        name: "Signal Cyan",
        nameZh: "信号青蓝",
        hex: "#38BDF8",
        usage:
          "Primary interactive highlights, active tabs, and focus outlines.",
        usageZh: "主交互高亮、当前激活标签与键盘焦点环。",
      },
      {
        role: "primaryHover",
        name: "Bright Sky",
        nameZh: "亮天青",
        hex: "#7DD3FC",
        usage: "Hover state for cyan buttons and links on dark surfaces.",
        usageZh: "深色背景下青蓝按钮与链接的悬停态。",
      },
      {
        role: "background",
        name: "Obsidian Slate",
        nameZh: "深曜石底色",
        hex: "#0B1120",
        usage: "Deepest application canvas and code viewport backdrop.",
        usageZh: "应用底层画布与代码视口背景。",
      },
      {
        role: "surface",
        name: "Slate 900",
        nameZh: "深石板面板",
        hex: "#111827",
        usage: "Elevated sidebars, panels, cards, and modals.",
        usageZh: "侧边栏、功能面板、卡片与弹窗表面。",
      },
      {
        role: "text",
        name: "Slate 50",
        nameZh: "冷雪白文字",
        hex: "#F8FAFC",
        usage: "Primary text, headings, and active command labels.",
        usageZh: "主文字、标题与核心命令标签。",
      },
      {
        role: "textMuted",
        name: "Slate 400",
        nameZh: "柔灰辅助字",
        hex: "#94A3B8",
        usage: "Timestamps, log metadata, placeholders, and inactive tabs.",
        usageZh: "时间戳、日志元信息、占位符与未激活页签。",
      },
      {
        role: "border",
        name: "Slate 700",
        nameZh: "深石板描边",
        hex: "#334155",
        usage: "Crisp 1px structural borders defining dark panel boundaries.",
        usageZh: "清晰的 1px 深色面板与卡片边界描边。",
      },
      {
        role: "danger",
        name: "Rose 400",
        nameZh: "亮玫红错误",
        hex: "#F87171",
        usage: "Error logs, failed status pills, and destructive actions.",
        usageZh: "错误日志、失败状态胶囊与危险操作。",
      },
    ],
    typography: {
      cjkCategory: "mono",
      headingFontStack:
        'Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans", "Microsoft YaHei", sans-serif',
      bodyFontStack:
        'Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans", "Microsoft YaHei", sans-serif',
      monoFontStack:
        '"JetBrains Mono", "Fira Code", "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
      baseSizePx: 14,
      lineHeight: 1.55,
      letterSpacing: "0.01em",
      cjkRules: [
        "Use crisp 1px borders (#334155) instead of dark drop shadows to delineate panels on dark backgrounds.",
        "Always pair dark button fills with high-contrast dark ink (#0B1120) when placed on bright Signal Cyan (#38BDF8).",
        "Use monospace font stack with `tabular-nums` for logs, JSON payloads, HTTP status codes, and CLI flags.",
      ],
    },
    layout: {
      spacingUnitPx: 4,
      maxWidthPx: 1584,
      density: "compact",
      radiusSm: "4px",
      radiusMd: "6px",
      radiusLg: "8px",
      shadowSm: "none",
      shadowMd: "0 8px 24px rgba(0, 0, 0, 0.55)",
    },
    components: {
      buttons:
        "32px–36px compact height, 6px radius; primary uses Signal Cyan fill with Obsidian Slate (#0B1120) bold text for >8:1 contrast.",
      cards:
        "Slate 900 (#111827) surface with explicit 1px Slate 700 (#334155) border so dark panels remain distinct against both light and dark host shells.",
      inputs:
        "Obsidian Slate fill inside Slate 900 panels, 1px Slate 700 border, Signal Cyan focus outline.",
      navigation:
        "Dense 42px command toolbar with monospace shortcut hints and status indicators.",
    },
    dos: [
      "Ensure Signal Cyan primary buttons use dark text (#0B1120) rather than white text to satisfy WCAG AAA contrast.",
      "Use subtle surface luminance steps (#0B1120 -> #111827 -> #1E293B) plus 1px borders for clear elevation.",
    ],
    donts: [
      "Do not put white text on bright cyan (#38BDF8) backgrounds.",
      "Do not use pure #000000 black canvas with harsh pure #FFFFFF text.",
      "Do not rely solely on box shadows to separate dark surfaces.",
    ],
  },
];

export function getDesignMdPresetById(
  id: string,
): DesignSystemSpec | undefined {
  return DESIGN_MD_PRESETS.find((preset) => preset.id === id);
}

/**
 * Create a mutable custom copy from any DesignSystemSpec (including read-only presets)
 * without ever mutating the source preset object.
 *
 * 从任意 DesignSystemSpec（含只读预设）深拷贝创建可编辑副本，确保不篡改内置预设。
 */
export function forkDesignSystemSpec(
  source: DesignSystemSpec,
  options?: {
    id?: string;
    suffixEn?: string;
    suffixZh?: string;
  },
): DesignSystemSpec {
  const cloned = structuredClone(source);
  const suffixEn = options?.suffixEn ?? " (Copy)";
  const suffixZh = options?.suffixZh ?? "（副本）";
  const nextId =
    options?.id ??
    (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `custom-${Date.now()}`);

  return {
    ...cloned,
    id: nextId,
    name: cloned.name.endsWith(suffixEn)
      ? cloned.name
      : `${cloned.name}${suffixEn}`,
    nameZh: cloned.nameZh
      ? cloned.nameZh.endsWith(suffixZh)
        ? cloned.nameZh
        : `${cloned.nameZh}${suffixZh}`
      : undefined,
    isPreset: false,
    tags: cloned.tags.filter((tag) => tag !== "preset" && tag !== "readonly"),
    updatedAt: new Date().toISOString(),
  };
}
