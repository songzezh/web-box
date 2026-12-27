import type { LocalizedToolGuide } from "../types";

export const uuidGeneratorGuide: LocalizedToolGuide = {
  en: {
    toolId: "uuid-generator",
    module: "security-random",
    name: "UUID / Random ID Generator",
    summary:
      "Generate cryptographically secure UUID v4, time-ordered UUID v7, ULID, NanoID, and custom random IDs in batch purely in browser memory, with multi-format export and UUID/ULID inspection.",
    quickStart: [
      "Pick an ID type in the top compact toolbar: UUID v4 (default), UUID v7, ULID, NanoID, or Custom.",
      "Set the batch count (1 to 10,000, default 1) and choose an output format (Plain, JSON Array, CSV, or Quoted Comma).",
      "Adjust type-specific parameters on the left (case/hyphens/URN/braces for UUID, same-ms monotonicity for v7/ULID, length/alphabet/affixes for NanoID & Custom).",
      "Click Generate (or press Ctrl/Cmd + Enter), then copy individual IDs, copy all, or export .txt / .json / .csv.",
      "Paste any UUID or ULID into the left ID Validator & Inspector to verify format, version/variant, and decode embedded timestamps.",
    ],
    features: [
      {
        title: "Five ID Standards: Choosing the Right Identifier",
        description:
          "UUID v4 (RFC 9562) offers 122 random bits for general-purpose stateless IDs; UUID v7 and 26-char ULID embed a 48-bit Unix millisecond timestamp with same-ms monotonic increments for B-tree database index locality; NanoID (21 chars URL-safe) and Custom Random IDs provide compact, tailored tokens.",
      },
      {
        title: "Strict Web Crypto CSPRNG (Zero Insecure Fallback)",
        description:
          "All randomness is sourced exclusively from browser-native Web Crypto API (crypto.randomUUID / crypto.getRandomValues). Non-cryptographic PRNGs are never used; if Web Crypto CSPRNG is unavailable, generation stops explicitly rather than emitting pseudo-secure IDs.",
      },
      {
        title: "Bitmask Rejection Sampling (Zero Modulo Bias)",
        description:
          "NanoID and Custom Random IDs sample characters using minimal power-of-two bitmasks with rejection sampling instead of naive modulo division, guaranteeing uniform character distribution for any deduplicated alphabet size (2–256 chars).",
      },
      {
        title: "Lightweight UUID / ULID Validator & Timestamp Decoder",
        description:
          "Automatically validates hyphenated/compact/URN/{braced} UUIDs (v1–v8, Nil, Max) and Crockford Base32 ULIDs locally, extracting version, RFC 9562 variant, and exact UTC/local timestamps for UUID v7 and ULID.",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "Generate IDs immediately (IME-safe)",
      },
    ],
    tipsOrLimits: [
      "100% pure local in-memory execution: zero network requests, zero console logging of generated IDs or settings, and zero browser persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "A-013 safety boundaries: batch count 1–10,000 (default 1), NanoID/Custom length 4–256, custom alphabet 2–256 unique characters, and prefix/suffix up to 32 characters. Any invalid or out-of-range setting halts immediately and clears previous results.",
      "Results are displayed in generation order without sorting or deduplication. While CSPRNG collision probability is astronomically low, absolute global uniqueness is not mathematically guaranteed.",
      "If CSPRNG fails mid-batch, all partial results are discarded atomically so incomplete lists are never shown.",
    ],
    faq: [
      {
        q: "Should I pick UUID v4, UUID v7, ULID, or NanoID?",
        a: "Use UUID v4 for standard random identifiers; use UUID v7 or ULID when you want chronologically sortable primary keys that keep database indexes sequential; use NanoID for shorter URL-safe tokens with comparable entropy.",
      },
      {
        q: "Why does NanoID / Custom ID use Bitmask Rejection Sampling?",
        a: "Taking a random byte modulo alphabet length N introduces subtle bias whenever 256 is not divisible by N (e.g., Base62). Bitmask rejection discards out-of-range values so every character has an identical selection probability.",
      },
    ],
  },
  "zh-CN": {
    toolId: "uuid-generator",
    module: "security-random",
    name: "UUID / 随机 ID 生成",
    summary:
      "纯浏览器本地内存基于 Web Crypto CSPRNG 批量生成 UUID v4、时间有序 UUID v7、ULID、NanoID 与自定义随机 ID，支持多格式导出及 UUID/ULID 校验解析。",
    quickStart: [
      "在顶部单行工具栏选择生成类型：UUID v4（默认）、UUID v7、ULID、NanoID 或自定义。",
      "输入生成数量（1–10,000，默认 1 条）或点选快捷预设，并选择输出格式（每行一条 / JSON 数组 / CSV / 逗号分隔）。",
      "在左侧参数区按需调整配置（UUID 大小写/连字符/URN/大括号、v7/ULID 同毫秒单调递增、NanoID/自定义长度、字符集预设与前后缀）。",
      "点击「生成」（或按 Ctrl/Cmd + Enter），随后可逐条复制、一键复制全部或导出 .txt / .json / .csv 文件。",
      "在左侧下方「ID 校验与解析」粘贴任意 UUID 或 ULID，即时校验合法性、版本/变体并解码内嵌时间戳。",
    ],
    features: [
      {
        title: "五大 ID 类型与选型指南",
        description:
          "UUID v4（RFC 9562）提供 122 位密码学随机性，适合通用无状态标识；UUID v7 与 26 位 ULID 内嵌 48 位 Unix 毫秒时间戳并支持同毫秒单调递增，利于数据库 B-Tree 索引顺序写入；NanoID（21 位 URL 安全）与自定义随机 ID 适合短链接与业务编码。",
      },
      {
        title: "严格 Web Crypto CSPRNG 安全随机源（零不安全降级）",
        description:
          "全部随机字节严格来自浏览器原生 Web Crypto API（crypto.randomUUID / crypto.getRandomValues），严禁使用或静默降级至非密码学伪随机函数；若环境缺失安全随机能力则立即中止并明确提示。",
      },
      {
        title: "位掩码拒绝采样（彻底消除取模偏差）",
        description:
          "NanoID 与自定义随机 ID 均采用最小 2 的幂位掩码 + 拒绝采样（Bitmask Rejection Sampling），替代有偏取模运算，确保任意去重字符集（2–256 字符）下每个字符出现概率严格均等。",
      },
      {
        title: "轻量 UUID / ULID 校验与时间戳解析",
        description:
          "支持识别带/不带连字符、URN 或大括号包裹的 UUID（v1–v8、Nil、Max）及 Crockford Base32 ULID，自动提取版本号、RFC 9562 变体，并为 UUID v7 与 ULID 精确解码 UTC 与本地时间戳。",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "立即触发生成（输入法合成期间安全跳过）",
      },
    ],
    tipsOrLimits: [
      "100% 纯浏览器本地内存执行：严禁发起外部网络请求、严禁通过 console.log 打印生成结果或配置、严禁写入 localStorage / sessionStorage / IndexedDB（除用户主动复制或导出文件外不落盘）。",
      "A-013 安全上限：单次批量数量 1–10,000（默认 1 条），NanoID/自定义长度 4–256，自定义字符集去重后 2–256 字符，前缀/后缀上限 32 字符；任何非法或超限参数均立即拦截并清空旧结果。",
      "批量结果按生成顺序展示，不排序、不去重；密码学随机碰撞概率极低，但不承诺数学意义上的绝对全局唯一。",
      "若安全随机源在批量生成中途出错，将整批原子丢弃部分结果并提示，绝不展示不完整列表。",
    ],
    faq: [
      {
        q: "UUID v4、UUID v7、ULID 和 NanoID 应该如何选择？",
        a: "通用随机标识首选 UUID v4；需要按创建时间自然排序、减少数据库索引碎片时首选 UUID v7（兼容原生 UUID 类型）或 ULID（更短的 26 位 Base32）；需要更短的 URL 安全字符串时推荐 NanoID。",
      },
      {
        q: "为什么 NanoID 和自定义 ID 要采用位掩码拒绝采样？",
        a: "当字符集长度 N 不能整除 256（例如 62 位字母数字）时，直接取模会让靠前字符的出现概率略高（Modulo Bias）。位掩码拒绝采样会丢弃超出 N 范围的随机字节，从而保证严格的均匀分布。",
      },
    ],
  },
};
