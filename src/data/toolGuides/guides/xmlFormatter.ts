import type { LocalizedToolGuide } from "../types";

export const xmlFormatterGuide: LocalizedToolGuide = {
  en: {
    toolId: "xml-formatter",
    module: "data-format",
    name: "XML Formatter & Minifier",
    summary:
      "Format, minify, and validate XML 1.0 purely in browser memory with hard XXE/external-entity blocking, mixed-content whitespace preservation, and clickable line/column diagnostics.",
    quickStart: [
      "Paste, type, or drag & drop a local .xml file into the left input editor (or click Load Example to try a built-in sample).",
      "Select 2 spaces (default) or 4 spaces indentation in the top toolbar.",
      "Click Format, Minify, or Validate (or press Shift + Alt + F / Ctrl / Cmd + Enter) to execute manually.",
      "Review the read-only result on the right, or click any error position badge to jump straight to that line and column in the input.",
      "Copy, download (.xml without extra BOM), or backfill the output into the input; click Clear to reset everything and restore 2-space indent.",
    ],
    features: [
      {
        title: "Self-Hosted Safe XML 1.0 Parser & Hard XXE Blocking",
        description:
          "Blocks external entities (SYSTEM/PUBLIC), external DTDs, parameter entities (%name;), custom internal <!ENTITY> declarations (Billion Laughs DoS), and external XInclude href references before tree construction, guaranteeing zero external network requests.",
      },
      {
        title: 'Mixed Content & xml:space="preserve" Protection',
        description:
          'Detects mixed-content elements (e.g. <p>Hello <b>world</b> !</p>) and xml:space="preserve" scopes and never alters their text whitespace during formatting or minification, while preserving comments, CDATA, processing instructions, attribute order, and self-closing tags.',
      },
      {
        title: "Candidate Whitelist & Precise Error Navigation",
        description:
          "Implements the explicit B-class candidate whitelist (XML 1.0, 2/4 spaces, LF line endings, A-013 5 MiB / 256-depth limits) pending Q-03 freeze, with 1-based Unicode code-point line/column error badges that never leak raw user input.",
      },
      {
        title: "Pure In-Memory Local Workbench",
        description:
          "Supports local .xml FileReader import/drag-and-drop, view-only word wrapping, compression ratio metrics, Web Worker offloading for large files, and monotonic taskId anti-race invalidation.",
      },
    ],
    shortcuts: [
      { keys: "Shift + Alt + F", action: "Format XML in the input editor" },
      {
        keys: "Ctrl / Cmd + Enter",
        action: "Validate XML in the input editor",
      },
      {
        keys: "ArrowLeft / ArrowRight",
        action:
          "Switch between 2-space and 4-space indentation when focused on the indent toggle",
      },
    ],
    tipsOrLimits: [
      "100% local browser memory execution: zero network uploads, zero third-party requests, zero console logging, and zero persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "Only XML 1.0 predefined entities (&amp;, &lt;, &gt;, &quot;, &apos;) and valid numeric character references are permitted; custom/external entities are hard-blocked.",
      "Candidate limits (A-013 / A-016, pending formal freeze): 5 MiB UTF-8 max input size, 256 max nesting depth, 200,000 max AST nodes, and 2/4 spaces + LF output.",
      "Editing input or switching indentation immediately clears stale results; the Clear button remains available whenever any input, error, or non-default option is present.",
    ],
    faq: [
      {
        q: "Why was my DOCTYPE or <!ENTITY> declaration rejected?",
        a: "To strictly prevent XXE (XML External Entity) attacks, external DTD fetches, and Billion Laughs entity expansion DoS, all external/parameter/custom entity declarations are hard-blocked. Only bare <!DOCTYPE name> without external or entity declarations is allowed.",
      },
      {
        q: "Will formatting or minifying break whitespace inside rich text tags like <p>Hello <b>world</b> !</p>?",
        a: 'No. Mixed-content elements and xml:space="preserve" scopes are serialized verbatim so spaces around inline elements remain intact.',
      },
    ],
  },
  "zh-CN": {
    toolId: "xml-formatter",
    module: "data-format",
    name: "XML 格式化/压缩",
    summary:
      "纯浏览器本地内存执行 XML 1.0 格式化、压缩与基础校验，内置 XXE 与外部实体硬拦截、混合内容空白保护及可点击行列错误定位。",
    quickStart: [
      "在左侧输入区粘贴、输入或拖入本地 .xml 文件（也可点击「加载示例」体验内置嵌套与混合内容示例）。",
      "在顶部工具栏选择缩进宽度（候选默认 2 空格，或切换为 4 空格）。",
      "点击「格式化」、「压缩」或「校验」（或使用快捷键 Shift + Alt + F / Ctrl / Cmd + Enter）手动触发执行。",
      "在右侧独立只读结果区查看输出；若发生语法或安全拦截错误，可点击行列定位按钮一键跳转至输入区对应位置。",
      "支持一键复制、下载 .xml（不附加多余 BOM）或回填至输入区；点击「清空」重置全部内容并将缩进恢复为 2 空格。",
    ],
    features: [
      {
        title: "自托管安全 XML 1.0 解析与 XXE 硬拦截",
        description:
          "纯本地词法/语法级拦截外部实体（SYSTEM/PUBLIC）、外部 DTD、参数实体（%name;）、自定义内部 <!ENTITY>（防 Billion Laughs 炸弹）及外部 XInclude href，确保全程零网络外发请求。",
      },
      {
        title: '混合内容与 xml:space="preserve" 空白保护',
        description:
          '自动识别混合内容（如 <p>Hello <b>world</b> !</p>）与 xml:space="preserve" 作用域，格式化与压缩均绝不改写其内部文本空白；完整保留 XML 声明、注释、CDATA、处理指令、属性顺序与自闭合标签。',
      },
      {
        title: "候选白名单与精准不泄密诊断",
        description:
          "按 Q-03 / A-013～A-016 B 类候选契约显式实现（XML 1.0、2/4 空格、LF 换行、5 MiB / 256 层上限，待正式冻结）；错误提示严禁包含敏感输入原文，支持 1-based Unicode 码点行列点击跳转。",
      },
      {
        title: "纯内存防卡顿工作台",
        description:
          "支持本地 .xml 文件读取与拖拽、仅视图级自动换行开关、压缩率统计、大文件 Web Worker 卸载及单调递增 taskId 防竞态机制。",
      },
    ],
    shortcuts: [
      { keys: "Shift + Alt + F", action: "格式化输入区中的 XML" },
      { keys: "Ctrl / Cmd + Enter", action: "校验输入区中的 XML" },
      {
        keys: "ArrowLeft / ArrowRight",
        action: "聚焦缩进切换控件时在 2 空格与 4 空格间循环切换",
      },
    ],
    tipsOrLimits: [
      "100% 浏览器本地内存执行：零网络上传、零第三方自动请求、零控制台日志打印、零持久化（不写入 localStorage、sessionStorage 或 IndexedDB）。",
      "仅允许 XML 1.0 内置预定义实体（&amp;、&lt;、&gt;、&quot;、&apos;）及合法数字字符引用，自定义与外部实体均会被安全拦截。",
      "候选阈值（A-013 / A-016，待正式冻结）：单次输入上限 5 MiB（UTF-8 字节）、最大嵌套深度 256 层、最大节点数 200,000，格式化输出统一使用 LF 换行。",
      "修改输入或切换缩进后会立即清除旧结果与提示；只要存在任意输入、错误或非默认配置，「清空」按钮与导航均保持可用。",
    ],
    faq: [
      {
        q: "为什么包含 DOCTYPE 外部引用或 <!ENTITY> 声明的 XML 会被拦截？",
        a: "为彻底防范 XXE（外部实体注入）、外部 DTD 网络请求及 Billion Laughs 实体扩展拒绝服务攻击，工具在解析阶段直接硬拦截外部/参数/自定义实体声明，仅允许不含外部引用与实体声明的安全声明。",
      },
      {
        q: "格式化或压缩会破坏 <p>Hello <b>world</b> !</p> 这类混排标签里的空格吗？",
        a: '不会。引擎会自动识别混合内容与 xml:space="preserve" 作用域并原样保留其内部文本空白，确保语义零破坏。',
      },
    ],
  },
};
