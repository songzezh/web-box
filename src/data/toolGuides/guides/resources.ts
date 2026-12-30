/**
 * @file Bilingual structured usage guide for the Usage-Scope Resource Workbench.
 *
 * 按使用范围组织的资源导航工作台（Resources）中英双语结构化使用指南。
 */
import type { LocalizedToolGuide } from "../types.ts";

export const resourcesGuide: LocalizedToolGuide = {
  en: {
    toolId: "resources",
    module: "resources",
    name: "Resource Library",
    summary:
      "A pure in-memory resource navigation workbench organized strictly by Usage Scope (Daily Life, Software Engineer, Photographer, Video Editing), featuring collapsible category trees, cross-scope deduplicated search, and a Chrome Bookmarks HTML parser/merger for manual repository updates.",
    quickStart: [
      "Switch between Daily Life, Software Engineer, Photographer, and Video Editing usage scopes in the compact top toolbar.",
      "Use the left collapsible 00–11 category tree to jump directly to any primary or secondary category.",
      "Type any Chinese or English site name, domain, or category keyword in the search box; toggle All Scopes to search across every scope with automatic URL deduplication and scope provenance badges.",
      "Click Import & Parse HTML to upload or drag one or more Chrome bookmark .html files, merge with an existing scope or generate a standalone scope, then copy or download the standard JSON/TS file to place into src/data/resources/.",
      "Click Export Chrome HTML at any time to export the active usage scope back into a standard browser-importable Chrome bookmarks file.",
    ],
    features: [
      {
        title: "Strict Usage Scope & Dual-Axis Taxonomy",
        description:
          "Organizes all resources into a clean hierarchy (Usage Scope → Primary Category → SubCategory → optional Level-3 SubCategory → Link). Includes Daily Life (00–11), Software Engineer (00–11 with full-stack resources and Tech Stack / Tool Type metadata), Photographer (00–11), and Video Editing (00–07 covering Premiere Pro templates & presets, film overlays & light leaks, scenepacks, royalty-free SFX/BGM, typography, downloaders, YouTube channels, Discord servers, and Instagram scenepacks).",
      },
      {
        title: "Dual-Axis Filtering & Cross-Scope Deduplicated Search",
        description:
          "Fuzzy-matches titles, domains, descriptions, tags, Tech Stack, Tool Type, and bilingual 1/2/3-level category names, with on-demand Tech Stack / Tool Type dropdown filters and cross-scope URL deduplication.",
      },
      {
        title: "Chrome Bookmarks HTML Parser & Merger",
        description:
          "Parses NETSCAPE-Bookmark-file-1 files locally via DOMParser (supporting 1- to 4-level trees with optional level-3 folders), filters non-HTTP(S) protocols, deduplicates by normalized URL against existing scopes, and outputs ready-to-commit JSON or TypeScript files.",
      },
      {
        title: "Zero-Favicon Cards & One-Click URL Copy",
        description:
          "Every card uses a locally derived deterministic color monogram instead of external favicon requests, opens links safely in a new tab, and offers one-click URL copy.",
      },
      {
        title: "Dev-Only Maintenance Mode (Local Development Only)",
        description:
          "When running locally via Vite dev (`import.meta.env.DEV`), maintainers can toggle Maintenance Mode via the toolbar button, `Ctrl/Cmd + Shift + E`, or `?maintain=1` to add new resources (with cascading Scope → Category → Subcategory → optional Level-3 picker, http/https & normalized URL duplicate checks, optional techStack/toolType/tags metadata, and Add & Continue batch entry) or delete obsolete links/empty categories in memory with unified single-step Undo / Revert All, then overwrite local `src/data/resources/*.json` files via the dev-only `/__dev/resource-save` middleware for clean `git diff` / `git commit`. Production builds strip all maintenance UI and endpoints, remaining strictly read-only.",
      },
    ],
    tipsOrLimits: [
      "Pure in-memory & zero persistence: no localStorage, sessionStorage, or IndexedDB writes occur, and no third-party favicon requests are issued.",
      "Manual data maintenance workflow: imported Chrome bookmarks are parsed and merged purely in memory into standard JSON/TS output; copy or download the generated file and place it into src/data/resources/ (registered in index.ts) to persist changes in the repository.",
      "Dev-only editing boundary: Maintenance Mode and local JSON overwriting only exist in local Vite development (`npm run dev`); production deployments are strictly read-only.",
      "Only http:// and https:// URLs without embedded credentials are accepted; javascript:, chrome://, and data: schemes are automatically filtered out.",
    ],
    faq: [
      {
        q: "How do I add new bookmarks permanently to the Resource module?",
        a: "Open Import & Parse HTML, upload your Chrome bookmarks .html file, choose Merge into existing usage scope or Generate standalone new usage scope, download the generated .json file, and replace/register it under src/data/resources/.",
      },
      {
        q: "Why are site icons letters instead of website favicons?",
        a: "To protect privacy and prevent broken images or layout shift, every card renders a deterministic color monogram computed locally from the domain with zero network requests.",
      },
    ],
  },
  "zh-CN": {
    toolId: "resources",
    module: "resources",
    name: "资源库",
    summary:
      "严格按「使用范围（Usage Scope）」组织的纯内存资源导航工作台，内置日常生活、软件开发、摄影、视频剪辑四大使用范围双语目录，支持跨范围去重检索及 Chrome 书签 HTML 解析合并为系统标准格式文件。",
    quickStart: [
      "在顶部单行紧凑工具栏中切换「日常生活」「软件开发」「摄影」「视频剪辑」四大使用范围。",
      "通过左侧可折叠 00～11 二级分类目录树快速筛选任意一级或二级分类。",
      "在搜索框输入中英文站点名、域名或分类关键词实时模糊检索；开启「跨范围检索」即可在全部使用范围中按规范化 URL 自动去重并展示归属范围徽章。",
      "点击「导入 HTML 解析」，上传或拖拽一份/多份 Chrome 书签 .html 文件，选择合并到现有使用范围或生成独立新范围，一键复制或下载标准 JSON/TS 文件后手动放入 src/data/resources/。",
      "点击「导出 Chrome 书签」可随时将当前使用范围导出为标准浏览器书签 .html 文件。",
    ],
    features: [
      {
        title: "严格按使用范围组织与技术栈/工具类型双维度分类",
        description:
          "遵循「使用范围 → 一级分类 → 二级分类 → 可选三级子类 → 资源链接」结构。内置日常生活（00～11）、软件开发（00～11，全栈资源含 techStack 与 toolType 元数据）、摄影（00～11）及视频剪辑（00～07，涵盖 PR 模板与预设、胶片叠加与光效、影视动漫素材、无版权音效与 TikTok BGM、字体美学、解析转换工具、YouTube/Discord 与 Instagram 素材包账号）。",
      },
      {
        title: "双维度筛选与跨范围去重模糊检索",
        description:
          "支持按站点名、域名、简介、标签、技术栈、工具类型及中英文一/二/三级分类名实时搜索；内容区顶部按需提供技术栈与工具类型紧凑下拉筛选，开启跨范围检索时自动合并重复 URL 并标注完整归属路径。",
      },
      {
        title: "Chrome 书签 HTML 解析、合并与系统格式输出",
        description:
          "基于原生 DOMParser 本地解析标准 NETSCAPE-Bookmark-file-1（兼容 1～4 层目录及可选三级子类），过滤非 HTTP(S) 协议，按规范化 URL 去重合并并直接输出与系统目录 100% 一致的 JSON 或 TypeScript 文件。",
      },
      {
        title: "零外部图标卡片与一键复制",
        description:
          "卡片图标由域名在本地确定性生成配色字母徽标（零第三方 Favicon 请求），点击安全新标签打开，悬停提供一键复制 URL。",
      },
      {
        title: "仅限本地开发环境的受限维护模式（Dev-Only）",
        description:
          "本地 `npm run dev` 下默认保持只读浏览态；可通过工具栏「维护」按钮、快捷键 `Ctrl/Cmd + Shift + E` 或 URL 参数 `?maintain=1` 进入维护模式，通过顶部「+ 添加资源」或分类标题旁快捷 `+` 按钮新增资源（支持 Scope → 一级 → 二级 → 可选三级级联归属、`http/https` 校验、规范化 URL 去重检测、可选 `techStack`/`toolType`/`tags` 元数据及「添加并继续」连续录入），或批量移除失效资源与空分类；所有新增与删除共用纯内存 Undo 栈（支持单步撤销与全部还原），确认后点击「保存并覆盖文件」经由仅限 Vite 开发态的 `/__dev/resource-save` 中间件直接覆写对应 `src/data/resources/*.json` 源文件以便手动执行 `git diff` / `git commit`。生产构建自动剔除所有维护入口与接口，线上绝对只读。",
      },
    ],
    tipsOrLimits: [
      "纯内存零持久化：绝不读写 localStorage、sessionStorage 或 IndexedDB，也不请求任何第三方 Favicon 接口。",
      "手动合入数据维护流程：导入 HTML 仅在内存中完成解析与合并去重，不直接写入浏览器存储；请复制或下载生成的 <scope-id>.json 文件手动放入 src/data/resources/ 并在 index.ts 注册。",
      "本地开发编辑边界：受限维护模式与本地源文件覆写仅在本地开发环境（`import.meta.env.DEV`）生效，线上生产环境绝对只读。",
      "协议安全过滤：仅保留无凭据的 http:// 与 https:// 链接，自动过滤 javascript:、chrome://、data: 等非安全协议。",
    ],
    faq: [
      {
        q: "如何将新的 Chrome 书签正式录入系统资源库？",
        a: "点击「导入 HTML 解析」上传 .html 文件，选择「合并到现有使用范围」或「生成独立新使用范围」，确认差异统计后下载 .json 文件，手动替换或新增至 src/data/resources/ 并在 index.ts 中注册即可。",
      },
      {
        q: "为什么卡片使用字母配色徽标而不是网站 Favicon？",
        a: "为避免第三方 Favicon 请求导致的隐私泄露、跨域破图和布局抖动，所有徽标均在本地按域名确定性生成，全程零外部网络请求。",
      },
    ],
  },
};
