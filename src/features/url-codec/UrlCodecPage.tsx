/**
 * @file T-04 URL Encode / Decode & Parser tool page (FEAT-T-04).
 *
 * Architecture & compliance:
 * - Pure local browser execution via self-built RFC 3986 engine (`src/utils/urlTool/`).
 * - Zero uploads, zero console.log of input/output, zero localStorage / sessionStorage /
 *   IndexedDB writes, and never auto-navigates to output URLs.
 * - Content-First layout: no large visual hero heading, single-row compact toolbar,
 *   fixed font-weight controls for 0px shift, independent read-only output pane,
 *   and dedicated status/error banner.
 * - Explicit manual triggers, immediate invalidation on input/config change,
 *   monotonic taskId race protection, and always-available Clear action on error states.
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
  ArrowRightLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eraser,
  FileCode2,
  Info,
  Link2,
  Lock,
  Search,
  Unlock,
  WrapText,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  URL_TOOL_LIMITS,
  decodeUrlText,
  encodeUrlText,
  measureUtf8Bytes,
  parseUrlStructure,
  type UrlCodecMode,
  type UrlCodecOutcome,
  type UrlParseOutcome,
} from "../../utils/urlTool/index.ts";
import { errorCodeToI18nKey, useUrlCodecTranslation } from "./i18n";
import { URL_CODEC_SAMPLE, URL_PARSE_SAMPLE } from "./sample";
import { UrlTaskController } from "./taskController";
import "./url-codec.css";

type WorkspaceView = "codec" | "parse";

type ActiveOutcome =
  | { kind: "codec"; data: UrlCodecOutcome }
  | { kind: "parse"; data: UrlParseOutcome };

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

export default function UrlCodecPage() {
  const copy = useCatalogTranslation();
  const { t } = useUrlCodecTranslation();
  const { resolvedTheme } = useTheme();

  // Strictly in-memory state; starts clean/empty (sample is only user-triggered).
  const [view, setView] = useState<WorkspaceView>("codec");
  const [input, setInput] = useState("");
  const [codecMode, setCodecMode] = useState<UrlCodecMode>("component");
  const [strictRfc3986, setStrictRfc3986] = useState(false);

  // Pure in-memory view preference
  const [outputWrap, setOutputWrap] = useState(true);

  // Task & result state
  const [outcome, setOutcome] = useState<ActiveOutcome | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [copiedResult, setCopiedResult] = useState(false);

  const [controller] = useState(() => new UrlTaskController());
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
    setIsProcessing(false);
    setCopiedResult(false);
  }, [controller]);

  // --- View / Input / Config Handlers (immediately invalidate stale results) ---
  const handleViewChange = useCallback(
    (nextView: WorkspaceView) => {
      if (nextView === view) return;
      setView(nextView);
      invalidateResult();
    },
    [invalidateResult, view],
  );

  const handleInputChange = useCallback(
    (nextValue: string) => {
      setInput(nextValue);
      invalidateResult();
    },
    [invalidateResult],
  );

  const handleCodecModeChange = useCallback(
    (nextMode: UrlCodecMode) => {
      if (nextMode === codecMode) return;
      setCodecMode(nextMode);
      invalidateResult();
    },
    [codecMode, invalidateResult],
  );

  const handleStrictRfc3986Toggle = useCallback(
    (checked: boolean) => {
      setStrictRfc3986(checked);
      invalidateResult();
    },
    [invalidateResult],
  );

  // --- Explicit Manual Operations ---
  const handleEncode = useCallback(() => {
    setCopiedResult(false);
    const snapshot = input;
    const opts = { mode: codecMode, strictRfc3986 };
    controller.submitSync(() => encodeUrlText(snapshot, opts), {
      onStart: () => {
        setIsProcessing(true);
        setOutcome(null);
      },
      onComplete: (_taskId, data) => {
        setIsProcessing(false);
        setOutcome({ kind: "codec", data });
      },
    });
  }, [codecMode, controller, input, strictRfc3986]);

  const handleDecode = useCallback(() => {
    setCopiedResult(false);
    const snapshot = input;
    const opts = { mode: codecMode, strictRfc3986 };
    controller.submitSync(() => decodeUrlText(snapshot, opts), {
      onStart: () => {
        setIsProcessing(true);
        setOutcome(null);
      },
      onComplete: (_taskId, data) => {
        setIsProcessing(false);
        setOutcome({ kind: "codec", data });
      },
    });
  }, [codecMode, controller, input, strictRfc3986]);

  const handleParse = useCallback(() => {
    setCopiedResult(false);
    const snapshot = input;
    controller.submitSync(() => parseUrlStructure(snapshot), {
      onStart: () => {
        setIsProcessing(true);
        setOutcome(null);
      },
      onComplete: (_taskId, data) => {
        setIsProcessing(false);
        setOutcome({ kind: "parse", data });
      },
    });
  }, [controller, input]);

  // --- Derived Outputs ---
  const validCodecOutput = useMemo(() => {
    if (outcome?.kind === "codec" && outcome.data.ok) {
      return outcome.data.output;
    }
    return null;
  }, [outcome]);

  const hasValidCodecOutput = validCodecOutput !== null;

  const parsedUrlResult = useMemo(() => {
    if (outcome?.kind === "parse" && outcome.data.ok) {
      return outcome.data;
    }
    return null;
  }, [outcome]);

  const handleSwap = useCallback(() => {
    if (view !== "codec" || validCodecOutput === null) return;
    setInput(validCodecOutput);
    invalidateResult();
    toast.info(t("toastSwapped"));
  }, [invalidateResult, t, validCodecOutput, view]);

  const handleLoadSample = useCallback(() => {
    setInput(view === "parse" ? URL_PARSE_SAMPLE : URL_CODEC_SAMPLE);
    invalidateResult();
    toast.info(t("toastSampleLoaded"));
  }, [invalidateResult, t, view]);

  const isPristine =
    input === "" &&
    outcome === null &&
    !isProcessing &&
    codecMode === "component" &&
    !strictRfc3986;

  const handleClear = useCallback(() => {
    // Always available whenever any input, error, result, or non-default option exists.
    if (isPristine) return;
    setInput("");
    setCodecMode("component");
    setStrictRfc3986(false);
    invalidateResult();
    toast.info(t("toastCleared"));
  }, [invalidateResult, isPristine, t]);

  const copyTextValue = useCallback(
    async (text: string, markResult = false) => {
      try {
        if (!navigator.clipboard?.writeText) {
          throw new Error("Clipboard API unavailable");
        }
        await navigator.clipboard.writeText(text);
        if (markResult) {
          setCopiedResult(true);
          if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
          copyTimerRef.current = setTimeout(() => setCopiedResult(false), 1800);
        }
        toast.success(t("toastCopied"));
      } catch {
        toast.error(t("toastCopyFailed"));
      }
    },
    [t],
  );

  const handleCopyResult = useCallback(() => {
    if (!hasValidCodecOutput || validCodecOutput === null) return;
    void copyTextValue(validCodecOutput, true);
  }, [copyTextValue, hasValidCodecOutput, validCodecOutput]);

  const handleDownloadTxt = useCallback(() => {
    if (!hasValidCodecOutput || validCodecOutput === null) return;
    const filename =
      outcome?.kind === "codec" && outcome.data.ok
        ? outcome.data.direction === "decode"
          ? "url-decoded.txt"
          : "url-encoded.txt"
        : "url-output.txt";
    try {
      if (
        typeof URL === "undefined" ||
        typeof URL.createObjectURL !== "function"
      ) {
        throw new Error("Blob URL unavailable");
      }
      const blob = new Blob([validCodecOutput], {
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
  }, [hasValidCodecOutput, outcome, t, validCodecOutput]);

  // --- Deferred Input Metrics ---
  const deferredInput = useDeferredValue(input);
  const inputStats = useMemo(
    () => ({
      chars: deferredInput.length,
      bytes: measureUtf8Bytes(deferredInput),
    }),
    [deferredInput],
  );

  const outputMetricsText = useMemo(() => {
    if (outcome?.kind !== "codec" || !outcome.data.ok) return "";
    const res = outcome.data;
    return t("metricsOutputDelta", {
      chars: res.outputChars,
      bytes: formatByteSize(res.outputBytes),
      delta: formatCharDelta(res.inputChars, res.outputChars),
    });
  }, [outcome, t]);

  // --- Feedback Bar Rendering ---
  const showFeedbackBar = isProcessing || outcome !== null;

  const feedbackMeta = useMemo(() => {
    if (isProcessing) {
      return {
        tone: "info" as const,
        title: "",
        message: t("statusProcessing"),
        position: undefined as number | undefined,
      };
    }
    if (!outcome) return null;

    if (!outcome.data.ok) {
      const err = outcome.data.error;
      const key = errorCodeToI18nKey(err.code);
      const maxSize =
        err.code === "INPUT_TOO_LARGE"
          ? formatByteSize(err.maxBytes ?? URL_TOOL_LIMITS.maxInputBytes)
          : undefined;
      return {
        tone:
          err.code === "INVALID_URL" ? ("warn" as const) : ("error" as const),
        title: t("statusFailedTitle"),
        message: maxSize ? t(key, { maxSize }) : t(key),
        position: err.position,
      };
    }

    if (outcome.kind === "codec") {
      const res = outcome.data;
      const modeName =
        res.mode === "uri"
          ? t("badgeUri")
          : res.mode === "form"
            ? t("badgeForm")
            : t("badgeComponent");
      return {
        tone: "success" as const,
        title:
          res.direction === "encode"
            ? t("statusEncoded", {
                mode: modeName,
                strict: res.strictRfc3986 ? t("badgeStrict") : "",
              })
            : t("statusDecoded", { mode: modeName }),
        message: "",
        position: undefined,
      };
    }

    return {
      tone: "success" as const,
      title: t("statusParsed", { count: outcome.data.queryParams.length }),
      message: "",
      position: undefined,
    };
  }, [isProcessing, outcome, t]);

  const strictDisabled = codecMode === "uri";

  return (
    <ToolPageLayout
      title={copy.tool("url-codec", "name")}
      description={copy.tool("url-codec", "description")}
      className="uc-page"
    >
      <Toaster
        theme={resolvedTheme}
        position="bottom-right"
        richColors
        closeButton
      />

      <div className="uc-shell">
        {/* Single-row compact toolbar */}
        <div className="uc-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          <div className="uc-toolbar-group">
            {/* View Switch */}
            <div
              className="uc-segmented"
              role="tablist"
              aria-label={t("toolLabel")}
            >
              <button
                type="button"
                role="tab"
                aria-selected={view === "codec"}
                className={`uc-segmented-btn${view === "codec" ? " is-active" : ""}`}
                onClick={() => handleViewChange("codec")}
                data-testid="uc-view-codec"
              >
                <Link2 size={13} aria-hidden="true" />
                {t("viewCodec")}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === "parse"}
                className={`uc-segmented-btn${view === "parse" ? " is-active" : ""}`}
                onClick={() => handleViewChange("parse")}
                data-testid="uc-view-parse"
              >
                <Search size={13} aria-hidden="true" />
                {t("viewParse")}
              </button>
            </div>

            <span className="uc-toolbar-divider" aria-hidden="true" />

            {view === "codec" ? (
              <>
                <button
                  type="button"
                  className="uc-btn uc-btn--primary"
                  onClick={handleEncode}
                  data-testid="uc-btn-encode"
                >
                  <Lock size={14} aria-hidden="true" />
                  {t("actionEncode")}
                </button>
                <button
                  type="button"
                  className="uc-btn"
                  onClick={handleDecode}
                  data-testid="uc-btn-decode"
                >
                  <Unlock size={14} aria-hidden="true" />
                  {t("actionDecode")}
                </button>
                <button
                  type="button"
                  className="uc-btn"
                  onClick={handleSwap}
                  disabled={!hasValidCodecOutput}
                  title={t("actionSwapTitle")}
                  data-testid="uc-btn-swap"
                >
                  <ArrowRightLeft size={14} aria-hidden="true" />
                  {t("actionSwap")}
                </button>
              </>
            ) : (
              <button
                type="button"
                className="uc-btn uc-btn--primary"
                onClick={handleParse}
                data-testid="uc-btn-parse"
              >
                <Search size={14} aria-hidden="true" />
                {t("actionParse")}
              </button>
            )}

            <button
              type="button"
              className="uc-btn uc-btn--ghost"
              onClick={handleClear}
              disabled={isPristine}
              data-testid="uc-btn-clear"
            >
              <Eraser size={14} aria-hidden="true" />
              {t("actionClear")}
            </button>
          </div>

          <div className="uc-toolbar-group">
            {view === "codec" && (
              <>
                <div
                  className="uc-segmented"
                  role="radiogroup"
                  aria-label={t("modeLabel")}
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={codecMode === "component"}
                    className={`uc-segmented-btn${codecMode === "component" ? " is-active" : ""}`}
                    onClick={() => handleCodecModeChange("component")}
                    data-testid="uc-mode-component"
                  >
                    {t("modeComponent")}
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={codecMode === "uri"}
                    className={`uc-segmented-btn${codecMode === "uri" ? " is-active" : ""}`}
                    onClick={() => handleCodecModeChange("uri")}
                    data-testid="uc-mode-uri"
                  >
                    {t("modeUri")}
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={codecMode === "form"}
                    className={`uc-segmented-btn${codecMode === "form" ? " is-active" : ""}`}
                    onClick={() => handleCodecModeChange("form")}
                    data-testid="uc-mode-form"
                  >
                    {t("modeForm")}
                  </button>
                </div>

                <label
                  className={`uc-check${strictDisabled ? " is-disabled" : ""}`}
                  title={t("optionStrictRfc3986Hint")}
                >
                  <input
                    type="checkbox"
                    checked={!strictDisabled && strictRfc3986}
                    disabled={strictDisabled}
                    onChange={(e) =>
                      handleStrictRfc3986Toggle(e.target.checked)
                    }
                    data-testid="uc-opt-strict"
                  />
                  <span>{t("optionStrictRfc3986")}</span>
                </label>

                <span className="uc-toolbar-divider" aria-hidden="true" />
              </>
            )}

            <button
              type="button"
              className="uc-btn uc-btn--ghost"
              onClick={handleLoadSample}
              data-testid="uc-btn-sample"
            >
              <FileCode2 size={14} aria-hidden="true" />
              {t("actionLoadSample")}
            </button>

            <ToolHelpButton toolId="url-codec" />
          </div>
        </div>

        {/* Dedicated status / error banner (zero height when idle) */}
        {showFeedbackBar && feedbackMeta && (
          <div
            className={`uc-feedback-bar uc-feedback-bar--${feedbackMeta.tone}`}
            role={feedbackMeta.tone === "error" ? "alert" : "status"}
            aria-live="polite"
            data-testid="uc-feedback-bar"
          >
            <div className="uc-feedback-main">
              {feedbackMeta.tone === "success" ? (
                <CheckCircle2
                  size={15}
                  className="uc-feedback-icon"
                  aria-hidden="true"
                />
              ) : feedbackMeta.tone === "error" ? (
                <AlertCircle
                  size={15}
                  className="uc-feedback-icon"
                  aria-hidden="true"
                />
              ) : (
                <Info
                  size={15}
                  className="uc-feedback-icon"
                  aria-hidden="true"
                />
              )}

              {feedbackMeta.title && (
                <span className="uc-feedback-title">{feedbackMeta.title}</span>
              )}
              {feedbackMeta.message && (
                <span className="uc-feedback-message">
                  {feedbackMeta.message}
                </span>
              )}
            </div>

            {feedbackMeta.position !== undefined && (
              <div className="uc-feedback-aside">
                <span className="uc-badge uc-badge--pos">
                  {t("positionBadge", { position: feedbackMeta.position })}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Dual-pane workspace */}
        <div className="uc-workspace">
          {/* Left pane: Raw Input */}
          <section className="uc-pane" aria-label={t("inputTitle")}>
            <div className="uc-pane-header">
              <div className="uc-pane-heading">
                <span className="uc-pane-title">{t("inputTitle")}</span>
              </div>
            </div>
            <textarea
              className="uc-editor uc-editor--wrap"
              value={input}
              onChange={(e) => handleInputChange(e.target.value)}
              placeholder={
                view === "parse"
                  ? t("inputParsePlaceholder")
                  : t("inputCodecPlaceholder")
              }
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              aria-label={t("inputTitle")}
              data-testid="uc-input"
            />
            <div className="uc-pane-footer">
              <span>
                {t("metricsInput", {
                  chars: inputStats.chars,
                  bytes: formatByteSize(inputStats.bytes),
                })}
              </span>
            </div>
          </section>

          {/* Right pane: Read-only Codec Output OR Structured URL Parse View */}
          {view === "codec" ? (
            <section className="uc-pane" aria-label={t("outputTitle")}>
              <div className="uc-pane-header">
                <div className="uc-pane-heading">
                  <span className="uc-pane-title">{t("outputTitle")}</span>
                </div>
                <div className="uc-pane-actions">
                  <button
                    type="button"
                    className={`uc-btn uc-btn--sm uc-btn--toggle${outputWrap ? " is-active" : ""}`}
                    onClick={() => setOutputWrap((prev) => !prev)}
                    aria-pressed={outputWrap}
                    title={t("actionWordWrapTooltip")}
                    data-testid="uc-btn-wrap"
                  >
                    <WrapText size={13} aria-hidden="true" />
                    {t("actionWordWrap")}
                  </button>
                  <button
                    type="button"
                    className="uc-btn uc-btn--sm"
                    onClick={handleCopyResult}
                    disabled={!hasValidCodecOutput}
                    data-testid="uc-btn-copy"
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
                    className="uc-btn uc-btn--sm"
                    onClick={handleDownloadTxt}
                    disabled={!hasValidCodecOutput}
                    data-testid="uc-btn-download"
                  >
                    <Download size={13} aria-hidden="true" />
                    {t("actionDownloadTxt")}
                  </button>
                </div>
              </div>
              <textarea
                className={`uc-editor uc-editor--readonly${outputWrap ? " uc-editor--wrap" : ""}`}
                value={validCodecOutput ?? ""}
                readOnly
                placeholder={t("outputPlaceholderEmpty")}
                spellCheck={false}
                aria-label={t("outputTitle")}
                data-testid="uc-output"
              />
              <div className="uc-pane-footer">
                <span>{outputMetricsText || "—"}</span>
              </div>
            </section>
          ) : (
            <section className="uc-pane" aria-label={t("parseOutputTitle")}>
              <div className="uc-pane-header">
                <div className="uc-pane-heading">
                  <span className="uc-pane-title">{t("parseOutputTitle")}</span>
                </div>
              </div>
              <div className="uc-parse-body" data-testid="uc-parse-body">
                {parsedUrlResult ? (
                  <>
                    <div className="uc-parts-grid">
                      {[
                        {
                          label: t("partProtocol"),
                          value: parsedUrlResult.protocol,
                          wide: false,
                        },
                        {
                          label: t("partHost"),
                          value: parsedUrlResult.host,
                          wide: false,
                        },
                        {
                          label: t("partPort"),
                          value: parsedUrlResult.port,
                          wide: false,
                        },
                        {
                          label: t("partHash"),
                          value: parsedUrlResult.hash,
                          wide: false,
                        },
                        {
                          label: t("partPathname"),
                          value: parsedUrlResult.pathname,
                          wide: true,
                        },
                      ].map((part) => (
                        <div
                          key={part.label}
                          className={`uc-part-card${part.wide ? " uc-part-card--wide" : ""}`}
                        >
                          <div className="uc-part-head">
                            <span className="uc-part-label">{part.label}</span>
                            {part.value && (
                              <button
                                type="button"
                                className="uc-btn uc-btn--xs uc-btn--ghost"
                                onClick={() => void copyTextValue(part.value)}
                                aria-label={`${t("actionCopyValue")} ${part.label}`}
                              >
                                <Copy size={11} aria-hidden="true" />
                                {t("actionCopyValue")}
                              </button>
                            )}
                          </div>
                          <span
                            className={`uc-part-value${part.value ? "" : " uc-part-value--muted"}`}
                          >
                            {part.value || t("partEmpty")}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="uc-query-section">
                      <span className="uc-query-title">
                        {t("querySectionTitle", {
                          count: parsedUrlResult.queryParams.length,
                        })}
                      </span>
                      {parsedUrlResult.queryParams.length === 0 ? (
                        <div className="uc-query-empty">{t("queryEmpty")}</div>
                      ) : (
                        <div className="uc-query-table-wrap">
                          <table
                            className="uc-query-table"
                            data-testid="uc-query-table"
                          >
                            <thead>
                              <tr>
                                <th>{t("queryColIndex")}</th>
                                <th>{t("queryColKey")}</th>
                                <th>{t("queryColRaw")}</th>
                                <th>{t("queryColDecoded")}</th>
                                <th>{t("queryColAction")}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {parsedUrlResult.queryParams.map((row) => (
                                <tr key={`${row.index}-${row.rawKey}`}>
                                  <td className="uc-query-idx">{row.index}</td>
                                  <td className="uc-query-mono">
                                    {row.decodedKey}
                                    {row.keyDecodeError && (
                                      <>
                                        {" "}
                                        <span className="uc-badge uc-badge--err">
                                          {t("queryDecodeErrorTag")}
                                        </span>
                                      </>
                                    )}
                                  </td>
                                  <td className="uc-query-mono">
                                    {row.rawValue || t("partEmpty")}
                                  </td>
                                  <td className="uc-query-mono">
                                    {row.valueDecodeError ? (
                                      <span className="uc-badge uc-badge--err">
                                        {t("queryDecodeErrorTag")}
                                      </span>
                                    ) : (
                                      row.decodedValue || t("partEmpty")
                                    )}
                                  </td>
                                  <td>
                                    <button
                                      type="button"
                                      className="uc-btn uc-btn--xs"
                                      onClick={() =>
                                        void copyTextValue(
                                          row.valueDecodeError
                                            ? row.rawValue
                                            : row.decodedValue,
                                        )
                                      }
                                      aria-label={`${t("actionCopyValue")} ${row.decodedKey}`}
                                    >
                                      <Copy size={11} aria-hidden="true" />
                                      {t("actionCopyValue")}
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="uc-parse-empty">
                    <Link2 size={22} aria-hidden="true" />
                    <span>{t("parsePlaceholderEmpty")}</span>
                  </div>
                )}
              </div>
              <div className="uc-pane-footer">
                <span>
                  {parsedUrlResult
                    ? t("querySectionTitle", {
                        count: parsedUrlResult.queryParams.length,
                      })
                    : "—"}
                </span>
              </div>
            </section>
          )}
        </div>
      </div>
    </ToolPageLayout>
  );
}
