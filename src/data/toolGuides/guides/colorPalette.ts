import type { LocalizedToolGuide } from "../types";

export const colorPaletteGuide: LocalizedToolGuide = {
  en: {
    toolId: "color-palette",
    module: "design",
    name: "Color Palette",
    summary:
      "Generate, explore on an interactive Color Wheel, convert, preview, and export color palettes with a built-in bidirectional Color Converter, Classic Palettes, Single Colors, Data Builder, and Color Tray.",
    quickStart: [
      "In the unified Palette Generator tab, switch between Palette Mode (left Color Parameter Panel with HEX/RGB inputs and live-gradient HSL sliders) and Color Wheel Mode (left 360° interactive wheel & 9-rule modal)—the right vertical color bars and export panel stay locked in place.",
      "Click any vertical color bar on the right to focus it in the left parameter panel, or use the HEX / RGB / HSL / HSV format toggle to switch displayed values and one-click copy output instantaneously.",
      "In Color Wheel Mode, drag harmony handles, open Compare 9 Rules for live 5-color previews, or switch to Free Pick to add/drag/remove up to 8 independent colors directly on the shared palette.",
      "Switch to Color Converter for bidirectional HEX/RGB/HSL/HSV/CMYK/OKLCH conversion, or browse Classic Palettes & Single Colors and collect up to 16 swatches in the top Color Tray.",
      "Review the live UI preview and WCAG contrast checks below, then copy or download as CSS Variables, Tailwind Config, SCSS, JSON, or a Palette PNG image.",
    ],
    features: [
      {
        title: "Unified Two-Column Generator (Parameter Panel & Color Wheel)",
        description:
          "Both Palette Mode (persistent left HEX/RGB + live-gradient HSL parameter panel with grayscale Hue preservation) and Color Wheel Mode (360° Canvas wheel, 9-rule Color Harmony Modal, Free Pick up to 8 colors) share one live palette state alongside permanently mounted right-column vertical color bars (HEX/RGB/HSL/HSV switcher) and multi-format/PNG export.",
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
          "Collect up to 16 single colors in the top tray (manual HEX add, reorder, Pantone preview, synthesize 2–8 color palettes), or use Data Builder to batch-extract HEX codes and validate structured palette JSON.",
      },
    ],
    shortcuts: [
      {
        keys: "Space",
        action:
          "Randomize unlocked swatches in the Palette Generator tab (when no input or modal is focused)",
      },
      {
        keys: "Arrow Keys / Delete",
        action:
          "Nudge Hue (Left/Right) and Saturation (Up/Down) on a focused Color Wheel handle (hold Shift for larger steps); press Delete/Backspace in Free Pick mode to remove the focused point",
      },
    ],
    tipsOrLimits: [
      "Pure in-memory execution with zero localStorage persistence; refreshing the page resets the current palette and Color Tray.",
      "The Color Tray holds up to 16 deduplicated colors, and palette synthesis accepts 2 to 8 colors.",
      "All color math, Color Wheel rendering, WCAG contrast calculations, and PNG palette image rendering run locally in the browser.",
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
      "集配色生成、交互式色轮配色、全格式双向色彩转换、经典色卡库、单色库、色卡数据构建器与单色暂存条于一体的本地配色工作台。",
    quickStart: [
      "在统一的「配色生成」左右双栏工作台内自由切换「色板模式」（左侧常驻 HEX/RGB 输入与动态渐变 HSL 参数面板）与「色轮模式」（左侧 360° 色轮与 9 模式图鉴），右侧竖向颜色条与多格式导出区恒定不动。",
      "点击右侧任意竖向颜色条即可在左侧面板精调该色参数，或通过右上角 HEX / RGB / HSL / HSV 格式切换按钮一键切换展示与复制格式。",
      "在色轮模式下可拖拽和谐点、打开「规则图鉴 (9)」对比实时 5 色效果，或切至「自由多点」直接在共享色盘上增删改最多 8 个颜色。",
      "切换至「色彩转换」可在六大色彩空间双向转换；浏览「经典色卡」或「单色库」可将单色暂存至顶部「单色暂存条」（最多 16 色）并一键合成配色。",
      "实时查看下方 UI 预览与 WCAG 对比度结果，并在右侧导出区复制或下载 CSS 变量、Tailwind 配置、SCSS、JSON 或高清 PNG 色卡图片。",
    ],
    features: [
      {
        title: "统一左右双栏生成工作台（参数面板 & 交互色轮）",
        description:
          "色板模式（左侧常驻 HEX/RGB 输入与实时渐变 HSL 滑块，含灰阶色相保留机制）与色轮模式（360° 交互色轮、9 规则图鉴弹窗、最多 8 色自由多点）共享单一数据源；右侧恒定展示竖向颜色条（HEX/RGB/HSL/HSV 一键切换与复制）及紧邻其下的多格式/PNG 导出区，底部联动 UI 预览与 WCAG 检查。",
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
          "顶部单色暂存条支持跨视图暂存最多 16 个颜色（手动添加、排序、Pantone 预览、合成 2–8 色方案）；「数据构建」面板支持批量提取 HEX 并生成符合规范的色卡 JSON。",
      },
    ],
    shortcuts: [
      {
        keys: "Space",
        action: "在「配色生成」视图且未聚焦输入框/弹窗时，随机刷新未锁定的色块",
      },
      {
        keys: "方向键 / Delete",
        action: "在「色轮配色」聚焦色点时微调色相（左/右）与饱和度（上/下），按住 Shift 步进更大；自由多点模式下按 Delete/Backspace 可移除当前聚焦色点",
      },
    ],
    tipsOrLimits: [
      "纯内存运行，不写入 localStorage；刷新或关闭页面会重置当前配色与单色暂存条。",
      "单色暂存条最多保存 16 个去重颜色，由暂存条合成配色方案支持 2–8 个颜色。",
      "所有色彩计算、色轮渲染、WCAG 对比度评估与 PNG 色卡导出均在浏览器本地完成，不上传任何数据。",
    ],
    faq: [
      {
        q: "如何跨经典色卡和单色库自由组合一套新配色？",
        a: "在任意视图中将心仪的单色加入顶部「单色暂存条」，调整顺序后点击「合成配色」即可直接载入主画板编辑和导出。",
      },
    ],
  },
};
