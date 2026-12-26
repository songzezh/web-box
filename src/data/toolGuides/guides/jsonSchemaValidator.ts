import type { LocalizedToolGuide } from "../types";

export const jsonSchemaValidatorGuide: LocalizedToolGuide = {
  en: {
    toolId: "json-schema-validator",
    module: "data-format",
    name: "JSON Schema Validator",
    summary:
      "Validate JSON Schema definitions and JSON instance data purely in browser memory with Draft 2020-12/2019-09/Draft-07 support, remote $ref hard-blocking, format checks, and clickable line/column error navigation.",
    quickStart: [
      "Paste or import a local .json file into the left JSON Schema editor and right JSON Data editor (or pick a preset from Load Example).",
      "Choose Auto-detect or manually select a supported Draft (2020-12, 2019-09, or Draft-07), and toggle format validation on or off.",
      "Click Validate (or press Ctrl / Cmd + Enter) to run the 4-stage local validation pipeline.",
      "Inspect the top summary banner and the collapsible error list below; click any Line/Col badge to jump and highlight that exact code point in the editor.",
      "Copy or download the structured .json error report, or click Clear to wipe inputs, results, and reset options.",
    ],
    features: [
      {
        title: "4-Stage Diagnostic Pipeline",
        description:
          "Separates Schema JSON syntax errors, Schema meta-validation & security checks, Data JSON syntax errors, and All-Errors instance validation so root causes are never mixed.",
      },
      {
        title: "Draft Whitelist & Local $defs/$ref",
        description:
          "Supports Draft 2020-12 (default), Draft 2019-09, and Draft-07 with automatic $schema detection, boolean schemas, local #/$defs & #/definitions pointers, local $anchor, and embedded $id resources.",
      },
      {
        title: "Explicit Format Validation Toggle",
        description:
          "Validates 10 whitelisted formats when enabled (email, uri, date, time, date-time, uuid, ipv4, ipv6, hostname, json-pointer); when disabled, format is treated purely as an annotation.",
      },
      {
        title: "Clickable Line/Column Positioning & Local Pane Tools",
        description:
          "Maps every JSON Pointer (and missing required parent objects) to 1-based line and Unicode code-point column using the T-02 position engine; each pane includes Format, Minify, Soft Wrap, live cursor Ln/Col, and in-memory .json import.",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "Run JSON Schema validation from either editor",
      },
      {
        keys: "Shift + Alt + F",
        action: "Format the currently focused editor (Schema or JSON Data)",
      },
    ],
    tipsOrLimits: [
      "100% local browser execution using a CSP-safe interpretive engine (no eval/new Function), zero network uploads, zero logging, and zero browser storage persistence (no localStorage, sessionStorage, or IndexedDB).",
      "Remote $ref / $dynamicRef URIs (http://, https://, file://, etc.) that are not embedded inside the current Schema document are hard-blocked with zero outbound network requests.",
      "Unconditional circular $ref loops, duplicate object keys, and unsupported $schema drafts are rejected explicitly rather than silently downgraded.",
      "Default input limits are 2 MiB for Schema and 5 MiB for JSON Data (UTF-8 bytes); displayed instance errors are capped at 1,000 items with total error counting and truncation notice.",
    ],
    faq: [
      {
        q: "Why was my external $ref URL blocked?",
        a: "To guarantee zero outbound network traffic and protect privacy, only local document references (#/$defs/..., #/definitions/..., local $anchor, or embedded $id sub-schemas) are resolved.",
      },
      {
        q: "Why does clicking a missing `required` error jump to the parent object?",
        a: "Because the missing property does not exist in the JSON text yet, the validator maps `required` errors to the opening location of the owning parent object.",
      },
    ],
  },
  "zh-CN": {
    toolId: "json-schema-validator",
    module: "data-format",
    name: "JSON Schema 校验",
    summary:
      "纯浏览器本地内存执行 JSON Schema 合法性检查与 JSON 实例数据校验，支持 Draft 2020-12 / 2019-09 / Draft-07、远程 $ref 硬拦截、format 白名单开关及点击错误精准行列跳转。",
    quickStart: [
      "在左侧 JSON Schema 编辑区与右侧待校验 JSON 数据编辑区粘贴文本或纯内存导入本地 .json 文件（也可从「加载示例」下拉菜单体验）。",
      "选择 Draft 版本（自动识别 / 2020-12 / 2019-09 / Draft-07），并按需开启或关闭「format 校验」开关。",
      "点击「执行校验」（或按快捷键 Ctrl / Cmd + Enter）启动四阶段纯本地校验。",
      "在首屏状态栏查看通过/失败摘要，或展开下方结构化错误面板，按关键字/路径筛选并点击「第 X 行，第 Y 列」一键跳转高亮定位。",
      "支持一键复制或下载 .json 错误报告；点击「清空」可重置两栏输入、校验结果与默认配置。",
    ],
    features: [
      {
        title: "四阶段清晰诊断流水线",
        description:
          "依次执行 Schema JSON 语法校验、Schema 合法性与安全检查、待校验 JSON 语法校验与全量实例校验，严格区分语法错、Schema 定义错、安全拦截与数据不匹配。",
      },
      {
        title: "Draft 白名单与本地 $defs/$ref 解析",
        description:
          "支持 Draft 2020-12（默认）、Draft 2019-09 与 Draft-07，支持自动识别 $schema、布尔 Schema、本地 #/$defs 与 #/definitions 引用、本地 $anchor 及同文档内嵌 $id 资源。",
      },
      {
        title: "显式 format 格式校验开关",
        description:
          "默认开启，支持白名单内 10 种常用格式：email、uri、date、time、date-time、uuid、ipv4、ipv6、hostname、json-pointer；关闭后仅将 format 视为注释（Annotation）。",
      },
      {
        title: "精准行列跳转与双栏独立辅助工具",
        description:
          "复用 T-02 的 1-based 行号与 Unicode 码点列号口径，缺失 required 属性自动定位到所属父对象；双栏各自提供格式化、压缩、软换行、实时光标 Ln/Col 与纯内存 .json 导入。",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "在任一编辑区聚焦时立即执行 JSON Schema 校验",
      },
      {
        keys: "Shift + Alt + F",
        action: "格式化当前聚焦的编辑区（Schema 或待校验 JSON）",
      },
    ],
    tipsOrLimits: [
      "纯浏览器本地内存执行，采用无 eval / new Function 的 CSP 安全解释型引擎；零网络上传、零日志打印、零持久化（不写入 localStorage、sessionStorage 或 IndexedDB）。",
      "严格安全红线：凡包含 http://、https://、file:// 等外部 URI 且未内嵌在当前文档中的远程 $ref / $dynamicRef，均会立即硬拦截并确保浏览器 Network 面板零外发请求。",
      "自动检测无终止条件的循环 $ref、重复对象键与不支持的 $schema 版本并明确报错，不静默降级或产生伪成功输出。",
      "默认输入上限为 Schema 2 MiB、待校验 JSON 5 MiB（UTF-8 字节）；全量错误列表默认最多展示 1,000 条并在超出时提示截断与总错误数。",
    ],
    faq: [
      {
        q: "为什么包含 http/https 链接的 $ref 会被拦截？",
        a: "为确保零外发网络请求与用户数据隐私，本工具严禁拉取远程 Schema，仅允许解析当前文档内的本地指针（#/$defs/...、#/definitions/...）、本地 $anchor 或同文档内嵌 $id 资源。",
      },
      {
        q: "为什么点击缺失必填字段（required）错误会跳转到父对象？",
        a: "由于缺失的字段尚未出现在 JSON 文本中，校验器会将其精准映射至所属父对象的起始行列，方便直接补充属性。",
      },
    ],
  },
};
