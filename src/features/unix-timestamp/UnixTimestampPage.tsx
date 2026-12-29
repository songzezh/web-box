/**
 * @file Unix Timestamp Converter (T-05) dual-panel workbench.
 * Strictly honors SDD-T05 & FDS-06:
 * - Clean empty initial state (never auto-fills examples on mount)
 * - Explicit unit (seconds / milliseconds) and zone (UTC / local) controls
 * - Strict validation without silent trimming or unit guessing
 * - Pure in-memory bidirectional link with T-46 World Clock via react-router location.state
 * - Zero persistence (no localStorage, sessionStorage, or IndexedDB writes)
 *
 * 时间戳与日期转换（T-05）工作台：纯本地计算、纯内存零持久化、与世界时钟（T-46）双向联动。
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  Clock,
  Copy,
  RotateCcw,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolPageLayout } from "../../components/Tools";
import { ToolHelpButton } from "../../components/help";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import { copyTextToClipboard } from "../../utils/browser/clipboard";
import {
  convertUnixTimestamp,
  createTimeToolLinkState,
  detectLocalTimeZone,
  formatNowWallDateTime,
  isValidTimeToolLinkState,
  type TimestampBreakdown,
  type TimestampErrorReason,
  type TimestampUnit,
  type TimestampZone,
} from "../../utils/time";
import { useUnixTimestampTranslation } from "./i18n";
import "./unix-timestamp.css";

const WORLD_CLOCK_PATH = "/time/world-clock";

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

  // Left panel: Timestamp -> Date (empty on initial mount unless linked from another time tool)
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

  // Right panel: Date -> Timestamp (empty on initial mount)
  const [dateInput, setDateInput] = useState<string>("");
  const [dateZone, setDateZone] = useState<TimestampZone>("UTC");
  const [dateUnit, setDateUnit] = useState<TimestampUnit>("seconds");
  const [ambiguityChoice, setAmbiguityChoice] = useState<number | undefined>(
    undefined,
  );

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

        {/* Dual-panel workbench */}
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
      </div>
    </ToolPageLayout>
  );
}
