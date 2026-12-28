import type { LocalizedToolGuide } from "../types";

export const htmlFormatterGuide: LocalizedToolGuide = {
  en: {
    toolId: "html-formatter",
    module: "data-format",
    name: "HTML Formatter & Minifier",
    summary:
      "Format, safely minify, and structurally validate HTML5 documents or fragments purely in browser memory — never parses via DOMParser or innerHTML, never executes scripts, and never loads external resources.",
    quickStart: [
      "Paste, type, or drag & drop a local .html / .htm / .txt file into the left input editor (or pick a built-in example from the Example menu).",
      "Choose indentation (2 Sp default / 4 Sp / Tab) in the compact toolbar, and optionally open Options to configure void element slashes, multi-line attributes, double-quote normalization, minify comment strategy, or HTML5 optional closing tag strictness.",
      "Click Format, Minify, or Validate (or press Shift + Alt + F / Ctrl / Cmd + Enter) to process locally.",
      "Inspect the read-only highlighted output on the right, copy, download (.html without BOM), backfill to input, or click any error/warning Ln/Col badge to jump directly to that position.",
    ],
    features: [
      {
        title: "Document & Fragment Modes Without Auto-Wrapping",
        description:
          "Automatically distinguishes full <!DOCTYPE html> documents from partial HTML fragments and never silently wraps fragments in <html>, <head>, or <body>. Recognizes all 14 HTML5 void elements and preserves exact tag/attribute case and self-closing slashes inside <svg> and <math>.",
      },
      {
        title: "Whitespace-Sensitive & Inline Anti-Sticking Protection",
        description:
          "Never alters indentation, newlines, or spaces inside <pre>, <code>, <textarea>, <script>, <style>, <xmp>, or <listing>. Preserves mixed-content inline spacing during formatting and keeps at least a single space between adjacent inline elements/text during minification (preventing <span>foo</span><span>bar</span> sticking).",
      },
      {
        title: "Verbatim <script> / <style> & Safe Comment Strategy",
        description:
          "Scans <script> and <style> as raw text so `<`, `>`, `</div>`, and `//` comments inside them are never misparsed or reformatted. Minification strips normal comments by default while automatically preserving IE conditional comments (<!--[if ...]>) and license comments (<!--!...-->), without touching `<!--` inside attributes, scripts, or styles.",
      },
      {
        title: "HTML5 Optional Closing Tags & Candidate Whitelist (A-013 / A-016)",
        description:
          "Distinguishes fatal structural errors (unclosed comments/quotes/tags, crossed nesting, stray closing tags) from HTML5 optional closing tags (<p>, <li>, <tr>, <td>, <option>, etc.), defaulting to non-blocking warnings with optional strict error mode. Exposes explicit B-class candidate limits (5 MiB, 256 depth, 200,000 nodes) and LF-only output pending Q-03 freeze.",
      },
    ],
    shortcuts: [
      { keys: "Shift + Alt + F", action: "Format HTML in the input editor" },
      {
        keys: "Ctrl / Cmd + Enter",
        action: "Validate HTML structure in the input editor",
      },
      {
        keys: "ArrowLeft / ArrowRight",
        action: "Cycle indentation (2 Sp / 4 Sp / Tab) when the radio group is focused",
      },
    ],
    tipsOrLimits: [
      "100% pure local browser memory execution: never mounts or renders user HTML, never uses innerHTML / DOMParser / dangerouslySetInnerHTML / eval, zero script execution, zero network requests, zero console logging, and zero persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "Inline <script> and <style> contents are intentionally kept verbatim in both Format and Minify modes to avoid breaking JS single-line comments, regex literals, template literals, or ASI semantics.",
      "Candidate limits (A-013 / A-016, pending formal freeze): 5 MiB UTF-8 max input size, 256 max nesting depth, 200,000 max nodes, LF-only output without BOM, Web Worker offloading above 256 KiB, and plain-text highlight fallback above 256 KiB or 10,000 lines.",
      "Editing input or changing any option immediately clears stale output and status banners; Clear remains available whenever any input, error, warning, or non-default option exists.",
    ],
    faq: [
      {
        q: "Will pasting HTML with <script src>, <img onerror>, or <link href> execute scripts or trigger network requests?",
        a: "Never. All input is tokenized strictly as static text in memory without DOMParser, innerHTML, or live preview iframes, guaranteeing zero script execution and zero outbound network requests.",
      },
      {
        q: "Why are inline <script> and <style> blocks not reformatted or minified?",
        a: "Reformatting or stripping whitespace inside inline JS/CSS without a full JS/CSS parser risks breaking `//` comments, regular expressions, template literals, or ASI semicolons. Preserving them verbatim ensures 100% semantic safety.",
      },
    ],
  },
  "zh-CN": {
    toolId: "html-formatter",
    module: "data-format",
    name: "HTML 格式化/压缩",
    summary:
      "纯浏览器本地内存执行 HTML5 文档与片段格式化、安全压缩与结构校验；绝不使用 DOMParser/innerHTML、绝不执行或渲染 HTML，零持久化且零网络外发。",
    quickStart: [
      "在左侧输入区粘贴、输入或拖入本地 .html / .htm / .txt 文件（也可点击「加载示例」体验 3 套典型示例）。",
      "在顶部单行工具栏选择缩进（默认 2 空格 / 4 空格 / Tab），按需打开「高级选项」配置空元素闭合斜杠、多属性换行、统一双引号、压缩注释策略与 HTML5 可选闭合标签严格度。",
      "点击「格式化」、「压缩」或「校验」（或按 Shift + Alt + F / Ctrl / Cmd + Enter）手动触发执行。",
      "在右侧只读结果区查看纯 React Token 高亮结果，一键复制、下载 .html（无 BOM）或回填至输入区；报错或出现警告时可点击行列徽章直接跳转定位。",
    ],
    features: [
      {
        title: "文档/片段双模式与 <svg>/<math> 大小写保真",
        description:
          "自动识别完整 <!DOCTYPE html> 文档与局部 HTML 片段，绝不对片段擅自补全 <html>/<head>/<body>。完整识别 14 类 HTML5 空元素，并在 <svg> 与 <math> 子树内严格保留驼峰标签/属性名（如 viewBox、linearGradient）及自闭合斜杠。",
      },
      {
        title: "空白敏感保护与行内单空格防粘连",
        description:
          "在格式化与压缩模式下均绝对保护 <pre>、<code>、<textarea>、<script>、<style>、<xmp>、<listing> 内部空白。格式化不破坏混合内容行内排版；安全压缩在相邻行内元素/文本间至少保留一个空格，严防 <span>foo</span> <span>bar</span> 粘连。",
      },
      {
        title: "内联 <script>/<style> 原样保护与安全注释策略",
        description:
          "将 <script>/<style> 按原始文本扫描，内部出现的 <、>、</div> 或 // 注释绝不误判为标签错误且默认原样保留。压缩时默认仅移除普通注释，自动保留 <!--[if ...]> 条件注释与 <!--!...--> 许可注释，绝不误删属性或脚本内字面量。",
      },
      {
        title: "HTML5 可选闭合标签区分与候选白名单（A-013 / A-016）",
        description:
          "清晰区分致命结构错误（未闭合注释/引号/标签、嵌套错位、孤立闭合标签）与 HTML5 可选闭合标签（<p>、<li>、<tr>、<td>、<option> 等），默认提示警告不阻断并支持切换严格报错；按 Q-03 / A-013～A-016 显式暴露候选上限（5 MiB / 256 层 / 200,000 节点）与 LF 输出。",
      },
    ],
    shortcuts: [
      { keys: "Shift + Alt + F", action: "格式化输入区中的 HTML" },
      { keys: "Ctrl / Cmd + Enter", action: "校验输入区中的 HTML 结构" },
      {
        keys: "ArrowLeft / ArrowRight",
        action: "聚焦缩进单选分组时循环切换 2 空格 / 4 空格 / Tab",
      },
    ],
    tipsOrLimits: [
      "100% 浏览器本地内存执行：绝不渲染或挂载用户 HTML，绝不使用 innerHTML / DOMParser / dangerouslySetInnerHTML / eval，确保零脚本执行、零网络外发请求、零控制台日志打印及零持久化（不写入 localStorage、sessionStorage 或 IndexedDB）。",
      "内联 <script> 与 <style> 内容在格式化和压缩模式下均原样保留，避免破坏 JS 单行注释、正则字面量、模板字符串或 ASI 分号语义。",
      "候选阈值（A-013 / A-016，待正式冻结）：单次输入上限 5 MiB（UTF-8 字节）、最大嵌套深度 256 层、最大节点数 200,000，输出统一为 LF 且不带 BOM；超过 256 KiB 分流同源 Web Worker，超过 256 KiB 或 10,000 行自动降级纯文本展示。",
      "修改输入或切换任意选项后立即清除旧结果与状态提示；只要存在任意输入、报错、警告或非默认配置，「清空」按钮与导航均保持可用。",
    ],
    faq: [
      {
        q: "粘贴包含 <script src>、<img onerror> 或 <link href> 的 HTML 会触发脚本执行或网络请求吗？",
        a: "绝对不会。所有输入均仅作为纯内存静态文本 Token 处理，不经 DOMParser、innerHTML 或预览 iframe，全程零脚本执行、零网络外发请求。",
      },
      {
        q: "为什么内联 <script> 和 <style> 内部代码不会被重排或压缩？",
        a: "在不引入完整 JS/CSS 语法树解析器的前提下重排或压缩脚本极易导致 // 单行注释吞代码或破坏正则/模板字符串语义；原样保留是最安全可靠的默认边界。",
      },
    ],
  },
};
