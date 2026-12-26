import type { LocalizedToolGuide } from "../types";

export const lineDedupeSortGuide: LocalizedToolGuide = {
  en: {
    toolId: "line-dedupe-sort",
    module: "text-content",
    name: "Text Line Deduplicate & Sort",
    summary:
      "Deduplicate, filter, and sort multi-line text purely in browser memory with 5 deduplication modes, 10 deterministic sort algorithms, BOM/CRLF/LF/CR normalization, and local .txt import/export.",
    quickStart: [
      "Paste multi-line text into the left pane, drag and drop a local .txt file, or click Load Example.",
      "Choose a Dedupe mode (Keep First, Keep Last, Only Duplicates, Only Unique, or No Dedupe) and a Sort mode from the compact toolbar.",
      "Toggle Case Sensitive, Trim, or Drop Empty as needed; results update automatically via deferred processing (or turn off Auto and press Ctrl/Cmd + Enter for huge files).",
      "Inspect the output summary badge on the right, then Copy, Download .txt, or click Use as Input to chain another pass.",
    ],
    features: [
      {
        title: "Five Deduplication Modes",
        description:
          "Supports No Dedupe, Keep First (preserves first occurrence order), Keep Last (retains last occurrence in its relative position), Only Duplicates (extracts each repeated line once), and Only Unique (keeps only lines that appear exactly once).",
      },
      {
        title: "Ten Deterministic Sort Algorithms",
        description:
          "Includes Original Order, Lexical A→Z / Z→A, Natural Sort (item2 before item10 via Intl.Collator numeric mode), Line Length (by Unicode code points), Numeric Sort (handles negatives/decimals and places non-numeric lines stably at the bottom), and Reverse Lines.",
      },
      {
        title: "Mixed Line Endings, UTF-8 BOM & Local File Support",
        description:
          "Accurately splits mixed CRLF, LF, and CR line breaks, strips leading UTF-8 BOM (U+FEFF) so the first line compares cleanly, preserves or converts output line endings (LF / CRLF), and loads local .txt files purely in memory via FileReader or drag-and-drop.",
      },
      {
        title: "Chained Processing & Jank-Free Large Input",
        description:
          "Uses React useDeferredValue in Auto mode to keep typing smooth, offers a manual Run toggle for very large inputs, and never overwrites original input unless you explicitly click Use as Input.",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "Execute processing in the input editor when Auto mode is off",
      },
    ],
    tipsOrLimits: [
      "100% local in-memory execution: zero uploads, zero console logging of input/output, and zero browser persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "A-013 safety limits: 5 MiB UTF-8 text/file cap and 200,000 physical lines cap; oversized inputs or unpaired UTF-16 surrogates stop immediately with a recoverable error that never echoes raw input.",
      "Empty input returns an empty output with zeroed statistics and no error; Clear resets input, output, errors, and options back to defaults.",
    ],
    faq: [
      {
        q: "What is the difference between Keep First and Keep Last?",
        a: "Given lines 'b', 'a', 'b', Keep First keeps the first 'b' and outputs 'b', 'a'. Keep Last keeps the final 'b' in its later position and outputs 'a', 'b'.",
      },
      {
        q: "How does Numeric Sort handle non-numeric lines?",
        a: "Only strict finite numbers (including negatives, decimals, and scientific notation) are compared numerically. Empty or non-numeric lines are always placed at the bottom in their original relative order.",
      },
    ],
  },
  "zh-CN": {
    toolId: "line-dedupe-sort",
    module: "text-content",
    name: "文本行去重/排序",
    summary:
      "纯浏览器本地内存执行多行文本去重、空行清洗与确定性排序，支持 5 种去重模式、10 种排序方式、BOM 与混合换行兼容及本地 .txt 拖拽导入与导出。",
    quickStart: [
      "在左侧输入区粘贴多行文本、直接拖入本地 .txt 文件（或点击「导入 .txt」/「加载示例」）。",
      "在顶部单行工具栏选择「去重」模式（保留首次/末次、仅提取重复行、仅保留唯一行或不去重）与「排序」模式。",
      "按需切换「区分大小写」、「去除首尾空白」与「移除空行」；默认实时延迟计算（超大文本可关闭「实时」改为手动点击「执行」或按 Ctrl/Cmd + Enter）。",
      "在右侧只读区查看输出行数/去重行数/清空行数徽章，一键「复制结果」、「下载 .txt」或「回填至输入区」进行二次链式处理。",
    ],
    features: [
      {
        title: "五种精细去重模式",
        description:
          "支持不去重、保留首次出现（按首次出现顺序）、保留末次出现（按末次出现位置）、仅提取重复行（每个重复内容保留一条代表行）以及仅保留唯一行（仅出现过 1 次的行）。",
      },
      {
        title: "十种稳定确定性排序算法",
        description:
          "涵盖保持原顺序、字典序升/降序、自然排序升/降序（如 item2 排在 item10 前，基于 Intl.Collator）、按行长升/降序（按 Unicode 码点计数）、按数值升/降序（支持负数与小数，非数字行稳定置底）以及倒序反转。",
      },
      {
        title: "混合换行、UTF-8 BOM 与本地文件纯内存读取",
        description:
          "准确识别并兼容 CRLF / LF / CR 混合换行，自动剥离文件开头 UTF-8 BOM（U+FEFF）避免首行去重失效；支持输出 LF（保留末尾换行）、纯 LF 或 CRLF，并支持原生 FileReader 导入与拖拽载入本地纯文本文件。",
      },
      {
        title: "大文本防掉帧与链式二次处理",
        description:
          "实时模式通过 React useDeferredValue 延迟计算防止大文本输入掉帧，也支持切换为手动执行；右侧只读结果区绝不自动覆盖原文，点击「回填至输入区」即可无损衔接下一步处理。",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "关闭「实时」模式时，在左侧输入区快速触发执行",
      },
    ],
    tipsOrLimits: [
      "100% 纯浏览器本地内存执行：严禁上传输入、严禁 console.log 打印输入/输出、严禁写入 localStorage / sessionStorage / IndexedDB，刷新页面不留存用户数据。",
      "A-013 安全上限：单次输入或导入文件上限 5 MiB（UTF-8 字节）且不超过 200,000 行；超限或包含未配对 UTF-16 代理项时立即中止并给出不含敏感原文的可恢复提示。",
      "空输入返回空结果且不报错；即便处于报错或超限状态，「清空」按钮（恢复默认配置）与站点导航始终可用。",
    ],
    faq: [
      {
        q: "「保留首次出现」与「保留末次出现」有什么区别？",
        a: "例如输入三行 b、a、b：「保留首次出现」会保留第一个 b 并输出 b、a；「保留末次出现」会保留最后一个 b 所在的位置并输出 a、b。",
      },
      {
        q: "按数值排序时，包含字母或空行的非数字行会排在哪里？",
        a: "仅严格合法的有限数值（含正负号、小数与科学计数法）参与数值大小比较；所有非数字行无论升序还是降序，都会保持原有相对顺序统一置于结果末尾。",
      },
    ],
  },
};
