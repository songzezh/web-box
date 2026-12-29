import type { LocalizedToolGuide } from "../types";

export const hashCompareGuide: LocalizedToolGuide = {
  en: {
    toolId: "hash-compare",
    module: "security-random",
    name: "Hash Result Comparison",
    summary:
      "Compare two hash digests or batch checksum manifests (GNU SHA256SUMS / BSD OpenSSL) purely in browser memory using constant-time byte comparison, cross-encoding normalization (Hex, colon fingerprint, Base64, Base64URL, W3C SRI), byte/bit-level mismatch diagnostics with Hamming distance, and JSON/CSV diff export.",
    quickStart: [
      "Choose Pair Compare or Batch Compare in the top compact toolbar, and pick Smart Byte-Equal (default) or Strict Text mode.",
      "In Pair Compare mode, paste Baseline Hash A and Candidate Hash B in any supported format (Hex, OpenSSL colon fingerprint, 0x/sha256: prefix, Base64, Base64URL, SRI, or a single SHA256SUMS/BSD line) or import a local .txt/.sha256 file.",
      "Press Compare (or Ctrl/Cmd + Enter) to verify in constant time; inspect byte/character diffs, Hamming distance, and normalized multi-encoding views.",
      "In Batch Compare mode, paste or drop two GNU SHA256SUMS / BSD manifests (or two line-by-line hash lists), filter by status (Match / Changed / Only A / Only B / Invalid), expand Changed rows for inline byte diffs, and export JSON or RFC 4180 CSV.",
    ],
    features: [
      {
        title: "Constant-Time Byte Comparison (timingSafeEqualBytes)",
        description:
          "All digest equality checks aggregate length XOR and byte-by-byte XOR across the full length without short-circuiting. Truncated prefixes (e.g., an 8-char or 16-char prefix of a SHA-256 digest) are strictly rejected as Mismatch and flagged only as a diagnostic hint.",
      },
      {
        title: "Smart Cross-Encoding Normalization & 64-Char Disambiguation",
        description:
          "Automatically normalizes lowercase/uppercase Hex, colon/hyphen/space fingerprints, 0x/algorithm prefixes, Base64, Base64URL, W3C SRI, and single-line GNU/BSD checksums. Enforces strict prefix-vs-byte-length matching and lets you override encoding per side to resolve 64-char SHA-256 Hex vs. SHA-384 Base64 ambiguity.",
      },
      {
        title: "Byte/Char Diff & Hamming Distance Diagnostics",
        description:
          "On mismatch, aligns both digests to highlight the exact first differing position, diff byte/character counts, and bit-level Hamming distance—distinguishing 1–2 byte copy/paste typos from ~50% cryptographic avalanche flips.",
      },
      {
        title: "Batch Manifest & Line-by-Line Reconciliation",
        description:
          "Reuses the GNU Coreutils / BSD OpenSSL manifest parser with UTF-8 BOM and CRLF/LF/CR handling, duplicate filename/hash alerts, 5-state filtering, expandable inline byte diffs, and pure-memory LF-only JSON / RFC 4180 CSV exports.",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "Run comparison (safely ignored during IME composition)",
      },
    ],
    tipsOrLimits: [
      "Zero-upload privacy redline: 100% pure local in-memory execution. Digests and manifests are NEVER uploaded, NEVER queried against online rainbow tables or VirusTotal, NEVER printed via console.log, and NEVER written to localStorage / sessionStorage / IndexedDB.",
      "Candidate A-013 limits: 4,096 characters per single hash input, 2 MiB combined batch size, and up to 5,000 lines per batch list.",
      "64-character ambiguity tip: 32-byte SHA-256 Hex and 48-byte SHA-384 Base64 are both 64 characters. If a 64-char string uses only [0-9a-fA-F], Auto mode prefers Hex and flags the ambiguity so you can override it to Base64 with one click.",
      "Relation to sibling tools: T-07 computes hashes from text/files, T-39 computes keyed HMAC signatures, T-40 streams local files against checksums, and T-43 focuses on comparing existing digests and batch checksum manifests.",
    ],
    faq: [
      {
        q: "Why does a truncated prefix of a SHA-256 hash fail comparison?",
        a: "Shortening a digest drastically lowers collision resistance. T-43 always marks prefix truncations as Mismatch and shows a lightweight diagnostic hint noting how many leading characters matched.",
      },
      {
        q: "Can I compare a Hex digest directly with a Base64 or W3C SRI digest?",
        a: "Yes. In Smart Byte-Equal mode (default), both sides are decoded into raw bytes and compared with constant-time byte equality. Matching bytes with different encodings are reported as Equivalent Match.",
      },
    ],
  },
  "zh-CN": {
    toolId: "hash-compare",
    module: "security-random",
    name: "哈希结果比较",
    summary:
      "纯浏览器本地内存执行双哈希摘要恒定时间比对与批量校验清单（GNU SHA256SUMS / BSD OpenSSL）差异对比，支持 Hex / OpenSSL 冒号指纹 / Base64 / Base64URL / W3C SRI 跨编码自动归一化等价识别、字节/比特级差异定位与汉明距离诊断、多格式等值转换及 JSON/CSV 导出。",
    quickStart: [
      "在顶部单行紧凑工具栏选择「双哈希比对」或「批量比对」，并按需切换「智能字节等价」（默认）或「严格原文」口径。",
      "双哈希模式下分别粘贴基准值 A 与待比对值 B（支持裸 Hex、冒号指纹、0x/sha256: 前缀、Base64、Base64URL、SRI 或单行 GNU/BSD 校验行），也可点击「导入」读取本地 .txt/.sha256 文件。",
      "点击「开始比对」（或按 Ctrl/Cmd + Enter）执行恒定时间比对，查看一致结论、字节/字符级差异高亮、汉明距离判读与多编码规范化对照。",
      "批量模式下粘贴或拖入两份 SHA256SUMS / BSD 清单（或逐行哈希列表），按五态徽章（一致 / 变更 / 仅左侧 / 仅右侧 / 异常）筛选，展开变更行查看单行字节 Diff，并一键导出 JSON 或 RFC 4180 CSV 报告。",
    ],
    features: [
      {
        title: "恒定时间字节比对（timingSafeEqualBytes）与防截断误判",
        description:
          "底层对长度异或与逐字节异或全量聚合、不提前短路。短前缀（如 8 位或 16 位截断前缀）严格判定为「不匹配」，仅在诊断区附带前缀截断提示，杜绝弱校验放行。",
      },
      {
        title: "跨编码自动归一化与 64 字符歧义化解",
        description:
          "自动识别大小写 Hex、冒号/短横线/空格指纹、0x 与算法前缀、Base64、Base64URL、SRI 及单行 GNU/BSD 清单；严格校验显式算法前缀与真实位宽一致性，并支持单侧手动指定编码以精准区分 64 位 SHA-256 Hex 与 SHA-384 Base64。",
      },
      {
        title: "字节/比特级差异定位与汉明距离诊断",
        description:
          "不匹配时逐位对齐高亮首个差异位置与差异字节数，并基于查表 popcount 计算精确汉明距离（bits 与占比），智能区分「1–2 字节误录/复制偏差」与「约 50% 密码学雪崩效应」。",
      },
      {
        title: "GNU / BSD 清单五态批量比对与无 BOM 导出",
        description:
          "复用 T-40 清单解析器，兼容 UTF-8 BOM 与 CRLF/LF/CR 换行，自动告警重复文件名与重复摘要，支持变更行原地展开 Diff 及纯内存导出 LF 换行、无 BOM 的 JSON 与 RFC 4180 CSV 报告。",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "执行哈希比对（输入法合成期间安全跳过）",
      },
    ],
    tipsOrLimits: [
      "隐私与安全红线：100% 纯浏览器本地内存计算，绝不上传摘要或清单、绝不调用在线彩虹表/VirusTotal 等第三方接口、绝不通过 console.log 打印输入或差异详情、绝不写入 localStorage / sessionStorage / IndexedDB，且报错信息绝不回显完整敏感原文。",
      "A-013 候选安全上限：单条摘要上限 4,096 字符，批量比对总大小上限 2 MiB、单侧最多 5,000 行。",
      "64 字符歧义说明：32 字节 SHA-256 的 Hex 与 48 字节 SHA-384 的 Base64 恰好均为 64 字符。若仅含 [0-9a-fA-F]，自动模式优先按 Hex 解析并给出提示，可在对应面板一键切换为 Base64。",
      "与同类工具的分工：T-07 负责从文本/文件生成哈希，T-39 负责带密钥 HMAC 签名计算，T-40 负责本地大文件流式校验，T-43 专注已有哈希摘要之间的高精度比对、差异诊断与清单 Diff。",
    ],
    faq: [
      {
        q: "为什么只输入完整 SHA-256 的前 8 位或 16 位会被判定为不匹配？",
        a: "前缀截断会大幅降低抗碰撞安全性。T-43 严格要求完整字节一致，截断场景一律返回「不匹配」，仅在诊断区提示前 N 位一致。",
      },
      {
        q: "可以把 Hex 格式和 Base64 或 SRI 格式的哈希直接比对吗？",
        a: "可以。在默认的「智能字节等价」模式下，两侧会先解码为原始字节再执行恒定时间比对；底层字节完全一致时会标记为「哈希等价一致」并展示所有标准编码形式。",
      },
    ],
  },
};
