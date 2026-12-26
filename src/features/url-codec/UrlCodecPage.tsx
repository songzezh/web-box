/**
 * @file T-04 URL Encode / Decode & Parameter Parser dual-mode workbench (FEAT-T-04 / merged T-36).
 *
 * Architecture & compliance:
 * - Pure local browser execution via shared engine (`src/utils/urlTool/`).
 * - Zero uploads, zero console.log of input/output, zero localStorage / sessionStorage /
 *   IndexedDB writes, and never auto-navigates to output URLs.
 * - Content-First layout: no large visual hero heading, single-row compact toolbar,
 *   fixed font-weight controls for 0px shift, scrollbar-gutter: stable, and dedicated
 *   status/error banner.
 * - Shared top-level input across Codec and Param Parser modes; monotonic taskId race
 *   protection; immediate invalidation on input/config change; always-available Clear.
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
  ArrowRight,
  ArrowRightLeft,
  Braces,
  Check,
  CheckCircle2,
  Copy,
  CornerUpLeft,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FileCode2,
  Info,
  Link2,
  Lock,
  Plus,
  Search,
  Table2,
  Trash2,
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
  rebuildUrl,
  serializeParamsToJson,
  type UrlCodecMode,
  type UrlCodecOutcome,
  type UrlInputKind,
  type UrlParseOutcome,
  type UrlQueryParamEntry,
} from "../../utils/urlTool/index.ts";
import { errorCodeToI18nKey, useUrlCodecTranslation } from "./i18n";
import { URL_CODEC_SAMPLE, URL_PARSE_SAMPLE } from "./sample";
import { UrlTaskController } from "./taskController";
import "./url-codec.css";

type WorkspaceView = "codec" | "parse";
type ParseResultView = "table" | "json";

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

  // Strictly in-memory shared state; starts clean/empty (sample is only user-triggered).
  const [view, setView] = useState<WorkspaceView>("codec");
  const [input, setInput] = useState("");

  // Codec mode options
  const [codecMode, setCodecMode] = useState<UrlCodecMode>("component");
  const [strictRfc3986, setStrictRfc3986] = useState(false);
  const [outputWrap, setOutputWrap] = useState(true);

  // Parser mode options & editable parameter state
  const [plusAsSpace, setPlusAsSpace] = useState(true);
  const [parseResultView, setParseResultView] =
    useState<ParseResultView>("table");
  const [showRawEncoded, setShowRawEncoded] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [editedQueryParams, setEditedQueryParams] = useState<
    UrlQueryParamEntry[]
  >([]);
  const [editedHashParams, setEditedHashParams] = useState<
    UrlQueryParamEntry[]
  >([]);

  // Task & result state
  const [outcome, setOutcome] = useState<ActiveOutcome | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [copiedResult, setCopiedResult] = useState(false);

  const [controller] = useState(() => new UrlTaskController());
  const nextRowIdRef = useRef(1);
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
    setEditedQueryParams([]);
    setEditedHashParams([]);
    setShowPassword(false);
    setIsProcessing(false);
    setCopiedResult(false);
  }, [controller]);

  const runParseSnapshot = useCallback(
    (snapshot: string, usePlusAsSpace: boolean) => {
      setCopiedResult(false);
      controller.submitSync(
        () => parseUrlStructure(snapshot, { plusAsSpace: usePlusAsSpace }),
        {
          onStart: () => {
            setIsProcessing(true);
            setOutcome(null);
            setEditedQueryParams([]);
            setEditedHashParams([]);
            setShowPassword(false);
          },
          onComplete: (_taskId, data) => {
            setIsProcessing(false);
            setOutcome({ kind: "parse", data });
            if (data.ok) {
              setEditedQueryParams(data.queryParams);
              setEditedHashParams(data.hashQueryParams);
            } else {
              setEditedQueryParams([]);
              setEditedHashParams([]);
            }
          },
        },
      );
    },
    [controller],
  );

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

  const handlePlusAsSpaceToggle = useCallback(
    (checked: boolean) => {
      setPlusAsSpace(checked);
      if (view === "parse" && outcome?.kind === "parse" && input.length > 0) {
        runParseSnapshot(input, checked);
      } else {
        invalidateResult();
      }
    },
    [input, invalidateResult, outcome, runParseSnapshot, view],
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
    runParseSnapshot(input, plusAsSpace);
  }, [input, plusAsSpace, runParseSnapshot]);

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

  const rebuiltOutcome = useMemo(() => {
    if (!parsedUrlResult) return null;
    return rebuildUrl(parsedUrlResult, editedQueryParams, {
      plusAsSpace,
      hashQueryParams:
        parsedUrlResult.hashQueryParams.length > 0 ||
        editedHashParams.length > 0
          ? editedHashParams
          : undefined,
    });
  }, [editedHashParams, editedQueryParams, parsedUrlResult, plusAsSpace]);

  const rebuiltUrlText = useMemo(() => {
    if (!rebuiltOutcome || !rebuiltOutcome.ok) return null;
    return rebuiltOutcome.url;
  }, [rebuiltOutcome]);

  const queryJsonText = useMemo(() => {
    if (!parsedUrlResult) return null;
    return serializeParamsToJson(editedQueryParams);
  }, [editedQueryParams, parsedUrlResult]);

  const hashJsonText = useMemo(() => {
    if (!parsedUrlResult || editedHashParams.length === 0) return null;
    return serializeParamsToJson(editedHashParams);
  }, [editedHashParams, parsedUrlResult]);

  // --- Editable Query Parameter Row Mutations ---
  const updateParamList = useCallback(
    (
      scope: "query" | "hash",
      updater: (prev: UrlQueryParamEntry[]) => UrlQueryParamEntry[],
    ) => {
      if (scope === "query") {
        setEditedQueryParams(updater);
      } else {
        setEditedHashParams(updater);
      }
    },
    [],
  );

  const handleToggleParam = useCallback(
    (scope: "query" | "hash", id: string, enabled: boolean) => {
      updateParamList(scope, (prev) =>
        prev.map((row) => (row.id === id ? { ...row, enabled } : row)),
      );
    },
    [updateParamList],
  );

  const handleEditParamField = useCallback(
    (
      scope: "query" | "hash",
      id: string,
      field: "decodedKey" | "decodedValue",
      value: string,
    ) => {
      updateParamList(scope, (prev) =>
        prev.map((row) => {
          if (row.id !== id) return row;
          if (field === "decodedValue" && value.length > 0 && !row.hasEquals) {
            return { ...row, decodedValue: value, hasEquals: true };
          }
          return { ...row, [field]: value };
        }),
      );
    },
    [updateParamList],
  );

  const handleDeleteParam = useCallback(
    (scope: "query" | "hash", id: string) => {
      updateParamList(scope, (prev) => prev.filter((row) => row.id !== id));
    },
    [updateParamList],
  );

  const handleAddParam = useCallback(
    (scope: "query" | "hash") => {
      const uid = `custom-${scope}-${nextRowIdRef.current}`;
      nextRowIdRef.current += 1;
      updateParamList(scope, (prev) => [
        ...prev,
        {
          id: uid,
          index: prev.length + 1,
          enabled: true,
          rawKey: "",
          decodedKey: "",
          rawValue: "",
          decodedValue: "",
          hasEquals: true,
        },
      ]);
    },
    [updateParamList],
  );

  // --- Cross-Mode & Utility Actions ---
  const handleSwap = useCallback(() => {
    if (view !== "codec" || validCodecOutput === null) return;
    setInput(validCodecOutput);
    invalidateResult();
    toast.info(t("toastSwapped"));
  }, [invalidateResult, t, validCodecOutput, view]);

  const handleGoToParse = useCallback(() => {
    if (validCodecOutput === null) return;
    setInput(validCodecOutput);
    setView("parse");
    runParseSnapshot(validCodecOutput, plusAsSpace);
    toast.info(t("toastSentToParser"));
  }, [plusAsSpace, runParseSnapshot, t, validCodecOutput]);

  const handleApplyRebuiltToInput = useCallback(() => {
    if (rebuiltUrlText === null) return;
    setInput(rebuiltUrlText);
    runParseSnapshot(rebuiltUrlText, plusAsSpace);
    toast.info(t("toastAppliedRebuilt"));
  }, [plusAsSpace, rebuiltUrlText, runParseSnapshot, t]);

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
    !strictRfc3986 &&
    plusAsSpace === true &&
    parseResultView === "table";

  const handleClear = useCallback(() => {
    // Always available whenever any input, error, result, or non-default option exists.
    if (isPristine) return;
    setInput("");
    setCodecMode("component");
    setStrictRfc3986(false);
    setPlusAsSpace(true);
    setParseResultView("table");
    setShowRawEncoded(false);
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

  const downloadLocalFile = useCallback(
    (content: string, filename: string, mimeType: string) => {
      try {
        if (
          typeof URL === "undefined" ||
          typeof URL.createObjectURL !== "function"
        ) {
          throw new Error("Blob URL unavailable");
        }
        const blob = new Blob([content], { type: mimeType });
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
    downloadLocalFile(validCodecOutput, filename, "text/plain;charset=utf-8");
  }, [downloadLocalFile, hasValidCodecOutput, outcome, validCodecOutput]);

  const handleDownloadJson = useCallback(() => {
    if (queryJsonText === null) return;
    downloadLocalFile(
      queryJsonText,
      "url-params.json",
      "application/json;charset=utf-8",
    );
  }, [downloadLocalFile, queryJsonText]);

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

  const inputKindLabel = useCallback(
    (kind: UrlInputKind): string => {
      if (kind === "full-url") return t("kindFullUrl");
      if (kind === "relative-url") return t("kindRelativeUrl");
      return t("kindQueryString");
    },
    [t],
  );

  // --- Feedback Bar Rendering ---
  const showFeedbackBar = isProcessing || outcome !== null;

  const feedbackMeta = useMemo(() => {
    if (isProcessing) {
      return {
        tone: "info" as const,
        title: "",
        message: t("statusProcessing"),
        position: undefined as number | undefined,
        paramLocation: undefined as string | undefined,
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
      const paramLocation =
        err.paramIndex !== undefined && err.paramPart && err.paramScope
          ? t("paramLocationBadge", {
              scope:
                err.paramScope === "hash" ? t("scopeHash") : t("scopeQuery"),
              index: err.paramIndex,
              part: err.paramPart === "key" ? t("partKey") : t("partValue"),
            })
          : undefined;
      return {
        tone:
          err.code === "INVALID_URL" ? ("warn" as const) : ("error" as const),
        title: t("statusFailedTitle"),
        message: maxSize ? t(key, { maxSize }) : t(key),
        position: err.position,
        paramLocation,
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
        paramLocation: undefined,
      };
    }

    const res = outcome.data;
    const kind = inputKindLabel(res.inputKind);
    return {
      tone: "success" as const,
      title:
        res.hashQueryParams.length > 0
          ? t("statusParsedWithHash", {
              kind,
              count: res.queryParams.length,
              hashCount: res.hashQueryParams.length,
            })
          : t("statusParsed", {
              kind,
              count: res.queryParams.length,
            }),
      message: "",
      position: undefined,
      paramLocation: undefined,
    };
  }, [inputKindLabel, isProcessing, outcome, t]);

  const strictDisabled = codecMode === "uri";

  const showComponentsCard =
    parsedUrlResult !== null &&
    (parsedUrlResult.inputKind === "full-url" ||
      parsedUrlResult.inputKind === "relative-url" ||
      parsedUrlResult.hash.length > 0);

  const renderParamTableSection = (
    scope: "query" | "hash",
    rows: UrlQueryParamEntry[],
    titleText: string,
  ) => (
    <div className="uc-query-section">
      <div className="uc-pane-header">
        <div className="uc-pane-heading">
          <span className="uc-pane-title">{titleText}</span>
        </div>
        {scope === "query" && (
          <div className="uc-pane-actions">
            <label className="uc-check">
              <input
                type="checkbox"
                checked={showRawEncoded}
                onChange={(e) => setShowRawEncoded(e.target.checked)}
                data-testid="uc-opt-show-raw"
              />
              <span>{t("actionShowRaw")}</span>
            </label>
          </div>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="uc-query-empty">{t("queryEmpty")}</div>
      ) : (
        <div className="uc-query-table-wrap">
          <table
            className="uc-query-table"
            data-testid={
              scope === "query" ? "uc-query-table" : "uc-hash-query-table"
            }
          >
            <thead>
              <tr>
                <th className="uc-col-enable">{t("queryColEnable")}</th>
                <th className="uc-col-key">{t("queryColKey")}</th>
                <th className="uc-col-value">{t("queryColValue")}</th>
                <th className="uc-col-actions">{t("queryColAction")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const rawKeyDiffers =
                  row.rawKey !== "" && row.rawKey !== row.decodedKey;
                const rawValDiffers =
                  row.rawValue !== "" && row.rawValue !== row.decodedValue;
                return (
                  <tr
                    key={row.id}
                    className={row.enabled ? undefined : "is-disabled"}
                  >
                    <td className="uc-col-enable">
                      <input
                        type="checkbox"
                        checked={row.enabled}
                        onChange={(e) =>
                          handleToggleParam(scope, row.id, e.target.checked)
                        }
                        aria-label={`${t("queryColEnable")} ${row.decodedKey || row.index}`}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        className="uc-cell-input"
                        value={row.decodedKey}
                        onChange={(e) =>
                          handleEditParamField(
                            scope,
                            row.id,
                            "decodedKey",
                            e.target.value,
                          )
                        }
                        placeholder={t("queryKeyPlaceholder")}
                        title={
                          rawKeyDiffers
                            ? `${t("queryRawPrefix")} ${row.rawKey}`
                            : undefined
                        }
                        spellCheck={false}
                        aria-label={`${t("queryColKey")} ${row.index}`}
                      />
                      {showRawEncoded && rawKeyDiffers && (
                        <div className="uc-cell-raw">
                          {t("queryRawPrefix")} {row.rawKey}
                        </div>
                      )}
                    </td>
                    <td>
                      <input
                        type="text"
                        className="uc-cell-input"
                        value={row.decodedValue}
                        onChange={(e) =>
                          handleEditParamField(
                            scope,
                            row.id,
                            "decodedValue",
                            e.target.value,
                          )
                        }
                        placeholder={t("queryValuePlaceholder")}
                        title={
                          rawValDiffers
                            ? `${t("queryRawPrefix")} ${row.rawValue}`
                            : undefined
                        }
                        spellCheck={false}
                        aria-label={`${t("queryColValue")} ${row.decodedKey || row.index}`}
                      />
                      {showRawEncoded && rawValDiffers && (
                        <div className="uc-cell-raw">
                          {t("queryRawPrefix")} {row.rawValue}
                        </div>
                      )}
                    </td>
                    <td className="uc-col-actions">
                      <div className="uc-row-actions">
                        <button
                          type="button"
                          className="uc-btn uc-btn--ghost uc-btn--icon"
                          onClick={() => void copyTextValue(row.decodedValue)}
                          title={t("actionCopyValue")}
                          aria-label={`${t("actionCopyValue")} ${row.decodedKey || row.index}`}
                        >
                          <Copy size={13} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="uc-btn uc-btn--ghost uc-btn--danger uc-btn--icon"
                          onClick={() => handleDeleteParam(scope, row.id)}
                          title={t("actionDeleteRow")}
                          aria-label={`${t("actionDeleteRow")} ${row.decodedKey || row.index}`}
                        >
                          <Trash2 size={13} aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="uc-table-footer">
        <button
          type="button"
          className="uc-btn uc-btn--sm"
          onClick={() => handleAddParam(scope)}
          data-testid={
            scope === "query" ? "uc-btn-add-param" : "uc-btn-add-hash-param"
          }
        >
          <Plus size={13} aria-hidden="true" />
          {t("actionAddParam")}
        </button>
      </div>
    </div>
  );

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
          {/* Left: Mode segmented switcher + primary actions */}
          <div className="uc-toolbar-group">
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
                  <Lock size={13} aria-hidden="true" />
                  {t("actionEncode")}
                </button>
                <button
                  type="button"
                  className="uc-btn"
                  onClick={handleDecode}
                  data-testid="uc-btn-decode"
                >
                  <Unlock size={13} aria-hidden="true" />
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
                  <ArrowRightLeft size={13} aria-hidden="true" />
                  {t("actionSwap")}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="uc-btn uc-btn--primary"
                  onClick={handleParse}
                  data-testid="uc-btn-parse"
                >
                  <Search size={13} aria-hidden="true" />
                  {t("actionParse")}
                </button>

                <label
                  className="uc-check"
                  title={t("optionPlusAsSpaceHint")}
                >
                  <input
                    type="checkbox"
                    checked={plusAsSpace}
                    onChange={(e) => handlePlusAsSpaceToggle(e.target.checked)}
                    data-testid="uc-opt-plus-space"
                  />
                  <span>{t("optionPlusAsSpace")}</span>
                </label>

                <div
                  className="uc-segmented"
                  role="tablist"
                  aria-label={t("parseResultViewLabel")}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={parseResultView === "table"}
                    className={`uc-segmented-btn${parseResultView === "table" ? " is-active" : ""}`}
                    onClick={() => setParseResultView("table")}
                    data-testid="uc-parse-view-table"
                  >
                    <Table2 size={13} aria-hidden="true" />
                    {t("parseViewTable")}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={parseResultView === "json"}
                    className={`uc-segmented-btn${parseResultView === "json" ? " is-active" : ""}`}
                    onClick={() => setParseResultView("json")}
                    data-testid="uc-parse-view-json"
                  >
                    <Braces size={13} aria-hidden="true" />
                    {t("parseViewJson")}
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Right: Context options (Codec) + Sample / Clear / Help */}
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
              <FileCode2 size={13} aria-hidden="true" />
              {t("actionLoadSample")}
            </button>

            <button
              type="button"
              className="uc-btn uc-btn--ghost"
              onClick={handleClear}
              disabled={isPristine}
              data-testid="uc-btn-clear"
            >
              <Eraser size={13} aria-hidden="true" />
              {t("actionClear")}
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

            {(feedbackMeta.paramLocation ||
              feedbackMeta.position !== undefined) && (
              <div className="uc-feedback-aside">
                {feedbackMeta.paramLocation && (
                  <span className="uc-badge uc-badge--pos">
                    {feedbackMeta.paramLocation}
                  </span>
                )}
                {feedbackMeta.position !== undefined && (
                  <span className="uc-badge uc-badge--pos">
                    {t("positionBadge", { position: feedbackMeta.position })}
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Mode 1: Codec Dual-Pane Workspace */}
        {view === "codec" ? (
          <div className="uc-workspace">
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
                placeholder={t("inputCodecPlaceholder")}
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

            <section className="uc-pane" aria-label={t("outputTitle")}>
              <div className="uc-pane-header">
                <div className="uc-pane-heading">
                  <span className="uc-pane-title">{t("outputTitle")}</span>
                </div>
                <div className="uc-pane-actions">
                  <button
                    type="button"
                    className="uc-btn uc-btn--sm"
                    onClick={handleGoToParse}
                    disabled={!hasValidCodecOutput}
                    title={t("actionGoToParseTitle")}
                    data-testid="uc-btn-go-parse"
                  >
                    {t("actionGoToParse")}
                    <ArrowRight size={13} aria-hidden="true" />
                  </button>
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
          </div>
        ) : (
          /* Mode 2: Param Parser Unified Workbench */
          <div className="uc-parser-shell" data-testid="uc-parser-shell">
            {/* Compact shared URL input strip */}
            <section
              className="uc-parser-input-card"
              aria-label={t("inputUrlTitle")}
            >
              <div className="uc-pane-header">
                <div className="uc-pane-heading">
                  <span className="uc-pane-title">{t("inputUrlTitle")}</span>
                  {parsedUrlResult && (
                    <span
                      className="uc-badge"
                      data-testid="uc-input-kind-badge"
                    >
                      {inputKindLabel(parsedUrlResult.inputKind)}
                    </span>
                  )}
                </div>
                <div className="uc-pane-actions">
                  <span className="uc-metrics-inline">
                    {t("metricsInput", {
                      chars: inputStats.chars,
                      bytes: formatByteSize(inputStats.bytes),
                    })}
                  </span>
                  <button
                    type="button"
                    className="uc-btn uc-btn--xs"
                    onClick={() => void copyTextValue(input)}
                    disabled={input.length === 0}
                    data-testid="uc-btn-copy-raw-url"
                  >
                    <Copy size={12} aria-hidden="true" />
                    {t("actionCopyRawUrl")}
                  </button>
                </div>
              </div>
              <textarea
                className="uc-parser-textarea"
                value={input}
                onChange={(e) => handleInputChange(e.target.value)}
                placeholder={t("inputParsePlaceholder")}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                aria-label={t("inputUrlTitle")}
                data-testid="uc-input"
              />
            </section>

            {/* Structured URL Components strip (collapsed for pure Query strings without hash) */}
            {showComponentsCard && parsedUrlResult && (
              <section
                className="uc-components-card"
                aria-label={t("componentsTitle")}
                data-testid="uc-components-card"
              >
                <div className="uc-pane-header">
                  <div className="uc-pane-heading">
                    <span className="uc-pane-title">
                      {t("componentsTitle")}
                    </span>
                  </div>
                </div>
                <div className="uc-parts-grid">
                  {parsedUrlResult.inputKind === "full-url" && (
                    <>
                      {[
                        {
                          label: t("partProtocol"),
                          value: parsedUrlResult.protocol,
                          wide: false,
                        },
                        {
                          label: t("partHostname"),
                          value: parsedUrlResult.hostname,
                          wide: false,
                        },
                        {
                          label: t("partPort"),
                          value: parsedUrlResult.port,
                          wide: false,
                        },
                        {
                          label: t("partOrigin"),
                          value:
                            parsedUrlResult.origin === "null"
                              ? ""
                              : parsedUrlResult.origin,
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

                      {(parsedUrlResult.username ||
                        parsedUrlResult.password) && (
                        <>
                          <div className="uc-part-card">
                            <div className="uc-part-head">
                              <span className="uc-part-label">
                                {t("partUsername")}
                              </span>
                              {parsedUrlResult.decodedUsername && (
                                <button
                                  type="button"
                                  className="uc-btn uc-btn--xs uc-btn--ghost"
                                  onClick={() =>
                                    void copyTextValue(
                                      parsedUrlResult.decodedUsername,
                                    )
                                  }
                                  aria-label={`${t("actionCopyValue")} ${t("partUsername")}`}
                                >
                                  <Copy size={11} aria-hidden="true" />
                                </button>
                              )}
                            </div>
                            <span
                              className={`uc-part-value${parsedUrlResult.decodedUsername ? "" : " uc-part-value--muted"}`}
                            >
                              {parsedUrlResult.decodedUsername ||
                                t("partEmpty")}
                            </span>
                          </div>

                          <div className="uc-part-card">
                            <div className="uc-part-head">
                              <span className="uc-part-label">
                                {t("partPassword")}
                              </span>
                              {parsedUrlResult.decodedPassword && (
                                <div className="uc-part-actions">
                                  <button
                                    type="button"
                                    className="uc-btn uc-btn--xs uc-btn--ghost"
                                    onClick={() =>
                                      setShowPassword((prev) => !prev)
                                    }
                                    aria-label={
                                      showPassword
                                        ? t("actionTogglePasswordHide")
                                        : t("actionTogglePasswordShow")
                                    }
                                    data-testid="uc-btn-toggle-password"
                                  >
                                    {showPassword ? (
                                      <EyeOff size={11} aria-hidden="true" />
                                    ) : (
                                      <Eye size={11} aria-hidden="true" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    className="uc-btn uc-btn--xs uc-btn--ghost"
                                    onClick={() =>
                                      void copyTextValue(
                                        parsedUrlResult.decodedPassword,
                                      )
                                    }
                                    aria-label={`${t("actionCopyValue")} ${t("partPassword")}`}
                                  >
                                    <Copy size={11} aria-hidden="true" />
                                  </button>
                                </div>
                              )}
                            </div>
                            <span
                              className={`uc-part-value${parsedUrlResult.decodedPassword ? "" : " uc-part-value--muted"}`}
                            >
                              {parsedUrlResult.decodedPassword
                                ? showPassword
                                  ? parsedUrlResult.decodedPassword
                                  : "••••••••"
                                : t("partEmpty")}
                            </span>
                          </div>
                        </>
                      )}
                    </>
                  )}

                  {parsedUrlResult.pathname && (
                    <div className="uc-part-card uc-part-card--wide">
                      <div className="uc-part-head">
                        <span className="uc-part-label">
                          {t("partPathname")}
                        </span>
                        <button
                          type="button"
                          className="uc-btn uc-btn--xs uc-btn--ghost"
                          onClick={() =>
                            void copyTextValue(parsedUrlResult.decodedPathname)
                          }
                          aria-label={`${t("actionCopyValue")} ${t("partPathname")}`}
                        >
                          <Copy size={11} aria-hidden="true" />
                        </button>
                      </div>
                      <span className="uc-part-value">
                        {parsedUrlResult.decodedPathname}
                      </span>
                      {parsedUrlResult.pathSegments.length > 0 && (
                        <div className="uc-segments-row">
                          {parsedUrlResult.pathSegments.map((seg, idx) => (
                            <span
                              key={`${idx}-${seg}`}
                              className="uc-badge uc-badge--seg"
                            >
                              /{seg}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {parsedUrlResult.hash && (
                    <div className="uc-part-card uc-part-card--wide">
                      <div className="uc-part-head">
                        <span className="uc-part-label">{t("partHash")}</span>
                        <button
                          type="button"
                          className="uc-btn uc-btn--xs uc-btn--ghost"
                          onClick={() =>
                            void copyTextValue(parsedUrlResult.hash)
                          }
                          aria-label={`${t("actionCopyValue")} ${t("partHash")}`}
                        >
                          <Copy size={11} aria-hidden="true" />
                        </button>
                      </div>
                      <span className="uc-part-value">
                        {parsedUrlResult.hash}
                      </span>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Main Parser Content: Parameter Table OR JSON View */}
            <section
              className="uc-parser-main-card"
              aria-label={t("parseOutputTitle")}
              data-testid="uc-parse-body"
            >
              {!parsedUrlResult ? (
                <div className="uc-parse-empty">
                  <Link2 size={22} aria-hidden="true" />
                  <span>{t("parsePlaceholderEmpty")}</span>
                </div>
              ) : parseResultView === "table" ? (
                <>
                  {renderParamTableSection(
                    "query",
                    editedQueryParams,
                    t("querySectionTitle", {
                      enabled: editedQueryParams.filter((r) => r.enabled)
                        .length,
                      total: editedQueryParams.length,
                    }),
                  )}
                  {(parsedUrlResult.hashQueryParams.length > 0 ||
                    editedHashParams.length > 0) &&
                    renderParamTableSection(
                      "hash",
                      editedHashParams,
                      t("hashQuerySectionTitle", {
                        enabled: editedHashParams.filter((r) => r.enabled)
                          .length,
                        total: editedHashParams.length,
                      }),
                    )}
                </>
              ) : (
                <div className="uc-json-wrap" data-testid="uc-json-view">
                  <div className="uc-pane-header">
                    <div className="uc-pane-heading">
                      <span className="uc-pane-title">{t("jsonTitle")}</span>
                    </div>
                    <div className="uc-pane-actions">
                      <button
                        type="button"
                        className="uc-btn uc-btn--sm"
                        onClick={() =>
                          queryJsonText !== null &&
                          void copyTextValue(queryJsonText)
                        }
                        disabled={queryJsonText === null}
                        data-testid="uc-btn-copy-json"
                      >
                        <Copy size={13} aria-hidden="true" />
                        {t("actionCopyJson")}
                      </button>
                      <button
                        type="button"
                        className="uc-btn uc-btn--sm"
                        onClick={handleDownloadJson}
                        disabled={queryJsonText === null}
                        data-testid="uc-btn-download-json"
                      >
                        <Download size={13} aria-hidden="true" />
                        {t("actionDownloadJson")}
                      </button>
                    </div>
                  </div>
                  <pre className="uc-json-pre">
                    {queryJsonText ?? t("jsonPlaceholderEmpty")}
                  </pre>

                  {hashJsonText !== null && (
                    <>
                      <div className="uc-pane-header">
                        <div className="uc-pane-heading">
                          <span className="uc-pane-title">
                            {t("hashJsonTitle")}
                          </span>
                        </div>
                        <div className="uc-pane-actions">
                          <button
                            type="button"
                            className="uc-btn uc-btn--sm"
                            onClick={() => void copyTextValue(hashJsonText)}
                          >
                            <Copy size={13} aria-hidden="true" />
                            {t("actionCopyJson")}
                          </button>
                        </div>
                      </div>
                      <pre className="uc-json-pre">{hashJsonText}</pre>
                    </>
                  )}
                </div>
              )}
            </section>

            {/* Live Reconstructed URL Preview Bar */}
            {parsedUrlResult && (
              <section
                className="uc-rebuilt-card"
                aria-label={t("rebuiltTitle")}
                data-testid="uc-rebuilt-card"
              >
                <div className="uc-pane-header">
                  <div className="uc-pane-heading">
                    <span className="uc-pane-title">{t("rebuiltTitle")}</span>
                  </div>
                  <div className="uc-pane-actions">
                    <button
                      type="button"
                      className="uc-btn uc-btn--sm"
                      onClick={() =>
                        rebuiltUrlText !== null &&
                        void copyTextValue(rebuiltUrlText)
                      }
                      disabled={rebuiltUrlText === null}
                      data-testid="uc-btn-copy-rebuilt"
                    >
                      <Copy size={13} aria-hidden="true" />
                      {t("actionCopyRebuilt")}
                    </button>
                    <button
                      type="button"
                      className="uc-btn uc-btn--sm"
                      onClick={handleApplyRebuiltToInput}
                      disabled={rebuiltUrlText === null}
                      data-testid="uc-btn-apply-rebuilt"
                    >
                      <CornerUpLeft size={13} aria-hidden="true" />
                      {t("actionApplyRebuilt")}
                    </button>
                  </div>
                </div>
                <pre className="uc-rebuilt-code" data-testid="uc-rebuilt-code">
                  {rebuiltUrlText || t("rebuiltEmpty")}
                </pre>
              </section>
            )}
          </div>
        )}
      </div>
    </ToolPageLayout>
  );
}
