/**
 * @file MIME type static reference dataset (merged from T-52 into T-63):
 * versioned IANA media types supporting bidirectional lookup by file extension
 * (with or without leading dot) or MIME string. Local only, never sniffs remote resources.
 *
 * MIME 类型静态参考数据集（原 T-52 合并纳入 T-63）：
 * 基于 IANA 媒体类型注册表，支持按文件扩展名（含或不含前导点）与 MIME 字符串双向检索，
 * 纯本地静态查表，绝不嗅探或访问任何远程资源。
 */
import type { CommandEntry, CommandSubcategory } from "./types";

/**
 * Version identifier for the built-in static MIME type table.
 *
 * 内置静态 MIME 类型表的数据集版本标识。
 */
export const MIME_TYPE_DATASET_VERSION = "IANA-MediaTypes-2026.12";

/**
 * Functional subcategories within the MIME Types group.
 *
 * MIME 类型分组内的 6 大媒体类别，顺序决定页面展示与筛选次序。
 */
export const mimeTypeSubcategories: readonly CommandSubcategory[] = [
  {
    id: "mime-text",
    name: {
      en: "Text & Markup",
      zh: "文本与标记",
    },
  },
  {
    id: "mime-application",
    name: {
      en: "Application & Data",
      zh: "应用与数据",
    },
  },
  {
    id: "mime-image",
    name: {
      en: "Image",
      zh: "图像",
    },
  },
  {
    id: "mime-audio-video",
    name: {
      en: "Audio & Video",
      zh: "音频与视频",
    },
  },
  {
    id: "mime-font",
    name: {
      en: "Font",
      zh: "字体",
    },
  },
  {
    id: "mime-document-archive",
    name: {
      en: "Document & Archive",
      zh: "文档与归档",
    },
  },
] as const;

interface MimeTypeSpec {
  id: string;
  mime: string;
  subcategory:
    | "mime-text"
    | "mime-application"
    | "mime-image"
    | "mime-audio-video"
    | "mime-font"
    | "mime-document-archive";
  extensions: string[];
  enLabel: string;
  zhLabel: string;
  enDesc: string;
  zhDesc: string;
  enNotes: string;
  zhNotes: string;
  keywords: string[];
  headerExample?: string;
}

const MIME_TYPE_SPECS: readonly MimeTypeSpec[] = [
  // 1. Text & Markup (10)
  {
    id: "mime-text-plain",
    mime: "text/plain",
    subcategory: "mime-text",
    extensions: ["txt", "text", "log", "ini", "conf"],
    enLabel: "Plain Text",
    zhLabel: "纯文本",
    enDesc:
      "Unformatted plain text; browsers render it directly without HTML parsing.",
    zhDesc: "无格式纯文本文件；浏览器直接展示原文而不按 HTML 解析。",
    enNotes: "Include charset=utf-8 when serving non-ASCII text.",
    zhNotes: "包含中文或非 ASCII 字符时建议显式指定 charset=utf-8。",
    keywords: ["plain", "text", "log", "纯文本", "日志", "文本"],
    headerExample: "Content-Type: text/plain; charset=utf-8",
  },
  {
    id: "mime-text-html",
    mime: "text/html",
    subcategory: "mime-text",
    extensions: ["html", "htm"],
    enLabel: "HTML Document",
    zhLabel: "HTML 网页",
    enDesc:
      "HyperText Markup Language document parsed and rendered by browsers.",
    zhDesc: "超文本标记语言文档，由浏览器解析并渲染为网页。",
    enNotes: "Recommended with charset=utf-8 to prevent encoding sniffing.",
    zhNotes: "建议附带 charset=utf-8 避免字符集嗅探与乱码。",
    keywords: ["html", "webpage", "markup", "网页", "超文本"],
    headerExample: "Content-Type: text/html; charset=utf-8",
  },
  {
    id: "mime-text-css",
    mime: "text/css",
    subcategory: "mime-text",
    extensions: ["css"],
    enLabel: "CSS Stylesheet",
    zhLabel: "CSS 样式表",
    enDesc:
      "Cascading Style Sheets file; strict MIME checking requires text/css for linked stylesheets.",
    zhDesc: "层叠样式表文件；现代浏览器严格模式下要求外部样式表返回 text/css。",
    enNotes: "Paired with X-Content-Type-Options: nosniff for security.",
    zhNotes: "配合 X-Content-Type-Options: nosniff 使用可防 MIME 嗅探。",
    keywords: ["css", "stylesheet", "style", "样式表"],
    headerExample: "Content-Type: text/css; charset=utf-8",
  },
  {
    id: "mime-text-javascript",
    mime: "text/javascript",
    subcategory: "mime-text",
    extensions: ["js", "mjs", "cjs"],
    enLabel: "JavaScript",
    zhLabel: "JavaScript 脚本",
    enDesc:
      "Standard IANA media type for JavaScript and ES modules (RFC 9239 supersedes application/javascript).",
    zhDesc:
      "RFC 9239 规定的 JavaScript 与 ES Module 标准媒体类型（已取代旧的 application/javascript）。",
    enNotes: 'Required for <script type="module"> and Web Workers.',
    zhNotes:
      'ES Module（<script type="module">）与 Web Worker 必须使用有效 JS MIME 类型。',
    keywords: [
      "javascript",
      "esmodule",
      "esm",
      "script",
      "application/javascript",
      "脚本",
    ],
    headerExample: "Content-Type: text/javascript; charset=utf-8",
  },
  {
    id: "mime-text-csv",
    mime: "text/csv",
    subcategory: "mime-text",
    extensions: ["csv"],
    enLabel: "CSV Spreadsheet",
    zhLabel: "CSV 逗号分隔值",
    enDesc: "Comma-Separated Values tabular text format defined by RFC 4180.",
    zhDesc: "符合 RFC 4180 的逗号分隔表格文本格式。",
    enNotes:
      "Optional header=present parameter; UTF-8 BOM is sometimes added for Excel.",
    zhNotes: "可选 header=present 参数；面向 Excel 导出时常带 UTF-8 BOM。",
    keywords: ["csv", "table", "spreadsheet", "表格", "导出"],
    headerExample: "Content-Type: text/csv; charset=utf-8",
  },
  {
    id: "mime-text-markdown",
    mime: "text/markdown",
    subcategory: "mime-text",
    extensions: ["md", "markdown"],
    enLabel: "Markdown",
    zhLabel: "Markdown 文档",
    enDesc: "Lightweight Markdown plain-text formatting syntax (RFC 7763).",
    zhDesc: "RFC 7763 定义的轻量级 Markdown 标记文本。",
    enNotes: "Always specify charset=utf-8.",
    zhNotes: "建议显式附带 charset=utf-8。",
    keywords: ["markdown", "md", "doc", "文档"],
    headerExample: "Content-Type: text/markdown; charset=utf-8",
  },
  {
    id: "mime-text-xml",
    mime: "text/xml",
    subcategory: "mime-text",
    extensions: ["xml"],
    enLabel: "XML (Human-Readable Text)",
    zhLabel: "XML 文本（可读）",
    enDesc:
      "XML document treated as human-readable text; see also application/xml for machine-oriented XML.",
    zhDesc:
      "偏人类可读场景的 XML 文本类型（机器接口通常优先使用 application/xml，二者均映射 .xml）。",
    enNotes: "One-to-many with application/xml for .xml extension (RFC 7303).",
    zhNotes: "与 application/xml 共同对应 .xml 扩展名（RFC 7303）。",
    keywords: ["xml", "soap", "rss", "标记语言"],
    headerExample: "Content-Type: text/xml; charset=utf-8",
  },
  {
    id: "mime-text-event-stream",
    mime: "text/event-stream",
    subcategory: "mime-text",
    extensions: ["sse"],
    enLabel: "Server-Sent Events (SSE)",
    zhLabel: "服务端推送事件流（SSE）",
    enDesc:
      "Streaming UTF-8 event format consumed by the browser EventSource API (common in AI streaming).",
    zhDesc: "浏览器 EventSource 与流式 AI 接口使用的服务端单向事件推送流格式。",
    enNotes:
      "Usually paired with Cache-Control: no-cache and Connection: keep-alive.",
    zhNotes: "通常配合 Cache-Control: no-cache 使用，禁用代理缓冲。",
    keywords: ["sse", "stream", "eventsource", "ai", "流式", "事件流"],
    headerExample: "Content-Type: text/event-stream; charset=utf-8",
  },
  {
    id: "mime-text-calendar",
    mime: "text/calendar",
    subcategory: "mime-text",
    extensions: ["ics", "ical"],
    enLabel: "iCalendar",
    zhLabel: "iCalendar 日历事件",
    enDesc:
      "Standard calendar invitation and schedule exchange format (RFC 5545).",
    zhDesc: "RFC 5545 定义的标准日历日程与会议邀请交换格式。",
    enNotes: "Recognized by Apple Calendar, Outlook, and Google Calendar.",
    zhNotes: "主流日历客户端与邮件系统均可直接识别导入。",
    keywords: ["calendar", "ics", "ical", "schedule", "日历", "日程"],
    headerExample: "Content-Type: text/calendar; charset=utf-8",
  },
  {
    id: "mime-text-vtt",
    mime: "text/vtt",
    subcategory: "mime-text",
    extensions: ["vtt"],
    enLabel: "WebVTT Subtitles",
    zhLabel: "WebVTT 视频字幕",
    enDesc:
      "Web Video Text Tracks format used by HTML5 <track> captions and subtitles.",
    zhDesc: "HTML5 <track> 标签使用的网页视频字幕与时间轴文本格式。",
    enNotes: "UTF-8 encoded; must start with WEBVTT header line.",
    zhNotes: "固定 UTF-8 编码，文件首行需为 WEBVTT。",
    keywords: ["vtt", "webvtt", "subtitle", "captions", "字幕"],
    headerExample: "Content-Type: text/vtt; charset=utf-8",
  },

  // 2. Application & Data (12)
  {
    id: "mime-application-json",
    mime: "application/json",
    subcategory: "mime-application",
    extensions: ["json", "map"],
    enLabel: "JSON",
    zhLabel: "JSON 数据",
    enDesc:
      "JavaScript Object Notation structured data exchange format (RFC 8259).",
    zhDesc:
      "RFC 8259 定义的轻量级 JSON 结构化数据交换格式，REST API 最常用媒体类型。",
    enNotes:
      "Default encoding is UTF-8; charset parameter is unnecessary per RFC 8259.",
    zhNotes: "RFC 8259 规定默认使用 UTF-8，无需额外附带 charset 参数。",
    keywords: ["json", "api", "rest", "sourcemap", "数据", "接口"],
    headerExample: "Content-Type: application/json",
  },
  {
    id: "mime-application-ld-json",
    mime: "application/ld+json",
    subcategory: "mime-application",
    extensions: ["jsonld"],
    enLabel: "JSON-LD (Linked Data)",
    zhLabel: "JSON-LD 关联数据",
    enDesc:
      "JSON-based Linked Data format widely used for Schema.org SEO structured metadata.",
    zhDesc:
      "基于 JSON 的关联数据格式，常用于网页 Schema.org 结构化 SEO 元数据。",
    enNotes: 'Often embedded inside <script type="application/ld+json">.',
    zhNotes: '常嵌入网页 <script type="application/ld+json"> 标签中。',
    keywords: ["jsonld", "seo", "schema", "linked-data", "结构化数据"],
    headerExample: "Content-Type: application/ld+json",
  },
  {
    id: "mime-application-x-ndjson",
    mime: "application/x-ndjson",
    subcategory: "mime-application",
    extensions: ["ndjson", "jsonl"],
    enLabel: "NDJSON / JSON Lines",
    zhLabel: "NDJSON / JSON Lines",
    enDesc:
      "Newline-Delimited JSON where each line is a valid JSON value, ideal for logs and streaming.",
    zhDesc: "按换行分隔的逐行 JSON 格式，适用于日志流、大数据导入与流式响应。",
    enNotes:
      "Also seen as application/jsonl or application/json-seq in some ecosystems.",
    zhNotes: "部分生态亦写作 application/jsonl，每行独立合法 JSON。",
    keywords: ["ndjson", "jsonl", "stream", "logs", "逐行json", "日志流"],
    headerExample: "Content-Type: application/x-ndjson",
  },
  {
    id: "mime-application-xml",
    mime: "application/xml",
    subcategory: "mime-application",
    extensions: ["xml", "xsd", "xsl"],
    enLabel: "XML (Application Data)",
    zhLabel: "XML 应用数据",
    enDesc:
      "Preferred IANA media type for machine-readable XML payloads and configuration files (RFC 7303).",
    zhDesc: "RFC 7303 推荐用于机器可读 XML 接口报文与配置文件的标准类型。",
    enNotes: "One-to-many with text/xml for .xml extension.",
    zhNotes: "与 text/xml 共同对应 .xml 扩展名。",
    keywords: ["xml", "xsd", "xsl", "soap", "配置文件"],
    headerExample: "Content-Type: application/xml",
  },
  {
    id: "mime-application-yaml",
    mime: "application/yaml",
    subcategory: "mime-application",
    extensions: ["yaml", "yml"],
    enLabel: "YAML",
    zhLabel: "YAML 配置数据",
    enDesc:
      "Official IANA media type for YAML documents (RFC 9512, superseding text/yaml and application/x-yaml).",
    zhDesc:
      "RFC 9512 正式注册的 YAML 标准媒体类型（取代旧的 text/yaml 与 application/x-yaml）。",
    enNotes: "Always UTF-8 encoded per RFC 9512.",
    zhNotes: "广泛用于 Kubernetes、CI/CD、OpenAPI 与配置文件。",
    keywords: ["yaml", "yml", "openapi", "k8s", "config", "text/yaml", "配置"],
    headerExample: "Content-Type: application/yaml",
  },
  {
    id: "mime-application-form-urlencoded",
    mime: "application/x-www-form-urlencoded",
    subcategory: "mime-application",
    extensions: ["urlencoded"],
    enLabel: "URL-Encoded Form",
    zhLabel: "URL 编码表单",
    enDesc:
      "Default HTML form submission and OAuth 2.0 token endpoint format encoding key=value pairs.",
    zhDesc:
      "HTML 表单默认提交格式及 OAuth 2.0 令牌接口使用的 key=value 百分号编码格式。",
    enNotes:
      "Spaces encode as + or %20; not suitable for large binary file uploads.",
    zhNotes:
      "适合短文本键值对提交，不适合二进制文件上传（文件上传请用 multipart/form-data）。",
    keywords: ["form", "urlencoded", "oauth", "post", "表单", "键值对"],
    headerExample: "Content-Type: application/x-www-form-urlencoded",
  },
  {
    id: "mime-multipart-form-data",
    mime: "multipart/form-data",
    subcategory: "mime-application",
    extensions: ["formdata"],
    enLabel: "Multipart Form Data",
    zhLabel: "多部分表单数据（文件上传）",
    enDesc:
      "Boundary-delimited multipart payload used for uploading binary files alongside form fields.",
    zhDesc:
      "使用 boundary 分隔多段内容的表单格式，用于同时提交表单字段与二进制文件上传。",
    enNotes:
      "Let fetch/FormData generate the boundary parameter automatically.",
    zhNotes:
      "在浏览器中使用 FormData 发起请求时切勿手动写死 Content-Type，应由浏览器自动生成 boundary。",
    keywords: [
      "multipart",
      "upload",
      "file",
      "formdata",
      "boundary",
      "文件上传",
      "表单",
    ],
    headerExample:
      "Content-Type: multipart/form-data; boundary=----WebKitFormBoundary",
  },
  {
    id: "mime-application-octet-stream",
    mime: "application/octet-stream",
    subcategory: "mime-application",
    extensions: ["bin", "exe", "dll", "so", "dmg", "iso"],
    enLabel: "Binary Octet Stream",
    zhLabel: "通用二进制流",
    enDesc:
      "Arbitrary unknown binary data; browsers typically prompt to download rather than render inline.",
    zhDesc:
      "未知或通用的任意二进制字节流；浏览器通常触发文件下载而非内联预览。",
    enNotes:
      'Pair with Content-Disposition: attachment; filename="..." for downloads.',
    zhNotes: "下载接口常配合 Content-Disposition: attachment 指定保存文件名。",
    keywords: ["binary", "download", "stream", "bin", "exe", "二进制", "下载"],
    headerExample: "Content-Type: application/octet-stream",
  },
  {
    id: "mime-application-wasm",
    mime: "application/wasm",
    subcategory: "mime-application",
    extensions: ["wasm"],
    enLabel: "WebAssembly Binary",
    zhLabel: "WebAssembly 二进制模块",
    enDesc:
      "Binary WebAssembly module; required by WebAssembly.instantiateStreaming() in browsers.",
    zhDesc:
      "WebAssembly 编译产物；浏览器 WebAssembly.instantiateStreaming() 强制要求返回此 MIME 类型。",
    enNotes:
      "Must be served accurately on static hosts for streaming compilation.",
    zhNotes: "静态托管与 CDN 必须正确配置此类型以启用流式编译。",
    keywords: ["wasm", "webassembly", "binary", "模块"],
    headerExample: "Content-Type: application/wasm",
  },
  {
    id: "mime-application-problem-json",
    mime: "application/problem+json",
    subcategory: "mime-application",
    extensions: ["problem.json"],
    enLabel: "HTTP Problem Details (JSON)",
    zhLabel: "HTTP 错误详情（RFC 9457）",
    enDesc:
      "Standardized machine-readable error response format containing type, title, status, and detail (RFC 9457).",
    zhDesc:
      "RFC 9457（原 RFC 7807）定义的标准 REST API 错误响应 JSON 格式（含 type/title/status/detail）。",
    enNotes: "Recommended for consistent 4xx/5xx error bodies across APIs.",
    zhNotes: "推荐用于统一规范 4xx/5xx 接口错误响应结构。",
    keywords: ["problem", "error", "rfc9457", "rfc7807", "api", "错误响应"],
    headerExample: "Content-Type: application/problem+json",
  },
  {
    id: "mime-application-graphql",
    mime: "application/graphql",
    subcategory: "mime-application",
    extensions: ["graphql", "gql"],
    enLabel: "GraphQL Query",
    zhLabel: "GraphQL 查询语句",
    enDesc:
      "Raw GraphQL query document sent directly as the HTTP request body.",
    zhDesc: "将原始 GraphQL 查询语句直接作为请求体发送时使用的媒体类型。",
    enNotes:
      "Most GraphQL HTTP clients wrap queries in application/json; responses use application/graphql-response+json or application/json.",
    zhNotes: "多数客户端也会封装为 application/json 发送。",
    keywords: ["graphql", "gql", "api", "query", "查询"],
    headerExample: "Content-Type: application/graphql",
  },
  {
    id: "mime-application-jwt",
    mime: "application/jwt",
    subcategory: "mime-application",
    extensions: ["jwt"],
    enLabel: "JSON Web Token (JWT)",
    zhLabel: "JSON Web Token 令牌",
    enDesc:
      "Compact URL-safe signed or encrypted claims token format defined by RFC 7519.",
    zhDesc:
      "RFC 7519 定义的紧凑型签名/加密令牌格式（Header.Payload.Signature）。",
    enNotes:
      "Commonly transmitted in Authorization: Bearer headers as well as MIME bodies.",
    zhNotes: "常通过 Authorization: Bearer 头传输，亦可用作独立报文类型。",
    keywords: ["jwt", "token", "auth", "rfc7519", "令牌", "鉴权"],
    headerExample: "Content-Type: application/jwt",
  },

  // 3. Image (9)
  {
    id: "mime-image-png",
    mime: "image/png",
    subcategory: "mime-image",
    extensions: ["png"],
    enLabel: "PNG Image",
    zhLabel: "PNG 无损图像",
    enDesc:
      "Portable Network Graphics lossless bitmap format supporting alpha transparency.",
    zhDesc: "支持透明通道的无损位图图像格式，适合图标、截图与 UI 素材。",
    enNotes: "Universal browser support.",
    zhNotes: "全平台浏览器原生支持。",
    keywords: [
      "png",
      "image",
      "lossless",
      "transparent",
      "图片",
      "无损",
      "透明",
    ],
    headerExample: "Content-Type: image/png",
  },
  {
    id: "mime-image-jpeg",
    mime: "image/jpeg",
    subcategory: "mime-image",
    extensions: ["jpg", "jpeg", "jfif"],
    enLabel: "JPEG Image",
    zhLabel: "JPEG / JPG 照片图像",
    enDesc: "Lossy compressed raster image format widely used for photography.",
    zhDesc: "有损压缩光栅图像格式，广泛用于照片与复杂色彩图片。",
    enNotes: "Does not support transparency; maps to both .jpg and .jpeg.",
    zhNotes: "不支持透明通道；同时对应 .jpg 与 .jpeg 扩展名。",
    keywords: ["jpg", "jpeg", "photo", "image", "图片", "照片"],
    headerExample: "Content-Type: image/jpeg",
  },
  {
    id: "mime-image-gif",
    mime: "image/gif",
    subcategory: "mime-image",
    extensions: ["gif"],
    enLabel: "GIF Image",
    zhLabel: "GIF 动图 / 索引色图像",
    enDesc:
      "Graphics Interchange Format supporting 256-color palettes and frame animation.",
    zhDesc: "支持 256 色调色板与多帧动画的图像格式。",
    enNotes: "Consider WebP or MP4/WebM for smaller animated assets.",
    zhNotes: "大尺寸动图建议优先考虑 WebP 或视频格式以减小体积。",
    keywords: ["gif", "animation", "image", "动图", "图片"],
    headerExample: "Content-Type: image/gif",
  },
  {
    id: "mime-image-webp",
    mime: "image/webp",
    subcategory: "mime-image",
    extensions: ["webp"],
    enLabel: "WebP Image",
    zhLabel: "WebP 现代图像",
    enDesc:
      "Modern web image format supporting both lossy and lossless compression, alpha transparency, and animation.",
    zhDesc:
      "现代 Web 图像格式，同时支持有损/无损压缩、透明通道与动图，体积通常小于 PNG/JPEG。",
    enNotes: "Broadly supported across modern browsers.",
    zhNotes: "现代桌面与移动端浏览器已全面支持。",
    keywords: ["webp", "image", "modern", "图片", "压缩"],
    headerExample: "Content-Type: image/webp",
  },
  {
    id: "mime-image-svg-xml",
    mime: "image/svg+xml",
    subcategory: "mime-image",
    extensions: ["svg", "svgz"],
    enLabel: "SVG Vector Graphic",
    zhLabel: "SVG 矢量图形",
    enDesc:
      "Scalable Vector Graphics XML format; scales crisply to any resolution.",
    zhDesc: "基于 XML 的可缩放矢量图形格式，任意缩放不失真，适合图标与插画。",
    enNotes:
      "Untrusted SVG can contain scripts; sanitize or serve with restrictive CSP.",
    zhNotes: "注意不可信来源的 SVG 可能包含脚本，需净化处理或配合 CSP 隔离。",
    keywords: ["svg", "vector", "icon", "xml", "矢量图", "图标"],
    headerExample: "Content-Type: image/svg+xml",
  },
  {
    id: "mime-image-avif",
    mime: "image/avif",
    subcategory: "mime-image",
    extensions: ["avif"],
    enLabel: "AVIF Image",
    zhLabel: "AVIF 高压缩图像",
    enDesc:
      "AV1 Image File Format offering superior compression efficiency, HDR, and transparency.",
    zhDesc:
      "基于 AV1 编码的新一代图像格式，压缩率高于 WebP/JPEG 且支持 HDR 与透明通道。",
    enNotes:
      "Commonly negotiated via Accept: image/avif or <picture> fallback.",
    zhNotes: "常通过 <picture> 或 CDN 按 Accept 头渐进增强下发。",
    keywords: ["avif", "av1", "hdr", "image", "图片", "高压缩"],
    headerExample: "Content-Type: image/avif",
  },
  {
    id: "mime-image-x-icon",
    mime: "image/x-icon",
    subcategory: "mime-image",
    extensions: ["ico"],
    enLabel: "ICO Favicon",
    zhLabel: "ICO 网站图标",
    enDesc:
      "Windows icon container format commonly used for browser favicons (also registered as image/vnd.microsoft.icon).",
    zhDesc:
      "常见于浏览器 favicon.ico 的多尺寸图标容器格式（IANA 亦注册为 image/vnd.microsoft.icon）。",
    enNotes: "Legacy and widely accepted MIME type for /favicon.ico.",
    zhNotes: "浏览器兼容性最广泛的 favicon 媒体类型。",
    keywords: [
      "ico",
      "favicon",
      "icon",
      "image/vnd.microsoft.icon",
      "图标",
      "网站图标",
    ],
    headerExample: "Content-Type: image/x-icon",
  },
  {
    id: "mime-image-bmp",
    mime: "image/bmp",
    subcategory: "mime-image",
    extensions: ["bmp"],
    enLabel: "BMP Bitmap",
    zhLabel: "BMP 位图",
    enDesc:
      "Uncompressed or minimally compressed Windows Bitmap raster image format.",
    zhDesc: "未压缩或轻度压缩的 Windows 位图格式，文件体积较大。",
    enNotes: "Convert to PNG/WebP before publishing on the web.",
    zhNotes: "Web 发布场景建议转换为 PNG 或 WebP。",
    keywords: ["bmp", "bitmap", "image", "位图", "图片"],
    headerExample: "Content-Type: image/bmp",
  },
  {
    id: "mime-image-tiff",
    mime: "image/tiff",
    subcategory: "mime-image",
    extensions: ["tif", "tiff"],
    enLabel: "TIFF Image",
    zhLabel: "TIFF 印刷/扫描图像",
    enDesc:
      "Tagged Image File Format used in publishing, scanning, and high-bit-depth imaging.",
    zhDesc: "常用于印刷排版、文档扫描与高色深影像处理的标签图像格式。",
    enNotes: "Not natively rendered in most browsers except Safari.",
    zhNotes: "除 Safari 外多数浏览器不直接内联渲染。",
    keywords: ["tif", "tiff", "print", "scan", "印刷", "扫描"],
    headerExample: "Content-Type: image/tiff",
  },

  // 4. Audio & Video (10)
  {
    id: "mime-audio-mpeg",
    mime: "audio/mpeg",
    subcategory: "mime-audio-video",
    extensions: ["mp3"],
    enLabel: "MP3 Audio",
    zhLabel: "MP3 音频",
    enDesc:
      "MPEG-1/2 Audio Layer III widely supported across all browsers and audio players.",
    zhDesc: "最普及的有损压缩音频格式，全平台浏览器与播放器原生支持。",
    enNotes: "Supports HTTP Range requests (206 Partial Content) for seeking.",
    zhNotes: "支持 HTTP Range 范围请求（206）实现进度条拖拽。",
    keywords: ["mp3", "audio", "music", "音频", "音乐"],
    headerExample: "Content-Type: audio/mpeg",
  },
  {
    id: "mime-audio-wav",
    mime: "audio/wav",
    subcategory: "mime-audio-video",
    extensions: ["wav"],
    enLabel: "WAV Audio",
    zhLabel: "WAV 无损波形音频",
    enDesc:
      "Waveform Audio File Format typically carrying uncompressed PCM audio.",
    zhDesc: "通常封装未压缩 PCM 数据的无损波形音频格式。",
    enNotes: "Also seen as audio/x-wav in older servers.",
    zhNotes: "旧版服务端亦可能使用 audio/x-wav。",
    keywords: ["wav", "pcm", "audio", "lossless", "音频", "无损"],
    headerExample: "Content-Type: audio/wav",
  },
  {
    id: "mime-audio-ogg",
    mime: "audio/ogg",
    subcategory: "mime-audio-video",
    extensions: ["ogg", "oga", "opus"],
    enLabel: "Ogg / Opus Audio",
    zhLabel: "Ogg / Opus 音频",
    enDesc: "Open-source Ogg container for Vorbis or Opus audio streams.",
    zhDesc: "开源 Ogg 容器封装的 Vorbis 或 Opus 音频流。",
    enNotes: "Opus offers low-latency voice and music compression.",
    zhNotes: "Opus 编码常用于低延迟语音与 WebRTC。",
    keywords: ["ogg", "opus", "vorbis", "audio", "音频"],
    headerExample: "Content-Type: audio/ogg",
  },
  {
    id: "mime-audio-webm",
    mime: "audio/webm",
    subcategory: "mime-audio-video",
    extensions: ["weba"],
    enLabel: "WebM Audio",
    zhLabel: "WebM 音频",
    enDesc: "Open WebM container carrying Opus or Vorbis audio tracks.",
    zhDesc:
      "开源 WebM 容器封装的纯音频流（常由浏览器 MediaRecorder 录制输出）。",
    enNotes: "Frequently produced by browser MediaRecorder API.",
    zhNotes: "浏览器 MediaRecorder 录音接口常见输出格式。",
    keywords: ["webm", "weba", "audio", "mediarecorder", "音频", "录音"],
    headerExample: "Content-Type: audio/webm",
  },
  {
    id: "mime-audio-flac",
    mime: "audio/flac",
    subcategory: "mime-audio-video",
    extensions: ["flac"],
    enLabel: "FLAC Lossless Audio",
    zhLabel: "FLAC 无损音频",
    enDesc:
      "Free Lossless Audio Codec preserving bit-exact audio with smaller size than WAV.",
    zhDesc: "开源无损压缩音频格式，无损还原音质且体积小于 WAV。",
    enNotes: "Supported in modern Chromium, Firefox, and Safari.",
    zhNotes: "现代主流浏览器已原生支持播放。",
    keywords: ["flac", "lossless", "audio", "无损音频"],
    headerExample: "Content-Type: audio/flac",
  },
  {
    id: "mime-audio-mp4",
    mime: "audio/mp4",
    subcategory: "mime-audio-video",
    extensions: ["m4a", "mp4a"],
    enLabel: "M4A / AAC Audio",
    zhLabel: "M4A / AAC 音频",
    enDesc: "MPEG-4 audio container typically encoded with AAC.",
    zhDesc: "基于 MPEG-4 容器的纯音频格式（通常采用 AAC 编码）。",
    enNotes: "Widely supported on iOS, macOS, and web browsers.",
    zhNotes: "在 Apple 生态及现代浏览器中兼容性极佳。",
    keywords: ["m4a", "aac", "audio", "mp4", "音频"],
    headerExample: "Content-Type: audio/mp4",
  },
  {
    id: "mime-video-mp4",
    mime: "video/mp4",
    subcategory: "mime-audio-video",
    extensions: ["mp4", "m4v"],
    enLabel: "MP4 Video",
    zhLabel: "MP4 视频",
    enDesc:
      "MPEG-4 Part 14 multimedia container (commonly H.264/H.265/AV1 + AAC).",
    zhDesc:
      "最通用的 MPEG-4 视频容器格式（常见 H.264/H.265/AV1 编码），全平台浏览器支持。",
    enNotes: "Enable Range requests (Accept-Ranges: bytes) for smooth seeking.",
    zhNotes: "服务端开启 Accept-Ranges: bytes 可支持边下边播与进度跳转。",
    keywords: ["mp4", "video", "h264", "av1", "视频"],
    headerExample: "Content-Type: video/mp4",
  },
  {
    id: "mime-video-webm",
    mime: "video/webm",
    subcategory: "mime-audio-video",
    extensions: ["webm"],
    enLabel: "WebM Video",
    zhLabel: "WebM 视频",
    enDesc:
      "Open royalty-free web video container using VP8, VP9, or AV1 codecs.",
    zhDesc:
      "开源免版税 Web 视频容器（采用 VP8/VP9/AV1 编码），适合网页背景视频与录屏。",
    enNotes: "Supports alpha channel transparency in VP9.",
    zhNotes: "VP9 编码下支持透明背景视频。",
    keywords: ["webm", "vp9", "av1", "video", "视频"],
    headerExample: "Content-Type: video/webm",
  },
  {
    id: "mime-video-ogg",
    mime: "video/ogg",
    subcategory: "mime-audio-video",
    extensions: ["ogv"],
    enLabel: "Ogg Video",
    zhLabel: "Ogg 视频",
    enDesc: "Open-source Ogg container for Theora video streams.",
    zhDesc: "开源 Ogg 容器封装的 Theora 视频流。",
    enNotes: "Largely superseded by WebM and MP4 on the modern web.",
    zhNotes: "现代 Web 场景多已被 MP4 与 WebM 替代。",
    keywords: ["ogv", "ogg", "theora", "video", "视频"],
    headerExample: "Content-Type: video/ogg",
  },
  {
    id: "mime-hls-m3u8",
    mime: "application/vnd.apple.mpegurl",
    subcategory: "mime-audio-video",
    extensions: ["m3u8"],
    enLabel: "HLS Playlist (.m3u8)",
    zhLabel: "HLS 流媒体播放列表（.m3u8）",
    enDesc:
      "HTTP Live Streaming manifest playlist referencing adaptive bitrate media segments.",
    zhDesc: "HTTP Live Streaming（HLS）自适应码率流媒体索引清单文件。",
    enNotes: "Native in Safari; played via hls.js in Chromium/Firefox.",
    zhNotes: "Safari 原生支持，其他浏览器通常结合 hls.js 播放。",
    keywords: ["m3u8", "hls", "live", "stream", "video", "直播", "流媒体"],
    headerExample: "Content-Type: application/vnd.apple.mpegurl",
  },

  // 5. Font (5)
  {
    id: "mime-font-woff2",
    mime: "font/woff2",
    subcategory: "mime-font",
    extensions: ["woff2"],
    enLabel: "WOFF2 Web Font",
    zhLabel: "WOFF2 网页字体",
    enDesc:
      "Web Open Font Format 2.0 using Brotli compression; recommended primary web font format.",
    zhDesc: "采用 Brotli 压缩的新一代 Web 开放字体格式，当前网页字体首选。",
    enNotes:
      "Serve with Access-Control-Allow-Origin when hosted on a separate CDN origin.",
    zhNotes:
      "跨源 CDN 加载字体时必须配置正确的 CORS（Access-Control-Allow-Origin）响应头。",
    keywords: ["woff2", "font", "webfont", "字体", "网页字体"],
    headerExample: "Content-Type: font/woff2",
  },
  {
    id: "mime-font-woff",
    mime: "font/woff",
    subcategory: "mime-font",
    extensions: ["woff"],
    enLabel: "WOFF Web Font",
    zhLabel: "WOFF 网页字体",
    enDesc:
      "Web Open Font Format 1.0 using zlib compression; legacy fallback for WOFF2.",
    zhDesc:
      "第一代 Web 开放字体格式（zlib 压缩），常作为 WOFF2 的兼容回退格式。",
    enNotes:
      "IANA standardized under font/woff (superseding application/font-woff).",
    zhNotes: "IANA 标准类型为 font/woff（取代旧的 application/font-woff）。",
    keywords: ["woff", "font", "webfont", "字体"],
    headerExample: "Content-Type: font/woff",
  },
  {
    id: "mime-font-ttf",
    mime: "font/ttf",
    subcategory: "mime-font",
    extensions: ["ttf"],
    enLabel: "TrueType Font",
    zhLabel: "TrueType 字体（TTF）",
    enDesc:
      "TrueType outline font format widely used on desktop operating systems.",
    zhDesc: "桌面系统广泛使用的 TrueType 矢量轮廓字体格式。",
    enNotes: "Prefer WOFF2 on the web for significantly smaller transfer size.",
    zhNotes: "网页端建议转换为 WOFF2 以大幅减小下载体积。",
    keywords: ["ttf", "truetype", "font", "字体"],
    headerExample: "Content-Type: font/ttf",
  },
  {
    id: "mime-font-otf",
    mime: "font/otf",
    subcategory: "mime-font",
    extensions: ["otf"],
    enLabel: "OpenType Font",
    zhLabel: "OpenType 字体（OTF）",
    enDesc:
      "OpenType font format supporting advanced typographic features and CFF outlines.",
    zhDesc: "支持高级排版特性（连字、变体等）的 OpenType 字体格式。",
    enNotes: "Registered under RFC 8081.",
    zhNotes: "由 RFC 8081 注册为标准字体媒体类型。",
    keywords: ["otf", "opentype", "font", "字体"],
    headerExample: "Content-Type: font/otf",
  },
  {
    id: "mime-font-eot",
    mime: "application/vnd.ms-fontobject",
    subcategory: "mime-font",
    extensions: ["eot"],
    enLabel: "Embedded OpenType (EOT)",
    zhLabel: "EOT 嵌入式字体（旧版 IE）",
    enDesc:
      "Legacy Microsoft Embedded OpenType font format used only by older Internet Explorer versions.",
    zhDesc: "微软旧版 Internet Explorer 专用的嵌入式字体格式。",
    enNotes: "Generally unnecessary for modern evergreen browser targets.",
    zhNotes: "现代浏览器项目通常无需再提供此格式。",
    keywords: ["eot", "font", "ie", "legacy", "字体"],
    headerExample: "Content-Type: application/vnd.ms-fontobject",
  },

  // 6. Document & Archive (12)
  {
    id: "mime-application-pdf",
    mime: "application/pdf",
    subcategory: "mime-document-archive",
    extensions: ["pdf"],
    enLabel: "PDF Document",
    zhLabel: "PDF 便携文档",
    enDesc:
      "Portable Document Format rendered natively by most desktop browsers.",
    zhDesc: "便携式文档格式，主流桌面浏览器支持内联预览或下载保存。",
    enNotes:
      "Use Content-Disposition: inline to preview or attachment to force download.",
    zhNotes:
      "配合 Content-Disposition: inline 可内联预览，attachment 则强制下载。",
    keywords: ["pdf", "document", "report", "文档", "报表"],
    headerExample: "Content-Type: application/pdf",
  },
  {
    id: "mime-application-zip",
    mime: "application/zip",
    subcategory: "mime-document-archive",
    extensions: ["zip"],
    enLabel: "ZIP Archive",
    zhLabel: "ZIP 压缩包",
    enDesc: "Standard ZIP compressed archive container.",
    zhDesc: "跨平台通用的 ZIP 压缩归档文件格式。",
    enNotes: "Widely supported natively across Windows, macOS, and Linux.",
    zhNotes: "Windows、macOS 与 Linux 均原生支持解压。",
    keywords: ["zip", "archive", "compress", "压缩包", "归档"],
    headerExample: "Content-Type: application/zip",
  },
  {
    id: "mime-application-gzip",
    mime: "application/gzip",
    subcategory: "mime-document-archive",
    extensions: ["gz", "gzip", "tgz"],
    enLabel: "GZIP Compressed File",
    zhLabel: "GZIP 压缩文件",
    enDesc:
      "GNU zip compressed data format (RFC 6713); also used with tarballs (.tar.gz / .tgz).",
    zhDesc:
      "GNU zip 压缩格式（RFC 6713），常用于单文件压缩及 .tar.gz / .tgz 归档包。",
    enNotes: "Distinct from HTTP Content-Encoding: gzip transport compression.",
    zhNotes:
      "注意区分文件本身的 Content-Type 与传输层 Content-Encoding: gzip。",
    keywords: ["gz", "gzip", "tgz", "tar.gz", "archive", "压缩"],
    headerExample: "Content-Type: application/gzip",
  },
  {
    id: "mime-application-tar",
    mime: "application/x-tar",
    subcategory: "mime-document-archive",
    extensions: ["tar"],
    enLabel: "TAR Archive",
    zhLabel: "TAR 归档包",
    enDesc:
      "Tape Archive uncompressed file bundle standard on Unix/Linux systems.",
    zhDesc: "Unix / Linux 系统常用的无压缩多文件打包归档格式。",
    enNotes:
      "Often wrapped in gzip (.tar.gz) or zstd (.tar.zst) for compression.",
    zhNotes: "常与 gzip / xz / zstd 组合使用实现压缩归档。",
    keywords: ["tar", "archive", "linux", "归档", "打包"],
    headerExample: "Content-Type: application/x-tar",
  },
  {
    id: "mime-application-7z",
    mime: "application/x-7z-compressed",
    subcategory: "mime-document-archive",
    extensions: ["7z"],
    enLabel: "7-Zip Archive",
    zhLabel: "7z 高压缩归档包",
    enDesc:
      "7-Zip archive format offering high compression ratios via LZMA/LZMA2.",
    zhDesc: "基于 LZMA/LZMA2 算法的高压缩率 7-Zip 归档格式。",
    enNotes: "Requires 7-Zip or compatible archiver to extract.",
    zhNotes: "需使用 7-Zip 或支持 7z 的解压工具打开。",
    keywords: ["7z", "7zip", "lzma", "archive", "压缩包"],
    headerExample: "Content-Type: application/x-7z-compressed",
  },
  {
    id: "mime-application-rar",
    mime: "application/vnd.rar",
    subcategory: "mime-document-archive",
    extensions: ["rar"],
    enLabel: "RAR Archive",
    zhLabel: "RAR 压缩包",
    enDesc: "Roshal Archive proprietary compressed archive format.",
    zhDesc: "专有 RAR 压缩归档格式（IANA 注册为 application/vnd.rar）。",
    enNotes: "Legacy servers may still send application/x-rar-compressed.",
    zhNotes: "旧系统亦常见 application/x-rar-compressed。",
    keywords: ["rar", "archive", "compress", "压缩包"],
    headerExample: "Content-Type: application/vnd.rar",
  },
  {
    id: "mime-application-doc",
    mime: "application/msword",
    subcategory: "mime-document-archive",
    extensions: ["doc"],
    enLabel: "Microsoft Word (.doc)",
    zhLabel: "Word 文档（旧版 .doc）",
    enDesc: "Legacy binary Microsoft Word 97–2003 document format.",
    zhDesc: "旧版二进制 Microsoft Word 97–2003 文档格式。",
    enNotes: "Modern Word files use .docx (OOXML).",
    zhNotes: "新版 Word 文档请使用 .docx 对应的 OOXML MIME 类型。",
    keywords: ["doc", "word", "office", "document", "文档"],
    headerExample: "Content-Type: application/msword",
  },
  {
    id: "mime-application-docx",
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    subcategory: "mime-document-archive",
    extensions: ["docx"],
    enLabel: "Microsoft Word (.docx)",
    zhLabel: "Word 文档（.docx）",
    enDesc: "Office Open XML (OOXML) Word document format.",
    zhDesc: "基于 Office Open XML（OOXML）标准的现代 Word 文档格式。",
    enNotes: "ZIP-based XML container standard since Office 2007.",
    zhNotes: "底层为 ZIP 封装的 XML 结构。",
    keywords: ["docx", "word", "office", "ooxml", "document", "文档"],
    headerExample:
      "Content-Type: application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  },
  {
    id: "mime-application-xls",
    mime: "application/vnd.ms-excel",
    subcategory: "mime-document-archive",
    extensions: ["xls"],
    enLabel: "Microsoft Excel (.xls)",
    zhLabel: "Excel 表格（旧版 .xls）",
    enDesc: "Legacy binary Microsoft Excel 97–2003 spreadsheet format.",
    zhDesc: "旧版二进制 Microsoft Excel 97–2003 电子表格格式。",
    enNotes: "Modern Excel files use .xlsx (OOXML).",
    zhNotes: "新版 Excel 表格请使用 .xlsx 对应的 OOXML MIME 类型。",
    keywords: ["xls", "excel", "office", "spreadsheet", "表格"],
    headerExample: "Content-Type: application/vnd.ms-excel",
  },
  {
    id: "mime-application-xlsx",
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    subcategory: "mime-document-archive",
    extensions: ["xlsx"],
    enLabel: "Microsoft Excel (.xlsx)",
    zhLabel: "Excel 表格（.xlsx）",
    enDesc: "Office Open XML (OOXML) Excel spreadsheet format.",
    zhDesc: "基于 Office Open XML（OOXML）标准的现代 Excel 电子表格格式。",
    enNotes: "Standard export format for modern spreadsheet downloads.",
    zhNotes: "报表导出下载最常用的现代 Excel 媒体类型。",
    keywords: [
      "xlsx",
      "excel",
      "office",
      "ooxml",
      "spreadsheet",
      "表格",
      "报表",
    ],
    headerExample:
      "Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  },
  {
    id: "mime-application-ppt",
    mime: "application/vnd.ms-powerpoint",
    subcategory: "mime-document-archive",
    extensions: ["ppt"],
    enLabel: "Microsoft PowerPoint (.ppt)",
    zhLabel: "PowerPoint 演示文稿（旧版 .ppt）",
    enDesc: "Legacy binary Microsoft PowerPoint 97–2003 presentation format.",
    zhDesc: "旧版二进制 Microsoft PowerPoint 97–2003 演示文稿格式。",
    enNotes: "Modern presentations use .pptx (OOXML).",
    zhNotes: "新版演示文稿请使用 .pptx 对应的 OOXML MIME 类型。",
    keywords: ["ppt", "powerpoint", "slides", "office", "演示文稿", "幻灯片"],
    headerExample: "Content-Type: application/vnd.ms-powerpoint",
  },
  {
    id: "mime-application-pptx",
    mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    subcategory: "mime-document-archive",
    extensions: ["pptx"],
    enLabel: "Microsoft PowerPoint (.pptx)",
    zhLabel: "PowerPoint 演示文稿（.pptx）",
    enDesc: "Office Open XML (OOXML) PowerPoint presentation format.",
    zhDesc: "基于 Office Open XML（OOXML）标准的现代 PowerPoint 演示文稿格式。",
    enNotes: "Standard modern slide deck container.",
    zhNotes: "现代幻灯片演示文稿标准媒体类型。",
    keywords: [
      "pptx",
      "powerpoint",
      "slides",
      "office",
      "ooxml",
      "演示文稿",
      "幻灯片",
    ],
    headerExample:
      "Content-Type: application/vnd.openxmlformats-officedocument.presentationml.presentation",
  },
];

/**
 * Built-in MIME type entries formatted as CommandEntry items for T-63.
 *
 * 适配 T-63 常用命令速查的内置 MIME 类型条目集合（共 58 项）。
 */
export const mimeTypeEntries: CommandEntry[] = MIME_TYPE_SPECS.map((spec) => {
  const dottedExtensions = spec.extensions.map((ext) => `.${ext}`);
  const extSummary = dottedExtensions.join(", ");
  const [topLevelType] = spec.mime.split("/");

  return {
    id: spec.id,
    category: "mime-types",
    subcategory: spec.subcategory,
    name: {
      en: `${spec.enLabel} (${extSummary})`,
      zh: `${spec.zhLabel}（${extSummary}）`,
    },
    command: spec.mime,
    description: {
      en: spec.enDesc,
      zh: spec.zhDesc,
    },
    keywords: [
      "mime",
      "media-type",
      "content-type",
      "MIME类型",
      "媒体类型",
      spec.mime,
      topLevelType,
      ...spec.extensions,
      ...dottedExtensions,
      spec.enLabel,
      spec.zhLabel,
      ...spec.keywords,
    ],
    tags: ["mime", topLevelType, ...spec.extensions, "safe"],
    platforms: ["linux", "macos", "windows"],
    risk: "safe",
    parameters: [
      {
        name: "Extensions",
        description: {
          en: extSummary,
          zh: `常见扩展名：${extSummary}`,
        },
      },
      {
        name: "Notes",
        description: {
          en: spec.enNotes,
          zh: spec.zhNotes,
        },
      },
      {
        name: "Dataset",
        description: {
          en: `Static local table (${MIME_TYPE_DATASET_VERSION}); no remote sniffing.`,
          zh: `本地静态数据表（${MIME_TYPE_DATASET_VERSION}），不嗅探或请求远程资源。`,
        },
      },
    ],
    examples: [
      {
        command: spec.headerExample ?? `Content-Type: ${spec.mime}`,
        description: {
          en: "HTTP Content-Type header example.",
          zh: "HTTP Content-Type 响应/请求头示例。",
        },
      },
    ],
  };
});
