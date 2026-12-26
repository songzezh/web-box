import type { LocalizedToolGuide } from "../types";

export const hashCalculatorGuide: LocalizedToolGuide = {
  en: {
    toolId: "hash-calculator",
    module: "security-random",
    name: "Hash Calculator (Local)",
    summary:
      "Compute multi-algorithm text hashes, local file checksums, HMAC signatures, and constant-time hash verification purely in browser memory.",
    quickStart: [
      "Choose Text Hash, File Hash, or HMAC in the top compact toolbar.",
      "Select output format (hex, HEX, or Base64) and, in Text or HMAC mode, input encoding (UTF-8 or Hex).",
      "Type or paste text, drop a local file, or enter a secret key + message (or click Load Example to test).",
      "Paste an expected hash in the Verify bar to check matches in constant time with automatic algorithm highlighting.",
      "Copy any single digest, copy all digests, or export a local .sha256 / .txt checksum file.",
    ],
    features: [
      {
        title: "Web Crypto Primary + Pure TypeScript Fallback",
        description:
          "Uses native browser Web Crypto API (crypto.subtle) for SHA-256, SHA-384, SHA-512, SHA-1, and HMAC, and automatically falls back to built-in zero-dependency TypeScript implementations for MD5, CRC32, HMAC-MD5, or non-HTTPS contexts.",
      },
      {
        title: "Clear Security Tiering & Legacy Warnings",
        description:
          "Highlights SHA-256 (plus SHA-384 / SHA-512) as recommended cryptographic hashes and explicitly labels MD5 and SHA-1 as compatibility / non-security checks only (never for password storage or digital signatures), and CRC32 as a non-cryptographic checksum.",
      },
      {
        title: "Local File Chunked Hashing (Web Worker)",
        description:
          "Hashes local files up to 50 MiB off the main thread with live progress updates and instant cancellation via Worker termination / AbortController. Files never leave browser memory.",
      },
      {
        title: "HMAC Signing & Constant-Time Verification",
        description:
          "Supports HMAC-SHA256, HMAC-SHA384, HMAC-SHA512, HMAC-SHA1, and HMAC-MD5 with masked Secret Key input (autoComplete off) and zeroed temporary key buffers, plus constant-time expected hash matching.",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "Calculate digests in Text Hash or HMAC mode (IME-safe)",
      },
    ],
    tipsOrLimits: [
      "100% pure local in-memory execution: zero uploads, zero network requests, zero console logging of inputs/digests/keys, and zero browser persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "A-013 safety caps: 5 MiB for UTF-8/Hex text input, 50 MiB for local files, and 1 MiB for HMAC keys. Oversized or invalid inputs stop immediately without producing fake results.",
      "UTF-8 encoding preserves exact Unicode code points without adding BOM or applying NFC/NFD normalization; unpaired UTF-16 surrogates and odd-length/illegal Hex bytes are strictly rejected.",
      "Do not use MD5 or SHA-1 for password hashing, authentication tokens, or digital signatures; use SHA-256/SHA-512 or dedicated password KDFs (Argon2/scrypt/PBKDF2) instead.",
    ],
    faq: [
      {
        q: "Why are MD5 and SHA-1 marked with a warning badge?",
        a: "MD5 and SHA-1 have practical collision vulnerabilities. They are included strictly for legacy compatibility and non-security file checksum verification — never use them for password storage or cryptographic signatures.",
      },
      {
        q: 'How do I hash an empty string ""?',
        a: "Leave the text input empty and click the Calculate button (or press Ctrl/Cmd + Enter). The tool computes the standard 0-byte digest (e.g. SHA-256 = e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855) without showing fabricated values on initial load.",
      },
    ],
  },
  "zh-CN": {
    toolId: "hash-calculator",
    module: "security-random",
    name: "哈希计算（本地）",
    summary:
      "纯浏览器本地内存执行多算法文本哈希、本地文件分片校验和、HMAC 签名计算与恒定时间哈希值安全比对。",
    quickStart: [
      "在顶部单行工具栏选择「文本哈希」、「文件哈希」或「HMAC」模式。",
      "按需切换输出格式（hex 小写 / HEX 大写 / Base64），文本或 HMAC 模式下可切换输入编码（UTF-8 / Hex）。",
      "输入或粘贴文本、拖拽本地文件，或在 HMAC 模式下填写密钥与消息（也可点击「加载示例」快速体验）。",
      "在右侧顶部「哈希值安全比对」框中粘贴期望值，即可通过恒定时间比对实时高亮匹配的算法行。",
      "支持单行一键复制纯净摘要、复制全部摘要，或导出本地 `.sha256` / `.txt` 校验文件。",
    ],
    features: [
      {
        title: "Web Crypto 原生优先 + 纯 TypeScript 零依赖兜底",
        description:
          "优先调用浏览器原生 Web Crypto API（crypto.subtle）计算 SHA-256、SHA-384、SHA-512、SHA-1 及对应 HMAC；对 MD5、CRC32、HMAC-MD5 或非 HTTPS 上下文，自动无缝切换至内置纯 TypeScript 实现，绝不静默失败。",
      },
      {
        title: "安全分层与弱算法明确警示",
        description:
          "默认高亮推荐 SHA-256（及 SHA-384 / SHA-512）；对 MD5 与 SHA-1 显式标注「仅限兼容性/非安全校验，勿用于密码存储或数字签名」，对 CRC32 标注「非密码学校验和」。",
      },
      {
        title: "本地大文件 Web Worker 异步分片计算",
        description:
          "支持最高 50 MiB 本地文件在独立 Web Worker 中分片计算，实时展示进度百分比，切换文件、清空或点击「取消计算」时立即终止任务并丢弃过期结果，文件绝不上传。",
      },
      {
        title: "HMAC 签名与恒定时间安全比对",
        description:
          "支持 HMAC-SHA256/384/512/SHA1/MD5，密钥框默认掩码且禁用自动填充，计算结束后立即清零临时密钥缓冲区；比对条采用恒定时间算法自动归一化大小写与首尾空白。",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action:
          "在文本哈希或 HMAC 模式下立即触发计算（输入法合成期间安全跳过）",
      },
    ],
    tipsOrLimits: [
      "100% 纯浏览器本地内存执行：严禁上传用户输入或本地文件、严禁发起第三方请求、严禁通过 console.log 打印输入/摘要/密钥，严禁写入 localStorage / sessionStorage / IndexedDB。",
      "A-013 安全上限：文本输入上限 5 MiB，本地文件上限 50 MiB，HMAC 密钥上限 1 MiB；超限或非法输入立即中止并清空旧结果，不产生伪成功输出。",
      "UTF-8 编码不添加 BOM、不做 Unicode 规范化（U+00E9 与 U+0065+U+0301 产生不同摘要）；未配对 UTF-16 代理项及奇数位/非法 Hex 字节将被严格拒绝。",
      "安全红线：MD5 与 SHA-1 仅限兼容性/非安全校验，切勿用于密码存储、令牌签名或防篡改安全场景。",
    ],
    faq: [
      {
        q: "为什么 MD5 和 SHA-1 带有弱安全警示标签？",
        a: "MD5 与 SHA-1 已被证实存在碰撞攻击风险，仅适合旧系统兼容或非安全场景下的文件完整性核对，绝不可用于密码存储或数字签名。",
      },
      {
        q: '如何计算空字符串 "" 的标准哈希值？',
        a: "保持文本输入框为空并主动点击工具栏中的「计算」按钮（或按 Ctrl/Cmd + Enter），即可输出标准的 0 字节摘要（例如 SHA-256 为 e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855）；页面初始加载时保持干净空白态，不展示伪造结果。",
      },
    ],
  },
};
