import type { LocalizedToolGuide } from "../types";

export const frontendSpecsGuide: LocalizedToolGuide = {
  en: {
    toolId: "frontend-specs",
    module: "dev-test",
    name: "Frontend Specs",
    summary:
      "Living native HTML/CSS/JS interaction specifications, standard UI components, and frontend engineering mechanisms with isolated iframe theming and Design.md bridge.",
    quickStart: [
      "Filter entries in the top compact toolbar by category (All / Layout / UI Components / Mechanisms / Scenarios) or search by English term, Chinese title, alias, or tag.",
      "Select any entry from the left two-level collapsible directory tree to inspect its live interactive demo inside an isolated iframe srcdoc sandbox.",
      "Switch themes in the stage header (Built-in Presets, Design.md Presets, or live tokens passed from Design.md Generator / Typography Lab) and toggle Desktop (100%) / Tablet (768px) / Mobile (375px) viewports to test responsiveness.",
      "Click Fullscreen Preview for an immersive full-page view where you can switch themes, viewports, and real-world scenarios live without exiting fullscreen (press Esc to exit).",
      "Open Code & Spec to inspect standalone HTML / CSS / JS / CSS Vars and the Interaction, ARIA & Anti-Patterns checklist, then use Copy Code, Copy DESIGN.md, Send to Design.md ↗, or Copy for AI.",
    ],
    features: [
      {
        title: "Four Core Categories (31 Native Examples + 4 Full-Page Scenarios)",
        description:
          "Covers Layout Skeletons (Zero Layout Shift, Sticky Footer Shell, Responsive Overflow Toolbar), UI Components (Native Dialog, Native Popover API, Segmented Control, Toast Queue, 5 Login Patterns, 6 Overlay Layers, and 6 Mobile Bottom Navigation Bars), Engineering Mechanisms (Focus Trap, IME isComposing Guard, Safe Clipboard & Pointer Capture), and 4 Full-Page System Scenarios (SaaS Admin Dashboard, Docs & Editorial Reader, Settings & Form Workbench, AI Collaboration Workspace).",
      },
      {
        title: "Zero-Framework File-Based Native Source",
        description:
          "Every example is authored in standalone HTML, CSS, and JS files consuming universal semantic CSS variables (--color-*, --font-*, --text-h1..--text-caption, --measure-body, --radius-*, --shadow-*) with built-in safe fallbacks.",
      },
      {
        title: "0ms Hot-Swap Theming, WCAG Audit & Fullscreen Stage",
        description:
          "Theme switches and live quick-tweaks (primary color, radius, base font size) hot-inject into the iframe via postMessage with zero flicker and full interactive state preservation. A live WCAG 2.1 contrast pill audits Text/Canvas, Text/Surface, Muted/Canvas, and White/Primary in real time across Desktop (100%), Tablet (768px), Mobile (375px), and native Fullscreen mode.",
      },
      {
        title: "Bidirectional Design.md, Typography & AI Delivery",
        description:
          "Receive live color, radius, shadow, and typography scale tokens via 'Verify in Frontend Specs' from Design.md Generator or Typography Lab; send rules back via 'Send to Design.md ↗', or copy standardized DESIGN.md fragments and Copy for AI starter prompts.",
      },
    ],
    shortcuts: [
      {
        keys: "ArrowLeft / ArrowRight",
        action:
          "Navigate options inside the Segmented Control sandbox demo when focused",
      },
      {
        keys: "Tab / Shift + Tab / Esc",
        action:
          "Test keyboard focus cycling and trigger restoration inside Dialog and Focus Trap demos",
      },
    ],
    tipsOrLimits: [
      "Strictly pure in-memory session state: zero localStorage, sessionStorage, or IndexedDB persistence. Refreshing the page safely resets to the Default Light preset.",
      "All demos run inside an isolated iframe with sandbox='allow-scripts'; external network requests are neither made nor required.",
      "Native Popover API and scrollbar-gutter require modern evergreen browsers (Baseline 2024+); each entry displays its browser support badge.",
    ],
    faq: [
      {
        q: "How do I test my own DESIGN.md tokens on these components?",
        a: "Open any specification in Design.md Generator (or edit a draft) and click 'Verify in Frontend Specs'. Its CSS variables and YAML frontmatter tokens are extracted in memory and applied immediately to every demo.",
      },
      {
        q: "Can I copy the code into a project that doesn't define the CSS variables?",
        a: "Yes. Every CSS var() reference includes a safe fallback value, and you can also keep 'Include CSS vars' checked when copying HTML or CSS.",
      },
    ],
  },
  "zh-CN": {
    toolId: "frontend-specs",
    module: "dev-test",
    name: "前端规范与组件库",
    summary:
      "面向前端开发的原生 HTML/CSS/JS 活体交互规范、标准 UI 组件与工程机制代码片段库，支持通用 CSS 变量隔离换肤及与 Design.md 双向联动。",
    quickStart: [
      "在顶部单行工具栏按四大分类（全部 / 布局骨架 / UI 组件 / 工程机制 / 真实场景）筛选，或输入英文术语、中文名、别名与标签实时检索。",
      "在左侧可折叠两级分类树中选择任意条目，于右侧独立 iframe srcdoc 沙盒中直接操作体验真实原生交互。",
      "在舞台顶栏切换内置样式预设、Design.md 精选预设（或来自 Design.md Generator / Typography 排版实验室的实时令牌），并切换「桌面 (100%) / 平板 (768px) / 移动端 (375px)」三视口验证响应式表现。",
      "点击「全屏模拟页面」进入沉浸式整页预览，可在不退出全屏的前提下实时切换样式主题、三视口宽度与 4 套真实系统场景（按 Esc 退出）。",
      "点击「代码与规范」在固定高度模态框中查看 HTML / CSS / JS / CSS 变量与交互规范清单，支持附带当前 CSS 变量复制源码、发送到 Design.md ↗、复制 DESIGN.md 片段或使用 Copy for AI。",
    ],
    features: [
      {
        title: "四大分类 31 套原生范例（含 4 套整页真实系统场景）",
        description:
          "覆盖布局骨架（零抖动滚动容器、Sticky Footer 双栏骨架、ResizeObserver 溢出收纳工具栏）、UI 组件（原生 <dialog>、Popover API、分段控制器、Toast 队列、5 种登录界面、6 种遮罩层与 6 种移动底栏）、工程机制（Focus Trap、IME 输入法防误触、剪贴板降级与 PointerCapture 拖拽）以及 4 套完整页面级真实场景（SaaS 数据控制台、技术文档与编辑阅读站、系统设置与表单工作台、轻量 AI 协作工作台）。",
      },
      {
        title: "零框架独立源码文件与安全回退",
        description:
          "所有范例均采用原生 HTML / CSS / JS 独立文件维护，通过通用语义 CSS 变量（--color-* / --font-* / --text-h1～--text-caption / --measure-body / --radius-* / --shadow-*）解耦样式层并自带回退值，跨框架开箱即用。",
      },
      {
        title: "零闪烁热换肤、WCAG 对比度体检与全屏三视口舞台",
        description:
          "切换主题或使用实时微调面板调整主色、圆角与基准字号时，通过 postMessage 热更新沙盒 :root 样式块，0ms 无白屏且完整保留已打开的弹窗、表单与滚动现场；舞台顶栏常驻 WCAG 2.1 实时对比度体检胶囊，并支持桌面 / 平板(768px) / 移动端(375px) 三视口与原生 Fullscreen API 沉浸预览。",
      },
      {
        title: "与 Design.md / Typography 联动及 Copy for AI",
        description:
          "支持从 Design.md Generator 与 Typography 排版实验室点击「在组件库中验证」实时带入色彩、圆角、阴影与字阶令牌；在代码与规范弹窗点击「发送到 Design.md ↗」回写规则，亦支持一键复制完整场景骨架的 Copy for AI 提示词。",
      },
    ],
    shortcuts: [
      {
        keys: "ArrowLeft / ArrowRight",
        action: "在分段控制器（Segmented Control）沙盒内聚焦选项时键盘切换",
      },
      {
        keys: "Tab / Shift + Tab / Esc",
        action:
          "在原生模态框与焦点锁定（Focus Trap）沙盒内测试循环焦点与 Esc 退出",
      },
    ],
    tipsOrLimits: [
      "严格遵循纯内存零持久化原则：不写入 localStorage、sessionStorage 或 IndexedDB；刷新页面或直达路由时自动回退至默认现代浅色主题。",
      "所有活体预览均运行在独立 iframe（sandbox='allow-scripts'）内，不发起任何外部网络请求。",
      "Popover API 与 scrollbar-gutter 等特性需现代常青浏览器（Baseline 2024+），每个条目右上角均标注浏览器支持基线。",
    ],
    faq: [
      {
        q: "如何用自己的 DESIGN.md 规范来测试组件效果？",
        a: "在 Design.md 生成工具中打开任意规范详情（或编辑草稿），点击「在组件库中验证」，系统会从文档的 :root CSS 变量或 YAML 元数据中自动提取令牌并在内存中实时注入组件库沙盒。",
      },
      {
        q: "复制到没有配置这些 CSS 变量的项目里能直接用吗？",
        a: "可以。所有源码中的 var(--*) 均内置安全回退值，复制 HTML / CSS 时也可保持勾选「附带当前 CSS 变量」一并带走。",
      },
    ],
  },
};
