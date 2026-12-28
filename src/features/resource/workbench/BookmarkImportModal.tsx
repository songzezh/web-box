/**
 * @file Fixed-dimension, Zero Layout Shift modal for parsing Chrome Bookmarks HTML files,
 * merging with existing system Usage Scopes (or generating a standalone scope), and
 * outputting standard system JSON / TypeScript files for manual repository integration.
 *
 * Chrome 书签 HTML 导入解析与合并模态框（固定外框尺寸 + Flex 内部滚动 + scrollbar-gutter: stable）：
 * 1. 上传/拖拽一个或多个 Chrome 书签 .html 并实时展示解析摘要；
 * 2. 选择「合并到现有使用范围」或「生成独立新使用范围」并展示合并去重差异统计；
 * 3. 预览、一键复制或下载可直接放入 src/data/resources/ 的系统标准 JSON / TS 文件。
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Copy, Download, FileUp, Upload, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ResourceScope } from "../../../types/resource.ts";
import {
  mergeResourceScopes,
  parseChromeBookmarksHtmlDetailed,
  serializeScopeToSystemJson,
  serializeScopeToSystemTs,
  toKebabId,
  type ParseBookmarksStats,
} from "../../../utils/resourceBookmarkImporter.ts";

export interface BookmarkImportModalProps {
  existingScopes: readonly ResourceScope[];
  defaultTargetScopeId: string;
  onNotify: (message: string) => void;
  onClose: () => void;
}

interface ImportedBatch {
  fileNames: string[];
  scopes: ResourceScope[];
  stats: ParseBookmarksStats;
}

export function BookmarkImportModal({
  existingScopes,
  defaultTargetScopeId,
  onNotify,
  onClose,
}: BookmarkImportModalProps) {
  const { t } = useTranslation("resources");

  const [batch, setBatch] = useState<ImportedBatch | null>(null);
  const [parseError, setParseError] = useState("");
  const [dragOver, setDragOver] = useState(false);

  const [mode, setMode] = useState<"merge-into-existing" | "standalone">(
    "merge-into-existing",
  );
  const [targetScopeId, setTargetScopeId] = useState<string>(
    existingScopes.some((s) => s.id === defaultTargetScopeId)
      ? defaultTargetScopeId
      : (existingScopes[0]?.id ?? ""),
  );
  const [standaloneId, setStandaloneId] = useState("custom-scope");
  const [standaloneName, setStandaloneName] = useState("自定义范围 Custom Scope");
  const [outputFormat, setOutputFormat] = useState<"json" | "ts">("json");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setParseError("");
    const allScopes: ResourceScope[] = [];
    const fileNames: string[] = [];
    const totalStats: ParseBookmarksStats = {
      scopeCount: 0,
      categoryCount: 0,
      subCategoryCount: 0,
      validLinks: 0,
      filteredInvalidLinks: 0,
    };

    try {
      for (const file of files) {
        const text = await file.text();
        const fallbackName = file.name.replace(/\.(html?|HTML?)$/, "") || "Imported";
        const parsed = parseChromeBookmarksHtmlDetailed(text, {
          fallbackScopeName: fallbackName,
        });
        fileNames.push(file.name);
        allScopes.push(...parsed.scopes);
        totalStats.scopeCount += parsed.stats.scopeCount;
        totalStats.categoryCount += parsed.stats.categoryCount;
        totalStats.subCategoryCount += parsed.stats.subCategoryCount;
        totalStats.validLinks += parsed.stats.validLinks;
        totalStats.filteredInvalidLinks += parsed.stats.filteredInvalidLinks;
      }

      if (allScopes.length === 0 || totalStats.validLinks === 0) {
        setBatch(null);
        setParseError(t("wb.importEmpty"));
        return;
      }

      setBatch({ fileNames, scopes: allScopes, stats: totalStats });

      // Pre-fill smart defaults from parsed first scope
      const first = allScopes[0];
      if (first) {
        setStandaloneId(toKebabId(first.id || first.name, "custom-scope"));
        setStandaloneName(first.name);
        const matchedExisting = existingScopes.find(
          (s) =>
            s.id === first.id ||
            s.name.toLowerCase().includes(first.name.toLowerCase()),
        );
        if (matchedExisting) {
          setTargetScopeId(matchedExisting.id);
        }
      }
    } catch {
      setBatch(null);
      setParseError(t("wb.importError"));
    }
  };

  const mergeResult = useMemo(() => {
    if (!batch) return null;
    return mergeResourceScopes(existingScopes, batch.scopes, {
      mode,
      targetScopeId,
      standaloneId,
      standaloneName,
    });
  }, [batch, existingScopes, mode, targetScopeId, standaloneId, standaloneName]);

  const serializedOutput = useMemo(() => {
    if (!mergeResult) return "";
    return outputFormat === "json"
      ? serializeScopeToSystemJson(mergeResult.outputScope)
      : serializeScopeToSystemTs(mergeResult.outputScope);
  }, [mergeResult, outputFormat]);

  const outputFileName = mergeResult
    ? `${mergeResult.outputScope.id}.${outputFormat}`
    : `resource-scope.${outputFormat}`;

  const handleCopyOutput = () => {
    if (!serializedOutput) return;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard
        .writeText(serializedOutput)
        .then(() => onNotify(t("wb.outputCopied")))
        .catch(() => onNotify(t("wb.copyFailed")));
    } else {
      onNotify(t("wb.copyFailed"));
    }
  };

  const handleDownloadOutput = () => {
    if (!serializedOutput) return;
    const mime =
      outputFormat === "json"
        ? "application/json;charset=utf-8"
        : "text/typescript;charset=utf-8";
    const blob = new Blob([serializedOutput], { type: mime });
    const blobUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = blobUrl;
    anchor.download = outputFileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(blobUrl);
    onNotify(t("wb.outputDownloaded", { file: outputFileName }));
  };

  return (
    <div
      className="rw-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="rw-modal-dialog rw-import-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rw-import-modal-title"
      >
        <div className="rw-modal-header">
          <h2 id="rw-import-modal-title">{t("wb.importModalTitle")}</h2>
          <button
            type="button"
            className="rw-sidebar-icon-btn"
            aria-label={t("lib.close")}
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <div ref={bodyRef} className="rw-modal-body">
          {/* Step 1: Upload / Drop Chrome Bookmarks HTML */}
          <section className="rw-import-section">
            <div className="rw-import-section-head">
              <span className="rw-step-badge">1</span>
              <h3>{t("wb.stepUploadTitle")}</h3>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".html,.htm,text/html"
              multiple
              hidden
              onChange={(e) => {
                if (e.target.files) void handleFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <div
              className={`rw-dropzone${dragOver ? " rw-dropzone-active" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                if (e.dataTransfer.files) void handleFiles(e.dataTransfer.files);
              }}
            >
              <FileUp size={18} aria-hidden="true" />
              <span className="rw-dropzone-text">{t("wb.dropzoneHint")}</span>
              <button
                type="button"
                className="rw-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={14} aria-hidden="true" />
                <span>{t("wb.selectHtmlFiles")}</span>
              </button>
            </div>

            {parseError && (
              <p className="rw-form-error" role="alert">
                {parseError}
              </p>
            )}

            {batch && (
              <div className="rw-stats-strip" role="status">
                <span>
                  {t("wb.parseSummary", {
                    files: batch.fileNames.length,
                    scopes: batch.stats.scopeCount,
                    categories: batch.stats.categoryCount,
                    subCategories: batch.stats.subCategoryCount,
                    links: batch.stats.validLinks,
                    filtered: batch.stats.filteredInvalidLinks,
                  })}
                </span>
              </div>
            )}
          </section>

          {/* Step 2: Merge Strategy & Diff Summary */}
          {batch && mergeResult && (
            <section className="rw-import-section">
              <div className="rw-import-section-head">
                <span className="rw-step-badge">2</span>
                <h3>{t("wb.stepMergeTitle")}</h3>
              </div>

              <div className="rw-mode-toggle" role="radiogroup">
                <label className="rw-radio-pill">
                  <input
                    type="radio"
                    name="rw-merge-mode"
                    value="merge-into-existing"
                    checked={mode === "merge-into-existing"}
                    onChange={() => setMode("merge-into-existing")}
                  />
                  <span>{t("wb.modeMergeExisting")}</span>
                </label>
                <label className="rw-radio-pill">
                  <input
                    type="radio"
                    name="rw-merge-mode"
                    value="standalone"
                    checked={mode === "standalone"}
                    onChange={() => setMode("standalone")}
                  />
                  <span>{t("wb.modeStandalone")}</span>
                </label>
              </div>

              {mode === "merge-into-existing" ? (
                <div className="rw-field">
                  <label htmlFor="rw-target-scope-select">
                    {t("wb.targetScopeLabel")}
                  </label>
                  <select
                    id="rw-target-scope-select"
                    value={targetScopeId}
                    onChange={(e) => setTargetScopeId(e.target.value)}
                  >
                    {existingScopes.map((scope) => (
                      <option key={scope.id} value={scope.id}>
                        {scope.name} ({scope.id})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="rw-field-row">
                  <div className="rw-field">
                    <label htmlFor="rw-standalone-id">
                      {t("wb.standaloneIdLabel")}
                    </label>
                    <input
                      id="rw-standalone-id"
                      value={standaloneId}
                      onChange={(e) => setStandaloneId(e.target.value)}
                      placeholder="e.g. designer"
                    />
                  </div>
                  <div className="rw-field">
                    <label htmlFor="rw-standalone-name">
                      {t("wb.standaloneNameLabel")}
                    </label>
                    <input
                      id="rw-standalone-name"
                      value={standaloneName}
                      onChange={(e) => setStandaloneName(e.target.value)}
                      placeholder="e.g. 设计师 Designer"
                    />
                  </div>
                </div>
              )}

              <div className="rw-diff-grid">
                <div className="rw-diff-chip">
                  <span>{t("wb.diffAddedCategories")}</span>
                  <strong>+{mergeResult.stats.addedCategories}</strong>
                </div>
                <div className="rw-diff-chip">
                  <span>{t("wb.diffAddedSubCategories")}</span>
                  <strong>+{mergeResult.stats.addedSubCategories}</strong>
                </div>
                <div className="rw-diff-chip">
                  <span>{t("wb.diffAddedLinks")}</span>
                  <strong>+{mergeResult.stats.addedLinks}</strong>
                </div>
                <div className="rw-diff-chip">
                  <span>{t("wb.diffSkippedDuplicates")}</span>
                  <strong>{mergeResult.stats.skippedDuplicates}</strong>
                </div>
              </div>
            </section>
          )}

          {/* Step 3: System Standard Format Output Preview */}
          {batch && mergeResult && (
            <section className="rw-import-section">
              <div className="rw-import-section-head rw-output-head">
                <div className="rw-import-section-title-group">
                  <span className="rw-step-badge">3</span>
                  <h3>{t("wb.stepOutputTitle")}</h3>
                </div>
                <div className="rw-format-switch" role="group">
                  <button
                    type="button"
                    className={`rw-format-btn${outputFormat === "json" ? " rw-active" : ""}`}
                    onClick={() => setOutputFormat("json")}
                  >
                    JSON (.json)
                  </button>
                  <button
                    type="button"
                    className={`rw-format-btn${outputFormat === "ts" ? " rw-active" : ""}`}
                    onClick={() => setOutputFormat("ts")}
                  >
                    TypeScript (.ts)
                  </button>
                </div>
              </div>

              <textarea
                className="rw-code-preview"
                readOnly
                value={serializedOutput}
                aria-label={t("wb.stepOutputTitle")}
                spellCheck={false}
              />
            </section>
          )}
        </div>

        <div className="rw-modal-footer rw-import-footer">
          <span className="rw-manual-guide">
            {t("wb.manualMergeHint", { file: outputFileName })}
          </span>
          <div className="rw-import-footer-actions">
            <button
              type="button"
              className="rw-btn"
              disabled={!serializedOutput}
              onClick={handleCopyOutput}
            >
              <Copy size={14} aria-hidden="true" />
              <span>{t("wb.copyOutput")}</span>
            </button>
            <button
              type="button"
              className="rw-btn rw-btn-primary"
              disabled={!serializedOutput}
              onClick={handleDownloadOutput}
            >
              <Download size={14} aria-hidden="true" />
              <span>{t("wb.downloadOutput")}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
