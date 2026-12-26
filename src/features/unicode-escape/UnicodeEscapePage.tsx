/**
 * @file T-34 Unicode Escape / Unescape tool page (FEAT-T-34).
 *
 * Architecture & compliance:
 * - Pure local browser execution via `src/utils/unicodeEscape/`.
 * - Zero uploads, zero console.log of input/output, zero localStorage / sessionStorage /
 *   IndexedDB writes.
 * - Content-First layout: no large visual hero heading, single-row compact toolbar,
 *   fixed font-weight controls for 0px shift, independent read-only output pane with
 *   `scrollbar-gutter: stable`, and dedicated status/error banner.
 * - Explicit manual triggers (`Escape` / `Unescape`), immediate invalidation on input or
 *   option change, monotonic `taskId` race protection, `Ctrl/Cmd + Enter` shortcut
 *   (IME-safe), and always-available Clear action on error states.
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
  AlertTriangle,
  ArrowRightLeft,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  Eraser,
  FileCode2,
  Info,
  RotateCcw,
  Upload,
  WrapText,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  DEFAULT_UNICODE_ESCAPE_OPTIONS,
  UNICODE_ESCAPE_LIMITS,
  computeUnicodeInputMetrics,
  escapeUnicode,
  unescapeUnicode,
  type UnicodeDirection,
  type UnicodeErrorCode,
  type UnicodeEscapeFormat,
  type UnicodeEscapeOutcome,
  type UnicodeEscapeScope,
  type UnicodeHexCase,
} from "../../utils/unicodeEscape/index.ts";
import { errorCodeToI18nKey, useUnicodeEscapeTranslation } from "./i18n";
import { UNICODE_ESCAPE_SAMPLE } from "./sample";
import { UnicodeTaskController } from "./taskController";
import "./unicode-escape.css";

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatByteDelta(inputBytes: number, outputBytes: number): string {
  const diff = outputBytes - inputBytes;
  if (diff === 0) return "±0 B";
  const sign = diff > 0 ? "+" : "-";
  return `${sign}${formatByteSize(Math.abs(diff))}`;
}

export default function UnicodeEscapePage() {
  const copy = useCatalogTranslation();
  const { t } = useUnicodeEscapeTranslation();
  const { resolvedTheme } = useTheme();

  // Strictly in-memory state; starts clean/empty (sample is only user-triggered).
  const [input, setInput] = useState("");
  const [format, setFormat] = useState<UnicodeEscapeFormat>(
    DEFAULT_UNICODE_ESCAPE_OPTIONS.format,
  );
  const [scope, setScope] = useState<UnicodeEscapeScope>(
    DEFAULT_UNICODE_ESCAPE_OPTIONS.scope,
  );
  const [hexCase, setHexCase] = useState<UnicodeHexCase>(
    DEFAULT_UNICODE_ESCAPE_OPTIONS.hexCase,
  );
  const [lastDirection, setLastDirection] =
    useState<UnicodeDirection>("escape");

  // Pure in-memory view preferences
  const [inputWrap, setInputWrap] = useState(true);
  const [outputWrap, setOutputWrap] = useState(true);
  const [isDragging, setIsDragging] = useState(false);

  // Task & result state
  const [outcome, setOutcome] = useState<UnicodeEscapeOutcome | null>(null);
  const [fileError, setFileError] = useState<{
    code: UnicodeErrorCode | "FILE_READ_FAILED";
    maxBytes?: number;
  } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [copiedResult, setCopiedResult] = useState(false);

  const [controller] = useState(() => new UnicodeTaskController());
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

  const invalidateResult = useCallback(() => {
    controller.invalidate();
    setOutcome(null);
    setFileError(null);
    setIsProcessing(false);
    setCopiedResult(false);
  }, [controller]);

  // --- Input & Option Handlers (immediately clear stale output & status) ---
  const handleInputChange = useCallback(
    (nextValue: string) => {
      setInput(nextValue);
      invalidateResult();
    },
    [invalidateResult],
  );

  const handleFormatChange = useCallback(
    (nextFormat: UnicodeEscapeFormat) => {
      if (nextFormat === format) return;
      setFormat(nextFormat);
      invalidateResult();
    },
    [format, invalidateResult],
  );

  const handleScopeChange = useCallback(
    (nextScope: UnicodeEscapeScope) => {
      if (nextScope === scope) return;
      setScope(nextScope);
      invalidateResult();
    },
    [invalidateResult, scope],
  );

  const handleHexCaseChange = useCallback(
    (nextCase: UnicodeHexCase) => {
      if (nextCase === hexCase) return;
      setHexCase(nextCase);
      invalidateResult();
    },
    [hexCase, invalidateResult],
  );

  // --- Explicit Manual Operations ---
  const runOperation = useCallback(
    (direction: UnicodeDirection) => {
      setLastDirection(direction);
      setCopiedResult(false);
      setFileError(null);

      const snapshot = input;
      const opts = { format, scope, hexCase };
      const runner =
        direction === "escape"
          ? () => escapeUnicode(snapshot, opts)
          : () => unescapeUnicode(snapshot, opts);

      controller.submitSync(runner, {
        onStart: () => {
          setIsProcessing(true);
          setOutcome(null);
        },
        onComplete: (_taskId, data) => {
          setIsProcessing(false);
          setOutcome(data);
        },
      });
    },
    [controller, format, hexCase, input, scope],
  );

  const handleEscape = useCallback(
    () => runOperation("escape"),
    [runOperation],
  );
  const handleUnescape = useCallback(
    () => runOperation("unescape"),
    [runOperation],
  );

  const handleEditorKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.nativeEvent.isComposing || e.keyCode === 229) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        runOperation(lastDirection);
      }
    },
    [lastDirection, runOperation],
  );

  // --- Local .txt File Import (Pure In-Memory FileReader) ---
  const readLocalTextFile = useCallback(
    (file: File) => {
      invalidateResult();
      if (file.size > UNICODE_ESCAPE_LIMITS.maxInputBytes) {
        setFileError({
          code: "INPUT_TOO_LARGE",
          maxBytes: UNICODE_ESCAPE_LIMITS.maxInputBytes,
        });
        return;
      }

      if (typeof FileReader === "undefined") {
        setFileError({ code: "CAPABILITY_UNAVAILABLE" });
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== "string") {
          setFileError({ code: "FILE_READ_FAILED" });
          return;
        }
        setInput(reader.result);
        invalidateResult();
        toast.info(t("toastFileLoaded"));
      };
      reader.onerror = () => {
        setFileError({ code: "FILE_READ_FAILED" });
      };
      reader.readAsText(file, "utf-8");
    },
    [invalidateResult, t],
  );

  const handleFileInputChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (file) {
        readLocalTextFile(file);
      }
    },
    [readLocalTextFile],
  );

  const handleDragOver = useCallback((e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsDragging(false);
    }
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      const file = e.dataTransfer?.files?.[0];
      if (file) {
        readLocalTextFile(file);
      }
    },
    [readLocalTextFile],
  );

  // --- Derived Outputs ---
  const validOutput = useMemo(() => {
    if (outcome?.ok) {
      return outcome.output;
    }
    return null;
  }, [outcome]);

  const hasValidOutput = validOutput !== null;

  const handleSwap = useCallback(() => {
    if (validOutput === null) return;
    setInput(validOutput);
    invalidateResult();
    toast.info(t("toastSwapped"));
  }, [invalidateResult, t, validOutput]);

  const handleLoadSample = useCallback(() => {
    setInput(UNICODE_ESCAPE_SAMPLE);
    invalidateResult();
    toast.info(t("toastSampleLoaded"));
  }, [invalidateResult, t]);

  const isPristine =
    input === "" &&
    outcome === null &&
    fileError === null &&
    !isProcessing &&
    format === DEFAULT_UNICODE_ESCAPE_OPTIONS.format &&
    scope === DEFAULT_UNICODE_ESCAPE_OPTIONS.scope &&
    hexCase === DEFAULT_UNICODE_ESCAPE_OPTIONS.hexCase &&
    lastDirection === "escape";

  const handleClear = useCallback(() => {
    if (isPristine) return;
    setInput("");
    setFormat(DEFAULT_UNICODE_ESCAPE_OPTIONS.format);
    setScope(DEFAULT_UNICODE_ESCAPE_OPTIONS.scope);
    setHexCase(DEFAULT_UNICODE_ESCAPE_OPTIONS.hexCase);
    setLastDirection("escape");
    invalidateResult();
    toast.info(t("toastCleared"));
  }, [invalidateResult, isPristine, t]);

  const handleCopyResult = useCallback(async () => {
    if (validOutput === null) return;
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(validOutput);
      setCopiedResult(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedResult(false), 1800);
      toast.success(t("toastCopied"));
    } catch {
      toast.error(t("toastCopyFailed"));
    }
  }, [t, validOutput]);

  const handleDownloadTxt = useCallback(() => {
    if (validOutput === null) return;
    const filename =
      outcome?.ok && outcome.direction === "unescape"
        ? "unicode-unescaped.txt"
        : "unicode-escaped.txt";
    try {
      if (
        typeof URL === "undefined" ||
        typeof URL.createObjectURL !== "function"
      ) {
        throw new Error("Blob URL unavailable");
      }
      const blob = new Blob([validOutput], {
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
  }, [outcome, t, validOutput]);

  // --- Deferred Input Metrics ---
  const deferredInput = useDeferredValue(input);
  const inputMetrics = useMemo(
    () => computeUnicodeInputMetrics(deferredInput),
    [deferredInput],
  );

  const outputMetricsText = useMemo(() => {
    if (!outcome?.ok) return "";
    return t("metricsOutputDelta", {
      units: outcome.outputUnits,
      codePoints: outcome.outputCodePoints,
      bytes: formatByteSize(outcome.outputBytes),
      delta: formatByteDelta(outcome.inputBytes, outcome.outputBytes),
    });
  }, [outcome, t]);

  // --- Feedback Bar Rendering ---
  const showFeedbackBar =
    isProcessing || outcome !== null || fileError !== null;

  const formatDisplayLabel = useCallback(
    (fmt: UnicodeEscapeFormat): string => {
      if (fmt === "es6-brace") return t("formatEs6Brace");
      if (fmt === "python-u8") return t("formatPythonU8");
      if (fmt === "codepoint") return t("formatCodepoint");
      return t("formatJsU4");
    },
    [t],
  );

  const feedbackMeta = useMemo(() => {
    if (isProcessing) {
      return {
        tone: "info" as const,
        title: "",
        message: t("statusProcessing"),
        line: undefined as number | undefined,
        column: undefined as number | undefined,
        hasControlWarning: false,
      };
    }

    if (fileError) {
      const key = errorCodeToI18nKey(fileError.code);
      const maxSize =
        fileError.code === "INPUT_TOO_LARGE"
          ? formatByteSize(
              fileError.maxBytes ?? UNICODE_ESCAPE_LIMITS.maxInputBytes,
            )
          : undefined;
      return {
        tone: "error" as const,
        title: t("statusFailedTitle"),
        message: maxSize ? t(key, { maxSize }) : t(key),
        line: undefined,
        column: undefined,
        hasControlWarning: false,
      };
    }

    if (!outcome) return null;

    if (!outcome.ok) {
      const err = outcome.error;
      const key = errorCodeToI18nKey(err.code);
      const maxSize =
        err.code === "INPUT_TOO_LARGE"
          ? formatByteSize(err.maxBytes ?? UNICODE_ESCAPE_LIMITS.maxInputBytes)
          : undefined;
      return {
        tone: "error" as const,
        title: t("statusFailedTitle"),
        message: maxSize ? t(key, { maxSize }) : t(key),
        line: err.line,
        column: err.column,
        hasControlWarning: false,
      };
    }

    return {
      tone: "success" as const,
      title:
        outcome.direction === "escape"
          ? t("statusEscaped", {
              format: formatDisplayLabel(outcome.format),
              count: outcome.transformedCount,
            })
          : t("statusUnescaped", {
              format: formatDisplayLabel(outcome.format),
              count: outcome.transformedCount,
            }),
      message: "",
      line: undefined,
      column: undefined,
      hasControlWarning: outcome.warnings.includes("CONTAINS_CONTROL_CHARS"),
    };
  }, [fileError, formatDisplayLabel, isProcessing, outcome, t]);

  return (
    <ToolPageLayout
      title={copy.tool("unicode-escape", "name")}
      description={copy.tool("unicode-escape", "description")}
      className="ue-page"
    >
      <Toaster
        theme={resolvedTheme}
        position="bottom-right"
        richColors
        closeButton
      />

      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,text/plain"
        className="ue-hidden-input"
        onChange={handleFileInputChange}
        aria-hidden="true"
        tabIndex={-1}
        data-testid="ue-file-input"
      />

      <div className="ue-shell">
        {/* Single-row compact toolbar */}
        <div className="ue-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          <div className="ue-toolbar-group">
            <button
              type="button"
              className={`ue-btn${lastDirection === "escape" ? " ue-btn--primary" : ""}`}
              onClick={handleEscape}
              data-testid="ue-btn-escape"
            >
              <Code2 size={14} aria-hidden="true" />
              {t("actionEscape")}
            </button>
            <button
              type="button"
              className={`ue-btn${lastDirection === "unescape" ? " ue-btn--primary" : ""}`}
              onClick={handleUnescape}
              data-testid="ue-btn-unescape"
            >
              <RotateCcw size={14} aria-hidden="true" />
              {t("actionUnescape")}
            </button>
            <button
              type="button"
              className="ue-btn"
              onClick={handleSwap}
              disabled={!hasValidOutput}
              title={t("actionSwapTitle")}
              data-testid="ue-btn-swap"
            >
              <ArrowRightLeft size={14} aria-hidden="true" />
              {t("actionSwap")}
            </button>
            <button
              type="button"
              className="ue-btn ue-btn--ghost"
              onClick={handleClear}
              disabled={isPristine}
              data-testid="ue-btn-clear"
            >
              <Eraser size={14} aria-hidden="true" />
              {t("actionClear")}
            </button>

            <span className="ue-toolbar-divider" aria-hidden="true" />

            {/* Format selector */}
            <div className="ue-select-wrap">
              <select
                className="ue-select ue-select--mono"
                value={format}
                onChange={(e) =>
                  handleFormatChange(e.target.value as UnicodeEscapeFormat)
                }
                aria-label={t("formatLabel")}
                data-testid="ue-select-format"
              >
                <option value="js-u4">{t("formatJsU4")}</option>
                <option value="es6-brace">{t("formatEs6Brace")}</option>
                <option value="python-u8">{t("formatPythonU8")}</option>
                <option value="codepoint">{t("formatCodepoint")}</option>
              </select>
            </div>

            {/* Scope selector */}
            <div className="ue-select-wrap">
              <select
                className="ue-select"
                value={scope}
                onChange={(e) =>
                  handleScopeChange(e.target.value as UnicodeEscapeScope)
                }
                aria-label={t("scopeLabel")}
                data-testid="ue-select-scope"
              >
                <option value="non-ascii">{t("scopeNonAscii")}</option>
                <option value="non-ascii-and-control">
                  {t("scopeNonAsciiControl")}
                </option>
                <option value="all">{t("scopeAll")}</option>
              </select>
            </div>

            {/* Hex case toggle */}
            <div
              className="ue-segmented"
              role="radiogroup"
              aria-label={t("hexCaseLabel")}
            >
              <button
                type="button"
                role="radio"
                aria-checked={hexCase === "upper"}
                className={`ue-segmented-btn${hexCase === "upper" ? " is-active" : ""}`}
                onClick={() => handleHexCaseChange("upper")}
                data-testid="ue-case-upper"
              >
                {t("hexCaseUpper")}
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={hexCase === "lower"}
                className={`ue-segmented-btn${hexCase === "lower" ? " is-active" : ""}`}
                onClick={() => handleHexCaseChange("lower")}
                data-testid="ue-case-lower"
              >
                {t("hexCaseLower")}
              </button>
            </div>
          </div>

          <div className="ue-toolbar-group">
            <button
              type="button"
              className="ue-btn ue-btn--ghost"
              onClick={handleLoadSample}
              data-testid="ue-btn-sample"
            >
              <FileCode2 size={14} aria-hidden="true" />
              {t("actionLoadSample")}
            </button>
            <button
              type="button"
              className="ue-btn ue-btn--ghost"
              onClick={() => fileInputRef.current?.click()}
              data-testid="ue-btn-import"
            >
              <Upload size={14} aria-hidden="true" />
              {t("actionImportTxt")}
            </button>

            <ToolHelpButton toolId="unicode-escape" />
          </div>
        </div>

        {/* Dedicated status / error banner (zero height when idle) */}
        {showFeedbackBar && feedbackMeta && (
          <div
            className={`ue-feedback-bar ue-feedback-bar--${feedbackMeta.tone}`}
            role={feedbackMeta.tone === "error" ? "alert" : "status"}
            aria-live="polite"
            data-testid="ue-feedback-bar"
          >
            <div className="ue-feedback-main">
              {feedbackMeta.tone === "success" ? (
                <CheckCircle2
                  size={15}
                  className="ue-feedback-icon"
                  aria-hidden="true"
                />
              ) : feedbackMeta.tone === "error" ? (
                <AlertCircle
                  size={15}
                  className="ue-feedback-icon"
                  aria-hidden="true"
                />
              ) : (
                <Info
                  size={15}
                  className="ue-feedback-icon"
                  aria-hidden="true"
                />
              )}

              {feedbackMeta.title && (
                <span className="ue-feedback-title">{feedbackMeta.title}</span>
              )}
              {feedbackMeta.message && (
                <span className="ue-feedback-message">
                  {feedbackMeta.message}
                </span>
              )}
            </div>

            <div className="ue-feedback-aside">
              {feedbackMeta.line !== undefined &&
                feedbackMeta.column !== undefined && (
                  <span
                    className="ue-badge ue-badge--pos"
                    data-testid="ue-error-location"
                  >
                    {t("locationBadge", {
                      line: feedbackMeta.line,
                      column: feedbackMeta.column,
                    })}
                  </span>
                )}
              {feedbackMeta.hasControlWarning && (
                <span
                  className="ue-badge ue-badge--warn"
                  data-testid="ue-control-warning"
                >
                  <AlertTriangle size={12} aria-hidden="true" />
                  {t("controlCharsWarning")}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Dual-pane workspace */}
        <div className="ue-workspace">
          {/* Left pane: Raw Input */}
          <section
            className={`ue-pane${isDragging ? " is-dragging" : ""}`}
            aria-label={t("inputTitle")}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {isDragging && (
              <div className="ue-drop-overlay">{t("dropOverlay")}</div>
            )}
            <div className="ue-pane-header">
              <div className="ue-pane-heading">
                <span className="ue-pane-title">{t("inputTitle")}</span>
              </div>
              <div className="ue-pane-actions">
                <button
                  type="button"
                  className={`ue-btn ue-btn--sm ue-btn--toggle${inputWrap ? " is-active" : ""}`}
                  onClick={() => setInputWrap((prev) => !prev)}
                  aria-pressed={inputWrap}
                  title={t("actionWordWrapTooltip")}
                  data-testid="ue-btn-input-wrap"
                >
                  <WrapText size={13} aria-hidden="true" />
                  {t("actionWordWrap")}
                </button>
              </div>
            </div>
            <textarea
              className={`ue-editor${inputWrap ? " ue-editor--wrap" : ""}`}
              value={input}
              onChange={(e) => handleInputChange(e.target.value)}
              onKeyDown={handleEditorKeyDown}
              placeholder={t("inputPlaceholder")}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              aria-label={t("inputTitle")}
              data-testid="ue-input"
            />
            <div className="ue-pane-footer">
              <span>
                {t("metricsDetail", {
                  units: inputMetrics.units,
                  codePoints: inputMetrics.codePoints,
                  bytes: formatByteSize(inputMetrics.bytes),
                })}
              </span>
            </div>
          </section>

          {/* Right pane: Read-only Result */}
          <section className="ue-pane" aria-label={t("outputTitle")}>
            <div className="ue-pane-header">
              <div className="ue-pane-heading">
                <span className="ue-pane-title">{t("outputTitle")}</span>
              </div>
              <div className="ue-pane-actions">
                <button
                  type="button"
                  className={`ue-btn ue-btn--sm ue-btn--toggle${outputWrap ? " is-active" : ""}`}
                  onClick={() => setOutputWrap((prev) => !prev)}
                  aria-pressed={outputWrap}
                  title={t("actionWordWrapTooltip")}
                  data-testid="ue-btn-output-wrap"
                >
                  <WrapText size={13} aria-hidden="true" />
                  {t("actionWordWrap")}
                </button>
                <button
                  type="button"
                  className="ue-btn ue-btn--sm"
                  onClick={() => void handleCopyResult()}
                  disabled={!hasValidOutput}
                  data-testid="ue-btn-copy"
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
                  className="ue-btn ue-btn--sm"
                  onClick={handleDownloadTxt}
                  disabled={!hasValidOutput}
                  data-testid="ue-btn-download"
                >
                  <Download size={13} aria-hidden="true" />
                  {t("actionDownloadTxt")}
                </button>
              </div>
            </div>
            <textarea
              className={`ue-editor ue-editor--readonly${outputWrap ? " ue-editor--wrap" : ""}`}
              value={validOutput ?? ""}
              readOnly
              placeholder={t("outputPlaceholderEmpty")}
              spellCheck={false}
              aria-label={t("outputTitle")}
              data-testid="ue-output"
            />
            <div className="ue-pane-footer">
              <span>{outputMetricsText || "—"}</span>
            </div>
          </section>
        </div>
      </div>
    </ToolPageLayout>
  );
}
