import type { LocalizedToolGuide } from "../types";

export const baseConverterGuide: LocalizedToolGuide = {
  en: {
    toolId: "base-converter",
    module: "encode-convert",
    name: "Base / Radix Converter",
    summary:
      "Lossless arbitrary-precision BigInt integer conversion across Binary (2), Octal (8), Decimal (10), Hexadecimal (16), and any custom radix (2–36) purely in browser memory.",
    quickStart: [
      "Select a source base (BIN 2, OCT 8, DEC 10, HEX 16, or enter any custom radix 2–36) and type or paste an integer in the top input box.",
      "Or click directly into any base card below (BIN / OCT / DEC / HEX / Custom) to edit in place and live-sync all other bases.",
      "Toggle Uppercase (A-Z) / Lowercase (a-z), Prefix (0b/0o/0x), or Grouping in the top compact toolbar as needed.",
      "Click Copy on any result card to copy the clean ungrouped value (or click Grouped when Grouping is enabled).",
    ],
    features: [
      {
        title: "Lossless Native BigInt Engine (Beyond 2^53 - 1)",
        description:
          "Parses and formats integers purely with native BigInt without JS Number or parseInt() intermediates, preserving 100% precision on 128-bit, 256-bit, and arbitrary-length hashes or keys.",
      },
      {
        title: "Simultaneous Common Bases (2/8/10/16) & Custom Radix (2–36)",
        description:
          "Displays Binary, Octal, Decimal, Hexadecimal, and a configurable custom target radix (2–36) side by side with bit-width and byte-length indicators, plus bidirectional editing.",
      },
      {
        title: "Smart Prefix & Grouping Tolerance with Strict Validation",
        description:
          "Accepts optional +/- signs (normalizing -0 to 0), strips matching radix prefixes (0b/0o/0x only when matching the active source base), ignores '_' and ASCII spaces for pasted code literals, and strictly rejects out-of-range characters, decimals, or newlines instead of silently truncating.",
      },
      {
        title: "Flexible Output Formatting & Clean Copy",
        description:
          "Supports A-Z / a-z casing, optional 0b/0o/0x prefixes, and readability grouping (4-bit bin/hex, 3-digit oct/dec). The primary Copy button always copies the clean ungrouped value.",
      },
    ],
    tipsOrLimits: [
      "100% local in-memory execution: zero network uploads, zero console logging of input/output, and zero browser persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "A-013 safety limit: accepts up to 10,000 input characters; oversized or invalid inputs immediately clear all stale outputs and display a recoverable error without echoing raw input.",
      "Fractional/decimal numbers and multi-line inputs are intentionally rejected; each conversion operates on a single signed or unsigned integer.",
      "The Clear button and page navigation always remain usable even when an input error or length limit is active.",
    ],
    faq: [
      {
        q: "Why does entering '102' in Binary or '0xFF' in Decimal show an error?",
        a: "Unlike JavaScript's parseInt(), which silently truncates at the first invalid character, this converter strictly validates every character against the active radix and rejects mismatched prefixes to prevent silent data corruption.",
      },
      {
        q: "When Grouping is enabled, what does the Copy button copy?",
        a: "The primary Copy button copies the clean ungrouped value (respecting your uppercase/lowercase and prefix settings) so you can paste directly into code. A secondary Grouped copy button also appears when Grouping is turned on.",
      },
    ],
  },
  "zh-CN": {
    toolId: "base-converter",
    module: "encode-convert",
    name: "进制转换",
    summary:
      "纯浏览器本地内存基于原生 BigInt 实现高精度大整数多进制实时互转，支持 2/8/10/16 进制同步对照及 2–36 任意自定义进制。",
    quickStart: [
      "在顶部输入区选择源进制（快捷选择 2 / 8 / 10 / 16 或输入 2–36 自定义进制），输入或粘贴整数即可实时转换。",
      "也可以直接在下方任意进制卡片（二进制 / 八进制 / 十进制 / 十六进制 / 自定义进制）中编辑，自动反向同步更新其余所有进制。",
      "在顶部单行工具栏按需切换「大写 A-Z / 小写 a-z」、「显示前缀 (0x/0b)」及「分组显示」。",
      "点击任意进制卡片右侧的「复制」即可复制不含分组符的纯净值（开启分组时也可按需点击「含分组」复制）。",
    ],
    features: [
      {
        title: "原生 BigInt 无损高精度引擎（突破 2^53 - 1）",
        description:
          "全程使用原生 BigInt 进行解析与转换，禁用 JS Number 与 parseInt() 中转，128 位、256 位哈希值或超长密钥在各进制间往返零精度丢失。",
      },
      {
        title: "常用进制全量对照与 2–36 任意自定义进制",
        description:
          "同屏实时对照二进制（BIN）、八进制（OCT）、十进制（DEC）、十六进制（HEX）及自定义目标进制（2–36），附带有效位宽（bits / bytes）标注，并支持在任意卡片直接双向编辑。",
      },
      {
        title: "前缀与分组容错 + 严格非法字符拦截",
        description:
          "支持可选 +/- 正负号（-0 自动规范化为 0）、自动剥离与当前源进制匹配的 0b/0o/0x 前缀、忽略代码字面量中的下划线 _ 与空格；严格拦截越界字符、小数点、多行换行及不匹配前缀，绝不静默截断。",
      },
      {
        title: "灵活输出格式化与纯净值一键复制",
        description:
          "支持大小写字母切换、可选 0b/0o/0x 前缀输出及按位分组可读性展示（二进制/十六进制每 4 位一格、十进制千分位逗号）；主复制按钮默认复制纯净值，便于直接粘贴到代码或终端。",
      },
    ],
    tipsOrLimits: [
      "100% 纯浏览器本地内存执行：严禁上传输入、严禁日志打印输入/输出、严禁写入 localStorage / sessionStorage / IndexedDB，离开页面不落盘。",
      "A-013 安全上限：单次输入上限为 10,000 字符；超限或非法输入时会立即清空旧结果并展示不含敏感原文的可恢复提示，杜绝伪成功残留。",
      "仅支持有符号/无符号整数，暂不支持小数点与多行批量输入。",
      "任何报错或超限状态下，「清空」按钮与页面导航始终可用；点击清空将重置所有输入、结果与默认配置。",
    ],
    faq: [
      {
        q: "为什么在二进制中输入 102 或在十进制中输入 0xFF 会直接报错？",
        a: '原生 parseInt("102", 2) 会静默截断为 2 并造成隐蔽错误。本工具逐字符严格校验当前进制字符集与前缀匹配关系，遇到非法字符立即拦截并指出位置，确保结果绝对可靠。',
      },
      {
        q: "开启「分组显示」后，点击「复制」会包含空格或逗号吗？",
        a: "默认点击主「复制」按钮会复制不含分组分隔符的纯净值（保留当前大小写与前缀设置），方便直接粘贴到代码；开启分组时右侧还会额外提供「含分组」复制按钮供按需使用。",
      },
    ],
  },
};
