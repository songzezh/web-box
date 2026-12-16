import type { LocalizedToolGuide } from "../types";

export const apiClientGuide: LocalizedToolGuide = {
  en: {
    toolId: "api-client",
    module: "dev-test",
    name: "API Client",
    summary:
      "Lightweight pure in-memory, file-driven RESTful API workbench with Postman v2.1 & cURL import/export, {{var}} variables, and masked debug reports.",
    quickStart: [
      "Enter an HTTP method and URL directly, or click Import in the left sidebar (or drag & drop files) to load a Postman Collection v2.1, Postman Environment, cURL, or PowerShell script.",
      "Configure Query Params, Headers, Auth (Bearer / Basic / API Key), or Request Body (form-data / urlencoded / raw JSON).",
      "Select an active Environment in the top toolbar to resolve {{variable}} placeholders with real-time URL preview.",
      "Click Send (or press Ctrl / Cmd + Enter) to execute the request, or Cancel to abort an in-flight call.",
      "Inspect the response body, headers, and timing in the bottom pane, and export multi-dialect cURL, raw response files, masked debug reports, or Postman JSON.",
    ],
    features: [
      {
        title: "Collections Tree & Session History",
        description:
          "Organize requests into collections and folders in the collapsible sidebar, or replay up to 100 in-session history snapshots.",
      },
      {
        title: "Environment & Collection {{var}} Substitution",
        description:
          "Manage multiple environments and collection-level variables with secret masking and an inline resolved-URL preview strip.",
      },
      {
        title: "JSON Body Editor & Request Builder",
        description:
          "Bidirectional URL/Params sync, common Header/Content-Type suggestions, timeout presets (10s–120s), and a syntax-highlighted JSON body editor with line numbers, smart indent, auto-pair, and {{var}}-compatible format/minify.",
      },
      {
        title: "Multi-Format Import & Export",
        description:
          "Import Postman Collection v2.1, Postman Environment, Bash/CMD/PowerShell cURL, and PowerShell Invoke-RestMethod/Invoke-WebRequest; export Bash/CMD/PowerShell cURL, raw response blobs, masked Markdown/JSON reports, and Postman JSON files.",
      },
    ],
    shortcuts: [
      { keys: "Ctrl / Cmd + Enter", action: "Send the active HTTP request" },
      {
        keys: "Enter",
        action: "Send request when focused inside the URL input",
      },
      {
        keys: "ArrowUp / ArrowDown",
        action:
          "Adjust the Request / Response split height when focused on the splitter",
      },
    ],
    tipsOrLimits: [
      "Strictly pure in-memory and file-driven: zero localStorage, sessionStorage, or IndexedDB persistence. Export collections/environments before closing the tab (a beforeunload warning triggers when unexported changes exist).",
      "Requests are executed directly via the browser Fetch API and are subject to target server CORS headers, browser-forbidden headers, and HTTPS→HTTP mixed-content restrictions.",
      "Postman pre-request and test scripts are safely ignored on import and never executed.",
    ],
    faq: [
      {
        q: "Why did my request fail with a CORS or network error?",
        a: "Because requests run directly from your browser without a proxy server, the target API must allow your origin via Access-Control-Allow-Origin headers (or you can export the request as cURL to run in a terminal).",
      },
      {
        q: "Where are my tokens and collections stored?",
        a: "Nowhere on disk. Everything lives strictly in browser memory for the current tab session and is cleared on refresh or close.",
      },
    ],
  },
  "zh-CN": {
    toolId: "api-client",
    module: "dev-test",
    name: "RESTful API 调试工具",
    summary:
      "轻量级纯内存、文件驱动的 RESTful API 调试工作台，支持 Postman v2.1 / cURL 导入导出、{{var}} 变量替换与脱敏调试报告。",
    quickStart: [
      "直接在顶部选择 HTTP 方法并输入 URL，或通过左侧栏「导入」（支持拖拽文件）加载 Postman Collection v2.1、Environment、cURL 或 PowerShell 脚本。",
      "在请求构造区按需配置 Params、Headers、Auth（Bearer / Basic / API Key）或 Body（form-data / x-www-form-urlencoded / raw JSON）。",
      "在顶部紧凑工具栏切换当前环境，URL 与请求体中的 {{变量名}} 将实时解析并在预览条中展示。",
      "点击「发送」（或按 Ctrl / Cmd + Enter）发起请求，发送中可随时点击「取消」中止。",
      "在下方响应区查看响应体、响应头与耗时，并支持导出 Bash / CMD / PowerShell 多终端 cURL、原始响应文件、脱敏调试报告或 Postman JSON。",
    ],
    features: [
      {
        title: "集合树管理与会话内临时历史",
        description:
          "左侧可折叠边栏支持创建/管理多套集合与目录树，同时记录最近最多 100 条会话内请求快照，支持随时回放。",
      },
      {
        title: "{{var}} 环境变量与集合变量替换",
        description:
          "支持环境变量与集合级变量管理、敏感变量脱敏展示，并在 URL 下方实时呈现变量替换后的完整地址与混合内容提醒。",
      },
      {
        title: "增强型请求构造与 JSON Body 编辑器",
        description:
          "支持 URL 与 Query Params 双向同步、常用请求头补全、10s–120s 超时切换，以及带行号、语法高亮、智能缩进、括号补全与兼容 {{var}} 格式化/压缩的 JSON 编辑器。",
      },
      {
        title: "多方言导入与多格式导出",
        description:
          "支持导入 Postman Collection v2.1 / Environment、Bash / CMD / PowerShell cURL 及 PowerShell Invoke-RestMethod/Invoke-WebRequest；支持导出多终端 cURL、原始响应、脱敏 Markdown/JSON 报告及 Postman JSON。",
      },
    ],
    shortcuts: [
      { keys: "Ctrl / Cmd + Enter", action: "发送当前 HTTP 请求" },
      { keys: "Enter", action: "聚焦 URL 输入框时直接发送请求" },
      {
        keys: "ArrowUp / ArrowDown",
        action: "聚焦上下分隔条时微调请求区与响应区的高度比例",
      },
    ],
    tipsOrLimits: [
      "严格纯内存与文件驱动架构：严禁写入 localStorage、sessionStorage 或 IndexedDB；页面刷新或关闭即销毁数据，存在未导出变更时会触发离开确认提示。",
      "请求由浏览器 Fetch API 直接发出，无后端代理，受目标服务 CORS 跨域策略、浏览器受限请求头及 HTTPS→HTTP 混合内容策略约束。",
      "导入 Postman 集合时会自动忽略 Pre-request / Test 脚本，确保纯静态安全运行。",
    ],
    faq: [
      {
        q: "为什么请求出现 CORS 跨域错误？",
        a: "本工具直接在浏览器端发起请求且不经过第三方代理，目标接口需返回允许当前源的 CORS 响应头；也可一键导出 cURL 命令在本地终端执行。",
      },
      {
        q: "关闭页面后我的集合和 Token 会留在浏览器里吗？",
        a: "不会。所有请求、环境与历史均仅保存在当前标签页内存中，关闭或刷新后自动清空；如需复用请导出为 Postman JSON 文件。",
      },
    ],
  },
};
