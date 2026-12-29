import type { LocalizedToolGuide } from "../types";

export const dateFormatterGuide: LocalizedToolGuide = {
  en: {
    toolId: "date-formatter",
    module: "time-schedule",
    name: "Date Formatter",
    summary:
      "Format dates purely in browser memory across Day.js/Moment, Unicode UTS #35 (Java/date-fns), and strftime dialects with a single-pass longest-match lexer, visual pattern anatomy, click-to-insert tokens, IANA timezone & multi-locale rendering, standard formats cheat-sheet matrix, native Intl.DateTimeFormat code generator, and batch JSON/CSV export.",
    quickStart: [
      "Enter an ISO 8601 string or Unix timestamp (seconds or milliseconds), switch to Structured Fields, or click 'Now' to populate the current instant.",
      "Choose your target IANA timezone, display Locale, and pattern dialect ('Day.js / Moment', 'Unicode UTS #35', or 'strftime') in the compact top toolbar.",
      "Edit the format pattern directly or click any token card in the Token Reference panel to insert it at the cursor, and inspect the Pattern Anatomy strip.",
      "Copy any preset from the Standard Formats Matrix, switch to 'Intl Builder' to generate zero-dependency native JS/TS code, or switch to 'Batch' to format multiline logs and export JSON/CSV.",
    ],
    features: [
      {
        title: "Three Pattern Dialects & Single-Pass Anti-Pollution Lexer",
        description:
          "Supports Day.js/Moment (YYYY-MM-DD, [escaped]), Unicode UTS #35 / Java / date-fns (yyyy-MM-dd, 'escaped' / ''), and strftime (%Y-%m-%d, %%). Uses a single-pass longest-match scanner—never chained .replace()—so rendered words like 'March' or 'Monday' are never corrupted by shorter tokens.",
      },
      {
        title:
          "Year-Boundary & Confusion Trap Diagnostics (YYYY vs yyyy, DD vs dd)",
        description:
          "Accurately distinguishes Gregorian year from ISO week-year (e.g. 2024-12-30 is Gregorian 2024 but ISO 2025-W01) and day-of-month from day-of-year. Proactively displays low-saturation warnings when UTS #35 patterns mix YYYY with MM/dd or DD with yyyy/MM.",
      },
      {
        title: "Standard Formats Matrix & Fixed-English Protocol Formats",
        description:
          "Instantly computes ISO 8601 (zoned & UTC), RFC 3339, HTTP-date (RFC 9110 IMF-fixdate, always forced en-US + GMT), RFC 2822 (always English + numeric offset), SQL DATETIME, Slash Datetime, Locale Readable, Filename Safe, and Unix s/ms.",
      },
      {
        title: "Native Intl.DateTimeFormat Builder & Multiline Batch Export",
        description:
          "Visually compose dateStyle, timeStyle, hourCycle, calendar, and timeZoneName with multi-locale comparison and copy-ready zero-dependency JS/TS snippets, plus batch .txt/.csv import and RFC 4180 LF-only CSV (no BOM) / JSON report export.",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action:
          "Copy active formatted output or validate empty input (IME-safe)",
      },
      {
        keys: "Arrow Left / Right",
        action:
          "Switch between Custom Pattern, Intl Builder, and Batch modes when mode group is focused",
      },
    ],
    tipsOrLimits: [
      "100% local browser execution in pure memory: zero external APIs, zero third-party date libraries (no Moment/Day.js/date-fns/Luxon), zero console logging, zero persistence, and zero raw input echoing in error messages.",
      "Candidate A-013 limits: Gregorian years 0001–9999 (immune to JS Date.UTC 0001–0099 +1900 bug), pattern ≤ 256 chars, single input ≤ 512 chars, batch input ≤ 512 KiB and ≤ 5,000 lines.",
      "Escape syntax differs by dialect: [literal] in Day.js/Moment, 'literal' (and '' for a literal quote) in Unicode UTS #35, and %% in strftime. Unclosed escapes and unknown strftime directives report exact 1-based positions.",
    ],
    faq: [
      {
        q: "Why did Unicode UTS #35 warn me about 'YYYY-MM-dd'?",
        a: "In Unicode UTS #35 (Java DateTimeFormatter / date-fns), uppercase YYYY means ISO week-year, not calendar year. For dates like 2024-12-30, YYYY outputs 2025 instead of 2024. Use lowercase yyyy for calendar year.",
      },
      {
        q: "Why do HTTP-date and RFC 2822 stay in English even when Locale is set to zh-CN?",
        a: "RFC 9110 (HTTP-date) requires English weekday/month abbreviations and GMT, and RFC 2822 requires English abbreviations with a numeric offset. Forcing English ensures protocol compliance.",
      },
      {
        q: "Why is timeZoneName ignored when dateStyle or timeStyle is selected in Intl Builder?",
        a: "The ECMAScript Intl.DateTimeFormat specification forbids combining timeZoneName with dateStyle or timeStyle. Set both styles to 'none' to configure timeZoneName.",
      },
    ],
  },
  "zh-CN": {
    toolId: "date-formatter",
    module: "time-schedule",
    name: "日期格式化",
    summary:
      "纯浏览器本地零依赖多方言自定义日期格式化工具（Day.js/Moment、Unicode UTS #35、strftime），采用单趟最长匹配词法扫描器彻底杜绝二次替换污染，提供模板词元解剖与点击插入、多 Locale 与任意 IANA 时区渲染、标准格式速查矩阵、原生 Intl.DateTimeFormat 构造器与代码生成及批量 JSON/CSV 导出。",
    quickStart: [
      "在输入行粘贴 ISO 8601 字符串或 Unix 时间戳（秒/毫秒），或切换为「结构化日期时间」、点击「填入当前时间」。",
      "在顶部紧凑工具栏选择目标 IANA 时区、显示语言 Locale 与模板方言（Day.js/Moment、Unicode UTS #35 或 strftime）。",
      "直接编辑格式模板，或点击下方「快捷令牌速查」卡片在光标处精准插入令牌，并通过「模板词元解剖」核对每个段落的渲染值。",
      "在右侧一键复制 ISO/RFC/HTTP-date/SQL/文件名安全等标准格式；也可切至「Intl 构造器」生成零依赖 JS/TS 代码，或在「批量格式化」中导入多行日志并导出 JSON/CSV 报告。",
    ],
    features: [
      {
        title: "三大模板方言与单趟最长匹配防污染引擎",
        description:
          "完整覆盖 Day.js/Moment（YYYY-MM-DD、[转义]）、Unicode UTS #35 / Java / date-fns（yyyy-MM-dd、'转义' 与 ''）及 strftime（%Y-%m-%d、%%）。严格单趟从左至右最长匹配，严禁链式 .replace()，杜绝 March/Monday 被短令牌二次破坏。",
      },
      {
        title: "跨年周与易混令牌主动诊断（YYYY vs yyyy、DD vs dd）",
        description:
          "精准区分公历年与 ISO 周年（如 2024-12-30 公历为 2024 而 ISO 周为 2025-W01）以及月内日与年序数日；在 UTS #35 下混用 YYYY-MM-dd 或 yyyy-MM-DD 时主动给出低饱和警示提示。",
      },
      {
        title: "常用标准格式速查矩阵与协议合规保障",
        description:
          "同步输出 ISO 8601（目标时区偏移 / UTC Z）、RFC 3339、HTTP-date（RFC 9110，强制 en-US + GMT）、RFC 2822（强制英文缩写 + 数值偏移）、SQL DATETIME、斜杠通用、中文/Locale 可读、文件名安全与 Unix 秒/毫秒。",
      },
      {
        title: "原生 Intl.DateTimeFormat 构造器与批量报告导出",
        description:
          "可视化组合 dateStyle、timeStyle、hourCycle、calendar 与 timeZoneName，实时多 Locale 横向对比并生成零依赖 JS/TS 代码片段；批量模式支持 .txt/.csv 纯内存拖放导入与无 BOM LF RFC 4180 CSV / JSON 导出。",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "快捷复制当前格式化结果或触发空输入校验（输入法组合态安全）",
      },
      {
        keys: "方向键 ← / →",
        action:
          "在聚焦的模式分段组内循环切换自定义模板 / Intl 构造器 / 批量模式",
      },
    ],
    tipsOrLimits: [
      "100% 浏览器本地纯内存计算：零外部 API 请求、零重型第三方日期库（不引入 Moment/Day.js/date-fns/Luxon）、零 console.log 打印、零持久化（不写入 localStorage/sessionStorage/IndexedDB），所有报错绝不回显敏感原文。",
      "A-013 候选上限：公历年份 0001–9999（免疫 JS Date.UTC 低年份 +1900 陷阱），模板 ≤ 256 字符，单条输入 ≤ 512 字符，批量输入 ≤ 512 KiB 且 ≤ 5,000 行。",
      "转义语法因方言而异：Day.js/Moment 使用 [字面量]，Unicode UTS #35 使用 '字面量'（'' 表示单引号），strftime 使用 %%；未闭合转义符或未知 % 指示符将精确定位到 1-based 字符位置。",
    ],
    faq: [
      {
        q: "为什么在 Unicode UTS #35 方言下输入 YYYY-MM-dd 会出现警示？",
        a: "在 UTS #35（Java DateTimeFormatter / date-fns）中，大写 YYYY 表示 ISO 周年而非公历年；例如 2024-12-30 的 YYYY 会输出 2025。常规公历日期请使用小写 yyyy。",
      },
      {
        q: "为什么切换为中文 Locale 后，HTTP-date 和 RFC 2822 仍是英文？",
        a: "RFC 9110（HTTP-date）与 RFC 2822 协议强制要求使用英文星期/月份缩写及 GMT / 数值偏移，固定英文输出可确保协议头完全合规。",
      },
      {
        q: "为什么在 Intl 构造器中设置了 dateStyle 后，timeZoneName 不生效？",
        a: "ECMAScript Intl.DateTimeFormat 规范禁止同时指定 timeZoneName 与 dateStyle/timeStyle；将两者均设为「不设置（none）」即可自由组合 timeZoneName。",
      },
    ],
  },
};
