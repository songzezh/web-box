/**
 * @file T-19 Random Data Generator page component (FEAT-T-19).
 *
 * Security & architecture compliance:
 * - Pure local in-memory execution via `src/utils/randomDataGenerator/`.
 * - Non-seeded default uses Web Crypto CSPRNG (`crypto.getRandomValues`) with rejection sampling;
 *   never falls back to insecure PRNG.
 * - Optional deterministic Seed mode uses pure TS cyrb128 + sfc32 PRNG and explicitly labels
 *   itself as reproducible / non-cryptographic.
 * - Zero network requests, zero console logging, zero browser persistence (no browser storage
 *   writes), zero dynamic code evaluation or raw HTML injection.
 * - Content-First layout: no large visual hero heading, single-row compact toolbar (<= 44px),
 *   roving-tabIndex radiogroups, fixed font-weight 400 controls, tabular-nums,
 *   scrollbar-gutter: stable, and right-aligned ToolHelpButton.
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  CopyPlus,
  Dices,
  Download,
  Eraser,
  Play,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Table2,
  Code2,
  Trash2,
  WrapText,
  X,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import { copyTextToClipboard } from "../../utils/browser/clipboard";
import {
  CSV_DELIMITERS,
  DATA_LOCALES,
  DATE_OUTPUT_FORMATS,
  DEFAULT_FORMAT_OPTIONS,
  FIELD_TYPE_GROUPS,
  IPV4_MODES,
  OUTPUT_FORMATS,
  RANDOM_DATA_LIMITS,
  SCHEMA_PRESETS,
  SQL_BATCH_SIZES,
  SQL_QUOTE_STYLES,
  TEXT_UNITS,
  buildExportFileMeta,
  checkCsprngCapability,
  createDefaultField,
  createInitialFields,
  generateRandomData,
  generateRandomSeedToken,
  reserializeDataset,
  type CsvDelimiter,
  type DataLocale,
  type DateOutputFormat,
  type FieldDefinition,
  type FieldType,
  type FormatOptions,
  type GenerateRandomDataOutcome,
  type Ipv4Mode,
  type OutputFormat,
  type SchemaPreset,
  type SqlBatchSize,
  type SqlQuoteStyle,
  type TextUnit,
} from "../../utils/randomDataGenerator/index.ts";
import {
  errorCodeToI18nKey,
  fieldTypeToI18nKey,
  useRandomDataTranslation,
} from "./i18n";
import "./random-data.css";

const ROW_PRESETS = [10, 50, 100] as const;
type ViewMode = "source" | "table";
const VIEW_MODES: readonly ViewMode[] = ["source", "table"];

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

function areFieldsDefault(fields: readonly FieldDefinition[]): boolean {
  const initial = createInitialFields();
  if (fields.length !== initial.length) return false;
  return fields.every(
    (f, idx) =>
      f.name === initial[idx].name &&
      f.type === initial[idx].type &&
      (f.nullRate ?? 0) === (initial[idx].nullRate ?? 0) &&
      Boolean(f.unique) === Boolean(initial[idx].unique) &&
      f.sequenceStart === initial[idx].sequenceStart &&
      f.sequenceStep === initial[idx].sequenceStep,
  );
}

export default function RandomDataGeneratorPage() {
  const copy = useCatalogTranslation();
  const { t } = useRandomDataTranslation();
  const { resolvedTheme } = useTheme();

  const csprngAvailable = useMemo(() => checkCsprngCapability().available, []);

  // Pure in-memory state; clean initial state without auto-generating fake results
  const [outputFormat, setOutputFormat] = useState<OutputFormat>("json");
  const [rowCountInput, setRowCountInput] = useState<string>(
    String(RANDOM_DATA_LIMITS.DEFAULT_ROW_COUNT),
  );
  const [locale, setLocale] = useState<DataLocale>("zh-CN");
  const [seedInput, setSeedInput] = useState<string>("");
  const [fields, setFields] = useState<FieldDefinition[]>(() =>
    createInitialFields(),
  );
  const [expandedFieldIds, setExpandedFieldIds] = useState<Record<string, boolean>>(
    {},
  );
  const [formatOptions, setFormatOptions] = useState<FormatOptions>(() => ({
    json: { ...DEFAULT_FORMAT_OPTIONS.json },
    csv: { ...DEFAULT_FORMAT_OPTIONS.csv },
    sql: { ...DEFAULT_FORMAT_OPTIONS.sql },
  }));

  // View & UI controls
  const [viewMode, setViewMode] = useState<ViewMode>("source");
  const [softWrap, setSoftWrap] = useState<boolean>(false);
  const [presetMenuOpen, setPresetMenuOpen] = useState<boolean>(false);
  const [presetMenuPos, setPresetMenuPos] = useState<{ top: number; left: number }>(
    { top: 0, left: 0 },
  );
  const [copied, setCopied] = useState<boolean>(false);

  // Generation result
  const [outcome, setOutcome] = useState<GenerateRandomDataOutcome | null>(null);

  const nextFieldIdRef = useRef<number>(100);
  const taskIdRef = useRef<number>(0);
  const formatBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const viewBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const presetBtnRef = useRef<HTMLButtonElement | null>(null);
  const presetMenuRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRevokesRef = useRef<Map<ReturnType<typeof setTimeout>, string>>(
    new Map(),
  );

  // Clean up timers and object URLs on unmount
  useEffect(() => {
    const revokes = pendingRevokesRef.current;
    return () => {
      taskIdRef.current += 1;
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      for (const [timerId, url] of revokes.entries()) {
        clearTimeout(timerId);
        URL.revokeObjectURL(url);
      }
      revokes.clear();
    };
  }, []);

  // Close preset dropdown on outside click or Escape
  useEffect(() => {
    if (!presetMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        presetBtnRef.current?.contains(target) ||
        presetMenuRef.current?.contains(target)
      ) {
        return;
      }
      setPresetMenuOpen(false);
    };
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        setPresetMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [presetMenuOpen]);

  // Invalidate stale generated dataset when schema / rows / locale / seed changes
  const invalidateDataset = useCallback(() => {
    taskIdRef.current += 1;
    setOutcome(null);
    setCopied(false);
  }, []);

  // Re-serialize current in-memory rows when output format or format options change
  const applyFormatChange = useCallback(
    (nextFormat: OutputFormat, nextOpts: FormatOptions) => {
      setOutcome((prev) => {
        if (!prev || !prev.ok) return null;
        const re = reserializeDataset(prev.rows, prev.columns, nextFormat, nextOpts);
        if (!re.ok) {
          return { ok: false, error: re.error };
        }
        return {
          ...prev,
          outputFormat: nextFormat,
          serialized: re.serialized,
          byteLength: re.byteLength,
        };
      });
      setCopied(false);
    },
    [],
  );

  const handleOutputFormatChange = useCallback(
    (nextFormat: OutputFormat) => {
      setOutputFormat(nextFormat);
      applyFormatChange(nextFormat, formatOptions);
    },
    [applyFormatChange, formatOptions],
  );

  const handleFormatKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
      let nextIdx: number | null = null;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        nextIdx = (index + 1) % OUTPUT_FORMATS.length;
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        nextIdx = (index - 1 + OUTPUT_FORMATS.length) % OUTPUT_FORMATS.length;
      } else if (e.key === "Home") {
        nextIdx = 0;
      } else if (e.key === "End") {
        nextIdx = OUTPUT_FORMATS.length - 1;
      }
      if (nextIdx !== null) {
        e.preventDefault();
        handleOutputFormatChange(OUTPUT_FORMATS[nextIdx]);
        formatBtnRefs.current[nextIdx]?.focus();
      }
    },
    [handleOutputFormatChange],
  );

  const handleViewKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
      let nextIdx: number | null = null;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        nextIdx = (index + 1) % VIEW_MODES.length;
      }
      if (nextIdx !== null) {
        e.preventDefault();
        setViewMode(VIEW_MODES[nextIdx]);
        viewBtnRefs.current[nextIdx]?.focus();
      }
    },
    [],
  );

  const handleGenerate = useCallback(() => {
    const currentTaskId = ++taskIdRef.current;
    setCopied(false);

    const res = generateRandomData({
      rowCount: rowCountInput,
      locale,
      seed: seedInput,
      fields,
      outputFormat,
      formatOptions,
    });

    if (taskIdRef.current !== currentTaskId) {
      return;
    }
    setOutcome(res);
  }, [fields, formatOptions, locale, outputFormat, rowCountInput, seedInput]);

  // Global IME-safe Ctrl/Cmd + Enter shortcut
  useEffect(() => {
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.isComposing) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        handleGenerate();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleGenerate]);

  const handleClear = useCallback(() => {
    taskIdRef.current += 1;
    setOutputFormat("json");
    setRowCountInput(String(RANDOM_DATA_LIMITS.DEFAULT_ROW_COUNT));
    setLocale("zh-CN");
    setSeedInput("");
    setFields(createInitialFields());
    setExpandedFieldIds({});
    setFormatOptions({
      json: { ...DEFAULT_FORMAT_OPTIONS.json },
      csv: { ...DEFAULT_FORMAT_OPTIONS.csv },
      sql: { ...DEFAULT_FORMAT_OPTIONS.sql },
    });
    setOutcome(null);
    setCopied(false);
  }, []);

  const isCleanInitialState = useMemo(() => {
    if (outcome !== null) return false;
    if (outputFormat !== "json") return false;
    if (rowCountInput !== String(RANDOM_DATA_LIMITS.DEFAULT_ROW_COUNT)) return false;
    if (locale !== "zh-CN") return false;
    if (seedInput !== "") return false;
    if (
      formatOptions.json.pretty !== DEFAULT_FORMAT_OPTIONS.json.pretty ||
      formatOptions.csv.includeHeader !== DEFAULT_FORMAT_OPTIONS.csv.includeHeader ||
      formatOptions.csv.delimiter !== DEFAULT_FORMAT_OPTIONS.csv.delimiter ||
      formatOptions.sql.tableName !== DEFAULT_FORMAT_OPTIONS.sql.tableName ||
      formatOptions.sql.quoteStyle !== DEFAULT_FORMAT_OPTIONS.sql.quoteStyle ||
      formatOptions.sql.batchSize !== DEFAULT_FORMAT_OPTIONS.sql.batchSize
    ) {
      return false;
    }
    return areFieldsDefault(fields);
  }, [
    fields,
    formatOptions,
    locale,
    outcome,
    outputFormat,
    rowCountInput,
    seedInput,
  ]);

  const handleTogglePresetMenu = useCallback(() => {
    if (presetMenuOpen) {
      setPresetMenuOpen(false);
      return;
    }
    const rect = presetBtnRef.current?.getBoundingClientRect();
    if (rect) {
      setPresetMenuPos({
        top: rect.bottom + 4,
        left: Math.max(8, Math.min(rect.left, window.innerWidth - 190)),
      });
    }
    setPresetMenuOpen(true);
  }, [presetMenuOpen]);

  const handleApplyPreset = useCallback(
    (preset: SchemaPreset) => {
      invalidateDataset();
      const cloned = preset.fields.map((f) => ({
        ...f,
        id: `fld-${nextFieldIdRef.current++}`,
      }));
      setFields(cloned);
      setExpandedFieldIds({});
      setFormatOptions((prev) => ({
        ...prev,
        sql: { ...prev.sql, tableName: preset.sqlTableName },
      }));
      setPresetMenuOpen(false);
      const label =
        preset.id === "users"
          ? t("presetUsers")
          : preset.id === "orders"
            ? t("presetOrders")
            : t("presetAccessLogs");
      toast.success(t("presetLoadedToast", { name: label }));
    },
    [invalidateDataset, t],
  );

  const handleGenerateSeed = useCallback(() => {
    if (!csprngAvailable) return;
    invalidateDataset();
    try {
      setSeedInput(generateRandomSeedToken(8));
    } catch {
      // ignore if provider fails
    }
  }, [csprngAvailable, invalidateDataset]);

  // Field CRUD operations
  const handleAddField = useCallback(() => {
    if (fields.length >= RANDOM_DATA_LIMITS.MAX_FIELD_COUNT) return;
    invalidateDataset();
    const id = `fld-${nextFieldIdRef.current++}`;
    const next = createDefaultField(id, fields.length + 1, "text");
    setFields((prev) => [...prev, next]);
  }, [fields.length, invalidateDataset]);

  const handleUpdateField = useCallback(
    (id: string, patch: Partial<FieldDefinition>) => {
      invalidateDataset();
      setFields((prev) =>
        prev.map((f) => {
          if (f.id !== id) return f;
          if (patch.type && patch.type !== f.type) {
            const defaults = createDefaultField(f.id, 1, patch.type);
            return {
              ...defaults,
              name: f.name,
              nullRate: f.nullRate ?? 0,
              unique: patch.type === "boolean" ? false : Boolean(f.unique),
            };
          }
          return { ...f, ...patch };
        }),
      );
    },
    [invalidateDataset],
  );

  const handleMoveField = useCallback(
    (index: number, delta: -1 | 1) => {
      const targetIdx = index + delta;
      if (targetIdx < 0 || targetIdx >= fields.length) return;
      invalidateDataset();
      setFields((prev) => {
        const copyList = prev.slice();
        const tmp = copyList[index];
        copyList[index] = copyList[targetIdx];
        copyList[targetIdx] = tmp;
        return copyList;
      });
    },
    [fields.length, invalidateDataset],
  );

  const handleDuplicateField = useCallback(
    (index: number) => {
      if (fields.length >= RANDOM_DATA_LIMITS.MAX_FIELD_COUNT) return;
      invalidateDataset();
      setFields((prev) => {
        const src = prev[index];
        const cloned: FieldDefinition = {
          ...src,
          id: `fld-${nextFieldIdRef.current++}`,
          name: `${src.name}_copy`,
        };
        const next = prev.slice();
        next.splice(index + 1, 0, cloned);
        return next;
      });
    },
    [fields.length, invalidateDataset],
  );

  const handleRemoveField = useCallback(
    (id: string) => {
      invalidateDataset();
      setFields((prev) => prev.filter((f) => f.id !== id));
    },
    [invalidateDataset],
  );

  const toggleFieldExpand = useCallback((id: string) => {
    setExpandedFieldIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const handleCopyResult = useCallback(async () => {
    if (!outcome || !outcome.ok) return;
    const ok = await copyTextToClipboard(outcome.serialized);
    if (ok) {
      setCopied(true);
      toast.success(t("copySuccessToast", { rows: outcome.rows.length }));
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
    } else {
      toast.error(t("copyFailToast"));
    }
  }, [outcome, t]);

  const handleExportFile = useCallback(() => {
    if (!outcome || !outcome.ok) return;
    const meta = buildExportFileMeta(outcome.outputFormat);
    try {
      const blob = new Blob([outcome.serialized], { type: meta.mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = meta.filename;
      a.click();
      const timerId = setTimeout(() => {
        URL.revokeObjectURL(url);
        pendingRevokesRef.current.delete(timerId);
      }, 1500);
      pendingRevokesRef.current.set(timerId, url);
      toast.success(t("exportSuccessToast", { filename: meta.filename }));
    } catch {
      toast.error(t("exportFailToast"));
    }
  }, [outcome, t]);

  // Safe truncated source & table preview for large datasets
  const sourcePreview = useMemo(() => {
    if (!outcome || !outcome.ok) {
      return { text: "", truncated: false, shownRows: 0 };
    }
    const exceedsBytes = outcome.byteLength > RANDOM_DATA_LIMITS.PREVIEW_MAX_BYTES;
    const exceedsRows = outcome.rows.length > RANDOM_DATA_LIMITS.PREVIEW_MAX_ROWS;
    if (!exceedsBytes && !exceedsRows) {
      return {
        text: outcome.serialized,
        truncated: false,
        shownRows: outcome.rows.length,
      };
    }
    const sliceCount = Math.min(outcome.rows.length, RANDOM_DATA_LIMITS.PREVIEW_MAX_ROWS);
    const re = reserializeDataset(
      outcome.rows.slice(0, sliceCount),
      outcome.columns,
      outcome.outputFormat,
      formatOptions,
    );
    let previewText = re.ok ? re.serialized : outcome.serialized;
    if (previewText.length > RANDOM_DATA_LIMITS.PREVIEW_MAX_BYTES) {
      previewText = previewText.slice(0, RANDOM_DATA_LIMITS.PREVIEW_MAX_BYTES);
    }
    return {
      text: previewText,
      truncated: true,
      shownRows: sliceCount,
    };
  }, [formatOptions, outcome]);

  const tablePreview = useMemo(() => {
    if (!outcome || !outcome.ok) {
      return { rows: [] as Record<string, unknown>[], truncated: false };
    }
    const truncated = outcome.rows.length > RANDOM_DATA_LIMITS.PREVIEW_MAX_ROWS;
    return {
      rows: truncated
        ? outcome.rows.slice(0, RANDOM_DATA_LIMITS.PREVIEW_MAX_ROWS)
        : outcome.rows,
      truncated,
    };
  }, [outcome]);

  const exportMeta = useMemo(
    () => buildExportFileMeta(outputFormat),
    [outputFormat],
  );

  const errorMessage = useMemo(() => {
    if (!outcome || outcome.ok) return null;
    const { code, fieldName, fieldIndex, maxLimit } = outcome.error;
    return t(errorCodeToI18nKey(code), {
      field: fieldName ?? "",
      index: fieldIndex !== undefined ? fieldIndex + 1 : 1,
      max: maxLimit ?? "",
    });
  }, [outcome, t]);

  const hasValidOutput = Boolean(outcome && outcome.ok);

  return (
    <ToolPageLayout
      title={copy.tool("random-data", "name")}
      description={copy.tool("random-data", "description")}
      className="rd-page"
    >
      <Toaster
        position="bottom-right"
        theme={resolvedTheme}
        toastOptions={{
          style: {
            borderRadius: "var(--radius-card)",
            boxShadow: "var(--shadow-floating)",
            fontWeight: 400,
          },
        }}
      />

      <div className="rd-shell">
        {/* Top single-row compact toolbar (<= 44px) */}
        <div className="rd-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          {/* Left: Output format radiogroup */}
          <div className="rd-toolbar-group">
            <div
              className="rd-segmented"
              role="radiogroup"
              aria-label={t("formatGroupAria")}
            >
              {OUTPUT_FORMATS.map((fmt, idx) => {
                const active = outputFormat === fmt;
                return (
                  <button
                    key={fmt}
                    ref={(el) => {
                      formatBtnRefs.current[idx] = el;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    tabIndex={active ? 0 : -1}
                    className={`rd-segmented-btn${active ? " is-active" : ""}`}
                    onClick={() => handleOutputFormatChange(fmt)}
                    onKeyDown={(e) => handleFormatKeyDown(e, idx)}
                  >
                    {fmt === "json"
                      ? t("formatJson")
                      : fmt === "jsonl"
                        ? t("formatJsonl")
                        : fmt === "csv"
                          ? t("formatCsv")
                          : t("formatSql")}
                  </button>
                );
              })}
            </div>

            <span className="rd-toolbar-divider" aria-hidden="true" />

            {/* Row count presets + input */}
            <label className="rd-inline-field">
              <span>{t("rowsLabel")}</span>
              <input
                type="number"
                min={RANDOM_DATA_LIMITS.MIN_ROW_COUNT}
                max={RANDOM_DATA_LIMITS.MAX_ROW_COUNT}
                step={1}
                value={rowCountInput}
                onChange={(e) => {
                  invalidateDataset();
                  setRowCountInput(e.target.value);
                }}
                aria-label={t("rowsAria")}
                className="rd-input rd-count-input"
              />
            </label>
            {ROW_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={`rd-btn rd-btn--preset rd-tabular${
                  rowCountInput === String(preset) ? " is-active" : ""
                }`}
                onClick={() => {
                  invalidateDataset();
                  setRowCountInput(String(preset));
                }}
              >
                {preset}
              </button>
            ))}

            <span className="rd-toolbar-divider" aria-hidden="true" />

            {/* Locale selector */}
            <select
              value={locale}
              onChange={(e) => {
                invalidateDataset();
                setLocale(e.target.value as DataLocale);
              }}
              aria-label={t("localeAria")}
              className="rd-select"
            >
              {DATA_LOCALES.map((loc) => (
                <option key={loc} value={loc}>
                  {loc === "zh-CN"
                    ? t("localeZh")
                    : loc === "en-US"
                      ? t("localeEn")
                      : t("localeMixed")}
                </option>
              ))}
            </select>

            {/* Optional deterministic Seed input */}
            <div className="rd-seed-wrap">
              <input
                type="text"
                value={seedInput}
                onChange={(e) => {
                  invalidateDataset();
                  setSeedInput(e.target.value);
                }}
                placeholder={t("seedPlaceholder")}
                aria-label={t("seedAria")}
                autoComplete="off"
                spellCheck={false}
                maxLength={RANDOM_DATA_LIMITS.MAX_SEED_LENGTH}
                className="rd-seed-input"
              />
              {seedInput.length > 0 ? (
                <button
                  type="button"
                  className="rd-btn rd-btn--ghost rd-btn--icon"
                  title={t("seedClearTitle")}
                  aria-label={t("seedClearTitle")}
                  onClick={() => {
                    invalidateDataset();
                    setSeedInput("");
                  }}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  className="rd-btn rd-btn--ghost rd-btn--icon"
                  title={t("seedRandomTitle")}
                  aria-label={t("seedRandomTitle")}
                  disabled={!csprngAvailable}
                  onClick={handleGenerateSeed}
                >
                  <Dices size={13} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Right: Presets, Generate, Clear, Help */}
          <div className="rd-toolbar-group">
            <div className="rd-dropdown">
              <button
                ref={presetBtnRef}
                type="button"
                className="rd-btn rd-btn--sm"
                aria-haspopup="menu"
                aria-expanded={presetMenuOpen}
                onClick={handleTogglePresetMenu}
              >
                <Sparkles size={13} aria-hidden="true" />
                <span>{t("actionLoadPreset")}</span>
                <ChevronDown size={13} aria-hidden="true" />
              </button>
              {presetMenuOpen && (
                <div
                  ref={presetMenuRef}
                  role="menu"
                  className="rd-dropdown-menu"
                  style={{ top: presetMenuPos.top, left: presetMenuPos.left }}
                >
                  {SCHEMA_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      role="menuitem"
                      className="rd-dropdown-item"
                      onClick={() => handleApplyPreset(preset)}
                    >
                      <span>
                        {preset.id === "users"
                          ? t("presetUsers")
                          : preset.id === "orders"
                            ? t("presetOrders")
                            : t("presetAccessLogs")}
                      </span>
                      <span className="rd-badge">
                        {preset.fields.length}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              className="rd-btn rd-btn--primary"
              onClick={handleGenerate}
            >
              <Play size={13} aria-hidden="true" />
              <span>{t("actionGenerate")}</span>
            </button>

            <button
              type="button"
              className="rd-btn rd-btn--sm"
              disabled={isCleanInitialState}
              onClick={handleClear}
            >
              <Eraser size={13} aria-hidden="true" />
              <span>{t("actionClear")}</span>
            </button>

            <ToolHelpButton toolId="random-data" />
          </div>
        </div>

        {/* Capability warning when CSPRNG is missing and seed is empty */}
        {!csprngAvailable && seedInput.trim().length === 0 && !errorMessage && (
          <div className="rd-banner rd-banner--warning" role="alert">
            <span className="rd-banner-main">
              <AlertTriangle size={15} aria-hidden="true" />
              <span>{t("cryptoMissingBanner")}</span>
            </span>
          </div>
        )}

        {/* Active error banner */}
        {errorMessage && (
          <div className="rd-banner rd-banner--error" role="alert">
            <span className="rd-banner-main">
              <AlertCircle size={15} aria-hidden="true" />
              <span>{errorMessage}</span>
            </span>
          </div>
        )}

        {/* Active success status banner */}
        {outcome && outcome.ok && (
          <div
            className={`rd-banner ${
              outcome.mode === "seeded"
                ? "rd-banner--warning"
                : "rd-banner--status"
            }`}
            role="status"
          >
            <span className="rd-banner-main rd-tabular">
              <ShieldCheck size={15} aria-hidden="true" />
              <span>
                {t("statusSuccess", {
                  rows: outcome.rows.length,
                  cols: outcome.columns.length,
                  mode:
                    outcome.mode === "seeded"
                      ? t("modeSeeded", { seed: outcome.seedUsed ?? "" })
                      : t("modeCsprng"),
                  size: formatByteSize(outcome.byteLength),
                  ms: outcome.durationMs,
                })}
              </span>
            </span>
            <span className="rd-banner-note">{t("devOnlyNotice")}</span>
          </div>
        )}

        {/* Dual-pane workspace */}
        <div className="rd-workspace">
          {/* Left pane: Schema builder + Format options */}
          <section className="rd-pane" aria-label={t("schemaTitle")}>
            <div className="rd-pane-header">
              <div className="rd-pane-title-wrap">
                <span className="rd-pane-title">{t("schemaTitle")}</span>
                <span className="rd-badge">
                  {t("fieldCountBadge", {
                    count: fields.length,
                    max: RANDOM_DATA_LIMITS.MAX_FIELD_COUNT,
                  })}
                </span>
              </div>
              <div className="rd-pane-actions">
                <button
                  type="button"
                  className="rd-btn rd-btn--sm"
                  disabled={fields.length >= RANDOM_DATA_LIMITS.MAX_FIELD_COUNT}
                  onClick={handleAddField}
                >
                  <Plus size={13} aria-hidden="true" />
                  <span>{t("actionAddField")}</span>
                </button>
              </div>
            </div>

            <div className="rd-field-list">
              {fields.map((field, index) => {
                const isExpanded = Boolean(expandedFieldIds[field.id]);
                const uniqueDisabled = field.type === "boolean";

                return (
                  <div key={field.id} className="rd-field-card">
                    <div className="rd-field-row">
                      <input
                        type="text"
                        value={field.name}
                        onChange={(e) =>
                          handleUpdateField(field.id, { name: e.target.value })
                        }
                        placeholder={t("fieldNamePlaceholder")}
                        aria-label={t("fieldNameAria")}
                        spellCheck={false}
                        autoComplete="off"
                        maxLength={RANDOM_DATA_LIMITS.MAX_FIELD_NAME_LENGTH}
                        className="rd-field-name-input"
                      />

                      <select
                        value={field.type}
                        onChange={(e) =>
                          handleUpdateField(field.id, {
                            type: e.target.value as FieldType,
                          })
                        }
                        aria-label={t("fieldTypeAria")}
                        className="rd-field-type-select"
                      >
                        <optgroup label={t("groupBasic")}>
                          {FIELD_TYPE_GROUPS.basic.map((ft) => (
                            <option key={ft} value={ft}>
                              {t(fieldTypeToI18nKey(ft))}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label={t("groupBusiness")}>
                          {FIELD_TYPE_GROUPS.business.map((ft) => (
                            <option key={ft} value={ft}>
                              {t(fieldTypeToI18nKey(ft))}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label={t("groupNetwork")}>
                          {FIELD_TYPE_GROUPS.network.map((ft) => (
                            <option key={ft} value={ft}>
                              {t(fieldTypeToI18nKey(ft))}
                            </option>
                          ))}
                        </optgroup>
                      </select>

                      <div className="rd-field-row-actions">
                        <button
                          type="button"
                          className={`rd-btn rd-btn--ghost rd-btn--icon${
                            isExpanded ? " rd-btn--active" : ""
                          }`}
                          title={t("actionExpandOpts")}
                          aria-label={t("actionExpandOpts")}
                          aria-expanded={isExpanded}
                          onClick={() => toggleFieldExpand(field.id)}
                        >
                          {isExpanded ? (
                            <ChevronDown size={13} aria-hidden="true" />
                          ) : (
                            <SlidersHorizontal size={13} aria-hidden="true" />
                          )}
                        </button>
                        <button
                          type="button"
                          className="rd-btn rd-btn--ghost rd-btn--icon"
                          title={t("actionMoveUp")}
                          aria-label={t("actionMoveUp")}
                          disabled={index === 0}
                          onClick={() => handleMoveField(index, -1)}
                        >
                          <ArrowUp size={13} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="rd-btn rd-btn--ghost rd-btn--icon"
                          title={t("actionMoveDown")}
                          aria-label={t("actionMoveDown")}
                          disabled={index === fields.length - 1}
                          onClick={() => handleMoveField(index, 1)}
                        >
                          <ArrowDown size={13} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="rd-btn rd-btn--ghost rd-btn--icon"
                          title={t("actionDuplicate")}
                          aria-label={t("actionDuplicate")}
                          disabled={
                            fields.length >= RANDOM_DATA_LIMITS.MAX_FIELD_COUNT
                          }
                          onClick={() => handleDuplicateField(index)}
                        >
                          <CopyPlus size={13} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="rd-btn rd-btn--ghost rd-btn--icon"
                          title={t("actionRemove")}
                          aria-label={t("actionRemove")}
                          disabled={fields.length <= 1}
                          onClick={() => handleRemoveField(field.id)}
                        >
                          <Trash2 size={13} aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="rd-field-opts">
                        {/* Type-specific parameters */}
                        {field.type === "sequence" && (
                          <>
                            <label className="rd-opt-item">
                              <span>{t("optStart")}</span>
                              <input
                                type="number"
                                value={field.sequenceStart ?? 1}
                                onChange={(e) =>
                                  handleUpdateField(field.id, {
                                    sequenceStart: Number(e.target.value),
                                  })
                                }
                                className="rd-opt-input rd-opt-input--num"
                              />
                            </label>
                            <label className="rd-opt-item">
                              <span>{t("optStep")}</span>
                              <input
                                type="number"
                                value={field.sequenceStep ?? 1}
                                onChange={(e) =>
                                  handleUpdateField(field.id, {
                                    sequenceStep: Number(e.target.value),
                                  })
                                }
                                className="rd-opt-input rd-opt-input--num"
                              />
                            </label>
                          </>
                        )}

                        {(field.type === "integer" || field.type === "float") && (
                          <>
                            <label className="rd-opt-item">
                              <span>{t("optMin")}</span>
                              <input
                                type="number"
                                step={field.type === "float" ? "any" : 1}
                                value={field.min ?? 0}
                                onChange={(e) =>
                                  handleUpdateField(field.id, {
                                    min: Number(e.target.value),
                                  })
                                }
                                className="rd-opt-input rd-opt-input--num"
                              />
                            </label>
                            <label className="rd-opt-item">
                              <span>{t("optMax")}</span>
                              <input
                                type="number"
                                step={field.type === "float" ? "any" : 1}
                                value={field.max ?? 1000}
                                onChange={(e) =>
                                  handleUpdateField(field.id, {
                                    max: Number(e.target.value),
                                  })
                                }
                                className="rd-opt-input rd-opt-input--num"
                              />
                            </label>
                            {field.type === "float" && (
                              <label className="rd-opt-item">
                                <span>{t("optPrecision")}</span>
                                <input
                                  type="number"
                                  min={RANDOM_DATA_LIMITS.MIN_PRECISION}
                                  max={RANDOM_DATA_LIMITS.MAX_PRECISION}
                                  value={field.precision ?? 2}
                                  onChange={(e) =>
                                    handleUpdateField(field.id, {
                                      precision: Number(e.target.value),
                                    })
                                  }
                                  className="rd-opt-input rd-opt-input--num"
                                />
                              </label>
                            )}
                          </>
                        )}

                        {field.type === "boolean" && (
                          <label className="rd-opt-item">
                            <span>{t("optTrueRatio")}</span>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={field.trueRatio ?? 50}
                              onChange={(e) =>
                                handleUpdateField(field.id, {
                                  trueRatio: Number(e.target.value),
                                })
                              }
                              className="rd-opt-input rd-opt-input--num"
                            />
                          </label>
                        )}

                        {field.type === "enum" && (
                          <label className="rd-opt-item rd-opt-item--full">
                            <span>{t("optEnumValues")}</span>
                            <input
                              type="text"
                              value={field.enumValues ?? ""}
                              onChange={(e) =>
                                handleUpdateField(field.id, {
                                  enumValues: e.target.value,
                                })
                              }
                              spellCheck={false}
                              className="rd-opt-input rd-opt-input--wide"
                            />
                          </label>
                        )}

                        {(field.type === "date" || field.type === "datetime") && (
                          <>
                            <label className="rd-opt-item">
                              <span>{t("optDateStart")}</span>
                              <input
                                type="date"
                                value={field.dateStart ?? "2024-01-01"}
                                onChange={(e) =>
                                  handleUpdateField(field.id, {
                                    dateStart: e.target.value,
                                  })
                                }
                                className="rd-opt-input rd-opt-input--date"
                              />
                            </label>
                            <label className="rd-opt-item">
                              <span>{t("optDateEnd")}</span>
                              <input
                                type="date"
                                value={field.dateEnd ?? "2026-12-31"}
                                onChange={(e) =>
                                  handleUpdateField(field.id, {
                                    dateEnd: e.target.value,
                                  })
                                }
                                className="rd-opt-input rd-opt-input--date"
                              />
                            </label>
                            <label className="rd-opt-item">
                              <span>{t("optDateFormat")}</span>
                              <select
                                value={
                                  field.dateFormat ??
                                  (field.type === "date" ? "date" : "iso8601")
                                }
                                onChange={(e) =>
                                  handleUpdateField(field.id, {
                                    dateFormat: e.target.value as DateOutputFormat,
                                  })
                                }
                                className="rd-opt-select"
                              >
                                {DATE_OUTPUT_FORMATS.map((df) => (
                                  <option key={df} value={df}>
                                    {df === "date"
                                      ? t("optDateFmtDate")
                                      : df === "iso8601"
                                        ? t("optDateFmtIso")
                                        : df === "datetime"
                                          ? t("optDateFmtDatetime")
                                          : df === "unix-s"
                                            ? t("optDateFmtUnixS")
                                            : t("optDateFmtUnixMs")}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </>
                        )}

                        {field.type === "template" && (
                          <label className="rd-opt-item rd-opt-item--full">
                            <span>{t("optTemplate")}</span>
                            <input
                              type="text"
                              value={field.template ?? ""}
                              onChange={(e) =>
                                handleUpdateField(field.id, {
                                  template: e.target.value,
                                })
                              }
                              maxLength={RANDOM_DATA_LIMITS.MAX_TEMPLATE_LENGTH}
                              spellCheck={false}
                              className="rd-opt-input rd-opt-input--wide"
                            />
                          </label>
                        )}

                        {field.type === "text" && (
                          <>
                            <label className="rd-opt-item">
                              <span>{t("optTextUnit")}</span>
                              <select
                                value={field.textUnit ?? "words"}
                                onChange={(e) =>
                                  handleUpdateField(field.id, {
                                    textUnit: e.target.value as TextUnit,
                                    textMin: 1,
                                    textMax:
                                      e.target.value === "words"
                                        ? 6
                                        : e.target.value === "sentence"
                                          ? 3
                                          : 2,
                                  })
                                }
                                className="rd-opt-select"
                              >
                                {TEXT_UNITS.map((u) => (
                                  <option key={u} value={u}>
                                    {u === "words"
                                      ? t("optTextWords")
                                      : u === "sentence"
                                        ? t("optTextSentence")
                                        : t("optTextParagraph")}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="rd-opt-item">
                              <span>{t("optMin")}</span>
                              <input
                                type="number"
                                min={1}
                                value={field.textMin ?? 3}
                                onChange={(e) =>
                                  handleUpdateField(field.id, {
                                    textMin: Number(e.target.value),
                                  })
                                }
                                className="rd-opt-input rd-opt-input--num"
                              />
                            </label>
                            <label className="rd-opt-item">
                              <span>{t("optMax")}</span>
                              <input
                                type="number"
                                min={1}
                                value={field.textMax ?? 6}
                                onChange={(e) =>
                                  handleUpdateField(field.id, {
                                    textMax: Number(e.target.value),
                                  })
                                }
                                className="rd-opt-input rd-opt-input--num"
                              />
                            </label>
                          </>
                        )}

                        {field.type === "ipv4" && (
                          <label className="rd-opt-item">
                            <span>{t("optIpv4Mode")}</span>
                            <select
                              value={field.ipv4Mode ?? "rfc5737"}
                              onChange={(e) =>
                                handleUpdateField(field.id, {
                                  ipv4Mode: e.target.value as Ipv4Mode,
                                })
                              }
                              className="rd-opt-select"
                            >
                              {IPV4_MODES.map((m) => (
                                <option key={m} value={m}>
                                  {m === "rfc5737"
                                    ? t("optIpv4Rfc5737")
                                    : m === "private"
                                      ? t("optIpv4Private")
                                      : t("optIpv4Unicast")}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}

                        {/* Common nullable & unique controls */}
                        <label className="rd-opt-item">
                          <span>{t("optNullRate")}</span>
                          <input
                            type="number"
                            min={RANDOM_DATA_LIMITS.MIN_NULL_RATE}
                            max={RANDOM_DATA_LIMITS.MAX_NULL_RATE}
                            value={field.nullRate ?? 0}
                            onChange={(e) =>
                              handleUpdateField(field.id, {
                                nullRate: Number(e.target.value),
                              })
                            }
                            className="rd-opt-input rd-opt-input--num"
                          />
                        </label>

                        <label
                          className={`rd-checkbox-label${
                            uniqueDisabled ? " is-disabled" : ""
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={!uniqueDisabled && Boolean(field.unique)}
                            disabled={uniqueDisabled}
                            onChange={(e) =>
                              handleUpdateField(field.id, {
                                unique: e.target.checked,
                              })
                            }
                          />
                          <span>{t("optUnique")}</span>
                        </label>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Format-specific lightweight options */}
            {outputFormat !== "jsonl" && (
              <div className="rd-format-footer">
                <span className="rd-format-footer-label">
                  {t("formatOptsTitle")}
                </span>

                {outputFormat === "json" && (
                  <label className="rd-checkbox-label">
                    <input
                      type="checkbox"
                      checked={formatOptions.json.pretty}
                      onChange={(e) => {
                        const next: FormatOptions = {
                          ...formatOptions,
                          json: { pretty: e.target.checked },
                        };
                        setFormatOptions(next);
                        applyFormatChange(outputFormat, next);
                      }}
                    />
                    <span>
                      {formatOptions.json.pretty
                        ? t("jsonPretty")
                        : t("jsonCompact")}
                    </span>
                  </label>
                )}

                {outputFormat === "csv" && (
                  <>
                    <label className="rd-checkbox-label">
                      <input
                        type="checkbox"
                        checked={formatOptions.csv.includeHeader}
                        onChange={(e) => {
                          const next: FormatOptions = {
                            ...formatOptions,
                            csv: {
                              ...formatOptions.csv,
                              includeHeader: e.target.checked,
                            },
                          };
                          setFormatOptions(next);
                          applyFormatChange(outputFormat, next);
                        }}
                      />
                      <span>{t("csvHeader")}</span>
                    </label>

                    <label className="rd-opt-item">
                      <span>{t("csvDelimiter")}</span>
                      <select
                        value={formatOptions.csv.delimiter}
                        onChange={(e) => {
                          const next: FormatOptions = {
                            ...formatOptions,
                            csv: {
                              ...formatOptions.csv,
                              delimiter: e.target.value as CsvDelimiter,
                            },
                          };
                          setFormatOptions(next);
                          applyFormatChange(outputFormat, next);
                        }}
                        className="rd-opt-select"
                      >
                        {CSV_DELIMITERS.map((d) => (
                          <option key={d} value={d}>
                            {d === ","
                              ? t("csvComma")
                              : d === "\t"
                                ? t("csvTab")
                                : t("csvSemicolon")}
                          </option>
                        ))}
                      </select>
                    </label>
                  </>
                )}

                {outputFormat === "sql" && (
                  <>
                    <label className="rd-opt-item">
                      <span>{t("sqlTableName")}</span>
                      <input
                        type="text"
                        value={formatOptions.sql.tableName}
                        onChange={(e) => {
                          const next: FormatOptions = {
                            ...formatOptions,
                            sql: {
                              ...formatOptions.sql,
                              tableName: e.target.value,
                            },
                          };
                          setFormatOptions(next);
                          applyFormatChange(outputFormat, next);
                        }}
                        spellCheck={false}
                        maxLength={RANDOM_DATA_LIMITS.MAX_SQL_TABLE_NAME_LENGTH}
                        className="rd-opt-input"
                        style={{ width: 120 }}
                      />
                    </label>

                    <label className="rd-opt-item">
                      <span>{t("sqlQuoteStyle")}</span>
                      <select
                        value={formatOptions.sql.quoteStyle}
                        onChange={(e) => {
                          const next: FormatOptions = {
                            ...formatOptions,
                            sql: {
                              ...formatOptions.sql,
                              quoteStyle: e.target.value as SqlQuoteStyle,
                            },
                          };
                          setFormatOptions(next);
                          applyFormatChange(outputFormat, next);
                        }}
                        className="rd-opt-select"
                      >
                        {SQL_QUOTE_STYLES.map((qs) => (
                          <option key={qs} value={qs}>
                            {qs === "ansi"
                              ? t("sqlQuoteAnsi")
                              : qs === "mysql"
                                ? t("sqlQuoteMysql")
                                : t("sqlQuoteNone")}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="rd-opt-item">
                      <span>{t("sqlBatchSize")}</span>
                      <select
                        value={formatOptions.sql.batchSize}
                        onChange={(e) => {
                          const next: FormatOptions = {
                            ...formatOptions,
                            sql: {
                              ...formatOptions.sql,
                              batchSize: Number(e.target.value) as SqlBatchSize,
                            },
                          };
                          setFormatOptions(next);
                          applyFormatChange(outputFormat, next);
                        }}
                        className="rd-opt-select"
                      >
                        {SQL_BATCH_SIZES.map((bs) => (
                          <option key={bs} value={bs}>
                            {bs}
                          </option>
                        ))}
                      </select>
                    </label>
                  </>
                )}
              </div>
            )}
          </section>

          {/* Right pane: Read-only output preview & export */}
          <section className="rd-pane" aria-label={t("viewGroupAria")}>
            <div className="rd-pane-header">
              <div className="rd-pane-title-wrap">
                <div
                  className="rd-segmented"
                  role="radiogroup"
                  aria-label={t("viewGroupAria")}
                >
                  {VIEW_MODES.map((vm, idx) => {
                    const active = viewMode === vm;
                    return (
                      <button
                        key={vm}
                        ref={(el) => {
                          viewBtnRefs.current[idx] = el;
                        }}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        tabIndex={active ? 0 : -1}
                        className={`rd-segmented-btn${active ? " is-active" : ""}`}
                        onClick={() => setViewMode(vm)}
                        onKeyDown={(e) => handleViewKeyDown(e, idx)}
                      >
                        {vm === "source" ? (
                          <Code2 size={13} aria-hidden="true" />
                        ) : (
                          <Table2 size={13} aria-hidden="true" />
                        )}
                        <span>
                          {vm === "source" ? t("viewSource") : t("viewTable")}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rd-pane-actions">
                {viewMode === "source" && (
                  <button
                    type="button"
                    className={`rd-btn rd-btn--sm${
                      softWrap ? " rd-btn--active" : ""
                    }`}
                    aria-pressed={softWrap}
                    onClick={() => setSoftWrap((v) => !v)}
                  >
                    <WrapText size={13} aria-hidden="true" />
                    <span>{t("actionSoftWrap")}</span>
                  </button>
                )}

                <button
                  type="button"
                  className="rd-btn rd-btn--sm"
                  disabled={!hasValidOutput}
                  onClick={handleCopyResult}
                >
                  {copied ? (
                    <Check size={13} aria-hidden="true" />
                  ) : (
                    <Copy size={13} aria-hidden="true" />
                  )}
                  <span>{copied ? t("actionCopied") : t("actionCopy")}</span>
                </button>

                <button
                  type="button"
                  className="rd-btn rd-btn--sm"
                  disabled={!hasValidOutput}
                  onClick={handleExportFile}
                >
                  <Download size={13} aria-hidden="true" />
                  <span>{t("actionExport", { ext: exportMeta.extension })}</span>
                </button>
              </div>
            </div>

            <div className="rd-output-body">
              {!outcome || !outcome.ok ? (
                <div className="rd-empty">
                  <ChevronRight size={20} aria-hidden="true" />
                  <div className="rd-empty-title">{t("emptyTitle")}</div>
                  <p className="rd-empty-hint">{t("emptyHint")}</p>
                  <div className="rd-empty-notice">{t("devOnlyNotice")}</div>
                </div>
              ) : viewMode === "source" ? (
                <>
                  {sourcePreview.truncated && (
                    <div className="rd-truncate-bar" role="status">
                      <AlertTriangle size={13} aria-hidden="true" />
                      <span>
                        {t("previewTruncatedSource", {
                          shown: sourcePreview.shownRows,
                          total: outcome.rows.length,
                          limitKb: RANDOM_DATA_LIMITS.PREVIEW_MAX_BYTES / 1024,
                        })}
                      </span>
                    </div>
                  )}
                  <div className="rd-source-scroll">
                    <pre
                      className={`rd-source-pre${softWrap ? " is-wrapped" : ""}`}
                    >
                      {sourcePreview.text}
                    </pre>
                  </div>
                </>
              ) : (
                <>
                  {tablePreview.truncated && (
                    <div className="rd-truncate-bar" role="status">
                      <AlertTriangle size={13} aria-hidden="true" />
                      <span>
                        {t("previewTruncatedTable", {
                          shown: tablePreview.rows.length,
                          total: outcome.rows.length,
                        })}
                      </span>
                    </div>
                  )}
                  <div className="rd-table-scroll">
                    <table className="rd-table">
                      <thead>
                        <tr>
                          <th scope="col">#</th>
                          {outcome.columns.map((col) => (
                            <th key={col} scope="col">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {tablePreview.rows.map((row, rIdx) => (
                          <tr key={rIdx}>
                            <td className="rd-cell-idx">{rIdx + 1}</td>
                            {outcome.columns.map((col) => {
                              const val = row[col];
                              if (val === null || val === undefined) {
                                return (
                                  <td key={col} className="rd-cell-null">
                                    null
                                  </td>
                                );
                              }
                              if (typeof val === "boolean") {
                                return (
                                  <td key={col} className="rd-cell-bool">
                                    {val ? "true" : "false"}
                                  </td>
                                );
                              }
                              if (typeof val === "number") {
                                return (
                                  <td key={col} className="rd-cell-num">
                                    {val}
                                  </td>
                                );
                              }
                              return (
                                <td key={col} title={String(val)}>
                                  {String(val)}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </section>
        </div>
      </div>
    </ToolPageLayout>
  );
}
