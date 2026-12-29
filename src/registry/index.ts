/**
 * @file Central tool/resource metadata, lookup, canonical paths and eager validation
 * shared by routes/navigation/catalogs.
 *
 * 工具与资源 registry：集中定义元数据、查询、路径与启动校验，供路由、导航和页面目录共同使用。
 */
/**
 * Category icon keys aligned with the category-card mapping.
 *
 * 内部分类允许使用的图标键，与分类卡片的图标映射保持对应。
 */
export type CategoryIcon =
  | "text"
  | "data"
  | "convert"
  | "security"
  | "time"
  | "code"
  | "design";
/**
 * Tool icon keys resolved to Lucide components by the presentation layer.
 *
 * 工具入口图标键，由展示层映射为 lucide-react Component。
 */
export type ToolIcon =
  | "keyboard"
  | "terminal"
  | "text"
  | "data"
  | "convert"
  | "security"
  | "time"
  | "regex"
  | "image"
  | "palette"
  | "blend"
  | "file-code"
  | "send"
  | "layers"
  | "type"
  | "pen-tool"
  | "link"
  | "diff"
  | "list-filter"
  | "naming"
  | "find-replace"
  | "file-check"
  | "radix"
  | "unicode"
  | "fingerprint"
  | "qr-code"
  | "whitespace"
  | "markdown"
  | "table"
  | "csv-json"
  | "yaml-json"
  | "xml"
  | "jsonpath"
  | "sql"
  | "html"
  | "html-entity"
  | "base32-base58"
  | "ndjson"
  | "dices"
  | "hmac"
  | "passphrase"
  | "password-strength"
  | "hash-compare"
  | "random-string"
  | "calendar-range"
  | "calendar-clock"
  | "calendar-check"
  | "lorem-ipsum"
  | "user-agent";
/**
 * Availability distinguishes implemented tools from planned placeholders and drives
 * statistics.
 *
 * 工具登记状态：available 为已可用，coming-soon 为规划占位；状态参与可用数统计。
 */
export type ToolStatus = "available" | "coming-soon";
/**
 * Internal category metadata; consumers retain English labels while views translate by ID.
 *
 * 内部工具分类元数据；英文名称供目录消费者使用，页面通过 ID 读取翻译。
 */
export interface ToolCategory {
  id: string;
  name: string;
  /**
   * English navigation short label, translated by ID for display.
   *
   * 主导航所用英文短名；界面显示时按 ID 翻译。
   */
  shortName: string;
  description: string;
  /**
   * Category order, required to be unique by startup validation.
   *
   * 分类排序值，启动校验要求唯一。
   */
  order: number;
  /**
   * Planned tool count, distinct from implemented count.
   *
   * 规划工具数，用于统计，不代表实际实现数。
   */
  plannedToolCount: number;
  icon: CategoryIcon;
}
/**
 * Tool contract: path must match /tools/{id} and categoryId references an internal category.
 *
 * 工具注册项；path 必须为 /tools/{id}，categoryId 关联内部分类。
 */
export interface ToolDefinition {
  icon: ToolIcon;
  id: string;
  name: string;
  description: string;
  /**
   * Stable ID of the owning internal category.
   *
   * 所属内部分类的稳定 ID。
   */
  categoryId: string;
  /**
   * Internal route corresponding to the tool ID.
   *
   * 站内工具路径，须与工具 ID 对应。
   */
  path: string;
  /**
   * Availability used for statistics and placeholders.
   *
   * 用于区分可用工具和规划占位并参与统计。
   */
  status: ToolStatus;
  /**
   * Metadata tags, currently unused by catalog filters.
   *
   * 工具元数据标签，目前目录查询不据此过滤。
   */
  tags: string[];
}
/**
 * Legacy external category IDs retained for compatibility routes and initial library
 * migration; keep translation keys aligned.
 * 为兼容路由及初次资源库迁移保留的旧外部分类 ID，翻译键须同步维护。
 */
export const externalResourceCategories = [
  {
    id: "ext-dev",
    name: "Development & Engineering",
    description:
      "Resources for development, debugging, and browser compatibility.",
    icon: "code",
  },
  {
    id: "ext-data",
    name: "Data & Formats",
    description: "Validate data, convert encodings, and work with formats.",
    icon: "data",
  },
  {
    id: "ext-design",
    name: "Design & Images",
    description: "Tools for image editing, compression, and visual design.",
    icon: "image",
  },
  {
    id: "ext-security",
    name: "Security & Privacy",
    description: "Resources for security practices and privacy protection.",
    icon: "security",
  },
  {
    id: "ext-productivity",
    name: "Productivity & Office",
    description:
      "Resources for collaboration, diagrams, and everyday productivity.",
    icon: "briefcase",
  },
  {
    id: "ext-learning",
    name: "Learning & Documentation",
    description: "Technical documentation, tutorials, and learning references.",
    icon: "book",
  },
  {
    id: "ext-open-source",
    name: "Open Source & Community",
    description: "Discover open source projects and technical communities.",
    icon: "community",
  },
  {
    id: "ext-official",
    name: "Site & Official Resources",
    description: "Web Box and related official resources.",
    icon: "site",
  },
] as const satisfies readonly {
  id: string;
  name: string;
  description: string;
  icon: string;
}[];
/*
 * IDs and translation keys are stable; English metadata remains available to registry
 * consumers.
 *
 * ID 与翻译键保持稳定，英文元数据仍提供给注册表消费者。
 */
/**
 * One legacy external category derived from the readonly catalog.
 * 从只读目录推导的单个旧外部分类。
 */
export type ExternalResourceCategory =
  (typeof externalResourceCategories)[number];
/**
 * Stable external-category ID union used by legacy resource paths.
 * 旧资源路径使用的稳定外部分类 ID 联合类型。
 */
export type ExternalResourceCategoryId = ExternalResourceCategory["id"];
/**
 * External resource contract; protocol/credentials are checked before navigation.
 *
 * 外部资源注册项；url 经过协议与凭据检查后才用于新窗口导航。
 */
export interface ExternalResource {
  id: string;
  name: string;
  description: string;
  categoryId: ExternalResourceCategoryId;
  url: string;
}
/**
 * Find an external category by ID; unknown IDs return undefined.
 *
 * 按 ID 查找外部资源分类；未知 ID 返回 undefined。
 */
export const getResourceCategoryById = (id: string) =>
  externalResourceCategories.find((c) => c.id === id);
/**
 * Build a resource-category route using the constrained ID union.
 *
 * 生成外部资源分类路径；ID 由 ExternalResourceCategoryId 联合类型约束。
 */
export const getResourceCategoryPath = (id: ExternalResourceCategoryId) =>
  `/resources/${id}`;
/**
 * Filter resources by category in registration order; no matches yield an empty array.
 *
 * 返回指定外部分类的资源，保留 registry 登记顺序；无资源时为空数组。
 */
export const getResourcesByCategory = (id: ExternalResourceCategoryId) =>
  resources.filter((r) => r.categoryId === id);
/**
 * Accept absolute HTTP/HTTPS URLs without credentials; invalid/disallowed input yields
 * undefined without testing remote availability.
 *
 * 解析并限制外部链接为不含用户名、密码的 http/https URL；不会验证远端可达性。
 * @param value - Absolute address to parse.
 *
 * 待解析的绝对地址
 * @returns URL or undefined for parse failures, disallowed protocols or credentials.
 *
 * 可用 URL；解析失败、协议不允许或包含凭据时返回 undefined
 */
export function getSafeResourceUrl(value: string): URL | undefined {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Internal tool categories and planned totals; adding metadata alone does not implement a
 * tool page.
 * 内部工具分类与规划数量；仅新增元数据不会实现工具页面。
 */
export const categories = (
  [
    {
      id: "text-content",
      name: "Text & Content",
      description: "Make everyday words easier to work with.",
      shortName: "Text",
      order: 1,
      plannedToolCount: 8,
      icon: "text",
    },
    {
      id: "data-format",
      name: "Data & Format",
      description: "Bring structure and clarity to your data.",
      shortName: "Data",
      order: 2,
      plannedToolCount: 9,
      icon: "data",
    },
    {
      id: "encode-convert",
      name: "Encode & Convert",
      description: "Move between encodings and formats.",
      shortName: "Encode",
      order: 3,
      plannedToolCount: 10,
      icon: "convert",
    },
    {
      id: "security-random",
      name: "Security & Random",
      description: "Generate random values for everyday tasks.",
      shortName: "Security",
      order: 4,
      plannedToolCount: 10,
      icon: "security",
    },
    {
      id: "time-schedule",
      name: "Time & Schedule",
      description: "Work with dates, durations, and timestamps.",
      shortName: "Time",
      order: 5,
      plannedToolCount: 8,
      icon: "time",
    },
    {
      id: "dev-test",
      name: "Development & Test",
      description: "Small utilities for your development workflow.",
      shortName: "Dev",
      order: 6,
      plannedToolCount: 6,
      icon: "code",
    },
    {
      id: "design",
      name: "Design",
      description: "Practical helpers for design, color, and visuals.",
      shortName: "Design",
      order: 7,
      plannedToolCount: 9,
      icon: "design",
    },
  ] satisfies ToolCategory[]
).sort((a, b) => a.order - b.order);

/*
 * Initial examples come from the repository README; this is not the full planned catalog.
 *
 * 初始示例来自项目 README，并非完整规划目录。
 */
/**
 * Tool registration drives destinations and availability; implemented IDs must also be
 * dispatched in App ToolPage.
 * 工具登记驱动入口与可用状态；已实现 ID 还须由 App 的 ToolPage 分发。
 */
export const tools: ToolDefinition[] = [
  {
    id: "keyboard-shortcuts",
    icon: "keyboard",
    name: "Keyboard Shortcuts",
    description: "Browse shortcut combinations and Vim / Vi commands.",
    categoryId: "dev-test",
    path: "/tools/keyboard-shortcuts",
    status: "available",
    tags: ["keyboard", "shortcuts", "mac", "windows"],
  },
  {
    id: "command-cheatsheet",
    icon: "terminal",
    name: "Command Cheat Sheet",
    description:
      "Quickly find, understand, and copy commonly used developer commands, HTTP status codes, and MIME types.",
    categoryId: "dev-test",
    path: "/tools/command-cheatsheet",
    status: "available",
    tags: [
      "commands",
      "git",
      "docker",
      "shell",
      "powershell",
      "http",
      "status-code",
      "mime",
      "content-type",
      "HTTP 状态码",
      "MIME 类型",
    ],
  },
  {
    id: "text-statistics",
    icon: "text",
    name: "Text statistics & case",
    description:
      "Count Unicode characters, UTF-8 bytes, CJK/English words, lines, and paragraphs locally, and convert between standard cases and developer naming styles purely in browser memory.",
    categoryId: "text-content",
    path: "/tools/text-statistics",
    status: "available",
    tags: [
      "text",
      "statistics",
      "word-count",
      "char-count",
      "utf8",
      "case",
      "camelCase",
      "PascalCase",
      "snake_case",
      "kebab-case",
      "文本统计",
      "大小写转换",
    ],
  },
  {
    id: "markdown-preview",
    icon: "markdown",
    name: "Markdown Preview",
    description:
      "Edit and preview CommonMark & GFM Markdown purely in browser memory with strict XSS sanitization, zero external image requests, TOC navigation, proportional sync scroll, local .md drag-and-drop, and standalone HTML export.",
    categoryId: "text-content",
    path: "/tools/markdown-preview",
    status: "available",
    tags: [
      "text",
      "markdown",
      "gfm",
      "commonmark",
      "preview",
      "editor",
      "toc",
      "html",
      "table",
      "task-list",
      "Markdown预览",
      "实时预览",
    ],
  },
  {
    id: "text-diff",
    icon: "diff",
    name: "Text Diff Compare",
    description:
      "Compare two texts locally with line-level Myers diff, Unicode-safe inline highlights, Split & Unified views, hunk navigation, ignore options, and standard Unified Diff (.patch) export.",
    categoryId: "text-content",
    path: "/tools/text-diff",
    status: "available",
    tags: [
      "text",
      "diff",
      "compare",
      "patch",
      "unified-diff",
      "split-view",
      "inline-diff",
      "文本对比",
      "差异比较",
    ],
  },
  {
    id: "line-dedupe-sort",
    icon: "list-filter",
    name: "Text Line Deduplicate & Sort",
    description:
      "Deduplicate and sort multi-line text locally in browser memory with 5 dedupe modes, 10 sort modes (lexical, natural, length, numeric, reverse), BOM/CRLF/LF/CR handling, and local .txt import/export.",
    categoryId: "text-content",
    path: "/tools/line-dedupe-sort",
    status: "available",
    tags: [
      "text",
      "lines",
      "dedupe",
      "deduplicate",
      "sort",
      "unique",
      "natural-sort",
      "numeric-sort",
      "去重",
      "排序",
      "文本行",
    ],
  },
  {
    id: "whitespace-cleaner",
    icon: "whitespace",
    name: "Whitespace & Empty Line Cleaner",
    description:
      "Remove or collapse empty lines, trim leading/trailing spaces, collapse inline whitespace, normalize full-width/NBSP spaces, convert tabs/spaces, and unify LF/CRLF line endings purely in browser memory.",
    categoryId: "text-content",
    path: "/tools/whitespace-cleaner",
    status: "available",
    tags: [
      "text",
      "whitespace",
      "empty-lines",
      "trim",
      "collapse",
      "tabs",
      "crlf",
      "lf",
      "unicode-space",
      "去除空行",
      "空白整理",
    ],
  },
  {
    id: "naming-converter",
    icon: "naming",
    name: "Naming Format Converter",
    description:
      "Smartly tokenize identifiers (acronyms, mixed delimiters, configurable digit boundaries, multi-line & CJK) and convert across 13 programming naming conventions locally in browser memory.",
    categoryId: "text-content",
    path: "/tools/naming-converter",
    status: "available",
    tags: [
      "text",
      "naming",
      "case",
      "camelCase",
      "PascalCase",
      "snake_case",
      "SCREAMING_SNAKE_CASE",
      "kebab-case",
      "COBOL-CASE",
      "Train-Case",
      "dot.case",
      "path/case",
      "flatcase",
      "命名格式",
      "命名转换",
    ],
  },
  {
    id: "markdown-table-toc",
    icon: "table",
    name: "Markdown Table & TOC Generator",
    description:
      "Visually build and format aligned/compact GFM Markdown tables (with CJK width alignment, CSV/TSV/Markdown import) and extract nested Markdown Table of Contents with GitHub slugs purely in browser memory.",
    categoryId: "text-content",
    path: "/tools/markdown-table-toc",
    status: "available",
    tags: [
      "text",
      "markdown",
      "table",
      "toc",
      "gfm",
      "csv",
      "tsv",
      "excel",
      "anchor",
      "slug",
      "Markdown表格",
      "目录生成",
    ],
  },
  {
    id: "find-replace",
    icon: "find-replace",
    name: "Text Find & Replace",
    description:
      "Find and replace text locally in browser memory with plain text or ECMAScript regex, capture groups ($1, $<name>), escape sequences, highlight preview, chained back-fill, and local .txt import/export.",
    categoryId: "text-content",
    path: "/tools/find-replace",
    status: "available",
    tags: [
      "text",
      "find",
      "replace",
      "search",
      "regex",
      "capture-group",
      "highlight",
      "lookup",
      "查找替换",
      "正则替换",
    ],
  },
  {
    id: "json-formatter",
    icon: "data",
    name: "JSON formatter",
    description:
      "Validate, format, and minify RFC 8259 JSON locally with precise line/column diagnostics and lossless literal preservation.",
    categoryId: "data-format",
    path: "/tools/json-formatter",
    status: "available",
    tags: ["json", "format", "validate", "minify", "rfc8259"],
  },
  {
    id: "csv-json",
    icon: "csv-json",
    name: "CSV / JSON Converter",
    description:
      "Convert bidirectionally between RFC 4180 CSV/TSV and JSON purely in browser memory with delimiter auto-detection, type inference control, nested object flattening, Excel UTF-8 BOM export, and table preview.",
    categoryId: "data-format",
    path: "/tools/csv-json",
    status: "available",
    tags: [
      "csv",
      "tsv",
      "json",
      "convert",
      "rfc4180",
      "flatten",
      "table",
      "excel",
      "bom",
      "CSV转换",
      "JSON转换",
    ],
  },
  {
    id: "yaml-json",
    icon: "yaml-json",
    name: "YAML / JSON Converter",
    description:
      "Convert bidirectionally between YAML 1.2 Core Schema and strict RFC 8259 JSON purely in browser memory with dangerous-tag blocking, alias-bomb protection, lossless large integers, and clickable line/column diagnostics.",
    categoryId: "data-format",
    path: "/tools/yaml-json",
    status: "available",
    tags: [
      "yaml",
      "yml",
      "json",
      "convert",
      "yaml-1.2",
      "core-schema",
      "rfc8259",
      "config",
      "YAML转换",
      "JSON转换",
    ],
  },
  {
    id: "xml-formatter",
    icon: "xml",
    name: "XML Formatter & Minifier",
    description:
      "Format, minify, and validate XML 1.0 purely in browser memory with hard XXE/external-entity blocking, mixed-content whitespace preservation, and clickable line/column error navigation.",
    categoryId: "data-format",
    path: "/tools/xml-formatter",
    status: "available",
    tags: [
      "xml",
      "format",
      "minify",
      "validate",
      "xml-1.0",
      "xxe-safe",
      "cdata",
      "mixed-content",
      "XML格式化",
      "XML压缩",
      "XML校验",
    ],
  },
  {
    id: "json-schema-validator",
    icon: "file-check",
    name: "JSON Schema Validator",
    description:
      "Validate JSON Schema definitions (Draft 2020-12 / 2019-09 / Draft-07) and JSON instances purely in browser memory with remote $ref blocking, format checks, and clickable line/column error navigation.",
    categoryId: "data-format",
    path: "/tools/json-schema-validator",
    status: "available",
    tags: [
      "json",
      "json-schema",
      "schema",
      "validate",
      "draft-2020-12",
      "draft-2019-09",
      "draft-07",
      "format",
      "json-pointer",
      "Schema校验",
    ],
  },
  {
    id: "jsonpath-query",
    icon: "jsonpath",
    name: "JSONPath Query",
    description:
      "Query JSON documents with RFC 9535 JSONPath expressions purely in browser memory using a zero-eval AST evaluator, normalized path extraction, and clickable source line/column jump.",
    categoryId: "data-format",
    path: "/tools/jsonpath-query",
    status: "available",
    tags: [
      "json",
      "jsonpath",
      "rfc9535",
      "query",
      "filter",
      "normalized-path",
      "JSONPath查询",
      "JSON查询",
    ],
  },
  {
    id: "sql-formatter",
    icon: "sql",
    name: "SQL Formatter & Minifier",
    description:
      "Format, safely minify, and lexically validate SQL across 6 dialects purely in browser memory without executing SQL, with literal/comment protection and clickable line/column error navigation.",
    categoryId: "data-format",
    path: "/tools/sql-formatter",
    status: "available",
    tags: [
      "sql",
      "format",
      "minify",
      "validate",
      "ansi",
      "mysql",
      "postgresql",
      "sqlite",
      "sqlserver",
      "oracle",
      "SQL格式化",
      "SQL压缩",
      "SQL校验",
    ],
  },
  {
    id: "code-formatter",
    icon: "html",
    name: "HTML / CSS / JS Formatter & Minifier",
    description:
      "Format, safely minify, and validate HTML5, CSS, and JavaScript purely in browser memory without DOMParser, innerHTML, eval, code execution, or external requests.",
    categoryId: "data-format",
    path: "/tools/code-formatter",
    status: "available",
    tags: [
      "html",
      "html5",
      "css",
      "js",
      "javascript",
      "format",
      "beautify",
      "minify",
      "validate",
      "svg",
      "fragment",
      "doctype",
      "HTML格式化",
      "CSS格式化",
      "JS格式化",
      "代码压缩美化",
      "前端代码",
    ],
  },
  {
    id: "ndjson-converter",
    icon: "ndjson",
    name: "NDJSON Converter",
    description:
      "Convert bidirectionally between NDJSON (.ndjson / .jsonl) and JSON arrays, validate every line strictly against RFC 8259, and normalize NDJSON purely in browser memory with lossless literal preservation and clickable line/column jump.",
    categoryId: "data-format",
    path: "/tools/ndjson-converter",
    status: "available",
    tags: [
      "ndjson",
      "jsonl",
      "json",
      "json-lines",
      "convert",
      "validate",
      "normalize",
      "rfc8259",
      "NDJSON转换",
      "JSONL转换",
    ],
  },
  {
    id: "base64",
    icon: "convert",
    name: "Base64 encode / decode",
    description:
      "Encode and decode UTF-8 text, Standard/Base64URL variants, Data URIs, and local files purely in browser memory.",
    categoryId: "encode-convert",
    path: "/tools/base64",
    status: "available",
    tags: [
      "encoding",
      "base64",
      "base64url",
      "rfc4648",
      "utf8",
      "data-uri",
      "file",
    ],
  },
  {
    id: "url-codec",
    icon: "link",
    name: "URL Encode / Decode & Parser",
    description:
      "Encode and decode URLs strictly in browser memory (Component, Full URI, Form +, Strict RFC 3986), plus full URL/relative-path/Query/Hash parameter parsing, visual editing, lossless rebuilding, and JSON export.",
    categoryId: "encode-convert",
    path: "/tools/url-codec",
    status: "available",
    tags: [
      "encoding",
      "url",
      "uri",
      "percent-encoding",
      "rfc3986",
      "query",
      "query-parser",
      "url-parser",
      "urlencoded",
      "utf8",
      "URL编解码",
      "URL参数解析",
    ],
  },
  {
    id: "base-converter",
    icon: "radix",
    name: "Base / Radix Converter",
    description:
      "Lossless arbitrary-precision BigInt conversion across Binary (2), Octal (8), Decimal (10), Hexadecimal (16), and any custom radix (2–36) purely in browser memory.",
    categoryId: "encode-convert",
    path: "/tools/base-converter",
    status: "available",
    tags: [
      "encoding",
      "base",
      "radix",
      "binary",
      "octal",
      "decimal",
      "hex",
      "hexadecimal",
      "bigint",
      "base36",
      "进制转换",
      "二进制",
      "十六进制",
    ],
  },
  {
    id: "unicode-escape",
    icon: "unicode",
    name: "Unicode Escape / Unescape",
    description:
      "Escape and unescape Unicode text purely in browser memory across \\uXXXX (UTF-16 surrogate pairs), \\u{X…}, \\UXXXXXXXX, and U+XXXX formats with strict validation.",
    categoryId: "encode-convert",
    path: "/tools/unicode-escape",
    status: "available",
    tags: [
      "encoding",
      "unicode",
      "escape",
      "unescape",
      "utf16",
      "surrogate",
      "codepoint",
      "emoji",
      "Unicode转义",
      "反转义",
    ],
  },
  {
    id: "html-entity",
    icon: "html-entity",
    name: "HTML Entity Encode / Decode",
    description:
      "Encode and decode HTML character entities purely in browser memory using a zero-DOM single-pass scanner covering 2,125 WHATWG HTML5 named entities, decimal/hex numeric references, full non-BMP code points, and exact 1-based line/column diagnostics.",
    categoryId: "encode-convert",
    path: "/tools/html-entity",
    status: "available",
    tags: [
      "encoding",
      "html",
      "entity",
      "entities",
      "escape",
      "unescape",
      "xss",
      "whatwg",
      "unicode",
      "HTML实体",
      "实体编解码",
    ],
  },
  {
    id: "base32-base58",
    icon: "base32-base58",
    name: "Base32 / Base58 Encode / Decode",
    description:
      "Encode and decode Base32 (RFC 4648 Standard, Base32hex, Crockford) and Base58 (Bitcoin, Base58Check, Ripple, Flickr) purely in browser memory with UTF-8 text and raw Hex byte modes, leading-zero preservation, and constant-time double SHA-256 verification.",
    categoryId: "encode-convert",
    path: "/tools/base32-base58",
    status: "available",
    tags: [
      "encoding",
      "base32",
      "base58",
      "base58check",
      "rfc4648",
      "base32hex",
      "crockford",
      "bitcoin",
      "ripple",
      "flickr",
      "totp",
      "2fa",
      "hex",
      "Base32编解码",
      "Base58编解码",
    ],
  },
  {
    id: "hash-calculator",
    icon: "security",
    name: "Hash Calculator (Local)",
    description:
      "Compute multi-algorithm text hashes, local file checksums (Web Worker), HMAC signatures, and constant-time hash verification purely in browser memory.",
    categoryId: "security-random",
    path: "/tools/hash-calculator",
    status: "available",
    tags: [
      "security",
      "hash",
      "sha256",
      "sha384",
      "sha512",
      "sha1",
      "md5",
      "crc32",
      "hmac",
      "checksum",
      "digest",
      "verify",
      "哈希计算",
      "校验和",
      "HMAC签名",
    ],
  },
  {
    id: "uuid-generator",
    icon: "fingerprint",
    name: "UUID / Random ID Generator",
    description:
      "Generate cryptographically secure UUID v4, time-ordered UUID v7, ULID, NanoID, and custom random IDs in batch purely in browser memory, with multi-format export and UUID/ULID inspection.",
    categoryId: "security-random",
    path: "/tools/uuid-generator",
    status: "available",
    tags: [
      "security",
      "random",
      "uuid",
      "uuidv4",
      "uuidv7",
      "ulid",
      "nanoid",
      "id",
      "csprng",
      "rfc9562",
      "随机ID",
      "唯一标识",
    ],
  },
  {
    id: "password-generator",
    icon: "security",
    name: "Password Generator",
    description:
      "Generate cryptographically secure random passwords, Diceware-style passphrases, and numeric PINs in batch purely in browser memory using Web Crypto CSPRNG with unbiased rejection sampling, Fisher-Yates shuffling, privacy masking, and local theoretical entropy estimation.",
    categoryId: "security-random",
    path: "/tools/password-generator",
    status: "available",
    tags: [
      "security",
      "random",
      "password",
      "passphrase",
      "diceware",
      "pin",
      "csprng",
      "entropy",
      "密码生成",
      "随机密码",
      "口令短语",
    ],
  },
  {
    id: "random-data",
    icon: "dices",
    name: "Random Data Generator",
    description:
      "Generate structured synthetic mock datasets purely in browser memory with Web Crypto CSPRNG or reproducible deterministic Seed PRNG, interactive table preview, and JSON / JSONL / RFC 4180 CSV / SQL INSERT export.",
    categoryId: "security-random",
    path: "/tools/random-data",
    status: "available",
    tags: [
      "security",
      "random",
      "mock",
      "fixture",
      "synthetic",
      "seed",
      "json",
      "jsonl",
      "csv",
      "sql",
      "csprng",
      "随机数据",
      "测试数据",
      "Mock数据",
    ],
  },
  {
    id: "hmac-calculator",
    icon: "hmac",
    name: "HMAC Calculator",
    description:
      "Compute multi-algorithm HMAC signatures (HMAC-SHA256/384/512 and legacy SHA-1/MD5) for multi-encoding keys, UTF-8/Hex/Base64 messages, or local files with LF/CRLF control, Base64URL output, CSPRNG key generation, and constant-time verification purely in browser memory.",
    categoryId: "security-random",
    path: "/tools/hmac-calculator",
    status: "available",
    tags: [
      "security",
      "hmac",
      "sha256",
      "sha384",
      "sha512",
      "sha1",
      "md5",
      "webhook",
      "jwt",
      "hs256",
      "base64url",
      "signature",
      "verify",
      "rfc2104",
      "rfc4231",
      "HMAC计算",
      "消息认证码",
      "签名验签",
    ],
  },
  {
    id: "file-checksum",
    icon: "file-check",
    name: "File Checksum Verification",
    description:
      "Compute streaming multi-algorithm local file checksums (SHA-256/384/512, SHA-1, MD5, CRC32) via Web Worker, compare expected digests or two local files in constant time, and batch-verify GNU SHA256SUMS / BSD / SFV manifests purely in browser memory.",
    categoryId: "security-random",
    path: "/tools/file-checksum",
    status: "available",
    tags: [
      "security",
      "checksum",
      "file-hash",
      "sha256sums",
      "md5sums",
      "sfv",
      "bsd",
      "sha256",
      "sha384",
      "sha512",
      "sha1",
      "md5",
      "crc32",
      "sri",
      "verify",
      "batch",
      "文件校验",
      "校验和",
      "完整性验证",
    ],
  },
  {
    id: "passphrase-generator",
    icon: "passphrase",
    name: "Passphrase Generator",
    description:
      "Generate cryptographically secure Diceware passphrases purely in browser memory with self-hosted lazy-loaded EFF Large (7,776) & Short (1,296) wordlists, custom wordlists, unbiased CSPRNG sampling, itemised theoretical entropy breakdown, and offline physical dice lookup.",
    categoryId: "security-random",
    path: "/tools/passphrase-generator",
    status: "available",
    tags: [
      "security",
      "random",
      "passphrase",
      "diceware",
      "eff",
      "wordlist",
      "csprng",
      "entropy",
      "dice",
      "密码短语",
      "口令短语",
      "骰子查词",
    ],
  },
  {
    id: "password-strength",
    icon: "password-strength",
    name: "Password Strength Evaluator",
    description:
      "Diagnose real-world password strength purely in browser memory with pattern-aware DP partitioning (leaked dictionary, L33tspeak, keyboard walks, repeats, sequences, dates, and context words), effective vs. theoretical entropy comparison, 4-scenario crack-time estimates, NIST SP 800-63B / enterprise compliance checks, and privacy-masked breakdown.",
    categoryId: "security-random",
    path: "/tools/password-strength",
    status: "available",
    tags: [
      "security",
      "password",
      "strength",
      "entropy",
      "nist",
      "l33tspeak",
      "keyboard-walk",
      "audit",
      "crack-time",
      "密码强度",
      "密码评估",
      "口令体检",
    ],
  },
  {
    id: "hash-compare",
    icon: "hash-compare",
    name: "Hash Result Comparison",
    description:
      "Compare two hash digests or batch checksum manifests (GNU SHA256SUMS / BSD) purely in browser memory using constant-time byte comparison, cross-encoding normalization (Hex, colon fingerprint, Base64, Base64URL, W3C SRI), byte/bit-level mismatch diagnostics with Hamming distance, and JSON/CSV diff export.",
    categoryId: "security-random",
    path: "/tools/hash-compare",
    status: "available",
    tags: [
      "security",
      "hash",
      "compare",
      "diff",
      "checksum",
      "sha256",
      "base64",
      "sri",
      "hamming",
      "sha256sums",
      "哈希比较",
      "摘要对比",
      "校验和比对",
    ],
  },
  {
    id: "random-string",
    icon: "random-string",
    name: "Random String Generator",
    description:
      "Generate cryptographically secure random strings, pattern-masked codes, and exact byte-width secret tokens in batch purely in browser memory using Web Crypto CSPRNG, Unicode code-point deduplication, transparent theoretical entropy assessment, and multi-format export.",
    categoryId: "security-random",
    path: "/tools/random-string",
    status: "available",
    tags: [
      "security",
      "random",
      "string",
      "token",
      "api-key",
      "secret",
      "salt",
      "nonce",
      "pattern",
      "mask",
      "csprng",
      "base62",
      "base64url",
      "hex",
      "entropy",
      "随机字符串",
      "随机令牌",
      "掩码模板",
      "密钥生成",
    ],
  },
  {
    id: "world-clock",
    icon: "time",
    name: "World Clock & Timezone",
    description:
      "Live global city clock board, day/night & working hours badges, automatic DST detection, 24h timeline scrubber, exact IANA conversion with DST gap/overlap handling, and one-click local/ISO-8601/Unix copy.",
    categoryId: "time-schedule",
    path: "/time/world-clock",
    status: "available",
    tags: [
      "time",
      "world-clock",
      "timezone",
      "dst",
      "utc",
      "iso8601",
      "unix",
      "meeting-planner",
      "世界时钟",
      "时区转换",
    ],
  },
  {
    id: "unix-timestamp",
    icon: "time",
    name: "Unix Timestamp Converter",
    description:
      "Convert strictly between Unix timestamps (seconds/milliseconds) and UTC/local ISO-8601 dates in single or multiline batch mode, with DST gap/overlap detection, CSV/JSON export, and World Clock linking.",
    categoryId: "time-schedule",
    path: "/tools/unix-timestamp",
    status: "available",
    tags: [
      "time",
      "unix",
      "timestamp",
      "batch",
      "epoch",
      "iso8601",
      "utc",
      "dst",
      "时间戳",
      "批量转换",
      "日期转换",
    ],
  },
  {
    id: "cron-parser",
    icon: "time",
    name: "Cron Expression Parser",
    description:
      "Parse and explain 5-field UNIX/Vixie and 6-field (seconds) Cron expressions locally with preset macros, bilingual natural-language summaries, timezone/DST-aware next-run previews, and in-memory linking to Timestamp & World Clock.",
    categoryId: "time-schedule",
    path: "/tools/cron-parser",
    status: "available",
    tags: [
      "time",
      "cron",
      "crontab",
      "schedule",
      "quartz",
      "spring",
      "timezone",
      "dst",
      "定时任务",
      "表达式解析",
    ],
  },
  {
    id: "date-diff",
    icon: "calendar-range",
    name: "Date Diff & Workday Calculator",
    description:
      "Calculate exact DST-free calendar day spans, week/month/year decompositions, weekday distributions, workdays with custom local holidays/makeup rules, business-day date offsetting, and stateless target-date countdowns with JSON/CSV export.",
    categoryId: "time-schedule",
    path: "/tools/date-diff",
    status: "available",
    tags: [
      "time",
      "date",
      "date-diff",
      "workday",
      "business-days",
      "calendar",
      "holiday",
      "makeup",
      "iso-week",
      "dst",
      "countdown",
      "deadline",
      "日期差",
      "工作日计算",
      "节假日",
      "调休",
      "日期推算",
      "目标倒计时",
      "倒计时",
    ],
  },
  {
    id: "iso8601-parser",
    icon: "calendar-clock",
    name: "ISO 8601 Parser",
    description:
      "Strictly parse and diagnose ISO 8601 & RFC 3339 strings purely in browser memory (zero Date.parse) with token anatomy, calendar/week/ordinal dates, sub-millisecond precision, floating-time IANA/DST resolution, Duration/Interval support, and batch JSON/CSV reports.",
    categoryId: "time-schedule",
    path: "/tools/iso8601-parser",
    status: "available",
    tags: [
      "time",
      "iso8601",
      "rfc3339",
      "date",
      "datetime",
      "duration",
      "interval",
      "week-date",
      "ordinal-date",
      "timezone",
      "dst",
      "batch",
      "ISO8601解析",
      "时间解析",
      "持续时间",
      "时间间隔",
    ],
  },
  {
    id: "date-formatter",
    icon: "calendar-check",
    name: "Date Formatter",
    description:
      "Format dates locally across Day.js/Moment, Unicode UTS #35, and strftime dialects with single-pass token anatomy, click-to-insert tokens, IANA timezone & multi-locale rendering, standard formats matrix (ISO/RFC/HTTP-date), native Intl builder & snippet generator, and batch JSON/CSV export.",
    categoryId: "time-schedule",
    path: "/tools/date-formatter",
    status: "available",
    tags: [
      "time",
      "date",
      "formatter",
      "format",
      "dayjs",
      "moment",
      "uts35",
      "strftime",
      "intl",
      "iso8601",
      "rfc2822",
      "http-date",
      "timezone",
      "locale",
      "batch",
      "日期格式化",
      "时间模板",
      "多语言",
    ],
  },
  {
    id: "regex-tester",
    icon: "regex",
    name: "Regular expression tester",
    description:
      "Pure local ECMAScript regex workbench with Web Worker ReDoS timeout protection, zero-XSS match highlighting, capture group anatomy, replace preview, split mode, syntax explanation, and interactive cheatsheet.",
    categoryId: "dev-test",
    path: "/tools/regex-tester",
    status: "available",
    tags: [
      "development",
      "regex",
      "regexp",
      "pattern",
      "match",
      "replace",
      "split",
      "capture-group",
      "redos",
      "正则",
      "正则表达式",
      "捕获组",
    ],
  },
  {
    id: "lorem-ipsum",
    icon: "lorem-ipsum",
    name: "Lorem Ipsum Generator",
    description:
      "Generate classic Latin, Chinese, or English placeholder text by paragraphs, sentences, or exact word counts purely in browser memory using self-hosted static corpora, with Plain Text, HTML <p>, and Markdown export.",
    categoryId: "dev-test",
    path: "/tools/lorem-ipsum",
    status: "available",
    tags: [
      "development",
      "lorem",
      "ipsum",
      "placeholder",
      "dummy-text",
      "typography",
      "paragraphs",
      "sentences",
      "words",
      "占位文本",
      "假文",
      "排版",
    ],
  },
  {
    id: "user-agent-parser",
    icon: "user-agent",
    name: "User-Agent Parser",
    description:
      "Parse HTTP User-Agent strings purely in browser memory using a self-hosted versioned rule engine to infer browser, rendering engine, OS, device, CPU architecture, bot/CLI signatures, and Chromium UA-Reduction caveats, with RFC 9110 token anatomy and batch log export.",
    categoryId: "dev-test",
    path: "/tools/user-agent-parser",
    status: "available",
    tags: [
      "development",
      "user-agent",
      "ua",
      "browser",
      "os",
      "device",
      "bot",
      "crawler",
      "client-hints",
      "http",
      "header",
      "User-Agent解析",
      "浏览器识别",
      "设备检测",
    ],
  },
  {
    id: "development-prompt-skill",
    icon: "image",
    name: "Prompt & Skill",
    description:
      "Manage reusable AI prompts and skills for software engineering.",
    categoryId: "dev-test",
    path: "/development/prompt-skill",
    status: "available",
    tags: ["prompts", "skills"],
  },
  {
    id: "api-client",
    icon: "send",
    name: "API Client",
    description:
      "Lightweight in-memory RESTful API client with Postman collection/environment import & export and report export.",
    categoryId: "dev-test",
    path: "/dev/api-client",
    status: "available",
    tags: ["api", "rest", "http", "postman", "curl"],
  },
  {
    id: "frontend-specs",
    icon: "layers",
    name: "Frontend Specs",
    description:
      "Living native HTML/CSS/JS interaction specs, UI components, and engineering mechanisms with isolated iframe theming and Design.md bridge.",
    categoryId: "dev-test",
    path: "/dev/frontend-specs",
    status: "available",
    tags: [
      "frontend",
      "specs",
      "components",
      "html",
      "css",
      "js",
      "a11y",
      "design-md",
    ],
  },
  {
    id: "design-prompt-skill",
    icon: "image",
    name: "Prompt & Skill",
    description:
      "Reusable prompts and skill definitions for image generation, editing, photography and automation.",
    categoryId: "design",
    path: "/design/prompt-skill",
    status: "available",
    tags: ["image", "prompts", "design"],
  },
  {
    id: "design-md",
    icon: "file-code",
    name: "Design.md Generator",
    description:
      "Record, manage, and generate standardized Design.md design system specifications.",
    categoryId: "design",
    path: "/design/design-md",
    status: "available",
    tags: ["design", "design-md", "DESIGN.md", "design-system", "markdown"],
  },
  {
    id: "color-palette",
    icon: "palette",
    name: "Color Palette",
    description:
      "Interactive color wheel, 2–8 swatch harmony generator, classic palettes & Pantone single colors, bidirectional converter (HEX/RGB/HSL/HSV/CMYK/OKLCH), Color Tray, 2x PNG export, and Gradient Studio bridge.",
    categoryId: "design",
    path: "/design/color-palette",
    status: "available",
    tags: [
      "color",
      "palette",
      "color-wheel",
      "pantone",
      "design",
      "color-converter",
      "converter",
      "hex",
      "rgb",
      "hsl",
      "hsv",
      "cmyk",
      "oklch",
      "色彩转换",
      "色轮",
    ],
  },
  {
    id: "gradient-studio",
    icon: "blend",
    name: "Gradient Studio",
    description:
      "Craft Basic, Mesh, native WebGL Aurora & Liquid shaders, and Gradient Text with 8 live scenes, Copy link, Copy for AI, CSS/Tailwind/React/GLSL/HTML export, 4K PNG, and native WebM video recording.",
    categoryId: "design",
    path: "/design/gradient-studio",
    status: "available",
    tags: [
      "gradient",
      "mesh-gradient",
      "aurora",
      "liquid",
      "webgl",
      "glsl",
      "noise",
      "grain",
      "gradient-text",
      "wallpaper",
      "webm",
      "html",
      "ai",
      "css",
      "tailwind",
      "react",
      "design",
      "渐变",
      "极光",
      "流体",
    ],
  },
  {
    id: "typography",
    icon: "type",
    name: "Typography",
    description:
      "Modular type scale & fluid CSS clamp() engine, zero-dependency CJK & Latin font stacks, 4 isolated live specimens with WCAG contrast checks, multi-format export, and Design.md / Frontend Specs bridge.",
    categoryId: "design",
    path: "/design/typography",
    status: "available",
    tags: [
      "typography",
      "type-scale",
      "clamp",
      "fluid-type",
      "cjk",
      "font-stack",
      "css-variables",
      "tailwind",
      "design-md",
      "design",
      "字体",
      "排版",
      "字阶",
    ],
  },
  {
    id: "font-studio",
    icon: "pen-tool",
    name: "Font Studio",
    description:
      "Inspect local TTF/OTF/WOFF/WOFF2 font files in memory: binary metadata & metrics, Variable Font axes & OpenType features, paginated CJK glyph map, vector outline & Bezier anchor inspector with SVG export, and Typography Lab handoff.",
    categoryId: "design",
    path: "/design/font-studio",
    status: "available",
    tags: [
      "font",
      "font-studio",
      "ttf",
      "otf",
      "woff",
      "woff2",
      "opentype",
      "variable-font",
      "glyph",
      "bezier",
      "svg",
      "design",
      "字体工坊",
      "字形",
      "矢量轮廓",
    ],
  },
  {
    id: "design-systems",
    icon: "layers",
    name: "Design Systems",
    description:
      "Browse and filter 91 design systems, UI component libraries, and headless primitives locally by Platform, Tech, and Features with risk warnings and one-click Markdown reference copy.",
    categoryId: "design",
    path: "/design/design-systems",
    status: "available",
    tags: [
      "design-systems",
      "design",
      "component-library",
      "ui-kit",
      "headless",
      "figma",
      "storybook",
      "github",
      "gitlab",
      "design-tokens",
      "设计系统",
      "组件库",
      "选型",
    ],
  },
  {
    id: "qr-code",
    icon: "qr-code",
    name: "QR Code Generator (Local)",
    description:
      "Generate ISO/IEC 18004 QR codes for text, URLs, and Wi-Fi networks purely in browser memory with L/M/Q/H error correction, scanability contrast & quiet-zone checks, and local PNG/SVG export.",
    categoryId: "design",
    path: "/tools/qr-code",
    status: "available",
    tags: [
      "qr",
      "qrcode",
      "qr-code",
      "wifi",
      "svg",
      "png",
      "utf8",
      "eci",
      "design",
      "二维码",
      "二维码生成",
    ],
  },
];
/*
 * Official resource verification dates are recorded in docs/resources.md.
 *
 * 官方资源核验日期记录在 docs/resources.md 中。
 */
/**
 * Legacy built-in external links seed the unified library and remain available to
 * compatibility consumers.
 * 旧内置外部链接用于初始化统一资源库，并继续提供给兼容消费者。
 */
export const resources: ExternalResource[] = [
  {
    id: "mdn",
    name: "MDN Web Docs",
    description:
      "Reference and guides for HTML, CSS, JavaScript, and Web APIs.",
    categoryId: "ext-learning",
    url: "https://developer.mozilla.org/en-US/",
  },
  {
    id: "caniuse",
    name: "Can I use",
    description: "Browser support tables for web platform features.",
    categoryId: "ext-dev",
    url: "https://caniuse.com/",
  },
  {
    id: "regex101",
    name: "regex101",
    description: "Build, test, and explain regular expressions.",
    categoryId: "ext-dev",
    url: "https://regex101.com/",
  },
  {
    id: "jsonlint",
    name: "JSONLint",
    description: "Validate and format JSON documents.",
    categoryId: "ext-data",
    url: "https://jsonlint.com/",
  },
  {
    id: "cyberchef",
    name: "CyberChef",
    description: "Explore recipes for encoding and data transformations.",
    categoryId: "ext-data",
    url: "https://gchq.github.io/CyberChef/",
  },
  {
    id: "squoosh",
    name: "Squoosh",
    description: "Compress images and compare output settings.",
    categoryId: "ext-design",
    url: "https://squoosh.app/",
  },
  {
    id: "svgomg",
    name: "SVGOMG",
    description: "Optimize SVG markup with a visual interface for SVGO.",
    categoryId: "ext-design",
    url: "https://jakearchibald.github.io/svgomg/",
  },
  {
    id: "photopea",
    name: "Photopea",
    description: "Edit images with a browser-based photo editor.",
    categoryId: "ext-design",
    url: "https://www.photopea.com/",
  },
  {
    id: "uiverse",
    name: "Uiverse",
    description: "Explore community-built UI elements and copy their code.",
    categoryId: "ext-design",
    url: "https://uiverse.io/",
  },
  {
    id: "excalidraw",
    name: "Excalidraw",
    description: "Sketch diagrams on a hand-drawn-style whiteboard.",
    categoryId: "ext-productivity",
    url: "https://excalidraw.com/",
  },
];
/**
 * Public repository destination used by the global footer.
 * 全局页脚使用的公开仓库地址。
 */
export const projectUrl = "https://github.com/songzezh/web-box";
/**
 * Validate unique IDs/order/paths, category references, status and URLs at module load.
 * Invalid input throws Error on the first failure; valid input returns void.
 *
 * 校验目录唯一性、工具分类关联、路径约定、状态与资源地址；模块加载时立即调用。
 * @param cs - Internal categories with unique order and nonnegative integer planned counts.
 *
 * 内部分类，顺序值需唯一，规划数量需为非负整数
 * @param ts - Registered tool metadata.
 *
 * 工具登记数据
 * @param rs - External resources; category checks use this module fixed category catalog.
 *
 * 外部资源；分类关联检查使用本模块的固定资源分类
 * @returns Void on success; the first invalid item throws Error and interrupts
 * initialization.
 *
 * 校验通过时无返回值；发现首个非法项时抛出 Error，阻止继续初始化
 */
export function validateRegistry(
  cs: ToolCategory[],
  ts: ToolDefinition[],
  rs: ExternalResource[],
) {
  const unique = (values: string[], label: string) => {
    if (new Set(values).size !== values.length)
      throw new Error(`Duplicate ${label}`);
  };
  unique(
    cs.map((c) => c.id),
    "category ID",
  );
  unique(
    cs.map((c) => String(c.order)),
    "category order",
  );
  unique(
    ts.map((t) => t.id),
    "tool ID",
  );
  unique(
    ts.map((t) => t.path),
    "tool path",
  );
  unique(
    rs.map((r) => r.id),
    "resource ID",
  );
  for (const c of cs) {
    if (!Number.isInteger(c.plannedToolCount) || c.plannedToolCount < 0)
      throw new Error("Invalid planned tool count: " + c.id);
  }
  const customToolPaths: Record<string, string> = {
    "design-prompt-skill": "/design/prompt-skill",
    "development-prompt-skill": "/development/prompt-skill",
    "design-md": "/design/design-md",
    "color-palette": "/design/color-palette",
    "gradient-studio": "/design/gradient-studio",
    typography: "/design/typography",
    "font-studio": "/design/font-studio",
    "design-systems": "/design/design-systems",
    "api-client": "/dev/api-client",
    "frontend-specs": "/dev/frontend-specs",
    "world-clock": "/time/world-clock",
  };
  for (const t of ts) {
    if (!cs.some((c) => c.id === t.categoryId))
      throw new Error(`Invalid category: ${t.categoryId}`);
    const expectedPath = customToolPaths[t.id] ?? `/tools/${t.id}`;
    if (t.path !== expectedPath)
      throw new Error(`Invalid tool path: ${t.path}`);
    if (!["available", "coming-soon"].includes(t.status))
      throw new Error(`Invalid status: ${t.id}`);
  }
  for (const r of rs) {
    if (!getResourceCategoryById(r.categoryId))
      throw new Error(`Invalid resource category: ${r.categoryId}`);
    if (!getSafeResourceUrl(r.url))
      throw new Error(`Invalid resource URL: ${r.id}`);
  }
}
validateRegistry(categories, tools, resources);
/**
 * Filter tools by exact category ID, retaining registration order; unknown categories
 * yield an empty array.
 *
 * 按分类精确筛选工具，保持登记顺序；未知分类返回空数组。
 */
export const getToolsByCategory = (id: string) =>
  tools.filter((t) => t.categoryId === id);
/**
 * Find a tool by stable ID; absent IDs yield undefined.
 *
 * 按稳定 ID 查找工具；不存在时返回 undefined。
 */
export const getToolById = (id: string) =>
  tools.find(
    (t) =>
      t.id ===
      (id === "prompt-skill" || id === "image-design-prompt-skill"
        ? "design-prompt-skill"
        : id === "color-converter"
          ? "color-palette"
          : id === "timezone-converter"
            ? "world-clock"
            : id === "html-formatter"
              ? "code-formatter"
              : id),
  );
/**
 * Find an internal category; absent IDs yield undefined.
 *
 * 查找内部分类；不存在时返回 undefined。
 */
export const getCategoryById = (id: string) =>
  categories.find((c) => c.id === id);
/**
 * Encode an ID into a canonical category route without checking existence.
 *
 * 生成规范分类路径；编码 ID 以避免分隔符改变路由层级，不校验 ID 是否存在。
 */
export const getCategoryPath = (id: string) => "/" + encodeURIComponent(id);
/**
 * Initialization-time statistics; planned counts come from category declarations rather
 * than implemented totals.
 *
 * 模块初始化时生成的目录统计快照；规划数量来自分类声明，非实际已实现工具数。
 */
export const statistics = {
  planned: categories.reduce(
    (total, category) => total + category.plannedToolCount,
    0,
  ),
  categories: categories.length,
  registered: tools.length,
  available: tools.filter((t) => t.status === "available").length,
  resources: resources.length,
};
