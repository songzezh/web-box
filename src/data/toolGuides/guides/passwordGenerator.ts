import type { LocalizedToolGuide } from "../types";

export const passwordGeneratorGuide: LocalizedToolGuide = {
  en: {
    toolId: "password-generator",
    module: "security-random",
    name: "Password Generator",
    summary:
      "Generate cryptographically secure random passwords, Diceware-style passphrases, and numeric PINs in batch purely in browser memory with Web Crypto CSPRNG, unbiased rejection sampling, Fisher-Yates shuffling, privacy masking, and local theoretical entropy estimation.",
    quickStart: [
      "Choose a generation mode in the top toolbar: Random Password (default), Passphrase, or PIN Code.",
      "Set the batch count (1–100, default 1) and output format (Text, JSON Array, or CSV).",
      "Configure length/word count, character sets, custom symbols, exclusions, or constraints on the left and review the live local theoretical entropy (bits).",
      "Click Generate (or press Ctrl/Cmd + Enter). Toggle Privacy Mask when screen-sharing or in public spaces.",
      "Copy individual passwords, copy all, or export .txt / .json / .csv directly from browser memory.",
    ],
    features: [
      {
        title: "Random Password vs. Passphrase vs. PIN",
        description:
          "Use Random Passwords (16+ chars across uppercase, lowercase, digits, and symbols) for password managers and API secrets; use Passphrases (6+ random words from a self-hosted 512-word list) for memorable master passwords; use PIN Codes for numeric locks and short verification codes.",
      },
      {
        title: "Strict Web Crypto CSPRNG & Zero Modulo Bias",
        description:
          "All randomness comes exclusively from browser-native crypto.getRandomValues(). Integer sampling uses 32-bit rejection sampling to eliminate modulo bias, and required-category passwords are fully permuted via CSPRNG-driven Fisher-Yates shuffle to prevent predictable character positions.",
      },
      {
        title: "Pure Local Theoretical Entropy (bits)",
        description:
          "Calculates mathematical entropy in bits locally: L × log₂(|Σ|) when repeats are allowed, Σ log₂(|Σ| − i) when duplicate characters are disabled, and W × log₂(|V|) + digit bits for passphrases. Levels range from Very Weak (< 40 bits) to Very Strong (≥ 120 bits).",
      },
      {
        title: "Privacy Mask & Syntax Character Tinting",
        description:
          "Enable Privacy Mask to hide passwords on screen while still allowing accurate one-click copy and export. Enable Syntax Tint to subtly distinguish letters, digits, and symbols for easy reading of lookalike characters.",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "Generate passwords immediately (IME-safe)",
      },
      {
        keys: "ArrowLeft / ArrowRight",
        action: "Switch between Random Password, Passphrase, and PIN when mode control is focused",
      },
    ],
    tipsOrLimits: [
      "100% pure local in-memory execution: zero network requests (never queries online breach-check APIs), zero console logging of passwords or custom character sets, and zero browser persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "A-013 candidate safety boundaries: password length 4–128 (default 16), passphrase words 3–12 (default 4), PIN length 4–32 (default 6; max 10 when unique), batch count 1–100 (default 1), and custom symbol/exclusion strings up to 256 characters.",
      "If Web Crypto CSPRNG is unavailable in the runtime environment, generation stops immediately with an explicit error—insecure Math.random() fallback is strictly prohibited.",
      "Changing any parameter immediately clears previously displayed passwords so displayed output never disagrees with active rules.",
    ],
    faq: [
      {
        q: "Does this tool check whether a password has been leaked online?",
        a: "No. Passwords are high-sensitivity credentials, so this tool performs strictly local mathematical entropy estimation and never transmits anything over the network.",
      },
      {
        q: "Why does Fisher-Yates shuffling matter when requiring every selected character class?",
        a: "If required characters were simply placed at the start of the password, an attacker would know the exact positions of uppercase, lowercase, digit, and symbol characters. Full CSPRNG Fisher-Yates shuffling makes all permutations equally likely.",
      },
    ],
  },
  "zh-CN": {
    toolId: "password-generator",
    module: "security-random",
    name: "密码生成器",
    summary:
      "纯浏览器本地内存基于 Web Crypto CSPRNG 无模偏差拒绝采样与 Fisher-Yates 洗牌批量生成随机密码、口令短语与数字 PIN，内置防窥掩码、字符高亮与纯本地理论熵值评估。",
    quickStart: [
      "在顶部单行工具栏选择模式：随机密码（默认）、口令短语或 PIN 码。",
      "设置批量数量（1–100，默认 1 条）及输出格式（文本 / JSON / CSV）。",
      "在左侧面板调整长度/词数、字符集、自定义符号、排除字符与安全规则，并查看实时纯本地理论熵值（bits）。",
      "点击「生成」（或按 Ctrl/Cmd + Enter）；投屏或公共场所可开启「防窥掩码」隐藏屏幕明文。",
      "支持单条复制（掩码态同样可准确复制真实密码）、复制全部或导出 .txt / .json / .csv 文件。",
    ],
    features: [
      {
        title: "随机密码、口令短语与 PIN 适用场景",
        description:
          "随机密码（推荐 16 位以上并启用 4 类字符）适合密码管理器与高敏凭证；口令短语（从自托管 512 词本地词表抽取 6 词以上）兼顾高熵值与人工记忆，适合主密码；PIN 码适合纯数字密码锁与设备验证码。",
      },
      {
        title: "Web Crypto CSPRNG、无模偏差拒绝采样与 Fisher-Yates 洗牌",
        description:
          "全部随机数独占浏览器原生 crypto.getRandomValues()，采用 32 位拒绝采样彻底消除取模偏差；开启「每类至少包含 1 个字符」后对全部字符位置执行 CSPRNG 驱动的 Fisher-Yates 洗牌，杜绝固定位置泄露。",
      },
      {
        title: "纯本地理论熵值（bits）参考标准",
        description:
          "按数学公式纯本地估算：允许重复为 L × log₂(|Σ|)，字符不重复为 Σ log₂(|Σ| − i)，口令短语为 W × log₂(|V|) + 附加数字熵。分级参考：极弱 < 40、较弱 40–59、中等 60–79、强 80–119、极强 ≥ 120 bits。",
      },
      {
        title: "防窥掩码与低饱和字符高亮",
        description:
          "开启防窥掩码后界面以圆点遮蔽明文，单行复制与批量导出仍可准确输出真实密码；开启字符高亮后以低饱和语义色区分字母、数字与符号，便于肉眼辨识 0/O/1/l 等字符。",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "立即生成密码（输入法合成期间安全跳过）",
      },
      {
        keys: "方向键 ← / →",
        action: "聚焦模式切换控件时循环切换随机密码 / 口令短语 / PIN 码",
      },
    ],
    tipsOrLimits: [
      "100% 纯浏览器本地内存运行：严禁发起任何外部网络请求（绝不联网核验泄露库）、严禁通过 console.log 打印密码/短语/自定义字符集、严禁写入 localStorage / sessionStorage / IndexedDB（无历史密码持久化）。",
      "A-013 候选安全上限：随机密码长度 4–128（默认 16），口令短语词数 3–12（默认 4），PIN 长度 4–32（默认 6，不重复时上限 10），批量数量 1–100（默认 1），自定义符号与排除字符上限 256 字符。",
      "若运行环境缺失 crypto.getRandomValues()，将立即中止并给出明确错误提示，严禁降级使用 Math.random() 产出伪安全密码。",
      "修改任意生成参数后会立即清除已展示的旧密码，防止界面结果与当前规则不一致。",
    ],
    faq: [
      {
        q: "本工具会联网检查密码是否已泄露吗？",
        a: "不会。密码属于最高敏感度凭证，本工具仅在本地内存中执行纯数学理论熵值估算，全程零外部网络请求。",
      },
      {
        q: "为什么开启「每类至少包含 1 个字符」后必须执行 Fisher-Yates 洗牌？",
        a: "如果只是把必选的 4 类字符顺序拼接在密码开头，攻击者就能推断前几位字符的类别分布。通过 CSPRNG 驱动的 Fisher-Yates 洗牌打乱全部字符位置，可确保所有排列等概率出现。",
      },
    ],
  },
};
