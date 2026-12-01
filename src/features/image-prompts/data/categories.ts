// Task taxonomy is data, not component logic. / 任务分类独立维护。
import type { ImagePromptTask } from "../types";
export const categories = [
  {
    id: "generation",
    en: "Generation",
    zh: "图像生成",
    children: [
      {
        id: "generation/text-to-image",
        en: "Text-to-Image",
        zh: "文生图",
      },
      {
        id: "generation/image-to-image",
        en: "Image-to-Image",
        zh: "图生图",
      },
      {
        id: "generation/reference-based-generation",
        en: "Reference-Based Generation",
        zh: "参考图生成",
      },
      {
        id: "generation/concept-visualization",
        en: "Concept Visualization",
        zh: "概念可视化",
      },
      {
        id: "generation/scene-generation",
        en: "Scene Generation",
        zh: "场景生成",
      },
      {
        id: "generation/character-generation",
        en: "Character Generation",
        zh: "角色生成",
      },
      {
        id: "generation/image-variations",
        en: "Image Variations",
        zh: "图像变体",
      },
    ],
  },
  {
    id: "understanding",
    en: "Understanding",
    zh: "图像理解",
    children: [
      {
        id: "understanding/image-description",
        en: "Image Description",
        zh: "图像描述",
      },
      {
        id: "understanding/visual-analysis",
        en: "Visual Analysis",
        zh: "视觉分析",
      },
      {
        id: "understanding/object-recognition",
        en: "Object Recognition",
        zh: "对象识别",
      },
      {
        id: "understanding/composition-analysis",
        en: "Composition Analysis",
        zh: "构图分析",
      },
      {
        id: "understanding/style-analysis",
        en: "Style Analysis",
        zh: "风格分析",
      },
      {
        id: "understanding/text-extraction",
        en: "Text Extraction",
        zh: "文字提取",
      },
      {
        id: "understanding/diagram-interpretation",
        en: "Diagram Interpretation",
        zh: "图表解读",
      },
      {
        id: "understanding/reverse-prompt-engineering",
        en: "Reverse Prompt Engineering",
        zh: "反向提示词",
      },
    ],
  },
  {
    id: "editing",
    en: "Editing",
    zh: "图像编辑",
    children: [
      {
        id: "editing/object-addition",
        en: "Object Addition",
        zh: "添加对象",
      },
      {
        id: "editing/object-removal",
        en: "Object Removal",
        zh: "移除对象",
      },
      {
        id: "editing/object-replacement",
        en: "Object Replacement",
        zh: "替换对象",
      },
      {
        id: "editing/background-editing",
        en: "Background Editing",
        zh: "背景编辑",
      },
      {
        id: "editing/local-editing",
        en: "Local Editing",
        zh: "局部编辑",
      },
      {
        id: "editing/scene-modification",
        en: "Scene Modification",
        zh: "场景修改",
      },
      {
        id: "editing/image-composition",
        en: "Image Composition",
        zh: "图像合成",
      },
      {
        id: "editing/inpainting",
        en: "Inpainting",
        zh: "局部重绘",
      },
      {
        id: "editing/outpainting",
        en: "Outpainting",
        zh: "扩图",
      },
    ],
  },
  {
    id: "transformation",
    en: "Transformation",
    zh: "图像转换",
    children: [
      {
        id: "transformation/style-transfer",
        en: "Style Transfer",
        zh: "风格迁移",
      },
      {
        id: "transformation/artistic-conversion",
        en: "Artistic Conversion",
        zh: "艺术转换",
      },
      {
        id: "transformation/sketch-to-image",
        en: "Sketch-to-Image",
        zh: "草图转图像",
      },
      {
        id: "transformation/photo-to-illustration",
        en: "Photo-to-Illustration",
        zh: "照片转插画",
      },
      {
        id: "transformation/illustration-to-photo",
        en: "Illustration-to-Photo",
        zh: "插画转照片",
      },
      {
        id: "transformation/2d-to-3d-visualization",
        en: "2D-to-3D Visualization",
        zh: "二维转三维",
      },
      {
        id: "transformation/perspective-transformation",
        en: "Perspective Transformation",
        zh: "透视转换",
      },
      {
        id: "transformation/material-transformation",
        en: "Material Transformation",
        zh: "材质转换",
      },
      {
        id: "transformation/visual-reinterpretation",
        en: "Visual Reinterpretation",
        zh: "视觉重诠释",
      },
    ],
  },
  {
    id: "enhancement",
    en: "Enhancement",
    zh: "图像增强",
    children: [
      {
        id: "enhancement/detail-enhancement",
        en: "Detail Enhancement",
        zh: "细节增强",
      },
      {
        id: "enhancement/image-restoration",
        en: "Image Restoration",
        zh: "图像修复",
      },
      {
        id: "enhancement/image-upscaling",
        en: "Image Upscaling",
        zh: "图像放大",
      },
      {
        id: "enhancement/noise-reduction",
        en: "Noise Reduction",
        zh: "降噪",
      },
      {
        id: "enhancement/artifact-removal",
        en: "Artifact Removal",
        zh: "伪影去除",
      },
      {
        id: "enhancement/sharpness-enhancement",
        en: "Sharpness Enhancement",
        zh: "锐度增强",
      },
      {
        id: "enhancement/lighting-adjustment",
        en: "Lighting Adjustment",
        zh: "光照调整",
      },
      {
        id: "enhancement/color-correction",
        en: "Color Correction",
        zh: "色彩校正",
      },
      {
        id: "enhancement/color-grading",
        en: "Color Grading",
        zh: "调色",
      },
    ],
  },
  {
    id: "visual-design",
    en: "Design",
    zh: "视觉设计",
    children: [
      {
        id: "visual-design/graphic-design",
        en: "Graphic Design",
        zh: "平面设计",
      },
      {
        id: "visual-design/logo-design",
        en: "Logo Design",
        zh: "标志设计",
      },
      {
        id: "visual-design/brand-identity",
        en: "Brand Identity",
        zh: "品牌形象",
      },
      {
        id: "visual-design/poster-design",
        en: "Poster Design",
        zh: "海报设计",
      },
      {
        id: "visual-design/typography",
        en: "Typography",
        zh: "字体设计",
      },
      {
        id: "visual-design/editorial-design",
        en: "Editorial Design",
        zh: "出版设计",
      },
      {
        id: "visual-design/packaging-design",
        en: "Packaging Design",
        zh: "包装设计",
      },
      {
        id: "visual-design/advertising-design",
        en: "Advertising Design",
        zh: "广告设计",
      },
      {
        id: "visual-design/ui-and-ux-design",
        en: "UI & UX Design",
        zh: "界面体验设计",
      },
      {
        id: "visual-design/web-design",
        en: "Web Design",
        zh: "网页设计",
      },
      {
        id: "visual-design/infographic-design",
        en: "Infographic Design",
        zh: "信息图设计",
      },
      {
        id: "visual-design/presentation-visuals",
        en: "Presentation Visuals",
        zh: "演示视觉",
      },
    ],
  },
  {
    id: "asset-generation",
    en: "Assets",
    zh: "素材生成",
    children: [
      {
        id: "asset-generation/icons",
        en: "Icons",
        zh: "图标",
      },
      {
        id: "asset-generation/illustrations",
        en: "Illustrations",
        zh: "插画",
      },
      {
        id: "asset-generation/stickers",
        en: "Stickers",
        zh: "贴纸",
      },
      {
        id: "asset-generation/patterns",
        en: "Patterns",
        zh: "图案",
      },
      {
        id: "asset-generation/textures",
        en: "Textures",
        zh: "纹理",
      },
      {
        id: "asset-generation/backgrounds",
        en: "Backgrounds",
        zh: "背景",
      },
      {
        id: "asset-generation/sprites",
        en: "Sprites",
        zh: "精灵图",
      },
      {
        id: "asset-generation/game-assets",
        en: "Game Assets",
        zh: "游戏素材",
      },
      {
        id: "asset-generation/product-mockups",
        en: "Product Mockups",
        zh: "产品样机",
      },
      {
        id: "asset-generation/decorative-elements",
        en: "Decorative Elements",
        zh: "装饰元素",
      },
    ],
  },
  {
    id: "preparation",
    en: "Preparation",
    zh: "图像预处理",
    children: [
      {
        id: "preparation/background-removal",
        en: "Background Removal",
        zh: "背景移除",
      },
      {
        id: "preparation/transparent-background",
        en: "Transparent Background",
        zh: "透明背景",
      },
      {
        id: "preparation/subject-isolation",
        en: "Subject Isolation",
        zh: "主体分离",
      },
      {
        id: "preparation/image-cropping",
        en: "Image Cropping",
        zh: "图像裁剪",
      },
      {
        id: "preparation/image-reframing",
        en: "Image Reframing",
        zh: "重新取景",
      },
      {
        id: "preparation/aspect-ratio-adaptation",
        en: "Aspect Ratio Adaptation",
        zh: "宽高比适配",
      },
      {
        id: "preparation/image-simplification",
        en: "Image Simplification",
        zh: "图像简化",
      },
    ],
  },
] satisfies {
  id: ImagePromptTask;
  en: string;
  zh: string;
  children: {
    id: string;
    en: string;
    zh: string;
  }[];
}[];
