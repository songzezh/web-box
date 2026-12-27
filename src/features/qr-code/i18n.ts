/**
 * @file Route-local bilingual dictionary (en / zh-CN) for T-15 Local QR Code Generator (FEAT-T-15).
 * Error templates strictly exclude user inputs and Wi-Fi passwords.
 */

import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import type { QrErrorCode } from "../../utils/qrCode/index.ts";

export const en = {
  toolLabel: "QR Code Generator (Local)",

  // Modes
  modeText: "Text / URL",
  modeWifi: "Wi-Fi",

  // Toolbar controls
  labelEcc: "ECC",
  labelSize: "Size",
  eccTitleL: "Low (~7% recovery)",
  eccTitleM: "Medium (~15% recovery, default)",
  eccTitleQ: "Quartile (~25% recovery)",
  eccTitleH: "High (~30% recovery)",
  actionLoadSample: "Load Example",
  actionClear: "Clear",
  actionResetColors: "Reset B&W",

  // Left pane
  inputTextTitle: "Content (Text or URL)",
  inputTextPlaceholder:
    "Type or paste text, URL, Chinese, Emoji, or multi-line content… Whitespace is encoded verbatim.",
  inputWifiTitle: "Wi-Fi Network Configuration",
  wifiSsidLabel: "Network Name (SSID)",
  wifiSsidPlaceholder: "Enter Wi-Fi SSID…",
  wifiEncryptionLabel: "Security",
  wifiEncWpa: "WPA/WPA2",
  wifiEncWep: "WEP",
  wifiEncNone: "No Password",
  wifiPasswordLabel: "Password",
  wifiPasswordPlaceholder: "Enter Wi-Fi password (never logged or saved)…",
  wifiPasswordDisabledPlaceholder: "No password required for open networks",
  wifiShowPassword: "Show password",
  wifiHidePassword: "Hide password",
  wifiHiddenLabel: "Hidden network (SSID not broadcast)",
  wifiPrivacyBadge: "Pure local memory · Never uploaded",

  // Style bar
  styleFgLabel: "Foreground",
  styleBgLabel: "Background",
  styleMarginLabel: "Quiet Zone",
  styleMarginUnit: "{{count}} mod",

  // Capacity status
  capacityText: "{{bytes}} / {{maxBytes}} bytes (UTF-8 · ECC {{ecc}})",
  capacityNearLimit: "Approaching capacity",
  capacityExceededBadge: "Over capacity",

  // Right pane
  previewTitle: "Live Preview",
  previewMetaVersion: "V{{version}} · {{modules}}×{{modules}}",
  previewMetaEci: "UTF-8 ECI",
  previewMetaContrast: "{{ratio}}:1",
  previewEmptyTitle: "Enter content to generate a QR code locally",
  previewEmptyHint:
    "All encoding, SVG/Canvas rendering, and exports run strictly in browser memory.",
  previewErrorTitle: "Unable to generate QR code",

  // Scanability warnings
  warnInvertedColors:
    "Inverted colors (foreground lighter than background): some scanners may fail to decode.",
  warnLowContrast:
    "Low contrast ({{ratio}}:1 < 4.5:1): darken foreground or lighten background for reliable scanning.",
  warnSmallQuietZone:
    "Quiet zone < 2 modules ({{margin}}): scanners may struggle to detect QR boundaries.",
  warnPngSizeTooSmall:
    "Selected size is below 2 px/module for PNG (needs ≥ {{minSize}} px). SVG remains available.",

  // Export actions
  actionDownloadPng: "Download PNG",
  actionDownloadSvg: "Download SVG",
  actionCopyPng: "Copy Image",
  actionCopySvg: "Copy SVG",
  actionCopied: "Copied",

  // Toasts
  toastSampleLoaded: "Example loaded locally",
  toastCleared: "Cleared and reset to defaults",
  toastPngDownloaded: "PNG download started (qrcode.png)",
  toastSvgDownloaded: "SVG download started (qrcode.svg)",
  toastPngCopied: "QR code image copied to clipboard",
  toastSvgCopied: "SVG markup copied to clipboard",
  toastCopyImageUnsupported:
    "Clipboard image copy is not supported in this browser — use Download PNG instead.",
  toastCopyFailed: "Copy failed — check browser clipboard permissions",
  toastExportFailed: "Export failed — please try again",

  // Error messages (never echo user input or passwords)
  errEmptyInput: "Enter text or a URL to generate a QR code.",
  errWifiSsidRequired: "Enter a Wi-Fi network name (SSID) to generate a QR code.",
  errInvalidUnicode:
    "Input contains an unpaired UTF-16 surrogate character and cannot be encoded safely.",
  errInputTooLarge:
    "Input exceeds the 5 MiB (A-013) text limit. Shorten the content and try again.",
  errCapacityExceeded:
    "Payload ({{bytes}} bytes) exceeds QR Version 40 capacity for ECC {{ecc}} (max {{maxBytes}} bytes). Shorten the content or lower the error correction level.",
  errInvalidEcc: "Selected error correction level is invalid. Choose L, M, Q, or H.",
  errInvalidSize: "Export size must be an integer between 128 and 2048 px.",
  errInvalidMargin: "Quiet zone margin must be an integer between 0 and 8 modules.",
  errInvalidColor:
    "Color must be a valid 6-digit hex value (e.g. #000000 or #FFFFFF).",
  errEncodeFailed: "Local QR encoding failed. Adjust the input or settings and retry.",
} as const;

export const zhCN: Record<keyof typeof en, string> = {
  toolLabel: "二维码生成（本地）",

  // Modes
  modeText: "文本 / URL",
  modeWifi: "Wi-Fi",

  // Toolbar controls
  labelEcc: "容错",
  labelSize: "尺寸",
  eccTitleL: "L 级（约 7% 容错）",
  eccTitleM: "M 级（约 15% 容错，默认）",
  eccTitleQ: "Q 级（约 25% 容错）",
  eccTitleH: "H 级（约 30% 容错）",
  actionLoadSample: "加载示例",
  actionClear: "清空",
  actionResetColors: "恢复默认黑白",

  // Left pane
  inputTextTitle: "内容输入（文本或 URL）",
  inputTextPlaceholder:
    "输入或粘贴文本、URL、中文、Emoji 或多行内容…… 首尾及内部空白将按原文保留编码。",
  inputWifiTitle: "Wi-Fi 网络配置",
  wifiSsidLabel: "网络名称（SSID）",
  wifiSsidPlaceholder: "输入 Wi-Fi 名称（SSID）…",
  wifiEncryptionLabel: "加密方式",
  wifiEncWpa: "WPA/WPA2",
  wifiEncWep: "WEP",
  wifiEncNone: "无密码",
  wifiPasswordLabel: "密码",
  wifiPasswordPlaceholder: "输入 Wi-Fi 密码（绝不记录日志或持久化）…",
  wifiPasswordDisabledPlaceholder: "开放网络无需密码",
  wifiShowPassword: "显示密码",
  wifiHidePassword: "隐藏密码",
  wifiHiddenLabel: "隐藏网络（不广播 SSID）",
  wifiPrivacyBadge: "纯本地内存 · 绝不上传",

  // Style bar
  styleFgLabel: "前景色",
  styleBgLabel: "背景色",
  styleMarginLabel: "静区边距",
  styleMarginUnit: "{{count}} 模块",

  // Capacity status
  capacityText: "{{bytes}} / {{maxBytes}} 字节（UTF-8 · 容错 {{ecc}}）",
  capacityNearLimit: "接近容量上限",
  capacityExceededBadge: "超出容量",

  // Right pane
  previewTitle: "实时预览",
  previewMetaVersion: "V{{version}} · {{modules}}×{{modules}}",
  previewMetaEci: "UTF-8 ECI",
  previewMetaContrast: "{{ratio}}:1",
  previewEmptyTitle: "输入内容后即时在本地生成二维码",
  previewEmptyHint:
    "矩阵计算、SVG/Canvas 渲染与文件导出均在浏览器内存中完成，零外发请求。",
  previewErrorTitle: "无法生成二维码",

  // Scanability warnings
  warnInvertedColors:
    "反色配色（前景比背景更浅）：部分扫码设备可能无法识别。",
  warnLowContrast:
    "对比度偏低（{{ratio}}:1 < 4.5:1）：建议加深前景色或提亮背景色以保证可扫性。",
  warnSmallQuietZone:
    "静区边距过小（{{margin}} < 2 模块）：可能影响扫码设备识别边界。",
  warnPngSizeTooSmall:
    "当前导出尺寸不足每模块 2 px（至少需要 {{minSize}} px），已禁用 PNG 导出，SVG 仍可正常下载。",

  // Export actions
  actionDownloadPng: "下载 PNG",
  actionDownloadSvg: "下载 SVG",
  actionCopyPng: "复制图片",
  actionCopySvg: "复制 SVG",
  actionCopied: "已复制",

  // Toasts
  toastSampleLoaded: "已在本地加载示例",
  toastCleared: "已清空并恢复默认配置",
  toastPngDownloaded: "已触发 PNG 下载（qrcode.png）",
  toastSvgDownloaded: "已触发 SVG 下载（qrcode.svg）",
  toastPngCopied: "已复制二维码 PNG 图片到剪贴板",
  toastSvgCopied: "已复制 SVG 代码到剪贴板",
  toastCopyImageUnsupported:
    "当前浏览器不支持直接复制 PNG 图片，请使用「下载 PNG」。",
  toastCopyFailed: "复制失败，请检查浏览器剪贴板权限",
  toastExportFailed: "导出失败，请重试",

  // Error messages (never echo user input or passwords)
  errEmptyInput: "请输入文本或 URL 以生成二维码。",
  errWifiSsidRequired: "请填写 Wi-Fi 网络名称（SSID）以生成二维码。",
  errInvalidUnicode: "输入包含未配对的 UTF-16 代理项字符，无法安全编码。",
  errInputTooLarge: "输入超出 5 MiB（A-013）文本上限，请缩短内容后重试。",
  errCapacityExceeded:
    "当前内容（{{bytes}} 字节）超出容错等级 {{ecc}} 的二维码容量上限（最大 {{maxBytes}} 字节）。请缩短内容或降低容错等级。",
  errInvalidEcc: "纠错级别无效，请选择 L、M、Q 或 H。",
  errInvalidSize: "导出尺寸必须为 128～2048 之间的整数像素。",
  errInvalidMargin: "静区边距必须为 0～8 之间的整数模块数。",
  errInvalidColor: "颜色值须为标准 6 位十六进制格式（如 #000000 或 #FFFFFF）。",
  errEncodeFailed: "本地二维码编码失败，请调整输入或参数后重试。",
};

const NAMESPACE = "qrCode";

if (!i18n.hasResourceBundle("en", NAMESPACE)) {
  i18n.addResourceBundle("en", NAMESPACE, en, true, true);
}
if (!i18n.hasResourceBundle("zh-CN", NAMESPACE)) {
  i18n.addResourceBundle("zh-CN", NAMESPACE, zhCN, true, true);
}

export function useQrCodeTranslation() {
  return useTranslation(NAMESPACE);
}

export type QrErrorI18nKey =
  | "errEmptyInput"
  | "errWifiSsidRequired"
  | "errInvalidUnicode"
  | "errInputTooLarge"
  | "errCapacityExceeded"
  | "errInvalidEcc"
  | "errInvalidSize"
  | "errInvalidMargin"
  | "errInvalidColor"
  | "errEncodeFailed";

export function errorCodeToI18nKey(code: QrErrorCode): QrErrorI18nKey {
  switch (code) {
    case "EMPTY_INPUT":
      return "errEmptyInput";
    case "WIFI_SSID_REQUIRED":
      return "errWifiSsidRequired";
    case "INVALID_UNICODE":
      return "errInvalidUnicode";
    case "INPUT_TOO_LARGE":
      return "errInputTooLarge";
    case "CAPACITY_EXCEEDED":
      return "errCapacityExceeded";
    case "INVALID_ECC":
      return "errInvalidEcc";
    case "INVALID_SIZE":
      return "errInvalidSize";
    case "INVALID_MARGIN":
      return "errInvalidMargin";
    case "INVALID_COLOR":
      return "errInvalidColor";
    case "ENCODE_FAILED":
    default:
      return "errEncodeFailed";
  }
}
