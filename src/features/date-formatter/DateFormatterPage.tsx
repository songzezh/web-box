/**
 * @file Date Formatter (T-50) workbench.
 * Strictly honors SRS-06 (FR-118 / FR-119), FDS-06, SDD-T50, and DESIGN.md:
 * - Clean empty initial state (never auto-fills examples on mount)
 * - Pure in-memory execution: zero external APIs, zero third-party date libraries,
 *   zero persistence, zero console logging, zero raw input echoing in errors
 * - 3 modes: Custom Pattern (Day.js/Moment, Unicode UTS #35, strftime + Anatomy + Token Insert + Standard Matrix),
 *   Native Intl.DateTimeFormat Builder & Code Generator, and Multiline Batch Formatter with JSON/CSV Export
 * - Bidirectional pure in-memory TimeToolLinkState integration with T-05, T-46, & T-47
 *
 * T-50 日期格式化工作台：三方言单趟最长匹配自定义格式化、模板词元解剖与快捷插入、
 * 标准格式速查矩阵、原生 Intl 构造器与代码生成、批量格式化与报告导出。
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
import { useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Crosshair,
  Download,
  RotateCcw,
  Sparkles,
  Upload,
  Wand2,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolPageLayout } from "../../components/Tools";
import { ToolHelpButton } from "../../components/help";
import { WORLD_CLOCK_CITIES } from "../../data/worldClock/cities";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import { copyTextToClipboard } from "../../utils/browser/clipboard";
import { downloadBlob } from "../../utils/browser/fileExport";
import {
  positionToUtf16Offset,
  utf16OffsetToPosition,
} from "../../utils/jsonTool/position";
import {
  DEFAULT_PATTERNS_BY_DIALECT,
  FORMAT_LOCALES,
  MAX_FORMATTER_BATCH_BYTES,
  buildIntlFormatResult,
  buildStandardFormatsMatrix,
  compileAndFormatPattern,
  createTimeToolLinkState,
  detectLocalTimeZone,
  extractZonedDateParts,
  formatDateBatch,
  formatIso8601InZone,
  formatUtcOffset,
  getDialectTokenCatalog,
  getSupportedCalendars,
  isValidTimeToolLinkState,
  parseDateFormatterStructuredInput,
  parseDateFormatterTextInput,
  resolveLocaleOption,
  resolveTimeZoneOption,
  serializeDateFormatterBatchCsv,
  serializeDateFormatterBatchJson,
  type DateFormatterBatchRowStatus,
  type DateFormatterError,
  type DateFormatterWarningCode,
  type DetectedSourceKind,
  type FormatDialect,
  type FormatLocaleOption,
  type IntlCalendarOption,
  type IntlHourCycleOption,
  type IntlStyleOption,
  type IntlTimeZoneNameOption,
  type StandardFormatEntry,
  type StructuredDateInput,
  type TokenGroupId,
} from "../../utils/time";
import {
  useDateFormatterTranslation,
  type DateFormatterMessageKey,
} from "./i18n";
import "./date-formatter.css";

type WorkbenchMode = "pattern" | "intl" | "batch";
type SourceInputMode = "text" | "structured";
type BatchFilter = "all" | DateFormatterBatchRowStatus;

const UNIX_TIMESTAMP_PATH = "/tools/unix-timestamp";
const WORLD_CLOCK_PATH = "/time/world-clock";
const ISO8601_PARSER_PATH = "/tools/iso8601-parser";

const DEFAULT_DIALECT: FormatDialect = "dayjs-moment";
const DEFAULT_PATTERN = DEFAULT_PATTERNS_BY_DIALECT[DEFAULT_DIALECT];

const DEFAULT_STRUCTURED: StructuredDateInput = {
  year: 2026,
  month: 12,
  day: 29,
  hour: 18,
  minute: 18,
  second: 0,
  millisecond: 0,
};

interface ExamplePreset {
  id: string;
  labelKey: DateFormatterMessageKey;
  mode: WorkbenchMode;
  textInput?: string;
  batchInput?: string;
  dialect?: FormatDialect;
  pattern?: string;
  targetTimeZone?: string;
  locale?: FormatLocaleOption;
}

const EXAMPLE_PRESETS: readonly ExamplePreset[] = [
  {
    id: "standard-log",
    labelKey: "exStandardLog",
    mode: "pattern",
    textInput: "2026-12-29T18:18:00.256Z",
    dialect: "dayjs-moment",
    pattern: "YYYY-MM-DD HH:mm:ss.SSS Z",
    targetTimeZone: "Asia/Shanghai",
    locale: "zh-CN",
  },
  {
    id: "iso-week-trap",
    labelKey: "exIsoWeekTrap",
    mode: "pattern",
    textInput: "2024-12-30T12:00:00Z",
    dialect: "unicode-uts35",
    pattern: "YYYY-MM-dd ('Gregorian:' yyyy-MM-dd, 'ISO Week:' YYYY-'W'ww)",
    targetTimeZone: "UTC",
    locale: "en-US",
  },
  {
    id: "escaped-chinese",
    labelKey: "exEscapedChinese",
    mode: "pattern",
    textInput: "2026-12-29T18:18:00Z",
    dialect: "dayjs-moment",
    pattern: "[报表日期：]YYYY年MM月DD日 dddd HH:mm:ss ([Q]Q)",
    targetTimeZone: "Asia/Shanghai",
    locale: "zh-CN",
  },
  {
    id: "http-rfc2822",
    labelKey: "exHttpRfc2822",
    mode: "intl",
    textInput: "2026-12-29T18:18:00Z",
    targetTimeZone: "America/New_York",
    locale: "en-US",
  },
  {
    id: "batch-sample",
    labelKey: "exBatchSample",
    mode: "batch",
    dialect: "dayjs-moment",
    pattern: "YYYY-MM-DD HH:mm:ss Z",
    targetTimeZone: "Asia/Shanghai",
    locale: "zh-CN",
    batchInput: [
      "# Mixed Unix timestamps and ISO 8601 strings",
      "1798568280",
      "1798568280256",
      "2024-12-30T12:00:00Z",
      "2026-02-29T10:00:00Z",
      "0005-03-07T08:09:04Z",
    ].join("\n"),
  },
];

const TOKEN_GROUPS: readonly {
  id: TokenGroupId;
  titleKey: DateFormatterMessageKey;
}[] = [
  { id: "date", titleKey: "groupDate" },
  { id: "time", titleKey: "groupTime" },
  { id: "week", titleKey: "groupWeek" },
  { id: "zone", titleKey: "groupZone" },
];

const STANDARD_FORMAT_LABEL_MAP: Record<
  StandardFormatEntry["id"],
  DateFormatterMessageKey
> = {
  "iso8601-zoned": "fmtIsoZoned",
  "iso8601-utc": "fmtIsoUtc",
  rfc3339: "fmtRfc3339",
  "http-date": "fmtHttpDate",
  rfc2822: "fmtRfc2822",
  "sql-datetime": "fmtSqlDatetime",
  "slash-datetime": "fmtSlashDatetime",
  "locale-readable": "fmtLocaleReadable",
  "filename-safe": "fmtFilenameSafe",
  "unix-seconds": "fmtUnixSeconds",
  "unix-milliseconds": "fmtUnixMillis",
};

function getDetectedKindKey(kind: DetectedSourceKind): DateFormatterMessageKey {
  switch (kind) {
    case "unix-seconds":
      return "kindUnixSeconds";
    case "unix-milliseconds":
      return "kindUnixMilliseconds";
    case "iso8601-instant":
      return "kindIsoInstant";
    case "iso8601-floating":
      return "kindIsoFloating";
    case "iso8601-date":
      return "kindIsoDate";
    case "structured":
      return "kindStructured";
  }
}

function getWarningKey(
  code: DateFormatterWarningCode,
): DateFormatterMessageKey {
  switch (code) {
    case "UTS35_WEEK_YEAR_CONFUSION":
      return "warnUts35WeekYear";
    case "UTS35_DAY_OF_YEAR_CONFUSION":
      return "warnUts35DayOfYear";
    case "BOM_STRIPPED":
      return "warnBomStripped";
    case "ORDINAL_NON_ENGLISH_FALLBACK":
      return "warnOrdinalFallback";
    case "STRFTIME_MICROSECOND_JS_MS_PRECISION":
      return "warnStrftimeMicros";
    case "SUBMILLISECOND_TRUNCATED":
      return "warnSubmsTruncated";
    case "INTL_TIMEZONE_NAME_IGNORED_WITH_STYLE":
      return "warnIntlTzNameIgnored";
  }
}

export default function DateFormatterPage() {
  const { resolvedTheme } = useTheme();
  const copy = useCatalogTranslation();
  const { label, isZh } = useDateFormatterTranslation();
  const navigate = useNavigate();
  const location = useLocation();

  const localTimeZone = useMemo(() => detectLocalTimeZone(), []);
  const supportedCalendars = useMemo(() => getSupportedCalendars(), []);

  // Deduplicated IANA timezone list from shared cities.ts
  const ianaZones = useMemo(() => {
    const seen = new Set<string>(["Etc/UTC", "UTC", localTimeZone]);
    const list: Array<{ tz: string; text: string }> = [];
    for (const city of WORLD_CLOCK_CITIES) {
      if (seen.has(city.timeZone)) continue;
      seen.add(city.timeZone);
      list.push({
        tz: city.timeZone,
        text: isZh
          ? `${city.name} (${city.timeZone})`
          : `${city.nameEn} (${city.timeZone})`,
      });
    }
    return list;
  }, [isZh, localTimeZone]);

  // Consume initial one-time TimeToolLinkState cleanly in lazy state initializers (no setState in effect)
  const initialLinkState = useMemo(
    () => (isValidTimeToolLinkState(location.state) ? location.state : null),
    [location.state],
  );

  // Pure in-memory workbench state — clean empty initial state (unless incoming link state)
  const [mode, setMode] = useState<WorkbenchMode>("pattern");
  const [sourceMode, setSourceMode] = useState<SourceInputMode>("text");
  const [textInput, setTextInput] = useState<string>(() =>
    initialLinkState
      ? formatIso8601InZone(initialLinkState.instantMs, "Etc/UTC", true)
      : "",
  );
  const [structuredInput, setStructuredInput] =
    useState<StructuredDateInput>(DEFAULT_STRUCTURED);
  const [sourceTimeZone, setSourceTimeZone] = useState<string>("local");
  const [targetTimeZone, setTargetTimeZone] = useState<string>("local");
  const [localeOption, setLocaleOption] =
    useState<FormatLocaleOption>("browser");
  const [dialect, setDialect] = useState<FormatDialect>(DEFAULT_DIALECT);
  const [pattern, setPattern] = useState<string>(DEFAULT_PATTERN);
  const [ambiguityIndex, setAmbiguityIndex] = useState<number>(0);

  // Intl builder state
  const [intlDateStyle, setIntlDateStyle] = useState<IntlStyleOption>("full");
  const [intlTimeStyle, setIntlTimeStyle] = useState<IntlStyleOption>("medium");
  const [intlHourCycle, setIntlHourCycle] =
    useState<IntlHourCycleOption>("auto");
  const [intlCalendar, setIntlCalendar] = useState<IntlCalendarOption>("auto");
  const [intlTimeZoneName, setIntlTimeZoneName] =
    useState<IntlTimeZoneNameOption>("none");

  // Batch mode state
  const [batchInput, setBatchInput] = useState<string>("");
  const [batchFormatMode, setBatchFormatMode] = useState<"pattern" | "intl">(
    "pattern",
  );
  const [batchIgnoreComments, setBatchIgnoreComments] = useState<boolean>(true);
  const [batchFilter, setBatchFilter] = useState<BatchFilter>("all");
  const [batchCursor, setBatchCursor] = useState<{ line: number; col: number }>(
    { line: 1, col: 1 },
  );
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // UI transient state
  const [showEmptyError, setShowEmptyError] = useState<boolean>(false);
  const [examplesOpen, setExamplesOpen] = useState<boolean>(false);
  const [linkedSourceLabel, setLinkedSourceLabel] = useState<string | null>(
    () =>
      initialLinkState
        ? initialLinkState.sourceLabel || initialLinkState.sourceTool
        : null,
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const textInputRef = useRef<HTMLInputElement | null>(null);
  const patternInputRef = useRef<HTMLInputElement | null>(null);
  const batchTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const modeTabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const deferredBatchInput = useDeferredValue(batchInput);

  // Clear one-time incoming route state immediately after consuming
  useEffect(() => {
    if (initialLinkState) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [initialLinkState, location.pathname, navigate]);

  // Close examples dropdown on outside click / Escape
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

  const formatErrorMessage = useCallback(
    (err: DateFormatterError): string => {
      switch (err.code) {
        case "EMPTY_INPUT":
          return label("errEmptyInput");
        case "EMPTY_PATTERN":
          return label("errEmptyPattern");
        case "INPUT_TOO_LONG":
          return label("errInputTooLong", { limit: err.limit ?? 512 });
        case "PATTERN_TOO_LONG":
          return label("errPatternTooLong", { limit: err.limit ?? 256 });
        case "INVALID_TIMEZONE":
          return label("errInvalidTimezone");
        case "INVALID_LOCALE":
          return label("errInvalidLocale");
        case "INVALID_INPUT_FORMAT":
          return label("errInvalidInputFormat");
        case "INVALID_CALENDAR_DATE":
          return label("errInvalidCalendarDate");
        case "YEAR_OUT_OF_RANGE":
          return label("errYearOutOfRange");
        case "LEAP_SECOND_UNSUPPORTED":
          return label("errLeapSecondUnsupported");
        case "DST_GAP":
          return label("errDstGap");
        case "UNCLOSED_ESCAPE_BRACKET":
          return label("errUnclosedBracket", { pos: err.position ?? 1 });
        case "UNCLOSED_ESCAPE_QUOTE":
          return label("errUnclosedQuote", { pos: err.position ?? 1 });
        case "TRAILING_PERCENT":
          return label("errTrailingPercent", { pos: err.position ?? 1 });
        case "UNSUPPORTED_STRFTIME_SPECIFIER":
          return label("errUnsupportedStrftime", { pos: err.position ?? 1 });
        case "BATCH_EMPTY":
          return label("errBatchEmpty");
        case "BATCH_TOO_LARGE":
          return label("errBatchTooLarge");
        case "BATCH_TOO_MANY_LINES":
          return label("errBatchTooManyLines", { limit: err.limit ?? 5000 });
      }
    },
    [label],
  );

  // Parse source instant (for pattern & intl modes)
  const parsedSource = useMemo(() => {
    if (sourceMode === "structured") {
      return parseDateFormatterStructuredInput(
        structuredInput,
        sourceTimeZone,
        ambiguityIndex,
      );
    }
    if (textInput.trim().length === 0) {
      return showEmptyError
        ? ({
            ok: false,
            error: { code: "EMPTY_INPUT", field: "input" },
          } as const)
        : null;
    }
    return parseDateFormatterTextInput(
      textInput,
      sourceTimeZone,
      ambiguityIndex,
    );
  }, [
    ambiguityIndex,
    showEmptyError,
    sourceMode,
    sourceTimeZone,
    structuredInput,
    textInput,
  ]);

  // Pattern formatting result
  const patternResult = useMemo(() => {
    if (mode !== "pattern" || !parsedSource || !parsedSource.ok) return null;
    return compileAndFormatPattern(parsedSource.instantMs, pattern, {
      dialect,
      timeZone: targetTimeZone,
      locale: localeOption,
      fractionalRaw: parsedSource.fractionalRaw,
    });
  }, [dialect, localeOption, mode, parsedSource, pattern, targetTimeZone]);

  // Standard formats matrix
  const standardMatrix = useMemo(() => {
    if (mode !== "pattern" || !parsedSource || !parsedSource.ok) return null;
    return buildStandardFormatsMatrix(
      parsedSource.instantMs,
      targetTimeZone,
      localeOption,
    );
  }, [localeOption, mode, parsedSource, targetTimeZone]);

  // Intl builder result
  const intlOptions = useMemo(
    () => ({
      locale: localeOption,
      timeZone: targetTimeZone,
      dateStyle: intlDateStyle,
      timeStyle: intlTimeStyle,
      hourCycle: intlHourCycle,
      calendar: intlCalendar,
      timeZoneName: intlTimeZoneName,
    }),
    [
      intlCalendar,
      intlDateStyle,
      intlHourCycle,
      intlTimeStyle,
      intlTimeZoneName,
      localeOption,
      targetTimeZone,
    ],
  );

  const intlResult = useMemo(() => {
    if (mode !== "intl" || !parsedSource || !parsedSource.ok) return null;
    return buildIntlFormatResult(parsedSource.instantMs, intlOptions);
  }, [intlOptions, mode, parsedSource]);

  // Batch formatting result
  const batchResult = useMemo(() => {
    if (mode !== "batch") return null;
    if (deferredBatchInput.trim().length === 0) {
      return showEmptyError
        ? ({
            ok: false,
            error: { code: "BATCH_EMPTY", field: "batch" },
          } as const)
        : null;
    }
    return formatDateBatch(deferredBatchInput, {
      mode: batchFormatMode,
      sourceTimeZone,
      targetTimeZone,
      locale: localeOption,
      dialect,
      pattern,
      intlOptions,
      ignoreComments: batchIgnoreComments,
    });
  }, [
    batchFormatMode,
    batchIgnoreComments,
    deferredBatchInput,
    dialect,
    intlOptions,
    localeOption,
    mode,
    pattern,
    showEmptyError,
    sourceTimeZone,
    targetTimeZone,
  ]);

  // Active top-level error (zero fake success: hides stale results when error exists)
  const activeError: DateFormatterError | null = useMemo(() => {
    if (mode === "batch") {
      return batchResult && !batchResult.ok ? batchResult.error : null;
    }
    if (parsedSource && !parsedSource.ok) return parsedSource.error;
    if (mode === "pattern" && patternResult && !patternResult.ok) {
      return patternResult.error;
    }
    if (mode === "intl" && intlResult && !intlResult.ok) {
      return intlResult.error;
    }
    return null;
  }, [batchResult, intlResult, mode, parsedSource, patternResult]);

  // Active warnings list
  const activeWarnings = useMemo(() => {
    const codes = new Set<DateFormatterWarningCode>();
    if (mode === "batch") {
      if (batchResult && batchResult.ok) {
        for (const w of batchResult.warnings) codes.add(w.code);
      }
    } else {
      if (parsedSource && parsedSource.ok) {
        for (const w of parsedSource.warnings) codes.add(w.code);
      }
      if (mode === "pattern" && patternResult && patternResult.ok) {
        for (const w of patternResult.warnings) codes.add(w.code);
      }
      if (mode === "intl" && intlResult && intlResult.ok) {
        for (const w of intlResult.warnings) codes.add(w.code);
      }
    }
    return [...codes];
  }, [batchResult, intlResult, mode, parsedSource, patternResult]);

  // Token catalog with live preview values
  const tokenCatalog = useMemo(
    () => getDialectTokenCatalog(dialect),
    [dialect],
  );

  const tokenPreviewMap = useMemo(() => {
    const map = new Map<string, string>();
    const refMs =
      parsedSource && parsedSource.ok
        ? parsedSource.instantMs
        : Date.UTC(2026, 11, 29, 18, 18, 0, 256);
    for (const spec of tokenCatalog) {
      const res = compileAndFormatPattern(refMs, spec.token, {
        dialect,
        timeZone: targetTimeZone,
        locale: localeOption,
      });
      if (res.ok) map.set(spec.token, res.formatted);
    }
    return map;
  }, [dialect, localeOption, parsedSource, targetTimeZone, tokenCatalog]);

  // Clear button guard: disabled ONLY in completely clean default state
  const isCleanDefaultState =
    mode === "pattern" &&
    sourceMode === "text" &&
    textInput === "" &&
    batchInput === "" &&
    dialect === DEFAULT_DIALECT &&
    pattern === DEFAULT_PATTERN &&
    sourceTimeZone === "local" &&
    targetTimeZone === "local" &&
    localeOption === "browser" &&
    !showEmptyError &&
    !linkedSourceLabel &&
    !activeError &&
    activeWarnings.length === 0;

  const handleClear = useCallback(() => {
    setMode("pattern");
    setSourceMode("text");
    setTextInput("");
    setStructuredInput(DEFAULT_STRUCTURED);
    setSourceTimeZone("local");
    setTargetTimeZone("local");
    setLocaleOption("browser");
    setDialect(DEFAULT_DIALECT);
    setPattern(DEFAULT_PATTERN);
    setAmbiguityIndex(0);
    setIntlDateStyle("full");
    setIntlTimeStyle("medium");
    setIntlHourCycle("auto");
    setIntlCalendar("auto");
    setIntlTimeZoneName("none");
    setBatchInput("");
    setBatchFormatMode("pattern");
    setBatchIgnoreComments(true);
    setBatchFilter("all");
    setShowEmptyError(false);
    setLinkedSourceLabel(null);
    setExamplesOpen(false);
  }, []);

  const handleFillNow = useCallback(() => {
    const nowMs = Date.now();
    const resolvedTz = resolveTimeZoneOption(targetTimeZone);
    const iso = formatIso8601InZone(nowMs, resolvedTz, true);
    if (mode === "batch") {
      setBatchInput((prev) =>
        prev.trim() ? `${prev.trimEnd()}\n${iso}` : iso,
      );
    } else if (sourceMode === "structured") {
      const p = extractZonedDateParts(nowMs, sourceTimeZone, localeOption);
      setStructuredInput({
        year: p.year,
        month: p.month,
        day: p.day,
        hour: p.hour,
        minute: p.minute,
        second: p.second,
        millisecond: p.millisecond,
      });
    } else {
      setTextInput(iso);
    }
    setAmbiguityIndex(0);
    setShowEmptyError(false);
    setLinkedSourceLabel(null);
  }, [localeOption, mode, sourceMode, sourceTimeZone, targetTimeZone]);

  const handleDialectChange = useCallback(
    (nextDialect: FormatDialect) => {
      setDialect((prev) => {
        // If user is still on the previous dialect's default pattern, auto-switch to new default
        if (pattern === DEFAULT_PATTERNS_BY_DIALECT[prev]) {
          setPattern(DEFAULT_PATTERNS_BY_DIALECT[nextDialect]);
        }
        return nextDialect;
      });
    },
    [pattern],
  );

  const handleLoadExample = useCallback((preset: ExamplePreset) => {
    setMode(preset.mode);
    setSourceMode("text");
    if (preset.textInput !== undefined) setTextInput(preset.textInput);
    if (preset.batchInput !== undefined) setBatchInput(preset.batchInput);
    if (preset.dialect) setDialect(preset.dialect);
    if (preset.pattern !== undefined) setPattern(preset.pattern);
    if (preset.targetTimeZone) setTargetTimeZone(preset.targetTimeZone);
    if (preset.locale) setLocaleOption(preset.locale);
    setAmbiguityIndex(0);
    setShowEmptyError(false);
    setLinkedSourceLabel(null);
    setExamplesOpen(false);
  }, []);

  const handleCopy = useCallback(
    async (value: string, id?: string) => {
      if (!value) return;
      const ok = await copyTextToClipboard(value);
      if (ok) {
        toast.success(label("copiedToast"));
        if (id) {
          setCopiedId(id);
          setTimeout(() => {
            setCopiedId((cur) => (cur === id ? null : cur));
          }, 1200);
        }
      } else {
        toast.error(label("copyFailedToast"));
      }
    },
    [label],
  );

  // Insert token at current cursor position in pattern input
  const handleInsertToken = useCallback(
    (token: string) => {
      const inputEl = patternInputRef.current;
      if (!inputEl) {
        setPattern((prev) => `${prev}${token}`);
        return;
      }
      const start = inputEl.selectionStart ?? pattern.length;
      const end = inputEl.selectionEnd ?? pattern.length;
      const next = `${pattern.slice(0, start)}${token}${pattern.slice(end)}`;
      setPattern(next);
      requestAnimationFrame(() => {
        inputEl.focus();
        const cursor = start + token.length;
        inputEl.setSelectionRange(cursor, cursor);
      });
    },
    [pattern],
  );

  const handleLocateError = useCallback(() => {
    if (!activeError) return;
    if (activeError.field === "pattern" && patternInputRef.current) {
      const el = patternInputRef.current;
      el.focus();
      if (activeError.start !== undefined) {
        el.setSelectionRange(
          activeError.start,
          activeError.end ?? activeError.start + 1,
        );
      }
    } else if (activeError.field === "input" && textInputRef.current) {
      const el = textInputRef.current;
      el.focus();
      if (activeError.start !== undefined) {
        el.setSelectionRange(
          activeError.start,
          activeError.end ?? activeError.start + 1,
        );
      }
    }
  }, [activeError]);

  const handleCtrlEnter = useCallback(
    (e: ReactKeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (e.nativeEvent.isComposing) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        if (mode === "pattern") {
          if (sourceMode === "text" && !textInput.trim()) {
            setShowEmptyError(true);
            return;
          }
          if (patternResult && patternResult.ok) {
            void handleCopy(patternResult.formatted, "primary-result");
          }
        } else if (mode === "intl") {
          if (sourceMode === "text" && !textInput.trim()) {
            setShowEmptyError(true);
            return;
          }
          if (intlResult && intlResult.ok) {
            void handleCopy(intlResult.formatted, "intl-result");
          }
        } else if (mode === "batch" && !batchInput.trim()) {
          setShowEmptyError(true);
        }
      }
    },
    [
      batchInput,
      handleCopy,
      intlResult,
      mode,
      patternResult,
      sourceMode,
      textInput,
    ],
  );

  // Roving tabindex keyboard navigation for mode radiogroup
  const handleModeKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLButtonElement>, currentIdx: number) => {
      const modes: WorkbenchMode[] = ["pattern", "intl", "batch"];
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        const nextIdx = (currentIdx + 1) % modes.length;
        setMode(modes[nextIdx]);
        modeTabRefs.current[nextIdx]?.focus();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        const prevIdx = (currentIdx - 1 + modes.length) % modes.length;
        setMode(modes[prevIdx]);
        modeTabRefs.current[prevIdx]?.focus();
      }
    },
    [],
  );

  // Cross-tool pure in-memory navigation
  const handleOpenInTool = useCallback(
    (targetPath: string) => {
      if (!parsedSource || !parsedSource.ok) return;
      const state = createTimeToolLinkState(
        parsedSource.instantMs,
        "date-formatter",
        isZh ? "日期格式化" : "Date Formatter",
      );
      navigate(targetPath, { state });
    },
    [isZh, navigate, parsedSource],
  );

  // Batch helpers
  const updateBatchCursor = useCallback(() => {
    const el = batchTextareaRef.current;
    if (!el) return;
    const pos = utf16OffsetToPosition(el.value, el.selectionStart ?? 0);
    setBatchCursor({ line: pos.line, col: pos.column });
  }, []);

  const handleJumpToBatchLine = useCallback(
    (lineNo: number, col = 1) => {
      const el = batchTextareaRef.current;
      if (!el) return;
      const offset = positionToUtf16Offset(batchInput, {
        line: lineNo,
        column: col,
      });
      el.focus();
      el.setSelectionRange(offset, offset);
      setBatchCursor({ line: lineNo, col });
    },
    [batchInput],
  );

  const handleImportFile = useCallback(
    (file: File | null) => {
      if (!file) return;
      if (file.size > MAX_FORMATTER_BATCH_BYTES) {
        toast.error(label("batchFileTooLarge"));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setBatchInput(reader.result);
          setShowEmptyError(false);
        }
      };
      reader.onerror = () => {
        toast.error(label("batchFileReadFailed"));
      };
      reader.readAsText(file, "utf-8");
    },
    [label],
  );

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0] ?? null;
      handleImportFile(file);
    },
    [handleImportFile],
  );

  const filteredBatchRows = useMemo(() => {
    if (!batchResult || !batchResult.ok) return [];
    if (batchFilter === "all") return batchResult.rows;
    return batchResult.rows.filter((r) => r.status === batchFilter);
  }, [batchFilter, batchResult]);

  const handleCopyAllValidBatch = useCallback(async () => {
    if (!batchResult || !batchResult.ok) return;
    const validLines = batchResult.rows
      .filter((r) => r.status !== "error" && r.formatted)
      .map((r) => r.formatted as string);
    if (validLines.length === 0) {
      toast.error(label("batchNothingToCopy"));
      return;
    }
    const ok = await copyTextToClipboard(validLines.join("\n"));
    if (ok) {
      toast.success(label("batchCopiedLines", { count: validLines.length }));
    } else {
      toast.error(label("copyFailedToast"));
    }
  }, [batchResult, label]);

  const handleExportBatch = useCallback(
    (kind: "json" | "csv") => {
      if (!batchResult || !batchResult.ok) return;
      if (kind === "json") {
        const content = serializeDateFormatterBatchJson(batchResult);
        downloadBlob(
          new Blob([content], { type: "application/json;charset=utf-8" }),
          "date-formatter-batch-report.json",
        );
      } else {
        const content = serializeDateFormatterBatchCsv(batchResult);
        downloadBlob(
          new Blob([content], { type: "text/csv;charset=utf-8" }),
          "date-formatter-batch-report.csv",
        );
      }
      toast.success(label("exportSuccessToast"));
    },
    [batchResult, label],
  );

  const resolvedTzDisplay = resolveTimeZoneOption(targetTimeZone);
  const resolvedLocaleDisplay = resolveLocaleOption(localeOption);
  const activeParts =
    parsedSource && parsedSource.ok
      ? extractZonedDateParts(
          parsedSource.instantMs,
          resolvedTzDisplay,
          resolvedLocaleDisplay,
        )
      : null;

  const modeItems: Array<{
    id: WorkbenchMode;
    labelKey: DateFormatterMessageKey;
  }> = [
    { id: "pattern", labelKey: "modePattern" },
    { id: "intl", labelKey: "modeIntl" },
    { id: "batch", labelKey: "modeBatch" },
  ];

  return (
    <ToolPageLayout
      title={copy.tool("date-formatter", "name")}
      description={copy.tool("date-formatter", "description")}
    >
      <Toaster
        position="bottom-right"
        theme={resolvedTheme === "dark" ? "dark" : "light"}
        richColors
      />

      <div className="df-workspace">
        {/* Top single-row compact toolbar (<= 44px on desktop) */}
        <div className="df-toolbar">
          <div className="df-toolbar-left">
            <div
              className="df-segmented"
              role="radiogroup"
              aria-label="Date Formatter Mode"
            >
              {modeItems.map((item, idx) => {
                const active = mode === item.id;
                return (
                  <button
                    key={item.id}
                    ref={(el) => {
                      modeTabRefs.current[idx] = el;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    tabIndex={active ? 0 : -1}
                    className={`df-seg-btn${active ? " is-active" : ""}`}
                    onClick={() => setMode(item.id)}
                    onKeyDown={(e) => handleModeKeyDown(e, idx)}
                  >
                    {label(item.labelKey)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="df-toolbar-center">
            <label className="df-select-wrap">
              <span className="df-select-label">
                {label("targetZoneLabel")}
              </span>
              <select
                className="df-select"
                value={targetTimeZone}
                onChange={(e) => setTargetTimeZone(e.target.value)}
                aria-label={label("targetZoneLabel")}
              >
                <option value="local">
                  {label("zoneLocal")} ({localTimeZone})
                </option>
                <option value="UTC">{label("zoneUtc")} (Etc/UTC)</option>
                {ianaZones.map((z) => (
                  <option key={z.tz} value={z.tz}>
                    {z.text}
                  </option>
                ))}
              </select>
            </label>

            <label className="df-select-wrap">
              <span className="df-select-label">{label("localeLabel")}</span>
              <select
                className="df-select"
                value={localeOption}
                onChange={(e) =>
                  setLocaleOption(e.target.value as FormatLocaleOption)
                }
                aria-label={label("localeLabel")}
              >
                {FORMAT_LOCALES.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc === "browser" ? label("localeBrowser") : loc}
                  </option>
                ))}
              </select>
            </label>

            {(mode === "pattern" || mode === "batch") && (
              <label className="df-select-wrap">
                <span className="df-select-label">{label("dialectLabel")}</span>
                <select
                  className="df-select"
                  value={dialect}
                  onChange={(e) =>
                    handleDialectChange(e.target.value as FormatDialect)
                  }
                  aria-label={label("dialectLabel")}
                >
                  <option value="dayjs-moment">{label("dialectDayjs")}</option>
                  <option value="unicode-uts35">{label("dialectUts35")}</option>
                  <option value="strftime">{label("dialectStrftime")}</option>
                </select>
              </label>
            )}
          </div>

          <div className="df-toolbar-right">
            <button
              type="button"
              className="df-btn"
              onClick={handleFillNow}
              title={label("fillNowBtn")}
            >
              <Clock size={14} />
              <span>{label("fillNowBtn")}</span>
            </button>

            <div className="df-dropdown" ref={dropdownRef}>
              <button
                type="button"
                className="df-btn"
                aria-expanded={examplesOpen}
                aria-haspopup="menu"
                onClick={() => setExamplesOpen((v) => !v)}
              >
                <Sparkles size={14} />
                <span>{label("examplesBtn")}</span>
                <ChevronDown size={13} />
              </button>
              {examplesOpen && (
                <div className="df-dropdown-menu" role="menu">
                  {EXAMPLE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      role="menuitem"
                      className="df-dropdown-item"
                      onClick={() => handleLoadExample(preset)}
                    >
                      {label(preset.labelKey)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              className="df-btn"
              onClick={handleClear}
              disabled={isCleanDefaultState}
            >
              <RotateCcw size={14} />
              <span>{label("clearBtn")}</span>
            </button>

            <ToolHelpButton toolId="date-formatter" />
          </div>
        </div>

        {/* Linked source notification */}
        {linkedSourceLabel && (
          <div className="df-banner is-info" role="status">
            <span>
              {label("linkedFromBanner", { source: linkedSourceLabel })}
            </span>
          </div>
        )}

        {/* Error Banner (clears/hides stale formatted output) */}
        {activeError && (
          <div className="df-banner is-error" role="alert">
            <div className="df-banner-main">
              <AlertTriangle size={15} />
              <span>{formatErrorMessage(activeError)}</span>
            </div>
            {(activeError.field === "pattern" ||
              activeError.field === "input") && (
              <button
                type="button"
                className="df-btn df-btn-xs"
                onClick={handleLocateError}
              >
                <Crosshair size={12} />
                <span>{label("locateError")}</span>
              </button>
            )}
          </div>
        )}

        {/* Success Status Banner */}
        {!activeError &&
          mode !== "batch" &&
          parsedSource &&
          parsedSource.ok &&
          activeParts && (
            <div className="df-banner is-status" role="status">
              <div className="df-banner-main">
                <span className="df-badge df-badge-neutral">
                  {label(getDetectedKindKey(parsedSource.detectedKind))}
                </span>
                <span className="df-meta-item">
                  <span className="df-meta-key">{label("statusUtc")}:</span>
                  <span className="df-meta-val">
                    {formatIso8601InZone(
                      parsedSource.instantMs,
                      "Etc/UTC",
                      true,
                    )}
                  </span>
                </span>
                <span className="df-meta-item">
                  <span className="df-meta-key">{label("statusOffset")}:</span>
                  <span className="df-meta-val">
                    {formatUtcOffset(activeParts.offsetMinutes)}
                  </span>
                </span>
                {activeParts.isDst && (
                  <span className="df-badge df-badge-accent">
                    {label("statusDst")}
                  </span>
                )}
                <span className="df-meta-item">
                  <span className="df-meta-key">{label("statusLocale")}:</span>
                  <span className="df-meta-val">{resolvedLocaleDisplay}</span>
                </span>
              </div>
            </div>
          )}

        {/* Proactive Warnings Banner (e.g., UTS #35 YYYY / DD confusion, BOM stripped) */}
        {!activeError && activeWarnings.length > 0 && (
          <div className="df-banner is-warning" role="status">
            <div className="df-banner-main">
              <AlertTriangle size={14} />
              <span>
                {activeWarnings
                  .map((code) => label(getWarningKey(code)))
                  .join(" ")}
              </span>
            </div>
          </div>
        )}

        {/* Shared Source Input Panel (Pattern & Intl modes) */}
        {mode !== "batch" && (
          <div className="df-panel">
            <div className="df-input-row">
              <div
                className="df-segmented"
                role="radiogroup"
                aria-label="Source Input Mode"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={sourceMode === "text"}
                  className={`df-seg-btn${sourceMode === "text" ? " is-active" : ""}`}
                  onClick={() => setSourceMode("text")}
                >
                  {label("sourceModeText")}
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={sourceMode === "structured"}
                  className={`df-seg-btn${sourceMode === "structured" ? " is-active" : ""}`}
                  onClick={() => setSourceMode("structured")}
                >
                  {label("sourceModeStructured")}
                </button>
              </div>

              <label className="df-select-wrap">
                <span className="df-select-label">
                  {label("sourceZoneLabel")}
                </span>
                <select
                  className="df-select"
                  style={{ background: "var(--color-bg)" }}
                  value={sourceTimeZone}
                  onChange={(e) => {
                    setSourceTimeZone(e.target.value);
                    setAmbiguityIndex(0);
                  }}
                  aria-label={label("sourceZoneLabel")}
                >
                  <option value="local">
                    {label("zoneLocal")} ({localTimeZone})
                  </option>
                  <option value="UTC">{label("zoneUtc")} (Etc/UTC)</option>
                  {ianaZones.map((z) => (
                    <option key={z.tz} value={z.tz}>
                      {z.text}
                    </option>
                  ))}
                </select>
              </label>

              {sourceMode === "text" ? (
                <input
                  ref={textInputRef}
                  type="text"
                  className="df-input"
                  value={textInput}
                  onChange={(e) => {
                    setTextInput(e.target.value);
                    setAmbiguityIndex(0);
                    setShowEmptyError(false);
                    setLinkedSourceLabel(null);
                  }}
                  onKeyDown={handleCtrlEnter}
                  placeholder={label("sourcePlaceholder")}
                  autoComplete="off"
                  spellCheck={false}
                  aria-label={label("sourceModeText")}
                />
              ) : (
                <div className="df-structured-grid">
                  {(
                    [
                      ["year", "fieldYear", 1, 9999],
                      ["month", "fieldMonth", 1, 12],
                      ["day", "fieldDay", 1, 31],
                      ["hour", "fieldHour", 0, 23],
                      ["minute", "fieldMinute", 0, 59],
                      ["second", "fieldSecond", 0, 60],
                      ["millisecond", "fieldMs", 0, 999],
                    ] as const
                  ).map(([field, lblKey, min, max]) => (
                    <label key={field} className="df-struct-field">
                      <span className="df-struct-label">{label(lblKey)}</span>
                      <input
                        type="number"
                        className="df-struct-input"
                        value={structuredInput[field]}
                        min={min}
                        max={max}
                        onChange={(e) => {
                          const num = Number(e.target.value);
                          setStructuredInput((prev) => ({
                            ...prev,
                            [field]: Number.isFinite(num) ? Math.trunc(num) : 0,
                          }));
                          setAmbiguityIndex(0);
                        }}
                      />
                    </label>
                  ))}
                </div>
              )}
            </div>

            {/* DST Overlap Candidate Selector */}
            {parsedSource &&
              parsedSource.ok &&
              parsedSource.dstCandidates &&
              parsedSource.dstCandidates.length > 1 && (
                <div
                  className="df-overlap-box"
                  role="region"
                  aria-label={label("dstOverlapTitle")}
                >
                  <div>{label("dstOverlapTitle")}</div>
                  <div style={{ fontSize: 11 }}>{label("dstOverlapDesc")}</div>
                  <div className="df-overlap-cards">
                    {parsedSource.dstCandidates.map((cand, idx) => (
                      <button
                        key={cand.instantMs}
                        type="button"
                        className={`df-overlap-card${ambiguityIndex === idx ? " is-selected" : ""}`}
                        onClick={() => setAmbiguityIndex(idx)}
                      >
                        <span>
                          {cand.formattedOffset} ({cand.shortName})
                        </span>
                        <span>{cand.isoString}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

            {/* Pattern Editor Row (Custom Pattern Mode) */}
            {mode === "pattern" && (
              <div className="df-input-row">
                <span className="df-select-label">{label("patternLabel")}</span>
                <input
                  ref={patternInputRef}
                  type="text"
                  className="df-input"
                  value={pattern}
                  onChange={(e) => setPattern(e.target.value)}
                  onKeyDown={handleCtrlEnter}
                  placeholder={label("patternPlaceholder")}
                  autoComplete="off"
                  spellCheck={false}
                  aria-label={label("patternLabel")}
                />
                <button
                  type="button"
                  className="df-btn"
                  style={{ background: "var(--color-bg)" }}
                  onClick={() =>
                    setPattern(DEFAULT_PATTERNS_BY_DIALECT[dialect])
                  }
                >
                  {label("resetPattern")}
                </button>
              </div>
            )}

            {/* Primary Result Bar (Custom Pattern Mode) */}
            {mode === "pattern" && (
              <>
                <div className="df-result-bar">
                  {!activeError && patternResult && patternResult.ok ? (
                    <div
                      className="df-result-value"
                      data-testid="df-primary-output"
                    >
                      {patternResult.formatted}
                    </div>
                  ) : (
                    <div className="df-result-empty">
                      {label("resultEmpty")}
                    </div>
                  )}
                  <div className="df-result-actions">
                    <button
                      type="button"
                      className="df-btn df-btn-primary"
                      disabled={
                        !patternResult ||
                        !patternResult.ok ||
                        Boolean(activeError)
                      }
                      onClick={() =>
                        patternResult &&
                        patternResult.ok &&
                        void handleCopy(
                          patternResult.formatted,
                          "primary-result",
                        )
                      }
                    >
                      {copiedId === "primary-result" ? (
                        <Check size={14} />
                      ) : (
                        <Copy size={14} />
                      )}
                      <span>{label("copyBtn")}</span>
                    </button>
                    {!activeError && parsedSource && parsedSource.ok && (
                      <>
                        <button
                          type="button"
                          className="df-btn"
                          onClick={() => handleOpenInTool(UNIX_TIMESTAMP_PATH)}
                        >
                          <span>{label("openInTimestamp")}</span>
                        </button>
                        <button
                          type="button"
                          className="df-btn"
                          onClick={() => handleOpenInTool(WORLD_CLOCK_PATH)}
                        >
                          <span>{label("openInWorldClock")}</span>
                        </button>
                        <button
                          type="button"
                          className="df-btn"
                          onClick={() => handleOpenInTool(ISO8601_PARSER_PATH)}
                        >
                          <span>{label("openInIso8601")}</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Pattern Anatomy Strip */}
                {!activeError && patternResult && patternResult.ok && (
                  <div
                    className="df-anatomy-strip"
                    aria-label={label("anatomyTitle")}
                  >
                    {patternResult.segments.map((seg, idx) => (
                      <div
                        key={`${seg.start}-${idx}`}
                        className={`df-seg-chip is-${seg.kind}`}
                        title={`${seg.raw} → ${seg.rendered} (${label(seg.descriptionKey as DateFormatterMessageKey)})`}
                      >
                        <span className="df-seg-raw">{seg.raw}</span>
                        <span className="df-seg-rendered">
                          {seg.rendered === " " ? "␣" : seg.rendered}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Custom Pattern Mode: Dual-column Lower Panels */}
        {mode === "pattern" && (
          <div className="df-dual-grid">
            {/* Left: Quick Token Reference & Click-to-Insert */}
            <div className="df-panel">
              <div className="df-panel-header">
                <span className="df-panel-title">
                  {label("tokensPanelTitle")}
                </span>
                <span className="df-badge df-badge-neutral">{dialect}</span>
              </div>
              <div className="df-escape-hint">
                {dialect === "dayjs-moment"
                  ? label("escapeHintDayjs")
                  : dialect === "unicode-uts35"
                    ? label("escapeHintUts35")
                    : label("escapeHintStrftime")}
              </div>
              <div className="df-scroll-body">
                {TOKEN_GROUPS.map((grp) => {
                  const items = tokenCatalog.filter((t) => t.group === grp.id);
                  if (items.length === 0) return null;
                  return (
                    <div key={grp.id} className="df-token-group">
                      <div className="df-token-group-title">
                        {label(grp.titleKey)}
                      </div>
                      <div className="df-token-grid">
                        {items.map((spec) => (
                          <button
                            key={spec.token}
                            type="button"
                            className="df-token-btn"
                            onClick={() => handleInsertToken(spec.token)}
                          >
                            <div className="df-token-top">
                              <span className="df-token-code">
                                {spec.token}
                              </span>
                              <span className="df-token-preview">
                                {tokenPreviewMap.get(spec.token) ?? ""}
                              </span>
                            </div>
                            <span className="df-token-desc">
                              {label(
                                spec.descriptionKey as DateFormatterMessageKey,
                              )}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Standard Formats Cheat-Sheet Matrix */}
            <div className="df-panel">
              <div className="df-panel-header">
                <span className="df-panel-title">{label("matrixTitle")}</span>
              </div>
              <div className="df-scroll-body">
                {!activeError && standardMatrix ? (
                  <div className="df-matrix-list">
                    {standardMatrix.map((entry) => (
                      <div key={entry.id} className="df-matrix-row">
                        <div className="df-matrix-info">
                          <div className="df-matrix-label-row">
                            <span className="df-matrix-label">
                              {label(STANDARD_FORMAT_LABEL_MAP[entry.id])}
                            </span>
                            {entry.fixedEnglish && (
                              <span className="df-badge df-badge-neutral">
                                {label("fixedEnBadge")}
                              </span>
                            )}
                          </div>
                          <div className="df-matrix-val" title={entry.value}>
                            {entry.value}
                          </div>
                        </div>
                        <div className="df-matrix-actions">
                          {entry.applicablePattern && (
                            <button
                              type="button"
                              className="df-btn df-btn-xs"
                              title={label("applyPatternBtn")}
                              onClick={() => {
                                const pat = entry.applicablePattern?.[dialect];
                                if (pat) setPattern(pat);
                              }}
                            >
                              <Wand2 size={12} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="df-btn df-btn-xs"
                            title={label("copyBtn")}
                            onClick={() =>
                              void handleCopy(entry.value, entry.id)
                            }
                          >
                            {copiedId === entry.id ? (
                              <Check size={12} />
                            ) : (
                              <Copy size={12} />
                            )}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="df-result-empty">{label("resultEmpty")}</div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Intl Builder Mode */}
        {mode === "intl" && (
          <div className="df-intl-grid">
            <div className="df-panel">
              <div className="df-panel-header">
                <span className="df-panel-title">
                  {label("intlOptionsTitle")}
                </span>
              </div>
              <label className="df-intl-field">
                <span className="df-select-label">
                  {label("intlDateStyle")}
                </span>
                <select
                  className="df-select"
                  value={intlDateStyle}
                  onChange={(e) =>
                    setIntlDateStyle(e.target.value as IntlStyleOption)
                  }
                >
                  <option value="none">{label("intlOptNone")}</option>
                  <option value="full">full</option>
                  <option value="long">long</option>
                  <option value="medium">medium</option>
                  <option value="short">short</option>
                </select>
              </label>

              <label className="df-intl-field">
                <span className="df-select-label">
                  {label("intlTimeStyle")}
                </span>
                <select
                  className="df-select"
                  value={intlTimeStyle}
                  onChange={(e) =>
                    setIntlTimeStyle(e.target.value as IntlStyleOption)
                  }
                >
                  <option value="none">{label("intlOptNone")}</option>
                  <option value="full">full</option>
                  <option value="long">long</option>
                  <option value="medium">medium</option>
                  <option value="short">short</option>
                </select>
              </label>

              <label className="df-intl-field">
                <span className="df-select-label">
                  {label("intlHourCycle")}
                </span>
                <select
                  className="df-select"
                  value={intlHourCycle}
                  onChange={(e) =>
                    setIntlHourCycle(e.target.value as IntlHourCycleOption)
                  }
                >
                  <option value="auto">{label("intlOptAuto")}</option>
                  <option value="h12">h12</option>
                  <option value="h23">h23</option>
                  <option value="h24">h24</option>
                </select>
              </label>

              <label className="df-intl-field">
                <span className="df-select-label">{label("intlCalendar")}</span>
                <select
                  className="df-select"
                  value={intlCalendar}
                  onChange={(e) =>
                    setIntlCalendar(e.target.value as IntlCalendarOption)
                  }
                >
                  {supportedCalendars.map((cal) => (
                    <option key={cal} value={cal}>
                      {cal === "auto" ? label("intlOptAuto") : cal}
                    </option>
                  ))}
                </select>
              </label>

              <label className="df-intl-field">
                <span className="df-select-label">
                  {label("intlTimeZoneName")}
                </span>
                <select
                  className="df-select"
                  value={intlTimeZoneName}
                  onChange={(e) =>
                    setIntlTimeZoneName(
                      e.target.value as IntlTimeZoneNameOption,
                    )
                  }
                >
                  <option value="none">{label("intlOptNone")}</option>
                  <option value="short">short</option>
                  <option value="long">long</option>
                  <option value="shortOffset">shortOffset</option>
                  <option value="longOffset">longOffset</option>
                </select>
              </label>

              <div className="df-escape-hint">{label("intlTzNameHint")}</div>
            </div>

            <div className="df-panel">
              <div className="df-result-bar">
                {!activeError && intlResult && intlResult.ok ? (
                  <div className="df-result-value">{intlResult.formatted}</div>
                ) : (
                  <div className="df-result-empty">{label("resultEmpty")}</div>
                )}
                <button
                  type="button"
                  className="df-btn df-btn-primary"
                  disabled={
                    !intlResult || !intlResult.ok || Boolean(activeError)
                  }
                  onClick={() =>
                    intlResult &&
                    intlResult.ok &&
                    void handleCopy(intlResult.formatted, "intl-result")
                  }
                >
                  {copiedId === "intl-result" ? (
                    <Check size={14} />
                  ) : (
                    <Copy size={14} />
                  )}
                  <span>{label("copyBtn")}</span>
                </button>
              </div>

              {!activeError && intlResult && intlResult.ok && (
                <>
                  <div className="df-panel-header">
                    <span className="df-panel-title">
                      {label("intlCompareTitle")}
                    </span>
                  </div>
                  <div className="df-matrix-list">
                    {intlResult.comparisons.map((c) => (
                      <div key={c.locale} className="df-matrix-row">
                        <div className="df-matrix-info">
                          <span className="df-matrix-label">{c.locale}</span>
                          <span className="df-matrix-val">{c.formatted}</span>
                        </div>
                        <button
                          type="button"
                          className="df-btn df-btn-xs"
                          onClick={() =>
                            void handleCopy(c.formatted, `cmp-${c.locale}`)
                          }
                        >
                          {copiedId === `cmp-${c.locale}` ? (
                            <Check size={12} />
                          ) : (
                            <Copy size={12} />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="df-panel-header">
                    <span className="df-panel-title">
                      {label("intlSnippetTitle")}
                    </span>
                    <button
                      type="button"
                      className="df-btn df-btn-xs"
                      onClick={() =>
                        void handleCopy(intlResult.snippet, "intl-snippet")
                      }
                    >
                      {copiedId === "intl-snippet" ? (
                        <Check size={12} />
                      ) : (
                        <Copy size={12} />
                      )}
                      <span>{label("copyBtn")}</span>
                    </button>
                  </div>
                  <pre className="df-code-block">{intlResult.snippet}</pre>
                </>
              )}
            </div>
          </div>
        )}

        {/* Batch Mode */}
        {mode === "batch" && (
          <div className="df-batch-grid">
            <div className="df-panel">
              <div className="df-panel-header">
                <span className="df-panel-title">
                  {label("batchInputTitle")}
                </span>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,.csv,.log,text/plain,text/csv"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      handleImportFile(e.target.files?.[0] ?? null);
                      e.target.value = "";
                    }}
                  />
                  <button
                    type="button"
                    className="df-btn df-btn-xs"
                    style={{ background: "var(--color-bg)" }}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={12} />
                    <span>{label("batchImportFile")}</span>
                  </button>
                </div>
              </div>

              <div className="df-input-row">
                <div
                  className="df-segmented"
                  role="radiogroup"
                  aria-label={label("batchFormatWith")}
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={batchFormatMode === "pattern"}
                    className={`df-seg-btn${batchFormatMode === "pattern" ? " is-active" : ""}`}
                    onClick={() => setBatchFormatMode("pattern")}
                  >
                    {label("batchUsePattern")}
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={batchFormatMode === "intl"}
                    className={`df-seg-btn${batchFormatMode === "intl" ? " is-active" : ""}`}
                    onClick={() => setBatchFormatMode("intl")}
                  >
                    {label("batchUseIntl")}
                  </button>
                </div>

                {batchFormatMode === "pattern" && (
                  <input
                    ref={patternInputRef}
                    type="text"
                    className="df-input"
                    value={pattern}
                    onChange={(e) => setPattern(e.target.value)}
                    placeholder={label("patternPlaceholder")}
                    autoComplete="off"
                    spellCheck={false}
                    aria-label={label("patternLabel")}
                  />
                )}
              </div>

              <div
                className={`df-textarea-wrap${isDragging ? " is-dragging" : ""}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
              >
                <textarea
                  ref={batchTextareaRef}
                  className="df-textarea"
                  value={batchInput}
                  onChange={(e) => {
                    setBatchInput(e.target.value);
                    setShowEmptyError(false);
                  }}
                  onKeyUp={updateBatchCursor}
                  onClick={updateBatchCursor}
                  onKeyDown={handleCtrlEnter}
                  placeholder={label("batchPlaceholder")}
                  autoComplete="off"
                  spellCheck={false}
                  aria-label={label("batchInputTitle")}
                />
              </div>

              <div className="df-batch-footer">
                <label className="df-checkbox-label">
                  <input
                    type="checkbox"
                    checked={batchIgnoreComments}
                    onChange={(e) => setBatchIgnoreComments(e.target.checked)}
                  />
                  <span>{label("batchIgnoreComments")}</span>
                </label>
                <span>
                  Ln {batchCursor.line}, Col {batchCursor.col}
                </span>
              </div>
            </div>

            <div className="df-panel">
              <div className="df-panel-header">
                <div
                  className="df-segmented"
                  role="radiogroup"
                  aria-label="Batch Filter"
                >
                  {(
                    [
                      [
                        "all",
                        "batchFilterAll",
                        batchResult && batchResult.ok
                          ? batchResult.processedLines
                          : 0,
                      ],
                      [
                        "ok",
                        "batchFilterOk",
                        batchResult && batchResult.ok ? batchResult.okCount : 0,
                      ],
                      [
                        "ambiguous",
                        "batchFilterAmbiguous",
                        batchResult && batchResult.ok
                          ? batchResult.ambiguousCount
                          : 0,
                      ],
                      [
                        "error",
                        "batchFilterError",
                        batchResult && batchResult.ok
                          ? batchResult.errorCount
                          : 0,
                      ],
                    ] as const
                  ).map(([val, key, cnt]) => (
                    <button
                      key={val}
                      type="button"
                      role="radio"
                      aria-checked={batchFilter === val}
                      className={`df-seg-btn${batchFilter === val ? " is-active" : ""}`}
                      onClick={() => setBatchFilter(val)}
                    >
                      {label(key)} ({cnt})
                    </button>
                  ))}
                </div>

                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="df-btn df-btn-xs"
                    style={{ background: "var(--color-bg)" }}
                    disabled={
                      !batchResult ||
                      !batchResult.ok ||
                      batchResult.okCount + batchResult.ambiguousCount === 0
                    }
                    onClick={() => void handleCopyAllValidBatch()}
                  >
                    <Copy size={12} />
                    <span>{label("batchCopyAll")}</span>
                  </button>
                  <button
                    type="button"
                    className="df-btn df-btn-xs"
                    style={{ background: "var(--color-bg)" }}
                    disabled={!batchResult || !batchResult.ok}
                    onClick={() => handleExportBatch("json")}
                  >
                    <Download size={12} />
                    <span>{label("batchExportJson")}</span>
                  </button>
                  <button
                    type="button"
                    className="df-btn df-btn-xs"
                    style={{ background: "var(--color-bg)" }}
                    disabled={!batchResult || !batchResult.ok}
                    onClick={() => handleExportBatch("csv")}
                  >
                    <Download size={12} />
                    <span>{label("batchExportCsv")}</span>
                  </button>
                </div>
              </div>

              {!activeError && batchResult && batchResult.ok ? (
                <div className="df-table-wrap">
                  <table className="df-table">
                    <thead>
                      <tr>
                        <th>{label("batchColLine")}</th>
                        <th>{label("batchColStatus")}</th>
                        <th>{label("batchColOutput")}</th>
                        <th>{label("batchColUtc")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBatchRows.map((row) => (
                        <tr key={row.line}>
                          <td>
                            <button
                              type="button"
                              className="df-line-btn"
                              onClick={() =>
                                handleJumpToBatchLine(
                                  row.line,
                                  row.errorColumn ?? 1,
                                )
                              }
                            >
                              {row.line}
                            </button>
                          </td>
                          <td>
                            <span
                              className={`df-badge ${
                                row.status === "ok"
                                  ? "df-badge-success"
                                  : row.status === "ambiguous"
                                    ? "df-badge-warning"
                                    : "df-badge-error"
                              }`}
                            >
                              {row.status}
                            </span>
                          </td>
                          <td className="df-mono">
                            {row.status === "error" && row.errorCode
                              ? formatErrorMessage({
                                  code: row.errorCode,
                                  field: "input",
                                  position: row.errorColumn,
                                })
                              : row.formatted}
                          </td>
                          <td className="df-mono">{row.utcIso ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="df-result-empty">
                  {label("batchEmptyResult")}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </ToolPageLayout>
  );
}
