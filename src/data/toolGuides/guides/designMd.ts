import type { LocalizedToolGuide } from "../types";

export const designMdGuide: LocalizedToolGuide = {
  en: {
    toolId: "design-md",
    module: "design",
    name: "Design.md Generator",
    summary:
      "Record, organize, preview, and back up standardized DESIGN.md design system specifications locally in your browser.",
    quickStart: [
      "Click + Add in the top toolbar to create a new Design.md specification record.",
      "Use the left sidebar to filter records by category or tag, and use the search box or sort menu (Updated, A–Z, Created) to locate specifications quickly.",
      "Click any card to open the detail modal for full Markdown preview, one-click copy, Verify in Frontend Specs, Tune in Typography ↗ (with one-click writeback to your spec), Edit, Duplicate, or Delete.",
      "Open the ··· menu in the toolbar to export your entire Design.md library as design-md-v1.json or merge-import an existing backup.",
    ],
    features: [
      {
        title: "Structured Design.md Record Management",
        description:
          "Create, edit, duplicate, and remove Design.md specifications with bilingual titles, categories, tags, and Markdown body content.",
      },
      {
        title: "Category, Tag, Mode & Keyword Filtering",
        description:
          "Filter by mode tabs, sidebar categories, tags, and real-time search queries, with sorting by Recently Updated, A–Z, or Recently Created.",
      },
      {
        title: "Detail Modal & One-Click Copy",
        description:
          "Inspect rendered Design.md specifications in a modal dialog and copy raw Markdown directly to the clipboard for use in repositories or AI prompts.",
      },
      {
        title: "Bidirectional Typography Lab & Frontend Specs Bridge",
        description:
          "Click Tune in Typography ↗ from any record detail or editor to refine font stacks, type scale, and CJK rules with live preview colors, then write back only the Typography section (read-only presets automatically fork a safe copy); or click Verify in Frontend Specs to test tokens in the live iframe sandbox.",
      },
      {
        title: "JSON Backup Export & Merge Import",
        description:
          "Export all records to design-md-v1.json and merge-import backups without losing existing entries.",
      },
    ],
    shortcuts: [
      {
        keys: "ArrowLeft / ArrowRight / Home / End",
        action: "Switch between mode tabs when focused on the tab bar",
      },
    ],
    tipsOrLimits: [
      "Records are persisted locally in browser localStorage (with cross-tab synchronization) and are never uploaded to a remote server.",
      "Clearing browser site data will remove local records; export a JSON backup periodically for important specifications.",
    ],
  },
  "zh-CN": {
    toolId: "design-md",
    module: "design",
    name: "Design.md 生成工具",
    summary:
      "在浏览器本地记录、管理、预览与备份标准化的 Design.md 设计系统规范文档。",
    quickStart: [
      "点击顶部工具栏的「+ 新增」按钮，创建一条新的 Design.md 设计规范记录。",
      "通过左侧边栏按分类或标签筛选，结合顶部搜索框与排序菜单（最近更新 / A–Z / 最近创建）快速定位文档。",
      "点击任意卡片打开详情弹窗，查看完整 Markdown 渲染效果，或执行一键复制、在组件库中验证、在排版实验室精调 ↗（支持局部回写与预设自动 Fork 副本）、编辑、创建副本与删除。",
      "通过工具栏「···」菜单将记录库导出为 design-md-v1.json 备份，或导入已有 JSON 进行合并恢复。",
    ],
    features: [
      {
        title: "结构化 Design.md 记录管理",
        description:
          "支持新建、编辑、复制副本与删除 Design.md 规范条目，维护中英文标题、分类、标签及完整 Markdown 正文。",
      },
      {
        title: "多维度筛选与实时检索",
        description:
          "支持按模式页签、左侧分类目录、标签及关键词实时过滤，并可按最近更新、字母顺序或创建时间排序。",
      },
      {
        title: "详情预览与一键复制",
        description:
          "在详情弹窗中查看格式化预览，一键复制原始 Markdown 内容用于项目仓库或 AI 协作上下文。",
      },
      {
        title: "字体排版实验室双向回写与组件库联动",
        description:
          "在详情页或编辑表单点击「在排版实验室精调 ↗」，携带当前规范与色彩上下文进入排版实验室；精调后一键「回写至当前规范」仅局部更新排版章节，完整保留原色彩、圆角与 Do's/Don'ts（只读预设自动 Fork 副本后写入）；也可一键跳转「前端规范与组件库」实时验证。",
      },
      {
        title: "JSON 备份导出与合并导入",
        description:
          "支持一键导出 design-md-v1.json 备份文件，导入时按记录 ID 自动合并更新，避免覆盖丢失已有条目。",
      },
    ],
    shortcuts: [
      {
        keys: "ArrowLeft / ArrowRight / Home / End",
        action: "聚焦模式页签栏时通过键盘切换页签",
      },
    ],
    tipsOrLimits: [
      "数据保存在浏览器本地 localStorage 中（支持同源多标签页自动同步），不上传至任何远程服务器。",
      "清理浏览器站点存储会导致本地记录丢失，重要规范建议定期通过「导出」保存 JSON 备份。",
    ],
  },
};
