import type { LocalizedToolGuide } from "../types";

export const gradientStudioGuide: LocalizedToolGuide = {
  en: {
    toolId: "gradient-studio",
    module: "design",
    name: "Gradient Studio",
    summary:
      "Design Linear, Radial, Conic, and interactive Mesh gradients with Grainy noise texture, Gradient Text, live Website Hero preview, multi-aspect PNG wallpaper export, CSS / Tailwind / React code generation, and two-way Color Palette integration.",
    quickStart: [
      "Pick a mode in the top toolbar: Basic (Linear / Radial / Conic), Mesh (layered radial nodes), or Gradient Text.",
      "Edit stops or mesh nodes in the left control panel using native color pickers, HEX input, EyeDropper (when supported), or the shared Single Color Tray strip; in Mesh mode, drag numbered handles directly on the canvas.",
      "Toggle Grain / Noise texture to eliminate color banding, or click any of the 10 curated presets (or Random) for instant inspiration.",
      "Switch the right canvas between Clean Canvas, Website Hero (click text to edit and inspect live WCAG contrast), and Wallpaper (16:9, 4K, 9:16, 1:1, 3:4) to download or copy crisp PNG wallpapers.",
      "Copy ready-to-use CSS, Tailwind, or React (TSX) code from the fixed-height Quick Export panel, or use Import Palette / Send to Color Palette for seamless round-tripping.",
    ],
    features: [
      {
        title: "Basic, Mesh & Gradient Text Modes",
        description:
          "Supports 2–8 stops for Linear, Radial, and Conic gradients, 3–6 draggable radial Mesh nodes with independent X / Y / Spread controls, and background-clip Gradient Text with customizable copy, size, weight, angle, and dark/light backdrop.",
      },
      {
        title: "Grainy / Noise Texture & Zero-Banding Export",
        description:
          "Uses an inline SVG fractalNoise overlay with mix-blend-mode for real-time preview and CSS/React code export, paired with offscreen Canvas noise tiling so exported PNG wallpapers retain authentic film grain.",
      },
      {
        title: "Website Hero Preview & Multi-Aspect PNG Wallpapers",
        description:
          "Test real editable Hero headlines against your gradient with a live WCAG 2.1 average contrast badge, or export native Canvas PNG wallpapers at 16:9 (1920×1080), 4K (3840×2160), 9:16 (1080×1920), 1:1 (1440×1440), and 3:4 (1440×1920).",
      },
      {
        title: "Bidirectional Color Palette & Color Tray Linkage",
        description:
          "Import palettes directly from the Classic Palettes library, session favorites, the shared Single Color Tray, or your recent Color Palette board—and send deduplicated gradient colors back to Color Palette (automatically switching it to Custom mode to prevent overwrite).",
      },
    ],
    tipsOrLimits: [
      "Pure in-memory execution with zero localStorage persistence; refreshing the page resets the active gradient, session favorites, and shared Color Tray.",
      "All CSS/Tailwind/React code generation, WCAG contrast checks, and 4K Canvas PNG rendering run strictly locally in your browser with no uploads.",
      "EyeDropper screen sampling and Clipboard PNG image copy depend on browser support (Chromium-based browsers on secure contexts).",
    ],
    faq: [
      {
        q: "How do I bring a palette from Color Palette into Gradient Studio?",
        a: "Click the Gradient button in Color Palette's swatch toolbar or 'Edit in Gradient Studio' inside the Palette Detail modal's Gradients tab, or open Import Palette inside Gradient Studio.",
      },
      {
        q: "Will sending gradient colors back to Color Palette overwrite my colors with a harmony rule?",
        a: "No. Sending colors back automatically switches Color Palette to Custom mode so your exact deduplicated gradient colors are preserved intact.",
      },
    ],
  },
  "zh-CN": {
    toolId: "gradient-studio",
    module: "design",
    name: "渐变实验室",
    summary:
      "集基础渐变（Linear / Radial / Conic）、可拖拽弥散网格渐变（Mesh）、噪点颗粒质感（Grainy）、渐变文字、网站首屏实景预览、多比例高清壁纸导出与 CSS / Tailwind / React 代码生成于一体的本地视觉工作台，并与配色工具双向打通。",
    quickStart: [
      "在顶部单行工具栏切换「基础渐变」「弥散网格」或「渐变文字」三种模式。",
      "在左侧控制面板增删或编辑色标/弥散节点（支持原生拾色器、HEX 输入、屏幕吸管及共享单色暂存条）；弥散模式下可直接拖拽画布上的圆形控制点实时调整坐标。",
      "开启「噪点颗粒质感 (Grain)」调节强度与细腻度以消除色彩断层，或点击 10 套精选预设与「随机预设」快速获取灵感。",
      "在右侧画布顶部切换「纯净画布」「网站首屏 (Hero)」（点击文案可直接编辑并查看平均对比度 WCAG 徽章）或「壁纸比例」（16:9 / 4K / 9:16 / 1:1 / 3:4）下载或复制高清 PNG 壁纸。",
      "在正下方定高快捷导出区一键复制 CSS / Tailwind / React 代码，或使用「导入配色」「发送到配色工具」与配色工具双向联动。",
    ],
    features: [
      {
        title: "基础渐变、弥散网格与渐变文字三模式",
        description:
          "基础渐变支持 Linear / Radial / Conic（2–8 色标、角度与位置调节、顺序反转）；弥散网格支持 3–6 个可拖拽辐射节点（X / Y / 扩散半径与画布底色）；渐变文字支持实时编辑展示文案、字号、字重、角度与亮/暗底切换。",
      },
      {
        title: "噪点颗粒质感（Grainy / Noise）",
        description:
          "预览与 CSS/React 代码导出采用轻量内联 SVG fractalNoise Data URI 叠加 mix-blend-mode；Canvas 壁纸导出通过离屏噪点像素纹理合成，确保导出的高清 PNG 真实保留颗粒质感。",
      },
      {
        title: "网站首屏实景预览与多比例高清壁纸导出",
        description:
          "内置可编辑文案的 Hero 首屏模板并复用 WCAG 2.1 对比度算法实时给出可读性参考；原生 Canvas 2D 支持导出 16:9（1920×1080）、4K（3840×2160）、9:16（1080×1920）、1:1（1440×1440）与 3:4（1440×1920）高清 PNG 壁纸并支持复制图片到剪贴板。",
      },
      {
        title: "与「配色工具」及单色暂存条双向打通",
        description:
          "支持在「导入配色」弹窗中直接套用经典色卡库、会话收藏与最近配色画板；支持读写全局共享单色暂存条；点击「发送到配色工具」可将去重后的渐变色组回流至配色工具并自动切为自定义规则防覆盖。",
      },
    ],
    tipsOrLimits: [
      "纯内存运行，不写入 localStorage；刷新或关闭页面后当前渐变、会话收藏与共享单色暂存条均会重置。",
      "所有渐变计算、WCAG 对比度评估、代码生成与 4K Canvas 壁纸渲染均在浏览器本地完成，不上传任何数据。",
      "屏幕吸管（EyeDropper）与复制 PNG 图片到剪贴板依赖浏览器原生能力支持（建议使用安全上下文下的现代 Chromium 内核浏览器）。",
    ],
    faq: [
      {
        q: "如何将配色工具中的色板直接带入渐变实验室？",
        a: "可在配色工具色盘工具栏点击「生成渐变」，或在色卡详情弹窗「过渡与渐变」Tab 中点击「在渐变实验室中深度编辑」，也可在渐变实验室内点击「导入配色」直接选取。",
      },
      {
        q: "从渐变实验室发送到配色工具后，颜色会被和谐规则覆盖吗？",
        a: "不会。回流至配色工具时会自动将色轮规则切换为自定义模式（CUSTOM），完整保留渐变中的去重色组。",
      },
    ],
  },
};
