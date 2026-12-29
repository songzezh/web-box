/**
 * @file ISO 8601 Parser (T-47) workbench.
 * Strictly honors SRS-06, FDS-06, SDD-T47, and DESIGN.md:
 * - Clean empty initial state (never auto-fills examples on mount)
 * - Zero native Date string parsing, zero external date libraries, zero persistence, zero console logs
 * - Single-expression mode (Token Anatomy, Structured Breakdown, Multi-Format Normalization,
 *   DST Overlap selector, Duration anchor calculator, Interval bounded repeat preview)
 * - Batch multiline mode (UTF-8 BOM, CRLF/LF/CR, 1-based line jump, JSON & RFC 4180 CSV export)
 * - Pure in-memory cross-tool linking to T-05 (Unix Timestamp), T-46 (World Clock), & T-45 (Date Diff)
 *
 * ISO 8601 解析（T-47）工作台：纯浏览器本地内存、方言差异诊断、词元解剖、多格式规范化与跨工具联动。
 */
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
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
  positionToUtf16Offset,
  utf16OffsetToPosition,
} from "../../utils/jsonTool/position";
import {
  MAX_BATCH_INPUT_BYTES,
  MAX_BATCH_LINES,
  MAX_INTERVAL_PREVIEW_COUNT,
  MAX_SINGLE_INPUT_CHARS,
  applyDurationToAnchor,
  createTimeToolLinkState,
  detectLocalTimeZone,
  epochDayToUtcMidnightMs,
  formatIso8601InZone,
  parseIso8601,
  parseIso8601Batch,
  serializeIso8601BatchCsv,
  serializeIso8601BatchJson,
  type IsoBatchRowStatus,
  type IsoDialect,
  type IsoErrorCode,
  type IsoParseSuccess,
  type IsoToken,
  type IsoValueKind,
  type IsoWarningCode,
  type MissingZonePolicy,
} from "../../utils/time";
import { useIso8601Translation, type Iso8601MessageKey } from "./i18n";
import "./iso8601-parser.css";

type WorkbenchMode = "single" | "batch";
type BatchFilter = "all" | IsoBatchRowStatus;

const UNIX_TIMESTAMP_PATH = "/tools/unix-timestamp";
const WORLD_CLOCK_PATH = "/time/world-clock";
const DATE_DIFF_PATH = "/tools/date-diff";

const CURATED_IANA_ZONES = [
  "America/New_York",
  "Europe/London",
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Asia/Kolkata",
  "Australia/Sydney",
] as const;

interface ExamplePreset {
  id: string;
  labelKey: Iso8601MessageKey;
  mode: WorkbenchMode;
  value: string;
  dialect: IsoDialect;
  missingZonePolicy: MissingZonePolicy;
}

const EXAMPLE_PRESETS: readonly ExamplePreset[] = [
  {
    id: "nano-instant",
    labelKey: "exNanoInstant",
    mode: "single",
    value: "2026-12-29T16:43:00.123456789+08:00",
    dialect: "iso8601-strict",
    missingZonePolicy: "floating",
  },
  {
    id: "week-ordinal",
    labelKey: "exWeekOrdinal",
    mode: "single",
    value: "2026-W53-1",
    dialect: "iso8601-strict",
    missingZonePolicy: "floating",
  },
  {
    id: "floating-dst",
    labelKey: "exFloatingDst",
    mode: "single",
    value: "2026-11-01T01:30:00",
    dialect: "iso8601-strict",
    missingZonePolicy: "America/New_York",
  },
  {
    id: "duration-interval",
    labelKey: "exDurationInterval",
    mode: "single",
    value: "R3/2026-01-31T09:00:00Z/P1M",
    dialect: "iso8601-strict",
    missingZonePolicy: "floating",
  },
  {
    id: "dialect-diff",
    labelKey: "exDialectDiff",
    mode: "single",
    value: "2026-12-29 16:43:00-00:00",
    dialect: "iso-relaxed-diagnose",
    missingZonePolicy: "floating",
  },
  {
    id: "batch-sample",
    labelKey: "exBatchSample",
    mode: "batch",
    value: [
      "# Mixed ISO 8601 & RFC 3339 batch log timestamps",
      "2026-12-29T16:43:00.123456Z",
      "2026-W53-1",
      "2026-02-29",
      "2026-12-29T24:00:00Z",
      "2026-12-29T23:59:60Z",
      "P1Y2M3DT4H",
    ].join("\n"),
    dialect: "iso8601-strict",
    missingZonePolicy: "floating",
  },
];

function getTokenCssClass(token: IsoToken): string {
  switch (token.kind) {
    case "year":
    case "month":
    case "day":
    case "week":
    case "weekday":
    case "ordinal":
      return "is-date";
    case "hour":
    case "minute":
    case "second":
    case "fraction":
      return "is-time";
    case "offset":
    case "repeat":
      return "is-offset";
    case "separator":
      return "is-sep";
    default:
      return "";
  }
}

function getKindLabelKey(kind: IsoValueKind): Iso8601MessageKey {
  switch (kind) {
    case "instant":
      return "kindInstant";
    case "floating-datetime":
      return "kindFloating";
    case "calendar-date":
      return "kindCalendarDate";
    case "week-date":
      return "kindWeekDate";
    case "ordinal-date":
      return "kindOrdinalDate";
    case "reduced-date":
      return "kindReducedDate";
    case "duration":
      return "kindDuration";
    case "interval":
      return "kindInterval";
  }
}

export default function Iso8601ParserPage() {
  const { resolvedTheme } = useTheme();
  const copy = useCatalogTranslation();
  const { label } = useIso8601Translation();
  const navigate = useNavigate();

  const localTimeZone = useMemo(() => detectLocalTimeZone(), []);

  // Pure in-memory state — clean empty initial state, zero persistence
  const [mode, setMode] = useState<WorkbenchMode>("single");
  const [dialect, setDialect] = useState<IsoDialect>("iso8601-strict");
  const [missingZonePolicy, setMissingZonePolicy] =
    useState<MissingZonePolicy>("floating");
  const [ambiguityIndex, setAmbiguityIndex] = useState<number>(0);

  // Single mode state
  const [singleInput, setSingleInput] = useState<string>("");
  const [anchorInput, setAnchorInput] = useState<string>("");

  // Batch mode state
  const [batchInput, setBatchInput] = useState<string>("");
  const [ignoreComments, setIgnoreComments] = useState<boolean>(true);
  const [batchFilter, setBatchFilter] = useState<BatchFilter>("all");
  const [batchCursor, setBatchCursor] = useState<{ line: number; col: number }>(
    { line: 1, col: 1 },
  );
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // Explicit submit empty validation flag & examples dropdown
  const [showEmptyError, setShowEmptyError] = useState<boolean>(false);
  const [examplesOpen, setExamplesOpen] = useState<boolean>(false);

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const singleInputRef = useRef<HTMLInputElement | null>(null);
  const batchTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const deferredBatchInput = useDeferredValue(batchInput);

  // Close examples dropdown on outside click or Escape
  useEffect(() => {
    if (!examplesOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setExamplesOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExamplesOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [examplesOpen]);

  // Single parse result (synchronous pure function, never stale)
  const singleResult = useMemo(() => {
    if (singleInput.length === 0) return null;
    return parseIso8601(singleInput, {
      dialect,
      missingZonePolicy,
      displayTimeZone: localTimeZone,
      ambiguityCandidateIndex: ambiguityIndex,
    });
  }, [
    singleInput,
    dialect,
    missingZonePolicy,
    localTimeZone,
    ambiguityIndex,
  ]);

  // Batch parse result
  const batchResult = useMemo(() => {
    if (batchInput.length === 0) return null;
    return parseIso8601Batch(batchInput, {
      dialect,
      missingZonePolicy,
      displayTimeZone: localTimeZone,
      ignoreComments,
    });
  }, [batchInput, dialect, missingZonePolicy, localTimeZone, ignoreComments]);

  const deferredBatchLineCount = useMemo(() => {
    if (deferredBatchInput.length === 0) return 0;
    return deferredBatchInput.split(/\r\n|\r|\n/).length;
  }, [deferredBatchInput]);

  // Anchor calculation for Duration with variable calendar units
  const anchorResult = useMemo(() => {
    if (
      !singleResult ||
      !singleResult.ok ||
      singleResult.kind !== "duration" ||
      !singleResult.duration ||
      anchorInput.trim() === ""
    ) {
      return null;
    }
    const parsedAnchor = parseIso8601(anchorInput.trim(), {
      dialect: "iso-relaxed-diagnose",
      missingZonePolicy: "utc",
    });
    if (!parsedAnchor.ok) {
      return { ok: false as const };
    }
    const baseMs =
      parsedAnchor.instantMs ??
      (parsedAnchor.dateMeta
        ? epochDayToUtcMidnightMs(parsedAnchor.dateMeta.epochDay)
        : undefined);
    if (baseMs === undefined) {
      return { ok: false as const };
    }
    const applied = applyDurationToAnchor(singleResult.duration, baseMs, 1);
    if (!applied.ok) {
      return { ok: false as const };
    }
    return { ok: true as const, isoUtc: applied.isoUtc, instantMs: applied.instantMs };
  }, [singleResult, anchorInput]);

  const formatErrorMessage = useCallback(
    (code: IsoErrorCode): string => {
      const key = `err_${code}` as Iso8601MessageKey;
      return label(key, {
        max:
          code === "BATCH_LINE_LIMIT_EXCEEDED"
            ? MAX_BATCH_LINES
            : MAX_SINGLE_INPUT_CHARS,
      });
    },
    [label],
  );

  const formatWarningMessage = useCallback(
    (code: IsoWarningCode): string => {
      const key = `warn_${code}` as Iso8601MessageKey;
      return label(key);
    },
    [label],
  );

  // Clear button guard: ONLY disabled in completely pristine default state
  const isPristine =
    mode === "single" &&
    singleInput === "" &&
    batchInput === "" &&
    anchorInput === "" &&
    dialect === "iso8601-strict" &&
    missingZonePolicy === "floating" &&
    ignoreComments === true &&
    batchFilter === "all" &&
    !showEmptyError;

  const handleClear = useCallback(() => {
    setMode("single");
    setSingleInput("");
    setBatchInput("");
    setAnchorInput("");
    setDialect("iso8601-strict");
    setMissingZonePolicy("floating");
    setAmbiguityIndex(0);
    setIgnoreComments(true);
    setBatchFilter("all");
    setShowEmptyError(false);
    setExamplesOpen(false);
    setBatchCursor({ line: 1, col: 1 });
  }, []);

  const handleExplicitParse = useCallback(() => {
    const activeInput = mode === "single" ? singleInput : batchInput;
    if (activeInput.length === 0) {
      setShowEmptyError(true);
      return;
    }
    setShowEmptyError(false);
  }, [mode, singleInput, batchInput]);

  const handleCopy = useCallback(
    async (text: string, fieldLabel: string) => {
      const ok = await copyTextToClipboard(text);
      if (ok) {
        toast.success(label("copiedToast", { label: fieldLabel }));
      } else {
        toast.error(label("copyFailedToast"));
      }
    },
    [label],
  );

  const handleLocateSingleError = useCallback((start: number, end: number) => {
    const el = singleInputRef.current;
    if (!el) return;
    el.focus();
    const safeEnd = Math.max(start + 1, end);
    el.setSelectionRange(start, Math.min(el.value.length, safeEnd));
  }, []);

  const handleJumpToBatchLine = useCallback(
    (line: number, column = 1, length = 1) => {
      const el = batchTextareaRef.current;
      if (!el) return;
      const start = positionToUtf16Offset(batchInput, { line, column });
      const end = Math.min(batchInput.length, start + Math.max(1, length));
      el.focus();
      el.setSelectionRange(start, end);
      setBatchCursor({ line, col: column });
    },
    [batchInput],
  );

  const handleBatchCursorSync = useCallback(() => {
    const el = batchTextareaRef.current;
    if (!el) return;
    const pos = utf16OffsetToPosition(batchInput, el.selectionStart ?? 0);
    setBatchCursor({ line: pos.line, col: pos.column });
  }, [batchInput]);

  const handleLoadExample = useCallback((preset: ExamplePreset) => {
    setMode(preset.mode);
    setDialect(preset.dialect);
    setMissingZonePolicy(preset.missingZonePolicy);
    setAmbiguityIndex(0);
    setShowEmptyError(false);
    setExamplesOpen(false);
    if (preset.mode === "single") {
      setSingleInput(preset.value);
    } else {
      setBatchInput(preset.value);
      setBatchFilter("all");
    }
  }, []);

  const handleFillNow = useCallback((zone: "utc" | "local") => {
    const nowMs = Date.now();
    const tz = zone === "utc" ? "Etc/UTC" : localTimeZone;
    setSingleInput(formatIso8601InZone(nowMs, tz, true));
    setShowEmptyError(false);
  }, [localTimeZone]);

  // Mode radio group roving keyboard navigation
  const handleModeKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        setMode((prev) => (prev === "single" ? "batch" : "single"));
        setShowEmptyError(false);
      }
    },
    [],
  );

  // IME-safe Ctrl/Cmd + Enter shortcut
  const handleWorkspaceKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLDivElement>) => {
      if (e.nativeEvent.isComposing) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        handleExplicitParse();
      }
    },
    [handleExplicitParse],
  );

  // Pure-memory local .txt/.csv file reader for batch mode
  const readBatchFile = useCallback(
    (file: File) => {
      if (file.size > MAX_BATCH_INPUT_BYTES) {
        toast.error(label("importTooLargeToast"));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setBatchInput(reader.result);
          setShowEmptyError(false);
          const count = reader.result.split(/\r\n|\r|\n/).length;
          toast.success(label("importSuccessToast", { lines: count }));
        }
      };
      reader.readAsText(file, "utf-8");
    },
    [label],
  );

  const handleBatchDrop = useCallback(
    (e: DragEvent<HTMLTextAreaElement>) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) readBatchFile(file);
    },
    [readBatchFile],
  );

  const handleExportBatch = useCallback(
    (format: "json" | "csv") => {
      if (!batchResult || !batchResult.ok) return;
      const content =
        format === "json"
          ? serializeIso8601BatchJson(batchResult)
          : serializeIso8601BatchCsv(batchResult);
      const mime =
        format === "json"
          ? "application/json;charset=utf-8"
          : "text/csv;charset=utf-8";
      downloadBlob(
        new Blob([content], { type: mime }),
        `iso8601-report.${format}`,
      );
      toast.success(label("exportSuccessToast", { format: format.toUpperCase() }));
    },
    [batchResult, label],
  );

  // Cross-tool pure in-memory navigation helpers
  const handleOpenInTimestamp = useCallback(
    (instantMs: number, sourceLabel?: string) => {
      navigate(UNIX_TIMESTAMP_PATH, {
        state: createTimeToolLinkState(instantMs, "iso8601-parser", sourceLabel),
      });
    },
    [navigate],
  );

  const handleOpenInWorldClock = useCallback(
    (instantMs: number, sourceLabel?: string) => {
      navigate(WORLD_CLOCK_PATH, {
        state: createTimeToolLinkState(instantMs, "iso8601-parser", sourceLabel),
      });
    },
    [navigate],
  );

  const handleOpenInDateDiff = useCallback(
    (startDate: string, endDate?: string) => {
      const instantMs = Date.now();
      navigate(DATE_DIFF_PATH, {
        state: createTimeToolLinkState(instantMs, "iso8601-parser", startDate, {
          startDate,
          endDate: endDate ?? startDate,
        }),
      });
    },
    [navigate],
  );

  // Filtered batch rows
  const filteredBatchRows = useMemo(() => {
    if (!batchResult || !batchResult.ok) return [];
    if (batchFilter === "all") return batchResult.rows;
    return batchResult.rows.filter((r) => r.status === batchFilter);
  }, [batchResult, batchFilter]);

  // Derive cross-tool date-diff dates for single mode
  const dateDiffPair = useMemo((): { start: string; end?: string } | null => {
    if (!singleResult || !singleResult.ok) return null;
    if (singleResult.kind === "reduced-date" && singleResult.components?.coverageStart) {
      return {
        start: singleResult.components.coverageStart,
        end: singleResult.components.coverageEnd,
      };
    }
    if (singleResult.kind === "interval" && singleResult.interval) {
      const sDate =
        singleResult.interval.start?.dateMeta?.formattedDate ??
        singleResult.interval.previewOccurrences[0]?.startIso.slice(0, 10);
      const eDate =
        singleResult.interval.end?.dateMeta?.formattedDate ??
        singleResult.interval.previewOccurrences[0]?.endIso?.slice(0, 10);
      if (sDate) return { start: sDate, end: eDate };
    }
    if (singleResult.dateMeta) {
      return { start: singleResult.dateMeta.formattedDate };
    }
    return null;
  }, [singleResult]);

  // Normalized rows for right panel in single mode
  const normalizedRows = useMemo(() => {
    if (!singleResult || !singleResult.ok) return [];
    const rows: { key: string; val: string }[] = [];
    if (singleResult.normalized) {
      const n = singleResult.normalized;
      if (n.isoExtendedOriginal)
        rows.push({ key: label("fmtExtendedOriginal"), val: n.isoExtendedOriginal });
      if (n.isoExtendedUtc)
        rows.push({ key: label("fmtExtendedUtc"), val: n.isoExtendedUtc });
      if (n.isoBasic)
        rows.push({ key: label("fmtBasic"), val: n.isoBasic });
      if (n.isoBasicUtc)
        rows.push({ key: label("fmtBasicUtc"), val: n.isoBasicUtc });
      if (n.rfc3339)
        rows.push({ key: label("fmtRfc3339"), val: n.rfc3339 });
      if (n.isoWeekDate)
        rows.push({ key: label("fmtWeekDate"), val: n.isoWeekDate });
      if (n.isoOrdinalDate)
        rows.push({ key: label("fmtOrdinalDate"), val: n.isoOrdinalDate });
      if (n.unixSeconds !== undefined)
        rows.push({ key: label("fmtUnixSec"), val: n.unixSeconds });
      if (n.unixMilliseconds !== undefined)
        rows.push({ key: label("fmtUnixMs"), val: n.unixMilliseconds });
      if (n.targetZoneReadable && n.targetZoneLabel)
        rows.push({
          key: label("fmtTargetZone", { tz: n.targetZoneLabel }),
          val: n.targetZoneReadable,
        });
    }
    if (singleResult.duration) {
      rows.push({
        key: label("fmtDurationNorm"),
        val: singleResult.duration.normalized,
      });
    }
    if (singleResult.interval) {
      rows.push({
        key: label("fmtIntervalNorm"),
        val: singleResult.interval.normalized,
      });
    }
    return rows;
  }, [singleResult, label]);

  const activeSingleSuccess: IsoParseSuccess | null =
    singleResult && singleResult.ok ? singleResult : null;

  return (
    <ToolPageLayout
      title={copy.tool("iso8601-parser", "name")}
      description={copy.tool("iso8601-parser", "description")}
    >
      <Toaster theme={resolvedTheme} position="bottom-right" />

      <div
        className="iso-workspace"
        onKeyDown={handleWorkspaceKeyDown}
        data-testid="iso8601-workspace"
      >
        {/* Single-row compact toolbar (<= 44px on desktop) */}
        <div
          className="iso-toolbar"
          role="toolbar"
          aria-label={copy.tool("iso8601-parser", "name")}
        >
          <div className="iso-toolbar-left">
            <div
              className="iso-segmented"
              role="radiogroup"
              aria-label="Mode"
            >
              <button
                type="button"
                role="radio"
                aria-checked={mode === "single"}
                tabIndex={mode === "single" ? 0 : -1}
                className={`iso-seg-btn${mode === "single" ? " is-active" : ""}`}
                onClick={() => {
                  setMode("single");
                  setShowEmptyError(false);
                }}
                onKeyDown={handleModeKeyDown}
                data-testid="iso-mode-single"
              >
                {label("modeSingle")}
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={mode === "batch"}
                tabIndex={mode === "batch" ? 0 : -1}
                className={`iso-seg-btn${mode === "batch" ? " is-active" : ""}`}
                onClick={() => {
                  setMode("batch");
                  setShowEmptyError(false);
                }}
                onKeyDown={handleModeKeyDown}
                data-testid="iso-mode-batch"
              >
                {label("modeBatch")}
              </button>
            </div>
          </div>

          <div className="iso-toolbar-center">
            <label className="iso-select-wrap">
              <span className="iso-select-label">{label("dialectLabel")}</span>
              <select
                className="iso-select"
                value={dialect}
                onChange={(e) => setDialect(e.target.value as IsoDialect)}
                data-testid="iso-dialect-select"
              >
                <option value="iso8601-strict">{label("dialectStrict")}</option>
                <option value="rfc3339">{label("dialectRfc3339")}</option>
                <option value="iso-relaxed-diagnose">
                  {label("dialectRelaxed")}
                </option>
              </select>
            </label>

            <label className="iso-select-wrap">
              <span className="iso-select-label">
                {label("missingZoneLabel")}
              </span>
              <select
                className="iso-select"
                value={missingZonePolicy}
                onChange={(e) => {
                  setMissingZonePolicy(e.target.value);
                  setAmbiguityIndex(0);
                }}
                data-testid="iso-missing-zone-select"
              >
                <option value="floating">{label("zoneFloating")}</option>
                <option value="local">
                  {label("zoneLocal")} ({localTimeZone})
                </option>
                <option value="utc">{label("zoneUtc")}</option>
                {CURATED_IANA_ZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="iso-toolbar-right">
            <button
              type="button"
              className="iso-btn iso-btn-primary"
              onClick={handleExplicitParse}
              data-testid="iso-parse-btn"
            >
              {label("parseAction")}
            </button>

            <div className="iso-dropdown" ref={dropdownRef}>
              <button
                type="button"
                className="iso-btn"
                aria-expanded={examplesOpen}
                aria-haspopup="menu"
                onClick={() => setExamplesOpen((prev) => !prev)}
                data-testid="iso-examples-btn"
              >
                <Sparkles size={13} aria-hidden="true" />
                <span>{label("examplesBtn")}</span>
                <ChevronDown size={13} aria-hidden="true" />
              </button>
              {examplesOpen && (
                <div className="iso-dropdown-menu" role="menu">
                  {EXAMPLE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      role="menuitem"
                      className="iso-dropdown-item"
                      onClick={() => handleLoadExample(preset)}
                    >
                      <span>{label(preset.labelKey)}</span>
                      <span className="iso-dropdown-preview">
                        {preset.mode === "batch"
                          ? preset.value.split("\n")[1] + " …"
                          : preset.value}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              className="iso-btn"
              disabled={isPristine}
              onClick={handleClear}
              data-testid="iso-clear-btn"
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>{label("clearBtn")}</span>
            </button>

            <ToolHelpButton toolId="iso8601-parser" />
          </div>
        </div>

        {/* Status / Error Banner */}
        {showEmptyError && (
          <div
            className="iso-banner iso-banner-error"
            role="alert"
            data-testid="iso-error-banner"
          >
            <div className="iso-banner-main">
              <AlertTriangle size={14} aria-hidden="true" />
              <span>{label("err_EMPTY_INPUT")}</span>
            </div>
          </div>
        )}

        {mode === "single" && singleResult && !singleResult.ok && (
          <div
            className="iso-banner iso-banner-error"
            role="alert"
            data-testid="iso-error-banner"
          >
            <div className="iso-banner-main">
              <AlertTriangle size={14} aria-hidden="true" />
              <span className="iso-badge iso-badge-error iso-mono">
                {singleResult.error.code}
              </span>
              <span>{formatErrorMessage(singleResult.error.code)}</span>
            </div>
            <button
              type="button"
              className="iso-btn iso-btn-sm"
              onClick={() =>
                handleLocateSingleError(
                  singleResult.error.start,
                  singleResult.error.end,
                )
              }
              data-testid="iso-locate-error-btn"
            >
              <Crosshair size={12} aria-hidden="true" />
              <span>{label("locateError")}</span>
            </button>
          </div>
        )}

        {mode === "single" && activeSingleSuccess && (
          <div
            className={`iso-banner ${
              activeSingleSuccess.warnings.length > 0
                ? "iso-banner-warning"
                : "iso-banner-success"
            }`}
            role="status"
            data-testid="iso-status-banner"
          >
            <div className="iso-banner-main">
              {activeSingleSuccess.warnings.length > 0 ? (
                <AlertTriangle size={14} aria-hidden="true" />
              ) : (
                <CheckCircle2 size={14} aria-hidden="true" />
              )}
              <span className="iso-badge iso-badge-neutral">
                {label(getKindLabelKey(activeSingleSuccess.kind))}
              </span>
              <span className="iso-badge iso-badge-neutral">
                {dialect === "iso8601-strict"
                  ? label("dialectStrict")
                  : dialect === "rfc3339"
                    ? label("dialectRfc3339")
                    : label("dialectRelaxed")}
              </span>
              {activeSingleSuccess.components?.precisionTruncatedForJsDate && (
                <span className="iso-badge iso-badge-warning">
                  Sub-ms
                </span>
              )}
              {activeSingleSuccess.components?.isEndOfDay24 && (
                <span className="iso-badge iso-badge-warning">24:00:00</span>
              )}
              {activeSingleSuccess.components?.offsetKind === "neg-zero" && (
                <span className="iso-badge iso-badge-warning">-00:00</span>
              )}
            </div>
          </div>
        )}

        {mode === "batch" && batchResult && !batchResult.ok && (
          <div
            className="iso-banner iso-banner-error"
            role="alert"
            data-testid="iso-batch-error-banner"
          >
            <div className="iso-banner-main">
              <AlertTriangle size={14} aria-hidden="true" />
              <span className="iso-badge iso-badge-error iso-mono">
                {batchResult.error.code}
              </span>
              <span>{formatErrorMessage(batchResult.error.code)}</span>
            </div>
            <button
              type="button"
              className="iso-btn iso-btn-sm"
              onClick={() =>
                handleJumpToBatchLine(
                  batchResult.error.line,
                  batchResult.error.column,
                )
              }
            >
              <Crosshair size={12} aria-hidden="true" />
              <span>
                {label("jumpToLine", { line: batchResult.error.line })}
              </span>
            </button>
          </div>
        )}

        {mode === "batch" && batchResult && batchResult.ok && (
          <div
            className={`iso-banner ${
              batchResult.errorCount > 0
                ? "iso-banner-warning"
                : "iso-banner-success"
            }`}
            role="status"
            data-testid="iso-batch-status-banner"
          >
            <div className="iso-banner-main">
              <CheckCircle2 size={14} aria-hidden="true" />
              <span className="iso-mono">
                {label("batchStats", {
                  lines: batchResult.processedCount,
                  valid: batchResult.validCount,
                  warn: batchResult.warningCount,
                  err: batchResult.errorCount,
                })}
              </span>
              {batchResult.bomIgnored && (
                <span className="iso-badge iso-badge-warning">
                  {label("warn_BOM_IGNORED")}
                </span>
              )}
            </div>
          </div>
        )}

        {/* SINGLE MODE WORKSPACE */}
        {mode === "single" ? (
          <>
            {/* Input + Token Anatomy Panel */}
            <div className="iso-input-panel">
              <div className="iso-input-row">
                <input
                  ref={singleInputRef}
                  type="text"
                  className="iso-single-input"
                  value={singleInput}
                  onChange={(e) => {
                    setSingleInput(e.target.value);
                    setShowEmptyError(false);
                    setAmbiguityIndex(0);
                  }}
                  placeholder={label("singlePlaceholder")}
                  autoComplete="off"
                  spellCheck={false}
                  aria-label="ISO 8601 input"
                  data-testid="iso-single-input"
                />
                <button
                  type="button"
                  className="iso-btn"
                  onClick={() => handleFillNow("utc")}
                  title={label("fillNowUtc")}
                >
                  <Clock size={13} aria-hidden="true" />
                  <span>{label("fillNowUtc")}</span>
                </button>
                <button
                  type="button"
                  className="iso-btn"
                  onClick={() => handleFillNow("local")}
                  title={label("fillNowLocal")}
                >
                  <span>{label("fillNowLocal")}</span>
                </button>
              </div>

              <div className="iso-anatomy-wrap">
                <div className="iso-anatomy-header">
                  <span>{label("tokenAnatomyTitle")}</span>
                  {singleInput.length > 0 && (
                    <span className="iso-mono">
                      {singleInput.length} / {MAX_SINGLE_INPUT_CHARS}
                    </span>
                  )}
                </div>
                <div
                  className="iso-anatomy-strip"
                  data-testid="iso-token-anatomy"
                >
                  {activeSingleSuccess ? (
                    activeSingleSuccess.tokens.map((tok, idx) => (
                      <span
                        key={`${tok.start}-${tok.end}-${idx}`}
                        className={`iso-token-chip ${getTokenCssClass(tok)}`}
                        title={`${label(tok.labelKey as Iso8601MessageKey)}: ${tok.raw} [${tok.start}..${tok.end}]`}
                      >
                        <span className="iso-token-raw">{tok.raw}</span>
                        {tok.kind !== "separator" && (
                          <span className="iso-token-lbl">
                            {label(tok.labelKey as Iso8601MessageKey)}
                          </span>
                        )}
                      </span>
                    ))
                  ) : (
                    <span className="iso-anatomy-empty">
                      {label("tokenAnatomyEmpty")}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Warnings list (when valid with diagnostics) */}
            {activeSingleSuccess && activeSingleSuccess.warnings.length > 0 && (
              <div
                className="iso-warnings-list"
                data-testid="iso-warnings-list"
              >
                {activeSingleSuccess.warnings.map((w) => (
                  <div key={w} className="iso-warning-item">
                    <AlertTriangle
                      size={13}
                      aria-hidden="true"
                      style={{ flexShrink: 0, marginTop: 2 }}
                    />
                    <span>{formatWarningMessage(w)}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Two-column results workbench (strictly hidden on error — no stale output!) */}
            {activeSingleSuccess && (
              <div className="iso-split" data-testid="iso-single-results">
                {/* Left Column: Structured Fields & Diagnostics */}
                <div className="iso-panel">
                  <div className="iso-panel-header">
                    <h2 className="iso-panel-title">
                      {label("breakdownTitle")}
                    </h2>
                  </div>

                  {/* DST Overlap Dual-Candidate Picker */}
                  {activeSingleSuccess.dstAmbiguousCandidates &&
                    activeSingleSuccess.dstAmbiguousCandidates.length > 1 && (
                      <div
                        className="iso-dst-box"
                        data-testid="iso-dst-overlap-picker"
                      >
                        <div className="iso-dst-title">
                          {label("dstOverlapTitle")}
                        </div>
                        <div style={{ fontSize: 11, color: "var(--color-text-muted)" }}>
                          {label("dstOverlapDesc")}
                        </div>
                        <div className="iso-dst-grid">
                          {activeSingleSuccess.dstAmbiguousCandidates.map(
                            (cand, idx) => (
                              <button
                                key={cand.instantMs}
                                type="button"
                                className={`iso-dst-card${
                                  (activeSingleSuccess.selectedCandidateIndex ?? 0) === idx
                                    ? " is-selected"
                                    : ""
                                }`}
                                onClick={() => setAmbiguityIndex(idx)}
                                data-testid={`iso-dst-cand-${idx}`}
                              >
                                <span style={{ color: "var(--color-text-muted)", fontSize: 11 }}>
                                  {cand.isDst
                                    ? label("dstOptionDst")
                                    : label("dstOptionStd")}{" "}
                                  ({cand.shortName})
                                </span>
                                <span className="iso-mono">
                                  {cand.formattedOffset}
                                </span>
                              </button>
                            ),
                          )}
                        </div>
                      </div>
                    )}

                  {/* Date / DateTime Fields */}
                  {activeSingleSuccess.components && (
                    <div className="iso-kv-list">
                      <div className="iso-kv-row">
                        <span className="iso-kv-key">{label("fieldKind")}</span>
                        <span className="iso-kv-val">
                          {label(getKindLabelKey(activeSingleSuccess.kind))}
                        </span>
                      </div>
                      <div className="iso-kv-row">
                        <span className="iso-kv-key">{label("fieldStyle")}</span>
                        <span className="iso-kv-val">
                          {activeSingleSuccess.components.formatStyle === "extended"
                            ? label("styleExtended")
                            : activeSingleSuccess.components.formatStyle === "basic"
                              ? label("styleBasic")
                              : activeSingleSuccess.components.formatStyle === "mixed"
                                ? label("styleMixed")
                                : label("styleNeutral")}
                        </span>
                      </div>
                      {activeSingleSuccess.dateMeta && (
                        <>
                          <div className="iso-kv-row">
                            <span className="iso-kv-key">
                              {label("fieldCivilDate")}
                            </span>
                            <span className="iso-kv-val">
                              {activeSingleSuccess.dateMeta.formattedDate}
                            </span>
                          </div>
                          {activeSingleSuccess.components.hasTime && (
                            <div className="iso-kv-row">
                              <span className="iso-kv-key">
                                {label("fieldTime")}
                              </span>
                              <span className="iso-kv-val">
                                {String(
                                  activeSingleSuccess.components.hour ?? 0,
                                ).padStart(2, "0")}
                                :
                                {String(
                                  activeSingleSuccess.components.minute ?? 0,
                                ).padStart(2, "0")}
                                :
                                {String(
                                  activeSingleSuccess.components.second ?? 0,
                                ).padStart(2, "0")}
                                {activeSingleSuccess.components.millisecond
                                  ? `.${String(activeSingleSuccess.components.millisecond).padStart(3, "0")}`
                                  : ""}
                              </span>
                            </div>
                          )}
                          {activeSingleSuccess.components.fractionalRaw && (
                            <div className="iso-kv-row">
                              <span className="iso-kv-key">
                                {label("fieldFractionRaw")}
                              </span>
                              <span className="iso-kv-val">
                                .{activeSingleSuccess.components.fractionalRaw}
                              </span>
                            </div>
                          )}
                          {activeSingleSuccess.components.hasTime && (
                            <div className="iso-kv-row">
                              <span className="iso-kv-key">
                                {label("fieldOffset")}
                              </span>
                              <span className="iso-kv-val">
                                {activeSingleSuccess.components.offsetKind === "none"
                                  ? label("fieldOffsetNone")
                                  : activeSingleSuccess.components.offsetKind ===
                                      "assumed"
                                    ? label("fieldOffsetAssumed", {
                                        tz:
                                          activeSingleSuccess.components
                                            .assumedTimeZone ?? "",
                                      })
                                    : activeSingleSuccess.components.offsetRaw ?? "Z"}
                              </span>
                            </div>
                          )}
                          <div className="iso-kv-row">
                            <span className="iso-kv-key">
                              {label("fieldIsoWeek")}
                            </span>
                            <span className="iso-kv-val">
                              {String(activeSingleSuccess.dateMeta.isoYear).padStart(
                                4,
                                "0",
                              )}
                              -W
                              {String(activeSingleSuccess.dateMeta.isoWeek).padStart(
                                2,
                                "0",
                              )}
                              -{activeSingleSuccess.dateMeta.isoWeekday}
                            </span>
                          </div>
                          <div className="iso-kv-row">
                            <span className="iso-kv-key">
                              {label("fieldIsoWeeksInYear")}
                            </span>
                            <span className="iso-kv-val">
                              {activeSingleSuccess.dateMeta.isoWeeksInYear}
                            </span>
                          </div>
                          <div className="iso-kv-row">
                            <span className="iso-kv-key">
                              {label("fieldOrdinal")}
                            </span>
                            <span className="iso-kv-val">
                              {activeSingleSuccess.dateMeta.dayOfYear} /{" "}
                              {activeSingleSuccess.dateMeta.isLeapYear ? 366 : 365}
                            </span>
                          </div>
                          <div className="iso-kv-row">
                            <span className="iso-kv-key">
                              {label("fieldQuarter")}
                            </span>
                            <span className="iso-kv-val">
                              Q{activeSingleSuccess.dateMeta.quarter}
                            </span>
                          </div>
                          <div className="iso-kv-row">
                            <span className="iso-kv-key">
                              {label("fieldDaysInMonth")}
                            </span>
                            <span className="iso-kv-val">
                              {activeSingleSuccess.dateMeta.daysInMonth}
                            </span>
                          </div>
                          <div className="iso-kv-row">
                            <span className="iso-kv-key">
                              {label("fieldLeapYear")}
                            </span>
                            <span className="iso-kv-val">
                              {activeSingleSuccess.dateMeta.isLeapYear
                                ? label("yes")
                                : label("no")}
                            </span>
                          </div>
                        </>
                      )}
                      {activeSingleSuccess.components.coverageStart &&
                        activeSingleSuccess.components.coverageEnd && (
                          <div className="iso-kv-row">
                            <span className="iso-kv-key">
                              {label("fieldCoverage")}
                            </span>
                            <span className="iso-kv-val">
                              {activeSingleSuccess.components.coverageStart} ～{" "}
                              {activeSingleSuccess.components.coverageEnd}
                            </span>
                          </div>
                        )}
                    </div>
                  )}

                  {/* Duration Breakdown + Optional Anchor Calculator */}
                  {activeSingleSuccess.duration && (
                    <>
                      <div className="iso-kv-list">
                        <div className="iso-kv-row">
                          <span className="iso-kv-key">{label("durSign")}</span>
                          <span className="iso-kv-val">
                            {activeSingleSuccess.duration.sign < 0 ? "-" : "+"}
                          </span>
                        </div>
                        {activeSingleSuccess.duration.isWeekForm ? (
                          <div className="iso-kv-row">
                            <span className="iso-kv-key">{label("durWeeks")}</span>
                            <span className="iso-kv-val">
                              {activeSingleSuccess.duration.weeks}
                            </span>
                          </div>
                        ) : (
                          <>
                            <div className="iso-kv-row">
                              <span className="iso-kv-key">{label("durYears")}</span>
                              <span className="iso-kv-val">
                                {activeSingleSuccess.duration.years}
                              </span>
                            </div>
                            <div className="iso-kv-row">
                              <span className="iso-kv-key">{label("durMonths")}</span>
                              <span className="iso-kv-val">
                                {activeSingleSuccess.duration.months}
                              </span>
                            </div>
                            <div className="iso-kv-row">
                              <span className="iso-kv-key">{label("durDays")}</span>
                              <span className="iso-kv-val">
                                {activeSingleSuccess.duration.days}
                              </span>
                            </div>
                            <div className="iso-kv-row">
                              <span className="iso-kv-key">{label("durHours")}</span>
                              <span className="iso-kv-val">
                                {activeSingleSuccess.duration.hours}
                              </span>
                            </div>
                            <div className="iso-kv-row">
                              <span className="iso-kv-key">
                                {label("durMinutes")}
                              </span>
                              <span className="iso-kv-val">
                                {activeSingleSuccess.duration.minutes}
                              </span>
                            </div>
                            <div className="iso-kv-row">
                              <span className="iso-kv-key">
                                {label("durSeconds")}
                              </span>
                              <span className="iso-kv-val">
                                {activeSingleSuccess.duration.seconds}
                              </span>
                            </div>
                          </>
                        )}
                        {activeSingleSuccess.duration.exactTotalSeconds !==
                        undefined ? (
                          <div className="iso-kv-row">
                            <span className="iso-kv-key">
                              {label("durExactSeconds")}
                            </span>
                            <span className="iso-kv-val">
                              {activeSingleSuccess.duration.exactTotalSeconds} s
                            </span>
                          </div>
                        ) : (
                          <div
                            className="iso-subcard"
                            style={{ fontSize: 12, color: "var(--color-warning)" }}
                          >
                            {label("durVariableNotice")}
                          </div>
                        )}
                      </div>

                      <div className="iso-subcard">
                        <span className="iso-panel-title">
                          {label("anchorCalcTitle")}
                        </span>
                        <input
                          type="text"
                          className="iso-anchor-input"
                          value={anchorInput}
                          onChange={(e) => setAnchorInput(e.target.value)}
                          placeholder={label("anchorPlaceholder")}
                          autoComplete="off"
                          spellCheck={false}
                        />
                        {anchorResult && anchorResult.ok && (
                          <div className="iso-kv-row">
                            <span className="iso-kv-key">
                              {label("anchorResultLabel")}
                            </span>
                            <span className="iso-kv-val-wrap">
                              <span className="iso-kv-val">
                                {anchorResult.isoUtc}
                              </span>
                              <button
                                type="button"
                                className="iso-icon-btn"
                                onClick={() =>
                                  handleCopy(
                                    anchorResult.isoUtc,
                                    label("anchorResultLabel"),
                                  )
                                }
                                title={label("copyBtn")}
                              >
                                <Copy size={12} aria-hidden="true" />
                              </button>
                            </span>
                          </div>
                        )}
                        {anchorResult && !anchorResult.ok && (
                          <span style={{ fontSize: 11, color: "var(--color-error)" }}>
                            {label("anchorInvalid")}
                          </span>
                        )}
                      </div>
                    </>
                  )}

                  {/* Interval Breakdown + Bounded Repeat Preview */}
                  {activeSingleSuccess.interval && (
                    <>
                      <div className="iso-kv-list">
                        <div className="iso-kv-row">
                          <span className="iso-kv-key">
                            {label("intervalForm")}
                          </span>
                          <span className="iso-kv-val">
                            {activeSingleSuccess.interval.form}
                          </span>
                        </div>
                        <div className="iso-kv-row">
                          <span className="iso-kv-key">
                            {label("intervalRepeat")}
                          </span>
                          <span className="iso-kv-val">
                            {!activeSingleSuccess.interval.repeating
                              ? label("intervalRepeatNone")
                              : activeSingleSuccess.interval.repeatCount === null
                                ? label("intervalRepeatUnbounded")
                                : label("intervalRepeatCount", {
                                    count:
                                      activeSingleSuccess.interval.repeatCount,
                                  })}
                          </span>
                        </div>
                        {activeSingleSuccess.interval.spanDays !== undefined && (
                          <div className="iso-kv-row">
                            <span className="iso-kv-key">
                              {label("intervalSpan")}
                            </span>
                            <span className="iso-kv-val">
                              {Number(
                                activeSingleSuccess.interval.spanDays.toFixed(4),
                              )}{" "}
                              d
                            </span>
                          </div>
                        )}
                      </div>

                      {activeSingleSuccess.interval.previewOccurrences.length >
                        0 && (
                        <div className="iso-subcard">
                          <div className="iso-panel-header">
                            <span className="iso-panel-title">
                              {label("intervalPreviewTitle")} (
                              {
                                activeSingleSuccess.interval.previewOccurrences
                                  .length
                              }
                              )
                            </span>
                            {activeSingleSuccess.interval.occurrencesTruncated && (
                              <span className="iso-badge iso-badge-warning">
                                {label("intervalTruncatedHint", {
                                  max: MAX_INTERVAL_PREVIEW_COUNT,
                                })}
                              </span>
                            )}
                          </div>
                          <div className="iso-kv-list">
                            {activeSingleSuccess.interval.previewOccurrences.map(
                              (occ) => (
                                <div key={occ.index} className="iso-kv-row">
                                  <span className="iso-kv-key iso-mono">
                                    #{occ.index}
                                  </span>
                                  <span className="iso-kv-val">
                                    {occ.startIso}
                                    {occ.endIso ? ` → ${occ.endIso}` : ""}
                                  </span>
                                </div>
                              ),
                            )}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Right Column: Normalized Formats & Cross-Tool Linking */}
                <div className="iso-panel">
                  <div className="iso-panel-header">
                    <h2 className="iso-panel-title">
                      {label("normalizedTitle")}
                    </h2>
                  </div>

                  <div className="iso-kv-list">
                    {normalizedRows.map((row) => (
                      <div key={row.key} className="iso-kv-row">
                        <span className="iso-kv-key">{row.key}</span>
                        <span className="iso-kv-val-wrap">
                          <span className="iso-kv-val" title={row.val}>
                            {row.val}
                          </span>
                          <button
                            type="button"
                            className="iso-icon-btn"
                            title={`${label("copyBtn")} ${row.key}`}
                            aria-label={`${label("copyBtn")} ${row.key}`}
                            onClick={() => handleCopy(row.val, row.key)}
                          >
                            <Copy size={12} aria-hidden="true" />
                          </button>
                        </span>
                      </div>
                    ))}
                  </div>

                  {activeSingleSuccess.kind === "floating-datetime" && (
                    <div
                      className="iso-subcard"
                      style={{ fontSize: 12, color: "var(--color-text-muted)" }}
                    >
                      {label("noInstantHint")}
                    </div>
                  )}

                  {/* Pure in-memory cross-tool links */}
                  {(activeSingleSuccess.instantMs !== undefined ||
                    dateDiffPair !== null) && (
                    <div
                      className="iso-links-bar"
                      data-testid="iso-cross-tool-links"
                    >
                      {activeSingleSuccess.instantMs !== undefined && (
                        <>
                          <button
                            type="button"
                            className="iso-link-btn"
                            onClick={() =>
                              handleOpenInTimestamp(
                                activeSingleSuccess.instantMs!,
                                activeSingleSuccess.normalized?.isoExtendedUtc,
                              )
                            }
                            data-testid="iso-link-timestamp"
                          >
                            <span>{label("openInTimestamp")}</span>
                            <ArrowUpRight size={13} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="iso-link-btn"
                            onClick={() =>
                              handleOpenInWorldClock(
                                activeSingleSuccess.instantMs!,
                                activeSingleSuccess.normalized?.isoExtendedUtc,
                              )
                            }
                            data-testid="iso-link-worldclock"
                          >
                            <span>{label("openInWorldClock")}</span>
                            <ArrowUpRight size={13} aria-hidden="true" />
                          </button>
                        </>
                      )}
                      {dateDiffPair && (
                        <button
                          type="button"
                          className="iso-link-btn"
                          onClick={() =>
                            handleOpenInDateDiff(
                              dateDiffPair.start,
                              dateDiffPair.end,
                            )
                          }
                          data-testid="iso-link-datediff"
                        >
                          <span>{label("openInDateDiff")}</span>
                          <ArrowUpRight size={13} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        ) : (
          /* BATCH MODE WORKSPACE */
          <div className="iso-batch-grid" data-testid="iso-batch-workspace">
            {/* Left: Multiline Input */}
            <div className="iso-panel">
              <div className="iso-panel-header">
                <label className="iso-checkbox-label">
                  <input
                    type="checkbox"
                    checked={ignoreComments}
                    onChange={(e) => setIgnoreComments(e.target.checked)}
                  />
                  <span>{label("batchIgnoreComments")}</span>
                </label>

                <div style={{ display: "flex", gap: 6 }}>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,.csv,text/plain,text/csv"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) readBatchFile(f);
                      e.target.value = "";
                    }}
                  />
                  <button
                    type="button"
                    className="iso-btn iso-btn-sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={12} aria-hidden="true" />
                    <span>{label("batchImportBtn")}</span>
                  </button>
                </div>
              </div>

              <textarea
                ref={batchTextareaRef}
                className={`iso-batch-textarea${isDragging ? " is-dragging" : ""}`}
                value={batchInput}
                onChange={(e) => {
                  setBatchInput(e.target.value);
                  setShowEmptyError(false);
                }}
                onKeyUp={handleBatchCursorSync}
                onClick={handleBatchCursorSync}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleBatchDrop}
                placeholder={label("batchPlaceholder")}
                autoComplete="off"
                spellCheck={false}
                data-testid="iso-batch-textarea"
              />

              <div className="iso-batch-meta">
                <span>
                  {label("cursorPos", {
                    line: batchCursor.line,
                    col: batchCursor.col,
                  })}
                </span>
                <span>
                  {deferredBatchLineCount} / {MAX_BATCH_LINES}
                </span>
              </div>
            </div>

            {/* Right: Filter Bar, Table & Exporters */}
            <div className="iso-panel">
              <div className="iso-panel-header" style={{ flexWrap: "wrap" }}>
                <div className="iso-segmented" role="tablist">
                  {(
                    [
                      ["all", "batchFilterAll"],
                      ["valid", "batchFilterValid"],
                      ["warning", "batchFilterWarning"],
                      ["error", "batchFilterError"],
                    ] as const
                  ).map(([id, key]) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={batchFilter === id}
                      className={`iso-seg-btn${batchFilter === id ? " is-active" : ""}`}
                      onClick={() => setBatchFilter(id)}
                    >
                      {label(key)}
                    </button>
                  ))}
                </div>

                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    type="button"
                    className="iso-btn iso-btn-sm"
                    disabled={!batchResult || !batchResult.ok}
                    onClick={() => handleExportBatch("json")}
                    data-testid="iso-export-json-btn"
                  >
                    <Download size={12} aria-hidden="true" />
                    <span>{label("batchExportJson")}</span>
                  </button>
                  <button
                    type="button"
                    className="iso-btn iso-btn-sm"
                    disabled={!batchResult || !batchResult.ok}
                    onClick={() => handleExportBatch("csv")}
                    data-testid="iso-export-csv-btn"
                  >
                    <Download size={12} aria-hidden="true" />
                    <span>{label("batchExportCsv")}</span>
                  </button>
                </div>
              </div>

              <div className="iso-table-wrap">
                {batchResult && batchResult.ok && filteredBatchRows.length > 0 ? (
                  <table className="iso-table">
                    <thead>
                      <tr>
                        <th>{label("batchColLine")}</th>
                        <th>{label("batchColStatus")}</th>
                        <th>{label("batchColKind")}</th>
                        <th>{label("batchColNormalized")}</th>
                        <th>{label("batchColUtc")}</th>
                        <th>{label("batchColAction")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBatchRows.map((row) => (
                        <tr key={row.line}>
                          <td>
                            <button
                              type="button"
                              className="iso-line-jump-btn"
                              onClick={() =>
                                handleJumpToBatchLine(
                                  row.line,
                                  row.errorColumn ?? 1,
                                  row.errorLength ?? 1,
                                )
                              }
                              title={label("jumpToLine", { line: row.line })}
                            >
                              {row.line}
                            </button>
                          </td>
                          <td>
                            <span
                              className={`iso-badge ${
                                row.status === "valid"
                                  ? "iso-badge-success"
                                  : row.status === "warning"
                                    ? "iso-badge-warning"
                                    : "iso-badge-error"
                              }`}
                            >
                              {row.status}
                            </span>
                          </td>
                          <td>
                            {row.kind ? label(getKindLabelKey(row.kind)) : "—"}
                          </td>
                          <td className="iso-mono">
                            {row.errorCode
                              ? formatErrorMessage(row.errorCode)
                              : (row.normalizedIso ?? "—")}
                          </td>
                          <td className="iso-mono">{row.utcIso ?? "—"}</td>
                          <td>
                            {(row.utcIso || row.normalizedIso) && (
                              <button
                                type="button"
                                className="iso-icon-btn"
                                title={label("copyBtn")}
                                onClick={() =>
                                  handleCopy(
                                    row.utcIso ?? row.normalizedIso ?? "",
                                    `Ln ${row.line}`,
                                  )
                                }
                              >
                                <Copy size={12} aria-hidden="true" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div
                    className="iso-anatomy-empty"
                    style={{ padding: 16, justifyContent: "center" }}
                  >
                    {label("batchEmptyResults")}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </ToolPageLayout>
  );
}
