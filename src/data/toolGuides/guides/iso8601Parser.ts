import type { LocalizedToolGuide } from "../types";

export const iso8601ParserGuide: LocalizedToolGuide = {
  en: {
    toolId: "iso8601-parser",
    module: "time-schedule",
    name: "ISO 8601 Parser",
    summary:
      "Strictly parse, validate, and normalize ISO 8601 & RFC 3339 strings purely in browser memory (zero Date.parse) with lexical token anatomy, dialect diagnostics, sub-millisecond precision tracking, floating-time IANA/DST resolution, Duration & Interval inspection, and batch JSON/CSV reports.",
    quickStart: [
      "Choose 'Single' (default) or 'Batch' mode in the compact top toolbar.",
      "Select a parsing dialect: 'ISO 8601 Strict' (default), 'RFC 3339', or 'Relaxed Diagnose' to inspect dialect differences.",
      "For offset-less floating date-times, keep 'Keep Floating (No Guess)' to avoid implicit timezone assumptions, or select UTC / Local / an IANA timezone to resolve with DST Gap/Overlap detection.",
      "Inspect the Token Anatomy strip, structured fields, and multi-format normalized outputs; click ↗ to open any instant or date range directly in T-05 (Timestamp), T-46 (World Clock), or T-45 (Date Diff).",
    ],
    features: [
      {
        title: "Zero Date.parse() Hand-Written Lexical & Calendar Validator",
        description:
          "Rejects silent calendar rollovers (2026-02-29, 2026-04-31), mixed basic/extended syntax (202601-01, 2026-01-01T12:3000), non-existent 53rd ISO weeks (2025-W53), invalid ordinal days (2026-366), leap seconds (:60), and JS Date.UTC 0001–0099 +1900 bugs.",
      },
      {
        title: "ISO 8601-1 vs RFC 3339 Dialect Diagnostics",
        description:
          "Clearly distinguishes strict ISO 8601-1 (uppercase T/Z, comma or dot decimals, 24:00:00 end-of-day, no -00:00) from RFC 3339 (extended full date-time with offset required, space/lowercase t/z allowed, -00:00 unknown local offset warning, no 24:00:00 or comma decimals).",
      },
      {
        title: "Sub-Millisecond Preservation & Floating-Time DST Guard",
        description:
          "Preserves raw fractional digits (microseconds/nanoseconds up to 30 digits) with explicit JS Date millisecond-truncation warnings. Floating times never guess UTC/local implicitly; when an IANA zone is chosen, DST Gaps are blocked and DST Overlaps present both candidate offsets.",
      },
      {
        title: "Duration, Repeating Interval & Batch Report Export",
        description:
          "Validates ISO 8601 Durations (P1Y2M3DT4H, P2W; never fabricates fixed seconds for variable Year/Month units, offering an optional UTC anchor calculator) and Intervals (start/end, R[n]/start/duration capped at 20 preview items), plus batch .txt/.csv import and RFC 4180 LF-only CSV / JSON export.",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "Trigger parse validation immediately (IME-safe)",
      },
      {
        keys: "Arrow Left / Right",
        action: "Switch between Single and Batch mode when mode group is focused",
      },
    ],
    tipsOrLimits: [
      "100% local browser execution in pure memory: zero external APIs, zero third-party date libraries, zero console logging, zero persistence (no localStorage, sessionStorage, or IndexedDB), and zero raw input echoing in error messages.",
      "Candidate A-013 limits: Gregorian years 0001–9999, single expression ≤ 512 chars, fractional digits ≤ 30, repeating interval preview ≤ 20 occurrences, batch input ≤ 512 KiB and ≤ 5,000 lines.",
      "Leap second (:60) is explicitly flagged and rejected because JavaScript Date and Unix timestamps cannot represent leap seconds without silent rollover.",
    ],
    faq: [
      {
        q: "Why does ISO 8601 Strict reject '2026-12-29 16:43:00Z' or '-00:00'?",
        a: "Strict ISO 8601-1 requires an uppercase 'T' separator and forbids '-00:00'. Both are valid in RFC 3339 — switch the Dialect selector to 'RFC 3339' or 'Relaxed Diagnose' to inspect them.",
      },
      {
        q: "Why doesn't a floating time like '2026-12-29T16:43:00' show a Unix timestamp by default?",
        a: "Without a timezone offset (Z or ±HH:mm), a wall-clock time does not uniquely identify a physical instant. Rather than silently guessing UTC or browser local time, select an explicit timezone under 'Floating Time' in the toolbar.",
      },
      {
        q: "Why does 'P1M' not display an exact total in seconds?",
        a: "Calendar months vary between 28 and 31 days and years vary between 365 and 366 days. Use the built-in UTC Anchor calculator below the Duration breakdown to apply variable units to a specific starting timestamp.",
      },
    ],
  },
  "zh-CN": {
    toolId: "iso8601-parser",
    module: "time-schedule",
    name: "ISO 8601 解析",
    summary:
      "纯浏览器本地零依赖严格解析与诊断 ISO 8601 / RFC 3339 字符串（禁用 Date.parse），提供词元结构解剖、方言差异诊断、亚毫秒精度保真、浮动时间 IANA/DST 解析、持续时间与时间间隔拆解及批量 JSON/CSV 报告导出。",
    quickStart: [
      "在顶部紧凑工具栏切换「单条解析」（默认）或「批量解析」模式。",
      "按需选择解析方言：「ISO 8601 严格」（默认）、「RFC 3339 兼容」或「宽松诊断」（逐条标出方言差异）。",
      "遇到无偏移浮动时间时，默认「保持浮动（不假设）」不强猜绝对时刻；如需换算 UTC/Unix，请在「浮动时间基准」中选择 UTC、本地时区或指定 IANA 时区（自动检测 DST 缺口与回拨重叠）。",
      "在下方查看结构化词元解剖、字段分解与多格式规范化结果；点击 ↗ 可通过纯内存状态一键跳转至 T-05（时间戳）、T-46（世界时钟）或 T-45（日期差）。",
    ],
    features: [
      {
        title: "自研纯 TypeScript 解析器（彻底禁用 Date.parse）",
        description:
          "严格拦截非法日期静默进位（2026-02-29、2026-04-31）、基础与扩展混写（202601-01、2026-01-01T12:3000）、不存在的第 53 周（2025-W53）、平年 366 天、闰秒 (:60) 及 JS Date.UTC 低年份 0001–0099 自动加 1900 陷阱。",
      },
      {
        title: "ISO 8601-1 与 RFC 3339 方言差异精准诊断",
        description:
          "严格区分 ISO 8601-1（强制大写 T/Z、支持逗号小数与 24:00:00 日末、禁止 -00:00）与 RFC 3339（要求扩展完整日期时间+偏移、允许空格与小写 t/z、识别 -00:00 未知本地偏移警示、禁止 24:00:00 与逗号小数）。",
      },
      {
        title: "纳秒小数精度保真与浮动时间 DST 缺口/重叠处理",
        description:
          "完整保留原始小数串（最长 30 位）并在超过 3 位亚毫秒时显式标注 JS Date 截断警示；无偏移浮动时间绝不隐式猜测时区，指定 IANA 时区后复用 T-46 引擎阻断 DST 缺口并提供 DST 重叠双候选偏移点选。",
      },
      {
        title: "Duration / Interval 拆解与批量报告导出",
        description:
          "完整校验持续时间（P1Y2M3DT4H、P2W；含年/月变动单位绝不冒充固定秒数，提供 UTC 锚点推算器）与时间间隔（支持 R[n]/... 安全 20 条上限预览）；批量模式支持 .txt/.csv 拖放导入、1-based 行号跳转与无 BOM LF RFC 4180 CSV / JSON 导出。",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "立即执行解析校验（输入法组合态安全）",
      },
      {
        keys: "方向键 ← / →",
        action: "在聚焦的单条/批量模式分段组内循环切换",
      },
    ],
    tipsOrLimits: [
      "100% 浏览器本地纯内存计算：零外部 API 请求、零重型第三方日期库、零 console.log 打印、零持久化（不写入 localStorage/sessionStorage/IndexedDB），所有错误提示绝不回显敏感输入原文。",
      "A-013 候选上限：公历年份 0001–9999，单条输入 ≤ 512 字符，小数位数 ≤ 30 位，重复间隔预览 ≤ 20 条，批量输入 ≤ 512 KiB 且 ≤ 5,000 行。",
      "检测到闰秒 (:60) 时显式阻断并说明原因，因原生 JS Date 与 Unix 时间戳无法表示闰秒，防止静默进位。",
    ],
    faq: [
      {
        q: "为什么「ISO 8601 严格」模式会拒绝 '2026-12-29 16:43:00Z' 或 '-00:00'？",
        a: "严格 ISO 8601-1 要求日期时间之间必须使用大写 'T' 且禁止 '-00:00'；这两种写法属于 RFC 3339 规范，可切换方言至「RFC 3339 兼容」或「宽松诊断」查看。",
      },
      {
        q: "为什么无偏移浮动时间（如 '2026-12-29T16:43:00'）默认不显示 Unix 时间戳？",
        a: "缺少时区偏移的墙上时间不对应唯一绝对时刻。工具拒绝像浏览器隐式规则那样猜测 UTC 或本地时区，请在顶部「浮动时间基准」中显式选择假设时区后再换算。",
      },
      {
        q: "为什么包含年/月的持续时间（如 'P1M'）不直接显示精确总秒数？",
        a: "公历每月天数（28–31 天）与每年天数（365–366 天）不固定，按 30/365 天估算会产生误差。可在分解面板下方填入 UTC 锚点时间戳以精确推算目标时刻。",
      },
    ],
  },
};
