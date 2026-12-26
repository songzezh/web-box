/**
 * @file T-01 Text Statistics & Case Converter tool page (FEAT-T-01).
 *
 * Architecture & compliance:
 * - Pure local browser execution via `src/utils/textTool/` (`stats.ts`, `caseConverter.ts`).
 * - Zero uploads, zero console.log of input/output, zero localStorage / sessionStorage /
 *   IndexedDB writes.
 * - Content-First layout: no large visual hero heading, single-row compact toolbar,
 *   tabular-nums real-time statistics strip with `useDeferredValue(input)` for jank-free
 *   typing on large text, dual-pane input/read-only output workspace, and Sticky Footer safety.
 * - Explicit conversion trigger, immediate invalidation on input/mode change,
 *   monotonic taskId race protection, and always-available Clear action on error states.
 */
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  AlertCircle,
  ArrowLeftToLine,
  CaseSensitive,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eraser,
  FileCode2,
  Info,
  WrapText,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  DEFAULT_TEXT_CASE_MODE,
  TEXT_CASE_MODES,
  TEXT_TOOL_LIMITS,
  computeTextStats,
  convertTextCase,
  type TextCaseMode,
  type TextCaseOutcome,
} from "../../utils/textTool/index.ts";
import {
  errorCodeToI18nKey,
  modeToI18nKey,
  useTextStatisticsTranslation,
} from "./i18n";
import { TEXT_TOOL_SAMPLE } from "./sample";
import { TextTaskController } from "./taskController";
import "./text-statistics.css";

const BASIC_MODES = TEXT_CASE_MODES.filter((m) => m.group === "basic");
const NAMING_MODES = TEXT_CASE_MODES.filter((m) => m.group === "naming");

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatCharDelta(inputChars: number, outputChars: number): string {
  const diff = outputChars - inputChars;
  if (diff === 0) return "±0";
  return diff > 0 ? `+${diff}` : `${diff}`;
}

function formatDuration(seconds: number, isZh: boolean): string {
  if (seconds <= 0) return isZh ? "0 秒" : "0s";
  if (seconds < 60) return isZh ? `${seconds} 秒` : `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  if (rem === 0) return isZh ? `${mins} 分钟` : `${mins}m`;
  return isZh ? `${mins} 分 ${rem} 秒` : `${mins}m ${rem}s`;
}

export default function TextStatisticsPage() {
  const copy = useCatalogTranslation();
  const { t, isZh } = useTextStatisticsTranslation();
  const { resolvedTheme } = useTheme();

  // Strictly in-memory state; starts clean/empty (sample is only user-triggered).
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<TextCaseMode>(DEFAULT_TEXT_CASE_MODE);

  // Pure in-memory view toggles
  const [inputWrap, setInputWrap] = useState(true);
  const [outputWrap, setOutputWrap] = useState(true);

  // Task & conversion result state
  const [conversionOutcome, setConversionOutcome] =
    useState<TextCaseOutcome | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [copiedResult, setCopiedResult] = useState(false);

  const [controller] = useState(() => new TextTaskController());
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
    setConversionOutcome(null);
    setIsProcessing(false);
    setCopiedResult(false);
  }, [controller]);

  // --- Deferred Real-time Statistics (prevents input jank on large text) ---
  const deferredInput = useDeferredValue(input);
  const statsOutcome = useMemo(
    () => computeTextStats(deferredInput),
    [deferredInput],
  );

  const liveStats = statsOutcome.ok ? statsOutcome.stats : null;
  const statsError = statsOutcome.ok ? null : statsOutcome.error;

  // --- Input / Mode Handlers ---
  const handleInputChange = useCallback(
    (nextValue: string) => {
      setInput(nextValue);
      invalidateResult();
    },
    [invalidateResult],
  );

  const handleModeChange = useCallback(
    (nextMode: TextCaseMode) => {
      if (nextMode === mode) return;
      setMode(nextMode);
      invalidateResult();
    },
    [invalidateResult, mode],
  );

  // --- Explicit Conversion Execution ---
  const handleConvert = useCallback(() => {
    setCopiedResult(false);
    const snapshot = input;
    const selectedMode = mode;
    controller.submitSync(() => convertTextCase(snapshot, selectedMode), {
      onStart: () => {
        setIsProcessing(true);
        setConversionOutcome(null);
      },
      onComplete: (_taskId, result) => {
        setIsProcessing(false);
        setConversionOutcome(result);
      },
    });
  }, [controller, input, mode]);

  const handleInputKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.nativeEvent.isComposing) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        handleConvert();
      }
    },
    [handleConvert],
  );

  // --- Derived Output ---
  const validOutput = useMemo(() => {
    if (conversionOutcome?.ok) {
      return conversionOutcome.output;
    }
    return null;
  }, [conversionOutcome]);

  const hasValidOutput = validOutput !== null;

  const handleApplyToInput = useCallback(() => {
    if (validOutput === null) return;
    setInput(validOutput);
    invalidateResult();
    toast.info(t("toastAppliedToInput"));
  }, [invalidateResult, t, validOutput]);

  const handleLoadSample = useCallback(() => {
    setInput(TEXT_TOOL_SAMPLE);
    invalidateResult();
    toast.info(t("toastSampleLoaded"));
  }, [invalidateResult, t]);

  const isPristine =
    input === "" &&
    conversionOutcome === null &&
    !isProcessing &&
    mode === DEFAULT_TEXT_CASE_MODE;

  const handleClear = useCallback(() => {
    // Always available whenever any input, error, result, or non-default mode exists.
    if (isPristine) return;
    setInput("");
    setMode(DEFAULT_TEXT_CASE_MODE);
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
    if (validOutput === null || !conversionOutcome?.ok) return;
    const filename = `text-${conversionOutcome.mode}.txt`;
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
  }, [conversionOutcome, t, validOutput]);

  // --- Status / Error Banner ---
  const activeError = useMemo(() => {
    if (conversionOutcome && !conversionOutcome.ok) {
      return conversionOutcome.error;
    }
    return statsError;
  }, [conversionOutcome, statsError]);

  const feedbackMeta = useMemo(() => {
    if (isProcessing) {
      return {
        tone: "info" as const,
        title: "",
        message: t("statusProcessing"),
        position: undefined as number | undefined,
      };
    }
    if (activeError) {
      const key = errorCodeToI18nKey(activeError.code);
      const maxSize =
        activeError.code === "INPUT_TOO_LARGE"
          ? formatByteSize(
              activeError.maxBytes ?? TEXT_TOOL_LIMITS.maxInputBytes,
            )
          : undefined;
      return {
        tone: "error" as const,
        title: t("statusFailedTitle"),
        message: maxSize ? t(key, { maxSize }) : t(key),
        position: activeError.position,
      };
    }
    if (conversionOutcome?.ok) {
      return {
        tone: "success" as const,
        title: t("statusConverted", {
          mode: t(modeToI18nKey(conversionOutcome.mode)),
        }),
        message: "",
        position: undefined,
      };
    }
    return null;
  }, [activeError, conversionOutcome, isProcessing, t]);

  const outputFooterText = useMemo(() => {
    if (!conversionOutcome?.ok) return t("metricsIdle");
    return t("metricsOutputFooter", {
      chars: conversionOutcome.outputChars.toLocaleString(),
      bytes: formatByteSize(conversionOutcome.outputBytes),
      delta: formatCharDelta(
        conversionOutcome.inputChars,
        conversionOutcome.outputChars,
      ),
    });
  }, [conversionOutcome, t]);

  const formatNum = (val: number | undefined) =>
    val === undefined ? "—" : val.toLocaleString();

  return (
    <ToolPageLayout
      title={copy.tool("text-statistics", "name")}
      description={copy.tool("text-statistics", "description")}
      className="ts-page"
    >
      <Toaster
        theme={resolvedTheme}
        position="bottom-right"
        richColors
        closeButton
      />

      <div className="ts-shell">
        {/* Single-row compact toolbar */}
        <div className="ts-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          <div className="ts-toolbar-group">
            <label className="ts-select-wrap" htmlFor="ts-case-mode">
              <span className="ts-select-label">{t("modeSelectLabel")}</span>
              <select
                id="ts-case-mode"
                className="ts-select"
                value={mode}
                onChange={(e) =>
                  handleModeChange(e.target.value as TextCaseMode)
                }
                data-testid="ts-mode-select"
              >
                <optgroup label={t("groupBasic")}>
                  {BASIC_MODES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {t(modeToI18nKey(m.id))}
                    </option>
                  ))}
                </optgroup>
                <optgroup label={t("groupNaming")}>
                  {NAMING_MODES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {t(modeToI18nKey(m.id))}
                    </option>
                  ))}
                </optgroup>
              </select>
            </label>

            <button
              type="button"
              className="ts-btn ts-btn--primary"
              onClick={handleConvert}
              data-testid="ts-btn-convert"
            >
              <CaseSensitive size={15} aria-hidden="true" />
              {t("actionConvert")}
            </button>

            <span className="ts-toolbar-divider" aria-hidden="true" />

            <button
              type="button"
              className="ts-btn ts-btn--ghost"
              onClick={handleClear}
              disabled={isPristine}
              data-testid="ts-btn-clear"
            >
              <Eraser size={14} aria-hidden="true" />
              {t("actionClear")}
            </button>
          </div>

          <div className="ts-toolbar-group">
            <button
              type="button"
              className="ts-btn ts-btn--ghost"
              onClick={handleLoadSample}
              data-testid="ts-btn-sample"
            >
              <FileCode2 size={14} aria-hidden="true" />
              {t("actionLoadSample")}
            </button>

            <ToolHelpButton toolId="text-statistics" />
          </div>
        </div>

        {/* Real-time statistics strip (tabular-nums, deferred for large text) */}
        <section
          className="ts-stats-strip"
          aria-label={t("statsBarLabel")}
          data-testid="ts-stats-strip"
        >
          <div
            className="ts-stat-card"
            title={
              liveStats && liveStats.graphemes !== liveStats.charsWithSpaces
                ? t("statGraphemesHint", { count: liveStats.graphemes })
                : undefined
            }
          >
            <span className="ts-stat-label">{t("statChars")}</span>
            <span className="ts-stat-value" data-testid="ts-stat-chars">
              {formatNum(liveStats?.charsWithSpaces)}
            </span>
            <span className="ts-stat-sub" data-testid="ts-stat-chars-nospace">
              {liveStats
                ? t("statCharsSub", {
                    noSpace: liveStats.charsWithoutSpaces.toLocaleString(),
                  })
                : "—"}
            </span>
          </div>

          <div className="ts-stat-card">
            <span className="ts-stat-label">{t("statBytes")}</span>
            <span className="ts-stat-value" data-testid="ts-stat-bytes">
              {formatNum(liveStats?.utf8Bytes)}
            </span>
            <span className="ts-stat-sub">
              {liveStats
                ? t("statBytesSub", {
                    formatted: formatByteSize(liveStats.utf8Bytes),
                  })
                : "—"}
            </span>
          </div>

          <div className="ts-stat-card">
            <span className="ts-stat-label">{t("statWords")}</span>
            <span className="ts-stat-value" data-testid="ts-stat-words">
              {formatNum(liveStats?.totalWords)}
            </span>
            <span className="ts-stat-sub" data-testid="ts-stat-words-detail">
              {liveStats
                ? t("statWordsSub", {
                    cjk: liveStats.cjkChars.toLocaleString(),
                    en: liveStats.englishWords.toLocaleString(),
                  })
                : "—"}
            </span>
          </div>

          <div className="ts-stat-card">
            <span className="ts-stat-label">{t("statLines")}</span>
            <span className="ts-stat-value" data-testid="ts-stat-lines">
              {formatNum(liveStats?.totalLines)}
            </span>
            <span className="ts-stat-sub" data-testid="ts-stat-lines-nonempty">
              {liveStats
                ? t("statLinesSub", {
                    nonEmpty: liveStats.nonEmptyLines.toLocaleString(),
                  })
                : "—"}
            </span>
          </div>

          <div className="ts-stat-card">
            <span className="ts-stat-label">{t("statParagraphs")}</span>
            <span className="ts-stat-value" data-testid="ts-stat-paragraphs">
              {formatNum(liveStats?.paragraphs)}
            </span>
            <span className="ts-stat-sub" data-testid="ts-stat-reading">
              {liveStats
                ? liveStats.readingTimeSeconds === 0
                  ? t("statReadingZero")
                  : t("statReadingTime", {
                      duration: formatDuration(
                        liveStats.readingTimeSeconds,
                        isZh,
                      ),
                    })
                : "—"}
            </span>
          </div>
        </section>

        {/* Dedicated status / error banner (zero height when idle) */}
        {feedbackMeta && (
          <div
            className={`ts-feedback-bar ts-feedback-bar--${feedbackMeta.tone}`}
            role={feedbackMeta.tone === "error" ? "alert" : "status"}
            aria-live="polite"
            data-testid="ts-feedback-bar"
          >
            <div className="ts-feedback-main">
              {feedbackMeta.tone === "success" ? (
                <CheckCircle2
                  size={15}
                  className="ts-feedback-icon"
                  aria-hidden="true"
                />
              ) : feedbackMeta.tone === "error" ? (
                <AlertCircle
                  size={15}
                  className="ts-feedback-icon"
                  aria-hidden="true"
                />
              ) : (
                <Info
                  size={15}
                  className="ts-feedback-icon"
                  aria-hidden="true"
                />
              )}
              {feedbackMeta.title && (
                <span className="ts-feedback-title">{feedbackMeta.title}</span>
              )}
              {feedbackMeta.message && (
                <span className="ts-feedback-message">
                  {feedbackMeta.message}
                </span>
              )}
            </div>

            {feedbackMeta.position !== undefined && (
              <div className="ts-feedback-aside">
                <span className="ts-badge">
                  {t("positionBadge", { position: feedbackMeta.position })}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Dual-pane workspace */}
        <div className="ts-workspace">
          {/* Left pane: Original Input */}
          <section className="ts-pane" aria-label={t("inputTitle")}>
            <div className="ts-pane-header">
              <div className="ts-pane-heading">
                <span className="ts-pane-title">{t("inputTitle")}</span>
              </div>
              <div className="ts-pane-actions">
                <button
                  type="button"
                  className={`ts-btn ts-btn--sm ts-btn--toggle${inputWrap ? " is-active" : ""}`}
                  onClick={() => setInputWrap((prev) => !prev)}
                  aria-pressed={inputWrap}
                  title={t("actionWordWrapTooltip")}
                  data-testid="ts-btn-input-wrap"
                >
                  <WrapText size={13} aria-hidden="true" />
                  {t("actionWordWrap")}
                </button>
              </div>
            </div>
            <textarea
              className={`ts-editor${inputWrap ? " ts-editor--wrap" : ""}`}
              value={input}
              onChange={(e) => handleInputChange(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder={t("inputPlaceholder")}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              aria-label={t("inputTitle")}
              data-testid="ts-input"
            />
            <div className="ts-pane-footer">
              <span>
                {liveStats
                  ? t("metricsInputFooter", {
                      chars: liveStats.charsWithSpaces.toLocaleString(),
                      bytes: formatByteSize(liveStats.utf8Bytes),
                    })
                  : t("metricsIdle")}
              </span>
            </div>
          </section>

          {/* Right pane: Read-only Converted Output */}
          <section className="ts-pane" aria-label={t("outputTitle")}>
            <div className="ts-pane-header">
              <div className="ts-pane-heading">
                <span className="ts-pane-title">{t("outputTitle")}</span>
              </div>
              <div className="ts-pane-actions">
                <button
                  type="button"
                  className={`ts-btn ts-btn--sm ts-btn--toggle${outputWrap ? " is-active" : ""}`}
                  onClick={() => setOutputWrap((prev) => !prev)}
                  aria-pressed={outputWrap}
                  title={t("actionWordWrapTooltip")}
                  data-testid="ts-btn-output-wrap"
                >
                  <WrapText size={13} aria-hidden="true" />
                  {t("actionWordWrap")}
                </button>
                <button
                  type="button"
                  className="ts-btn ts-btn--sm"
                  onClick={handleApplyToInput}
                  disabled={!hasValidOutput}
                  title={t("actionApplyToInputTitle")}
                  data-testid="ts-btn-apply"
                >
                  <ArrowLeftToLine size={13} aria-hidden="true" />
                  {t("actionApplyToInput")}
                </button>
                <button
                  type="button"
                  className="ts-btn ts-btn--sm"
                  onClick={() => void handleCopyResult()}
                  disabled={!hasValidOutput}
                  data-testid="ts-btn-copy"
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
                  className="ts-btn ts-btn--sm"
                  onClick={handleDownloadTxt}
                  disabled={!hasValidOutput}
                  data-testid="ts-btn-download"
                >
                  <Download size={13} aria-hidden="true" />
                  {t("actionDownloadTxt")}
                </button>
              </div>
            </div>
            <textarea
              className={`ts-editor ts-editor--readonly${outputWrap ? " ts-editor--wrap" : ""}`}
              value={validOutput ?? ""}
              readOnly
              placeholder={t("outputPlaceholderEmpty")}
              spellCheck={false}
              aria-label={t("outputTitle")}
              data-testid="ts-output"
            />
            <div className="ts-pane-footer">
              <span>{outputFooterText}</span>
            </div>
          </section>
        </div>
      </div>
    </ToolPageLayout>
  );
}
