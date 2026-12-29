import type { LocalizedToolGuide } from "../types";

export const passphraseGeneratorGuide: LocalizedToolGuide = {
  en: {
    toolId: "passphrase-generator",
    module: "security-random",
    name: "Passphrase Generator",
    summary:
      "Generate cryptographically secure, memorable Diceware passphrases purely in browser memory using self-hosted lazy-loaded EFF wordlists (7,776 / 1,296 words), Web Crypto CSPRNG unbiased sampling, itemised theoretical entropy breakdown, custom wordlists, and offline physical dice lookup.",
    quickStart: [
      "Choose a mode in the top toolbar: Generate (Web Crypto CSPRNG) or Dice Lookup (offline physical six-sided dice).",
      "Select a self-hosted wordlist: EFF Large (7,776 words, ~12.92 bits/word, default), EFF Short #1 (1,296 short words), EFF Short #2 (unique 3-char prefix), or paste/import your own Custom Wordlist in memory.",
      "Configure word count (3–16, default 6), separator (static, random digit/symbol, or custom), case style, and optional compliance rules (no duplicate words, random-slot extra digits/symbols).",
      "Review the transparent itemised entropy breakdown (wordlist base bits + random extra bits) and two-tier offline crack-time estimates, then click Generate (or press Ctrl/Cmd + Enter).",
      "Use Privacy Mask when screen-sharing, copy individual/all passphrases (always plain passphrase without dice codes), or export .txt / .json / .csv without BOM.",
    ],
    features: [
      {
        title: "Why Diceware Passphrases Beat Complex Short Passwords",
        description:
          "A 6-word EFF Large passphrase (~77.5 bits) has vastly higher entropy than a typical 10-character mixed password while remaining far easier to memorize and type accurately. Use 5–6 words (~65–78 bits) for everyday accounts and 7–8 words (~90–103 bits) for master passwords or disk encryption.",
      },
      {
        title: "EFF Large (7,776) vs. EFF Short #1 & #2 (1,296)",
        description:
          "EFF Large offers ~12.925 bits/word (5 dice) for maximum entropy per word. EFF Short #1 uses short 3–5 letter words (~10.34 bits/word, 4 dice) ideal for mobile typing. EFF Short #2 guarantees a unique 3-character prefix per word for fast auto-completion. All wordlists are bundled locally and lazy-loaded on demand.",
      },
      {
        title: "Rigorous Itemised Entropy (Deterministic Rules Add 0 Bits)",
        description:
          "Strictly separates deterministic formatting (lowercase, Title Case, UPPERCASE, camelCase, fixed separators = 0 extra bits) from genuine CSPRNG entropy (random-word uppercasing, random digit/symbol separators, extra digits/symbols with random insertion slot). Displays both slow-hash (10⁶/s) and fast GPU (10¹²/s) theoretical averages.",
      },
      {
        title: "Offline Physical Diceware Lookup",
        description:
          "Switch to Dice Lookup mode, roll physical 6-sided dice (5 dice per word for EFF Large, 4 for EFF Short), and enter space- or comma-separated groups (e.g. 34152 61245). Maps each roll in O(1) via base-6 arithmetic for a 100% auditable offline workflow.",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "Generate passphrases or run Dice Lookup immediately (IME-safe)",
      },
      {
        keys: "ArrowLeft / ArrowRight",
        action: "Switch between Generate and Dice Lookup when mode control is focused",
      },
    ],
    tipsOrLimits: [
      "100% pure local in-memory execution: built-in wordlists are self-hosted with zero external network requests, zero console logging of passphrases/wordlists/dice rolls, and zero browser persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "Exclusively uses browser-native Web Crypto CSPRNG (crypto.getRandomValues) with 32-bit rejection sampling and O(W) Partial Fisher-Yates for without-replacement mode. Never falls back to Math.random().",
      "A-013 candidate limits: 3–16 words (default 6), batch 1–100 (default 1), custom separator ≤ 8 chars, extra digits/symbols 1–4, custom wordlist ≤ 2 MiB and 16–50,000 unique words (warning shown below 256 words).",
      "Changing any parameter immediately invalidates previous output so displayed passphrases never conflict with active rules.",
    ],
    faq: [
      {
        q: "How is this tool different from T-09 Password Generator?",
        a: "T-09 focuses on character-level random passwords and numeric PINs, whereas T-41 specializes in high-entropy Diceware passphrases with full self-hosted EFF wordlists (7,776 / 1,296 words), custom wordlists, itemised entropy breakdown, and offline physical dice lookup. Both share the same audited Web Crypto CSPRNG primitives.",
      },
      {
        q: "Why does switching to Title Case or UPPERCASE not increase entropy?",
        a: "Because a deterministic rule known to an attacker does not enlarge the keyspace. Only genuinely random choices driven by CSPRNG (such as Random Word UPPER, random digit/symbol separators, or appended random characters) add real information-theoretic bits.",
      },
    ],
  },
  "zh-CN": {
    toolId: "passphrase-generator",
    module: "security-random",
    name: "密码短语生成",
    summary:
      "基于自托管按需懒加载标准 EFF 词表（7,776 / 1,296 词）与 Web Crypto CSPRNG 无模偏差采样，在浏览器本地内存批量生成易记忆高熵 Diceware 密码短语，支持自定义词表、透明分项理论熵值与离线物理骰子查词。",
    quickStart: [
      "在顶部单行工具栏选择模式：「自动生成」（Web Crypto CSPRNG）或「骰子查词」（物理六面骰离线查表）。",
      "选择词表：默认 EFF 标准长表（7,776 词，约 12.92 bits/词），可按需切换 EFF 短词表 #1（1,296 短词）、EFF 唯一前缀表 #2 或纯内存自定义词表。",
      "在左侧配置单词数量（3–16，默认 6 词）、分隔符（固定/随机数字/随机符号/自定义）、大小写模式及可选合规强化项（不重复单词、随机词位附加数字/符号）。",
      "查看透明分项理论熵值（词表基础熵 + 随机附加熵）与两档理论离线破解量级，点击「生成」（或按 Ctrl/Cmd + Enter）。",
      "投屏时可开启「防窥掩码」；点击单条复制、复制全部或导出 .txt / .json / .csv（均只输出纯密码短语，不含骰子码且无 BOM）。",
    ],
    features: [
      {
        title: "为何 Diceware 密码短语比复杂短密码更易记忆且高熵",
        description:
          "由 EFF 标准长表独立抽取 6 个词即可获得约 77.5 bits 理论熵值，既大幅高于常见 10 位混合字符密码，又易于人类记忆与跨设备准确输入。建议日常账户使用 5–6 词（约 65–78 bits），主密码或全盘加密卷使用 7–8 词（约 90–103 bits）。",
      },
      {
        title: "EFF 标准长表（7,776 词）与短词表（1,296 词）选型",
        description:
          "EFF 标准长表每词约 12.925 bits（5 颗骰子），相同词数下熵值最高；EFF 短词表 #1 为 3–5 字母短词（约 10.34 bits/词，4 颗骰子），适合手机端高频输入；EFF 唯一前缀表 #2 每词前 3 字母唯一，便于自动补全。全部词表均随包静态自托管并按需动态分片懒加载。",
      },
      {
        title: "透明分项理论熵值：确定性大小写与固定分隔符贡献 0 bits",
        description:
          "严格按信息论区分确定性变换（全小写/首字母大写/全大写/小驼峰/固定分隔符均计 +0 bits，绝不虚标）与真随机增量（随机单词全大写、随机数字/符号分隔符、附加随机数字/符号及随机词位选择），并透明给出慢哈希（10⁶ 次/秒）与快哈希 GPU（10¹² 次/秒）两档纯本地数学估算。",
      },
      {
        title: "离线物理骰子查词（100% 可人工审计）",
        description:
          "切换至「骰子查词」模式，使用真实六面骰为每个词投掷 5 颗（EFF 长表）或 4 颗（EFF 短表）点数，按空格、逗号或连字符分隔输入（如 34152 61245），通过纯数学 6 进制 O(1) 映射即时离线查出对应单词并合成短语。",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "立即执行生成或骰子查词（输入法合成期间安全跳过）",
      },
      {
        keys: "方向键 ← / →",
        action: "聚焦模式切换控件时循环切换自动生成 / 骰子查词",
      },
    ],
    tipsOrLimits: [
      "100% 纯本地纯内存运行：词表完全自托管不发起任何外部域名请求、绝不联网查询泄露库、严禁通过 console.log 打印短语/自定义词表/骰子序列、严禁写入 localStorage / sessionStorage / IndexedDB。",
      "独占浏览器原生 Web Crypto CSPRNG（crypto.getRandomValues）与 32 位拒绝采样（无模偏差），不重复模式采用 O(W) Partial Fisher-Yates 无放回采样；能力缺失时直接报错中止，严禁降级至 Math.random()。",
      "A-013 候选安全上限：词数 3–16（默认 6）、批量 1–100（默认 1）、自定义分隔符 ≤ 8 字符、附加数字/符号 1–4 位、自定义词表 ≤ 2 MiB 且有效去重词数须在 16–50,000 之间（低于 256 词给出低饱和警告）。",
      "修改任意词表或规则参数后立即失效旧结果，确保页面展示与当前配置始终一致。",
    ],
    faq: [
      {
        q: "本工具与 T-09 密码生成器有何分工？",
        a: "T-09 主打字符级随机密码与数字 PIN；T-41 专注专业 Diceware 密码短语，提供完整自托管 EFF 长/短词表、自定义词表、分项理论熵值拆解与离线物理骰子查词。两者共享同一套经过审计的纯 TypeScript Web Crypto CSPRNG 底层原语。",
      },
      {
        q: "为什么开启「首字母大写」或更换固定分隔符时熵值没有增加？",
        a: "因为确定性格式规则不会扩大攻击者的搜索空间，不会提供额外信息熵。只有由 CSPRNG 真随机决定的选项（如随机单词全大写、随机数字/符号分隔符或随机位置附加字符）才会如实计入额外熵值。",
      },
    ],
  },
};
