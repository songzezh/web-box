import type { LocalizedToolGuide } from "../types";

export const cronParserGuide: LocalizedToolGuide = {
  en: {
    toolId: "cron-parser",
    module: "time-schedule",
    name: "Cron Expression Parser",
    summary:
      "Parse and explain standard 5-field UNIX/Vixie and 6-field (seconds) Cron expressions locally with preset macros, interactive field highlighting, bilingual natural-language summaries, timezone/DST-aware next-run previews, and pure in-memory links to Timestamp & World Clock.",
    quickStart: [
      "Choose 5-Field (Standard: minute hour day month weekday) or 6-Field (Seconds: second minute hour day month weekday) in the top toolbar.",
      "Type a Cron expression (or a preset macro such as @daily or @hourly), or pick a preset from Examples to populate the input on demand.",
      "Move the cursor across fields to highlight the active field on the ruler and inspect its valid range and per-field breakdown.",
      "Select a target timezone (Local, UTC, or common IANA zones) and preview the next 5 / 10 / 20 trigger times, or click Timestamp / World Clock on any row to inspect that exact instant.",
    ],
    features: [
      {
        title: "5-Field & 6-Field Dialects + Preset Macros",
        description:
          "Supports standard UNIX/Vixie 5-field expressions and 6-field Quartz/Spring expressions with seconds, plus @yearly, @annually, @monthly, @weekly, @daily, @midnight, and @hourly macro expansion.",
      },
      {
        title: "Strict Syntax Validation & Exact Field Diagnostics",
        description:
          "Supports *, ?, comma lists, ranges (-), steps (/), month aliases (JAN–DEC), weekday aliases (SUN–SAT), and Sunday 0/7 normalization. Invalid field counts, out-of-range values, /0 steps, or reversed ranges report the exact failing field and clear stale results.",
      },
      {
        title: "Timezone & DST-Aware Next-Run Engine",
        description:
          "Computes upcoming trigger times via native Intl.DateTimeFormat hierarchical jump-ahead (year → month → day → hour → minute → second), annotating UTC offsets, DST active badges, DST fall-back overlaps, and skipped spring-forward gaps while bounding searches to prevent freezes on unreachable dates like Feb 31.",
      },
      {
        title: "Pure In-Memory Cross-Tool Linking",
        description:
          "Send any predicted trigger instant directly to Unix Timestamp Converter (T-05) or World Clock (T-46) via one-time in-memory route state without writing to browser storage.",
      },
    ],
    tipsOrLimits: [
      "100% local browser execution with zero external libraries, zero network calls, and zero persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "DOM/DOW combination follows the standard UNIX OR rule: when both Day (Month) and Day (Week) are restricted (neither '*' nor '?'), dates matching either condition will trigger.",
      "Next-run calculation searches up to 8 years ahead (covering leap years such as Feb 29) and gracefully terminates with a clear notice for unreachable schedules like 0 0 31 2 *.",
    ],
    faq: [
      {
        q: "How are Day of Month and Day of Week combined when both are specified?",
        a: "Following standard UNIX/Vixie Cron semantics, when both Day (Month) and Day (Week) are restricted, a date matches if either condition is true (logical OR). Use '*' or '?' on the field you do not want to restrict.",
      },
      {
        q: "Why does 0 0 31 2 * say no matching trigger times were found instead of hanging?",
        a: "February 31 never exists in the Gregorian calendar. The jump-ahead scheduler enforces an 8-year and iteration cap so unreachable dates finish in under a millisecond with a clear message.",
      },
    ],
  },
  "zh-CN": {
    toolId: "cron-parser",
    module: "time-schedule",
    name: "Cron 表达式解析",
    summary:
      "纯本地解析标准 5 位（UNIX/Vixie）与 6 位含秒（Quartz/Spring）Cron 表达式及常用预设宏，提供交互式字段标尺、逐字段拆解、中英双语自然语言说明、时区与夏令时感知的未来触发时间推演，并支持纯内存联动至时间戳与世界时钟。",
    quickStart: [
      "在顶部工具栏选择方言模式：「5 位标准（分 时 日 月 周）」或「6 位含秒（秒 分 时 日 月 周）」。",
      "在输入框中输入 Cron 表达式（或 @daily、@hourly 等预设宏），也可点击右上角「常用示例」按需填入。",
      "移动输入光标时，下方字段标尺与拆解表会同步高亮当前所在字段并提示合法取值范围。",
      "切换目标时区（本地 / UTC / 常用 IANA 时区）查看未来 5 / 10 / 20 次触发时刻，悬停任意行可一键复制 ISO 时间或跳转至时间戳 / 世界时钟查看。",
    ],
    features: [
      {
        title: "5 位 / 6 位双模式与预设宏展开",
        description:
          "完整支持标准 5 位 UNIX/Vixie Cron 与 6 位含秒 Cron 表达式，并支持 @yearly、@annually、@monthly、@weekly、@daily、@midnight、@hourly 自动展开与标注。",
      },
      {
        title: "严格语法校验与精准出错字段定位",
        description:
          "支持通配符 *、不指定 ?（仅日/周）、列表 ,、范围 -、步长 /、月份别名（JAN–DEC）、星期别名（SUN–SAT）及周日 0 与 7 归一；遇字段数不匹配、越界、/0 步长或非法范围立即精准定位出错字段并清空旧结果。",
      },
      {
        title: "时区与夏令时感知的跳跃推演引擎",
        description:
          "基于浏览器原生 Intl.DateTimeFormat 按年→月→日→时→分→秒逐级跳跃推进，标注 UTC 偏移、DST 徽标、夏令时回拨及跳过的拨快缺口，并设年份与迭代上限防止 2 月 31 日等不可达表达式导致卡死。",
      },
      {
        title: "纯内存跨工具联动（T-05 / T-46）",
        description:
          "支持将任意推演出的触发时刻通过一次性内存路由态一键带入「Unix 时间戳转换」或「世界时钟与时区」查看，刷新目标页自动恢复默认态。",
      },
    ],
    tipsOrLimits: [
      "100% 浏览器本地纯 TypeScript 计算：零第三方 Cron/日期库、零外部网络请求、纯内存零持久化（严禁写入 localStorage、sessionStorage 或 IndexedDB）。",
      "日（DOM）与周（DOW）同时限定时遵循标准 UNIX OR 逻辑：满足任一条件即触发；若只需限定其中一个，请将另一个设为 '*' 或 '?'。",
      "推演窗口默认向未来检索 8 年（完整覆盖 2 月 29 日闰年），对 0 0 31 2 * 等永不触发的表达式会在毫秒内优雅终止并给出明确提示。",
    ],
    faq: [
      {
        q: "当「日」和「周」两个字段同时设置了具体数值时如何匹配？",
        a: "遵循标准 UNIX/Vixie Cron 的 OR 规则：只要日期满足「日」或「周」中的任意一个条件就会触发。若不希望同时生效，请将不需要限定的字段设为 '*' 或 '?'。",
      },
      {
        q: "输入 0 0 31 2 *（2 月 31 日）这类永不触发的表达式会导致页面卡死吗？",
        a: "不会。推演引擎采用逐级跳跃算法并内置 8 年时间窗口与迭代步数上限，不可达日期会在毫秒内优雅终止并提示「在可推演时间范围内无匹配触发时间」。",
      },
    ],
  },
};
