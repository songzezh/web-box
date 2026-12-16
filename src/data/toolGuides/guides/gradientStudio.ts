import type { LocalizedToolGuide } from "../types";

export const gradientStudioGuide: LocalizedToolGuide = {
  en: {
    toolId: "gradient-studio",
    module: "design",
    name: "Gradient Studio",
    summary:
      "Design Linear, Radial, Conic, interactive Mesh, and native WebGL Aurora / Liquid gradients with Grainy noise, Animated Backgrounds, Gradient Text, Website Hero preview, 4K PNG wallpaper export, CSS / Tailwind / React / GLSL code export, and two-way Color Palette linkage.",
    quickStart: [
      "Pick one of 5 modes in the top toolbar: Basic (Linear / Radial / Conic), Mesh (draggable radial nodes), Aurora (WebGL shader curtains), Liquid (WebGL FBM domain warping), or Gradient Text.",
      "Edit stops or mesh nodes in the left panel using color pickers, HEX input, EyeDropper, or the shared Single Color Tray strip; in Aurora/Liquid modes, tune Play/Pause, Flow Speed, Complexity, Scale, and Random Seed in real time.",
      "Toggle Grain / Noise texture (rendered via SVG overlay in CSS modes and natively inside the Fragment Shader in WebGL modes) or apply any of the 17 curated presets.",
      "Switch the right canvas between Clean Canvas, Website Hero (editable headline + live WCAG 2.1 contrast badge), and Wallpaper (16:9, 4K, 9:16, 1:1, 3:4) to download or copy crisp PNG wallpapers (including live WebGL frames).",
      "Copy ready-to-use CSS (with @keyframes when animated), Tailwind, React (including zero-dependency native WebGL React components for Aurora/Liquid), or standalone GLSL Fragment Shader code, or round-trip palettes with Color Palette.",
    ],
    features: [
      {
        title: "Five Modes: Basic, Mesh, WebGL Aurora, WebGL Liquid & Gradient Text",
        description:
          "Combines CSS Linear/Radial/Conic (2–8 stops), draggable radial Mesh (3–6 nodes), zero-dependency native WebGL Aurora & Liquid Fragment Shaders (2–6 colors at 60fps with DPR clamped to 2.0), and background-clip Gradient Text.",
      },
      {
        title: "Animated Backgrounds, Power Saving & Graceful Fallback",
        description:
          "Supports CSS @keyframes flow/breathing animation for Basic & Mesh modes and real-time GPU animation for Aurora & Liquid; respects prefers-reduced-motion on load, auto-pauses when the browser tab is hidden, and falls back smoothly to CSS if WebGL is unavailable.",
      },
      {
        title: "GLSL & Native WebGL React Shader Export + 4K Frame Capture",
        description:
          "Exports standalone GLSL Fragment Shaders with baked vec3 colors and zero-dependency React TSX WebGL components alongside CSS/Tailwind, plus offscreen WebGL PNG wallpaper capture at 16:9, 4K (3840×2160), 9:16, 1:1, and 3:4.",
      },
      {
        title: "Bidirectional Color Palette & Color Tray Linkage",
        description:
          "Import palettes from Classic Palettes, session favorites, the shared Single Color Tray, or your recent Color Palette board—and send deduplicated colors back to Color Palette (automatically switching to Custom mode).",
      },
    ],
    tipsOrLimits: [
      "Pure in-memory execution with zero localStorage persistence; refreshing the page resets the active gradient, session favorites, and shared Color Tray.",
      "All WebGL shaders, GLSL/React/CSS code generation, WCAG checks, and 4K offscreen PNG exports run locally in your browser with no heavy 3D libraries and no uploads.",
      "When your OS enables Reduce Motion (prefers-reduced-motion: reduce), animations start paused by default; you can still click Play manually at any time.",
    ],
    faq: [
      {
        q: "Does Aurora or Liquid mode require Three.js or external GPU libraries?",
        a: "No. Both modes run directly on native WebGL1/WebGL2 Fragment Shaders, and the exported React component is completely self-contained with zero third-party dependencies.",
      },
      {
        q: "How does 4K PNG export work for animated Aurora/Liquid shaders?",
        a: "Clicking Download PNG renders your exact current animation timestamp onto an offscreen WebGL canvas at full target resolution (e.g. 3840×2160), encodes the PNG blob, and immediately releases the offscreen GPU context.",
      },
    ],
  },
  "zh-CN": {
    toolId: "gradient-studio",
    module: "design",
    name: "渐变实验室",
    summary:
      "集基础渐变、可拖拽弥散网格、原生 WebGL 极光（Aurora）与流体（Liquid）着色器、噪点质感、动态背景、渐变文字、首屏实景预览、4K 壁纸导出与 CSS / Tailwind / React / GLSL 代码生成于一体的本地视觉工作台，并与配色工具双向打通。",
    quickStart: [
      "在顶部单行工具栏切换五种模式：「基础渐变」「弥散网格」「极光（WebGL）」「流体（WebGL）」或「渐变文字」。",
      "在左侧控制面板编辑色标/节点（支持拾色器、HEX、屏幕吸管与共享单色暂存条）；极光/流体模式下可实时调节播放/暂停、流动速度、复杂度、纹理缩放与随机相位种子。",
      "开启「噪点颗粒质感 (Grain)」（基础/弥散采用内联 SVG，极光/流体在着色器内实时叠加）或点击 17 套精选预设与「随机预设」快速获取灵感。",
      "在右侧画布顶部切换「纯净画布」「网站首屏 (Hero)」（可编辑文案 + WCAG 2.1 平均对比度徽章）或「壁纸比例」（16:9 / 4K / 9:16 / 1:1 / 3:4）下载或复制当前帧高清 PNG 壁纸。",
      "在正下方定高快捷导出区一键复制 CSS（动态开启时自动附带 @keyframes）、Tailwind、React（极光/流体输出零依赖原生 WebGL 组件）或独立 GLSL 片元着色器代码。",
    ],
    features: [
      {
        title: "五模式合一：基础、弥散、原生 WebGL 极光/流体与渐变文字",
        description:
          "内置 Linear/Radial/Conic 基础渐变（2–8 色标）、可拖拽弥散网格（3–6 节点）、零重型依赖的原生 WebGL 极光与流体片元着色器（2–6 色 60fps 实时渲染，DPR 上限钳制 2.0）以及渐变文字模式。",
      },
      {
        title: "动态背景控制、节能休眠与无 WebGL 优雅降级",
        description:
          "基础/弥散模式支持轻量 CSS 动态循环与速度调节；极光/流体支持实时 GPU 参数调节；初始化遵循系统 prefers-reduced-motion，标签页切后台自动暂停 RAF，无 WebGL 环境自动降级为静态 CSS 渐变预览不报错。",
      },
      {
        title: "GLSL / 原生 WebGL React 组件导出与 4K 静态帧壁纸截取",
        description:
          "定高导出区支持输出自包含 GLSL 片元着色器（内联归一化 vec3 色值）与开箱即用的原生 WebGL React 组件（含上下文清理与缩放监听）；原生离屏 WebGL 渲染支持 16:9 / 4K / 9:16 / 1:1 / 3:4 同步帧高清 PNG 导出并即时释放上下文。",
      },
      {
        title: "与「配色工具」及单色暂存条双向打通",
        description:
          "在「导入配色」弹窗中可直接套用经典色卡库、会话收藏与最近配色画板；实时共享单色暂存条；点击「发送到配色工具」可将去重色组回流至配色工具并自动切为自定义规则防覆盖。",
      },
    ],
    tipsOrLimits: [
      "纯内存运行，不写入 localStorage；刷新或关闭页面后当前渐变、会话收藏与共享单色暂存条均会重置。",
      "所有 WebGL 着色器渲染、代码生成、WCAG 对比度计算与 4K 离屏 PNG 导出均在本地浏览器完成，不引入 Three.js 等重型 3D 库，也不上传任何数据。",
      "若系统开启了「减弱动态效果（prefers-reduced-motion）」，动画默认以暂停状态启动，但仍可随时手动点击播放。",
    ],
    faq: [
      {
        q: "极光和流体模式依赖 Three.js 吗？导出的 React 组件能直接用吗？",
        a: "不依赖任何第三方 3D 库，完全基于原生 WebGL1/WebGL2 编写；导出的 React 组件内建完整着色器编译、ResizeObserver 与卸载清理逻辑，复制即可运行。",
      },
      {
        q: "极光或流体动态画面如何导出 4K 静态 PNG 壁纸？",
        a: "点击「下载 PNG」或「复制图片」时，引擎会按当前播放时间戳与目标分辨率（如 3840×2160）在离屏 WebGL 画布渲染单帧并编码 PNG，完成后立即释放离屏上下文。",
      },
    ],
  },
};
