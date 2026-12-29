/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-19 Random Data Generator (FEAT-T-19).
 * Error templates never echo sensitive user values.
 */
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type {
  FieldType,
  RandomDataErrorCode,
} from "../../utils/randomDataGenerator/index.ts";

export const en = {
  toolLabel: "Random Data Generator",

  // Output formats
  formatGroupAria: "Output format",
  formatJson: "JSON",
  formatJsonl: "JSONL",
  formatCsv: "CSV",
  formatSql: "SQL",

  // Toolbar controls
  rowsLabel: "Rows",
  rowsAria: "Number of rows to generate (1 to 1000)",
  localeLabel: "Locale",
  localeAria: "Data generation locale",
  localeZh: "Chinese",
  localeEn: "English",
  localeMixed: "Mixed",
  seedLabel: "Seed",
  seedPlaceholder: "Empty = CSPRNG",
  seedAria: "Optional deterministic seed string",
  seedRandomTitle: "Generate random seed",
  seedClearTitle: "Clear seed (use CSPRNG)",
  actionLoadPreset: "Presets",
  actionGenerate: "Generate",
  actionClear: "Clear",

  // Presets
  presetUsers: "Users Table",
  presetOrders: "E-Commerce Orders",
  presetAccessLogs: "API Access Logs",
  presetLoadedToast: "Loaded preset: {{name}}",

  // Schema pane
  schemaTitle: "Schema Fields",
  fieldCountBadge: "{{count}} / {{max}}",
  actionAddField: "Add Field",
  fieldNamePlaceholder: "field_name",
  fieldNameAria: "Field name",
  fieldTypeAria: "Field type",
  actionExpandOpts: "Options",
  actionMoveUp: "Move up",
  actionMoveDown: "Move down",
  actionDuplicate: "Duplicate field",
  actionRemove: "Remove field",

  // Field groups
  groupBasic: "Basic & Structural",
  groupBusiness: "Person & Business (Synthetic)",
  groupNetwork: "Network & Dev",

  // Field types
  "type.sequence": "Sequence (Auto-inc)",
  "type.uuid": "UUID v4",
  "type.integer": "Integer",
  "type.float": "Float",
  "type.boolean": "Boolean",
  "type.enum": "Enum List",
  "type.date": "Date",
  "type.datetime": "DateTime",
  "type.template": "Format Template",
  "type.text": "Random Text",
  "type.fullName": "Full Name (Synthetic)",
  "type.username": "Username",
  "type.email": "Email (example.*)",
  "type.phone": "Phone (Test Range)",
  "type.city": "City (Synthetic)",
  "type.company": "Company (Synthetic)",
  "type.jobTitle": "Job Title",
  "type.ipv4": "IPv4",
  "type.ipv6": "IPv6 (RFC 3849)",
  "type.mac": "MAC Address",
  "type.url": "URL (example.*)",
  "type.hexColor": "Hex Color",

  // Field options
  optStart: "Start",
  optStep: "Step",
  optMin: "Min",
  optMax: "Max",
  optPrecision: "Decimals",
  optTrueRatio: "True %",
  optEnumValues: "Options (comma or newline)",
  optDateStart: "From",
  optDateEnd: "To",
  optDateFormat: "Format",
  optDateFmtDate: "YYYY-MM-DD",
  optDateFmtIso: "ISO 8601 (UTC)",
  optDateFmtDatetime: "YYYY-MM-DD HH:mm:ss",
  optDateFmtUnixS: "Unix (s)",
  optDateFmtUnixMs: "Unix (ms)",
  optTemplate: "Pattern (#=0-9, A=A-Z, a=a-z, *=alnum, \\=esc)",
  optTextUnit: "Unit",
  optTextWords: "Words",
  optTextSentence: "Sentences",
  optTextParagraph: "Paragraphs",
  optIpv4Mode: "Subnet",
  optIpv4Rfc5737: "RFC 5737 Test-Net",
  optIpv4Private: "Private (10.x / 192.168.x)",
  optIpv4Unicast: "General Unicast",
  optNullRate: "Null %",
  optUnique: "Unique",

  // Format options
  formatOptsTitle: "Format Options",
  jsonPretty: "Pretty (2 spaces)",
  jsonCompact: "Compact (1 line)",
  csvHeader: "Include Header",
  csvDelimiter: "Delimiter",
  csvComma: "Comma (,)",
  csvTab: "Tab (\\t)",
  csvSemicolon: "Semicolon (;)",
  sqlTableName: "Table",
  sqlQuoteStyle: "Quotes",
  sqlQuoteAnsi: 'ANSI ("...")',
  sqlQuoteMysql: "MySQL (`...`)",
  sqlQuoteNone: "None",
  sqlBatchSize: "Rows/INSERT",

  // Output pane
  viewGroupAria: "Output view mode",
  viewSource: "Source",
  viewTable: "Table",
  actionSoftWrap: "Wrap",
  actionCopy: "Copy",
  actionCopied: "Copied",
  actionExport: "Export {{ext}}",
  copySuccessToast: "Copied {{rows}} rows to clipboard",
  copyFailToast: "Clipboard access denied. Select and copy manually.",
  exportSuccessToast: "Exported {{filename}}",
  exportFailToast: "Failed to export file.",

  // Status & empty state
  statusSuccess:
    "Generated {{rows}} rows × {{cols}} cols · {{mode}} · {{size}} · {{ms}} ms",
  modeCsprng: "CSPRNG",
  modeSeeded: "Deterministic Seed (non-crypto): {{seed}}",
  seedBannerHint: "Deterministic seed mode (reproducible, non-cryptographic)",
  devOnlyNotice:
    "For development & testing only — never use generated values as passwords or security keys.",
  previewTruncatedSource:
    "Preview truncated to first {{shown}} of {{total}} rows ({{limitKb}} KiB cap) to keep UI responsive. Copy and Export include all {{total}} rows.",
  previewTruncatedTable:
    "Table preview shows first {{shown}} of {{total}} rows. Copy and Export include all {{total}} rows.",
  emptyTitle: "Ready to generate synthetic test data locally",
  emptyHint:
    "Configure schema fields on the left (or load a preset) and click Generate (Ctrl/Cmd + Enter). Runs 100% in browser memory with zero network calls.",
  cryptoMissingBanner:
    "Web Crypto CSPRNG (crypto.getRandomValues) is unavailable in this environment. Non-seeded generation is blocked; enter a deterministic Seed or switch to a secure browser context.",

  // Errors
  "err.CRYPTO_UNAVAILABLE":
    "Web Crypto CSPRNG (crypto.getRandomValues) is unavailable. Non-seeded generation stopped; no insecure fallback is allowed.",
  "err.CSPRNG_FAILED":
    "Random generator failed during execution. Partial results were discarded; please retry.",
  "err.INVALID_ROW_COUNT": "Row count must be a valid integer.",
  "err.ROW_COUNT_OUT_OF_RANGE": "Row count must be between 1 and {{max}}.",
  "err.EMPTY_FIELDS": "At least 1 schema field is required.",
  "err.TOO_MANY_FIELDS": "Schema cannot exceed {{max}} fields.",
  "err.EMPTY_FIELD_NAME": "Field #{{index}} has an empty name.",
  "err.FIELD_NAME_TOO_LONG":
    "Field #{{index}} name exceeds maximum length ({{max}}).",
  "err.DUPLICATE_FIELD_NAME": 'Duplicate field name "{{field}}" detected.',
  "err.INVALID_FIELD_TYPE": 'Field "{{field}}" has an unsupported type.',
  "err.INVALID_NULL_RATE":
    'Field "{{field}}" null rate must be between 0% and {{max}}%.',
  "err.INVALID_SEQUENCE_CONFIG":
    'Field "{{field}}" sequence start and step must be valid integers.',
  "err.INVALID_NUMBER_RANGE":
    'Field "{{field}}" has an invalid numeric range (min must be ≤ max).',
  "err.INVALID_PRECISION":
    'Field "{{field}}" decimal precision must be an integer between 0 and {{max}}.',
  "err.INVALID_TRUE_RATIO":
    'Field "{{field}}" true probability must be between 0% and 100%.',
  "err.EMPTY_ENUM_VALUES":
    'Field "{{field}}" enum list cannot be empty.',
  "err.TOO_MANY_ENUM_VALUES":
    'Field "{{field}}" enum list exceeds {{max}} items.',
  "err.INVALID_DATE_RANGE":
    'Field "{{field}}" has an invalid date range (start must be ≤ end).',
  "err.EMPTY_TEMPLATE":
    'Field "{{field}}" format template cannot be empty.',
  "err.TEMPLATE_TOO_LONG":
    'Field "{{field}}" format template exceeds {{max}} characters.',
  "err.INVALID_TEXT_RANGE":
    'Field "{{field}}" text length range is invalid (1 to {{max}}, min ≤ max).',
  "err.INVALID_SQL_TABLE_NAME":
    "SQL table name must be non-empty, ≤ {{max}} chars, and free of quotes or control characters.",
  "err.SEED_TOO_LONG": "Seed string cannot exceed {{max}} characters.",
  "err.UNIQUE_SPACE_EXHAUSTED":
    'Field "{{field}}" cannot produce enough unique values for the requested row count.',
  "err.UNIQUE_COLLISION_LIMIT":
    'Field "{{field}}" reached the unique collision retry limit ({{max}} attempts/row). Widen the value space or reduce row count.',
};

export const zh: Record<keyof typeof en, string> = {
  toolLabel: "随机数据生成",

  // Output formats
  formatGroupAria: "输出格式",
  formatJson: "JSON",
  formatJsonl: "JSONL",
  formatCsv: "CSV",
  formatSql: "SQL",

  // Toolbar controls
  rowsLabel: "条数",
  rowsAria: "生成条数（1 到 1000）",
  localeLabel: "语系",
  localeAria: "数据语系",
  localeZh: "中文",
  localeEn: "英文",
  localeMixed: "混合",
  seedLabel: "Seed",
  seedPlaceholder: "留空=真随机",
  seedAria: "可选确定性随机种子",
  seedRandomTitle: "生成随机种子",
  seedClearTitle: "清空种子（恢复 CSPRNG 真随机）",
  actionLoadPreset: "加载模板",
  actionGenerate: "生成",
  actionClear: "清空",

  // Presets
  presetUsers: "用户表（Users）",
  presetOrders: "电商订单（Orders）",
  presetAccessLogs: "接口日志（Access Logs）",
  presetLoadedToast: "已加载模板：{{name}}",

  // Schema pane
  schemaTitle: "Schema 字段编排",
  fieldCountBadge: "{{count}} / {{max}}",
  actionAddField: "添加字段",
  fieldNamePlaceholder: "字段名",
  fieldNameAria: "字段名称",
  fieldTypeAria: "字段类型",
  actionExpandOpts: "参数",
  actionMoveUp: "上移",
  actionMoveDown: "下移",
  actionDuplicate: "复制字段",
  actionRemove: "删除字段",

  // Field groups
  groupBasic: "基础与结构",
  groupBusiness: "人物与业务（虚构合成）",
  groupNetwork: "网络与开发",

  // Field types
  "type.sequence": "自增序号",
  "type.uuid": "UUID v4",
  "type.integer": "随机整数",
  "type.float": "随机浮点数",
  "type.boolean": "布尔值",
  "type.enum": "枚举选择",
  "type.date": "日期",
  "type.datetime": "日期时间",
  "type.template": "格式模板",
  "type.text": "随机词句",
  "type.fullName": "姓名（虚构）",
  "type.username": "用户名",
  "type.email": "邮箱（example.*）",
  "type.phone": "电话（测试号段）",
  "type.city": "城市/地区（虚构）",
  "type.company": "公司名（虚构）",
  "type.jobTitle": "职位",
  "type.ipv4": "IPv4",
  "type.ipv6": "IPv6（RFC 3849）",
  "type.mac": "MAC 地址",
  "type.url": "URL（example.*）",
  "type.hexColor": "十六进制颜色",

  // Field options
  optStart: "起始值",
  optStep: "步长",
  optMin: "最小值",
  optMax: "最大值",
  optPrecision: "小数位",
  optTrueRatio: "为真 %",
  optEnumValues: "枚举项（逗号或换行分隔）",
  optDateStart: "起始日期",
  optDateEnd: "结束日期",
  optDateFormat: "输出格式",
  optDateFmtDate: "YYYY-MM-DD",
  optDateFmtIso: "ISO 8601 (UTC)",
  optDateFmtDatetime: "YYYY-MM-DD HH:mm:ss",
  optDateFmtUnixS: "Unix 秒",
  optDateFmtUnixMs: "Unix 毫秒",
  optTemplate: "模板（#=数字, A=大写, a=小写, *=字母数字, \\=转义）",
  optTextUnit: "粒度",
  optTextWords: "词组",
  optTextSentence: "句子",
  optTextParagraph: "段落",
  optIpv4Mode: "网段",
  optIpv4Rfc5737: "RFC 5737 测试网段",
  optIpv4Private: "私网段 (10.x / 192.168.x)",
  optIpv4Unicast: "通用单播",
  optNullRate: "空值率 %",
  optUnique: "唯一值",

  // Format options
  formatOptsTitle: "当前格式选项",
  jsonPretty: "格式化 (2 空格)",
  jsonCompact: "压缩 (单行)",
  csvHeader: "包含表头",
  csvDelimiter: "分隔符",
  csvComma: "逗号 (,)",
  csvTab: "制表符 (\\t)",
  csvSemicolon: "分号 (;)",
  sqlTableName: "表名",
  sqlQuoteStyle: "引号",
  sqlQuoteAnsi: 'ANSI ("...")',
  sqlQuoteMysql: "MySQL (`...`)",
  sqlQuoteNone: "无引号",
  sqlBatchSize: "每条行数",

  // Output pane
  viewGroupAria: "输出预览视图",
  viewSource: "源码视图",
  viewTable: "表格预览",
  actionSoftWrap: "软换行",
  actionCopy: "复制结果",
  actionCopied: "已复制",
  actionExport: "导出 {{ext}}",
  copySuccessToast: "已复制 {{rows}} 条数据到剪贴板",
  copyFailToast: "剪贴板访问受限，请手动选中复制。",
  exportSuccessToast: "已导出 {{filename}}",
  exportFailToast: "导出文件失败。",

  // Status & empty state
  statusSuccess:
    "已生成 {{rows}} 条 × {{cols}} 列 · {{mode}} · {{size}} · {{ms}} ms",
  modeCsprng: "CSPRNG 真随机",
  modeSeeded: "确定性种子模式（可复现，非密码学随机）：{{seed}}",
  seedBannerHint: "确定性种子模式（可复现，非密码学随机）",
  devOnlyNotice:
    "本工具产物仅用于开发与测试，严禁作为密码或安全密钥使用。",
  previewTruncatedSource:
    "界面仅预览前 {{shown}} / {{total}} 条（超过 {{limitKb}} KiB 或 200 条防卡顿），复制与导出均包含全部 {{total}} 条完整数据。",
  previewTruncatedTable:
    "表格视图仅预览前 {{shown}} / {{total}} 条数据，复制与导出均包含全部 {{total}} 条完整数据。",
  emptyTitle: "就绪 · 纯本地生成无害 Mock 测试数据",
  emptyHint:
    "在左侧编排字段（或点击上方「加载模板」），再点击「生成」（Ctrl/Cmd + Enter）。全程浏览器本地内存运行，零外发请求、零持久化。",
  cryptoMissingBanner:
    "当前运行环境缺失 Web Crypto CSPRNG（crypto.getRandomValues），已停止非种子模式生成。可输入 Seed 使用确定性模式，或切换至安全浏览器上下文。",

  // Errors
  "err.CRYPTO_UNAVAILABLE":
    "当前运行环境缺失 Web Crypto CSPRNG（crypto.getRandomValues），已拒绝生成（严禁回退至非安全随机源）。",
  "err.CSPRNG_FAILED":
    "随机源调用异常，已丢弃全部部分结果，请重试。",
  "err.INVALID_ROW_COUNT": "生成条数必须为有效整数。",
  "err.ROW_COUNT_OUT_OF_RANGE": "生成条数必须在 1 至 {{max}} 之间。",
  "err.EMPTY_FIELDS": "至少需要配置 1 个字段。",
  "err.TOO_MANY_FIELDS": "字段总数不能超过 {{max}} 个。",
  "err.EMPTY_FIELD_NAME": "第 {{index}} 个字段的名称不能为空。",
  "err.FIELD_NAME_TOO_LONG": "第 {{index}} 个字段名称超过长度上限（{{max}}）。",
  "err.DUPLICATE_FIELD_NAME": "存在重复字段名「{{field}}」，请修改后重试。",
  "err.INVALID_FIELD_TYPE": "字段「{{field}}」选择了不受支持的类型。",
  "err.INVALID_NULL_RATE": "字段「{{field}}」的空值率必须在 0% 至 {{max}}% 之间。",
  "err.INVALID_SEQUENCE_CONFIG": "字段「{{field}}」的自增起始值与步长必须为整数。",
  "err.INVALID_NUMBER_RANGE": "字段「{{field}}」的数值范围非法（最小值不能大于最大值）。",
  "err.INVALID_PRECISION": "字段「{{field}}」的小数位必须为 0 至 {{max}} 的整数。",
  "err.INVALID_TRUE_RATIO": "字段「{{field}}」的为真概率必须在 0% 至 100% 之间。",
  "err.EMPTY_ENUM_VALUES": "字段「{{field}}」的枚举选项列表不能为空。",
  "err.TOO_MANY_ENUM_VALUES": "字段「{{field}}」的枚举选项不能超过 {{max}} 项。",
  "err.INVALID_DATE_RANGE": "字段「{{field}}」的日期范围非法（起始日期不能晚于结束日期）。",
  "err.EMPTY_TEMPLATE": "字段「{{field}}」的格式模板不能为空。",
  "err.TEMPLATE_TOO_LONG": "字段「{{field}}」的格式模板长度不能超过 {{max}} 字符。",
  "err.INVALID_TEXT_RANGE": "字段「{{field}}」的文本数量范围非法（1 至 {{max}}，且最小值 ≤ 最大值）。",
  "err.INVALID_SQL_TABLE_NAME":
    "SQL 表名不能为空、不超过 {{max}} 字符，且不得包含引号或控制字符。",
  "err.SEED_TOO_LONG": "Seed 种子长度不能超过 {{max}} 字符。",
  "err.UNIQUE_SPACE_EXHAUSTED":
    "字段「{{field}}」的可用离散唯一值空间不足以生成当前条数。",
  "err.UNIQUE_COLLISION_LIMIT":
    "字段「{{field}}」无法在当前配置下生成足够的唯一值（单行碰撞重试已达上限 {{max}} 次），请扩大取值范围或减少条数。",
};

i18n.addResourceBundle("en", "randomData", en);
i18n.addResourceBundle("zh-CN", "randomData", zh);

export type RandomDataKey = keyof typeof en;

export function errorCodeToI18nKey(code: RandomDataErrorCode): RandomDataKey {
  return `err.${code}` as RandomDataKey;
}

export function fieldTypeToI18nKey(type: FieldType): RandomDataKey {
  return `type.${type}` as RandomDataKey;
}

export function useRandomDataTranslation() {
  const { i18n: instance } = useTranslation();
  const isZh = instance.resolvedLanguage === "zh-CN";
  return {
    isZh,
    t: (key: RandomDataKey, options?: Record<string, unknown>) =>
      String(
        instance.t(key, {
          ns: "randomData",
          defaultValue: en[key],
          ...options,
        }),
      ),
  };
}
