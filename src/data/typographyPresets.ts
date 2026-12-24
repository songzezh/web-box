/**
 * @file Zero-dependency cross-platform system & CJK font stack presets and curated
 * typography presets for Typography Lab (/design/typography).
 *
 * 零外部字体依赖的跨平台系统/CJK 字体栈与 6 套高频排版预设库（不发起任何第三方字体网络请求）。
 */
import type {
  FontStackOption,
  ScaleRatioPreset,
  TypographyPreset,
  TypographyState,
} from "../types/typography.ts";

export interface ScaleRatioOption {
  value: ScaleRatioPreset;
  name: string;
  nameZh: string;
}

export const SCALE_RATIO_OPTIONS: readonly ScaleRatioOption[] = [
  {
    value: 1.067,
    name: "1.067 · Minor Second",
    nameZh: "1.067 · 小二度（极紧凑）",
  },
  {
    value: 1.125,
    name: "1.125 · Major Second",
    nameZh: "1.125 · 大二度（仪表盘）",
  },
  {
    value: 1.2,
    name: "1.200 · Minor Third",
    nameZh: "1.200 · 小三度（现代 UI）",
  },
  {
    value: 1.25,
    name: "1.250 · Major Third",
    nameZh: "1.250 · 大三度（经典通用）",
  },
  {
    value: 1.333,
    name: "1.333 · Perfect Fourth",
    nameZh: "1.333 · 纯四度（展示着陆）",
  },
  {
    value: 1.414,
    name: "1.414 · Augmented Fourth",
    nameZh: "1.414 · 增四度（强层级）",
  },
  {
    value: 1.5,
    name: "1.500 · Perfect Fifth",
    nameZh: "1.500 · 纯五度（杂志编辑）",
  },
  {
    value: 1.618,
    name: "1.618 · Golden Ratio",
    nameZh: "1.618 · 黄金比例（海报）",
  },
] as const;

export const FONT_STACK_OPTIONS: readonly FontStackOption[] = [
  // Sans / CJK stacks
  {
    id: "modern-sans-cjk",
    label: "Modern Sans + CJK (PingFang / Noto / YaHei)",
    labelZh: "现代无衬线 CJK（苹方 / 思源黑 / 微软雅黑）",
    category: "body",
    stack:
      'Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif',
  },
  {
    id: "system-ui-cjk",
    label: "Native System UI + CJK",
    labelZh: "原生系统 UI + CJK",
    category: "body",
    stack:
      'system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
  },
  {
    id: "ibm-plex-cjk",
    label: "IBM Plex Sans + CJK",
    labelZh: "IBM Plex Sans + CJK",
    category: "body",
    stack:
      '"IBM Plex Sans", "Helvetica Neue", "PingFang SC", "Noto Sans SC", "Microsoft YaHei", Arial, sans-serif',
  },
  {
    id: "editorial-serif-cjk",
    label: "Editorial Serif + CJK (Songti / Noto Serif / Georgia)",
    labelZh: "编辑衬线 CJK（宋体 / 思源宋 / Georgia）",
    category: "body",
    stack:
      'Georgia, "Songti SC", "Noto Serif SC", "Source Han Serif SC", "STSong", SimSun, serif',
  },
  // Heading stacks
  {
    id: "heading-sans-cjk",
    label: "Crisp Sans Heading + CJK",
    labelZh: "干练无衬线标题 + CJK",
    category: "heading",
    stack:
      'Inter, "IBM Plex Sans", -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif',
  },
  {
    id: "heading-serif-cjk",
    label: "Editorial Serif Heading + CJK",
    labelZh: "杂志衬线标题 + CJK",
    category: "heading",
    stack:
      '"Songti SC", "Noto Serif SC", "Source Han Serif SC", Georgia, "Times New Roman", serif',
  },
  {
    id: "heading-geometric-cjk",
    label: "Geometric Display + CJK",
    labelZh: "几何展示标题 + CJK",
    category: "heading",
    stack:
      '"Avenir Next", "Helvetica Neue", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
  },
  {
    id: "heading-jp-cjk",
    label: "CJK Magazine Mincho / Songti",
    labelZh: "中日式明朝 / 宋体混排标题",
    category: "heading",
    stack:
      '"Hiragino Mincho ProN", "Songti SC", "Noto Serif SC", "Yu Mincho", Georgia, serif',
  },
  // Mono stacks
  {
    id: "mono-developer",
    label: "Developer Mono (JetBrains / SF Mono / Consolas)",
    labelZh: "开发者等宽（JetBrains / SF Mono / Consolas）",
    category: "mono",
    stack:
      '"JetBrains Mono", "SF Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  },
  {
    id: "mono-ibm",
    label: "IBM Plex Mono / Geist Mono",
    labelZh: "IBM Plex Mono / Geist Mono",
    category: "mono",
    stack:
      '"Geist Mono", "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  },
  {
    id: "mono-system",
    label: "System Monospace",
    labelZh: "系统默认等宽",
    category: "mono",
    stack:
      'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace',
  },
] as const;

export const DEFAULT_CJK_RULES: readonly string[] = [
  "中英文及数字混排时保留自然视觉呼吸感，避免过度挤压或手工插入多余全角空格。",
  "CJK 正文行高不低于 1.6（长文阅读建议 1.7–1.8），避免汉字方块密集造成串行。",
  "常规正文不低于 14px，辅助说明/Caption 不低于 12px，确保高分屏与普通屏清晰可读。",
  "数据表格、金额、计时与指标卡开启 font-variant-numeric: tabular-nums 保证数字纵向对齐。",
] as const;

export const TYPOGRAPHY_PRESETS: readonly TypographyPreset[] = [
  {
    id: "modern-sans-cjk",
    name: "Modern Sans UI (CJK)",
    nameZh: "现代无衬线 UI（CJK）",
    description:
      "Balanced PingFang / Noto Sans / YaHei + Inter stack at 16px with 1.200 Minor Third scale for modern web apps.",
    descriptionZh:
      "苹方 / 思源黑 / 微软雅黑 + Inter 均衡无衬线栈，16px 基准与 1.200 小三度字阶，适合现代 Web 应用。",
    state: {
      scaleMode: "static",
      baseSizePx: 16,
      scaleRatio: 1.2,
      fluid: {
        minViewportPx: 375,
        maxViewportPx: 1280,
        minBaseSizePx: 15,
        minScaleRatio: 1.15,
      },
      previewViewportPx: 1280,
      fonts: {
        headingStack:
          'Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif',
        bodyStack:
          'Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif',
        monoStack:
          '"JetBrains Mono", "SF Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
      },
      heading: {
        weight: 600,
        lineHeight: 1.22,
        letterSpacingEm: -0.02,
      },
      body: {
        weight: 400,
        lineHeight: 1.65,
        letterSpacingEm: 0,
        paragraphSpacingEm: 1.1,
        measureCh: 65,
        tabularNums: true,
      },
      cjkRules: [...DEFAULT_CJK_RULES],
      previewTheme: "light",
      activeSpecimen: "scale",
    },
  },
  {
    id: "editorial-serif",
    name: "Editorial Serif Reading",
    nameZh: "编辑长文阅读（衬线）",
    description:
      "Songti / Noto Serif / Georgia at 17px with 1.250 Major Third scale and airy 1.75 line-height for deep reading.",
    descriptionZh:
      "宋体 / 思源宋 / Georgia 17px 基准，1.250 大三度字阶与 1.75 舒展行高，专注长文深度阅读。",
    state: {
      scaleMode: "static",
      baseSizePx: 17,
      scaleRatio: 1.25,
      fluid: {
        minViewportPx: 375,
        maxViewportPx: 1280,
        minBaseSizePx: 16,
        minScaleRatio: 1.18,
      },
      previewViewportPx: 1280,
      fonts: {
        headingStack:
          '"Songti SC", "Noto Serif SC", "Source Han Serif SC", Georgia, "Times New Roman", serif',
        bodyStack:
          'Georgia, "Songti SC", "Noto Serif SC", "Source Han Serif SC", "STSong", serif',
        monoStack:
          '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
      },
      heading: {
        weight: 600,
        lineHeight: 1.25,
        letterSpacingEm: -0.01,
      },
      body: {
        weight: 400,
        lineHeight: 1.75,
        letterSpacingEm: 0.01,
        paragraphSpacingEm: 1.35,
        measureCh: 62,
        tabularNums: false,
      },
      cjkRules: [
        "长文阅读保持 58ch–66ch 最佳行宽（约 30–36 个汉字），降低换行视觉疲劳。",
        "衬线正文行高设为 1.75，段间距 1.35em，形成清晰的阅读节奏。",
        "正文不低于 16px，引用与脚注保持清晰灰度对比度（≥ WCAG AA 4.5:1）。",
        "中文全角标点与西文半角标点混排时，避免行首孤立标点与过密字距。",
      ],
      previewTheme: "light",
      activeSpecimen: "editorial",
    },
  },
  {
    id: "tech-docs-mono",
    name: "Tech Docs & Developer",
    nameZh: "技术文档与开发者",
    description:
      "Clean sans body paired with JetBrains / SF Mono code stack, tabular-nums enabled, and crisp punctuation legibility.",
    descriptionZh:
      "无衬线技术文档正文 + JetBrains / SF Mono 等宽代码栈，强调等宽数字与高辨识度标点符号。",
    state: {
      scaleMode: "static",
      baseSizePx: 15,
      scaleRatio: 1.2,
      fluid: {
        minViewportPx: 375,
        maxViewportPx: 1280,
        minBaseSizePx: 14,
        minScaleRatio: 1.15,
      },
      previewViewportPx: 1280,
      fonts: {
        headingStack:
          '"IBM Plex Sans", -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif',
        bodyStack:
          '"IBM Plex Sans", -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif',
        monoStack:
          '"JetBrains Mono", "SF Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
      },
      heading: {
        weight: 600,
        lineHeight: 1.24,
        letterSpacingEm: -0.015,
      },
      body: {
        weight: 400,
        lineHeight: 1.65,
        letterSpacingEm: 0,
        paragraphSpacingEm: 1.05,
        measureCh: 70,
        tabularNums: true,
      },
      cjkRules: [
        "行内代码与路径使用等宽字体（font-size 0.9em），与周围 CJK 正文保持视觉基线对齐。",
        "API 参数表、状态码、耗时与版本号强制启用 tabular-nums 等宽数字。",
        "技术文档正文行宽控制在 68ch–75ch，兼顾代码块横向可读性与段落扫读效率。",
        "区分易混字符（0/O、1/l/I），优先选择开发者等宽字体栈。",
      ],
      previewTheme: "light",
      activeSpecimen: "editorial",
    },
  },
  {
    id: "compact-dashboard",
    name: "Compact Dashboard",
    nameZh: "高密度后台仪表盘",
    description:
      "14px base with 1.125 Major Second ratio, tight vertical rhythm, and tabular numerals for high-density SaaS consoles.",
    descriptionZh:
      "14px 基准 + 1.125 大二度紧凑字阶，信息密度高、层级分明，适合数据中台与专业工作台。",
    state: {
      scaleMode: "static",
      baseSizePx: 14,
      scaleRatio: 1.125,
      fluid: {
        minViewportPx: 375,
        maxViewportPx: 1280,
        minBaseSizePx: 13,
        minScaleRatio: 1.1,
      },
      previewViewportPx: 1280,
      fonts: {
        headingStack:
          'Inter, system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif',
        bodyStack:
          'system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
        monoStack:
          '"Geist Mono", "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
      },
      heading: {
        weight: 600,
        lineHeight: 1.25,
        letterSpacingEm: -0.01,
      },
      body: {
        weight: 400,
        lineHeight: 1.55,
        letterSpacingEm: 0,
        paragraphSpacingEm: 0.85,
        measureCh: 72,
        tabularNums: true,
      },
      cjkRules: [
        "后台工作台正文采用 14px、表格与辅助信息不低于 12px，确保高密度下仍清晰锐利。",
        "KPI 指标、表格数值与百分比默认开启 tabular-nums，避免实时刷新引起横向抖动。",
        "字阶比例采用 1.125 大二度，防止大标题侵占首屏数据表格空间。",
        "紧凑界面正文行高保持 1.5–1.55，卡片标题保持 1.25–1.35。",
      ],
      previewTheme: "light",
      activeSpecimen: "ui",
    },
  },
  {
    id: "marketing-display-fluid",
    name: "Marketing / Display (Fluid)",
    nameZh: "展示型着陆页（流式）",
    description:
      "16px base with 1.333 Perfect Fourth scale and native CSS fluid clamp() enabled by default for responsive hero typography.",
    descriptionZh:
      "16px 基准 + 1.333 纯四度强对比字阶，默认开启原生 CSS clamp() 流式响应式缩放，适配营销着陆页。",
    state: {
      scaleMode: "fluid",
      baseSizePx: 16,
      scaleRatio: 1.333,
      fluid: {
        minViewportPx: 375,
        maxViewportPx: 1280,
        minBaseSizePx: 15,
        minScaleRatio: 1.18,
      },
      previewViewportPx: 1280,
      fonts: {
        headingStack:
          '"Avenir Next", "Helvetica Neue", Inter, "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif',
        bodyStack:
          'Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif',
        monoStack:
          '"Geist Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
      },
      heading: {
        weight: 700,
        lineHeight: 1.12,
        letterSpacingEm: -0.03,
      },
      body: {
        weight: 400,
        lineHeight: 1.65,
        letterSpacingEm: 0,
        paragraphSpacingEm: 1.15,
        measureCh: 60,
        tabularNums: true,
      },
      cjkRules: [
        "桌面端与移动端分别采用 1.333 与 1.18 比例，通过原生 CSS clamp() 消除断点跳变。",
        "超大展示标题收紧行高至 1.12 与字距 -0.03em，增强首屏视觉冲击力。",
        "Hero 区域副文案限制在 55ch–62ch 内，保证多语言换行均衡美观。",
        "流式字阶下始终用 rem 作为基准单位，尊重浏览器用户无障碍缩放设置。",
      ],
      previewTheme: "dark",
      activeSpecimen: "scale",
    },
  },
  {
    id: "cjk-magazine",
    name: "CJK Magazine Pairing",
    nameZh: "日系 / 中式精致混排",
    description:
      "Serif headings paired with crisp sans body, gentle tracking, and 65ch optimal reading measure for cultural & lifestyle publications.",
    descriptionZh:
      "衬线标题与无衬线正文精致混排，适度字距与 65ch 最佳阅读行宽，呈现杂志与品牌志质感。",
    state: {
      scaleMode: "fluid",
      baseSizePx: 16,
      scaleRatio: 1.25,
      fluid: {
        minViewportPx: 375,
        maxViewportPx: 1280,
        minBaseSizePx: 15,
        minScaleRatio: 1.16,
      },
      previewViewportPx: 1280,
      fonts: {
        headingStack:
          '"Hiragino Mincho ProN", "Songti SC", "Noto Serif SC", "Yu Mincho", Georgia, serif',
        bodyStack:
          '"Hiragino Sans", "PingFang SC", "Noto Sans SC", "Yu Gothic", "Microsoft YaHei", sans-serif',
        monoStack:
          '"SF Mono", "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
      },
      heading: {
        weight: 500,
        lineHeight: 1.28,
        letterSpacingEm: 0.02,
      },
      body: {
        weight: 400,
        lineHeight: 1.72,
        letterSpacingEm: 0.02,
        paragraphSpacingEm: 1.25,
        measureCh: 65,
        tabularNums: false,
      },
      cjkRules: [
        "衬线标题（明朝/宋体）搭配无衬线正文（黑体），兼顾人文气质与屏幕清晰度。",
        "标题与正文施加轻微正字距（0.02em），提升中/日/英混排的呼吸感与精致度。",
        "阅读行宽固定在 65ch 左右，段落间距 1.25em，留白克制均衡。",
        "避免在 400 以下过细字重渲染 14px 以下中文，防止非 Retina 屏幕笔画断裂。",
      ],
      previewTheme: "light",
      activeSpecimen: "editorial",
    },
  },
];

export function createStateFromPreset(presetId: string): TypographyState {
  const preset =
    TYPOGRAPHY_PRESETS.find((item) => item.id === presetId) ??
    TYPOGRAPHY_PRESETS[0];
  return {
    presetId: preset.id,
    ...structuredClone(preset.state),
  };
}

export function getPresetById(presetId: string): TypographyPreset {
  return (
    TYPOGRAPHY_PRESETS.find((item) => item.id === presetId) ??
    TYPOGRAPHY_PRESETS[0]
  );
}
