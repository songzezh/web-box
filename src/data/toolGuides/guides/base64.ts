import type { LocalizedToolGuide } from "../types";

export const base64Guide: LocalizedToolGuide = {
  en: {
    toolId: "base64",
    module: "encode-convert",
    name: "Base64 encode / decode",
    summary:
      "Encode and decode UTF-8 text, Standard/Base64URL variants, Data URIs, and local files purely in browser memory.",
    quickStart: [
      "Choose Text Codec or File Convert in the top compact toolbar.",
      "In Text Codec mode, paste UTF-8 text, Base64, or a Data URI on the left (or click Load Example).",
      "Select Standard (+, /) or URL-Safe (-, _), optionally toggle No Padding (=) or 76-char Wrap, then click Encode or Decode.",
      "Copy the read-only result on the right, swap it back into the input, or download it as a .txt or binary file.",
      "In File Convert mode, drop a local file to generate Pure Base64 / Data URI, or paste Base64 / Data URI to download the restored binary file.",
    ],
    features: [
      {
        title: "UTF-8 Safe RFC 4648 Engine",
        description:
          "Built on TextEncoder/TextDecoder and chunked Uint8Array bit mapping (never bare btoa/atob), preserving Chinese, Japanese, Emoji, surrogate pairs, and leading UTF-8 BOM without call-stack overflow.",
      },
      {
        title: "Standard & Base64URL Variants + Optional Padding/Wrap",
        description:
          "Supports Standard (+, /) and URL-Safe (-, _) alphabets with strict cross-alphabet validation, optional unpadded output, and optional 76-character LF MIME line wrapping.",
      },
      {
        title: "Strict Validation & Binary Fallback",
        description:
          "Ignores common whitespace during decoding while rejecting illegal characters, invalid lengths, malformed padding, and non-zero unused bits. Non-UTF-8 binary payloads trigger a safe direct binary download option instead of garbled text.",
      },
      {
        title: "Local File & Data URI Bidirectional Conversion",
        description:
          "Reads local files strictly in memory to produce Pure Base64 or RFC 2397 Data URIs, and decodes Base64/Data URIs back to downloadable Blob files with MIME-based extension inference and immediate URL.revokeObjectURL() cleanup.",
      },
    ],
    tipsOrLimits: [
      "100% local in-memory execution: zero uploads, zero console logging of input/output, and zero browser persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "A-013 safety caps: 5 MiB for UTF-8 text input and 10 MiB for local file encoding; oversized inputs stop immediately with a recoverable notice.",
      "Editing input or changing any variant/padding/wrap option immediately clears previous results to prevent stale output.",
      "Clear button and page navigation always remain usable even when an input error or size-limit warning is active.",
    ],
    faq: [
      {
        q: "What is the difference between Standard Base64 and Base64URL?",
        a: "Standard Base64 uses '+' and '/' with '=' padding, while Base64URL replaces them with '-' and '_' (and commonly omits '=' padding) so tokens can be safely placed in URLs, query parameters, and JWTs.",
      },
      {
        q: "Why did decoding an image Data URI say it is non-UTF-8 binary data?",
        a: "Binary formats like PNG, JPEG, or ZIP contain byte sequences that are not valid UTF-8 text. Instead of displaying garbled replacement characters, the tool keeps the decoded bytes ready so you can download the original binary file directly.",
      },
    ],
  },
  "zh-CN": {
    toolId: "base64",
    module: "encode-convert",
    name: "Base64 编码 / 解码",
    summary:
      "纯浏览器本地内存执行 RFC 4648 UTF-8 文本编解码、Standard/Base64URL 变体切换与本地文件/Data URI 双向转换。",
    quickStart: [
      "在顶部单行工具栏选择「文本编解码」或「文件互转」模式。",
      "文本模式下，在左侧输入 UTF-8 文本、Base64 字符串或 Data URI（也可点击「加载示例」快速体验）。",
      "按需选择「标准 (+, /)」或「URL-Safe (-, _)」变体、勾选「无填充 (=)」或「76 字符换行」，再点击「编码」或「解码」。",
      "在右侧独立只读区复制结果、点击「交换」继续转换，或下载为 .txt / 对应二进制文件。",
      "文件模式下，可拖拽本地文件编码为纯 Base64 或 Data URI，或粘贴 Base64 / Data URI 还原下载为本地文件。",
    ],
    features: [
      {
        title: "UTF-8 安全 RFC 4648 自研引擎",
        description:
          "基于 TextEncoder / TextDecoder 与分块 Uint8Array 字节流实现（禁用原生裸 btoa / atob），完整保真中文、日文、Emoji、代理对及前导 UTF-8 BOM，避免大数组调用栈溢出。",
      },
      {
        title: "Standard 与 Base64URL 变体及无填充/折行控制",
        description:
          "支持标准字母表（+、/）与 URL-Safe 字母表（-、_）严格隔离校验，支持「无填充 (=)」开关及可选 76 字符 LF MIME 折行输出。",
      },
      {
        title: "严格校验与非 UTF-8 二进制兜底",
        description:
          "解码时自动忽略空格与换行，严格拒绝非法字符、非法长度、错误填充与非零未用位；当解码字节为图片/压缩包等非 UTF-8 数据时，拒绝输出乱码并提供一键二进制文件下载。",
      },
      {
        title: "本地文件与 Data URI 双向互转",
        description:
          "纯内存读取本地文件转为纯 Base64 或完整 Data URI（data:<mime>;base64,...），并支持将 Base64 / Data URI 解码为 Blob 还原下载（按 MIME 自动推断扩展名，未知默认 .bin，下载后立即释放 Object URL）。",
      },
    ],
    tipsOrLimits: [
      "100% 纯浏览器本地内存执行：严禁上传输入或文件、严禁日志记录输入/输出、严禁写入 localStorage / sessionStorage / IndexedDB。",
      "A-013 安全上限：文本输入上限 5 MiB，本地文件编码上限 10 MiB；超限时立即中止并给出不含敏感原文的可恢复提示。",
      "修改输入内容或切换任意变体/填充/折行配置后，旧结果与提示会立即失效清空，防止展示过期输出。",
      "即便处于非法输入、超限或能力缺失报错状态，「清空」按钮与页面导航始终可用；点击清空将重置所有输入、输出与默认配置。",
    ],
    faq: [
      {
        q: "标准 Base64 与 URL-Safe（Base64URL）有什么区别？",
        a: "标准 Base64 使用 '+' 和 '/' 并在末尾保留 '=' 填充；Base64URL 将其替换为 '-' 和 '_' 并常配合「无填充 (=)」使用，适合安全嵌入 URL 路径、查询参数及 JWT 令牌中。",
      },
      {
        q: "为什么粘贴图片 Data URI 解码后提示为非 UTF-8 二进制数据？",
        a: "PNG、JPEG、ZIP 等二进制文件的字节流不是合法 UTF-8 文本。为避免输出乱码或伪成功结果，工具会自动识别并提供「下载二进制文件」按钮直接还原为原始文件。",
      },
    ],
  },
};
