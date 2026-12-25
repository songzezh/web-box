import type { LocalizedToolGuide } from "../types";

export const unixTimestampGuide: LocalizedToolGuide = {
  en: {
    toolId: "unix-timestamp",
    module: "time-schedule",
    name: "Unix Timestamp Converter",
    summary:
      "Convert strictly between Unix timestamps (seconds or milliseconds) and UTC/local ISO-8601 dates with DST gap/overlap detection, multi-format copy, and pure in-memory bidirectional linking with World Clock.",
    quickStart: [
      "Enter a Unix timestamp in the left panel (Timestamp → Date) and explicitly choose Seconds (s) or Milliseconds (ms) and UTC or Local zone.",
      "Enter an offset-free ISO date/time (YYYY-MM-DDTHH:mm:ss or .sss) in the right panel (Date → Timestamp) to convert back to normalized seconds or milliseconds.",
      "Click Now in either panel to populate the current instant on demand, or click the live toolbar clock to copy current Unix seconds/milliseconds.",
      "Click View in World Clock ↗ on any valid result card to jump straight to World Clock in Convert mode at that exact instant.",
    ],
    features: [
      {
        title: "Strict Unit & Format Validation (T-05 Contract)",
        description:
          "Never guesses unit from digit length or silently trims whitespace. Seconds accept signed integers or up to 3 decimal places; milliseconds accept signed integers only; dates require offset-free YYYY-MM-DDTHH:mm:ss(.sss) within years 0001–9999.",
      },
      {
        title: "Local DST Gap & Overlap Protection",
        description:
          "When converting local wall-clock dates, non-existent spring-forward DST gap times are explicitly rejected, while ambiguous fall-back times surface both candidate offsets for explicit user selection.",
      },
      {
        title: "Bidirectional World Clock Linking",
        description:
          "Send any converted instant (including negative pre-1970 or DST timestamps) to World Clock via in-memory route state, or jump in from any World Clock card to inspect and copy all ISO-8601 and Unix formats immediately.",
      },
      {
        title: "Multi-Format Breakdown & One-Click Copy",
        description:
          "Every valid conversion displays millisecond-precision ISO-8601 (UTC & Local), human-readable strings, Unix seconds, and Unix milliseconds with individual copy actions.",
      },
    ],
    tipsOrLimits: [
      "100% local browser execution using native Date and Intl.DateTimeFormat: zero external requests and zero persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "Inputs start clean and empty on every fresh load or refresh; one-time route state from World Clock is automatically cleared after consumption.",
      "Date inputs must not include trailing Z or numeric offsets—choose UTC or Local via the zone toggle instead.",
    ],
    faq: [
      {
        q: "Why doesn't the tool auto-detect seconds vs. milliseconds from the number of digits?",
        a: "Per T-05 strict rules, digit-length guessing causes silent errors for historical or negative timestamps (e.g., 1970-01-01 or pre-epoch dates). Choose Seconds or Milliseconds explicitly.",
      },
      {
        q: "What happens if I refresh the page after jumping here from World Clock?",
        a: "The linked instant is passed solely through one-time in-memory route state and cleared upon receipt, so refreshing cleanly resets the page to its empty initial state.",
      },
    ],
  },
  "zh-CN": {
    toolId: "unix-timestamp",
    module: "time-schedule",
    name: "Unix 时间戳转换",
    summary:
      "在秒/毫秒 Unix 时间戳与 UTC/本地 ISO-8601 日期之间严格互转，支持本地夏令时缺口/歧义检测、多格式一键复制，并与世界时钟（T-46）纯内存双向联动。",
    quickStart: [
      "在左侧「时间戳 → 日期」面板输入时间戳，并显式选择单位（秒 s / 毫秒 ms）与目标时区（UTC / 本地）。",
      "在右侧「日期 → 时间戳」面板输入无偏移 ISO 日期时间（YYYY-MM-DDTHH:mm:ss，可选 1～3 位毫秒）反向换算为规范化时间戳。",
      "可按需点击面板内的「当前时刻」按钮填入当前时间，或点击顶部实时参考条一键复制当前 Unix 秒/毫秒。",
      "在任意有效转换结果卡片上点击「在世界时钟查看 ↗」，即可携带该精确时刻跳转至世界时钟并自动进入换算模式。",
    ],
    features: [
      {
        title: "严格单位与格式校验（T-05 契约）",
        description:
          "不根据数字位数猜测单位，不静默修剪首尾空白；秒级允许带符号整数或最多 3 位小数，毫秒仅允许整数；日期输入严格要求 0001–9999 年范围内无偏移的 YYYY-MM-DDTHH:mm:ss(.sss)。",
      },
      {
        title: "本地夏令时缺口与重复时刻处理",
        description:
          "在本地时区执行日期转时间戳时，命中春季夏令时跳变缺口明确报错拒绝；命中秋季回拨重复时刻展示两个候选偏移由用户显式选择，绝不静默猜测。",
      },
      {
        title: "与世界时钟双向纯内存联动",
        description:
          "支持从转换结果一键携带精确时刻（含负时间戳或夏令时时刻）在世界时钟中查看全球时间；也可从世界时钟卡片或换算条一键跳入本工具自动填入并解析。",
      },
      {
        title: "多格式解析与一键复制",
        description:
          "每次有效转换同步展示精确到毫秒的 ISO-8601（UTC 与本地）、人类可读时间、Unix 秒与 Unix 毫秒，支持逐项一键复制。",
      },
    ],
    tipsOrLimits: [
      "100% 浏览器本地原生 Date / Intl 计算：零外部请求、纯内存零持久化（严禁写入 localStorage、sessionStorage 或 IndexedDB）。",
      "页面初始打开或刷新始终保持干净空态；来自世界时钟的一次性路由状态在消费后即刻清理，刷新不会残留旧时刻。",
      "日期输入框不支持末尾携带 Z 或数字偏移，请通过上方的 UTC / 本地时区开关指定。",
    ],
    faq: [
      {
        q: "为什么不根据位数自动判断秒和毫秒？",
        a: "按 T-05 严格规范，按位数猜测容易在 1970 年前后或负时间戳场景产生静默误判，因此要求用户显式选择秒或毫秒。",
      },
      {
        q: "从世界时钟跳转过来后刷新页面会怎样？",
        a: "跨工具时刻仅通过一次性内存路由态（location.state）传递并在接收后立即清除，刷新页面会自动恢复干净初始空态。",
      },
    ],
  },
};
