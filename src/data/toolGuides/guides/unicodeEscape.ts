import type { LocalizedToolGuide } from "../types";

export const unicodeEscapeGuide: LocalizedToolGuide = {
  en: {
    toolId: "unicode-escape",
    module: "encode-convert",
    name: "Unicode Escape / Unescape",
    summary:
      "Escape and unescape Unicode text purely in browser memory with BMP & non-BMP surrogate pair handling across \\uXXXX, \\u{X…}, \\UXXXXXXXX, and U+XXXX formats.",
    quickStart: [
      "Paste or type text (or drag & drop / import a local .txt file, or click Load Example) into the left input pane.",
      "Choose an output/input format (\\uXXXX, \\u{X…}, \\UXXXXXXXX, or U+XXXX), escape scope (Non-ASCII, Non-ASCII + Control, or All Chars), and hex casing (A–F / a–f).",
      "Click Escape or Unescape (or press Ctrl / Cmd + Enter) to run locally in memory.",
      "Inspect the read-only result on the right, copy it, swap it back into the input for chained operations, or download it as a .txt file.",
    ],
    features: [
      {
        title: "Four Testable Format Whitelists (A-016)",
        description:
          "\\uXXXX (JS/JSON/Java) splits non-BMP characters (e.g. 😀) into UTF-16 surrogate pairs (\\uD83D\\uDE00); \\u{X…} (ES6+/Rust/Ruby) emits full code points (\\u{1F600}); \\UXXXXXXXX (Python/C++) emits \\uXXXX for BMP and 8-digit \\U0001F600 for non-BMP; U+XXXX outputs standard Unicode code point notation (e.g. U+4E2D U+1F600).",
      },
      {
        title: "Configurable Escape Scope & Hex Casing",
        description:
          "Switch between Non-ASCII (> U+007F, preserving ASCII and CRLF/LF/CR line breaks), Non-ASCII + Control (< U+0020 and U+007F), or All Chars, with Uppercase (A–F) or Lowercase (a–f) hex output.",
      },
      {
        title: "Strict Unescape Validation & Surrogate Pair Merging",
        description:
          "Automatically merges adjacent high/low surrogate escapes (\\uD83D\\uDE00 → 😀) and rejects incomplete, non-hex, out-of-range (> U+10FFFF), or unpaired surrogate sequences with exact 1-based line/column diagnostics — never silently producing U+FFFD or garbled text.",
      },
      {
        title: "Single-Pass Backslash Rule & Lossless Sequence Fidelity",
        description:
          "Preserves original Unicode sequences without NFC/NFD normalization (é vs e + combining accent stay distinct). Unescape runs in a single left-to-right pass: non-Unicode escapes (\\n, \\t) remain literal, and consecutive backslashes before u keep preceding backslashes literal (\\\\u0041 → \\A).",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action:
          "Run the active primary operation (Escape or Unescape; disabled during IME composition)",
      },
    ],
    tipsOrLimits: [
      "100% local in-memory execution: zero uploads, zero network requests, zero console logging of input/output, and zero browser persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "A-013 safety limit: 5 MiB UTF-8 text input cap (including local .txt import); oversized inputs stop immediately with a recoverable notice that never echoes raw input.",
      "Editing input or changing format, scope, or hex casing immediately clears previous results and status banners to prevent stale output.",
      "Unpaired UTF-16 surrogates in raw input are rejected before processing. Clear button and page navigation always remain available even when an error banner is shown.",
    ],
    faq: [
      {
        q: "What is the difference between \\uD83D\\uDE00 (\\uXXXX) and \\u{1F600} (\\u{X…})?",
        a: "Characters above U+FFFF (such as Emoji 😀 or CJK Extension B 𠮷) require two UTF-16 code units in traditional JS/JSON/Java \\uXXXX syntax (a high surrogate \\uD83D followed by a low surrogate \\uDE00). ES6+ \\u{1F600}, Python \\U0001F600, and U+1F600 represent the full Unicode code point directly in one token.",
      },
      {
        q: "Why does unescaping \\uD800 or \\u{110000} fail instead of outputting a replacement character?",
        a: "Lone surrogates and out-of-range code points produce invalid UTF-16 strings or hide corrupted data. This tool validates every escape sequence strictly and reports the exact 1-based line and column so issues are caught immediately.",
      },
    ],
  },
  "zh-CN": {
    toolId: "unicode-escape",
    module: "encode-convert",
    name: "Unicode 转义/反转义",
    summary:
      "纯浏览器本地内存执行 Unicode 字符转义与反转义，完整支持 BMP 字符、Emoji/生僻字 UTF-16 代理对及 \\uXXXX、\\u{X…}、\\UXXXXXXXX、U+XXXX 四种格式互转。",
    quickStart: [
      "在左侧输入区粘贴或输入文本（也可拖入/导入本地 .txt 文件，或点击「加载示例」快速体验）。",
      "在顶部单行工具栏选择格式（\\uXXXX / \\u{X…} / \\UXXXXXXXX / U+XXXX）、转义范围（仅非 ASCII / 非 ASCII + 控制字符 / 全部字符）与十六进制大小写。",
      "点击「转义」或「反转义」（或在输入区按 Ctrl / Cmd + Enter）在本地内存中执行。",
      "在右侧独立只读区查看并复制结果、点击「交换」继续链式处理，或点击「下载 .txt」保存到本地。",
    ],
    features: [
      {
        title: "四种可测试转义格式白名单（A-016）",
        description:
          "\\uXXXX（JS/JSON/Java）自动将非 BMP 字符（如 😀、𠮷）拆分为合法 UTF-16 代理对（\\uD83D\\uDE00）；\\u{X…}（ES6+/Rust/Ruby）直接输出完整码点（\\u{1F600}）；\\UXXXXXXXX（Python/C++）对 BMP 输出 \\uXXXX、对非 BMP 输出 8 位补零 \\U0001F600；U+XXXX 输出标准 Unicode 码点表示法便于对照排查。",
      },
      {
        title: "灵活的转义范围与大小写控制",
        description:
          "支持「仅非 ASCII」（码点 > 0x7F，完整保留常规 ASCII 与 CRLF/LF/CR 换行）、「非 ASCII + 控制字符」（含 < 0x20 与 0x7F）及「全部字符」三种范围，并可切换大写 A–F / 小写 a–f 十六进制输出。",
      },
      {
        title: "严格反转义校验与代理对合并（零乱码）",
        description:
          "自动合并相邻高/低代理项转义（\\uD83D\\uDE00 → 😀）；遇到残缺序列（\\u12）、非十六进制（\\u12G4）、超范围码点（\\u{110000}）或孤立/倒序代理项（\\uD800）时立即停止并给出 1-based 行列定位，绝不静默产出 U+FFFD 或伪成功结果。",
      },
      {
        title: "单轮反斜杠规则与原始码点保真",
        description:
          "转义前后均不做 NFC/NFD 规范化（é 与 e + 组合重音严格区分）。反转义仅执行单轮扫描：非 Unicode 转义（\\n、\\t）原样保留，连续反斜杠前导部分原样保留、仅最后一组参与反转义（\\\\u0041 → \\A）。",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "执行当前主操作（转义或反转义；输入法组合态下自动避让）",
      },
    ],
    tipsOrLimits: [
      "100% 纯浏览器本地内存执行：严禁上传输入、严禁发起第三方请求、严禁 console.log 打印输入/输出、严禁写入 localStorage / sessionStorage / IndexedDB。",
      "A-013 安全上限：文本与本地 .txt 导入统一限制在 5 MiB（按 UTF-8 字节计量）；超限时立即中止并给出不含敏感原文的可恢复提示。",
      "修改输入内容或切换格式、转义范围、大小写后，旧输出结果与状态提示条立即失效清空，杜绝过期输出。",
      "原始输入包含未配对 UTF-16 代理项时拒绝处理；即便处于报错或超限状态，「清空」按钮与页面导航始终保持可用。",
    ],
    faq: [
      {
        q: "\\uD83D\\uDE00（\\uXXXX）和 \\u{1F600}（\\u{X…}）有什么区别？",
        a: "码点大于 U+FFFF 的非 BMP 字符（如 Emoji 😀 或生僻字 𠮷）在传统 JS/JSON/Java 的 \\uXXXX 语法中必须拆分为一对 UTF-16 代理项（高代理 \\uD83D + 低代理 \\uDE00）；而在 ES6+ 的 \\u{1F600}、Python 的 \\U0001F600 以及标准码点 U+1F600 中可直接用单个完整码点表示。",
      },
      {
        q: "为什么反转义 \\uD800 或 \\u{110000} 会直接报错而不是输出替换符？",
        a: "孤立代理项或超出 U+10FFFF 的码点会产生非法 UTF-16 字符串或掩盖数据截断问题。本工具坚持严格校验并定位到具体的 1-based 行列号，确保异常被及时发现且绝不产生伪成功结果。",
      },
    ],
  },
};
