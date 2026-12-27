import type { LocalizedToolGuide } from "../types";

export const markdownPreviewGuide: LocalizedToolGuide = {
  en: {
    toolId: "markdown-preview",
    module: "text-content",
    name: "Markdown Preview",
    summary:
      "Edit and preview CommonMark & GitHub Flavored Markdown (GFM) purely in browser memory with strict XSS sanitization, zero external image fetching, TOC outline navigation, proportional sync scroll, local .md drag-and-drop, and standalone offline HTML export.",
    quickStart: [
      "Type or paste Markdown in the left editor, drag and drop a local .md/.markdown/.txt file, or click Example to load a GFM showcase.",
      "Use the top toolbar to switch between Split, Editor, and Preview views, insert common Markdown syntax at the cursor, or toggle proportional Sync Scroll.",
      "Click TOC to browse H1–H4 headings and smoothly jump to any section inside the preview pane, or copy any fenced code block with one click.",
      "Open Export / Copy to copy raw Markdown, copy sanitized HTML, download a .md file, or export a self-contained offline .html document.",
    ],
    features: [
      {
        title: "CommonMark + GFM Rendering",
        description:
          "Supports H1–H6 headings with stable Unicode/CJK anchor IDs, bold/italic/strikethrough, nested ordered and unordered lists, GFM task lists (- [ ] / - [x]), aligned GFM tables wrapped in horizontal scroll containers, blockquotes, horizontal rules, inline code, and fenced code blocks with language badges and one-click copy.",
      },
      {
        title: "Strict XSS Sanitization & Zero External Image Fetching",
        description:
          "Raw HTML tags (<script>, <iframe>, <object>, inline event handlers) are never executed and are escaped as harmless text. Links are protocol-filtered (blocking javascript:, vbscript:, and dangerous data: schemes) with automatic target='_blank' rel='noopener noreferrer' on external links. External http/https images are never auto-fetched to prevent unsolicited network requests.",
      },
      {
        title: "Compact Dual-Pane Workbench & Sync Scroll",
        description:
          "Desktop split view uses independent scrollable panes with scrollbar-gutter: stable for 0px layout shift. Enable Sync Scroll to synchronize editor and preview scrolling proportionally with an anti-loop lock, and press Tab inside the editor to insert 2 spaces without losing focus.",
      },
      {
        title: "TOC Navigation, Mixed-Language Stats & Offline Export",
        description:
          "Extracts H1–H4 headings into an in-pane TOC drawer with smooth internal scrolling, displays real-time CJK/English word count, character count, line count, and reading time, and exports standalone offline .html files with embedded light/dark adaptive typography.",
      },
    ],
    shortcuts: [
      {
        keys: "Tab",
        action:
          "Insert 2 spaces at the cursor in the Markdown editor without losing focus.",
      },
    ],
    tipsOrLimits: [
      "100% local in-memory execution: zero uploads, zero external network requests, zero console logging of user content, and zero browser persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "A-013 safety limit: 5 MiB UTF-8 byte cap for both pasted text and locally imported files; unpaired UTF-16 surrogates stop previewing with a recoverable error while Clear and navigation remain available.",
      "Per SDD-T12 security boundaries, raw HTML execution is permanently disabled and external image URLs display a safe non-fetching placeholder instead of issuing automatic HTTP requests.",
    ],
    faq: [
      {
        q: "Why are external images shown as placeholders instead of loading?",
        a: "To enforce strict zero-network privacy and prevent tracking pixels or unsolicited third-party requests (SDD-T12 / FR-033), external http/https image URLs are never auto-fetched in the preview.",
      },
      {
        q: "Is my Markdown document saved if I refresh the page?",
        a: "No. Everything stays strictly in browser memory and is never written to localStorage, sessionStorage, or IndexedDB. Use Export / Copy -> Download .md to save your work locally.",
      },
    ],
  },
  "zh-CN": {
    toolId: "markdown-preview",
    module: "text-content",
    name: "Markdown 预览",
    summary:
      "纯浏览器本地内存运行的 CommonMark 与 GFM 实时编辑和预览工作台，内置严格 XSS 安全净化、外链图片零自动请求隔离、目录大纲（TOC）跳转、双向比例同步滚动、本地 .md 拖放导入及独立离线 HTML 导出。",
    quickStart: [
      "在左侧等宽编辑区输入或粘贴 Markdown 文本、拖入本地 .md / .markdown / .txt 文件，或点击顶部「示例」一键载入完整 GFM 示例。",
      "通过单行工具栏切换「分栏 / 仅编辑 / 仅预览」视图，点击快捷图标在光标处包裹或插入常用语法，并按需开关「同步滚动」。",
      "点击「目录」展开当前文档 H1–H4 标题大纲并平滑跳转至预览区对应章节，或在围栏代码块右上角一键复制代码。",
      "点击「导出 / 复制」菜单，可复制 Markdown 原文、复制净化后 HTML、下载 .md 文件或导出自带亮/暗自适应样式的独立离线 .html 文件。",
    ],
    features: [
      {
        title: "完整 CommonMark + GFM 语法支持",
        description:
          "支持 H1–H6 标题（自动生成支持中英文的稳定锚点 id）、粗体/斜体/删除线、嵌套有序/无序列表、GFM 任务列表（- [ ] / - [x]）、带对齐与横向滚动保护的 GFM 宽表格、引用块、分割线、行内代码及带语言标签与一键复制按钮的围栏代码块。",
      },
      {
        title: "严格 XSS 安全净化与外链图片零请求",
        description:
          "默认禁用原始 HTML 执行（<script>、<iframe>、<object> 及 onclick/onerror 等事件属性均被安全转义或剥离）；链接执行白名单协议过滤（拦截 javascript:、vbscript: 与危险 data: 协议）并为外链自动补充 target='_blank' rel='noopener noreferrer'；外链图片不自动发起网络请求，以安全占位标记呈现。",
      },
      {
        title: "紧凑双栏零抖动工作台与同步滚动",
        description:
          "桌面端采用左右双栏独立滚动与 scrollbar-gutter: stable 防抖动布局，不破坏全局 Sticky Footer；开启「同步滚动」后通过防回环锁实现按比例双向平滑同步；编辑区按 Tab 键插入 2 个空格且不丢失焦点。",
      },
      {
        title: "目录大纲、中英混排统计与离线导出",
        description:
          "自动提取 H1–H4 目录大纲并支持预览区内部平滑跳转；底部状态栏实时统计中英混排字数、字符数、行数与预计阅读时间；独立 HTML 导出内联自适应亮/暗与打印排版样式，可完全离线打开。",
      },
    ],
    shortcuts: [
      {
        keys: "Tab",
        action: "在 Markdown 编辑区光标处插入 2 个空格缩进，不丢失编辑焦点。",
      },
    ],
    tipsOrLimits: [
      "100% 纯浏览器本地内存执行：严禁上传输入、严禁发起外部网络请求、严禁 console.log 输出用户文本、严禁写入 localStorage / sessionStorage / IndexedDB，刷新页面不留存数据。",
      "A-013 安全上限：编辑输入与本地导入文件上限均为 5 MiB（UTF-8 字节）；检测到未配对 UTF-16 代理项或超限时立即中止预览并给出可恢复提示，清空与导航始终可用。",
      "依据 SDD-T12 安全边界，原始 HTML 执行永久关闭，外链图片不会自动加载，以防止第三方请求泄露或跟踪。",
    ],
    faq: [
      {
        q: "为什么外链图片显示为占位标记而没有自动加载？",
        a: "为严格遵循零外部网络请求与隐私安全边界（SDD-T12 / FR-033），防止通过外链图片触发自动第三方请求或像素追踪，预览区会拦截外链图片自动请求并展示安全占位信息。",
      },
      {
        q: "刷新页面后编辑的 Markdown 内容还会保留吗？",
        a: "不会。本工具严格采用纯内存零持久化策略，绝不写入 localStorage / sessionStorage / IndexedDB。如需长期保存，请使用「导出 / 复制 -> 下载 .md 文件」。",
      },
    ],
  },
};
