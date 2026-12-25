import type { LocalizedToolGuide } from "../types";

export const worldClockGuide: LocalizedToolGuide = {
  en: {
    toolId: "world-clock",
    module: "time-schedule",
    name: "World Clock & Timezone",
    summary:
      "Live global city clock board, day/night & working hours indicators, automatic DST detection, 24h timeline scrubber, exact IANA conversion with DST gap/overlap handling, and one-click local/ISO-8601/Unix copy.",
    quickStart: [
      "Open the tool to view a clean 3D flip-clock wall of your detected local timezone and major global hubs in Live mode.",
      "Filter by region (Board, All, APAC, Europe, Americas, MEA) or search by timezone name, major city, IANA ID, or abbreviation (e.g., PST, JST, +05:30) to add timezones.",
      "Hover or focus any clock card to reveal quick actions: copy time (Local / ISO-8601 / Unix s / Unix ms), set as base timezone, open in Unix Timestamp Converter ↗, or remove from the board.",
      "Switch to Convert mode in the top toolbar to reveal the 24h timeline scrubber (15-min steps) and Exact Time drawer (with DST Gap rejection and DST Overlap offset selection).",
      "Click Now or switch back to Live to return to real-time ticking.",
    ],
    features: [
      {
        title: "Global City Board with Half & Quarter-Hour Zones",
        description:
          "Built-in curated IANA city catalog covering UTC, APAC (including Asia/Kolkata +05:30 and Asia/Kathmandu +05:45), Europe, Americas, and MEA, plus support for adding any valid browser-supported IANA timezone.",
      },
      {
        title: "Day/Night, Working Hours & Automatic DST Badges",
        description:
          "Each card highlights working hours (09:00–18:00), morning, evening, and night periods with a 24h progress bar, cross-day markers (+1d / -1d), relative hour offset from your chosen base city, and automatic DST detection.",
      },
      {
        title: "24h Timeline Scrubber & Exact IANA Conversion (T-46)",
        description:
          "Seamlessly transition between Live ticking and Convert projection via the 24h slider or Exact Time drawer. Strictly detects non-existent DST spring-forward gaps and offers both candidate offsets for ambiguous DST fall-back times.",
      },
      {
        title: "Data-Driven 3D Flip Clock Cards",
        description:
          "Displays hours and minutes on tactile 3D split-flap cards with light/dark semantic surfaces and tabular-nums alignment. Flips smoothly only when a digit changes, automatically bypasses flip transitions during rapid timeline scrubbing to stay lag-free, and honors prefers-reduced-motion.",
      },
      {
        title: "One-Click Multi-Format Copy & Unix Timestamp Bridge",
        description:
          "Copy any city's projected or live timestamp as local text, ISO-8601, Unix seconds, or Unix milliseconds, or click Open in Unix Timestamp ↗ (from any card hover bar or the Convert bar) for pure in-memory bidirectional inspection with T-05.",
      },
    ],
    tipsOrLimits: [
      "100% local browser execution powered by native Intl.DateTimeFormat: zero external time APIs, zero third-party date libraries, and zero persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "Refreshing or leaving the page resets your pinned board, base timezone, and conversion state to defaults.",
      "Exact Time input expects a wall-clock date/time without Z or numeric offset (e.g., 2026-11-01T01:30:00); specify the timezone in the Source IANA Zone field instead.",
    ],
    faq: [
      {
        q: "Why does a spring-forward time (such as 2026-03-08T02:30 in America/New_York) show an error?",
        a: "During a Daylight Saving Time spring-forward jump, that local wall-clock hour never occurs. Per T-46 rules, the tool explicitly rejects DST gaps rather than silently shifting to another time.",
      },
      {
        q: "Why does a fall-back time show two offset buttons?",
        a: "When clocks fall back, the same wall-clock time occurs twice (once in DST and once in Standard Time). Select either candidate offset to project the exact instant across all cities.",
      },
    ],
  },
  "zh-CN": {
    toolId: "world-clock",
    module: "time-schedule",
    name: "世界时钟与时区",
    summary:
      "全球主要城市实时看板、昼夜与工作时段标识、夏令时自动检测、24 小时时间轴拖拽换算、支持 DST 缺口/歧义处理的精确 IANA 时区转换及一键复制本地/ISO-8601/Unix 时间。",
    quickStart: [
      "打开工具即进入极简「实时看板」3D 翻页时钟墙，默认置顶当前设备本地时区与全球核心时区并每秒同步走表。",
      "通过顶部轻量工具栏按大区筛选（看板 / 全部 / 亚太 / 欧洲 / 美洲 / 中东与非洲），或在搜索框输入时区名称、主要城市、IANA 标识或缩写（如 PST、硅谷、+05:30）快速添加。",
      "鼠标悬停或聚焦任意时钟卡片即可浮现操作按钮：一键复制（本地 / ISO-8601 / Unix 秒 / Unix 毫秒）、设为基准时区、在时间戳工具打开 ↗ 或移出看板。",
      "切换顶部「时区换算」模式即可展开 24 小时时间轴滑块（15 分钟步进）与「精确时刻」抽屉（严格拦截 DST 跳变缺口并为回拨重复时刻提供双候选偏移）。",
      "点击「回到实时」或切回「实时看板」即可恢复纯净的实时走表视图。",
    ],
    features: [
      {
        title: "全球主要城市看板（含半时区与刻时区）",
        description:
          "内置覆盖 UTC、亚太（含印度 Asia/Kolkata +05:30 与尼泊尔 Asia/Kathmandu +05:45）、欧洲、美洲及中东与非洲的静态城市库，并支持输入任意合法 IANA 时区动态加入看板。",
      },
      {
        title: "昼夜/工作时段与夏令时自动识别",
        description:
          "卡片实时标识工作时段（09:00–18:00）、清晨、傍晚与夜间状态及 24 小时工作时段进度条，自动计算相对基准城市的时差、跨日标记（+1d / -1d）与 DST 夏令时徽标。",
      },
      {
        title: "24h 时间轴推演与精确 IANA 换算（T-46 契约）",
        description:
          "实时走表与时间换算双态无缝融合；精确转换严格校验 IANA 时区与日历合法性，命中 DST 跳变缺口明确拒绝提示，命中 DST 回拨重复时刻展示两个候选偏移由用户选择。",
      },
      {
        title: "数据驱动 3D 翻页时钟卡片",
        description:
          "采用上下对半切割的 3D 翻页时钟卡片展示时与分（适配亮/暗黑双主题与等宽 tabular-nums 防抖），仅在数字真实变化时触发单次平滑翻页；快速拖动时间轴时自动跳过过渡防卡顿，并在系统开启减弱动态效果（prefers-reduced-motion）时自动降级。",
      },
      {
        title: "多格式一键复制与时间戳工具双向联动",
        description:
          "支持一键复制本地可读时间、ISO-8601、Unix 秒/毫秒；亦可在卡片悬停操作组或换算条点击「在时间戳工具打开 ↗」携带精确时刻跳入 T-05，或从 T-05 转换结果一键跳回本工具自动进入换算模式（纯内存路由态，刷新恢复实时）。",
      },
    ],
    tipsOrLimits: [
      "100% 浏览器本地原生 Intl.DateTimeFormat 计算：零外部时间 API 请求、零重型日期库依赖、纯内存零持久化（不写入 localStorage、sessionStorage 或 IndexedDB）。",
      "刷新或离开页面后，自定义添加的城市、基准时区与时间轴状态会自动恢复默认。",
      "精确时刻输入框要求填写不含 Z 或数字偏移的墙上时间（如 2026-11-01T01:30:00），时区请通过「源 IANA 时区」字段指定。",
    ],
    faq: [
      {
        q: "为什么输入春季夏令时跳变时刻（如 America/New_York 的 2026-03-08T02:30）会报错？",
        a: "夏令时拨快时该小时被跳过，本地墙上时间实际不存在。按 T-46 规范系统会明确拒绝并提示，而不会静默偏移到其他时刻。",
      },
      {
        q: "为什么秋季回拨时刻会出现两个偏移选项？",
        a: "夏令时回拨时同一墙上时间会出现两次（分别对应夏令时偏移与标准时偏移），点击任一候选偏移即可将该精确瞬时同步投影到所有城市卡片。",
      },
    ],
  },
};
