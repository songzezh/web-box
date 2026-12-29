import type { LocalizedToolGuide } from "../types";

export const randomStringGuide: LocalizedToolGuide = {
  en: {
    toolId: "random-string",
    module: "security-random",
    name: "Random String Generator",
    summary:
      "Generate cryptographically secure random strings, pattern-masked codes, and exact byte-width secret tokens in batch purely in browser memory using Web Crypto CSPRNG, Unicode code-point deduplication, transparent local theoretical entropy estimation, privacy masking, and multi-format export.",
    quickStart: [
      "Choose a generation mode in the top toolbar: Charset (default), Pattern Mask, or Byte Token.",
      "Set the batch count (1–1000, default 5) and output format (Text, JSON, CSV, or Quoted Comma).",
      "Configure character set/length, pattern placeholders, or exact byte width on the left and check the live local theoretical entropy (bits).",
      "Click Generate (or press Ctrl/Cmd + Enter). Enable Privacy Mask when sharing your screen.",
      "Copy individual strings, copy the entire batch, or export .txt / .json / .csv directly from browser memory.",
    ],
    features: [
      {
        title: "Three Modes: Charset vs. Pattern Mask vs. Byte Token",
        description:
          "Use Charset mode for general-purpose tokens, invite codes (No Ambiguous), or custom Unicode alphabets with optional prefix/suffix and group separators; use Pattern Mask for structured formats like API keys or batch IDs; use Byte Token for exact 128–512 bit secrets encoded directly as hex, HEX, Base64, or unpadded Base64URL.",
      },
      {
        title: "Pattern Mask Placeholder Quick Reference",
        description:
          "Supported placeholders: # (digits 0-9), a (lowercase a-z), A (uppercase A-Z), x (lowercase hex), X (uppercase HEX), * (Base62 A-Za-z0-9), ? (Base64URL A-Za-z0-9_-), and \\ to escape the following character as a fixed literal.",
      },
      {
        title: "Unicode Code-Point Safety & Automatic Alphabet Deduplication",
        description:
          "Custom alphabets are split by complete Unicode code points (never breaking emoji or surrogate pairs) and automatically deduplicated in order so repeated input characters like 'aab' never skew sampling probability.",
      },
      {
        title: "Transparent Theoretical Entropy & Applicability Levels",
        description:
          "Fixed prefixes, suffixes, separators, and pattern literals strictly add 0 bits. Guidance: < 64 bits (test or short codes only), 64–127 bits (temporary nonces & business codes), 128–255 bits (API tokens, session IDs & CSRF tokens), and ≥ 256 bits (HMAC secrets, cryptographic salts & long-lived keys).",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "Generate random strings immediately (IME-safe)",
      },
      {
        keys: "ArrowLeft / ArrowRight",
        action: "Switch between Charset, Pattern Mask, and Byte Token when mode control is focused",
      },
    ],
    tipsOrLimits: [
      "100% pure local in-memory execution via Web Crypto API (crypto.getRandomValues) with unbiased 32-bit rejection sampling: zero network requests, zero console logging, and zero browser storage persistence.",
      "If crypto.getRandomValues is unavailable, generation stops immediately with an explicit error—insecure Math.random() fallback is strictly prohibited.",
      "A-013 candidate safety boundaries: length 1–2048 (default 32), byte length 1–512 (default 32 B / 256-bit), batch count 1–1000 (default 5), custom alphabet/pattern up to 512 code points, prefix/suffix up to 64 code points, and upfront BigInt combination-space checks for unique batches.",
      "Large batches (> 200 items or > 256 KiB) preview only the first slice to keep the UI responsive while Copy All and Export always include the complete batch.",
    ],
    faq: [
      {
        q: "Why does the custom alphabet automatically remove duplicate characters?",
        a: "If a user enters 'aab', sampling uniformly by index would give 'a' twice the probability of 'b', silently weakening entropy. Automatic code-point deduplication guarantees a uniform distribution over distinct characters.",
      },
      {
        q: "How does this tool differ from Password Generator (T-09) and UUID Generator (T-08)?",
        a: "T-08 focuses on standard IDs (UUID v4/v7, ULID, NanoID), T-09 focuses on human account login password policies, and T-41 focuses on Diceware passphrases. T-44 is built for engineering & security strings: API keys, salts, nonces, masked codes, and exact bit-width byte tokens.",
      },
    ],
  },
  "zh-CN": {
    toolId: "random-string",
    module: "security-random",
    name: "随机字符串生成",
    summary:
      "纯浏览器本地内存基于 Web Crypto CSPRNG 批量生成密码学安全随机字符串、模板掩码串与精确位宽字节令牌，内置按 Unicode 码点自动去重、透明理论熵值评估、防窥掩码与多格式导出。",
    quickStart: [
      "在顶部单行工具栏切换生成模式：字符集（默认）、模板掩码或字节令牌。",
      "设置批量数量（1–1000，默认 5 条）及输出格式（文本 / JSON / CSV / 引号逗号）。",
      "在左侧配置字符集/长度、模板占位符或随机字节位宽，并查看实时纯本地理论熵值（bits）。",
      "点击「生成」（或按 Ctrl/Cmd + Enter）；投屏或公共场所可开启「防窥掩码」隐藏屏幕明文。",
      "支持单条复制、复制全部（掩码态仍准确复制真实值）或直接导出 .txt / .json / .csv 文件。",
    ],
    features: [
      {
        title: "三大模式选型：字符集 / 模板掩码 / 字节令牌",
        description:
          "「字符集」适合通用随机码、去除 0/O/1/l/I 的邀请码或自定义 Unicode 字符集采样（支持前后缀与每 N 位分段）；「模板掩码」适合固定前缀与混合槽位的 API Key 或批次号；「字节令牌」直接采集精确位宽（如 256-bit = 32 B）随机字节并编码为 hex / HEX / Base64 / 无填充 Base64URL。",
      },
      {
        title: "模板掩码占位符速查表",
        description:
          "白名单占位符：#（数字 0-9）、a（小写 a-z）、A（大写 A-Z）、x（小写 Hex）、X（大写 Hex）、*（Base62 字母数字）、?（Base64URL A-Za-z0-9_-），使用反斜杠 \\ 可将紧随其后的单个字符转义为固定字面量。",
      },
      {
        title: "为什么自定义字符集必须按 Unicode 码点自动去重？",
        description:
          "按完整 Unicode 码点切分可避免拆分 Emoji 或扩展汉字代理对；同时自动剔除重复字符（如把 aab 归一为 ab），防止重复录入导致某些字符采样概率翻倍的隐性分布偏斜。",
      },
      {
        title: "不同位宽熵值的工程适用参考（固定字面量计 0 bits）",
        description:
          "固定前后缀、分段符与模板字面量严格不计入熵值。参考标准：< 64 bits 仅限短码或测试；64–127 bits 适用临时 Nonce 与一般业务随机码；128–255 bits 适用 API Token、会话 ID 与 CSRF 令牌；≥ 256 bits 适用 HMAC Secret、加密盐值与长期高敏凭证。",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "立即生成随机字符串（输入法合成期间安全跳过）",
      },
      {
        keys: "方向键 ← / →",
        action: "聚焦模式切换控件时循环切换字符集 / 模板掩码 / 字节令牌",
      },
    ],
    tipsOrLimits: [
      "100% 纯浏览器本地内存执行，独占 Web Crypto API（crypto.getRandomValues）与 32 位无模偏差拒绝采样：零外部网络请求、零 console 日志打印、零 localStorage / sessionStorage / IndexedDB 持久化。",
      "若运行环境缺失 crypto.getRandomValues，将立即中止并给出明确错误提示，严禁降级使用 Math.random() 产出伪安全字符串。",
      "A-013 候选安全上限：单串长度 1–2048（默认 32）、字节长度 1–512 B（默认 32 B / 256-bit）、批量数量 1–1000（默认 5）、自定义字符集与模板上限 512 码点、前后缀上限 64 码点；开启批量唯一性时前置精确 BigInt 组合空间校验，杜绝死循环。",
      "大批量结果（超过 200 条或 256 KiB）界面自动仅预览前段防卡顿，但「复制全部」与「导出文件」始终包含全部完整数据。",
    ],
    faq: [
      {
        q: "固定前缀、后缀或分段连字符会增加随机字符串的安全性吗？",
        a: "不会。攻击者可轻易获知固定前缀（如 sk_live_）与分隔符格式，因此本工具在理论熵值计算中将所有固定前后缀、分隔符与模板字面量严格计为 0 bits。",
      },
      {
        q: "与密码生成器（T-09）、UUID 生成器（T-08）有什么区别？",
        a: "T-08 专注标准 ID（UUID/ULID/NanoID），T-09 专注账户登录密码策略，T-41 专注 Diceware 易记忆词表短语；本工具（T-44）专注面向开发与安全工程的通用随机串、API Key / Salt / Nonce、掩码模板串与精确位宽字节令牌批量生成。",
      },
    ],
  },
};
