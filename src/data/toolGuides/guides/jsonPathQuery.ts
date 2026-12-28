import type { LocalizedToolGuide } from "../types";

export const jsonPathQueryGuide: LocalizedToolGuide = {
  en: {
    toolId: "jsonpath-query",
    module: "data-format",
    name: "JSONPath Query",
    summary:
      "Evaluate RFC 9535 JSONPath expressions against JSON documents purely in browser memory using a zero-eval AST interpreter, with normalized path extraction and clickable source line/column jump.",
    quickStart: [
      "Paste JSON text or import/drop a local .json file into the left JSON Data editor (or pick a dataset from Load Example).",
      "Enter a JSONPath expression starting with `$` in the top toolbar (or insert a preset from the Syntax menu).",
      "Click Query (or press Enter in the expression box / Ctrl or Cmd + Enter anywhere) to run local evaluation.",
      "Switch between JSON Result (2/4 spaces, minify, optional single-result unwrap) and Paths & Values; click any Ln/Col badge to jump and highlight that node in the left JSON editor.",
      "Copy or download the result as .json, or click Clear to reset all inputs, results, and view options.",
    ],
    features: [
      {
        title: "RFC 9535 Core Syntax & Safe Filter AST",
        description:
          "Supports root `$`, member access (`.name`, `['a.b']`, `[\"中文\"]`), wildcards (`.*`, `[*]`), positive/negative indices (`[0]`, `[-1]`), slices (`[start:end:step]`, `[::-1]`), unions (`[0, 2, -1]`), recursive descent (`..key`, `..*`), and filter expressions `[?(...)]` with `==`, `!=`, `<`, `<=`, `>`, `>=`, `&&`, `||`, `!`, existence tests (`@.isbn`), and whitelisted functions (`length()`, `count()`, `match()`, `search()`).",
      },
      {
        title: "Dual Result Views: JSON Result & Paths/Values",
        description:
          "Inspect matched values as formatted/minified JSON (with optional single-match unwrapping) or browse every RFC 9535 Normalized Path (`$['store']['book'][0]['price']`) alongside value type badges and one-click copy.",
      },
      {
        title: "Normalized Path to Source Line/Column Jump",
        description:
          "Reuses T-02's 1-based line and Unicode code-point column counting (`CRLF`/`LF`/`CR`, leading BOM aware). Clicking any match's `Ln X, Col Y` badge or a JSON syntax error badge focuses and scrolls the left editor directly to that token.",
      },
      {
        title: "Three-Stage Clear Diagnostics",
        description:
          "Separates JSON syntax errors (with line/column), JSONPath expression errors (with column jump), and evaluation/limit errors without leaking raw sensitive input text.",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "Execute the JSONPath query",
      },
      {
        keys: "Enter",
        action: "Execute query when focused in the JSONPath expression input",
      },
      {
        keys: "Shift + Alt + F",
        action: "Format the left JSON Data editor (2-space lossless RFC 8259)",
      },
    ],
    tipsOrLimits: [
      "100% pure local browser memory execution: zero eval / new Function (strict CSP compliant), zero outbound network requests, zero console logging, and zero browser storage persistence (no localStorage, sessionStorage, or IndexedDB).",
      "Prototype-chain properties (`__proto__`, `constructor`, `prototype`) are hard-blocked; only safe own properties are ever read.",
      "Built-in DoS guards enforce default caps of 5 MiB JSON input, 4,096-char expression, 200,000 evaluation steps, 10,000 match results (truncated with notice), and regex complexity/length checks for `match()` / `search()`.",
      "Zero matches is a valid query outcome (`0 items`), not an error; editing either JSON or expression immediately clears stale results.",
    ],
    faq: [
      {
        q: "Why does `[?(@.price === 10)]` report an unsupported operator?",
        a: "Per RFC 9535 JSONPath, equality uses `==` and `!=` (deep value comparison) rather than JavaScript `===` / `!==`. This engine parses filters statically without JavaScript `eval`.",
      },
      {
        q: "How do I query keys containing dots, spaces, or Chinese characters?",
        a: "Use bracket notation with single or double quotes, for example `$['order.id']` or `$['总金额']`.",
      },
    ],
  },
  "zh-CN": {
    toolId: "jsonpath-query",
    module: "data-format",
    name: "JSONPath 查询",
    summary:
      "纯浏览器本地内存执行 RFC 9535 JSONPath 表达式解析、无 eval 安全过滤求值与规范路径（Normalized Path）提取，支持点击结果反查左侧 JSON 源码行列定位。",
    quickStart: [
      "在左侧「JSON 数据输入」区粘贴文本或拖入/导入本地 .json 文件（也可从「加载示例」下拉菜单体验）。",
      "在顶部输入框输入以 `$` 开头的 JSONPath 表达式（可点击「常用语法」在光标处快捷插入片段）。",
      "点击「执行查询」（或在表达式框按 Enter、任意位置按 Ctrl / Cmd + Enter）启动纯本地查询。",
      "在右侧切换「JSON 结果」（支持 2/4 空格、压缩与单结果解包）或「路径与值」视图；点击任意「Ln X, Col Y」按钮一键聚焦并滚动定位左侧源码。",
      "支持一键复制结果、单条复制路径/值或下载 `.json` 文件；点击「清空」可重置全部输入、结果与默认选项。",
    ],
    features: [
      {
        title: "RFC 9535 核心语法与无 eval 安全过滤引擎",
        description:
          "支持根节点 `$`、点号与引号方括号成员访问（`.name`、`['a.b']`、`['中文']`）、通配符（`.*`、`[*]`）、正负索引（`[0]`、`[-1]`）、数组切片（`[start:end:step]`、`[::-1]`）、联合选择（`[0, 2, -1]`）、递归下降（`..key`、`..*`），以及纯 AST 解释的过滤表达式 `[?(...)]`（支持 `==`/`!=`/`<`/`<=`/`>`/`>=`、`&&`/`||`/`!`、存在性判断 `@.isbn` 与白名单函数 `length()`/`count()`/`match()`/`search()`）。",
      },
      {
        title: "双视图结果展示（JSON 结果 / 路径与值）",
        description:
          "「JSON 结果」支持 2 空格 / 4 空格 / 压缩输出及可选单结果解包；「路径与值」逐条展示 RFC 9535 规范路径（如 `$['store']['book'][0]['price']`）、值类型徽章、预览摘要与单条复制按钮。",
      },
      {
        title: "规范路径反查源码行列定位",
        description:
          "复用 T-02 的 1-based 行号与 Unicode 码点列号口径（支持 `CRLF`/`LF`/`CR` 与开头 BOM）；点击结果项定位按钮或 JSON 语法报错行列按钮，自动聚焦左侧编辑区并选中对应码点滚动居中。",
      },
      {
        title: "三阶段清晰错误诊断",
        description:
          "严格区分 JSON 语法错误（附行列跳转）、JSONPath 表达式语法错误（附列号聚焦）与求值预算拦截，所有报错均不回显敏感输入原文。",
      },
    ],
    shortcuts: [
      {
        keys: "Ctrl / Cmd + Enter",
        action: "立即执行 JSONPath 查询",
      },
      {
        keys: "Enter",
        action: "在 JSONPath 表达式输入框聚焦时执行查询",
      },
      {
        keys: "Shift + Alt + F",
        action: "格式化左侧 JSON 数据输入区（2 空格无损 RFC 8259）",
      },
    ],
    tipsOrLimits: [
      "100% 纯浏览器本地内存执行：严禁 `eval` / `new Function`（严格 CSP 合规），零外发网络请求、零日志打印、零持久化（不写入 localStorage、sessionStorage 或 IndexedDB）。",
      "硬屏蔽 `__proto__`、`constructor`、`prototype` 原型链属性访问，仅读取对象自有安全属性。",
      "内置防卡死与容量保护：默认 JSON 输入上限 5 MiB、表达式上限 4,096 字符、单次求值步数预算 200,000 步、结果最多收集 10,000 项（超限截断并提示），并对 `match()`/`search()` 正则进行长度与防 ReDoS 复杂度拦截。",
      "0 命中属于合法正常结果而非报错；修改 JSON 输入或表达式后立即清除旧结果与状态，杜绝过期结论。",
    ],
    faq: [
      {
        q: "为什么 `[?(@.price === 10)]` 会提示不支持该比较运算符？",
        a: "按 RFC 9535 规范，JSONPath 过滤表达式使用 `==` 和 `!=` 进行值比较，而非 JavaScript 的 `===` / `!==`。本工具采用纯静态 AST 解释求值，绝不调用 `eval`。",
      },
      {
        q: "属性名包含点号、空格或中文时怎么写？",
        a: "请使用单引号或双引号方括号语法，例如 `$['order.id']` 或 `$['总金额']`。",
      },
    ],
  },
};
