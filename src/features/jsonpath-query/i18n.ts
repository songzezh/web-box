/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-29 JSONPath Query.
 * All error and status templates are self-contained and never embed sensitive user values.
 *
 * T-29 JSONPath 查询工具的路由级双语词典（中 / 英）。
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type { JsonPathErrorCode } from "../../utils/jsonPathTool/types.ts";
import type { JsonErrorCode } from "../../utils/jsonTool/types.ts";

export const en = {
  toolLabel: "JSONPath Query",
  expressionLabel: "JSONPath Expression",
  expressionPlaceholder: "$.store.book[?(@.price < 10)].title",
  expressionClearAria: "Clear JSONPath expression",
  actionQuery: "Query",
  actionClear: "Clear",
  actionLoadSample: "Load Example",
  actionSyntaxSnippets: "Syntax",
  syntaxSnippetsAria: "Insert common JSONPath syntax snippet",

  sampleBookstore: "Bookstore Catalog (Filter & Descendant)",
  sampleOrders: "Nested Orders & Unicode Keys (Slice & Union)",
  sampleApiUsers: "API Users List (Function & Existence)",

  snippetDescendant: "Recursive descent (..key)",
  snippetWildcard: "All elements ([*])",
  snippetFilterLt: "Filter comparison ([?(@.price < 10)])",
  snippetFilterExists: "Existence filter ([?(@.isbn)])",
  snippetFilterAnd: "Compound filter ([?(@.a && @.b)])",
  snippetSlice: "Array slice ([0:5])",
  snippetReverseSlice: "Reverse slice ([::-1])",
  snippetUnion: "Union indices ([0, -1])",
  snippetLengthFn: "Length function ([?(length(@.tags) > 1)])",

  // Panes
  jsonPaneTitle: "JSON Data",
  resultPaneTitle: "Query Result",
  jsonPlaceholder:
    "Paste or drop a JSON document here, enter a JSONPath expression above, then click Query or press Ctrl/Cmd + Enter…",
  paneFormat: "Format",
  paneMinify: "Minify",
  paneWrap: "Wrap",
  paneWrapTooltip: "Toggle soft word wrapping (display only)",
  paneImport: "Import .json",
  paneImportTooltip: "Load a local .json file purely in browser memory",
  dropOverlayText: "Drop .json file to load locally in memory",
  cursorPosition: "Ln {{line}}, Col {{column}}",
  positionLabel: "Line {{line}}, Col {{column}}",
  exprColumnLabel: "Column {{column}}",
  jumpToJsonAria: "Jump to Line {{line}}, Column {{column}} in JSON Data",
  jumpToExprAria: "Focus JSONPath expression at Column {{column}}",
  jumpToPositionTitle: "Jump to this location in JSON Data",
  statsSummary: "{{lines}} ln · {{bytes}}",

  // Result views & controls
  viewJsonResult: "JSON Result",
  viewPathsValues: "Paths & Values",
  formatIndent2: "2 Spaces",
  formatIndent4: "4 Spaces",
  formatMinify: "Minify",
  unwrapSingleLabel: "Unwrap single",
  unwrapSingleTooltip:
    "When exactly 1 node matches, output the single value directly instead of a 1-element array",
  actionCopyResult: "Copy",
  actionCopied: "Copied",
  actionDownloadJson: "Download .json",
  actionCopyPath: "Copy path",
  actionCopyValue: "Copy value",
  resultEmptyIdle:
    "Run a JSONPath query to inspect matched JSON values and normalized paths.",
  resultEmptyZero: "No nodes matched this expression (0 items).",
  showMoreMatches: "Show more ({{remaining}} remaining)",

  // Value type badges
  typeObject: "object",
  typeArray: "array",
  typeString: "string",
  typeNumber: "number",
  typeBoolean: "boolean",
  typeNull: "null",

  // Status banner
  statusProcessing: "Evaluating JSONPath locally…",
  statusMatched: "Matched {{count}} item(s)",
  statusMatchedTruncated:
    "Matched {{count}}+ items (truncated at {{limit}} limit)",
  statusZeroMatched: "No nodes matched (0 items)",
  statusDuration: "{{ms}} ms",
  bomIgnoredBadge: "Leading BOM ignored",
  bomTooltip:
    "Leading UTF-8 BOM (U+FEFF) was ignored; line/column numbers match the original input (BOM = col 1).",

  stageInput: "Input Blocked",
  stageJsonSyntax: "JSON Syntax Error",
  stageExprSyntax: "JSONPath Syntax Error",
  stageEvaluation: "Evaluation Stopped",

  // Toasts
  toastSampleLoaded: "Example loaded. Click Query (or press Ctrl/Cmd + Enter).",
  toastCleared: "Cleared JSON input, expression, and results.",
  toastFormattedJson: "Formatted JSON data.",
  toastMinifiedJson: "Minified JSON data.",
  toastFormatFailed: "Cannot transform: JSON syntax is invalid.",
  toastImportedJson: "Loaded local file into JSON editor.",
  toastImportTooLarge: "File exceeds the maximum allowed size ({{maxSize}}).",
  toastImportFailed: "Failed to read local file.",
  toastResultCopied: "Query result copied to clipboard.",
  toastPathCopied: "Normalized path copied to clipboard.",
  toastValueCopied: "Matched value copied to clipboard.",
  toastCopyFailed: "Copy failed. Please copy manually.",
  toastDownloaded: "Downloaded query result ({{filename}}).",
  toastDownloadFailed: "Download failed.",

  // JSONPath error messages (never embed raw sensitive user input)
  "err.INVALID_OPTIONS": "Invalid query options were provided.",
  "err.EMPTY_JSON_INPUT": "JSON input is empty.",
  "err.EMPTY_EXPRESSION": "Please enter a JSONPath expression.",
  "err.JSON_INPUT_TOO_LARGE":
    "JSON input exceeds the maximum allowed size ({{maxSize}}).",
  "err.EXPRESSION_TOO_LONG":
    "JSONPath expression exceeds the maximum allowed length ({{maxLength}} chars).",
  "err.INVALID_JSON_RAW_SURROGATE":
    "JSON input contains an unpaired UTF-16 surrogate code unit.",
  "err.INVALID_EXPRESSION_RAW_SURROGATE":
    "JSONPath expression contains an unpaired UTF-16 surrogate code unit.",
  "err.JSON_SYNTAX_ERROR": "JSON syntax error.",
  "err.EXPR_MUST_START_WITH_ROOT":
    "JSONPath expression must start with root `$`.",
  "err.EXPR_UNEXPECTED_TOKEN": "Unexpected token in JSONPath expression.",
  "err.EXPR_UNEXPECTED_EOF": "JSONPath expression ended unexpectedly.",
  "err.EXPR_UNTERMINATED_STRING":
    "Unterminated string literal in JSONPath expression.",
  "err.EXPR_INVALID_ESCAPE":
    "Invalid escape sequence in JSONPath string literal.",
  "err.EXPR_UNCLOSED_BRACKET": "Unclosed `[` bracket in JSONPath expression.",
  "err.EXPR_UNCLOSED_PAREN": "Unclosed `(` parenthesis in filter expression.",
  "err.EXPR_EMPTY_SELECTOR": "Empty selector inside `[...]` is not allowed.",
  "err.EXPR_INVALID_SLICE":
    "Invalid array slice syntax (expected `start:end:step`).",
  "err.EXPR_INVALID_NUMBER": "Invalid numeric literal in JSONPath expression.",
  "err.EXPR_INVALID_IDENTIFIER":
    "Expected a valid member name or `*` after `.` / `..`.",
  "err.EXPR_CURRENT_NODE_OUTSIDE_FILTER":
    "Current-node selector `@` is only allowed inside a filter `[?(...)]`.",
  "err.EXPR_UNSUPPORTED_OPERATOR":
    "Unsupported comparison operator (use `==`, `!=`, `<`, `<=`, `>`, `>=`).",
  "err.EXPR_UNSUPPORTED_FUNCTION":
    "Unsupported filter function (allowed: `length`, `count`, `match`, `search`).",
  "err.EXPR_INVALID_FUNCTION_ARGS":
    "Invalid argument count or type for filter function.",
  "err.EXPR_INVALID_FILTER":
    "Invalid filter expression; expected a comparison, existence test, or boolean function.",
  "err.EXPR_FILTER_TOO_DEEP":
    "Filter expression exceeds maximum nesting depth.",
  "err.EVAL_STEP_LIMIT_EXCEEDED":
    "Evaluation stopped: exceeded maximum step budget ({{maxSteps}} steps) to prevent browser freeze.",
  "err.INVALID_REGEX_PATTERN":
    "Invalid regular expression pattern in `match()` / `search()`.",
  "err.UNSAFE_REGEX_PATTERN":
    "Regular expression pattern was rejected by complexity/length safety guard.",

  // T-02 RFC 8259 JSON syntax diagnostics
  "syntax.MISSING_JSON_VALUE": "No JSON value found.",
  "syntax.UNEXPECTED_EOF": "Unexpected end of JSON input.",
  "syntax.UNEXPECTED_TOKEN": "Unexpected character or token in JSON.",
  "syntax.UNEXPECTED_TRAILING_CONTENT":
    "Unexpected trailing content after root JSON value.",
  "syntax.COMMENTS_NOT_ALLOWED":
    "Comments (`//` or `/* */`) are not allowed in strict RFC 8259 JSON.",
  "syntax.SINGLE_QUOTES_NOT_ALLOWED":
    "Single-quoted strings are not allowed in strict RFC 8259 JSON; use double quotes.",
  "syntax.TRAILING_COMMA":
    "Trailing commas are not allowed in strict RFC 8259 JSON.",
  "syntax.EXPECTED_PROPERTY_KEY":
    "Expected a double-quoted property name after `,`.",
  "syntax.EXPECTED_PROPERTY_KEY_OR_OBJECT_END":
    "Expected a double-quoted property name or `}`.",
  "syntax.EXPECTED_COLON": "Expected `:` after object property name.",
  "syntax.EXPECTED_COMMA_OR_OBJECT_END": "Expected `,` or `}` in JSON object.",
  "syntax.EXPECTED_COMMA_OR_ARRAY_END": "Expected `,` or `]` in JSON array.",
  "syntax.UNTERMINATED_STRING": "Unterminated JSON string literal.",
  "syntax.UNESCAPED_CONTROL_CHAR":
    "Unescaped control character (U+0000–U+001F) inside JSON string.",
  "syntax.INVALID_ESCAPE_SEQUENCE":
    "Invalid escape sequence inside JSON string.",
  "syntax.INVALID_UNICODE_ESCAPE": "Invalid `\\uXXXX` Unicode escape sequence.",
  "syntax.INVALID_NUMBER_LEADING_ZERO":
    "Numbers cannot have leading zeros in strict RFC 8259 JSON.",
  "syntax.INVALID_NUMBER": "Invalid JSON number format.",
  "syntax.INVALID_LITERAL":
    "Invalid literal; expected `true`, `false`, or `null`.",
  "syntax.RESOURCE_EXHAUSTED": "JSON processing ran out of resources.",
} as const;

export type JsonPathQueryKey = keyof typeof en;

export const zhCN: Record<JsonPathQueryKey, string> = {
  toolLabel: "JSONPath 查询",
  expressionLabel: "JSONPath 表达式",
  expressionPlaceholder: "$.store.book[?(@.price < 10)].title",
  expressionClearAria: "清空 JSONPath 表达式",
  actionQuery: "执行查询",
  actionClear: "清空",
  actionLoadSample: "加载示例",
  actionSyntaxSnippets: "常用语法",
  syntaxSnippetsAria: "在光标处插入常用 JSONPath 语法片段",

  sampleBookstore: "书店商品目录（过滤与递归下降）",
  sampleOrders: "嵌套订单与中文/特殊键名（切片与联合）",
  sampleApiUsers: "API 用户列表（内建函数与存在性测试）",

  snippetDescendant: "递归下降 (..key)",
  snippetWildcard: "数组/对象通配 ([*])",
  snippetFilterLt: "条件过滤 ([?(@.price < 10)])",
  snippetFilterExists: "存在性过滤 ([?(@.isbn)])",
  snippetFilterAnd: "复合条件 ([?(@.a && @.b)])",
  snippetSlice: "数组切片 ([0:5])",
  snippetReverseSlice: "倒序切片 ([::-1])",
  snippetUnion: "联合索引 ([0, -1])",
  snippetLengthFn: "长度函数 ([?(length(@.tags) > 1)])",

  // Panes
  jsonPaneTitle: "JSON 数据输入",
  resultPaneTitle: "查询结果输出",
  jsonPlaceholder:
    "在此粘贴 JSON 文本或拖入本地 .json 文件，在上方输入 JSONPath 表达式后点击「执行查询」或按 Ctrl/Cmd + Enter…",
  paneFormat: "格式化",
  paneMinify: "压缩",
  paneWrap: "软换行",
  paneWrapTooltip: "切换自动软换行（仅影响显示，不改动原文本）",
  paneImport: "导入 .json",
  paneImportTooltip: "纯内存读取本地 .json 文件（不上传网络）",
  dropOverlayText: "释放以纯内存载入本地 .json 文件",
  cursorPosition: "Ln {{line}}, Col {{column}}",
  positionLabel: "第 {{line}} 行，第 {{column}} 列",
  exprColumnLabel: "第 {{column}} 列",
  jumpToJsonAria: "跳转到 JSON 数据第 {{line}} 行第 {{column}} 列",
  jumpToExprAria: "定位到 JSONPath 表达式第 {{column}} 列",
  jumpToPositionTitle: "点击跳转到左侧 JSON 源码对应位置",
  statsSummary: "{{lines}} 行 · {{bytes}}",

  // Result views & controls
  viewJsonResult: "JSON 结果",
  viewPathsValues: "路径与值",
  formatIndent2: "2 空格",
  formatIndent4: "4 空格",
  formatMinify: "压缩",
  unwrapSingleLabel: "单结果解包",
  unwrapSingleTooltip:
    "仅命中 1 条结果时直接输出该值，而非单元素数组（默认关闭以避免歧义）",
  actionCopyResult: "复制结果",
  actionCopied: "已复制",
  actionDownloadJson: "下载 .json",
  actionCopyPath: "复制路径",
  actionCopyValue: "复制值",
  resultEmptyIdle: "执行 JSONPath 查询后，在此查看匹配值 JSON 与规范路径列表。",
  resultEmptyZero: "未匹配到任何节点（0 条结果）。",
  showMoreMatches: "展开更多（剩余 {{remaining}} 项）",

  // Value type badges
  typeObject: "对象",
  typeArray: "数组",
  typeString: "字符串",
  typeNumber: "数值",
  typeBoolean: "布尔",
  typeNull: "null",

  // Status banner
  statusProcessing: "正在本地执行 JSONPath 查询…",
  statusMatched: "匹配 {{count}} 项",
  statusMatchedTruncated: "匹配 {{count}}+ 项（已按上限 {{limit}} 项截断）",
  statusZeroMatched: "未匹配到节点（0 项）",
  statusDuration: "{{ms}} ms",
  bomIgnoredBadge: "已忽略开头 BOM",
  bomTooltip:
    "已忽略开头 UTF-8 BOM（U+FEFF）；行列号按原始输入位置计数（BOM 位于第 1 列）。",

  stageInput: "输入校验未通过",
  stageJsonSyntax: "JSON 语法错误",
  stageExprSyntax: "JSONPath 表达式语法错误",
  stageEvaluation: "求值已中止",

  // Toasts
  toastSampleLoaded:
    "已加载示例。点击「执行查询」或按 Ctrl/Cmd + Enter 查看结果。",
  toastCleared: "已清空 JSON 输入、表达式与查询结果。",
  toastFormattedJson: "已格式化左侧 JSON 数据。",
  toastMinifiedJson: "已压缩左侧 JSON 数据。",
  toastFormatFailed: "无法转换：左侧 JSON 语法无效。",
  toastImportedJson: "已纯内存载入本地 JSON 文件。",
  toastImportTooLarge: "文件大小超出允许上限（{{maxSize}}）。",
  toastImportFailed: "读取本地文件失败。",
  toastResultCopied: "已复制查询结果到剪贴板。",
  toastPathCopied: "已复制规范路径到剪贴板。",
  toastValueCopied: "已复制匹配值到剪贴板。",
  toastCopyFailed: "复制失败，请手动选择复制。",
  toastDownloaded: "已下载查询结果（{{filename}}）。",
  toastDownloadFailed: "下载失败。",

  // JSONPath error messages
  "err.INVALID_OPTIONS": "查询配置参数无效。",
  "err.EMPTY_JSON_INPUT": "JSON 输入为空。",
  "err.EMPTY_EXPRESSION": "请输入 JSONPath 表达式。",
  "err.JSON_INPUT_TOO_LARGE":
    "JSON 输入超过允许的最大字节上限（{{maxSize}}）。",
  "err.EXPRESSION_TOO_LONG":
    "JSONPath 表达式长度超过上限（最多 {{maxLength}} 字符）。",
  "err.INVALID_JSON_RAW_SURROGATE": "JSON 输入包含未配对的 UTF-16 代理项字符。",
  "err.INVALID_EXPRESSION_RAW_SURROGATE":
    "JSONPath 表达式包含未配对的 UTF-16 代理项字符。",
  "err.JSON_SYNTAX_ERROR": "JSON 语法错误。",
  "err.EXPR_MUST_START_WITH_ROOT": "JSONPath 表达式必须以根节点 `$` 开头。",
  "err.EXPR_UNEXPECTED_TOKEN": "JSONPath 表达式中出现意外的符号或字符。",
  "err.EXPR_UNEXPECTED_EOF": "JSONPath 表达式意外结束。",
  "err.EXPR_UNTERMINATED_STRING": "JSONPath 表达式中存在未闭合的字符串引号。",
  "err.EXPR_INVALID_ESCAPE": "JSONPath 字符串中存在无效的转义序列。",
  "err.EXPR_UNCLOSED_BRACKET": "JSONPath 表达式中存在未闭合的方括号 `[`。",
  "err.EXPR_UNCLOSED_PAREN": "过滤表达式中存在未闭合的圆括号 `(`。",
  "err.EXPR_EMPTY_SELECTOR": "方括号 `[...]` 内不允许出现空选择器。",
  "err.EXPR_INVALID_SLICE": "数组切片语法无效（应为 `start:end:step`）。",
  "err.EXPR_INVALID_NUMBER": "JSONPath 表达式中的数字字面量无效。",
  "err.EXPR_INVALID_IDENTIFIER": "`.` 或 `..` 后应跟有效的属性名或通配符 `*`。",
  "err.EXPR_CURRENT_NODE_OUTSIDE_FILTER":
    "当前节点选择器 `@` 仅允许在过滤表达式 `[?(...)]` 内使用。",
  "err.EXPR_UNSUPPORTED_OPERATOR":
    "不支持该比较运算符（请使用 `==`、`!=`、`<`、`<=`、`>`、`>=`）。",
  "err.EXPR_UNSUPPORTED_FUNCTION":
    "不支持该过滤函数（白名单：`length`、`count`、`match`、`search`）。",
  "err.EXPR_INVALID_FUNCTION_ARGS": "过滤函数的参数数量或类型无效。",
  "err.EXPR_INVALID_FILTER":
    "过滤表达式无效，应为比较运算、存在性测试或布尔函数调用。",
  "err.EXPR_FILTER_TOO_DEEP": "过滤表达式嵌套层级超过安全上限。",
  "err.EVAL_STEP_LIMIT_EXCEEDED":
    "查询已中止：超出单次最大求值步数预算（{{maxSteps}} 步），已触发防卡死保护。",
  "err.INVALID_REGEX_PATTERN":
    "`match()` / `search()` 中的正则表达式语法无效。",
  "err.UNSAFE_REGEX_PATTERN":
    "正则表达式复杂度或长度超出安全防护上限，已被拦截。",

  // T-02 RFC 8259 JSON syntax diagnostics
  "syntax.MISSING_JSON_VALUE": "未找到有效的 JSON 值。",
  "syntax.UNEXPECTED_EOF": "JSON 输入意外结束。",
  "syntax.UNEXPECTED_TOKEN": "JSON 中出现意外的字符或标记。",
  "syntax.UNEXPECTED_TRAILING_CONTENT": "根 JSON 值后存在多余内容。",
  "syntax.COMMENTS_NOT_ALLOWED":
    "严格 RFC 8259 JSON 不允许注释（`//` 或 `/* */`）。",
  "syntax.SINGLE_QUOTES_NOT_ALLOWED":
    "严格 RFC 8259 JSON 不允许单引号字符串，请改用双引号。",
  "syntax.TRAILING_COMMA": "严格 RFC 8259 JSON 不允许尾随逗号。",
  "syntax.EXPECTED_PROPERTY_KEY": "逗号 `,` 后应为双引号包裹的属性名。",
  "syntax.EXPECTED_PROPERTY_KEY_OR_OBJECT_END":
    "此处应为双引号属性名或对象结束符 `}`。",
  "syntax.EXPECTED_COLON": "对象属性名后缺少冒号 `:`。",
  "syntax.EXPECTED_COMMA_OR_OBJECT_END": "JSON 对象中缺少逗号 `,` 或 `}`。",
  "syntax.EXPECTED_COMMA_OR_ARRAY_END": "JSON 数组中缺少逗号 `,` 或 `]`。",
  "syntax.UNTERMINATED_STRING": "JSON 字符串未闭合。",
  "syntax.UNESCAPED_CONTROL_CHAR":
    "JSON 字符串内包含未转义的控制字符（U+0000–U+001F）。",
  "syntax.INVALID_ESCAPE_SEQUENCE": "JSON 字符串中存在无效的转义序列。",
  "syntax.INVALID_UNICODE_ESCAPE": "无效的 `\\uXXXX` Unicode 转义序列。",
  "syntax.INVALID_NUMBER_LEADING_ZERO":
    "严格 RFC 8259 JSON 不允许数字包含前导零。",
  "syntax.INVALID_NUMBER": "JSON 数字格式无效。",
  "syntax.INVALID_LITERAL": "无效的字面量，应为 `true`、`false` 或 `null`。",
  "syntax.RESOURCE_EXHAUSTED": "JSON 解析资源耗尽。",
};

const NAMESPACE = "jsonPathQuery";

if (!i18n.hasResourceBundle("en", NAMESPACE)) {
  i18n.addResourceBundle("en", NAMESPACE, en, true, false);
}
if (!i18n.hasResourceBundle("zh-CN", NAMESPACE)) {
  i18n.addResourceBundle("zh-CN", NAMESPACE, zhCN, true, false);
}

export function jsonPathErrorCodeToI18nKey(
  code: JsonPathErrorCode,
): JsonPathQueryKey {
  return `err.${code}` as JsonPathQueryKey;
}

export function jsonSyntaxCodeToI18nKey(code: JsonErrorCode): JsonPathQueryKey {
  const candidate = `syntax.${code}` as JsonPathQueryKey;
  return candidate in en ? candidate : "syntax.UNEXPECTED_TOKEN";
}

export function useJsonPathQueryTranslation() {
  return useTranslation(NAMESPACE);
}
