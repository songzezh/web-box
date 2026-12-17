import type { LocalizedToolGuide } from "../types";

export const gradientStudioGuide: LocalizedToolGuide = {
  en: {
    toolId: "gradient-studio",
    module: "design",
    name: "Gradient Studio",
    summary:
      "Design Linear, Radial, Conic, draggable Mesh, and native WebGL Aurora / Liquid gradients with Grainy noise, Zoom, real-world scenes (Hero / Glass / App / Poster) + Overlay scrim, Fullscreen preview, URL sharing, Copy for AI, standalone HTML, native WebM video recording, and 4K PNG export.",
    quickStart: [
      "Pick one of 5 modes in the top toolbar: Basic, Mesh, Aurora (WebGL), Liquid (WebGL), or Gradient Text—or click Copy link / Copy for AI / Import Palette / Send to Color Palette.",
      "Edit colors in the left sidebar's compact single-row swatch strip (click any swatch to focus its picker, HEX, tray save, and stop/mesh sliders without long vertical scrolling), and switch between the Parameters and Code & Export tabs.",
      "Tune Play/Pause, Flow Speed, Complexity, Scale, Zoom (100%–300%), Color Mix (0%–100% between preset & custom colors), Random Seed, and Grain / Noise texture, or browse, search, and filter pure-gradient preview swatches in the dedicated right-hand Presets sidebar (hover for preset names; slide-over drawer on tablets).",
      "Preview in the expanded center stage across Clean Canvas, Hero, Wallpaper, Glass Card, Refractive Droplet, 3D Dev Pass Ticket, App Preview, or Poster (with ResizeObserver dynamic More overflow and bottom 16:9 / 1:1 / 4:5 / 9:16 / 4K aspect bar), or click Full screen ↗.",
      "Switch to the left Code & Export tab for the unified Download PNG / Copy Image controls (with HD/4K and optional Include scene in PNG), native 5s/10s WebM recording, Copy for AI, and single-entry Copy Code across CSS, Tailwind, React (native WebGL), GLSL, and standalone HTML.",
    ],
    features: [
      {
        title: "Five Modes + Semantic Roles & WebGL Zoom",
        description:
          "Supports Basic (Linear/Radial/Conic), draggable Mesh (canvas handles are hidden by default for a clean preview and can be toggled on demand), zero-dependency WebGL Aurora & Liquid shaders (with Shadows/Midtones/Highlights color labels and 100%–300% center Zoom), and Gradient Text.",
      },
      {
        title: "Extended Real-World Scenes (3D Pass & Interactive Phone), Dynamic Overflow Bar & Fullscreen",
        description:
          "Switch seamlessly across Clean, Hero, Wallpaper, Glass Card, transparent refractive Droplet (with organic hover morph, specular highlights, and optional centered copy), interactive 3D Dev Pass Ticket, realistic App Phone Mockup (live gradient screen, hover/tap Lock Screen ↔ Home Screen transition, glass sheen, physical side buttons, and expandable Dynamic Island music capsule synced with Title/Subtitle), and Poster; the scene bar auto-overflows into an accessible custom More menu only when width is constrained, with 0%–75% Overlay scrim and native Fullscreen.",
      },
      {
        title: "Base64URL Link Sharing & Exact-Frame Copy for AI",
        description:
          "Click Copy link to encode your mode, colors, mix, grain, zoom, ratio (0–3), paused state, and exact 4-decimal animation timestamp into a compact UTF-8 safe ?edit=<base64url> link, or click Copy for AI to generate a 5-section integration prompt with matching initialTime/paused React component defaults and exclusive-create (wx) safety rules.",
      },
      {
        title: "HTML Single-File, Native WebM Video & Scene-Aware 4K PNG",
        description:
          "Download zero-dependency standalone .html files, record 5s/10s 30fps WebM videos directly from WebGL via native MediaRecorder (no FFmpeg.wasm), export 4K PNG wallpapers with optional Include scene in PNG compositing, and round-trip palettes with Color Palette.",
      },
    ],
    tipsOrLimits: [
      "Pure in-memory execution with zero localStorage persistence; use Copy link to bookmark or share a gradient via URL query parameters.",
      "All WebGL rendering, GLSL/HTML/React export, 4K PNG compositing, and WebM video recording run locally in your browser with no heavy third-party libraries and no uploads.",
      "Native WebM video recording relies on browser support for MediaRecorder and canvas.captureStream (disabled with a tooltip on unsupported browsers).",
    ],
    faq: [
      {
        q: "How do I share my exact gradient with teammates?",
        a: "Click Copy link in the top toolbar to copy a compact URL encoding your mode, colors, grain, zoom, shader params, and scene. Opening the link restores the exact canvas, and malformed URL params safely fall back to defaults.",
      },
      {
        q: "Can exported PNG wallpapers include my Hero, Glass, Droplet, 3D Pass, App, or Poster UI?",
        a: "Yes. Switch to any real-world scene (Hero, Glass, Droplet, 3D Pass, App, or Poster), switch the left sidebar to the Code & Export tab, check Include scene in PNG, and click Download PNG.",
      },
    ],
  },
  "zh-CN": {
    toolId: "gradient-studio",
    module: "design",
    name: "渐变实验室",
    summary:
      "集基础渐变、可拖拽弥散网格、原生 WebGL 极光/流体着色器、画面缩放（Zoom）、多场景实景预览（首屏/毛玻璃/App/海报）与 Overlay 遮罩、全屏沉浸预览、URL 参数分享、Copy for AI、单文件 HTML、原生 WebM 视频录制与含实景 4K PNG 导出于一体的本地视觉工作台。",
    quickStart: [
      "在顶部单行工具栏切换五种模式（基础 / 弥散 / 极光 / 流体 / 渐变文字），或使用「复制链接」「Copy for AI」「导入配色」「发送到配色工具」。",
      "在左边栏顶部切换「参数调整 | 代码与下载」：单行缩略色块条集中展示全部颜色，点击任意色块仅在下方聚焦展开该单色的拾色器、HEX、暂存与专属滑块。",
      "实时调节播放/暂停、流动速度、复杂度、纹理缩放、Zoom 画面缩放（100%–300%）、配色混合 Mix（0%–100%）、随机相位种子与噪点颗粒，或在右边栏预设库（3 列纯渐变视觉色块，悬停查看名称；中屏自动收纳为抽屉）中检索、筛选或上下切换渐变组合。",
      "在中间大占比预览舞台切换纯净、首屏、壁纸、毛玻璃、水滴（Droplet）、3D 通行证（Pass）、App 或海报（顶部场景栏随宽度自动溢出至「更多」浮层，底部直切 16:9 / 1:1 / 4:5 / 9:16 / 4K 画幅并显示像素标注），或点击「全屏 ↗」。",
      "切至左边栏「代码与下载」Tab 即可使用唯一的下载 PNG / 复制图片交付组（含 HD/4K 与导出 PNG 包含实景）、原生 5s/10s WebM 视频录制、醒目 Copy for AI 及代码区唯一复制按钮（覆盖 CSS / Tailwind / React / GLSL / 独立 HTML）。",
    ],
    features: [
      {
        title: "五模式合一、语义化取色标注与 WebGL Zoom 缩放",
        description:
          "支持基础渐变、可拖拽弥散网格（画布控制点默认隐藏以呈现纯净画面，可按需点击开关开启拖拽）、零重型依赖的原生 WebGL 极光与流体着色器（前 3 色标注暗部/中间调/高光，内置 100%–300% 中心 Zoom 缩放）及渐变文字。",
      },
      {
        title: "多实景预览（3D 通行证与拟真手机样机）、自适应溢出场景栏与全屏模式",
        description:
          "内置纯净、首屏、壁纸、毛玻璃卡片、透明折射水滴（Droplet，透出底层实时渐变并带立体高光与悬停有机形变）、3D 开发者通行证（Pass）、拟真 App 手机样机（屏幕直透实时渐变、悬停/点击平滑切换锁屏 ↔ 桌面与玻璃扫光、侧边物理按键、可展开灵动岛音乐胶囊实时绑定标题/副标题）与杂志海报；顶部场景栏通过 ResizeObserver 按可用宽度自动收纳超出项至自定义无障碍浮层菜单，并支持 Overlay 遮罩与原生全屏。",
      },
      {
        title: "Base64URL 状态协议与精准帧 Copy for AI",
        description:
          "「复制链接」使用 UTF-8 安全的 Base64URL 将模式、配色、Mix、噪点、Zoom、标准画幅索引（0~3）、暂停状态与精确 4 位小数运行时间编码为 ?edit=<base64url> 分享链接；「Copy for AI」实时采集当前帧并生成含 initialTime/paused 默认 Props 与防覆写（wx）规则的 5 段式工程化集成提示词。",
      },
      {
        title: "独立 HTML、原生 WebM 视频录制与含实景 4K PNG 导出",
        description:
          "支持下载零依赖离线可运行的单文件 .html；极光/流体模式基于原生 canvas.captureStream + MediaRecorder 录制 5s/10s 30fps WebM 视频（零 FFmpeg.wasm 依赖）；实景模式支持勾选「导出 PNG 包含实景」合成 2x/4K 高清图。",
      },
    ],
    tipsOrLimits: [
      "纯内存运行，不写入 localStorage；如需保存或分享当前方案，可使用顶部「复制链接」通过 URL 参数还原。",
      "所有 WebGL 着色器、HTML/GLSL/React 导出、含实景 PNG 合成与 WebM 视频录制均在浏览器本地完成，不上传任何数据。",
      "原生 WebM 视频录制依赖浏览器对 MediaRecorder 与 canvas.captureStream 的支持；不支持的浏览器会自动禁用按钮并给出提示。",
    ],
    faq: [
      {
        q: "如何将当前渐变分享给同事或在其他标签页还原？",
        a: "点击顶部工具栏的「复制链接」，即可复制包含模式、颜色、噪点、缩放与场景参数的紧凑链接；打开后自动 100% 还原画面，篡改非法参数会安全回退默认值。",
      },
      {
        q: "导出的高清 PNG 壁纸可以连同首屏、毛玻璃、水滴、通行证或海报实景一起导出吗？",
        a: "可以。切换至任意实景模式（首屏 / 毛玻璃 / 水滴 / 3D 通行证 / App / 海报）后，在左边栏「代码与下载」Tab 勾选「导出 PNG 包含实景」再点击「下载 PNG」即可。",
      },
    ],
  },
};
