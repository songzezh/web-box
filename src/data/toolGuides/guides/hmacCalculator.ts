import type { LocalizedToolGuide } from "../types";

export const hmacCalculatorGuide: LocalizedToolGuide = {
  en: {
    toolId: "hmac-calculator",
    module: "security-random",
    name: "HMAC Calculator",
    summary:
      "Generate and verify multi-algorithm HMAC signatures (HMAC-SHA256/384/512 and legacy SHA-1/MD5) with multi-encoding keys, LF/CRLF control, Base64URL output, local file streaming, and constant-time comparison purely in browser memory.",
    quickStart: [
      "Choose Text Message or Local File in the top compact toolbar and pick an algorithm (default HMAC-SHA256) or All Algorithms (Compare).",
      "Enter a secret key in UTF-8, Hex, or Base64 (or click Generate 32B Random Key using browser CSPRNG).",
      "Enter or paste the message payload (selecting UTF-8 with LF/CRLF, Hex, or Base64) or drop a local file.",
      "Click Compute HMAC (or press Ctrl/Cmd + Enter), switch between hex / HEX / Base64 / Base64URL instantly, and copy or export .txt.",
      "Paste an expected signature (including optional Webhook prefixes like sha256=) in the Verify panel for constant-time comparison.",
    ],
    features: [
      {
        title: "Web Crypto Primary + Pure-TS RFC 2104 Fallback",
        description:
          "Uses native browser Web Crypto API (crypto.subtle.importKey + sign) for HMAC-SHA256, HMAC-SHA384, HMAC-SHA512, and HMAC-SHA1 in secure contexts, and falls back seamlessly to built-in pure TypeScript RFC 2104 for HMAC-MD5, non-HTTPS contexts, or chunked large-file streaming.",
      },
      {
        title: "API, Webhook & JWT Debugging Essentials",
        description:
          "Supports UTF-8, Hex, and Base64 keys/messages, explicit LF vs CRLF line ending conversion for HTTP/Webhook payloads, unpadded Base64URL output for JWT HS256/HS384/HS512, and CSPRNG-only 32-byte random key generation.",
      },
      {
        title: "Constant-Time Signature Verification (Verify)",
        description:
          "Compares computed digest bytes against pasted hex, HEX, Base64, or Base64URL signatures (with automatic Webhook prefix stripping like sha256=) using constant-time byte XOR comparison (timingSafeEqualBytes).",
      },
      {
        title: "Security Tiering & Legacy Warnings",
        description:
          "Recommends HMAC-SHA256, HMAC-SHA384, and HMAC-SHA512 for production use, while explicitly marking HMAC-SHA1 and HMAC-MD5 as legacy / compatibility only and warning when keys are shorter than 16 bytes (128-bit).",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "Compute HMAC signature immediately (IME-safe)",
      },
    ],
    tipsOrLimits: [
      "100% pure local in-memory execution: secret keys, messages, local files, and signatures are NEVER uploaded, logged to console, or written to localStorage / sessionStorage / IndexedDB; temporary key buffers are zeroed in finally blocks.",
      "Candidate A-013 safety caps: 64 KiB for secret keys, 5 MiB for text messages, and 100 MiB for local files (streaming via Web Worker). Empty secret keys are intercepted cleanly before Web Crypto.",
      "Byte fidelity: UTF-8 BOM (U+FEFF) is preserved verbatim (with a warning badge) and unpaired UTF-16 surrogates, odd-length Hex, or malformed Base64 are rejected with exact 1-based line/column diagnostics without echoing secret values.",
      "Legacy warning: HMAC-MD5 and HMAC-SHA1 are provided strictly for legacy compatibility; use HMAC-SHA256 or stronger for all new systems.",
    ],
    faq: [
      {
        q: "Why does my Webhook signature differ from the server?",
        a: "Check two common pitfalls: (1) line endings — HTTP/Webhook bodies may use CRLF (\\r\\n) while browser textareas normalize to LF (\\n), so toggle the LF/CRLF switch; (2) secret key encoding — verify whether your provider supplies a UTF-8 string, Hex, or Base64 key.",
      },
      {
        q: "Why is constant-time comparison important for HMAC verification?",
        a: "Standard string equality (===) short-circuits on the first mismatching character, which can leak timing side-channel information. Constant-time byte XOR comparison evaluates every byte uniformly.",
      },
    ],
  },
  "zh-CN": {
    toolId: "hmac-calculator",
    module: "security-random",
    name: "HMAC 计算",
    summary:
      "纯浏览器本地内存执行多算法 HMAC 消息认证码计算（HMAC-SHA256/384/512 及遗留兼容 SHA-1/MD5）与恒定时间签名校验，支持多编码密钥、LF/CRLF 换行口径、Base64URL 输出与本地文件流式签名。",
    quickStart: [
      "在顶部单行工具栏选择「文本消息」或「本地文件」，并选择算法（默认 HMAC-SHA256）或「全部算法（对比）」。",
      "在密钥区输入 UTF-8 / Hex / Base64 密钥，或点击「生成 32B 随机密钥」（仅使用浏览器 CSPRNG）。",
      "输入或粘贴待签名消息（UTF-8 支持显式 LF/CRLF 换行切换，亦支持 Hex / Base64），或拖入本地文件。",
      "点击「计算签名」（或按 Ctrl/Cmd + Enter），可零重算实时切换 hex / HEX / Base64 / Base64URL 并复制或导出 .txt。",
      "在右侧「恒定时间签名校验（Verify）」栏粘贴期望签名（支持自动识别 sha256= 等 Webhook 前缀）即可实时比对。",
    ],
    features: [
      {
        title: "Web Crypto 原生优先 + 纯 TypeScript RFC 2104 兜底",
        description:
          "安全上下文下优先调用浏览器原生 Web Crypto API（crypto.subtle.importKey + sign）；针对 HMAC-MD5、非 HTTPS 局域网调试或大文件分片流式计算，无缝回退至自托管纯 TypeScript RFC 2104 引擎，结果逐字节一致。",
      },
      {
        title: "API / Webhook / JWT 鉴权调试利器",
        description:
          "支持 UTF-8 / Hex / Base64 多编码密钥与消息、UTF-8 显式 LF/CRLF 换行符口径切换、无 '=' 填充的 RFC 4648 Base64URL 输出（直接对接 JWT HS256/384/512）及纯 CSPRNG 32 字节随机密钥生成。",
      },
      {
        title: "恒定时间签名比对（Verify）",
        description:
          "基于按位异或聚合的恒定时间字节比较函数（timingSafeEqualBytes）校验 hex / HEX / Base64 / Base64URL 期望签名，自动剥离 sha256= / sha1= 等常见 Webhook 前缀，杜绝短路比较隐患。",
      },
      {
        title: "安全分层与弱算法/弱密钥警示",
        description:
          "默认推荐 HMAC-SHA256/384/512；对 HMAC-SHA1 与 HMAC-MD5 显式标注「遗留/仅限兼容性场景，新建系统请使用 HMAC-SHA256 及以上」，并在有效密钥短于 16 字节（128-bit）时给出轻量安全提示。",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "立即执行 HMAC 签名计算（输入法合成期间安全跳过）",
      },
    ],
    tipsOrLimits: [
      "最高敏感度凭证红线：100% 纯本地纯内存执行，严禁上传密钥/消息/文件、严禁通过 console.log 打印、严禁写入 localStorage / sessionStorage / IndexedDB；临时密钥缓冲区在 finally 中清零，错误文案绝不回显密钥或消息原文。",
      "A-013 候选安全上限：密钥上限 64 KiB、文本消息上限 5 MiB、本地文件上限 100 MiB（Web Worker 异步分片，切换或清空立即 terminate 终止）；空密钥将被前置拦截，不产生未捕获 DataError。",
      "字节保真规则：检测到开头 UTF-8 BOM（U+FEFF）时保留原始字节 EF BB BF 参与计算并给出提醒；未配对 UTF-16 代理项、奇数位/非法 Hex 及非法 Base64 将阻断并定位 1-based 行列号。",
      "遗留算法提示：HMAC-MD5 与 HMAC-SHA1 仅用于遗留系统兼容调试，新建系统请务必使用 HMAC-SHA256 及以上算法。",
    ],
    faq: [
      {
        q: "为什么本地算出的 Webhook 签名与服务端不一致？",
        a: "最常见原因是换行符或密钥编码口径差异：（1）HTTP/Webhook 原始请求体可能包含 CRLF（\\r\\n），而浏览器文本框默认归一化为 LF（\\n），请切换消息区的 LF / CRLF 选项；（2）核对服务端密钥是 UTF-8 字符串还是 Hex/Base64 字节。",
      },
      {
        q: "为什么要使用恒定时间比对来校验 HMAC 签名？",
        a: "普通字符串 === 比较会在首个不匹配字符处提前返回，存在时序侧信道泄露风险；恒定时间字节比对会完整遍历并按位异或聚合全部字节，确保校验逻辑符合密码学最佳实践。",
      },
    ],
  },
};
