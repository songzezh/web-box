import type { LocalizedToolGuide } from "../types";

export const qrCodeGuide: LocalizedToolGuide = {
  en: {
    toolId: "qr-code",
    module: "design",
    name: "QR Code Generator (Local)",
    summary:
      "Generate ISO/IEC 18004 QR codes for plain text, URLs, and Wi-Fi credentials purely in browser memory with configurable error correction, scanability checks, and local PNG/SVG export.",
    quickStart: [
      "Choose Text / URL or Wi-Fi mode in the top compact toolbar.",
      "Enter your text/URL or Wi-Fi SSID, security type, and password (or click Load Example to test).",
      "Select an error correction level (L/M/Q/H), export size (128–2048 px), foreground/background colors, and quiet zone margin.",
      "Review any live scanability warnings (contrast ratio, inverted colors, quiet zone, or PNG pixel density) in the preview pane.",
      "Download as qrcode.png or qrcode.svg, or copy the PNG image / SVG markup directly to your clipboard.",
    ],
    features: [
      {
        title: "Error Correction Levels (L / M / Q / H)",
        description:
          "L (~7%, up to 2953 bytes) maximizes data density; M (~15%, default, up to 2331 bytes) balances size and resilience; Q (~25%, up to 1663 bytes) and H (~30%, up to 1273 bytes) tolerate heavier damage or printing wear.",
      },
      {
        title: "UTF-8 & Verbatim Whitespace Encoding",
        description:
          "Encodes raw UTF-8 without BOM or Unicode normalization, preserves leading/trailing whitespace verbatim, automatically emits the UTF-8 ECI (26) header for Chinese/Emoji/non-ASCII content, and rejects unpaired UTF-16 surrogates.",
      },
      {
        title: "Structured Wi-Fi QR Builder",
        description:
          'Formats standard WIFI:T:<WPA|WEP|nopass>;S:<SSID>;P:<PASSWORD>;H:<true|false>;; payloads with automatic backslash escaping for \\, ;, ,, :, and ". Password inputs are masked (autoComplete off) and omitted for open networks.',
      },
      {
        title: "Scanability Checks & Crisp Local Exports",
        description:
          "Computes WCAG relative luminance contrast, warns on low contrast (< 4.5:1), inverted colors, or quiet zones < 2 modules, enforces integer module alignment (>= 2 px/module) for crisp PNG exports, and emits clean script-free SVG vectors.",
      },
    ],
    tipsOrLimits: [
      "100% pure local in-memory execution: zero third-party QR APIs, zero uploads, zero console logging of inputs or Wi-Fi passwords, and zero browser persistence (no localStorage, sessionStorage, or IndexedDB writes).",
      "Capacity & A-013 bounds: enforces both the 5 MiB text upper limit and ISO/IEC 18004 Version 40 Byte capacities per ECC level (L: 2953, M: 2331, Q: 1663, H: 1273 bytes; 1 byte less when UTF-8 ECI header is included).",
      "Quiet Zone & Contrast: ISO/IEC 18004 recommends a 4-module quiet zone and dark foreground on light background (>= 4.5:1 contrast) for reliable camera scanning.",
      "PNG minimum module rule: if the selected pixel size yields fewer than 2×2 px per module (including quiet zone), PNG export is disabled with a warning while vector SVG remains available.",
    ],
    faq: [
      {
        q: "Why does the tool warn when foreground is lighter than background?",
        a: "Many mobile camera apps and older barcode scanners expect dark modules on a light background. Inverted QR codes may fail to scan reliably even if the contrast ratio is high.",
      },
      {
        q: "Are my Wi-Fi passwords or text inputs saved anywhere?",
        a: "No. Everything stays strictly in current page memory and is cleared on refresh or navigation. Nothing is sent over the network, logged to the console, or written to browser storage.",
      },
    ],
  },
  "zh-CN": {
    toolId: "qr-code",
    module: "design",
    name: "二维码生成（本地）",
    summary:
      "纯浏览器本地内存生成符合 ISO/IEC 18004 标准的文本、URL 与 Wi-Fi 二维码，支持 L/M/Q/H 容错配置、对比度与静区可扫性检测及 PNG / SVG 本地导出。",
    quickStart: [
      "在顶部单行工具栏切换「文本 / URL」或「Wi-Fi」模式。",
      "输入文本/URL，或在 Wi-Fi 模式下填写 SSID、加密方式与密码（也可点击「加载示例」快速体验）。",
      "按需调整容错等级（L/M/Q/H）、导出尺寸（128–2048 px）、前景/背景配色与静区边距（0–8 模块）。",
      "在右侧固定尺寸预览区查看二维码及实时可扫性提示（对比度、反色、静区边距或 PNG 像素密度）。",
      "点击「下载 PNG」（qrcode.png）、「下载 SVG」（qrcode.svg），或一键「复制图片」/「复制 SVG」。",
    ],
    features: [
      {
        title: "四档容错等级（L / M / Q / H）",
        description:
          "L 级（约 7%，最大 2953 字节）适合较长文本；M 级（约 15%，默认，最大 2331 字节）兼顾容量与容错；Q 级（约 25%，最大 1663 字节）与 H 级（约 30%，最大 1273 字节）适合印刷或易污损场景。",
      },
      {
        title: "无损 UTF-8 与中文/Emoji 编码",
        description:
          "按原文 UTF-8 字节编码（无 BOM、不做 Unicode 规范化），原样保留首尾与内部空白；含中文或 Emoji 等非 ASCII 字符时自动写入 UTF-8 ECI（26）标识，并严格拦截未配对 UTF-16 代理项。",
      },
      {
        title: "Wi-Fi 结构化二维码模板",
        description:
          '按标准 WIFI:T:<WPA|WEP|nopass>;S:<SSID>;P:<PASSWORD>;H:<true|false>;; 格式拼接，自动对 \\、;、,、:、" 进行反斜杠转义；密码默认掩码且关闭自动填充，选择「无密码」时忽略密码字段。',
      },
      {
        title: "可扫性检测与高清本地导出",
        description:
          "内置 WCAG 相对亮度对比度计算，自动对低对比度（< 4.5:1）、反色配色或过小静区（< 2 模块）发出轻量警告；PNG 导出遵循整数模块居中绘制（每模块 ≥ 2×2 px），SVG 输出干净无脚本矢量路径。",
      },
    ],
    tipsOrLimits: [
      "100% 纯本地纯内存零持久化：绝不调用任何第三方在线二维码 API、绝不上传输入、绝不通过 console.log 打印内容或 Wi-Fi 密码，绝不写入 localStorage / sessionStorage / IndexedDB。",
      "容量与 A-013 上限：同时执行 5 MiB 文本上限与 QR Version 40 各容错等级字节上限（L: 2953、M: 2331、Q: 1663、H: 1273 字节；含非 ASCII 写入 UTF-8 ECI 时上限减 1 字节），超限立即拦截不产生伪结果。",
      "扫码建议：ISO/IEC 18004 建议保留 4 模块静区，并使用深色前景配浅色背景（对比度 ≥ 4.5:1），暗黑模式下预览舞台亦提供浅色底板以防吞没边缘。",
      "PNG 模块像素规则：当导出尺寸不足以保证每模块至少 2×2 像素（含静区）时，PNG 导出将自动禁用并提示所需最小尺寸，矢量 SVG 仍可正常预览与下载。",
    ],
    faq: [
      {
        q: "为什么浅色前景配深色背景（反色）会收到警告？",
        a: "部分手机相机与传统扫码枪默认按「深色模块 + 浅色背景」定位寻像图形，反色二维码即使对比度很高也可能出现识别率下降或无法识别。",
      },
      {
        q: "输入的 Wi-Fi 密码或文本会被保存或上传吗？",
        a: "不会。所有计算与渲染仅在当前浏览器页面内存中完成，刷新或离开页面即清空；除您主动点击复制或下载外不会落盘，也不会产生任何网络请求或控制台日志。",
      },
    ],
  },
};
