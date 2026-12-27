/**
 * @file T-22 Whitespace & Empty Line Cleaner tool page (FEAT-T-22).
 *
 * Architecture & compliance:
 * - Pure local browser execution via `src/utils/whitespaceCleaner/`.
 * - Zero uploads, zero debug logging of input/output, and zero browser storage persistence.
 * - Content-First layout: no large visual hero heading, single-row compact toolbar with
 *   lightweight Popover for secondary Tab/EOL options, dual-pane input / read-only output
 *   workspace with `scrollbar-gutter: stable` and `tabular-nums` counters for 0px layout shift,
 *   and Sticky Footer safety.
 * - Uses React `useDeferredValue` + `useMemo` to prevent typing jank on large texts,
 *   native `FileReader` & drag-and-drop for local `.txt` import, and always-available Clear.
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
} from "react";
import {
  AlertCircle,
  ArrowLeftToLine,
  Check,
  Copy,
  Download,
  Eraser,
  FileCode2,
  SlidersHorizontal,
  Upload,
  WrapText,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  DEFAULT_WHITESPACE_CLEAN_OPTIONS,
  EMPTY_LINE_MODES,
  LINE_ENDING_MODES,
  LINE_TRIM_MODES,
  TAB_HANDLING_MODES,
  TAB_SIZES,
  WHITESPACE_TOOL_LIMITS,
  cleanWhitespace,
  computeInputPreviewMetrics,
  type EmptyLineMode,
  type LineEndingMode,
  type LineTrimMode,
  type TabHandlingMode,
  type TabSize,
  type WhitespaceCleanErrorCode,
  type WhitespaceCleanOptions,
  type WhitespaceCleanOutcome,
} from "../../utils/whitespaceCleaner/index.ts";
import {
  emptyModeToI18nKey,
  eolModeToI18nKey,
  errorCodeToI18nKey,
  tabModeToI18nKey,
  trimModeToI18nKey,
  useWhitespaceCleanerTranslation,
} from "./i18n";
import { WHITESPACE_CLEANER_SAMPLE } from "./sample";
import "./whitespace-cleaner.css";

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function areOptionsDefault(opts: WhitespaceCleanOptions): boolean {
  return (
    opts.emptyLineMode === DEFAULT_WHITESPACE_CLEAN_OPTIONS.emptyLineMode &&
    opts.treatWhitespaceOnlyAsEmpty ===
      DEFAULT_WHITESPACE_CLEAN_OPTIONS.treatWhitespaceOnlyAsEmpty &&
    opts.lineTrimMode === DEFAULT_WHITESPACE_CLEAN_OPTIONS.lineTrimMode &&
    opts.collapseInlineSpaces ===
      DEFAULT_WHITESPACE_CLEAN_OPTIONS.collapseInlineSpaces &&
    opts.normalizeUnicodeSpaces ===
      DEFAULT_WHITESPACE_CLEAN_OPTIONS.normalizeUnicodeSpaces &&
    opts.tabHandling === DEFAULT_WHITESPACE_CLEAN_OPTIONS.tabHandling &&
    opts.tabSize === DEFAULT_WHITESPACE_CLEAN_OPTIONS.tabSize &&
    opts.trimDocumentEdges ===
      DEFAULT_WHITESPACE_CLEAN_OPTIONS.trimDocumentEdges &&
    opts.outputLineEnding === DEFAULT_WHITESPACE_CLEAN_OPTIONS.outputLineEnding
  );
}

export default function WhitespaceCleanerPage() {
  const copy = useCatalogTranslation();
  const { t } = useWhitespaceCleanerTranslation();
  const { resolvedTheme } = useTheme();

  // Strictly in-memory state; default empty input (sample is only user-triggered).
  const [input, setInput] = useState("");
  const [options, setOptions] = useState<WhitespaceCleanOptions>(() => ({
    ...DEFAULT_WHITESPACE_CLEAN_OPTIONS,
  }));

  // Pure in-memory view toggles
  const [inputWrap, setInputWrap] = useState(false);
  const [outputWrap, setOutputWrap] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  // File import error & copy feedback state
  const [fileError, setFileError] = useState<{
    code: WhitespaceCleanErrorCode | "FILE_READ_FAILED";
    maxBytes?: number;
  } | null>(null);
  const [copiedResult, setCopiedResult] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRevokesRef = useRef<Map<ReturnType<typeof setTimeout>, string>>(
    new Map(),
  );

  // Clean up timers & Blob URLs on unmount
  useEffect(() => {
    const revokes = pendingRevokesRef.current;
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      for (const [timerId, url] of revokes.entries()) {
        clearTimeout(timerId);
        URL.revokeObjectURL(url);
      }
      revokes.clear();
    };
  }, []);

  // Dismiss "More" popover on outside click or Escape key
  useEffect(() => {
    if (!moreOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setMoreOpen(false);
      }
    };
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        setMoreOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [moreOpen]);

  // Deferred input metrics & cleaning calculation (prevents typing jank on large text)
  const deferredInput = useDeferredValue(input);
  const inputMetrics = useMemo(
    () => computeInputPreviewMetrics(deferredInput),
    [deferredInput],
  );

  const outcome = useMemo<WhitespaceCleanOutcome | null>(() => {
    if (deferredInput.length === 0) {
      return null;
    }
    return cleanWhitespace(deferredInput, options);
  }, [deferredInput, options]);

  const validResult = !fileError && outcome?.ok ? outcome : null;
  const hasValidOutput = validResult !== null;

  const hasCustomSecondaryOptions =
    options.tabHandling !== DEFAULT_WHITESPACE_CLEAN_OPTIONS.tabHandling ||
    options.tabSize !== DEFAULT_WHITESPACE_CLEAN_OPTIONS.tabSize ||
    options.outputLineEnding !==
      DEFAULT_WHITESPACE_CLEAN_OPTIONS.outputLineEnding;

  // --- Input & Option Handlers ---
  const handleInputChange = useCallback((nextValue: string) => {
    setInput(nextValue);
    setFileError(null);
    setCopiedResult(false);
  }, []);

  const updateOptions = useCallback(
    (updater: (prev: WhitespaceCleanOptions) => WhitespaceCleanOptions) => {
      setOptions(updater);
      setFileError(null);
      setCopiedResult(false);
    },
    [],
  );

  // --- Pure In-Memory Local File Import (FileReader) ---
  const importLocalFile = useCallback(
    (file: File) => {
      setFileError(null);
      if (file.size > WHITESPACE_TOOL_LIMITS.maxInputBytes) {
        setFileError({
          code: "INPUT_TOO_LARGE",
          maxBytes: WHITESPACE_TOOL_LIMITS.maxInputBytes,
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
        setCopiedResult(false);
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
    [t],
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

  // --- Actions ---
  const handleApplyToInput = useCallback(() => {
    if (!validResult) return;
    setInput(validResult.output);
    setFileError(null);
    setCopiedResult(false);
    toast.info(t("toastAppliedToInput"));
  }, [t, validResult]);

  const handleLoadSample = useCallback(() => {
    setInput(WHITESPACE_CLEANER_SAMPLE);
    setFileError(null);
    setCopiedResult(false);
    toast.info(t("toastSampleLoaded"));
  }, [t]);

  const isPristine =
    input === "" && fileError === null && areOptionsDefault(options);

  const handleClear = useCallback(() => {
    if (isPristine) return;
    setInput("");
    setOptions({ ...DEFAULT_WHITESPACE_CLEAN_OPTIONS });
    setFileError(null);
    setCopiedResult(false);
    setMoreOpen(false);
    toast.info(t("toastCleared"));
  }, [isPristine, t]);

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
    const filename = "whitespace-cleaned.txt";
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

  // --- Error Banner (zero height when idle) ---
  const feedbackMeta = useMemo(() => {
    if (fileError) {
      const key = errorCodeToI18nKey(fileError.code);
      const maxSize =
        fileError.code === "INPUT_TOO_LARGE"
          ? formatByteSize(
              fileError.maxBytes ?? WHITESPACE_TOOL_LIMITS.maxInputBytes,
            )
          : undefined;
      return {
        title: t("statusFailedTitle"),
        message: maxSize ? t(key, { maxSize }) : t(key),
        position: undefined as number | undefined,
      };
    }

    if (outcome && !outcome.ok) {
      const err = outcome.error;
      const key = errorCodeToI18nKey(err.code);
      let message = t(key);
      if (err.code === "INPUT_TOO_LARGE") {
        message = t(key, {
          maxSize: formatByteSize(
            err.maxBytes ?? WHITESPACE_TOOL_LIMITS.maxInputBytes,
          ),
        });
      } else if (err.code === "TOO_MANY_LINES") {
        message = t(key, {
          maxLines: (
            err.maxLines ?? WHITESPACE_TOOL_LIMITS.maxLineCount
          ).toLocaleString(),
        });
      }
      return {
        title: t("statusFailedTitle"),
        message,
        position: err.position,
      };
    }

    return null;
  }, [fileError, outcome, t]);

  return (
    <ToolPageLayout
      title={copy.tool("whitespace-cleaner", "name")}
      description={copy.tool("whitespace-cleaner", "description")}
      className="wc-page"
    >
      <Toaster
        theme={resolvedTheme}
        position="bottom-right"
        richColors
        closeButton
      />

      <div className="wc-shell">
        {/* Single-row compact toolbar */}
        <div className="wc-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          <div className="wc-toolbar-group">
            <label className="wc-select-wrap" htmlFor="wc-empty-mode">
              <span className="wc-select-label">{t("emptyLinesLabel")}</span>
              <select
                id="wc-empty-mode"
                className="wc-select"
                value={options.emptyLineMode}
                onChange={(e) =>
                  updateOptions((prev) => ({
                    ...prev,
                    emptyLineMode: e.target.value as EmptyLineMode,
                  }))
                }
                data-testid="wc-empty-mode-select"
              >
                {EMPTY_LINE_MODES.map((m) => (
                  <option key={m} value={m}>
                    {t(emptyModeToI18nKey(m))}
                  </option>
                ))}
              </select>
            </label>

            <label className="wc-select-wrap" htmlFor="wc-trim-mode">
              <span className="wc-select-label">{t("lineTrimLabel")}</span>
              <select
                id="wc-trim-mode"
                className="wc-select"
                value={options.lineTrimMode}
                onChange={(e) =>
                  updateOptions((prev) => ({
                    ...prev,
                    lineTrimMode: e.target.value as LineTrimMode,
                  }))
                }
                data-testid="wc-trim-mode-select"
              >
                {LINE_TRIM_MODES.map((m) => (
                  <option key={m} value={m}>
                    {t(trimModeToI18nKey(m))}
                  </option>
                ))}
              </select>
            </label>

            <span className="wc-toolbar-divider" aria-hidden="true" />

            <button
              type="button"
              className={`wc-btn wc-btn--toggle${options.treatWhitespaceOnlyAsEmpty ? " is-active" : ""}`}
              onClick={() =>
                updateOptions((prev) => ({
                  ...prev,
                  treatWhitespaceOnlyAsEmpty: !prev.treatWhitespaceOnlyAsEmpty,
                }))
              }
              aria-pressed={options.treatWhitespaceOnlyAsEmpty}
              title={t("toggleWhitespaceOnlyTitle")}
              data-testid="wc-toggle-ws-empty"
            >
              {t("toggleWhitespaceOnly")}
            </button>

            <button
              type="button"
              className={`wc-btn wc-btn--toggle${options.collapseInlineSpaces ? " is-active" : ""}`}
              onClick={() =>
                updateOptions((prev) => ({
                  ...prev,
                  collapseInlineSpaces: !prev.collapseInlineSpaces,
                }))
              }
              aria-pressed={options.collapseInlineSpaces}
              title={t("toggleCollapseInlineTitle")}
              data-testid="wc-toggle-collapse-inline"
            >
              {t("toggleCollapseInline")}
            </button>

            <button
              type="button"
              className={`wc-btn wc-btn--toggle${options.normalizeUnicodeSpaces ? " is-active" : ""}`}
              onClick={() =>
                updateOptions((prev) => ({
                  ...prev,
                  normalizeUnicodeSpaces: !prev.normalizeUnicodeSpaces,
                }))
              }
              aria-pressed={options.normalizeUnicodeSpaces}
              title={t("toggleNormalizeUnicodeTitle")}
              data-testid="wc-toggle-unicode"
            >
              {t("toggleNormalizeUnicode")}
            </button>

            <button
              type="button"
              className={`wc-btn wc-btn--toggle${options.trimDocumentEdges ? " is-active" : ""}`}
              onClick={() =>
                updateOptions((prev) => ({
                  ...prev,
                  trimDocumentEdges: !prev.trimDocumentEdges,
                }))
              }
              aria-pressed={options.trimDocumentEdges}
              title={t("toggleTrimEdgesTitle")}
              data-testid="wc-toggle-trim-edges"
            >
              {t("toggleTrimEdges")}
            </button>

            {/* Compact Popover for Tab handling & Output EOL */}
            <div className="wc-popover-anchor" ref={popoverRef}>
              <button
                type="button"
                className={`wc-btn wc-btn--toggle${moreOpen || hasCustomSecondaryOptions ? " is-active" : ""}`}
                onClick={() => setMoreOpen((prev) => !prev)}
                aria-expanded={moreOpen}
                aria-haspopup="dialog"
                title={t("actionMoreOptionsTitle")}
                data-testid="wc-btn-more"
              >
                <SlidersHorizontal size={13} aria-hidden="true" />
                {t("actionMoreOptions")}
                {hasCustomSecondaryOptions && (
                  <span className="wc-active-dot" aria-hidden="true" />
                )}
              </button>

              {moreOpen && (
                <div
                  className="wc-popover"
                  role="dialog"
                  aria-label={t("popoverTitle")}
                  data-testid="wc-more-popover"
                >
                  <div className="wc-popover-title">{t("popoverTitle")}</div>

                  <label className="wc-popover-field" htmlFor="wc-tab-mode">
                    <span className="wc-select-label">
                      {t("tabHandlingLabel")}
                    </span>
                    <select
                      id="wc-tab-mode"
                      className="wc-select"
                      value={options.tabHandling}
                      onChange={(e) =>
                        updateOptions((prev) => ({
                          ...prev,
                          tabHandling: e.target.value as TabHandlingMode,
                        }))
                      }
                      data-testid="wc-tab-mode-select"
                    >
                      {TAB_HANDLING_MODES.map((m) => (
                        <option key={m} value={m}>
                          {t(tabModeToI18nKey(m))}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="wc-popover-field" htmlFor="wc-tab-size">
                    <span className="wc-select-label">{t("tabSizeLabel")}</span>
                    <select
                      id="wc-tab-size"
                      className="wc-select"
                      value={options.tabSize}
                      disabled={options.tabHandling === "keep"}
                      onChange={(e) =>
                        updateOptions((prev) => ({
                          ...prev,
                          tabSize: Number(e.target.value) as TabSize,
                        }))
                      }
                      data-testid="wc-tab-size-select"
                    >
                      {TAB_SIZES.map((size) => (
                        <option key={size} value={size}>
                          {t("tabSizeOption", { size })}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="wc-popover-field" htmlFor="wc-eol-mode">
                    <span className="wc-select-label">{t("eolLabel")}</span>
                    <select
                      id="wc-eol-mode"
                      className="wc-select"
                      value={options.outputLineEnding}
                      onChange={(e) =>
                        updateOptions((prev) => ({
                          ...prev,
                          outputLineEnding: e.target.value as LineEndingMode,
                        }))
                      }
                      data-testid="wc-eol-select"
                    >
                      {LINE_ENDING_MODES.map((m) => (
                        <option key={m} value={m}>
                          {t(eolModeToI18nKey(m))}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
            </div>
          </div>

          <div className="wc-toolbar-group">
            <button
              type="button"
              className="wc-btn wc-btn--ghost"
              onClick={handleLoadSample}
              data-testid="wc-btn-sample"
            >
              <FileCode2 size={14} aria-hidden="true" />
              {t("actionLoadSample")}
            </button>

            <button
              type="button"
              className="wc-btn wc-btn--ghost"
              onClick={() => fileInputRef.current?.click()}
              data-testid="wc-btn-import"
            >
              <Upload size={14} aria-hidden="true" />
              {t("actionImportTxt")}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.csv,.log,.md,text/plain"
              className="wc-file-input"
              onChange={handleFileInputChange}
              aria-hidden="true"
              tabIndex={-1}
            />

            <button
              type="button"
              className="wc-btn wc-btn--ghost"
              onClick={handleClear}
              disabled={isPristine}
              data-testid="wc-btn-clear"
            >
              <Eraser size={14} aria-hidden="true" />
              {t("actionClear")}
            </button>

            <ToolHelpButton toolId="whitespace-cleaner" />
          </div>
        </div>

        {/* Dedicated status / error banner (zero height when idle) */}
        {feedbackMeta && (
          <div
            className="wc-feedback-bar wc-feedback-bar--error"
            role="alert"
            aria-live="polite"
            data-testid="wc-feedback-bar"
          >
            <div className="wc-feedback-main">
              <AlertCircle
                size={15}
                className="wc-feedback-icon"
                aria-hidden="true"
              />
              <span className="wc-feedback-title">{feedbackMeta.title}</span>
              <span className="wc-feedback-message">
                {feedbackMeta.message}
              </span>
            </div>

            {feedbackMeta.position !== undefined && (
              <div className="wc-feedback-aside">
                <span className="wc-badge wc-badge--error">
                  {t("positionBadge", { position: feedbackMeta.position })}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Dual-pane workspace */}
        <div className="wc-workspace">
          {/* Left pane: Original Input */}
          <section
            className={`wc-pane${isDragging ? " wc-pane--dragging" : ""}`}
            aria-label={t("inputTitle")}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="wc-pane-header">
              <div className="wc-pane-heading">
                <span className="wc-pane-title">{t("inputTitle")}</span>
              </div>
              <div className="wc-pane-actions">
                <button
                  type="button"
                  className={`wc-btn wc-btn--sm wc-btn--toggle${inputWrap ? " is-active" : ""}`}
                  onClick={() => setInputWrap((prev) => !prev)}
                  aria-pressed={inputWrap}
                  title={t("actionWordWrapTooltip")}
                  data-testid="wc-btn-input-wrap"
                >
                  <WrapText size={13} aria-hidden="true" />
                  {t("actionWordWrap")}
                </button>
              </div>
            </div>

            {isDragging && (
              <div className="wc-drop-overlay" aria-hidden="true">
                {t("dropHint")}
              </div>
            )}

            <textarea
              className={`wc-editor${inputWrap ? " wc-editor--wrap" : ""}`}
              value={input}
              onChange={(e) => handleInputChange(e.target.value)}
              placeholder={t("inputPlaceholder")}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              aria-label={t("inputTitle")}
              data-testid="wc-input"
            />

            <div className="wc-pane-footer">
              <span data-testid="wc-input-metrics">
                {t("metricsInputFooter", {
                  lines: inputMetrics.lines.toLocaleString(),
                  chars: inputMetrics.chars.toLocaleString(),
                  bytes: formatByteSize(inputMetrics.bytes),
                })}
              </span>
              {validResult?.stats.hadBom && (
                <span className="wc-badge">{t("bomStrippedBadge")}</span>
              )}
            </div>
          </section>

          {/* Right pane: Read-only Cleaned Output */}
          <section className="wc-pane" aria-label={t("outputTitle")}>
            <div className="wc-pane-header">
              <div className="wc-pane-heading">
                <span className="wc-pane-title">{t("outputTitle")}</span>
                {validResult && (
                  <span className="wc-badge" data-testid="wc-result-summary">
                    {t("resultSummaryBadge", {
                      output:
                        validResult.stats.outputLineCount.toLocaleString(),
                      empty:
                        validResult.stats.removedEmptyLineCount.toLocaleString(),
                      chars:
                        validResult.stats.removedCharCount.toLocaleString(),
                    })}
                  </span>
                )}
              </div>

              <div className="wc-pane-actions">
                <button
                  type="button"
                  className={`wc-btn wc-btn--sm wc-btn--toggle${outputWrap ? " is-active" : ""}`}
                  onClick={() => setOutputWrap((prev) => !prev)}
                  aria-pressed={outputWrap}
                  title={t("actionWordWrapTooltip")}
                  data-testid="wc-btn-output-wrap"
                >
                  <WrapText size={13} aria-hidden="true" />
                  {t("actionWordWrap")}
                </button>
                <button
                  type="button"
                  className="wc-btn wc-btn--sm"
                  onClick={handleApplyToInput}
                  disabled={!hasValidOutput}
                  title={t("actionApplyToInputTitle")}
                  data-testid="wc-btn-apply"
                >
                  <ArrowLeftToLine size={13} aria-hidden="true" />
                  {t("actionApplyToInput")}
                </button>
                <button
                  type="button"
                  className="wc-btn wc-btn--sm"
                  onClick={() => void handleCopyResult()}
                  disabled={!hasValidOutput}
                  data-testid="wc-btn-copy"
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
                  className="wc-btn wc-btn--sm"
                  onClick={handleDownloadTxt}
                  disabled={!hasValidOutput}
                  data-testid="wc-btn-download"
                >
                  <Download size={13} aria-hidden="true" />
                  {t("actionDownloadTxt")}
                </button>
              </div>
            </div>

            <textarea
              className={`wc-editor wc-editor--readonly${outputWrap ? " wc-editor--wrap" : ""}`}
              value={validResult ? validResult.output : ""}
              readOnly
              placeholder={t("outputPlaceholderEmpty")}
              spellCheck={false}
              aria-label={t("outputTitle")}
              data-testid="wc-output"
            />

            <div className="wc-pane-footer">
              <span data-testid="wc-output-metrics">
                {validResult
                  ? t("metricsOutputFooter", {
                      lines: validResult.stats.outputLineCount.toLocaleString(),
                      modified:
                        validResult.stats.modifiedLineCount.toLocaleString(),
                      bytes: formatByteSize(validResult.stats.outputByteSize),
                    })
                  : t("metricsIdle")}
              </span>
            </div>
          </section>
        </div>
      </div>
    </ToolPageLayout>
  );
}
