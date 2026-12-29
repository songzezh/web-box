/**
 * @file Bilingual (en / zh-CN) copy dictionary and error/status mappers for
 * T-40 File Checksum Verification (FEAT-T-40).
 */

import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import type {
  ExpectedHashInvalidReason,
  FileChecksumErrorCode,
  ManifestLineErrorCode,
} from "../../utils/fileChecksum/index.ts";

const EN = {
  // Modes
  "mode.groupLabel": "Verification mode",
  "mode.single": "Single File",
  "mode.batch": "Batch Manifest",

  // Algorithms & formats
  "algo.groupLabel": "Checksum algorithms",
  "algo.batchLabel": "Primary batch algorithm",
  "format.groupLabel": "Digest output format",
  "format.hexLower": "hex",
  "format.hexUpper": "HEX",
  "format.base64": "Base64",
  "format.sri": "SRI",

  // Actions
  "action.compute": "Compute",
  "action.cancel": "Cancel",
  "action.clear": "Clear",
  "action.copy": "Copy",
  "action.copied": "Copied",
  "action.copyAll": "Copy All",
  "action.copySummary": "Copy Summary",
  "action.exportChecksum": "Export Checksum",
  "action.exportGnu": "Export CHECKSUMS",
  "action.exportJson": "JSON",
  "action.exportCsv": "CSV",
  "action.changeFile": "Change File",
  "action.addFiles": "Add Files",
  "action.importManifest": "Import File",
  "action.remove": "Remove",
  "action.computeMissingAlgo": "Compute {{algo}}",
  "action.compareSecondToggle": "Compare 2nd File",

  // Single file pane
  "single.filePanelTitle": "Local File",
  "single.dropTitle": "Drop a local file here or click to browse",
  "single.dropHint":
    "Streamed locally in browser memory (O(2 MiB) chunked) — files are NEVER uploaded or logged.",
  "single.zeroByteBadge": "0 B (Empty File)",
  "single.lastModified": "Modified",
  "single.mimeUnknown": "application/octet-stream",

  "single.expectedTitle": "Expected Checksum (Optional)",
  "single.expectedPlaceholder":
    "Paste hex, HEX, 0x..., sha256:..., Base64, SRI (sha256-...), or a GNU/BSD checksum line…",
  "single.inferredAlgo": "Detected {{algo}}",
  "single.extractedFile": "Manifest filename: {{name}}",

  "single.secondFileTitle": "Second File Comparison (Optional)",
  "single.secondDropTitle":
    "Drop a second local file to compare byte-level identity",
  "single.secondIdentical": "Files Identical ({{algos}})",
  "single.secondDifferent": "Files Differ ({{algos}})",

  "single.resultsTitle": "Computed Digests",
  "single.resultsEmpty":
    "Select a local file and click Compute (or press Ctrl/Cmd + Enter) to calculate checksums locally.",

  // Security tiers
  "tier.recommended": "Recommended",
  "tier.legacy": "Weak / Compatibility Only",
  "tier.checksum": "Non-Crypto Checksum",
  "tier.weakWarning":
    "Weak / non-cryptographic algorithms (SHA-1, MD5, CRC32) are for compatibility or accidental corruption checks only — never use for tamper-proof security signatures.",

  // Verify statuses
  "verify.matched": "Verified · Matched {{algo}}",
  "verify.mismatched": "Mismatch · Expected checksum does not match",
  "verify.algoMissing": "Expected {{algo}} not yet computed",
  "verify.invalidFormat": "Invalid expected checksum format",
  "verify.matchBadge": "MATCH",
  "verify.mismatchBadge": "MISMATCH",

  // Batch pane
  "batch.filesTitle": "Local Files Queue",
  "batch.filesDropTitle": "Drop multiple local files here or click to add",
  "batch.filesDropHint":
    "Up to {{maxFiles}} files (max {{maxTotal}}). Processed sequentially in local memory.",
  "batch.filesCount": "{{count}} files · {{size}}",

  "batch.manifestTitle": "Checksum Manifest (SHA256SUMS / BSD / SFV)",
  "batch.manifestPlaceholder":
    "Paste SHA256SUMS, MD5SUMS, BSD (SHA256 (file) = hex), or SFV lines, or import a checksum file…",
  "batch.manifestStats": "{{entries}} valid entries",
  "batch.manifestErrors": "{{count}} malformed lines",
  "batch.manifestBom": "UTF-8 BOM stripped",
  "batch.manifestDupes": "{{count}} duplicate names",
  "batch.manifestLineErr": "Line {{line}}: {{reason}}",

  "batch.resultsTitle": "Batch Verification Matrix",
  "batch.resultsEmpty":
    "Add local files (and optionally paste or import a checksum manifest), then click Compute.",
  "batch.filterAll": "All",
  "batch.filterPass": "Pass",
  "batch.filterFail": "Fail",
  "batch.filterMissing": "Missing",
  "batch.filterUnlisted": "Unlisted",
  "batch.filterError": "Error",

  "batch.colFile": "File",
  "batch.colAlgo": "Algo",
  "batch.colActual": "Computed Digest",
  "batch.colExpected": "Expected Digest",
  "batch.colStatus": "Status",

  "status.PASS": "PASS",
  "status.FAIL": "FAIL",
  "status.MISSING_FILE": "MISSING",
  "status.UNLISTED_FILE": "UNLISTED",
  "status.ERROR": "ERROR",

  // Banners
  "banner.computing": "Hashing {{name}} ({{index}}/{{total}})…",
  "banner.computedSingle":
    "Computed {{count}} algorithm(s) · {{size}} · {{ms}} ms",
  "banner.fallbackNote": "Pure-TS Streaming",
  "banner.webCryptoNote": "Web Crypto",
  "banner.aborted": "Computation cancelled.",
  "banner.dupWarning":
    "Duplicate filename(s) detected — verify paths carefully.",

  // Toasts
  "toast.copied": "Copied to clipboard",
  "toast.copyFailed": "Clipboard access denied — select and copy manually",
  "toast.exported": "Exported {{name}}",
  "toast.manifestLoaded": "Loaded manifest into memory",
  "toast.manifestReadFailed": "Failed to read manifest file",

  // Error codes (never echo sensitive input)
  "err.CAPABILITY_UNAVAILABLE":
    "Required browser capabilities (Uint8Array) are unavailable in this environment.",
  "err.FILE_API_UNAVAILABLE":
    "Local File/Blob slicing API is unavailable in this browser.",
  "err.NO_FILE_SELECTED": "Please select at least one local file first.",
  "err.NO_ALGORITHM_SELECTED": "Please select at least one checksum algorithm.",
  "err.SINGLE_FILE_TOO_LARGE":
    "File exceeds the candidate single-file limit ({{max}}). Split or choose a smaller file.",
  "err.BATCH_FILE_COUNT_EXCEEDED":
    "Selected file count ({{actual}}) exceeds the candidate batch limit ({{max}}).",
  "err.BATCH_TOTAL_TOO_LARGE":
    "Total batch size exceeds the candidate limit ({{max}}).",
  "err.MANIFEST_TOO_LARGE":
    "Checksum manifest exceeds the candidate 2 MiB size limit.",
  "err.FILE_READ_FAILED":
    "Could not read the local file (it may have been moved, modified, or lacks read permission). Previous digests cleared.",
  "err.ABORTED": "Computation was cancelled before completion.",
  "err.COMPUTE_FAILED":
    "Checksum computation failed unexpectedly. Previous results cleared.",

  // Expected hash invalid reasons
  "expectedErr.INVALID_CHARACTERS":
    "Invalid checksum format: contains illegal characters (expected Hex, Base64, SRI, or GNU/BSD line).",
  "expectedErr.UNSUPPORTED_LENGTH":
    "Unsupported digest length ({{actual}} hex chars). Supported: 8 (CRC32), 32 (MD5), 40 (SHA-1), 64 (SHA-256), 96 (SHA-384), 128 (SHA-512).",
  "expectedErr.ALGORITHM_LENGTH_MISMATCH":
    "Digest length ({{actual}} hex chars) does not match {{algo}} (expected {{expected}}).",
  "expectedErr.INVALID_BASE64": "Invalid Base64 / SRI digest encoding.",

  // Manifest line error codes
  "manifestErr.MALFORMED_LINE": "Unrecognized format",
  "manifestErr.INVALID_HASH_LENGTH": "Unsupported hash length",
  "manifestErr.ALGORITHM_LENGTH_MISMATCH": "Algorithm/hash length mismatch",
  "manifestErr.EMPTY_FILENAME": "Missing filename",
} as const;

type TranslationKey = keyof typeof EN;

const ZH: Record<TranslationKey, string> = {
  // Modes
  "mode.groupLabel": "校验模式",
  "mode.single": "单文件校验",
  "mode.batch": "批量清单核验",

  // Algorithms & formats
  "algo.groupLabel": "校验算法",
  "algo.batchLabel": "批量默认算法",
  "format.groupLabel": "摘要输出格式",
  "format.hexLower": "hex",
  "format.hexUpper": "HEX",
  "format.base64": "Base64",
  "format.sri": "SRI",

  // Actions
  "action.compute": "开始计算",
  "action.cancel": "取消计算",
  "action.clear": "清空",
  "action.copy": "复制",
  "action.copied": "已复制",
  "action.copyAll": "复制全部摘要",
  "action.copySummary": "复制汇总",
  "action.exportChecksum": "导出校验文件",
  "action.exportGnu": "导出 CHECKSUMS",
  "action.exportJson": "JSON",
  "action.exportCsv": "CSV",
  "action.changeFile": "更换文件",
  "action.addFiles": "添加文件",
  "action.importManifest": "导入清单",
  "action.remove": "移除",
  "action.computeMissingAlgo": "一键补算 {{algo}}",
  "action.compareSecondToggle": "双文件对比",

  // Single file pane
  "single.filePanelTitle": "本地文件",
  "single.dropTitle": "拖拽本地文件至此，或点击选择",
  "single.dropHint":
    "文件仅在浏览器本地内存分片流式计算（恒定 2 MiB 内存），绝不上传、不记录日志。",
  "single.zeroByteBadge": "0 B（合法空文件）",
  "single.lastModified": "修改时间",
  "single.mimeUnknown": "application/octet-stream",

  "single.expectedTitle": "期望校验和比对（可选）",
  "single.expectedPlaceholder":
    "粘贴 Hex、0x...、sha256:...、Base64、SRI（sha256-...）或单行 GNU / BSD 校验文本…",
  "single.inferredAlgo": "自动识别为 {{algo}}",
  "single.extractedFile": "提取文件名：{{name}}",

  "single.secondFileTitle": "双文件一致性比对（可选）",
  "single.secondDropTitle": "拖入第二个本地文件以比对逐字节一致性",
  "single.secondIdentical": "双文件完全一致（{{algos}}）",
  "single.secondDifferent": "双文件内容不一致（{{algos}}）",

  "single.resultsTitle": "多算法摘要与比对结果",
  "single.resultsEmpty":
    "选择本地文件并点击「开始计算」（或按 Ctrl/Cmd + Enter）即可在本地计算文件摘要。",

  // Security tiers
  "tier.recommended": "密码学推荐",
  "tier.legacy": "弱安全 / 仅限兼容",
  "tier.checksum": "非密码学校验和",
  "tier.weakWarning":
    "SHA-1 / MD5 / CRC32 仅限兼容性与常规完整性校验，切勿用于防篡改安全签名。",

  // Verify statuses
  "verify.matched": "校验通过 · 匹配 {{algo}}",
  "verify.mismatched": "校验失败 · 摘要不匹配",
  "verify.algoMissing": "检测到期望算法 {{algo}}，尚未计算该算法",
  "verify.invalidFormat": "无效的期望校验和格式",
  "verify.matchBadge": "匹配",
  "verify.mismatchBadge": "不匹配",

  // Batch pane
  "batch.filesTitle": "批量本地文件队列",
  "batch.filesDropTitle": "拖拽多个本地文件至此，或点击追加",
  "batch.filesDropHint":
    "候选上限 {{maxFiles}} 个文件（总计不超过 {{maxTotal}}），纯本地内存流式逐一计算。",
  "batch.filesCount": "{{count}} 个文件 · {{size}}",

  "batch.manifestTitle": "校验清单（SHA256SUMS / BSD / SFV）",
  "batch.manifestPlaceholder":
    "粘贴 SHA256SUMS、MD5SUMS、BSD（SHA256 (file) = hex）或 SFV 清单，或导入本地校验文件…",
  "batch.manifestStats": "已解析 {{entries}} 条有效记录",
  "batch.manifestErrors": "{{count}} 行格式错误",
  "batch.manifestBom": "已剥离 UTF-8 BOM",
  "batch.manifestDupes": "{{count}} 项重名提醒",
  "batch.manifestLineErr": "第 {{line}} 行：{{reason}}",

  "batch.resultsTitle": "批量核验结果矩阵",
  "batch.resultsEmpty":
    "拖入本地文件（并可选粘贴或导入校验清单），点击「开始计算」查看五态核验结果。",
  "batch.filterAll": "全部",
  "batch.filterPass": "通过",
  "batch.filterFail": "失败",
  "batch.filterMissing": "缺失",
  "batch.filterUnlisted": "清单外",
  "batch.filterError": "异常",

  "batch.colFile": "文件名",
  "batch.colAlgo": "算法",
  "batch.colActual": "实际计算摘要",
  "batch.colExpected": "清单期望摘要",
  "batch.colStatus": "状态",

  "status.PASS": "通过",
  "status.FAIL": "失败",
  "status.MISSING_FILE": "缺失",
  "status.UNLISTED_FILE": "清单外",
  "status.ERROR": "异常",

  // Banners
  "banner.computing": "正在分片计算 {{name}}（{{index}}/{{total}}）…",
  "banner.computedSingle": "已完成 {{count}} 项算法 · {{size}} · {{ms}} ms",
  "banner.fallbackNote": "纯 TS 流式引擎",
  "banner.webCryptoNote": "Web Crypto 原生",
  "banner.aborted": "已取消计算。",
  "banner.dupWarning": "检测到同名文件或重复清单条目，请仔细核对路径。",

  // Toasts
  "toast.copied": "已复制到剪贴板",
  "toast.copyFailed": "剪贴板访问被拒绝，请手动选中复制",
  "toast.exported": "已导出 {{name}}",
  "toast.manifestLoaded": "已将校验清单读取至本地内存",
  "toast.manifestReadFailed": "读取校验清单文件失败",

  // Error codes
  "err.CAPABILITY_UNAVAILABLE":
    "当前浏览器缺少必需的 Uint8Array 计算能力，已停止操作。",
  "err.FILE_API_UNAVAILABLE":
    "当前浏览器不支持本地文件分片读取（Blob.slice / arrayBuffer）。",
  "err.NO_FILE_SELECTED": "请先选择至少一个本地文件。",
  "err.NO_ALGORITHM_SELECTED": "请至少勾选一种校验算法。",
  "err.SINGLE_FILE_TOO_LARGE":
    "文件超过候选单文件上限（{{max}}），请换用更小文件。",
  "err.BATCH_FILE_COUNT_EXCEEDED":
    "已选文件数量（{{actual}}）超过候选批量上限（{{max}}）。",
  "err.BATCH_TOTAL_TOO_LARGE": "批量文件总大小超过候选上限（{{max}}）。",
  "err.MANIFEST_TOO_LARGE": "校验清单超过候选 2 MiB 上限，已停止解析。",
  "err.FILE_READ_FAILED":
    "本地文件读取失败（文件可能被外部移动、修改或无读取权限），已清空旧摘要。",
  "err.ABORTED": "计算已在完成前取消。",
  "err.COMPUTE_FAILED": "校验和计算发生异常，已清空旧结果。",

  // Expected hash invalid reasons
  "expectedErr.INVALID_CHARACTERS":
    "无效的期望校验和格式：包含非法字符（支持 Hex、Base64、SRI 或单行 GNU/BSD 格式）。",
  "expectedErr.UNSUPPORTED_LENGTH":
    "不支持的摘要长度（{{actual}} 位 Hex）。支持：8（CRC32）、32（MD5）、40（SHA-1）、64（SHA-256）、96（SHA-384）、128（SHA-512）。",
  "expectedErr.ALGORITHM_LENGTH_MISMATCH":
    "摘要长度（{{actual}} 位 Hex）与声明算法 {{algo}} 不匹配（应为 {{expected}} 位）。",
  "expectedErr.INVALID_BASE64": "无效的 Base64 / SRI 摘要编码。",

  // Manifest line error codes
  "manifestErr.MALFORMED_LINE": "无法识别的清单行格式",
  "manifestErr.INVALID_HASH_LENGTH": "不支持的哈希长度",
  "manifestErr.ALGORITHM_LENGTH_MISMATCH": "算法声明与哈希长度不匹配",
  "manifestErr.EMPTY_FILENAME": "缺少文件名",
};

export function errorCodeToKey(code: FileChecksumErrorCode): TranslationKey {
  return `err.${code}` as TranslationKey;
}

export function expectedReasonToKey(
  reason: ExpectedHashInvalidReason,
): TranslationKey {
  return `expectedErr.${reason}` as TranslationKey;
}

export function manifestLineErrorToKey(
  code: ManifestLineErrorCode,
): TranslationKey {
  return `manifestErr.${code}` as TranslationKey;
}

export function useFileChecksumTranslation() {
  const { i18n } = useTranslation();
  const isZh = i18n.resolvedLanguage === "zh-CN";
  const dict = isZh ? ZH : EN;

  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>): string => {
      let msg = dict[key] ?? EN[key] ?? key;
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          msg = msg.replaceAll(`{{${k}}}`, String(v));
        }
      }
      return msg;
    },
    [dict],
  );

  return { t, isZh };
}
