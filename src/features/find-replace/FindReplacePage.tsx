/**
 * @file T-25 Text Find & Replace tool page (FEAT-T-25).
 *
 * Architecture & compliance:
 * - Pure local browser execution via `src/utils/findReplace/`.
 * - Zero uploads, zero console.log of input/output, zero localStorage / sessionStorage /
 *   IndexedDB writes.
 * - Content-First layout: no large visual hero heading, single-row compact toolbar,
 *   dual-pane input / read-only output workspace with Result & Highlight preview toggle,
 *   `scrollbar-gutter: stable` and `tabular-nums` counters for 0px layout shift,
 *   and Sticky Footer safety.
 * - Uses React `useDeferredValue` to prevent typing jank on large texts; recoverable error
 *   banner keeps Clear and navigation always available.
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
  type ReactNode,
} from "react";
import {
  AlertCircle,
  ArrowLeftToLine,
  Check,
  Copy,
  Download,
  Eraser,
  FileCode2,
  Upload,
  WrapText,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  DEFAULT_FIND_REPLACE_OPTIONS,
  FIND_REPLACE_LIMITS,
  MAX_HIGHLIGHT_MATCHES,
  computeInputPreviewMetrics,
  runFindReplace,
  type FindReplaceErrorCode,
  type FindReplaceOptions,
  type FindReplaceOutcome,
  type MatchItem,
} from "../../utils/findReplace/index.ts";
import {
  errorCodeToI18nKey,
  fieldToI18nKey,
  useFindReplaceTranslation,
} from "./i18n";
import { FIND_REPLACE_SAMPLE } from "./sample";
import "./find-replace.css";

type OutputViewMode = "result" | "highlight";

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function areOptionsDefault(opts: Required<FindReplaceOptions>): boolean {
  return (
    opts.useRegex === DEFAULT_FIND_REPLACE_OPTIONS.useRegex &&
    opts.caseSensitive === DEFAULT_FIND_REPLACE_OPTIONS.caseSensitive &&
    opts.wholeWord === DEFAULT_FIND_REPLACE_OPTIONS.wholeWord &&
    opts.multiline === DEFAULT_FIND_REPLACE_OPTIONS.multiline &&
    opts.dotAll === DEFAULT_FIND_REPLACE_OPTIONS.dotAll &&
    opts.interpretEscapes === DEFAULT_FIND_REPLACE_OPTIONS.interpretEscapes &&
    opts.replaceScope === DEFAULT_FIND_REPLACE_OPTIONS.replaceScope
  );
}

/**
 * Build React highlight preview nodes from original source and computed matches.
 * Caps highlighted marks at MAX_HIGHLIGHT_MATCHES (10,000) to keep DOM responsive.
 */
function buildHighlightNodes(
  source: string,
  matches: MatchItem[],
  deletedLabel: string,
  zeroWidthLabel: string,
): ReactNode[] {
  const nodes: ReactNode[] = [];
  const cap = Math.min(matches.length, MAX_HIGHLIGHT_MATCHES);
  let cursor = 0;

  for (let i = 0; i < cap; i++) {
    const m = matches[i];
    if (m.start > cursor) {
      nodes.push(source.slice(cursor, m.start));
    }

    if (m.replaced) {
      if (m.replacedText.length === 0) {
        nodes.push(
          <span
            key={`del-${m.index}`}
            className="fr-hl-empty"
            aria-label={deletedLabel}
            title={deletedLabel}
          >
            ∅
          </span>,
        );
      } else {
        nodes.push(
          <mark
            key={`rep-${m.index}`}
            className="fr-hl-mark"
            title={m.matchedText.length === 0 ? zeroWidthLabel : undefined}
          >
            {m.replacedText}
          </mark>,
        );
      }
    } else if (m.matchedText.length > 0) {
      nodes.push(
        <mark key={`unrep-${m.index}`} className="fr-hl-mark--unreplaced">
          {m.matchedText}
        </mark>,
      );
    }

    cursor = m.end;
  }

  if (cursor < source.length) {
    nodes.push(source.slice(cursor));
  }

  return nodes;
}

export default function FindReplacePage() {
  const copy = useCatalogTranslation();
  const { t } = useFindReplaceTranslation();
  const { resolvedTheme } = useTheme();

  // Strictly in-memory state; default empty (sample is only user-triggered).
  const [source, setSource] = useState("");
  const [find, setFind] = useState("");
  const [replacement, setReplacement] = useState("");
  const [options, setOptions] = useState<Required<FindReplaceOptions>>(() => ({
    ...DEFAULT_FIND_REPLACE_OPTIONS,
  }));

  // Pure in-memory view toggles
  const [viewMode, setViewMode] = useState<OutputViewMode>("result");
  const [inputWrap, setInputWrap] = useState(false);
  const [outputWrap, setOutputWrap] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [copiedResult, setCopiedResult] = useState(false);
  const [fileError, setFileError] = useState<{
    code: FindReplaceErrorCode | "FILE_READ_FAILED";
    maxBytes?: number;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRevokesRef = useRef<Map<ReturnType<typeof setTimeout>, string>>(
    new Map(),
  );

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

  // Deferred values prevent typing jank on large texts
  const deferredSource = useDeferredValue(source);
  const deferredFind = useDeferredValue(find);
  const deferredReplacement = useDeferredValue(replacement);
  const deferredOptions = useDeferredValue(options);

  const inputMetrics = useMemo(
    () => computeInputPreviewMetrics(deferredSource),
    [deferredSource],
  );

  const outcome = useMemo<FindReplaceOutcome>(
    () =>
      runFindReplace(
        deferredSource,
        deferredFind,
        deferredReplacement,
        deferredOptions,
      ),
    [deferredSource, deferredFind, deferredReplacement, deferredOptions],
  );

  const validResult =
    !fileError && outcome.ok && outcome.status === "ready" ? outcome : null;
  const hasValidOutput = validResult !== null;

  const highlightNodes = useMemo(() => {
    if (viewMode !== "highlight" || !validResult) return null;
    return buildHighlightNodes(
      deferredSource,
      validResult.matches,
      t("deletedMarkerLabel"),
      t("zeroWidthMarkerLabel"),
    );
  }, [deferredSource, t, validResult, viewMode]);

  // --- Handlers ---
  const handleSourceChange = useCallback((nextValue: string) => {
    setSource(nextValue);
    setFileError(null);
    setCopiedResult(false);
  }, []);

  const handleFindChange = useCallback((nextValue: string) => {
    setFind(nextValue);
    setFileError(null);
    setCopiedResult(false);
  }, []);

  const handleReplacementChange = useCallback((nextValue: string) => {
    setReplacement(nextValue);
    setFileError(null);
    setCopiedResult(false);
  }, []);

  const toggleOption = useCallback(
    (
      key:
        | "useRegex"
        | "caseSensitive"
        | "wholeWord"
        | "multiline"
        | "dotAll"
        | "interpretEscapes",
    ) => {
      setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
      setFileError(null);
      setCopiedResult(false);
    },
    [],
  );

  const toggleReplaceScope = useCallback(() => {
    setOptions((prev) => ({
      ...prev,
      replaceScope: prev.replaceScope === "all" ? "first" : "all",
    }));
    setFileError(null);
    setCopiedResult(false);
  }, []);

  // --- Pure In-Memory Local File Import (FileReader) ---
  const importLocalFile = useCallback(
    (file: File) => {
      setFileError(null);
      if (file.size > FIND_REPLACE_LIMITS.maxInputBytes) {
        setFileError({
          code: "INPUT_TOO_LARGE",
          maxBytes: FIND_REPLACE_LIMITS.maxInputBytes,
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
        setSource(reader.result);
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

  const handleLoadSample = useCallback(() => {
    setSource(FIND_REPLACE_SAMPLE.source);
    setFind(FIND_REPLACE_SAMPLE.find);
    setReplacement(FIND_REPLACE_SAMPLE.replacement);
    setFileError(null);
    setCopiedResult(false);
    toast.info(t("toastSampleLoaded"));
  }, [t]);

  const isPristine =
    source === "" &&
    find === "" &&
    replacement === "" &&
    fileError === null &&
    areOptionsDefault(options);

  const handleClear = useCallback(() => {
    if (isPristine) return;
    setSource("");
    setFind("");
    setReplacement("");
    setOptions({ ...DEFAULT_FIND_REPLACE_OPTIONS });
    setFileError(null);
    setCopiedResult(false);
    toast.info(t("toastCleared"));
  }, [isPristine, t]);

  const handleApplyToInput = useCallback(() => {
    if (!validResult) return;
    setSource(validResult.output);
    setFileError(null);
    setCopiedResult(false);
    toast.info(t("toastAppliedToInput"));
  }, [t, validResult]);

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
    const filename = "find-replace-result.txt";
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

  // --- Error Banner ---
  const errorBanner = useMemo(() => {
    if (fileError) {
      const key = errorCodeToI18nKey(fileError.code);
      const message =
        fileError.code === "INPUT_TOO_LARGE"
          ? t(key, {
              field: t("fieldSource"),
              maxSize: formatByteSize(
                fileError.maxBytes ?? FIND_REPLACE_LIMITS.maxInputBytes,
              ),
            })
          : t(key);
      return { message, position: undefined as number | undefined };
    }

    if (!outcome.ok) {
      const err = outcome.error;
      const key = errorCodeToI18nKey(err.code);
      const fieldLabel = t(fieldToI18nKey(err.field));
      let message: string;
      if (err.code === "INPUT_TOO_LARGE") {
        message = t(key, {
          field: fieldLabel,
          maxSize: formatByteSize(
            err.maxBytes ?? FIND_REPLACE_LIMITS.maxInputBytes,
          ),
        });
      } else if (err.code === "INVALID_RAW_SURROGATE") {
        message = t(key, { field: fieldLabel });
      } else if (err.code === "INVALID_REGEX") {
        message = t(key, { hint: err.regexHint ?? "" });
      } else if (err.code === "TOO_MANY_MATCHES") {
        message = t(key, {
          maxMatches: (
            err.maxMatches ?? FIND_REPLACE_LIMITS.maxMatchCount
          ).toLocaleString(),
        });
      } else {
        message = t(key);
      }
      return { message, position: err.position };
    }

    return null;
  }, [fileError, outcome, t]);

  const isRegexError = !outcome.ok && outcome.error.code === "INVALID_REGEX";

  // Match badge inside Find input
  const findBadge = useMemo(() => {
    if (isRegexError) {
      return { text: t("matchBadgeError"), kind: "error" as const };
    }
    if (!validResult) {
      if (find.length > 0 && source.length === 0 && outcome.ok) {
        return { text: t("matchBadgeZero"), kind: "idle" as const };
      }
      return null;
    }
    if (validResult.stats.matchCount === 0) {
      return { text: t("matchBadgeZero"), kind: "idle" as const };
    }
    return {
      text: t("matchBadgeCount", {
        count: validResult.stats.matchCount.toLocaleString(),
      }),
      kind: "active" as const,
    };
  }, [find.length, isRegexError, outcome.ok, source.length, t, validResult]);

  // Guidance placeholder for output pane
  const outputPlaceholder = useMemo(() => {
    if (!outcome.ok || fileError) return "";
    if (outcome.status === "empty-find") return t("outputPlaceholderEmptyFind");
    if (outcome.status === "empty-source")
      return t("outputPlaceholderEmptySource");
    if (outcome.status === "ready" && outcome.stats.matchCount === 0) {
      return t("outputPlaceholderNoMatch");
    }
    return t("outputPlaceholderEmpty");
  }, [fileError, outcome, t]);

  return (
    <ToolPageLayout
      title={copy.tool("find-replace", "name")}
      description={copy.tool("find-replace", "description")}
      className="fr-page"
    >
      <Toaster
        theme={resolvedTheme}
        position="bottom-right"
        richColors
        closeButton
      />

      <div className="fr-shell">
        {/* Single-row compact toolbar */}
        <div className="fr-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          <div className="fr-toolbar-group fr-toolbar-group--inputs">
            {/* Find input with inline match count badge */}
            <label
              className={`fr-input-box${isRegexError ? " fr-input-box--error" : ""}`}
              htmlFor="fr-find-input"
            >
              <span className="fr-input-tag">{t("findLabel")}</span>
              <input
                id="fr-find-input"
                type="text"
                className="fr-input"
                value={find}
                onChange={(e) => handleFindChange(e.target.value)}
                placeholder={t("findPlaceholder")}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                data-testid="fr-find-input"
              />
              {findBadge && (
                <span
                  className={`fr-match-pill${
                    findBadge.kind === "active"
                      ? " fr-match-pill--active"
                      : findBadge.kind === "error"
                        ? " fr-match-pill--error"
                        : ""
                  }`}
                  data-testid="fr-match-badge"
                >
                  {findBadge.text}
                </span>
              )}
            </label>

            {/* Replace input */}
            <label className="fr-input-box" htmlFor="fr-replace-input">
              <span className="fr-input-tag">{t("replaceLabel")}</span>
              <input
                id="fr-replace-input"
                type="text"
                className="fr-input"
                value={replacement}
                onChange={(e) => handleReplacementChange(e.target.value)}
                placeholder={t("replacePlaceholder")}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                data-testid="fr-replace-input"
              />
            </label>

            {/* Lightweight mode switches */}
            <div
              className="fr-toggle-group"
              role="group"
              aria-label={t("fieldOptions")}
            >
              <button
                type="button"
                className={`fr-btn fr-btn--flag fr-btn--toggle${options.useRegex ? " is-active" : ""}`}
                onClick={() => toggleOption("useRegex")}
                aria-pressed={options.useRegex}
                title={t("toggleRegexTitle")}
                data-testid="fr-toggle-regex"
              >
                {t("toggleRegex")}
              </button>
              <button
                type="button"
                className={`fr-btn fr-btn--flag fr-btn--toggle${options.caseSensitive ? " is-active" : ""}`}
                onClick={() => toggleOption("caseSensitive")}
                aria-pressed={options.caseSensitive}
                title={t("toggleCaseSensitiveTitle")}
                data-testid="fr-toggle-case"
              >
                {t("toggleCaseSensitive")}
              </button>
              <button
                type="button"
                className={`fr-btn fr-btn--flag fr-btn--toggle${options.wholeWord ? " is-active" : ""}`}
                onClick={() => toggleOption("wholeWord")}
                aria-pressed={options.wholeWord}
                title={t("toggleWholeWordTitle")}
                data-testid="fr-toggle-word"
              >
                {t("toggleWholeWord")}
              </button>
              <button
                type="button"
                className={`fr-btn fr-btn--flag fr-btn--toggle${options.multiline ? " is-active" : ""}`}
                onClick={() => toggleOption("multiline")}
                aria-pressed={options.multiline}
                disabled={!options.useRegex}
                title={t("toggleMultilineTitle")}
                data-testid="fr-toggle-multiline"
              >
                {t("toggleMultiline")}
              </button>
              <button
                type="button"
                className={`fr-btn fr-btn--flag fr-btn--toggle${options.dotAll ? " is-active" : ""}`}
                onClick={() => toggleOption("dotAll")}
                aria-pressed={options.dotAll}
                disabled={!options.useRegex}
                title={t("toggleDotAllTitle")}
                data-testid="fr-toggle-dotall"
              >
                {t("toggleDotAll")}
              </button>
              <button
                type="button"
                className={`fr-btn fr-btn--flag fr-btn--toggle${options.interpretEscapes ? " is-active" : ""}`}
                onClick={() => toggleOption("interpretEscapes")}
                aria-pressed={options.interpretEscapes}
                title={t("toggleEscapesTitle")}
                data-testid="fr-toggle-escapes"
              >
                {t("toggleEscapes")}
              </button>
              <button
                type="button"
                className={`fr-btn fr-btn--flag fr-btn--toggle${options.replaceScope === "first" ? " is-active" : ""}`}
                onClick={toggleReplaceScope}
                aria-pressed={options.replaceScope === "first"}
                title={t("scopeToggleTitle")}
                data-testid="fr-toggle-scope"
              >
                {options.replaceScope === "all"
                  ? t("scopeAll")
                  : t("scopeFirst")}
              </button>
            </div>
          </div>

          <div className="fr-toolbar-group">
            <span className="fr-toolbar-divider" aria-hidden="true" />
            <button
              type="button"
              className="fr-btn fr-btn--ghost"
              onClick={handleLoadSample}
              data-testid="fr-btn-sample"
            >
              <FileCode2 size={14} aria-hidden="true" />
              {t("actionLoadSample")}
            </button>

            <button
              type="button"
              className="fr-btn fr-btn--ghost"
              onClick={() => fileInputRef.current?.click()}
              data-testid="fr-btn-import"
            >
              <Upload size={14} aria-hidden="true" />
              {t("actionImportTxt")}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.log,.csv,.md,.json,text/plain"
              className="fr-file-input"
              onChange={handleFileInputChange}
              aria-hidden="true"
              tabIndex={-1}
            />

            <button
              type="button"
              className="fr-btn fr-btn--ghost"
              onClick={handleClear}
              disabled={isPristine}
              data-testid="fr-btn-clear"
            >
              <Eraser size={14} aria-hidden="true" />
              {t("actionClear")}
            </button>

            <ToolHelpButton toolId="find-replace" />
          </div>
        </div>

        {/* Recoverable error banner (zero height when idle) */}
        {errorBanner && (
          <div
            className="fr-feedback-bar fr-feedback-bar--error"
            role="alert"
            aria-live="polite"
            data-testid="fr-feedback-bar"
          >
            <div className="fr-feedback-main">
              <AlertCircle
                size={15}
                className="fr-feedback-icon"
                aria-hidden="true"
              />
              <span className="fr-feedback-title">
                {t("statusFailedTitle")}
              </span>
              <span className="fr-feedback-message">{errorBanner.message}</span>
            </div>
            {errorBanner.position !== undefined && (
              <div className="fr-feedback-aside">
                <span className="fr-badge fr-badge--error">
                  {t("positionBadge", { position: errorBanner.position })}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Dual-pane workspace */}
        <div className="fr-workspace">
          {/* Left pane: Original Text Input */}
          <section
            className={`fr-pane${isDragging ? " fr-pane--dragging" : ""}`}
            aria-label={t("inputTitle")}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="fr-pane-header">
              <div className="fr-pane-heading">
                <span className="fr-pane-title">{t("inputTitle")}</span>
              </div>
              <div className="fr-pane-actions">
                <button
                  type="button"
                  className={`fr-btn fr-btn--sm fr-btn--toggle${inputWrap ? " is-active" : ""}`}
                  onClick={() => setInputWrap((prev) => !prev)}
                  aria-pressed={inputWrap}
                  title={t("actionWordWrapTooltip")}
                  data-testid="fr-btn-input-wrap"
                >
                  <WrapText size={13} aria-hidden="true" />
                  {t("actionWordWrap")}
                </button>
              </div>
            </div>

            {isDragging && (
              <div className="fr-drop-overlay" aria-hidden="true">
                {t("dropHint")}
              </div>
            )}

            <textarea
              className={`fr-editor${inputWrap ? " fr-editor--wrap" : ""}`}
              value={source}
              onChange={(e) => handleSourceChange(e.target.value)}
              placeholder={t("inputPlaceholder")}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              aria-label={t("inputTitle")}
              data-testid="fr-source-input"
            />

            <div className="fr-pane-footer">
              <span data-testid="fr-input-metrics">
                {t("metricsInputFooter", {
                  lines: inputMetrics.lines.toLocaleString(),
                  chars: inputMetrics.chars.toLocaleString(),
                  bytes: formatByteSize(inputMetrics.bytes),
                })}
              </span>
            </div>
          </section>

          {/* Right pane: Read-only Replaced Output & Highlight Preview */}
          <section className="fr-pane" aria-label={t("outputTitle")}>
            <div className="fr-pane-header">
              <div className="fr-pane-heading">
                <div
                  className="fr-segmented"
                  role="tablist"
                  aria-label={t("outputTitle")}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === "result"}
                    className={`fr-segmented-btn${viewMode === "result" ? " is-active" : ""}`}
                    onClick={() => setViewMode("result")}
                    data-testid="fr-tab-result"
                  >
                    {t("viewResult")}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === "highlight"}
                    className={`fr-segmented-btn${viewMode === "highlight" ? " is-active" : ""}`}
                    onClick={() => setViewMode("highlight")}
                    data-testid="fr-tab-highlight"
                  >
                    {t("viewHighlight")}
                  </button>
                </div>

                {validResult && (
                  <span className="fr-badge" data-testid="fr-result-summary">
                    {options.replaceScope === "first" &&
                    validResult.stats.matchCount > 1
                      ? t("resultSummaryFirstBadge", {
                          replaced:
                            validResult.stats.replacedCount.toLocaleString(),
                          matches:
                            validResult.stats.matchCount.toLocaleString(),
                          lines:
                            validResult.stats.affectedLineCount.toLocaleString(),
                        })
                      : t("resultSummaryBadge", {
                          matches:
                            validResult.stats.matchCount.toLocaleString(),
                          lines:
                            validResult.stats.affectedLineCount.toLocaleString(),
                        })}
                  </span>
                )}

                {viewMode === "highlight" &&
                  validResult?.highlightTruncated && (
                    <span className="fr-badge fr-badge--warn">
                      {t("highlightTruncatedBadge", {
                        limit: MAX_HIGHLIGHT_MATCHES.toLocaleString(),
                      })}
                    </span>
                  )}
              </div>

              <div className="fr-pane-actions">
                <button
                  type="button"
                  className={`fr-btn fr-btn--sm fr-btn--toggle${outputWrap ? " is-active" : ""}`}
                  onClick={() => setOutputWrap((prev) => !prev)}
                  aria-pressed={outputWrap}
                  title={t("actionWordWrapTooltip")}
                  data-testid="fr-btn-output-wrap"
                >
                  <WrapText size={13} aria-hidden="true" />
                  {t("actionWordWrap")}
                </button>
                <button
                  type="button"
                  className="fr-btn fr-btn--sm"
                  onClick={handleApplyToInput}
                  disabled={!hasValidOutput}
                  title={t("actionApplyToInputTitle")}
                  data-testid="fr-btn-apply"
                >
                  <ArrowLeftToLine size={13} aria-hidden="true" />
                  {t("actionApplyToInput")}
                </button>
                <button
                  type="button"
                  className="fr-btn fr-btn--sm"
                  onClick={() => void handleCopyResult()}
                  disabled={!hasValidOutput}
                  data-testid="fr-btn-copy"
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
                  className="fr-btn fr-btn--sm"
                  onClick={handleDownloadTxt}
                  disabled={!hasValidOutput}
                  data-testid="fr-btn-download"
                >
                  <Download size={13} aria-hidden="true" />
                  {t("actionDownloadTxt")}
                </button>
              </div>
            </div>

            {viewMode === "result" ? (
              <textarea
                className={`fr-editor fr-editor--readonly${outputWrap ? " fr-editor--wrap" : ""}`}
                value={validResult ? validResult.output : ""}
                readOnly
                placeholder={outputPlaceholder}
                spellCheck={false}
                aria-label={t("viewResult")}
                data-testid="fr-output-result"
              />
            ) : (
              <pre
                className={`fr-highlight-view${outputWrap ? " fr-highlight-view--wrap" : ""}`}
                aria-label={t("viewHighlight")}
                data-testid="fr-output-highlight"
              >
                {highlightNodes ? (
                  highlightNodes
                ) : (
                  <span className="fr-highlight-placeholder">
                    {outputPlaceholder}
                  </span>
                )}
              </pre>
            )}

            <div className="fr-pane-footer">
              <span data-testid="fr-output-metrics">
                {validResult
                  ? t("metricsOutputFooter", {
                      lines: validResult.stats.outputLineCount.toLocaleString(),
                      replaced:
                        validResult.stats.replacedCount.toLocaleString(),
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
