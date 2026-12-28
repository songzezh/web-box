import type { LocalizedToolGuide } from "../types";

export const markdownTableTocGuide: LocalizedToolGuide = {
  en: {
    toolId: "markdown-table-toc",
    module: "text-content",
    name: "Markdown Table & TOC Generator",
    summary:
      "Dual-mode local Markdown utility for visually editing and converting GFM Markdown tables (with CJK double-width alignment, pipe/newline escaping, and Excel/CSV/Markdown import) and extracting nested Table of Contents (TOC) with GitHub-compatible anchor slugs purely in browser memory.",
    quickStart: [
      "Switch between Table and TOC modes using the top-left segmented control without shifting the toolbar layout.",
      "In Table mode, edit cells directly (Tab/Shift+Tab to move, Enter for the next row), cycle column alignments, or paste multi-row Excel/Google Sheets TSV directly into any cell.",
      "Click Import CSV/TSV/MD to parse quoted CSV, TSV, or an existing GFM Markdown table into the visual editor, then copy or download the aligned or compact .md output.",
      "In TOC mode, paste Markdown or drag and drop a local .md/.txt file, configure H1–H6 level range, list marker (- / * / 1.), indent (2/4 spaces), and anchor link toggle, then copy the TOC or full document.",
    ],
    features: [
      {
        title: "Visual GFM Table Editor & CJK Width Alignment",
        description:
          "Supports adding/deleting rows and columns, transposing rows and columns, cycling per-column alignment (default, left, center, right), and switching between Aligned (East Asian double-width aware monospace padding) and Compact serialization. Automatically escapes pipes (|) to \\| and normalizes cell line breaks to <br>.",
      },
      {
        title: "Bidirectional CSV / TSV / Markdown Table Import",
        description:
          "Parses standard RFC 4180 CSV (including quoted commas and escaped quotes), Excel/Google Sheets TSV, and existing GFM Markdown tables (restoring column alignments and unescaping \\| and <br>) directly into the editable grid.",
      },
      {
        title: "Code-Fence-Aware TOC Extraction & GitHub Slugs",
        description:
          "Scans Markdown line by line while accurately skipping fenced code blocks (``` and ~~~ of any length) so # comments inside code are never mistaken for headings. Filters by H1–H6 range, normalizes top-level indentation, strips inline formatting for clean labels, and deduplicates repeated anchors (summary, summary-1, summary-2).",
      },
      {
        title: "One-Click TOC Insertion & Local File Handling",
        description:
          "Copy the standalone TOC snippet, copy the full document with the TOC automatically replacing <!-- TOC --> (or prepended to the top), or download .md files directly. Supports pure in-memory FileReader import and drag-and-drop for local .md/.txt files.",
      },
    ],
    shortcuts: [
      {
        keys: "Tab / Shift + Tab",
        action:
          "Move focus forward or backward across cells in the visual table editor.",
      },
      {
        keys: "Enter",
        action:
          "Jump down to the same column in the next row (automatically appends a new row when on the last row).",
      },
      {
        keys: "Esc",
        action: "Close the CSV / TSV / Markdown import modal.",
      },
    ],
    tipsOrLimits: [
      "100% pure local browser-memory execution: zero uploads, zero external network requests, zero console logging of user content, and zero browser persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "A-013 safety limits: 5 MiB UTF-8 byte cap for pasted text and local files; visual table editor caps at 500 body rows × 100 columns. Unpaired UTF-16 surrogates or oversized inputs stop safely without producing pseudo-success output.",
      "To place the generated TOC at a specific spot when using Copy Full Doc, add a <!-- TOC --> comment placeholder in your Markdown document.",
    ],
    faq: [
      {
        q: "Can I paste directly from Excel or Google Sheets into the table grid?",
        a: "Yes. Copy any rectangular range in Excel or Google Sheets and paste directly into any cell in the visual editor—the grid automatically expands rows and columns to fit. You can also use the Import CSV/TSV/MD modal for quoted CSV or existing Markdown tables.",
      },
      {
        q: "Why are # comments inside my bash or Python code blocks ignored by the TOC generator?",
        a: "The TOC parser tracks CommonMark fenced code blocks (``` and ~~~) line by line and ignores all lines inside fences, ensuring code comments are never misread as Markdown headings.",
      },
    ],
  },
  "zh-CN": {
    toolId: "markdown-table-toc",
    module: "text-content",
    name: "Markdown 表格/目录生成",
    summary:
      "纯浏览器本地内存运行的双模式 Markdown 工作台：提供可视化 Markdown 表格编辑与互转（支持 CJK 中英文等宽对齐美化/紧凑模式、管道符与换行转义、Excel/CSV/MD 双向解析）以及 Markdown 目录（TOC）自动提取生成（精准跳过代码块注释、层级过滤与 GitHub 锚点去重）。",
    quickStart: [
      "通过顶部左侧分段控件在「表格生成」与「目录生成」模式之间一键切换，工具栏高度保持恒定无抖动。",
      "在表格模式下可直接编辑表头与单元格（Tab/Shift+Tab 切换、Enter 跳至下一行），点击列头按钮循环切换对齐方式，或在任意单元格直接粘贴 Excel / Google Sheets 多行 TSV 数据自动填充。",
      "点击「粘贴 CSV/TSV/MD」可解析含双引号逗号的标准 CSV、TSV 或已有 GFM Markdown 表格回填至可视化网格，并在右侧切换源码/渲染预览、一键复制或下载 .md。",
      "在目录模式下粘贴 Markdown 原文或拖入本地 .md / .txt 文件，按需配置 H1~H6 层级范围、列表符号（- / * / 1.）、2/4 空格缩进与锚点链接开关，即可复制目录片段或自动插入目录后的完整文档。",
    ],
    features: [
      {
        title: "可视化表格编辑与 CJK 等宽对齐美化",
        description:
          "支持增删行列、行列转置、单列对齐方式循环切换（默认/左/中/右），提供「对齐美化」（按东亚双宽字符显示宽度计算填充，中英混排视觉齐整）与「紧凑」双输出格式；自动将单元格内 | 转义为 \\|，并将多行换行规范化为 <br>。",
      },
      {
        title: "CSV / TSV / 已有 Markdown 表格双向解析",
        description:
          "内置符合 RFC 4180 的 CSV/TSV 解析器（支持自动识别分隔符、双引号包裹逗号与转义引号）及 GFM Markdown 表格反向解析器（还原对齐方式、\\| 与 <br>），方便对既有表格二次编辑。",
      },
      {
        title: "围栏代码块感知的 TOC 提取与 GitHub 锚点去重",
        description:
          "逐行扫描并准确跳过 ``` 与 ~~~ 围栏代码块（支持任意长度围栏），避免将代码中的 # 注释误识别为标题；自动清理标题内链接/强调标记获取干净文本，按最高出现层级归一化缩进，并对重复标题自动追加 -1、-2 递增后缀。",
      },
      {
        title: "占位符智能插入与纯内存文件载入",
        description:
          "支持一键复制纯 TOC 片段或「复制完整文档」（自动替换文档中的 <!-- TOC --> 占位符，若无则插入文档顶部）；本地 .md / .txt 导入与拖拽全部通过浏览器内存 FileReader 完成，零外发请求。",
      },
    ],
    shortcuts: [
      {
        keys: "Tab / Shift + Tab",
        action: "在可视化表格编辑器的单元格之间向后或向前快速切换焦点。",
      },
      {
        keys: "Enter",
        action: "跳至下一行同列单元格；位于末行时自动追加新行并聚焦。",
      },
      {
        keys: "Esc",
        action: "关闭 CSV / TSV / Markdown 导入弹窗。",
      },
    ],
    tipsOrLimits: [
      "100% 纯浏览器本地内存执行：严禁上传输入、严禁发起外部网络请求、严禁 console.log 输出用户输入、严禁写入 localStorage / sessionStorage / IndexedDB，刷新页面不留存数据。",
      "A-013 安全上限：文本与本地文件导入上限为 5 MiB（UTF-8 字节），表格编辑器上限为 500 行 × 100 列；超限或包含未配对 UTF-16 代理项时立即中止并给出不含原文的明确提示，不产生伪成功输出。",
      "若希望「复制完整文档」将目录精准插入正文指定位置，可在 Markdown 文档中预置 <!-- TOC --> 注释占位符。",
    ],
    faq: [
      {
        q: "可以直接从 Excel 或在线表格复制多行多列粘贴进来吗？",
        a: "可以。在 Excel 或 Google Sheets 中复制区域后，直接粘贴到左侧表格编辑器的任意单元格，系统会自动识别制表符与换行并按需扩展行列填充；如需导入含双引号的 CSV 或已有 Markdown 表格，可使用顶部「粘贴 CSV/TSV/MD」弹窗。",
      },
      {
        q: "为什么代码块里面的 # 注释没有被提取成目录？",
        a: "目录提取引擎会严格跟踪 CommonMark 围栏代码块（``` 与 ~~~）的开闭状态，自动跳过代码块内部所有行，确保脚本或配置文件中的 # 注释不会被误判为标题。",
      },
    ],
  },
};
