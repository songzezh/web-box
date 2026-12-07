/**
 * @file Route-local bilingual dictionary (en / zh-CN) for the RESTful API Client tool.
 *
 * RESTful API 调试工具的路由级双语词典（中 / 英）。
 */
import i18n from "../../i18n";
import { useTranslation } from "react-i18next";

export const en = {
  // General & Toolbar
  importBtn: "Import",
  newCollection: "New Collection",
  newRequest: "New Request",
  newFolder: "New Folder",
  saveToCollection: "Save to Collection",
  requestNamePlaceholder: "Request name",
  environmentNone: "No Environment",
  manageEnvironments: "Environments",
  exportMenu: "Export",
  toggleSidebar: "Toggle sidebar",
  collapseSidebar: "Collapse sidebar",
  expandSidebar: "Expand sidebar",
  helpTitle: "RESTful API Client",
  helpDesc:
    "Import Postman Collection v2.1, Postman Environment, or cURL commands, debug HTTP APIs with {{var}} substitution, and export responses, reports, or collections.",
  helpShortcutSend: "Ctrl / Cmd + Enter — Send active request",
  helpCorsNote:
    "Browser Fetch runs directly from your browser; target servers must allow CORS for cross-origin requests.",

  // Sidebar
  tabCollections: "Collections",
  tabHistory: "History",
  searchPlaceholder: "Filter by name or URL…",
  filterAllMethods: "All",
  collectionsEmptyTitle: "No collections loaded",
  collectionsEmptyHint:
    "Drop a Postman v2.1 JSON / Environment file here, click Import, or create a new collection.",
  historyEmptyTitle: "No session history",
  historyEmptyHint:
    "Requests you send will appear here so you can restore them.",
  clearHistory: "Clear",
  deleteItem: "Delete",
  removeCollection: "Remove collection",
  exportCollectionAction: "Export Collection v2.1",
  collectionVarsAction: "Variables",
  addRequestToCollection: "Add request",
  addFolderToCollection: "Add folder",
  dropHint: "Drop Postman Collection / Environment JSON or cURL file",

  // Request Builder
  urlPlaceholder:
    "Enter request URL (e.g. https://api.example.com/v1/users or {{baseUrl}}/users)",
  send: "Send",
  cancel: "Cancel",
  sending: "Sending…",
  timeoutLabel: "Timeout",
  timeoutSeconds: "{{sec}}s",
  tabParams: "Params",
  tabHeaders: "Headers",
  tabAuth: "Auth",
  tabBody: "Body",
  resolvedUrlLabel: "Resolved",
  unresolvedVarHint: "Undefined variable",
  varSourceEnv: "Environment",
  varSourceCollection: "Collection",
  varSecretValue: "Secret (masked)",
  mixedContentWarning:
    "Mixed Content notice: this page is served over HTTPS while the target URL uses HTTP (non-localhost). Browsers may block the request.",

  // Key-Value Editors
  kvKey: "Key",
  kvValue: "Value",
  kvType: "Type",
  kvAddRow: "Add row",
  kvEmptyParams:
    "No query parameters. Add a row or paste a URL containing ?key=value.",
  kvEmptyHeaders: "No custom headers configured.",
  forbiddenHeadersWarning:
    "Browser Fetch restricts setting forbidden headers ({{headers}}). They may be ignored by the browser, though they are preserved when exporting cURL.",

  // Auth
  authTypeLabel: "Auth Type",
  authNone: "No Auth",
  authBearer: "Bearer Token",
  authBasic: "Basic Auth",
  authApiKey: "API Key",
  authNoneHint:
    "This request does not send an authorization header automatically.",
  authTokenLabel: "Token",
  authTokenPlaceholder: "Paste token or use {{token}}",
  authUsernameLabel: "Username",
  authPasswordLabel: "Password",
  authApiKeyNameLabel: "Key Name",
  authApiKeyValueLabel: "Key Value",
  authApiKeyAddToLabel: "Add To",
  authApiKeyHeader: "Header",
  authApiKeyQuery: "Query Params",
  authAutoHeaderHint:
    "Automatically injected at send & export time unless manually overridden in Headers.",

  // Body
  bodyNone: "none",
  bodyJson: "JSON",
  bodyFormData: "form-data",
  bodyUrlencoded: "x-www-form-urlencoded",
  bodyRaw: "raw",
  bodyNoneHint: "This request does not have a body.",
  bodyGetHeadHint: "GET and HEAD requests do not send a request body.",
  bodyFormatJson: "Format JSON",
  bodyJsonValid: "Valid JSON",
  bodyJsonInvalid: "Invalid JSON",
  bodyContentTypeAuto: "Auto Content-Type: application/json",
  bodyRawLangText: "Text",
  bodyRawLangXml: "XML",
  bodyRawLangHtml: "HTML",
  bodyFormText: "Text",
  bodyFormFile: "File",
  bodyChooseFile: "Choose file",
  bodyNoFile: "No file selected",
  bodyClearFile: "Clear file",
  bodyAddField: "Add field",

  // Response Viewer
  responseEmptyTitle: "Send a request to inspect the response",
  responseEmptyHint: "Press Ctrl / Cmd + Enter or click Send.",
  responseLoading: "Waiting for response…",
  responseTabBody: "Body",
  responseTabHeaders: "Headers",
  viewPretty: "Pretty",
  viewRaw: "Raw",
  viewPreview: "Preview",
  responseSearchPlaceholder: "Search response…",
  responseSearchMatches: "{{count}} matches",
  copyBody: "Copy",
  downloadRaw: "Download",
  exportReport: "Report",
  expandAll: "Expand all",
  collapseAll: "Collapse all",
  previewUnavailable:
    "Visual preview is available for HTML and image responses.",
  responseHeadersEmpty:
    "No response headers exposed (CORS may hide non-safelisted headers).",
  copyHeader: "Copy header",
  errorCorsTitle:
    "Request failed — possibly blocked by CORS or network unreachable",
  errorCorsBody:
    "The browser threw a network TypeError. Common causes: the target server did not return Access-Control-Allow-Origin headers, the host is unreachable, or TLS/Mixed-Content blocked the call.",
  errorCorsTipCurl:
    "Tip: Copy as cURL to verify the endpoint from your local terminal.",
  errorTimeoutTitle: "Request timed out",
  errorAbortedTitle: "Request cancelled",
  errorInvalidUrlTitle: "Invalid request URL",
  errorUnknownTitle: "Request failed",

  // Import Modal
  importModalTitle: "Import Collection, Environment, cURL, or PowerShell",
  importDropTitle:
    "Drop .json, .sh, .cmd, .ps1, or .txt files here, or click to select",
  importDropSubtitle:
    "Auto-detects Postman v2.1 Collection/Environment, cURL (Bash / CMD / PowerShell), and PowerShell scripts",
  importSelectFiles: "Choose Files",
  importPasteLabel: "Or paste JSON / cURL / PowerShell script directly",
  importPastePlaceholder:
    "Paste Postman JSON, cURL (Bash / CMD / PowerShell curl.exe), or Invoke-WebRequest / Invoke-RestMethod script",
  importDetectedCollection: "Detected: Postman Collection v2.1",
  importDetectedEnvironment: "Detected: Postman Environment",
  importDetectedCurl: "Detected: cURL Command",
  importDetectedCurlBash: "Detected: cURL (Bash)",
  importDetectedCurlCmd: "Detected: cURL (CMD)",
  importDetectedCurlPowershell: "Detected: cURL (PowerShell)",
  importDetectedPowershell: "Detected: PowerShell ({{cmdlet}})",
  importDetectedUnknown:
    "Waiting for valid Postman JSON, cURL, or PowerShell script",
  importSubmit: "Import",
  importCancel: "Cancel",
  importSuccessCollection:
    'Imported collection "{{name}}" ({{count}} requests)',
  importIgnoredScripts:
    "Ignored {{count}} unsupported Pre-request / Tests script(s); requests remain intact.",
  importSuccessEnvironment:
    'Imported environment "{{name}}" ({{count}} variables)',
  importSuccessCurl: "Parsed cURL and loaded into the active request",
  importSuccessRequestFormat: "Imported {{format}} into the active request",
  importWarnFilePlaceholders:
    "Detected local file placeholder(s) ({{files}}). Re-select the local file(s) in Body → form-data before sending.",
  importWarnForbiddenHeaders:
    "Imported browser-restricted header(s) ({{headers}}). Browsers may ignore them during Fetch, while cURL export preserves them.",
  importFailed: "Import failed: {{reason}}",

  // Environment Modal
  envModalTitle: "Environments & Variables",
  envTabEnvironments: "Environments",
  envTabCollectionVars: "Collection Variables",
  envNewName: "New Environment",
  envCreateBtn: "New",
  envDeleteBtn: "Delete",
  envExportBtn: "Export JSON",
  envNameLabel: "Environment Name",
  envActiveBtn: "Active",
  envActivateBtn: "Set Active",
  envEmptyList:
    "No environments yet. Create one or import a Postman Environment JSON.",
  envVarKeyPlaceholder: "Variable name (e.g. baseUrl)",
  envVarValuePlaceholder: "Value",
  envVarSecret: "Secret",
  envVarDefault: "Default",
  envToggleReveal: "Toggle visibility",
  envPrecedenceHint:
    "Precedence: Active Environment variables override Collection variables of the same name.",
  envNoActiveCollection:
    "Select or create a collection to edit collection-level variables.",
  envCollectionVarsTitle: 'Collection Variables — "{{name}}"',
  envClose: "Done",

  // Export Modal
  exportModalTitle: "Export & Share",
  exportTabReport: "Debug Report",
  exportTabCurl: "cURL",
  exportTabCollection: "Collection v2.1",
  exportTabEnvironment: "Environment",
  exportMaskSecrets: "Mask sensitive headers & secret variables (***)",
  exportFormatLabel: "Format",
  exportFormatMd: "Markdown (.md)",
  exportFormatJson: "JSON (.json)",
  exportCopyBtn: "Copy",
  exportDownloadBtn: "Download",
  exportCurlTargetBash: "cURL (Bash)",
  exportCurlTargetCmd: "cURL (CMD)",
  exportCurlTargetPowershell: "cURL (PowerShell)",
  exportCurlMultiline: "Multiline",
  exportCurlLongFlags: "Long flags (--header)",
  exportCurlResolveVars: "Resolve variables",
  exportCurlMaskShort: "Mask secrets",
  exportCurlFollowRedirects: "Follow redirects (-L)",
  exportCurlCopiedDialect: "Copied {{dialect}}",
  exportMenuQuickCopyCurl: "Quick copy {{dialect}}",
  exportMenuOpenCurl: "Export cURL (Formats & Options)…",
  exportMenuOpenReport: "Debug Report (MD / JSON)…",
  exportMenuOpenCollection: "Collection v2.1 JSON…",
  exportMenuOpenEnvironment: "Environment JSON…",
  exportSelectCollection: "Select collection",
  exportSelectEnvironment: "Select environment",
  exportNoCollections: "No collections in memory to export.",
  exportNoEnvironments: "No environments in memory to export.",
  exportCopied: "Copied to clipboard",
  exportCopyFailed: "Copy failed. Please copy manually.",
  exportDownloaded: "Downloaded {{filename}}",
  toastRequestSaved: 'Saved "{{name}}" to collection',
  toastCollectionCreated: 'Created collection "{{name}}"',
  toastCollectionRemoved: 'Removed collection "{{name}}"',
  toastEnvCreated: 'Created environment "{{name}}"',
  toastEnvRemoved: 'Removed environment "{{name}}"',
  toastHistoryRestored: "Restored request and response from session history",
  toastJsonFormatted: "Formatted JSON body",
  toastJsonInvalid: "Cannot format invalid JSON: {{error}}",
};

export const zh: typeof en = {
  // General & Toolbar
  importBtn: "导入",
  newCollection: "新建集合",
  newRequest: "新建请求",
  newFolder: "新建目录",
  saveToCollection: "保存到集合",
  requestNamePlaceholder: "请求名称",
  environmentNone: "无环境",
  manageEnvironments: "环境管理",
  exportMenu: "导出",
  toggleSidebar: "切换侧边栏",
  collapseSidebar: "收起侧边栏",
  expandSidebar: "展开侧边栏",
  helpTitle: "RESTful API 调试工具",
  helpDesc:
    "支持导入/导出 Postman Collection v2.1、Postman Environment 与 cURL 命令，内置 {{var}} 变量替换引擎，支持响应预览与脱敏调试报告导出。",
  helpShortcutSend: "Ctrl / Cmd + Enter — 发送当前请求",
  helpCorsNote:
    "浏览器 Fetch 请求直接从客户端发出；跨域调用需要目标服务器配置允许的 CORS 响应头。",

  // Sidebar
  tabCollections: "集合",
  tabHistory: "会话历史",
  searchPlaceholder: "按名称或 URL 过滤…",
  filterAllMethods: "全部",
  collectionsEmptyTitle: "暂无已加载集合",
  collectionsEmptyHint:
    "可将 Postman v2.1 集合或环境 JSON 拖拽到此处，点击上方「导入」，或新建空白集合。",
  historyEmptyTitle: "暂无会话历史",
  historyEmptyHint: "发送请求后将在此记录请求与响应快照，点击即可还原现场。",
  clearHistory: "清空",
  deleteItem: "删除",
  removeCollection: "移除集合",
  exportCollectionAction: "导出 Postman v2.1",
  collectionVarsAction: "集合变量",
  addRequestToCollection: "新增请求",
  addFolderToCollection: "新增目录",
  dropHint: "松开以导入 Postman 集合 / 环境或 cURL 文件",

  // Request Builder
  urlPlaceholder:
    "输入请求地址（如 https://api.example.com/v1/users 或 {{baseUrl}}/users）",
  send: "发送",
  cancel: "取消",
  sending: "请求中…",
  timeoutLabel: "超时",
  timeoutSeconds: "{{sec}}s",
  tabParams: "Params",
  tabHeaders: "Headers",
  tabAuth: "Auth",
  tabBody: "Body",
  resolvedUrlLabel: "解析结果",
  unresolvedVarHint: "未定义变量",
  varSourceEnv: "环境变量",
  varSourceCollection: "集合变量",
  varSecretValue: "敏感变量（已掩码）",
  mixedContentWarning:
    "混合内容提示：当前页面运行在 HTTPS 下，解析后的目标地址为非 localhost 的 HTTP，浏览器可能会拦截该请求。",

  // Key-Value Editors
  kvKey: "参数名 (Key)",
  kvValue: "参数值 (Value)",
  kvType: "类型",
  kvAddRow: "添加一行",
  kvEmptyParams: "暂无查询参数，可点击下方添加或直接粘贴带 ?key=value 的 URL。",
  kvEmptyHeaders: "暂无自定义请求头。",
  forbiddenHeadersWarning:
    "检测到浏览器 Fetch 受限请求头（{{headers}}）：浏览器发送请求时可能会忽略这些头，但在导出 cURL 时仍会保留。",

  // Auth
  authTypeLabel: "鉴权方式",
  authNone: "无鉴权 (No Auth)",
  authBearer: "Bearer Token",
  authBasic: "Basic Auth",
  authApiKey: "API Key",
  authNoneHint: "当前请求不会自动附加鉴权头。",
  authTokenLabel: "Token",
  authTokenPlaceholder: "输入 Token 或使用 {{token}}",
  authUsernameLabel: "用户名",
  authPasswordLabel: "密码",
  authApiKeyNameLabel: "键名 (Key)",
  authApiKeyValueLabel: "键值 (Value)",
  authApiKeyAddToLabel: "注入位置",
  authApiKeyHeader: "请求头 (Header)",
  authApiKeyQuery: "查询参数 (Query Params)",
  authAutoHeaderHint:
    "发送请求与导出时将自动注入对应鉴权头或参数（若已在 Headers 中手动指定同名头则以手动配置为准）。",

  // Body
  bodyNone: "none",
  bodyJson: "JSON",
  bodyFormData: "form-data",
  bodyUrlencoded: "x-www-form-urlencoded",
  bodyRaw: "raw",
  bodyNoneHint: "当前请求不包含请求体。",
  bodyGetHeadHint: "GET 与 HEAD 请求不会发送请求体。",
  bodyFormatJson: "格式化 JSON",
  bodyJsonValid: "JSON 合法",
  bodyJsonInvalid: "JSON 语法有误",
  bodyContentTypeAuto: "自动附加 Content-Type: application/json",
  bodyRawLangText: "Text",
  bodyRawLangXml: "XML",
  bodyRawLangHtml: "HTML",
  bodyFormText: "文本",
  bodyFormFile: "文件",
  bodyChooseFile: "选择文件",
  bodyNoFile: "未选择文件",
  bodyClearFile: "清除",
  bodyAddField: "添加字段",

  // Response Viewer
  responseEmptyTitle: "发送请求后在此查看响应结果",
  responseEmptyHint: "可按 Ctrl / Cmd + Enter 或点击「发送」按钮发起请求。",
  responseLoading: "正在等待服务器响应…",
  responseTabBody: "Body",
  responseTabHeaders: "Headers",
  viewPretty: "Pretty",
  viewRaw: "Raw",
  viewPreview: "Preview",
  responseSearchPlaceholder: "在响应内容中搜索…",
  responseSearchMatches: "{{count}} 处匹配",
  copyBody: "复制",
  downloadRaw: "下载响应",
  exportReport: "调试报告",
  expandAll: "全部展开",
  collapseAll: "全部折叠",
  previewUnavailable: "仅当响应为 HTML 或图片（image/*）时支持可视化预览。",
  responseHeadersEmpty:
    "未获取到可见响应头（受浏览器 CORS 策略限制，仅暴露允许的响应头）。",
  copyHeader: "复制该响应头",
  errorCorsTitle: "请求失败 — 可能被目标服务器 CORS 策略拦截或网络不可达",
  errorCorsBody:
    "浏览器 Fetch 抛出了网络 TypeError。常见原因：目标接口未返回允许当前源的 Access-Control-Allow-Origin 响应头、目标服务不可达，或 HTTPS 页面访问 HTTP 触发了混合内容拦截。",
  errorCorsTipCurl:
    "提示：可通过「导出 cURL」复制到本地终端排查目标接口是否正常。",
  errorTimeoutTitle: "请求超时",
  errorAbortedTitle: "请求已取消",
  errorInvalidUrlTitle: "请求地址无效",
  errorUnknownTitle: "请求异常",

  // Import Modal
  importModalTitle: "导入集合、环境、cURL 或 PowerShell",
  importDropTitle:
    "拖拽 .json、.sh、.cmd、.ps1 或 .txt 文件到此处，或点击选择本地文件",
  importDropSubtitle:
    "自动识别 Postman v2.1 集合/环境、多方言 cURL（Bash / CMD / PowerShell）及 PowerShell 脚本",
  importSelectFiles: "选择本地文件",
  importPasteLabel: "或直接粘贴 JSON / cURL / PowerShell 脚本",
  importPastePlaceholder:
    "粘贴 Postman JSON、cURL（Bash / Windows CMD / PowerShell curl.exe）或 Invoke-WebRequest / Invoke-RestMethod 脚本",
  importDetectedCollection: "已识别：Postman Collection v2.1 集合",
  importDetectedEnvironment: "已识别：Postman Environment 环境",
  importDetectedCurl: "已识别：cURL 命令",
  importDetectedCurlBash: "已识别：cURL (Bash)",
  importDetectedCurlCmd: "已识别：cURL (CMD)",
  importDetectedCurlPowershell: "已识别：cURL (PowerShell)",
  importDetectedPowershell: "已识别：PowerShell ({{cmdlet}})",
  importDetectedUnknown: "等待输入有效的 Postman JSON、cURL 或 PowerShell 脚本",
  importSubmit: "确认导入",
  importCancel: "取消",
  importSuccessCollection: "已导入集合「{{name}}」（共 {{count}} 个接口）",
  importIgnoredScripts:
    "已忽略 {{count}} 段暂不支持的 Pre-request / Tests 脚本，主体请求保留可用。",
  importSuccessEnvironment: "已导入环境「{{name}}」（共 {{count}} 个变量）",
  importSuccessCurl: "已解析 cURL 并回填到当前请求编辑区",
  importSuccessRequestFormat: "已识别并导入 {{format}} 至当前请求编辑区",
  importWarnFilePlaceholders:
    "检测到本地文件占位项（{{files}}），发送前请在 Body → form-data 中重新选择本地文件。",
  importWarnForbiddenHeaders:
    "已导入浏览器受限请求头（{{headers}}），浏览器 Fetch 发送时可能忽略它们，但导出 cURL 时仍会保留。",
  importFailed: "导入失败：{{reason}}",

  // Environment Modal
  envModalTitle: "环境变量与集合变量管理",
  envTabEnvironments: "环境变量",
  envTabCollectionVars: "集合变量",
  envNewName: "新建环境",
  envCreateBtn: "新建环境",
  envDeleteBtn: "删除环境",
  envExportBtn: "导出 JSON",
  envNameLabel: "环境名称",
  envActiveBtn: "当前生效",
  envActivateBtn: "设为当前环境",
  envEmptyList:
    "暂无环境，可点击新建环境或导入 Postman Environment JSON 文件。",
  envVarKeyPlaceholder: "变量名（如 baseUrl）",
  envVarValuePlaceholder: "变量值",
  envVarSecret: "敏感",
  envVarDefault: "普通",
  envToggleReveal: "显示 / 隐藏敏感值",
  envPrecedenceHint:
    "变量优先级：当前激活的环境变量 > 当前所属集合的集合变量。",
  envNoActiveCollection: "请先在左侧选中或创建一个集合，以管理其集合级变量。",
  envCollectionVarsTitle: "集合变量 —「{{name}}」",
  envClose: "完成",

  // Export Modal
  exportModalTitle: "导出与分享",
  exportTabReport: "调试报告",
  exportTabCurl: "cURL 命令",
  exportTabCollection: "Postman 集合",
  exportTabEnvironment: "Postman 环境",
  exportMaskSecrets:
    "敏感信息脱敏（自动将 Authorization/Cookie/API Key 及 secret 变量替换为 ***）",
  exportFormatLabel: "导出格式",
  exportFormatMd: "Markdown (.md)",
  exportFormatJson: "JSON (.json)",
  exportCopyBtn: "复制内容",
  exportDownloadBtn: "下载文件",
  exportCurlTargetBash: "cURL (Bash)",
  exportCurlTargetCmd: "cURL (CMD)",
  exportCurlTargetPowershell: "cURL (PowerShell)",
  exportCurlMultiline: "多行格式",
  exportCurlLongFlags: "长参数 (--header)",
  exportCurlResolveVars: "替换变量",
  exportCurlMaskShort: "敏感脱敏",
  exportCurlFollowRedirects: "跟随重定向 (-L)",
  exportCurlCopiedDialect: "已复制 {{dialect}}",
  exportMenuQuickCopyCurl: "快速复制 {{dialect}}",
  exportMenuOpenCurl: "导出 cURL（多终端格式）…",
  exportMenuOpenReport: "调试报告（MD / JSON）…",
  exportMenuOpenCollection: "Postman 集合 v2.1…",
  exportMenuOpenEnvironment: "Postman 环境…",
  exportSelectCollection: "选择集合",
  exportSelectEnvironment: "选择环境",
  exportNoCollections: "当前内存中没有可导出的集合。",
  exportNoEnvironments: "当前内存中没有可导出的环境。",
  exportCopied: "已复制到剪贴板",
  exportCopyFailed: "复制失败，请手动选中复制",
  exportDownloaded: "已导出 {{filename}}",
  toastRequestSaved: "已保存「{{name}}」到集合",
  toastCollectionCreated: "已创建集合「{{name}}」",
  toastCollectionRemoved: "已移除集合「{{name}}」",
  toastEnvCreated: "已创建环境「{{name}}」",
  toastEnvRemoved: "已移除环境「{{name}}」",
  toastHistoryRestored: "已从会话历史还原请求与响应现场",
  toastJsonFormatted: "JSON 请求体已格式化",
  toastJsonInvalid: "JSON 语法有误，无法格式化：{{error}}",
};

i18n.addResourceBundle("en", "apiClient", en);
i18n.addResourceBundle("zh-CN", "apiClient", zh);

export function useApiClientTranslation() {
  const { i18n: instance } = useTranslation();
  const isZh = instance.resolvedLanguage === "zh-CN";
  return {
    isZh,
    t: (key: keyof typeof en, options?: Record<string, unknown>) =>
      String(
        instance.t(key, {
          ns: "apiClient",
          defaultValue: en[key],
          ...options,
        }),
      ),
  };
}
