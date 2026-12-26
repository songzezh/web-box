import type { LocalizedToolGuide } from "../types";

export const textStatisticsGuide: LocalizedToolGuide = {
  en: {
    toolId: "text-statistics",
    module: "text-content",
    name: "Text statistics & case",
    summary:
      "Analyze Unicode character counts, UTF-8 bytes, CJK/English words, lines, paragraphs, and convert between standard cases and developer naming styles purely in browser memory.",
    quickStart: [
      "Paste or type text into the left input editor (or click Load Example to populate a sample).",
      "Inspect live statistics immediately in the compact tabular-nums strip above the editor.",
      "Choose a Basic Case or Naming Style mode from the top toolbar selector and click Convert (or press Ctrl/Cmd + Enter).",
      "Copy the read-only converted result on the right, click Apply to Input to chain another conversion, or download it as a .txt file.",
    ],
    features: [
      {
        title: "Unicode-Aware Multi-Dimensional Statistics",
        description:
          "Counts Unicode code points (with and without whitespace, treating Emoji surrogate pairs like 🚀 as 1 character instead of 2 UTF-16 units) with visual grapheme cluster hints, exact UTF-8 byte length via TextEncoder (no BOM, no normalization), separate CJK character and English/numeric word totals, physical line counts (normalizing CRLF/LF/CR without counting a trailing newline as an extra line), non-empty lines, paragraphs, and estimated reading time.",
      },
      {
        title: "Five Basic Case Modes (Non-Letter Preserving)",
        description:
          "Supports UPPERCASE, lowercase, Title Case, Sentence case (respecting sentence-ending punctuation and line breaks), and tOGGLE cASE while preserving Chinese/CJK characters, digits, punctuation, and whitespace.",
      },
      {
        title: "Five Developer Naming Styles (Line-Preserving)",
        description:
          "Supports camelCase, PascalCase, snake_case, SCREAMING_SNAKE_CASE, and kebab-case. Smartly splits spaces, _, -, ., /, CJK-Latin boundaries, and acronym boundaries (e.g. XMLHttpRequest -> xml_http_request / xmlHttpRequest) while converting multi-line input line by line without collapsing lines.",
      },
      {
        title: "Jank-Free Deferred Stats & Safe Read-Only Output",
        description:
          "Real-time statistics run through React useDeferredValue so typing or pasting large text remains responsive. Converted output is shown in an independent read-only pane and never overwrites original input unless you click Apply to Input.",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "Run case conversion in the input editor",
      },
    ],
    tipsOrLimits: [
      "100% local in-memory execution: zero uploads, zero console logging of input/output, and zero browser persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "A-013 safety limit: 5 MiB UTF-8 text input cap; oversized inputs or unpaired UTF-16 surrogates stop immediately with a recoverable notice that never echoes raw input.",
      "Empty input shows 0 across all statistics and reports an empty-input notice on conversion without producing fake output.",
      "Editing input or switching conversion mode immediately clears stale output; Clear and page navigation always remain usable even when an error or size limit is active.",
    ],
    faq: [
      {
        q: "How are Emoji and CJK characters counted?",
        a: "Character counts use Unicode code points so surrogate pairs like 🚀 count as 1 character rather than 2 UTF-16 code units, and UTF-8 Bytes reflect exact encoding length (ASCII 1 B, common CJK 3 B, 🚀 4 B, ZWJ family Emoji 👨‍👩‍👧‍👦 25 B / 7 code points / 1 visual grapheme). CJK characters are counted individually and added to English/numeric words for the combined word total.",
      },
      {
        q: "Will naming style conversion merge multi-line identifiers into one line?",
        a: "No. All developer naming styles (camelCase, PascalCase, snake_case, SCREAMING_SNAKE_CASE, kebab-case) process each line independently and preserve your original line breaks.",
      },
    ],
  },
  "zh-CN": {
    toolId: "text-statistics",
    module: "text-content",
    name: "文本统计与大小写转换",
    summary:
      "纯浏览器本地内存执行多维度 Unicode 文本统计（字符/UTF-8 字节/中英文词数/行数/段落）与基础大小写/开发者命名风格转换。",
    quickStart: [
      "在左侧原始输入区输入或粘贴文本（也可点击「加载示例」快速填充测试文本）。",
      "工具栏下方的等宽数字统计条将通过延迟计算实时展示字符数、UTF-8 字节、综合字词数、行数与段落数。",
      "在顶部单行工具栏选择「基础大小写」或「开发者命名风格」模式，点击「执行转换」（或在输入区按 Ctrl / Cmd + Enter）。",
      "在右侧只读结果区一键复制结果、点击「回填至输入区」继续链式转换，或点击「下载 .txt」保存到本地。",
    ],
    features: [
      {
        title: "精准 Unicode 多维度文本统计",
        description:
          "按 Unicode 码点统计字符数（含空白 / 不含空白，正确处理如 🚀 等 Emoji 代理对，并提供视觉字素簇提示）；通过 TextEncoder 精确计算 UTF-8 字节数（不加 BOM、不做规范化）；分别统计 CJK 字符数与英文/数字词数并汇总综合字词数；统一兼容 CRLF/LF/CR 物理行数（末尾换行不额外增行）、非空行数、连续非空段落数及预估阅读时长。",
      },
      {
        title: "五种基础大小写转换（保留非字母内容）",
        description:
          "支持全大写（UPPERCASE）、全小写（lowercase）、单词首字母大写（Title Case）、句首大写（Sentence case，按句末标点与换行识别句子边界）及大小写反转（tOGGLE cASE），不破坏中文、数字、标点与空白结构。",
      },
      {
        title: "五种开发者命名风格（按行保留换行）",
        description:
          "支持 camelCase、PascalCase、snake_case、SCREAMING_SNAKE_CASE 与 kebab-case。智能识别空格、_、-、.、/、中英文边界及连续缩写边界（如 XMLHttpRequest -> xml_http_request / xmlHttpRequest），多行输入按行转换并保留原始换行符。",
      },
      {
        title: "大文本防掉帧与独立只读结果区",
        description:
          "实时统计基于 React useDeferredValue 延迟计算，大文本输入与粘贴流畅不卡顿；转换结果独立展示在右侧只读区，绝不自动覆盖原输入，仅在主动点击「回填至输入区」时替换左侧内容。",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "在左侧输入区快速执行当前模式的转换",
      },
    ],
    tipsOrLimits: [
      "100% 纯浏览器本地内存执行：严禁上传输入、严禁 console.log 打印输入/输出、严禁写入 localStorage / sessionStorage / IndexedDB，页面刷新后仅保留当前会话。",
      "A-013 安全上限：文本输入上限 5 MiB（按 UTF-8 字节计算）；超限或包含未配对 UTF-16 代理项时立即中止并给出不含敏感原文的可恢复提示。",
      "空输入时统计指标全部归零（0）；执行大小写转换时明确提示「输入为空」，绝不产生伪成功输出。",
      "修改输入或切换模式后旧转换结果立即失效清空；即便处于报错或超限状态，「清空」按钮（重置输入、结果与默认全大写模式）与页面导航始终可用。",
    ],
    faq: [
      {
        q: "Emoji 和中英文混排是如何统计字符数与字节数的？",
        a: "字符数按 Unicode 码点计数（如 🚀 计为 1 个字符而非 2 个 UTF-16 单元，悬浮字符卡片还可查看视觉字素簇数）；UTF-8 字节按实际编码计算（ASCII 1 字节、常用中文 3 字节、🚀 4 字节、组合表情 👨‍👩‍👧‍👦 25 字节）。综合字词数等于 CJK 字符数与英文/数字词数之和。",
      },
      {
        q: "使用 camelCase / snake_case 转换多行文本时，会把多行合并成一行吗？",
        a: "不会。所有开发者命名风格均按行独立分词与转换，并完整保留原始换行符与缩进，适合批量转换变量名或字段列表。",
      },
    ],
  },
};
