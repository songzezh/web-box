import type { LocalizedToolGuide } from "../types";

export const designPromptSkillGuide: LocalizedToolGuide = {
  en: {
    toolId: "design-prompt-skill",
    module: "design",
    name: "Prompt & Skill",
    summary:
      "Browse, customize, organize, and back up reusable AI Prompts and Skills for image generation, editing, photography, and design automation.",
    quickStart: [
      "Browse built-in design Prompts and Skills, or narrow results using the left sidebar (categories, templates, and tags) and top search box.",
      "Switch between All, Prompt, and Skill tabs, and sort results by Recently Updated, A–Z, or Recently Created.",
      "Click Copy on any card for instant clipboard copy, or click the card to open the detail modal with full Markdown/media preview, Edit, Duplicate, and Delete.",
      "Click + Add to create your own prompt or skill, and use the ··· menu to export or merge-import prompt-skill-v2.json backups.",
    ],
    features: [
      {
        title: "Curated Design Seeds + Local Custom Overlay",
        description:
          "Combines built-in image/design prompt and skill templates with your personal additions, edits, and deletions stored cleanly as a local overlay.",
      },
      {
        title: "Multi-Facet Navigation & Search",
        description:
          "Filter by resource type (All / Prompt / Skill), task categories, template filter, collapsible tag groups, and real-time search.",
      },
      {
        title: "Rich Detail Modal & Quick Copy",
        description:
          "Preview prompt text, reference media, and Skill Markdown inside a fixed-dimension modal with one-click copy, edit, duplicate, and delete controls.",
      },
      {
        title: "JSON Backup & Media Restore",
        description:
          "Export your library to prompt-skill-v2.json and merge-import backups with automatic media restoration.",
      },
    ],
    shortcuts: [
      {
        keys: "ArrowLeft / ArrowRight / Home / End",
        action: "Switch between All / Prompt / Skill tabs when focused on the tab bar",
      },
    ],
    tipsOrLimits: [
      "Built-in seed templates are bundled locally; personal edits and additions are saved in browser localStorage (with cross-tab sync) and never uploaded.",
      "Export prompt-skill-v2.json before clearing browser storage to preserve custom prompts, skills, and attached media.",
    ],
  },
  "zh-CN": {
    toolId: "design-prompt-skill",
    module: "design",
    name: "Prompt & Skill（设计）",
    summary:
      "浏览、管理、定制并备份面向图像生成、修图、摄影与设计自动化工作流的 AI 提示词（Prompt）与技能（Skill）。",
    quickStart: [
      "直接浏览内置的设计类 Prompt 与 Skill，或通过左侧边栏（分类、模板、标签）与顶部搜索框快速筛选。",
      "在顶部切换「全部 / Prompt / Skill」页签，并按「最近更新 / A–Z / 最近创建」排序。",
      "点击卡片上的「复制」按钮一键复制内容，或点击卡片打开详情弹窗查看完整文本、参考图预览、编辑、创建副本与删除。",
      "点击「+ 新增」沉淀个人提示词或技能，并通过「···」菜单导出/合并导入 prompt-skill-v2.json 备份。",
    ],
    features: [
      {
        title: "内置设计模板库 + 本地增量覆盖",
        description:
          "将内置图像/设计 Prompt 与 Skill 种子数据和个人新增、修改与删除记录分层合并，不重复冗余存储。",
      },
      {
        title: "多维度目录、标签与实时搜索",
        description:
          "支持按资源类型（全部 / Prompt / Skill）、任务分类、模板视图、可折叠标签组及关键词实时检索。",
      },
      {
        title: "富媒体详情预览与一键复制",
        description:
          "详情弹窗支持展示 Prompt 正文、参考图片与 Skill Markdown 规范，底部固定操作栏提供一键复制、编辑、复制副本与删除。",
      },
      {
        title: "JSON 备份导出与导入恢复",
        description:
          "支持导出包含个人条目的 prompt-skill-v2.json 备份文件，导入时自动合并条目并恢复媒体资源。",
      },
    ],
    shortcuts: [
      {
        keys: "ArrowLeft / ArrowRight / Home / End",
        action: "聚焦资源类型页签栏时通过键盘切换页签",
      },
    ],
    tipsOrLimits: [
      "内置模板随站点本地打包；个人新增、编辑与删除状态保存在浏览器 localStorage 中（支持跨标签页同步），无任何云端上传。",
      "清除浏览器缓存会移除个人本地记录，建议定期导出 prompt-skill-v2.json 备份。",
    ],
  },
};

export const developmentPromptSkillGuide: LocalizedToolGuide = {
  en: {
    toolId: "development-prompt-skill",
    module: "dev-test",
    name: "Prompt & Skill",
    summary:
      "Browse 18 built-in frontend visual, motion, and UI craft Skills, and manage your own local-first library of reusable AI Prompts and Skills for software engineering workflows.",
    quickStart: [
      "Browse the 18 built-in Frontend Development Skills (UI polish, motion, Canvas/WebGL shaders, SVG/CSS art) or click + Add in the top toolbar to record a new engineering Prompt or Skill.",
      "Organize entries by engineering categories and tags in the left sidebar, and filter with the search box or All / Prompt / Skill tabs.",
      "Click Copy on any card to copy its prompt/skill content immediately, or open the detail modal to preview Markdown, Edit, Duplicate, or Delete.",
      "Use the ··· menu to export your library to prompt-skill-v2.json or merge-import an existing backup.",
    ],
    features: [
      {
        title: "Curated Engineering Skills + Local Overlay",
        description:
          "Ships with 18 ready-to-copy frontend visual, motion, and design Skills (under Frontend Development) isolated from the Design image catalog, merged cleanly with your personal edits and additions.",
      },
      {
        title: "Category, Tag, Type & Sort Controls",
        description:
          "Filter by All / Prompt / Skill tabs, engineering task categories, tags, and keyword search; sort by Recently Updated, A–Z, or Recently Created.",
      },
      {
        title: "Detail Modal with Markdown Preview",
        description:
          "Inspect Skill Markdown and structured prompt details in a fixed-dimension modal with one-click clipboard copy and management actions.",
      },
      {
        title: "JSON Export & Merge Import",
        description:
          "Back up your entire development library to prompt-skill-v2.json and merge-import across browsers or machines.",
      },
    ],
    shortcuts: [
      {
        keys: "ArrowLeft / ArrowRight / Home / End",
        action: "Switch between All / Prompt / Skill tabs when focused on the tab bar",
      },
    ],
    tipsOrLimits: [
      "Includes 18 built-in frontend visual, motion, and design engineering Skills bundled locally (isolated from Design image seeds); personal additions, edits, and deletions are stored strictly in browser localStorage under an isolated development key.",
      "Never store production secrets, API keys, or sensitive credentials inside saved prompts; export JSON backups before clearing browser storage.",
    ],
  },
  "zh-CN": {
    toolId: "development-prompt-skill",
    module: "dev-test",
    name: "Prompt & Skill（开发）",
    summary:
      "面向软件工程场景的本地 AI 提示词（Prompt）与技能（Skill）管理库，内置 18 个前端视觉、动效与设计类 Skill 预设，支持分类标签检索、Markdown 预览与 JSON 备份。",
    quickStart: [
      "直接浏览内置的 18 个前端视觉、动效与设计工程 Skill（归属 Frontend Development），或点击顶部工具栏「+ 新增」创建自定义 Prompt 与 Skill。",
      "通过左侧边栏按研发分类与标签筛选，结合顶部搜索框与「全部 / Prompt / Skill」页签快速查找。",
      "点击卡片「复制」按钮一键复制到剪贴板，或打开详情弹窗查看完整 Markdown 渲染、编辑、创建副本与删除。",
      "通过「···」菜单导出 prompt-skill-v2.json 备份或跨设备合并导入。",
    ],
    features: [
      {
        title: "内置前端工程 Skill 预设 + 本地增量覆盖",
        description:
          "与设计域图像种子完全隔离，内置 18 个开箱即用的前端视觉、动效与设计类 Skill，并与个人新增、修改和删除记录分层合并存储。",
      },
      {
        title: "多维筛选、排序与实时搜索",
        description:
          "支持按全部 / Prompt / Skill、工程分类、标签与关键词实时过滤，并按最近更新、A–Z 或最近创建排序。",
      },
      {
        title: "Markdown 详情预览与一键复制",
        description:
          "在固定尺寸详情弹窗中完整渲染 Skill Markdown 与 Prompt 内容，支持一键复制与快速管理。",
      },
      {
        title: "JSON 备份导出与合并导入",
        description:
          "支持导出 prompt-skill-v2.json 文件，便于团队共享或在不同浏览器之间迁移合并。",
      },
    ],
    shortcuts: [
      {
        keys: "ArrowLeft / ArrowRight / Home / End",
        action: "聚焦资源类型页签栏时通过键盘切换页签",
      },
    ],
    tipsOrLimits: [
      "内置 18 个前端视觉、动效与设计工程类 Skill 随站点本地打包（不混入设计域图像种子）；个人新增、编辑与删除记录仅保存在浏览器本地 localStorage 的独立开发域键中，无服务器上传。",
      "请勿在提示词中保存生产密钥、令牌或敏感凭据；清理浏览器数据前请先导出 JSON 备份。",
    ],
  },
};
