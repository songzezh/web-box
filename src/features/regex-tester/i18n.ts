/**
 * @file Bilingual (en / zh-CN) UI copy and error messages for T-06 Regular Expression Tester.
 * All error strings are strictly sanitized and never echo raw user test text.
 */
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import type { RegexErrorCode, RegexFlag } from "../../utils/regexTester/index.ts";

const EN_MESSAGES = {
  // Modes
  "mode.groupLabel": "Regex operation mode",
  "mode.match": "Match",
  "mode.replace": "Replace",
  "mode.split": "Split",

  // Flags
  "flags.groupLabel": "Regular expression flags",
  "flag.g": "Global: find all matches instead of stopping after the first",
  "flag.i": "Ignore case: case-insensitive matching",
  "flag.m": "Multiline: ^ and $ match start/end of each line",
  "flag.s": "dotAll: allow . to match line terminators",
  "flag.u": "Unicode: full code-point & property escape support (exclusive with v)",
  "flag.y": "Sticky: match strictly starting at lastIndex",
  "flag.d": "hasIndices: include start/end offsets for capture groups",
  "flag.v": "unicodeSets: Unicode set notation in character classes (exclusive with u)",
  "flag.unsupported": "Flag {{flag}} is not supported by this browser",

  // Toolbar actions
  "action.presets": "Presets",
  "action.copyPattern": "Copy",
  "action.copyLiteral": "Copy /pattern/flags",
  "action.copyConstructor": "Copy new RegExp(...)",
  "action.clear": "Clear",
  "action.cancel": "Stop",
  "action.retry": "Retry",
  "action.importTxt": "Import .txt",
  "action.wrap": "Wrap",
  "action.viewSplit": "Edit + Highlight",
  "action.viewEdit": "Edit Only",
  "action.copyResult": "Copy Result",
  "action.copyLines": "Copy Lines",
  "action.copyJson": "Copy JSON",
  "action.downloadTxt": "Download .txt",
  "action.downloadJson": "Download .json",
  "action.useAsInput": "Use as Input",

  // Inputs & labels
  "input.patternLabel": "Regular expression pattern",
  "input.patternPlaceholder": "Enter ECMAScript regex pattern (e.g. (?<year>\\d{4})-(\\d{2}))",
  "input.replaceLabel": "Replacement template",
  "input.replaceTag": "Replace",
  "input.replacePlaceholder": "Replacement ($&, $1, $<name>, $$) — leave empty to delete",
  "input.escapesLabel": "Parse \\n \\t",
  "input.escapesTitle": "Interpret \\n, \\r, \\t, and \\\\ escape sequences in replacement template",
  "input.testLabel": "Test text",
  "input.testPlaceholder": "Paste or type test text here, or drop a local .txt file...",
  "input.highlightTitle": "Live Highlight Preview",
  "input.highlightEmpty": "Enter a pattern and test text to preview matches.",

  // Status badges
  "status.idle": "Ready",
  "status.running": "Running…",
  "status.matches": "{{count}} matches · {{ms}} ms",
  "status.matchesSingle": "1 match · {{ms}} ms",
  "status.noMatch": "0 matches · {{ms}} ms",
  "status.error": "Error",
  "status.timeout": "Timed out",

  // Warnings
  "warn.redosRisk":
    "Potential catastrophic backtracking (ReDoS) structure detected. Worker timeout protection is active.",
  "warn.truncated":
    "Match limit reached ({{limit}}). Results are truncated to protect browser responsiveness.",
  "warn.splitTruncated":
    "Split limit reached ({{limit}} parts). Output is truncated.",
  "warn.uvAutoSwitch":
    "Flags u and v are mutually exclusive in ECMAScript; flag {{disabled}} was automatically turned off.",

  // Errors (zero sensitive input echo)
  "err.PATTERN_TOO_LONG":
    "Pattern exceeds the maximum length of {{limit}} characters.",
  "err.TEST_INPUT_TOO_LARGE":
    "Test text exceeds the maximum size of {{limit}} bytes (1 MiB).",
  "err.REPLACEMENT_TOO_LONG":
    "Replacement template exceeds the maximum length of {{limit}} characters.",
  "err.INVALID_FLAGS":
    "Invalid or mutually exclusive RegExp flags configuration.",
  "err.UNSUPPORTED_FLAG":
    "Flag \"{{flag}}\" is not supported in the current browser runtime.",
  "err.INVALID_REGEX_SYNTAX":
    "Regular expression syntax error: {{detail}}",
  "err.EXECUTION_TIMEOUT":
    "Execution timed out after {{limit}} ms (possible catastrophic backtracking / ReDoS). Worker was terminated to keep the page responsive.",
  "err.EXECUTION_ABORTED": "Execution was cancelled.",
  "err.WORKER_UNAVAILABLE":
    "Web Worker isolation is unavailable in this environment; untrusted regex execution is disabled to protect the main thread.",
  "err.WORKER_ERROR":
    "Worker execution failed unexpectedly. Please adjust the pattern and retry.",

  // Right panel tabs
  "tab.groupLabel": "Diagnostic and result views",
  "tab.matches": "Matches",
  "tab.replace": "Replace Result",
  "tab.split": "Split Result",
  "tab.explain": "Explanation",
  "tab.cheatsheet": "Cheatsheet",

  // Match details
  "matches.empty": "No matches found.",
  "matches.idle": "Enter a regular expression above to inspect matches and capture groups.",
  "matches.extractLabel": "Extract target",
  "matches.extractFull": "Full match ($&)",
  "matches.zeroWidth": "zero-width",
  "matches.emptyString": '"" (empty)',
  "matches.notParticipated": "undefined (did not participate)",
  "matches.groupsHeading": "Capture Groups",
  "matches.jumpHint": "Click to highlight in test text",

  // Replace / Split panels
  "replace.summary": "{{count}} replacement(s) applied",
  "replace.empty": "Enter a pattern and test text to preview replacements.",
  "split.summary": "{{count}} part(s)",
  "split.empty": "Enter a pattern and test text to preview split parts.",
  "split.emptyPart": "(empty string)",
  "split.capturedSep": "captured group",

  // Explanation panel
  "explain.empty": "Enter a pattern to see its token-by-token breakdown.",
  "explain.activeFlags": "Active Flags",
  "explain.noFlags": "None",

  // Cheatsheet panel
  "cheat.hint": "Click a token to insert at cursor; click a flag to toggle.",
  "cheat.cat.char-classes": "Character Classes",
  "cheat.cat.quantifiers": "Quantifiers",
  "cheat.cat.anchors": "Anchors & Boundaries",
  "cheat.cat.groups": "Groups & Assertions",
  "cheat.cat.flags": "Flags",

  // Metrics footer
  "metrics.cursor": "Ln {{line}}, Col {{col}}",
  "metrics.lines": "{{count}} lines",
  "metrics.chars": "{{count}} chars",

  // Toasts
  "toast.copied": "Copied to clipboard",
  "toast.copyFailed": "Copy failed — please copy manually",
  "toast.presetLoaded": "Loaded preset: {{name}}",
  "toast.cleared": "Cleared all inputs and reset defaults",
  "toast.imported": "Imported {{name}}",
  "toast.importTooLarge": "File exceeds the 1 MiB limit",
  "toast.importFailed": "Failed to read local file",
  "toast.backfilled": "Applied result to test text",
  "toast.downloaded": "Downloaded {{name}}",
} as const;

type MessageKey = keyof typeof EN_MESSAGES;

const ZH_MESSAGES: Record<MessageKey, string> = {
  // Modes
  "mode.groupLabel": "正则工作模式",
  "mode.match": "匹配测试",
  "mode.replace": "替换预览",
  "mode.split": "文本切分",

  // Flags
  "flags.groupLabel": "正则表达式标志位",
  "flag.g": "全局匹配（global）：查找全部匹配而非首个即停",
  "flag.i": "忽略大小写（ignoreCase）：不区分英文字母大小写",
  "flag.m": "多行模式（multiline）：^ 与 $ 匹配每一行的行首与行尾",
  "flag.s": "dotAll：允许通配符 . 匹配换行符",
  "flag.u": "Unicode 模式：完整码点与 \\p{} 属性转义（与 v 互斥）",
  "flag.y": "粘性匹配（sticky）：严格从 lastIndex 位置连续匹配",
  "flag.d": "hasIndices：输出每个捕获组的精确起止偏移索引",
  "flag.v": "unicodeSets：支持字符类集合运算（与 u 互斥）",
  "flag.unsupported": "当前浏览器不支持标志位 {{flag}}",

  // Toolbar actions
  "action.presets": "常用预设",
  "action.copyPattern": "复制字面量",
  "action.copyLiteral": "复制 /pattern/flags",
  "action.copyConstructor": "复制 new RegExp(...)",
  "action.clear": "清空",
  "action.cancel": "中止",
  "action.retry": "重试",
  "action.importTxt": "导入 .txt",
  "action.wrap": "自动换行",
  "action.viewSplit": "编辑 + 高亮",
  "action.viewEdit": "纯编辑",
  "action.copyResult": "复制结果",
  "action.copyLines": "复制全部（每行）",
  "action.copyJson": "复制 JSON",
  "action.downloadTxt": "下载 .txt",
  "action.downloadJson": "下载 .json",
  "action.useAsInput": "回填至测试文本",

  // Inputs & labels
  "input.patternLabel": "正则表达式",
  "input.patternPlaceholder": "输入 ECMAScript 正则表达式（例如 (?<year>\\d{4})-(\\d{2})）",
  "input.replaceLabel": "替换模板",
  "input.replaceTag": "替换为",
  "input.replacePlaceholder": "支持 $&、$1、$<name>、$$（留空表示删除匹配项）",
  "input.escapesLabel": "解析转义 (\\n \\t)",
  "input.escapesTitle": "解析替换模板中的 \\n、\\r、\\t 与 \\\\ 转义序列",
  "input.testLabel": "测试文本",
  "input.testPlaceholder": "在此输入或粘贴待测文本，或直接拖入本地 .txt 文件…",
  "input.highlightTitle": "实时高亮预览",
  "input.highlightEmpty": "输入正则表达式与测试文本即可实时高亮匹配位置。",

  // Status badges
  "status.idle": "就绪",
  "status.running": "执行中…",
  "status.matches": "{{count}} 处匹配 · {{ms}} ms",
  "status.matchesSingle": "1 处匹配 · {{ms}} ms",
  "status.noMatch": "0 匹配 · {{ms}} ms",
  "status.error": "错误",
  "status.timeout": "已超时中止",

  // Warnings
  "warn.redosRisk":
    "检测到潜在灾难性回溯（ReDoS）结构，已启用 Web Worker 超时保护。",
  "warn.truncated":
    "已达到单次最大匹配条目上限（{{limit}} 条），结果已截断以保障页面流畅。",
  "warn.splitTruncated":
    "切分结果已达到上限（{{limit}} 片），已显式截断。",
  "warn.uvAutoSwitch":
    "ECMAScript 中 u 与 v 标志互斥，已自动关闭标志 {{disabled}}。",

  // Errors (zero sensitive input echo)
  "err.PATTERN_TOO_LONG":
    "正则表达式长度超过上限（最多 {{limit}} 个字符）。",
  "err.TEST_INPUT_TOO_LARGE":
    "测试文本体积超过上限（最大 1 MiB / {{limit}} 字节）。",
  "err.REPLACEMENT_TOO_LONG":
    "替换模板长度超过上限（最多 {{limit}} 个字符）。",
  "err.INVALID_FLAGS": "正则表达式标志位无效或存在互斥冲突。",
  "err.UNSUPPORTED_FLAG": "当前浏览器运行环境不支持标志位 \"{{flag}}\"。",
  "err.INVALID_REGEX_SYNTAX": "正则表达式语法错误：{{detail}}",
  "err.EXECUTION_TIMEOUT":
    "匹配超时（超过 {{limit}} ms，可能触发灾难性回溯），已自动中止 Worker 保护页面。",
  "err.EXECUTION_ABORTED": "已中止当前正则执行任务。",
  "err.WORKER_UNAVAILABLE":
    "当前环境不支持 Web Worker 隔离执行，已禁用不可信正则计算以防止主线程卡死。",
  "err.WORKER_ERROR": "Worker 执行异常，请调整表达式后重试。",

  // Right panel tabs
  "tab.groupLabel": "诊断与结果视图",
  "tab.matches": "匹配详情",
  "tab.replace": "替换结果",
  "tab.split": "切分结果",
  "tab.explain": "语法解释",
  "tab.cheatsheet": "语法速查",

  // Match details
  "matches.empty": "未找到匹配项。",
  "matches.idle": "在上方输入正则表达式以查看匹配详情与捕获组解剖。",
  "matches.extractLabel": "提取目标",
  "matches.extractFull": "完整匹配 ($&)",
  "matches.zeroWidth": "零宽",
  "matches.emptyString": '""（空串）',
  "matches.notParticipated": "undefined（未参与）",
  "matches.groupsHeading": "捕获组",
  "matches.jumpHint": "点击定位至测试文本对应位置",

  // Replace / Split panels
  "replace.summary": "共执行 {{count}} 处替换",
  "replace.empty": "输入表达式与测试文本即可预览替换结果。",
  "split.summary": "共切分为 {{count}} 片",
  "split.empty": "输入表达式与测试文本即可预览切分结果。",
  "split.emptyPart": "（空字符串）",
  "split.capturedSep": "捕获分隔符",

  // Explanation panel
  "explain.empty": "输入正则表达式即可查看逐 Token 词法结构说明。",
  "explain.activeFlags": "当前生效标志",
  "explain.noFlags": "无",

  // Cheatsheet panel
  "cheat.hint": "点击任意语法片段即可在表达式光标处插入；点击标志位可直接切换。",
  "cheat.cat.char-classes": "字符类",
  "cheat.cat.quantifiers": "量词",
  "cheat.cat.anchors": "边界与锚点",
  "cheat.cat.groups": "分组与断言",
  "cheat.cat.flags": "常用标志",

  // Metrics footer
  "metrics.cursor": "Ln {{line}}, Col {{col}}",
  "metrics.lines": "{{count}} 行",
  "metrics.chars": "{{count}} 字符",

  // Toasts
  "toast.copied": "已复制到剪贴板",
  "toast.copyFailed": "复制失败，请手动选中复制",
  "toast.presetLoaded": "已载入预设：{{name}}",
  "toast.cleared": "已清空输入并恢复默认配置",
  "toast.imported": "已导入 {{name}}",
  "toast.importTooLarge": "文件大小超过 1 MiB 上限",
  "toast.importFailed": "读取本地文件失败",
  "toast.backfilled": "已将结果回填至测试文本",
  "toast.downloaded": "已下载 {{name}}",
};

export function flagToTooltipKey(flag: RegexFlag): MessageKey {
  return `flag.${flag}` as MessageKey;
}

export function errorCodeToI18nKey(code: RegexErrorCode): MessageKey {
  return `err.${code}` as MessageKey;
}

export function useRegexTesterTranslation() {
  const { i18n } = useTranslation();
  const locale: "en" | "zh-CN" =
    i18n.resolvedLanguage === "zh-CN" ? "zh-CN" : "en";

  const tr = useCallback(
    (key: MessageKey, params?: Record<string, string | number>): string => {
      const table = locale === "zh-CN" ? ZH_MESSAGES : EN_MESSAGES;
      let text = table[key] ?? EN_MESSAGES[key] ?? key;
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          text = text.replace(new RegExp(`\\{\\{${k}\\}\\}`, "g"), String(v));
        }
      }
      return text;
    },
    [locale],
  );

  return { tr, locale };
}
