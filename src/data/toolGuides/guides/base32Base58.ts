import type { LocalizedToolGuide } from "../types";

export const base32Base58Guide: LocalizedToolGuide = {
  en: {
    toolId: "base32-base58",
    module: "encode-convert",
    name: "Base32 / Base58 Encode / Decode",
    summary:
      "Encode and decode Base32 (RFC 4648 Standard, Base32hex, Crockford) and Base58 (Bitcoin, Base58Check, Ripple, Flickr) purely in browser memory, with UTF-8 text and raw Hex byte dual modes.",
    quickStart: [
      "Choose Base32 or Base58 and select the desired alphabet variant (RFC 4648 / Base32hex / Crockford, or Bitcoin / Base58Check / Ripple / Flickr).",
      "Select the raw data format: UTF-8 for text strings or Hex for raw byte sequences (such as TOTP secrets, hashes, or addresses).",
      "Enter or paste your payload in the left pane (or import a local .txt file / click Examples), then click Encode or Decode (or press Ctrl / Cmd + Enter).",
      "Review the read-only output on the right to copy, backfill into input, or download as a BOM-free .txt file.",
    ],
    features: [
      {
        title: "Base32 Variants & TOTP Unpadded Support (A-016 Whitelist)",
        description:
          "Supports RFC 4648 Standard (A–Z, 2–7), Base32hex (0–9, A–V, lexicographic order), and Crockford Base32 (excludes I/L/O/U; normalizes I/L → 1, O → 0, ignores hyphens). Supports unpadded TOTP secrets, optional 4/8-character grouping, strict RFC 4648 §3.2 padding checks, and RFC 4648 §3.5 canonical zero trailing-bit validation.",
      },
      {
        title: "Base58 Variants & 100% Leading Zero Byte Preservation",
        description:
          "Supports Bitcoin, Base58Check, Ripple (XRP), and Flickr alphabets. Preserves every leading 0x00 byte faithfully (mapped to '1' in Bitcoin/Flickr and 'r' in Ripple) using pure Uint8Array radix arithmetic without JS Number precision loss. Strictly case-sensitive with explicit diagnostics for confusable characters (0, O, I, l).",
      },
      {
        title: "Base58Check Double SHA-256 Verification",
        description:
          "Appends a 4-byte SHA256(SHA256(payload)) checksum on encode and verifies it in constant time (timingSafeEqual) on decode. Any tampered character or truncated payload (< 4 bytes) immediately blocks and clears output.",
      },
      {
        title: "UTF-8 vs Hex Raw Bytes & Non-UTF-8 Binary Protection",
        description:
          "When decoding valid Base32/Base58 whose underlying bytes are not valid UTF-8 (e.g. random 20-byte TOTP keys or binary hashes), UTF-8 mode refuses to emit corrupted replacement characters (U+FFFD) and offers a one-click 'View as Hex' switch.",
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
      "Secret-grade privacy redline: 100% local in-memory execution. Never uploads input, never triggers third-party requests, never writes to localStorage / sessionStorage / IndexedDB, never logs to console, and never echoes raw input in error messages.",
      "A-013 candidate safety limits: 5 MiB for Base32 and 32 KiB for Base58 (with automatic Web Worker offloading for larger payloads to keep the UI responsive).",
      "Editing input or changing any algorithm, variant, format, or option immediately clears previous results and cancels in-flight tasks. Clear and navigation always remain available.",
    ],
    faq: [
      {
        q: "Why did decoding my TOTP secret fail in UTF-8 mode?",
        a: "TOTP secrets are usually random binary bytes rather than UTF-8 text. To prevent silent data corruption ( replacement characters), UTF-8 mode stops and offers a one-click 'View as Hex' button so you can inspect the exact raw bytes.",
      },
      {
        q: "Why does Base58 reject 0, O, I, and l?",
        a: "Base58 intentionally excludes visually ambiguous characters (zero '0', uppercase 'O', uppercase 'I', lowercase 'l') to prevent transcription errors in addresses and keys. Decoding is also strictly case-sensitive.",
      },
    ],
  },
  "zh-CN": {
    toolId: "base32-base58",
    module: "encode-convert",
    name: "Base32 / Base58 编解码",
    summary:
      "纯浏览器本地内存、零外部重型依赖的 Base32（RFC 4648 标准 / Base32hex / Crockford）与 Base58（Bitcoin / Base58Check / Ripple / Flickr）双向编解码工作台，支持 UTF-8 文本与 Hex 原始字节双形态。",
    quickStart: [
      "在顶部单行工具栏选择算法（Base32 / Base58）与目标字母表变体（RFC 4648 / Base32hex / Crockford，或 Bitcoin / Base58Check / Ripple / Flickr）。",
      "按需切换原始数据形态：处理普通文本选择 UTF-8，处理 TOTP 密钥、哈希载荷或地址原始字节选择 Hex。",
      "在左侧输入区输入或粘贴内容（支持拖放导入本地 .txt 文件或点击「加载示例」），点击「编码」或「解码」（或按 Ctrl / Cmd + Enter）。",
      "在右侧只读输出区查看统计与结果，支持一键复制、回填至输入区链式处理或无 BOM 下载 .txt。",
    ],
    features: [
      {
        title: "Base32 三变体与 TOTP 无填充用法（A-016 白名单）",
        description:
          "支持 RFC 4648 标准（A–Z, 2–7）、Base32hex（0–9, A–V，保持字典序）与 Crockford Base32（剔除易混淆字符 I/L/O/U，解码自动将 I/L→1、O→0 并忽略连字符 -）。默认兼容无填充 TOTP 密钥，支持 4/8 位分组输出、RFC 4648 §3.2 严格填充校验与 §3.5 非零尾随冗余位拦截。",
      },
      {
        title: "Base58 多变体与前导零字节 100% 保真",
        description:
          "支持 Bitcoin、Base58Check、Ripple（XRP）与 Flickr 字母表。全程基于 Uint8Array 基数转换无 JS Number 精度丢失，输入开头每个 0x00 字节精确映射为字母表首位（Bitcoin/Flickr 为 '1'，Ripple 为 'r'）并在解码时 100% 还原。严格区分大小写，遇到 0/O/I/l 禁用字符精确定位 1-based 行列号。",
      },
      {
        title: "Base58Check 双 SHA-256 校验和",
        description:
          "编码时自动计算 SHA256(SHA256(payload)) 前 4 字节附加到载荷末尾；解码时通过恒定时间比较（timingSafeEqual）验证校验和，任意篡改或长度不足 4 字节立即阻断并清空输出。",
      },
      {
        title: "UTF-8 与 Hex 双形态切换及非 UTF-8 二进制防乱码保护",
        description:
          "当 Base32/Base58 编码合法但还原出的原始字节不是合法 UTF-8（如随机 20 字节 TOTP 密钥或加密货币哈希）时，UTF-8 模式严禁输出  乱码，而是明确提示并提供「以 Hex 查看结果」一键切换按钮。",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "执行当前主操作（默认编码；输入法组合态下不触发）",
      },
      {
        keys: "Ctrl / Cmd + Shift + Enter",
        action: "直接执行解码（输入法组合态下不触发）",
      },
    ],
    tipsOrLimits: [
      "高敏凭证安全红线：Base32/Base58 常用于 2FA/TOTP 密钥与私钥/地址编码。本工具 100% 在浏览器本地内存运行，严禁上传输入、发起第三方请求、写入 localStorage / sessionStorage / IndexedDB、打印 console 日志，且所有错误提示绝不回显敏感原文。",
      "A-013 候选安全上限：Base32 上限 5 MiB，Base58 上限 32 KiB（大载荷自动通过 Web Worker 异步执行并支持随时取消，避免阻塞主线程）。",
      "修改输入或切换算法、变体、数据形态及任意高级选项后立即清除旧结果并终止过期任务；报错状态下「清空」与页面导航始终可用。",
    ],
    faq: [
      {
        q: "为什么解码 TOTP 密钥在 UTF-8 模式下提示非合法 UTF-8？",
        a: "TOTP 密钥通常是随机二进制字节而非可读 UTF-8 文本。为防止静默生成  乱码导致误用，工具会拦截并提示「解码成功但非合法 UTF-8」，点击横幅右侧「以 Hex 查看结果」即可无损查看原始字节。",
      },
      {
        q: "为什么 Base58 解码遇到 0、O、I、l 会报错？",
        a: "Base58 字母表刻意剔除了视觉上极易混淆的数字 0、大写字母 O、大写字母 I 与小写字母 l，且严格区分大小写。遇到这些字符时工具会直接定位出错的行列号并提示排查。",
      },
    ],
  },
};
