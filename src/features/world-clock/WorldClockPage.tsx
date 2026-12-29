/**
 * @file World Clock & Timezone (T-46) unified workbench.
 * Minimalist clock-first hierarchy: 3D FlipClock dominates each card, metadata stays quiet,
 * action buttons appear on hover/focus, and the Convert scrubber/T-46 exact-time panel
 * expands cleanly on demand. Pure in-memory, zero persistence, zero external APIs.
 *
 * 世界时钟与时区（T-46）极简时钟主导工作台：3D 翻页时间为视觉绝对主体，纯本地 Intl 计算、纯内存零持久化。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  Clock,
  Copy,
  Moon,
  Pin,
  RotateCcw,
  Search,
  Star,
  Sun,
  Sunrise,
  Sunset,
  X,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolPageLayout } from "../../components/Tools";
import { ToolHelpButton } from "../../components/help";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import { copyTextToClipboard } from "../../utils/browser/clipboard";
import {
  DEFAULT_BOARD_CITY_IDS,
  WORLD_CLOCK_CITIES,
  createLocalCityEntry,
  searchWorldClockCities,
  type WorldClockCity,
  type WorldClockRegion,
} from "../../data/worldClock/cities";
import {
  createTimeToolLinkState,
  detectLocalTimeZone,
  getCityClockSnapshot,
  getTimeZoneLongName,
  getZonedParts,
  isValidTimeToolLinkState,
  isValidTimeZone,
  resolveWallTime,
  type DayPeriod,
  type ResolveWallTimeResult,
} from "../../utils/time";
import { useWorldClockTranslation } from "./i18n";
import { FlipClock } from "./components/FlipClock";
import "./world-clock.css";

type ClockMode = "live" | "convert";
type RegionFilter = "board" | "all" | WorldClockRegion;

const pad2 = (n: number) => String(n).padStart(2, "0");
const UNIX_TIMESTAMP_PATH = "/tools/unix-timestamp";

function formatWallInputDefault(instantMs: number, timeZone: string): string {
  const p = getZonedParts(instantMs, timeZone);
  return `${String(p.year).padStart(4, "0")}-${pad2(p.month)}-${pad2(p.day)}T${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`;
}

function DayPeriodIcon({ period }: { period: DayPeriod }) {
  if (period === "working") return <Sun size={12} aria-hidden="true" />;
  if (period === "morning") return <Sunrise size={12} aria-hidden="true" />;
  if (period === "evening") return <Sunset size={12} aria-hidden="true" />;
  return <Moon size={12} aria-hidden="true" />;
}

export default function WorldClockPage() {
  const { resolvedTheme } = useTheme();
  const copy = useCatalogTranslation();
  const { locale, label } = useWorldClockTranslation();
  const location = useLocation();
  const navigate = useNavigate();

  const localCity = useMemo(
    () => createLocalCityEntry(detectLocalTimeZone()),
    [],
  );

  // One-time pure in-memory route state from T-05, T-18, T-45, or T-47
  const initialIncomingLink =
    isValidTimeToolLinkState(location.state) &&
    (location.state.sourceTool === "unix-timestamp" ||
      location.state.sourceTool === "cron-parser" ||
      location.state.sourceTool === "date-diff" ||
      location.state.sourceTool === "iso8601-parser")
      ? location.state
      : null;

  // Pure in-memory state (zero localStorage / sessionStorage / IndexedDB)
  const [mode, setMode] = useState<ClockMode>(() =>
    initialIncomingLink ? "convert" : "live",
  );
  const [liveNowMs, setLiveNowMs] = useState<number>(() => Date.now());
  const [convertInstantMs, setConvertInstantMs] = useState<number>(() =>
    initialIncomingLink
      ? Math.trunc(initialIncomingLink.instantMs)
      : Date.now(),
  );
  const [regionFilter, setRegionFilter] = useState<RegionFilter>("board");
  const [hour12, setHour12] = useState<boolean>(false);
  const [customCities, setCustomCities] = useState<WorldClockCity[]>([]);
  const [boardCityIds, setBoardCityIds] = useState<string[]>(() => [
    "local",
    ...DEFAULT_BOARD_CITY_IDS,
  ]);
  const [baseCityId, setBaseCityId] = useState<string>("local");
  const [isScrubbing, setIsScrubbing] = useState<boolean>(false);
  const [openCopyCardId, setOpenCopyCardId] = useState<string | null>(null);
  const [linkedSourceTool, setLinkedSourceTool] = useState<
    "unix-timestamp" | "cron-parser" | "date-diff" | "iso8601-parser" | null
  >(() =>
    initialIncomingLink &&
    (initialIncomingLink.sourceTool === "unix-timestamp" ||
      initialIncomingLink.sourceTool === "cron-parser" ||
      initialIncomingLink.sourceTool === "date-diff" ||
      initialIncomingLink.sourceTool === "iso8601-parser")
      ? initialIncomingLink.sourceTool
      : null,
  );

  // Search combobox state
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);

  // Exact time conversion drawer (T-46 strict DST Gap / Overlap contract)
  const [exactOpen, setExactOpen] = useState<boolean>(false);
  const [exactSourceZone, setExactSourceZone] = useState<string>(
    () => localCity.timeZone,
  );
  const [exactInput, setExactInput] = useState<string>(() =>
    formatWallInputDefault(
      initialIncomingLink
        ? Math.trunc(initialIncomingLink.instantMs)
        : Date.now(),
      localCity.timeZone,
    ),
  );
  const [exactOutcome, setExactOutcome] =
    useState<ResolveWallTimeResult | null>(null);
  const [selectedCandidateInstant, setSelectedCandidateInstant] = useState<
    number | null
  >(null);

  // Clear one-time route state after consumption so refreshing restores Live mode
  useEffect(() => {
    if (
      isValidTimeToolLinkState(location.state) &&
      (location.state.sourceTool === "unix-timestamp" ||
        location.state.sourceTool === "cron-parser" ||
        location.state.sourceTool === "date-diff" ||
        location.state.sourceTool === "iso8601-parser")
    ) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  // 1-second live clock ticker (active only in Live mode)
  useEffect(() => {
    if (mode !== "live") return;
    const timer = window.setInterval(() => {
      setLiveNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [mode]);

  // Close search dropdown or card copy menu on outside click / Escape
  useEffect(() => {
    if (!searchOpen && !openCopyCardId) return;
    const onPointerDown = (event: MouseEvent) => {
      if (
        searchOpen &&
        searchWrapRef.current &&
        !searchWrapRef.current.contains(event.target as Node)
      ) {
        setSearchOpen(false);
      }
      if (
        openCopyCardId &&
        !(event.target as HTMLElement | null)?.closest(".wc-card-actions")
      ) {
        setOpenCopyCardId(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSearchOpen(false);
        setOpenCopyCardId(null);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [searchOpen, openCopyCardId]);

  const allCities = useMemo<WorldClockCity[]>(
    () => [localCity, ...WORLD_CLOCK_CITIES, ...customCities],
    [localCity, customCities],
  );

  const cityMap = useMemo(() => {
    const map = new Map<string, WorldClockCity>();
    for (const c of allCities) map.set(c.id, c);
    return map;
  }, [allCities]);

  const baseCity = cityMap.get(baseCityId) ?? localCity;
  const activeInstantMs = mode === "live" ? liveNowMs : convertInstantMs;

  const baseSnapshot = useMemo(
    () =>
      getCityClockSnapshot(
        activeInstantMs,
        baseCity.timeZone,
        baseCity.timeZone,
        locale,
        hour12,
      ),
    [activeInstantMs, baseCity.timeZone, locale, hour12],
  );

  // Scrubber slider value in minutes (0..1425, step 15)
  const sliderMinutes = Math.floor(baseSnapshot.minutesSinceMidnight / 15) * 15;

  const handleScrubberChange = useCallback(
    (nextMinutes: number) => {
      const targetHour = Math.floor(nextMinutes / 60);
      const targetMin = nextMinutes % 60;
      const wallStr = `${baseSnapshot.dateKey}T${pad2(targetHour)}:${pad2(targetMin)}:00`;
      const resolved = resolveWallTime(wallStr, baseCity.timeZone);
      if (resolved.status === "ok") {
        setConvertInstantMs(resolved.instantMs);
        setMode("convert");
        setExactOutcome(null);
      } else if (resolved.status === "ambiguous") {
        setConvertInstantMs(resolved.candidates[0].instantMs);
        setMode("convert");
        setExactOpen(true);
        setExactSourceZone(baseCity.timeZone);
        setExactInput(wallStr);
        setExactOutcome(resolved);
        setSelectedCandidateInstant(resolved.candidates[0].instantMs);
      } else if (resolved.status === "gap") {
        setMode("convert");
        setExactOpen(true);
        setExactSourceZone(baseCity.timeZone);
        setExactInput(wallStr);
        setExactOutcome(resolved);
      }
    },
    [baseSnapshot.dateKey, baseCity.timeZone],
  );

  const handleBackToLive = useCallback(() => {
    const now = Date.now();
    setLiveNowMs(now);
    setConvertInstantMs(now);
    setMode("live");
    setLinkedSourceTool(null);
    setExactOpen(false);
    setExactOutcome(null);
    setSelectedCandidateInstant(null);
  }, []);

  const handleOpenInTimestamp = useCallback(
    (sourceLabel?: string) => {
      const targetInstantMs = mode === "live" ? Date.now() : convertInstantMs;
      const state = createTimeToolLinkState(
        targetInstantMs,
        "world-clock",
        sourceLabel,
      );
      navigate(UNIX_TIMESTAMP_PATH, { state });
    },
    [mode, convertInstantMs, navigate],
  );

  const handleSwitchMode = useCallback(
    (nextMode: ClockMode) => {
      if (nextMode === "live") {
        handleBackToLive();
      } else {
        setConvertInstantMs(activeInstantMs);
        setMode("convert");
      }
    },
    [activeInstantMs, handleBackToLive],
  );

  const handleExactSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const result = resolveWallTime(exactInput, exactSourceZone);
      setExactOutcome(result);
      if (result.status === "ok") {
        setConvertInstantMs(result.instantMs);
        setSelectedCandidateInstant(null);
        setMode("convert");
      } else if (result.status === "ambiguous") {
        setSelectedCandidateInstant(null);
        setMode("convert");
      } else {
        setSelectedCandidateInstant(null);
      }
    },
    [exactInput, exactSourceZone],
  );

  const handleSelectAmbiguousCandidate = useCallback((instantMs: number) => {
    setSelectedCandidateInstant(instantMs);
    setConvertInstantMs(instantMs);
    setMode("convert");
  }, []);

  const getZoneDisplayName = useCallback(
    (city: WorldClockCity) => {
      if (city.isLocal && city.zoneName === "本地时区") {
        return getTimeZoneLongName(activeInstantMs, city.timeZone, locale);
      }
      return locale === "zh-CN" ? city.zoneName : city.zoneNameEn;
    },
    [activeInstantMs, locale],
  );

  const getMajorCitiesText = useCallback(
    (city: WorldClockCity) =>
      locale === "zh-CN"
        ? city.majorCities.join("、")
        : city.majorCitiesEn.join(", "),
    [locale],
  );

  const handleAddCityToBoard = useCallback(
    (city: WorldClockCity) => {
      setBoardCityIds((prev) =>
        prev.includes(city.id) ? prev : [...prev, city.id],
      );
      setRegionFilter("board");
      setSearchQuery("");
      setSearchOpen(false);
      toast.success(
        label("addedCityToast", { city: getZoneDisplayName(city) }),
      );
    },
    [label, getZoneDisplayName],
  );

  const handleAddCustomIana = useCallback(
    (ianaZone: string) => {
      const trimmed = ianaZone.trim();
      if (!isValidTimeZone(trimmed)) return;
      const existing = allCities.find(
        (c) => c.timeZone.toLowerCase() === trimmed.toLowerCase(),
      );
      if (existing) {
        handleAddCityToBoard(existing);
        return;
      }
      const shortLabel =
        trimmed.split("/").pop()?.replaceAll("_", " ") || trimmed;
      const nowMs = Date.now();
      const newCity: WorldClockCity = {
        id: `custom-${trimmed.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
        zoneName: getTimeZoneLongName(nowMs, trimmed, "zh-CN"),
        zoneNameEn: getTimeZoneLongName(nowMs, trimmed, "en"),
        majorCities: [shortLabel],
        majorCitiesEn: [shortLabel],
        name: shortLabel,
        nameEn: shortLabel,
        country: "IANA",
        countryEn: "IANA",
        region: "utc",
        timeZone: trimmed,
        keywords: [trimmed, shortLabel],
      };
      setCustomCities((prev) => [...prev, newCity]);
      handleAddCityToBoard(newCity);
    },
    [allCities, handleAddCityToBoard],
  );

  const handleRemoveCityFromBoard = useCallback(
    (city: WorldClockCity) => {
      if (city.isLocal) return;
      setBoardCityIds((prev) => prev.filter((id) => id !== city.id));
      if (baseCityId === city.id) {
        setBaseCityId("local");
      }
      toast.info(label("removedCityToast", { city: getZoneDisplayName(city) }));
    },
    [baseCityId, label, getZoneDisplayName],
  );

  const handleSetBaseCity = useCallback(
    (city: WorldClockCity) => {
      setBaseCityId(city.id);
      setExactSourceZone(city.timeZone);
      toast.success(
        label("baseChangedToast", { city: getZoneDisplayName(city) }),
      );
    },
    [label, getZoneDisplayName],
  );

  const handleCopy = useCallback(
    async (value: string, formatLabel: string) => {
      setOpenCopyCardId(null);
      const ok = await copyTextToClipboard(value);
      if (ok) {
        toast.success(label("copiedToast", { label: formatLabel, value }));
      } else {
        toast.error(label("copyFailedToast"));
      }
    },
    [label],
  );

  const searchResults = useMemo(
    () => searchWorldClockCities(searchQuery, WORLD_CLOCK_CITIES).slice(0, 12),
    [searchQuery],
  );

  const customSearchIanaValid = useMemo(() => {
    const trimmed = searchQuery.trim();
    return trimmed.includes("/") && isValidTimeZone(trimmed);
  }, [searchQuery]);

  const visibleCities = useMemo<WorldClockCity[]>(() => {
    if (regionFilter === "board") {
      return boardCityIds
        .map((id) => cityMap.get(id))
        .filter((c): c is WorldClockCity => Boolean(c));
    }
    if (regionFilter === "all") {
      return [localCity, ...WORLD_CLOCK_CITIES, ...customCities];
    }
    return WORLD_CLOCK_CITIES.filter((c) => c.region === regionFilter);
  }, [regionFilter, boardCityIds, cityMap, localCity, customCities]);

  const boardIdSet = useMemo(() => new Set(boardCityIds), [boardCityIds]);

  const regionTabs: { id: RegionFilter; text: string }[] = [
    { id: "board", text: label("regionBoard") },
    { id: "all", text: label("regionAll") },
    { id: "apac", text: label("regionApac") },
    { id: "europe", text: label("regionEurope") },
    { id: "americas", text: label("regionAmericas") },
    { id: "mea", text: label("regionMea") },
  ];

  const renderInvalidReason = (
    reason: Extract<ResolveWallTimeResult, { status: "invalid" }>["reason"],
  ) => {
    if (reason === "empty") return label("errEmpty");
    if (reason === "whitespace") return label("errWhitespace");
    if (reason === "offset-not-allowed") return label("errOffsetNotAllowed");
    if (reason === "invalid-timezone") return label("errInvalidTimeZone");
    return label("errInvalidDateTime");
  };

  return (
    <ToolPageLayout
      title={copy.tool("world-clock", "name")}
      description={copy.tool("world-clock", "description")}
    >
      <Toaster theme={resolvedTheme} position="bottom-right" />

      <div className="wc-workspace">
        {/* Quiet single-row compact toolbar (<= 44px, no oversized h1) */}
        <div
          className="wc-toolbar"
          role="toolbar"
          aria-label={copy.tool("world-clock", "name")}
        >
          <div className="wc-toolbar-left">
            <div className="wc-segmented" role="group" aria-label="Clock mode">
              <button
                type="button"
                className={`wc-seg-btn${mode === "live" ? " is-active" : ""}`}
                onClick={() => handleSwitchMode("live")}
                aria-pressed={mode === "live"}
              >
                <span className="wc-live-dot" aria-hidden="true" />
                {label("modeLive")}
              </button>
              <button
                type="button"
                className={`wc-seg-btn${mode === "convert" ? " is-active" : ""}`}
                onClick={() => handleSwitchMode("convert")}
                aria-pressed={mode === "convert"}
              >
                <Clock size={12} aria-hidden="true" />
                {label("modeConvert")}
              </button>
            </div>

            <div className="wc-segmented" role="tablist" aria-label="Regions">
              {regionTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={regionFilter === tab.id}
                  className={`wc-seg-btn${regionFilter === tab.id ? " is-active" : ""}`}
                  onClick={() => setRegionFilter(tab.id)}
                >
                  {tab.text}
                </button>
              ))}
            </div>

            <div className="wc-search-wrap" ref={searchWrapRef}>
              <Search size={13} className="wc-search-icon" aria-hidden="true" />
              <input
                type="text"
                className="wc-search-input"
                value={searchQuery}
                placeholder={label("searchPlaceholder")}
                aria-label={label("searchPlaceholder")}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setSearchOpen(false);
                  if (e.key === "Enter") {
                    if (searchResults.length > 0) {
                      handleAddCityToBoard(searchResults[0]);
                    } else if (customSearchIanaValid) {
                      handleAddCustomIana(searchQuery);
                    }
                  }
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="wc-search-clear"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery("")}
                >
                  <X size={12} aria-hidden="true" />
                </button>
              )}

              {searchOpen && (
                <div className="wc-search-dropdown" role="listbox">
                  {searchResults.map((city) => {
                    const pinned = boardIdSet.has(city.id);
                    return (
                      <button
                        key={city.id}
                        type="button"
                        role="option"
                        aria-selected={pinned}
                        className="wc-search-option"
                        onClick={() => handleAddCityToBoard(city)}
                      >
                        <span className="wc-search-option-main">
                          <span className="wc-search-option-name">
                            {getZoneDisplayName(city)}
                          </span>
                          <span className="wc-search-option-sub">
                            {getMajorCitiesText(city)} · {city.timeZone}
                          </span>
                        </span>
                        <span className="wc-search-option-tag">
                          {pinned
                            ? label("alreadyOnBoard")
                            : label("addToBoard")}
                        </span>
                      </button>
                    );
                  })}

                  {customSearchIanaValid && (
                    <button
                      type="button"
                      className="wc-search-option"
                      onClick={() => handleAddCustomIana(searchQuery)}
                    >
                      <span className="wc-search-option-name">
                        {label("addCustomZone", { zone: searchQuery.trim() })}
                      </span>
                      <span className="wc-search-option-tag">
                        {label("addToBoard")}
                      </span>
                    </button>
                  )}

                  {searchResults.length === 0 && !customSearchIanaValid && (
                    <div className="wc-search-empty">
                      {label("searchEmpty")}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="wc-toolbar-right">
            <div className="wc-segmented" role="group" aria-label="Hour format">
              <button
                type="button"
                className={`wc-seg-btn${!hour12 ? " is-active" : ""}`}
                aria-pressed={!hour12}
                onClick={() => setHour12(false)}
              >
                {label("format24h")}
              </button>
              <button
                type="button"
                className={`wc-seg-btn${hour12 ? " is-active" : ""}`}
                aria-pressed={hour12}
                onClick={() => setHour12(true)}
              >
                {label("format12h")}
              </button>
            </div>

            <ToolHelpButton toolId="world-clock" />
          </div>
        </div>

        {/* On-demand Convert Panel (hidden in Live mode so the 3D clock wall owns the viewport) */}
        {mode === "convert" && (
          <section
            className="wc-scrubber-panel"
            aria-label={label("scrubberLabel")}
          >
            <div className="wc-scrubber-top">
              <div className="wc-scrubber-meta">
                <div className="wc-base-control">
                  <label className="wc-base-label" htmlFor="wc-base-select">
                    {label("baseLabel")}
                  </label>
                  <select
                    id="wc-base-select"
                    className="wc-select"
                    value={baseCity.id}
                    onChange={(e) => {
                      const chosen = cityMap.get(e.target.value);
                      if (chosen) handleSetBaseCity(chosen);
                    }}
                  >
                    {allCities.map((city) => (
                      <option key={city.id} value={city.id}>
                        {getZoneDisplayName(city)} ({getMajorCitiesText(city)})
                      </option>
                    ))}
                  </select>
                </div>

                <span className="wc-scrubber-time">
                  {baseSnapshot.formattedTime}
                  {baseSnapshot.formattedPeriod
                    ? ` ${baseSnapshot.formattedPeriod}`
                    : ""}{" "}
                  · {baseSnapshot.formattedOffset}
                </span>

                {linkedSourceTool && (
                  <span
                    className="wc-link-source-pill"
                    data-testid="wc-linked-source"
                  >
                    {linkedSourceTool === "cron-parser"
                      ? label("fromCronTool")
                      : linkedSourceTool === "date-diff"
                        ? label("fromDateDiffTool")
                        : linkedSourceTool === "iso8601-parser"
                          ? label("fromIso8601Tool")
                          : label("fromTimestampTool")}
                  </span>
                )}
              </div>

              <div className="wc-scrubber-actions">
                <button
                  type="button"
                  className="wc-action-btn"
                  data-testid="wc-open-timestamp-bar"
                  title={label("openInTimestamp")}
                  onClick={() =>
                    handleOpenInTimestamp(getZoneDisplayName(baseCity))
                  }
                >
                  {label("openInTimestamp")}
                  <ArrowUpRight size={13} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  className={`wc-action-btn${exactOpen ? " is-active" : ""}`}
                  aria-expanded={exactOpen}
                  onClick={() => {
                    setExactOpen((open) => {
                      const next = !open;
                      if (next) {
                        setExactSourceZone(baseCity.timeZone);
                        setExactInput(
                          formatWallInputDefault(
                            activeInstantMs,
                            baseCity.timeZone,
                          ),
                        );
                      }
                      return next;
                    });
                  }}
                >
                  <CalendarClock size={13} aria-hidden="true" />
                  {label("exactConvertToggle")}
                </button>

                <button
                  type="button"
                  className="wc-action-btn is-primary"
                  onClick={handleBackToLive}
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  {label("backToNow")}
                </button>
              </div>
            </div>

            <div className="wc-slider-track-wrap">
              <div className="wc-slider-rail">
                <div
                  className="wc-slider-working-band"
                  title={label("workingHoursLabel")}
                />
                <input
                  type="range"
                  className="wc-slider-input"
                  min={0}
                  max={1425}
                  step={15}
                  value={sliderMinutes}
                  aria-label={label("scrubberLabel")}
                  onPointerDown={() => setIsScrubbing(true)}
                  onPointerUp={() => setIsScrubbing(false)}
                  onPointerCancel={() => setIsScrubbing(false)}
                  onBlur={() => setIsScrubbing(false)}
                  onChange={(e) => handleScrubberChange(Number(e.target.value))}
                />
              </div>
              <div className="wc-slider-ticks" aria-hidden="true">
                <span>00:00</span>
                <span>06:00</span>
                <span>09:00</span>
                <span>12:00</span>
                <span>15:00</span>
                <span>18:00</span>
                <span>21:00</span>
                <span>23:45</span>
              </div>
            </div>

            {exactOpen && (
              <div className="wc-exact-drawer">
                <form className="wc-exact-form" onSubmit={handleExactSubmit}>
                  <div className="wc-field">
                    <label className="wc-field-label" htmlFor="wc-exact-zone">
                      {label("exactSourceZone")}
                    </label>
                    <input
                      id="wc-exact-zone"
                      list="wc-iana-datalist"
                      className="wc-text-input"
                      value={exactSourceZone}
                      onChange={(e) => {
                        setExactSourceZone(e.target.value);
                        setExactOutcome(null);
                      }}
                    />
                    <datalist id="wc-iana-datalist">
                      {allCities.map((city) => (
                        <option key={city.id} value={city.timeZone}>
                          {getZoneDisplayName(city)} —{" "}
                          {getMajorCitiesText(city)}
                        </option>
                      ))}
                    </datalist>
                  </div>

                  <div className="wc-field">
                    <label
                      className="wc-field-label"
                      htmlFor="wc-exact-datetime"
                    >
                      {label("exactDateTime")}
                    </label>
                    <input
                      id="wc-exact-datetime"
                      type="text"
                      className="wc-text-input"
                      placeholder={label("exactPlaceholder")}
                      value={exactInput}
                      onChange={(e) => {
                        setExactInput(e.target.value);
                        setExactOutcome(null);
                      }}
                    />
                  </div>

                  <button type="submit" className="wc-action-btn is-primary">
                    {label("exactApply")}
                  </button>
                  <button
                    type="button"
                    className="wc-action-btn"
                    onClick={() => {
                      setExactOutcome(null);
                      setSelectedCandidateInstant(null);
                      setExactSourceZone(baseCity.timeZone);
                      setExactInput(
                        formatWallInputDefault(Date.now(), baseCity.timeZone),
                      );
                    }}
                  >
                    {label("exactReset")}
                  </button>
                </form>

                {exactOutcome?.status === "invalid" && (
                  <div className="wc-alert" role="alert">
                    <div className="wc-alert-title">
                      <AlertTriangle size={14} aria-hidden="true" />
                      {renderInvalidReason(exactOutcome.reason)}
                    </div>
                  </div>
                )}

                {exactOutcome?.status === "gap" && (
                  <div className="wc-alert" role="alert">
                    <div className="wc-alert-title">
                      <AlertTriangle size={14} aria-hidden="true" />
                      {label("dstGapTitle")}
                    </div>
                    <div className="wc-alert-desc">
                      {label("dstGapDesc", {
                        time: exactOutcome.localDateTime,
                        zone: exactOutcome.timeZone,
                      })}
                    </div>
                  </div>
                )}

                {exactOutcome?.status === "ambiguous" && (
                  <div className="wc-alert is-warning" role="status">
                    <div className="wc-alert-title">
                      <AlertTriangle size={14} aria-hidden="true" />
                      {label("dstAmbiguousTitle")}
                    </div>
                    <div className="wc-alert-desc">
                      {label("dstAmbiguousDesc", {
                        time: exactOutcome.localDateTime,
                        zone: exactOutcome.timeZone,
                      })}
                    </div>
                    <div className="wc-dst-candidates">
                      {exactOutcome.candidates.map((cand) => (
                        <button
                          key={cand.instantMs}
                          type="button"
                          className={`wc-dst-candidate-btn${
                            selectedCandidateInstant === cand.instantMs
                              ? " is-selected"
                              : ""
                          }`}
                          onClick={() =>
                            handleSelectAmbiguousCandidate(cand.instantMs)
                          }
                        >
                          <span>
                            {cand.shortName} ({cand.formattedOffset})
                          </span>
                          <span className="wc-pill-dst">
                            {cand.isDst
                              ? label("dstCandidateDst")
                              : label("dstCandidateStd")}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* Minimalist 3D Flip-Clock Wall */}
        <section className="wc-grid" aria-label="World Clock Board">
          {visibleCities.map((city) => {
            const snap = getCityClockSnapshot(
              activeInstantMs,
              city.timeZone,
              baseCity.timeZone,
              locale,
              hour12,
            );
            const isBase = city.id === baseCity.id;
            const isPinned = boardIdSet.has(city.id);
            const isWorking = snap.dayPeriod === "working";
            const menuOpen = openCopyCardId === city.id;

            const zoneTitle = getZoneDisplayName(city);
            const citiesSummary = getMajorCitiesText(city);
            const tooltipText = `${zoneTitle} · ${citiesSummary} (${city.timeZone})`;

            const footerSegments = [
              snap.formattedDate,
              snap.dayDelta !== 0
                ? snap.dayDelta > 0
                  ? `+${snap.dayDelta}d`
                  : `${snap.dayDelta}d`
                : null,
              snap.formattedOffset,
              city.isLocal
                ? label("localBadge")
                : isBase
                  ? label("baseBadge")
                  : snap.relativeDiffLabel,
              citiesSummary,
            ].filter(Boolean);

            return (
              <article
                key={city.id}
                className={`wc-card${isWorking ? " is-working" : ""}${
                  menuOpen ? " has-menu-open" : ""
                }`}
              >
                {/* Band 1: Quiet single-line top row */}
                <div className="wc-card-top">
                  <div className="wc-card-label-group" title={tooltipText}>
                    <span className="wc-card-period-icon">
                      <DayPeriodIcon period={snap.dayPeriod} />
                    </span>
                    <span className="wc-card-zone">{zoneTitle}</span>
                    {snap.isDst && (
                      <span className="wc-card-dst-tag">
                        {label("dstBadge")}
                      </span>
                    )}
                    {(city.isLocal || isBase) && (
                      <span className="wc-card-base-dot" aria-hidden="true" />
                    )}
                  </div>

                  {/* Hover / focus-only action buttons */}
                  <div className="wc-card-actions">
                    <button
                      type="button"
                      className="wc-icon-btn"
                      title={label("copyLocal")}
                      aria-label={label("copyLocal")}
                      aria-expanded={menuOpen}
                      onClick={() =>
                        setOpenCopyCardId((prev) =>
                          prev === city.id ? null : city.id,
                        )
                      }
                    >
                      <Copy size={13} aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      className={`wc-icon-btn${isBase ? " is-active" : ""}`}
                      title={label("setAsBase")}
                      aria-label={label("setAsBase")}
                      onClick={() => handleSetBaseCity(city)}
                    >
                      <Star size={13} aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      className="wc-icon-btn"
                      data-testid={`wc-open-timestamp-${city.id}`}
                      title={label("openInTimestamp")}
                      aria-label={label("openInTimestamp")}
                      onClick={() => handleOpenInTimestamp(zoneTitle)}
                    >
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </button>

                    {!city.isLocal && (
                      <button
                        type="button"
                        className="wc-icon-btn"
                        title={
                          isPinned
                            ? label("removeFromBoard")
                            : label("pinToBoard")
                        }
                        aria-label={
                          isPinned
                            ? label("removeFromBoard")
                            : label("pinToBoard")
                        }
                        onClick={() =>
                          isPinned
                            ? handleRemoveCityFromBoard(city)
                            : handleAddCityToBoard(city)
                        }
                      >
                        {isPinned ? (
                          <X size={13} aria-hidden="true" />
                        ) : (
                          <Pin size={13} aria-hidden="true" />
                        )}
                      </button>
                    )}

                    {menuOpen && (
                      <div className="wc-copy-popover" role="menu">
                        <button
                          type="button"
                          role="menuitem"
                          className="wc-copy-menu-item"
                          onClick={() =>
                            handleCopy(
                              snap.formats.localReadable,
                              label("copyLocal"),
                            )
                          }
                        >
                          {label("copyLocal")}
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          className="wc-copy-menu-item"
                          onClick={() =>
                            handleCopy(snap.formats.iso8601, label("copyIso"))
                          }
                        >
                          {label("copyIso")}
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          className="wc-copy-menu-item"
                          onClick={() =>
                            handleCopy(
                              snap.formats.unixSeconds,
                              label("copyUnixSec"),
                            )
                          }
                        >
                          {label("copyUnixSec")}
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          className="wc-copy-menu-item"
                          onClick={() =>
                            handleCopy(
                              snap.formats.unixMilliseconds,
                              label("copyUnixMs"),
                            )
                          }
                        >
                          {label("copyUnixMs")}
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Band 2: Oversized 3D FlipClock visual hero */}
                <div className="wc-card-stage">
                  <FlipClock
                    formattedTime={snap.formattedTime}
                    period={snap.formattedPeriod}
                    animate={!isScrubbing}
                    size="md"
                    showSeconds
                  />
                </div>

                {/* Band 3: Quiet single-line bottom metadata */}
                <div
                  className="wc-card-footer"
                  title={footerSegments.join(" · ")}
                >
                  <span className="wc-card-footer-text">
                    {footerSegments.join(" · ")}
                  </span>
                </div>
              </article>
            );
          })}
        </section>
      </div>
    </ToolPageLayout>
  );
}
