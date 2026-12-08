/**
 * @file T-02 JSON Formatter / Validator / Minifier tool page (FEAT-T-02).
 *
 * Architecture & compliance:
 * - Strictly local browser execution via self-built RFC 8259 engine (`src/utils/jsonTool/`).
 * - Zero network uploads, zero logging, zero browser persistence (no localStorage/sessionStorage/IndexedDB).
 * - Content-First layout: no large visible hero heading, single-row compact toolbar,
 *   independent read-only output pane (never overwrites original input), and dedicated
 *   diagnostics/warnings area.
 * - Explicit manual triggers, immediate result invalidation on input/config change,
 *   monotonic taskId race protection, and reset-to-2-spaces Clear action.
 *
 * T-02 JSON 格式化/校验/压缩工具页面。
 */
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type SyntheticEvent,
} from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Crosshair,
  Download,
  Eraser,
  FileJson,
  Info,
  Minimize2,
  Sparkles,
  WrapText,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { PageHelpButton } from "../../components/PageHelpButton";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  JSON_TOOL_LIMITS,
  getCodePointSelectionEnd,
  positionToUtf16Offset,
  utf16OffsetToPosition,
  type JsonIndent,
  type JsonOperation,
  type JsonPosition,
  type JsonProcessResult,
} from "../../utils/jsonTool/index.ts";
import { errorCodeToI18nKey, useJsonFormatterTranslation } from "./i18n";
import { JSON_TOOL_SAMPLE } from "./sample";
import { JsonTaskController } from "./taskController";
import "./json-formatter.css";

const INITIAL_WARNING_RENDER_COUNT = 200;
const WARNING_RENDER_STEP = 500;
const AUTO_EXPAND_WARNINGS_THRESHOLD = 5;

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function measureTextStats(text: string): { lines: number; bytes: number } {
  if (text.length === 0) return { lines: 0, bytes: 0 };
  let lines = 1;
  let bytes = 0;
  for (let i = 0; i < text.length; i += 1) {
    const cu = text.charCodeAt(i);
    if (cu === 0x0d) {
      if (i + 1 < text.length && text.charCodeAt(i + 1) === 0x0a) {
        bytes += 2;
        i += 1;
      } else {
        bytes += 1;
      }
      lines += 1;
    } else if (cu === 0x0a) {
      bytes += 1;
      lines += 1;
    } else if (cu >= 0xd800 && cu <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        i += 1;
      } else {
        bytes += 3;
      }
    } else if (cu <= 0x7f) {
      bytes += 1;
    } else if (cu <= 0x7ff) {
      bytes += 2;
    } else {
      bytes += 3;
    }
  }
  return { lines, bytes };
}

export default function JsonFormatterPage() {
  const copy = useCatalogTranslation();
  const { t } = useJsonFormatterTranslation();
  const { resolvedTheme } = useTheme();

  // Strictly in-memory session state; starts empty (sample is only user-triggered).
  const [input, setInput] = useState("");
  const [cursorOffset, setCursorOffset] = useState(0);
  const [indent, setIndent] = useState<JsonIndent>(2);
  const [result, setResult] = useState<JsonProcessResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shownDupCount, setShownDupCount] = useState(
    INITIAL_WARNING_RENDER_COUNT,
  );
  const [shownSurrogateCount, setShownSurrogateCount] = useState(
    INITIAL_WARNING_RENDER_COUNT,
  );
  const [warningsExpanded, setWarningsExpanded] = useState(false);
  // Pure in-memory view preference (never persisted to storage)
  const [outputWrap, setOutputWrap] = useState(false);

  const [controller] = useState(() => new JsonTaskController());
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const indent2Ref = useRef<HTMLButtonElement | null>(null);
  const indent4Ref = useRef<HTMLButtonElement | null>(null);
  const warningsRef = useRef<HTMLElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRevokesRef = useRef<
    Map<ReturnType<typeof setTimeout>, string>
  >(new Map());
  const warningsBodyId = useId();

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

  const invalidateCurrentState = useCallback(() => {
    controller.invalidate();
    setResult(null);
    setIsProcessing(false);
    setCopied(false);
    setWarningsExpanded(false);
    setShownDupCount(INITIAL_WARNING_RENDER_COUNT);
    setShownSurrogateCount(INITIAL_WARNING_RENDER_COUNT);
  }, [controller]);

  const updateCursorOffset = useCallback((nextOffset: number) => {
    setCursorOffset((prev) => (prev === nextOffset ? prev : nextOffset));
  }, []);

  const syncCursorFromEvent = useCallback(
    (event: SyntheticEvent<HTMLTextAreaElement>) => {
      updateCursorOffset(event.currentTarget.selectionStart ?? 0);
    },
    [updateCursorOffset],
  );

  const handleInputChange = useCallback(
    (nextValue: string, nextSelectionStart: number) => {
      setInput(nextValue);
      updateCursorOffset(nextSelectionStart);
      invalidateCurrentState();
    },
    [invalidateCurrentState, updateCursorOffset],
  );

  const handleJumpToPosition = useCallback(
    (position: JsonPosition) => {
      const textarea = inputRef.current;
      if (!textarea) return;

      const start = positionToUtf16Offset(input, position);
      const end = getCodePointSelectionEnd(input, start);

      textarea.focus();
      textarea.setSelectionRange(start, end);
      updateCursorOffset(start);

      const computed = window.getComputedStyle(textarea);
      const fontSize = Number.parseFloat(computed.fontSize) || 13;
      const parsedLineHeight = Number.parseFloat(computed.lineHeight);
      const lineHeight = Number.isFinite(parsedLineHeight)
        ? parsedLineHeight
        : fontSize * 1.55;
      const paddingTop = Number.parseFloat(computed.paddingTop) || 0;
      const targetY = paddingTop + (Math.max(1, position.line) - 1) * lineHeight;
      const centeredTop = Math.max(
        0,
        targetY - textarea.clientHeight / 2 + lineHeight / 2,
      );

      if (typeof textarea.scrollTo === "function") {
        const prefersReducedMotion =
          typeof window.matchMedia === "function" &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        textarea.scrollTo({
          top: centeredTop,
          behavior: prefersReducedMotion ? "auto" : "smooth",
        });
      } else {
        textarea.scrollTop = centeredTop;
      }
    },
    [input, updateCursorOffset],
  );

  const handleIndentChange = useCallback(
    (nextIndent: JsonIndent) => {
      if (nextIndent === indent) return;
      setIndent(nextIndent);
      invalidateCurrentState();
    },
    [indent, invalidateCurrentState],
  );

  const handleIndentKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (
        event.key !== "ArrowLeft" &&
        event.key !== "ArrowRight" &&
        event.key !== "ArrowUp" &&
        event.key !== "ArrowDown"
      ) {
        return;
      }
      event.preventDefault();
      const nextIndent: JsonIndent = indent === 2 ? 4 : 2;
      handleIndentChange(nextIndent);
      const nextRef = nextIndent === 2 ? indent2Ref : indent4Ref;
      nextRef.current?.focus();
    },
    [indent, handleIndentChange],
  );

  const handleRunOperation = useCallback(
    (operation: JsonOperation) => {
      setCopied(false);
      setWarningsExpanded(false);
      setShownDupCount(INITIAL_WARNING_RENDER_COUNT);
      setShownSurrogateCount(INITIAL_WARNING_RENDER_COUNT);
      controller.submit(
        input,
        { operation, indent },
        {
          onStart: () => {
            setIsProcessing(true);
            setResult(null);
          },
          onComplete: (_taskId, nextResult) => {
            setIsProcessing(false);
            setResult(nextResult);
            if (nextResult.ok) {
              const warningCount =
                nextResult.warnings.totalDuplicateKeys +
                nextResult.warnings.totalUnpairedSurrogates;
              setWarningsExpanded(
                warningCount > 0 &&
                  warningCount <= AUTO_EXPAND_WARNINGS_THRESHOLD,
              );
            } else {
              setWarningsExpanded(false);
            }
          },
        },
      );
    },
    [controller, input, indent],
  );

  const handleJumpToWarnings = useCallback(() => {
    setWarningsExpanded(true);
    const target = warningsRef.current;
    if (!target || typeof target.scrollIntoView !== "function") return;
    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scrollTarget = () => {
      target.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "nearest",
      });
    };
    if (typeof window.requestAnimationFrame === "function") {
      window.requestAnimationFrame(scrollTarget);
    } else {
      scrollTarget();
    }
  }, []);

  const handleInputKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
      // Ignore keyboard shortcuts during IME composition.
      if (event.nativeEvent.isComposing || event.keyCode === 229) {
        return;
      }
      const isFormatShortcut =
        event.shiftKey &&
        event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        (event.key === "F" || event.key === "f" || event.code === "KeyF");
      if (isFormatShortcut) {
        event.preventDefault();
        handleRunOperation("format");
        return;
      }
      const isValidateShortcut =
        (event.ctrlKey || event.metaKey) &&
        !event.altKey &&
        !event.shiftKey &&
        event.key === "Enter";
      if (isValidateShortcut) {
        event.preventDefault();
        handleRunOperation("validate");
      }
    },
    [handleRunOperation],
  );

  const handleLoadSample = useCallback(() => {
    setInput(JSON_TOOL_SAMPLE);
    updateCursorOffset(0);
    invalidateCurrentState();
    toast.info(t("toastSampleLoaded"));
  }, [invalidateCurrentState, t, updateCursorOffset]);

  const isPristine =
    input === "" && result === null && !isProcessing && indent === 2;

  const handleClear = useCallback(() => {
    if (isPristine) return;
    setInput("");
    updateCursorOffset(0);
    setIndent(2);
    invalidateCurrentState();
    toast.info(t("toastCleared"));
  }, [invalidateCurrentState, isPristine, t, updateCursorOffset]);

  const outputText =
    result && result.ok && typeof result.output === "string"
      ? result.output
      : "";
  const hasCopyableOutput =
    result !== null && result.ok && typeof result.output === "string";

  const handleCopyResult = useCallback(async () => {
    if (!hasCopyableOutput) return;
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(outputText);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
      toast.success(t("toastCopied"));
    } catch {
      toast.error(t("toastCopyFailed"));
    }
  }, [hasCopyableOutput, outputText, t]);

  const handleDownloadResult = useCallback(() => {
    if (!hasCopyableOutput || !result || !result.ok) return;
    const filename =
      result.operation === "minify" ? "minified.json" : "formatted.json";
    try {
      if (
        typeof URL === "undefined" ||
        typeof URL.createObjectURL !== "function"
      ) {
        throw new Error("Blob URL unavailable");
      }
      const blob = new Blob([outputText], {
        type: "application/json;charset=utf-8",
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
  }, [hasCopyableOutput, outputText, result, t]);

  const deferredInput = useDeferredValue(input);
  const deferredCursorOffset = useDeferredValue(cursorOffset);
  const inputStats = useMemo(
    () => measureTextStats(deferredInput),
    [deferredInput],
  );
  const cursorPosition = useMemo(
    () => utf16OffsetToPosition(deferredInput, deferredCursorOffset),
    [deferredInput, deferredCursorOffset],
  );
  const outputStats = useMemo(() => measureTextStats(outputText), [outputText]);

  const totalWarnings =
    result && result.ok
      ? result.warnings.totalDuplicateKeys +
        result.warnings.totalUnpairedSurrogates
      : 0;
  const anyWarningsTruncated = Boolean(
    result &&
      result.ok &&
      (result.warnings.duplicateKeysTruncated ||
        result.warnings.unpairedSurrogatesTruncated),
  );
  const showFeedbackBar = isProcessing || result !== null;

  const outputBadgeLabel = useMemo(() => {
    if (!result || !result.ok) return null;
    if (result.operation === "format") {
      return t("outputModeFormatted", { indent });
    }
    if (result.operation === "minify") {
      return t("outputModeMinified");
    }
    return t("outputModeValidated");
  }, [result, indent, t]);

  const errorMessage = useMemo(() => {
    if (!result || result.ok) return "";
    const key = errorCodeToI18nKey(result.error.code);
    if (result.error.code === "INPUT_TOO_LARGE") {
      const maxSize = formatByteSize(
        result.error.maxBytes ?? JSON_TOOL_LIMITS.maxInputBytes,
      );
      return t(key, { maxSize });
    }
    return t(key);
  }, [result, t]);

  return (
    <ToolPageLayout
      title={copy.tool("json-formatter", "name")}
      description={copy.tool("json-formatter", "description")}
      className="jf-page"
    >
      <Toaster
        theme={resolvedTheme}
        position="bottom-right"
        richColors
        closeButton
      />

      <div className="jf-shell">
        {/* Compact single-row toolbar */}
        <div className="jf-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          <div className="jf-toolbar-group">
            <button
              type="button"
              className="jf-btn jf-btn--primary"
              onClick={() => handleRunOperation("format")}
              data-testid="jf-btn-format"
            >
              <Sparkles size={15} aria-hidden="true" />
              {t("actionFormat")}
            </button>
            <button
              type="button"
              className="jf-btn"
              onClick={() => handleRunOperation("validate")}
              data-testid="jf-btn-validate"
            >
              <CheckCircle2 size={15} aria-hidden="true" />
              {t("actionValidate")}
            </button>
            <button
              type="button"
              className="jf-btn"
              onClick={() => handleRunOperation("minify")}
              data-testid="jf-btn-minify"
            >
              <Minimize2 size={15} aria-hidden="true" />
              {t("actionMinify")}
            </button>

            <span className="jf-toolbar-divider" aria-hidden="true" />

            <div className="jf-indent-group">
              <span className="jf-indent-label" id="jf-indent-label">
                {t("indentLabel")}
              </span>
              <div
                className="jf-segmented"
                role="radiogroup"
                aria-labelledby="jf-indent-label"
              >
                <button
                  ref={indent2Ref}
                  type="button"
                  role="radio"
                  aria-checked={indent === 2}
                  tabIndex={indent === 2 ? 0 : -1}
                  className={`jf-segmented-btn${indent === 2 ? " is-active" : ""}`}
                  onClick={() => handleIndentChange(2)}
                  onKeyDown={handleIndentKeyDown}
                  data-testid="jf-indent-2"
                >
                  {t("indent2")}
                </button>
                <button
                  ref={indent4Ref}
                  type="button"
                  role="radio"
                  aria-checked={indent === 4}
                  tabIndex={indent === 4 ? 0 : -1}
                  className={`jf-segmented-btn${indent === 4 ? " is-active" : ""}`}
                  onClick={() => handleIndentChange(4)}
                  onKeyDown={handleIndentKeyDown}
                  data-testid="jf-indent-4"
                >
                  {t("indent4")}
                </button>
              </div>
            </div>
          </div>

          <div className="jf-toolbar-group">
            <button
              type="button"
              className="jf-btn jf-btn--ghost"
              onClick={handleLoadSample}
              data-testid="jf-btn-sample"
            >
              <FileJson size={15} aria-hidden="true" />
              {t("actionLoadSample")}
            </button>
            <button
              type="button"
              className="jf-btn jf-btn--ghost"
              onClick={handleClear}
              disabled={isPristine}
              data-testid="jf-btn-clear"
            >
              <Eraser size={15} aria-hidden="true" />
              {t("actionClear")}
            </button>
            <PageHelpButton title={t("helpTitle")} description={t("helpDesc")}>
              <p className="page-help-desc">{t("helpFeature1")}</p>
              <p className="page-help-desc">{t("helpFeature2")}</p>
              <p className="page-help-desc">{t("helpFeature3")}</p>
              <div className="jf-help-shortcuts">
                <span className="jf-help-shortcuts-title">
                  {t("helpShortcutsTitle")}
                </span>
                <span className="jf-help-shortcut-item">
                  {t("helpShortcutFormat")}
                </span>
                <span className="jf-help-shortcut-item">
                  {t("helpShortcutValidate")}
                </span>
              </div>
            </PageHelpButton>
          </div>
        </div>

        {/* Compact top feedback bar (status / error / inline BOM / warnings jump badge); zero height when idle */}
        {showFeedbackBar && (
          <div
            className={`jf-feedback-bar${
              result === null
                ? ""
                : result.ok
                  ? " jf-feedback-bar--success"
                  : " jf-feedback-bar--error"
            }`}
            role={result && !result.ok ? "alert" : "status"}
            aria-live={result && !result.ok ? undefined : "polite"}
            data-testid={
              result && !result.ok ? "jf-error" : "jf-feedback-bar"
            }
          >
            <div className="jf-feedback-main">
              {isProcessing ? (
                <>
                  <Info
                    size={15}
                    className="jf-feedback-icon"
                    aria-hidden="true"
                  />
                  <span className="jf-feedback-message">
                    {t("statusProcessing")}
                  </span>
                </>
              ) : result && result.ok ? (
                <>
                  <CheckCircle2
                    size={15}
                    className="jf-feedback-icon"
                    aria-hidden="true"
                  />
                  <span className="jf-feedback-title" data-testid="jf-status">
                    {result.operation === "validate"
                      ? t("statusValidValidate")
                      : result.operation === "format"
                        ? t("statusValidFormat", { indent })
                        : t("statusValidMinify")}
                  </span>
                </>
              ) : result ? (
                <>
                  <AlertCircle
                    size={15}
                    className="jf-feedback-icon"
                    aria-hidden="true"
                  />
                  <span className="jf-feedback-title">
                    {t("statusInvalidTitle")}
                  </span>
                  {result.error.position && (
                    <button
                      type="button"
                      className="jf-pos-btn jf-pos-btn--error"
                      onClick={() =>
                        handleJumpToPosition(result.error.position!)
                      }
                      title={t("jumpToPositionTitle")}
                      aria-label={t("jumpToPositionAria", {
                        line: result.error.position.line,
                        column: result.error.position.column,
                      })}
                      data-testid="jf-error-position"
                    >
                      <Crosshair size={12} aria-hidden="true" />
                      {t("positionLabel", {
                        line: result.error.position.line,
                        column: result.error.position.column,
                      })}
                    </button>
                  )}
                  <span className="jf-feedback-message">{errorMessage}</span>
                </>
              ) : null}
            </div>

            {(result?.bomIgnored || (result?.ok && totalWarnings > 0)) && (
              <div className="jf-feedback-aside">
                {result?.bomIgnored && (
                  <span
                    className="jf-bom-badge"
                    title={t("bomIgnoredNotice")}
                    data-testid="jf-bom-notice"
                  >
                    <Info size={13} aria-hidden="true" />
                    {t("bomIgnoredShort")}
                  </span>
                )}
                {result?.ok && totalWarnings > 0 && (
                  <button
                    type="button"
                    className="jf-warning-jump-badge"
                    onClick={handleJumpToWarnings}
                    aria-label={t("warningBadgeAria", { count: totalWarnings })}
                    data-testid="jf-warning-jump-badge"
                  >
                    <AlertTriangle size={13} aria-hidden="true" />
                    {anyWarningsTruncated
                      ? t("warningBadgeTruncated", { count: totalWarnings })
                      : t("warningBadge", { count: totalWarnings })}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Dual-pane Input / Read-only Output */}
        <div className="jf-workspace">
          <div className="jf-pane">
            <div className="jf-pane-header">
              <div className="jf-pane-heading">
                <label className="jf-pane-title" htmlFor="jf-input-editor">
                  {t("inputTitle")}
                </label>
              </div>
              <div className="jf-pane-meta-group">
                <span
                  className="jf-pane-cursor"
                  data-testid="jf-cursor-position"
                >
                  {t("cursorPosition", {
                    line: cursorPosition.line,
                    column: cursorPosition.column,
                  })}
                </span>
                <span className="jf-pane-meta" data-testid="jf-input-metrics">
                  {t("inputMetrics", {
                    lines: inputStats.lines,
                    bytes: formatByteSize(inputStats.bytes),
                  })}
                </span>
              </div>
            </div>
            <textarea
              ref={inputRef}
              id="jf-input-editor"
              className="jf-editor"
              value={input}
              onChange={(e) =>
                handleInputChange(
                  e.target.value,
                  e.currentTarget.selectionStart ?? e.target.value.length,
                )
              }
              onClick={syncCursorFromEvent}
              onKeyDown={handleInputKeyDown}
              onKeyUp={syncCursorFromEvent}
              onSelect={syncCursorFromEvent}
              placeholder={t("inputPlaceholder")}
              spellCheck={false}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              data-testid="jf-input"
            />
          </div>

          <div className="jf-pane">
            <div className="jf-pane-header">
              <div className="jf-pane-heading">
                <label className="jf-pane-title" htmlFor="jf-output-viewer">
                  {t("outputTitle")}
                </label>
                {outputBadgeLabel && (
                  <span className="jf-pane-badge">{outputBadgeLabel}</span>
                )}
              </div>
              <div className="jf-pane-actions">
                {hasCopyableOutput && (
                  <span
                    className="jf-pane-meta"
                    data-testid="jf-output-metrics"
                  >
                    {t("outputMetrics", {
                      lines: outputStats.lines,
                      bytes: formatByteSize(outputStats.bytes),
                    })}
                  </span>
                )}
                <button
                  type="button"
                  className={`jf-btn jf-btn--sm jf-btn--toggle${outputWrap ? " is-active" : ""}`}
                  aria-pressed={outputWrap}
                  title={t("actionWordWrapTooltip")}
                  onClick={() => setOutputWrap((prev) => !prev)}
                  data-testid="jf-btn-wrap"
                >
                  <WrapText size={14} aria-hidden="true" />
                  {t("actionWordWrap")}
                </button>
                <button
                  type="button"
                  className="jf-btn jf-btn--sm"
                  onClick={handleDownloadResult}
                  disabled={!hasCopyableOutput}
                  data-testid="jf-btn-download"
                >
                  <Download size={14} aria-hidden="true" />
                  {t("actionDownloadJson")}
                </button>
                <button
                  type="button"
                  className="jf-btn jf-btn--sm"
                  onClick={() => void handleCopyResult()}
                  disabled={!hasCopyableOutput}
                  data-testid="jf-btn-copy"
                >
                  {copied ? (
                    <Check size={14} aria-hidden="true" />
                  ) : (
                    <Copy size={14} aria-hidden="true" />
                  )}
                  {t("actionCopyResult")}
                </button>
              </div>
            </div>
            <textarea
              id="jf-output-viewer"
              className={`jf-editor jf-editor--readonly${outputWrap ? " jf-editor--wrap" : ""}`}
              value={outputText}
              readOnly
              placeholder={
                result && result.ok && result.operation === "validate"
                  ? t("outputPlaceholderValidated")
                  : t("outputPlaceholderEmpty")
              }
              spellCheck={false}
              data-testid="jf-output"
            />
          </div>
        </div>

        {/* Collapsible Detailed Warnings Panel (below workspace) */}
        {result && result.ok && totalWarnings > 0 && (
          <section
            ref={warningsRef}
            className="jf-warnings-card"
            aria-label={t("warningsTitle", { count: totalWarnings })}
            data-testid="jf-warnings"
          >
            <button
              type="button"
              className="jf-warnings-toggle"
              aria-expanded={warningsExpanded}
              aria-controls={warningsBodyId}
              onClick={() => setWarningsExpanded((prev) => !prev)}
              data-testid="jf-warnings-toggle"
            >
              <span className="jf-warnings-header-title">
                <AlertTriangle size={15} aria-hidden="true" />
                <span>{t("warningsTitle", { count: totalWarnings })}</span>
                {anyWarningsTruncated && (
                  <span className="jf-warnings-truncated-pill">
                    {t("warningsTruncatedBadge", {
                      limit: JSON_TOOL_LIMITS.maxDisplayedDuplicateKeyWarnings,
                    })}
                  </span>
                )}
              </span>
              <span className="jf-warnings-toggle-action">
                {warningsExpanded
                  ? t("warningsCollapse")
                  : t("warningsExpand")}
                {warningsExpanded ? (
                  <ChevronUp size={15} aria-hidden="true" />
                ) : (
                  <ChevronDown size={15} aria-hidden="true" />
                )}
              </span>
            </button>

            {warningsExpanded && (
              <div
                id={warningsBodyId}
                className="jf-warnings-body"
                data-testid="jf-warnings-body"
              >
                {result.warnings.totalDuplicateKeys > 0 && (
                  <div
                    className="jf-warnings-section"
                    data-testid="jf-duplicate-warnings"
                  >
                    <div className="jf-warnings-section-title">
                      {t("warningsDuplicateSection", {
                        total: result.warnings.totalDuplicateKeys,
                      })}
                    </div>
                    {result.warnings.duplicateKeysTruncated && (
                      <div
                        className="jf-warnings-truncated"
                        data-testid="jf-duplicate-truncated"
                      >
                        {t("warningsTruncatedNotice", {
                          limit:
                            JSON_TOOL_LIMITS.maxDisplayedDuplicateKeyWarnings,
                          total: result.warnings.totalDuplicateKeys,
                        })}
                      </div>
                    )}
                    <ul className="jf-warnings-list">
                      {result.warnings.duplicateKeys
                        .slice(0, shownDupCount)
                        .map((warning, idx) => (
                          <li
                            key={`dup-${warning.duplicatePosition.line}-${warning.duplicatePosition.column}-${idx}`}
                            className="jf-warning-item"
                          >
                            <span className="jf-warning-occurrence">
                              {t("warningDuplicateOccurrence", {
                                occurrence: warning.occurrence,
                              })}
                            </span>
                            <span className="jf-warning-label">
                              {t("warningDuplicateFirstLabel")}
                            </span>
                            <button
                              type="button"
                              className="jf-pos-btn jf-pos-btn--warn"
                              onClick={() =>
                                handleJumpToPosition(warning.firstPosition)
                              }
                              title={t("jumpToPositionTitle")}
                              aria-label={t("jumpToPositionAria", {
                                line: warning.firstPosition.line,
                                column: warning.firstPosition.column,
                              })}
                              data-testid="jf-dup-first-pos"
                            >
                              <Crosshair size={12} aria-hidden="true" />
                              {t("positionLabel", {
                                line: warning.firstPosition.line,
                                column: warning.firstPosition.column,
                              })}
                            </button>
                            <span className="jf-warning-label">
                              {t("warningDuplicateCurrentLabel")}
                            </span>
                            <button
                              type="button"
                              className="jf-pos-btn jf-pos-btn--warn"
                              onClick={() =>
                                handleJumpToPosition(warning.duplicatePosition)
                              }
                              title={t("jumpToPositionTitle")}
                              aria-label={t("jumpToPositionAria", {
                                line: warning.duplicatePosition.line,
                                column: warning.duplicatePosition.column,
                              })}
                              data-testid="jf-dup-current-pos"
                            >
                              <Crosshair size={12} aria-hidden="true" />
                              {t("positionLabel", {
                                line: warning.duplicatePosition.line,
                                column: warning.duplicatePosition.column,
                              })}
                            </button>
                            <span className="jf-warning-note">
                              {t("warningDuplicatePreservedNote")}
                            </span>
                          </li>
                        ))}
                    </ul>
                    {shownDupCount < result.warnings.duplicateKeys.length && (
                      <button
                        type="button"
                        className="jf-btn jf-btn--sm jf-warnings-more"
                        onClick={() =>
                          setShownDupCount((c) => c + WARNING_RENDER_STEP)
                        }
                      >
                        {t("warningsShowMore", {
                          shown: Math.min(
                            shownDupCount,
                            result.warnings.duplicateKeys.length,
                          ),
                          available: result.warnings.duplicateKeys.length,
                        })}
                      </button>
                    )}
                  </div>
                )}

                {result.warnings.totalUnpairedSurrogates > 0 && (
                  <div
                    className="jf-warnings-section"
                    data-testid="jf-surrogate-warnings"
                  >
                    <div className="jf-warnings-section-title">
                      {t("warningsSurrogateSection", {
                        total: result.warnings.totalUnpairedSurrogates,
                      })}
                    </div>
                    {result.warnings.unpairedSurrogatesTruncated && (
                      <div className="jf-warnings-truncated">
                        {t("warningsTruncatedNotice", {
                          limit: JSON_TOOL_LIMITS.maxDisplayedSurrogateWarnings,
                          total: result.warnings.totalUnpairedSurrogates,
                        })}
                      </div>
                    )}
                    <ul className="jf-warnings-list">
                      {result.warnings.unpairedSurrogates
                        .slice(0, shownSurrogateCount)
                        .map((warning, idx) => (
                          <li
                            key={`sur-${warning.position.line}-${warning.position.column}-${idx}`}
                            className="jf-warning-item"
                          >
                            <span className="jf-warning-label">
                              {t("warningSurrogatePrefix")}
                            </span>
                            <button
                              type="button"
                              className="jf-pos-btn jf-pos-btn--warn"
                              onClick={() =>
                                handleJumpToPosition(warning.position)
                              }
                              title={t("jumpToPositionTitle")}
                              aria-label={t("jumpToPositionAria", {
                                line: warning.position.line,
                                column: warning.position.column,
                              })}
                              data-testid="jf-surrogate-pos"
                            >
                              <Crosshair size={12} aria-hidden="true" />
                              {t("positionLabel", {
                                line: warning.position.line,
                                column: warning.position.column,
                              })}
                            </button>
                            <span className="jf-warning-note">
                              {t("warningSurrogateNote")}
                            </span>
                          </li>
                        ))}
                    </ul>
                    {shownSurrogateCount <
                      result.warnings.unpairedSurrogates.length && (
                      <button
                        type="button"
                        className="jf-btn jf-btn--sm jf-warnings-more"
                        onClick={() =>
                          setShownSurrogateCount((c) => c + WARNING_RENDER_STEP)
                        }
                      >
                        {t("warningsShowMore", {
                          shown: Math.min(
                            shownSurrogateCount,
                            result.warnings.unpairedSurrogates.length,
                          ),
                          available: result.warnings.unpairedSurrogates.length,
                        })}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </div>
    </ToolPageLayout>
  );
}
