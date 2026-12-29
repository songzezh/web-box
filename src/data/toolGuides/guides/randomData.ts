import type { LocalizedToolGuide } from "../types";

export const randomDataGuide: LocalizedToolGuide = {
  en: {
    toolId: "random-data",
    module: "security-random",
    name: "Random Data Generator",
    summary:
      "Generate structured synthetic mock datasets purely in browser memory with 22 field types, Web Crypto CSPRNG or reproducible deterministic Seed PRNG, source/table dual preview, and JSON / JSONL / RFC 4180 CSV / SQL INSERT export.",
    quickStart: [
      "Choose an output format in the top toolbar: JSON (default), JSONL, CSV, or SQL.",
      "Set row count (1–1,000, default 10), data locale (Chinese / English / Mixed), and an optional deterministic Seed.",
      "Build your schema fields on the left—or click Presets to load Users, E-Commerce Orders, or API Access Logs.",
      "Click Generate (or press Ctrl/Cmd + Enter) to produce data in browser memory and inspect it in Source or Table view.",
      "Copy the full output or export directly as .json, .jsonl, .csv, or .sql (LF line endings, no BOM).",
    ],
    features: [
      {
        title: "22 Field Types & Safe Format Templates",
        description:
          "Covers Basic & Structural (sequence, UUID v4, integer, float, boolean, enum, date/datetime, format template, random text), Harmless Synthetic Business (full name, username, email, phone, city, company, job title), and Network/Dev (IPv4, IPv6, MAC, URL, hex color). Format templates expand # (digit 0–9), A (uppercase), a (lowercase), * (alphanumeric), and \\ (escape) using a pure lexical scanner without eval.",
      },
      {
        title: "CSPRNG Default vs. Deterministic Seed Mode",
        description:
          "When Seed is left empty, randomness comes exclusively from browser-native crypto.getRandomValues() with 32-bit rejection sampling (zero modulo bias, zero Math.random() fallback). Entering a Seed switches to a pure TypeScript cyrb128 + sfc32 PRNG so identical Schema + Seed yields byte-for-byte identical output across browsers (explicitly labeled non-cryptographic).",
      },
      {
        title: "Unique Constraint & Null Rate Protection",
        description:
          "Each field supports optional null probability (0%–50%) and a Unique toggle. Discrete value spaces (integers, booleans, enums, dates) are pre-checked before generation, and runtime collision retries are hard-capped at 50 attempts/row to guarantee zero infinite loops.",
      },
      {
        title: "Multi-Format Safe Export (JSON / JSONL / CSV / SQL)",
        description:
          "Switch output formats or formatting options (JSON pretty/compact, CSV header/delimiter, SQL table name/quote style/batch size) without regenerating values. CSV obeys RFC 4180 quoting, and SQL outputs plain-text INSERT statements with strict single-quote escaping—never executed.",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "Generate mock dataset immediately (IME-safe)",
      },
      {
        keys: "ArrowLeft / ArrowRight",
        action: "Cycle output format (JSON / JSONL / CSV / SQL) or preview view (Source / Table) when focused",
      },
    ],
    tipsOrLimits: [
      "Development & testing only: never use generated values as real passwords, tokens, or security keys (use T-08 UUID Generator or T-09 Password Generator for security credentials).",
      "100% pure local in-memory execution with harmless synthetic data: emails/URLs strictly use RFC 2606 reserved domains (example.com / example.org / example.net), IPv4 defaults to RFC 5737 test subnets, zero external API calls, zero console logging, and zero browser storage writes.",
      "A-013 candidate safety limits: 1–1,000 rows (default 10), 1–30 fields, up to 100 enum items, template up to 128 chars, and 50 unique-retry attempts per row. Large outputs (> 200 rows or 256 KiB) truncate on-screen preview while Copy and Export always include 100% of rows.",
    ],
    faq: [
      {
        q: "Why does Seed mode show a non-cryptographic notice?",
        a: "Deterministic PRNGs (cyrb128 + sfc32) are designed so teammates and automated tests can reproduce identical mock fixtures from the same Seed. They are predictable by design and must never be used for security keys or passwords.",
      },
      {
        q: "Does this tool generate real personal information (PII)?",
        a: "No. All built-in wordlists are compact synthetic fixtures, emails and URLs are restricted to RFC 2606 reserved example.* domains, phones use fictional test ranges (199-0000-xxxx / +1-555-01xx), and IPv4 defaults to RFC 5737 documentation/test subnets.",
      },
    ],
  },
  "zh-CN": {
    toolId: "random-data",
    module: "security-random",
    name: "随机数据生成",
    summary:
      "纯浏览器本地内存批量生成结构化无害 Mock 测试数据，内置 22 种字段类型、Web Crypto CSPRNG 真随机与确定性 Seed 可复现模式、源码/表格双视图预览及 JSON / JSONL / CSV / SQL 多格式导出。",
    quickStart: [
      "在顶部单行工具栏选择输出格式：JSON（默认）、JSONL、CSV 或 SQL。",
      "设置生成条数（1–1,000，默认 10）、数据语系（中文 / 英文 / 混合）以及可选的确定性 Seed 种子。",
      "在左侧编排字段与高级参数，或点击「加载模板」一键载入用户表、电商订单或接口日志 Schema。",
      "点击「生成」（或按 Ctrl/Cmd + Enter）在浏览器内存中生成数据，并自由切换「源码视图」与「表格预览」。",
      "点击「复制结果」或「导出文件」保存 .json / .jsonl / .csv / .sql（统一 LF 换行、无 BOM）。",
    ],
    features: [
      {
        title: "22 种字段类型与安全格式模板",
        description:
          "覆盖基础结构（自增序号、UUID v4、随机整数/浮点数、布尔值、枚举、日期/时间、格式模板、随机词句）、无害合成业务（姓名、用户名、邮箱、测试号段电话、虚构城市/公司、职位）与网络开发（IPv4/IPv6/MAC/URL/颜色）。格式模板采用纯词法展开 #（数字）、A（大写字母）、a（小写字母）、*（字母数字）与 \\（转义），绝不使用 eval。",
      },
      {
        title: "CSPRNG 真随机与确定性 Seed 复现",
        description:
          "Seed 留空时独占浏览器原生 crypto.getRandomValues() 配合 32 位拒绝采样（零取模偏差、严禁回退 Math.random()）；填写非空 Seed 后切换为纯 TypeScript 的 cyrb128 + sfc32 确定性 PRNG，保证相同 Schema + 相同 Seed 跨平台 100% 稳定复现（并显式标注非密码学随机）。",
      },
      {
        title: "唯一值防死循环与空值率控制",
        description:
          "每个字段支持配置空值率（0%–50%）与唯一值开关；对离散值域（整数、布尔、枚举、日期）在生成前即完成空间容量校验，运行期单行碰撞重试硬上限 50 次，彻底杜绝死循环卡死页面。",
      },
      {
        title: "JSON / JSONL / RFC 4180 CSV / SQL 安全导出",
        description:
          "切换输出格式或格式化选项（JSON 缩进/压缩、CSV 表头/分隔符、SQL 表名/引号/批量行数）可直接重序列化内存中的同一批数据。CSV 严格遵循 RFC 4180 转义，SQL 仅生成纯文本 INSERT 语句并严格转义单引号与控制换行，绝不执行。",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "立即生成随机数据（输入法合成期间安全跳过）",
      },
      {
        keys: "方向键 ← / →",
        action: "聚焦输出格式或视图切换控件时循环切换选项",
      },
    ],
    tipsOrLimits: [
      "安全边界提示：本工具产物仅用于开发与测试，严禁作为真实密码、令牌或安全密钥使用（密码学凭证请使用 T-08 UUID 生成或 T-09 密码生成器）。",
      "100% 纯浏览器本地内存运行与无害合成数据：邮箱与 URL 强制限定 RFC 2606 保留域名（example.com / example.org / example.net），IPv4 默认使用 RFC 5737 测试网段，零外发请求、零 console.log 输出、零 localStorage / sessionStorage / IndexedDB 持久化。",
      "A-013 候选安全上限：条数 1–1,000（默认 10）、字段数 1–30、枚举最多 100 项、模板最长 128 字符、唯一值单行重试上限 50 次；大批量（> 200 条或 > 256 KiB）时界面自动截断预览防卡顿，复制与导出始终包含全部完整数据。",
    ],
    faq: [
      {
        q: "为什么开启 Seed 种子模式时会提示「非密码学随机」？",
        a: "确定性 PRNG（cyrb128 + sfc32）的设计目标是让团队成员与自动化测试凭相同 Seed 复现完全一致的测试样本，其输出本质上是可预测的，因此绝不能用于密码或安全密钥场景。",
      },
      {
        q: "生成的姓名、邮箱、电话或 IP 会碰撞真实用户隐私吗？",
        a: "不会。内置词库全部为精简虚构合成词表，邮箱与 URL 严格限制在 RFC 2606 保留域名 example.*，电话使用虚拟测试号段（199-0000-xxxx / +1-555-01xx），IPv4 默认采用 RFC 5737 文档/测试网段。",
      },
    ],
  },
};
