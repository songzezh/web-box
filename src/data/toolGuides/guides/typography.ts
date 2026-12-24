import type { LocalizedToolGuide } from "../types";

export const typographyGuide: LocalizedToolGuide = {
  en: {
    toolId: "typography",
    module: "design",
    name: "Typography",
    summary:
      "Modular type scale and native CSS fluid clamp() laboratory with zero-dependency CJK & Latin system font stacks, 4 isolated live specimens with real-time WCAG contrast checks, multi-format code export, and pure in-memory bridges to Design.md Generator and Frontend Specs.",
    quickStart: [
      "Pick one of 6 built-in zero-dependency presets (Modern Sans CJK, Editorial Serif, Tech Docs & Mono, Compact Dashboard, Marketing Fluid, or CJK Magazine) and toggle Static Scale or Fluid clamp() in the top toolbar.",
      "Tune base size (12–22px), modular scale ratio (8 classic ratios or custom), and—in Fluid mode—min/max viewports plus the live Simulated Viewport slider to inspect smooth scaling.",
      "Customize Heading, Body, and Monospace cross-platform system/CJK font stacks, then refine weights, line-heights, letter-spacing, paragraph gap, reading measure (45ch–85ch), and tabular-nums.",
      "Switch across 4 isolated live specimens (Type Scale, Editorial, UI & Dashboard, Font Specimen) with Light/Dark canvas toggles, live WCAG 2.1 contrast badges, and inline editable sample copy.",
      "Copy CSS Variables, Fluid clamp(), Tailwind Config, DESIGN.md section, or Copy for AI from the fixed-height export bar, or click Send to Design.md / Verify in Frontend Specs.",
    ],
    features: [
      {
        title: "Modular Type Scale & Native CSS Fluid clamp() Engine",
        description:
          "Generates 9 standardized levels (H1–H6, Body, Small, Caption) from base size and ratio, computes exact clamp(minRem, interceptRem + slopeVw, maxRem) responsive formulas, and previews real pixel sizes at any simulated viewport width.",
      },
      {
        title: "Zero-Dependency System & CJK Font Stacks",
        description:
          "Ships 6 curated cross-platform system/CJK presets and selectable heading/body/mono stacks (PingFang SC, Noto Sans/Serif SC, Songti SC, Microsoft YaHei, Inter, IBM Plex, JetBrains Mono, SF Mono) with zero external font network requests.",
      },
      {
        title: "4 Isolated Live Specimens & WCAG 2.1 Readability Checks",
        description:
          "Injects all preview styles strictly via local --typo-* CSS custom properties so outer page chrome is never polluted. Includes Type Scale (with inline editing), Editorial (with ch measure ruler), UI & Dashboard (tabular-nums KPIs), and Font Specimen (weights 300–800 & punctuation), plus live WCAG contrast badges.",
      },
      {
        title: "Multi-Format Export & Bidirectional Design System Writeback",
        description:
          "Fixed-height zero-layout-shift export panel outputs universal-token-aligned CSS Variables (--font-sans, --font-mono, --font-size-base, --line-height-base, --text-h1..caption), Fluid clamp(), Tailwind Config, DESIGN.md section, and Copy for AI. Supports Tuning context badges, one-click partial Write Back to Design.md (with automatic Fork protection for read-only presets), and Verify in Frontend Specs.",
      },
    ],
    tipsOrLimits: [
      "Strictly pure in-memory execution with zero localStorage, sessionStorage, or IndexedDB persistence; refreshing or opening /design/typography directly safely resets to the default preset.",
      "Zero external font CDNs or network requests: rendered glyphs depend on locally installed OS system/CJK fonts.",
      "Design.md and Frontend Specs bridges transfer state purely via React Router in-memory location.state.",
    ],
    faq: [
      {
        q: "How does Typography Lab connect with Design.md Generator and Frontend Specs?",
        a: "Click Send to Design.md to open a pre-filled DESIGN.md draft with your generated ## Typography section, or click Verify in Frontend Specs to inject your universal CSS typography tokens into the live iframe component sandbox. You can also click Tune in Typography inside Design.md Generator to load existing typography settings back into the lab.",
      },
      {
        q: "Why does Typography Lab not load Google Fonts?",
        a: "By design, Web Box avoids external third-party font network requests for speed, offline reliability, and privacy, focusing on production-ready cross-platform system and CJK font stacks.",
      },
    ],
  },
  "zh-CN": {
    toolId: "typography",
    module: "design",
    name: "字体排版实验室",
    summary:
      "集字阶比例尺与原生 CSS 流式 clamp() 计算引擎、零外链跨平台系统与 CJK 字体栈、4 种局部隔离实景预览（含实时 WCAG 2.1 对比度校验）、固定高度多格式导出及与 Design.md / Frontend Specs 纯内存联动于一体的排版设计工作台。",
    quickStart: [
      "在顶部单行工具栏选择 6 套内置零外链预设（现代无衬线 UI、编辑长文阅读、技术文档、高密度仪表盘、展示型流式、日系/中式杂志混排），并一键切换「静态字阶」或「流式字阶 (Fluid clamp)」。",
      "在左侧面板调节基准字号（12–22px）与经典字阶比例（8 种预设或自定义）；流式模式下可设置最小/最大视口及移动端基准，并拖动「模拟视口宽度」滑块实时查看平滑缩放效果。",
      "配置标题、正文与等宽跨平台 CJK 字体栈（支持下拉速选或手动编辑），并微调字重、行高、字距、段落间距、最佳阅读行宽（45ch–85ch）及 tabular-nums 等宽数字开关。",
      "在右侧局部隔离预览舞台切换「字阶标尺 / 长文阅读 / 界面组件 / 字体对照」4 种实景，支持亮/暗底色切换、复用 WCAG 对比度实时校验及字阶示例文案直接点击编辑。",
      "在正下方固定高度导出区切换 CSS Variables / Fluid clamp() / Tailwind / DESIGN.md 并一键复制或点击 Copy for AI；或点击顶部「发送到 Design.md」「在组件库中验证」打通设计工程闭环。",
    ],
    features: [
      {
        title: "字阶比例尺与原生 CSS 流式 clamp() 引擎",
        description:
          "基于基准字号与比例自动生成 H1–H6、Body、Small、Caption 共 9 级标准字阶，精确推导原生 CSS clamp(minRem, interceptRem + slopeVw, maxRem) 表达式，并按当前模拟视口实时计算实际像素与 rem 值。",
      },
      {
        title: "零外链跨平台系统与 CJK 混排字体栈",
        description:
          "内置 6 套高频场景预设及苹方、思源黑/宋、宋体、微软雅黑、Inter、IBM Plex、JetBrains Mono 等跨平台系统栈，不发起任何第三方字体 CDN 网络请求。",
      },
      {
        title: "4 种隔离实景舞台与 WCAG 2.1 可读性校验",
        description:
          "全部预览样式通过局部 --typo-* CSS 变量严格隔离在右侧舞台容器内，绝不污染外部页面；支持字阶标尺（可编辑）、长文阅读（ch 行宽标尺）、界面组件（tabular-nums KPI 卡与表单）与字体对照（300–800 字重、等宽/比例数字与全半角标点），并实时标注正文与次级文字 WCAG 对比度。",
      },
      {
        title: "多格式工程化交付与 Design.md 双向局部回写",
        description:
          "固定高度零抖动导出区输出严格对齐通用令牌协议的 CSS Variables、Fluid clamp()、Tailwind Config、DESIGN.md 排版章节与 Copy for AI；从 Design.md 跳转进入时顶部展示「精调中」上下文徽章并支持套用原规范配色，点击「回写至当前规范」仅局部更新排版章节（只读预设自动 Fork 副本保护），并支持一键「在组件库中验证」。",
      },
    ],
    tipsOrLimits: [
      "严格纯内存运行，不向 localStorage、sessionStorage 或 IndexedDB 写入任何数据；刷新或直接访问 /design/typography 时安全回退至默认预设。",
      "不加载外部重型字体包或第三方字体 CDN，实际渲染字形取决于当前操作系统已安装的系统与 CJK 字体。",
      "与 Design.md Generator、Frontend Specs 的数据联动均通过路由内存态（location.state）传递。",
    ],
    faq: [
      {
        q: "如何与 Design.md 生成工具及前端规范与组件库联动？",
        a: "点击顶部「发送到 Design.md」会将当前排版规范自动填充为 DESIGN.md 草稿；点击「在组件库中验证」会将通用排版 CSS 变量直接注入 Frontend Specs 的 iframe 组件沙盒中实测；在 Design.md 详情或编辑页中也可点击「在排版实验室中精调」回填参数。",
      },
      {
        q: "为什么不接入 Google Fonts 等在线字体库？",
        a: "为保证离线可用、零首屏字体闪烁与隐私安全，工具专注跨平台零外链系统与 CJK 字体栈，同时支持在输入框中自定义任意本地或项目字体名称。",
      },
    ],
  },
};
