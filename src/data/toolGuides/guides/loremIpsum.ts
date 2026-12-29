import type { LocalizedToolGuide } from "../types";

export const loremIpsumGuide: LocalizedToolGuide = {
  en: {
    toolId: "lorem-ipsum",
    module: "dev-test",
    name: "Lorem Ipsum Generator",
    summary:
      "Generate classic Latin, Chinese, or English placeholder text by paragraphs, sentences, or exact word counts purely in browser memory using self-hosted static corpora, with Plain Text, HTML <p>, and Markdown export.",
    quickStart: [
      "Choose a generation unit in the top toolbar: Paragraphs (default), Sentences, or Words.",
      "Enter a positive integer count or click a quick preset chip (e.g., 1, 3, 5, or 10 paragraphs).",
      "Switch placeholder language (Latin / Chinese / English) and output format (Plain / HTML <p> / Markdown).",
      "Toggle 'Start with Lorem ipsum...' or adjust sentence/paragraph length and optional deterministic Seed.",
      "Click Copy or Export to save .txt, .html, or .md (LF line endings, no BOM), or press Ctrl/Cmd + Enter to shuffle.",
    ],
    features: [
      {
        title: "Paragraphs, Sentences, and Exact Word Counts",
        description:
          "Supports three independent units: Paragraphs (1–100), Sentences (1–500), and Words (1–5,000). Word mode outputs exact whitespace-delimited words without trailing punctuation.",
      },
      {
        title: "Self-Hosted Multi-Language Static Corpora",
        description:
          "Includes classic Cicero Latin Lorem Ipsum, neutral Chinese typography placeholder text, and readable English UI copy—all bundled statically with zero external network calls.",
      },
      {
        title: "Plain Text, HTML <p>, and Markdown Output",
        description:
          "Switch seamlessly between Plain Text, escaped HTML <p>...</p> markup (always rendered safely as plain source), and Markdown paragraphs without leaving the page.",
      },
      {
        title: "Deterministic Reproducible Seed & Shuffle",
        description:
          "Powered by a pure TypeScript deterministic PRNG (cyrb128 + sfc32) with zero Math.random() usage. Keep the default classic seed, enter a custom seed to reproduce identical placeholder blocks across sessions, or click Shuffle for a fresh variation.",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "Shuffle and generate a fresh placeholder variation (IME-safe)",
      },
      {
        keys: "ArrowLeft / ArrowRight",
        action: "Cycle unit, language, format, or length radio options when focused",
      },
    ],
    tipsOrLimits: [
      "100% pure local in-memory execution with self-hosted static corpora: zero network requests, zero console logging, and zero browser storage writes.",
      "A-013 candidate safety limits: 1–100 paragraphs (default 3), 1–500 sentences (default 5), 1–5,000 words (default 50), and Seed up to 128 characters.",
      "Placeholder text only: generated output is designed strictly for typography, layout prototyping, and UI testing—not cryptographic randomness.",
    ],
    faq: [
      {
        q: "Does HTML <p> mode execute or inject raw HTML into the page?",
        a: "No. HTML mode escapes special characters and displays <p>...</p> markup strictly as plain text inside a read-only textarea, ready for safe copying or .html export.",
      },
      {
        q: "How do I get identical placeholder text across teammates or snapshots?",
        a: "Keep the default classic seed or type any shared Seed string (such as 'hero-card-v1'). Identical options and Seed always produce byte-for-byte identical output.",
      },
    ],
  },
  "zh-CN": {
    toolId: "lorem-ipsum",
    module: "dev-test",
    name: "Lorem Ipsum 生成",
    summary:
      "基于浏览器本地自托管静态语料，按段落、句子或精确单词数极速生成经典拉丁文、中文或英文排版占位文本，支持纯文本、HTML <p> 与 Markdown 格式一键复制与导出。",
    quickStart: [
      "在顶部单行工具栏选择生成单位：段落（默认）、句子或单词。",
      "输入正整数数量，或直接点击快捷数量胶囊（如 1 / 3 / 5 / 10 段）。",
      "按需切换语料语言（拉丁文 / 中文 / 英文）与输出格式（纯文本 / HTML <p> / Markdown）。",
      "可在次级选项栏开关「以 Lorem ipsum... 开头」、调整句长/段长，或填写确定性 Seed 种子。",
      "点击「复制」或「导出」保存 .txt / .html / .md（统一 LF 换行、无 BOM），按 Ctrl/Cmd + Enter 可快速换一批。",
    ],
    features: [
      {
        title: "段落、句子与精确单词数生成",
        description:
          "支持段落（1–100）、句子（1–500）与单词（1–5,000）三种独立单位；单词模式严格输出恰好指定数量的空白分隔单词，不含多余尾标点。",
      },
      {
        title: "100% 自托管多语言静态语料",
        description:
          "内置经典拉丁文 Lorem Ipsum、中性中文排版占位语料与英文界面占位语料，全部静态打包于本地，零外链与零网络请求。",
      },
      {
        title: "纯文本 / HTML <p> / Markdown 即时切换",
        description:
          "支持无损切换纯文本、转义后的 HTML <p>...</p> 源码（严格纯文本渲染，绝不注入执行）以及 Markdown 段落格式。",
      },
      {
        title: "确定性 Seed 复现与一键换一批",
        description:
          "采用纯 TypeScript 确定性 PRNG（cyrb128 + sfc32，零 Math.random()）。留空使用经典默认种子，输入相同 Seed 可在任意设备复现完全一致的占位文本，点击「换一批」即可生成新版本。",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "立即换一批生成新占位文本（输入法合成期间安全跳过）",
      },
      {
        keys: "方向键 ← / →",
        action: "聚焦单位、语言、格式或长度控件时循环切换选项",
      },
    ],
    tipsOrLimits: [
      "100% 纯浏览器本地内存运行与自托管静态语料：零外发请求、零 console 日志输出、零 localStorage / sessionStorage / IndexedDB 持久化。",
      "A-013 候选安全上限：段落 1–100（默认 3）、句子 1–500（默认 5）、单词 1–5,000（默认 50）、Seed 最长 128 字符；非法或超限输入直接拒绝并保留原输入，绝不输出伪成功结果。",
      "本工具仅生成排版与原型占位文本，不用于密码学或安全凭证场景。",
    ],
    faq: [
      {
        q: "HTML <p> 模式会在页面中注入或执行 HTML 吗？",
        a: "不会。HTML 模式会对文本进行安全转义，并始终以纯文本源码形式展示在只读文本区中，杜绝任何 XSS 风险，方便直接复制或导出 .html 文件。",
      },
      {
        q: "如何在多人协作或 UI 截图测试中复现完全一致的占位文本？",
        a: "保持默认经典种子或填入约定的 Seed 字符串（例如 hero-card-v1），相同配置与 Seed 始终产出逐字节一致的占位文本。",
      },
    ],
  },
};
