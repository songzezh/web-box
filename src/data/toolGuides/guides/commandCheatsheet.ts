import type { LocalizedToolGuide } from "../types";

export const commandCheatsheetGuide: LocalizedToolGuide = {
  en: {
    toolId: "command-cheatsheet",
    module: "dev-test",
    name: "Command Cheat Sheet",
    summary:
      "Quickly search, understand, and copy commonly used developer CLI commands, HTTP status codes (1xx–5xx), and MIME types with syntax highlighting, parameter notes, and risk warnings.",
    quickStart: [
      "Press / (or click the search box) to filter commands locally by keyword, description, or command text.",
      "Choose a command category in the right sidebar (or the top category dropdown on mobile) to narrow the list.",
      "Click the Copy button on any syntax-highlighted command block to copy it to your clipboard.",
      "Click the info (i) button on a command card to open the detail modal showing its purpose, parameter explanations, and concrete usage examples.",
    ],
    features: [
      {
        title: "Local Real-Time Search & Category Browsing",
        description:
          "Instantly filters built-in Git, Docker, Linux/Shell, npm, pnpm, Node.js, Networking, System, OpenSSL/Keytool, PowerShell (8 functional subcategories), HTTP Status Codes (1xx–5xx RFC 9110 reference), and MIME Types (6 media subcategories with bidirectional extension/MIME lookup) locally without network calls.",
      },
      {
        title: "Syntax-Highlighted Command Blocks & One-Click Copy",
        description:
          "Renders Bash and PowerShell commands with readable highlighting and one-click clipboard copy with status feedback.",
      },
      {
        title: "Risk Warnings & Detailed Parameter Breakdown",
        description:
          "Flags state-changing or destructive commands with Caution / Danger notices and provides parameter tables and examples in the detail modal.",
      },
      {
        title: "Tool-Level Favorite Toggle",
        description:
          "Bookmark the tool in your local browser activity preferences via the star button in the toolbar.",
      },
    ],
    shortcuts: [
      {
        keys: "/",
        action:
          "Focus the command search input (when no dialog or text input is active)",
      },
    ],
    tipsOrLimits: [
      "100% static built-in reference with local search; commands are displayed as text only and are never executed by the browser.",
      "Always replace <placeholder> segments and verify target paths/services before running Caution or Danger commands in your terminal.",
      "Running copied commands requires the corresponding CLI tool (e.g., git, docker, openssl, pwsh/powershell) to be installed on your system.",
    ],
  },
  "zh-CN": {
    toolId: "command-cheatsheet",
    module: "dev-test",
    name: "常用命令速查",
    summary:
      "快速搜索、理解并复制常用开发命令行指令、HTTP 状态码（1xx～5xx）与 MIME 类型，提供语法高亮、参数解析、使用示例与风险等级提示。",
    quickStart: [
      "按 / 键（或点击搜索框）按关键词、用途或命令片段进行本地实时筛选。",
      "在右侧分类栏（移动端为顶部下拉选择器）切换命令分类，快速定位目标领域。",
      "点击命令代码块右侧的复制按钮，一键复制高亮命令到剪贴板。",
      "点击命令标题右侧的信息图标（i）打开详情弹窗，查看完整用途、参数逐项说明与使用示例。",
    ],
    features: [
      {
        title: "本地实时检索与分类浏览",
        description:
          "内置 Git、Docker、Linux/Shell、npm、pnpm、Node.js、网络诊断、系统进程、OpenSSL/Keytool 证书、PowerShell（8 大功能类别）、HTTP 状态码（1xx～5xx RFC 9110 静态速查）与 MIME 类型（6 大媒体类别，支持扩展名与 MIME 双向检索），所有筛选与匹配均在浏览器本地即时完成且绝不发起网络请求。",
      },
      {
        title: "命令语法高亮与一键复制",
        description:
          "支持 Bash 与 PowerShell 命令高亮展示，并提供一键复制及剪贴板状态反馈。",
      },
      {
        title: "风险等级提示与参数详情弹窗",
        description:
          "对可能修改文件、历史或服务的命令标注「注意 / 危险」风险提示，并在详情弹窗中展示参数说明与示例。",
      },
      {
        title: "工具收藏标记",
        description: "支持点击工具栏星标按钮将常用命令速查标记为本地收藏。",
      },
    ],
    shortcuts: [
      {
        keys: "/",
        action: "在未聚焦输入框且未打开详情弹窗时，快速聚焦命令搜索框",
      },
    ],
    tipsOrLimits: [
      "纯静态内置参考与本地检索；本工具仅展示命令文本，绝不会在浏览器中执行任何命令。",
      "使用前请务必替换命令中的 <占位符>，执行标注「注意」或「危险」的命令前请先核对目标并保存工作。",
      "实际运行命令需本机已安装对应的命令行工具（如 git、docker、openssl、PowerShell 等）。",
    ],
  },
};
