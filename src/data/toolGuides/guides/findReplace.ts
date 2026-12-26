import type { LocalizedToolGuide } from "../types";

export const findReplaceGuide: LocalizedToolGuide = {
  en: {
    toolId: "find-replace",
    module: "text-content",
    name: "Text Find & Replace",
    summary:
      "Find and replace text locally in browser memory using plain text or ECMAScript regular expressions with capture groups, escape sequence interpretation, highlight preview, chained back-fill, and local .txt import/export.",
    quickStart: [
      "Paste text into the left pane, drag and drop a local .txt file, or click Load Example.",
      "Type your search text or regex pattern into Find and the replacement into Replace (leave Replace empty to delete matches).",
      "Toggle options as needed: Regex (.*), Match Case (Aa), Whole Word (ab), Multiline (m), dotAll (s), Escape Sequences (\\n), and All / First scope.",
      "Switch between Result and Highlight views on the right, then Copy, Download .txt, or click Use as Input to chain another pass.",
    ],
    features: [
      {
        title: "Plain Text & ECMAScript Regex Modes",
        description:
          "Defaults to literal matching (regex metacharacters like .+*?^$()[] are matched verbatim and $1/$$ in replacements are never swallowed). Enable .* for ECMAScript Unicode (u) regular expressions with optional Multiline (m) and dotAll (s) flags.",
      },
      {
        title: "Capture Groups & Escape Whitelist",
        description:
          "In Regex mode, supports standard replacement tokens: numbered groups ($1, $2), named groups ($<name>), full match ($&), prefix/suffix ($` and $'), and literal dollar ($$). Toggle \\n to interpret \\n, \\r, \\t, and \\\\ in replacement text.",
      },
      {
        title: "Zero-Width Loop Guard & Mixed Line Endings",
        description:
          "Safely handles zero-width patterns (^, $, a*, (?=x)) by advancing full Unicode code points without splitting Emoji surrogate pairs or hanging the main thread, while preserving mixed CRLF, LF, and CR line breaks verbatim.",
      },
      {
        title: "Highlight Preview & Chained Replacement",
        description:
          "Switch to Highlight view to visually inspect replaced segments (including explicit deletion markers when replacing with empty text). Original input is never overwritten automatically; click Use as Input to run multi-pass replacements.",
      },
    ],
    shortcuts: [],
    tipsOrLimits: [
      "100% local in-memory execution: zero uploads, zero network requests, zero console logging of input/output, and zero browser persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "A-013 safety limits: 5 MiB UTF-8 byte cap per input field (source, find, replacement), 100,000 hard match cap, 1-second regex execution budget, and 10,000-match highlight preview cap.",
      "Unpaired UTF-16 surrogates, invalid regex syntax, or oversized inputs stop immediately with a recoverable error that never echoes raw user text; Clear and navigation always stay available.",
    ],
    faq: [
      {
        q: "Why did $1 stay literal when I replaced text?",
        a: "In plain text mode (when .* is off), replacement text is inserted verbatim so literal dollar signs are never accidentally consumed. Enable .* (Regex mode) to expand $1, $<name>, $&, and $$.",
      },
      {
        q: "How do I replace matches with a newline or tab?",
        a: "Enable the \\n (Interpret Escapes) toggle in the toolbar, then enter \\n, \\r, \\t, or \\\\ in the Replace box.",
      },
    ],
  },
  "zh-CN": {
    toolId: "find-replace",
    module: "text-content",
    name: "文本查找替换",
    summary:
      "纯浏览器本地内存执行普通文本与 ECMAScript 正则表达式查找替换，支持捕获组引用、转义符解析、高亮预览、回填链式替换及本地 .txt 导入导出。",
    quickStart: [
      "在左侧输入区粘贴原始文本、拖入本地 .txt 文件，或点击「加载示例」。",
      "在顶部单行工具栏输入「查找」词或正则表达式，并在「替换为」中输入目标内容（留空即可删除匹配片段）。",
      "按需切换开关：正则（.*）、区分大小写（Aa）、全词匹配（ab）、多行（m）、dotAll（s）、解析转义（\\n）以及全部/首个替换范围。",
      "在右侧只读区切换「替换结果」与「高亮预览」核对影响，一键「复制结果」、「下载 .txt」或「回填到输入区」进行多轮链式替换。",
    ],
    features: [
      {
        title: "普通字面量与 ECMAScript 正则双模式",
        description:
          "默认普通模式按原样字面匹配（自动转义 .+*?^$()[] 等元字符，且替换文本中的 $1、$$ 原样保留不被吞掉）；开启 .* 后启用 ECMAScript Unicode（u）正则模式，支持多行（m）与 dotAll（s）标志。",
      },
      {
        title: "捕获组替换与转义白名单",
        description:
          "正则模式支持编号捕获组（$1、$2）、命名捕获组（$<name>）、完整匹配（$&）、前后文（$`、$'）及字面量 $$；开启 \\n 开关后支持解析替换文本中的 \\n、\\r、\\t 与 \\\\ 转义序列。",
      },
      {
        title: "零宽正则防死循环与混合换行兼容",
        description:
          "对 ^、$、a*、(?=x) 等零宽匹配强制按完整 Unicode 码点推进，绝不陷入死循环也不截断 Emoji 代理对；原样保留 CRLF、LF 与 CR 混合换行结构。",
      },
      {
        title: "高亮预览与多轮链式回填",
        description:
          "右侧「高亮预览」通过亮/暗黑模式语义色与下划线/删除标记直观标出替换影响，绝不自动覆盖左侧原文；点击「回填到输入区」即可无损衔接下一轮查找替换。",
      },
    ],
    shortcuts: [],
    tipsOrLimits: [
      "100% 纯浏览器本地内存执行：严禁上传输入、严禁发起第三方请求、严禁 console.log 打印输入/输出、严禁写入 localStorage / sessionStorage / IndexedDB，刷新页面不留存用户数据。",
      "A-013 安全上限：原文、查找词与替换词各自上限 5 MiB（UTF-8 字节），单次匹配硬上限 100,000 处，正则执行 1 秒安全预算，高亮预览最多标出 10,000 处（超出提示截断但完整计算替换结果）。",
      "遇到非法正则语法、未配对 UTF-16 代理项或超限时立即中止并清空旧结果，提示信息绝不包含敏感原文；「清空」与页面导航始终可用。",
    ],
    faq: [
      {
        q: "为什么替换文本里的 $1 没有生效，而是原样输出了？",
        a: "默认处于普通字面量模式（.* 未开启），系统会将 $1、$$ 等按纯文本原样插入，避免误吞 $ 符号。如需使用捕获组替换，请先开启 .* 正则模式。",
      },
      {
        q: "如何在替换内容中插入换行符或制表符？",
        a: "点击工具栏中的 \\n（解析转义）开关，然后在「替换为」输入框中输入 \\n、\\r、\\t 或 \\\\ 即可生效。",
      },
    ],
  },
};
