/**
 * @file Practical bilingual regex presets (user-triggered only, never auto-loaded)
 * and interactive cheatsheet snippets for cursor insertion.
 */
import type { RegexCheatsheetItem, RegexPreset } from "./types.ts";

export const REGEX_PRESETS: readonly RegexPreset[] = [
  {
    id: "email",
    name: { en: "Email Address", "zh-CN": "电子邮箱地址" },
    description: {
      en: "Match standard email addresses with local and domain parts",
      "zh-CN": "匹配常见电子邮箱地址（用户名与域名分组）",
    },
    pattern: "(?<user>[a-zA-Z0-9._%+-]+)@(?<domain>[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})",
    flags: { g: true, i: false, m: true },
    sampleText:
      "Contact: alice.wang@example.com, ops+alert@sub.domain.org\nInvalid: not-an-email@, @missing-user.io\nSupport: dev_team99@webbox.dev",
    replacement: "$<user> [at] $<domain>",
  },
  {
    id: "url",
    name: { en: "HTTP / HTTPS URL", "zh-CN": "HTTP / HTTPS 网址" },
    description: {
      en: "Extract protocol, host, optional port, path, and query",
      "zh-CN": "提取协议、主机名、路径与查询参数",
    },
    pattern: "(?<protocol>https?):\\/\\/(?<host>[\\w.-]+)(?::(?<port>\\d+))?(?<path>\\/[^\\s?#]*)?(?:\\?(?<query>[^\\s#]*))?",
    flags: { g: true, i: true, m: true },
    sampleText:
      "Docs: https://docs.example.com:8443/v2/guide?lang=zh-CN#intro\nAPI: http://api.internal.local/health\nPlain text without link",
    replacement: "[$<host>]($&)",
  },
  {
    id: "ipv4",
    name: { en: "IPv4 Address", "zh-CN": "IPv4 地址" },
    description: {
      en: "Validate 0-255 octet boundaries in IPv4 addresses",
      "zh-CN": "精确校验 0-255 每段范围的 IPv4 地址",
    },
    pattern: "\\b(?:(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\b",
    flags: { g: true, m: true },
    sampleText:
      "Allowed: 192.168.1.1, 10.0.0.254, 127.0.0.1\nOut of range: 256.10.0.1, 999.999.1.1",
    replacement: "[IP:$&]",
  },
  {
    id: "iso-date",
    name: { en: "ISO 8601 Date", "zh-CN": "ISO 8601 日期" },
    description: {
      en: "Capture year, month, and day with named groups",
      "zh-CN": "使用命名捕获组提取年、月、日",
    },
    pattern: "(?<year>\\d{4})-(?<month>0[1-9]|1[0-2])-(?<day>0[1-9]|[12]\\d|3[01])",
    flags: { g: true, m: true },
    sampleText:
      "Release dates: 2026-12-29, 2025-02-14\nInvalid month/day: 2026-13-01, 2026-00-40",
    replacement: "$<day>/$<month>/$<year>",
  },
  {
    id: "cn-mobile",
    name: { en: "China Mainland Mobile", "zh-CN": "中国大陆手机号" },
    description: {
      en: "Match 11-digit mainland China mobile numbers (13x-19x)",
      "zh-CN": "匹配 11 位中国大陆手机号并支持脱敏替换",
    },
    pattern: "(?<!\\d)(1[3-9]\\d)(\\d{4})(\\d{4})(?!\\d)",
    flags: { g: true, m: true },
    sampleText:
      "测试号码：13800138000、18612345678\n非手机号：12345678901、138001380001",
    replacement: "$1****$3",
  },
  {
    id: "semver",
    name: { en: "SemVer Version", "zh-CN": "SemVer 语义化版本号" },
    description: {
      en: "Parse major, minor, patch, prerelease, and build metadata",
      "zh-CN": "解析主版本、次版本、修订号及预发布/构建标签",
    },
    pattern: "\\bv?(?<major>0|[1-9]\\d*)\\.(?<minor>0|[1-9]\\d*)\\.(?<patch>0|[1-9]\\d*)(?:-(?<pre>[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*))?(?:\\+(?<build>[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*))?\\b",
    flags: { g: true, m: true },
    sampleText:
      "Packages:\nweb-box@2.4.1\nengine@1.0.0-beta.2+exp.sha.5114f85\ninvalid@01.2.3",
    replacement: "v$<major>.$<minor>.$<patch>",
  },
  {
    id: "hex-color",
    name: { en: "HEX Color", "zh-CN": "HEX 十六进制颜色" },
    description: {
      en: "Match 3, 4, 6, or 8-digit CSS hex color codes",
      "zh-CN": "匹配 3/4/6/8 位 CSS 十六进制色值",
    },
    pattern: "#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})\\b",
    flags: { g: true, m: true },
    sampleText:
      "Tokens: #ffffff, #000, #b48c0f, #2e6b4e80\nInvalid: #12, #gggggg",
    replacement: "color($&)",
  },
  {
    id: "log-line",
    name: { en: "Structured Log Line", "zh-CN": "日志行命名捕获组" },
    description: {
      en: "Parse timestamp, level, service, and message from logs",
      "zh-CN": "提取时间戳、日志级别、服务模块与消息正文",
    },
    pattern: "^(?<ts>\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}Z)\\s+\\[(?<level>INFO|WARN|ERROR)\\]\\s+(?<service>[\\w-]+):\\s+(?<msg>.+)$",
    flags: { g: true, m: true },
    sampleText:
      "2026-12-29T10:15:01Z [INFO] auth-api: token refreshed\n2026-12-29T10:15:09Z [WARN] rate-limiter: threshold 85% reached\n2026-12-29T10:15:22Z [ERROR] worker-pool: timeout exceeded",
    replacement: "[$<level>] $<service> -> $<msg>",
  },
];

export const REGEX_CHEATSHEET: readonly RegexCheatsheetItem[] = [
  // Character classes
  {
    id: "cc-digit",
    category: "char-classes",
    token: "\\d",
    insertSnippet: "\\d",
    label: { en: "Digit", "zh-CN": "数字" },
    description: { en: "0-9", "zh-CN": "任意数字 0-9" },
  },
  {
    id: "cc-word",
    category: "char-classes",
    token: "\\w",
    insertSnippet: "\\w",
    label: { en: "Word char", "zh-CN": "单词字符" },
    description: { en: "[A-Za-z0-9_]", "zh-CN": "字母、数字或下划线" },
  },
  {
    id: "cc-space",
    category: "char-classes",
    token: "\\s",
    insertSnippet: "\\s",
    label: { en: "Whitespace", "zh-CN": "空白字符" },
    description: { en: "Space, tab, newline", "zh-CN": "空格、制表符、换行" },
  },
  {
    id: "cc-any",
    category: "char-classes",
    token: ".",
    insertSnippet: ".",
    label: { en: "Any char", "zh-CN": "任意字符" },
    description: { en: "Except newline (unless s)", "zh-CN": "除换行外（s 标志含换行）" },
  },
  {
    id: "cc-set",
    category: "char-classes",
    token: "[a-z]",
    insertSnippet: "[a-z]",
    label: { en: "Char set", "zh-CN": "字符集合" },
    description: { en: "Any char in range", "zh-CN": "范围内任一字符" },
  },
  {
    id: "cc-neg",
    category: "char-classes",
    token: "[^a-z]",
    insertSnippet: "[^a-z]",
    label: { en: "Negated set", "zh-CN": "反义集合" },
    description: { en: "Any char NOT in set", "zh-CN": "不在集合内的字符" },
  },
  {
    id: "cc-unicode",
    category: "char-classes",
    token: "\\p{L}",
    insertSnippet: "\\p{L}",
    label: { en: "Unicode letter", "zh-CN": "Unicode 字母" },
    description: { en: "Requires u or v flag", "zh-CN": "需启用 u 或 v 标志" },
  },

  // Quantifiers
  {
    id: "q-zero-more",
    category: "quantifiers",
    token: "*",
    insertSnippet: "*",
    label: { en: "0 or more", "zh-CN": "0 次或多次" },
    description: { en: "Greedy repetition", "zh-CN": "贪婪重复" },
  },
  {
    id: "q-one-more",
    category: "quantifiers",
    token: "+",
    insertSnippet: "+",
    label: { en: "1 or more", "zh-CN": "1 次或多次" },
    description: { en: "At least one", "zh-CN": "至少匹配一次" },
  },
  {
    id: "q-opt",
    category: "quantifiers",
    token: "?",
    insertSnippet: "?",
    label: { en: "Optional", "zh-CN": "可选（0或1次）" },
    description: { en: "0 or 1 time", "zh-CN": "匹配 0 次或 1 次" },
  },
  {
    id: "q-range",
    category: "quantifiers",
    token: "{m,n}",
    insertSnippet: "{2,4}",
    label: { en: "Range", "zh-CN": "次数范围" },
    description: { en: "Between m and n times", "zh-CN": "重复 m 到 n 次" },
  },
  {
    id: "q-lazy",
    category: "quantifiers",
    token: "+?",
    insertSnippet: "+?",
    label: { en: "Lazy", "zh-CN": "惰性匹配" },
    description: { en: "Match as few as possible", "zh-CN": "非贪婪最短匹配" },
  },

  // Anchors & boundaries
  {
    id: "a-start",
    category: "anchors",
    token: "^",
    insertSnippet: "^",
    label: { en: "Start", "zh-CN": "行首 / 文本首" },
    description: { en: "Start of string/line", "zh-CN": "m 标志下匹配每行开头" },
  },
  {
    id: "a-end",
    category: "anchors",
    token: "$",
    insertSnippet: "$",
    label: { en: "End", "zh-CN": "行尾 / 文本尾" },
    description: { en: "End of string/line", "zh-CN": "m 标志下匹配每行结尾" },
  },
  {
    id: "a-word",
    category: "anchors",
    token: "\\b",
    insertSnippet: "\\b",
    label: { en: "Word boundary", "zh-CN": "单词边界" },
    description: { en: "Zero-width word edge", "zh-CN": "零宽单词边界" },
  },
  {
    id: "a-nonword",
    category: "anchors",
    token: "\\B",
    insertSnippet: "\\B",
    label: { en: "Non-boundary", "zh-CN": "非单词边界" },
    description: { en: "Inside word or spaces", "zh-CN": "非单词边界位置" },
  },

  // Groups & assertions
  {
    id: "g-cap",
    category: "groups",
    token: "(...)",
    insertSnippet: "()",
    label: { en: "Capture", "zh-CN": "捕获组" },
    description: { en: "Numbered group $1", "zh-CN": "编号捕获组 $1" },
  },
  {
    id: "g-noncap",
    category: "groups",
    token: "(?:...)",
    insertSnippet: "(?:)",
    label: { en: "Non-capturing", "zh-CN": "非捕获分组" },
    description: { en: "Group without capturing", "zh-CN": "仅分组不保存捕获" },
  },
  {
    id: "g-named",
    category: "groups",
    token: "(?<name>...)",
    insertSnippet: "(?<name>)",
    label: { en: "Named group", "zh-CN": "命名捕获组" },
    description: { en: "Access via $<name>", "zh-CN": "通过 $<name> 引用" },
  },
  {
    id: "g-la",
    category: "groups",
    token: "(?=...)",
    insertSnippet: "(?=)",
    label: { en: "Lookahead", "zh-CN": "正向先行断言" },
    description: { en: "Followed by pattern", "zh-CN": "后面紧跟指定模式" },
  },
  {
    id: "g-nla",
    category: "groups",
    token: "(?!...)",
    insertSnippet: "(?!)",
    label: { en: "Neg lookahead", "zh-CN": "负向先行断言" },
    description: { en: "Not followed by pattern", "zh-CN": "后面不能紧跟模式" },
  },
  {
    id: "g-lb",
    category: "groups",
    token: "(?<=...)",
    insertSnippet: "(?<=)",
    label: { en: "Lookbehind", "zh-CN": "正向后行断言" },
    description: { en: "Preceded by pattern", "zh-CN": "前面紧邻指定模式" },
  },
  {
    id: "g-nlb",
    category: "groups",
    token: "(?<!...)",
    insertSnippet: "(?<!)",
    label: { en: "Neg lookbehind", "zh-CN": "负向后行断言" },
    description: { en: "Not preceded by pattern", "zh-CN": "前面不能紧邻模式" },
  },
  {
    id: "g-alt",
    category: "groups",
    token: "a|b",
    insertSnippet: "|",
    label: { en: "Alternation", "zh-CN": "分支（或）" },
    description: { en: "Match left or right", "zh-CN": "匹配左侧或右侧" },
  },

  // Flags reference (clicking inserts inline flag reminder or toggles via toolbar)
  {
    id: "f-g",
    category: "flags",
    token: "g",
    insertSnippet: "",
    label: { en: "Global", "zh-CN": "全局匹配" },
    description: { en: "Find all matches", "zh-CN": "查找全部匹配项" },
  },
  {
    id: "f-i",
    category: "flags",
    token: "i",
    insertSnippet: "",
    label: { en: "Ignore case", "zh-CN": "忽略大小写" },
    description: { en: "Case-insensitive match", "zh-CN": "不区分字母大小写" },
  },
  {
    id: "f-m",
    category: "flags",
    token: "m",
    insertSnippet: "",
    label: { en: "Multiline", "zh-CN": "多行模式" },
    description: { en: "^ and $ match line edges", "zh-CN": "^ 与 $ 匹配每行首尾" },
  },
  {
    id: "f-s",
    category: "flags",
    token: "s",
    insertSnippet: "",
    label: { en: "dotAll", "zh-CN": "点号通配换行" },
    description: { en: ". matches newlines too", "zh-CN": "允许 . 匹配换行符" },
  },
  {
    id: "f-u",
    category: "flags",
    token: "u",
    insertSnippet: "",
    label: { en: "Unicode", "zh-CN": "Unicode 模式" },
    description: { en: "Full code points (exclusive with v)", "zh-CN": "完整码点与属性转义（与 v 互斥）" },
  },
  {
    id: "f-y",
    category: "flags",
    token: "y",
    insertSnippet: "",
    label: { en: "Sticky", "zh-CN": "粘性匹配" },
    description: { en: "Match strictly at lastIndex", "zh-CN": "严格从 lastIndex 连续匹配" },
  },
  {
    id: "f-d",
    category: "flags",
    token: "d",
    insertSnippet: "",
    label: { en: "hasIndices", "zh-CN": "捕获组起止索引" },
    description: { en: "Compute group start/end spans", "zh-CN": "输出每个捕获组的精确偏移范围" },
  },
  {
    id: "f-v",
    category: "flags",
    token: "v",
    insertSnippet: "",
    label: { en: "unicodeSets", "zh-CN": "Unicode 集合模式" },
    description: { en: "Set ops in [...] (exclusive with u)", "zh-CN": "支持字符类集合运算（与 u 互斥）" },
  },
];
