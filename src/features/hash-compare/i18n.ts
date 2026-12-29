/**
 * @file Bilingual UI copy, error formatters, and user-triggered examples
 * for T-43 Hash Result Comparison (`FEAT-T-43`).
 *
 * Security: Never interpolates raw user digest strings into error messages.
 */

import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import type {
  HammingInterpretation,
  HashCompareError,
  HashCompareErrorCode,
} from "../../utils/hashCompare/index.ts";

export interface HashCompareExample {
  id: string;
  mode: "pair" | "batch";
  batchAlignMode?: "manifest" | "line-by-line";
  titleKey: string;
  descKey: string;
  left: string;
  right: string;
}

const EMPTY_SHA256_HEX =
  "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
const EMPTY_SHA256_BASE64 = "47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=";
const ABC_SHA256_HEX =
  "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

export const HASH_COMPARE_EXAMPLES: readonly HashCompareExample[] = [
  {
    id: "cross-encoding-match",
    mode: "pair",
    titleKey: "example.crossEncoding.title",
    descKey: "example.crossEncoding.desc",
    left: EMPTY_SHA256_HEX,
    right: EMPTY_SHA256_BASE64,
  },
  {
    id: "single-char-typo",
    mode: "pair",
    titleKey: "example.singleTypo.title",
    descKey: "example.singleTypo.desc",
    left: EMPTY_SHA256_HEX,
    right:
      EMPTY_SHA256_HEX.slice(0, 13) + "d" + EMPTY_SHA256_HEX.slice(14),
  },
  {
    id: "avalanche-mismatch",
    mode: "pair",
    titleKey: "example.avalanche.title",
    descKey: "example.avalanche.desc",
    left: EMPTY_SHA256_HEX,
    right: ABC_SHA256_HEX,
  },
  {
    id: "manifest-diff",
    mode: "batch",
    batchAlignMode: "manifest",
    titleKey: "example.manifestDiff.title",
    descKey: "example.manifestDiff.desc",
    left: [
      "# Release v1.0.0 SHA256SUMS",
      `${EMPTY_SHA256_HEX}  ./release-notes.txt`,
      `${ABC_SHA256_HEX}  app-linux-x64.tar.gz`,
      "d41d8cd98f00b204e9800998ecf8427e  legacy-plugin.bin",
    ].join("\n"),
    right: [
      "# Release v1.0.1 SHA256SUMS",
      `SHA256 (release-notes.txt) = ${EMPTY_SHA256_HEX.toUpperCase()}`,
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ae  app-linux-x64.tar.gz",
      `${EMPTY_SHA256_HEX}  app-macos-arm64.tar.gz`,
    ].join("\n"),
  },
];

const MESSAGES: Record<"zh-CN" | "en", Record<string, string>> = {
  "zh-CN": {
    "mode.groupLabel": "工作模式",
    "mode.pair": "双哈希比对",
    "mode.batch": "批量比对",
    "strategy.groupLabel": "比对口径",
    "strategy.canonical": "智能字节等价",
    "strategy.strictText": "严格原文",
    "align.groupLabel": "批量对齐方式",
    "align.manifest": "清单按文件名",
    "align.lineByLine": "逐行对齐",
    "action.compare": "开始比对",
    "action.swap": "交换 A/B",
    "action.examples": "加载示例",
    "action.clear": "清空",
    "action.import": "导入",
    "action.copy": "复制",
    "action.copied": "已复制",
    "action.copySummary": "复制汇总",
    "action.exportJson": "导出 JSON",
    "action.exportCsv": "导出 CSV",
    "action.jumpToError": "跳转定位",
    "action.softWrap": "自动换行",
    "action.ignoreEmptyLines": "忽略空行",
    "action.expandDiff": "查看差异",
    "action.collapseDiff": "收起差异",

    "panel.leftPair": "哈希 A（基准值）",
    "panel.rightPair": "哈希 B（待比对值）",
    "panel.leftBatch": "清单 / 列表 A（基准）",
    "panel.rightBatch": "清单 / 列表 B（待比对）",
    "panel.placeholderPair":
      "粘贴 Hex、OpenSSL 冒号指纹、0x/sha256: 前缀、Base64、Base64URL、SRI 或单行 SHA256SUMS…",
    "panel.placeholderBatchManifest":
      "粘贴或拖入 GNU SHA256SUMS / BSD OpenSSL 校验清单…",
    "panel.placeholderBatchLine":
      "每行粘贴一条哈希值（支持跨 Hex / Base64 等价比对）…",

    "encoding.label": "编码",
    "encoding.auto": "自动检测",
    "encoding.hex": "Hex",
    "encoding.base64": "Base64",
    "encoding.base64url": "Base64URL",

    "status.matchExact": "哈希一致 · 已通过恒定时间比对",
    "status.matchEquivalent": "哈希等价一致（跨编码/格式已归一化）",
    "status.mismatch": "哈希不匹配",
    "status.weakAlgo": "弱安全算法（仅兼容）",
    "status.nonCrypto": "非密码学校验和",
    "status.ambiguous64": "64 位纯 Hex 优先按 SHA-256 解析，如需 SHA-384 Base64 请切换编码",
    "status.prefixTruncation":
      "检测到前缀截断关系：短摘要与长摘要前 {{len}} 位一致，但并非完整匹配",
    "status.algoConflict":
      "算法前缀冲突：左侧声明 {{left}}，右侧声明 {{right}}",

    "diag.title": "字节 / 字符级差异诊断",
    "diag.firstDiffPos": "首个差异位置",
    "diag.diffChars": "差异字符数",
    "diag.diffBytes": "差异字节数",
    "diag.hamming": "汉明距离",
    "diag.lengthDiff": "长度差",
    "diag.leftRow": "基准 A",
    "diag.rightRow": "待比对 B",
    "diag.hamming.minor-typo":
      "仅局部极少数位不同，疑似复制粘贴误改或人工录入错误",
    "diag.hamming.avalanche":
      "符合密码学雪崩效应（约 50% 比特翻转），两侧几乎确定对应不同原始数据或不同算法",
    "diag.hamming.moderate":
      "存在中等比例比特差异，两侧摘要对应不同内容",
    "diag.hamming.all-inverted":
      "全部比特均相反（100% 翻转）",

    "norm.title": "规范化多编码等值转换（基准 A）",
    "norm.hexLower": "Hex（小写）",
    "norm.hexUpper": "HEX（大写）",
    "norm.colon": "OpenSSL 冒号指纹",
    "norm.base64": "Base64",
    "norm.base64url": "Base64URL",
    "norm.sri": "W3C SRI",

    "batch.filter.ALL": "全部",
    "batch.filter.MATCH": "一致",
    "batch.filter.CHANGED": "变更/不匹配",
    "batch.filter.ONLY_LEFT": "仅左侧",
    "batch.filter.ONLY_RIGHT": "仅右侧",
    "batch.filter.INVALID": "异常",
    "batch.col.key": "文件名 / 行号",
    "batch.col.status": "状态",
    "batch.col.algo": "推断算法",
    "batch.col.left": "基准 A 摘要",
    "batch.col.right": "待比对 B 摘要",
    "batch.col.action": "诊断",
    "batch.emptyRows": "当前筛选条件下无匹配条目",
    "batch.dupKeysWarning": "检测到重复文件名：{{names}}",
    "batch.dupHashWarning": "检测到列表内存在重复摘要（A: {{left}}，B: {{right}}）",
    "batch.stats": "{{lines}} 行 · {{bytes}} B",

    "example.crossEncoding.title": "SHA-256 Hex vs Base64 跨编码一致",
    "example.crossEncoding.desc": "验证同一空输入 SHA-256 摘要在 Hex 与 Base64 下的恒定时间等价匹配",
    "example.singleTypo.title": "单字符误录不匹配（低汉明距离）",
    "example.singleTypo.desc": "第 14 位单字符改动，精准定位差异字节并提示疑似录入误差",
    "example.avalanche.title": "雪崩效应不匹配",
    "example.avalanche.desc": "对比 SHA-256(\"\") 与 SHA-256(\"abc\")，呈现约 50% 比特翻转",
    "example.manifestDiff.title": "两份 SHA256SUMS 批量清单对比",
    "example.manifestDiff.desc": "演示 GNU + BSD 混合清单的一一致/变更/仅左侧/仅右侧四态比对",

    "toast.copied": "已复制到剪贴板",
    "toast.copyFailed": "复制失败，请手动选择复制",
    "toast.exported": "报告已在本地内存生成并开始下载",
    "toast.imported": "已载入本地文件内容（纯内存）",
    "toast.importTooLarge": "文件超过安全上限，已中止载入",
    "toast.importFailed": "读取本地文件失败",
    "toast.exampleLoaded": "已加载示例数据",
    "toast.cleared": "已清空全部输入与结果",

    "err.side.left": "左侧（哈希 A）",
    "err.side.right": "右侧（哈希 B）",
    "err.EMPTY_BOTH": "请先在左侧和右侧分别输入待比较的哈希值或清单。",
    "err.EMPTY_LEFT": "缺少左侧（哈希 A）输入，无法执行比对。",
    "err.EMPTY_RIGHT": "缺少右侧（哈希 B）输入，无法执行比对。",
    "err.SINGLE_INPUT_TOO_LONG":
      "{{side}}输入长度超出单条上限（{{actual}} > {{max}} 字符），已中止解析。",
    "err.BATCH_INPUT_TOO_LARGE":
      "批量输入总大小超出上限（{{actual}} > {{max}} 字节），请缩减后重试。",
    "err.BATCH_TOO_MANY_LINES":
      "{{side}}行数超出批量上限（{{actual}} > {{max}} 行），请分批比对。",
    "err.INVALID_RAW_SURROGATE":
      "{{side}}包含未配对的 UTF-16 代理项，已拒绝解析。",
    "err.INVALID_HEX_CHARACTER":
      "{{side}}包含非法十六进制字符，请检查输入格式或切换编码。",
    "err.ODD_HEX_LENGTH":
      "{{side}}十六进制字符数为奇数，疑似漏复制 1 个字符。",
    "err.INVALID_BASE64_CHARACTER":
      "{{side}}包含非法 Base64 / Base64URL 字符。",
    "err.INVALID_BASE64_LENGTH":
      "{{side}}Base64 长度非法（len % 4 === 1）。",
    "err.INVALID_BASE64_PADDING":
      "{{side}}Base64 填充符 '=' 位置或数量非法。",
    "err.INVALID_BASE64_TRAILING_BITS":
      "{{side}}Base64 末尾存在非零冗余位（RFC 4648 §3.5 校验失败）。",
    "err.PREFIX_LENGTH_MISMATCH":
      "{{side}}声明了算法前缀 {{algo}}（应为 {{expected}} 字节），但实际解码为 {{actual}} 字节。",
    "err.EMPTY_DIGEST_AFTER_PREFIX":
      "{{side}}剥离前缀后摘要内容为空。",
    "err.INVALID_FORMAT":
      "{{side}}摘要格式无法识别，请检查输入或手动指定编码。",
    "err.MANIFEST_MALFORMED_LINE": "清单行格式非法",
  },
  en: {
    "mode.groupLabel": "Workbench Mode",
    "mode.pair": "Pair Compare",
    "mode.batch": "Batch Compare",
    "strategy.groupLabel": "Comparison Mode",
    "strategy.canonical": "Smart Byte-Equal",
    "strategy.strictText": "Strict Text",
    "align.groupLabel": "Batch Alignment",
    "align.manifest": "Manifest by Filename",
    "align.lineByLine": "Line by Line",
    "action.compare": "Compare",
    "action.swap": "Swap A/B",
    "action.examples": "Examples",
    "action.clear": "Clear",
    "action.import": "Import",
    "action.copy": "Copy",
    "action.copied": "Copied",
    "action.copySummary": "Copy Summary",
    "action.exportJson": "Export JSON",
    "action.exportCsv": "Export CSV",
    "action.jumpToError": "Jump to Position",
    "action.softWrap": "Wrap",
    "action.ignoreEmptyLines": "Ignore empty lines",
    "action.expandDiff": "Inspect Diff",
    "action.collapseDiff": "Hide Diff",

    "panel.leftPair": "Hash A (Baseline)",
    "panel.rightPair": "Hash B (Candidate)",
    "panel.leftBatch": "Manifest / List A (Baseline)",
    "panel.rightBatch": "Manifest / List B (Candidate)",
    "panel.placeholderPair":
      "Paste Hex, OpenSSL colon fingerprint, 0x/sha256: prefix, Base64, Base64URL, SRI, or a single SHA256SUMS line…",
    "panel.placeholderBatchManifest":
      "Paste or drop GNU SHA256SUMS / BSD OpenSSL checksum manifest…",
    "panel.placeholderBatchLine":
      "Paste one hash digest per line (supports cross-encoding Hex/Base64 matching)…",

    "encoding.label": "Encoding",
    "encoding.auto": "Auto",
    "encoding.hex": "Hex",
    "encoding.base64": "Base64",
    "encoding.base64url": "Base64URL",

    "status.matchExact": "Hashes Match · Verified in Constant Time",
    "status.matchEquivalent": "Equivalent Match (Cross-Encoding / Format Normalized)",
    "status.mismatch": "Hashes Do Not Match",
    "status.weakAlgo": "Weak Algorithm (Legacy Only)",
    "status.nonCrypto": "Non-Cryptographic Checksum",
    "status.ambiguous64":
      "64-char pure Hex parsed as SHA-256; switch encoding to Base64 if this is SHA-384",
    "status.prefixTruncation":
      "Prefix truncation detected: shorter digest matches the first {{len}} chars, but is NOT a full match",
    "status.algoConflict":
      "Algorithm prefix conflict: left declared {{left}}, right declared {{right}}",

    "diag.title": "Byte / Character Mismatch Diagnostics",
    "diag.firstDiffPos": "First Difference",
    "diag.diffChars": "Diff Chars",
    "diag.diffBytes": "Diff Bytes",
    "diag.hamming": "Hamming Distance",
    "diag.lengthDiff": "Length Diff",
    "diag.leftRow": "Hash A",
    "diag.rightRow": "Hash B",
    "diag.hamming.minor-typo":
      "Only a tiny number of bits differ — likely a copy/paste glitch or manual typo",
    "diag.hamming.avalanche":
      "Matches cryptographic avalanche (~50% bit flip) — almost certainly different source data or algorithms",
    "diag.hamming.moderate":
      "Moderate bit divergence — digests correspond to different inputs",
    "diag.hamming.all-inverted": "All bits inverted (100% flipped)",

    "norm.title": "Normalized Multi-Encoding Views (Hash A)",
    "norm.hexLower": "Hex (lowercase)",
    "norm.hexUpper": "HEX (UPPERCASE)",
    "norm.colon": "OpenSSL Colon Fingerprint",
    "norm.base64": "Base64",
    "norm.base64url": "Base64URL",
    "norm.sri": "W3C SRI",

    "batch.filter.ALL": "All",
    "batch.filter.MATCH": "Match",
    "batch.filter.CHANGED": "Changed",
    "batch.filter.ONLY_LEFT": "Only A",
    "batch.filter.ONLY_RIGHT": "Only B",
    "batch.filter.INVALID": "Invalid",
    "batch.col.key": "Filename / Line",
    "batch.col.status": "Status",
    "batch.col.algo": "Algorithm",
    "batch.col.left": "Hash A",
    "batch.col.right": "Hash B",
    "batch.col.action": "Diff",
    "batch.emptyRows": "No rows match the selected filter",
    "batch.dupKeysWarning": "Duplicate filenames detected: {{names}}",
    "batch.dupHashWarning": "Duplicate digests detected inside list (A: {{left}}, B: {{right}})",
    "batch.stats": "{{lines}} lines · {{bytes}} B",

    "example.crossEncoding.title": "SHA-256 Hex vs Base64 Match",
    "example.crossEncoding.desc": "Verify cross-encoding constant-time equivalence for empty SHA-256",
    "example.singleTypo.title": "Single-Char Typo (Low Hamming)",
    "example.singleTypo.desc": "Single character altered at position 14 with exact byte & bit diagnostics",
    "example.avalanche.title": "Avalanche Effect Mismatch",
    "example.avalanche.desc": "Compare SHA-256(\"\") vs SHA-256(\"abc\") showing ~50% bit flip",
    "example.manifestDiff.title": "Two SHA256SUMS Manifest Diff",
    "example.manifestDiff.desc": "Compare mixed GNU + BSD manifests across Match / Changed / Only A / Only B",

    "toast.copied": "Copied to clipboard",
    "toast.copyFailed": "Copy failed — please select and copy manually",
    "toast.exported": "Report generated locally and download started",
    "toast.imported": "Local file loaded into memory",
    "toast.importTooLarge": "File exceeds safety limit; import aborted",
    "toast.importFailed": "Failed to read local file",
    "toast.exampleLoaded": "Example loaded",
    "toast.cleared": "All inputs and results cleared",

    "err.side.left": "Left (Hash A) ",
    "err.side.right": "Right (Hash B) ",
    "err.EMPTY_BOTH": "Enter hash digests or manifests on both sides before comparing.",
    "err.EMPTY_LEFT": "Left (Hash A) input is empty.",
    "err.EMPTY_RIGHT": "Right (Hash B) input is empty.",
    "err.SINGLE_INPUT_TOO_LONG":
      "{{side}}exceeds single-digest cap ({{actual}} > {{max}} chars).",
    "err.BATCH_INPUT_TOO_LARGE":
      "Combined batch input exceeds size cap ({{actual}} > {{max}} bytes).",
    "err.BATCH_TOO_MANY_LINES":
      "{{side}}exceeds batch line limit ({{actual}} > {{max}} lines).",
    "err.INVALID_RAW_SURROGATE":
      "{{side}}contains an unpaired UTF-16 surrogate.",
    "err.INVALID_HEX_CHARACTER":
      "{{side}}contains an invalid hexadecimal character.",
    "err.ODD_HEX_LENGTH":
      "{{side}}has an odd number of hex characters (possibly missing 1 char).",
    "err.INVALID_BASE64_CHARACTER":
      "{{side}}contains an invalid Base64 / Base64URL character.",
    "err.INVALID_BASE64_LENGTH":
      "{{side}}has an invalid Base64 length (len % 4 === 1).",
    "err.INVALID_BASE64_PADDING":
      "{{side}}has invalid Base64 '=' padding position or count.",
    "err.INVALID_BASE64_TRAILING_BITS":
      "{{side}}has non-zero Base64 trailing bits (RFC 4648 §3.5).",
    "err.PREFIX_LENGTH_MISMATCH":
      "{{side}}declares {{algo}} ({{expected}} B expected), but decoded to {{actual}} B.",
    "err.EMPTY_DIGEST_AFTER_PREFIX":
      "{{side}}digest body is empty after stripping prefix.",
    "err.INVALID_FORMAT":
      "{{side}}format could not be recognized; check input or override encoding.",
    "err.MANIFEST_MALFORMED_LINE": "Malformed manifest line",
  },
};

export function useHashCompareTranslation() {
  const { i18n } = useTranslation();
  const locale: "zh-CN" | "en" =
    i18n.resolvedLanguage === "zh-CN" ? "zh-CN" : "en";

  const t = useCallback(
    (key: string, params?: Record<string, string | number>): string => {
      let text = MESSAGES[locale][key] ?? MESSAGES.en[key] ?? key;
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          text = text.replace(new RegExp(`\\{\\{${k}\\}\\}`, "g"), String(v));
        }
      }
      return text;
    },
    [locale],
  );

  const formatError = useCallback(
    (err: HashCompareError): string => {
      const sideText =
        err.side === "left"
          ? t("err.side.left")
          : err.side === "right"
            ? t("err.side.right")
            : "";
      return t(`err.${err.code}`, {
        side: sideText,
        actual:
          err.actualChars ?? err.actualBytes ?? err.actualLines ?? "",
        max: err.maxChars ?? err.maxBytes ?? err.maxLines ?? "",
        algo: err.explicitAlgorithm ?? "",
        expected: err.expectedBytes ?? "",
      });
    },
    [t],
  );

  const formatHammingInterpretation = useCallback(
    (interp: HammingInterpretation): string => t(`diag.hamming.${interp}`),
    [t],
  );

  const formatRowErrorCode = useCallback(
    (code: HashCompareErrorCode | "MANIFEST_MALFORMED_LINE"): string =>
      t(`err.${code}`, {
        side: "",
        actual: "",
        max: "",
        algo: "",
        expected: "",
      }),
    [t],
  );

  return {
    locale,
    t,
    formatError,
    formatHammingInterpretation,
    formatRowErrorCode,
  };
}
