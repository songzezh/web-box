/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-28 JSON Schema Validator.
 * All error and status templates are self-contained and never embed sensitive user values.
 *
 * T-28 JSON Schema 校验工具的路由级双语词典（中 / 英）。
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type { JsonErrorCode } from "../../utils/jsonTool/types.ts";

export const en = {
  toolLabel: "JSON Schema Validator",
  actionValidate: "Validate",
  actionClear: "Clear",
  actionLoadSample: "Load Example",
  sampleUserProfile: "Basic User Profile (Valid)",
  sampleNestedRefs: "Nested Orders + $defs/$ref (Valid)",
  sampleFailureDemo: "Multi-Error Positioning Demo (Invalid)",

  draftLabel: "Draft",
  draftAuto: "Auto-detect",
  draft202012: "Draft 2020-12",
  draft201909: "Draft 2019-09",
  draft07: "Draft-07",

  formatToggleLabel: "Validate format",
  formatToggleTooltip:
    "When enabled, validates whitelisted formats: email, uri, date, time, date-time, uuid, ipv4, ipv6, hostname, json-pointer. When disabled, format is treated as an annotation.",

  // Panes
  schemaPaneTitle: "JSON Schema",
  dataPaneTitle: "JSON Data to Validate",
  schemaPlaceholder:
    "Paste or type a JSON Schema (Draft 2020-12 / 2019-09 / Draft-07)…",
  dataPlaceholder:
    "Paste or type the JSON instance data to validate, then click Validate or press Ctrl/Cmd + Enter…",
  paneFormat: "Format",
  paneMinify: "Minify",
  paneWrap: "Wrap",
  paneWrapTooltip: "Toggle soft word wrapping (display only)",
  paneImport: "Import .json",
  paneImportTooltip: "Load a local .json file purely in browser memory",
  cursorPosition: "Ln {{line}}, Col {{column}}",
  positionLabel: "Line {{line}}, Col {{column}}",
  jumpToSchemaAria: "Jump to Line {{line}}, Column {{column}} in JSON Schema",
  jumpToDataAria: "Jump to Line {{line}}, Column {{column}} in JSON Data",
  jumpToPositionTitle: "Jump to this position in editor",

  // Status banner
  statusProcessing: "Validating JSON Schema locally…",
  statusValidTitle: "Validation Passed",
  statusValidSummary:
    "Draft {{draft}} ({{source}}) · {{rules}} rule check(s) · {{ms}} ms",
  statusInvalidTitle: "Validation Failed",
  statusInvalidSummary: "Found {{total}} Schema validation error(s)",
  statusInvalidTruncated: "Found {{total}} errors (showing first {{shown}})",
  draftSourceSchema: "from $schema",
  draftSourceManual: "manual",
  draftSourceDefault: "default",

  stagePrecheck: "Input / Precheck Blocked",
  stageSchemaSyntax: "Schema JSON Syntax Error",
  stageSchemaMeta: "Invalid JSON Schema",
  stageRemoteRefBlocked: "Remote $ref Blocked (Security)",
  stageDataSyntax: "JSON Data Syntax Error",
  stageRuntime: "Validation Incomplete",

  bomSchemaBadge: "Schema BOM ignored",
  bomDataBadge: "Data BOM ignored",
  bomBothBadge: "Schema & Data BOM ignored",
  bomTooltip:
    "Leading UTF-8 BOM (U+FEFF) was ignored; line/column numbers match the original input (BOM = col 1).",

  actionCopyReport: "Copy Report",
  actionDownloadReport: "Download .json",

  // Diagnostics panel
  errorsPanelTitle: "Validation Errors ({{shown}} / {{total}})",
  errorsPanelTruncated: "Capped at {{limit}}",
  errorsExpand: "Expand",
  errorsCollapse: "Collapse",
  filterKeywordAll: "All keywords",
  filterSearchPlaceholder: "Filter by path or message…",
  filterResultCount: "{{count}} shown",
  filterEmpty: "No errors match the current filter.",
  schemaPathLabel: "Schema",
  unknownKeywordNotice:
    "{{count}} unknown schema keyword(s) retained as annotations.",

  // Toasts
  toastSampleLoaded: "Example loaded. Click Validate (or Ctrl/Cmd + Enter).",
  toastCleared: "Cleared inputs, results, and reset options to defaults.",
  toastFormattedSchema: "Formatted JSON Schema.",
  toastMinifiedSchema: "Minified JSON Schema.",
  toastFormattedData: "Formatted JSON Data.",
  toastMinifiedData: "Minified JSON Data.",
  toastFormatFailed: "Cannot transform: JSON syntax is invalid.",
  toastImportedSchema: "Loaded local file into JSON Schema editor.",
  toastImportedData: "Loaded local file into JSON Data editor.",
  toastImportTooLarge: "File exceeds the maximum allowed size ({{maxSize}}).",
  toastImportFailed: "Failed to read local file.",
  toastReportCopied: "Validation error report copied to clipboard.",
  toastCopyFailed: "Copy failed. Please copy manually.",
  toastReportDownloaded: "Downloaded validation report ({{filename}}).",
  toastDownloadFailed: "Download failed.",

  // Precheck / Stage 1-3 diagnostics (never embed sensitive raw input)
  "diag.CAPABILITY_UNAVAILABLE":
    "Local validation runtime capability is unavailable in this browser.",
  "diag.INVALID_OPTIONS": "Invalid validation options were provided.",
  "diag.BOTH_EMPTY": "Both JSON Schema and JSON Data inputs are empty.",
  "diag.EMPTY_SCHEMA": "JSON Schema input is empty.",
  "diag.EMPTY_DATA": "JSON Data input is empty.",
  "diag.SCHEMA_TOO_LARGE":
    "JSON Schema exceeds the maximum allowed size ({{maxSize}}).",
  "diag.DATA_TOO_LARGE":
    "JSON Data exceeds the maximum allowed size ({{maxSize}}).",
  "diag.SCHEMA_INVALID_RAW_SURROGATE":
    "JSON Schema contains an unpaired UTF-16 surrogate code unit.",
  "diag.DATA_INVALID_RAW_SURROGATE":
    "JSON Data contains an unpaired UTF-16 surrogate code unit.",
  "diag.SCHEMA_DUPLICATE_KEY":
    "Duplicate object key detected in JSON Schema (first at Line {{firstLine}}, Col {{firstCol}}). Remove duplicates to avoid ambiguous validation.",
  "diag.DATA_DUPLICATE_KEY":
    "Duplicate object key detected in JSON Data (first at Line {{firstLine}}, Col {{firstCol}}). Remove duplicates to avoid ambiguous validation.",
  "diag.UNSUPPORTED_DRAFT":
    "Unsupported $schema draft URI: {{draftValue}}. Supported drafts: 2020-12, 2019-09, Draft-07.",
  "diag.SCHEMA_NOT_OBJECT_OR_BOOL":
    "JSON Schema root must be a JSON object or boolean (true / false).",
  "diag.REMOTE_REF_BLOCKED":
    "Blocked external/remote $ref ({{refValue}}) for security. Only local document references (#/$defs/..., #/definitions/..., local $anchor, or embedded $id) are permitted; zero network requests were sent.",
  "diag.UNRESOLVABLE_REF":
    "Unable to resolve local reference ({{refValue}}) within the current Schema document.",
  "diag.CIRCULAR_REF":
    "Unconditional circular $ref loop detected ({{refValue}}). Add a terminating property/item branch.",
  "diag.DUPLICATE_SCHEMA_ID":
    "Duplicate embedded $id detected in Schema ({{refValue}}).",
  "diag.INVALID_SCHEMA_KEYWORD":
    'Invalid Schema keyword "{{keyword}}" at {{schemaPath}}: {{detail}}',
  "diag.INVALID_SCHEMA_REGEX":
    'Invalid regular expression in keyword "{{keyword}}" at {{schemaPath}}.',
  "diag.RESOURCE_EXHAUSTED":
    "Validation stopped because recursion depth or runtime step budget was exceeded. Simplify the Schema or reduce input size.",

  // Syntax error fallback labels
  "syntax.MISSING_JSON_VALUE": "Missing JSON value (whitespace or BOM only).",
  "syntax.UNEXPECTED_EOF": "Unexpected end of input.",
  "syntax.UNEXPECTED_TOKEN":
    "Unexpected character where a JSON value was expected.",
  "syntax.UNEXPECTED_TRAILING_CONTENT":
    "Unexpected trailing content after top-level JSON value.",
  "syntax.COMMENTS_NOT_ALLOWED":
    "Comments are not permitted in strict RFC 8259 JSON.",
  "syntax.SINGLE_QUOTES_NOT_ALLOWED":
    "Single-quoted strings are not permitted; use double quotes.",
  "syntax.TRAILING_COMMA":
    "Trailing commas are not permitted in RFC 8259 JSON.",
  "syntax.EXPECTED_PROPERTY_KEY": "Expected a double-quoted property key.",
  "syntax.EXPECTED_PROPERTY_KEY_OR_OBJECT_END":
    "Expected a property key or '}'.",
  "syntax.EXPECTED_COLON": "Expected ':' after property key.",
  "syntax.EXPECTED_COMMA_OR_OBJECT_END": "Expected ',' or '}'.",
  "syntax.EXPECTED_COMMA_OR_ARRAY_END": "Expected ',' or ']'.",
  "syntax.UNTERMINATED_STRING": "Unterminated string literal.",
  "syntax.UNESCAPED_CONTROL_CHAR": "Unescaped control character in string.",
  "syntax.INVALID_ESCAPE_SEQUENCE": "Invalid escape sequence in string.",
  "syntax.INVALID_UNICODE_ESCAPE": "Invalid \\uXXXX Unicode escape sequence.",
  "syntax.INVALID_NUMBER_LEADING_ZERO":
    "Leading zeros are not allowed in JSON numbers.",
  "syntax.INVALID_NUMBER": "Invalid JSON number syntax.",
  "syntax.INVALID_LITERAL":
    "Invalid JSON literal (only true, false, null allowed).",

  // Stage 4 instance validation error templates (no sensitive raw values!)
  "vErr.booleanFalse": "Rejected by boolean schema `false`.",
  "vErr.type": "Expected type {{expected}}, but got {{actual}}.",
  "vErr.const": "Value does not match the required constant.",
  "vErr.enum": "Value must match one of the {{count}} allowed enum values.",
  "vErr.minimum": "Number must be >= {{limit}}.",
  "vErr.maximum": "Number must be <= {{limit}}.",
  "vErr.exclusiveMinimum": "Number must be > {{limit}}.",
  "vErr.exclusiveMaximum": "Number must be < {{limit}}.",
  "vErr.multipleOf": "Number must be a multiple of {{divisor}}.",
  "vErr.minLength": "String length ({{actual}}) must be >= {{limit}}.",
  "vErr.maxLength": "String length ({{actual}}) must be <= {{limit}}.",
  "vErr.pattern": "String does not match required pattern /{{pattern}}/.",
  "vErr.format": 'String does not satisfy format "{{format}}".',
  "vErr.minItems":
    "Array must contain at least {{limit}} item(s), got {{actual}}.",
  "vErr.maxItems":
    "Array must contain at most {{limit}} item(s), got {{actual}}.",
  "vErr.uniqueItems":
    "Array item at index {{duplicateIndex}} duplicates item at index {{firstIndex}}.",
  "vErr.containsMin":
    "Array must contain at least {{min}} matching item(s), found {{actual}}.",
  "vErr.containsMax":
    "Array must contain at most {{max}} matching item(s), found {{actual}}.",
  "vErr.minProperties":
    "Object must have at least {{limit}} property(ies), got {{actual}}.",
  "vErr.maxProperties":
    "Object must have at most {{limit}} property(ies), got {{actual}}.",
  "vErr.required": 'Missing required property "{{property}}".',
  "vErr.additionalProperties":
    'Additional property "{{property}}" is not allowed.',
  "vErr.dependentRequired":
    'Property "{{trigger}}" requires property "{{required}}".',
  "vErr.anyOf":
    "Value must match at least 1 of the {{count}} schemas in anyOf.",
  "vErr.oneOfNone":
    "Value must match exactly 1 schema in oneOf, but matched 0.",
  "vErr.oneOfMultiple":
    "Value must match exactly 1 schema in oneOf, but matched {{matched}}.",
  "vErr.not": 'Value must NOT match the schema defined in "not".',
};

export const zh: typeof en = {
  toolLabel: "JSON Schema 校验",
  actionValidate: "执行校验",
  actionClear: "清空",
  actionLoadSample: "加载示例",
  sampleUserProfile: "基础用户信息校验（通过）",
  sampleNestedRefs: "嵌套数组与 $defs/$ref（通过）",
  sampleFailureDemo: "多错误定位演示（失败用例）",

  draftLabel: "Draft",
  draftAuto: "自动识别",
  draft202012: "Draft 2020-12",
  draft201909: "Draft 2019-09",
  draft07: "Draft-07",

  formatToggleLabel: "format 校验",
  formatToggleTooltip:
    "开启后校验白名单格式：email、uri、date、time、date-time、uuid、ipv4、ipv6、hostname、json-pointer；关闭时仅将 format 视为注释。",

  // Panes
  schemaPaneTitle: "JSON Schema 编辑区",
  dataPaneTitle: "待校验 JSON 数据编辑区",
  schemaPlaceholder:
    "在此粘贴或输入 JSON Schema（支持 Draft 2020-12 / 2019-09 / Draft-07）…",
  dataPlaceholder:
    "在此粘贴或输入待校验的 JSON 实例数据，随后点击「执行校验」或按 Ctrl/Cmd + Enter…",
  paneFormat: "格式化",
  paneMinify: "压缩",
  paneWrap: "软换行",
  paneWrapTooltip: "切换编辑器软换行视图（不影响原始文本）",
  paneImport: "导入 .json",
  paneImportTooltip: "纯内存读取本地 .json 文件，不上传不落盘",
  cursorPosition: "Ln {{line}}, Col {{column}}",
  positionLabel: "第 {{line}} 行，第 {{column}} 列",
  jumpToSchemaAria: "跳转到 JSON Schema 第 {{line}} 行第 {{column}} 列",
  jumpToDataAria: "跳转到待校验 JSON 第 {{line}} 行第 {{column}} 列",
  jumpToPositionTitle: "点击跳转到编辑区对应行列",

  // Status banner
  statusProcessing: "正在本地执行 JSON Schema 校验…",
  statusValidTitle: "校验通过",
  statusValidSummary:
    "Draft {{draft}}（{{source}}） · 已检查 {{rules}} 项规则 · 耗时 {{ms}} ms",
  statusInvalidTitle: "校验未通过",
  statusInvalidSummary: "发现 {{total}} 处 Schema 校验错误",
  statusInvalidTruncated:
    "共发现 {{total}} 处错误（已截断，展示前 {{shown}} 处）",
  draftSourceSchema: "由 $schema 识别",
  draftSourceManual: "手动指定",
  draftSourceDefault: "默认",

  stagePrecheck: "输入与前置校验未通过",
  stageSchemaSyntax: "Schema JSON 语法错误",
  stageSchemaMeta: "Schema 定义非法",
  stageRemoteRefBlocked: "远程 $ref 已安全拦截",
  stageDataSyntax: "待校验 JSON 语法错误",
  stageRuntime: "校验未完成",

  bomSchemaBadge: "已忽略 Schema 开头 BOM",
  bomDataBadge: "已忽略数据开头 BOM",
  bomBothBadge: "已忽略两栏开头 BOM",
  bomTooltip:
    "已忽略输入开头的 UTF-8 BOM（U+FEFF），行列号仍按原始输入计算（BOM 占第 1 列）。",

  actionCopyReport: "复制错误报告",
  actionDownloadReport: "下载 .json 报告",

  // Diagnostics panel
  errorsPanelTitle: "校验错误诊断（{{shown}} / {{total}}）",
  errorsPanelTruncated: "上限 {{limit}} 条",
  errorsExpand: "展开",
  errorsCollapse: "收起",
  filterKeywordAll: "全部关键字",
  filterSearchPlaceholder: "按路径或说明筛选错误…",
  filterResultCount: "当前显示 {{count}} 条",
  filterEmpty: "当前筛选条件下无匹配错误。",
  schemaPathLabel: "规则路径",
  unknownKeywordNotice:
    "检测到 {{count}} 个未识别的 Schema 关键字，已作为注释保留。",

  // Toasts
  toastSampleLoaded: "已加载示例，请点击「执行校验」或按 Ctrl/Cmd + Enter。",
  toastCleared: "已清空输入、结果与错误列表，并恢复默认配置。",
  toastFormattedSchema: "已格式化 JSON Schema。",
  toastMinifiedSchema: "已压缩 JSON Schema。",
  toastFormattedData: "已格式化待校验 JSON。",
  toastMinifiedData: "已压缩待校验 JSON。",
  toastFormatFailed: "当前编辑区 JSON 语法非法，未改动原输入。",
  toastImportedSchema: "已纯内存导入本地文件至 Schema 编辑区。",
  toastImportedData: "已纯内存导入本地文件至 JSON 数据编辑区。",
  toastImportTooLarge: "文件大小超出上限（{{maxSize}}），已拒绝读取。",
  toastImportFailed: "读取本地文件失败。",
  toastReportCopied: "已复制错误报告到剪贴板。",
  toastCopyFailed: "复制失败，请手动选择复制。",
  toastReportDownloaded: "已下载错误报告（{{filename}}）。",
  toastDownloadFailed: "下载失败。",

  // Precheck / Stage 1-3 diagnostics
  "diag.CAPABILITY_UNAVAILABLE": "当前浏览器本地校验运行能力不可用。",
  "diag.INVALID_OPTIONS": "校验配置参数无效，请检查后重试。",
  "diag.BOTH_EMPTY": "Schema 与待校验 JSON 输入均为空。",
  "diag.EMPTY_SCHEMA": "Schema 输入为空。",
  "diag.EMPTY_DATA": "待校验 JSON 输入为空。",
  "diag.SCHEMA_TOO_LARGE":
    "Schema 输入超出大小上限（{{maxSize}}），请缩减后重试。",
  "diag.DATA_TOO_LARGE":
    "待校验 JSON 输入超出大小上限（{{maxSize}}），请缩减后重试。",
  "diag.SCHEMA_INVALID_RAW_SURROGATE":
    "Schema 输入包含未配对的 UTF-16 代理项，已拒绝处理。",
  "diag.DATA_INVALID_RAW_SURROGATE":
    "待校验 JSON 输入包含未配对的 UTF-16 代理项，已拒绝处理。",
  "diag.SCHEMA_DUPLICATE_KEY":
    "Schema 中存在重复对象键（首次出现于第 {{firstLine}} 行第 {{firstCol}} 列），已拒绝校验以避免歧义。",
  "diag.DATA_DUPLICATE_KEY":
    "待校验 JSON 中存在重复对象键（首次出现于第 {{firstLine}} 行第 {{firstCol}} 列），已拒绝校验以避免歧义。",
  "diag.UNSUPPORTED_DRAFT":
    "不支持的 $schema 版本：{{draftValue}}。当前支持：Draft 2020-12、Draft 2019-09、Draft-07。",
  "diag.SCHEMA_NOT_OBJECT_OR_BOOL":
    "JSON Schema 根节点必须为对象或布尔值（true / false）。",
  "diag.REMOTE_REF_BLOCKED":
    "已安全拦截外部/远程 $ref 引用（{{refValue}}）。仅允许当前文档内本地引用（#/$defs/...、#/definitions/...、本地 $anchor 或内嵌 $id），零网络请求发出。",
  "diag.UNRESOLVABLE_REF":
    "无法在当前 Schema 文档内解析本地引用（{{refValue}}）。",
  "diag.CIRCULAR_REF":
    "检测到无终止条件的循环 $ref 引用（{{refValue}}），已中止以防死循环。",
  "diag.DUPLICATE_SCHEMA_ID": "Schema 中存在重复的内嵌 $id（{{refValue}}）。",
  "diag.INVALID_SCHEMA_KEYWORD":
    'Schema 关键字 "{{keyword}}" 定义非法（路径 {{schemaPath}}）：{{detail}}',
  "diag.INVALID_SCHEMA_REGEX":
    'Schema 关键字 "{{keyword}}" 包含非法正则表达式（路径 {{schemaPath}}）。',
  "diag.RESOURCE_EXHAUSTED":
    "超出递归深度或运行步骤保护上限，校验已安全中止，未输出部分结果。",

  // Syntax error fallback labels
  "syntax.MISSING_JSON_VALUE": "缺少 JSON 值（仅含空白字符或 BOM）。",
  "syntax.UNEXPECTED_EOF": "输入提前结束，JSON 值未闭合。",
  "syntax.UNEXPECTED_TOKEN": "遇到意外字符，此处应为合法 JSON 值。",
  "syntax.UNEXPECTED_TRAILING_CONTENT": "顶层 JSON 值之后存在多余内容。",
  "syntax.COMMENTS_NOT_ALLOWED": "标准 RFC 8259 JSON 不允许包含注释。",
  "syntax.SINGLE_QUOTES_NOT_ALLOWED": "不允许单引号字符串，请使用双引号。",
  "syntax.TRAILING_COMMA": "标准 RFC 8259 JSON 不允许尾随逗号。",
  "syntax.EXPECTED_PROPERTY_KEY": "缺少双引号包裹的对象属性键名。",
  "syntax.EXPECTED_PROPERTY_KEY_OR_OBJECT_END": "此处应为属性键名或 '}'。",
  "syntax.EXPECTED_COLON": "对象属性键名后缺少冒号 ':'。",
  "syntax.EXPECTED_COMMA_OR_OBJECT_END": "对象成员值后应为 ',' 或 '}'。",
  "syntax.EXPECTED_COMMA_OR_ARRAY_END": "数组元素后应为 ',' 或 ']'。",
  "syntax.UNTERMINATED_STRING": "字符串未闭合，缺少结束双引号。",
  "syntax.UNESCAPED_CONTROL_CHAR": "字符串内不允许未转义的控制字符。",
  "syntax.INVALID_ESCAPE_SEQUENCE": "字符串包含非法转义序列。",
  "syntax.INVALID_UNICODE_ESCAPE": "非法的 \\uXXXX Unicode 转义序列。",
  "syntax.INVALID_NUMBER_LEADING_ZERO": "JSON 数值不允许前导零。",
  "syntax.INVALID_NUMBER": "非法的 JSON 数值格式。",
  "syntax.INVALID_LITERAL":
    "非法的 JSON 关键字字面量（仅允许 true/false/null）。",

  // Stage 4 instance validation error templates
  "vErr.booleanFalse": "被布尔 Schema `false` 拒绝。",
  "vErr.type": "类型不匹配：期望 {{expected}}，实际为 {{actual}}。",
  "vErr.const": "值与要求的常量（const）不匹配。",
  "vErr.enum": "值不在允许的 {{count}} 个枚举（enum）候选项中。",
  "vErr.minimum": "数值必须大于等于 {{limit}}。",
  "vErr.maximum": "数值必须小于等于 {{limit}}。",
  "vErr.exclusiveMinimum": "数值必须严格大于 {{limit}}。",
  "vErr.exclusiveMaximum": "数值必须严格小于 {{limit}}。",
  "vErr.multipleOf": "数值必须为 {{divisor}} 的整数倍。",
  "vErr.minLength": "字符串长度（{{actual}}）不得小于 {{limit}}。",
  "vErr.maxLength": "字符串长度（{{actual}}）不得大于 {{limit}}。",
  "vErr.pattern": "字符串未匹配要求的正则表达式 /{{pattern}}/。",
  "vErr.format": '字符串不符合 "{{format}}" 格式要求。',
  "vErr.minItems": "数组元素个数至少为 {{limit}}，当前为 {{actual}}。",
  "vErr.maxItems": "数组元素个数最多为 {{limit}}，当前为 {{actual}}。",
  "vErr.uniqueItems":
    "数组第 {{duplicateIndex}} 项与第 {{firstIndex}} 项重复。",
  "vErr.containsMin":
    "数组至少需包含 {{min}} 个符合条件的项，当前匹配 {{actual}} 个。",
  "vErr.containsMax":
    "数组最多包含 {{max}} 个符合条件的项，当前匹配 {{actual}} 个。",
  "vErr.minProperties": "对象属性数量至少为 {{limit}}，当前为 {{actual}}。",
  "vErr.maxProperties": "对象属性数量最多为 {{limit}}，当前为 {{actual}}。",
  "vErr.required": '缺少必填属性 "{{property}}"。',
  "vErr.additionalProperties": '不允许出现未定义的额外属性 "{{property}}"。',
  "vErr.dependentRequired":
    '当存在属性 "{{trigger}}" 时，必须同时包含属性 "{{required}}"。',
  "vErr.anyOf": "值未匹配 anyOf 中 {{count}} 个子规则中的任意一项。",
  "vErr.oneOfNone": "值必须且仅匹配 oneOf 中的 1 项规则，当前匹配 0 项。",
  "vErr.oneOfMultiple":
    "值必须且仅匹配 oneOf 中的 1 项规则，当前同时匹配 {{matched}} 项。",
  "vErr.not": '值不得匹配 "not" 中定义的规则。',
};

i18n.addResourceBundle("en", "jsonSchemaValidator", en);
i18n.addResourceBundle("zh-CN", "jsonSchemaValidator", zh);

export type JsonSchemaValidatorKey = keyof typeof en;

export function syntaxCodeToI18nKey(
  code?: JsonErrorCode,
): JsonSchemaValidatorKey {
  if (!code) return "syntax.UNEXPECTED_TOKEN";
  const candidate = `syntax.${code}` as JsonSchemaValidatorKey;
  return candidate in en ? candidate : "syntax.UNEXPECTED_TOKEN";
}

export function useJsonSchemaValidatorTranslation() {
  const { i18n: instance } = useTranslation();
  const isZh = instance.resolvedLanguage === "zh-CN";
  return {
    isZh,
    t: (key: JsonSchemaValidatorKey, options?: Record<string, unknown>) =>
      String(
        instance.t(key, {
          ns: "jsonSchemaValidator",
          defaultValue: en[key],
          ...options,
        }),
      ),
  };
}
