/**
 * @file T-21 Text Line Deduplicate & Sort tool page (FEAT-T-21).
 *
 * Architecture & compliance:
 * - Pure local browser execution via `src/utils/lineDedupeSort/`.
 * - Zero uploads, zero console.log of input/output, zero localStorage / sessionStorage /
 *   IndexedDB writes.
 * - Content-First layout: no large visual hero heading, single-row compact toolbar,
 *   dual-pane input / read-only output workspace with `scrollbar-gutter: stable` and
 *   `tabular-nums` counters for 0px layout shift, and Sticky Footer safety.
 * - Supports both deferred auto-run (jank-free on large text) and manual execution with
 *   monotonic `taskId` race protection, local `.txt` FileReader import & drag-and-drop,
 *   and always-available Clear action on error states.
 */
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import {
  AlertCircle,
  ArrowLeftToLine,
  Check,
  Copy,
  Download,
  Eraser,
  FileCode2,
  Info,
  Play,
  Upload,
  WrapText,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  DEDUPE_MODES,
  DEFAULT_LINE_PROCESS_OPTIONS,
  LINE_ENDING_MODES,
  LINE_TOOL_LIMITS,
  SORT_MODES,
  computeInputPreviewMetrics,
  processTextLines,
  type DedupeMode,
  type LineEndingMode,
  type LineProcessErrorCode,
  type LineProcessOptions,
  type LineProcessOutcome,
  type SortMode,
} from "../../utils/lineDedupeSort/index.ts";
import {
  dedupeModeToI18nKey,
  eolModeToI18nKey,
  errorCodeToI18nKey,
  sortModeToI18nKey,
  useLineDedupeSortTranslation,
} from "./i18n";
import { LINE_DEDUPE_SORT_SAMPLE } from "./sample";
import { LineTaskController } from "./taskController";
import "./line-dedupe-sort.css";

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function areOptionsDefault(opts: LineProcessOptions): boolean {
  return (
    opts.dedupeMode === DEFAULT_LINE_PROCESS_OPTIONS.dedupeMode &&
    opts.sortMode === DEFAULT_LINE_PROCESS_OPTIONS.sortMode &&
    opts.caseSensitive === DEFAULT_LINE_PROCESS_OPTIONS.caseSensitive &&
    opts.trimWhitespace === DEFAULT_LINE_PROCESS_OPTIONS.trimWhitespace &&
    opts.removeEmptyLines === DEFAULT_LINE_PROCESS_OPTIONS.removeEmptyLines &&
    opts.outputLineEnding === DEFAULT_LINE_PROCESS_OPTIONS.outputLineEnding
  );
}

export default function LineDedupeSortPage() {
  const copy = useCatalogTranslation();
  const { t } = useLineDedupeSortTranslation();
  const { resolvedTheme } = useTheme();

  // Strictly in-memory state; default empty input (sample is only user-triggered).
  const [input, setInput] = useState("");
  const [options, setOptions] = useState<LineProcessOptions>(() => ({
    ...DEFAULT_LINE_PROCESS_OPTIONS,
  }));
  const [autoRun, setAutoRun] = useState(true);

  // Pure in-memory view toggles
  const [inputWrap, setInputWrap] = useState(false);
  const [outputWrap, setOutputWrap] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Manual execution & file import error state
  const [manualOutcome, setManualOutcome] = useState<LineProcessOutcome | null>(
    null,
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [fileError, setFileError] = useState<{
    code: LineProcessErrorCode | "FILE_READ_FAILED";
    maxBytes?: number;
  } | null>(null);
  const [copiedResult, setCopiedResult] = useState(false);

  const [controller] = useState(() => new LineTaskController());
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRevokesRef = useRef<Map<ReturnType<typeof setTimeout>, string>>(
    new Map(),
  );

  useEffect(() => {
    const revokes = pendingRevokesRef.current;
    return () => {
      controller.dispose();
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      for (const [timerId, url] of revokes.entries()) {
        clearTimeout(timerId);
        URL.revokeObjectURL(url);
      }
      revokes.clear();
    };
  }, [controller]);

  const invalidateManualResult = useCallback(() => {
    controller.invalidate();
    setManualOutcome(null);
    setIsProcessing(false);
    setCopiedResult(false);
  }, [controller]);

  // Deferred input metrics & auto-run computation (prevents typing jank on large text)
  const deferredInput = useDeferredValue(input);
  const inputMetrics = useMemo(
    () => computeInputPreviewMetrics(deferredInput),
    [deferredInput],
  );

  const autoOutcome = useMemo<LineProcessOutcome | null>(() => {
    if (!autoRun || deferredInput.length === 0) {
      return null;
    }
    return processTextLines(deferredInput, options);
  }, [autoRun, deferredInput, options]);

  const activeOutcome = autoRun ? autoOutcome : manualOutcome;

  // --- Option & Input Handlers ---
  const handleInputChange = useCallback(
    (nextValue: string) => {
      setInput(nextValue);
      setFileError(null);
      if (!autoRun) {
        invalidateManualResult();
      } else {
        setCopiedResult(false);
      }
    },
    [autoRun, invalidateManualResult],
  );

  const updateOptions = useCallback(
    (updater: (prev: LineProcessOptions) => LineProcessOptions) => {
      setOptions(updater);
      setFileError(null);
      if (!autoRun) {
        invalidateManualResult();
      } else {
        setCopiedResult(false);
      }
    },
    [autoRun, invalidateManualResult],
  );

  const handleToggleAutoRun = useCallback(() => {
    setAutoRun((prev) => {
      const next = !prev;
      if (!next) {
        invalidateManualResult();
      }
      return next;
    });
  }, [invalidateManualResult]);

  const handleRunManual = useCallback(() => {
    setFileError(null);
    setCopiedResult(false);
    const snapshot = input;
    const optSnapshot = { ...options };
    controller.submitSync(() => processTextLines(snapshot, optSnapshot), {
      onStart: () => {
        setIsProcessing(true);
        setManualOutcome(null);
      },
      onComplete: (_taskId, result) => {
        setIsProcessing(false);
        setManualOutcome(result);
      },
    });
  }, [controller, input, options]);

  const handleInputKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.nativeEvent.isComposing) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        if (!autoRun) {
          handleRunManual();
        }
      }
    },
    [autoRun, handleRunManual],
  );

  // --- Pure In-Memory Local File Import (FileReader) ---
  const importLocalFile = useCallback(
    (file: File) => {
      setFileError(null);
      if (file.size > LINE_TOOL_LIMITS.maxInputBytes) {
        setFileError({
          code: "INPUT_TOO_LARGE",
          maxBytes: LINE_TOOL_LIMITS.maxInputBytes,
        });
        return;
      }
      if (typeof FileReader !== "function") {
        setFileError({ code: "FILE_READ_FAILED" });
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== "string") {
          setFileError({ code: "FILE_READ_FAILED" });
          return;
        }
        setInput(reader.result);
        setFileError(null);
        if (!autoRun) {
          invalidateManualResult();
        } else {
          setCopiedResult(false);
        }
        toast.info(
          t("toastFileImported", {
            filename: file.name,
            size: formatByteSize(file.size),
          }),
        );
      };
      reader.onerror = () => {
        setFileError({ code: "FILE_READ_FAILED" });
      };
      reader.readAsText(file, "utf-8");
    },
    [autoRun, invalidateManualResult, t],
  );

  const handleFileInputChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (file) {
        importLocalFile(file);
      }
    },
    [importLocalFile],
  );

  const handleDragOver = useCallback((e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLElement>) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) {
        importLocalFile(file);
      }
    },
    [importLocalFile],
  );

  // --- Derived Output & Actions ---
  const validResult = activeOutcome?.ok ? activeOutcome : null;
  const hasValidOutput = validResult !== null;

  const handleApplyToInput = useCallback(() => {
    if (!validResult) return;
    setInput(validResult.output);
    setFileError(null);
    if (!autoRun) {
      invalidateManualResult();
    } else {
      setCopiedResult(false);
    }
    toast.info(t("toastAppliedToInput"));
  }, [autoRun, invalidateManualResult, t, validResult]);

  const handleLoadSample = useCallback(() => {
    setInput(LINE_DEDUPE_SORT_SAMPLE);
    setFileError(null);
    if (!autoRun) {
      invalidateManualResult();
    } else {
      setCopiedResult(false);
    }
    toast.info(t("toastSampleLoaded"));
  }, [autoRun, invalidateManualResult, t]);

  const isPristine =
    input === "" &&
    manualOutcome === null &&
    fileError === null &&
    !isProcessing &&
    areOptionsDefault(options);

  const handleClear = useCallback(() => {
    if (isPristine) return;
    setInput("");
    setOptions({ ...DEFAULT_LINE_PROCESS_OPTIONS });
    setFileError(null);
    invalidateManualResult();
    toast.info(t("toastCleared"));
  }, [invalidateManualResult, isPristine, t]);

  const handleCopyResult = useCallback(async () => {
    if (!validResult) return;
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(validResult.output);
      setCopiedResult(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedResult(false), 1800);
      toast.success(t("toastCopied"));
    } catch {
      toast.error(t("toastCopyFailed"));
    }
  }, [t, validResult]);

  const handleDownloadTxt = useCallback(() => {
    if (!validResult) return;
    const filename = "lines-processed.txt";
    try {
      if (
        typeof URL === "undefined" ||
        typeof URL.createObjectURL !== "function"
      ) {
        throw new Error("Blob URL unavailable");
      }
      const blob = new Blob([validResult.output], {
        type: "text/plain;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      anchor.style.display = "none";
      try {
        document.body.appendChild(anchor);
        anchor.click();
      } finally {
        anchor.remove();
        const timerId = setTimeout(() => {
          URL.revokeObjectURL(url);
          pendingRevokesRef.current.delete(timerId);
        }, 0);
        pendingRevokesRef.current.set(timerId, url);
      }
      toast.success(t("toastDownloaded", { filename }));
    } catch {
      toast.error(t("toastDownloadFailed"));
    }
  }, [t, validResult]);

  // --- Error / Status Banner ---
  const feedbackMeta = useMemo(() => {
    if (isProcessing) {
      return {
        tone: "info" as const,
        title: "",
        message: t("statusProcessing"),
        position: undefined as number | undefined,
      };
    }

    if (fileError) {
      const key = errorCodeToI18nKey(fileError.code);
      const maxSize =
        fileError.code === "INPUT_TOO_LARGE"
          ? formatByteSize(fileError.maxBytes ?? LINE_TOOL_LIMITS.maxInputBytes)
          : undefined;
      return {
        tone: "error" as const,
        title: t("statusFailedTitle"),
        message: maxSize ? t(key, { maxSize }) : t(key),
        position: undefined,
      };
    }

    if (activeOutcome && !activeOutcome.ok) {
      const err = activeOutcome.error;
      const key = errorCodeToI18nKey(err.code);
      let message = t(key);
      if (err.code === "INPUT_TOO_LARGE") {
        message = t(key, {
          maxSize: formatByteSize(
            err.maxBytes ?? LINE_TOOL_LIMITS.maxInputBytes,
          ),
        });
      } else if (err.code === "TOO_MANY_LINES") {
        message = t(key, {
          maxLines: (
            err.maxLines ?? LINE_TOOL_LIMITS.maxLineCount
          ).toLocaleString(),
        });
      }
      return {
        tone: "error" as const,
        title: t("statusFailedTitle"),
        message,
        position: err.position,
      };
    }

    return null;
  }, [activeOutcome, fileError, isProcessing, t]);

  return (
    <ToolPageLayout
      title={copy.tool("line-dedupe-sort", "name")}
      description={copy.tool("line-dedupe-sort", "description")}
      className="lds-page"
    >
      <Toaster
        theme={resolvedTheme}
        position="bottom-right"
        richColors
        closeButton
      />

      <div className="lds-shell">
        {/* Single-row compact toolbar */}
        <div className="lds-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          <div className="lds-toolbar-group">
            <label className="lds-select-wrap" htmlFor="lds-dedupe-mode">
              <span className="lds-select-label">{t("dedupeLabel")}</span>
              <select
                id="lds-dedupe-mode"
                className="lds-select"
                value={options.dedupeMode}
                onChange={(e) =>
                  updateOptions((prev) => ({
                    ...prev,
                    dedupeMode: e.target.value as DedupeMode,
                  }))
                }
                data-testid="lds-dedupe-select"
              >
                {DEDUPE_MODES.map((m) => (
                  <option key={m} value={m}>
                    {t(dedupeModeToI18nKey(m))}
                  </option>
                ))}
              </select>
            </label>

            <label className="lds-select-wrap" htmlFor="lds-sort-mode">
              <span className="lds-select-label">{t("sortLabel")}</span>
              <select
                id="lds-sort-mode"
                className="lds-select"
                value={options.sortMode}
                onChange={(e) =>
                  updateOptions((prev) => ({
                    ...prev,
                    sortMode: e.target.value as SortMode,
                  }))
                }
                data-testid="lds-sort-select"
              >
                {SORT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {t(sortModeToI18nKey(m))}
                  </option>
                ))}
              </select>
            </label>

            <span className="lds-toolbar-divider" aria-hidden="true" />

            <button
              type="button"
              className={`lds-btn lds-btn--toggle${options.caseSensitive ? " is-active" : ""}`}
              onClick={() =>
                updateOptions((prev) => ({
                  ...prev,
                  caseSensitive: !prev.caseSensitive,
                }))
              }
              aria-pressed={options.caseSensitive}
              title={t("toggleCaseSensitiveTitle")}
              data-testid="lds-toggle-case"
            >
              {t("toggleCaseSensitive")}
            </button>

            <button
              type="button"
              className={`lds-btn lds-btn--toggle${options.trimWhitespace ? " is-active" : ""}`}
              onClick={() =>
                updateOptions((prev) => ({
                  ...prev,
                  trimWhitespace: !prev.trimWhitespace,
                }))
              }
              aria-pressed={options.trimWhitespace}
              title={t("toggleTrimTitle")}
              data-testid="lds-toggle-trim"
            >
              {t("toggleTrim")}
            </button>

            <button
              type="button"
              className={`lds-btn lds-btn--toggle${options.removeEmptyLines ? " is-active" : ""}`}
              onClick={() =>
                updateOptions((prev) => ({
                  ...prev,
                  removeEmptyLines: !prev.removeEmptyLines,
                }))
              }
              aria-pressed={options.removeEmptyLines}
              title={t("toggleRemoveEmptyTitle")}
              data-testid="lds-toggle-empty"
            >
              {t("toggleRemoveEmpty")}
            </button>

            <span className="lds-toolbar-divider" aria-hidden="true" />

            <button
              type="button"
              className={`lds-btn lds-btn--toggle${autoRun ? " is-active" : ""}`}
              onClick={handleToggleAutoRun}
              aria-pressed={autoRun}
              title={t("toggleAutoRunTitle")}
              data-testid="lds-toggle-auto"
            >
              {t("toggleAutoRun")}
            </button>

            {!autoRun && (
              <button
                type="button"
                className="lds-btn lds-btn--primary"
                onClick={handleRunManual}
                data-testid="lds-btn-run"
              >
                <Play size={14} aria-hidden="true" />
                {t("actionRun")}
              </button>
            )}
          </div>

          <div className="lds-toolbar-group">
            <button
              type="button"
              className="lds-btn lds-btn--ghost"
              onClick={handleLoadSample}
              data-testid="lds-btn-sample"
            >
              <FileCode2 size={14} aria-hidden="true" />
              {t("actionLoadSample")}
            </button>

            <button
              type="button"
              className="lds-btn lds-btn--ghost"
              onClick={() => fileInputRef.current?.click()}
              data-testid="lds-btn-import"
            >
              <Upload size={14} aria-hidden="true" />
              {t("actionImportTxt")}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.csv,.log,.md,text/plain"
              className="lds-file-input"
              onChange={handleFileInputChange}
              aria-hidden="true"
              tabIndex={-1}
            />

            <button
              type="button"
              className="lds-btn lds-btn--ghost"
              onClick={handleClear}
              disabled={isPristine}
              data-testid="lds-btn-clear"
            >
              <Eraser size={14} aria-hidden="true" />
              {t("actionClear")}
            </button>

            <ToolHelpButton toolId="line-dedupe-sort" />
          </div>
        </div>

        {/* Dedicated status / error banner (zero height when idle) */}
        {feedbackMeta && (
          <div
            className={`lds-feedback-bar lds-feedback-bar--${feedbackMeta.tone}`}
            role={feedbackMeta.tone === "error" ? "alert" : "status"}
            aria-live="polite"
            data-testid="lds-feedback-bar"
          >
            <div className="lds-feedback-main">
              {feedbackMeta.tone === "error" ? (
                <AlertCircle
                  size={15}
                  className="lds-feedback-icon"
                  aria-hidden="true"
                />
              ) : (
                <Info
                  size={15}
                  className="lds-feedback-icon"
                  aria-hidden="true"
                />
              )}
              {feedbackMeta.title && (
                <span className="lds-feedback-title">{feedbackMeta.title}</span>
              )}
              <span className="lds-feedback-message">
                {feedbackMeta.message}
              </span>
            </div>

            {feedbackMeta.position !== undefined && (
              <div className="lds-feedback-aside">
                <span className="lds-badge lds-badge--error">
                  {t("positionBadge", { position: feedbackMeta.position })}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Dual-pane workspace */}
        <div className="lds-workspace">
          {/* Left pane: Original Input */}
          <section
            className={`lds-pane${isDragging ? " lds-pane--dragging" : ""}`}
            aria-label={t("inputTitle")}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="lds-pane-header">
              <div className="lds-pane-heading">
                <span className="lds-pane-title">{t("inputTitle")}</span>
              </div>
              <div className="lds-pane-actions">
                <button
                  type="button"
                  className={`lds-btn lds-btn--sm lds-btn--toggle${inputWrap ? " is-active" : ""}`}
                  onClick={() => setInputWrap((prev) => !prev)}
                  aria-pressed={inputWrap}
                  title={t("actionWordWrapTooltip")}
                  data-testid="lds-btn-input-wrap"
                >
                  <WrapText size={13} aria-hidden="true" />
                  {t("actionWordWrap")}
                </button>
              </div>
            </div>

            {isDragging && (
              <div className="lds-drop-overlay" aria-hidden="true">
                {t("dropHint")}
              </div>
            )}

            <textarea
              className={`lds-editor${inputWrap ? " lds-editor--wrap" : ""}`}
              value={input}
              onChange={(e) => handleInputChange(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder={t("inputPlaceholder")}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              aria-label={t("inputTitle")}
              data-testid="lds-input"
            />

            <div className="lds-pane-footer">
              <span data-testid="lds-input-metrics">
                {t("metricsInputFooter", {
                  lines: inputMetrics.lines.toLocaleString(),
                  chars: inputMetrics.chars.toLocaleString(),
                  bytes: formatByteSize(inputMetrics.bytes),
                })}
              </span>
              {validResult?.stats.hadBom && (
                <span className="lds-badge">{t("bomStrippedBadge")}</span>
              )}
            </div>
          </section>

          {/* Right pane: Read-only Processed Output */}
          <section className="lds-pane" aria-label={t("outputTitle")}>
            <div className="lds-pane-header">
              <div className="lds-pane-heading">
                <span className="lds-pane-title">{t("outputTitle")}</span>
                {validResult && (
                  <span className="lds-badge" data-testid="lds-result-summary">
                    {t("resultSummaryBadge", {
                      output:
                        validResult.stats.outputLineCount.toLocaleString(),
                      dupes:
                        validResult.stats.removedDuplicateCount.toLocaleString(),
                      empty:
                        validResult.stats.removedEmptyCount.toLocaleString(),
                    })}
                  </span>
                )}
              </div>

              <div className="lds-pane-actions">
                <button
                  type="button"
                  className={`lds-btn lds-btn--sm lds-btn--toggle${outputWrap ? " is-active" : ""}`}
                  onClick={() => setOutputWrap((prev) => !prev)}
                  aria-pressed={outputWrap}
                  title={t("actionWordWrapTooltip")}
                  data-testid="lds-btn-output-wrap"
                >
                  <WrapText size={13} aria-hidden="true" />
                  {t("actionWordWrap")}
                </button>
                <button
                  type="button"
                  className="lds-btn lds-btn--sm"
                  onClick={handleApplyToInput}
                  disabled={!hasValidOutput}
                  title={t("actionApplyToInputTitle")}
                  data-testid="lds-btn-apply"
                >
                  <ArrowLeftToLine size={13} aria-hidden="true" />
                  {t("actionApplyToInput")}
                </button>
                <button
                  type="button"
                  className="lds-btn lds-btn--sm"
                  onClick={() => void handleCopyResult()}
                  disabled={!hasValidOutput}
                  data-testid="lds-btn-copy"
                >
                  {copiedResult ? (
                    <Check size={13} aria-hidden="true" />
                  ) : (
                    <Copy size={13} aria-hidden="true" />
                  )}
                  {t("actionCopyResult")}
                </button>
                <button
                  type="button"
                  className="lds-btn lds-btn--sm"
                  onClick={handleDownloadTxt}
                  disabled={!hasValidOutput}
                  data-testid="lds-btn-download"
                >
                  <Download size={13} aria-hidden="true" />
                  {t("actionDownloadTxt")}
                </button>
              </div>
            </div>

            <textarea
              className={`lds-editor lds-editor--readonly${outputWrap ? " lds-editor--wrap" : ""}`}
              value={validResult?.output ?? ""}
              readOnly
              placeholder={t("outputPlaceholderEmpty")}
              spellCheck={false}
              aria-label={t("outputTitle")}
              data-testid="lds-output"
            />

            <div className="lds-pane-footer">
              <span data-testid="lds-output-metrics">
                {validResult
                  ? t("metricsOutputFooter", {
                      lines: validResult.stats.outputLineCount.toLocaleString(),
                      unique: validResult.stats.uniqueCount.toLocaleString(),
                      bytes: formatByteSize(validResult.stats.outputByteSize),
                    })
                  : t("metricsIdle")}
              </span>

              <div className="lds-pane-footer-right">
                <label className="lds-select-wrap" htmlFor="lds-eol-mode">
                  <span className="lds-select-label">{t("eolLabel")}</span>
                  <select
                    id="lds-eol-mode"
                    className="lds-select"
                    value={options.outputLineEnding}
                    onChange={(e) =>
                      updateOptions((prev) => ({
                        ...prev,
                        outputLineEnding: e.target.value as LineEndingMode,
                      }))
                    }
                    data-testid="lds-eol-select"
                  >
                    {LINE_ENDING_MODES.map((m) => (
                      <option key={m} value={m}>
                        {t(eolModeToI18nKey(m))}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          </section>
        </div>
      </div>
    </ToolPageLayout>
  );
}
