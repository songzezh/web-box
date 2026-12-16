import type { LocalizedToolGuide } from "../types";

export const colorPaletteGuide: LocalizedToolGuide = {
  en: {
    toolId: "color-palette",
    module: "design",
    name: "Color Palette",
    summary:
      "Generate, convert, preview, and export color palettes with a built-in bidirectional Color Converter, Classic Palettes, Single Colors, Data Builder, and Color Tray.",
    quickStart: [
      "In the Palette Generator tab, pick a base color or enter a HEX/RGB/HSL value and choose a harmony rule (Analogous, Triad, Complementary, etc.).",
      "Adjust swatch count (3–8), lock favorite swatches, press Space to randomize unlocked colors, and fine-tune any swatch with HSL sliders.",
      "Switch to Color Converter to convert colors bidirectionally across HEX, RGB, HSL, HSV, CMYK, and OKLCH with alpha support.",
      "Browse Classic Palettes or Single Colors, save favorite swatches into the top Color Tray (up to 16 colors), or synthesize a new palette directly from tray colors.",
      "Review the live UI preview and WCAG contrast checks, then copy or download as CSS Variables, Tailwind Config, SCSS, JSON, or a Palette PNG image.",
    ],
    features: [
      {
        title: "Palette Generator, UI Preview & WCAG Contrast",
        description:
          "Supports 7 color harmony rules, 3–8 swatches, per-swatch locking, HSL fine-tuning, live UI component preview, WCAG AA/AAA contrast checking, and CSS/Tailwind/SCSS/JSON/PNG export.",
      },
      {
        title: "Bidirectional Color Converter",
        description:
          "Real-time conversion between HEX, RGB, HSL, HSV, CMYK, and OKLCH with opacity (Alpha) control, one-click copy, and direct send to the Palette Editor or Color Tray.",
      },
      {
        title: "Classic Palettes & Single Colors Library",
        description:
          "Browse curated multi-category classic palettes with detail modals and a single-color library with Pantone-style preview cards; apply any palette or color straight to the editor.",
      },
      {
        title: "Color Tray Bar & Data Builder",
        description:
          "Collect up to 16 single colors in the top tray (manual HEX add, reorder, Pantone preview, synthesize 3–8 color palettes), or use Data Builder to batch-extract HEX codes and validate structured palette JSON.",
      },
    ],
    shortcuts: [
      {
        keys: "Space",
        action:
          "Randomize unlocked swatches in the Palette Generator tab (when no input or modal is focused)",
      },
    ],
    tipsOrLimits: [
      "Pure in-memory execution with zero localStorage persistence; refreshing the page resets the current palette and Color Tray.",
      "The Color Tray holds up to 16 deduplicated colors, and palette synthesis accepts 3 to 8 colors.",
      "All color math, WCAG contrast calculations, and PNG palette image rendering run locally in the browser.",
    ],
    faq: [
      {
        q: "How do I combine colors from different classic palettes or single colors?",
        a: "Save individual swatches to the top Color Tray bar from any view, reorder them if needed, and click Synthesize Palette to load them into the Generator.",
      },
    ],
  },
  "zh-CN": {
    toolId: "color-palette",
    module: "design",
    name: "配色工具",
    summary:
      "集配色生成、全格式双向色彩转换、经典色卡库、单色库、色卡数据构建器与单色暂存条于一体的本地配色工作台。",
    quickStart: [
      "在「配色生成」主画板中选择基准色或输入 HEX/RGB/HSL 色值，并选择色彩和谐规则（类似色、三色、互补色等）。",
      "按需增减色块数量（3–8 个）、锁定满意色块，按空格键（Space）随机刷新未锁定色块，并可用 HSL 滑块微调单色。",
      "切换至「色彩转换」标签，可在 HEX、RGB、HSL、HSV、CMYK、OKLCH 间双向实时转换并调节透明度（Alpha）。",
      "浏览「经典色卡」或「单色库」，将喜欢的颜色加入顶部「单色暂存条」（最多 16 色），或一键由暂存色合成新配色方案。",
      "检查实时 UI 预览与 WCAG 对比度结果，最后复制或下载为 CSS 变量、Tailwind 配置、SCSS、JSON 或色卡 PNG 图片。",
    ],
    features: [
      {
        title: "主画板配色生成、UI 预览与 WCAG 检查",
        description:
          "支持 7 种色彩理论规则、3–8 个色块调节、单色锁定、HSL 微调、实时 UI 组件预览、WCAG 对比度检查，以及 CSS / Tailwind / SCSS / JSON / PNG 图片导出。",
      },
      {
        title: "双向全格式色彩转换",
        description:
          "支持 HEX、RGB、HSL、HSV、CMYK、OKLCH 六种格式双向解析与实时联动，附带 Alpha 透明度调节及一键同步至主画板或暂存条。",
      },
      {
        title: "经典色卡库与单色库",
        description:
          "内置多分类经典配色方案与详情弹窗，以及带 Pantone 风格预览弹窗的单色库，支持一键应用到编辑器或收藏至暂存条。",
      },
      {
        title: "单色暂存条与色卡数据构建器",
        description:
          "顶部单色暂存条支持跨视图暂存最多 16 个颜色（手动添加、排序、Pantone 预览、合成 3–8 色方案）；「数据构建」面板支持批量提取 HEX 并生成符合规范的色卡 JSON。",
      },
    ],
    shortcuts: [
      {
        keys: "Space",
        action: "在「配色生成」视图且未聚焦输入框/弹窗时，随机刷新未锁定的色块",
      },
    ],
    tipsOrLimits: [
      "纯内存运行，不写入 localStorage；刷新或关闭页面会重置当前配色与单色暂存条。",
      "单色暂存条最多保存 16 个去重颜色，由暂存条合成配色方案支持 3–8 个颜色。",
      "所有色彩计算、WCAG 对比度评估与 PNG 色卡导出均在浏览器本地完成，不上传任何数据。",
    ],
    faq: [
      {
        q: "如何跨经典色卡和单色库自由组合一套新配色？",
        a: "在任意视图中将心仪的单色加入顶部「单色暂存条」，调整顺序后点击「合成配色」即可直接载入主画板编辑和导出。",
      },
    ],
  },
};
