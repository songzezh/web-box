/**
 * @file Bilingual (en / zh-CN) copy and safe error-code mapping for T-38 Base32 / Base58.
 * Never echoes raw input or secret payloads in error strings.
 */
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import type { Base32Base58ErrorCode } from "../../utils/base32Base58/index.ts";

const EN_MESSAGES = {
  "algo.label": "Encoding algorithm",
  "algo.base32": "Base32",
  "algo.base58": "Base58",
  "variant.label": "Alphabet variant",
  "variant.base32.rfc4648": "RFC 4648 Standard",
  "variant.base32.base32hex": "Base32hex (Extended Hex)",
  "variant.base32.crockford": "Crockford Base32",
  "variant.base58.bitcoin": "Bitcoin (Standard)",
  "variant.base58.base58check": "Base58Check (Double SHA-256)",
  "variant.base58.ripple": "Ripple (XRP)",
  "variant.base58.flickr": "Flickr",
  "format.label": "Raw data format",
  "format.utf8": "UTF-8",
  "format.hex": "Hex",
  "actions.encode": "Encode",
  "actions.decode": "Decode",
  "actions.swap": "Swap",
  "actions.swapTitle": "Move output into input pane",
  "actions.clear": "Clear",
  "actions.options": "Options",
  "actions.samples": "Examples",
  "actions.importFile": "Import .txt",
  "actions.wrap": "Wrap",
  "actions.copy": "Copy",
  "actions.copied": "Copied",
  "actions.backfill": "Use as Input",
  "actions.download": "Download .txt",
  "actions.jumpToError": "Jump to Ln {{line}}, Col {{col}}",
  "actions.viewAsHex": "View as Hex",
  "options.title": "Codec Options",
  "options.base32Padding": "Include '=' padding on encode",
  "options.base32PaddingCrockfordHint":
    "Crockford Base32 omits '=' padding by spec.",
  "options.base32OutputCase": "Encode output case",
  "options.caseUpper": "Uppercase (default)",
  "options.caseLower": "Lowercase",
  "options.base32GroupSize": "Readability grouping (encode)",
  "options.groupNone": "None (continuous)",
  "options.group4": "Every 4 chars (TOTP)",
  "options.group8": "Every 8 chars",
  "options.groupSep": "Group separator",
  "options.sepSpace": "Space",
  "options.sepHyphen": "Hyphen (-)",
  "options.ignoreWhitespace": "Ignore whitespace on decode",
  "options.base32IgnoreCase": "Case-insensitive decode",
  "options.base32StrictPadding": "Strict RFC 4648 '=' padding check",
  "options.base32StrictTrailingBits": "Strict RFC 4648 §3.5 zero trailing bits",
  "options.hexCase": "Hex output case",
  "options.hexLower": "Lowercase (default)",
  "options.hexUpper": "Uppercase",
  "options.hexSpaced": "Space-separate each Hex byte",
  "options.privacyHint":
    "100% local in-memory execution. Never logged, uploaded, or persisted.",
  "pane.inputEncodeUtf8": "Input (UTF-8 Text to Encode)",
  "pane.inputEncodeHex": "Input (Hex Bytes to Encode)",
  "pane.inputDecode": "Encoded Input (Base32 / Base58)",
  "pane.output": "Output (Read-only)",
  "pane.inputPlaceholderUtf8":
    "Enter or paste UTF-8 text to encode, or encoded Base32/Base58 text to decode...",
  "pane.inputPlaceholderHex":
    "Enter Hex bytes to encode (e.g. 48656c6c6f or 00 00 28 7f b4 cd), or encoded text to decode...",
  "pane.outputPlaceholder":
    "Result will appear here after you click Encode or Decode.",
  "pane.dropHint": "Drop a local .txt file here (read in memory only)",
  "metrics.cursor": "Ln {{line}}, Col {{col}}",
  "metrics.chars": "{{count}} chars",
  "metrics.bytes": "{{count}} B",
  "metrics.hexBytes": "{{count}} B (Hex)",
  "metrics.hexInvalid": "Hex invalid",
  "metrics.lines": "{{count}} lines",
  "status.processing": "Processing locally...",
  "status.encoded": "Encoded",
  "status.decoded": "Decoded",
  "status.checksumVerified": "4-byte Double SHA-256 checksum verified",
  "status.checksumAppended": "4-byte Double SHA-256 checksum appended",
  "status.leadingZeros": "{{count}} leading 0x00 preserved",
  "status.bomIgnored": "Leading UTF-8 BOM ignored (output has no BOM)",
  "toast.copied": "Result copied to clipboard",
  "toast.copyFailed":
    "Clipboard access denied. Please select and copy manually.",
  "toast.downloaded": "Downloaded result as .txt",
  "toast.downloadFailed": "Failed to export file.",
  "toast.fileLoaded": "Loaded local text into memory",
  "toast.sampleLoaded": "Loaded example into input",
  "error.CAPABILITY_UNAVAILABLE":
    "Required local browser encoding capability is unavailable ({{caps}}). Processing stopped.",
  "error.EMPTY_INPUT":
    "Input is empty. Enter content before running Encode or Decode.",
  "error.INPUT_TOO_LARGE":
    "Input exceeds the A-013 safety limit ({{max}}). Reduce input size and try again.",
  "error.INVALID_RAW_SURROGATE":
    "Input contains an unpaired UTF-16 surrogate at Ln {{line}}, Col {{col}}.",
  "error.INVALID_HEX_CHAR":
    "Invalid hexadecimal character at Ln {{line}}, Col {{col}} (expected 0-9, A-F).",
  "error.INVALID_HEX_ODD_LENGTH":
    "Hex input has an odd number of digits near Ln {{line}}, Col {{col}}. Every byte requires 2 hex digits.",
  "error.BASE32_INVALID_CHAR":
    "Invalid character for the selected Base32 alphabet at Ln {{line}}, Col {{col}}.",
  "error.BASE32_INVALID_PADDING_POSITION":
    "Padding '=' is only allowed at the end of a Base32 string (first misplaced '=' at Ln {{line}}, Col {{col}}).",
  "error.BASE32_INVALID_LENGTH":
    "Invalid Base32 data length (mod 8 cannot be 1, 3, or 6) near Ln {{line}}, Col {{col}}.",
  "error.BASE32_INVALID_PADDING_COUNT":
    "Invalid Base32 '=' padding count near Ln {{line}}, Col {{col}} (RFC 4648 §3.2).",
  "error.BASE32_NON_CANONICAL_TRAILING_BITS":
    "Non-canonical non-zero trailing padding bits detected at Ln {{line}}, Col {{col}} (RFC 4648 §3.5).",
  "error.BASE58_CONFUSABLE_CHAR":
    "Disallowed confusable character (0 / O / I / l) found in Base58 input at Ln {{line}}, Col {{col}}.",
  "error.BASE58_INVALID_CHAR":
    "Invalid character for the selected Base58 alphabet (case-sensitive) at Ln {{line}}, Col {{col}}.",
  "error.BASE58CHECK_TOO_SHORT":
    "Base58Check payload is too short ({{bytes}} B; requires at least 4 checksum bytes).",
  "error.BASE58CHECK_CHECKSUM_MISMATCH":
    "Base58Check 4-byte Double SHA-256 checksum verification failed. Output cleared for safety.",
  "error.NON_UTF8_BINARY":
    "Decoded {{bytes}} bytes successfully, but the byte sequence is not valid UTF-8. Switch to Hex mode to inspect raw bytes.",
  "error.RUNTIME_ERROR":
    "Local codec processing failed unexpectedly. Input preserved.",
  "error.FILE_READ_FAILED": "Failed to read the selected local file.",
} as const;

const ZH_MESSAGES: Record<keyof typeof EN_MESSAGES, string> = {
  "algo.label": "编解码算法",
  "algo.base32": "Base32",
  "algo.base58": "Base58",
  "variant.label": "字母表变体",
  "variant.base32.rfc4648": "RFC 4648 标准",
  "variant.base32.base32hex": "Base32hex（扩展十六进制）",
  "variant.base32.crockford": "Crockford Base32",
  "variant.base58.bitcoin": "Bitcoin（标准）",
  "variant.base58.base58check": "Base58Check（双 SHA-256）",
  "variant.base58.ripple": "Ripple（XRP）",
  "variant.base58.flickr": "Flickr",
  "format.label": "原始数据形态",
  "format.utf8": "UTF-8",
  "format.hex": "Hex",
  "actions.encode": "编码",
  "actions.decode": "解码",
  "actions.swap": "交换",
  "actions.swapTitle": "将输出回填至输入区",
  "actions.clear": "清空",
  "actions.options": "高级选项",
  "actions.samples": "加载示例",
  "actions.importFile": "导入 .txt",
  "actions.wrap": "自动换行",
  "actions.copy": "复制结果",
  "actions.copied": "已复制",
  "actions.backfill": "回填至输入区",
  "actions.download": "下载 .txt",
  "actions.jumpToError": "跳转定位（第 {{line}} 行，第 {{col}} 列）",
  "actions.viewAsHex": "以 Hex 查看结果",
  "options.title": "编解码高级选项",
  "options.base32Padding": "编码包含末尾 '=' 填充",
  "options.base32PaddingCrockfordHint": "Crockford 规范默认不使用 '=' 填充。",
  "options.base32OutputCase": "编码输出大小写",
  "options.caseUpper": "大写（默认）",
  "options.caseLower": "小写",
  "options.base32GroupSize": "编码可读性分组",
  "options.groupNone": "无分组（连续输出）",
  "options.group4": "每 4 字符分组（TOTP 常用）",
  "options.group8": "每 8 字符分组",
  "options.groupSep": "分组分隔符",
  "options.sepSpace": "空格",
  "options.sepHyphen": "短横线 (-)",
  "options.ignoreWhitespace": "解码时忽略空白字符",
  "options.base32IgnoreCase": "解码忽略大小写",
  "options.base32StrictPadding": "严格校验 RFC 4648 '=' 填充长度",
  "options.base32StrictTrailingBits": "严格拦截非零尾随冗余位（RFC 4648 §3.5）",
  "options.hexCase": "Hex 输出大小写",
  "options.hexLower": "小写（默认）",
  "options.hexUpper": "大写",
  "options.hexSpaced": "Hex 每字节空格分隔",
  "options.privacyHint": "纯浏览器本地内存计算，严禁上传、持久化或打印日志。",
  "pane.inputEncodeUtf8": "输入区（待编码 UTF-8 文本 / 待解码串）",
  "pane.inputEncodeHex": "输入区（待编码 Hex 字节 / 待解码串）",
  "pane.inputDecode": "输入区（待解码 Base32 / Base58 串）",
  "pane.output": "输出结果（只读）",
  "pane.inputPlaceholderUtf8":
    "输入或粘贴待编码的 UTF-8 文本，或待解码的 Base32 / Base58 字符串...",
  "pane.inputPlaceholderHex":
    "输入待编码的 Hex 字节（如 48656c6c6f 或 00 00 28 7f b4 cd），或待解码的 Base32 / Base58 串...",
  "pane.outputPlaceholder": "点击顶部「编码」或「解码」后在此展示只读结果。",
  "pane.dropHint": "松开鼠标以纯内存方式载入本地 .txt 文件",
  "metrics.cursor": "Ln {{line}}, Col {{col}}",
  "metrics.chars": "{{count}} 字符",
  "metrics.bytes": "{{count}} B",
  "metrics.hexBytes": "{{count}} B (Hex)",
  "metrics.hexInvalid": "Hex 待补全或非法",
  "metrics.lines": "{{count}} 行",
  "status.processing": "本地处理中...",
  "status.encoded": "编码完成",
  "status.decoded": "解码完成",
  "status.checksumVerified": "4 字节双 SHA-256 校验和已通过",
  "status.checksumAppended": "已附加 4 字节双 SHA-256 校验和",
  "status.leadingZeros": "已保真 {{count}} 个前导 0x00 字节",
  "status.bomIgnored": "已忽略开头 UTF-8 BOM（输出不带 BOM）",
  "toast.copied": "结果已复制至剪贴板",
  "toast.copyFailed": "无法访问剪贴板，请手动选中复制。",
  "toast.downloaded": "结果已导出为 .txt",
  "toast.downloadFailed": "文件导出失败。",
  "toast.fileLoaded": "已纯内存载入本地文本文件",
  "toast.sampleLoaded": "已载入示例至输入区",
  "error.CAPABILITY_UNAVAILABLE":
    "当前环境缺少所需本地编解码能力（{{caps}}），已停止处理。",
  "error.EMPTY_INPUT": "输入为空，请先输入内容再执行编码或解码。",
  "error.INPUT_TOO_LARGE": "输入超出 A-013 安全上限（{{max}}），请缩减后重试。",
  "error.INVALID_RAW_SURROGATE":
    "输入在第 {{line}} 行第 {{col}} 列包含未配对的 UTF-16 代理项。",
  "error.INVALID_HEX_CHAR":
    "第 {{line}} 行第 {{col}} 列包含非法十六进制字符（仅允许 0-9、A-F）。",
  "error.INVALID_HEX_ODD_LENGTH":
    "第 {{line}} 行第 {{col}} 列附近十六进制字符数为奇数，每字节需两位十六进制字符。",
  "error.BASE32_INVALID_CHAR":
    "第 {{line}} 行第 {{col}} 列包含当前 Base32 字母表不支持的字符。",
  "error.BASE32_INVALID_PADDING_POSITION":
    "填充符 '=' 仅允许出现在末尾（第 {{line}} 行第 {{col}} 列位置非法）。",
  "error.BASE32_INVALID_LENGTH":
    "第 {{line}} 行第 {{col}} 列附近 Base32 有效长度非法（模 8 不能为 1、3 或 6）。",
  "error.BASE32_INVALID_PADDING_COUNT":
    "第 {{line}} 行第 {{col}} 列附近 Base32 '=' 填充数量不符合 RFC 4648 §3.2 规范。",
  "error.BASE32_NON_CANONICAL_TRAILING_BITS":
    "第 {{line}} 行第 {{col}} 列存在非规范的尾随非零比特（RFC 4648 §3.5）。",
  "error.BASE58_CONFUSABLE_CHAR":
    "第 {{line}} 行第 {{col}} 列包含 Base58 禁用易混淆字符（注意排除 0 / O / I / l）。",
  "error.BASE58_INVALID_CHAR":
    "第 {{line}} 行第 {{col}} 列包含当前 Base58 字母表非法字符（严格区分大小写）。",
  "error.BASE58CHECK_TOO_SHORT":
    "Base58Check 字节长度不足（仅 {{bytes}} B，至少需 4 字节校验和）。",
  "error.BASE58CHECK_CHECKSUM_MISMATCH":
    "Base58Check 4 字节双 SHA-256 校验和验证失败，已清空输出以防误用。",
  "error.NON_UTF8_BINARY":
    "解码成功（共 {{bytes}} B），但原始字节序列非合法 UTF-8，请切换至 Hex 输出模式查看原始字节。",
  "error.RUNTIME_ERROR": "本地编解码处理异常，已保留原输入。",
  "error.FILE_READ_FAILED": "读取本地文件失败。",
};

export type Base32Base58MessageKey = keyof typeof EN_MESSAGES;

export function base32Base58ErrorCodeToKey(
  code: Base32Base58ErrorCode | "FILE_READ_FAILED",
): Base32Base58MessageKey {
  return `error.${code}` as Base32Base58MessageKey;
}

export function useBase32Base58Translation() {
  const { i18n } = useTranslation();
  const isZh = i18n.resolvedLanguage === "zh-CN" || i18n.language === "zh-CN";

  const t = useCallback(
    (
      key: Base32Base58MessageKey,
      vars?: Record<string, string | number>,
    ): string => {
      const dict = isZh ? ZH_MESSAGES : EN_MESSAGES;
      let text: string = dict[key] ?? EN_MESSAGES[key] ?? key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          text = text.replaceAll(`{{${k}}}`, String(v));
        }
      }
      return text;
    },
    [isZh],
  );

  return { t, isZh };
}
