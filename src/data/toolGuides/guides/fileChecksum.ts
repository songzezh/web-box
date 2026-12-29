import type { LocalizedToolGuide } from "../types";

export const fileChecksumGuide: LocalizedToolGuide = {
  en: {
    toolId: "file-checksum",
    module: "security-random",
    name: "File Checksum Verification",
    summary:
      "Compute streaming multi-algorithm checksums (SHA-256/384/512, SHA-1, MD5, CRC32) for single or multiple local files in browser memory via Web Worker, compare expected digests or two local files in constant time, and batch-verify GNU SHA256SUMS / BSD / SFV manifests.",
    quickStart: [
      "Choose Single File or Batch Manifest mode in the top compact toolbar and select one or more algorithms (SHA-256 is enabled by default).",
      "In Single File mode, drop a local installer, ISO, or archive (including 0-byte empty files) and optionally paste an expected checksum (Hex, 0x, sha256:, Base64, SRI, or a GNU/BSD checksum line) or enable Compare 2nd File.",
      "Click Compute (or press Ctrl/Cmd + Enter) to hash locally via Web Worker streaming; press Escape or click Cancel anytime to abort large-file hashing.",
      "In Batch Manifest mode, drop multiple local files, paste or import a SHA256SUMS / MD5SUMS / BSD / SFV manifest, and review the 5-state verification matrix (PASS / FAIL / MISSING / UNLISTED / ERROR).",
      "Copy individual or all digests, or export standard GNU CHECKSUMS (.sha256 / SHA256SUMS.txt) and JSON / CSV verification reports.",
    ],
    features: [
      {
        title: "True O(2 MiB) Chunked Streaming via Web Worker",
        description:
          "Large files are sliced in 2 MiB chunks inside a same-origin Web Worker and fed simultaneously into all selected incremental pure-TypeScript hashers in a single disk pass—preventing browser OOM crashes and keeping UI scrolling and cancellation responsive even on non-HTTPS origins.",
      },
      {
        title: "Smart Expected Checksum & Constant-Time Comparison",
        description:
          "Automatically normalizes lowercase/uppercase Hex, 0x prefixes, sha256:/md5= prefixes, single-line GNU/BSD checksums, Base64, and W3C Subresource Integrity (sha256-<base64>). Infers the candidate algorithm from digest length and verifies using constant-time comparison (timingSafeEqual).",
      },
      {
        title: "GNU Coreutils, BSD / OpenSSL & SFV Batch Manifest Verification",
        description:
          "Parses standard SHA256SUMS / MD5SUMS (text & binary '*' mode, './' path normalization, UTF-8 BOM & CRLF handling), BSD/OpenSSL tags (SHA256 (file) = hex), and SFV (CRC32) manifests with 1-based line error diagnostics and 5-state reconciliation.",
      },
      {
        title: "Security Tiering & Algorithm Guidance",
        description:
          "Clearly separates cryptographically secure algorithms (SHA-256, SHA-384, SHA-512) from legacy/non-cryptographic checksums (SHA-1, MD5, CRC32), explicitly marking weak algorithms for compatibility or accidental corruption checks only.",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "Start checksum computation / re-verification (IME-safe)",
      },
      {
        keys: "Escape",
        action: "Cancel an in-flight large-file or batch computation",
      },
    ],
    tipsOrLimits: [
      "Zero-upload privacy redline: 100% pure local in-memory execution. Files, filenames, digests, and manifests are NEVER uploaded, NEVER queried against third-party services (e.g. VirusTotal), NEVER printed via console.log, and NEVER saved to localStorage / sessionStorage / IndexedDB.",
      "Candidate A-013 safety caps: 2 GiB per single file (streamed in 2 MiB chunks), up to 100 files / 4 GiB total per batch, and 2 MiB for checksum manifests. 0-byte empty files are valid and produce exact standard empty-input digests.",
      "Security warning: Use SHA-256, SHA-384, or SHA-512 to verify official software releases and prevent tampering. SHA-1, MD5, and CRC32 are vulnerable to collisions and should only be used for legacy compatibility or accidental download corruption checks.",
      "Relation to T-07 Hash Calculator: Use T-07 for quick UTF-8/Hex text hashing, and T-40 File Checksum Verification for large local files, dual-file identity checks, and batch SHA256SUMS/BSD manifest verification.",
    ],
    faq: [
      {
        q: "How do I verify an official Linux ISO or software installer?",
        a: "Download both the installer and its official SHA256SUMS (or .sha256) file. Drop the installer into Single File mode and paste the official hash line into Expected Checksum, or use Batch Manifest mode to drop multiple installers alongside the full SHA256SUMS file.",
      },
      {
        q: "Will hashing a 1 GB file freeze or crash my browser?",
        a: "No. Files larger than the fast-path threshold (or when MD5/CRC32 is selected) are read incrementally in 2 MiB slices inside a background Web Worker, keeping memory usage constant at O(2 MiB) while allowing instant cancellation via Escape or Cancel.",
      },
    ],
  },
  "zh-CN": {
    toolId: "file-checksum",
    module: "security-random",
    name: "文件校验和验证",
    summary:
      "纯浏览器本地内存通过 Web Worker 分片流式计算单文件与多文件校验和（SHA-256/384/512、SHA-1、MD5、CRC32），支持期望哈希智能归一化与恒定时间比对、双文件一致性对比、GNU SHA256SUMS / BSD / SFV 批量清单核验与标准校验文件导出。",
    quickStart: [
      "在顶部单行工具栏选择「单文件校验」或「批量清单核验」，并勾选所需算法（默认选中 SHA-256）。",
      "单文件模式下拖入本地安装包、ISO 镜像或归档文件（支持 0 字节合法空文件），可选粘贴期望校验和（Hex、0x、sha256:、Base64、SRI 或单行 GNU/BSD 文本），或开启「双文件对比」。",
      "点击「开始计算」（或按 Ctrl/Cmd + Enter）在后台 Web Worker 中分片流式计算；大文件计算中可随时点击「取消计算」或按 Escape 立即中止。",
      "批量清单模式下拖入多个本地文件，粘贴或导入 SHA256SUMS / MD5SUMS / BSD / SFV 清单，查看五态核验矩阵（通过 / 失败 / 缺失 / 清单外 / 异常）。",
      "支持一键复制单条或全部摘要，或纯内存导出标准 GNU 校验文件（.sha256 / SHA256SUMS.txt）与 JSON / CSV 核验报告。",
    ],
    features: [
      {
        title: "Web Worker 真流式 O(2 MiB) 分片计算",
        description:
          "大文件在同源 Web Worker 中以 2 MiB 分片逐块读取，单次磁盘读取同步喂入全部已选纯 TypeScript 增量哈希状态机，内存占用恒定不 OOM，主线程滚动与取消操作全程流畅，非 HTTPS 环境下亦无缝兜底。",
      },
      {
        title: "期望校验和智能识别与恒定时间比对",
        description:
          "支持大小写 Hex、0x 前缀、sha256:/md5= 前缀、单行 GNU/BSD 校验行、Base64 与 W3C SRI（sha256-<base64>）；自动根据长度推断候选算法并支持一键补算，底层采用恒定时间比对（timingSafeEqual）避免短路隐患。",
      },
      {
        title: "GNU Coreutils / BSD / SFV 批量清单核验",
        description:
          "完整解析 GNU SHA256SUMS/MD5SUMS（双空格与二进制 * 标记、./ 路径规范化、UTF-8 BOM 与 CRLF 兼容）、BSD/OpenSSL 标签格式（SHA256 (file) = hex）及 SFV（CRC32）清单，畸形行精确报告 1-based 行号且不泄露敏感原文。",
      },
      {
        title: "密码学安全分级与弱算法显式提示",
        description:
          "明确区分密码学推荐算法（SHA-256、SHA-384、SHA-512）与弱安全/非密码学算法（SHA-1、MD5、CRC32），对弱算法显式标注「仅限兼容性与常规完整性校验，切勿用于防篡改安全签名」。",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "开始计算或重新核验（输入法合成期间安全跳过）",
      },
      {
        keys: "Escape",
        action: "立即中断正在运行的大文件或批量计算任务",
      },
    ],
    tipsOrLimits: [
      "最高文件级隐私红线：100% 纯本地纯内存分片计算，绝不上传文件或文件名、绝不调用第三方在线查哈希/VirusTotal 接口、绝不通过 console.log 打印文件内容/文件名/摘要/清单、绝不写入 localStorage / sessionStorage / IndexedDB。",
      "A-013 候选安全上限：单文件上限 2 GiB（按 2 MiB 分片读取不整块占内存）、单次批量上限 100 个文件且总计不超过 4 GiB、校验清单上限 2 MiB。0 字节合法空文件可正常产出标准空输入摘要。",
      "算法安全提示：验证官方安装包与防篡改场景请务必使用 SHA-256 / SHA-384 / SHA-512；SHA-1、MD5 与 CRC32 仅用于历史兼容或下载损坏排查。",
      "与 T-07 哈希计算的分工：T-07 面向文本 UTF-8/Hex 快速哈希计算，T-40 专注本地大文件流式校验、双文件一致性对比与 SHA256SUMS/BSD 批量清单核验。",
    ],
    faq: [
      {
        q: "如何校验官方下载的 Linux ISO 镜像或安装包？",
        a: "将安装包拖入「单文件校验」，并将官方发布的 SHA-256 值（或整行 SHA256SUMS 文本）粘贴到「期望校验和」框中即可自动识别比对；若同时下载了多个文件与完整 SHA256SUMS 清单，可直接使用「批量清单核验」一键核对。",
      },
      {
        q: "计算几百 MB 甚至 1 GB 以上的大文件会导致浏览器卡死或崩溃吗？",
        a: "不会。大文件会在后台 Web Worker 中以 2 MiB 分片流式读取并增量更新哈希状态，内存中始终只保留当前分片，不会将整文件载入内存，计算期间页面可流畅操作并随时按 Escape 取消。",
      },
    ],
  },
};
