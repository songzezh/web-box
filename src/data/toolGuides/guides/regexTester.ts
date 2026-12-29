import type { LocalizedToolGuide } from "../types";

export const regexTesterGuide: LocalizedToolGuide = {
  en: {
    toolId: "regex-tester",
    module: "dev-test",
    name: "Regular Expression Tester",
    summary:
      "Pure local ECMAScript regular expression debugger with Web Worker ReDoS timeout protection, zero-XSS match highlighting, numbered & named capture group inspection, replace preview, text split, lexical syntax explanation, and interactive cheatsheet.",
    quickStart: [
      "Enter an ECMAScript regular expression in the /pattern/flags bar, or click Presets to load a practical pattern with sample text.",
      "Toggle flags (g, i, m, s, u, y, d, v) as needed; u and v are mutually exclusive and automatically switch when toggled.",
      "Paste test text or drag and drop a local .txt file into the left pane to inspect real-time highlights and match positions.",
      "Use the right pane to inspect capture groups, preview Replace or Split results, read the token-by-token Explanation, or click Cheatsheet tokens to insert at cursor.",
    ],
    features: [
      {
        title: "Web Worker ReDoS Timeout Protection",
        description:
          "All regex matching, replacement, and splitting run inside a dedicated Web Worker with a 1,500 ms hard timeout (worker.terminate()). Catastrophic backtracking patterns like (a+)+$ never freeze the UI, and a static pre-check warns before execution.",
      },
      {
        title: "Full ECMAScript Flags & Capture Group Anatomy",
        description:
          "Supports g, i, m, s, u, y, d (hasIndices), and v (unicodeSets) with runtime capability detection and u/v mutual exclusion. Explicitly distinguishes non-participating optional groups (undefined) from empty-string captures (\"\"), with 1-based Ln/Col jump-to-source.",
      },
      {
        title: "Replace Preview, Text Split & Group Extraction",
        description:
          "Preview standard replacement tokens ($&, $1..$99, $<name>, $$, $`, $') with optional \\n/\\r/\\t/\\\\ escape parsing, split text with captured-separator visibility, or copy/export full matches or a single capture group as plain lines or JSON.",
      },
      {
        title: "Zero-Dependency Syntax Explanation & Interactive Cheatsheet",
        description:
          "Breaks down patterns into anchors, character classes, Unicode properties, quantifiers, groups, lookarounds, and backreferences locally. Click any cheatsheet token to insert it directly at the pattern cursor.",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "Manually re-run regex execution while focused in the pattern input",
      },
    ],
    tipsOrLimits: [
      "100% local in-memory execution: zero network requests, zero uploads, zero console logging of patterns/inputs/outputs, and zero browser persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "Candidate A-013 safety caps: 4,096 chars max pattern, 1 MiB max test text (UTF-8), 4,096 chars max replacement template, 5,000 max returned matches or split parts (explicitly marked as truncated), and 1,500 ms Worker timeout.",
      "Zero-width matches (^, $, (?=x), \\b, a*) advance safely across full Unicode code points (preserving Emoji surrogate pairs under u/v) without hanging.",
      "Unlike T-25 Text Find & Replace (focused on bulk plain/regex find-and-replace), T-06 focuses on interactive regex debugging, flag semantics, capture group anatomy, ReDoS isolation, and syntax explanation.",
    ],
    faq: [
      {
        q: "Why did my pattern time out?",
        a: "Nested quantifiers such as (a+)+$ or overlapping alternations like (a|a)+ can trigger exponential backtracking (ReDoS). The dedicated Web Worker is automatically terminated after 1,500 ms so the page remains responsive.",
      },
      {
        q: "Why did toggling v turn off u?",
        a: "In ECMAScript, the u (Unicode) and v (unicodeSets) flags are mutually exclusive and cannot be enabled at the same time.",
      },
    ],
  },
  "zh-CN": {
    toolId: "regex-tester",
    module: "dev-test",
    name: "正则表达式测试",
    summary:
      "纯浏览器本地内存运行的 ECMAScript 正则调试工作台，提供 Web Worker 级 ReDoS 超时熔断保护、零 XSS 实时高亮、命名与编号捕获组解剖、替换预览、文本切分、纯本地语法解释及交互式速查。",
    quickStart: [
      "在顶部 /表达式/flags 输入栏键入 ECMAScript 正则，或点击「常用预设」主动载入内置实用正则与示例文本。",
      "按需切换标志位（g、i、m、s、u、y、d、v）；u 与 v 互斥并自动联动，浏览器不支持的标志位会自动禁用提示。",
      "在左侧输入区粘贴待测文本或拖入本地 .txt 文件，实时查看零 XSS 交替高亮与零宽匹配标尺。",
      "在右侧切换「匹配详情」「替换/切分结果」「语法解释」与「语法速查」，点击匹配项可反查源码行列，点击速查片段可直接插入光标处。",
    ],
    features: [
      {
        title: "Web Worker 隔离与 ReDoS 超时熔断",
        description:
          "所有匹配、替换与切分均在独立 Web Worker 中执行，单次超时阈值 1500 ms，超时立即调用 worker.terminate() 彻底销毁卡死线程，并内置静态回溯风险预检，确保 (a+)+$ 等高危表达式绝不冻结页面。",
      },
      {
        title: "完整 ECMAScript 标志位与捕获组解剖",
        description:
          "支持 g、i、m、s、u、y、d（捕获组索引）与 v（Unicode 集合）及运行环境能力检测；严格区分未参与捕获的 undefined 与空字符串 \"\"，并支持 1-based 行列定位与点击反选。",
      },
      {
        title: "替换预览、文本切分与捕获组提取",
        description:
          "替换模式支持 $&、$1..$99、$<name>、$$、$`、$' 及可选 \\n/\\r/\\t/\\\\ 转义解析；切分模式清晰标示空分片与捕获分隔符；支持按完整匹配或指定捕获组一键复制为每行纯文本或 JSON。",
      },
      {
        title: "纯本地词法语法解释与交互式速查",
        description:
          "零外部依赖拆解锚点、字符类、Unicode 属性、量词、惰性修饰、分组、前后瞻断言与反向引用；速查卡片点击即可在表达式光标处精准插入。",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "在正则表达式输入框聚焦时手动触发重新执行",
      },
    ],
    tipsOrLimits: [
      "100% 纯浏览器本地内存执行：零网络外发、零上传、严禁 console.log 打印输入/输出、严禁写入 localStorage / sessionStorage / IndexedDB，刷新不落盘。",
      "候选 A-013 安全上限：表达式最长 4,096 字符、测试文本最大 1 MiB（UTF-8）、替换模板最长 4,096 字符、单次最多返回 5,000 条匹配或切分片段（超限显式标记截断），Worker 超时熔断阈值 1,500 ms。",
      "零宽匹配（^、$、(?=x)、\\b、a*）在启用 u/v 标志时按完整 Unicode 码点安全推进，绝不陷入死循环或截断 Emoji 代理对。",
      "与 T-25「文本查找替换」分工明确：T-25 聚焦批量普通/正则查找替换，T-06 聚焦正则调试、标志语义、捕获组解剖、ReDoS 隔离与语法解释。",
    ],
    faq: [
      {
        q: "为什么提示匹配超时并中止执行？",
        a: "包含嵌套量词（如 (a+)+$）或重叠分支量化（如 (a|a)+）的正则在失配时可能触发指数级灾难性回溯（ReDoS）。系统会在 1,500 ms 后自动终止独立 Worker 线程以保护浏览器页面不卡死。",
      },
      {
        q: "为什么勾选 v 标志时会自动关闭 u 标志？",
        a: "ECMAScript 规范规定 u（Unicode）与 v（unicodeSets）标志互斥，不能同时启用，工具会自动关闭另一项并给出状态提示。",
      },
    ],
  },
};
