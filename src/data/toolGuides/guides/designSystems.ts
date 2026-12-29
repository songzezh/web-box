import type { LocalizedToolGuide } from "../types";

export const designSystemsGuide: LocalizedToolGuide = {
  en: {
    toolId: "design-systems",
    module: "design",
    name: "Design Systems",
    summary:
      "Multi-dimensional local index of 91 design systems, UI component libraries, and headless primitives with instant keyword search, strict AND filtering across Platform / Tech / Features, risk warnings (Unmaintained, Accessibility issues), and one-click Markdown reference copy.",
    quickStart: [
      "Use the top search bar to fuzzy-match by design system name, organization, tech stack, or feature tags.",
      "Combine Platform (GitHub / GitLab / Figma / Storybook), Tech (React, Web Components, Vue, Tailwind CSS, etc.), and Features filters using strict AND intersection.",
      "Toggle Hide unmaintained to filter out libraries marked as Unmaintained during active technical evaluation.",
      "Click any Tech or Features tag directly on a card to toggle that filter immediately, or use the top chips bar to remove active constraints.",
      "Click the Markdown button on any card to copy a formatted reference line (website, Figma, repository, Storybook, and tech summary) for your specs or DESIGN.md.",
    ],
    features: [
      {
        title: "Strict Multi-Dimensional AND Filtering",
        description:
          "Filter simultaneously across Platform, Tech, and Features with live option counts displayed in tabular-nums. All active filters intersect strictly to narrow down candidates quickly.",
      },
      {
        title: "Risk & Quality Signals",
        description:
          "Explicitly highlights Unmaintained and Accessibility issues tags with muted warning colors to prevent adoption pitfalls, while using subtle positive styling for Open source and Accessibility.",
      },
      {
        title: "Direct Platform Links & Markdown Reference",
        description:
          "Each card links directly to the official website and only the platforms actually available (GitHub, GitLab, Figma, Storybook), plus one-click Markdown reference export.",
      },
      {
        title: "100% Local & Zero External Assets",
        description:
          "Backed by a decoupled static catalog with zero external thumbnail or favicon network requests and zero localStorage / sessionStorage / IndexedDB persistence.",
      },
    ],
    tipsOrLimits: [
      "All search, filter, and sort states live strictly in React memory and reset cleanly on page refresh.",
      "No external images or favicons are loaded; all platform icons are inline SVGs.",
      "All outbound links open in a new tab with rel=\"noopener noreferrer\".",
    ],
    faq: [
      {
        q: "Where does the catalog data come from?",
        a: "The static dataset in src/data/designSystems/catalog.json is generated offline by scripts/parse-design-systems.mjs from The Component Gallery HTML snapshot, with broken relative images stripped and malformed attributes (like data-tech=\"false\" and GitLab links mislabeled as GitHub) cleaned.",
      },
      {
        q: "How do I update the catalog with a newer snapshot?",
        a: "Run node scripts/parse-design-systems.mjs <path-to-html> src/data/designSystems/catalog.json and verify the printed total, platform, tech, and feature counts.",
      },
    ],
  },
  "zh-CN": {
    toolId: "design-systems",
    module: "design",
    name: "设计系统索引",
    summary:
      "面向设计师与前端工程师的本地化设计系统、UI 组件库与无样式原语选型索引（收录 91 个体系），支持关键词即时检索、Platform / Tech / Features 三维度严格交集筛选、风险标签显式提醒（Unmaintained / Accessibility issues）以及一键复制 Markdown 参考行。",
    quickStart: [
      "在顶部搜索框输入关键字，忽略大小写模糊匹配名称、出品组织、技术栈与特性标签。",
      "通过 Platform（GitHub / GitLab / Figma / Storybook）、Tech（React、Web Components、Vue、Tailwind CSS 等）与 Features 下拉筛选器进行跨维度与同维度严格交集（AND）筛选。",
      "开启「隐藏已停更」快捷开关，自动过滤包含 Unmaintained 标签的条目，提升选型效率。",
      "直接点击卡片上的任意 Tech 或 Features 标签即可反向联动筛选条件，顶部微标签栏支持逐个移除。",
      "点击卡片右下角「复制参考」按钮，将官网、Figma、仓库、Storybook 与技术栈摘要一键复制为 Markdown 参考行，便于粘贴至技术方案或 DESIGN.md。",
    ],
    features: [
      {
        title: "三维度严格交集筛选与动态计数",
        description:
          "支持按平台、技术栈与特性组合筛选，面板内以等宽数字（tabular-nums）展示频次计数，按组件数、更新时间或名称 A-Z 排序。",
      },
      {
        title: "选型风险显式提醒",
        description:
          "使用低饱和警告语义色显式区分 Unmaintained（已停更）与 Accessibility issues（无障碍缺陷），并对 Open source 与 Accessibility 提供克制的正向语义标识。",
      },
      {
        title: "多平台直达与 Markdown 参考输出",
        description:
          "仅渲染条目实际拥有的 GitHub / GitLab / Figma / Storybook 图标链接，均携带 rel=\"noopener noreferrer\"；支持一键复制规范化 Markdown 参考行。",
      },
      {
        title: "纯本地、零外发、零持久化",
        description:
          "前端仅消费离线清洗后的静态 JSON 数据集，不加载任何外部缩略图或 Favicon，不写入 localStorage / sessionStorage / IndexedDB。",
      },
    ],
    tipsOrLimits: [
      "所有搜索、筛选与排序状态均保存在 React 内存态中，刷新页面即重置。",
      "所有平台图标均为内联 SVG，零外部图片与网络请求。",
      "所有外链均在新标签页打开并携带 rel=\"noopener noreferrer\"。",
    ],
    faq: [
      {
        q: "索引数据从哪里来？如何增量更新？",
        a: "静态数据集 src/data/designSystems/catalog.json 由 scripts/parse-design-systems.mjs 离线解析 The Component Gallery HTML 源码生成，已自动剥离相对路径缩略图、清洗 data-tech=\"false\" 并修复 GitLab 等平台链接识别偏差。更新时重新运行解析脚本即可。",
      },
    ],
  },
};
