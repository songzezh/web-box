import type { LocalizedToolGuide } from "../types";

export const csvJsonGuide: LocalizedToolGuide = {
  en: {
    toolId: "csv-json",
    module: "data-format",
    name: "CSV / JSON Converter",
    summary:
      "Convert bidirectionally between RFC 4180 CSV/TSV and JSON purely in browser memory with delimiter auto-detection, type inference control, nested object flattening, Excel UTF-8 BOM export, and table preview.",
    quickStart: [
      "Choose the conversion direction (CSV → JSON or JSON → CSV) in the top toolbar.",
      "Paste data into the left input editor, drag-and-drop a local .csv / .tsv / .json file, or click Load Example.",
      "Adjust delimiter, header handling, type inference, JSON indentation, or nested object flattening as needed.",
      "Click Convert (or press Ctrl / Cmd + Enter) to view results in the right read-only pane, switching between Source and Table preview.",
      "Copy the result, swap it back to input for round-trip verification, or download as .json / .csv (with optional Excel UTF-8 BOM).",
    ],
    features: [
      {
        title: "Strict RFC 4180 CSV/TSV State-Machine Parser",
        description:
          'Handles quoted fields, escaped double quotes (""), embedded delimiters, multiline CRLF/LF cells, leading UTF-8 BOM stripping, duplicate header deduplication, and 1-based line/column syntax errors.',
      },
      {
        title: "Safe Type Inference & Precision Preservation",
        description:
          'Keeps all cells as strings by default to protect leading zeros (e.g. "00123") and 64-bit IDs. When Infer Types is enabled, booleans, null, and safe-range numbers convert cleanly while unsafe large integers remain strings.',
      },
      {
        title: "Flexible JSON → CSV & Nested Object Flattening",
        description:
          "Aggregates dynamic headers across heterogeneous object arrays, supports 2D arrays and single objects, and lets you flatten nested objects via dot notation (e.g. user.name) or serialize them as compact JSON strings.",
      },
      {
        title: "Table Preview & Excel UTF-8 BOM Export",
        description:
          "Inspect structured output in a sticky-header table preview (safely capped at 200 rows for large datasets) and optionally prepend a UTF-8 BOM on CSV download so Excel displays Chinese/UTF-8 text without garbling.",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "Trigger CSV ↔ JSON conversion in the input editor",
      },
    ],
    tipsOrLimits: [
      "100% local in-memory execution with zero external network requests and zero browser persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "Input is capped at 5 MiB (UTF-8 bytes) and 100,000 rows; table preview renders up to 200 rows while Copy and Download always export the complete dataset.",
      "If any CSV cell starts with a spreadsheet formula prefix (=, +, -, @), a non-mutating advisory warning is shown before opening in Excel.",
      "Editing input or changing conversion options immediately clears stale output to prevent out-of-sync results.",
    ],
    faq: [
      {
        q: "Why does Chinese text look garbled when opening a downloaded CSV in Excel?",
        a: "Microsoft Excel on Windows often assumes legacy encodings unless a UTF-8 BOM is present. Enable the 'Excel BOM' toggle before clicking Download .csv to prepend a UTF-8 BOM automatically.",
      },
      {
        q: "What is the difference between Flatten and JSON String for nested objects?",
        a: "Flatten expands nested object keys into dot-separated columns (e.g. address.city), whereas JSON String keeps only top-level keys and serializes nested objects/arrays as compact JSON inside the cell.",
      },
    ],
  },
  "zh-CN": {
    toolId: "csv-json",
    module: "data-format",
    name: "CSV/JSON 转换",
    summary:
      "纯浏览器本地内存实现 RFC 4180 CSV/TSV 与 JSON 双向转换，支持多分隔符自动识别、表头与类型推断控制、嵌套对象展平、Excel UTF-8 BOM 导出及表格预览。",
    quickStart: [
      "在顶部工具栏切换转换方向（CSV → JSON 或 JSON → CSV）。",
      "在左侧输入区粘贴文本、拖入本地 .csv / .tsv / .json 文件，或点击「加载示例」快速体验。",
      "按需配置分隔符、首行表头、类型推断、JSON 缩进或嵌套对象展平方式。",
      "点击「转换」（或按 Ctrl / Cmd + Enter），在右侧只读输出区查看源码视图或切换「表格预览」。",
      "支持一键复制、交换输入/输出双向校验，或下载本地 .json / .csv 文件（可选含 Excel UTF-8 BOM）。",
    ],
    features: [
      {
        title: "严格 RFC 4180 状态机解析",
        description:
          '完整支持双引号字段、转义双引号（""）、字段内分隔符与多行换行，自动识别并忽略前导 UTF-8 BOM，自动去重重复表头，遇到未闭合引号或非法字符时精准报告 1-based 行列号。',
      },
      {
        title: "可控类型推断与精度保护",
        description:
          '默认关闭类型推断以全部保留为字符串，防止前导零（如 "00123"）或超长 ID 失真；开启后将 true/false、null 及安全范围数字转为原生 JSON 类型，超出安全整数范围的大整数仍保留字符串。',
      },
      {
        title: "异构 JSON 表头聚合与嵌套展平",
        description:
          "支持对象数组、二维数组与单个顶层对象，按首次出现顺序自动合并异构字段表头；嵌套对象可选择按点号路径展平（如 user.name）或序列化为紧凑 JSON 字符串。",
      },
      {
        title: "安全表格预览与 Excel BOM 导出",
        description:
          "内置独立滚动表格预览（大数据集安全截断前 200 行，不影响完整复制与下载），并提供「含 Excel BOM」导出开关解决 Windows Excel 中文乱码问题。",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "在输入区聚焦时触发 CSV ↔ JSON 转换",
      },
    ],
    tipsOrLimits: [
      "纯本地浏览器内存执行，零外部网络请求、零持久化（不写入 localStorage、sessionStorage 或 IndexedDB），不打印用户输入输出。",
      "单次输入上限为 5 MiB（UTF-8 字节）与 100,000 行；表格预览最多渲染 200 行，复制与下载始终包含全部完整数据。",
      "若 CSV 单元格以公式前缀（=、+、-、@）开头，仅在状态栏给出安全提示而不篡改原始数据。",
      "修改输入或变更配置项后会立即清空旧结果，避免展示过期输出。",
    ],
    faq: [
      {
        q: "为什么导出的 CSV 用 Excel 打开中文显示乱码？",
        a: "Windows 版 Excel 默认不按 UTF-8 识别无 BOM 的 CSV 文件。在 JSON → CSV 模式下开启工具栏中的「含 Excel BOM」开关后再下载 .csv，即可正常显示中文。",
      },
      {
        q: "「点号展平」与「JSON 字符串」两种嵌套处理有什么区别？",
        a: "「点号展平」会将嵌套对象展开为 address.city 等平铺列，适合表格分析；「JSON 字符串」仅保留顶层字段，将嵌套对象或数组直接序列化为紧凑 JSON 文本放入单元格。",
      },
    ],
  },
};
