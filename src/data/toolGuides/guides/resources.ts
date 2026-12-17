/**
 * @file Bilingual structured usage guide for the in-memory Resource Workbench.
 *
 * 多场景资源工作台（Resources）中英双语结构化使用指南。
 */
import type { LocalizedToolGuide } from "../types.ts";

export const resourcesGuide: LocalizedToolGuide = {
  en: {
    toolId: "resources",
    module: "resources",
    name: "Resource Library",
    summary:
      "An in-memory, file-driven multi-scene bookmark workbench with built-in Daily Life, Software Engineer, Photographer, and Curated workspaces plus lossless Chrome Bookmarks HTML import/export.",
    quickStart: [
      "Switch between All, Daily Life, Software Engineer, Photographer, and Curated tabs in the compact top toolbar.",
      "Use the left collapsible category tree (00–11) to jump to any primary or secondary category, or click Pinned to focus on starred sites.",
      "Type any Chinese or English site name, domain, or category keyword in the search box; searching under All automatically deduplicates URLs and shows every matching path badge.",
      "Click Import HTML (or drag and drop a Chrome bookmarks .html file onto the page) to load your own bookmarks as a new workspace without overwriting presets.",
      "Add, edit, or remove links in memory and click Export HTML to save the current workspace or all workspaces as a standard Chrome Bookmarks file.",
    ],
    features: [
      {
        title: "Built-in Multi-Scene Presets",
        description:
          "Ships with complete 00–11 bilingual hierarchies for Daily Life (120 links), Software Engineer (150 links), Photographer (138 links), and Curated developer/gradient tools (20 links).",
      },
      {
        title: "Cross-Scene Deduplicated Search",
        description:
          "Fuzzy-matches titles, domains, descriptions, tags, and bilingual folder names. Under All, duplicate URLs (such as Notion or Raindrop.io) merge into one card displaying all provenance path badges.",
      },
      {
        title: "Bidirectional Chrome Bookmarks HTML Codec",
        description:
          "Parses standard NETSCAPE-Bookmark-file-1 files (1-, 2-, or 3-level folders) locally via DOMParser, filters non-HTTP(S) schemes, and exports valid HTML directly importable into Chrome, Edge, or Firefox.",
      },
      {
        title: "In-Memory Editing & Temporary Pinning",
        description:
          "Add or edit links and categories, copy URLs with one click, pin frequent sites to the top, and remove imported workspaces cleanly.",
      },
    ],
    tipsOrLimits: [
      "Pure in-memory & zero persistence: no localStorage, sessionStorage, or IndexedDB writes occur, and no third-party favicon requests are made.",
      "Unexported changes protection: importing a file or adding/editing/deleting items triggers the browser's native leave confirmation (beforeunload) until you export an HTML backup.",
      "Only http:// and https:// URLs without embedded credentials are accepted during import or creation; javascript:, chrome://, and data: links are ignored.",
    ],
    faq: [
      {
        q: "How do I keep my edits or imported bookmarks?",
        a: "Click Export HTML in the top toolbar to download a standard Chrome Bookmarks .html file. You can re-import that file here or import it directly into any major browser.",
      },
      {
        q: "Why are site icons letters instead of website favicons?",
        a: "To protect your privacy and avoid broken images or layout shift, every card uses a deterministic color-coded monogram derived locally from the domain with zero external network requests.",
      },
    ],
  },
  "zh-CN": {
    toolId: "resources",
    module: "resources",
    name: "资源库",
    summary:
      "纯内存、文件驱动的多场景资源与书签工作台，内置日常生活、软件工程师、摄影师与精选工具四大预设空间，支持跨场景去重搜索与 Chrome 书签 HTML 双向无损导入/导出。",
    quickStart: [
      "在顶部单行紧凑工具栏中切换「全部」「日常生活」「软件工程师」「摄影师」或「精选工具」场景空间。",
      "使用左侧可折叠 00～11 二级分类目录树快速筛选分组，或点击「本次置顶」聚焦当前会话星标站点。",
      "在搜索框输入中英文分类名、站点名或域名实时模糊检索；在「全部」视图下搜索会自动按规范化 URL 去重并标注全部归属路径。",
      "点击「导入书签」或直接将本地 Chrome 书签 .html 文件拖拽至工作台，即可在不覆盖预设的前提下加载为新空间。",
      "可在内存中临时新增、编辑或删除资源与分类，完成后点击「导出书签」导出当前场景或全部空间为标准 Chrome 书签 HTML 文件。",
    ],
    features: [
      {
        title: "内置多场景预设库",
        description:
          "完整内置日常生活（120 条）、软件工程师（150 条）、摄影师（138 条）三大 00～11 三级双语目录空间，以及精选开发与渐变工具空间（20 条）。",
      },
      {
        title: "跨场景去重模糊检索",
        description:
          "支持按站点名、域名、标签与中英文分类名实时过滤；在「全部」视图搜索时自动合并重复 URL（如 Notion、Raindrop.io），并在卡片上以徽章展示多路径归属。",
      },
      {
        title: "Chrome 书签 HTML 双向导入/导出",
        description:
          "基于浏览器原生 DOMParser 本地解析标准 NETSCAPE-Bookmark-file-1 格式（兼容 1/2/3 层目录），仅保留 http(s) 安全协议，并可一键导出供 Chrome / Edge / Firefox 直接导入。",
      },
      {
        title: "纯内存编辑与临时置顶",
        description:
          "支持会话内新建或编辑站点与分类、一键复制 URL、星标临时置顶及一键移除已导入空间。",
      },
    ],
    tipsOrLimits: [
      "纯内存零持久化：绝不读写 localStorage、sessionStorage 或 IndexedDB，也不请求任何第三方 Favicon 服务。",
      "防误关保护：导入外部书签或进行增删改且尚未导出时，关闭或刷新页面会触发浏览器原生离开确认（beforeunload）；执行导出后自动解除提示。",
      "协议安全过滤：导入或新增链接时仅允许 http:// 与 https:// 协议，自动忽略 javascript:、chrome:// 等非安全协议。",
    ],
    faq: [
      {
        q: "如何保存我在当前会话中整理或新增的书签？",
        a: "点击右上角「导出书签」，选择导出当前场景或全部空间为标准 Chrome 书签 .html 文件，下次可直接重新导入本工具或导入浏览器书签栏。",
      },
      {
        q: "为什么卡片使用字母配色徽标而不是网站图标？",
        a: "为避免第三方 Favicon 请求带来的隐私泄露、跨域破图与布局抖动，所有徽标均在本地按域名确定性生成，全程零外部网络请求。",
      },
    ],
  },
};
