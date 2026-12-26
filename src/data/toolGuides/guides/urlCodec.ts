import type { LocalizedToolGuide } from "../types";

export const urlCodecGuide: LocalizedToolGuide = {
  en: {
    toolId: "url-codec",
    module: "encode-convert",
    name: "URL Encode / Decode & Parser",
    summary:
      "Dual-mode local in-memory workbench combining RFC 3986 URL encoding/decoding (Component, Full URI, Form +, Strict RFC 3986) with multi-form URL/Query/Hash parameter parsing, visual editing, lossless rebuilding, and JSON export.",
    quickStart: [
      "Switch between Codec and Param Parser in the top compact toolbar — both modes share the same top-level input text.",
      "In Codec mode, paste text or a URL on the left (or click Load Example), pick Component / Full URI / Form (+ space) and optional Strict RFC 3986, then click Encode or Decode.",
      "Click Parse Params → in the Codec result header to send the valid output directly into Param Parser mode without copy-pasting.",
      "In Param Parser mode, paste a full URL (https://…), relative path (/api/v1/search?q=1), pure query (?a=1&b=2 or a=1&b=2), or hash route (#/users?id=10), then click Parse.",
      "Edit, toggle, add, or delete Query/Hash parameters in Table view to live-rebuild the URL, or switch to JSON view to copy or download url-params.json.",
    ],
    features: [
      {
        title: "Three Explicit Codec Modes (Component / Full URI / Form +)",
        description:
          "Component encodes reserved characters and UTF-8 bytes (%20 for space, preserving '+' on decode); Full URI preserves structural delimiters (:/?#[]@!$&'()*+,;=) and normalizes valid %xx to uppercase without double-encoding; Form (application/x-www-form-urlencoded) maps spaces to '+' on encode and restores '+' to spaces on decode.",
      },
      {
        title: "Optional Strict RFC 3986 Escaping",
        description:
          "When enabled in Component or Form mode, additionally percent-encodes ! ' ( ) * to close the gap in native encodeURIComponent and match strict RFC 3986 unreserved rules.",
      },
      {
        title: "Multi-Form URL & Hash Route Parameter Parser (Merged T-36)",
        description:
          "Explicitly detects and parses Full URLs (including masked Password toggle for user:pass@ credentials and path segments), Relative Path URLs, Pure Query strings (with or without leading '?'), and Hash route queries (#/page?x=1) separately without mixing them with main Search parameters.",
      },
      {
        title: "Order-Preserving Visual Editor, Lossless Rebuild & JSON Export",
        description:
          "Preserves parameter order, duplicate keys (tag=js&tag=ts), empty values (flag=), and valueless keys (debug). Toggle '+ as space' (Form vs. RFC 3986), enable/disable/add/edit/delete rows, live-preview and copy/apply the reconstructed URL, or export formatted JSON (duplicate keys aggregated into arrays).",
      },
      {
        title: "Shared Strict Percent & Fatal UTF-8 Validation (No Garbled Output)",
        description:
          "Both modes share the same lexical '%' scanner and fatal UTF-8 decoder: incomplete (%2), non-hex (%ZZ), unpaired UTF-16 surrogates, or truncated UTF-8 byte sequences (%E4%B8) immediately stop processing with safe position/parameter diagnostics and zero U+FFFD garbled output.",
      },
    ],
    tipsOrLimits: [
      "100% local in-memory execution: zero uploads, zero network requests, zero console logging of input/output, and zero browser persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "A-013 safety limit: 5 MiB UTF-8 text input cap; oversized inputs stop immediately with a recoverable notice that never echoes raw input.",
      "Editing input or switching mode/options immediately invalidates stale outputs via monotonic taskId race protection.",
      "Clear button and page navigation always remain usable even when an input error, invalid percent sequence, or size limit is active.",
    ],
    faq: [
      {
        q: "When should I use Component vs. Full URI vs. Form (+)?",
        a: "Use Component for individual query parameter keys/values or path segments; use Full URI when encoding a complete URL whose structure (https://, /, ?, &, =) must stay intact; use Form (+) for application/x-www-form-urlencoded payloads where spaces are represented as '+'.",
      },
      {
        q: "What happens to duplicate keys when exporting to JSON?",
        a: "The parameter table preserves every duplicate key in its exact original order. When serialized to JSON, duplicate keys are automatically aggregated into arrays (e.g. \"tag\": [\"js\", \"ts\"]), single keys remain strings, and an empty list outputs {}.",
      },
      {
        q: "Why does decoding '%E4%B8' or '%ZZ' fail instead of showing replacement characters?",
        a: "Silent fallback hides corrupted URLs or double-encoding bugs. Both Codec and Param Parser validate every '%' sequence and decode UTF-8 with fatal: true so malformed inputs are caught immediately with exact position and parameter location.",
      },
    ],
  },
  "zh-CN": {
    toolId: "url-codec",
    module: "encode-convert",
    name: "URL 编解码与参数解析",
    summary:
      "双模式纯浏览器本地内存工作台：集 RFC 3986 URL 编解码（组件 / 完整 URI / 表单 +、严格 RFC 3986）与多形态 URL / 相对路径 / 纯 Query / Hash 参数解析、可视化增删改重构及 JSON 导出于一体。",
    quickStart: [
      "在顶部单行工具栏切换「编解码」与「参数解析」模式——两种模式共享同一份输入文本，切换无需重复复制粘贴。",
      "编解码模式下，在左侧粘贴待处理文本或 URL（或点击「加载示例」），选择「组件」「完整 URI」或「表单 (+ 空格)」模式及可选「严格 RFC 3986」，点击「编码」或「解码」。",
      "在编解码结果区点击「去解析参数 →」，可直接将解码/编码后的有效结果送入「参数解析」模式并自动拆解。",
      "参数解析模式下，粘贴完整 URL（https://…）、相对路径（/api/v1/search?q=1）、纯 Query（?a=1&b=2 或 a=1&b=2）或 Hash 路由（#/users?id=10），点击「解析」。",
      "在「参数表格」中勾选启用、编辑、新增或删除参数，底部实时无损重构 URL（支持一键复制或回填）；切换「JSON 视图」可一键复制或下载 .json 文件。",
    ],
    features: [
      {
        title: "三种显式编解码模式（组件 / 完整 URI / 表单 +）",
        description:
          "组件模式对保留字符与 UTF-8 字节编码（空格转为 %20，解码保留 + 原样）；完整 URI 模式保留 :/?#[]@!$&'()*+,;= 结构分隔符并将合法 %xx 规范化为大写且不重复编码；表单模式按 application/x-www-form-urlencoded 将空格编码为 + 并在解码时还原为空格。",
      },
      {
        title: "可选「严格 RFC 3986」转义开关",
        description:
          "在组件与表单模式下开启后，会额外对 ! ' ( ) * 执行百分号编码，补齐原生 encodeURIComponent 遗漏，严格对齐 RFC 3986 非保留字符白名单。",
      },
      {
        title: "多形态 URL 与 Hash 路由参数解析（已合并 T-36）",
        description:
          "显式识别完整 URL（含路径分段及 user:pass@ 密码脱敏显隐切换）、相对路径 URL、纯 Query 字符串（带或不带 ?）以及 Hash 路由查询参数（如 #/users?id=10&sort=asc），Hash 参数与主 Search 参数独立展示互不混淆。",
      },
      {
        title: "保序可视化编辑、无损重构与 JSON 导出",
        description:
          "完整保留参数顺序、同名重复键（tag=js&tag=ts）、空值参数（flag=）与无等号参数（debug）；支持「+ 转空格」规则开关、逐行勾选/增删改、底部实时无损重构 URL 预览与回填，以及格式化 JSON 导出（同名重复键自动聚合为数组）。",
      },
      {
        title: "共享词法级百分号与严格 UTF-8 校验（零乱码）",
        description:
          "两种模式 100% 复用同一套校验引擎，严格拦截孤立 %、不完整 %2、非十六进制 %ZZ、未配对 UTF-16 代理项及截断/非法 UTF-8 字节序列（如 %E4%B8），指出不含敏感原文的错误位置与参数序号，绝不静默产出乱码或伪成功结果。",
      },
    ],
    tipsOrLimits: [
      "100% 纯浏览器本地内存执行：严禁上传用户输入、严禁外发请求、严禁 console.log 打印输入/输出、严禁写入 localStorage / sessionStorage / IndexedDB，且不自动打开结果 URL。",
      "A-013 安全上限：文本输入上限 5 MiB（按 UTF-8 字节计算）；超限时立即中止并给出不含敏感原文的可恢复提示。",
      "修改输入内容或切换模式/配置后，依托递增 taskId 防竞态机制立即清理过期结果，不残留错误状态。",
      "即便处于非法百分号、超限或能力缺失报错状态，「清空」按钮与页面导航始终可用；点击清空将重置所有状态与默认配置。",
    ],
    faq: [
      {
        q: "组件模式、完整 URI 模式和表单 (+) 模式分别适用什么场景？",
        a: "组件模式适合编码单个查询参数键值或路径片段；完整 URI 模式适合对整条 URL 中的中文或空格编码，同时保留协议、路径与查询分隔符；表单 (+) 模式适合 application/x-www-form-urlencoded 表单提交场景（空格与 + 互转）。",
      },
      {
        q: "导出 JSON 时同名重复键会如何处理？",
        a: "参数表格会严格按原始顺序保留每一条同名参数；序列化为 JSON 时，同名重复键会自动聚合为数组（如 \"tag\": [\"js\", \"ts\"]），单值保留字符串，空列表输出 {}。",
      },
      {
        q: "为什么解码 %E4%B8 或 %ZZ 会报错而不是直接显示乱码？",
        a: "静默替换乱码会掩盖截断或损坏的编码数据。本工具的两个模式共享词法级百分号校验与 TextDecoder('utf-8', { fatal: true }) 严格解码，确保任何非法输入都能被及时拦截并精准定位。",
      },
    ],
  },
};
