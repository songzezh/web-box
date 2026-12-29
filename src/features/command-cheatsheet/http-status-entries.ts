/**
 * @file HTTP status code static reference dataset (merged from T-51 into T-63):
 * versioned IANA / RFC 9110 entries grouped by 1xx–5xx status class for local lookup and copy only.
 * Never performs network or HTTP requests.
 *
 * HTTP 状态码静态参考数据集（原 T-51 合并纳入 T-63）：
 * 基于 IANA / RFC 9110 按 1xx～5xx 状态类别组织，仅用于本地检索与复制，绝不发起任何 HTTP 请求。
 */
import type { CommandEntry, CommandSubcategory } from "./types";

/**
 * Version identifier for the built-in static HTTP status code table.
 *
 * 内置静态 HTTP 状态码表的数据集版本标识。
 */
export const HTTP_STATUS_DATASET_VERSION = "IANA-RFC9110-2026.12";

/**
 * Functional subcategories within the HTTP Status Codes group (1xx–5xx).
 *
 * HTTP 状态码分组内的 5 大状态类别，顺序决定页面展示与筛选次序。
 */
export const httpStatusSubcategories: readonly CommandSubcategory[] = [
  {
    id: "http-1xx",
    name: {
      en: "1xx Informational",
      zh: "1xx 信息响应",
    },
  },
  {
    id: "http-2xx",
    name: {
      en: "2xx Success",
      zh: "2xx 成功响应",
    },
  },
  {
    id: "http-3xx",
    name: {
      en: "3xx Redirection",
      zh: "3xx 重定向",
    },
  },
  {
    id: "http-4xx",
    name: {
      en: "4xx Client Error",
      zh: "4xx 客户端错误",
    },
  },
  {
    id: "http-5xx",
    name: {
      en: "5xx Server Error",
      zh: "5xx 服务端错误",
    },
  },
] as const;

interface HttpStatusSpec {
  code: number;
  phrase: string;
  subcategory: "http-1xx" | "http-2xx" | "http-3xx" | "http-4xx" | "http-5xx";
  zhName: string;
  enDesc: string;
  zhDesc: string;
  rfc: string;
  cacheable: boolean;
  enUsage: string;
  zhUsage: string;
  keywords: string[];
  example?: string;
}

const HTTP_STATUS_SPECS: readonly HttpStatusSpec[] = [
  // 1xx Informational (4)
  {
    code: 100,
    phrase: "Continue",
    subcategory: "http-1xx",
    zhName: "继续请求",
    enDesc:
      "The server received the request headers and the client may proceed to send the request body.",
    zhDesc:
      "服务端已收到请求头，客户端可继续发送请求体（常配合 Expect: 100-continue）。",
    rfc: "RFC 9110 §15.2.1",
    cacheable: false,
    enUsage: "Used with Expect: 100-continue before uploading large payloads.",
    zhUsage: "大文件上传前配合 Expect: 100-continue 确认服务端愿意接收请求体。",
    keywords: ["1xx", "informational", "expect", "upload", "继续", "请求体"],
  },
  {
    code: 101,
    phrase: "Switching Protocols",
    subcategory: "http-1xx",
    zhName: "切换协议",
    enDesc:
      "The server agrees to switch protocols as requested via the Upgrade header (e.g., WebSocket).",
    zhDesc:
      "服务端同意客户端通过 Upgrade 头发起的协议切换（如升级为 WebSocket）。",
    rfc: "RFC 9110 §15.2.2",
    cacheable: false,
    enUsage:
      "Standard handshake response when upgrading HTTP/1.1 to WebSocket.",
    zhUsage: "HTTP/1.1 握手升级至 WebSocket 或 HTTP/2 cleartext 时的标准响应。",
    keywords: ["1xx", "upgrade", "websocket", "ws", "协议切换", "握手"],
  },
  {
    code: 102,
    phrase: "Processing",
    subcategory: "http-1xx",
    zhName: "正在处理",
    enDesc:
      "The server accepted the full request and is still processing it; no final response is available yet (WebDAV).",
    zhDesc:
      "服务端已接收完整请求并正在处理，尚无最终响应（WebDAV 扩展，防客户端超时）。",
    rfc: "RFC 2518 §10.1",
    cacheable: false,
    enUsage: "Prevents client timeouts during long WebDAV operations.",
    zhUsage: "用于耗时较长的 WebDAV 操作，避免客户端误判超时。",
    keywords: ["1xx", "webdav", "processing", "处理中"],
  },
  {
    code: 103,
    phrase: "Early Hints",
    subcategory: "http-1xx",
    zhName: "早期提示",
    enDesc:
      "Returns preliminary Link headers so the browser can preload critical resources while the final response is prepared.",
    zhDesc: "在最终响应就绪前提前返回 Link 头，允许浏览器预加载关键资源。",
    rfc: "RFC 8297 §2",
    cacheable: false,
    enUsage:
      "Paired with Link: <...>; rel=preload to improve page load latency.",
    zhUsage: "配合 Link: rel=preload 优化首屏加载延迟。",
    keywords: ["1xx", "preload", "link", "hints", "预加载", "早期提示"],
  },

  // 2xx Success (8)
  {
    code: 200,
    phrase: "OK",
    subcategory: "http-2xx",
    zhName: "请求成功",
    enDesc:
      "The request succeeded. The response payload depends on the HTTP method (GET, POST, PUT, HEAD, etc.).",
    zhDesc: "请求成功；响应体内容取决于所使用的 HTTP 方法（GET/POST/PUT 等）。",
    rfc: "RFC 9110 §15.3.1",
    cacheable: true,
    enUsage:
      "Default success status for GET queries and synchronous API responses.",
    zhUsage: "GET 查询及同步接口最常用的标准成功响应状态码。",
    keywords: ["2xx", "success", "ok", "成功", "正常"],
  },
  {
    code: 201,
    phrase: "Created",
    subcategory: "http-2xx",
    zhName: "已创建",
    enDesc:
      "The request succeeded and one or more new resources were created; typically includes a Location header.",
    zhDesc:
      "请求成功并创建了新资源，通常在响应头中通过 Location 指向新资源地址。",
    rfc: "RFC 9110 §15.3.2",
    cacheable: false,
    enUsage:
      "Returned by POST (or PUT) endpoints after creating a new resource.",
    zhUsage: "REST API 通过 POST 创建资源成功后的推荐状态码。",
    keywords: ["2xx", "created", "post", "location", "新建", "创建成功"],
  },
  {
    code: 202,
    phrase: "Accepted",
    subcategory: "http-2xx",
    zhName: "已接受（异步处理）",
    enDesc:
      "The request was accepted for processing, but the processing has not been completed yet.",
    zhDesc: "服务端已接受请求但尚未处理完成，常用于异步任务或后台队列。",
    rfc: "RFC 9110 §15.3.3",
    cacheable: false,
    enUsage: "Ideal for async jobs, batch imports, or message-queue triggers.",
    zhUsage:
      "适用于异步任务、批量导入或消息队列触发接口，常配合任务状态查询接口。",
    keywords: ["2xx", "accepted", "async", "queue", "job", "异步", "已受理"],
  },
  {
    code: 203,
    phrase: "Non-Authoritative Information",
    subcategory: "http-2xx",
    zhName: "非权威信息",
    enDesc:
      "The request succeeded, but the returned metadata was modified by a transforming proxy rather than the origin server.",
    zhDesc:
      "请求成功，但返回的响应元信息经过中间代理修改，而非直接来自源服务器。",
    rfc: "RFC 9110 §15.3.4",
    cacheable: true,
    enUsage:
      "Indicates a proxy or CDN altered headers or payload representation.",
    zhUsage: "标识代理服务器或网关对源站返回内容进行了转换。",
    keywords: ["2xx", "proxy", "transform", "非权威", "代理"],
  },
  {
    code: 204,
    phrase: "No Content",
    subcategory: "http-2xx",
    zhName: "无内容",
    enDesc:
      "The server successfully processed the request and intentionally returns no response body.",
    zhDesc:
      "服务端已成功处理请求，且按规范不返回任何响应体（常用于 DELETE、PUT 或 CORS 预检）。",
    rfc: "RFC 9110 §15.3.5",
    cacheable: false,
    enUsage:
      "Common for DELETE, PUT updates, and OPTIONS CORS preflight responses.",
    zhUsage:
      "DELETE 删除成功、无返回体更新以及 OPTIONS 跨域预检响应的常用状态码。",
    keywords: [
      "2xx",
      "empty",
      "delete",
      "cors",
      "preflight",
      "无内容",
      "删除成功",
    ],
  },
  {
    code: 205,
    phrase: "Reset Content",
    subcategory: "http-2xx",
    zhName: "重置内容",
    enDesc:
      "The server fulfilled the request and instructs the client to reset the document view (e.g., clear a form).",
    zhDesc:
      "服务端已完成请求，提示客户端重置当前文档视图（例如清空表单输入）。",
    rfc: "RFC 9110 §15.3.6",
    cacheable: false,
    enUsage: "Must not include a message body; signals UI form reset.",
    zhUsage: "不包含响应体，通知客户端重置表单或视图状态。",
    keywords: ["2xx", "reset", "form", "重置", "清空表单"],
  },
  {
    code: 206,
    phrase: "Partial Content",
    subcategory: "http-2xx",
    zhName: "部分内容",
    enDesc:
      "The server is delivering only part of the resource due to a Range header sent by the client.",
    zhDesc:
      "服务端响应客户端的 Range 字节范围请求，仅返回资源的部分数据（断点续传/流媒体）。",
    rfc: "RFC 9110 §15.3.7",
    cacheable: true,
    enUsage:
      "Used for resumable downloads, video seeking, and chunked streaming.",
    zhUsage:
      "用于文件断点续传、音视频拖拽播放与分片下载，响应包含 Content-Range 头。",
    keywords: [
      "2xx",
      "range",
      "stream",
      "download",
      "断点续传",
      "分片",
      "视频",
    ],
  },
  {
    code: 207,
    phrase: "Multi-Status",
    subcategory: "http-2xx",
    zhName: "多状态响应",
    enDesc:
      "Conveys status information for multiple independent operations in a single response (WebDAV).",
    zhDesc: "在单次响应中返回多个子操作各自的状态结果（WebDAV 批量操作）。",
    rfc: "RFC 4918 §11.1",
    cacheable: false,
    enUsage:
      "Typically carries an XML payload listing per-resource status codes.",
    zhUsage: "通常以 XML 响应体分别列出每个资源的独立状态码。",
    keywords: ["2xx", "webdav", "batch", "multi-status", "多状态", "批量"],
  },

  // 3xx Redirection (8)
  {
    code: 300,
    phrase: "Multiple Choices",
    subcategory: "http-3xx",
    zhName: "多种选择",
    enDesc:
      "The request has more than one possible response representation and the user or client should choose one.",
    zhDesc: "请求的资源存在多个可选表示形式，客户端或用户需自行选择其一。",
    rfc: "RFC 9110 §15.4.1",
    cacheable: true,
    enUsage:
      "Used in agent-driven content negotiation when no single default applies.",
    zhUsage: "用于客户端驱动的内容协商场景，返回可选链接列表。",
    keywords: ["3xx", "redirect", "choices", "多选", "内容协商"],
  },
  {
    code: 301,
    phrase: "Moved Permanently",
    subcategory: "http-3xx",
    zhName: "永久重定向",
    enDesc:
      "The resource has permanently moved to the URI in the Location header; browsers and search engines cache this redirect.",
    zhDesc:
      "资源已永久迁移至 Location 指定的新地址；浏览器与搜索引擎会长期缓存该重定向（注意 POST 可能被转为 GET）。",
    rfc: "RFC 9110 §15.4.2",
    cacheable: true,
    enUsage:
      "Use for permanent domain/URL migration and SEO link equity; use 308 if HTTP method must be preserved.",
    zhUsage:
      "适用于域名迁移与 SEO 永久跳转；若需严格保持原 HTTP 方法（如 POST）请改用 308。",
    keywords: [
      "3xx",
      "redirect",
      "permanent",
      "seo",
      "location",
      "永久跳转",
      "重定向",
    ],
  },
  {
    code: 302,
    phrase: "Found",
    subcategory: "http-3xx",
    zhName: "临时重定向",
    enDesc:
      "The resource temporarily resides at the URI in the Location header; historical clients often change POST to GET.",
    zhDesc:
      "资源临时位于 Location 指定地址；历史浏览器行为常将 POST 重定向为 GET（需保留方法请用 307）。",
    rfc: "RFC 9110 §15.4.3",
    cacheable: false,
    enUsage:
      "Common for temporary login redirects; prefer 303 or 307 when method semantics matter.",
    zhUsage:
      "常用于临时跳转或登录回跳；若对请求方法语义有严格要求，建议显式使用 303 或 307。",
    keywords: ["3xx", "redirect", "temporary", "found", "临时跳转", "重定向"],
  },
  {
    code: 303,
    phrase: "See Other",
    subcategory: "http-3xx",
    zhName: "查看其他位置",
    enDesc:
      "Redirects the client to retrieve the result at another URI using GET (Post/Redirect/Get pattern).",
    zhDesc:
      "指示客户端改用 GET 请求 Location 指定的新地址，常用于 POST 提交后防重复提交（PRG 模式）。",
    rfc: "RFC 9110 §15.4.4",
    cacheable: false,
    enUsage:
      "Prevents duplicate form submissions after POST by redirecting to a GET page.",
    zhUsage: "表单 POST 提交后重定向至结果页，避免刷新浏览器导致重复提交。",
    keywords: [
      "3xx",
      "redirect",
      "prg",
      "post",
      "get",
      "查看其他",
      "防重复提交",
    ],
  },
  {
    code: 304,
    phrase: "Not Modified",
    subcategory: "http-3xx",
    zhName: "未修改（协商缓存命中）",
    enDesc:
      "The resource has not changed since the version specified in If-None-Match or If-Modified-Since; reuse the cached copy.",
    zhDesc:
      "资源自客户端携带的 ETag / Last-Modified 以来未发生变化，可直接使用本地缓存，不返回响应体。",
    rfc: "RFC 9110 §15.4.5",
    cacheable: true,
    enUsage:
      "Core status for conditional HTTP caching with ETag and Last-Modified headers.",
    zhUsage:
      "HTTP 协商缓存命中的核心状态码，配合 ETag / If-None-Match 或 Last-Modified 节省带宽。",
    keywords: [
      "3xx",
      "cache",
      "etag",
      "if-none-match",
      "缓存",
      "未修改",
      "协商缓存",
    ],
  },
  {
    code: 307,
    phrase: "Temporary Redirect",
    subcategory: "http-3xx",
    zhName: "临时重定向（保持方法）",
    enDesc:
      "The resource temporarily resides at another URI, and the client MUST repeat the request using the exact same HTTP method and body.",
    zhDesc:
      "资源临时位于新地址，且规范要求客户端必须保持原 HTTP 方法与请求体（POST 仍为 POST）。",
    rfc: "RFC 9110 §15.4.8",
    cacheable: false,
    enUsage:
      "Use instead of 302 when redirecting POST/PUT/DELETE API calls without changing method.",
    zhUsage: "重定向 POST/PUT/DELETE 接口且必须保持原请求方法和请求体时使用。",
    keywords: [
      "3xx",
      "redirect",
      "temporary",
      "post",
      "preserve-method",
      "临时重定向",
      "保持方法",
    ],
  },
  {
    code: 308,
    phrase: "Permanent Redirect",
    subcategory: "http-3xx",
    zhName: "永久重定向（保持方法）",
    enDesc:
      "The resource has permanently moved to another URI, and the client MUST keep the original HTTP method and body.",
    zhDesc:
      "资源永久迁移至新地址，且规范要求客户端严格保持原 HTTP 方法与请求体。",
    rfc: "RFC 9110 §15.4.9",
    cacheable: true,
    enUsage: "Strict counterpart to 301 for permanent API endpoint migrations.",
    zhUsage:
      "301 的严格版，适用于需要长期缓存且不允许将 POST 改为 GET 的接口永久迁移。",
    keywords: [
      "3xx",
      "redirect",
      "permanent",
      "preserve-method",
      "永久重定向",
      "保持方法",
    ],
  },

  // 4xx Client Error (20)
  {
    code: 400,
    phrase: "Bad Request",
    subcategory: "http-4xx",
    zhName: "错误请求",
    enDesc:
      "The server cannot process the request due to client-side syntax errors, malformed JSON, or invalid parameters.",
    zhDesc: "客户端请求语法错误、JSON 格式非法或参数校验失败，服务端无法处理。",
    rfc: "RFC 9110 §15.5.1",
    cacheable: false,
    enUsage:
      "Returned for malformed request syntax, missing required fields, or invalid query strings.",
    zhUsage:
      "最常见的客户端参数错误状态码，如必填字段缺失、JSON 解析失败或类型不匹配。",
    keywords: [
      "4xx",
      "client",
      "invalid",
      "syntax",
      "params",
      "参数错误",
      "错误请求",
    ],
  },
  {
    code: 401,
    phrase: "Unauthorized",
    subcategory: "http-4xx",
    zhName: "未认证 / 未登录",
    enDesc:
      "Authentication is required or has failed (missing, expired, or invalid credentials/token); response includes WWW-Authenticate.",
    zhDesc:
      "请求缺少有效身份凭证（未登录、Token 过期或签名无效）；语义上表示「未认证」，而非「无权限」。",
    rfc: "RFC 9110 §15.5.2",
    cacheable: false,
    enUsage:
      "Trigger login flow or token refresh; distinct from 403 Forbidden (authenticated but no permission).",
    zhUsage:
      "前端拦截后通常引导重新登录或刷新 Token；注意与 403（已登录但无权限）区分。",
    keywords: [
      "4xx",
      "auth",
      "token",
      "jwt",
      "login",
      "未授权",
      "未认证",
      "未登录",
      "鉴权",
    ],
  },
  {
    code: 402,
    phrase: "Payment Required",
    subcategory: "http-4xx",
    zhName: "需要付款",
    enDesc:
      "Reserved for future use; occasionally used by APIs to indicate exhausted billing quota or unpaid subscription.",
    zhDesc: "协议保留状态码，部分 SaaS / API 平台用于提示账户欠费或额度耗尽。",
    rfc: "RFC 9110 §15.5.3",
    cacheable: false,
    enUsage:
      "Non-standardized in browsers; used by some billing/SaaS APIs for quota exhaustion.",
    zhUsage: "部分商业 API 用以提示订阅过期或付费额度不足。",
    keywords: ["4xx", "payment", "billing", "quota", "付费", "欠费", "额度"],
  },
  {
    code: 403,
    phrase: "Forbidden",
    subcategory: "http-4xx",
    zhName: "禁止访问 / 无权限",
    enDesc:
      "The server understood the request but refuses to authorize it; re-authenticating with the same identity will not help.",
    zhDesc:
      "服务端理解请求但拒绝执行（通常已识别身份但缺少权限，或命中 IP/WAF/CSRF 拦截）。",
    rfc: "RFC 9110 §15.5.4",
    cacheable: false,
    enUsage:
      "Returned for RBAC permission denial, WAF blocks, or forbidden directory listing.",
    zhUsage: "用于角色权限不足、越权访问拦截、CSRF 校验失败或禁止目录浏览。",
    keywords: [
      "4xx",
      "forbidden",
      "permission",
      "rbac",
      "acl",
      "waf",
      "禁止访问",
      "无权限",
    ],
  },
  {
    code: 404,
    phrase: "Not Found",
    subcategory: "http-4xx",
    zhName: "未找到资源",
    enDesc:
      "The server cannot find the requested resource, or chooses to hide its existence from unauthorized clients.",
    zhDesc:
      "服务端找不到请求的 URL 或目标资源（也常用于隐藏敏感资源是否存在）。",
    rfc: "RFC 9110 §15.5.5",
    cacheable: true,
    enUsage:
      "Check route path, resource ID, or SPA fallback rewrite configuration.",
    zhUsage:
      "排查接口路径拼写、资源 ID 是否存在，或单页应用（SPA）路由回退配置。",
    keywords: [
      "4xx",
      "not-found",
      "missing",
      "route",
      "未找到",
      "不存在",
      "页面不存在",
    ],
  },
  {
    code: 405,
    phrase: "Method Not Allowed",
    subcategory: "http-4xx",
    zhName: "请求方法不允许",
    enDesc:
      "The target resource exists, but does not support the HTTP method used; response MUST include an Allow header.",
    zhDesc:
      "目标路由存在但不支持当前 HTTP 方法（如对仅支持 POST 的接口发起了 GET），响应应含 Allow 头。",
    rfc: "RFC 9110 §15.5.6",
    cacheable: true,
    enUsage:
      "Verify GET/POST/PUT/DELETE method and check the response Allow header.",
    zhUsage:
      "核对请求方法是否与接口定义一致，或查看响应的 Allow 头确认支持的方法。",
    keywords: ["4xx", "method", "allow", "get", "post", "方法不允许"],
  },
  {
    code: 406,
    phrase: "Not Acceptable",
    subcategory: "http-4xx",
    zhName: "无法接受的内容协商",
    enDesc:
      "The server cannot produce a response matching the client's Accept, Accept-Language, or Accept-Encoding headers.",
    zhDesc:
      "服务端无法生成符合客户端 Accept / Accept-Language 等请求头条件的响应格式。",
    rfc: "RFC 9110 §15.5.7",
    cacheable: false,
    enUsage:
      "Check the request Accept header (e.g., requesting application/xml from a JSON-only API).",
    zhUsage: "检查客户端 Accept 头是否与服务端支持的媒体类型不匹配。",
    keywords: ["4xx", "accept", "negotiation", "内容协商", "不可接受"],
  },
  {
    code: 407,
    phrase: "Proxy Authentication Required",
    subcategory: "http-4xx",
    zhName: "需要代理认证",
    enDesc:
      "The client must first authenticate itself with the proxy server (similar to 401, with Proxy-Authenticate header).",
    zhDesc:
      "客户端必须先通过代理服务器的身份认证（响应包含 Proxy-Authenticate 头）。",
    rfc: "RFC 9110 §15.5.8",
    cacheable: false,
    enUsage: "Common in corporate HTTP/HTTPS forward proxy environments.",
    zhUsage: "常见于企业内网需要账号密码鉴权的正向代理环境。",
    keywords: ["4xx", "proxy", "auth", "代理认证"],
  },
  {
    code: 408,
    phrase: "Request Timeout",
    subcategory: "http-4xx",
    zhName: "请求超时",
    enDesc:
      "The server timed out waiting for the client to finish sending the request on an idle connection.",
    zhDesc: "服务端在等待客户端发送完整请求期间超时，准备关闭空闲连接。",
    rfc: "RFC 9110 §15.5.9",
    cacheable: false,
    enUsage: "Client may safely retry the request on a fresh connection.",
    zhUsage: "弱网或请求体上传过慢时常见，客户端可新建连接后重试。",
    keywords: ["4xx", "timeout", "slow", "请求超时", "超时"],
  },
  {
    code: 409,
    phrase: "Conflict",
    subcategory: "http-4xx",
    zhName: "资源冲突",
    enDesc:
      "The request conflicts with the current state of the target resource (e.g., duplicate unique key or optimistic lock mismatch).",
    zhDesc:
      "请求与服务端当前资源状态冲突（如唯一键重复、乐观锁版本号不一致或并发编辑冲突）。",
    rfc: "RFC 9110 §15.5.10",
    cacheable: false,
    enUsage:
      "Common for duplicate registration emails, Git merge conflicts, or stale ETag updates.",
    zhUsage: "常用于用户名/邮箱已存在、并发修改版本冲突或幂等键冲突。",
    keywords: [
      "4xx",
      "conflict",
      "duplicate",
      "lock",
      "etag",
      "冲突",
      "重复",
      "乐观锁",
    ],
  },
  {
    code: 410,
    phrase: "Gone",
    subcategory: "http-4xx",
    zhName: "资源已永久删除",
    enDesc:
      "The target resource was permanently removed and is no longer available with no forwarding address.",
    zhDesc:
      "目标资源已被永久删除且无替代跳转地址，客户端和搜索引擎应停止再次请求。",
    rfc: "RFC 9110 §15.5.11",
    cacheable: true,
    enUsage:
      "Stronger than 404 when telling crawlers and API consumers a resource is permanently retired.",
    zhUsage: "比 404 更明确地告知调用方或爬虫该资源已永久下线。",
    keywords: ["4xx", "gone", "deleted", "deprecated", "已删除", "永久下线"],
  },
  {
    code: 411,
    phrase: "Length Required",
    subcategory: "http-4xx",
    zhName: "需要 Content-Length",
    enDesc:
      "The server refuses to accept the request without a defined Content-Length header.",
    zhDesc: "服务端拒绝处理缺少 Content-Length 请求头的请求。",
    rfc: "RFC 9110 §15.5.12",
    cacheable: false,
    enUsage:
      "Add Content-Length or use chunked transfer encoding if supported.",
    zhUsage:
      "在请求中显式指定 Content-Length 头，或确认服务端是否支持分块传输。",
    keywords: ["4xx", "content-length", "header", "长度缺失"],
  },
  {
    code: 412,
    phrase: "Precondition Failed",
    subcategory: "http-4xx",
    zhName: "前置条件失败",
    enDesc:
      "One or more conditional request headers (such as If-Match or If-Unmodified-Since) evaluated to false on the server.",
    zhDesc:
      "请求头中的条件校验（如 If-Match / If-Unmodified-Since）在服务端未满足，常用于并发写保护。",
    rfc: "RFC 9110 §15.5.13",
    cacheable: false,
    enUsage:
      "Used with If-Match + ETag to implement HTTP optimistic concurrency control.",
    zhUsage: "配合 If-Match 与 ETag 实现 HTTP 乐观锁防覆盖更新。",
    keywords: [
      "4xx",
      "precondition",
      "if-match",
      "etag",
      "前置条件失败",
      "乐观锁",
    ],
  },
  {
    code: 413,
    phrase: "Content Too Large",
    subcategory: "http-4xx",
    zhName: "请求体过大",
    enDesc:
      "The request payload exceeds the size limit the server or reverse proxy is willing to process (formerly Payload Too Large).",
    zhDesc:
      "请求体体积超过服务端或反向代理（如 Nginx client_max_body_size）允许的上限。",
    rfc: "RFC 9110 §15.5.14",
    cacheable: false,
    enUsage:
      "Check Nginx client_max_body_size, API gateway limits, or switch to chunked upload.",
    zhUsage:
      "常见于大文件上传触发 Nginx client_max_body_size 或网关报文大小限制。",
    keywords: [
      "4xx",
      "payload",
      "large",
      "upload",
      "nginx",
      "limit",
      "请求体过大",
      "文件太大",
    ],
  },
  {
    code: 414,
    phrase: "URI Too Long",
    subcategory: "http-4xx",
    zhName: "请求 URI 过长",
    enDesc:
      "The request target URI is longer than the server is willing to interpret.",
    zhDesc:
      "请求的 URL 长度超过服务端或代理限制（通常因 GET 查询参数过多导致）。",
    rfc: "RFC 9110 §15.5.15",
    cacheable: true,
    enUsage: "Move large query parameters into a POST request body.",
    zhUsage: "建议将超长查询参数改由 POST 请求体传递。",
    keywords: ["4xx", "uri", "url", "long", "query", "地址过长", "URL过长"],
  },
  {
    code: 415,
    phrase: "Unsupported Media Type",
    subcategory: "http-4xx",
    zhName: "不支持的媒体类型",
    enDesc:
      "The server refuses the request because the payload format (Content-Type or Content-Encoding) is not supported.",
    zhDesc:
      "请求的 Content-Type 或 Content-Encoding 不被服务端支持（例如未设置 application/json）。",
    rfc: "RFC 9110 §15.5.16",
    cacheable: false,
    enUsage:
      "Verify Content-Type header (e.g., application/json vs multipart/form-data).",
    zhUsage:
      "排查请求头 Content-Type 是否遗漏或与接口要求不符（如错发 text/plain 而非 application/json）。",
    keywords: [
      "4xx",
      "content-type",
      "mime",
      "media-type",
      "不支持的媒体类型",
      "格式不支持",
    ],
  },
  {
    code: 416,
    phrase: "Range Not Satisfiable",
    subcategory: "http-4xx",
    zhName: "请求范围无效",
    enDesc:
      "The byte range specified in the Range header cannot be fulfilled (e.g., exceeds file size).",
    zhDesc: "客户端请求的 Range 字节范围超出目标资源实际大小或语法无效。",
    rfc: "RFC 9110 §15.5.17",
    cacheable: false,
    enUsage:
      "Response typically includes Content-Range: bytes */<total-length>.",
    zhUsage: "断点续传时常见于本地缓存偏移量大于新文件总长度。",
    keywords: ["4xx", "range", "bytes", "范围无效", "断点续传"],
  },
  {
    code: 418,
    phrase: "I'm a teapot",
    subcategory: "http-4xx",
    zhName: "我是一个茶壶（彩蛋）",
    enDesc:
      "April Fools' joke from HTCPCP (RFC 2324); reserved in RFC 9110 and occasionally used by servers to reject unwanted automated requests.",
    zhDesc:
      "源自 RFC 2324 愚人节协议的经典彩蛋状态码，RFC 9110 予以保留，偶用于反爬虫或趣味拦截。",
    rfc: "RFC 9110 §15.5.19 / RFC 2324",
    cacheable: false,
    enUsage:
      "Do not use for standard business errors; kept as a reserved easter-egg code.",
    zhUsage: "协议保留的趣味状态码，不应用于正式业务错误语义。",
    keywords: ["4xx", "teapot", "easter-egg", "htcpcp", "茶壶", "彩蛋"],
  },
  {
    code: 422,
    phrase: "Unprocessable Content",
    subcategory: "http-4xx",
    zhName: "无法处理的实体（业务校验失败）",
    enDesc:
      "The request syntax and Content-Type are valid, but semantic or business validation failed (formerly Unprocessable Entity).",
    zhDesc:
      "请求语法与 Content-Type 正确，但字段内容未通过语义或业务规则校验（REST API 表单校验常用）。",
    rfc: "RFC 9110 §15.5.21",
    cacheable: false,
    enUsage:
      "Widely used in REST APIs to return structured field-level validation errors.",
    zhUsage:
      "广泛用于返回结构化的字段级校验错误列表（区别于 400 的语法级错误）。",
    keywords: [
      "4xx",
      "validation",
      "unprocessable",
      "entity",
      "表单校验",
      "业务校验失败",
    ],
  },
  {
    code: 426,
    phrase: "Upgrade Required",
    subcategory: "http-4xx",
    zhName: "需要升级协议",
    enDesc:
      "The server refuses the request using the current protocol and requires switching via the Upgrade header (e.g., TLS or HTTP/2).",
    zhDesc:
      "服务端拒绝使用当前协议处理请求，要求客户端按 Upgrade 头升级协议（如强制 TLS/WebSocket）。",
    rfc: "RFC 9110 §15.5.22",
    cacheable: false,
    enUsage:
      "Response MUST include an Upgrade header specifying the required protocol(s).",
    zhUsage: "响应头中包含 Upgrade 字段指明目标协议版本。",
    keywords: ["4xx", "upgrade", "tls", "protocol", "协议升级"],
  },
  {
    code: 428,
    phrase: "Precondition Required",
    subcategory: "http-4xx",
    zhName: "要求先决条件",
    enDesc:
      "The origin server requires the request to be conditional (e.g., include If-Match) to prevent lost updates.",
    zhDesc:
      "源站要求该写操作必须携带条件请求头（如 If-Match），以防止并发覆盖丢失更新。",
    rfc: "RFC 6585 §3",
    cacheable: false,
    enUsage:
      "Fetch the current ETag first and resend the update with If-Match.",
    zhUsage: "先获取最新 ETag，再携带 If-Match 头重新提交修改。",
    keywords: ["4xx", "precondition", "if-match", "lost-update", "先决条件"],
  },
  {
    code: 429,
    phrase: "Too Many Requests",
    subcategory: "http-4xx",
    zhName: "请求过于频繁（限流）",
    enDesc:
      "The client has sent too many requests in a given time window (rate limiting); check Retry-After header.",
    zhDesc:
      "客户端在限定时间窗口内请求次数超出频率限制（触发限流），可参考 Retry-After 头退避重试。",
    rfc: "RFC 6585 §4",
    cacheable: false,
    enUsage:
      "Implement exponential backoff and honor the Retry-After response header.",
    zhUsage: "前端与调用方应遵循 Retry-After 响应头并采用指数退避策略重试。",
    keywords: [
      "4xx",
      "rate-limit",
      "throttle",
      "retry-after",
      "限流",
      "频率限制",
      "请求过多",
    ],
  },
  {
    code: 431,
    phrase: "Request Header Fields Too Large",
    subcategory: "http-4xx",
    zhName: "请求头字段过大",
    enDesc:
      "The server refuses the request because an individual header field or the total header size is too large (often oversized Cookies).",
    zhDesc:
      "单个请求头或所有请求头总大小超出服务端限制（常见于 Cookie 或 JWT 膨胀过大）。",
    rfc: "RFC 6585 §5",
    cacheable: false,
    enUsage:
      "Inspect Cookie size, custom headers, and reverse-proxy header buffer settings.",
    zhUsage: "排查是否因域名下 Cookie 过多过长或请求头超限导致。",
    keywords: ["4xx", "header", "cookie", "large", "请求头过大"],
  },
  {
    code: 451,
    phrase: "Unavailable For Legal Reasons",
    subcategory: "http-4xx",
    zhName: "因法律原因不可用",
    enDesc:
      "Access to the requested resource is denied as a consequence of a legal demand or regulatory restriction.",
    zhDesc: "因法律法规、合规审查或版权要求，服务端拒绝提供该资源。",
    rfc: "RFC 7725 §3",
    cacheable: true,
    enUsage:
      "Used for DMCA takedowns, regional compliance blocks, or court orders.",
    zhUsage: "用于合规封禁、地区访问限制或版权下架场景。",
    keywords: ["4xx", "legal", "censorship", "compliance", "法律", "合规"],
  },

  // 5xx Server Error (10)
  {
    code: 500,
    phrase: "Internal Server Error",
    subcategory: "http-5xx",
    zhName: "服务器内部错误",
    enDesc:
      "The server encountered an unexpected condition that prevented it from fulfilling the request.",
    zhDesc:
      "服务端发生未预期的内部异常（如未捕获代码异常、数据库连接故障等），无法完成请求。",
    rfc: "RFC 9110 §15.6.1",
    cacheable: false,
    enUsage:
      "Check server application logs and stack traces; avoid exposing internal details to clients.",
    zhUsage:
      "需排查后端应用日志与异常堆栈；生产环境不应直接向客户端暴露内部堆栈。",
    keywords: [
      "5xx",
      "server",
      "internal",
      "error",
      "crash",
      "服务器错误",
      "内部错误",
    ],
  },
  {
    code: 501,
    phrase: "Not Implemented",
    subcategory: "http-5xx",
    zhName: "尚未实现",
    enDesc:
      "The server does not support the functionality or HTTP method required to fulfill the request.",
    zhDesc: "服务端不支持完成该请求所需的功能或 HTTP 方法。",
    rfc: "RFC 9110 §15.6.2",
    cacheable: true,
    enUsage:
      "Returned when an endpoint or HTTP method is not implemented on the server.",
    zhUsage: "常用于服务端尚未实现某个协议方法或占位接口。",
    keywords: ["5xx", "not-implemented", "unsupported", "未实现"],
  },
  {
    code: 502,
    phrase: "Bad Gateway",
    subcategory: "http-5xx",
    zhName: "错误网关",
    enDesc:
      "The server, acting as a gateway or reverse proxy, received an invalid or broken response from the upstream server.",
    zhDesc:
      "作为网关或反向代理的服务器（如 Nginx/CDN）从上游应用服务器收到无效响应或连接被重置。",
    rfc: "RFC 9110 §15.6.3",
    cacheable: false,
    enUsage:
      "Check whether the upstream backend process crashed, restarted, or closed the socket prematurely.",
    zhUsage:
      "重点排查上游后端服务是否宕机、端口未监听、进程 OOM 重启或代理超时配置。",
    keywords: [
      "5xx",
      "gateway",
      "proxy",
      "nginx",
      "upstream",
      "网关错误",
      "上游异常",
    ],
  },
  {
    code: 503,
    phrase: "Service Unavailable",
    subcategory: "http-5xx",
    zhName: "服务不可用",
    enDesc:
      "The server is temporarily unable to handle the request due to overload or scheduled maintenance; check Retry-After.",
    zhDesc:
      "服务端因过载、熔断或计划内维护暂时无法处理请求，通常附带 Retry-After 头指示恢复时间。",
    rfc: "RFC 9110 §15.6.4",
    cacheable: false,
    enUsage:
      "Indicates temporary outage or circuit breaker; retry with backoff.",
    zhUsage:
      "常用于系统维护页、服务过载保护或微服务熔断降级，客户端应稍后退避重试。",
    keywords: [
      "5xx",
      "unavailable",
      "maintenance",
      "overload",
      "retry-after",
      "服务不可用",
      "维护",
      "过载",
    ],
  },
  {
    code: 504,
    phrase: "Gateway Timeout",
    subcategory: "http-5xx",
    zhName: "网关超时",
    enDesc:
      "The server, acting as a gateway or proxy, did not receive a timely response from the upstream server.",
    zhDesc:
      "网关或反向代理在限定时间内未收到上游服务器的响应（常见于慢 SQL 或上游接口阻塞）。",
    rfc: "RFC 9110 §15.6.5",
    cacheable: false,
    enUsage:
      "Check proxy_read_timeout / upstream latency, slow database queries, or downstream hangs.",
    zhUsage:
      "排查上游接口耗时、慢查询、下游依赖阻塞及 Nginx proxy_read_timeout 配置。",
    keywords: [
      "5xx",
      "timeout",
      "gateway",
      "nginx",
      "upstream",
      "网关超时",
      "超时",
    ],
  },
  {
    code: 505,
    phrase: "HTTP Version Not Supported",
    subcategory: "http-5xx",
    zhName: "HTTP 版本不受支持",
    enDesc:
      "The server does not support the major HTTP protocol version used in the request.",
    zhDesc: "服务端不支持客户端请求中所使用的 HTTP 协议版本。",
    rfc: "RFC 9110 §15.6.6",
    cacheable: false,
    enUsage:
      "Verify client HTTP protocol version and proxy ALPN/TLS negotiation.",
    zhUsage: "检查客户端或代理发出的 HTTP 协议版本声明是否正确。",
    keywords: ["5xx", "http-version", "protocol", "版本不支持"],
  },
  {
    code: 507,
    phrase: "Insufficient Storage",
    subcategory: "http-5xx",
    zhName: "存储空间不足",
    enDesc:
      "The server is unable to store the representation needed to complete the request (WebDAV / disk exhaustion).",
    zhDesc:
      "服务端磁盘或存储配额不足，无法保存完成请求所需的数据（WebDAV 扩展）。",
    rfc: "RFC 4918 §11.5",
    cacheable: false,
    enUsage:
      "Inspect server disk usage, inode limits, or object-storage quota.",
    zhUsage: "排查服务器磁盘空间、inode 耗尽或存储配额上限。",
    keywords: ["5xx", "storage", "disk", "webdav", "存储不足", "磁盘满"],
  },
  {
    code: 508,
    phrase: "Loop Detected",
    subcategory: "http-5xx",
    zhName: "检测到无限循环",
    enDesc:
      "The server terminated an operation because it encountered an infinite loop while processing the request (WebDAV).",
    zhDesc:
      "服务端在处理请求时检测到无限循环（如符号链接循环或代理转发死循环）而中止操作。",
    rfc: "RFC 5842 §7.2",
    cacheable: false,
    enUsage:
      "Check proxy forwarding loops, rewrite rules, or cyclic WebDAV bindings.",
    zhUsage: "排查反向代理转发环路、重写规则死循环或目录循环引用。",
    keywords: ["5xx", "loop", "cycle", "webdav", "死循环", "循环检测"],
  },
  {
    code: 511,
    phrase: "Network Authentication Required",
    subcategory: "http-5xx",
    zhName: "需要网络认证",
    enDesc:
      "The client needs to authenticate to gain network access (typically returned by captive portals on public Wi-Fi).",
    zhDesc:
      "客户端需先完成网络层认证才能访问外部网络（常见于公共 Wi-Fi 强制登录页 Captive Portal）。",
    rfc: "RFC 6585 §6",
    cacheable: false,
    enUsage:
      "Indicates an intercepting network portal rather than the origin API server.",
    zhUsage: "通常由公共 Wi-Fi 或企业准入网关拦截返回，而非目标业务服务器。",
    keywords: [
      "5xx",
      "wifi",
      "captive-portal",
      "network",
      "网络认证",
      "认证页",
    ],
  },
];

/**
 * Built-in HTTP status code entries formatted as CommandEntry items for T-63.
 *
 * 适配 T-63 常用命令速查的内置 HTTP 状态码条目集合（共 49 项）。
 */
export const httpStatusEntries: CommandEntry[] = HTTP_STATUS_SPECS.map(
  (spec) => {
    const statusLine = `${spec.code} ${spec.phrase}`;
    const classPrefix = `${Math.floor(spec.code / 100)}xx`;
    return {
      id: `http-status-${spec.code}`,
      category: "http-status",
      subcategory: spec.subcategory,
      name: {
        en: statusLine,
        zh: `${spec.code} ${spec.zhName}`,
      },
      command: statusLine,
      description: {
        en: spec.enDesc,
        zh: spec.zhDesc,
      },
      keywords: [
        "http",
        "status",
        "status-code",
        "状态码",
        "http状态码",
        String(spec.code),
        spec.phrase,
        spec.zhName,
        classPrefix,
        spec.rfc,
        spec.cacheable ? "cacheable" : "non-cacheable",
        ...spec.keywords,
      ],
      tags: [
        "http",
        classPrefix,
        String(spec.code),
        spec.cacheable ? "cacheable" : "dynamic",
        "safe",
      ],
      platforms: ["linux", "macos", "windows"],
      risk: "safe",
      parameters: [
        {
          name: "Status Code",
          description: {
            en: `${spec.code} (${classPrefix}) · ${spec.rfc}`,
            zh: `${spec.code}（${classPrefix}）· ${spec.rfc}`,
          },
        },
        {
          name: "Cacheable",
          description: {
            en: spec.cacheable
              ? "Cacheable by default (heuristic caching allowed unless headers forbid)."
              : "Not cacheable by default unless explicit freshness headers are present.",
            zh: spec.cacheable
              ? "默认可缓存（除非响应头显式禁止缓存）。"
              : "默认不可缓存（需显式缓存控制头才允许缓存）。",
          },
        },
        {
          name: "Guidance",
          description: {
            en: spec.enUsage,
            zh: spec.zhUsage,
          },
        },
        {
          name: "Dataset",
          description: {
            en: `Static local table (${HTTP_STATUS_DATASET_VERSION}); no HTTP requests are sent.`,
            zh: `本地静态数据表（${HTTP_STATUS_DATASET_VERSION}），不发起任何 HTTP 请求。`,
          },
        },
      ],
      examples: [
        {
          command: spec.example ?? `HTTP/1.1 ${statusLine}`,
          description: {
            en: "Standard HTTP/1.1 response status line.",
            zh: "标准 HTTP/1.1 响应状态行示例。",
          },
        },
      ],
    };
  },
);
