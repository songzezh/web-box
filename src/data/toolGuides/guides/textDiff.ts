import type { LocalizedToolGuide } from "../types";

export const textDiffGuide: LocalizedToolGuide = {
  en: {
    toolId: "text-diff",
    module: "text-content",
    name: "Text Diff Compare",
    summary:
      "Compare two texts purely in browser memory with line-level Myers diff, Unicode-safe inline highlights, Split & Unified views, hunk navigation, ignore options, and standard Unified Diff (.patch) export.",
    quickStart: [
      "Paste or type text into Original (left) and Modified (right) above, or click Load Example to inspect a sample diff.",
      "Switch between Split View (side-by-side) and Unified View (single-column stream) in the top compact toolbar.",
      "Toggle Ignore whitespace, Ignore case, Ignore empty lines, or Changes only to focus on meaningful differences.",
      "Use Prev / Next to jump between change hunks, or click Copy Unified Diff / Download .patch to export standard patches.",
    ],
    features: [
      {
        title: "Split & Unified Dual Views with Hunk Navigation",
        description:
          "Inspect aligned side-by-side differences (with hatched placeholders for single-side gaps) or switch to a compact Unified View with dual line-number gutters and +/- prefixes. Jump quickly across discontinuous change blocks using Prev / Next controls, and collapse the input editors anytime to expand the diff viewport.",
      },
      {
        title: "Unicode-Safe Line & Inline Diff Highlighting",
        description:
          "Runs an exact Myers shortest-edit-script algorithm at the line level while normalizing CRLF, LF, and CR line endings so line-ending differences alone do not trigger whole-file false positives. Paired modified lines are further highlighted at the word/token level without ever splitting CJK characters or Emoji surrogate pairs.",
      },
      {
        title: "Flexible Ignore Rules & Changes-Only Folding",
        description:
          "Independently toggle Ignore whitespace (trimming and collapsing spaces/tabs), Ignore case, and Ignore empty lines while preserving original line numbers. Enable Changes only to fold long unchanged spans with 2 lines of surrounding context.",
      },
      {
        title: "Standard Unified Diff (.patch) Export",
        description:
          "Serialize active differences into standard Unified Diff format (--- Original, +++ Modified, and @@ -a,b +c,d @@ context hunks) for one-click clipboard copy or local .patch file download.",
      },
    ],
    tipsOrLimits: [
      "100% local in-memory execution: zero uploads, zero console logging of input/output, and zero browser persistence (no localStorage, sessionStorage, or IndexedDB writes). Results live only in the current page session.",
      "A-013 safety limits: up to 2 MiB UTF-8 bytes per side (4 MiB combined) and 10,000 lines per side. Oversized inputs or unpaired UTF-16 surrogates stop cleanly with a recoverable notice that never echoes raw input.",
      "Diff calculation runs through React useDeferredValue to keep typing responsive on large text. Clicking Clear resets both inputs, diff output, errors, and default options.",
    ],
    faq: [
      {
        q: "Why do two files with CRLF vs LF line endings show as identical?",
        a: "The diff engine normalizes CRLF, LF, and CR line endings during physical line splitting so pure line-ending format differences do not cause false whole-file diffs.",
      },
      {
        q: "Is my compared text saved or uploaded anywhere?",
        a: "Never. All diff computations and .patch generations run strictly in browser memory with zero network requests and zero localStorage/sessionStorage/IndexedDB persistence.",
      },
    ],
  },
  "zh-CN": {
    toolId: "text-diff",
    module: "text-content",
    name: "文本 Diff 比较",
    summary:
      "纯浏览器本地内存执行双文本行级与行内精细差异对比，支持并排/统一双视图切换、忽略空白/大小写/空行、变更块跳转及标准 Unified Diff（.patch）导出。",
    quickStart: [
      "在上方「原始文本」与「修改后文本」输入框中粘贴或输入内容（也可点击「加载示例」快速体验）。",
      "在顶部单行紧凑工具栏切换「并排对比（Split）」或「统一视图（Unified）」。",
      "按需开启「忽略空白」、「忽略大小写」、「忽略空行」或「仅看差异（折叠未变更行）」。",
      "使用「上一处 / 下一处」快速跳转各变更块，或点击「复制 Unified Diff」/「下载 .patch」导出标准补丁。",
    ],
    features: [
      {
        title: "并排与统一双视图及变更块快捷导航",
        description:
          "并排视图左右严格对齐旧/新行号，单侧空缺处以斜纹占位补齐；统一视图以双列行号与 +/- 前缀紧凑流式呈现。支持「上一处 / 下一处」快速定位不连续变更块，并可一键收起顶部输入区以释放更大对比视口。",
      },
      {
        title: "行级 Myers 算法与 Unicode 安全行内高亮",
        description:
          "行级采用精确 Myers 最短编辑脚本算法并统一兼容 CRLF/LF/CR 换行符，避免仅因换行格式不同造成整篇误报；对配对修改行自动执行词级/字符级行内差异高亮，完整保护中文与 Emoji 代理对不被截断。",
      },
      {
        title: "多维忽略规则与未变更行折叠",
        description:
          "支持独立开关「忽略空白（首尾及连续空格/制表符）」、「忽略大小写」与「忽略空行」，同时保留原始行号；开启「仅看差异」后自动折叠长段未变更行并保留前后上下文。",
      },
      {
        title: "标准 Unified Diff（.patch）一键导出",
        description:
          "将当前差异序列化为包含 --- Original、+++ Modified 与 @@ -a,b +c,d @@ 上下文区块头的标准 Unified Diff 格式，支持一键复制或本地下载 .patch 文件。",
      },
    ],
    tipsOrLimits: [
      "100% 纯浏览器本地内存执行：严禁上传输入、严禁 console.log 打印输入/输出、严禁写入 localStorage / sessionStorage / IndexedDB，结果仅保留在当前页面会话。",
      "A-013 安全上限：单侧输入上限 2 MiB（双侧合计 4 MiB），单侧最多 10,000 行；超限或包含未配对 UTF-16 代理项时立即中止并给出不含敏感原文的可恢复提示。",
      "差异计算通过 React useDeferredValue 延迟执行以防大文本卡顿；点击「清空」可同时重置双侧输入、结果、错误提示与默认选项，且在报错态始终可用。",
    ],
    faq: [
      {
        q: "为什么仅换行符不同（如 CRLF 与 LF）的两段文本会显示无差异？",
        a: "比对引擎在物理行切分阶段统一规范化 CRLF、LF 与 CR 换行符，避免跨平台换行格式差异导致整篇文本误报变更。",
      },
      {
        q: "粘贴的敏感配置或代码会被保存或发送到服务器吗？",
        a: "不会。所有比对计算与 .patch 补丁导出均在浏览器内存中本地完成，零网络外发请求，也不写入任何浏览器持久化存储。",
      },
    ],
  },
};
