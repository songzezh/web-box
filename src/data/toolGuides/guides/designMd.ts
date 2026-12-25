import type { LocalizedToolGuide } from "../types";

export const designMdGuide: LocalizedToolGuide = {
  en: {
    toolId: "design-md",
    module: "design",
    name: "Design.md Generator",
    summary:
      "Structured DESIGN.md workbench with 6 zero-CDN CJK presets, scoped live UI preview, WCAG 2.1 contrast auditing, deterministic EN/ZH export, and bidirectional bridges with Typography Lab, Frontend Specs, and Color Palette.",
    quickStart: [
      "Choose one of the 6 built-in read-only presets (Wafuu Editorial Serif, Modern Compact SaaS, IBM Carbon Industrial, Academic & Institutional, Soft Editorial Reading, Dark Developer Terminal) from the top selector.",
      "Click Fork Copy (or Fork to Edit) to create a mutable in-memory copy, then customize Basics, Colors, Typography, Layout, and Rules in the left structured editor.",
      "Switch the right stage between Live UI Preview (strictly scoped CSS variables), Tokens & WCAG (color swatches + 5 contrast checks + radius/shadow specimens), and Generated Code (EN/ZH DESIGN.md, :root CSS, JSON).",
      "Click Import to load an external .md file (Japanese awesome-design-md-jp templates are automatically detected and normalized into English) or JSON backup.",
      "Use Tune in Typography ↗, Verify in Frontend Specs, or Color Palette Bridge in the Colors tab to collaborate across design tools without losing your active in-memory draft.",
    ],
    features: [
      {
        title: "Structured DesignSystemSpec & 6 Curated CJK Presets",
        description:
          "Single source of truth covering positioning, color mode, semantic color roles, zero-CDN CJK font stacks, spacing/radius/shadow/density, component rules, and Do's/Don'ts. Built-in presets stay read-only until forked.",
      },
      {
        title: "Isolated Scoped Live UI Preview & WCAG 2.1 Audit",
        description:
          "Renders a live UI specimen (navigation, CJK/Latin content card, tabular-nums metrics, form controls, and Do/Don't guardrails) using strictly scoped --dm-* inline variables with zero host theme pollution, paired with live WCAG 2.1 contrast checks.",
      },
      {
        title: "Deterministic Bilingual Export, Modern Token Formats & URL Sharing",
        description:
          "Generate standardized DESIGN.md in English or Simplified Chinese, Copy for AI prompts, universal :root CSS Variables, Tailwind v4 @theme, W3C DTCG (.tokens.json), and shareable Base64URL preview links (?spec=...); import external Markdown files with automatic Japanese-to-English normalization.",
      },
      {
        title: "Full Design-Suite Bidirectional Bridge",
        description:
          "Jump to Typography Lab with live preview colors and write back only the typography section (auto-forking presets); verify tokens in Frontend Specs' isolated iframe sandbox or send component rules & anti-patterns back; import swatches from Color Palette's recent board or Single Color Tray.",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Z",
        action:
          "Undo the latest spec edit, color import, or JSON import (ignored inside text inputs)",
      },
      {
        keys: "Ctrl / Cmd + Shift + Z",
        action: "Redo an undone specification change",
      },
      {
        keys: "Tab / Shift + Tab",
        action:
          "Navigate compact toolbar controls, editor section tabs, and preview stage tabs via keyboard",
      },
    ],
    tipsOrLimits: [
      "Strictly pure in-memory execution: never writes to localStorage, sessionStorage, or IndexedDB. Export DESIGN.md or JSON files to save important specifications.",
      "In-memory session drafts survive SPA navigation to Typography Lab and Frontend Specs, but refreshing or closing the browser tab resets the workspace.",
      "If legacy localStorage records from earlier versions are detected on load, they are recovered read-only into memory with a one-click JSON backup banner.",
    ],
  },
  "zh-CN": {
    toolId: "design-md",
    module: "design",
    name: "Design.md 生成工具",
    summary:
      "结构化 DesignSpec 驱动的 DESIGN.md 工作台：内置 6 套零外链 CJK 只读预设、隔离式实时 UI 预览、WCAG 2.1 对比度审计、中英文确定性导出，并与字体排版实验室、前端规范与组件库及配色工具深度联动。",
    quickStart: [
      "在顶部单行工具栏下拉框中选择 6 套内置只读预设（和风明朝编辑风、紧凑现代 SaaS、IBM Carbon 工业直角、学术与机构规范、柔和纸感长文阅读、深色开发者终端）即时预览。",
      "点击「Fork 副本 / Fork 后编辑」创建可编辑内存副本，在左栏按「基础 / 色彩 / 排版 / 布局 / 规范」5 个分组调整设计系统参数。",
      "在右栏切换「实时 UI 预览」（严格局部作用域隔离）、「令牌与对比度」（色板、5 组 WCAG 2.1 审计与圆角阴影标本）和「生成源码」（中/英文 DESIGN.md、:root CSS 与 JSON）。",
      "点击「导入」可载入外部 .md 规范（自动检测日文模板并转译为英文结构化规范）或 JSON 备份。",
      "通过「在排版实验室精调 ↗」、「在组件库中验证」及色彩面板中的「配色工具联动导入」，在纯内存会话内无缝跨工具协同。",
    ],
    features: [
      {
        title: "结构化 DesignSystemSpec 与 6 套 CJK 只读预设",
        description:
          "以结构化模型作为单一数据源，统一管理定位、明暗模式、语义色板、零外链 CJK 字体栈、网格/圆角/阴影/密度、组件规范与 Do's/Don'ts；内置预设强制只读，Fork 后自由修改。",
      },
      {
        title: "隔离式实时 UI 渲染与 WCAG 2.1 对比度审计",
        description:
          "预览画布仅通过内联 --dm-* 局部变量驱动导航栏、CJK 混排内容卡、等宽数字指标卡、表单按钮组与规范红线条，绝不污染宿主页面亮/暗主题，并复用配色工具引擎实时审计对比度。",
      },
      {
        title: "中英文确定性导出、现代令牌格式与 URL 分享",
        description:
          "支持按中/英文模板确定性生成标准 DESIGN.md、Copy for AI 提示词、:root CSS Variables、Tailwind v4 @theme、W3C DTCG（.tokens.json）与纯内存 Base64URL 分享链接（?spec=...）；导入日文 DESIGN.md 模板时自动识别并转译规范化为英文结构。",
      },
      {
        title: "三工具纯内存双向闭环",
        description:
          "跳转「字体排版实验室」携带配色上下文并在返回时仅局部回写排版配置（预设自动 Fork）；跳转「前端规范与组件库」在 iframe 沙盒验证，并支持从组件库「发送到 Design.md ↗」合并组件规则与防坑项；在色彩区支持一键导入配色工具当前画板或单色暂存条。",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Z",
        action: "撤销最近一次规范编辑、色板导入或 JSON 导入（输入框聚焦时自动避让）",
      },
      {
        keys: "Ctrl / Cmd + Shift + Z",
        action: "重做已撤销的规范变更",
      },
      {
        keys: "Tab / Shift + Tab",
        action: "通过键盘在顶部工具栏、左侧配置分组与右侧预览视图之间切换焦点",
      },
    ],
    tipsOrLimits: [
      "严格纯内存零持久化运行：不向 localStorage、sessionStorage 或 IndexedDB 写入任何数据；重要规范请及时点击导出 .md 或 JSON 文件保存。",
      "当前 SPA 会话内跳转至排版实验室或组件库并返回时自动保留内存草稿，但刷新或关闭浏览器标签页后会重置。",
      "若检测到早期版本的本地存储存量记录，系统会以只读方式一次性载入内存并提供「导出备份 JSON」提示条，不覆盖原存储。",
    ],
  },
};
