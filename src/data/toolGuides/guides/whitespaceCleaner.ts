import type { LocalizedToolGuide } from "../types";

export const whitespaceCleanerGuide: LocalizedToolGuide = {
  en: {
    toolId: "whitespace-cleaner",
    module: "text-content",
    name: "Whitespace & Empty Line Cleaner",
    summary:
      "Clean empty lines, trim line edges, collapse inline whitespace, normalize full-width/NBSP spaces, convert tabs/spaces, and unify LF/CRLF line endings purely in browser memory.",
    quickStart: [
      "Paste text into the left pane, drag and drop a local .txt file, or click Load Example.",
      "Choose an Empty Lines mode (Remove All Empty, Collapse Consecutive, or Keep All Empty) and a Line Trim mode (Trim Both Ends, Line Start, Line End, or No Trim).",
      "Toggle Blank = Empty, Collapse Inline, Unicode Spaces, or Trim Edges as needed; open More to adjust Tab conversion (2/4 spaces) and Output EOL (LF / CRLF / Preserve).",
      "Review the live stats badge on the right, then Copy, Download .txt, or click Use as Input to chain another cleaning pass.",
    ],
    features: [
      {
        title: "Remove All vs. Collapse Consecutive Empty Lines",
        description:
          "Remove All Empty strips every empty line; Collapse Consecutive merges multiple adjacent empty lines into a single blank line to preserve paragraph separation. Combine with Blank = Empty to treat space/tab-only lines as empty, or Trim Edges to strip leading/trailing blank lines.",
      },
      {
        title: "Line-Edge Trimming & Inline Whitespace Collapsing",
        description:
          "Trim both ends, line starts only, or line ends only without altering non-whitespace content. Enable Collapse Inline to compress consecutive spaces and tabs within each line into a single standard half-width space.",
      },
      {
        title: "Unicode Space Normalization, Tab Conversion & Line Endings",
        description:
          "Optionally convert full-width spaces (\\u3000), non-breaking spaces (\\u00A0), and other Unicode horizontal spaces to standard spaces while stripping zero-width spaces (\\u200B); convert Tabs ↔ Spaces (width 2 or 4); strip leading UTF-8 BOM and unify mixed CRLF / LF / CR line endings.",
      },
      {
        title: "Chained Processing & Jank-Free Deferred Rendering",
        description:
          "Processes large text via React useDeferredValue to prevent typing lag. The right output pane is strictly read-only and never overwrites original input unless you explicitly click Use as Input.",
      },
    ],
    tipsOrLimits: [
      "100% local in-memory execution: zero uploads, zero console logging of input/output, and zero browser persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "A-013 safety limits: 5 MiB UTF-8 text/file cap and 200,000 physical lines cap; oversized inputs or unpaired UTF-16 surrogates stop immediately with a recoverable error that never echoes raw input.",
      "Empty input produces an empty output with zeroed statistics and no error; Clear resets input, output, errors, and all options back to defaults.",
    ],
    faq: [
      {
        q: "What is the difference between Remove All Empty and Collapse Consecutive?",
        a: "Remove All Empty deletes every blank line in the text. Collapse Consecutive turns runs of two or more blank lines into a single blank line, keeping paragraph breaks intact.",
      },
      {
        q: "When should I enable Unicode Spaces normalization?",
        a: "Enable it when pasting text from web pages, PDFs, or CJK documents that contain full-width spaces (\\u3000), non-breaking spaces (\\u00A0), or invisible zero-width spaces (\\u200B) that normal space trimming would otherwise keep.",
      },
    ],
  },
  "zh-CN": {
    toolId: "whitespace-cleaner",
    module: "text-content",
    name: "去除空行/空白整理",
    summary:
      "纯浏览器本地内存执行空行移除与合并、行首行尾空白修剪、行内多余空白折叠、全角/特殊空格规范化、Tab 与空格互转及 LF/CRLF 换行符统一。",
    quickStart: [
      "在左侧输入区粘贴文本、直接拖入本地 .txt 文件（或点击「导入 .txt」/「加载示例」）。",
      "在顶部单行工具栏选择「空行」处理模式（移除全部空行 / 合并连续空行 / 保留空行）与「首尾修剪」方式（去除首尾 / 仅去行首 / 仅去行尾 / 不修剪）。",
      "按需切换「仅空白视为空行」、「折叠行内空格」、「特殊空格转半角」与「去全文首尾空行」；点击「更多」可配置 Tab 转换（2/4 空格）与输出换行符（LF / CRLF / 保持原换行）。",
      "在右侧只读结果区查看输出行数、移除空行数与减少字符数徽章，一键「复制结果」、「下载 .txt」或「回填到输入区」执行链式二次整理。",
    ],
    features: [
      {
        title: "移除全部空行 vs. 合并连续空行",
        description:
          "「移除全部空行」会删除所有空行；「合并连续空行」则将连续多个空行压缩为单个空行，适合保留段落分隔。配合「仅空白视为空行」可一并清理纯空格/Tab 行，开启「去全文首尾空行」可额外去掉文首与文末空行。",
      },
      {
        title: "行首尾修剪与行内多余空白折叠",
        description:
          "支持去除每行首尾、仅去行首、仅去行尾或不修剪，绝不改写非空白正文；开启「折叠行内空格」后，会将行内连续多个空格或 Tab 折叠为单个标准半角空格，不影响换行结构。",
      },
      {
        title: "特殊 Unicode 空格规范化、Tab 转换与换行统一",
        description:
          "开启「特殊空格转半角」可将全角空格（\\u3000）、不间断空格（\\u00A0）等转为标准半角空格并清理零宽空格（\\u200B）；支持 Tab 转 2/4 空格或行首缩进空格转 Tab，自动剥离开头 UTF-8 BOM 并兼容混合 CRLF / LF / CR 换行。",
      },
      {
        title: "回填链式处理与大文本防掉帧",
        description:
          "借助 React useDeferredValue 延迟执行空白整理与统计，防止大文本输入卡顿；右侧结果区严格只读，绝不自动覆盖原文，点击「回填到输入区」即可无缝衔接下一轮整理。",
      },
    ],
    tipsOrLimits: [
      "100% 纯浏览器本地内存执行：严禁上传输入、严禁 console.log 打印输入/输出、严禁写入 localStorage / sessionStorage / IndexedDB，结果仅保留在当前页面会话。",
      "A-013 安全上限：单次输入或导入文件上限 5 MiB（UTF-8 字节）且不超过 200,000 行；超限或包含未配对 UTF-16 代理项时立即停止并给出不含敏感原文的可恢复提示。",
      "空输入返回空结果且不报错；即使处于报错或超限状态，「清空」按钮（恢复默认配置）与站点导航始终可用。",
    ],
    faq: [
      {
        q: "「移除全部空行」与「合并连续空行」有什么区别？",
        a: "「移除全部空行」会删掉所有空行，使内容紧密衔接；「合并连续空行」会把连续出现的多行空白压缩为一行空行，既去除冗余又保留段落呼吸感。",
      },
      {
        q: "为什么有时候看似空行或空格没有被清理掉？",
        a: "从网页、PDF 或聊天软件复制的文本常包含全角空格（\\u3000）、不间断空格（\\u00A0）或不可见零宽空格（\\u200B）。开启「特殊空格转半角」即可先将其规范化后再一并清理。",
      },
    ],
  },
};
