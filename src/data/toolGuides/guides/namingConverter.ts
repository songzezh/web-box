import type { LocalizedToolGuide } from "../types";

export const namingConverterGuide: LocalizedToolGuide = {
  en: {
    toolId: "naming-converter",
    module: "text-content",
    name: "Naming Format Converter",
    summary:
      "Smartly tokenize identifiers (consecutive acronyms, mixed delimiters, configurable digit boundaries, multi-line & non-ASCII text) and convert across 13 programming naming conventions purely in browser memory.",
    quickStart: [
      "Type or paste one or more identifiers (one per line) into the left input editor, or click Load Example.",
      "In All Formats mode (default), preview all 13 naming styles simultaneously on the right and click Copy on any card.",
      "Toggle Split Digits in the toolbar to control whether digits stay attached (v2Api -> v2 + Api) or split separately (v + 2 + Api).",
      "Switch to Batch mode to target a single format for multi-line conversion, then Copy Result, Apply to Input, or Download .txt.",
    ],
    features: [
      {
        title: "Smart Identifier Tokenizer",
        description:
          "Collapses consecutive delimiters (whitespace, _, -, ., /, \\, :), accurately splits camelCase and consecutive uppercase acronyms (XMLHttpRequest -> XML, Http, Request; getHTTPResponseCode -> get, HTTP, Response, Code; parseURL -> parse, URL), isolates CJK scripts safely, and offers a Split Digits toggle.",
      },
      {
        title: "13 Programming & Engineering Naming Formats",
        description:
          "Supports camelCase, PascalCase, snake_case, SCREAMING_SNAKE_CASE, kebab-case, COBOL-CASE, Train-Case, dot.case, path/case, Title Case, Sentence case, flatcase, and UPPERFLATCASE.",
      },
      {
        title: "All Formats Live Grid vs. Batch Mode",
        description:
          "All Formats displays all 13 results side-by-side with per-card one-click copy and bounded scrolling for multi-line input. Batch mode converts large multi-line lists into a single target format with Copy, Apply to Input, and .txt download.",
      },
      {
        title: "Line-Preserving & Jank-Free Processing",
        description:
          "Strictly processes multi-line input line-by-line while preserving blank lines and original line endings (CRLF/LF/CR), never merging lines. Uses React useDeferredValue to keep typing smooth on large batches.",
      },
    ],
    tipsOrLimits: [
      "100% local in-memory execution: zero uploads, zero network requests, zero console.log of input/output, and zero browser persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "A-013 safety limits: 5 MiB UTF-8 byte cap and 50,000 physical lines cap; oversized inputs or unpaired UTF-16 surrogates stop immediately with a recoverable error that never echoes raw input.",
      "Empty or whitespace-only input shows a clear empty state without fake output; Clear resets input and options even during an error state.",
    ],
    faq: [
      {
        q: "How does the Split Digits toggle work?",
        a: "When off (default), digits remain attached to preceding letters (e.g. v2ApiClient -> v2_api_client). When on, letter-digit boundaries are split (v2ApiClient -> v_2_api_client).",
      },
      {
        q: "What happens to Chinese or non-Latin characters?",
        a: "Non-Latin scripts (such as Chinese, Japanese, Korean, Cyrillic, or accented Latin) are preserved safely without corruption or loss while surrounding separators and Latin case boundaries are still normalized.",
      },
    ],
  },
  "zh-CN": {
    toolId: "naming-converter",
    module: "text-content",
    name: "命名格式转换",
    summary:
      "纯浏览器本地内存执行编程标识符智能分词与多风格转换，支持连续大写缩写、混合分隔符、可配置数字边界、多行与中文安全保留，提供 13 种命名格式全格式对照与批量转换。",
    quickStart: [
      "在左侧输入区键入或粘贴单个或多个标识符（每行一个），或点击顶部「加载示例」体验典型用例。",
      "默认的「全格式对照」模式会在右侧实时同步展示全部 13 种命名风格，点击任意卡片右上角「复制」即可一键复制。",
      "按需切换顶部「数字独立分词」开关，控制数字紧贴（v2Api -> v2 + Api）或独立切分（v + 2 + Api）。",
      "切换至「批量转换」模式并选择目标格式，可将左侧多行标识符批量转换后「复制结果」、「回填至输入区」或「下载 .txt」。",
    ],
    features: [
      {
        title: "智能分词引擎（连续缩写 / 混合分隔符 / 数字边界）",
        description:
          "自动折叠连续空白、_、-、.、/、\\、: 等分隔符；精准识别驼峰与连续大写缩写（如 XMLHttpRequest -> XML / Http / Request、getHTTPResponseCode -> get / HTTP / Response / Code、parseURL -> parse / URL）；支持开关「数字独立分词」并安全保留中文及其他非拉丁字符。",
      },
      {
        title: "全量 13 种工程与编程命名风格",
        description:
          "覆盖 camelCase、PascalCase、snake_case、SCREAMING_SNAKE_CASE、kebab-case、COBOL-CASE、Train-Case、dot.case、path/case、Title Case、Sentence case、flatcase 与 UPPERFLATCASE。",
      },
      {
        title: "全格式对照 vs 批量转换双模式",
        description:
          "「全格式对照」以等宽紧凑卡片网格实时预览全部 13 种风格并支持单卡复制（多行自动限高内部滚动）；「批量转换」聚焦单一目标格式，提供只读输出区、一键复制、回填输入区与下载 .txt（绝不自动覆盖原输入）。",
      },
      {
        title: "多行结构保留与大批量防掉帧",
        description:
          "多行输入严格逐行转换并保留空行与原有换行符，绝不将多行合并为单行；借助 React useDeferredValue 延迟计算保障大批量输入流畅不卡顿。",
      },
    ],
    tipsOrLimits: [
      "100% 纯浏览器本地内存执行：严禁上传输入、严禁发起第三方请求、严禁 console.log 打印输入/输出、严禁写入 localStorage / sessionStorage / IndexedDB，刷新页面不留存用户数据。",
      "A-013 安全上限：单次输入上限 5 MiB（UTF-8 字节）且不超过 50,000 行；超限或包含未配对 UTF-16 代理项时立即中止并给出不含敏感原文的可恢复提示。",
      "空输入或纯空白输入仅显示清晰空态提示，绝不生成伪成功结果；即便处于报错或超限状态，「清空」与站点导航始终可用。",
    ],
    faq: [
      {
        q: "「数字独立分词」开关有什么区别？",
        a: "关闭时（默认）保留数字与前序字母紧贴，例如 v2ApiClient 转为 snake_case 为 v2_api_client；开启后按字母与数字边界独立分词，结果为 v_2_api_client。",
      },
      {
        q: "包含中文或非拉丁字符的标识符会乱码或丢失吗？",
        a: "不会。引擎安全保留中文、日文、韩文、重音拉丁字母等非 ASCII 字符，仅在脚本与拉丁词边界处合理分词并按目标格式拼接。",
      },
    ],
  },
};
