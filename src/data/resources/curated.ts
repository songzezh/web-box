/**
 * @file Preserved built-in curated resources (classic developer/design utilities +
 * Talizen gradient tools) organized into a preset collection to ensure zero regression.
 *
 * 保留既有内置精选资源（原经典工具外链 + Talizen 渐变设计工具集），避免升级造成既有资源回退。
 */
import type { ResourceCollection } from "../../types/resource";

export const curatedCollection: ResourceCollection = {
  id: "curated",
  name: "精选工具 Curated",
  isPreset: true,
  categories: [
    {
      id: "curated-cat-00",
      order: "00",
      name: "00 - 平台精选 Featured",
      subCategories: [
        {
          id: "curated-sub-dev-data",
          name: "开发与数据 Dev & Data",
          links: [
            {
              id: "curated-link-mdn",
              title: "MDN Web Docs",
              url: "https://developer.mozilla.org/en-US/",
              description:
                "Reference and guides for HTML, CSS, JavaScript, and Web APIs.",
              tags: ["Documentation", "HTML", "CSS", "JavaScript", "Web API"],
            },
            {
              id: "curated-link-caniuse",
              title: "Can I Use",
              url: "https://caniuse.com/",
              description: "Browser support tables for web platform features.",
              tags: ["Browser", "Compatibility", "CSS", "Web"],
            },
            {
              id: "curated-link-regex101",
              title: "Regex101",
              url: "https://regex101.com/",
              description: "Build, test, and explain regular expressions.",
              tags: ["Regex", "正则", "Debug"],
            },
            {
              id: "curated-link-jsonlint",
              title: "JSONLint",
              url: "https://jsonlint.com/",
              description: "Validate and format JSON documents.",
              tags: ["JSON", "Format", "Validate"],
            },
            {
              id: "curated-link-cyberchef",
              title: "CyberChef",
              url: "https://gchq.github.io/CyberChef/",
              description:
                "Explore recipes for encoding and data transformations.",
              tags: ["Encoding", "Crypto", "编解码"],
            },
          ],
        },
        {
          id: "curated-sub-design-tools",
          name: "设计与图形 Design & Media",
          links: [
            {
              id: "curated-link-squoosh",
              title: "Squoosh",
              url: "https://squoosh.app/",
              description: "Compress images and compare output settings.",
              tags: ["Image", "Compress", "图片压缩"],
            },
            {
              id: "curated-link-svgomg",
              title: "SVGOMG",
              url: "https://svgomg.net/",
              description:
                "Optimize SVG markup with a visual interface for SVGO.",
              tags: ["SVG", "Optimize", "矢量优化"],
            },
            {
              id: "curated-link-photopea",
              title: "Photopea",
              url: "https://www.photopea.com/",
              description: "Edit images with a browser-based photo editor.",
              tags: ["Photo", "PSD", "在线修图"],
            },
            {
              id: "curated-link-uiverse",
              title: "Uiverse",
              url: "https://uiverse.io/",
              description:
                "Explore community-built UI elements and copy their code.",
              tags: ["UI", "CSS", "组件灵感"],
            },
            {
              id: "curated-link-excalidraw",
              title: "Excalidraw",
              url: "https://excalidraw.com/",
              description: "Sketch diagrams on a hand-drawn-style whiteboard.",
              tags: ["Diagram", "Whiteboard", "白板"],
            },
          ],
        },
      ],
    },
    {
      id: "curated-cat-01",
      order: "01",
      name: "01 - 渐变与视觉 Gradient Tools",
      subCategories: [
        {
          id: "curated-sub-gradient-styles",
          name: "视觉风格生成 Visual Generators",
          links: [
            {
              id: "curated-link-talizen-mesh",
              title: "Talizen Mesh Gradient Generator",
              url: "https://gradient.talizen.com/mesh-gradient",
              description:
                "通过多控制点网格自由混合色彩，生成柔和、有机的现代弥散渐变背景。",
              tags: [
                "Talizen",
                "gradient",
                "mesh",
                "弥散渐变",
                "网格渐变",
                "背景",
                "UI",
              ],
            },
            {
              id: "curated-link-talizen-grainy",
              title: "Talizen Grainy Gradient Generator",
              url: "https://gradient.talizen.com/grainy-gradient",
              description:
                "在渐变基础上叠加细腻胶片噪点纹理，消除色彩断层，打造复古磨砂质感。",
              tags: [
                "Talizen",
                "gradient",
                "grain",
                "noise",
                "噪点渐变",
                "颗粒感",
                "海报",
              ],
            },
            {
              id: "curated-link-talizen-aurora",
              title: "Talizen Aurora Gradient Generator",
              url: "https://gradient.talizen.com/aurora-gradient",
              description:
                "模拟极光流动的柔和光带与发光融合效果，适合科技感与暗黑模式氛围背景。",
              tags: [
                "Talizen",
                "gradient",
                "aurora",
                "极光渐变",
                "光效",
                "暗黑模式",
              ],
            },
            {
              id: "curated-link-talizen-liquid",
              title: "Talizen Liquid Gradient Generator",
              url: "https://gradient.talizen.com/liquid-gradient",
              description:
                "生成类似液态金属与油墨流动的扭曲融合渐变，适合创意视觉与作品集背景。",
              tags: [
                "Talizen",
                "gradient",
                "liquid",
                "流体渐变",
                "液态",
                "创意背景",
              ],
            },
          ],
        },
        {
          id: "curated-sub-gradient-motion-code",
          name: "动态与前端集成 Motion & Frontend",
          links: [
            {
              id: "curated-link-talizen-animated",
              title: "Talizen Animated Backgrounds",
              url: "https://gradient.talizen.com/animated-backgrounds",
              description:
                "提供可循环播放的平滑动态渐变背景，支持调节动画速度与节奏并导出使用。",
              tags: [
                "Talizen",
                "gradient",
                "animated",
                "动态背景",
                "动效",
                "CSS",
              ],
            },
            {
              id: "curated-link-talizen-shader",
              title: "Talizen WebGL Shader Backgrounds",
              url: "https://gradient.talizen.com/shader-backgrounds",
              description:
                "基于 GPU GLSL 着色器实时渲染的高性能渐变背景，高帧率低 CPU 占用。",
              tags: [
                "Talizen",
                "gradient",
                "webgl",
                "shader",
                "glsl",
                "着色器",
                "前端",
              ],
            },
            {
              id: "curated-link-talizen-hero",
              title: "Talizen Website Hero Backgrounds",
              url: "https://gradient.talizen.com/hero-backgrounds",
              description:
                "内置落地页首屏实景预览，支持叠加标题与按钮测试可读性并生成背景代码。",
              tags: [
                "Talizen",
                "gradient",
                "hero",
                "首屏背景",
                "落地页",
                "网页设计",
              ],
            },
            {
              id: "curated-link-talizen-text",
              title: "Talizen Gradient Text Generator",
              url: "https://gradient.talizen.com/gradient-text",
              description:
                "在线定制渐变文字配色与角度，一键生成基于 background-clip: text 的 CSS 代码。",
              tags: [
                "Talizen",
                "gradient",
                "text",
                "CSS",
                "渐变文字",
                "字体特效",
              ],
            },
            {
              id: "curated-link-talizen-wallpapers",
              title: "Talizen Gradient Wallpapers",
              url: "https://gradient.talizen.com/gradient-wallpapers",
              description:
                "提供桌面与手机多尺寸预设，一键生成并导出无干扰的高清渐变壁纸。",
              tags: [
                "Talizen",
                "gradient",
                "wallpaper",
                "渐变壁纸",
                "高清壁纸",
                "4K",
              ],
            },
            {
              id: "curated-link-talizen-react",
              title: "Talizen React Gradient Backgrounds",
              url: "https://gradient.talizen.com/react-gradients",
              description:
                "开箱即用的 React 动态渐变与着色器背景组件，支持通过 Props 灵活配置参数。",
              tags: [
                "Talizen",
                "gradient",
                "react",
                "component",
                "React组件",
                "前端",
              ],
            },
          ],
        },
      ],
    },
  ],
};
