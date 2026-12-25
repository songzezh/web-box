import type { LocalizedToolGuide } from "../types";

export const fontStudioGuide: LocalizedToolGuide = {
  en: {
    toolId: "font-studio",
    module: "design",
    name: "Font Studio",
    summary:
      "Pure in-memory local font studio for folders and individual TTF/OTF/WOFF/WOFF2 files: nested directory tree with instant font-studio.meta.json indexing & chunked verification, LRU lazy parsing, Variable Font axes & OpenType features, paginated CJK glyph map, Bezier vector inspector with SVG export, and Typography Lab handoff.",
    quickStart: [
      "Click Open Folder (or drag a font folder) to build a pruned nested directory tree, or click Open Files (or drag individual .ttf/.otf/.woff/.woff2 files) to inspect single/multiple fonts directly.",
      "If the folder contains a root font-studio.meta.json file, Font Studio renders the tree immediately and verifies real files in chunks in the background; click Export Metadata to save an updated font-studio.meta.json for instant loading next time.",
      "Use the left Files tab (with search filter, Expand/Collapse All, and ↑/↓ arrow keys) to browse and lazily parse fonts on demand, or switch to the Inspector tab for metadata, vertical metrics, Variable Axes sliders, and OpenType feature pills.",
      "Switch across Live Tester & Waterfall, paginated Glyphs, Vector Inspector (GlyphCanvas with guidelines, Advance Width rulers, On-curve/Off-curve Bezier handles, and SVG copy/download), and Metadata Tables.",
      "Click Try in Typography to pin the active FontFace in memory and test it immediately across the 9-level type scale, Editorial, and UI specimens in /design/typography.",
    ],
    features: [
      {
        title: "Folder & Single-File Dual Mode + LRU Lazy Loading",
        description:
          "Supports showDirectoryPicker, webkitdirectory fallback, folder drag-and-drop (webkitGetAsEntry), and multi-file selection. Empty directories are pruned automatically; tree nodes strictly display exact filenames in natural order (folders first) with minimal VF and sync dots. Clicking or navigating with ↑/↓ parses fonts lazily and caches up to 12 FontFace instances via an LRU cache that automatically releases unused memory from document.fonts.",
      },
      {
        title: "font-studio.meta.json Instant Indexing & Chunked Verification",
        description:
          "Detects root font-studio.meta.json to render the directory tree instantly, then reconciles real files in non-blocking chunks by relativePath, fileSize, and lastModified (flagging added, modified, and missing entries). Browsing fonts enriches cached summaries in memory for one-click Export Metadata.",
      },
      {
        title:
          "Variable Font Axes, OpenType Features & Paginated CJK Glyph Map",
        description:
          "Auto-detects fvar axes (wght, wdth, slnt, opsz) and GSUB/GPOS features (liga, kern, tnum, smcp, zero) for live text testing and 12–48px waterfalls. Paginates lightweight glyph headers so 20,000+ glyph CJK fonts stay smooth.",
      },
      {
        title: "Standalone GlyphCanvas Vector Inspector & Typography Handoff",
        description:
          "Renders exact font-space outlines, Ascender/Cap Height/x-Height/Baseline/Descender guidelines, LSB/RSB/Advance Width rulers, and On-curve/Off-curve Bezier anchors with one-click SVG Path copy or standalone .svg download. Try in Typography pins the active FontFace and hands it off purely via location.state.",
      },
    ],
    shortcuts: [
      {
        keys: "↑ / ↓",
        action: "Navigate to previous / next visible font in the Files tree",
      },
    ],
    tipsOrLimits: [
      "Strictly pure in-memory execution: fonts and metadata indexes are never uploaded to any server and never written to localStorage, sessionStorage, or IndexedDB.",
      "Default file size safety limit is 50 MB per font file; LRU cache retains up to 12 parsed FontFace instances in document.fonts.",
      "WOFF2 files use Brotli compression: browser-native FontFace live testing and Try in Typography work normally (not treated as a load error), while binary table inspection and vector outlines require .ttf, .otf, or .woff.",
      "Corrupted, oversized (>50 MB), or spoofed-extension font files are flagged with a warning icon directly on the corresponding Files tree node (hover to see the exact reason), clear previous font data immediately, and offer a Retry Load button without affecting other fonts.",
    ],
    faq: [
      {
        q: "How does font-studio.meta.json speed up large font libraries?",
        a: "After scanning a folder, click Export Metadata and save font-studio.meta.json into that folder's root directory. Next time you open the folder, Font Studio renders the full tree and cached family summaries instantly while verifying real files in chunks in the background.",
      },
      {
        q: "Why does a .woff2 font work in Live Tester but not show vector outlines?",
        a: "To keep the bundle lightweight, Font Studio relies on the browser's native FontFace API to decode WOFF2 for live text testing and Typography handoff, while .ttf, .otf, and .woff files unlock full binary table and Bezier outline inspection.",
      },
    ],
  },
  "zh-CN": {
    toolId: "font-studio",
    module: "design",
    name: "字体工坊",
    summary:
      "支持文件夹与单/多文件双模式的纯本地内存字体工作台：提供递归目录树与 font-studio.meta.json 秒开索引/后台分段校验、LRU 懒加载缓存、左栏文件树/属性双 Tab、可变轴与 OpenType 特性调试、分页 CJK 字形表、单字矢量画布（GlyphCanvas）与 SVG 导出，以及与 Typography 的纯内存联动。",
    quickStart: [
      "点击顶部「打开文件夹」（或直接拖入字体文件夹）自动构建剔除空目录的嵌套文件树；也可点击「打开文件」或拖入单个/多个 .ttf / .otf / .woff / .woff2 文件直接检视。",
      "若目录根路径存在 font-studio.meta.json，工具将立即秒开渲染目录树并在后台分段校验真实文件；首次扫描或检测到增删变更后，点击「导出元数据」下载最新 JSON 放回目录根路径供下次秒开。",
      "在左侧「文件树」Tab 中支持实时搜索（自动展开命中分支）、全部展开/折叠及键盘 ↑/↓ 方向键按需懒加载切换字体；切至「属性与轴」Tab 可查看元数据、UPM 度量、可变轴滑块与 OpenType 特性开关。",
      "在右侧主舞台切换「实时测试」（含 12–48px 瀑布流）、「字形表」（Unicode 区块与分页检索）、「矢量检视」（GlyphCanvas 四线基准线、Advance Width、贝塞尔锚点与一键复制/下载 SVG）与「元数据表」。",
      "点击顶部「在 Typography 中试用」锁定当前内存 FontFace 实例并跳转至 /design/typography，直接在 9 级字阶、长文与 UI 实景中测试该本地字体。",
    ],
    features: [
      {
        title: "文件夹/单文件双模式 + LRU 懒加载内存缓存",
        description:
          "统一适配 showDirectoryPicker、webkitdirectory 回退、文件夹拖拽（webkitGetAsEntry）与多文件选择，自动修剪不含字体的空目录；目录树节点严格以真实文件名（自然排序、文件夹优先）作为唯一主展示文本，右侧仅保留极简同步微点与可变字体 VF 小标；点击或键盘切换时按需读取解析，LRU 缓存最多保留 12 个已解析实例，超限时自动从 document.fonts 释放最久未用字体。",
      },
      {
        title: "font-studio.meta.json 秒开索引与后台分段校验",
        description:
          "优先读取根目录 font-studio.meta.json 秒开渲染目录树，随后按批次让出主线程分段比对真实文件的 relativePath、fileSize 与 lastModified（标记新增/变更/缺失且支持取消）；浏览过程中自动回填解析摘要并支持一键导出最新元数据文件。",
      },
      {
        title: "可变字体轴、OpenType 特性与分页 CJK 字形表",
        description:
          "自动识别 fvar 可变轴生成带重置功能的实时滑块，提取 GSUB/GPOS 特性渲染为交互开关胶囊；字形表采用轻量摘要分页与按需解析，确保数万字 CJK 大字库流畅不卡顿。",
      },
      {
        title: "独立矢量画布（GlyphCanvas）与 Typography 纯内存联动",
        description:
          "精确绘制单字轮廓、Ascender/Cap Height/x-Height/Baseline/Descender 四线基准线、LSB/RSB/Advance Width 标尺及 On-curve/Off-curve 贝塞尔控制手柄，支持复制 SVG Path 与下载独立 .svg；点击「在 Typography 中试用」经 location.state 纯内存透传字体。",
      },
    ],
    shortcuts: [
      {
        keys: "↑ / ↓",
        action: "在左侧文件树中快速切换上一款 / 下一款字体并按需懒加载",
      },
    ],
    tipsOrLimits: [
      "严格纯内存零持久化：字体与元数据索引仅在浏览器内存中处理，严禁上传服务器，不向 localStorage、sessionStorage 或 IndexedDB 写入任何数据。",
      "单字体文件默认安全阈值 50 MB；LRU 缓存上限 12 个已解析 FontFace 实例（跳转 Typography 试用中的字体受保护不被自动淘汰）。",
      "WOFF2 采用 Brotli 压缩，未内置解压器时仍可通过原生 FontFace 正常使用「实时测试」与「在 Typography 中试用」（属于正常降级，不标为加载异常），检视二进制表与单字矢量轮廓请使用 .ttf / .otf / .woff。",
      "若遇到损坏、伪造后缀或超过 50 MB 上限的异常字体，左侧文件树对应节点将直接显示警告图标（悬停可查看具体原因），选中时立即清空旧数据、禁用「在 Typography 中试用」并提供「重试加载」按钮，绝不影响其他正常字体。",
    ],
    faq: [
      {
        q: "font-studio.meta.json 如何加速大型字体目录加载？",
        a: "首次扫描文件夹后点击「导出元数据」，将下载的 font-studio.meta.json 放入该字体目录根路径。下次打开同一目录时，字体工坊会立即读取该索引秒开目录树与已知家族摘要，并在后台分段核对文件增删与变更。",
      },
      {
        q: "为什么拖入 .woff2 字体后可以实时预览文本，但无法查看矢量轮廓？",
        a: "为保持前端体积轻量，一期未内置 WOFF2 Brotli 解压器；浏览器仍会通过原生 FontFace API 正常渲染文本测试台并支持跳转 Typography 试用。如需查看二进制表与单字贝塞尔锚点，请使用 .ttf、.otf 或 .woff 文件。",
      },
    ],
  },
};
