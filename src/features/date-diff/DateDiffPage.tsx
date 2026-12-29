/**
 * @file Date Diff & Workday Calculator (T-45) workbench.
 * Strictly honors SRS-06, FDS-06, SDD-T45, and DESIGN.md:
 * - Clean empty initial state (never auto-fills examples on mount)
 * - DST-immune pure civil-date math (ISO 8601 years 0001–9999)
 * - O(1) weekday distribution & workday accounting + O(K) custom holiday/makeup rules
 * - Blocking conflict detection between holidays and makeup workdays with 1-based line jump
 * - Zero error leakage of sensitive custom notes, zero external APIs, zero persistence, zero console logs
 * - Pure in-memory cross-tool linking to T-05 (Unix Timestamp) & T-46 (World Clock)
 *
 * 日期差/工作日计算（T-45）工作台：纯本地、纯内存零持久化、DST 免疫公历计算与自定义调休冲突校验。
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
  ArrowLeftRight,
  ArrowUpRight,
  Calendar,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Info,
  Pause,
  Play,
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
  MAX_ADD_OFFSET_DAYS,
  MAX_EXCEPTION_INPUT_BYTES,
  MAX_EXCEPTION_RULES,
  addBusinessOrCalendarDays,
  calculateDateDiff,
  calculateTargetCountdown,
  createTimeToolLinkState,
  detectExceptionConflicts,
  formatCivilDate,
  formatCountdownSummary,
  formatDateDiffSummary,
  fromEpochDay,
  getDaysInMonth,
  getTodayLocalCivilDate,
  isValidTimeToolLinkState,
  parseCivilDate,
  parseExceptionDates,
  parseWallTimeOfDay,
  serializeDateDiffCsv,
  serializeDateDiffJson,
  toEpochDay,
  type CivilDateMeta,
  type CountdownResult,
  type CountdownZone,
  type DateDiffError,
  type DateDiffResult,
  type DateOffsetResult,
  type ExceptionListKind,
  type InclusiveMode,
  type MatchedExceptionItem,
  type OffsetUnitMode,
} from "../../utils/time";
import { useDateDiffTranslation, type DateDiffMessageKey } from "./i18n";
import "./date-diff.css";

type WorkbenchMode = "diff" | "offset" | "countdown";
type WeekendPreset = "sat-sun" | "sun-only" | "fri-sat" | "custom";

const UNIX_TIMESTAMP_PATH = "/tools/unix-timestamp";
const WORLD_CLOCK_PATH = "/time/world-clock";

/** Mon..Sun display order mapped to JS weekday indices (0=Sun..6=Sat). */
const DISPLAY_WEEKDAYS = [1, 2, 3, 4, 5, 6, 0] as const;

const WEEKDAY_SHORT_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAY_SHORT_ZH = ["日", "一", "二", "三", "四", "五", "六"];
const WEEKDAY_FULL_ZH = [
  "周日",
  "周一",
  "周二",
  "周三",
  "周四",
  "周五",
  "周六",
];

function getWeekendSetForPreset(
  preset: WeekendPreset,
  customDays: ReadonlySet<number>,
): Set<number> {
  switch (preset) {
    case "sat-sun":
      return new Set([0, 6]);
    case "sun-only":
      return new Set([0]);
    case "fri-sat":
      return new Set([5, 6]);
    case "custom":
      return new Set(customDays);
  }
}

interface ExamplePreset {
  id: string;
  labelKey: DateDiffMessageKey;
  mode: WorkbenchMode;
  start: string;
  end: string;
  targetDate?: string;
  targetTime?: string;
  countdownZone?: CountdownZone;
  inclusiveMode: InclusiveMode;
  weekendPreset: WeekendPreset;
  holidays: string;
  makeups: string;
  expandExceptions: boolean;
}

const EXAMPLE_PRESETS: readonly ExamplePreset[] = [
  {
    id: "q4-schedule",
    labelKey: "exQ4Schedule",
    mode: "diff",
    start: "2026-09-20",
    end: "2026-10-15",
    inclusiveMode: "inclusive",
    weekendPreset: "sat-sun",
    holidays:
      "# Custom local holiday sample\n2026-10-01~2026-10-07 National Holiday Break",
    makeups:
      "# Custom local makeup shifts\n2026-09-20 Weekend Makeup\n2026-10-10 Weekend Makeup",
    expandExceptions: true,
  },
  {
    id: "leap-dst",
    labelKey: "exLeapDst",
    mode: "diff",
    start: "2024-02-28",
    end: "2024-03-11",
    inclusiveMode: "exclusive",
    weekendPreset: "sat-sun",
    holidays: "",
    makeups: "",
    expandExceptions: false,
  },
  {
    id: "backward-range",
    labelKey: "exBackward",
    mode: "diff",
    start: "2026-12-31",
    end: "2026-12-01",
    inclusiveMode: "exclusive",
    weekendPreset: "sat-sun",
    holidays: "",
    makeups: "",
    expandExceptions: false,
  },
  {
    id: "year-end-countdown",
    labelKey: "exYearEndCountdown",
    mode: "countdown",
    start: "",
    end: "",
    targetTime: "23:59:59",
    countdownZone: "local",
    inclusiveMode: "exclusive",
    weekendPreset: "sat-sun",
    holidays: "",
    makeups: "",
    expandExceptions: false,
  },
];

export default function DateDiffPage() {
  const { resolvedTheme } = useTheme();
  const copy = useCatalogTranslation();
  const { locale, label } = useDateDiffTranslation();
  const location = useLocation();
  const navigate = useNavigate();

  // One-time pure in-memory route state from T-47 ISO 8601 Parser
  const initialIncomingLink =
    isValidTimeToolLinkState(location.state) &&
    location.state.sourceTool === "iso8601-parser"
      ? location.state
      : null;

  // Pure in-memory state — clean empty initial state, zero persistence
  const [mode, setMode] = useState<WorkbenchMode>("diff");
  const [inclusiveMode, setInclusiveMode] =
    useState<InclusiveMode>("exclusive");
  const [weekendPreset, setWeekendPreset] = useState<WeekendPreset>("sat-sun");
  const [customWeekendDays, setCustomWeekendDays] = useState<Set<number>>(
    () => new Set([0, 6]),
  );

  // Date diff inputs
  const [startInput, setStartInput] = useState<string>(
    () => initialIncomingLink?.startDate ?? "",
  );
  const [endInput, setEndInput] = useState<string>(
    () => initialIncomingLink?.endDate ?? "",
  );

  // Clear one-time route state after consumption so refreshing restores clean empty state
  useEffect(() => {
    if (
      isValidTimeToolLinkState(location.state) &&
      location.state.sourceTool === "iso8601-parser"
    ) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  // Date offset inputs
  const [baseInput, setBaseInput] = useState<string>("");
  const [offsetSign, setOffsetSign] = useState<1 | -1>(1);
  const [offsetAmountInput, setOffsetAmountInput] = useState<string>("10");
  const [offsetUnit, setOffsetUnit] = useState<OffsetUnitMode>("workday");

  // Target countdown inputs (stateless wall-clock countdown, pure in-memory)
  const [targetDateInput, setTargetDateInput] = useState<string>("");
  const [targetTimeInput, setTargetTimeInput] = useState<string>("");
  const [countdownZone, setCountdownZone] = useState<CountdownZone>("local");
  const [countdownPaused, setCountdownPaused] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Live 1s wall-clock tick & visibilitychange recalibration ONLY while countdown is active
  useEffect(() => {
    if (
      mode !== "countdown" ||
      countdownPaused ||
      targetDateInput.trim() === ""
    ) {
      return;
    }
    const tick = () => setNowMs(Date.now());
    const intervalId = window.setInterval(tick, 1000);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        tick();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [mode, countdownPaused, targetDateInput]);

  // Custom local exceptions (collapsed by default)
  const [exceptionsOpen, setExceptionsOpen] = useState<boolean>(false);
  const [holidaysText, setHolidaysText] = useState<string>("");
  const [makeupsText, setMakeupsText] = useState<string>("");
  const [holidayCursor, setHolidayCursor] = useState<{
    line: number;
    col: number;
  }>({
    line: 1,
    col: 1,
  });
  const [makeupCursor, setMakeupCursor] = useState<{
    line: number;
    col: number;
  }>({
    line: 1,
    col: 1,
  });
  const [dragTarget, setDragTarget] = useState<ExceptionListKind | null>(null);

  // Explicit submit flag (used when user clicks Calculate or presses Ctrl+Enter on empty input)
  const [showEmptyValidation, setShowEmptyValidation] =
    useState<boolean>(false);
  const [examplesOpen, setExamplesOpen] = useState<boolean>(false);

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const holidayTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const makeupTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const holidayFileRef = useRef<HTMLInputElement | null>(null);
  const makeupFileRef = useRef<HTMLInputElement | null>(null);

  const deferredHolidaysText = useDeferredValue(holidaysText);
  const deferredMakeupsText = useDeferredValue(makeupsText);

  // Close examples dropdown on outside click or Escape
  useEffect(() => {
    if (!examplesOpen) return;
    const handleMouseDown = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setExamplesOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExamplesOpen(false);
    };
    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [examplesOpen]);

  const activeWeekendSet = useMemo(
    () => getWeekendSetForPreset(weekendPreset, customWeekendDays),
    [weekendPreset, customWeekendDays],
  );

  // Parse custom exception lists (synchronously for accurate calculation)
  const parsedHolidays = useMemo(
    () => parseExceptionDates(holidaysText, "holiday"),
    [holidaysText],
  );
  const parsedMakeups = useMemo(
    () => parseExceptionDates(makeupsText, "makeup"),
    [makeupsText],
  );

  // Deferred count badges for smooth typing on large lists
  const deferredHolidayStats = useMemo(
    () => parseExceptionDates(deferredHolidaysText, "holiday"),
    [deferredHolidaysText],
  );
  const deferredMakeupStats = useMemo(
    () => parseExceptionDates(deferredMakeupsText, "makeup"),
    [deferredMakeupsText],
  );

  // Core reactive computation — immediately invalidates/clears stale results on any error or change
  const evaluation = useMemo<{
    error: DateDiffError | null;
    diffResult: DateDiffResult | null;
    offsetResult: DateOffsetResult | null;
    countdownResult: CountdownResult | null;
    bomIgnored: boolean;
    duplicateCount: number;
  }>(() => {
    const bomIgnored = parsedHolidays.bomIgnored || parsedMakeups.bomIgnored;

    if (!parsedHolidays.ok) {
      return {
        error: parsedHolidays.error,
        diffResult: null,
        offsetResult: null,
        countdownResult: null,
        bomIgnored,
        duplicateCount: 0,
      };
    }
    if (!parsedMakeups.ok) {
      return {
        error: parsedMakeups.error,
        diffResult: null,
        offsetResult: null,
        countdownResult: null,
        bomIgnored,
        duplicateCount: 0,
      };
    }

    const conflicts = detectExceptionConflicts(
      parsedHolidays.entries,
      parsedMakeups.entries,
    );
    if (conflicts.length > 0) {
      return {
        error: {
          code: "EXCEPTION_CONFLICT",
          conflicts,
        },
        diffResult: null,
        offsetResult: null,
        countdownResult: null,
        bomIgnored,
        duplicateCount:
          parsedHolidays.duplicateCount + parsedMakeups.duplicateCount,
      };
    }

    const duplicateCount =
      parsedHolidays.duplicateCount + parsedMakeups.duplicateCount;

    if (mode === "diff") {
      if (startInput.trim() === "" && endInput.trim() === "") {
        return {
          error: showEmptyValidation
            ? { code: "EMPTY_INPUT", field: "start" }
            : null,
          diffResult: null,
          offsetResult: null,
          countdownResult: null,
          bomIgnored,
          duplicateCount,
        };
      }
      if (startInput.trim() === "") {
        return {
          error: showEmptyValidation
            ? { code: "EMPTY_INPUT", field: "start" }
            : null,
          diffResult: null,
          offsetResult: null,
          countdownResult: null,
          bomIgnored,
          duplicateCount,
        };
      }
      if (endInput.trim() === "") {
        return {
          error: showEmptyValidation
            ? { code: "EMPTY_INPUT", field: "end" }
            : null,
          diffResult: null,
          offsetResult: null,
          countdownResult: null,
          bomIgnored,
          duplicateCount,
        };
      }

      const startParsed = parseCivilDate(startInput);
      if (!startParsed.ok) {
        return {
          error: { code: startParsed.code, field: "start" },
          diffResult: null,
          offsetResult: null,
          countdownResult: null,
          bomIgnored,
          duplicateCount,
        };
      }
      const endParsed = parseCivilDate(endInput);
      if (!endParsed.ok) {
        return {
          error: { code: endParsed.code, field: "end" },
          diffResult: null,
          offsetResult: null,
          countdownResult: null,
          bomIgnored,
          duplicateCount,
        };
      }

      const diffResult = calculateDateDiff({
        startDate: startParsed.date,
        endDate: endParsed.date,
        inclusiveMode,
        weekendDays: activeWeekendSet,
        holidays: parsedHolidays.entries,
        makeupWorkdays: parsedMakeups.entries,
      });

      return {
        error: null,
        diffResult,
        offsetResult: null,
        countdownResult: null,
        bomIgnored,
        duplicateCount,
      };
    }

    if (mode === "countdown") {
      if (targetDateInput.trim() === "") {
        return {
          error: showEmptyValidation
            ? { code: "EMPTY_INPUT", field: "target" }
            : null,
          diffResult: null,
          offsetResult: null,
          countdownResult: null,
          bomIgnored,
          duplicateCount,
        };
      }
      const targetParsed = parseCivilDate(targetDateInput);
      if (!targetParsed.ok) {
        return {
          error: { code: targetParsed.code, field: "target" },
          diffResult: null,
          offsetResult: null,
          countdownResult: null,
          bomIgnored,
          duplicateCount,
        };
      }
      const timeParsed = parseWallTimeOfDay(targetTimeInput);
      if (!timeParsed.ok) {
        return {
          error: { code: timeParsed.code, field: "targetTime" },
          diffResult: null,
          offsetResult: null,
          countdownResult: null,
          bomIgnored,
          duplicateCount,
        };
      }

      const countdownResult = calculateTargetCountdown({
        targetDate: targetParsed.date,
        targetTime: timeParsed.time,
        zone: countdownZone,
        nowMs,
        inclusiveMode,
        weekendDays: activeWeekendSet,
        holidays: parsedHolidays.entries,
        makeupWorkdays: parsedMakeups.entries,
      });

      return {
        error: null,
        diffResult: null,
        offsetResult: null,
        countdownResult,
        bomIgnored,
        duplicateCount,
      };
    }

    // Offset mode
    if (baseInput.trim() === "") {
      return {
        error: showEmptyValidation
          ? { code: "EMPTY_INPUT", field: "base" }
          : null,
        diffResult: null,
        offsetResult: null,
        countdownResult: null,
        bomIgnored,
        duplicateCount,
      };
    }
    const baseParsed = parseCivilDate(baseInput);
    if (!baseParsed.ok) {
      return {
        error: { code: baseParsed.code, field: "base" },
        diffResult: null,
        offsetResult: null,
        countdownResult: null,
        bomIgnored,
        duplicateCount,
      };
    }

    const trimmedAmt = offsetAmountInput.trim();
    if (!/^\d+$/.test(trimmedAmt)) {
      return {
        error: { code: "INVALID_OFFSET", field: "offset" },
        diffResult: null,
        offsetResult: null,
        countdownResult: null,
        bomIgnored,
        duplicateCount,
      };
    }
    const magnitude = Number(trimmedAmt);
    if (!Number.isSafeInteger(magnitude)) {
      return {
        error: {
          code: "OFFSET_LIMIT_EXCEEDED",
          field: "offset",
          maxOffset: MAX_ADD_OFFSET_DAYS,
        },
        diffResult: null,
        offsetResult: null,
        countdownResult: null,
        bomIgnored,
        duplicateCount,
      };
    }

    const signedOffset = magnitude === 0 ? 0 : offsetSign * magnitude;
    const outcome = addBusinessOrCalendarDays({
      baseDate: baseParsed.date,
      mode: offsetUnit,
      offset: signedOffset,
      weekendDays: activeWeekendSet,
      holidays: parsedHolidays.entries,
      makeupWorkdays: parsedMakeups.entries,
    });

    if (!outcome.ok) {
      return {
        error: outcome.error,
        diffResult: null,
        offsetResult: null,
        countdownResult: null,
        bomIgnored,
        duplicateCount,
      };
    }

    return {
      error: null,
      diffResult: null,
      offsetResult: outcome.value,
      countdownResult: null,
      bomIgnored,
      duplicateCount,
    };
  }, [
    mode,
    startInput,
    endInput,
    baseInput,
    offsetSign,
    offsetAmountInput,
    offsetUnit,
    targetDateInput,
    targetTimeInput,
    countdownZone,
    nowMs,
    inclusiveMode,
    activeWeekendSet,
    parsedHolidays,
    parsedMakeups,
    showEmptyValidation,
  ]);

  const handleCalculateTrigger = useCallback(() => {
    setShowEmptyValidation(true);
  }, []);

  // Global IME-safe Ctrl/Cmd + Enter shortcut
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing) return;
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        handleCalculateTrigger();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleCalculateTrigger]);

  // Clear button anti-false-disable guard: disabled ONLY in pristine initial state
  const isPristine =
    mode === "diff" &&
    inclusiveMode === "exclusive" &&
    weekendPreset === "sat-sun" &&
    startInput === "" &&
    endInput === "" &&
    baseInput === "" &&
    offsetSign === 1 &&
    offsetAmountInput === "10" &&
    offsetUnit === "workday" &&
    targetDateInput === "" &&
    targetTimeInput === "" &&
    countdownZone === "local" &&
    !countdownPaused &&
    holidaysText === "" &&
    makeupsText === "" &&
    !showEmptyValidation &&
    evaluation.error === null;

  const handleClear = useCallback(() => {
    setMode("diff");
    setInclusiveMode("exclusive");
    setWeekendPreset("sat-sun");
    setCustomWeekendDays(new Set([0, 6]));
    setStartInput("");
    setEndInput("");
    setBaseInput("");
    setOffsetSign(1);
    setOffsetAmountInput("10");
    setOffsetUnit("workday");
    setTargetDateInput("");
    setTargetTimeInput("");
    setCountdownZone("local");
    setCountdownPaused(false);
    setHolidaysText("");
    setMakeupsText("");
    setHolidayCursor({ line: 1, col: 1 });
    setMakeupCursor({ line: 1, col: 1 });
    setShowEmptyValidation(false);
    setExamplesOpen(false);
    toast.success(label("toastCleared"));
  }, [label]);

  const handleSwapDates = useCallback(() => {
    setStartInput(endInput);
    setEndInput(startInput);
  }, [startInput, endInput]);

  const handleLoadExample = useCallback(
    (preset: ExamplePreset) => {
      setMode(preset.mode);
      if (preset.mode === "countdown") {
        const today = getTodayLocalCivilDate();
        const yearEnd = formatCivilDate({
          year: today.year,
          month: 12,
          day: 31,
        });
        setTargetDateInput(preset.targetDate ?? yearEnd);
        setTargetTimeInput(preset.targetTime ?? "23:59:59");
        setCountdownZone(preset.countdownZone ?? "local");
        setCountdownPaused(false);
        setNowMs(Date.now());
      } else {
        setStartInput(preset.start);
        setEndInput(preset.end);
      }
      setInclusiveMode(preset.inclusiveMode);
      setWeekendPreset(preset.weekendPreset);
      setHolidaysText(preset.holidays);
      setMakeupsText(preset.makeups);
      setExceptionsOpen(preset.expandExceptions);
      setShowEmptyValidation(false);
      setExamplesOpen(false);
      toast.success(label("toastExampleLoaded"));
    },
    [label],
  );

  const setQuickDate = useCallback(
    (
      target: "start" | "end" | "base" | "target",
      kind: "today" | "tomorrow" | "monthStart" | "monthEnd" | "yearEnd",
    ) => {
      const today = getTodayLocalCivilDate();
      let next = today;
      if (kind === "tomorrow") {
        next = fromEpochDay(toEpochDay(today) + 1);
      } else if (kind === "monthStart") {
        next = { year: today.year, month: today.month, day: 1 };
      } else if (kind === "monthEnd") {
        next = {
          year: today.year,
          month: today.month,
          day: getDaysInMonth(today.year, today.month),
        };
      } else if (kind === "yearEnd") {
        next = { year: today.year, month: 12, day: 31 };
      }
      const formatted = formatCivilDate(next);
      if (target === "start") setStartInput(formatted);
      else if (target === "end") setEndInput(formatted);
      else if (target === "base") setBaseInput(formatted);
      else {
        setTargetDateInput(formatted);
        setNowMs(Date.now());
      }
    },
    [],
  );

  const toggleCustomWeekendDay = useCallback((dow: number) => {
    setCustomWeekendDays((prev) => {
      const next = new Set(prev);
      if (next.has(dow)) next.delete(dow);
      else next.add(dow);
      return next;
    });
  }, []);

  const handleRadioKeyDown = useCallback(
    <T extends string>(
      event: ReactKeyboardEvent<HTMLButtonElement>,
      values: readonly T[],
      current: T,
      onChange: (next: T) => void,
    ) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const idx = values.indexOf(current);
      const nextIdx =
        event.key === "ArrowRight"
          ? (idx + 1) % values.length
          : (idx - 1 + values.length) % values.length;
      onChange(values[nextIdx]);
    },
    [],
  );

  const jumpToExceptionLine = useCallback(
    (kind: ExceptionListKind, line: number) => {
      setExceptionsOpen(true);
      window.setTimeout(() => {
        const textarea =
          kind === "holiday"
            ? holidayTextareaRef.current
            : makeupTextareaRef.current;
        const text = kind === "holiday" ? holidaysText : makeupsText;
        if (!textarea) return;
        const startOffset = positionToUtf16Offset(text, { line, column: 1 });
        const nextLineOffset = positionToUtf16Offset(text, {
          line: line + 1,
          column: 1,
        });
        textarea.focus();
        textarea.setSelectionRange(
          startOffset,
          Math.max(startOffset, nextLineOffset - 1),
        );
        if (kind === "holiday") setHolidayCursor({ line, col: 1 });
        else setMakeupCursor({ line, col: 1 });
      }, 20);
    },
    [holidaysText, makeupsText],
  );

  const importLocalExceptionFile = useCallback(
    (file: File, kind: ExceptionListKind) => {
      if (file.size > MAX_EXCEPTION_INPUT_BYTES) {
        toast.error(label("toastImportTooLarge"));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const content = typeof reader.result === "string" ? reader.result : "";
        if (kind === "holiday") setHolidaysText(content);
        else setMakeupsText(content);
        setExceptionsOpen(true);
        toast.success(label("toastImported", { file: file.name }));
      };
      reader.onerror = () => {
        toast.error(label("toastImportError"));
      };
      reader.readAsText(file, "utf-8");
    },
    [label],
  );

  const handleDropExceptionFile = useCallback(
    (event: DragEvent<HTMLDivElement>, kind: ExceptionListKind) => {
      event.preventDefault();
      setDragTarget(null);
      const file = event.dataTransfer.files?.[0];
      if (file) {
        importLocalExceptionFile(file, kind);
      }
    },
    [importLocalExceptionFile],
  );

  const openInstantInTimestamp = useCallback(
    (instantMs: number, sourceLabel: string) => {
      navigate(UNIX_TIMESTAMP_PATH, {
        state: createTimeToolLinkState(instantMs, "date-diff", sourceLabel),
      });
    },
    [navigate],
  );

  const openInstantInWorldClock = useCallback(
    (instantMs: number, sourceLabel: string) => {
      navigate(WORLD_CLOCK_PATH, {
        state: createTimeToolLinkState(instantMs, "date-diff", sourceLabel),
      });
    },
    [navigate],
  );

  const openDateInTimestamp = useCallback(
    (meta: CivilDateMeta) => {
      openInstantInTimestamp(meta.utcMidnightMs, meta.formatted);
    },
    [openInstantInTimestamp],
  );

  const openDateInWorldClock = useCallback(
    (meta: CivilDateMeta) => {
      openInstantInWorldClock(meta.utcMidnightMs, meta.formatted);
    },
    [openInstantInWorldClock],
  );

  const handleCopySummary = useCallback(async () => {
    let text = "";
    if (evaluation.diffResult) {
      text = formatDateDiffSummary(evaluation.diffResult, locale);
    } else if (evaluation.offsetResult) {
      const r = evaluation.offsetResult;
      const sign = r.offset >= 0 ? "+" : "";
      text =
        locale === "zh-CN"
          ? `基准日期：${r.base.formatted}\n偏移：${sign}${r.offset} ${r.mode === "workday" ? "工作日" : "自然日"}\n目标日期：${r.target.formatted}（${WEEKDAY_FULL_ZH[r.target.weekday]}，${r.target.isoWeek.formatted}）\n跨越自然日：${r.calendarSpanDays} 天`
          : `Base Date: ${r.base.formatted}\nOffset: ${sign}${r.offset} ${r.mode === "workday" ? "workdays" : "calendar days"}\nTarget Date: ${r.target.formatted} (${WEEKDAY_SHORT_EN[r.target.weekday]}, ${r.target.isoWeek.formatted})\nCalendar Span: ${r.calendarSpanDays} days`;
    } else if (evaluation.countdownResult) {
      text = formatCountdownSummary(evaluation.countdownResult, locale);
    }
    if (!text) return;
    const ok = await copyTextToClipboard(text);
    if (ok) toast.success(label("toastCopied"));
    else toast.error(label("toastCopyFailed"));
  }, [
    evaluation.diffResult,
    evaluation.offsetResult,
    evaluation.countdownResult,
    locale,
    label,
  ]);

  const handleExportJson = useCallback(() => {
    if (!evaluation.diffResult) return;
    const json = serializeDateDiffJson(evaluation.diffResult);
    const fileName = `date-diff-${evaluation.diffResult.start.formatted}-to-${evaluation.diffResult.end.formatted}.json`;
    downloadBlob(
      new Blob([json], { type: "application/json;charset=utf-8" }),
      fileName,
    );
    toast.success(label("toastExported", { file: fileName }));
  }, [evaluation.diffResult, label]);

  const handleExportCsv = useCallback(() => {
    if (!evaluation.diffResult) return;
    const csv = serializeDateDiffCsv(evaluation.diffResult);
    const fileName = `date-diff-${evaluation.diffResult.start.formatted}-to-${evaluation.diffResult.end.formatted}.csv`;
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), fileName);
    toast.success(label("toastExported", { file: fileName }));
  }, [evaluation.diffResult, label]);

  const formatWeekdayName = (dow: number): string =>
    locale === "zh-CN" ? WEEKDAY_FULL_ZH[dow] : WEEKDAY_SHORT_EN[dow];

  const formatMetaLine = (meta: CivilDateMeta): string =>
    label("metaSummary", {
      weekday: formatWeekdayName(meta.weekday),
      isoWeek: meta.isoWeek.formatted,
      doy: meta.dayOfYear,
      quarter: meta.quarter,
      leap: meta.isLeapYear ? label("leapYes") : label("leapNo"),
    });

  const formatErrorMessage = (err: DateDiffError): string => {
    const listName =
      err.field === "holiday"
        ? label("listHolidayName")
        : label("listMakeupName");
    switch (err.code) {
      case "EMPTY_INPUT":
        if (err.field === "end") return label("errEmptyEnd");
        if (err.field === "base") return label("errEmptyBase");
        if (err.field === "target") return label("errEmptyTarget");
        return label("errEmptyStart");
      case "INVALID_TIME_FORMAT":
        return label("errInvalidTimeFormat");
      case "INVALID_FORMAT":
        if (err.field === "holiday" || err.field === "makeup") {
          return label("errExceptionFormat", {
            list: listName,
            line: err.line ?? 1,
          });
        }
        return label("errInvalidFormat");
      case "INVALID_CALENDAR_DATE":
        if (err.field === "holiday" || err.field === "makeup") {
          return label("errExceptionCalendar", {
            list: listName,
            line: err.line ?? 1,
          });
        }
        return label("errInvalidCalendarDate");
      case "YEAR_OUT_OF_RANGE":
        if (err.field === "holiday" || err.field === "makeup") {
          return label("errExceptionYear", {
            list: listName,
            line: err.line ?? 1,
          });
        }
        return label("errYearOutOfRange");
      case "REVERSED_RANGE":
        return label("errReversedRange", {
          list: listName,
          line: err.line ?? 1,
        });
      case "INPUT_TOO_LARGE":
        return label("errInputTooLarge", {
          list: listName,
          maxKb: Math.round((err.maxBytes ?? MAX_EXCEPTION_INPUT_BYTES) / 1024),
        });
      case "INVALID_RAW_SURROGATE":
        return label("errRawSurrogate", {
          list: listName,
          line: err.line ?? 1,
        });
      case "RULE_LIMIT_EXCEEDED":
        return label("errRuleLimit", {
          list: listName,
          line: err.line ?? 1,
          max: err.maxRules ?? MAX_EXCEPTION_RULES,
        });
      case "EXCEPTION_CONFLICT":
        return label("errConflictHeader", {
          count: err.conflicts?.length ?? 0,
        });
      case "INVALID_OFFSET":
        return label("errInvalidOffset");
      case "OFFSET_LIMIT_EXCEEDED":
        return label("errOffsetLimit", {
          max: (err.maxOffset ?? MAX_ADD_OFFSET_DAYS).toLocaleString(),
        });
      case "NO_WORKDAY_AVAILABLE":
        return label("errNoWorkdayAvailable");
    }
  };

  const renderExceptionStatusBadge = (item: MatchedExceptionItem) => {
    switch (item.status) {
      case "holiday-deducted":
        return (
          <span className="dd-badge dd-badge-error">
            {label("statusHolidayDeducted")}
          </span>
        );
      case "holiday-on-weekend":
        return (
          <span className="dd-badge dd-badge-warning">
            {label("statusHolidayOnWeekend")}
          </span>
        );
      case "makeup-added":
        return (
          <span className="dd-badge dd-badge-success">
            {label("statusMakeupAdded")}
          </span>
        );
      case "makeup-on-weekday":
        return (
          <span className="dd-badge dd-badge-neutral">
            {label("statusMakeupOnWeekday")}
          </span>
        );
    }
  };

  const weekendSummaryLabel =
    weekendPreset === "sat-sun"
      ? label("weekendSatSun")
      : weekendPreset === "sun-only"
        ? label("weekendSunOnly")
        : weekendPreset === "fri-sat"
          ? label("weekendFriSat")
          : label("weekendCustom");

  const totalCustomRuleCount =
    (deferredHolidayStats.ok ? deferredHolidayStats.uniqueCount : 0) +
    (deferredMakeupStats.ok ? deferredMakeupStats.uniqueCount : 0);

  return (
    <ToolPageLayout
      title={copy.tool("date-diff", "name")}
      description={copy.tool("date-diff", "description")}
    >
      <Toaster theme={resolvedTheme} position="bottom-right" />

      <div className="dd-workspace">
        {/* Compact single-row toolbar (<= 44px on desktop) */}
        <div
          className="dd-toolbar"
          role="toolbar"
          aria-label={copy.tool("date-diff", "name")}
        >
          <div className="dd-toolbar-left">
            <div
              className="dd-segmented"
              role="radiogroup"
              aria-label={label("modeGroupLabel")}
            >
              {(["diff", "offset", "countdown"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  tabIndex={mode === m ? 0 : -1}
                  className={`dd-seg-btn${mode === m ? " is-active" : ""}`}
                  onClick={() => {
                    setMode(m);
                    setShowEmptyValidation(false);
                    if (m === "countdown") setNowMs(Date.now());
                  }}
                  onKeyDown={(e) =>
                    handleRadioKeyDown(
                      e,
                      ["diff", "offset", "countdown"] as const,
                      mode,
                      (next) => {
                        setMode(next);
                        setShowEmptyValidation(false);
                        if (next === "countdown") setNowMs(Date.now());
                      },
                    )
                  }
                >
                  {m === "diff"
                    ? label("modeDiff")
                    : m === "offset"
                      ? label("modeOffset")
                      : label("modeCountdown")}
                </button>
              ))}
            </div>
          </div>

          <div className="dd-toolbar-center">
            {mode === "diff" && (
              <div
                className="dd-segmented"
                role="radiogroup"
                aria-label={label("boundaryGroupLabel")}
              >
                {(["exclusive", "inclusive"] as const).map((b) => (
                  <button
                    key={b}
                    type="button"
                    role="radio"
                    aria-checked={inclusiveMode === b}
                    tabIndex={inclusiveMode === b ? 0 : -1}
                    className={`dd-seg-btn${inclusiveMode === b ? " is-active" : ""}`}
                    onClick={() => setInclusiveMode(b)}
                    onKeyDown={(e) =>
                      handleRadioKeyDown(
                        e,
                        ["exclusive", "inclusive"] as const,
                        inclusiveMode,
                        setInclusiveMode,
                      )
                    }
                  >
                    {b === "exclusive"
                      ? label("boundaryExclusive")
                      : label("boundaryInclusive")}
                  </button>
                ))}
              </div>
            )}

            <label className="dd-select-wrap">
              <span className="dd-select-label">{label("weekendLabel")}</span>
              <select
                className="dd-select"
                value={weekendPreset}
                onChange={(e) =>
                  setWeekendPreset(e.target.value as WeekendPreset)
                }
              >
                <option value="sat-sun">{label("weekendSatSun")}</option>
                <option value="sun-only">{label("weekendSunOnly")}</option>
                <option value="fri-sat">{label("weekendFriSat")}</option>
                <option value="custom">{label("weekendCustom")}</option>
              </select>
            </label>
          </div>

          <div className="dd-toolbar-right">
            <button
              type="button"
              className="dd-btn dd-btn-primary"
              onClick={handleCalculateTrigger}
              title="Ctrl / Cmd + Enter"
            >
              {label("btnCalculate")}
            </button>

            {mode === "diff" && (
              <button
                type="button"
                className="dd-btn"
                onClick={handleSwapDates}
                disabled={startInput === "" && endInput === ""}
                title={label("btnSwap")}
              >
                <ArrowLeftRight size={13} aria-hidden="true" />
                <span>{label("btnSwap")}</span>
              </button>
            )}

            <div className="dd-dropdown" ref={dropdownRef}>
              <button
                type="button"
                className="dd-btn"
                aria-expanded={examplesOpen}
                aria-haspopup="menu"
                onClick={() => setExamplesOpen((prev) => !prev)}
              >
                <Sparkles size={13} aria-hidden="true" />
                <span>{label("btnExamples")}</span>
                <ChevronDown size={13} aria-hidden="true" />
              </button>
              {examplesOpen && (
                <div className="dd-dropdown-menu" role="menu">
                  {EXAMPLE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      role="menuitem"
                      className="dd-dropdown-item"
                      onClick={() => handleLoadExample(preset)}
                    >
                      <span>{label(preset.labelKey)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              className="dd-btn"
              onClick={handleClear}
              disabled={isPristine}
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>{label("btnClear")}</span>
            </button>

            <ToolHelpButton toolId="date-diff" />
          </div>
        </div>

        {/* Status / Error Banner */}
        {evaluation.error ? (
          <div className="dd-banner dd-banner-error" role="alert">
            <div className="dd-banner-main">
              <AlertTriangle
                size={14}
                className="dd-banner-icon"
                aria-hidden="true"
              />
              <span>{formatErrorMessage(evaluation.error)}</span>
              {(evaluation.error.field === "holiday" ||
                evaluation.error.field === "makeup") &&
                evaluation.error.line && (
                  <button
                    type="button"
                    className="dd-jump-btn"
                    onClick={() =>
                      jumpToExceptionLine(
                        evaluation.error!.field as ExceptionListKind,
                        evaluation.error!.line!,
                      )
                    }
                  >
                    {label("jumpToLine", { line: evaluation.error.line })}
                  </button>
                )}
            </div>
            {evaluation.error.code === "EXCEPTION_CONFLICT" &&
              evaluation.error.conflicts && (
                <div className="dd-conflict-list">
                  {evaluation.error.conflicts.slice(0, 10).map((c) => (
                    <span key={c.epochDay} className="dd-conflict-chip">
                      <span>
                        {label("errConflictItem", {
                          date: c.date,
                          hLine: c.holidayLine,
                          mLine: c.makeupLine,
                        })}
                      </span>
                      <button
                        type="button"
                        className="dd-jump-btn"
                        onClick={() =>
                          jumpToExceptionLine("holiday", c.holidayLine)
                        }
                      >
                        {label("jumpToLine", { line: c.holidayLine })}
                      </button>
                    </span>
                  ))}
                </div>
              )}
          </div>
        ) : evaluation.diffResult ||
          evaluation.offsetResult ||
          evaluation.countdownResult ? (
          <div className="dd-banner dd-banner-status" role="status">
            <div className="dd-banner-main">
              <Info size={14} className="dd-banner-icon" aria-hidden="true" />
              {evaluation.diffResult && (
                <>
                  <span
                    className={`dd-badge ${
                      evaluation.diffResult.direction === "backward"
                        ? "dd-badge-warning"
                        : "dd-badge-accent"
                    }`}
                  >
                    {evaluation.diffResult.direction === "backward"
                      ? label("statusBackward")
                      : evaluation.diffResult.direction === "same"
                        ? label("statusSame")
                        : label("statusForward")}
                  </span>
                  <span className="dd-badge dd-badge-neutral">
                    {evaluation.diffResult.inclusiveMode === "inclusive"
                      ? label("boundaryInclusive")
                      : label("boundaryExclusive")}
                  </span>
                </>
              )}
              {evaluation.countdownResult && (
                <>
                  <span
                    className={`dd-badge ${
                      evaluation.countdownResult.status === "upcoming"
                        ? "dd-badge-accent"
                        : evaluation.countdownResult.status === "reached"
                          ? "dd-badge-success"
                          : "dd-badge-warning"
                    }`}
                  >
                    {evaluation.countdownResult.status === "upcoming"
                      ? label("countdownStatusUpcoming")
                      : evaluation.countdownResult.status === "reached"
                        ? label("countdownStatusReached")
                        : label("countdownStatusElapsed")}
                  </span>
                  {countdownPaused && (
                    <span className="dd-badge dd-badge-neutral">
                      {label("countdownPausedBadge")}
                    </span>
                  )}
                </>
              )}
              <span>
                {label("statusRuleSummary", {
                  weekend: weekendSummaryLabel,
                  holidays: parsedHolidays.ok ? parsedHolidays.uniqueCount : 0,
                  makeups: parsedMakeups.ok ? parsedMakeups.uniqueCount : 0,
                })}
              </span>
              {evaluation.diffResult &&
                evaluation.diffResult.holidaysOnWeekend > 0 && (
                  <span className="dd-badge dd-badge-warning">
                    {label("warnHolidaysOnWeekend", {
                      count: evaluation.diffResult.holidaysOnWeekend,
                    })}
                  </span>
                )}
              {evaluation.diffResult &&
                evaluation.diffResult.makeupsOnWeekday > 0 && (
                  <span className="dd-badge dd-badge-warning">
                    {label("warnMakeupsOnWeekday", {
                      count: evaluation.diffResult.makeupsOnWeekday,
                    })}
                  </span>
                )}
              {evaluation.duplicateCount > 0 && (
                <span className="dd-badge dd-badge-warning">
                  {label("warnDuplicatesDeduped", {
                    count: evaluation.duplicateCount,
                  })}
                </span>
              )}
              {evaluation.bomIgnored && (
                <span className="dd-badge dd-badge-neutral">
                  {label("warnBomStripped")}
                </span>
              )}
              {evaluation.offsetResult &&
                evaluation.offsetResult.offset === 0 &&
                !evaluation.offsetResult.baseIsWorkday && (
                  <span className="dd-badge dd-badge-warning">
                    {label("warnBaseNotWorkday")}
                  </span>
                )}
            </div>
          </div>
        ) : null}

        {/* Main two-column workspace */}
        <div className="dd-main-grid">
          {/* Left column: Inputs & Calendar Rules */}
          <section className="dd-panel" aria-label={label("modeGroupLabel")}>
            {mode === "diff" ? (
              <div className="dd-date-fields">
                <div className="dd-field">
                  <div className="dd-field-header">
                    <label className="dd-field-label" htmlFor="dd-start-input">
                      {label("startDateLabel")}
                    </label>
                    <div className="dd-quick-row">
                      <button
                        type="button"
                        className="dd-quick-btn"
                        onClick={() => setQuickDate("start", "today")}
                      >
                        {label("quickToday")}
                      </button>
                      <button
                        type="button"
                        className="dd-quick-btn"
                        onClick={() => setQuickDate("start", "monthStart")}
                      >
                        {label("quickMonthStart")}
                      </button>
                    </div>
                  </div>
                  <div className="dd-date-combo">
                    <input
                      id="dd-start-input"
                      type="text"
                      className={`dd-input${
                        evaluation.error?.field === "start" ? " has-error" : ""
                      }`}
                      value={startInput}
                      onChange={(e) => setStartInput(e.target.value)}
                      placeholder={label("datePlaceholder")}
                      autoComplete="off"
                      spellCheck={false}
                    />
                    <input
                      type="date"
                      className="dd-native-picker"
                      aria-label={label("startDateLabel")}
                      value={
                        /^\d{4}-\d{2}-\d{2}$/.test(startInput.trim())
                          ? startInput.trim()
                          : ""
                      }
                      onChange={(e) => {
                        if (e.target.value) setStartInput(e.target.value);
                      }}
                    />
                  </div>
                </div>

                <div className="dd-field">
                  <div className="dd-field-header">
                    <label className="dd-field-label" htmlFor="dd-end-input">
                      {label("endDateLabel")}
                    </label>
                    <div className="dd-quick-row">
                      <button
                        type="button"
                        className="dd-quick-btn"
                        onClick={() => setQuickDate("end", "today")}
                      >
                        {label("quickToday")}
                      </button>
                      <button
                        type="button"
                        className="dd-quick-btn"
                        onClick={() => setQuickDate("end", "monthEnd")}
                      >
                        {label("quickMonthEnd")}
                      </button>
                    </div>
                  </div>
                  <div className="dd-date-combo">
                    <input
                      id="dd-end-input"
                      type="text"
                      className={`dd-input${
                        evaluation.error?.field === "end" ? " has-error" : ""
                      }`}
                      value={endInput}
                      onChange={(e) => setEndInput(e.target.value)}
                      placeholder={label("datePlaceholder")}
                      autoComplete="off"
                      spellCheck={false}
                    />
                    <input
                      type="date"
                      className="dd-native-picker"
                      aria-label={label("endDateLabel")}
                      value={
                        /^\d{4}-\d{2}-\d{2}$/.test(endInput.trim())
                          ? endInput.trim()
                          : ""
                      }
                      onChange={(e) => {
                        if (e.target.value) setEndInput(e.target.value);
                      }}
                    />
                  </div>
                </div>
              </div>
            ) : mode === "countdown" ? (
              <>
                <div className="dd-field">
                  <div className="dd-field-header">
                    <label
                      className="dd-field-label"
                      htmlFor="dd-target-date-input"
                    >
                      {label("targetDateLabel")}
                    </label>
                    <div className="dd-quick-row">
                      <button
                        type="button"
                        className="dd-quick-btn"
                        onClick={() => setQuickDate("target", "tomorrow")}
                      >
                        {label("quickTomorrow")}
                      </button>
                      <button
                        type="button"
                        className="dd-quick-btn"
                        onClick={() => setQuickDate("target", "monthEnd")}
                      >
                        {label("quickMonthEnd")}
                      </button>
                      <button
                        type="button"
                        className="dd-quick-btn"
                        onClick={() => setQuickDate("target", "yearEnd")}
                      >
                        {label("quickYearEnd")}
                      </button>
                    </div>
                  </div>
                  <div className="dd-date-combo">
                    <input
                      id="dd-target-date-input"
                      type="text"
                      className={`dd-input${
                        evaluation.error?.field === "target" ? " has-error" : ""
                      }`}
                      value={targetDateInput}
                      onChange={(e) => {
                        setTargetDateInput(e.target.value);
                        setNowMs(Date.now());
                      }}
                      placeholder={label("datePlaceholder")}
                      autoComplete="off"
                      spellCheck={false}
                    />
                    <input
                      type="date"
                      className="dd-native-picker"
                      aria-label={label("targetDateLabel")}
                      value={
                        /^\d{4}-\d{2}-\d{2}$/.test(targetDateInput.trim())
                          ? targetDateInput.trim()
                          : ""
                      }
                      onChange={(e) => {
                        if (e.target.value) {
                          setTargetDateInput(e.target.value);
                          setNowMs(Date.now());
                        }
                      }}
                    />
                  </div>
                </div>

                <div className="dd-field">
                  <label
                    className="dd-field-label"
                    htmlFor="dd-target-time-input"
                  >
                    {label("targetTimeLabel")}
                  </label>
                  <div className="dd-countdown-time-row">
                    <input
                      id="dd-target-time-input"
                      type="text"
                      className={`dd-input${
                        evaluation.error?.field === "targetTime"
                          ? " has-error"
                          : ""
                      }`}
                      value={targetTimeInput}
                      onChange={(e) => {
                        setTargetTimeInput(e.target.value);
                        setNowMs(Date.now());
                      }}
                      placeholder={label("targetTimePlaceholder")}
                      autoComplete="off"
                      spellCheck={false}
                    />
                    <div
                      className="dd-segmented"
                      role="radiogroup"
                      aria-label={label("countdownZoneLabel")}
                    >
                      {(["local", "utc"] as const).map((z) => (
                        <button
                          key={z}
                          type="button"
                          role="radio"
                          aria-checked={countdownZone === z}
                          tabIndex={countdownZone === z ? 0 : -1}
                          className={`dd-seg-btn${countdownZone === z ? " is-active" : ""}`}
                          onClick={() => {
                            setCountdownZone(z);
                            setNowMs(Date.now());
                          }}
                          onKeyDown={(e) =>
                            handleRadioKeyDown(
                              e,
                              ["local", "utc"] as const,
                              countdownZone,
                              (next) => {
                                setCountdownZone(next);
                                setNowMs(Date.now());
                              },
                            )
                          }
                        >
                          {z === "local"
                            ? label("countdownZoneLocal")
                            : label("countdownZoneUtc")}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <p className="dd-countdown-notice">
                  {label("countdownStatelessNotice")}
                </p>
              </>
            ) : (
              <>
                <div className="dd-field">
                  <div className="dd-field-header">
                    <label className="dd-field-label" htmlFor="dd-base-input">
                      {label("baseDateLabel")}
                    </label>
                    <div className="dd-quick-row">
                      <button
                        type="button"
                        className="dd-quick-btn"
                        onClick={() => setQuickDate("base", "today")}
                      >
                        {label("quickToday")}
                      </button>
                      <button
                        type="button"
                        className="dd-quick-btn"
                        onClick={() => setQuickDate("base", "monthStart")}
                      >
                        {label("quickMonthStart")}
                      </button>
                      <button
                        type="button"
                        className="dd-quick-btn"
                        onClick={() => setQuickDate("base", "monthEnd")}
                      >
                        {label("quickMonthEnd")}
                      </button>
                    </div>
                  </div>
                  <div className="dd-date-combo">
                    <input
                      id="dd-base-input"
                      type="text"
                      className={`dd-input${
                        evaluation.error?.field === "base" ? " has-error" : ""
                      }`}
                      value={baseInput}
                      onChange={(e) => setBaseInput(e.target.value)}
                      placeholder={label("datePlaceholder")}
                      autoComplete="off"
                      spellCheck={false}
                    />
                    <input
                      type="date"
                      className="dd-native-picker"
                      aria-label={label("baseDateLabel")}
                      value={
                        /^\d{4}-\d{2}-\d{2}$/.test(baseInput.trim())
                          ? baseInput.trim()
                          : ""
                      }
                      onChange={(e) => {
                        if (e.target.value) setBaseInput(e.target.value);
                      }}
                    />
                  </div>
                </div>

                <div className="dd-field">
                  <label className="dd-field-label" htmlFor="dd-offset-input">
                    {label("offsetAmountLabel")}
                  </label>
                  <div className="dd-offset-row">
                    <div
                      className="dd-segmented"
                      role="radiogroup"
                      aria-label={label("offsetAmountLabel")}
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={offsetSign === 1}
                        tabIndex={offsetSign === 1 ? 0 : -1}
                        className={`dd-seg-btn${offsetSign === 1 ? " is-active" : ""}`}
                        onClick={() => setOffsetSign(1)}
                      >
                        {label("offsetDirAdd")}
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={offsetSign === -1}
                        tabIndex={offsetSign === -1 ? 0 : -1}
                        className={`dd-seg-btn${offsetSign === -1 ? " is-active" : ""}`}
                        onClick={() => setOffsetSign(-1)}
                      >
                        {label("offsetDirSub")}
                      </button>
                    </div>

                    <input
                      id="dd-offset-input"
                      type="text"
                      inputMode="numeric"
                      className={`dd-input${
                        evaluation.error?.field === "offset" ? " has-error" : ""
                      }`}
                      value={offsetAmountInput}
                      onChange={(e) => setOffsetAmountInput(e.target.value)}
                      autoComplete="off"
                      spellCheck={false}
                    />

                    <div
                      className="dd-segmented"
                      role="radiogroup"
                      aria-label={label("offsetUnitLabel")}
                    >
                      {(["workday", "calendar"] as const).map((u) => (
                        <button
                          key={u}
                          type="button"
                          role="radio"
                          aria-checked={offsetUnit === u}
                          tabIndex={offsetUnit === u ? 0 : -1}
                          className={`dd-seg-btn${offsetUnit === u ? " is-active" : ""}`}
                          onClick={() => setOffsetUnit(u)}
                          onKeyDown={(e) =>
                            handleRadioKeyDown(
                              e,
                              ["workday", "calendar"] as const,
                              offsetUnit,
                              setOffsetUnit,
                            )
                          }
                        >
                          {u === "workday"
                            ? label("offsetUnitWorkday")
                            : label("offsetUnitCalendar")}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Custom 7-day weekend selector (shown when preset === custom) */}
            {weekendPreset === "custom" && (
              <div className="dd-weekend-bar">
                <div className="dd-weekend-bar-head">
                  <span className="dd-weekend-bar-title">
                    {label("customWeekendTitle")}
                  </span>
                  <span className="dd-weekend-bar-hint">
                    {label("customWeekendHint")}
                  </span>
                </div>
                <div className="dd-weekday-toggles">
                  {DISPLAY_WEEKDAYS.map((dow) => {
                    const isRest = customWeekendDays.has(dow);
                    return (
                      <button
                        key={dow}
                        type="button"
                        aria-pressed={isRest}
                        className={`dd-day-toggle${isRest ? " is-rest" : ""}`}
                        onClick={() => toggleCustomWeekendDay(dow)}
                      >
                        <span>
                          {locale === "zh-CN"
                            ? WEEKDAY_SHORT_ZH[dow]
                            : WEEKDAY_SHORT_EN[dow]}
                        </span>
                        <span className="dd-day-toggle-role">
                          {isRest ? label("roleRest") : label("roleWorkday")}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Collapsible Pure-Local Custom Holidays & Makeup Workdays */}
            <div className="dd-exceptions-box">
              <button
                type="button"
                className="dd-exceptions-toggle"
                aria-expanded={exceptionsOpen}
                onClick={() => setExceptionsOpen((prev) => !prev)}
              >
                <span className="dd-exceptions-toggle-left">
                  {exceptionsOpen ? (
                    <ChevronDown size={14} aria-hidden="true" />
                  ) : (
                    <ChevronRight size={14} aria-hidden="true" />
                  )}
                  <span>{label("exceptionsToggleTitle")}</span>
                  <span className="dd-badge dd-badge-neutral">
                    {label("exceptionsLocalBadge")}
                  </span>
                </span>
                <span className="dd-badge dd-badge-accent">
                  {label("ruleCount", { count: totalCustomRuleCount })}
                </span>
              </button>

              {exceptionsOpen && (
                <>
                  <p className="dd-exceptions-notice">
                    {label("exceptionsLocalNotice")}
                  </p>
                  <div className="dd-exceptions-grid">
                    {/* Holidays */}
                    <div className="dd-exception-col">
                      <div className="dd-exception-head">
                        <label
                          className="dd-exception-title"
                          htmlFor="dd-holidays-textarea"
                        >
                          {label("holidaysTitle")}
                        </label>
                        <button
                          type="button"
                          className="dd-btn dd-btn-sm dd-btn-ghost"
                          onClick={() => holidayFileRef.current?.click()}
                        >
                          <Upload size={12} aria-hidden="true" />
                          <span>{label("importFile")}</span>
                        </button>
                        <input
                          ref={holidayFileRef}
                          type="file"
                          accept=".txt,.csv,text/plain,text/csv"
                          hidden
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) importLocalExceptionFile(file, "holiday");
                            e.target.value = "";
                          }}
                        />
                      </div>
                      <div
                        className={`dd-textarea-wrap${
                          dragTarget === "holiday" ? " is-dragover" : ""
                        }`}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragTarget("holiday");
                        }}
                        onDragLeave={() => setDragTarget(null)}
                        onDrop={(e) => handleDropExceptionFile(e, "holiday")}
                      >
                        <textarea
                          ref={holidayTextareaRef}
                          id="dd-holidays-textarea"
                          className={`dd-textarea${
                            evaluation.error?.field === "holiday" ||
                            evaluation.error?.code === "EXCEPTION_CONFLICT"
                              ? " has-error"
                              : ""
                          }`}
                          value={holidaysText}
                          onChange={(e) => {
                            setHolidaysText(e.target.value);
                            const pos = utf16OffsetToPosition(
                              e.target.value,
                              e.target.selectionStart ?? 0,
                            );
                            setHolidayCursor({
                              line: pos.line,
                              col: pos.column,
                            });
                          }}
                          onSelect={(e) => {
                            const target = e.currentTarget;
                            const pos = utf16OffsetToPosition(
                              target.value,
                              target.selectionStart ?? 0,
                            );
                            setHolidayCursor({
                              line: pos.line,
                              col: pos.column,
                            });
                          }}
                          placeholder={label("holidaysPlaceholder")}
                          autoComplete="off"
                          spellCheck={false}
                        />
                      </div>
                      <div className="dd-exception-meta">
                        <span>
                          {label("cursorPos", {
                            line: holidayCursor.line,
                            col: holidayCursor.col,
                          })}
                        </span>
                        <span>
                          {label("ruleCount", {
                            count: deferredHolidayStats.ok
                              ? deferredHolidayStats.uniqueCount
                              : 0,
                          })}
                        </span>
                      </div>
                    </div>

                    {/* Makeup Workdays */}
                    <div className="dd-exception-col">
                      <div className="dd-exception-head">
                        <label
                          className="dd-exception-title"
                          htmlFor="dd-makeups-textarea"
                        >
                          {label("makeupsTitle")}
                        </label>
                        <button
                          type="button"
                          className="dd-btn dd-btn-sm dd-btn-ghost"
                          onClick={() => makeupFileRef.current?.click()}
                        >
                          <Upload size={12} aria-hidden="true" />
                          <span>{label("importFile")}</span>
                        </button>
                        <input
                          ref={makeupFileRef}
                          type="file"
                          accept=".txt,.csv,text/plain,text/csv"
                          hidden
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) importLocalExceptionFile(file, "makeup");
                            e.target.value = "";
                          }}
                        />
                      </div>
                      <div
                        className={`dd-textarea-wrap${
                          dragTarget === "makeup" ? " is-dragover" : ""
                        }`}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragTarget("makeup");
                        }}
                        onDragLeave={() => setDragTarget(null)}
                        onDrop={(e) => handleDropExceptionFile(e, "makeup")}
                      >
                        <textarea
                          ref={makeupTextareaRef}
                          id="dd-makeups-textarea"
                          className={`dd-textarea${
                            evaluation.error?.field === "makeup" ||
                            evaluation.error?.code === "EXCEPTION_CONFLICT"
                              ? " has-error"
                              : ""
                          }`}
                          value={makeupsText}
                          onChange={(e) => {
                            setMakeupsText(e.target.value);
                            const pos = utf16OffsetToPosition(
                              e.target.value,
                              e.target.selectionStart ?? 0,
                            );
                            setMakeupCursor({
                              line: pos.line,
                              col: pos.column,
                            });
                          }}
                          onSelect={(e) => {
                            const target = e.currentTarget;
                            const pos = utf16OffsetToPosition(
                              target.value,
                              target.selectionStart ?? 0,
                            );
                            setMakeupCursor({
                              line: pos.line,
                              col: pos.column,
                            });
                          }}
                          placeholder={label("makeupsPlaceholder")}
                          autoComplete="off"
                          spellCheck={false}
                        />
                      </div>
                      <div className="dd-exception-meta">
                        <span>
                          {label("cursorPos", {
                            line: makeupCursor.line,
                            col: makeupCursor.col,
                          })}
                        </span>
                        <span>
                          {label("ruleCount", {
                            count: deferredMakeupStats.ok
                              ? deferredMakeupStats.uniqueCount
                              : 0,
                          })}
                        </span>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </section>

          {/* Right column: Structured Results */}
          <section className="dd-panel" aria-label={label("sectionBreakdown")}>
            {evaluation.diffResult ? (
              <>
                {/* Core KPI Cards */}
                <div className="dd-kpi-grid">
                  <div className="dd-kpi-card">
                    <span className="dd-kpi-label">
                      {label("kpiCalendarDays")}
                    </span>
                    <span
                      className="dd-kpi-value"
                      data-testid="dd-kpi-calendar-days"
                    >
                      {evaluation.diffResult.signedDays.toLocaleString()}
                    </span>
                    <span className="dd-kpi-sub">
                      {evaluation.diffResult.effectiveDays.toLocaleString()}{" "}
                      {label("unitDays")}
                    </span>
                  </div>

                  <div className="dd-kpi-card">
                    <span className="dd-kpi-label">{label("kpiWorkdays")}</span>
                    <span
                      className="dd-kpi-value is-accent"
                      data-testid="dd-kpi-workdays"
                    >
                      {evaluation.diffResult.workdays.toLocaleString()}
                    </span>
                    <span className="dd-kpi-sub">
                      {label("workdayRatioFmt", {
                        ratio: evaluation.diffResult.workdayRatio.toFixed(2),
                      })}
                    </span>
                  </div>

                  <div className="dd-kpi-card">
                    <span className="dd-kpi-label">
                      {label("kpiNonWorkdays")}
                    </span>
                    <span
                      className="dd-kpi-value"
                      data-testid="dd-kpi-nonworkdays"
                    >
                      {evaluation.diffResult.nonWorkdays.toLocaleString()}
                    </span>
                    <span className="dd-kpi-sub">
                      {label("nonWorkdaySub", {
                        weekend: evaluation.diffResult.baseWeekendDays,
                        holiday:
                          evaluation.diffResult.effectiveHolidaysDeducted,
                        makeup: evaluation.diffResult.effectiveMakeupsAdded,
                      })}
                    </span>
                  </div>

                  <div className="dd-kpi-card">
                    <span className="dd-kpi-label">
                      {label("kpiWeeksDays")}
                    </span>
                    <span className="dd-kpi-value">
                      {label("weeksDaysFmt", {
                        weeks: evaluation.diffResult.weeks,
                        days: evaluation.diffResult.remainingDays,
                      })}
                    </span>
                    <span className="dd-kpi-sub">
                      {label("ymdFmt", {
                        years: evaluation.diffResult.ymd.years,
                        months: evaluation.diffResult.ymd.months,
                        days: evaluation.diffResult.ymd.days,
                      })}
                    </span>
                  </div>
                </div>

                {/* Multi-dimensional breakdown & date meta */}
                <div className="dd-section">
                  <div className="dd-section-head">
                    <h3 className="dd-section-title">
                      {label("sectionBreakdown")}
                    </h3>
                  </div>
                  <div className="dd-kv-list">
                    <div className="dd-kv-row">
                      <span className="dd-kv-key">{label("rowYmd")}</span>
                      <span className="dd-kv-val-wrap">
                        <span className="dd-kv-val">
                          {label("ymdFmt", {
                            years: evaluation.diffResult.ymd.years,
                            months: evaluation.diffResult.ymd.months,
                            days: evaluation.diffResult.ymd.days,
                          })}
                        </span>
                        <span className="dd-badge dd-badge-neutral">
                          {label("rowYmdNote")}
                        </span>
                      </span>
                    </div>

                    <div className="dd-kv-row">
                      <span className="dd-kv-key">
                        {label("rowEquivHours")}
                      </span>
                      <span className="dd-kv-val">
                        {evaluation.diffResult.equivalentHours.toLocaleString()}{" "}
                        h /{" "}
                        {evaluation.diffResult.equivalentMinutes.toLocaleString()}{" "}
                        min /{" "}
                        {evaluation.diffResult.equivalentSeconds.toLocaleString()}{" "}
                        s
                      </span>
                    </div>

                    <div className="dd-kv-row">
                      <span className="dd-kv-key">
                        {label("rowStartMeta")} (
                        {evaluation.diffResult.start.formatted})
                      </span>
                      <span className="dd-kv-val-wrap">
                        <span className="dd-kv-val">
                          {formatMetaLine(evaluation.diffResult.start)}
                        </span>
                        <button
                          type="button"
                          className="dd-link-btn"
                          title={label("openInTimestamp")}
                          onClick={() =>
                            openDateInTimestamp(evaluation.diffResult!.start)
                          }
                        >
                          <span>T-05</span>
                          <ArrowUpRight size={11} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="dd-link-btn"
                          title={label("openInWorldClock")}
                          onClick={() =>
                            openDateInWorldClock(evaluation.diffResult!.start)
                          }
                        >
                          <span>T-46</span>
                          <ArrowUpRight size={11} aria-hidden="true" />
                        </button>
                      </span>
                    </div>

                    <div className="dd-kv-row">
                      <span className="dd-kv-key">
                        {label("rowEndMeta")} (
                        {evaluation.diffResult.end.formatted})
                      </span>
                      <span className="dd-kv-val-wrap">
                        <span className="dd-kv-val">
                          {formatMetaLine(evaluation.diffResult.end)}
                        </span>
                        <button
                          type="button"
                          className="dd-link-btn"
                          title={label("openInTimestamp")}
                          onClick={() =>
                            openDateInTimestamp(evaluation.diffResult!.end)
                          }
                        >
                          <span>T-05</span>
                          <ArrowUpRight size={11} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="dd-link-btn"
                          title={label("openInWorldClock")}
                          onClick={() =>
                            openDateInWorldClock(evaluation.diffResult!.end)
                          }
                        >
                          <span>T-46</span>
                          <ArrowUpRight size={11} aria-hidden="true" />
                        </button>
                      </span>
                    </div>
                  </div>
                  <p className="dd-dst-note">{label("rowDstNote")}</p>
                </div>

                {/* Weekday Distribution */}
                <div className="dd-section">
                  <div className="dd-section-head">
                    <h3 className="dd-section-title">
                      {label("sectionWeekdays")}
                    </h3>
                  </div>
                  <div className="dd-weekday-dist">
                    {DISPLAY_WEEKDAYS.map((dow) => {
                      const isRest = activeWeekendSet.has(dow);
                      return (
                        <div
                          key={dow}
                          className={`dd-weekday-cell${isRest ? " is-rest" : ""}`}
                        >
                          <span className="dd-weekday-name">
                            {formatWeekdayName(dow)}
                          </span>
                          <span className="dd-weekday-count">
                            {evaluation.diffResult!.weekdayCounts[
                              dow
                            ].toLocaleString()}
                          </span>
                          <span className="dd-weekday-role">
                            {isRest ? label("roleRest") : label("roleWorkday")}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Matched Custom Rules */}
                {evaluation.diffResult.matchedExceptions.length > 0 && (
                  <div className="dd-section">
                    <div className="dd-section-head">
                      <h3 className="dd-section-title">
                        {label("sectionExceptions")}
                      </h3>
                      <span className="dd-badge dd-badge-neutral">
                        {evaluation.diffResult.totalMatchedExceptions}
                      </span>
                    </div>
                    {evaluation.diffResult.exceptionDetailsTruncated && (
                      <p className="dd-dst-note">
                        {label("exceptionsTruncated", {
                          shown: evaluation.diffResult.matchedExceptions.length,
                          total: evaluation.diffResult.totalMatchedExceptions,
                        })}
                      </p>
                    )}
                    <div className="dd-hits-list">
                      {evaluation.diffResult.matchedExceptions.map((item) => (
                        <div
                          key={`${item.kind}-${item.epochDay}`}
                          className="dd-hit-row"
                        >
                          <span className="dd-hit-date">
                            {item.date} ({formatWeekdayName(item.weekday)})
                          </span>
                          {item.note && (
                            <span className="dd-hit-note" title={item.note}>
                              {item.note}
                            </span>
                          )}
                          {renderExceptionStatusBadge(item)}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Export Bar */}
                <div className="dd-export-bar">
                  <button
                    type="button"
                    className="dd-btn"
                    onClick={handleCopySummary}
                  >
                    <Copy size={13} aria-hidden="true" />
                    <span>{label("btnCopySummary")}</span>
                  </button>
                  <button
                    type="button"
                    className="dd-btn"
                    onClick={handleExportJson}
                  >
                    <Download size={13} aria-hidden="true" />
                    <span>{label("btnExportJson")}</span>
                  </button>
                  <button
                    type="button"
                    className="dd-btn"
                    onClick={handleExportCsv}
                  >
                    <Download size={13} aria-hidden="true" />
                    <span>{label("btnExportCsv")}</span>
                  </button>
                </div>
              </>
            ) : evaluation.offsetResult ? (
              <>
                <div className="dd-kpi-grid is-3">
                  <div className="dd-kpi-card">
                    <span className="dd-kpi-label">
                      {label("kpiTargetDate")}
                    </span>
                    <span
                      className="dd-kpi-value is-accent"
                      data-testid="dd-kpi-target-date"
                    >
                      {evaluation.offsetResult.target.formatted}
                    </span>
                    <span className="dd-kpi-sub">
                      {formatWeekdayName(
                        evaluation.offsetResult.target.weekday,
                      )}{" "}
                      · {evaluation.offsetResult.target.isoWeek.formatted}
                    </span>
                  </div>

                  <div className="dd-kpi-card">
                    <span className="dd-kpi-label">
                      {label("kpiCalendarSpan")}
                    </span>
                    <span className="dd-kpi-value">
                      {evaluation.offsetResult.signedCalendarSpanDays >= 0
                        ? `+${evaluation.offsetResult.signedCalendarSpanDays}`
                        : evaluation.offsetResult.signedCalendarSpanDays}
                    </span>
                    <span className="dd-kpi-sub">
                      {evaluation.offsetResult.calendarSpanDays}{" "}
                      {label("unitDays")}
                    </span>
                  </div>

                  <div className="dd-kpi-card">
                    <span className="dd-kpi-label">
                      {label("kpiSkippedDays")}
                    </span>
                    <span className="dd-kpi-value">
                      {evaluation.offsetResult.skippedNonWorkdays}
                    </span>
                    <span className="dd-kpi-sub">{weekendSummaryLabel}</span>
                  </div>
                </div>

                <div className="dd-section">
                  <div className="dd-section-head">
                    <h3 className="dd-section-title">
                      {label("sectionBreakdown")}
                    </h3>
                  </div>
                  <div className="dd-kv-list">
                    <div className="dd-kv-row">
                      <span className="dd-kv-key">
                        {label("rowBaseMeta")} (
                        {evaluation.offsetResult.base.formatted})
                      </span>
                      <span className="dd-kv-val-wrap">
                        <span className="dd-kv-val">
                          {formatMetaLine(evaluation.offsetResult.base)}
                        </span>
                        <button
                          type="button"
                          className="dd-link-btn"
                          title={label("openInTimestamp")}
                          onClick={() =>
                            openDateInTimestamp(evaluation.offsetResult!.base)
                          }
                        >
                          <span>T-05</span>
                          <ArrowUpRight size={11} aria-hidden="true" />
                        </button>
                      </span>
                    </div>

                    <div className="dd-kv-row">
                      <span className="dd-kv-key">
                        {label("rowTargetMeta")} (
                        {evaluation.offsetResult.target.formatted})
                      </span>
                      <span className="dd-kv-val-wrap">
                        <span className="dd-kv-val">
                          {formatMetaLine(evaluation.offsetResult.target)}
                        </span>
                        <button
                          type="button"
                          className="dd-link-btn"
                          title={label("openInTimestamp")}
                          onClick={() =>
                            openDateInTimestamp(evaluation.offsetResult!.target)
                          }
                        >
                          <span>T-05</span>
                          <ArrowUpRight size={11} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="dd-link-btn"
                          title={label("openInWorldClock")}
                          onClick={() =>
                            openDateInWorldClock(
                              evaluation.offsetResult!.target,
                            )
                          }
                        >
                          <span>T-46</span>
                          <ArrowUpRight size={11} aria-hidden="true" />
                        </button>
                      </span>
                    </div>
                  </div>
                </div>

                {evaluation.offsetResult.matchedExceptions.length > 0 && (
                  <div className="dd-section">
                    <div className="dd-section-head">
                      <h3 className="dd-section-title">
                        {label("sectionExceptions")}
                      </h3>
                      <span className="dd-badge dd-badge-neutral">
                        {evaluation.offsetResult.totalMatchedExceptions}
                      </span>
                    </div>
                    <div className="dd-hits-list">
                      {evaluation.offsetResult.matchedExceptions.map((item) => (
                        <div
                          key={`${item.kind}-${item.epochDay}`}
                          className="dd-hit-row"
                        >
                          <span className="dd-hit-date">
                            {item.date} ({formatWeekdayName(item.weekday)})
                          </span>
                          {renderExceptionStatusBadge(item)}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="dd-export-bar">
                  <button
                    type="button"
                    className="dd-btn"
                    onClick={handleCopySummary}
                  >
                    <Copy size={13} aria-hidden="true" />
                    <span>{label("btnCopySummary")}</span>
                  </button>
                </div>
              </>
            ) : evaluation.countdownResult ? (
              <>
                <div
                  className="dd-countdown-hero"
                  data-testid="dd-countdown-hero"
                >
                  <div className="dd-countdown-hero-head">
                    <div className="dd-countdown-hero-badges">
                      <Clock size={14} aria-hidden="true" />
                      <span
                        className={`dd-badge ${
                          evaluation.countdownResult.status === "upcoming"
                            ? "dd-badge-accent"
                            : evaluation.countdownResult.status === "reached"
                              ? "dd-badge-success"
                              : "dd-badge-warning"
                        }`}
                        data-testid="dd-countdown-status"
                      >
                        {evaluation.countdownResult.status === "upcoming"
                          ? label("countdownStatusUpcoming")
                          : evaluation.countdownResult.status === "reached"
                            ? label("countdownStatusReached")
                            : label("countdownStatusElapsed")}
                      </span>
                      <span className="dd-badge dd-badge-neutral">
                        {evaluation.countdownResult.target.formatted}{" "}
                        {evaluation.countdownResult.targetTimeNormalized} (
                        {evaluation.countdownResult.zone === "utc"
                          ? label("countdownZoneUtc")
                          : label("countdownZoneLocal")}
                        )
                      </span>
                    </div>

                    <button
                      type="button"
                      className="dd-btn dd-btn-sm"
                      onClick={() => {
                        setCountdownPaused((prev) => {
                          if (prev) setNowMs(Date.now());
                          return !prev;
                        });
                      }}
                    >
                      {countdownPaused ? (
                        <Play size={12} aria-hidden="true" />
                      ) : (
                        <Pause size={12} aria-hidden="true" />
                      )}
                      <span>
                        {countdownPaused
                          ? label("btnResumeLive")
                          : label("btnPauseLive")}
                      </span>
                    </button>
                  </div>

                  <div className="dd-countdown-digits">
                    <div className="dd-countdown-cell">
                      <span
                        className="dd-countdown-num is-accent"
                        data-testid="dd-countdown-days"
                      >
                        {evaluation.countdownResult.days.toLocaleString()}
                      </span>
                      <span className="dd-countdown-unit">
                        {label("countdownUnitDays")}
                      </span>
                    </div>
                    <div className="dd-countdown-cell">
                      <span className="dd-countdown-num">
                        {String(evaluation.countdownResult.hours).padStart(
                          2,
                          "0",
                        )}
                      </span>
                      <span className="dd-countdown-unit">
                        {label("countdownUnitHours")}
                      </span>
                    </div>
                    <div className="dd-countdown-cell">
                      <span className="dd-countdown-num">
                        {String(evaluation.countdownResult.minutes).padStart(
                          2,
                          "0",
                        )}
                      </span>
                      <span className="dd-countdown-unit">
                        {label("countdownUnitMinutes")}
                      </span>
                    </div>
                    <div className="dd-countdown-cell">
                      <span className="dd-countdown-num">
                        {String(evaluation.countdownResult.seconds).padStart(
                          2,
                          "0",
                        )}
                      </span>
                      <span className="dd-countdown-unit">
                        {label("countdownUnitSeconds")}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="dd-kpi-grid is-3">
                  <div className="dd-kpi-card">
                    <span className="dd-kpi-label">
                      {label("kpiRemainingCalendar")}
                    </span>
                    <span className="dd-kpi-value">
                      {evaluation.countdownResult.calendarDaysDelta >= 0
                        ? `+${evaluation.countdownResult.calendarDaysDelta.toLocaleString()}`
                        : evaluation.countdownResult.calendarDaysDelta.toLocaleString()}
                    </span>
                    <span className="dd-kpi-sub">
                      {evaluation.countdownResult.today.formatted} →{" "}
                      {evaluation.countdownResult.target.formatted}
                    </span>
                  </div>

                  <div className="dd-kpi-card">
                    <span className="dd-kpi-label">
                      {label("kpiRemainingWorkdays")}
                    </span>
                    <span
                      className="dd-kpi-value is-accent"
                      data-testid="dd-countdown-workdays"
                    >
                      {evaluation.countdownResult.diffSummary.workdays.toLocaleString()}
                    </span>
                    <span className="dd-kpi-sub">
                      {label("workdayRatioFmt", {
                        ratio:
                          evaluation.countdownResult.diffSummary.workdayRatio.toFixed(
                            2,
                          ),
                      })}
                    </span>
                  </div>

                  <div className="dd-kpi-card">
                    <span className="dd-kpi-label">
                      {label("kpiRemainingNonWorkdays")}
                    </span>
                    <span className="dd-kpi-value">
                      {evaluation.countdownResult.diffSummary.nonWorkdays.toLocaleString()}
                    </span>
                    <span className="dd-kpi-sub">
                      {label("nonWorkdaySub", {
                        weekend:
                          evaluation.countdownResult.diffSummary
                            .baseWeekendDays,
                        holiday:
                          evaluation.countdownResult.diffSummary
                            .effectiveHolidaysDeducted,
                        makeup:
                          evaluation.countdownResult.diffSummary
                            .effectiveMakeupsAdded,
                      })}
                    </span>
                  </div>
                </div>

                <div className="dd-section">
                  <div className="dd-section-head">
                    <h3 className="dd-section-title">
                      {label("sectionBreakdown")}
                    </h3>
                  </div>
                  <div className="dd-kv-list">
                    <div className="dd-kv-row">
                      <span className="dd-kv-key">
                        {label("countdownTotalEquiv")}
                      </span>
                      <span className="dd-kv-val">
                        {evaluation.countdownResult.totalHours.toLocaleString()}{" "}
                        h /{" "}
                        {evaluation.countdownResult.totalMinutes.toLocaleString()}{" "}
                        min /{" "}
                        {evaluation.countdownResult.totalSeconds.toLocaleString()}{" "}
                        s
                      </span>
                    </div>

                    <div className="dd-kv-row">
                      <span className="dd-kv-key">
                        {label("countdownTargetInstant")}
                      </span>
                      <span className="dd-kv-val">
                        {Math.floor(
                          evaluation.countdownResult.targetInstantMs / 1000,
                        )}
                      </span>
                    </div>

                    <div className="dd-kv-row">
                      <span className="dd-kv-key">
                        {label("rowTargetMeta")} (
                        {evaluation.countdownResult.target.formatted})
                      </span>
                      <span className="dd-kv-val-wrap">
                        <span className="dd-kv-val">
                          {formatMetaLine(evaluation.countdownResult.target)}
                        </span>
                        <button
                          type="button"
                          className="dd-link-btn"
                          title={label("openInTimestamp")}
                          onClick={() =>
                            openInstantInTimestamp(
                              evaluation.countdownResult!.targetInstantMs,
                              `${evaluation.countdownResult!.target.formatted} ${evaluation.countdownResult!.targetTimeNormalized}`,
                            )
                          }
                        >
                          <span>T-05</span>
                          <ArrowUpRight size={11} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="dd-link-btn"
                          title={label("openInWorldClock")}
                          onClick={() =>
                            openInstantInWorldClock(
                              evaluation.countdownResult!.targetInstantMs,
                              `${evaluation.countdownResult!.target.formatted} ${evaluation.countdownResult!.targetTimeNormalized}`,
                            )
                          }
                        >
                          <span>T-46</span>
                          <ArrowUpRight size={11} aria-hidden="true" />
                        </button>
                      </span>
                    </div>
                  </div>
                </div>

                {evaluation.countdownResult.diffSummary.matchedExceptions
                  .length > 0 && (
                  <div className="dd-section">
                    <div className="dd-section-head">
                      <h3 className="dd-section-title">
                        {label("sectionExceptions")}
                      </h3>
                      <span className="dd-badge dd-badge-neutral">
                        {
                          evaluation.countdownResult.diffSummary
                            .totalMatchedExceptions
                        }
                      </span>
                    </div>
                    <div className="dd-hits-list">
                      {evaluation.countdownResult.diffSummary.matchedExceptions.map(
                        (item) => (
                          <div
                            key={`${item.kind}-${item.epochDay}`}
                            className="dd-hit-row"
                          >
                            <span className="dd-hit-date">
                              {item.date} ({formatWeekdayName(item.weekday)})
                            </span>
                            {renderExceptionStatusBadge(item)}
                          </div>
                        ),
                      )}
                    </div>
                  </div>
                )}

                <div className="dd-export-bar">
                  <button
                    type="button"
                    className="dd-btn"
                    onClick={handleCopySummary}
                  >
                    <Copy size={13} aria-hidden="true" />
                    <span>{label("btnCopySummary")}</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="dd-empty-state">
                <Calendar size={20} aria-hidden="true" />
                <p className="dd-empty-title">{label("emptyTitle")}</p>
                <p className="dd-empty-desc">{label("emptyDesc")}</p>
              </div>
            )}
          </section>
        </div>
      </div>
    </ToolPageLayout>
  );
}
