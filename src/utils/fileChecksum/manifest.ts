/**
 * @file Pure-function checksum manifest parser (GNU Coreutils, BSD/OpenSSL, SFV),
 * batch reconciliation engine, and GNU/JSON/CSV exporters for T-40 (FEAT-T-40).
 *
 * Security & correctness guarantees:
 * - Handles leading UTF-8 BOM (U+FEFF) and CRLF/LF/CR line endings cleanly.
 * - Diagnostics carry 1-based line numbers and error codes only (zero sensitive text leakage).
 * - Uses constant-time `timingSafeEqual` for all digest comparisons.
 * - Exported GNU checksum files use LF line endings without BOM and round-trip 100%
 *   losslessly through `parseChecksumManifest`.
 */

import { measureUtf8Bytes, timingSafeEqual } from "../hashTool/encoding.ts";
import { normalizeAlgorithmToken } from "./verify.ts";
import {
  MAX_MANIFEST_BYTES,
  getChecksumAlgorithmSpec,
  inferAlgorithmsByHexLength,
  type BatchFileComputedItem,
  type BatchVerifyReport,
  type BatchVerifyRow,
  type ChecksumDigestEntry,
  type ChecksumOutputFormat,
  type HashAlgorithmId,
  type ManifestEntry,
  type ManifestFormatId,
  type ManifestLineDiagnostic,
  type ManifestParseOutcome,
} from "./types.ts";
import { formatChecksumDigest } from "./verify.ts";

/**
 * Normalize a file path from a manifest or local File object for deterministic matching.
 * - Converts Windows backslashes to forward slashes
 * - Strips leading `./` segments
 * - Trims surrounding whitespace
 */
export function normalizeManifestPath(rawPath: string): string {
  let s = rawPath.trim().replace(/\\/g, "/");
  while (s.startsWith("./")) {
    s = s.slice(2);
  }
  return s;
}

export function extractBaseName(normalizedPath: string): string {
  const idx = normalizedPath.lastIndexOf("/");
  return idx >= 0 ? normalizedPath.slice(idx + 1) : normalizedPath;
}

function unescapeGnuFileName(name: string): string {
  return name.replace(/\\(\\|n|r)/g, (_, ch: string) => {
    if (ch === "\\") return "\\";
    if (ch === "n") return "\n";
    if (ch === "r") return "\r";
    return ch;
  });
}

const BSD_LINE_RE =
  /^(SHA-?512|SHA-?384|SHA-?256|SHA-?1|MD5|CRC32)\s*\((.+)\)\s*=\s*([0-9a-fA-F]+)\s*$/i;
const GNU_LINE_RE = /^(\\?)([0-9a-fA-F]+)( {2}| \*|\t)(.+)$/;
const SFV_LINE_RE = /^(.+?)\s+([0-9a-fA-F]{8})\s*$/;

/**
 * Parse a checksum manifest (GNU Coreutils SHA256SUMS/MD5SUMS, BSD/OpenSSL, or SFV).
 */
export function parseChecksumManifest(
  rawText: string,
  maxBytes: number = MAX_MANIFEST_BYTES,
): ManifestParseOutcome {
  const byteLen = measureUtf8Bytes(rawText);
  if (byteLen > maxBytes) {
    return {
      ok: false,
      error: {
        code: "MANIFEST_TOO_LARGE",
        maxBytes,
        actualBytes: byteLen,
      },
    };
  }

  let text = rawText;
  let hadBom = false;
  if (text.startsWith("\uFEFF")) {
    hadBom = true;
    text = text.slice(1);
  }

  const lines = text.split(/\r\n|\n|\r/);
  const entries: ManifestEntry[] = [];
  const diagnostics: ManifestLineDiagnostic[] = [];
  const formatSet = new Set<ManifestFormatId>();
  const seenPaths = new Map<string, number>();
  const duplicateSet = new Set<string>();
  let skippedLines = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const lineNum = i + 1;
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith(";")) {
      skippedLines += 1;
      continue;
    }

    // 1. BSD / OpenSSL tag format: SHA256 (filename) = <hex>
    const bsdMatch = BSD_LINE_RE.exec(trimmed);
    if (bsdMatch) {
      const algo = normalizeAlgorithmToken(bsdMatch[1]);
      const rawFileName = bsdMatch[2].trim();
      const hex = bsdMatch[3].toLowerCase();

      if (!rawFileName) {
        diagnostics.push({ line: lineNum, code: "EMPTY_FILENAME" });
        continue;
      }
      if (!algo) {
        diagnostics.push({ line: lineNum, code: "MALFORMED_LINE" });
        continue;
      }
      const spec = getChecksumAlgorithmSpec(algo);
      if (hex.length !== spec.hexLength) {
        diagnostics.push({ line: lineNum, code: "ALGORITHM_LENGTH_MISMATCH" });
        continue;
      }

      const normalizedPath = normalizeManifestPath(rawFileName);
      const baseName = extractBaseName(normalizedPath);
      const count = (seenPaths.get(normalizedPath) ?? 0) + 1;
      seenPaths.set(normalizedPath, count);
      if (count > 1) duplicateSet.add(normalizedPath);

      formatSet.add("bsd");
      entries.push({
        line: lineNum,
        format: "bsd",
        algorithm: algo,
        expectedHexLower: hex,
        rawFileName,
        normalizedPath,
        baseName,
        isBinaryMode: false,
      });
      continue;
    }

    // 2. GNU Coreutils format: [\]<hex>(  | *|\t)<filename>
    const gnuMatch = GNU_LINE_RE.exec(rawLine.trimEnd());
    if (gnuMatch) {
      const isEscaped = gnuMatch[1] === "\\";
      const hex = gnuMatch[2].toLowerCase();
      const sep = gnuMatch[3];
      const rawNamePart = gnuMatch[4];
      const decodedName = isEscaped
        ? unescapeGnuFileName(rawNamePart)
        : rawNamePart;
      const cleanName = decodedName.trim();

      if (!cleanName) {
        diagnostics.push({ line: lineNum, code: "EMPTY_FILENAME" });
        continue;
      }

      const inferred = inferAlgorithmsByHexLength(hex.length);
      if (inferred.length === 0) {
        diagnostics.push({ line: lineNum, code: "INVALID_HASH_LENGTH" });
        continue;
      }

      const normalizedPath = normalizeManifestPath(cleanName);
      const baseName = extractBaseName(normalizedPath);
      const count = (seenPaths.get(normalizedPath) ?? 0) + 1;
      seenPaths.set(normalizedPath, count);
      if (count > 1) duplicateSet.add(normalizedPath);

      formatSet.add("gnu");
      entries.push({
        line: lineNum,
        format: "gnu",
        algorithm: inferred[0],
        expectedHexLower: hex,
        rawFileName: cleanName,
        normalizedPath,
        baseName,
        isBinaryMode: sep === " *",
      });
      continue;
    }

    // 3. SFV (CRC32) format: <filename> <8-hex>
    const sfvMatch = SFV_LINE_RE.exec(trimmed);
    if (sfvMatch) {
      const rawFileName = sfvMatch[1].trim();
      const hex = sfvMatch[2].toLowerCase();
      if (!rawFileName) {
        diagnostics.push({ line: lineNum, code: "EMPTY_FILENAME" });
        continue;
      }
      const normalizedPath = normalizeManifestPath(rawFileName);
      const baseName = extractBaseName(normalizedPath);
      const count = (seenPaths.get(normalizedPath) ?? 0) + 1;
      seenPaths.set(normalizedPath, count);
      if (count > 1) duplicateSet.add(normalizedPath);

      formatSet.add("sfv");
      entries.push({
        line: lineNum,
        format: "sfv",
        algorithm: "CRC32",
        expectedHexLower: hex,
        rawFileName,
        normalizedPath,
        baseName,
        isBinaryMode: false,
      });
      continue;
    }

    diagnostics.push({ line: lineNum, code: "MALFORMED_LINE" });
  }

  return {
    ok: true,
    entries,
    diagnostics,
    hadBom,
    totalLines: lines.length,
    skippedLines,
    duplicateNames: Array.from(duplicateSet),
    detectedFormats: Array.from(formatSet),
  };
}

/**
 * Reconcile locally computed batch file checksums against parsed manifest entries.
 * Produces 5-state rows: PASS, FAIL, MISSING_FILE, UNLISTED_FILE, ERROR.
 */
export function reconcileBatchManifest(
  computedItems: readonly BatchFileComputedItem[],
  manifestEntries: readonly ManifestEntry[],
  fallbackAlgorithm: HashAlgorithmId,
): BatchVerifyReport {
  const rows: BatchVerifyRow[] = [];
  const duplicateWarnings: string[] = [];

  // Index uploaded files by normalizedPath and by baseName
  const filesByPath = new Map<string, BatchFileComputedItem[]>();
  const filesByBase = new Map<string, BatchFileComputedItem[]>();
  for (const item of computedItems) {
    const byP = filesByPath.get(item.normalizedPath) ?? [];
    byP.push(item);
    filesByPath.set(item.normalizedPath, byP);

    const byB = filesByBase.get(item.baseName) ?? [];
    byB.push(item);
    filesByBase.set(item.baseName, byB);
  }

  const manifestCountByPath = new Map<string, number>();
  for (const entry of manifestEntries) {
    manifestCountByPath.set(
      entry.normalizedPath,
      (manifestCountByPath.get(entry.normalizedPath) ?? 0) + 1,
    );
  }

  for (const [name, list] of filesByBase.entries()) {
    if (list.length > 1) {
      duplicateWarnings.push(name);
    }
  }
  for (const [path, count] of manifestCountByPath.entries()) {
    if (count > 1 && !duplicateWarnings.includes(path)) {
      duplicateWarnings.push(path);
    }
  }

  const matchedFileIds = new Set<string>();

  // 1. Evaluate every manifest entry
  for (let idx = 0; idx < manifestEntries.length; idx += 1) {
    const entry = manifestEntries[idx];
    const rowWarnings: (
      | "DUPLICATE_MANIFEST_ENTRY"
      | "DUPLICATE_UPLOADED_FILE"
    )[] = [];

    if ((manifestCountByPath.get(entry.normalizedPath) ?? 0) > 1) {
      rowWarnings.push("DUPLICATE_MANIFEST_ENTRY");
    }

    // Exact normalized path match first, then basename match
    const exactCandidates = filesByPath.get(entry.normalizedPath);
    const baseCandidates = filesByBase.get(entry.baseName);
    const candidates =
      exactCandidates && exactCandidates.length > 0
        ? exactCandidates
        : baseCandidates;

    if (!candidates || candidates.length === 0) {
      rows.push({
        rowId: `manifest-${entry.line}-${idx}`,
        fileName: entry.rawFileName,
        fileSize: null,
        algorithm: entry.algorithm,
        actualHexLower: null,
        expectedHexLower: entry.expectedHexLower,
        status: "MISSING_FILE",
        manifestLine: entry.line,
        warnings: rowWarnings,
      });
      continue;
    }

    if (candidates.length > 1) {
      rowWarnings.push("DUPLICATE_UPLOADED_FILE");
    }

    const matchedFile = candidates[0];
    matchedFileIds.add(matchedFile.fileId);

    if (!matchedFile.ok) {
      rows.push({
        rowId: `manifest-${entry.line}-${idx}`,
        fileName: entry.rawFileName,
        fileSize: matchedFile.fileSize,
        algorithm: entry.algorithm,
        actualHexLower: null,
        expectedHexLower: entry.expectedHexLower,
        status: "ERROR",
        manifestLine: entry.line,
        errorCode: matchedFile.errorCode ?? "FILE_READ_FAILED",
        warnings: rowWarnings,
      });
      continue;
    }

    const digest = matchedFile.digests.find((d) => d.id === entry.algorithm);
    if (!digest) {
      rows.push({
        rowId: `manifest-${entry.line}-${idx}`,
        fileName: entry.rawFileName,
        fileSize: matchedFile.fileSize,
        algorithm: entry.algorithm,
        actualHexLower: null,
        expectedHexLower: entry.expectedHexLower,
        status: "ERROR",
        manifestLine: entry.line,
        errorCode: "ALGORITHM_NOT_COMPUTED",
        warnings: rowWarnings,
      });
      continue;
    }

    const isMatch = timingSafeEqual(
      digest.hexLower,
      entry.expectedHexLower,
      false,
    );
    rows.push({
      rowId: `manifest-${entry.line}-${idx}`,
      fileName: entry.rawFileName,
      fileSize: matchedFile.fileSize,
      algorithm: entry.algorithm,
      actualHexLower: digest.hexLower,
      expectedHexLower: entry.expectedHexLower,
      status: isMatch ? "PASS" : "FAIL",
      manifestLine: entry.line,
      warnings: rowWarnings,
    });
  }

  // 2. Append any uploaded local files that were not listed in the manifest
  for (const item of computedItems) {
    if (matchedFileIds.has(item.fileId)) continue;

    const rowWarnings: (
      | "DUPLICATE_MANIFEST_ENTRY"
      | "DUPLICATE_UPLOADED_FILE"
    )[] = [];
    if ((filesByBase.get(item.baseName)?.length ?? 0) > 1) {
      rowWarnings.push("DUPLICATE_UPLOADED_FILE");
    }

    if (!item.ok) {
      rows.push({
        rowId: `unlisted-${item.fileId}`,
        fileName: item.fileName,
        fileSize: item.fileSize,
        algorithm: fallbackAlgorithm,
        actualHexLower: null,
        expectedHexLower: null,
        status: "ERROR",
        manifestLine: null,
        errorCode: item.errorCode ?? "FILE_READ_FAILED",
        warnings: rowWarnings,
      });
      continue;
    }

    const primaryDigest =
      item.digests.find((d) => d.id === fallbackAlgorithm) ?? item.digests[0];

    rows.push({
      rowId: `unlisted-${item.fileId}`,
      fileName: item.fileName,
      fileSize: item.fileSize,
      algorithm: primaryDigest?.id ?? fallbackAlgorithm,
      actualHexLower: primaryDigest?.hexLower ?? null,
      expectedHexLower: null,
      status: "UNLISTED_FILE",
      manifestLine: null,
      warnings: rowWarnings,
    });
  }

  const summary = {
    total: rows.length,
    pass: 0,
    fail: 0,
    missing: 0,
    unlisted: 0,
    error: 0,
  };

  for (const r of rows) {
    if (r.status === "PASS") summary.pass += 1;
    else if (r.status === "FAIL") summary.fail += 1;
    else if (r.status === "MISSING_FILE") summary.missing += 1;
    else if (r.status === "UNLISTED_FILE") summary.unlisted += 1;
    else summary.error += 1;
  }

  return { rows, summary, duplicateWarnings };
}

// ============================================================================
// Exporters (Pure Memory, LF Line Endings, Zero BOM)
// ============================================================================

/**
 * Format computed local files as a standard GNU Coreutils checksum file
 * (`<lowercase-hex>  <filename>\n`, LF, no BOM).
 * 100% round-trip parseable by `parseChecksumManifest`.
 */
export function formatGnuChecksums(
  items: readonly BatchFileComputedItem[],
  algorithm: HashAlgorithmId,
): string {
  const lines: string[] = [];
  for (const item of items) {
    if (!item.ok) continue;
    const digest = item.digests.find((d) => d.id === algorithm);
    if (!digest) continue;
    const needsEscape =
      item.fileName.includes("\\") ||
      item.fileName.includes("\n") ||
      item.fileName.includes("\r");
    if (needsEscape) {
      const escaped = item.fileName
        .replace(/\\/g, "\\\\")
        .replace(/\n/g, "\\n")
        .replace(/\r/g, "\\r");
      lines.push(`\\${digest.hexLower}  ${escaped}`);
    } else {
      lines.push(`${digest.hexLower}  ${item.fileName}`);
    }
  }
  return lines.length > 0 ? `${lines.join("\n")}\n` : "";
}

/**
 * Format a single file's computed digests for "Copy All".
 */
export function formatSingleFileAllDigests(
  digests: readonly ChecksumDigestEntry[],
  format: ChecksumOutputFormat,
  fileName: string,
): string {
  const lines = [`# File: ${fileName}`];
  for (const d of digests) {
    lines.push(`${d.label}: ${formatChecksumDigest(d, format)}`);
  }
  return lines.join("\n");
}

/**
 * Format a single file's primary GNU checksum file (e.g. `<filename>.sha256`).
 */
export function formatSingleFileGnuChecksum(
  digests: readonly ChecksumDigestEntry[],
  fileName: string,
  preferredAlgorithm: HashAlgorithmId = "SHA-256",
): {
  content: string;
  downloadName: string;
  algorithm: HashAlgorithmId;
} | null {
  if (digests.length === 0) return null;
  const target = digests.find((d) => d.id === preferredAlgorithm) ?? digests[0];
  const spec = getChecksumAlgorithmSpec(target.id);
  const content = `${target.hexLower}  ${fileName}\n`;
  return {
    content,
    downloadName: `${fileName}${spec.extension}`,
    algorithm: target.id,
  };
}

/**
 * Export batch verification report as formatted JSON (LF, no BOM).
 */
export function formatBatchReportJson(report: BatchVerifyReport): string {
  return (
    JSON.stringify(
      {
        summary: report.summary,
        duplicateWarnings: report.duplicateWarnings,
        items: report.rows.map((r) => ({
          fileName: r.fileName,
          fileSize: r.fileSize,
          algorithm: r.algorithm,
          status: r.status,
          actualDigest: r.actualHexLower,
          expectedDigest: r.expectedHexLower,
          manifestLine: r.manifestLine,
          errorCode: r.errorCode ?? null,
          warnings: r.warnings,
        })),
      },
      null,
      2,
    ) + "\n"
  );
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Export batch verification report as RFC 4180 CSV (LF, no BOM).
 */
export function formatBatchReportCsv(report: BatchVerifyReport): string {
  const header = [
    "fileName",
    "fileSize",
    "algorithm",
    "status",
    "actualDigest",
    "expectedDigest",
    "manifestLine",
    "errorCode",
  ].join(",");

  const lines = [header];
  for (const r of report.rows) {
    lines.push(
      [
        escapeCsvCell(r.fileName),
        r.fileSize !== null ? String(r.fileSize) : "",
        r.algorithm ?? "",
        r.status,
        r.actualHexLower ?? "",
        r.expectedHexLower ?? "",
        r.manifestLine !== null ? String(r.manifestLine) : "",
        r.errorCode ?? "",
      ].join(","),
    );
  }
  return `${lines.join("\n")}\n`;
}
