import type { LocalizedToolGuide } from "../types";

export const jsonFormatterGuide: LocalizedToolGuide = {
  en: {
    toolId: "json-formatter",
    module: "data-format",
    name: "JSON formatter",
    summary:
      "Validate, format, and minify RFC 8259 JSON locally with precise line/column diagnostics and lossless literal preservation.",
    quickStart: [
      "Paste or type raw JSON into the left input editor (or click Load Sample to try an example).",
      "Choose 2 spaces or 4 spaces indentation in the top toolbar.",
      "Click Format, Validate, or Minify (or press Shift + Alt + F / Ctrl / Cmd + Enter) to run manually.",
      "Inspect the read-only output pane on the right, or click any diagnostic/warning position to jump directly to that line and column in the input.",
      "Copy the formatted output or download it as a .json file; click Clear to wipe input, output, and reset indentation to 2 spaces.",
    ],
    features: [
      {
        title: "Strict RFC 8259 Validation & Formatting",
        description:
          "Powered by a self-contained iterative RFC 8259 parser and serializer that supports Format (2/4 spaces), Validate-only, and single-line Minify without overwriting your original input.",
      },
      {
        title: "Lossless Literal Preservation",
        description:
          "Preserves large integers, original floating-point/scientific notation, raw string escape sequences, and duplicate object keys without JS Number precision loss.",
      },
      {
        title: "Clickable Line/Column Diagnostics & Warnings",
        description:
          "Pinpoints syntax errors by 1-based line and Unicode code-point column, surfaces non-fatal warnings for duplicate object keys and unpaired UTF-16 surrogate escapes, and jumps the cursor straight to the source location.",
      },
      {
        title: "Live Cursor & Text Metrics",
        description:
          "Displays real-time cursor position (Ln / Col), UTF-8 byte size, line count, output word-wrap toggle, and automatic leading UTF-8 BOM detection.",
      },
    ],
    shortcuts: [
      { keys: "Shift + Alt + F", action: "Format JSON in the input editor" },
      { keys: "Ctrl / Cmd + Enter", action: "Validate JSON in the input editor" },
      {
        keys: "ArrowLeft / ArrowRight",
        action: "Switch between 2-space and 4-space indentation when focused on the indent toggle",
      },
    ],
    tipsOrLimits: [
      "100% local browser execution with zero network uploads and zero persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "Strictly follows RFC 8259: JavaScript comments (//, /* */), single-quoted strings, and trailing commas are rejected as syntax errors.",
      "Maximum input size is 5 MiB (UTF-8 bytes); detailed duplicate-key and unpaired-surrogate warnings are capped at 10,000 entries per category.",
      "Editing the input or changing indentation immediately invalidates stale output so results never go out of sync.",
    ],
    faq: [
      {
        q: "Why does valid JavaScript object syntax fail validation?",
        a: "This tool strictly enforces RFC 8259 JSON. Unquoted keys, single quotes, comments, and trailing commas are not valid RFC 8259 JSON.",
      },
      {
        q: "Will formatting alter 64-bit integer IDs?",
        a: "No. Unlike native JSON.parse/stringify, the built-in engine serializes original number tokens losslessly so long integer IDs remain exact.",
      },
    ],
  },
  "zh-CN": {
    toolId: "json-formatter",
    module: "data-format",
    name: "JSON 格式化/校验/压缩",
    summary:
      "严格遵循 RFC 8259，纯本地校验、格式化与压缩 JSON，提供精准行列跳转定位与大数/转义无损保留。",
    quickStart: [
      "在左侧输入区粘贴或输入 JSON 文本（也可点击「加载示例」快速体验）。",
      "在顶部工具栏选择缩进宽度（2 空格或 4 空格）。",
      "点击「格式化」「校验」或「压缩」（或使用快捷键 Shift + Alt + F / Ctrl / Cmd + Enter）手动触发执行。",
      "在右侧独立只读输出区查看结果；若出现语法错误或警告，可直接点击行列位置一键跳转定位到输入区源码。",
      "支持一键复制结果、切换输出自动换行或下载为 .json 文件；点击「清空」会清空内容并将缩进重置为 2 空格。",
    ],
    features: [
      {
        title: "严格 RFC 8259 校验、格式化与压缩",
        description:
          "基于自研迭代式 RFC 8259 解析与序列化引擎，支持 2/4 空格格式化、纯校验与单行压缩；输出区独立只读，永不覆盖原始输入。",
      },
      {
        title: "无损保留字面量与重复键",
        description:
          "绕过原生 JSON.parse 精度限制，完整保留超长整数、原始数值格式、原始字符串转义序列与重复对象键。",
      },
      {
        title: "精准行列报错与可点击警告定位",
        description:
          "按 1-based 行号与 Unicode 码点列号报告语法错误，识别重复键与未配对 UTF-16 代理项转义（\\uXXXX）非致命警告，点击条目即可高亮并滚动定位。",
      },
      {
        title: "实时光标统计与 BOM 处理",
        description:
          "实时展示当前光标行列（Ln / Col）、UTF-8 字节大小与行数，自动识别并忽略前导 UTF-8 BOM。",
      },
    ],
    shortcuts: [
      { keys: "Shift + Alt + F", action: "格式化输入区中的 JSON" },
      { keys: "Ctrl / Cmd + Enter", action: "校验输入区中的 JSON" },
      {
        keys: "ArrowLeft / ArrowRight",
        action: "聚焦缩进切换控件时在 2 空格与 4 空格间切换",
      },
    ],
    tipsOrLimits: [
      "纯本地浏览器执行，零网络上传、零本地持久化（不写入 localStorage、sessionStorage 或 IndexedDB）。",
      "严格遵循 RFC 8259 标准：不支持注释（//、/* */）、单引号字符串或尾随逗号。",
      "单次输入上限为 5 MiB（UTF-8 字节）；重复键与未配对代理项警告明细每类最多展示 10,000 条，超出部分自动汇总截断。",
      "修改输入文本或切换缩进后会立即使旧结果失效，避免展示过期输出。",
    ],
    faq: [
      {
        q: "为什么包含注释或尾逗号的 JSON 会校验失败？",
        a: "本工具严格按照 RFC 8259 标准解析，注释、单引号与尾随逗号属于非标准扩展，会被标记为语法错误。",
      },
      {
        q: "格式化会改变 64 位长整型 ID 的精度吗？",
        a: "不会。自研引擎直接保留原始数字字面量，不会因 JavaScript 浮点精度导致长整型失真。",
      },
    ],
  },
};
