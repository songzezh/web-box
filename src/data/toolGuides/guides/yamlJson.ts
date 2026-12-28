import type { LocalizedToolGuide } from "../types";

export const yamlJsonGuide: LocalizedToolGuide = {
  en: {
    toolId: "yaml-json",
    module: "data-format",
    name: "YAML / JSON Converter",
    summary:
      "Convert bidirectionally between YAML 1.2 Core Schema and strict RFC 8259 JSON purely in browser memory with dangerous-tag blocking, alias-bomb protection, lossless large integers, and clickable line/column diagnostics.",
    quickStart: [
      "Paste YAML or JSON into the left input editor, drop a local .yaml / .yml / .json file, or click Example to load a sample.",
      "Click YAML → JSON or JSON → YAML (or press Ctrl / Cmd + Enter) to convert with the active options.",
      "For YAML → JSON, configure JSON indentation (2 spaces, 4 spaces, or Minify), Multi-Doc merging (---), and non-string key handling.",
      "For JSON → YAML, choose YAML indentation (2/4 spaces), string quoting (Minimal vs Force Double), line wrapping (No wrap / 80 cols), and optional --- marker.",
      "Copy the result, download as .json / .yaml, or click Use as Input to backfill the result for round-trip verification.",
    ],
    features: [
      {
        title: "YAML 1.2 Core Schema (No Norway Problem)",
        description:
          'Strictly follows YAML 1.2 Core Schema so country codes and words like "yes", "no", "on", "off", and unquoted dates remain strings instead of silently turning into booleans or Date objects. When converting JSON → YAML in Minimal mode, ambiguous strings ("true", "null", "123", "yes", "0123") are automatically quoted to prevent type loss.',
      },
      {
        title: "Hardened Security & Resource Guards",
        description:
          "Blocks executable/dangerous tags (!!js/function, !!js/regexp, !!js/undefined) and unknown custom tags, intercepts circular anchor/alias references, and enforces strict budgets on alias expansion (1,000 resolutions / 100,000 nodes) and nesting depth (128 levels) to prevent Billion Laughs attacks.",
      },
      {
        title: "Lossless Big Integers & Precise 1-Based Diagnostics",
        description:
          "Preserves 64-bit and arbitrary-precision integers losslessly in both directions without IEEE-754 rounding. Reuses the T-02 RFC 8259 parser and Unicode code-point line/column mapping so clicking any error or warning position jumps directly to the exact character.",
      },
      {
        title: "Transparent Warnings for Comments & Duplicate Keys",
        description:
          "Reports removed YAML comment counts on YAML → JSON conversion, detects duplicate keys with both first and current line/column positions, and handles leading U+FEFF BOM cleanly (always omitted in output).",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "Run the active YAML ↔ JSON conversion in the input editor",
      },
    ],
    tipsOrLimits: [
      "100% local in-memory execution: zero external network requests, zero console logging of user data, and zero browser persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "Input is capped at 5 MiB (UTF-8 bytes), nesting depth at 128 levels, alias expansions at 1,000 (100,000 expanded nodes), and detailed warnings at 10,000 items (true total is always counted).",
      "Multi-document YAML (---) is rejected by default per SDD-T26; enable Multi-Doc in the toolbar to merge documents into a JSON array. Non-finite values (.nan, .inf, -.inf) and complex mapping keys are rejected rather than silently converted.",
      "Editing input or changing any conversion option immediately clears stale output and diagnostics to prevent out-of-sync results.",
    ],
    faq: [
      {
        q: 'Why are "yes", "no", "on", and "off" kept as strings instead of booleans?',
        a: "YAML 1.2 Core Schema intentionally removed YAML 1.1's ambiguous boolean aliases (known as the Norway Problem, where country code NO became false). Only lowercase/capitalized true and false are booleans.",
      },
      {
        q: "What happens to YAML comments when converting to JSON?",
        a: "Standard RFC 8259 JSON does not support comments. Comments are stripped during YAML → JSON conversion and a non-blocking warning informs you how many comment lines were removed.",
      },
    ],
  },
  "zh-CN": {
    toolId: "yaml-json",
    module: "data-format",
    name: "YAML/JSON 互转",
    summary:
      "纯浏览器本地内存实现 YAML 1.2 Core Schema 与严格 RFC 8259 JSON 双向转换，内置危险标签拦截、锚点别名炸弹防护、超大整数无损保真及可点击行列诊断定位。",
    quickStart: [
      "在左侧输入区粘贴 YAML 或 JSON 文本，拖入本地 .yaml / .yml / .json 文件，或点击「加载示例」体验。",
      "点击工具栏中的「YAML → JSON」或「JSON → YAML」（或按 Ctrl / Cmd + Enter）主动执行转换。",
      "YAML → JSON 模式支持配置 JSON 缩进（2 空格 / 4 空格 / 压缩）、多文档（---）合并及非字符串键策略。",
      "JSON → YAML 模式支持配置 YAML 缩进（2/4 空格）、引号策略（按需精简 / 强制双引号）、长行折行（不折行 / 80 列）及开头 --- 标记。",
      "在右侧只读输出区一键复制、下载 .json / .yaml，或点击「回填输入区」快速执行反向校验。",
    ],
    features: [
      {
        title: "YAML 1.2 Core Schema（规避挪威问题）",
        description:
          '严格遵循 YAML 1.2 Core Schema，确保 yes / no / on / off 及未加引号日期保持为字符串而非误转为布尔值或 Date。JSON → YAML「按需精简」模式下会自动为 "true"、"null"、"123"、"yes"、"0123" 等易混淆字符串加引号，防止往返类型丢失。',
      },
      {
        title: "纵深安全防线与别名炸弹限流",
        description:
          "严禁反序列化危险可执行标签（!!js/function、!!js/regexp、!!js/undefined）与未知自定义标签；自动拦截循环锚点/别名引用，并对别名展开次数（1,000 次）、展开总节点数（100,000 个）与嵌套深度（128 层）提供硬限流。",
      },
      {
        title: "超大整数无损保真与精准 1-Based 定位",
        description:
          "双向转换均无损保留超过 JS 安全整数范围的大整数，绝不静默舍入。复用 T-02 的严格 RFC 8259 解析器与 Unicode 码点行列计数，点击错误或警告中的行列按钮即可一键跳转选中。",
      },
      {
        title: "注释移除与重复键透明告警",
        description:
          "YAML → JSON 时自动统计并提示移除的注释数量；YAML 与 JSON 出现重复键时列出首次与本次出现的精确行列位置；兼容并忽略输入开头 UTF-8 BOM（所有输出均不带 BOM）。",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "在输入区聚焦时按当前方向执行 YAML ↔ JSON 转换",
      },
    ],
    tipsOrLimits: [
      "100% 纯浏览器本地内存执行：零外发网络请求、零 console.log 打印输入输出、零本地持久化（不写入 localStorage / sessionStorage / IndexedDB）。",
      "A-013 安全上限：单次输入 5 MiB（UTF-8 字节）、最大嵌套 128 层、别名展开 1,000 次（总展开节点 100,000）、详细警告最多展示 10,000 项（仍统计真实总数）。",
      "多文档 YAML（---）默认拒绝，开启工具栏「多文档」开关后可合并为 JSON 数组；.nan / .inf / -.inf 及复合映射键默认拒绝报错，不静默转 null 或丢数据。",
      "修改输入或切换任何配置后立即清空旧输出与诊断状态，确保页面绝不展示过期结果。",
    ],
    faq: [
      {
        q: "为什么 YAML 中的 yes / no / on / off 没有被转成布尔值？",
        a: "本工具默认采用 YAML 1.2 Core Schema，刻意规避 YAML 1.1 将国家代码 NO 或开关词 yes/off 误转为布尔值的「挪威问题」，仅将 true / false 解析为布尔值。",
      },
      {
        q: "YAML 转 JSON 时原文件中的注释会怎样处理？",
        a: "标准 RFC 8259 JSON 语法不支持注释，转换成功时会移除注释并在警告面板给出非阻断提示，告知共移除的注释行数。",
      },
    ],
  },
};
