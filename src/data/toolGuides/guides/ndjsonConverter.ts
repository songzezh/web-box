import type { LocalizedToolGuide } from "../types";

export const ndjsonConverterGuide: LocalizedToolGuide = {
  en: {
    toolId: "ndjson-converter",
    module: "data-format",
    name: "NDJSON Converter",
    summary:
      "Convert bidirectionally between NDJSON (.ndjson / .jsonl) and JSON arrays, validate every line strictly against RFC 8259, and normalize NDJSON purely in browser memory with lossless literal preservation.",
    quickStart: [
      "Paste NDJSON (one JSON value per line) or a JSON array [...] into the left input editor, import a local .ndjson / .jsonl / .json file, or load a sample from the Sample menu.",
      "Choose JSON array indentation (2 spaces, 4 spaces, or Minify) in the top toolbar, and optionally adjust blank-line policy, trailing LF newline, or download extension (.ndjson / .jsonl) under Options.",
      "Click NDJSON → JSON, JSON → NDJSON, or Normalize NDJSON (or press Ctrl / Cmd + Enter / Shift + Alt + F) to run manually.",
      "Inspect the read-only output on the right, copy or download it without BOM, or click Use as Input to round-trip convert.",
      "If syntax errors or warnings occur, click any Line/Col badge in the top bar or bottom diagnostics drawer to jump straight to that exact position in the input.",
    ],
    features: [
      {
        title: "Bidirectional NDJSON ↔ JSON Array & Normalization",
        description:
          "Converts NDJSON lines into a formatted or minified JSON array, converts top-level JSON arrays into strict single-line LF-delimited NDJSON, and normalizes existing NDJSON into compact valid lines.",
      },
      {
        title: "Lossless Literal Preservation (No Native JSON.parse)",
        description:
          "Reuses Web Box's self-built iterative RFC 8259 parser and AST serializer instead of native JSON.parse / JSON.stringify, preserving 64-bit+ integers (> Number.MAX_SAFE_INTEGER), -0, decimal notation (1.0), raw string escapes, object key order, and duplicate keys.",
      },
      {
        title: "Strict Line Splitting & Blank-Line / BOM Rules",
        description:
          "Splits NDJSON strictly on CRLF, LF, or CR without mis-splitting Unicode U+2028/U+2029 inside strings. Supports Ignore vs Strict Error blank-line policies, ignores only a leading file BOM (U+FEFF) while reporting non-leading BOMs as RFC 8259 errors, and never emits BOM in output.",
      },
      {
        title: "Global Line/Column Diagnostics & Click-to-Jump",
        description:
          "Aggregates multi-line NDJSON syntax errors (all-or-nothing, never emitting partial arrays) as well as duplicate-key and unpaired UTF-16 surrogate escape warnings using 1-based global line and Unicode code-point column coordinates.",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "Run the active conversion direction (defaults to NDJSON → JSON)",
      },
      {
        keys: "Shift + Alt + F",
        action: "Validate and normalize NDJSON in the input editor",
      },
      {
        keys: "ArrowLeft / ArrowRight",
        action: "Switch between 2 spaces, 4 spaces, and Minify when focused on the indent selector",
      },
    ],
    tipsOrLimits: [
      "100% local in-memory browser execution: zero network uploads, zero console logging of user data, and zero persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "Candidate A-013 resource limits: 5 MiB UTF-8 input cap, 100,000 records per run, 128 nesting depth levels, and 10,000 detailed error/warning entries per category (with total count preserved on truncation).",
      "Inputs larger than 256 KiB automatically offload to a dedicated local Web Worker with monotonic taskId race protection and immediate cancellation on edit or clear.",
      "Editing the input or changing any option immediately invalidates stale output so results never go out of sync.",
    ],
    faq: [
      {
        q: "Why does JSON → NDJSON reject a top-level JSON object {}?",
        a: "NDJSON represents a sequence of JSON values separated by newlines. To avoid silently altering data shape, JSON → NDJSON requires a top-level JSON array [...] (an empty array [] is valid and yields 0 records).",
      },
      {
        q: "Why not use native JSON.parse and JSON.stringify?",
        a: "Native JSON.parse silently rounds integers above 9007199254740991, drops -0 and trailing decimals like 1.0, and overwrites duplicate keys. The built-in RFC 8259 engine preserves all raw literals losslessly.",
      },
    ],
  },
  "zh-CN": {
    toolId: "ndjson-converter",
    module: "data-format",
    name: "NDJSON 转换",
    summary:
      "纯浏览器本地内存实现 NDJSON（.ndjson / .jsonl）与 JSON 数组双向保真互转、逐行 RFC 8259 校验与规范化压缩，支持全局行列精准报错跳转。",
    quickStart: [
      "在左侧输入区粘贴 NDJSON（每行一条 JSON 值）或 JSON 数组 [...]，也可导入/拖入本地 .ndjson / .jsonl / .json 文件，或点击「示例」主动载入示例。",
      "在顶部工具栏选择 JSON 缩进（2 空格 / 4 空格 / 压缩），并在「选项」中按需配置空行策略（忽略空行 / 严格报错）、末尾保留 LF 换行及下载扩展名（.ndjson / .jsonl）。",
      "点击「NDJSON → JSON」「JSON → NDJSON」或「规范化 NDJSON」（或使用快捷键 Ctrl / Cmd + Enter、Shift + Alt + F）手动触发执行。",
      "在右侧只读输出区查看结果，支持一键复制、无 BOM 下载或点击「回填输入」进行反向互转验证。",
      "若存在语法错误、重复键或未配对代理项警告，点击顶部状态条或底部折叠诊断列表中的「第 X 行，第 Y 列」即可精准跳转并选中左侧源码。",
    ],
    features: [
      {
        title: "NDJSON ↔ JSON 数组双向互转与规范化",
        description:
          "支持 NDJSON 逐行校验转 JSON 数组（2/4 空格或压缩）、顶层 JSON 数组转严格单行 LF 分隔 NDJSON，以及已有 NDJSON 的逐行校验与紧凑规范化。",
      },
      {
        title: "拒绝原生 JSON.parse，全量字面量无损保真",
        description:
          "复用全站自研迭代式 RFC 8259 解析与序列化引擎，完整保留超过 Number.MAX_SAFE_INTEGER 的超大整数、-0、小数写法（1.0）、原始字符串转义、对象键顺序及重复键，杜绝静默精度丢失。",
      },
      {
        title: "严格换行切分与空行 / BOM 边界处理",
        description:
          "仅按 CRLF / LF / CR 切分记录，绝不将字符串内的 U+2028 / U+2029 误作换行；支持忽略空行（统计个数）与严格报错双策略；仅忽略文件开头 U+FEFF BOM（非开头 BOM 按语法错误精确报错），所有输出均不带 BOM。",
      },
      {
        title: "全局行列定位、全有或全无与防竞态",
        description:
          "统一按 1-based 全局行号与 Unicode 码点列号聚合多行错误与警告；遇错严禁输出残缺数组；超过 256 KiB 自动分流至本地 Web Worker 并支持编辑/清空即时中断。",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "执行当前/上次转换方向（默认 NDJSON → JSON）",
      },
      {
        keys: "Shift + Alt + F",
        action: "对左侧输入执行 NDJSON 逐行校验与规范化",
      },
      {
        keys: "ArrowLeft / ArrowRight",
        action: "聚焦缩进切换控件时在 2 空格 / 4 空格 / 压缩之间循环切换",
      },
    ],
    tipsOrLimits: [
      "100% 纯浏览器本地内存执行：零网络上传、零第三方请求、零控制台数据日志、零持久化（不写入 localStorage / sessionStorage / IndexedDB）。",
      "A-013 候选资源上限：单次输入上限 5 MiB（UTF-8 字节）、最多 100,000 条记录、最大嵌套深度 128 层、每类错误/警告明细最多展示 10,000 项（超出自动截断并保留真实总数）。",
      "修改输入文本或切换任意配置项后会立即清空旧结果与诊断状态，防止展示过期输出。",
      "空数组 [] 转换为 NDJSON 属于合法边界，会生成 0 条记录并给出中性状态提示。",
    ],
    faq: [
      {
        q: "为什么 JSON → NDJSON 拒绝顶层对象 {}？",
        a: "NDJSON 由多条顶层 JSON 记录按行组成。为避免静默改变数据结构，反向转换要求输入顶层必须为 JSON 数组 [...]；空数组 [] 会合法输出 0 条记录。",
      },
      {
        q: "为什么不直接用浏览器原生 JSON.parse / JSON.stringify？",
        a: "原生 JSON.parse 会静默舍入 64 位长整型 ID、丢失 -0 与 1.0 小数写法，并静默覆盖重复键。自研引擎直接基于原始字面量无损序列化，确保数据严格保真。",
      },
    ],
  },
};
