/**
 * @file Unix Timestamp Converter (T-05 + merged T-48) dual-mode workbench.
 * Strictly honors SDD-T05, merged T-48 & FDS-06:
 * - Clean empty initial state (never auto-fills examples on mount)
 * - Single mode: explicit unit (seconds / milliseconds) and zone (UTC / local),
 *   strict validation without silent trimming or unit guessing, DST gap/overlap protection
 * - Batch mode (merged T-48): multiline timestamp <-> date conversion, explicit seconds/ms
 *   default + opt-in deterministic auto-unit (|value| >= 1e11 => ms), per-line error isolation,
 *   local file import, 1-based line jump, RFC 4180 CSV & JSON export, single-row inspect
 * - Pure in-memory bidirectional link with T-46 World Clock via react-router location.state
 * - Zero persistence (no localStorage, sessionStorage, or IndexedDB writes)
 *
 * 时间戳与日期转换（T-05，已合并 T-48 批量转换）工作台：纯本地计算、纯内存零持久化、与世界时钟（T-46）双向联动。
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
import { useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  Clock,
  Copy,
  Crosshair,
  Download,
  RotateCcw,
  Sparkles,
  Upload,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolPageLayout } from "../../components/Tools";
import { ToolHelpButton } from "../../components/help";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import { copyTextToClipboard } from "../../utils/browser/clipboard";
import { downloadBlob } from "../../utils/browser/fileExport";
import {
  MAX_BATCH_TIMESTAMP_BYTES,
  MAX_BATCH_TIMESTAMP_LINES,
  convertUnixTimestamp,
  convertUnixTimestampBatch,
  createTimeToolLinkState,
  detectLocalTimeZone,
  formatNowWallDateTime,
  isValidTimeToolLinkState,
  serializeBatchTimestampCsv,
  serializeBatchTimestampJson,
  type BatchTimestampRow,
  type BatchTimestampUnit,
  type TimestampBreakdown,
  type TimestampDirection,
  type TimestampErrorReason,
  type TimestampUnit,
  type TimestampZone,
} from "../../utils/time";
import { useUnixTimestampTranslation } from "./i18n";
import "./unix-timestamp.css";

type WorkbenchMode = "single" | "batch";
type BatchFilter = "all" | "ok" | "error" | "ambiguous";

const WORLD_CLOCK_PATH = "/time/world-clock";
const BATCH_PREVIEW_LIMIT = 500;

const BATCH_EXAMPLE_TS = [
  "0",
  "1700000000",
  "1700000000.125",
  "1700000000000",
  "-86400",
  "invalid_line",
].join("\n");

const BATCH_EXAMPLE_DATE = [
  "1970-01-01T00:00:00",
  "2023-11-14T22:13:20.125",
  "2026-07-15T12:30:45",
  "2026-02-29T12:00:00",
].join("\n");

export default function UnixTimestampPage() {
  const { resolvedTheme } = useTheme();
  const copy = useCatalogTranslation();
  const { label } = useUnixTimestampTranslation();
  const location = useLocation();
  const navigate = useNavigate();

  const localTimeZone = useMemo(() => detectLocalTimeZone(), []);

  // Unobtrusive 1s live reference clock in toolbar (does NOT auto-fill inputs)
  const [liveNowMs, setLiveNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => {
      setLiveNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // One-time pure in-memory route state from T-46 World Clock, T-18 Cron Parser, T-45 Date Diff, or T-47 ISO 8601 Parser
  const initialIncomingLink =
    isValidTimeToolLinkState(location.state) &&
    (location.state.sourceTool === "world-clock" ||
      location.state.sourceTool === "cron-parser" ||
      location.state.sourceTool === "date-diff" ||
      location.state.sourceTool === "iso8601-parser")
      ? location.state
      : null;

  // Top-level workbench mode: Single (T-05) | Batch (merged T-48)
  const [mode, setMode] = useState<WorkbenchMode>("single");

  // Single Mode — Left panel: Timestamp -> Date (empty on initial mount unless linked from another time tool)
  const [tsInput, setTsInput] = useState<string>(() =>
    initialIncomingLink
      ? String(Math.trunc(initialIncomingLink.instantMs))
      : "",
  );
  const [tsUnit, setTsUnit] = useState<TimestampUnit>(() =>
    initialIncomingLink ? "milliseconds" : "seconds",
  );
  const [tsZone, setTsZone] = useState<TimestampZone>("UTC");
  const [linkedSource, setLinkedSource] = useState<{
    tool: "world-clock" | "cron-parser" | "date-diff" | "iso8601-parser";
    label: string;
  } | null>(() =>
    initialIncomingLink &&
    (initialIncomingLink.sourceTool === "world-clock" ||
      initialIncomingLink.sourceTool === "cron-parser" ||
      initialIncomingLink.sourceTool === "date-diff" ||
      initialIncomingLink.sourceTool === "iso8601-parser")
      ? {
          tool: initialIncomingLink.sourceTool,
          label: initialIncomingLink.sourceLabel ?? "",
        }
      : null,
  );

  // Single Mode — Right panel: Date -> Timestamp (empty on initial mount)
  const [dateInput, setDateInput] = useState<string>("");
  const [dateZone, setDateZone] = useState<TimestampZone>("UTC");
  const [dateUnit, setDateUnit] = useState<TimestampUnit>("seconds");
  const [ambiguityChoice, setAmbiguityChoice] = useState<number | undefined>(
    undefined,
  );

  // Batch Mode (merged T-48) — pure in-memory, clean empty on mount
  const [batchInput, setBatchInput] = useState<string>("");
  const [batchDirection, setBatchDirection] =
    useState<TimestampDirection>("timestamp-to-date");
  const [batchUnit, setBatchUnit] = useState<BatchTimestampUnit>("seconds");
  const [batchZone, setBatchZone] = useState<TimestampZone>("UTC");
  const [batchFilter, setBatchFilter] = useState<BatchFilter>("all");
  const [showAllBatchRows, setShowAllBatchRows] = useState<boolean>(false);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);

  const batchTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const deferredBatchInput = useDeferredValue(batchInput);

  // Clear one-time route state after consumption so refreshing restores clean empty state
  useEffect(() => {
    if (
      isValidTimeToolLinkState(location.state) &&
      (location.state.sourceTool === "world-clock" ||
        location.state.sourceTool === "cron-parser" ||
        location.state.sourceTool === "date-diff" ||
        location.state.sourceTool === "iso8601-parser")
    ) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  const tsResult = useMemo(() => {
    if (tsInput === "") return null;
    return convertUnixTimestamp({
      value: tsInput,
      direction: "timestamp-to-date",
      unit: tsUnit,
      zone: tsZone,
      localTimeZone,
    });
  }, [tsInput, tsUnit, tsZone, localTimeZone]);

  const dateResult = useMemo(() => {
    if (dateInput === "") return null;
    return convertUnixTimestamp({
      value: dateInput,
      direction: "date-to-timestamp",
      unit: dateUnit,
      zone: dateZone,
      localTimeZone,
      ambiguityChoice,
    });
  }, [dateInput, dateUnit, dateZone, localTimeZone, ambiguityChoice]);

  const batchLineCount = useMemo(() => {
    if (batchInput === "") return 0;
    return batchInput.split(/\r\n|\r|\n/).length;
  }, [batchInput]);

  const effectiveBatchUnit: BatchTimestampUnit =
    batchDirection === "date-to-timestamp" && batchUnit === "auto"
      ? "seconds"
      : batchUnit;

  const batchResult = useMemo(() => {
    if (deferredBatchInput === "") return null;
    return convertUnixTimestampBatch(deferredBatchInput, {
      direction: batchDirection,
      unit: effectiveBatchUnit,
      zone: batchZone,
      localTimeZone,
    });
  }, [
    deferredBatchInput,
    batchDirection,
    effectiveBatchUnit,
    batchZone,
    localTimeZone,
  ]);

  const filteredBatchRows = useMemo(() => {
    if (!batchResult || batchResult.status !== "ok") return [];
    if (batchFilter === "all") return batchResult.rows;
    return batchResult.rows.filter((row) => row.status === batchFilter);
  }, [batchResult, batchFilter]);

  const visibleBatchRows = useMemo(() => {
    if (showAllBatchRows || filteredBatchRows.length <= BATCH_PREVIEW_LIMIT) {
      return filteredBatchRows;
    }
    return filteredBatchRows.slice(0, BATCH_PREVIEW_LIMIT);
  }, [filteredBatchRows, showAllBatchRows]);

  const handleCopy = useCallback(
    async (value: string, fieldLabel: string) => {
      const ok = await copyTextToClipboard(value);
      if (ok) {
        toast.success(label("copiedToast", { label: fieldLabel, value }));
      } else {
        toast.error(label("copyFailedToast"));
      }
    },
    [label],
  );

  const handleViewInWorldClock = useCallback(
    (instantMs: number, zoneLabel: string) => {
      const state = createTimeToolLinkState(
        instantMs,
        "unix-timestamp",
        zoneLabel,
      );
      navigate(WORLD_CLOCK_PATH, { state });
    },
    [navigate],
  );

  const handleInspectBatchRow = useCallback(
    (row: BatchTimestampRow) => {
      if (row.status === "ok" && row.breakdown) {
        setLinkedSource(null);
        setTsInput(row.breakdown.unixMilliseconds);
        setTsUnit("milliseconds");
        setTsZone(batchZone);
        setMode("single");
        return;
      }
      if (row.status === "ambiguous") {
        setDateInput(row.input);
        setDateZone("local");
        setDateUnit(
          effectiveBatchUnit === "milliseconds" ? "milliseconds" : "seconds",
        );
        setAmbiguityChoice(undefined);
        setMode("single");
      }
    },
    [batchZone, effectiveBatchUnit],
  );

  const handleJumpToBatchLine = useCallback((lineNumber: number) => {
    const el = batchTextareaRef.current;
    if (!el) return;
    const text = el.value;
    const lines = text.split(/\r\n|\r|\n/);
    const idx = Math.max(0, Math.min(lineNumber - 1, lines.length - 1));
    let start = 0;
    for (let i = 0; i < idx; i++) {
      // Account for exact line break length in original string
      const nextPos = text.indexOf(lines[i], start) + lines[i].length;
      if (text[nextPos] === "\r" && text[nextPos + 1] === "\n") {
        start = nextPos + 2;
      } else if (text[nextPos] === "\r" || text[nextPos] === "\n") {
        start = nextPos + 1;
      } else {
        start = nextPos;
      }
    }
    const end = start + (lines[idx]?.length ?? 0);
    el.focus();
    el.setSelectionRange(start, end);
  }, []);

  const loadLocalBatchFile = useCallback(
    (file: File) => {
      if (file.size > MAX_BATCH_TIMESTAMP_BYTES) {
        toast.error(label("batchImportLimitError"));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setBatchInput(reader.result);
          setShowAllBatchRows(false);
          setBatchFilter("all");
        }
      };
      reader.onerror = () => {
        toast.error(label("batchImportReadError"));
      };
      reader.readAsText(file, "utf-8");
    },
    [label],
  );

  const handleFileInputChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        loadLocalBatchFile(file);
      }
      e.target.value = "";
    },
    [loadLocalBatchFile],
  );

  const handleBatchDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDraggingFile(false);
      const file = e.dataTransfer.files?.[0];
      if (file) {
        loadLocalBatchFile(file);
      }
    },
    [loadLocalBatchFile],
  );

  const handleCopyBatchValid = useCallback(async () => {
    if (!batchResult || batchResult.status !== "ok") return;
    const validOutputs = batchResult.rows
      .filter((r) => r.status === "ok" && r.output !== undefined)
      .map((r) => r.output as string);
    if (validOutputs.length === 0) return;
    const ok = await copyTextToClipboard(validOutputs.join("\n"));
    if (ok) {
      toast.success(
        label("batchCopiedValidToast", { count: validOutputs.length }),
      );
    } else {
      toast.error(label("copyFailedToast"));
    }
  }, [batchResult, label]);

  const handleExportBatchCsv = useCallback(() => {
    if (!batchResult || batchResult.status !== "ok") return;
    const csv = serializeBatchTimestampCsv(batchResult);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    downloadBlob(blob, "batch-timestamps.csv");
    toast.success(
      label("batchExportedToast", {
        format: "CSV",
        count: batchResult.rows.length,
      }),
    );
  }, [batchResult, label]);

  const handleExportBatchJson = useCallback(() => {
    if (!batchResult || batchResult.status !== "ok") return;
    const json = serializeBatchTimestampJson(batchResult);
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    downloadBlob(blob, "batch-timestamps.json");
    toast.success(
      label("batchExportedToast", {
        format: "JSON",
        count: batchResult.rows.length,
      }),
    );
  }, [batchResult, label]);

  const renderErrorReason = (reason: TimestampErrorReason): string => {
    switch (reason) {
      case "empty":
        return label("errEmpty");
      case "whitespace":
        return label("errWhitespace");
      case "too-many-decimals":
        return label("errTooManyDecimals");
      case "milliseconds-must-be-integer":
        return label("errMsMustBeInteger");
      case "out-of-range":
        return label("errOutOfRange");
      case "offset-not-allowed":
        return label("errOffsetNotAllowed");
      case "invalid-datetime":
        return label("errInvalidDateTime");
      case "invalid-timezone":
        return label("errInvalidTimeZone");
      case "dst-gap":
        return label("errDstGap");
      case "invalid-ambiguity-choice":
        return label("errInvalidAmbiguityChoice");
      default:
        return label("errInvalidTimestamp");
    }
  };

  const renderBreakdownCard = (
    data: TimestampBreakdown,
    zoneTag: string,
    panelKey: "ts" | "date",
  ) => {
    const rows =
      panelKey === "ts"
        ? [
            { key: label("rowIsoUtc"), val: data.isoUtc },
            { key: label("rowIsoLocal"), val: data.isoLocal },
            { key: label("rowUtcReadable"), val: data.utcReadable },
            { key: label("rowLocalReadable"), val: data.localReadable },
            { key: label("rowUnixSec"), val: data.unixSeconds },
            { key: label("rowUnixMs"), val: data.unixMilliseconds },
          ]
        : [
            { key: label("rowUnixSec"), val: data.unixSeconds },
            { key: label("rowUnixMs"), val: data.unixMilliseconds },
            { key: label("rowIsoUtc"), val: data.isoUtc },
            { key: label("rowIsoLocal"), val: data.isoLocal },
            { key: label("rowLocalReadable"), val: data.localReadable },
          ];

    return (
      <div className="ut-result-card" data-testid={`ut-result-${panelKey}`}>
        <div className="ut-result-head">
          <span className="ut-result-label">
            {label("resultPrimary")} · {data.localTimeZone} (
            {data.isLocalDst ? label("dstActive") : label("stdTime")})
          </span>
          <div className="ut-result-actions">
            <button
              type="button"
              className="ut-btn"
              onClick={() => handleCopy(data.value, label("resultPrimary"))}
            >
              <Copy size={12} aria-hidden="true" />
              {label("copy")}
            </button>
            <button
              type="button"
              className="ut-btn ut-btn-link"
              data-testid={`ut-open-world-clock-${panelKey}`}
              onClick={() => handleViewInWorldClock(data.instantMs, zoneTag)}
            >
              {label("viewInWorldClock")}
              <ArrowUpRight size={13} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          className="ut-result-primary"
          data-testid={`ut-primary-${panelKey}`}
        >
          {data.value}
        </div>

        <div className="ut-breakdown-list">
          {rows.map((row) => (
            <div key={row.key} className="ut-breakdown-row">
              <span className="ut-breakdown-key">{row.key}</span>
              <span className="ut-breakdown-val-wrap">
                <span className="ut-breakdown-val" title={row.val}>
                  {row.val}
                </span>
                <button
                  type="button"
                  className="ut-icon-copy"
                  title={`${label("copy")} ${row.key}`}
                  aria-label={`${label("copy")} ${row.key}`}
                  onClick={() => handleCopy(row.val, row.key)}
                >
                  <Copy size={12} aria-hidden="true" />
                </button>
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const liveSecStr = String(Math.floor(liveNowMs / 1000));
  const liveMsStr = String(liveNowMs);

  return (
    <ToolPageLayout
      title={copy.tool("unix-timestamp", "name")}
      description={copy.tool("unix-timestamp", "description")}
    >
      <Toaster theme={resolvedTheme} position="bottom-right" />

      <div className="ut-workspace">
        {/* Compact single-row toolbar (<= 44px) */}
        <div
          className="ut-toolbar"
          role="toolbar"
          aria-label={copy.tool("unix-timestamp", "name")}
        >
          <div className="ut-toolbar-left">
            <div
              className="ut-segmented ut-mode-switch"
              role="group"
              aria-label={label("modeAriaLabel")}
            >
              <button
                type="button"
                data-testid="ut-mode-single"
                className={`ut-seg-btn${mode === "single" ? " is-active" : ""}`}
                aria-pressed={mode === "single"}
                onClick={() => setMode("single")}
              >
                {label("modeSingle")}
              </button>
              <button
                type="button"
                data-testid="ut-mode-batch"
                className={`ut-seg-btn${mode === "batch" ? " is-active" : ""}`}
                aria-pressed={mode === "batch"}
                onClick={() => setMode("batch")}
              >
                {label("modeBatch")}
              </button>
            </div>

            <div className="ut-now-chip">
              <span className="ut-now-dot" aria-hidden="true" />
              <span>{label("nowTickerLabel")}</span>
              <button
                type="button"
                className="ut-now-btn"
                title={label("nowCopySec")}
                onClick={() => handleCopy(liveSecStr, label("rowUnixSec"))}
              >
                {liveSecStr}s
              </button>
              <span className="ut-now-sep" aria-hidden="true">
                |
              </span>
              <button
                type="button"
                className="ut-now-btn"
                title={label("nowCopyMs")}
                onClick={() => handleCopy(liveMsStr, label("rowUnixMs"))}
              >
                {liveMsStr}ms
              </button>
            </div>
            <span className="ut-zone-pill">{localTimeZone}</span>
          </div>

          <div className="ut-toolbar-right">
            <ToolHelpButton toolId="unix-timestamp" />
          </div>
        </div>

        {mode === "single" ? (
          /* Single Mode: Dual-panel workbench (T-05) */
          <div className="ut-grid">
            {/* Left Panel: Timestamp -> Date */}
            <section className="ut-panel" aria-label={label("tsToDateTitle")}>
              <div className="ut-panel-header">
                <div className="ut-panel-title-group">
                  <h2 className="ut-panel-title">{label("tsToDateTitle")}</h2>
                  {linkedSource !== null && (
                    <span
                      className="ut-source-pill"
                      data-testid="ut-source-badge"
                    >
                      {linkedSource.tool === "cron-parser"
                        ? linkedSource.label
                          ? label("fromCronParserWithLabel", {
                              label: linkedSource.label,
                            })
                          : label("fromCronParser")
                        : linkedSource.tool === "date-diff"
                          ? linkedSource.label
                            ? label("fromDateDiffWithLabel", {
                                label: linkedSource.label,
                              })
                            : label("fromDateDiff")
                          : linkedSource.tool === "iso8601-parser"
                            ? linkedSource.label
                              ? label("fromIso8601WithLabel", {
                                  label: linkedSource.label,
                                })
                              : label("fromIso8601")
                            : linkedSource.label
                              ? label("fromWorldClockWithLabel", {
                                  label: linkedSource.label,
                                })
                              : label("fromWorldClock")}
                    </span>
                  )}
                </div>
                <div className="ut-panel-quick-actions">
                  <button
                    type="button"
                    className="ut-btn"
                    onClick={() => {
                      const now = Date.now();
                      setLinkedSource(null);
                      setTsInput(
                        tsUnit === "seconds"
                          ? String(Math.floor(now / 1000))
                          : String(now),
                      );
                    }}
                  >
                    <Clock size={12} aria-hidden="true" />
                    {label("useNow")}
                  </button>
                  <button
                    type="button"
                    className="ut-btn"
                    disabled={tsInput === ""}
                    onClick={() => {
                      setTsInput("");
                      setLinkedSource(null);
                    }}
                  >
                    <RotateCcw size={12} aria-hidden="true" />
                    {label("clear")}
                  </button>
                </div>
              </div>

              <div className="ut-controls-row">
                <div className="ut-control-group">
                  <span className="ut-control-label">{label("unitLabel")}</span>
                  <div
                    className="ut-segmented"
                    role="group"
                    aria-label="Timestamp unit"
                  >
                    <button
                      type="button"
                      className={`ut-seg-btn${tsUnit === "seconds" ? " is-active" : ""}`}
                      aria-pressed={tsUnit === "seconds"}
                      onClick={() => setTsUnit("seconds")}
                    >
                      {label("unitSeconds")}
                    </button>
                    <button
                      type="button"
                      className={`ut-seg-btn${tsUnit === "milliseconds" ? " is-active" : ""}`}
                      aria-pressed={tsUnit === "milliseconds"}
                      onClick={() => setTsUnit("milliseconds")}
                    >
                      {label("unitMilliseconds")}
                    </button>
                  </div>
                </div>

                <div className="ut-control-group">
                  <span className="ut-control-label">{label("zoneLabel")}</span>
                  <div
                    className="ut-segmented"
                    role="group"
                    aria-label="Output zone"
                  >
                    <button
                      type="button"
                      className={`ut-seg-btn${tsZone === "UTC" ? " is-active" : ""}`}
                      aria-pressed={tsZone === "UTC"}
                      onClick={() => setTsZone("UTC")}
                    >
                      {label("zoneUtc")}
                    </button>
                    <button
                      type="button"
                      className={`ut-seg-btn${tsZone === "local" ? " is-active" : ""}`}
                      aria-pressed={tsZone === "local"}
                      onClick={() => setTsZone("local")}
                    >
                      {label("zoneLocal")}
                    </button>
                  </div>
                </div>
              </div>

              <div className="ut-field">
                <label className="ut-field-label" htmlFor="ut-ts-input">
                  {label("tsInputLabel")}
                </label>
                <input
                  id="ut-ts-input"
                  type="text"
                  inputMode="decimal"
                  spellCheck={false}
                  autoComplete="off"
                  className={`ut-input${tsResult?.status === "error" ? " has-error" : ""}`}
                  placeholder={
                    tsUnit === "seconds"
                      ? label("tsPlaceholderSec")
                      : label("tsPlaceholderMs")
                  }
                  value={tsInput}
                  onChange={(e) => {
                    setTsInput(e.target.value);
                    setLinkedSource(null);
                  }}
                />
              </div>

              {tsResult === null && (
                <div className="ut-empty-hint">{label("emptyHintTs")}</div>
              )}

              {tsResult?.status === "error" && (
                <div className="ut-alert" role="alert">
                  <div className="ut-alert-title">
                    <AlertTriangle size={14} aria-hidden="true" />
                    {renderErrorReason(tsResult.reason)}
                  </div>
                </div>
              )}

              {tsResult?.status === "ok" &&
                renderBreakdownCard(
                  tsResult.data,
                  tsZone === "UTC" ? "UTC" : localTimeZone,
                  "ts",
                )}
            </section>

            {/* Right Panel: Date -> Timestamp */}
            <section className="ut-panel" aria-label={label("dateToTsTitle")}>
              <div className="ut-panel-header">
                <div className="ut-panel-title-group">
                  <h2 className="ut-panel-title">{label("dateToTsTitle")}</h2>
                </div>
                <div className="ut-panel-quick-actions">
                  <button
                    type="button"
                    className="ut-btn"
                    onClick={() => {
                      setAmbiguityChoice(undefined);
                      setDateInput(
                        formatNowWallDateTime(
                          Date.now(),
                          dateZone,
                          localTimeZone,
                        ),
                      );
                    }}
                  >
                    <Clock size={12} aria-hidden="true" />
                    {label("useNow")}
                  </button>
                  <button
                    type="button"
                    className="ut-btn"
                    disabled={dateInput === ""}
                    onClick={() => {
                      setDateInput("");
                      setAmbiguityChoice(undefined);
                    }}
                  >
                    <RotateCcw size={12} aria-hidden="true" />
                    {label("clear")}
                  </button>
                </div>
              </div>

              <div className="ut-controls-row">
                <div className="ut-control-group">
                  <span className="ut-control-label">{label("zoneLabel")}</span>
                  <div
                    className="ut-segmented"
                    role="group"
                    aria-label="Input zone"
                  >
                    <button
                      type="button"
                      className={`ut-seg-btn${dateZone === "UTC" ? " is-active" : ""}`}
                      aria-pressed={dateZone === "UTC"}
                      onClick={() => {
                        setDateZone("UTC");
                        setAmbiguityChoice(undefined);
                      }}
                    >
                      {label("zoneUtc")}
                    </button>
                    <button
                      type="button"
                      className={`ut-seg-btn${dateZone === "local" ? " is-active" : ""}`}
                      aria-pressed={dateZone === "local"}
                      onClick={() => {
                        setDateZone("local");
                        setAmbiguityChoice(undefined);
                      }}
                    >
                      {label("zoneLocal")}
                    </button>
                  </div>
                </div>

                <div className="ut-control-group">
                  <span className="ut-control-label">{label("unitLabel")}</span>
                  <div
                    className="ut-segmented"
                    role="group"
                    aria-label="Output unit"
                  >
                    <button
                      type="button"
                      className={`ut-seg-btn${dateUnit === "seconds" ? " is-active" : ""}`}
                      aria-pressed={dateUnit === "seconds"}
                      onClick={() => setDateUnit("seconds")}
                    >
                      {label("unitSeconds")}
                    </button>
                    <button
                      type="button"
                      className={`ut-seg-btn${dateUnit === "milliseconds" ? " is-active" : ""}`}
                      aria-pressed={dateUnit === "milliseconds"}
                      onClick={() => setDateUnit("milliseconds")}
                    >
                      {label("unitMilliseconds")}
                    </button>
                  </div>
                </div>
              </div>

              <div className="ut-field">
                <label className="ut-field-label" htmlFor="ut-date-input">
                  {label("dateInputLabel")}
                </label>
                <input
                  id="ut-date-input"
                  type="text"
                  spellCheck={false}
                  autoComplete="off"
                  className={`ut-input${dateResult?.status === "error" ? " has-error" : ""}`}
                  placeholder={label("datePlaceholder")}
                  value={dateInput}
                  onChange={(e) => {
                    setDateInput(e.target.value);
                    setAmbiguityChoice(undefined);
                  }}
                />
              </div>

              {dateResult === null && (
                <div className="ut-empty-hint">{label("emptyHintDate")}</div>
              )}

              {dateResult?.status === "error" && (
                <div className="ut-alert" role="alert">
                  <div className="ut-alert-title">
                    <AlertTriangle size={14} aria-hidden="true" />
                    {renderErrorReason(dateResult.reason)}
                  </div>
                </div>
              )}

              {dateResult?.status === "ambiguous" && (
                <div className="ut-alert is-warning" role="status">
                  <div className="ut-alert-title">
                    <AlertTriangle size={14} aria-hidden="true" />
                    {label("dstAmbiguousTitle")}
                  </div>
                  <div className="ut-alert-desc">
                    {label("dstAmbiguousDesc", {
                      time: dateResult.localDateTime,
                      zone: dateResult.timeZone,
                    })}
                  </div>
                  <div className="ut-dst-candidates">
                    {dateResult.candidates.map((cand) => (
                      <button
                        key={cand.instantMs}
                        type="button"
                        className="ut-dst-btn"
                        onClick={() => setAmbiguityChoice(cand.instantMs)}
                      >
                        {cand.shortName} ({cand.formattedOffset}) ·{" "}
                        {cand.isDst ? label("dstActive") : label("stdTime")}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {dateResult?.status === "ok" &&
                renderBreakdownCard(
                  dateResult.data,
                  dateZone === "UTC" ? "UTC" : localTimeZone,
                  "date",
                )}
            </section>
          </div>
        ) : (
          /* Batch Mode: Multiline Timestamp <-> Date Workbench (merged T-48) */
          <div className="ut-batch-grid" data-testid="ut-batch-workbench">
            {/* Left Panel: Batch Input & Options */}
            <section
              className={`ut-panel ut-batch-input-panel${isDraggingFile ? " is-dragging" : ""}`}
              aria-label={label("batchInputTitle")}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingFile(true);
              }}
              onDragLeave={() => setIsDraggingFile(false)}
              onDrop={handleBatchDrop}
            >
              <div className="ut-panel-header">
                <div className="ut-panel-title-group">
                  <h2 className="ut-panel-title">{label("batchInputTitle")}</h2>
                  <span className="ut-line-counter">
                    {label("batchLineStats", {
                      lines: batchLineCount,
                      max: MAX_BATCH_TIMESTAMP_LINES.toLocaleString(),
                    })}
                  </span>
                </div>
                <div className="ut-panel-quick-actions">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,.csv,.log,text/plain,text/csv"
                    className="ut-sr-only"
                    onChange={handleFileInputChange}
                  />
                  <button
                    type="button"
                    className="ut-btn"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={12} aria-hidden="true" />
                    {label("batchImportFile")}
                  </button>
                  <button
                    type="button"
                    className="ut-btn"
                    data-testid="ut-batch-example"
                    onClick={() => {
                      setBatchInput(
                        batchDirection === "timestamp-to-date"
                          ? BATCH_EXAMPLE_TS
                          : BATCH_EXAMPLE_DATE,
                      );
                      setShowAllBatchRows(false);
                      setBatchFilter("all");
                    }}
                  >
                    <Sparkles size={12} aria-hidden="true" />
                    {label("batchLoadExample")}
                  </button>
                  <button
                    type="button"
                    className="ut-btn"
                    disabled={batchInput === ""}
                    onClick={() => {
                      setBatchInput("");
                      setShowAllBatchRows(false);
                      setBatchFilter("all");
                    }}
                  >
                    <RotateCcw size={12} aria-hidden="true" />
                    {label("clear")}
                  </button>
                </div>
              </div>

              <div className="ut-controls-row">
                <div className="ut-control-group">
                  <span className="ut-control-label">
                    {label("batchDirectionLabel")}
                  </span>
                  <div
                    className="ut-segmented"
                    role="group"
                    aria-label={label("batchDirectionLabel")}
                  >
                    <button
                      type="button"
                      data-testid="ut-batch-dir-ts"
                      className={`ut-seg-btn${batchDirection === "timestamp-to-date" ? " is-active" : ""}`}
                      aria-pressed={batchDirection === "timestamp-to-date"}
                      onClick={() => {
                        setBatchDirection("timestamp-to-date");
                        setBatchFilter("all");
                      }}
                    >
                      {label("tsToDateTitle")}
                    </button>
                    <button
                      type="button"
                      data-testid="ut-batch-dir-date"
                      className={`ut-seg-btn${batchDirection === "date-to-timestamp" ? " is-active" : ""}`}
                      aria-pressed={batchDirection === "date-to-timestamp"}
                      onClick={() => {
                        setBatchDirection("date-to-timestamp");
                        setBatchFilter("all");
                      }}
                    >
                      {label("dateToTsTitle")}
                    </button>
                  </div>
                </div>

                <div className="ut-control-group">
                  <span className="ut-control-label">{label("unitLabel")}</span>
                  <div
                    className="ut-segmented"
                    role="group"
                    aria-label={label("unitLabel")}
                  >
                    <button
                      type="button"
                      data-testid="ut-batch-unit-sec"
                      className={`ut-seg-btn${effectiveBatchUnit === "seconds" ? " is-active" : ""}`}
                      aria-pressed={effectiveBatchUnit === "seconds"}
                      onClick={() => setBatchUnit("seconds")}
                    >
                      {label("unitSeconds")}
                    </button>
                    <button
                      type="button"
                      data-testid="ut-batch-unit-ms"
                      className={`ut-seg-btn${effectiveBatchUnit === "milliseconds" ? " is-active" : ""}`}
                      aria-pressed={effectiveBatchUnit === "milliseconds"}
                      onClick={() => setBatchUnit("milliseconds")}
                    >
                      {label("unitMilliseconds")}
                    </button>
                    {batchDirection === "timestamp-to-date" && (
                      <button
                        type="button"
                        data-testid="ut-batch-unit-auto"
                        className={`ut-seg-btn${effectiveBatchUnit === "auto" ? " is-active" : ""}`}
                        aria-pressed={effectiveBatchUnit === "auto"}
                        onClick={() => setBatchUnit("auto")}
                      >
                        {label("batchUnitAuto")}
                      </button>
                    )}
                  </div>
                </div>

                <div className="ut-control-group">
                  <span className="ut-control-label">{label("zoneLabel")}</span>
                  <div
                    className="ut-segmented"
                    role="group"
                    aria-label={label("zoneLabel")}
                  >
                    <button
                      type="button"
                      className={`ut-seg-btn${batchZone === "UTC" ? " is-active" : ""}`}
                      aria-pressed={batchZone === "UTC"}
                      onClick={() => setBatchZone("UTC")}
                    >
                      {label("zoneUtc")}
                    </button>
                    <button
                      type="button"
                      className={`ut-seg-btn${batchZone === "local" ? " is-active" : ""}`}
                      aria-pressed={batchZone === "local"}
                      onClick={() => setBatchZone("local")}
                    >
                      {label("zoneLocal")}
                    </button>
                  </div>
                </div>
              </div>

              <textarea
                ref={batchTextareaRef}
                id="ut-batch-input"
                data-testid="ut-batch-input"
                spellCheck={false}
                autoComplete="off"
                className="ut-batch-textarea"
                placeholder={
                  batchDirection === "timestamp-to-date"
                    ? label("batchPlaceholderTs")
                    : label("batchPlaceholderDate")
                }
                value={batchInput}
                onChange={(e) => {
                  setBatchInput(e.target.value);
                  setShowAllBatchRows(false);
                }}
              />

              <div className="ut-batch-foot-hint">{label("batchDropHint")}</div>
            </section>

            {/* Right Panel: Batch Results & Export */}
            <section
              className="ut-panel ut-batch-output-panel"
              aria-label={label("batchOutputTitle")}
            >
              <div className="ut-panel-header">
                <div className="ut-panel-title-group">
                  <h2 className="ut-panel-title">
                    {label("batchOutputTitle")}
                  </h2>
                </div>
                <div className="ut-panel-quick-actions">
                  <button
                    type="button"
                    className="ut-btn"
                    data-testid="ut-batch-copy-valid"
                    disabled={
                      !batchResult ||
                      batchResult.status !== "ok" ||
                      batchResult.okCount === 0
                    }
                    onClick={handleCopyBatchValid}
                  >
                    <Copy size={12} aria-hidden="true" />
                    {label("batchCopyValid")}
                  </button>
                  <button
                    type="button"
                    className="ut-btn"
                    data-testid="ut-batch-export-csv"
                    disabled={!batchResult || batchResult.status !== "ok"}
                    onClick={handleExportBatchCsv}
                  >
                    <Download size={12} aria-hidden="true" />
                    {label("batchExportCsv")}
                  </button>
                  <button
                    type="button"
                    className="ut-btn"
                    data-testid="ut-batch-export-json"
                    disabled={!batchResult || batchResult.status !== "ok"}
                    onClick={handleExportBatchJson}
                  >
                    <Download size={12} aria-hidden="true" />
                    {label("batchExportJson")}
                  </button>
                </div>
              </div>

              {batchResult === null && (
                <div className="ut-empty-hint">{label("batchEmptyHint")}</div>
              )}

              {batchResult?.status === "error" && (
                <div
                  className="ut-alert"
                  role="alert"
                  data-testid="ut-batch-error"
                >
                  <div className="ut-alert-title">
                    <AlertTriangle size={14} aria-hidden="true" />
                    {batchResult.reason === "input-too-large"
                      ? label("batchErrTooLarge", {
                          actual: (batchResult.actual ?? 0).toLocaleString(),
                        })
                      : batchResult.reason === "too-many-lines"
                        ? label("batchErrTooManyLines", {
                            limit: (
                              batchResult.limit ?? MAX_BATCH_TIMESTAMP_LINES
                            ).toLocaleString(),
                            actual: (batchResult.actual ?? 0).toLocaleString(),
                          })
                        : batchResult.reason === "unpaired-surrogate"
                          ? label("batchErrUnpairedSurrogate")
                          : batchResult.reason === "invalid-timezone"
                            ? label("errInvalidTimeZone")
                            : label("errEmpty")}
                  </div>
                </div>
              )}

              {batchResult?.status === "ok" && (
                <>
                  <div
                    className="ut-batch-summary"
                    data-testid="ut-batch-summary"
                  >
                    <span className="ut-stat-pill">
                      {label("batchSummaryTotal", {
                        count: batchResult.totalLines,
                      })}
                    </span>
                    <span className="ut-stat-pill is-ok">
                      {label("batchSummaryOk", { count: batchResult.okCount })}
                    </span>
                    {batchResult.errorCount > 0 && (
                      <span className="ut-stat-pill is-error">
                        {label("batchSummaryError", {
                          count: batchResult.errorCount,
                        })}
                      </span>
                    )}
                    {batchResult.ambiguousCount > 0 && (
                      <span className="ut-stat-pill is-warning">
                        {label("batchSummaryAmbiguous", {
                          count: batchResult.ambiguousCount,
                        })}
                      </span>
                    )}
                    {batchResult.emptyCount > 0 && (
                      <span className="ut-stat-pill is-muted">
                        {label("batchSummaryEmpty", {
                          count: batchResult.emptyCount,
                        })}
                      </span>
                    )}
                    {batchResult.warnings.includes("bom-stripped") && (
                      <span className="ut-stat-pill is-warning">
                        {label("batchBomWarning")}
                      </span>
                    )}
                  </div>

                  <div
                    className="ut-batch-filters"
                    role="group"
                    aria-label="Filter batch rows"
                  >
                    <button
                      type="button"
                      className={`ut-filter-btn${batchFilter === "all" ? " is-active" : ""}`}
                      onClick={() => {
                        setBatchFilter("all");
                        setShowAllBatchRows(false);
                      }}
                    >
                      {label("batchFilterAll")} ({batchResult.totalLines})
                    </button>
                    <button
                      type="button"
                      className={`ut-filter-btn${batchFilter === "ok" ? " is-active" : ""}`}
                      onClick={() => {
                        setBatchFilter("ok");
                        setShowAllBatchRows(false);
                      }}
                    >
                      {label("batchFilterOk")} ({batchResult.okCount})
                    </button>
                    <button
                      type="button"
                      className={`ut-filter-btn${batchFilter === "error" ? " is-active" : ""}`}
                      onClick={() => {
                        setBatchFilter("error");
                        setShowAllBatchRows(false);
                      }}
                    >
                      {label("batchFilterError")} ({batchResult.errorCount})
                    </button>
                    {batchResult.ambiguousCount > 0 && (
                      <button
                        type="button"
                        className={`ut-filter-btn${batchFilter === "ambiguous" ? " is-active" : ""}`}
                        onClick={() => {
                          setBatchFilter("ambiguous");
                          setShowAllBatchRows(false);
                        }}
                      >
                        {label("batchFilterAmbiguous")} (
                        {batchResult.ambiguousCount})
                      </button>
                    )}
                  </div>

                  {filteredBatchRows.length === 0 ? (
                    <div className="ut-empty-hint">
                      {label("batchNoMatchingRows")}
                    </div>
                  ) : (
                    <div className="ut-batch-table-wrap">
                      <table
                        className="ut-batch-table"
                        data-testid="ut-batch-table"
                      >
                        <thead>
                          <tr>
                            <th className="ut-col-line">
                              {label("batchColLine")}
                            </th>
                            <th className="ut-col-input">
                              {label("batchColInput")}
                            </th>
                            <th className="ut-col-output">
                              {label("batchColOutput")}
                            </th>
                            <th className="ut-col-actions">
                              {label("batchColActions")}
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {visibleBatchRows.map((row) => (
                            <tr
                              key={row.line}
                              className={`ut-batch-row is-${row.status}`}
                            >
                              <td className="ut-col-line">
                                <button
                                  type="button"
                                  className="ut-line-jump-btn"
                                  title={label("batchJumpLineTitle", {
                                    line: row.line,
                                  })}
                                  onClick={() =>
                                    handleJumpToBatchLine(row.line)
                                  }
                                >
                                  {row.line}
                                </button>
                              </td>
                              <td className="ut-col-input">
                                <span
                                  className="ut-mono-cell"
                                  title={row.input}
                                >
                                  {row.input || "—"}
                                </span>
                                {effectiveBatchUnit === "auto" &&
                                  row.detectedUnit && (
                                    <span className="ut-unit-badge">
                                      {row.detectedUnit === "milliseconds"
                                        ? "ms"
                                        : "s"}
                                    </span>
                                  )}
                              </td>
                              <td className="ut-col-output">
                                {row.status === "ok" && (
                                  <span
                                    className="ut-mono-cell"
                                    title={row.output}
                                  >
                                    {row.output}
                                  </span>
                                )}
                                {row.status === "error" && (
                                  <span className="ut-row-error-text">
                                    {renderErrorReason(
                                      row.errorReason ?? "invalid-timestamp",
                                    )}
                                  </span>
                                )}
                                {row.status === "ambiguous" && (
                                  <span className="ut-row-warning-text">
                                    {label("batchStatusAmbiguous", {
                                      offsets: (row.candidates ?? [])
                                        .map((c) => c.formattedOffset)
                                        .join(" / "),
                                    })}
                                  </span>
                                )}
                                {row.status === "empty" && (
                                  <span className="ut-row-muted-text">
                                    {label("batchStatusBlank")}
                                  </span>
                                )}
                              </td>
                              <td className="ut-col-actions">
                                <div className="ut-row-actions">
                                  {row.status === "ok" && row.output && (
                                    <button
                                      type="button"
                                      className="ut-icon-copy"
                                      title={label("copy")}
                                      aria-label={`${label("copy")} #${row.line}`}
                                      onClick={() =>
                                        handleCopy(
                                          row.output as string,
                                          `#${row.line}`,
                                        )
                                      }
                                    >
                                      <Copy size={12} aria-hidden="true" />
                                    </button>
                                  )}
                                  {(row.status === "ok" ||
                                    row.status === "ambiguous") && (
                                    <button
                                      type="button"
                                      className="ut-icon-copy"
                                      title={label("batchInspectSingle")}
                                      aria-label={`${label("batchInspectSingle")} #${row.line}`}
                                      onClick={() => handleInspectBatchRow(row)}
                                    >
                                      <Crosshair size={12} aria-hidden="true" />
                                    </button>
                                  )}
                                  {row.status === "ok" && row.breakdown && (
                                    <button
                                      type="button"
                                      className="ut-icon-copy"
                                      title={label("viewInWorldClock")}
                                      aria-label={`${label("viewInWorldClock")} #${row.line}`}
                                      onClick={() =>
                                        handleViewInWorldClock(
                                          row.breakdown!.instantMs,
                                          batchZone === "UTC"
                                            ? "UTC"
                                            : localTimeZone,
                                        )
                                      }
                                    >
                                      <ArrowUpRight
                                        size={12}
                                        aria-hidden="true"
                                      />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {!showAllBatchRows &&
                    filteredBatchRows.length > BATCH_PREVIEW_LIMIT && (
                      <div className="ut-batch-truncate-bar">
                        <span>
                          {label("batchPreviewTruncated", {
                            shown: BATCH_PREVIEW_LIMIT,
                            total: filteredBatchRows.length,
                          })}
                        </span>
                        <button
                          type="button"
                          className="ut-btn"
                          onClick={() => setShowAllBatchRows(true)}
                        >
                          {label("batchShowAllRows")}
                        </button>
                      </div>
                    )}
                </>
              )}
            </section>
          </div>
        )}
      </div>
    </ToolPageLayout>
  );
}
