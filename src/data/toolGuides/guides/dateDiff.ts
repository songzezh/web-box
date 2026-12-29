import type { LocalizedToolGuide } from "../types";

export const dateDiffGuide: LocalizedToolGuide = {
  en: {
    toolId: "date-diff",
    module: "time-schedule",
    name: "Date Diff & Workday Calculator",
    summary:
      "Calculate exact DST-free calendar day differences, week/month/year decompositions, weekday distributions, and workdays with configurable weekends and pure-local custom holidays/makeup workdays, plus business-day date offsetting, stateless target-date countdowns, and in-memory linking to Timestamp & World Clock.",
    quickStart: [
      "Choose 'Date Diff / Workdays' (default), 'Date Offset', or 'Target Countdown' in the top toolbar.",
      "Enter Start and End dates (or Target Date & optional HH:mm:ss time in Local/UTC for Target Countdown) in YYYY-MM-DD format, and select boundary mode [start, end) or [start, end].",
      "Choose a weekend preset (Sat & Sun, Sunday only, Fri & Sat, or Custom 7-day toggle) and optionally expand 'Custom Holidays & Makeup Workdays' to paste or import .txt/.csv rules.",
      "Inspect the KPI summary, live countdown & remaining workdays, Y/M/D span, ISO week metadata, and weekday distribution; click ↗ to inspect any date in Unix Timestamp (T-05) or World Clock (T-46), or export JSON/CSV.",
    ],
    features: [
      {
        title: "DST-Immune Pure Civil Calendar Math (0001–9999)",
        description:
          "Uses pure integer Gregorian epoch-day arithmetic (Howard Hinnant's algorithm) instead of local millisecond subtraction—eliminating ±1 day DST drift and JavaScript Date 0001–0099 year bugs while strictly rejecting invalid rollover dates like 2026-02-29.",
      },
      {
        title: "O(1) Workdays, Weekday Distribution & Boundary Modes",
        description:
          "Switches cleanly between Exclusive [start, end) and Inclusive [start, end] semantics, supports backward date ranges with explicit signed totals, and computes Monday–Sunday distributions in O(1) time even across 9,999 years.",
      },
      {
        title: "Pure-Local Custom Holidays & Makeup Workdays with Conflict Guard",
        description:
          "Supports single dates, closed ranges (~, .., to), comments (#, //), optional notes, UTF-8 BOM stripping, and .txt/.csv import. Holidays falling on weekends are never double-deducted, makeup days on regular workdays are never double-added, and overlapping holiday/makeup dates trigger a blocking conflict error with 1-based line jumps.",
      },
      {
        title: "Business-Day Date Offset & Cross-Tool In-Memory Linking",
        description:
          "Add or subtract up to ±1,000,000 calendar or business days with infinite-loop protection when all 7 weekdays are off, and send any start, end, or target date directly to T-05 (Unix Timestamp) or T-46 (World Clock) via one-time in-memory route state.",
      },
      {
        title: "Stateless Target-Date Countdown & Remaining Workdays",
        description:
          "Compute live remaining (or elapsed) days, hours, minutes, and seconds to any target date/time in Local or UTC directly from the wall clock (recalibrated on tab visibility change, zero drift, no background notifications, resets on refresh), paired with remaining workdays under your custom weekend/holiday rules.",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "Recalculate immediately (IME-safe)",
      },
      {
        keys: "Arrow Left / Right",
        action: "Switch focused mode or boundary radio group options",
      },
    ],
    tipsOrLimits: [
      "100% local browser execution in pure memory: zero external holiday APIs, zero third-party date libraries, zero console logging, and zero persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "No built-in 'official government holiday table' is silently enabled—statutory holidays and调休 schedules change every year; all holiday and makeup rules are explicitly local custom rules.",
      "Candidate A-013 limits: year range 0001–9999, custom rule input ≤ 512 KiB, expanded custom dates ≤ 2,000 per list, offset ≤ ±1,000,000 days, displayed matched exception rows ≤ 500.",
      "Equivalent hours/minutes/seconds use pure 24h/day calendar math (DST-free). For exact physical durations across DST transitions, open the dates in T-05 or T-46.",
    ],
    faq: [
      {
        q: "What is the difference between Exclusive [start, end) and Inclusive [start, end]?",
        a: "Exclusive [start, end) counts elapsed days (end − start): e.g., 2026-01-01 to 2026-01-02 is 1 day, and same-day is 0 days. Inclusive [start, end] counts both endpoints: 2026-01-01 to 2026-01-02 is 2 days, and same-day is 1 day.",
      },
      {
        q: "Why doesn't the tool include a built-in official statutory holiday calendar?",
        a: "Statutory holidays and regional makeup-workday schedules change every year by country/region. Silently applying an outdated built-in table would cause inaccurate project or contract calculations. Instead, you can paste or import your own verified local .txt/.csv list.",
      },
      {
        q: "How is the Year / Month / Day decomposition calculated at month-end?",
        a: "It uses month-end clamped calendar anchoring from the earlier date to the later date (e.g., 2026-01-31 to 2026-02-28 is 0y 1m 0d, and 2024-01-31 to 2024-03-01 is 0y 1m 1d), guaranteeing non-negative years, months, and days.",
      },
    ],
  },
  "zh-CN": {
    toolId: "date-diff",
    module: "time-schedule",
    name: "日期差 / 工作日计算",
    summary:
      "纯浏览器本地精确计算起止日期自然日差（含年/月/日跨度、ISO 周数与星期分布）、工作日数量（支持含头含尾口径、可配置周末及纯本地自定义节假日与调休补班冲突校验），并支持基准日期加减自然日/工作日推算、无状态目标日期实时倒计时（含剩余工作日）、摘要导出及与时间戳/世界时钟纯内存联动。",
    quickStart: [
      "在顶部工具栏选择模式：「日期差 / 工作日」（默认）、「日期推算」或「目标倒计时」。",
      "输入或选择 YYYY-MM-DD 格式日期（目标倒计时模式还支持可选 24 小时制 HH:mm:ss 时刻与本地/UTC 基准），并按需切换区间口径。",
      "按需选择周末休息规则（双休 / 单休 / 中东五六 / 自定义星期），展开「自定义节假日与调休补班」可粘贴或导入本地 .txt/.csv 规则清单。",
      "在右侧查看自然日、工作日、实时倒计时与剩余工作日、星期分布与 ISO 周数元信息；点击 ↗ 可一键跳转至 T-05（时间戳）或 T-46（世界时钟），或复制摘要 / 导出 JSON、CSV。",
    ],
    features: [
      {
        title: "纯公历整数日算法与 DST 免疫（0001–9999）",
        description:
          "基于 Howard Hinnant 纯公历整数日算法实现，彻底规避本地毫秒差除以 86,400,000 引发的夏令时 ±1 天偏差以及 JS Date 低年份（0001–0099）自动加 1900 陷阱，严格拒绝 2026-02-29、2026-04-31 等静默进位非法日期。",
      },
      {
        title: "O(1) 工作日与星期分布核算及边界口径切换",
        description:
          "支持排除结束日 [start, end) 与含起止日 [start, end] 口径切换；结束早于开始时显式标注反向与带符号差值；即使跨越 0001 至 9999 年也能毫秒级完成星期分布与工作日核算。",
      },
      {
        title: "纯本地自定义节假日与调休补班（含冲突强拦截）",
        description:
          "支持单日、闭区间（~ / .. / to）、# 与 // 注释、可选备注、UTF-8 BOM 自动忽略及本地 .txt/.csv 导入；节假日落在周末不重复扣减，补班落在常规工作日不重复增加；同日冲突触发阻断报错并提供 1-based 行号跳转，报错严禁回显备注原文。",
      },
      {
        title: "工作日日期推算与纯内存跨工具联动",
        description:
          "支持对基准日期加减最多 ±1,000,000 个自然日或工作日，7 天全休无可用工作日时自动拦截防死循环；可将起止日期或推算目标日期通过一次性内存路由态带入 T-05（时间戳转换）或 T-46（世界时钟）。",
      },
      {
        title: "无状态目标日期倒计时与剩余工作日（承接原 T-49 部分能力）",
        description:
          "基于墙上时钟差（target − now）实时计算距离目标日期/时刻的剩余（或已过去）天、时、分、秒，切回标签页自动校准、不发后台通知、刷新重置；同时联动当前周末与自定义假日/补班规则核算剩余工作日。",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "立即执行计算（输入法组合态安全）",
      },
      {
        keys: "方向键 ← / →",
        action: "在当前聚焦的模式或口径分段组内循环切换",
      },
    ],
    tipsOrLimits: [
      "100% 浏览器本地纯内存计算：严禁请求任何在线节假日 API、零第三方日期库、零 console.log 打印、零持久化（不写入 localStorage、sessionStorage 或 IndexedDB）。",
      "工具不会静默内置所谓“最新官方完整法定节假日表”——各国/地区年度法定假日与调休安排动态变化，所有假日与补班规则均显式标识为「纯本地自定义规则」。",
      "A-013 候选上限：年份范围 0001–9999，单份自定义清单 ≤ 512 KiB，展开后有效自定义日期 ≤ 2,000 天/表，日期推算步进 ≤ ±1,000,000 天，命中明细展示上限 500 条。",
      "等价小时/分钟/秒按纯日历 24h/天换算（不含夏令时跳变）；如需跨夏令时精确物理时长，请点击 ↗ 在 T-05 或 T-46 中查看。",
    ],
    faq: [
      {
        q: "「排除结束日 [start, end)」与「含起止日 [start, end]」有什么区别？",
        a: "排除结束日即常规相减（结束日 − 开始日）：如 2026-01-01 至 2026-01-02 为 1 天，同日为 0 天。含起止日将首尾两天都计入工期：2026-01-01 至 2026-01-02 为 2 天，同日为 1 天。",
      },
      {
        q: "为什么不直接内置各国官方年度法定节假日？",
        a: "各国/地区法定节假日与调休补班安排每年均可能调整，静态硬编码易过期误导合同或项目排期核算。请通过本地自定义清单粘贴或导入经确认的节假日与调休安排。",
      },
      {
        q: "年 / 月 / 日日历跨度在月末（如 1 月 31 日到 2 月 28 日）如何分解？",
        a: "采用月末对齐锚点分解法：先从较早日期按整月推进并对目标月最大天数截断对齐，再计算剩余自然日（如 2026-01-31 → 2026-02-28 为 0 年 1 月 0 天，2024-01-31 → 2024-03-01 为 0 年 1 月 1 天），保证年/月/日均非负且可逆。",
      },
    ],
  },
};
