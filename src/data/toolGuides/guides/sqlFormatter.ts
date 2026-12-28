import type { LocalizedToolGuide } from "../types";

export const sqlFormatterGuide: LocalizedToolGuide = {
  en: {
    toolId: "sql-formatter",
    module: "data-format",
    name: "SQL Formatter & Minifier",
    summary:
      "Format, safely minify, and lexically/structurally validate SQL across 6 dialects purely in browser memory — never connects to any database and never executes SQL.",
    quickStart: [
      "Paste, type, or drag & drop a local .sql file into the left input editor (or choose a built-in sample from the Example menu).",
      "Select the target SQL dialect (ANSI SQL default, MySQL, PostgreSQL, SQLite, SQL Server, or Oracle), indent (2 Sp / 4 Sp / Tab), and keyword casing (UPPER / lower / Keep).",
      "Open Options if you need trailing/leading commas, 0–2 blank lines between statements, or comment stripping during minification.",
      "Click Format, Minify, or Validate (or press Shift + Alt + F / Ctrl / Cmd + Enter) to run locally.",
      "Inspect the read-only highlighted output on the right, copy/download (.sql without BOM), or click any error position badge to jump directly to that line and column.",
    ],
    features: [
      {
        title: "Dialect-Aware Lexing & Zero Literal/Comment Mutation",
        description:
          "Distinguishes MySQL # comments and \\' escapes, PostgreSQL #>/#>>/:: JSON & cast operators, $$...$$ dollar quotes, and nested /* /* ... */ */ block comments, SQL Server [...] identifiers, and placeholders (?, $1, :name, @param). Keyword casing never alters strings, quoted identifiers, numbers, or comments.",
      },
      {
        title: "Safe Minification (No Statement Swallowing)",
        description:
          "Compacts inter-token whitespace while guaranteeing spaces between adjacent word tokens and preserving a mandatory newline after -- or MySQL # line comments by default so subsequent SQL statements are never commented out.",
      },
      {
        title: "Candidate Whitelist (A-013 / A-016) & Precise Diagnostics",
        description:
          "Implements the explicit B-class candidate whitelist (6 dialects, 2/4 spaces or Tab, LF output, 5 MiB UTF-8 / 128 paren depth limits) pending Q-03 freeze, with 1-based Unicode code-point Ln/Col jump badges that never leak raw SQL.",
      },
      {
        title: "Pure In-Memory Local Workbench & Safe Highlighting",
        description:
          "Uses pure React Token <span> syntax highlighting (zero dangerouslySetInnerHTML) with automatic plain-text fallback above 256 KiB / 10,000 lines, Web Worker offloading for large payloads, and monotonic taskId anti-race invalidation.",
      },
    ],
    shortcuts: [
      { keys: "Shift + Alt + F", action: "Format SQL in the input editor" },
      {
        keys: "Ctrl / Cmd + Enter",
        action: "Validate SQL syntax and structure in the input editor",
      },
      {
        keys: "ArrowLeft / ArrowRight",
        action:
          "Cycle indent (2 Sp / 4 Sp / Tab) or keyword case (UPPER / lower / Keep) when focused",
      },
    ],
    tipsOrLimits: [
      "100% local browser memory execution: never connects to any database, never executes SQL, zero network uploads, zero console logging, and zero persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "Candidate limits (A-013 / A-016, pending formal freeze): 5 MiB UTF-8 max input size, 128 max parenthesis nesting depth, 500,000 max tokens, and LF-only output without BOM.",
      "Editing input or changing any dialect/formatting option immediately clears stale output and status banners; Clear remains available whenever any input, error, or non-default option is present.",
    ],
    faq: [
      {
        q: "Does this tool connect to a database or execute my SQL queries?",
        a: "Never. All lexing, validation, formatting, and minification happen purely as local text processing in browser memory with zero network requests.",
      },
      {
        q: "Why does Minify keep a newline after -- or # comments by default?",
        a: "Removing the newline after a single-line comment would comment out all subsequent SQL on the same line and break the query. You can explicitly enable 'Strip comments when minifying' in Options if you want comments removed instead.",
      },
    ],
  },
  "zh-CN": {
    toolId: "sql-formatter",
    module: "data-format",
    name: "SQL 格式化",
    summary:
      "纯浏览器本地内存执行多方言 SQL 格式化、安全压缩与词法/结构校验，绝不连接数据库或执行 SQL，零持久化且零日志。",
    quickStart: [
      "在左侧输入区粘贴、输入或拖入本地 .sql 文件（也可点击「加载示例」体验内置多方言典型示例）。",
      "在顶部单行工具栏选择目标方言（默认 ANSI SQL，支持 MySQL、PostgreSQL、SQLite、SQL Server、Oracle）、缩进（2 空格 / 4 空格 / Tab）与关键字大小写（大写 / 小写 / 保留）。",
      "如需调整行尾/行首逗号、语句间空行数或压缩时移除注释，可点击「高级选项」弹层配置。",
      "点击「格式化」、「压缩」或「校验」（或按 Shift + Alt + F / Ctrl / Cmd + Enter）手动触发执行。",
      "在右侧只读结果区查看纯 React Token 高亮结果，一键复制、下载 .sql（无 BOM）或回填至输入区；报错时可点击行列徽章直接跳转定位。",
    ],
    features: [
      {
        title: "多方言词法分析与字面量/注释零污染",
        description:
          "精准识别 MySQL # 注释与 \\' 转义、PostgreSQL #>/#>>/:: 操作符、$$...$$ 美元引用与嵌套块注释 /* /* ... */ */、SQL Server [...] 标识符及占位符（?、$1、:name、@param）。关键字大小写转换绝不改写字符串、引用标识符、大整数或注释。",
      },
      {
        title: "安全压缩（防吞语句与防粘连）",
        description:
          "压缩非必要空白时确保相邻词元之间保留必要空格；默认在 -- 或 MySQL # 单行注释后强制保留换行符，严防后续 SQL 被注释吞掉，仅在显式勾选「压缩时移除注释」时安全剥离注释。",
      },
      {
        title: "候选白名单（A-013 / A-016）与不泄密报错定位",
        description:
          "按 Q-03 / A-013～A-016 B 类候选契约显式暴露 6 种方言、缩进、大小写、LF 换行与 5 MiB / 128 层括号深度上限（待正式冻结）；错误文案绝不含敏感 SQL 原文，支持 1-based Unicode 码点行列点击跳转。",
      },
      {
        title: "纯内存工作台与安全语法高亮降级",
        description:
          "采用纯 React Token <span> 高亮（零 dangerouslySetInnerHTML），超过 256 KiB 或 10,000 行自动降级纯文本渲染；大文本自动分流同源 Web Worker 并配备单调递增 taskId 防竞态。",
      },
    ],
    shortcuts: [
      { keys: "Shift + Alt + F", action: "格式化输入区中的 SQL" },
      { keys: "Ctrl / Cmd + Enter", action: "校验输入区中的 SQL 词法与结构" },
      {
        keys: "ArrowLeft / ArrowRight",
        action: "聚焦缩进或关键字大小写分组控件时循环切换选项",
      },
    ],
    tipsOrLimits: [
      "100% 浏览器本地内存执行：绝不连接任何数据库、绝不执行 SQL、零网络上传、零控制台日志打印、零持久化（不写入 localStorage、sessionStorage 或 IndexedDB）。",
      "候选阈值（A-013 / A-016，待正式冻结）：单次输入上限 5 MiB（UTF-8 字节）、最大括号嵌套深度 128 层、最大 Token 数 500,000，输出统一为 LF 换行且不带 BOM。",
      "修改输入或切换方言/缩进/大小写/高级选项后立即清除旧结果与状态提示；只要存在任意输入、报错或非默认配置，「清空」按钮与导航均保持可用。",
    ],
    faq: [
      {
        q: "本工具会连接数据库或真正执行我输入的 SQL 吗？",
        a: "绝对不会。所有词法分析、结构校验、格式化与压缩均为浏览器内存中的纯文本处理，全程零数据库连接与零网络请求。",
      },
      {
        q: "为什么默认压缩包含 -- 或 # 注释的 SQL 时还会保留换行？",
        a: "如果把单行注释后的换行压掉，紧随其后的所有 SQL 语句都会变成注释从而导致语义破坏。若确实需要单行纯 SQL，可在「高级选项」中显式勾选「压缩时移除注释」。",
      },
    ],
  },
};
