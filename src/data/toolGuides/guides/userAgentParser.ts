import type { LocalizedToolGuide } from "../types";

export const userAgentParserGuide: LocalizedToolGuide = {
  en: {
    toolId: "user-agent-parser",
    module: "dev-test",
    name: "User-Agent Parser",
    summary:
      "Parse HTTP User-Agent strings purely in browser memory using a self-hosted versioned rule engine to infer browser, rendering engine, OS, device, CPU architecture, bot/CLI signatures, and Chromium UA-Reduction caveats, with RFC 9110 token anatomy and batch log export.",
    quickStart: [
      "Paste any User-Agent header string into the input box, click 'My Browser UA' to inspect your current browser locally, or choose a representative preset.",
      "Review the 6 structured anatomy cards (Browser, Rendering Engine, OS, Device, CPU & Hints, Bot/Automation) along with confidence score and rulesVersion.",
      "Switch between 'Token Anatomy' (RFC 9110 product/version/comment breakdown) and 'Structured JSON' in the lower inspector.",
      "Switch to 'Batch Log' mode to parse up to 500 User-Agent lines at once and export CSV or JSON reports.",
      "Use Copy Summary, Copy JSON, or Export JSON/CSV to take the results offline.",
    ],
    features: [
      {
        title: "Self-Hosted Versioned Rule Engine",
        description:
          "Identifies desktop/mobile browsers, Chinese & global in-app WebViews (WeChat, Alipay, DingTalk, Douyin, LINE, Instagram), rendering engines (Blink, WebKit, Gecko, Trident), OS versions, device vendors/models, CPU architectures, search/AI crawlers, and CLI/HTTP libraries with transparent rulesVersion disclosure.",
      },
      {
        title: "UA-Reduction & Ambiguity Caveat Detection",
        description:
          "Explicitly flags Chromium Reduced/Frozen UA patterns (such as .0.0.0 minor versions or 'Android 10; K'), Windows 10/11 shared NT 10.0 ambiguity, frozen macOS 10_15_7 versions, and iPadOS desktop-mode Macintosh masking.",
      },
      {
        title: "RFC 9110 Token Anatomy & Structured JSON",
        description:
          "Breaks down raw User-Agent headers into ordered Product/Version (Comment) tokens and provides clean structured JSON output ready for debugging or documentation.",
      },
      {
        title: "Batch Log Analysis & CSV/JSON Export",
        description:
          "Paste up to 500 User-Agent lines (512 KiB) for instant local KPI aggregation (total, parsed, bots/CLI, reduced UAs), per-line inspection, and RFC 4180 CSV or JSON export.",
      },
    ],
    shortcuts: [
      {
        keys: "ArrowLeft / ArrowRight",
        action: "Cycle mode (Single UA / Batch Log) or inspector tabs when focused",
      },
    ],
    tipsOrLimits: [
      "100% pure local in-memory execution with self-hosted rules: zero network requests, zero console logging, and zero browser storage writes.",
      "User-Agent strings can be freely spoofed or reduced by browsers; all results are heuristic inferences, never verified device facts. Unrecognized fields are explicitly marked 'unknown'.",
      "A-013 candidate safety limits: single UA up to 16 KiB UTF-8, batch mode up to 500 non-empty lines / 512 KiB UTF-8, and strict rejection of unpaired UTF-16 surrogates.",
    ],
    faq: [
      {
        q: "Why does Windows 11 show as 'Windows 10 / 11'?",
        a: "Modern browsers intentionally freeze the OS token to 'Windows NT 10.0' for both Windows 10 and Windows 11. Distinguishing Windows 11 requires server-requested Sec-CH-UA-Platform-Version Client Hints, which are not present in a raw User-Agent string.",
      },
      {
        q: "What happens if I submit an empty or unrecognized User-Agent?",
        a: "Empty input never fabricates a browser version. Unrecognized non-empty strings mark unmatched dimensions as 'unknown' with low/none confidence and an explicit warning.",
      },
    ],
  },
  "zh-CN": {
    toolId: "user-agent-parser",
    module: "dev-test",
    name: "User-Agent 解析",
    summary:
      "基于浏览器本地自托管版本化规则引擎，纯内存解析 HTTP User-Agent 字符串中的浏览器、渲染内核、操作系统、设备、CPU 架构、爬虫/CLI 特征及 Chromium UA 降熵提示，支持 RFC 9110 词元解剖与批量日志 CSV/JSON 导出。",
    quickStart: [
      "粘贴任意 User-Agent 请求头，点击「填入本机 UA」本地读取当前浏览器 UA，或从下拉框选择代表性示例。",
      "在 6 张结构化解剖卡中查看浏览器、渲染内核、操作系统、设备、CPU/降熵状态与爬虫识别结果，以及置信度与规则版本号。",
      "在下方检视区切换「词元解剖」（RFC 9110 Product/Version 与注释段拆解）或「结构化 JSON」。",
      "切换至「批量日志」模式可一次纯本地解析最多 500 条 User-Agent，并支持单条钻取与 CSV/JSON 报告导出。",
      "点击「复制摘要」「复制 JSON」或「导出 JSON/CSV」即可离线使用解析结果。",
    ],
    features: [
      {
        title: "100% 自托管版本化规则引擎",
        description:
          "覆盖主流桌面/移动浏览器、微信/支付宝/钉钉/抖音/LINE 等应用内 WebView、Blink/WebKit/Gecko 渲染内核、桌面与移动操作系统、常见设备品牌型号、CPU 架构、搜索引擎/AI 爬虫与 curl/Postman 等客户端，并显式披露规则版本号。",
      },
      {
        title: "UA 降熵与歧义特征智能提示",
        description:
          "自动识别 Chromium UA Reduction 降熵特征（如 .0.0.0 次版本冻结与 Android 10; K）、Windows 10/11 共用 NT 10.0 歧义、macOS 10_15_7 冻结版本以及 iPadOS 桌面伪装。",
      },
      {
        title: "RFC 9110 词元解剖与结构化 JSON",
        description:
          "将原始 User-Agent 按顺序拆解为 Product/Version（Comment）词元卡片，并同步生成结构化 JSON 供调试或日志核对。",
      },
      {
        title: "批量日志解析与 CSV/JSON 导出",
        description:
          "支持单次粘贴最多 500 行（512 KiB）User-Agent 日志，实时汇总总数、爬虫/CLI 数量与降熵占比，支持点击任意行切回单条详情及导出标准 RFC 4180 CSV / JSON。",
      },
    ],
    shortcuts: [
      {
        keys: "方向键 ← / →",
        action: "聚焦解析模式或下方检视区标签时循环切换选项",
      },
    ],
    tipsOrLimits: [
      "100% 纯浏览器本地内存运行与自托管规则集：零外发请求、零 console 日志输出、零 localStorage / sessionStorage / IndexedDB 持久化。",
      "User-Agent 字符串可被随意伪造或由浏览器降熵冻结，所有解析结果均为启发式推断而非设备真实事实；未命中字段显式标记为 unknown。",
      "A-013 候选安全上限：单条 UA 上限 16 KiB UTF-8，批量日志上限 500 条非空行 / 512 KiB UTF-8，严格拦截未配对 UTF-16 代理项。",
    ],
    faq: [
      {
        q: "为什么 Windows 11 解析结果显示为「Windows 10 / 11」？",
        a: "出于隐私与兼容考虑，现代浏览器在 Windows 10 与 Windows 11 上均固定发送 Windows NT 10.0，仅凭原始 User-Agent 无法区分，需结合服务端协商的 Sec-CH-UA-Platform-Version（Client Hints）。",
      },
      {
        q: "输入为空或无法识别的自定义字符串时会怎样？",
        a: "空输入绝不会伪造浏览器版本；无法识别的非空字符串会将未匹配维度显式标记为 unknown，并给出无匹配/低置信度与提示，不产生伪成功结果。",
      },
    ],
  },
};
