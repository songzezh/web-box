/**
 * @file T-23 Naming Format Converter tool page (FEAT-T-23).
 *
 * Architecture & compliance:
 * - Pure local browser execution via `src/utils/namingConverter/`.
 * - Zero uploads, zero console.log of input/output, zero localStorage / sessionStorage /
 *   IndexedDB writes.
 * - Content-First layout (DESIGN.md): no large visual hero heading, single-row compact
 *   toolbar (<= 44px), dual-mode (All Formats live grid / Batch conversion),
 *   `useDeferredValue(input)` + `useMemo` for jank-free large batch input,
 *   `scrollbar-gutter: stable`, and Sticky Footer safety.
 * - Clean empty state on initial load (sample is strictly user-triggered); Clear and
 *   navigation remain available even on A-013 overflow or error states.
 */
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertCircle,
  ArrowLeftToLine,
  Check,
  Copy,
  Download,
  Eraser,
  FileCode2,
  Hash,
  LayoutGrid,
  List,
  WrapText,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  DEFAULT_NAMING_FORMAT,
  NAMING_CONVERTER_LIMITS,
  NAMING_FORMATS,
  convertAllNamingFormats,
  convertNamingFormat,
  countPhysicalLines,
  measureUtf8Bytes,
  type NamingFormatId,
} from "../../utils/namingConverter/index.ts";
import { errorCodeToI18nKey, useNamingConverterTranslation } from "./i18n";
import { NAMING_CONVERTER_SAMPLE } from "./sample";
import "./naming-converter.css";

type ViewMode = "all" | "batch";

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function NamingConverterPage() {
  const copy = useCatalogTranslation();
  const { t } = useNamingConverterTranslation();
  const { resolvedTheme } = useTheme();

  // Strictly in-memory state; starts clean/empty (sample is only user-triggered).
  const [input, setInput] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("all");
  const [targetFormat, setTargetFormat] = useState<NamingFormatId>(
    DEFAULT_NAMING_FORMAT,
  );
  const [splitDigits, setSplitDigits] = useState(false);

  // Pure in-memory view toggles & transient copy state
  const [inputWrap, setInputWrap] = useState(true);
  const [outputWrap, setOutputWrap] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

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

  // Deferred input prevents typing jank on large multi-line batches.
  const deferredInput = useDeferredValue(input);

  const convertOptions = useMemo(
    () => ({ splitDigits, trimLines: true }),
    [splitDigits],
  );

  const allFormatsOutcome = useMemo(
    () =>
      viewMode === "all"
        ? convertAllNamingFormats(deferredInput, convertOptions)
        : null,
    [convertOptions, deferredInput, viewMode],
  );

  const batchOutcome = useMemo(
    () =>
      viewMode === "batch"
        ? convertNamingFormat(deferredInput, targetFormat, convertOptions)
        : null,
    [convertOptions, deferredInput, targetFormat, viewMode],
  );

  const activeOutcome = viewMode === "all" ? allFormatsOutcome : batchOutcome;
  const isInputEmpty = deferredInput.length === 0;
  const isWhitespaceOnly =
    deferredInput.length > 0 && deferredInput.trim().length === 0;

  // Non-empty error (suppress EMPTY_INPUT banner since empty/whitespace has dedicated empty state)
  const activeError = useMemo(() => {
    if (!activeOutcome || activeOutcome.ok) return null;
    if (activeOutcome.error.code === "EMPTY_INPUT") return null;
    return activeOutcome.error;
  }, [activeOutcome]);

  const inputMeta = useMemo(() => {
    const lines = countPhysicalLines(deferredInput);
    const bytes = measureUtf8Bytes(deferredInput);
    const nonEmpty = activeOutcome?.ok ? activeOutcome.nonEmptyLineCount : 0;
    const previewTokens = activeOutcome?.ok ? activeOutcome.previewTokens : [];
    return { lines, bytes, nonEmpty, previewTokens };
  }, [activeOutcome, deferredInput]);

  const validBatchOutput =
    batchOutcome && batchOutcome.ok ? batchOutcome.output : null;
  const hasValidBatchOutput = validBatchOutput !== null;

  const isPristine =
    input === "" &&
    viewMode === "all" &&
    targetFormat === DEFAULT_NAMING_FORMAT &&
    !splitDigits;

  const handleLoadSample = useCallback(() => {
    setInput(NAMING_CONVERTER_SAMPLE);
    setCopiedKey(null);
    toast.info(t("toastSampleLoaded"));
  }, [t]);

  const handleClear = useCallback(() => {
    if (isPristine) return;
    setInput("");
    setViewMode("all");
    setTargetFormat(DEFAULT_NAMING_FORMAT);
    setSplitDigits(false);
    setCopiedKey(null);
    toast.info(t("toastCleared"));
  }, [isPristine, t]);

  const markCopied = useCallback((key: string) => {
    setCopiedKey(key);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedKey(null), 1600);
  }, []);

  const handleCopyText = useCallback(
    async (text: string, key: string, formatLabel?: string) => {
      try {
        if (!navigator.clipboard?.writeText) {
          throw new Error("Clipboard API unavailable");
        }
        await navigator.clipboard.writeText(text);
        markCopied(key);
        toast.success(
          formatLabel
            ? t("toastCopiedFormat", { format: formatLabel })
            : t("toastCopiedBatch"),
        );
      } catch {
        toast.error(t("toastCopyFailed"));
      }
    },
    [markCopied, t],
  );

  const handleApplyToInput = useCallback(() => {
    if (validBatchOutput === null) return;
    setInput(validBatchOutput);
    setCopiedKey(null);
    toast.info(t("toastAppliedToInput"));
  }, [t, validBatchOutput]);

  const handleDownloadTxt = useCallback(() => {
    if (validBatchOutput === null || !batchOutcome?.ok) return;
    const filename = `naming-${batchOutcome.format}.txt`;
    try {
      if (
        typeof URL === "undefined" ||
        typeof URL.createObjectURL !== "function"
      ) {
        throw new Error("Blob URL unavailable");
      }
      const blob = new Blob([validBatchOutput], {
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
  }, [batchOutcome, t, validBatchOutput]);

  const errorBannerMessage = useMemo(() => {
    if (!activeError) return null;
    const key = errorCodeToI18nKey(activeError.code);
    if (activeError.code === "INPUT_TOO_LARGE") {
      return t(key, {
        maxSize: formatByteSize(
          activeError.maxBytes ?? NAMING_CONVERTER_LIMITS.maxInputBytes,
        ),
      });
    }
    if (activeError.code === "TOO_MANY_LINES") {
      return t(key, {
        maxLines: (
          activeError.maxLines ?? NAMING_CONVERTER_LIMITS.maxInputLines
        ).toLocaleString(),
      });
    }
    return t(key);
  }, [activeError, t]);

  const lineBadgeText = useMemo(() => {
    if (inputMeta.lines === 0) return t("inputLineEmpty");
    if (inputMeta.lines === 1 && inputMeta.nonEmpty <= 1) {
      return t("inputLineSingle");
    }
    return t("inputLineBadge", {
      lines: inputMeta.lines.toLocaleString(),
      nonEmpty: inputMeta.nonEmpty.toLocaleString(),
    });
  }, [inputMeta.lines, inputMeta.nonEmpty, t]);

  const activeFormatDescriptor = useMemo(
    () =>
      NAMING_FORMATS.find((f) => f.id === targetFormat) ?? NAMING_FORMATS[0],
    [targetFormat],
  );

  return (
    <ToolPageLayout
      title={copy.tool("naming-converter", "name")}
      description={copy.tool("naming-converter", "description")}
      className="nc-page"
    >
      <Toaster
        theme={resolvedTheme}
        position="bottom-right"
        richColors
        closeButton
      />

      <div className="nc-shell">
        {/* Single-row compact toolbar (<= 44px on desktop) */}
        <div className="nc-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          <div className="nc-toolbar-group">
            <div
              className="nc-segmented"
              role="group"
              aria-label={t("modeGroupLabel")}
            >
              <button
                type="button"
                className={`nc-segmented-btn${viewMode === "all" ? " is-active" : ""}`}
                onClick={() => setViewMode("all")}
                aria-pressed={viewMode === "all"}
                data-testid="nc-mode-all"
              >
                <LayoutGrid size={14} aria-hidden="true" />
                {t("modeAll")}
              </button>
              <button
                type="button"
                className={`nc-segmented-btn${viewMode === "batch" ? " is-active" : ""}`}
                onClick={() => setViewMode("batch")}
                aria-pressed={viewMode === "batch"}
                data-testid="nc-mode-batch"
              >
                <List size={14} aria-hidden="true" />
                {t("modeBatch")}
              </button>
            </div>

            {viewMode === "batch" && (
              <label className="nc-select-wrap" htmlFor="nc-target-format">
                <span className="nc-select-label">
                  {t("targetFormatLabel")}
                </span>
                <select
                  id="nc-target-format"
                  className="nc-select"
                  value={targetFormat}
                  onChange={(e) =>
                    setTargetFormat(e.target.value as NamingFormatId)
                  }
                  data-testid="nc-format-select"
                >
                  {NAMING_FORMATS.map((fmt) => (
                    <option key={fmt.id} value={fmt.id}>
                      {fmt.label}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <span className="nc-toolbar-divider" aria-hidden="true" />

            <button
              type="button"
              className={`nc-btn nc-btn--toggle${splitDigits ? " is-active" : ""}`}
              onClick={() => setSplitDigits((prev) => !prev)}
              aria-pressed={splitDigits}
              title={t("optionSplitDigitsTitle")}
              data-testid="nc-toggle-split-digits"
            >
              <Hash size={14} aria-hidden="true" />
              {t("optionSplitDigits")}
            </button>
          </div>

          <div className="nc-toolbar-group">
            <button
              type="button"
              className="nc-btn nc-btn--ghost"
              onClick={handleLoadSample}
              data-testid="nc-btn-sample"
            >
              <FileCode2 size={14} aria-hidden="true" />
              {t("actionLoadSample")}
            </button>

            <button
              type="button"
              className="nc-btn nc-btn--ghost"
              onClick={handleClear}
              disabled={isPristine}
              data-testid="nc-btn-clear"
            >
              <Eraser size={14} aria-hidden="true" />
              {t("actionClear")}
            </button>

            <ToolHelpButton toolId="naming-converter" />
          </div>
        </div>

        {/* Dedicated error banner (zero height when idle or valid) */}
        {activeError && errorBannerMessage && (
          <div
            className="nc-feedback-bar"
            role="alert"
            aria-live="polite"
            data-testid="nc-error-banner"
          >
            <div className="nc-feedback-main">
              <AlertCircle size={15} aria-hidden="true" />
              <span className="nc-feedback-title">
                {t("statusFailedTitle")}
              </span>
              <span>{errorBannerMessage}</span>
            </div>
            {activeError.position !== undefined && (
              <span className="nc-badge nc-badge--error">
                {t("positionBadge", { position: activeError.position })}
              </span>
            )}
          </div>
        )}

        {/* Dual-pane workspace */}
        <div className="nc-workspace">
          {/* Left pane: Identifier Input */}
          <section className="nc-pane" aria-label={t("inputTitle")}>
            <div className="nc-pane-header">
              <div className="nc-pane-heading">
                <span className="nc-pane-title">{t("inputTitle")}</span>
                <span className="nc-badge" data-testid="nc-line-badge">
                  {lineBadgeText}
                </span>
              </div>
              <div className="nc-pane-actions">
                <button
                  type="button"
                  className={`nc-btn nc-btn--sm nc-btn--toggle${inputWrap ? " is-active" : ""}`}
                  onClick={() => setInputWrap((prev) => !prev)}
                  aria-pressed={inputWrap}
                  title={t("actionWordWrapTooltip")}
                  data-testid="nc-btn-input-wrap"
                >
                  <WrapText size={13} aria-hidden="true" />
                  {t("actionWordWrap")}
                </button>
              </div>
            </div>

            <textarea
              className={`nc-editor${inputWrap ? " nc-editor--wrap" : ""}`}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t("inputPlaceholder")}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              aria-label={t("inputTitle")}
              data-testid="nc-input"
            />

            <div className="nc-pane-footer">
              <span>
                {inputMeta.bytes > 0
                  ? t("metricsInputFooter", {
                      bytes: formatByteSize(inputMeta.bytes),
                    })
                  : t("metricsIdle")}
              </span>
              {inputMeta.previewTokens.length > 0 && (
                <span
                  className="nc-tokens-preview"
                  title={inputMeta.previewTokens.join(" · ")}
                  data-testid="nc-tokens-preview"
                >
                  {t("metricsTokensPreview", {
                    tokens: inputMeta.previewTokens.join(" · "),
                  })}
                </span>
              )}
            </div>
          </section>

          {/* Right pane: Result Display (never overwrites left input) */}
          {viewMode === "all" ? (
            <section
              className="nc-pane"
              aria-label={t("allFormatsTitle", {
                count: NAMING_FORMATS.length,
              })}
            >
              <div className="nc-pane-header">
                <div className="nc-pane-heading">
                  <span className="nc-pane-title">
                    {t("allFormatsTitle", { count: NAMING_FORMATS.length })}
                  </span>
                </div>
              </div>

              <div
                className="nc-cards-scroll"
                data-testid="nc-all-formats-body"
              >
                {allFormatsOutcome?.ok ? (
                  <div className="nc-cards-grid" data-testid="nc-cards-grid">
                    {allFormatsOutcome.results.map((item) => {
                      const isCopied = copiedKey === item.format;
                      return (
                        <article
                          key={item.format}
                          className="nc-format-card"
                          data-testid={`nc-card-${item.format}`}
                        >
                          <div className="nc-format-card-header">
                            <span className="nc-format-name">{item.label}</span>
                            <button
                              type="button"
                              className="nc-btn nc-btn--xs"
                              onClick={() =>
                                void handleCopyText(
                                  item.output,
                                  item.format,
                                  item.label,
                                )
                              }
                              aria-label={`${t("actionCopy")} ${item.label}`}
                              data-testid={`nc-copy-${item.format}`}
                            >
                              {isCopied ? (
                                <Check size={12} aria-hidden="true" />
                              ) : (
                                <Copy size={12} aria-hidden="true" />
                              )}
                              {isCopied ? t("actionCopied") : t("actionCopy")}
                            </button>
                          </div>
                          <pre className="nc-format-value">{item.output}</pre>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <div className="nc-empty-state" data-testid="nc-empty-state">
                    <p className="nc-empty-title">
                      {activeError
                        ? t("statusFailedTitle")
                        : t("emptyStateTitle")}
                    </p>
                    <p className="nc-empty-desc">
                      {activeError && errorBannerMessage
                        ? errorBannerMessage
                        : isWhitespaceOnly
                          ? t("whitespaceOnlyHint")
                          : isInputEmpty
                            ? t("emptyStateHint")
                            : t("emptyStateHint")}
                    </p>
                  </div>
                )}
              </div>
            </section>
          ) : (
            <section className="nc-pane" aria-label={t("batchOutputTitle")}>
              <div className="nc-pane-header">
                <div className="nc-pane-heading">
                  <span className="nc-pane-title">{t("batchOutputTitle")}</span>
                  <span className="nc-badge">
                    {activeFormatDescriptor.label}
                  </span>
                </div>
                <div className="nc-pane-actions">
                  <button
                    type="button"
                    className={`nc-btn nc-btn--sm nc-btn--toggle${outputWrap ? " is-active" : ""}`}
                    onClick={() => setOutputWrap((prev) => !prev)}
                    aria-pressed={outputWrap}
                    title={t("actionWordWrapTooltip")}
                    data-testid="nc-btn-output-wrap"
                  >
                    <WrapText size={13} aria-hidden="true" />
                    {t("actionWordWrap")}
                  </button>
                  <button
                    type="button"
                    className="nc-btn nc-btn--sm"
                    onClick={handleApplyToInput}
                    disabled={!hasValidBatchOutput}
                    title={t("actionApplyToInputTitle")}
                    data-testid="nc-btn-apply"
                  >
                    <ArrowLeftToLine size={13} aria-hidden="true" />
                    {t("actionApplyToInput")}
                  </button>
                  <button
                    type="button"
                    className="nc-btn nc-btn--sm"
                    onClick={() =>
                      validBatchOutput !== null &&
                      void handleCopyText(validBatchOutput, "batch")
                    }
                    disabled={!hasValidBatchOutput}
                    data-testid="nc-btn-copy-batch"
                  >
                    {copiedKey === "batch" ? (
                      <Check size={13} aria-hidden="true" />
                    ) : (
                      <Copy size={13} aria-hidden="true" />
                    )}
                    {t("actionCopyResult")}
                  </button>
                  <button
                    type="button"
                    className="nc-btn nc-btn--sm"
                    onClick={handleDownloadTxt}
                    disabled={!hasValidBatchOutput}
                    data-testid="nc-btn-download"
                  >
                    <Download size={13} aria-hidden="true" />
                    {t("actionDownloadTxt")}
                  </button>
                </div>
              </div>

              <textarea
                className={`nc-editor nc-editor--readonly${outputWrap ? " nc-editor--wrap" : ""}`}
                value={validBatchOutput ?? ""}
                readOnly
                placeholder={
                  isWhitespaceOnly
                    ? t("whitespaceOnlyHint")
                    : t("batchOutputPlaceholder")
                }
                spellCheck={false}
                aria-label={t("batchOutputTitle")}
                data-testid="nc-batch-output"
              />

              <div className="nc-pane-footer">
                <span>
                  {batchOutcome?.ok
                    ? t("metricsBatchFooter", {
                        lines: batchOutcome.lineCount.toLocaleString(),
                        bytes: formatByteSize(batchOutcome.outputBytes),
                      })
                    : t("metricsIdle")}
                </span>
              </div>
            </section>
          )}
        </div>
      </div>
    </ToolPageLayout>
  );
}
