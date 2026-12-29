import type { LocalizedToolGuide } from "../types";

export const passwordStrengthGuide: LocalizedToolGuide = {
  en: {
    toolId: "password-strength",
    module: "security-random",
    name: "Password Strength Evaluator",
    summary:
      "Diagnose real-world password resistance purely in browser memory using pattern-aware optimal DP partitioning (leaked dictionary, L33tspeak, keyboard walks, repeats, sequences, calendar dates, and user context words), dual-metric entropy comparison, 4-scenario crack-time estimates, and NIST SP 800-63B / enterprise compliance checks.",
    quickStart: [
      "Choose a compliance baseline in the top toolbar: NIST Modern (SP 800-63B, length-first) or Enterprise Rules (traditional 4-class complexity).",
      "Type or paste a candidate password into the masked input field (Privacy Mask is ON by default so neither the input nor the pattern breakdown exposes plaintext in the DOM).",
      "Optionally enter personal or site-specific context exclusion words (username, email prefix, company/service name) in memory to penalize context-linked passwords.",
      "Inspect the dual-metric entropy comparison (Effective Guessing Entropy vs. Theoretical Pool Entropy), 4-scenario crack-time estimates, optimal DP pattern breakdown, and actionable recommendations.",
      "Click Load Sample to test harmless pedagogical examples, or click Clear to immediately scrub all password and diagnosis state from memory.",
    ],
    features: [
      {
        title: "Why 'P@ssw0rd2026!' Is Still Weak Despite Mixing 4 Character Classes",
        description:
          "Naive character-pool formulas assume every character was sampled independently at random, giving 'P@ssw0rd2026!' a misleading ~85 bits. Modern cracking tools test dictionary words, predictable L33tspeak substitutions (@→a, 0→o), and trailing years/symbols in milliseconds. This evaluator uses optimal DP partitioning to expose true Effective Guessing Entropy alongside Theoretical Pool Entropy.",
      },
      {
        title: "NIST SP 800-63B Modern Baseline vs. Traditional Complexity Rules",
        description:
          "NIST SP 800-63B emphasizes password length (≥ 8 minimum, ≥ 12 recommended), allows spaces and full Unicode, and rejects predictable patterns rather than forcing rigid character-class quotas. Switch to Enterprise Rules when you need to check compatibility with legacy 4-class form validators.",
      },
      {
        title: "4-Scenario Offline & Online Crack-Time Modeling",
        description:
          "Projects average search time (G / 2) across Online Throttled Login (100/hr), Online Weak Rate Limit (10/s), Offline Slow Hash (10⁴/s for Argon2id/scrypt/bcrypt), and Offline Fast GPU Cluster (10¹⁰/s for leaked unsalted/weak MD5/SHA-1/SHA-256). All figures are purely local mathematical estimates and do not query online breach databases.",
      },
      {
        title: "Unicode Code Points, UTF-8 Bytes & bcrypt 72-Byte Advisory",
        description:
          "Counts real Unicode code points (so Emoji and CJK characters are never miscounted as two UTF-16 surrogates) alongside exact UTF-8 byte length. Emits a non-blocking engineering advisory if UTF-8 length exceeds 72 bytes, as some legacy bcrypt implementations silently truncate passwords at 72 bytes.",
      },
    ],
    shortcuts: [
      {
        keys: "ArrowLeft / ArrowRight",
        action: "Switch between NIST Modern and Enterprise Rules when the policy control is focused",
      },
      {
        keys: "Escape",
        action: "Close the Load Sample dropdown menu",
      },
    ],
    tipsOrLimits: [
      "Highest-sensitivity privacy boundary: 100% pure local, pure in-memory execution. Never calls Have I Been Pwned or any external breach API, never writes to localStorage / sessionStorage / IndexedDB, never places passwords in URLs, and never logs passwords or fragments to console.",
      "Privacy Mask defaults ON and redacts plaintext both in the input field and across every pattern breakdown item, title, and aria-label in the DOM.",
      "Self-hosted weak-password dictionary is bundled locally and lazy-loaded on demand via dynamic import(), keeping the initial app bundle lean.",
      "A-013 candidate limits: password ≤ 256 Unicode code points, context words ≤ 10 items (≤ 64 code points each, ≤ 1,024 UTF-8 bytes total). Unpaired UTF-16 surrogates are rejected without fake scores.",
    ],
    faq: [
      {
        q: "Does this tool check if my password appeared in a real data breach?",
        a: "No. By strict privacy design, this tool never sends passwords, hashes, or k-anonymity prefixes over the network. It evaluates local pattern resistance against a bundled, self-hosted weak-pattern dictionary.",
      },
      {
        q: "How does T-42 relate to T-09 Password Generator and T-41 Passphrase Generator?",
        a: "T-09 and T-41 generate fresh high-entropy credentials using Web Crypto CSPRNG; T-42 audits arbitrary user-chosen passwords for human weak patterns. Links to T-09 and T-41 never carry any user input.",
      },
    ],
  },
  "zh-CN": {
    toolId: "password-strength",
    module: "security-random",
    name: "密码强度评估",
    summary:
      "纯浏览器本地内存运行的模式感知密码强度深度体检工具：通过自托管按需懒加载弱口令词典与动态规划最优拆解，识别词典/L33tspeak/键盘路径/重复/序列/日期与关联词，输出有效猜测熵与理论池熵双口径对比、4 档破解耗时推演与 NIST SP 800-63B 合规核查。",
    quickStart: [
      "在顶部单行工具栏选择评估基准：默认「NIST 现代标准」（SP 800-63B，长度优先、反教条），或切换「传统合规规则」（大小写+数字+符号）。",
      "在左侧密码框输入或粘贴拟设密码（默认开启「防窥掩码」，输入框与右侧弱模式拆解 DOM 均彻底隐藏明文）。",
      "可按需填写「关联排除词」（如用户名、邮箱前缀、站点或公司名，仅驻留内存），检测密码是否包含个人上下文信息。",
      "在右侧查看有效猜测熵 vs 理论字符池熵双口径对比、4 档攻击场景破解耗时、弱模式拆解条与可执行改进建议。",
      "点击「加载示例」可体验 4 组无害教学样本；点击「清空」或离开页面时立即清除内存中全部密码与诊断状态。",
    ],
    features: [
      {
        title: "为何包含 4 类字符的 P@ssw0rd2026! 依然不安全",
        description:
          "朴素字符池公式假设每位字符完全独立真随机，会给 P@ssw0rd2026! 算出虚高的理论池熵；但现代规则破解器会在毫秒级命中词典词、常见 L33tspeak 替换（@→a、0→o）与末尾年份。本工具通过动态规划求解最小猜测路径，将「有效猜测熵」与「理论字符池熵」并列对照，戳破表面复杂度幻觉。",
      },
      {
        title: "NIST SP 800-63B 现代密码准则 vs 传统企业规则",
        description:
          "NIST SP 800-63B 强调长度优先（最低 ≥ 8、推荐 ≥ 12）、允许空格与全 Unicode、反对强制凑齐 4 类字符的教条规则，重点拦截弱口令与可预测模式。若需对照传统企业表单策略，可一键切换至「传统合规规则」。",
      },
      {
        title: "4 档在线/离线破解耗时推演与哈希速率含义",
        description:
          "基于平均搜索量 G / 2 同步推演：在线限速登录（100 次/小时）、在线弱限流暴力破解（10 次/秒）、离线慢哈希（10⁴ 次/秒，对应 Argon2id / scrypt / bcrypt）及离线快哈希 GPU 集群（10¹⁰ 次/秒，对应泄露后的弱盐 MD5 / SHA-1 / SHA-256）。全部为纯本地数学推演，不代表联网泄露库核验。",
      },
      {
        title: "Unicode 码点、UTF-8 字节与 bcrypt 72 字节截断提醒",
        description:
          "按真实 Unicode 码点统计长度（Emoji 与中文不会被误算为 2 个 UTF-16 单元），同时精确计算 UTF-8 字节数；当 UTF-8 超过 72 字节时给出非阻塞工程提示，提醒部分旧版 bcrypt 实现会在 72 字节处静默截断密码。",
      },
    ],
    shortcuts: [
      {
        keys: "方向键 ← / →",
        action: "聚焦基准切换控件时在 NIST 现代标准与传统合规规则之间循环切换",
      },
      {
        keys: "Esc",
        action: "关闭「加载示例」下拉菜单",
      },
    ],
    tipsOrLimits: [
      "全站最高敏隐私红线：100% 纯本地、纯内存、零外发、零持久化、零日志。绝不联网调用 Have I Been Pwned 或发送 k-anonymity 哈希前缀，绝不写入 localStorage / sessionStorage / IndexedDB，绝不通过 console.log 打印密码或命中片段。",
      "防窥掩码默认开启：开启状态下不仅输入框隐藏明文，右侧弱模式拆解条、明细列表及 title/aria-label 属性中也彻底脱敏为 •••• 与位置区间，DOM 零明文泄露。",
      "自托管弱口令词典通过同源动态 import() 按需懒加载，不拖慢应用首屏主包体积。",
      "A-013 候选安全上限：密码 ≤ 256 个 Unicode 字符，关联排除词 ≤ 10 个（单词 ≤ 64 字符、总计 ≤ 1,024 字节 UTF-8）；未配对 UTF-16 代理项与超限输入均直接拦截且不产出伪评分。",
    ],
    faq: [
      {
        q: "本工具会联网检查我的密码是否出现在外部泄露库中吗？",
        a: "绝不会。出于最高级凭证安全红线，本工具严禁发起任何外部网络请求（包括 k-anonymity 前缀查询），所有词典与弱模式规则均静态自托管并在本地浏览器内存中完成评估。",
      },
      {
        q: "T-42 与 T-09 密码生成器、T-41 密码短语生成有何分工？",
        a: "T-09 与 T-41 侧重使用 Web Crypto CSPRNG 生成全新的高熵密码或 Diceware 密码短语；T-42 聚焦对已有或拟设密码进行抗攻击能力深度体检。页面内指向 T-09 / T-41 的快捷链接为纯路由跳转，绝不携带任何用户输入。",
      },
    ],
  },
};
