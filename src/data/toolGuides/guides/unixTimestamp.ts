import type { LocalizedToolGuide } from "../types";

export const unixTimestampGuide: LocalizedToolGuide = {
  en: {
    toolId: "unix-timestamp",
    module: "time-schedule",
    name: "Unix Timestamp Converter",
    summary:
      "Convert strictly between Unix timestamps (seconds or milliseconds) and UTC/local ISO-8601 dates in Single or multiline Batch mode (merged T-48), with DST gap/overlap detection, CSV/JSON export, and pure in-memory bidirectional linking with World Clock.",
    quickStart: [
      "In Single mode, enter a Unix timestamp in the left panel (Timestamp → Date) or an offset-free ISO date/time (YYYY-MM-DDTHH:mm:ss or .sss) in the right panel (Date → Timestamp) with explicit unit and zone.",
      "Switch to Batch mode in the top toolbar to convert up to 5,000 lines (512 KiB) at once—paste multiline timestamps or dates, or drop a local .txt / .csv / .log file.",
      "In Batch Timestamp → Date mode, choose explicit Seconds (default), Milliseconds, or opt-in Auto (|value| ≥ 1e11 treated as ms, fractional or < 1e11 as s) with per-row unit badges.",
      "Filter by Valid / Errors / Ambiguous, click line numbers to jump in the editor, inspect any row in Single mode, jump to World Clock ↗, or export full results to RFC 4180 CSV / JSON.",
    ],
    features: [
      {
        title: "Single Mode Strict Validation (T-05 Contract)",
        description:
          "Never guesses unit from digit length or silently trims whitespace in Single mode. Seconds accept signed integers or up to 3 decimal places; milliseconds accept signed integers only; dates require offset-free YYYY-MM-DDTHH:mm:ss(.sss) within years 0001–9999.",
      },
      {
        title: "Multiline Batch Conversion & Export (Merged T-48)",
        description:
          "Converts up to 5,000 lines / 512 KiB locally with UTF-8 BOM stripping, per-line error isolation (never treats invalid or blank lines as 0), optional deterministic Auto unit detection (≥ 1e11 ms), copy-all-valid, and no-BOM RFC 4180 CSV / JSON export.",
      },
      {
        title: "Local DST Gap & Overlap Protection",
        description:
          "Non-existent spring-forward DST gap times are explicitly rejected; ambiguous fall-back times surface both candidate offsets in Single mode (or flag the row as Ambiguous in Batch mode for one-click Single-mode inspection).",
      },
      {
        title: "Bidirectional World Clock Linking",
        description:
          "Send any single or batch-converted instant (including negative pre-1970 or DST timestamps) to World Clock via in-memory route state, or jump in from World Clock / Cron / Date Diff / ISO 8601 Parser.",
      },
    ],
    tipsOrLimits: [
      "100% local browser execution using native Date and Intl.DateTimeFormat: zero external requests and zero persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "Batch mode enforces A-013 candidate limits (512 KiB UTF-8, 5,000 lines) before processing and rejects unpaired UTF-16 surrogates without producing partial fake results.",
      "Inputs start clean and empty on every fresh load or refresh; one-time route state from other time tools is automatically cleared after consumption.",
    ],
    faq: [
      {
        q: "How does Auto unit detection work in Batch mode vs. Single mode?",
        a: "Single mode always requires explicit Seconds or Milliseconds per T-05 strict rules. Batch Timestamp → Date defaults to explicit Seconds, and offers an opt-in Auto option: decimal values or integers with |value| < 1e11 are treated as seconds, while integers with |value| ≥ 1e11 (12+ digits) are treated as milliseconds, with every row labeled s or ms.",
      },
      {
        q: "What happens if a batch contains invalid or blank lines?",
        a: "Blank lines are skipped and counted separately; invalid lines report a line-level error without affecting valid rows and are never silently coerced to 0.",
      },
    ],
  },
  "zh-CN": {
    toolId: "unix-timestamp",
    module: "time-schedule",
    name: "Unix 时间戳转换",
    summary:
      "支持「单条互转」与「批量转换（合并原 T-48）」双模式：在秒/毫秒 Unix 时间戳与 UTC/本地 ISO-8601 日期之间严格互转，支持本地夏令时缺口/歧义检测、无 BOM CSV/JSON 导出及与世界时钟（T-46）纯内存双向联动。",
    quickStart: [
      "在「单条互转」模式下，左侧输入时间戳（显式选择秒/毫秒与 UTC/本地），右侧输入无偏移 ISO 日期时间（YYYY-MM-DDTHH:mm:ss，可选 1～3 位毫秒）反向换算。",
      "点击顶部工具栏切换至「批量转换」模式，可粘贴最多 5,000 行（512 KiB）时间戳或日期，或拖放导入本地 .txt / .csv / .log 文件。",
      "批量「时间戳 → 日期」默认采用显式秒，可切换毫秒或显式启用「自动 (≥1e11 毫秒)」（含小数或 |值| < 1e11 判为秒，整数 |值| ≥ 1e11 判为毫秒，逐行标注 s/ms）。",
      "批量结果支持按成功/错误/歧义筛选、点击行号跳转输入行、单行钻取到单条模式或跳转世界时钟 ↗，以及一键复制有效结果和导出 RFC 4180 CSV / JSON。",
    ],
    features: [
      {
        title: "单条模式严格校验（T-05 契约）",
        description:
          "单条模式绝不猜测单位、不静默修剪首尾空白；秒级允许带符号整数或最多 3 位小数，毫秒仅允许整数；日期输入严格要求 0001–9999 年范围内无偏移的 YYYY-MM-DDTHH:mm:ss(.sss)。",
      },
      {
        title: "多行批量转换与导出（合并 T-48）",
        description:
          "纯本地逐行处理最多 5,000 行 / 512 KiB，自动剥离开头 UTF-8 BOM 并提示，错误行与空行独立报告绝不按 0 处理，支持单行钻取、一键复制有效结果与无 BOM RFC 4180 CSV / JSON 导出。",
      },
      {
        title: "本地夏令时缺口与重复时刻处理",
        description:
          "本地时区日期转时间戳命中春季夏令时跳变缺口明确报错拒绝；命中秋季回拨重复时刻在单条模式提供双候选偏移点选，在批量模式标记为「歧义」并支持一键跳转单条模式精确选择。",
      },
      {
        title: "跨工具纯内存联动",
        description:
          "单条结果与批量有效行均可携带精确时刻一键跳转世界时钟（T-46）查看全球时间，同时支持接收来自世界时钟、Cron 解析、日期差与 ISO 8601 解析的一次性内存路由跳转。",
      },
    ],
    tipsOrLimits: [
      "100% 浏览器本地原生 Date / Intl 计算：零外部请求、纯内存零持久化（严禁写入 localStorage、sessionStorage 或 IndexedDB）。",
      "批量模式前置校验 A-013 候选上限（512 KiB / 5,000 行）与未配对 UTF-16 代理项，超限时直接拒绝且不输出部分伪结果。",
      "页面初始打开或刷新始终保持干净空态；来自其他时间工具的一次性路由状态在消费后即刻清理，刷新不会残留旧时刻。",
    ],
    faq: [
      {
        q: "批量模式的「自动识别」与单条模式有什么区别？",
        a: "单条模式严格遵循 T-05 规范，始终要求显式选择秒或毫秒；批量「时间戳 → 日期」默认同样为显式秒，仅在用户主动选择「自动 (≥1e11 毫秒)」时按确定性阈值识别（含小数或 |值| < 1e11 判为秒，整数 |值| ≥ 1e11 判为毫秒），并在每行显式标注 s 或 ms。",
      },
      {
        q: "批量输入中混有空行或非法行会怎样？",
        a: "空行会被安全跳过并单独计数；非法行仅在对应行号报告错误，绝不会把错误行静默当作 0，也不影响其他合法行的转换与导出。",
      },
    ],
  },
};
