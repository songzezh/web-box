/**
 * @file Feature-scoped i18n bundle for T-30 SQL Formatter / Minifier / Validator.
 * Registers lazily into the shared i18next instance on first import.
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n/index";
import type { SqlErrorCode } from "../../utils/sqlTool/index.ts";

export const en = {
  toolLabel: "SQL Formatter & Minifier",
  actionFormat: "Format",
  actionMinify: "Minify",
  actionValidate: "Validate",
  actionLoadSample: "Example",
  actionClear: "Clear",
  actionAdvanced: "Options",
  actionCopy: "Copy",
  actionCopied: "Copied",
  actionDownload: "Download .sql",
  actionImportFile: "Import .sql",
  actionBackfill: "Use as Input",
  actionWrapOn: "Wrap: On",
  actionWrapOff: "Wrap: Off",
  actionWrapShort: "Wrap",

  dialectLabel: "Dialect",
  dialectAnsi: "ANSI SQL",
  dialectMysql: "MySQL",
  dialectPostgresql: "PostgreSQL",
  dialectSqlite: "SQLite",
  dialectSqlserver: "SQL Server",
  dialectOracle: "Oracle",

  indentLabel: "Indent",
  indent2: "2 Sp",
  indent4: "4 Sp",
  indentTab: "Tab",
  indentTooltip:
    "Candidate indentation whitelist (Q-03 / A-016): 2 spaces (default), 4 spaces, or Tab with LF line endings",

  caseLabel: "Case",
  caseUpper: "UPPER",
  caseLower: "lower",
  casePreserve: "Keep",
  caseTooltip:
    "Keyword casing only — string literals, quoted identifiers, and comments are never modified",

  advTitle: "Advanced Formatting Options",
  advCommaLabel: "Comma position",
  advCommaAfter: "Trailing (after)",
  advCommaBefore: "Leading (before)",
  advBlankLinesLabel: "Blank lines between statements",
  advBlankLines0: "0 lines",
  advBlankLines1: "1 line",
  advBlankLines2: "2 lines",
  advMinifyCommentsLabel: "Strip comments when minifying",
  advMinifyCommentsHint:
    "Default keeps single-line comments with a safe newline so later statements are never swallowed.",

  sampleCteJoin: "CTE + JOIN Multi-statement (ANSI)",
  sampleCommentsLiterals: "Comments & Quoted Keywords (MySQL)",
  samplePostgresJson: "JSON Ops, :: Cast & $$ Quote (PostgreSQL)",

  inputTitle: "Raw SQL Input",
  outputTitle: "SQL Output",
  inputPlaceholder:
    "Paste, type, or drop a .sql file here… (Shift+Alt+F format · Ctrl/Cmd+Enter validate)",
  outputEmptyPlaceholder:
    "Click Format, Minify, or Validate to view the result here.",
  outputValidatedPlaceholder:
    "SQL lexical and structural check passed. Validation mode does not rewrite output text.",
  outputErrorPlaceholder:
    "Previous output was cleared because the current check failed. Fix the error above and try again.",
  outputModeFormatted: "Formatted · {{dialect}}",
  outputModeMinified: "Minified · {{dialect}}",
  outputModeValidated: "Valid · {{dialect}}",
  highlightDegradedBadge: "Plain text mode (large SQL)",

  cursorPosition: "Ln {{line}}, Col {{column}}",
  statsLines: "{{count}} lines",
  statsChars: "{{count}} chars",
  statsBytes: "{{size}}",
  statsDuration: "{{ms}} ms",
  statsStatements: "{{count}} stmt",
  statsStatementsPlural: "{{count}} stmts",

  statusProcessing: "Processing SQL locally in browser memory…",
  statusValidFormat: "Formatted {{dialect}} · {{stmts}} · {{ms}} ms",
  statusValidMinify: "Minified {{dialect}} · {{stmts}} · {{ms}} ms",
  statusValidValidate:
    "Valid {{dialect}} SQL · {{stmts}} · depth {{depth}} · {{ms}} ms",
  statusErrorSyntax: "SQL Lexical / Structure Error",
  statusErrorLimit: "Candidate Limit Exceeded",
  statusErrorEmpty: "Empty Input",
  statusErrorCapability: "Local Capability Unavailable",
  statusErrorRuntime: "Processing Failed",
  statusFileError: "File Load Failed",

  bomIgnoredShort: "UTF-8 BOM ignored",
  bomIgnoredNotice:
    "Leading UTF-8 BOM (U+FEFF) was ignored during processing (line/column counts keep BOM at column 1); output never adds BOM.",

  positionLabel: "Ln {{line}}, Col {{column}}",
  jumpToPositionTitle: "Jump to Ln {{line}}, Col {{column}} in input",
  jumpToPositionAria:
    "Jump to line {{line}}, column {{column}} in input editor",

  toastCopied: "SQL output copied to clipboard",
  toastCopyFailed: "Failed to copy — select and copy manually",
  toastDownloaded: "Downloaded {{filename}}",
  toastDownloadFailed: "Download failed — copy the output manually",
  toastSampleLoaded: "Loaded built-in SQL example",
  toastFileLoaded: "Loaded local SQL file into memory",
  toastBackfilled: "Output moved to input editor",
  toastCleared: "Cleared input, output, and restored default options",

  errFileTooLarge: "File exceeds the candidate input limit ({{maxSize}}).",
  errFileReadFailed: "Unable to read the selected local file as UTF-8 text.",

  errEmptyInput:
    "Input is empty or contains only whitespace. Enter SQL text before running.",
  errInputTooLarge:
    "Input exceeds the candidate size limit ({{maxSize}} UTF-8 bytes).",
  errInvalidRawSurrogate:
    "Input contains an unpaired UTF-16 surrogate code unit. Fix invalid characters and retry.",
  errInvalidOption:
    "One or more selected options are outside the supported candidate whitelist.",
  errCapabilityUnavailable:
    "Required local browser capability (TextEncoder or SQL engine) is unavailable. Online fallback is disabled.",
  errUnterminatedString: "Unterminated single-quoted string literal.",
  errUnterminatedIdentifier: "Unterminated quoted identifier.",
  errUnterminatedDollarString:
    "Unterminated PostgreSQL dollar-quoted string ($tag$...$tag$).",
  errUnterminatedBlockComment: "Unterminated block comment (/* ... */).",
  errUnmatchedCloseParen:
    "Unexpected closing parenthesis ')' with no matching '('.",
  errUnclosedOpenParen:
    "Unclosed opening parenthesis '(' — missing matching ')'.",
  errMaxDepthExceeded:
    "Parenthesis nesting depth exceeds the candidate limit ({{maxDepth}} levels).",
  errMaxTokensExceeded:
    "SQL token count exceeds the candidate limit ({{maxTokens}} tokens).",
  errRuntimeError:
    "Local SQL processing stopped due to a runtime or memory error. No partial output was emitted.",
} as const;

export const zhCN: Record<keyof typeof en, string> = {
  toolLabel: "SQL 格式化",
  actionFormat: "格式化",
  actionMinify: "压缩",
  actionValidate: "校验",
  actionLoadSample: "加载示例",
  actionClear: "清空",
  actionAdvanced: "高级选项",
  actionCopy: "复制结果",
  actionCopied: "已复制",
  actionDownload: "下载 .sql",
  actionImportFile: "导入 .sql",
  actionBackfill: "回填至输入区",
  actionWrapOn: "自动换行：开",
  actionWrapOff: "自动换行：关",
  actionWrapShort: "换行",

  dialectLabel: "方言",
  dialectAnsi: "ANSI SQL",
  dialectMysql: "MySQL",
  dialectPostgresql: "PostgreSQL",
  dialectSqlite: "SQLite",
  dialectSqlserver: "SQL Server",
  dialectOracle: "Oracle",

  indentLabel: "缩进",
  indent2: "2 空格",
  indent4: "4 空格",
  indentTab: "Tab",
  indentTooltip:
    "候选缩进白名单（Q-03 / A-016）：2 空格（默认）、4 空格或 Tab，输出统一为 LF 换行",

  caseLabel: "关键字",
  caseUpper: "大写",
  caseLower: "小写",
  casePreserve: "保留",
  caseTooltip:
    "仅转换 SQL 关键字大小写，绝不改动字符串字面量、引用标识符与注释内容",

  advTitle: "高级格式选项",
  advCommaLabel: "逗号位置",
  advCommaAfter: "行尾（after）",
  advCommaBefore: "行首（before）",
  advBlankLinesLabel: "语句间空行",
  advBlankLines0: "0 行",
  advBlankLines1: "1 行",
  advBlankLines2: "2 行",
  advMinifyCommentsLabel: "压缩时移除注释",
  advMinifyCommentsHint:
    "默认安全保留注释，并在单行注释后保留换行符，防止后续语句被注释吞掉。",

  sampleCteJoin: "复杂 CTE + JOIN 多语句（ANSI）",
  sampleCommentsLiterals: "注释与字符串内关键字保护（MySQL）",
  samplePostgresJson: "JSON 操作符、:: 强转与 $$ 引用（PostgreSQL）",

  inputTitle: "原始 SQL 输入",
  outputTitle: "SQL 结果输出",
  inputPlaceholder:
    "粘贴、输入或拖入本地 .sql 文件…（Shift+Alt+F 格式化 · Ctrl/Cmd+Enter 校验）",
  outputEmptyPlaceholder:
    "点击上方「格式化」、「压缩」或「校验」按钮执行本地处理。",
  outputValidatedPlaceholder:
    "SQL 词法与基础结构校验通过（仅校验模式不改写输出文本）。",
  outputErrorPlaceholder:
    "当前处理未通过，已清空旧输出结果。请修正上方错误后重试。",
  outputModeFormatted: "已格式化 · {{dialect}}",
  outputModeMinified: "已压缩 · {{dialect}}",
  outputModeValidated: "校验通过 · {{dialect}}",
  highlightDegradedBadge: "大文本纯文本模式",

  cursorPosition: "Ln {{line}}, Col {{column}}",
  statsLines: "{{count}} 行",
  statsChars: "{{count}} 字符",
  statsBytes: "{{size}}",
  statsDuration: "{{ms}} ms",
  statsStatements: "{{count}} 条语句",
  statsStatementsPlural: "{{count}} 条语句",

  statusProcessing: "正在浏览器本地内存中处理 SQL…",
  statusValidFormat: "格式化完成 · {{dialect}} · {{stmts}} · {{ms}} ms",
  statusValidMinify: "安全压缩完成 · {{dialect}} · {{stmts}} · {{ms}} ms",
  statusValidValidate:
    "词法与结构校验通过 · {{dialect}} · {{stmts}} · 括号深度 {{depth}} · {{ms}} ms",
  statusErrorSyntax: "SQL 词法 / 结构错误",
  statusErrorLimit: "超出候选上限",
  statusErrorEmpty: "输入为空",
  statusErrorCapability: "本地能力不可用",
  statusErrorRuntime: "处理失败",
  statusFileError: "文件读取失败",

  bomIgnoredShort: "已忽略开头 UTF-8 BOM",
  bomIgnoredNotice:
    "检测到开头 UTF-8 BOM（U+FEFF），已自动忽略（行列号保留原始口径，BOM 计为第 1 列）；输出不附加 BOM。",

  positionLabel: "Ln {{line}}, Col {{column}}",
  jumpToPositionTitle: "点击跳转至输入区第 {{line}} 行第 {{column}} 列",
  jumpToPositionAria: "跳转定位至输入区第 {{line}} 行第 {{column}} 列",

  toastCopied: "已复制 SQL 结果到剪贴板",
  toastCopyFailed: "复制失败，请手动选中复制",
  toastDownloaded: "已下载 {{filename}}",
  toastDownloadFailed: "下载失败，请手动复制结果",
  toastSampleLoaded: "已加载内置 SQL 示例",
  toastFileLoaded: "已将本地 SQL 文件载入内存",
  toastBackfilled: "已将结果回填至左侧输入区",
  toastCleared: "已清空输入输出并恢复默认配置",

  errFileTooLarge: "文件大小超出候选输入上限（{{maxSize}}）。",
  errFileReadFailed: "无法以 UTF-8 文本方式读取所选本地文件。",

  errEmptyInput: "输入为空或仅包含空白字符，请输入 SQL 内容后再执行。",
  errInputTooLarge: "输入超出候选大小上限（{{maxSize}} UTF-8 字节）。",
  errInvalidRawSurrogate:
    "输入包含未配对的 UTF-16 代理项字符，请修正异常编码后重试。",
  errInvalidOption: "所选配置项超出受支持的候选白名单范围。",
  errCapabilityUnavailable:
    "缺少必需的本地浏览器能力（TextEncoder 或本地 SQL 引擎），已停止处理且不会降级联网。",
  errUnterminatedString: "单引号字符串未闭合。",
  errUnterminatedIdentifier: "引用标识符未闭合（双引号、反引号或方括号）。",
  errUnterminatedDollarString:
    "PostgreSQL 美元符号引用字符串（$$...$$）未闭合。",
  errUnterminatedBlockComment: "块注释（/* ... */）未闭合。",
  errUnmatchedCloseParen: "检测到多余的右括号 ')'，缺少对应的左括号 '('。",
  errUnclosedOpenParen: "左括号 '(' 未闭合，缺少对应的右括号 ')'。",
  errMaxDepthExceeded: "括号嵌套深度超出候选上限（{{maxDepth}} 层）。",
  errMaxTokensExceeded: "SQL Token 数量超出候选上限（{{maxTokens}}）。",
  errRuntimeError: "本地处理因运行时异常或内存不足而中止，未输出部分结果。",
};

const NS = "sqlFormatter";
if (!i18n.hasResourceBundle("en", NS)) {
  i18n.addResourceBundle("en", NS, en, true, true);
}
if (!i18n.hasResourceBundle("zh-CN", NS)) {
  i18n.addResourceBundle("zh-CN", NS, zhCN, true, true);
}

export function useSqlFormatterTranslation() {
  return useTranslation(NS);
}

export type StaticSqlErrorKey =
  | "errEmptyInput"
  | "errInvalidRawSurrogate"
  | "errInvalidOption"
  | "errCapabilityUnavailable"
  | "errUnterminatedString"
  | "errUnterminatedIdentifier"
  | "errUnterminatedDollarString"
  | "errUnterminatedBlockComment"
  | "errUnmatchedCloseParen"
  | "errUnclosedOpenParen"
  | "errRuntimeError";

export function sqlErrorCodeToI18nKey(code: SqlErrorCode): StaticSqlErrorKey {
  switch (code) {
    case "EMPTY_INPUT":
      return "errEmptyInput";
    case "INVALID_RAW_SURROGATE":
      return "errInvalidRawSurrogate";
    case "INVALID_OPTION":
      return "errInvalidOption";
    case "CAPABILITY_UNAVAILABLE":
      return "errCapabilityUnavailable";
    case "UNTERMINATED_STRING":
      return "errUnterminatedString";
    case "UNTERMINATED_IDENTIFIER":
      return "errUnterminatedIdentifier";
    case "UNTERMINATED_DOLLAR_STRING":
      return "errUnterminatedDollarString";
    case "UNTERMINATED_BLOCK_COMMENT":
      return "errUnterminatedBlockComment";
    case "UNMATCHED_CLOSE_PAREN":
      return "errUnmatchedCloseParen";
    case "UNCLOSED_OPEN_PAREN":
      return "errUnclosedOpenParen";
    default:
      return "errRuntimeError";
  }
}
