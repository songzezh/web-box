/**
 * @file Feature-scoped i18n bundle for the merged T-31 + T-55
 * HTML / CSS / JS Formatter & Minifier tool (`code-formatter`).
 * Registers lazily into the shared i18next instance on first import.
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n/index";
import type { CodeErrorCode } from "../../utils/codeFormatter/index.ts";
import type { HtmlErrorCode } from "../../utils/htmlTool/index.ts";

export const en = {
  toolLabel: "HTML / CSS / JS Formatter & Minifier",
  languageLabel: "Language",
  langHtml: "HTML",
  langCss: "CSS",
  langJs: "JS",

  actionFormat: "Format",
  actionMinify: "Minify",
  actionValidate: "Validate",
  actionLoadSample: "Example",
  actionClear: "Clear",
  actionAdvanced: "Options",
  actionCopy: "Copy",
  actionCopied: "Copied",
  actionDownload: "Download .{{ext}}",
  actionImportFile: "Import",
  actionBackfill: "Use as Input",
  actionWrapOn: "Wrap: On",
  actionWrapOff: "Wrap: Off",
  actionWrapShort: "Wrap",

  indentLabel: "Indent",
  indent2: "2 Sp",
  indent4: "4 Sp",
  indentTab: "Tab",
  indentTooltip:
    "Candidate indentation whitelist (Q-03 / A-016): 2 spaces (default), 4 spaces, or Tab with LF line endings",

  advTitleHtml: "HTML Options",
  advTitleCss: "CSS Options",
  advTitleJs: "JavaScript Options",
  advVoidSlashLabel: "Void element closing slash",
  advVoidPreserve: "Keep original",
  advVoidHtml5: "HTML5 (<img>)",
  advVoidXhtml: "XHTML (<img />)",
  advVoidHint:
    "Applies to HTML5 void tags only; <svg> and <math> self-closing tags are always preserved.",
  advAttrWrapLabel: "Attribute layout (Format)",
  advAttrSingle: "Single line",
  advAttrMulti: "Wrap multi-attr",
  advAttrQuoteLabel: "Attribute quotes",
  advAttrQuotePreserve: "Keep original",
  advAttrQuoteDouble: 'Unify double (")',
  advMinifyCommentsLabel: "Comments on Minify",
  advMinifyCommentsRemove: "Strip normal (keep <!--[if]> & <!--!)",
  advMinifyCommentsKeep: "Keep all comments",
  advMinifyCommentsCodeRemove: "Strip normal (keep /*! & @license)",
  advOptionalClosingLabel: "HTML5 optional closing tags",
  advOptionalWarn: "Warn (non-blocking)",
  advOptionalError: "Strict error",
  advInlineScriptHint:
    "Inline <script> and <style> contents are always preserved verbatim (never reformatted or executed).",
  advCssSafeHint:
    "CSS processing is 100% static text: url(...), strings, custom properties, and +/- spaces inside calc()/clamp() are always protected.",
  advJsAsiLabel: "ASI newline protection (Minify)",
  advJsAsiPreserve: "Preserve ASI-sensitive newlines (Safe)",
  advJsAsiCompact: "Collapse newlines (Semicolon-clean code)",
  advJsSafeHint:
    "JavaScript is never executed (no eval/Function). Minification is conservative: no variable mangling, regex & template literals preserved.",

  sampleFullDocument: "Full HTML5 Document (DOCTYPE & Table)",
  sampleMixedPreSvg: "Mixed Content + <pre><code> + <svg viewBox>",
  sampleFragmentScriptComments: "Fragment + <script> + Conditional Comments",
  sampleCssTokensResponsive: "CSS Tokens + Media Query + License Comment",
  sampleCssCalcNesting: "CSS calc() / clamp() + url() + Nesting",
  sampleJsAsyncModule: "ES Module + Arrow / Template Literal + License",
  sampleJsRegexTemplateAsi: "Regex vs Division + Template + ASI Lines",

  inputTitle: "Raw {{lang}} Input",
  outputTitle: "{{lang}} Output",
  inputPlaceholder:
    "Paste, type, or drop a .html / .css / .js / .txt file here… (Shift+Alt+F format · Ctrl/Cmd+Enter validate)",
  outputEmptyPlaceholder:
    "Click Format, Minify, or Validate to view the result here.",
  outputValidatedPlaceholder:
    "{{lang}} structure check passed. Validation mode does not rewrite output text.",
  outputErrorPlaceholder:
    "Previous output was cleared because the current check failed. Fix the error above and try again.",
  outputModeFormatted: "Formatted · {{kind}}",
  outputModeMinified: "Minified · {{kind}}",
  outputModeValidated: "Valid · {{kind}}",
  highlightDegradedBadge: "Plain text mode (large file)",

  kindDocument: "Document",
  kindFragment: "Fragment",
  kindCss: "CSS",
  kindJs: "JS",

  cursorPosition: "Ln {{line}}, Col {{column}}",
  statsLines: "{{count}} lines",
  statsChars: "{{count}} chars",
  statsBytes: "{{size}}",
  statsElements: "{{count}} elem",
  statsElementsPlural: "{{count}} elems",
  statsRules: "{{count}} rule",
  statsRulesPlural: "{{count}} rules",
  statsStatements: "{{count}} stmt",
  statsStatementsPlural: "{{count}} stmts",
  statsNodes: "{{count}} nodes",

  statusProcessing: "Processing {{lang}} locally in browser memory…",
  statusValidFormat: "Formatted {{kind}} · {{units}} · {{ms}} ms",
  statusValidMinify: "Minified {{kind}} · {{units}} · {{ms}} ms",
  statusValidValidate:
    "Valid {{kind}} · {{units}} · depth {{depth}} · {{ms}} ms",
  statusErrorSyntax: "{{lang}} Syntax / Structure Error",
  statusErrorLimit: "Candidate Limit Exceeded",
  statusErrorEmpty: "Empty Input",
  statusErrorCapability: "Local Capability Unavailable",
  statusErrorRuntime: "Processing Failed",
  statusFileError: "File Load Failed",

  bomIgnoredShort: "UTF-8 BOM ignored",
  bomIgnoredNotice:
    "Leading UTF-8 BOM (U+FEFF) was ignored during processing (line/column counts keep BOM at column 1); output never adds BOM.",

  warningsBadge: "{{count}} warning",
  warningsBadgePlural: "{{count}} warnings",
  warningsToggleHide: "Hide details",
  warningsToggleShow: "Show details",
  warningOptionalClosing:
    "HTML5 optional closing tag </{{tag}}> was omitted (preserved as-is).",
  warningJsConservativeMinify:
    "Conservative JS minification applied: identifiers are not mangled and code is never executed.",
  warningJsAsiNewlinePreserved:
    "Preserved {{count}} ASI-sensitive newline(s) to avoid altering semicolon-less JavaScript semantics.",
  warningCssCalcSpacesPreserved:
    "Preserved {{count}} required operator space(s) inside calc()/min()/max()/clamp().",

  positionLabel: "Ln {{line}}, Col {{column}}",
  jumpToPositionTitle: "Jump to Ln {{line}}, Col {{column}} in input",
  jumpToPositionAria:
    "Jump to line {{line}}, column {{column}} in input editor",

  toastCopied: "{{lang}} output copied to clipboard",
  toastCopyFailed: "Failed to copy — select and copy manually",
  toastDownloaded: "Downloaded {{filename}}",
  toastDownloadFailed: "Download failed — copy the output manually",
  toastSampleLoaded: "Loaded built-in {{lang}} example",
  toastFileLoaded: "Loaded local file into memory",
  toastFileLoadedSwitched: "Loaded local file and switched to {{lang}}",
  toastBackfilled: "Output moved to input editor",
  toastCleared: "Cleared input, output, and restored default options",

  errFileTooLarge: "File exceeds the candidate input limit ({{maxSize}}).",
  errFileReadFailed: "Unable to read the selected local file as UTF-8 text.",

  errEmptyInput:
    "Input is empty or contains only whitespace. Enter code to continue.",
  errInputTooLarge:
    "Input size ({{actualSize}}) exceeds the candidate limit of {{maxSize}}.",
  errInvalidRawSurrogate:
    "Input contains an unpaired UTF-16 surrogate. Fix the invalid character encoding and retry.",
  errInvalidOption:
    "One or more options are outside the supported candidate whitelist.",
  errCapabilityUnavailable:
    "Required local browser capability (TextEncoder / local engine) is unavailable. Remote fallback is disabled.",
  errUnterminatedComment: "Unterminated comment block.",
  errUnterminatedDoctype:
    "Unterminated <!DOCTYPE> declaration (missing closing >).",
  errUnterminatedCdata:
    "Unterminated <![CDATA[...]]> section (missing closing ]]>).",
  errUnterminatedAttributeQuote:
    "Unterminated quoted attribute value (missing closing quote).",
  errUnterminatedTag: "Unterminated or malformed HTML tag (missing closing >).",
  errUnclosedRawText:
    "Unclosed raw text element (<script>, <style>, <textarea>, or <title> missing its closing tag).",
  errMismatchedClosingTag:
    "Mismatched closing tag — element nesting is crossed or out of order.",
  errStrayClosingTag: "Stray closing tag with no matching open element.",
  errUnclosedTag: "Unclosed HTML element reached end of input.",
  errUnclosedOptionalTag:
    "HTML5 optional closing tag was omitted (strict mode enabled).",
  errUnterminatedString: "Unterminated string literal (missing closing quote).",
  errUnterminatedTemplate:
    "Unterminated template literal (missing closing backtick or brace).",
  errUnterminatedRegex: "Unterminated regular expression literal.",
  errUnmatchedClosingDelimiter:
    "Unmatched closing delimiter ({{delimiter}}) with no matching opener.",
  errUnclosedDelimiter:
    "Unclosed delimiter ({{delimiter}}) reached end of input.",
  errMaxDepthExceeded:
    "Nesting depth exceeds the candidate limit of {{maxDepth}} levels.",
  errMaxNodesExceeded:
    "HTML node count exceeds the candidate limit of {{maxNodes}} nodes.",
  errMaxTokensExceeded:
    "Token count exceeds the candidate limit of {{maxTokens}} tokens.",
  errRuntimeError:
    "Unexpected local processing error (e.g., memory pressure). No partial output was emitted.",
} as const;

export const zhCN: Record<keyof typeof en, string> = {
  toolLabel: "HTML / CSS / JS 格式化与压缩",
  languageLabel: "语言",
  langHtml: "HTML",
  langCss: "CSS",
  langJs: "JS",

  actionFormat: "格式化",
  actionMinify: "压缩",
  actionValidate: "校验",
  actionLoadSample: "加载示例",
  actionClear: "清空",
  actionAdvanced: "高级选项",
  actionCopy: "复制结果",
  actionCopied: "已复制",
  actionDownload: "下载 .{{ext}}",
  actionImportFile: "导入",
  actionBackfill: "回填至输入区",
  actionWrapOn: "自动换行：开",
  actionWrapOff: "自动换行：关",
  actionWrapShort: "换行",

  indentLabel: "缩进",
  indent2: "2 空格",
  indent4: "4 空格",
  indentTab: "Tab",
  indentTooltip:
    "候选缩进白名单（Q-03 / A-016）：2 空格（默认）、4 空格或 Tab，统一输出 LF 换行",

  advTitleHtml: "HTML 高级选项",
  advTitleCss: "CSS 高级选项",
  advTitleJs: "JavaScript 高级选项",
  advVoidSlashLabel: "空元素闭合斜杠",
  advVoidPreserve: "保持原样",
  advVoidHtml5: "HTML5 无斜杠 (<img>)",
  advVoidXhtml: "XHTML 自闭合 (<img />)",
  advVoidHint:
    "仅作用于 HTML5 空元素；<svg> 与 <math> 内的自闭合斜杠始终保留。",
  advAttrWrapLabel: "属性排版（格式化）",
  advAttrSingle: "单行保持",
  advAttrMulti: "多属性换行对齐",
  advAttrQuoteLabel: "属性引号",
  advAttrQuotePreserve: "保持原样",
  advAttrQuoteDouble: '统一双引号 (")',
  advMinifyCommentsLabel: "压缩时注释策略",
  advMinifyCommentsRemove: "移除普通注释（保留条件/许可注释）",
  advMinifyCommentsKeep: "保留全部注释",
  advMinifyCommentsCodeRemove: "移除普通注释（保留 /*! 与 @license）",
  advOptionalClosingLabel: "HTML5 可选闭合标签",
  advOptionalWarn: "提示警告不阻断",
  advOptionalError: "严格报错",
  advInlineScriptHint:
    "内联 <script> 与 <style> 内容始终原样保留，不做重排、压缩或执行。",
  advCssSafeHint:
    "CSS 全程按静态文本处理：始终保护 url(...)、字符串、自定义属性及 calc()/clamp() 内 +/- 必需空格。",
  advJsAsiLabel: "ASI 换行保护（压缩）",
  advJsAsiPreserve: "保留 ASI 敏感换行（安全推荐）",
  advJsAsiCompact: "折叠换行（适用于显式分号代码）",
  advJsSafeHint:
    "绝不执行用户输入代码（零动态求值）。压缩采用保守策略：不混淆变量名，完整保护正则与模板字符串。",

  sampleFullDocument: "完整 HTML5 文档（DOCTYPE、表格与实体）",
  sampleMixedPreSvg: "混合内容 + <pre><code> + <svg viewBox>",
  sampleFragmentScriptComments: "局部片段 + <script> + 条件/许可注释",
  sampleCssTokensResponsive: "CSS 变量令牌 + 媒体查询 + 许可注释",
  sampleCssCalcNesting: "CSS calc() / clamp() + url() + 原生嵌套",
  sampleJsAsyncModule: "ES 模块 + 模板字符串 + 许可注释",
  sampleJsRegexTemplateAsi: "正则与除法区分 + 模板字符串 + ASI 换行",

  inputTitle: "原始 {{lang}} 输入",
  outputTitle: "{{lang}} 输出结果",
  inputPlaceholder:
    "在此粘贴、输入或拖入本地 .html / .css / .js / .txt 文件…（Shift+Alt+F 格式化 · Ctrl/Cmd+Enter 校验）",
  outputEmptyPlaceholder:
    "点击「格式化」、「压缩」或「校验」后，在此查看只读结果。",
  outputValidatedPlaceholder:
    "{{lang}} 结构校验通过。仅校验模式不重写输出文本。",
  outputErrorPlaceholder:
    "本次检查失败，已清空旧输出结果。请修正上方错误后重试。",
  outputModeFormatted: "已格式化 · {{kind}}",
  outputModeMinified: "已压缩 · {{kind}}",
  outputModeValidated: "校验通过 · {{kind}}",
  highlightDegradedBadge: "纯文本模式（大文件降级）",

  kindDocument: "完整文档",
  kindFragment: "HTML 片段",
  kindCss: "CSS",
  kindJs: "JS",

  cursorPosition: "Ln {{line}}, Col {{column}}",
  statsLines: "{{count}} 行",
  statsChars: "{{count}} 字符",
  statsBytes: "{{size}}",
  statsElements: "{{count}} 个元素",
  statsElementsPlural: "{{count}} 个元素",
  statsRules: "{{count}} 条规则",
  statsRulesPlural: "{{count}} 条规则",
  statsStatements: "{{count}} 条语句",
  statsStatementsPlural: "{{count}} 条语句",
  statsNodes: "{{count}} 个节点",

  statusProcessing: "正在浏览器本地内存中处理 {{lang}}…",
  statusValidFormat: "已格式化（{{kind}}）· {{units}} · {{ms}} ms",
  statusValidMinify: "已压缩（{{kind}}）· {{units}} · {{ms}} ms",
  statusValidValidate:
    "{{kind}} 校验通过 · {{units}} · 深度 {{depth}} · {{ms}} ms",
  statusErrorSyntax: "{{lang}} 语法/结构错误",
  statusErrorLimit: "超出候选上限",
  statusErrorEmpty: "输入为空",
  statusErrorCapability: "本地能力不可用",
  statusErrorRuntime: "处理失败",
  statusFileError: "文件读取失败",

  bomIgnoredShort: "已忽略 UTF-8 BOM",
  bomIgnoredNotice:
    "处理时已忽略开头 UTF-8 BOM（U+FEFF，行列号保留原始口径且 BOM 计入第 1 列）；输出结果不带 BOM。",

  warningsBadge: "{{count}} 条警告",
  warningsBadgePlural: "{{count}} 条警告",
  warningsToggleHide: "收起明细",
  warningsToggleShow: "查看明细",
  warningOptionalClosing:
    "检测到省略的 HTML5 可选闭合标签 </{{tag}}>（已保持原闭合状态）。",
  warningJsConservativeMinify:
    "已执行保守 JS 压缩：不混淆标识符，全程不执行代码。",
  warningJsAsiNewlinePreserved:
    "已保留 {{count}} 处 ASI 敏感换行，避免改变无分号 JavaScript 语句语义。",
  warningCssCalcSpacesPreserved:
    "已保留 calc()/min()/max()/clamp() 内 {{count}} 处运算符必需空格。",

  positionLabel: "Ln {{line}}, Col {{column}}",
  jumpToPositionTitle: "点击跳转至输入区第 {{line}} 行、第 {{column}} 列",
  jumpToPositionAria: "跳转至输入区第 {{line}} 行第 {{column}} 列",

  toastCopied: "已复制 {{lang}} 输出结果",
  toastCopyFailed: "复制失败，请手动选中复制",
  toastDownloaded: "已下载 {{filename}}",
  toastDownloadFailed: "下载失败，请手动复制结果",
  toastSampleLoaded: "已载入内置 {{lang}} 示例",
  toastFileLoaded: "已将本地文件载入内存",
  toastFileLoadedSwitched: "已载入本地文件并自动切换为 {{lang}}",
  toastBackfilled: "已将输出结果回填至输入区",
  toastCleared: "已清空输入、输出并恢复默认配置",

  errFileTooLarge: "文件大小超出候选上限（{{maxSize}}）。",
  errFileReadFailed: "无法将该本地文件读取为 UTF-8 文本。",

  errEmptyInput: "输入为空或仅包含空白字符，请输入代码后重试。",
  errInputTooLarge:
    "输入体积（{{actualSize}}）超出当前候选上限（{{maxSize}}）。",
  errInvalidRawSurrogate:
    "输入包含未配对的 UTF-16 代理项，请修正异常字符编码后重试。",
  errInvalidOption: "存在超出候选白名单的配置项。",
  errCapabilityUnavailable:
    "所需的本地浏览器能力（TextEncoder / 本地引擎）不可用，已停止处理且不会降级联网。",
  errUnterminatedComment: "存在未闭合的注释区块。",
  errUnterminatedDoctype: "存在未闭合的 <!DOCTYPE> 声明（缺少结束符 >）。",
  errUnterminatedCdata: "存在未闭合的 <![CDATA[...]]> 区块（缺少结束符 ]]>）。",
  errUnterminatedAttributeQuote: "存在未闭合的属性引号（缺少配对引号）。",
  errUnterminatedTag: "存在未闭合或格式异常的 HTML 标签（缺少结束符 >）。",
  errUnclosedRawText:
    "原始文本元素（<script>、<style>、<textarea> 或 <title>）缺少对应的闭合标签。",
  errMismatchedClosingTag: "闭合标签嵌套错位，与当前打开的标签不匹配。",
  errStrayClosingTag: "存在多余的孤立闭合标签，找不到对应的开始标签。",
  errUnclosedTag: "文档末尾存在未闭合的 HTML 元素。",
  errUnclosedOptionalTag:
    "检测到省略的 HTML5 可选闭合标签（当前已开启严格报错模式）。",
  errUnterminatedString: "存在未闭合的字符串字面量（缺少结束引号）。",
  errUnterminatedTemplate: "存在未闭合的模板字符串（缺少结束反引号或大括号）。",
  errUnterminatedRegex: "存在未闭合的正则表达式字面量。",
  errUnmatchedClosingDelimiter:
    "存在多余或不匹配的闭合定界符（{{delimiter}}）。",
  errUnclosedDelimiter: "代码末尾存在未闭合的定界符（{{delimiter}}）。",
  errMaxDepthExceeded: "代码嵌套深度超出候选上限（{{maxDepth}} 层）。",
  errMaxNodesExceeded: "HTML 节点总数超出候选上限（{{maxNodes}} 个）。",
  errMaxTokensExceeded: "词法 Token 总数超出候选上限（{{maxTokens}} 个）。",
  errRuntimeError: "本地处理发生异常（如内存压力），已中止且未输出半截结果。",
};

const NS = "htmlFormatter";

if (!i18n.hasResourceBundle("en", NS)) {
  i18n.addResourceBundle("en", NS, en, true, true);
}
if (!i18n.hasResourceBundle("zh-CN", NS)) {
  i18n.addResourceBundle("zh-CN", NS, zhCN, true, true);
}

export type CodeErrorI18nKey =
  | "errEmptyInput"
  | "errInputTooLarge"
  | "errInvalidRawSurrogate"
  | "errInvalidOption"
  | "errCapabilityUnavailable"
  | "errUnterminatedComment"
  | "errUnterminatedDoctype"
  | "errUnterminatedCdata"
  | "errUnterminatedAttributeQuote"
  | "errUnterminatedTag"
  | "errUnclosedRawText"
  | "errMismatchedClosingTag"
  | "errStrayClosingTag"
  | "errUnclosedTag"
  | "errUnclosedOptionalTag"
  | "errUnterminatedString"
  | "errUnterminatedTemplate"
  | "errUnterminatedRegex"
  | "errUnmatchedClosingDelimiter"
  | "errUnclosedDelimiter"
  | "errMaxDepthExceeded"
  | "errMaxNodesExceeded"
  | "errMaxTokensExceeded"
  | "errRuntimeError";

export type HtmlErrorI18nKey = CodeErrorI18nKey;

export function codeErrorCodeToI18nKey(code: CodeErrorCode): CodeErrorI18nKey {
  switch (code) {
    case "EMPTY_INPUT":
      return "errEmptyInput";
    case "INPUT_TOO_LARGE":
      return "errInputTooLarge";
    case "INVALID_RAW_SURROGATE":
      return "errInvalidRawSurrogate";
    case "INVALID_OPTION":
      return "errInvalidOption";
    case "CAPABILITY_UNAVAILABLE":
      return "errCapabilityUnavailable";
    case "UNTERMINATED_COMMENT":
      return "errUnterminatedComment";
    case "UNTERMINATED_DOCTYPE":
      return "errUnterminatedDoctype";
    case "UNTERMINATED_CDATA":
      return "errUnterminatedCdata";
    case "UNTERMINATED_ATTRIBUTE_QUOTE":
      return "errUnterminatedAttributeQuote";
    case "UNTERMINATED_TAG":
      return "errUnterminatedTag";
    case "UNCLOSED_RAW_TEXT":
      return "errUnclosedRawText";
    case "MISMATCHED_CLOSING_TAG":
      return "errMismatchedClosingTag";
    case "STRAY_CLOSING_TAG":
      return "errStrayClosingTag";
    case "UNCLOSED_TAG":
      return "errUnclosedTag";
    case "UNCLOSED_OPTIONAL_TAG":
      return "errUnclosedOptionalTag";
    case "UNTERMINATED_STRING":
      return "errUnterminatedString";
    case "UNTERMINATED_TEMPLATE":
      return "errUnterminatedTemplate";
    case "UNTERMINATED_REGEX":
      return "errUnterminatedRegex";
    case "UNMATCHED_CLOSING_DELIMITER":
      return "errUnmatchedClosingDelimiter";
    case "UNCLOSED_DELIMITER":
      return "errUnclosedDelimiter";
    case "MAX_DEPTH_EXCEEDED":
      return "errMaxDepthExceeded";
    case "MAX_NODES_EXCEEDED":
      return "errMaxNodesExceeded";
    case "MAX_TOKENS_EXCEEDED":
      return "errMaxTokensExceeded";
    case "RUNTIME_ERROR":
    default:
      return "errRuntimeError";
  }
}

export function htmlErrorCodeToI18nKey(code: HtmlErrorCode): HtmlErrorI18nKey {
  return codeErrorCodeToI18nKey(code);
}

export function useHtmlFormatterTranslation() {
  return useTranslation(NS);
}
