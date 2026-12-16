import type { LocalizedToolGuide } from "../types";

export const colorPaletteGuide: LocalizedToolGuide = {
  en: {
    toolId: "color-palette",
    module: "design",
    name: "Color Palette",
    summary:
      "Generate, explore on an interactive Color Wheel, convert, preview, and export color palettes with a built-in bidirectional Color Converter, Classic Palettes, Single Colors, Data Builder, and Color Tray.",
    quickStart: [
      "In the streamlined Palette Generator tab (with the top Color Tray hidden for extra workspace), switch between Palette Mode (left Color Parameter Panel) and Color Wheel Mode (left 360° wheel & 9-rule modal) while the right swatch rail and quick export stay locked in place.",
      "Click any swatch column (wide screens) or strip (narrow screens) to focus it, switch between HEX / RGB / HSL / HSV display formats, drag to reorder, or copy/lock/remove with the hover icon bar.",
      "Copy CSS, Tailwind, SCSS, or JSON snippets directly from the fixed-height Compact Quick Export box right below the swatches without any layout shift.",
      "Click Palette Details (or More Export) to open the shared detail modal for full color values, multi-stop gradients, live UI preview, WCAG 2.1 contrast pairings, and high-res PNG export—or click Gradient to open your palette directly in Gradient Studio.",
      "Switch to Color Converter, Classic Palettes, Single Colors, or Data Builder—the top Color Tray appears in those views to collect up to 16 colors and synthesize palettes back into the Generator.",
    ],
    features: [
      {
        title: "Unified Two-Column Generator & Minimalist Swatch Rail",
        description:
          "Palette Mode (HEX/RGB inputs + live-gradient HSL sliders with grayscale Hue preservation) and Color Wheel Mode (360° Canvas wheel, 9-rule Color Harmony Modal, Free Pick up to 8 colors) share one live state alongside a responsive swatch rail (vertical columns on wide screens, horizontal strips on narrow screens) and a fixed-height Quick Export box.",
      },
      {
        title: "Shared Palette Detail Modal (UI Preview, WCAG & PNG Export)",
        description:
          "Keeps the Generator canvas focused and clutter-free while opening the full detail modal on demand for complete color values, transition gradients, live UI preview, WCAG 2.1 pairings, and 2x PNG card export (editorial full-bleed poster Standard layout + Primary BG layout).",
      },
      {
        title: "Bidirectional Color Converter",
        description:
          "Real-time conversion between HEX, RGB, HSL, HSV, CMYK, and OKLCH with opacity (Alpha) control, one-click copy, and direct send to the Palette Editor or Color Tray.",
      },
      {
        title: "Classic Palettes, Single Colors, Color Tray, Data Builder & Gradient Studio Linkage",
        description:
          "Browse curated classic palettes and Pantone-style single colors, collect up to 16 swatches in the cross-view Color Tray (shared live with Gradient Studio) to synthesize 2–8 color palettes, send any board or classic palette straight to Gradient Studio, or validate structured JSON in Data Builder.",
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
      "在精简后的「配色生成」左右双栏工作台内（自动隐藏顶部单色暂存条以释放空间），自由切换「色板模式」（左侧常驻参数面板）与「色轮模式」（左侧 360° 交互色轮与 9 规则图鉴），右侧色盘与快捷导出区恒定不动。",
      "宽屏下色盘呈纵向色柱从左到右排列（窄屏自动转为横向色条堆叠）；点击色块聚焦调色，支持 HEX / RGB / HSL / HSV 切换、拖拽排序及悬停快捷图标（复制、锁定、删除）。",
      "在色盘正下方的定高「缩略快捷导出」区一键切换并复制 CSS、Tailwind、SCSS 或 JSON 代码，零布局抖动。",
      "点击「色卡详情」或「更多导出」复用详情弹窗查看完整色值、渐变过渡、实时 UI 预览、WCAG 2.1 对比度与高清 PNG 导出；点击「生成渐变」可将当前色板一键发送至渐变实验室深度编辑。",
      "切换至「色彩转换」「经典色卡」「单色库」或「录入色卡」时，顶部「单色暂存条」（最多 16 色）自动展示，支持跨视图收集并合成配色回填至生成器。",
    ],
    features: [
      {
        title: "统一左右双栏生成工作台与极简响应式色盘",
        description:
          "色板模式（左侧 HEX/RGB 输入与动态渐变 HSL 滑块，含灰阶色相保留）与色轮模式（360° 色轮、9 规则图鉴弹窗、最多 8 色自由多点）共享单一数据源；右侧恒定呈现极简响应式色盘（宽屏纵向色柱 / 窄屏横向色条、支持拖拽排序与四格式切换）及定高缩略快捷导出区。",
      },
      {
        title: "复用色卡详情弹窗（UI 预览、WCAG 与高清 PNG 导出）",
        description:
          "设计模式主画布聚焦调色与高频复制，移除冗长下铺区块；点击「色卡详情」或「更多导出」即刻在固定尺寸弹窗内查看完整色值、渐变过渡、实时 UI 预览、WCAG 2.1 配对检查与 2x 高清 PNG 色卡导出（含杂志海报风通栏色带「极简标准」与「主色背景」双版式）。",
      },
      {
        title: "双向全格式色彩转换",
        description:
          "支持 HEX、RGB、HSL、HSV、CMYK、OKLCH 六种格式双向解析与实时联动，附带 Alpha 透明度调节及一键同步至主画板或暂存条。",
      },
      {
        title: "经典色卡库、单色库、单色暂存条、录入色卡与渐变实验室联动",
        description:
          "内置经典配色库与 Pantone 风格单色库；非设计视图顶部提供与渐变实验室共享的跨视图单色暂存条（最多 16 色，支持合成 2–8 色方案）；支持从主色盘或详情弹窗一键发送至渐变实验室，也支持接收渐变实验室回流色组（自动切为自定义规则防覆盖）。",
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
