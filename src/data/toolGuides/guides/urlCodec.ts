import type { LocalizedToolGuide } from "../types";

export const urlCodecGuide: LocalizedToolGuide = {
  en: {
    toolId: "url-codec",
    module: "encode-convert",
    name: "URL encode / decode",
    summary:
      "Encode and decode URLs strictly in browser memory with Component, Full URI, Form (+), Strict RFC 3986, and structured URL/Query parameter parsing.",
    quickStart: [
      "Switch between Codec and URL Parse in the top compact toolbar.",
      "In Codec mode, paste text or a URL on the left (or click Load Example).",
      "Choose Component, Full URI, or Form (+ space) mode and optionally enable Strict RFC 3986, then click Encode or Decode.",
      "Copy the read-only result on the right, swap it back into the input, or download it as a .txt file.",
      "In URL Parse mode, paste a complete URL with scheme (e.g. https://...) and click Parse URL to inspect components and ordered Query parameters.",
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
        title: "Strict Percent & UTF-8 Validation (No Garbled Output)",
        description:
          "Scans all '%' sequences lexically before decoding and rejects incomplete (%2), non-hex (%ZZ), unpaired UTF-16 surrogates, or truncated UTF-8 byte sequences (%E4%B8) using fatal UTF-8 decoding with 1-based position reporting.",
      },
      {
        title: "URL Structure & Duplicate-Safe Query Parser",
        description:
          "Breaks down complete URLs into Protocol, Host, Port, Pathname, Hash, and an ordered Query parameter table showing raw encoded values alongside strictly decoded values while preserving duplicate parameter keys.",
      },
    ],
    tipsOrLimits: [
      "100% local in-memory execution: zero uploads, zero console logging of input/output, and zero browser persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "A-013 safety limit: 5 MiB UTF-8 text input cap; oversized inputs stop immediately with a recoverable notice that never echoes raw input.",
      "Editing input or changing mode / Strict RFC 3986 immediately clears previous output and status banners to prevent stale results.",
      "Clear button and page navigation always remain usable even when an input error, invalid percent sequence, or size limit is active.",
    ],
    faq: [
      {
        q: "When should I use Component vs. Full URI vs. Form (+)?",
        a: "Use Component for individual query parameter keys/values or path segments; use Full URI when encoding a complete URL whose structure (https://, /, ?, &, =) must stay intact; use Form (+) for application/x-www-form-urlencoded payloads where spaces are represented as '+'.",
      },
      {
        q: "Why does decoding '%E4%B8' or '%ZZ' fail instead of showing replacement characters?",
        a: "Silent fallback can hide corrupted URLs or double-encoding bugs. This tool validates every '%' sequence and decodes UTF-8 with fatal: true so malformed inputs are caught immediately with an exact position.",
      },
    ],
  },
  "zh-CN": {
    toolId: "url-codec",
    module: "encode-convert",
    name: "URL 编解码",
    summary:
      "纯浏览器本地内存执行 URL 编解码（组件 / 完整 URI / 表单 + 模式、严格 RFC 3986）与 URL 结构/Query 参数解析。",
    quickStart: [
      "在顶部单行工具栏切换「编解码」或「URL 解析」视图。",
      "编解码视图下，在左侧粘贴待处理文本或 URL（也可点击「加载示例」快速体验）。",
      "选择「组件 (Component)」「完整 URI」或「表单 (+ 空格)」模式，按需勾选「严格 RFC 3986」，随后点击「编码」或「解码」。",
      "在右侧独立只读区复制结果、点击「交换」继续处理，或点击「下载 .txt」保存到本地。",
      "URL 解析视图下，粘贴包含协议的完整 URL（如 https://...）并点击「解析 URL」，即可查看基础成分与保留同名顺序的 Query 参数表。",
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
        title: "词法级百分号与严格 UTF-8 校验（零乱码）",
        description:
          "解码前先扫描全部 % 序列，严格拦截孤立 %、不完整 %2、非十六进制 %ZZ、未配对 UTF-16 代理项及截断/非法 UTF-8 字节序列（如 %E4%B8），给出精准位置提示且绝不产出乱码或伪成功结果。",
      },
      {
        title: "URL 结构拆解与同名重复 Query 参数表",
        description:
          "针对合法完整 URL 拆解展示 Protocol、Host、Port、Pathname、Hash 及完整保留参数顺序与同名重复键的 Query 参数表（对照原始编码值与解码后值），支持单行一键复制。",
      },
    ],
    tipsOrLimits: [
      "100% 纯浏览器本地内存执行：严禁上传输入、严禁日志记录输入/输出、严禁写入 localStorage / sessionStorage / IndexedDB，且不自动打开结果 URL。",
      "A-013 安全上限：文本输入上限 5 MiB（按 UTF-8 字节计算）；超限时立即中止并给出不含敏感原文的可恢复提示。",
      "修改输入内容或切换模式 / 严格 RFC 3986 开关后，旧输出结果与提示条立即失效清空，杜绝过期输出。",
      "即便处于非法百分号、超限或能力缺失报错状态，「清空」按钮与页面导航始终可用；点击清空将重置所有状态与默认配置。",
    ],
    faq: [
      {
        q: "组件模式、完整 URI 模式和表单 (+) 模式分别适用什么场景？",
        a: "组件模式适合编码单个查询参数键值或路径片段；完整 URI 模式适合对整条 URL 中的中文或空格编码，同时保留协议、路径与查询分隔符；表单 (+) 模式适合 application/x-www-form-urlencoded 表单提交场景（空格与 + 互转）。",
      },
      {
        q: "为什么解码 %E4%B8 或 %ZZ 会报错而不是直接显示乱码？",
        a: "静默替换乱码会掩盖截断或损坏的编码数据。本工具先做词法级百分号校验，再以 TextDecoder('utf-8', { fatal: true }) 严格解码，确保任何非法输入都能被及时发现并定位。",
      },
    ],
  },
};
