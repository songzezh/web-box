import type { LocalizedToolGuide } from "../types";

export const htmlEntityGuide: LocalizedToolGuide = {
  en: {
    toolId: "html-entity",
    module: "encode-convert",
    name: "HTML Entity Encode / Decode",
    summary:
      "Encode and decode HTML character entities purely in browser memory using a zero-DOM single-pass scanner covering 2,125 WHATWG HTML5 named entities, decimal/hex numeric references, and full non-BMP code points.",
    quickStart: [
      "Paste or type text / HTML entities into the left input pane (or drag & drop / import a local .txt / .html file, or click Examples).",
      "Select the entity format (Named / Decimal / Hex), encoding scope (Special 5 / Non-ASCII + Special / All Characters), and optional settings in the Options popover.",
      "Click Encode or Decode (or press Ctrl / Cmd + Enter for the active operation, Ctrl / Cmd + Shift + Enter to Decode).",
      "Inspect the plain-text output on the right, copy it, backfill it into the input for chained passes, or download it as a .txt file.",
    ],
    features: [
      {
        title: "Encoding Scopes & Three Output Formats (A-016 Whitelist)",
        description:
          "Special 5 (default) encodes only & < > \" ' for safe HTML escaping; Non-ASCII + Special additionally encodes all code points > U+007F (CJK, Emoji, symbols); All Characters encodes every character while optionally preserving line breaks. Named mode prefers standard named entities (&amp;, &copy;, &mdash;) and falls back to Decimal (&#20013;) or Hex (&#x4E2D;); Decimal and Hex modes emit numeric entities uniformly.",
      },
      {
        title: "Full Non-BMP Unicode Code Points vs JS \\uXXXX Surrogate Pairs",
        description:
          "Iterates strictly by Unicode code point rather than UTF-16 code units: Emoji (🚀 U+1F680) and CJK Extension B (𠮷 U+20BB7) encode as a single complete entity (&#128640; or &#x1F680;), never split into invalid surrogate-pair entities (&#55357;&#56960;) like JavaScript \\uXXXX escapes.",
      },
      {
        title: "Zero-DOM Single-Pass Decoding & Double-Unescape Protection",
        description:
          "Never uses innerHTML, DOMParser, or dangerouslySetInnerHTML. Scans left-to-right in a single pass so &amp;lt; decodes to &lt; (never <), preventing accidental script reconstruction. Case-sensitive lookup covers all 2,125 semicolon-terminated WHATWG HTML5 named entities (including multi-codepoint entities like &fjlig; and &NotEqualTilde;).",
      },
      {
        title: "Common HTML Entities Quick Reference",
        description:
          "& → &amp; (&#38;) · < → &lt; (&#60;) · > → &gt; (&#62;) · \" → &quot; (&#34;) · ' → &#39; / &apos; · NBSP → &nbsp; (&#160;) · © → &copy; (&#169;) · — → &mdash; (&#8212;). Bare & (e.g. Tom & Jerry, ?a=1&b=2) and unterminated sequences stay literal; unknown named entities default to preserve + warning (or strict error in Options).",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action:
          "Run the active primary operation (default Encode; disabled during IME composition)",
      },
      {
        keys: "Ctrl / Cmd + Shift + Enter",
        action: "Run Decode directly (disabled during IME composition)",
      },
    ],
    tipsOrLimits: [
      "100% local in-memory execution & zero DOM parsing: never executes scripts, never triggers image/network requests (even for <img src=... onerror=...>), never logs input/output to console, and never writes to localStorage / sessionStorage / IndexedDB.",
      "A-013 safety limit: 5 MiB UTF-8 byte input cap (including local .txt / .html import); oversized inputs stop immediately with a recoverable notice that never echoes raw input.",
      "Strict numeric validation: empty (&#;, &#x;), malformed (&#12a;, &#x1G;), null (&#0;, &#x0;), surrogate (U+D800–U+DFFF), and out-of-range (> U+10FFFF) numeric references fail immediately with clickable 1-based Ln/Col jump. No Windows-1252 C1 remapping (&#128; is never silently turned into €).",
      "Editing input or changing any option immediately clears previous results and status banners. Clear and navigation always remain available even when an error is displayed.",
    ],
    faq: [
      {
        q: "Why does &amp;lt;script&amp;gt; decode to &lt;script&gt; instead of <script>?",
        a: "HTML entity decoding must run in a single pass. Decoding multiple rounds automatically would corrupt intentionally escaped text and could turn doubly-escaped markup back into raw tags. If you intentionally need a second pass, click Use as Input and run Decode again.",
      },
      {
        q: "Why is ' encoded as &#39; by default instead of &apos;?",
        a: "&#39; works across HTML4, HTML5, and XML, whereas &apos; was historically XML/HTML5-only. You can switch between &#39; and &apos; at any time in the Options popover.",
      },
    ],
  },
  "zh-CN": {
    toolId: "html-entity",
    module: "encode-convert",
    name: "HTML 实体编解码",
    summary:
      "纯浏览器本地内存、零 DOM 解析的 HTML 字符实体编码与单遍解码工作台，内置 2,125 项 WHATWG HTML5 命名实体表、十进制/十六进制数字实体与非 BMP 完整码点处理。",
    quickStart: [
      "在左侧输入区粘贴或输入文本 / HTML 实体（也可拖放或导入本地 .txt / .html 文件，或点击「加载示例」体验）。",
      "在顶部单行工具栏选择实体形式（命名实体 / 十进制 / 十六进制）、编码范围（仅特殊字符 / 非 ASCII / 全部字符），或在「高级选项」中按需调整单引号形式、避免重复编码与未知实体策略。",
      "点击「编码」或「解码」（或在输入区按 Ctrl / Cmd + Enter 执行当前主操作，Ctrl / Cmd + Shift + Enter 直接解码）。",
      "在右侧纯文本只读区查看并复制结果、点击「回填至输入区」链式处理，或点击「下载 .txt」无 BOM 导出。",
    ],
    features: [
      {
        title: "三种编码范围与三种实体输出形式（A-016 白名单）",
        description:
          "「仅特殊字符」（默认）仅转义 & < > \" ' 五个核心 HTML 敏感字符；「非 ASCII」同时转义码点 > 0x7F 的中文、Emoji 与排版符号；「全部字符」转义全部字符（默认保留换行符）。输出形式支持「命名实体」（优先输出 &amp;、&copy;、&mdash;，无命名实体自动回退十进制或十六进制）、「十进制」（&#20013;）与「十六进制」（&#x4E2D;）。",
      },
      {
        title: "非 BMP 完整码点输出（与 JS \\uXXXX 代理对的区别）",
        description:
          "严格按 Unicode 码点迭代而非 UTF-16 码元：Emoji（🚀 U+1F680）与增补平面汉字（𠮷 U+20BB7）直接编码为单一完整码点实体（&#128640; 或 &#x1F680;），绝不拆分为非法代理对实体（&#55357;&#56960;）。",
      },
      {
        title: "零 DOM 单遍词法解码与防二次反转义",
        description:
          "严禁使用 innerHTML、DOMParser 或 dangerouslySetInnerHTML。解码采用单遍前向扫描，&amp;lt; 仅还原为 &lt;，绝不二次解码为 <；严格区分大小写匹配全部 2,125 项带分号 WHATWG HTML5 命名实体（含 &fjlig;、&NotEqualTilde; 等多码点实体）。",
      },
      {
        title: "高频 HTML 实体速查",
        description:
          "& → &amp; (&#38;) · < → &lt; (&#60;) · > → &gt; (&#62;) · \" → &quot; (&#34;) · ' → &#39; / &apos; · 不换行空格 → &nbsp; (&#160;) · © → &copy; (&#169;) · — → &mdash; (&#8212;)。普通文本中的孤立 &（如 Tom & Jerry、?a=1&b=2）原样保留；未知命名实体默认保留并提示行列警告（可在高级选项切为严格报错）。",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "执行当前主操作（默认编码；输入法组合态下自动避让）",
      },
      {
        keys: "Ctrl / Cmd + Shift + Enter",
        action: "直接执行解码（输入法组合态下自动避让）",
      },
    ],
    tipsOrLimits: [
      "100% 纯浏览器本地内存执行与零 DOM 解析红线：即使输入包含 <img src=... onerror=...> 或 &lt;script&gt; 载荷也绝不执行脚本、绝不触发外部网络请求；严禁 console.log 打印输入/输出，严禁写入 localStorage / sessionStorage / IndexedDB。",
      "A-013 安全上限：输入及本地 .txt / .html 文件导入统一限制在 5 MiB（按 UTF-8 字节计量）；超限时立即中止并给出不含敏感原文的可恢复提示。",
      "严格数字实体校验：空引用（&#;、&#x;）、非法字符（&#12a;、&#x1G;）、空字符（&#0;、&#x0;）、代理项码点（0xD800–0xDFFF）及超范围码点（> 0x10FFFF）均直接阻断并提供可点击的 1-based 行列跳转；不做 Windows-1252 C1 静默映射（&#128; 不会被静默转为 €）。",
      "修改输入或切换任何编解码选项后，旧结果与状态横幅立即失效清空；处于报错或超限状态时，「清空」按钮与页面导航始终可用。",
    ],
    faq: [
      {
        q: "为什么 &amp;lt;script&amp;gt; 解码后是 &lt;script&gt; 而不是 <script>？",
        a: "规范的 HTML 实体解码必须单遍执行，防止二次反转义破坏原本已转义的文本或将双重转义的标签误还原为原始脚本。如确需再次解码，可点击「回填至输入区」后再次手动执行解码。",
      },
      {
        q: "为什么命名实体模式下单引号默认编码为 &#39; 而不是 &apos;？",
        a: "&#39; 同时兼容 HTML4、HTML5 与 XML，而 &apos; 在旧版 HTML4 规范中并未定义。如需输出 &apos;，可在顶部「高级选项」中随时切换。",
      },
    ],
  },
};
