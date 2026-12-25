/**
 * @file Cron Expression Parser (T-18) workbench.
 * Strictly honors SRS-06, FDS-06, SDD-T18, and DESIGN.md:
 * - Clean empty initial state (never auto-fills examples on mount)
 * - Supports standard 5-field UNIX/Vixie & 6-field (with seconds) Cron + preset macros
 * - Interactive field ruler synced with input caret position
 * - Bilingual natural-language summary & structured field breakdown
 * - Timezone/DST-aware next N trigger times with infinite-loop protection
 * - Pure in-memory linking to T-05 (Unix Timestamp) & T-46 (World Clock) via location.state
 * - Zero persistence (no localStorage, sessionStorage, or IndexedDB writes) & zero network calls
 *
 * Cron 表达式解析（T-18）工作台：纯本地、纯内存零持久化、支持 5/6 位方言与时区推演。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  ChevronDown,
  Copy,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolPageLayout } from "../../components/Tools";
import { ToolHelpButton } from "../../components/help";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import { copyTextToClipboard } from "../../utils/browser/clipboard";
import {
  CRON_FIELD_META,
  computeCronNextRuns,
  createTimeToolLinkState,
  detectLocalTimeZone,
  formatIso8601InZone,
  formatRelativeRunDelta,
  getCronFieldIndexAtCursor,
  getFieldKeysForDialect,
  parseCronExpression,
  type CronDialect,
  type CronFieldKey,
  type CronParseError,
} from "../../utils/time";
import { useCronParserTranslation, type CronParserMessageKey } from "./i18n";
import "./cron-parser.css";

const UNIX_TIMESTAMP_PATH = "/tools/unix-timestamp";
const WORLD_CLOCK_PATH = "/time/world-clock";

const RUN_COUNT_OPTIONS = [5, 10, 20] as const;
type RunCountOption = (typeof RUN_COUNT_OPTIONS)[number];

const CURATED_TIMEZONES: readonly {
  value: string;
  labelEn: string;
  labelZh: string;
}[] = [
  { value: "Etc/UTC", labelEn: "UTC (Etc/UTC)", labelZh: "UTC（协调世界时）" },
  {
    value: "Asia/Shanghai",
    labelEn: "Asia/Shanghai (CST)",
    labelZh: "Asia/Shanghai（北京/上海）",
  },
  {
    value: "Asia/Tokyo",
    labelEn: "Asia/Tokyo (JST)",
    labelZh: "Asia/Tokyo（东京）",
  },
  {
    value: "Asia/Singapore",
    labelEn: "Asia/Singapore (SGT)",
    labelZh: "Asia/Singapore（新加坡）",
  },
  {
    value: "Asia/Kolkata",
    labelEn: "Asia/Kolkata (IST +05:30)",
    labelZh: "Asia/Kolkata（印度 +05:30）",
  },
  {
    value: "Europe/London",
    labelEn: "Europe/London (GMT/BST)",
    labelZh: "Europe/London（伦敦）",
  },
  {
    value: "Europe/Berlin",
    labelEn: "Europe/Berlin (CET/CEST)",
    labelZh: "Europe/Berlin（柏林）",
  },
  {
    value: "America/New_York",
    labelEn: "America/New_York (EST/EDT)",
    labelZh: "America/New_York（纽约）",
  },
  {
    value: "America/Los_Angeles",
    labelEn: "America/Los_Angeles (PST/PDT)",
    labelZh: "America/Los_Angeles（洛杉矶）",
  },
  {
    value: "Australia/Sydney",
    labelEn: "Australia/Sydney (AEST/AEDT)",
    labelZh: "Australia/Sydney（悉尼）",
  },
];

const EXAMPLES_5: readonly { expr: string; labelKey: CronParserMessageKey }[] =
  [
    { expr: "*/5 * * * *", labelKey: "exEvery5Min" },
    { expr: "0 9 * * 1-5", labelKey: "exWeekdays9am" },
    { expr: "0 0 1 * *", labelKey: "exFirstOfMonth" },
    { expr: "0 2 * * 0", labelKey: "exSunday2am" },
    { expr: "@daily", labelKey: "exDailyMacro" },
  ];

const EXAMPLES_6: readonly { expr: string; labelKey: CronParserMessageKey }[] =
  [
    { expr: "*/10 * * * * *", labelKey: "exEvery10Sec" },
    { expr: "0 */5 * * * *", labelKey: "exEvery5Min" },
    { expr: "0 30 9 * * 1-5", labelKey: "exWeekdays930Sec" },
    { expr: "0 0 0 1 * ?", labelKey: "exFirstOfMonthSec" },
    { expr: "0 0 2 * * SUN", labelKey: "exSunday2amSec" },
  ];

const WEEKDAY_LABELS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAY_LABELS_ZH = [
  "周日",
  "周一",
  "周二",
  "周三",
  "周四",
  "周五",
  "周六",
];

function getFieldLabelKey(key: CronFieldKey): CronParserMessageKey {
  switch (key) {
    case "second":
      return "fieldSecond";
    case "minute":
      return "fieldMinute";
    case "hour":
      return "fieldHour";
    case "dayOfMonth":
      return "fieldDayOfMonth";
    case "month":
      return "fieldMonth";
    case "dayOfWeek":
      return "fieldDayOfWeek";
  }
}

export default function CronParserPage() {
  const { resolvedTheme } = useTheme();
  const copy = useCatalogTranslation();
  const { locale, label } = useCronParserTranslation();
  const navigate = useNavigate();

  const localTimeZone = useMemo(() => detectLocalTimeZone(), []);

  // Pure in-memory state (never auto-fills example on mount; zero persistence)
  const [dialect, setDialect] = useState<CronDialect>("standard5");
  const [timeZone, setTimeZone] = useState<string>(() => localTimeZone);
  const [expression, setExpression] = useState<string>("");
  const [runCount, setRunCount] = useState<RunCountOption>(10);
  const [baseMs, setBaseMs] = useState<number>(() => Date.now());
  const [activeFieldIdx, setActiveFieldIdx] = useState<number | null>(null);
  const [examplesOpen, setExamplesOpen] = useState<boolean>(false);

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Close examples dropdown on outside click or Escape
  useEffect(() => {
    if (!examplesOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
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
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [examplesOpen]);

  const timezoneOptions = useMemo(() => {
    const items: { value: string; text: string }[] = [
      {
        value: localTimeZone,
        text: `${label("tzLocalPrefix")} (${localTimeZone})`,
      },
    ];
    for (const tz of CURATED_TIMEZONES) {
      if (tz.value === localTimeZone) continue;
      items.push({
        value: tz.value,
        text: locale === "zh-CN" ? tz.labelZh : tz.labelEn,
      });
    }
    return items;
  }, [localTimeZone, locale, label]);

  const parseResult = useMemo(() => {
    if (expression.trim() === "") return null;
    return parseCronExpression(expression, dialect);
  }, [expression, dialect]);

  const scheduleResult = useMemo(() => {
    if (!parseResult || !parseResult.ok) return null;
    return computeCronNextRuns(parseResult.value, {
      startMs: baseMs,
      timeZone,
      count: runCount,
    });
  }, [parseResult, baseMs, timeZone, runCount]);

  const fieldKeys = useMemo(() => getFieldKeysForDialect(dialect), [dialect]);
  const examples = dialect === "extended6" ? EXAMPLES_6 : EXAMPLES_5;

  const syncCursorField = useCallback(
    (target: HTMLInputElement | null, nextExpr?: string) => {
      const value = nextExpr ?? target?.value ?? expression;
      const caret = target?.selectionStart ?? value.length;
      setActiveFieldIdx(getCronFieldIndexAtCursor(value, caret, dialect));
    },
    [dialect, expression],
  );

  const handleDialectChange = (nextDialect: CronDialect) => {
    if (nextDialect === dialect) return;
    setDialect(nextDialect);
    setActiveFieldIdx(null);
    setExamplesOpen(false);
  };

  const handleSelectExample = useCallback((expr: string) => {
    setExpression(expr);
    setBaseMs(Date.now());
    setExamplesOpen(false);
    setActiveFieldIdx(null);
    inputRef.current?.focus();
  }, []);

  const handleClear = useCallback(() => {
    setExpression("");
    setActiveFieldIdx(null);
    setBaseMs(Date.now());
  }, []);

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

  const handleOpenInTimestamp = useCallback(
    (instantMs: number) => {
      const state = createTimeToolLinkState(
        instantMs,
        "cron-parser",
        parseResult?.ok ? parseResult.value.sourceExpression : timeZone,
      );
      navigate(UNIX_TIMESTAMP_PATH, { state });
    },
    [navigate, parseResult, timeZone],
  );

  const handleOpenInWorldClock = useCallback(
    (instantMs: number) => {
      const state = createTimeToolLinkState(
        instantMs,
        "cron-parser",
        parseResult?.ok ? parseResult.value.sourceExpression : timeZone,
      );
      navigate(WORLD_CLOCK_PATH, { state });
    },
    [navigate, parseResult, timeZone],
  );

  const renderErrorText = (err: CronParseError): string => {
    const fieldName = err.fieldKey ? label(getFieldLabelKey(err.fieldKey)) : "";
    const fieldIndex = (err.fieldIndex ?? 0) + 1;

    switch (err.code) {
      case "empty":
        return label("errEmpty");
      case "too-long":
        return label("errTooLong");
      case "invalid-macro":
        return label("errInvalidMacro");
      case "field-count":
        return label("errFieldCount", {
          expected: err.expectedCount ?? (dialect === "extended6" ? 6 : 5),
          actual: err.actualCount ?? 0,
        });
      case "out-of-range":
        return label("errOutOfRange", {
          index: fieldIndex,
          field: fieldName,
          min: err.min ?? 0,
          max: err.max ?? 0,
        });
      case "invalid-step":
        return label("errInvalidStep", {
          index: fieldIndex,
          field: fieldName,
        });
      case "invalid-range":
        return label("errInvalidRange", {
          index: fieldIndex,
          field: fieldName,
        });
      case "question-mark-unsupported":
        return label("errQuestionMarkUnsupported", {
          index: fieldIndex,
          field: fieldName,
        });
      case "question-mark-both":
        return label("errQuestionMarkBoth");
      case "invalid-timezone":
        return label("errInvalidTimeZone");
      default:
        return label("errInvalidToken", {
          index: fieldIndex,
          field: fieldName,
        });
    }
  };

  const errorFieldIndex =
    parseResult && !parseResult.ok
      ? (parseResult.error.fieldIndex ?? null)
      : null;

  const baseFormatted = useMemo(
    () => formatIso8601InZone(baseMs, timeZone, false),
    [baseMs, timeZone],
  );

  const weekdayLabels =
    locale === "zh-CN" ? WEEKDAY_LABELS_ZH : WEEKDAY_LABELS_EN;

  return (
    <ToolPageLayout
      title={copy.tool("cron-parser", "name")}
      description={copy.tool("cron-parser", "description")}
    >
      <Toaster theme={resolvedTheme} position="bottom-right" />

      <div className="cp-workspace">
        {/* Compact single-row toolbar (<= 44px, no large h1) */}
        <div
          className="cp-toolbar"
          role="toolbar"
          aria-label={copy.tool("cron-parser", "name")}
        >
          <div className="cp-toolbar-left">
            <div
              className="cp-segmented"
              role="group"
              aria-label={label("dialectLabel")}
            >
              <button
                type="button"
                className={`cp-seg-btn${dialect === "standard5" ? " is-active" : ""}`}
                aria-pressed={dialect === "standard5"}
                data-testid="cp-dialect-5"
                onClick={() => handleDialectChange("standard5")}
              >
                {label("dialect5")}
              </button>
              <button
                type="button"
                className={`cp-seg-btn${dialect === "extended6" ? " is-active" : ""}`}
                aria-pressed={dialect === "extended6"}
                data-testid="cp-dialect-6"
                onClick={() => handleDialectChange("extended6")}
              >
                {label("dialect6")}
              </button>
            </div>

            <div className="cp-select-wrap">
              <label className="cp-select-label" htmlFor="cp-tz-select">
                {label("timezoneLabel")}
              </label>
              <select
                id="cp-tz-select"
                className="cp-select"
                value={timeZone}
                onChange={(e) => setTimeZone(e.target.value)}
              >
                {timezoneOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.text}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="cp-toolbar-right">
            <div className="cp-dropdown" ref={dropdownRef}>
              <button
                type="button"
                className="cp-btn"
                aria-expanded={examplesOpen}
                aria-haspopup="menu"
                data-testid="cp-examples-trigger"
                onClick={() => setExamplesOpen((open) => !open)}
              >
                <Sparkles size={13} aria-hidden="true" />
                {label("examplesBtn")}
                <ChevronDown size={13} aria-hidden="true" />
              </button>

              {examplesOpen && (
                <div className="cp-dropdown-menu" role="menu">
                  {examples.map((item) => (
                    <button
                      key={item.expr}
                      type="button"
                      role="menuitem"
                      className="cp-dropdown-item"
                      onClick={() => handleSelectExample(item.expr)}
                    >
                      <span>{label(item.labelKey)}</span>
                      <span className="cp-dropdown-expr">{item.expr}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              className="cp-btn"
              disabled={expression === ""}
              data-testid="cp-clear-btn"
              onClick={handleClear}
            >
              <RotateCcw size={13} aria-hidden="true" />
              {label("clearBtn")}
            </button>

            <ToolHelpButton toolId="cron-parser" />
          </div>
        </div>

        {/* Expression input, interactive field ruler, and semantic / error bar */}
        <section className="cp-expr-card" aria-label={label("inputLabel")}>
          <div className="cp-expr-input-wrap">
            <label className="sr-only" htmlFor="cp-expr-input">
              {label("inputLabel")}
            </label>
            <input
              ref={inputRef}
              id="cp-expr-input"
              type="text"
              spellCheck={false}
              autoComplete="off"
              className={`cp-expr-input${parseResult && !parseResult.ok ? " has-error" : ""}`}
              placeholder={
                dialect === "extended6"
                  ? label("placeholder6")
                  : label("placeholder5")
              }
              value={expression}
              onChange={(e) => {
                const next = e.target.value;
                setExpression(next);
                syncCursorField(e.target, next);
              }}
              onClick={(e) => syncCursorField(e.currentTarget)}
              onKeyUp={(e) => syncCursorField(e.currentTarget)}
              onSelect={(e) => syncCursorField(e.currentTarget)}
              onBlur={() => setActiveFieldIdx(null)}
            />

            {/* Interactive field ruler */}
            <div
              className={`cp-ruler ${dialect === "extended6" ? "is-6" : "is-5"}`}
              aria-label={label("breakdownTitle")}
            >
              {fieldKeys.map((key, idx) => {
                const isActive = activeFieldIdx === idx;
                const isError = errorFieldIndex === idx;
                return (
                  <div
                    key={key}
                    className={`cp-ruler-cell${isActive ? " is-active" : ""}${isError ? " has-error" : ""}`}
                    data-testid={`cp-ruler-${key}`}
                  >
                    <span className="cp-ruler-name">
                      {label(getFieldLabelKey(key))}
                    </span>
                    <span className="cp-ruler-range">
                      {CRON_FIELD_META[key].rangeText}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Empty state */}
          {parseResult === null && (
            <div className="cp-empty-hint" data-testid="cp-empty-hint">
              {label("emptyHint")}
            </div>
          )}

          {/* Error state (clears stale results below) */}
          {parseResult && !parseResult.ok && (
            <div className="cp-alert" role="alert" data-testid="cp-error-alert">
              <AlertTriangle
                size={15}
                className="cp-alert-icon"
                aria-hidden="true"
              />
              <span>{renderErrorText(parseResult.error)}</span>
            </div>
          )}

          {/* Valid natural-language semantic summary */}
          {parseResult?.ok && (
            <div className="cp-semantic-bar" data-testid="cp-semantic-summary">
              <div className="cp-semantic-body">
                <div className="cp-semantic-text">
                  {parseResult.value.description[locale]}
                </div>
                <div className="cp-semantic-meta">
                  {parseResult.value.macro && (
                    <span>
                      {label("macroExpanded", {
                        macro: parseResult.value.macro,
                      })}
                    </span>
                  )}
                  <span className="cp-mono-pill">
                    {parseResult.value.expandedExpression}
                  </span>
                </div>
              </div>

              <div className="cp-semantic-actions">
                <button
                  type="button"
                  className="cp-btn cp-btn-sm"
                  onClick={() =>
                    handleCopy(
                      parseResult.value.sourceExpression,
                      label("inputLabel"),
                    )
                  }
                >
                  <Copy size={12} aria-hidden="true" />
                  {label("copyExpr")}
                </button>
                <button
                  type="button"
                  className="cp-btn cp-btn-sm"
                  onClick={() =>
                    handleCopy(
                      parseResult.value.description[locale],
                      label("semanticTitle"),
                    )
                  }
                >
                  <Copy size={12} aria-hidden="true" />
                  {label("copyDesc")}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Bottom 2-column detail area */}
        <div className="cp-detail-grid">
          {/* Left Column: Field Breakdown & Syntax Reference */}
          <section className="cp-panel" aria-label={label("breakdownTitle")}>
            <div className="cp-panel-header">
              <h2 className="cp-panel-title">{label("breakdownTitle")}</h2>
            </div>

            {parseResult?.ok ? (
              <table className="cp-table" data-testid="cp-breakdown-table">
                <thead>
                  <tr>
                    <th>{label("colField")}</th>
                    <th>{label("colToken")}</th>
                    <th>{label("colMeaning")}</th>
                  </tr>
                </thead>
                <tbody>
                  {parseResult.value.fields.map((field) => (
                    <tr
                      key={field.key}
                      className={
                        activeFieldIdx === field.index ? "is-highlighted" : ""
                      }
                    >
                      <td>{label(getFieldLabelKey(field.key))}</td>
                      <td>
                        <span className="cp-token-code">{field.raw}</span>
                      </td>
                      <td>{field.summary[locale]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="cp-empty-hint">{label("emptyHint")}</div>
            )}

            <div className="cp-syntax-box">
              <span className="cp-syntax-title">{label("syntaxTitle")}</span>
              <div className="cp-syntax-grid">
                <div className="cp-syntax-item">
                  <span className="cp-syntax-key">*</span>
                  <span>{label("syntaxStar")}</span>
                </div>
                <div className="cp-syntax-item">
                  <span className="cp-syntax-key">,</span>
                  <span>{label("syntaxComma")}</span>
                </div>
                <div className="cp-syntax-item">
                  <span className="cp-syntax-key">-</span>
                  <span>{label("syntaxDash")}</span>
                </div>
                <div className="cp-syntax-item">
                  <span className="cp-syntax-key">/</span>
                  <span>{label("syntaxSlash")}</span>
                </div>
                <div className="cp-syntax-item">
                  <span className="cp-syntax-key">?</span>
                  <span>{label("syntaxQuestion")}</span>
                </div>
              </div>
              <p className="cp-syntax-note">{label("syntaxOrRule")}</p>
            </div>
          </section>

          {/* Right Column: Next Trigger Times */}
          <section className="cp-panel" aria-label={label("nextRunsTitle")}>
            <div className="cp-panel-header">
              <h2 className="cp-panel-title">{label("nextRunsTitle")}</h2>

              <div className="cp-panel-controls">
                <div
                  className="cp-segmented"
                  role="group"
                  aria-label={label("nextRunsTitle")}
                >
                  {RUN_COUNT_OPTIONS.map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      className={`cp-seg-btn${runCount === cnt ? " is-active" : ""}`}
                      aria-pressed={runCount === cnt}
                      onClick={() => setRunCount(cnt)}
                    >
                      {label("countOption", { count: cnt })}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  className="cp-btn cp-btn-sm"
                  title={label("refreshBase")}
                  onClick={() => setBaseMs(Date.now())}
                >
                  <RefreshCw size={12} aria-hidden="true" />
                  {label("refreshBase")}
                </button>
              </div>
            </div>

            <div className="cp-runs-meta">
              <span>
                {label("baseTimeLabel")}: {baseFormatted}
              </span>
              <span>{timeZone}</span>
            </div>

            {!scheduleResult && (
              <div className="cp-empty-hint">{label("emptyHint")}</div>
            )}

            {scheduleResult && !scheduleResult.ok && (
              <div className="cp-alert" role="alert">
                <AlertTriangle
                  size={15}
                  className="cp-alert-icon"
                  aria-hidden="true"
                />
                <span>{renderErrorText(scheduleResult.error)}</span>
              </div>
            )}

            {scheduleResult?.ok && scheduleResult.runs.length === 0 && (
              <div
                className="cp-alert is-warning"
                role="status"
                data-testid="cp-no-runs-alert"
              >
                <AlertTriangle
                  size={15}
                  className="cp-alert-icon"
                  aria-hidden="true"
                />
                <span>
                  {label("noRunsFound", {
                    year: scheduleResult.searchedUntilYear,
                  })}
                </span>
              </div>
            )}

            {scheduleResult?.ok && scheduleResult.runs.length > 0 && (
              <>
                {scheduleResult.dstGapSkippedCount > 0 && (
                  <div className="cp-alert is-warning" role="status">
                    <AlertTriangle
                      size={14}
                      className="cp-alert-icon"
                      aria-hidden="true"
                    />
                    <span>
                      {label("dstGapNotice", {
                        count: scheduleResult.dstGapSkippedCount,
                        zone: scheduleResult.timeZone,
                      })}
                    </span>
                  </div>
                )}

                {scheduleResult.reachedSearchLimit &&
                  scheduleResult.runs.length < runCount && (
                    <div className="cp-alert is-warning" role="status">
                      <AlertTriangle
                        size={14}
                        className="cp-alert-icon"
                        aria-hidden="true"
                      />
                      <span>
                        {label("partialRunsFound", {
                          found: scheduleResult.runs.length,
                          year: scheduleResult.searchedUntilYear,
                        })}
                      </span>
                    </div>
                  )}

                <div className="cp-runs-list" data-testid="cp-runs-list">
                  {scheduleResult.runs.map((run) => (
                    <div key={run.index} className="cp-run-row">
                      <span className="cp-run-idx">#{run.index}</span>

                      <div className="cp-run-main">
                        <span className="cp-run-time">{run.localReadable}</span>
                        <span className="cp-run-weekday">
                          {weekdayLabels[run.parts.weekday]}
                        </span>
                        <span className="cp-run-offset">
                          {run.formattedOffset}
                        </span>
                        {run.isDst && (
                          <span className="cp-dst-badge">
                            {label("dstBadge")}
                          </span>
                        )}
                        {run.dstTransition === "overlap" && (
                          <span className="cp-dst-badge is-overlap">
                            {label("dstOverlapBadge")}
                          </span>
                        )}
                      </div>

                      <span className="cp-run-rel">
                        {formatRelativeRunDelta(run.instantMs, baseMs, locale)}
                      </span>

                      <div className="cp-run-actions">
                        <button
                          type="button"
                          className="cp-icon-btn"
                          title={label("copyRun")}
                          aria-label={label("copyRun")}
                          onClick={() => handleCopy(run.isoString, "ISO-8601")}
                        >
                          <Copy size={12} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="cp-icon-btn is-link"
                          title={label("openInTimestamp")}
                          data-testid={`cp-open-ts-${run.index}`}
                          onClick={() => handleOpenInTimestamp(run.instantMs)}
                        >
                          {label("shortTimestamp")}
                          <ArrowUpRight size={11} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="cp-icon-btn is-link"
                          title={label("openInWorldClock")}
                          data-testid={`cp-open-wc-${run.index}`}
                          onClick={() => handleOpenInWorldClock(run.instantMs)}
                        >
                          {label("shortWorldClock")}
                          <ArrowUpRight size={11} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </ToolPageLayout>
  );
}
