import type { LocalizedToolGuide } from "../types";

export const fontStudioGuide: LocalizedToolGuide = {
  en: {
    toolId: "font-studio",
    module: "design",
    name: "Font Studio",
    summary:
      "Pure in-memory local font inspector for TTF, OTF, WOFF, and WOFF2 files: inspect binary metadata & metrics, tune Variable Font axes & OpenType features live, browse paginated CJK glyph maps, inspect Bezier vector outlines & guidelines with SVG export, and test fonts directly in Typography Lab.",
    quickStart: [
      "Drag and drop one or more local .ttf, .otf, .woff, or .woff2 font files anywhere onto the window (or click Open Font) to load them into browser memory.",
      "Switch between multiple loaded fonts in the top pill bar to compare family metadata, vertical metrics (UPM), Variable Font axes, and OpenType features.",
      "Test custom CJK/Latin/numeric copy in Live Tester & Waterfall while adjusting font size (12–120px), line-height, tracking, variable axes sliders, and OpenType feature pills.",
      "Open the Glyphs tab to filter by Unicode block or search by character, U+XXXX codepoint, or glyph name; click any glyph to open the Inspector vector canvas.",
      "Inspect guidelines (Ascender, Cap Height, x-Height, Baseline, Descender, Advance Width) and On-curve/Off-curve Bezier anchors, copy/download the single-glyph SVG, or click Try in Typography to test the font across the 9-level type scale.",
    ],
    features: [
      {
        title: "Multi-Font Local Loading & Binary Table Parsing",
        description:
          "Loads multiple local fonts simultaneously via the native browser FontFace API and parses name, OS/2, head, and hhea tables with one-click JSON summary copy. Closing a font pill releases its FontFace instance from document.fonts.",
      },
      {
        title: "Variable Font Axes & OpenType Features",
        description:
          "Automatically detects fvar axes (such as wght, wdth, slnt, opsz) to generate real-time sliders with one-click reset, and lists GSUB/GPOS features (liga, kern, tnum, smcp, zero, etc.) as interactive toggle pills.",
      },
      {
        title:
          "Paginated CJK-Friendly Glyph Map & Vector Inspector (GlyphCanvas)",
        description:
          "Paginates lightweight glyph headers and lazily parses vector outlines on demand so 20,000+ glyph CJK fonts stay responsive. GlyphCanvas renders exact font-space outlines, metric guidelines, LSB/RSB/Advance Width rulers, On-curve/Off-curve Bezier handles, and one-click SVG Path copy or standalone .svg download.",
      },
      {
        title: "Pure In-Memory Handoff to Typography Lab",
        description:
          "Click Try in Typography to pass the active in-memory FontFace family name to /design/typography via location.state and immediately preview your local font across 9-level type scales, Editorial, and UI specimens.",
      },
    ],
    tipsOrLimits: [
      "Strictly pure in-memory execution: fonts are never uploaded to any server and never written to localStorage, sessionStorage, or IndexedDB. Refreshing the page clears all loaded fonts.",
      "Default file size safety threshold is 50 MB per font file.",
      "WOFF2 files use Brotli compression: native browser FontFace live testing and Try in Typography work normally, while binary table inspection and vector outlines require .ttf, .otf, or .woff.",
    ],
    faq: [
      {
        q: "Why does a .woff2 font work in Live Tester but not show vector outlines?",
        a: "Font Studio keeps its bundle lightweight by not bundling a WOFF2 Brotli decompressor. The browser natively decodes WOFF2 via the FontFace API for live text testing and Typography Lab handoff, while .ttf, .otf, and .woff files unlock full binary table and Bezier outline inspection.",
      },
      {
        q: "How is Font Studio different from Typography?",
        a: "Font Studio focuses on inspecting the font file itself (binary tables, metrics, variable axes, OpenType features, glyph maps, and vector outlines), whereas Typography focuses on modular type scales, fluid clamp(), and multi-scene layout specimens. You can jump from Font Studio to Typography in one click.",
      },
    ],
  },
  "zh-CN": {
    toolId: "font-studio",
    module: "design",
    name: "字体工坊",
    summary:
      "纯浏览器本地内存字体解析与检视工作台：支持拖入多款 TTF/OTF/WOFF/WOFF2 字体，检视二进制元数据与垂直度量、实时调试可变字体轴与 OpenType 特性、分页检索 CJK 大字库字形、放大检视单字矢量轮廓与贝塞尔锚点（支持导出 SVG），并一键联动 Typography 排版实验室试用。",
    quickStart: [
      "将本地 .ttf / .otf / .woff / .woff2 字体文件直接拖入窗口任意位置，或点击顶部「打开字体」多选加载至浏览器内存。",
      "在顶部字体胶囊栏快速切换对比多款字体，在左侧面板查看基础元数据、版权/开源协议、UPM 垂直度量、可变轴与 OpenType 特性。",
      "在「实时测试」视图中输入中/英/日测试文案或切换预设，实时调节字号（12–120px）、行高、字距、可变轴滑块与 OpenType 特性开关，并对照下方字号瀑布流。",
      "切换至「字形表」按 Unicode 区块筛选或搜索字符 / U+XXXX / 字形名，点击任意字形直接进入「矢量检视」画布。",
      "在「矢量检视」中缩放查看四线基准线、Advance Width 与 On-curve/Off-curve 贝塞尔控制手柄，一键复制 SVG Path 或下载单字 SVG；也可点击顶部「在 Typography 中试用」进入排版实景测试。",
    ],
    features: [
      {
        title: "本地多字体内存加载与二进制表解析",
        description:
          "基于浏览器原生 FontFace API 与 opentype.js 解析 name、OS/2、head、hhea 表并支持复制 JSON 摘要；顶部胶囊支持多款字体切换，点击关闭即从 document.fonts 释放对应内存。",
      },
      {
        title: "可变字体轴与 OpenType 特性实时调试",
        description:
          "自动识别 fvar 可变轴（wght、wdth、slnt、opsz 等）生成带默认重置的实时滑块；自动提取 GSUB / GPOS 特性（liga、kern、tnum、smcp、zero 等）渲染为交互胶囊开关。",
      },
      {
        title: "分页 CJK 字形表与单字矢量画布（GlyphCanvas）",
        description:
          "字形表采用分页与按需懒解析策略，加载数万汉字的大字库亦不阻塞主线程；GlyphCanvas 独立画布绘制精确矢量轮廓、Ascender/Cap Height/x-Height/Baseline/Descender 四线基准线、LSB/RSB/Advance Width 标尺及 On-curve/Off-curve 锚点，支持一键复制 SVG Path 与下载独立 .svg。",
      },
      {
        title: "与 Typography 排版实验室纯内存联动",
        description:
          "点击顶部「在 Typography 中试用」通过路由内存态（location.state）透传已注册的 FontFace 家族名至 /design/typography，立即在 9 级字阶、长文与 UI 实景中测试该本地字体。",
      },
    ],
    tipsOrLimits: [
      "严格纯内存零持久化：字体仅在浏览器内存中解析与预览，严禁上传服务器，不向 localStorage、sessionStorage 或 IndexedDB 写入任何数据；刷新页面即清空。",
      "单个字体文件默认安全上限为 50 MB。",
      "WOFF2 采用 Brotli 压缩，未内置解压器时仍可通过原生 FontFace 完成「实时测试」与「在 Typography 中试用」，检视二进制表与单字矢量轮廓请使用 .ttf / .otf / .woff。",
    ],
    faq: [
      {
        q: "为什么拖入 .woff2 字体后可以实时预览文本，但无法查看矢量轮廓？",
        a: "为保持前端体积轻量，一期未内置 WOFF2 Brotli 解压器；浏览器仍会通过原生 FontFace API 正常渲染文本测试台并支持跳转 Typography 试用。如需查看二进制表与单字贝塞尔锚点，请使用 .ttf、.otf 或 .woff 文件。",
      },
      {
        q: "字体工坊（Font Studio）与字体排版实验室（Typography）有什么区别？",
        a: "字体工坊聚焦「字体文件本身」的底层表解析、可变轴、OpenType 特性、字形表与单字矢量轮廓检视；Typography 聚焦字阶比例尺、流式 clamp() 与长文/UI 排版规范。两者可通过顶部「在 Typography 中试用」纯内存无缝衔接。",
      },
    ],
  },
};
