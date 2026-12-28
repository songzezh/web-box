/**
 * @file T-14 CSV/JSON Converter tool page (FEAT-T-14).
 *
 * Architecture & compliance:
 * - Pure local browser execution via `src/utils/csvJson/`.
 * - Zero network uploads, zero console.log of input/output, zero localStorage /
 *   sessionStorage / IndexedDB writes.
 * - Content-First layout: no large visual hero title, single-row constant-height
 *   compact toolbar, fixed font-weight controls for 0px jitter, independent
 *   read-only output pane with Source / Table views and `scrollbar-gutter: stable`.
 * - Explicit manual trigger (`Convert` / `Ctrl/Cmd + Enter`, IME-safe), immediate
 *   invalidation on input or option changes, monotonic `taskId` race protection,
 *   and always-available Clear on error states.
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
  Play,
  Table2,
  Upload,
  WrapText,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  CSV_JSON_LIMITS,
  DEFAULT_CSV_TO_JSON_OPTIONS,
  DEFAULT_JSON_TO_CSV_OPTIONS,
  buildCsvDownloadContent,
  computeCsvJsonInputMetrics,
  convertCsvToJson,
  convertJsonToCsv,
  type CsvDelimiter,
  type CsvDelimiterOption,
  type CsvJsonDirection,
  type CsvJsonErrorCode,
  type CsvJsonOutcome,
  type JsonIndentOption,
  type NestedJsonMode,
} from "../../utils/csvJson/index.ts";
import {
  errorCodeToI18nKey,
  useCsvJsonTranslation,
  warningCodeToI18nKey,
} from "./i18n";
import { CSV_TO_JSON_SAMPLE, JSON_TO_CSV_SAMPLE } from "./sample";
import { CsvJsonTaskController } from "./taskController";
import "./csv-json.css";

type OutputViewMode = "source" | "table";

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function CsvJsonConverterPage() {
  const copy = useCatalogTranslation();
  const { t } = useCsvJsonTranslation();
  const { resolvedTheme } = useTheme();

  // Strictly in-memory state; starts clean/empty (sample is only user-triggered).
  const [direction, setDirection] = useState<CsvJsonDirection>("csv-to-json");
  const [input, setInput] = useState("");

  // CSV -> JSON options
  const [csvDelimiter, setCsvDelimiter] = useState<CsvDelimiterOption>(
    DEFAULT_CSV_TO_JSON_OPTIONS.delimiter,
  );
  const [hasHeader, setHasHeader] = useState<boolean>(
    DEFAULT_CSV_TO_JSON_OPTIONS.hasHeader,
  );
  const [inferTypes, setInferTypes] = useState<boolean>(
    DEFAULT_CSV_TO_JSON_OPTIONS.inferTypes,
  );
  const [jsonIndent, setJsonIndent] = useState<JsonIndentOption>(
    DEFAULT_CSV_TO_JSON_OPTIONS.jsonIndent,
  );

  // JSON -> CSV options
  const [outDelimiter, setOutDelimiter] = useState<CsvDelimiter>(
    DEFAULT_JSON_TO_CSV_OPTIONS.delimiter,
  );
  const [nestedMode, setNestedMode] = useState<NestedJsonMode>(
    DEFAULT_JSON_TO_CSV_OPTIONS.nestedMode,
  );
  const [includeHeader, setIncludeHeader] = useState<boolean>(
    DEFAULT_JSON_TO_CSV_OPTIONS.includeHeader,
  );
  const [includeExcelBom, setIncludeExcelBom] = useState<boolean>(false);

  // Pure in-memory view state
  const [inputWrap, setInputWrap] = useState(false);
  const [outputWrap, setOutputWrap] = useState(false);
  const [outputView, setOutputView] = useState<OutputViewMode>("source");
  const [isDragging, setIsDragging] = useState(false);

  // Task & result state
  const [outcome, setOutcome] = useState<CsvJsonOutcome | null>(null);
  const [fileError, setFileError] = useState<{
    code: CsvJsonErrorCode | "FILE_READ_FAILED";
    maxBytes?: number;
  } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [copiedResult, setCopiedResult] = useState(false);

  const [controller] = useState(() => new CsvJsonTaskController());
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
  const handleDirectionChange = useCallback(
    (next: CsvJsonDirection) => {
      if (next === direction) return;
      setDirection(next);
      invalidateResult();
    },
    [direction, invalidateResult],
  );

  const handleInputChange = useCallback(
    (nextValue: string) => {
      setInput(nextValue);
      invalidateResult();
    },
    [invalidateResult],
  );

  const handleCsvDelimiterChange = useCallback(
    (next: CsvDelimiterOption) => {
      setCsvDelimiter(next);
      invalidateResult();
    },
    [invalidateResult],
  );

  const handleHasHeaderToggle = useCallback(() => {
    setHasHeader((prev) => !prev);
    invalidateResult();
  }, [invalidateResult]);

  const handleInferTypesToggle = useCallback(() => {
    setInferTypes((prev) => !prev);
    invalidateResult();
  }, [invalidateResult]);

  const handleJsonIndentChange = useCallback(
    (raw: string) => {
      const next: JsonIndentOption =
        raw === "minify" ? "minify" : raw === "4" ? 4 : 2;
      setJsonIndent(next);
      invalidateResult();
    },
    [invalidateResult],
  );

  const handleOutDelimiterChange = useCallback(
    (next: CsvDelimiter) => {
      setOutDelimiter(next);
      invalidateResult();
    },
    [invalidateResult],
  );

  const handleNestedModeChange = useCallback(
    (next: NestedJsonMode) => {
      setNestedMode(next);
      invalidateResult();
    },
    [invalidateResult],
  );

  const handleIncludeHeaderToggle = useCallback(() => {
    setIncludeHeader((prev) => !prev);
    invalidateResult();
  }, [invalidateResult]);

  const handleExcelBomToggle = useCallback(() => {
    setIncludeExcelBom((prev) => !prev);
  }, []);

  // --- Explicit Manual Conversion ---
  const runConvert = useCallback(() => {
    setCopiedResult(false);
    setFileError(null);

    const snapshot = input;
    const currentDirection = direction;
    const runner =
      currentDirection === "csv-to-json"
        ? () =>
            convertCsvToJson(snapshot, {
              delimiter: csvDelimiter,
              hasHeader,
              inferTypes,
              jsonIndent,
            })
        : () =>
            convertJsonToCsv(snapshot, {
              delimiter: outDelimiter,
              nestedMode,
              includeHeader,
            });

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
  }, [
    controller,
    csvDelimiter,
    direction,
    hasHeader,
    includeHeader,
    inferTypes,
    input,
    jsonIndent,
    nestedMode,
    outDelimiter,
  ]);

  const handleEditorKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.nativeEvent.isComposing || e.keyCode === 229) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        runConvert();
      }
    },
    [runConvert],
  );

  // --- Local File Import (Pure In-Memory FileReader) ---
  const readLocalFile = useCallback(
    (file: File) => {
      invalidateResult();
      if (file.size > CSV_JSON_LIMITS.maxInputBytes) {
        setFileError({
          code: "INPUT_TOO_LARGE",
          maxBytes: CSV_JSON_LIMITS.maxInputBytes,
        });
        return;
      }
      if (typeof FileReader === "undefined") {
        setFileError({ code: "FILE_READ_FAILED" });
        return;
      }

      const lowerName = file.name.toLowerCase();
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== "string") {
          setFileError({ code: "FILE_READ_FAILED" });
          return;
        }
        if (lowerName.endsWith(".json")) {
          setDirection("json-to-csv");
        } else if (lowerName.endsWith(".tsv")) {
          setDirection("csv-to-json");
          setCsvDelimiter("\t");
        } else if (lowerName.endsWith(".csv")) {
          setDirection("csv-to-json");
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
        readLocalFile(file);
      }
    },
    [readLocalFile],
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
        readLocalFile(file);
      }
    },
    [readLocalFile],
  );

  // --- Derived Outputs ---
  const validOutcome = outcome?.ok ? outcome : null;
  const validOutput = validOutcome ? validOutcome.output : null;
  const hasValidOutput = validOutput !== null;

  const handleSwap = useCallback(() => {
    if (validOutput === null) return;
    const nextDirection: CsvJsonDirection =
      direction === "csv-to-json" ? "json-to-csv" : "csv-to-json";
    setDirection(nextDirection);
    setInput(validOutput);
    invalidateResult();
    toast.info(t("toastSwapped"));
  }, [direction, invalidateResult, t, validOutput]);

  const handleLoadSample = useCallback(() => {
    const sample =
      direction === "csv-to-json" ? CSV_TO_JSON_SAMPLE : JSON_TO_CSV_SAMPLE;
    setInput(sample);
    invalidateResult();
    toast.info(t("toastSampleLoaded"));
  }, [direction, invalidateResult, t]);

  const isPristine =
    input === "" &&
    outcome === null &&
    fileError === null &&
    !isProcessing &&
    direction === "csv-to-json" &&
    csvDelimiter === DEFAULT_CSV_TO_JSON_OPTIONS.delimiter &&
    hasHeader === DEFAULT_CSV_TO_JSON_OPTIONS.hasHeader &&
    inferTypes === DEFAULT_CSV_TO_JSON_OPTIONS.inferTypes &&
    jsonIndent === DEFAULT_CSV_TO_JSON_OPTIONS.jsonIndent &&
    outDelimiter === DEFAULT_JSON_TO_CSV_OPTIONS.delimiter &&
    nestedMode === DEFAULT_JSON_TO_CSV_OPTIONS.nestedMode &&
    includeHeader === DEFAULT_JSON_TO_CSV_OPTIONS.includeHeader &&
    !includeExcelBom;

  const handleClear = useCallback(() => {
    if (isPristine) return;
    setInput("");
    setDirection("csv-to-json");
    setCsvDelimiter(DEFAULT_CSV_TO_JSON_OPTIONS.delimiter);
    setHasHeader(DEFAULT_CSV_TO_JSON_OPTIONS.hasHeader);
    setInferTypes(DEFAULT_CSV_TO_JSON_OPTIONS.inferTypes);
    setJsonIndent(DEFAULT_CSV_TO_JSON_OPTIONS.jsonIndent);
    setOutDelimiter(DEFAULT_JSON_TO_CSV_OPTIONS.delimiter);
    setNestedMode(DEFAULT_JSON_TO_CSV_OPTIONS.nestedMode);
    setIncludeHeader(DEFAULT_JSON_TO_CSV_OPTIONS.includeHeader);
    setIncludeExcelBom(false);
    setOutputView("source");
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

  const handleDownloadResult = useCallback(() => {
    if (!validOutcome) return;
    const isJsonOut = validOutcome.direction === "csv-to-json";
    const filename = isJsonOut ? "converted.json" : "converted.csv";
    const mimeType = isJsonOut
      ? "application/json;charset=utf-8"
      : "text/csv;charset=utf-8";
    const payload = isJsonOut
      ? validOutcome.output
      : buildCsvDownloadContent(validOutcome.output, includeExcelBom);

    try {
      if (
        typeof URL === "undefined" ||
        typeof URL.createObjectURL !== "function"
      ) {
        throw new Error("Blob URL unavailable");
      }
      const blob = new Blob([payload], { type: mimeType });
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
  }, [includeExcelBom, t, validOutcome]);

  // --- Deferred Input Metrics ---
  const deferredInput = useDeferredValue(input);
  const inputMetrics = useMemo(
    () => computeCsvJsonInputMetrics(deferredInput),
    [deferredInput],
  );

  // --- Feedback Bar Rendering (zero height when idle) ---
  const showFeedbackBar =
    isProcessing || outcome !== null || fileError !== null;

  const feedbackMeta = useMemo(() => {
    if (isProcessing) {
      return {
        tone: "info" as const,
        title: "",
        message: t("statusProcessing"),
        durationText: "",
        line: undefined as number | undefined,
        column: undefined as number | undefined,
        warnings: [] as { key: string; text: string }[],
      };
    }

    if (fileError) {
      const key = errorCodeToI18nKey(fileError.code);
      const maxSize =
        fileError.code === "INPUT_TOO_LARGE"
          ? formatByteSize(fileError.maxBytes ?? CSV_JSON_LIMITS.maxInputBytes)
          : undefined;
      return {
        tone: "error" as const,
        title: t("statusFailedTitle"),
        message: maxSize ? t(key, { maxSize }) : t(key),
        durationText: "",
        line: undefined,
        column: undefined,
        warnings: [],
      };
    }

    if (!outcome) return null;

    if (!outcome.ok) {
      const err = outcome.error;
      const key = errorCodeToI18nKey(err.code);
      const params: Record<string, unknown> = {};
      if (err.code === "INPUT_TOO_LARGE") {
        params.maxSize = formatByteSize(
          err.maxBytes ?? CSV_JSON_LIMITS.maxInputBytes,
        );
      }
      if (err.code === "ROW_LIMIT_EXCEEDED") {
        params.maxRows = (
          err.maxRows ?? CSV_JSON_LIMITS.maxRows
        ).toLocaleString();
      }
      return {
        tone: "error" as const,
        title: t("statusFailedTitle"),
        message: t(key, params),
        durationText: "",
        line: err.line,
        column: err.column,
        warnings: [],
      };
    }

    const warningItems = outcome.warnings.map((w, idx) => ({
      key: `${w.code}-${idx}`,
      text: t(warningCodeToI18nKey(w.code), { count: w.count ?? 0 }),
    }));

    return {
      tone: "success" as const,
      title: t("statusConverted", {
        rows: outcome.rowCount.toLocaleString(),
        cols: outcome.columnCount.toLocaleString(),
      }),
      message: "",
      durationText: t("statusDuration", { ms: outcome.durationMs }),
      line: undefined,
      column: undefined,
      warnings: warningItems,
    };
  }, [fileError, isProcessing, outcome, t]);

  const isCsvToJson = direction === "csv-to-json";

  return (
    <ToolPageLayout
      title={copy.tool("csv-json", "name")}
      description={copy.tool("csv-json", "description")}
      className="cj-page"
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
        accept=".csv,.tsv,.json,.txt,text/csv,text/tab-separated-values,application/json"
        className="cj-hidden-input"
        onChange={handleFileInputChange}
        aria-hidden="true"
        tabIndex={-1}
        data-testid="cj-file-input"
      />

      <div className="cj-shell">
        {/* Single-row constant-height compact toolbar */}
        <div className="cj-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          <div className="cj-toolbar-group">
            {/* Direction segmented control */}
            <div
              className="cj-segmented"
              role="radiogroup"
              aria-label={t("directionLabel")}
            >
              <button
                type="button"
                role="radio"
                aria-checked={isCsvToJson}
                className={`cj-segmented-btn${isCsvToJson ? " is-active" : ""}`}
                onClick={() => handleDirectionChange("csv-to-json")}
                data-testid="cj-dir-csv-to-json"
              >
                {t("dirCsvToJson")}
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={!isCsvToJson}
                className={`cj-segmented-btn${!isCsvToJson ? " is-active" : ""}`}
                onClick={() => handleDirectionChange("json-to-csv")}
                data-testid="cj-dir-json-to-csv"
              >
                {t("dirJsonToCsv")}
              </button>
            </div>

            {/* Core actions */}
            <button
              type="button"
              className="cj-btn cj-btn--primary"
              onClick={runConvert}
              data-testid="cj-btn-convert"
            >
              <Play size={13} aria-hidden="true" />
              {t("actionConvert")}
            </button>
            <button
              type="button"
              className="cj-btn"
              onClick={handleSwap}
              disabled={!hasValidOutput}
              title={t("actionSwapTitle")}
              data-testid="cj-btn-swap"
            >
              <ArrowRightLeft size={13} aria-hidden="true" />
              {t("actionSwap")}
            </button>
            <button
              type="button"
              className="cj-btn cj-btn--ghost"
              onClick={handleClear}
              disabled={isPristine}
              data-testid="cj-btn-clear"
            >
              <Eraser size={13} aria-hidden="true" />
              {t("actionClear")}
            </button>

            <span className="cj-toolbar-divider" aria-hidden="true" />

            {/* Mode-specific inline options (4 compact controls per mode) */}
            {isCsvToJson ? (
              <>
                <select
                  className="cj-select"
                  value={csvDelimiter}
                  onChange={(e) =>
                    handleCsvDelimiterChange(
                      e.target.value as CsvDelimiterOption,
                    )
                  }
                  aria-label={t("delimiterLabel")}
                  data-testid="cj-select-csv-delimiter"
                >
                  <option value="auto">{t("delimiterAuto")}</option>
                  <option value=",">{t("delimiterComma")}</option>
                  <option value={"\t"}>{t("delimiterTab")}</option>
                  <option value=";">{t("delimiterSemicolon")}</option>
                  <option value="|">{t("delimiterPipe")}</option>
                </select>
                <button
                  type="button"
                  className={`cj-btn cj-btn--toggle${hasHeader ? " is-active" : ""}`}
                  onClick={handleHasHeaderToggle}
                  aria-pressed={hasHeader}
                  title={t("optionHeaderTitle")}
                  data-testid="cj-toggle-header"
                >
                  {t("optionHeader")}
                </button>
                <button
                  type="button"
                  className={`cj-btn cj-btn--toggle${inferTypes ? " is-active" : ""}`}
                  onClick={handleInferTypesToggle}
                  aria-pressed={inferTypes}
                  title={t("optionInferTypesTitle")}
                  data-testid="cj-toggle-infer"
                >
                  {t("optionInferTypes")}
                </button>
                <select
                  className="cj-select"
                  value={String(jsonIndent)}
                  onChange={(e) => handleJsonIndentChange(e.target.value)}
                  aria-label={t("jsonIndentLabel")}
                  data-testid="cj-select-indent"
                >
                  <option value="2">{t("indent2")}</option>
                  <option value="4">{t("indent4")}</option>
                  <option value="minify">{t("indentMinify")}</option>
                </select>
              </>
            ) : (
              <>
                <select
                  className="cj-select"
                  value={outDelimiter}
                  onChange={(e) =>
                    handleOutDelimiterChange(e.target.value as CsvDelimiter)
                  }
                  aria-label={t("delimiterLabel")}
                  data-testid="cj-select-out-delimiter"
                >
                  <option value=",">{t("delimiterComma")}</option>
                  <option value={"\t"}>{t("delimiterTab")}</option>
                  <option value=";">{t("delimiterSemicolon")}</option>
                  <option value="|">{t("delimiterPipe")}</option>
                </select>
                <select
                  className="cj-select"
                  value={nestedMode}
                  onChange={(e) =>
                    handleNestedModeChange(e.target.value as NestedJsonMode)
                  }
                  aria-label={t("nestedModeLabel")}
                  data-testid="cj-select-nested"
                >
                  <option value="flatten">{t("nestedFlatten")}</option>
                  <option value="stringify">{t("nestedStringify")}</option>
                </select>
                <button
                  type="button"
                  className={`cj-btn cj-btn--toggle${includeHeader ? " is-active" : ""}`}
                  onClick={handleIncludeHeaderToggle}
                  aria-pressed={includeHeader}
                  title={t("optionIncludeHeaderTitle")}
                  data-testid="cj-toggle-include-header"
                >
                  {t("optionIncludeHeader")}
                </button>
                <button
                  type="button"
                  className={`cj-btn cj-btn--toggle${includeExcelBom ? " is-active" : ""}`}
                  onClick={handleExcelBomToggle}
                  aria-pressed={includeExcelBom}
                  title={t("optionExcelBomTitle")}
                  data-testid="cj-toggle-excel-bom"
                >
                  {t("optionExcelBom")}
                </button>
              </>
            )}
          </div>

          {/* Right auxiliary actions */}
          <div className="cj-toolbar-group">
            <button
              type="button"
              className="cj-btn cj-btn--ghost"
              onClick={handleLoadSample}
              data-testid="cj-btn-sample"
            >
              <FileCode2 size={13} aria-hidden="true" />
              {t("actionLoadSample")}
            </button>
            <button
              type="button"
              className="cj-btn cj-btn--ghost"
              onClick={() => fileInputRef.current?.click()}
              data-testid="cj-btn-import"
            >
              <Upload size={13} aria-hidden="true" />
              {t("actionImportFile")}
            </button>
            <ToolHelpButton toolId="csv-json" />
          </div>
        </div>

        {/* Dedicated status / error / warning banner (zero height when idle) */}
        {showFeedbackBar && feedbackMeta && (
          <div
            className={`cj-feedback-bar cj-feedback-bar--${feedbackMeta.tone}`}
            role={feedbackMeta.tone === "error" ? "alert" : "status"}
            aria-live="polite"
            data-testid="cj-feedback-bar"
          >
            <div className="cj-feedback-main">
              {feedbackMeta.tone === "success" ? (
                <CheckCircle2
                  size={15}
                  className="cj-feedback-icon"
                  aria-hidden="true"
                />
              ) : feedbackMeta.tone === "error" ? (
                <AlertCircle
                  size={15}
                  className="cj-feedback-icon"
                  aria-hidden="true"
                />
              ) : (
                <Info
                  size={15}
                  className="cj-feedback-icon"
                  aria-hidden="true"
                />
              )}
              {feedbackMeta.title && (
                <span className="cj-feedback-title">{feedbackMeta.title}</span>
              )}
              {feedbackMeta.durationText && (
                <span className="cj-badge">{feedbackMeta.durationText}</span>
              )}
              {feedbackMeta.message && (
                <span className="cj-feedback-message">
                  {feedbackMeta.message}
                </span>
              )}
            </div>

            <div className="cj-feedback-aside">
              {feedbackMeta.line !== undefined &&
                feedbackMeta.column !== undefined && (
                  <span
                    className="cj-badge cj-badge--pos"
                    data-testid="cj-error-location"
                  >
                    {t("locationBadge", {
                      line: feedbackMeta.line,
                      column: feedbackMeta.column,
                    })}
                  </span>
                )}
              {feedbackMeta.warnings.map((w) => (
                <span
                  key={w.key}
                  className="cj-badge cj-badge--warn"
                  data-testid="cj-warning-badge"
                >
                  <AlertTriangle size={12} aria-hidden="true" />
                  {w.text}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Dual-pane workspace */}
        <div className="cj-workspace">
          {/* Left pane: Raw Input */}
          <section
            className={`cj-pane${isDragging ? " is-dragging" : ""}`}
            aria-label={isCsvToJson ? t("inputTitleCsv") : t("inputTitleJson")}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {isDragging && (
              <div className="cj-drop-overlay">{t("dropOverlay")}</div>
            )}
            <div className="cj-pane-header">
              <div className="cj-pane-heading">
                <span className="cj-pane-title">
                  {isCsvToJson ? t("inputTitleCsv") : t("inputTitleJson")}
                </span>
              </div>
              <div className="cj-pane-actions">
                <button
                  type="button"
                  className={`cj-btn cj-btn--sm cj-btn--toggle${inputWrap ? " is-active" : ""}`}
                  onClick={() => setInputWrap((prev) => !prev)}
                  aria-pressed={inputWrap}
                  title={t("actionWordWrapTooltip")}
                  data-testid="cj-btn-input-wrap"
                >
                  <WrapText size={13} aria-hidden="true" />
                  {t("actionWordWrap")}
                </button>
              </div>
            </div>
            <textarea
              className={`cj-editor${inputWrap ? " cj-editor--wrap" : ""}`}
              value={input}
              onChange={(e) => handleInputChange(e.target.value)}
              onKeyDown={handleEditorKeyDown}
              placeholder={
                isCsvToJson
                  ? t("inputPlaceholderCsv")
                  : t("inputPlaceholderJson")
              }
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              aria-label={
                isCsvToJson ? t("inputTitleCsv") : t("inputTitleJson")
              }
              data-testid="cj-input"
            />
            <div className="cj-pane-footer">
              <span>
                {t("metricsInput", {
                  lines: inputMetrics.lines.toLocaleString(),
                  bytes: formatByteSize(inputMetrics.bytes),
                })}
              </span>
            </div>
          </section>

          {/* Right pane: Read-only Output (Source / Table views) */}
          <section
            className="cj-pane"
            aria-label={
              isCsvToJson ? t("outputTitleJson") : t("outputTitleCsv")
            }
          >
            <div className="cj-pane-header">
              <div className="cj-pane-heading">
                <span className="cj-pane-title">
                  {isCsvToJson ? t("outputTitleJson") : t("outputTitleCsv")}
                </span>
                <div
                  className="cj-segmented cj-segmented--sm"
                  role="tablist"
                  aria-label={t("viewLabel")}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={outputView === "source"}
                    className={`cj-segmented-btn${outputView === "source" ? " is-active" : ""}`}
                    onClick={() => setOutputView("source")}
                    data-testid="cj-view-source"
                  >
                    <Code2 size={12} aria-hidden="true" />
                    {t("viewSource")}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={outputView === "table"}
                    className={`cj-segmented-btn${outputView === "table" ? " is-active" : ""}`}
                    onClick={() => setOutputView("table")}
                    data-testid="cj-view-table"
                  >
                    <Table2 size={12} aria-hidden="true" />
                    {t("viewTable")}
                  </button>
                </div>
              </div>
              <div className="cj-pane-actions">
                <button
                  type="button"
                  className={`cj-btn cj-btn--sm cj-btn--toggle${outputWrap ? " is-active" : ""}`}
                  onClick={() => setOutputWrap((prev) => !prev)}
                  aria-pressed={outputWrap}
                  disabled={outputView !== "source"}
                  title={t("actionWordWrapTooltip")}
                  data-testid="cj-btn-output-wrap"
                >
                  <WrapText size={13} aria-hidden="true" />
                  {t("actionWordWrap")}
                </button>
                <button
                  type="button"
                  className="cj-btn cj-btn--sm"
                  onClick={() => void handleCopyResult()}
                  disabled={!hasValidOutput}
                  data-testid="cj-btn-copy"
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
                  className="cj-btn cj-btn--sm"
                  onClick={handleDownloadResult}
                  disabled={!hasValidOutput}
                  data-testid="cj-btn-download"
                >
                  <Download size={13} aria-hidden="true" />
                  {isCsvToJson
                    ? t("actionDownloadJson")
                    : t("actionDownloadCsv")}
                </button>
              </div>
            </div>

            {outputView === "source" ? (
              <textarea
                className={`cj-editor cj-editor--readonly${outputWrap ? " cj-editor--wrap" : ""}`}
                value={validOutput ?? ""}
                readOnly
                placeholder={t("outputPlaceholderEmpty")}
                spellCheck={false}
                aria-label={
                  isCsvToJson ? t("outputTitleJson") : t("outputTitleCsv")
                }
                data-testid="cj-output"
              />
            ) : (
              <div className="cj-table-wrap" data-testid="cj-table-preview">
                {validOutcome ? (
                  <>
                    {validOutcome.preview.truncated && (
                      <div className="cj-table-notice" role="status">
                        {t("tableTruncated", {
                          shown:
                            validOutcome.preview.rows.length.toLocaleString(),
                          total:
                            validOutcome.preview.totalRows.toLocaleString(),
                        })}
                      </div>
                    )}
                    <div className="cj-table-scroll">
                      <table className="cj-table">
                        <thead>
                          <tr>
                            <th className="cj-table-index">#</th>
                            {validOutcome.preview.headers.map((header, idx) => (
                              <th key={`h-${idx}`}>{header}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {validOutcome.preview.rows.map((row, rIdx) => (
                            <tr key={`r-${rIdx}`}>
                              <td className="cj-table-index">{rIdx + 1}</td>
                              {validOutcome.preview.headers.map((_, cIdx) => (
                                <td key={`c-${rIdx}-${cIdx}`}>
                                  {row[cIdx] ?? ""}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                ) : (
                  <div className="cj-table-empty">{t("tableEmpty")}</div>
                )}
              </div>
            )}

            <div className="cj-pane-footer">
              <span>
                {validOutcome
                  ? t("metricsOutput", {
                      rows: validOutcome.rowCount.toLocaleString(),
                      cols: validOutcome.columnCount.toLocaleString(),
                      bytes: formatByteSize(validOutcome.outputBytes),
                    })
                  : "—"}
              </span>
            </div>
          </section>
        </div>
      </div>
    </ToolPageLayout>
  );
}
