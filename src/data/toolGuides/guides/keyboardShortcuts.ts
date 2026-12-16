import type { LocalizedToolGuide } from "../types";

export const keyboardShortcutsGuide: LocalizedToolGuide = {
  en: {
    toolId: "keyboard-shortcuts",
    module: "dev-test",
    name: "Keyboard Shortcuts",
    summary:
      "Browse platform-adapted general shortcut combinations and searchable, multi-facet Vim / Vi commands with visual keycap sequences.",
    quickStart: [
      "Select General Shortcuts or Vim / Vi from the left application sidebar.",
      "Switch the Platform selector (Windows / Linux vs macOS) in the top toolbar to adapt Ctrl / Cmd keycaps for general shortcuts.",
      "In Vim / Vi view, combine Keyword Search, Category, Edit Mode, and Vi/Vim Compatibility filters to narrow commands.",
      "Click any shortcut item to expand its inline detail panel and inspect the step-by-step key sequence, mode transition, and compatibility notes.",
    ],
    features: [
      {
        title: "General Shortcuts with Platform Keycap Adaptation",
        description:
          "Displays common chord combinations (Search, Copy, Paste, Undo) with automatic Ctrl (Windows/Linux) or Cmd (macOS) keycap rendering.",
      },
      {
        title: "Multi-Facet Vim / Vi Command Reference",
        description:
          "Intersect four filters simultaneously: keyword search, category (including related categories), edit mode (including target mode), and Vi/Vim compatibility.",
      },
      {
        title: "Visual Keycap Sequence Breakdown",
        description:
          "Expands one item at a time to show exact keystroke patterns: single/chord press, sequential keys, or :command + Enter, plus conditional clipboard notes.",
      },
    ],
    tipsOrLimits: [
      "Pure in-memory static reference with zero browser persistence and no global physical keyboard listeners.",
      "Platform switching updates General Shortcuts (Ctrl/Cmd); Vim / Vi mappings follow standard ANSI conventions.",
      "Actual behavior depends on your OS, terminal, editor keymap, and Vim build flags (e.g., system clipboard requires +clipboard support).",
    ],
  },
  "zh-CN": {
    toolId: "keyboard-shortcuts",
    module: "dev-test",
    name: "键盘快捷键",
    summary:
      "浏览按平台自适应的通用快捷键组合，以及支持多维筛选与可视化按键序列拆解的 Vim / Vi 命令参考。",
    quickStart: [
      "在左侧应用列表中切换「通用快捷键」或「Vim / Vi」。",
      "在顶部工具栏切换平台（Windows / Linux 或 macOS），自动适配通用快捷键的 Ctrl / Cmd 键帽展示。",
      "在 Vim / Vi 视图中，可组合使用关键词搜索、分类、编辑模式与兼容性四组筛选条件精准查找。",
      "点击任意快捷键条目展开内联详情，查看按键步骤拆解、模式切换关系与兼容性说明。",
    ],
    features: [
      {
        title: "平台自适应通用快捷键",
        description:
          "展示常用组合键（搜索、复制、粘贴、撤销），并根据所选平台自动切换 Windows / Linux（Ctrl）与 macOS（Cmd）键帽。",
      },
      {
        title: "Vim / Vi 四维交集筛选",
        description:
          "支持同时按关键词、功能分类（含关联分类）、适用/目标编辑模式及 Vi/Vim 兼容性实时筛选。",
      },
      {
        title: "可视化按键序列与详情拆解",
        description:
          "支持单项展开查看「同时按下 / 依次按键 / 输入命令并按 Enter」步骤拆解，并标注有条件剪贴板等前置依赖。",
      },
    ],
    tipsOrLimits: [
      "纯内存静态参考，无本地存储写入，且不监听真实物理键盘事件。",
      "平台切换仅影响通用快捷键的 Ctrl/Cmd 展示；Vim / Vi 按键映射始终遵循标准 ANSI 规则。",
      "实际快捷键效果取决于当前操作系统、终端或编辑器配置，Vim 系统剪贴板命令需编译时启用 clipboard 支持。",
    ],
  },
};
