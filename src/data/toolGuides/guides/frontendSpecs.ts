import type { LocalizedToolGuide } from "../types";

export const frontendSpecsGuide: LocalizedToolGuide = {
  en: {
    toolId: "frontend-specs",
    module: "dev-test",
    name: "Frontend Specs",
    summary:
      "Living native HTML/CSS/JS interaction specifications, standard UI components, and frontend engineering mechanisms with isolated iframe theming and Design.md bridge.",
    quickStart: [
      "Filter entries in the top compact toolbar by category (All / Layout / UI Components / Mechanisms) or search by English term, Chinese title, alias, or tag.",
      "Select any entry from the left directory to inspect its live interactive demo inside an isolated iframe srcdoc sandbox.",
      "Switch themes in the top-right Theme selector (Built-in Presets, Design.md Presets, or live tokens passed from Design.md Generator) and toggle Desktop / 375px narrow viewport to test responsiveness.",
      "Review the Interaction States, ARIA & Keyboard, and Anti-Patterns checklist directly beneath the sandbox.",
      "Inspect standalone HTML / CSS / JS / CSS Vars in the fixed-height code panel, and use Copy Code, Copy DESIGN.md, or Copy for AI to deliver ready-to-use snippets.",
    ],
    features: [
      {
        title: "Three Core Spec Categories (27 Native Examples)",
        description:
          "Covers Layout Skeletons (Zero Layout Shift, Sticky Footer Shell, Responsive Overflow Toolbar), UI Components (Native Dialog, Native Popover API, Segmented Control, Toast Queue, 5 Login Patterns, 6 Overlay Layers, and 6 Mobile Bottom Navigation Bars: Pill Slider, Sliding Dot, Outline-to-Solid, Jumping Icon, Expandable Label, Floating Glass), and Engineering Mechanisms (Focus Trap, IME isComposing Guard, Safe Clipboard & Pointer Capture).",
      },
      {
        title: "Zero-Framework File-Based Native Source",
        description:
          "Every example is authored in standalone HTML, CSS, and JS files consuming universal semantic CSS variables (--color-*, --font-*, --radius-*, --shadow-*) with built-in safe fallbacks.",
      },
      {
        title: "Isolated iframe srcdoc Sandbox Theming",
        description:
          "Injects the active :root CSS variables directly into an isolated iframe (sandbox='allow-scripts'), enabling instant theme switching with zero global style leakage.",
      },
      {
        title: "Bidirectional Design.md & AI Delivery",
        description:
          "Receive live design tokens via 'Verify in Frontend Specs' from Design.md Generator; send component rules & anti-patterns back via 'Send to Design.md ↗', or copy standardized DESIGN.md fragments and Copy for AI prompts.",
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
      "在顶部单行工具栏按三大分类（全部 / 布局骨架 / UI 组件 / 工程机制）筛选，或输入英文术语、中文名、别名与标签实时检索。",
      "在左侧目录选择任意条目，于右侧独立 iframe srcdoc 沙盒中直接操作体验真实原生交互。",
      "在右上角切换内置样式预设、Design.md 精选预设（或来自 Design.md Generator 的实时令牌），并切换「桌面 / 窄屏 375px」验证响应式表现。",
      "查看沙盒下方的「状态规范 / ARIA 与键盘导航 / 防坑指南（Don'ts）」三栏交互清单。",
      "在底部固定高度代码区切换 HTML / CSS / JS / CSS 变量，支持勾选「附带当前 CSS 变量」一键复制代码、复制为 DESIGN.md 规范片段或使用 Copy for AI。",
    ],
    features: [
      {
        title: "三大分类 27 套原生范例",
        description:
          "覆盖布局骨架（零抖动滚动容器、Sticky Footer 双栏骨架、ResizeObserver 溢出收纳工具栏）、UI 组件（原生 <dialog>、Popover API、分段控制器、Toast 队列、5 种登录界面、6 种遮罩层与 6 种移动底栏：胶囊滑块、指示点滑动、描边变实心、图标上跳、选中项展开文字、悬浮玻璃栏）与工程机制（Focus Trap、IME 输入法防误触、剪贴板降级与 PointerCapture 拖拽）。",
      },
      {
        title: "零框架独立源码文件与安全回退",
        description:
          "所有范例均采用原生 HTML / CSS / JS 独立文件维护，通过通用语义 CSS 变量（--color-* / --font-* / --radius-* / --shadow-*）解耦样式层并自带回退值，跨框架开箱即用。",
      },
      {
        title: "iframe srcdoc 沙盒隔离换肤",
        description:
          "将选中的样式令牌以 :root { ... } 注入 sandbox='allow-scripts' 沙盒，实现毫秒级实时换肤与零全局样式污染。",
      },
      {
        title: "与 Design.md 双向联动及 Copy for AI",
        description:
          "支持在 Design.md Generator 点击「在组件库中验证」实时带入当前规范令牌；在代码与规范弹窗点击「发送到 Design.md ↗」可将组件规则与防坑项直接合并回规范，亦支持一键复制 DESIGN.md 规范片段与 Copy for AI。",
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
