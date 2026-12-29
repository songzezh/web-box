import type { LocalizedToolGuide } from "../types";

export const htmlFormatterGuide: LocalizedToolGuide = {
  en: {
    toolId: "code-formatter",
    module: "data-format",
    name: "HTML / CSS / JS Formatter & Minifier",
    summary:
      "Format, safely minify, and structurally validate HTML5, CSS, and JavaScript purely in browser memory — never parses via DOMParser or innerHTML, never executes code via eval or Function, and never loads external resources.",
    quickStart: [
      "Switch between HTML, CSS, and JS in the compact toolbar, then paste, type, or drop a local .html / .css / .js / .txt file (dropping a recognized file automatically switches the language).",
      "Choose indentation (2 Sp default / 4 Sp / Tab) and open Options for language-specific settings: HTML void slashes/attributes/optional closing tags, CSS/JS comment retention, or JS ASI newline protection.",
      "Click Format, Minify, or Validate (or press Shift + Alt + F / Ctrl / Cmd + Enter) to process locally.",
      "Inspect the read-only highlighted output on the right, copy, download (.html / .css / .js without BOM), backfill to input, or click any error/warning Ln/Col badge to jump directly to that position.",
    ],
    features: [
      {
        title: "HTML5 Document & Fragment Protection (T-31)",
        description:
          "Distinguishes full <!DOCTYPE html> documents from partial fragments without auto-wrapping, preserves <svg>/<math> case and self-closing slashes, protects <pre>/<code>/<textarea>/<script>/<style> whitespace, prevents inline element sticking, and keeps <!--[if ...]> conditional and <!--!...--> license comments on minify.",
      },
      {
        title: "CSS3 & Nesting Safe Formatting / Minification (T-55)",
        description:
          "Formats rules, selectors, @media/@supports/@keyframes blocks, and CSS nesting cleanly; safe minification preserves strings, url(...), custom properties (--var), /*! ... */ license comments, and mandatory +/- spaces inside calc()/min()/max()/clamp().",
      },
      {
        title: "Non-Executing JavaScript Formatting & Conservative Minify (T-55)",
        description:
          "Pure lexical scanner handles ES modules, strings, nested ${...} template literals, regex literals vs division, and comments without ever executing user code. Conservative minification avoids variable mangling, guards against + + / - - operator merging, preserves ASI-sensitive newlines by default, and emits explicit safety notices.",
      },
      {
        title: "Candidate Limits, Web Worker Offloading & Pure React Highlight",
        description:
          "Exposes explicit B-class candidate limits (5 MiB UTF-8, 256 nesting depth, 200,000 HTML nodes / 500,000 CSS & JS tokens, LF-only output without BOM), offloads large inputs (> 256 KiB) to a same-origin Web Worker, and degrades syntax highlighting to plain text above 256 KiB or 10,000 lines.",
      },
    ],
    shortcuts: [
      { keys: "Shift + Alt + F", action: "Format code in the input editor" },
      {
        keys: "Ctrl / Cmd + Enter",
        action: "Validate syntax/structure in the input editor",
      },
      {
        keys: "ArrowLeft / ArrowRight",
        action:
          "Cycle language (HTML / CSS / JS) or indentation (2 Sp / 4 Sp / Tab) when focused",
      },
    ],
    tipsOrLimits: [
      "100% pure local browser memory execution: never renders HTML or executes JS/CSS, never uses innerHTML / DOMParser / dangerouslySetInnerHTML / eval / new Function, zero network requests, zero console logging, and zero persistence.",
      "JavaScript minification is intentionally conservative (no identifier mangling or dead-code elimination) and preserves ASI-sensitive line breaks by default so semicolon-less code keeps its original semantics.",
      "Candidate limits (A-013 / A-016, pending formal freeze): 5 MiB UTF-8 max input size, 256 max nesting depth, 200,000 HTML nodes / 500,000 CSS & JS tokens, LF-only output without BOM.",
      "Editing input, switching language, or changing any option immediately clears stale output and status banners.",
    ],
    faq: [
      {
        q: "Will pasting malicious HTML (<script>, <img onerror>) or JavaScript execute any code?",
        a: "Never. All HTML, CSS, and JS inputs are scanned strictly as static text tokens in memory without DOMParser, innerHTML, eval, or preview iframes, guaranteeing zero code execution and zero network requests.",
      },
      {
        q: "Why does JS minification keep some newlines and emit a conservative warning?",
        a: "Removing line breaks in JavaScript without full AST semicolon insertion can alter Automatic Semicolon Insertion (ASI) semantics (for example after `return`). Keeping ASI-sensitive newlines by default ensures safe, predictable output.",
      },
    ],
  },
  "zh-CN": {
    toolId: "code-formatter",
    module: "data-format",
    name: "HTML / CSS / JS 压缩美化",
    summary:
      "纯浏览器本地内存执行 HTML5、CSS 与 JavaScript 格式化、保守安全压缩与结构校验；绝不使用 DOMParser/innerHTML/eval、绝不执行或渲染代码，零持久化且零网络外发。",
    quickStart: [
      "在顶部单行工具栏切换 HTML / CSS / JS，在左侧输入区粘贴、输入或拖入本地 .html / .css / .js / .txt 文件（拖入带后缀文件会自动切换对应语言）。",
      "选择缩进（默认 2 空格 / 4 空格 / Tab），按需打开「高级选项」调整当前语言的专属配置（HTML 空元素斜杠/属性排版/可选闭合标签、CSS/JS 注释保留策略或 JS ASI 换行保护）。",
      "点击「格式化」、「压缩」或「校验」（或按 Shift + Alt + F / Ctrl / Cmd + Enter）手动触发本地处理。",
      "在右侧只读结果区查看纯 React Token 高亮结果，一键复制、按当前语言后缀下载（无 BOM）或回填至输入区；报错或警告时可点击行列徽章直接跳转定位。",
    ],
    features: [
      {
        title: "HTML5 文档/片段双模式与空白语义保护（T-31）",
        description:
          "自动识别完整 <!DOCTYPE html> 文档与局部片段且不擅自补全外层标签；保留 <svg>/<math> 大小写与自闭合斜杠，绝对保护 <pre>/<code>/<textarea>/<script>/<style> 空白与行内单空格防粘连，压缩默认保留条件注释与许可注释。",
      },
      {
        title: "CSS3 与原生嵌套格式化 / 安全压缩（T-55）",
        description:
          "支持规则集、多选择器、@media/@supports/@keyframes 与 CSS 嵌套清晰排版；安全压缩完整保护字符串、url(...)、自定义属性（--var）、/*! ... */ 许可注释以及 calc()/min()/max()/clamp() 内 +/- 运算符必需空格。",
      },
      {
        title: "零执行 JavaScript 格式化与保守安全压缩（T-55）",
        description:
          "纯词法扫描支持 ES 模块、字符串、嵌套 ${...} 模板字符串、正则字面量与除法区分及注释，绝不执行任何代码。压缩采用保守策略：不混淆变量名、防止 + + / - - 运算符粘连、默认保留 ASI 敏感换行并输出明确警示。",
      },
      {
        title: "候选阈值、Web Worker 分流与大文件高亮降级",
        description:
          "按 Q-03 / A-013～A-016 显式暴露候选上限（5 MiB、256 层深度、200,000 HTML 节点 / 500,000 CSS·JS Token、LF 无 BOM 输出），大于 256 KiB 自动卸载至同源 Web Worker，超过 256 KiB 或 10,000 行自动降级纯文本高亮。",
      },
    ],
    shortcuts: [
      { keys: "Shift + Alt + F", action: "格式化输入区中的代码" },
      { keys: "Ctrl / Cmd + Enter", action: "校验输入区中的语法与结构" },
      {
        keys: "ArrowLeft / ArrowRight",
        action: "聚焦语言或缩进单选分组时循环切换选项",
      },
    ],
    tipsOrLimits: [
      "100% 浏览器本地内存执行：绝不渲染 HTML 或执行 JS/CSS，绝不使用 innerHTML / DOMParser / dangerouslySetInnerHTML / eval / new Function，确保零代码执行、零网络外发请求、零控制台日志打印及零持久化。",
      "JavaScript 压缩刻意保持保守策略（不做变量名混淆或死代码删除），默认保留 ASI 敏感换行以防破坏无分号代码语义。",
      "候选阈值（A-013 / A-016，待正式冻结）：单次输入上限 5 MiB（UTF-8 字节）、最大嵌套深度 256 层、HTML 200,000 节点 / CSS·JS 500,000 Token，输出统一为 LF 且不带 BOM。",
      "修改输入、切换语言或更改任意选项后立即清除旧结果与状态提示。",
    ],
    faq: [
      {
        q: "粘贴包含恶意 <script>、<img onerror> 或可执行 JS 的代码会有安全风险吗？",
        a: "绝对不会。所有 HTML、CSS 与 JS 输入均仅作为纯内存静态文本 Token 处理，不经 DOMParser、innerHTML、eval 或预览 iframe，全程零代码执行、零网络外发请求。",
      },
      {
        q: "为什么 JS 压缩会保留部分换行并给出保守压缩提示？",
        a: "对未写全分号的 JavaScript 直接去除全部换行可能改变自动分号插入（ASI）语义（如 return 后的换行）。默认保留 ASI 敏感换行并在压缩后提示，可最大程度避免静默改变语义。",
      },
    ],
  },
};
