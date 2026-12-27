/**
 * @file T-08 UUID / Random ID Generator page component (FEAT-T-08).
 *
 * Security & architecture compliance:
 * - Pure local in-memory execution via `src/utils/idGenerator/` (Web Crypto CSPRNG only).
 * - Zero network requests, zero console logging, zero browser persistence
 *   (no browser storage writes).
 * - Content-First layout: no large visual hero heading, single-row compact toolbar (<= 44px),
 *   fixed font-weight controls for 0px shift, tabular-nums, scrollbar-gutter: stable,
 *   and right-aligned ToolHelpButton.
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
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eraser,
  Fingerprint,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import { copyTextToClipboard } from "../../utils/browser/clipboard";
import {
  CUSTOM_ALPHABET_PRESETS,
  ID_GENERATOR_LIMITS,
  NANOID_DEFAULT_ALPHABET,
  buildExportFileMeta,
  checkCsprngCapability,
  formatBatchOutput,
  generateIds,
  inspectId,
  type BatchOutputFormat,
  type CustomAlphabetPreset,
  type GenerateIdsOutcome,
  type IdType,
  type UuidCase,
  type UuidWrapper,
} from "../../utils/idGenerator/index.ts";
import { errorCodeToI18nKey, useUuidGeneratorTranslation } from "./i18n";
import "./uuid-generator.css";

const COUNT_PRESETS = [1, 5, 10, 50] as const;
const MAX_INTERACTIVE_ROWS = 200;

export default function IdGeneratorPage() {
  const copy = useCatalogTranslation();
  const { t } = useUuidGeneratorTranslation();
  const { resolvedTheme } = useTheme();

  // Capability probe (fail-closed when Web Crypto CSPRNG is absent).
  const csprngAvailable = useMemo(() => checkCsprngCapability().available, []);

  // Strictly in-memory state; initial state is clean/empty (SRS-05: default UUID v4, count 1, empty list).
  const [idType, setIdType] = useState<IdType>("uuid-v4");
  const [countInput, setCountInput] = useState<string>(
    String(ID_GENERATOR_LIMITS.DEFAULT_BATCH_COUNT),
  );
  const [outputFormat, setOutputFormat] = useState<BatchOutputFormat>("plain");

  // UUID v4 / v7 options
  const [uuidCase, setUuidCase] = useState<UuidCase>("lower");
  const [uuidHyphens, setUuidHyphens] = useState<boolean>(true);
  const [uuidWrapper, setUuidWrapper] = useState<UuidWrapper>("none");

  // UUID v7 & ULID monotonic option
  const [monotonic, setMonotonic] = useState<boolean>(true);

  // NanoID & Custom options
  const [nanoidLength, setNanoidLength] = useState<number>(
    ID_GENERATOR_LIMITS.DEFAULT_NANOID_LENGTH,
  );
  const [nanoidAlphabet, setNanoidAlphabet] = useState<string>(
    NANOID_DEFAULT_ALPHABET,
  );
  const [customLength, setCustomLength] = useState<number>(
    ID_GENERATOR_LIMITS.DEFAULT_CUSTOM_LENGTH,
  );
  const [alphabetPreset, setAlphabetPreset] =
    useState<CustomAlphabetPreset>("alphanumeric");
  const [customAlphabet, setCustomAlphabet] = useState<string>(
    CUSTOM_ALPHABET_PRESETS.alphanumeric,
  );
  const [prefix, setPrefix] = useState<string>("");
  const [suffix, setSuffix] = useState<string>("");

  // Inspector state
  const [inspectInput, setInspectInput] = useState<string>("");

  // Generation outcome & UI feedback
  const [outcome, setOutcome] = useState<GenerateIdsOutcome | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRevokesRef = useRef<Map<ReturnType<typeof setTimeout>, string>>(
    new Map(),
  );

  useEffect(() => {
    const revokes = pendingRevokesRef.current;
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      for (const [timerId, url] of revokes.entries()) {
        clearTimeout(timerId);
        URL.revokeObjectURL(url);
      }
      revokes.clear();
    };
  }, []);

  // Invalidate old results whenever configuration changes (SRS-05 result invalidation).
  const invalidateOutcome = useCallback(() => {
    setOutcome(null);
    setCopiedIndex(null);
  }, []);

  const handleGenerate = useCallback(() => {
    setCopiedIndex(null);
    const result = generateIds({
      type: idType,
      count: countInput,
      uuidCase,
      uuidHyphens,
      uuidWrapper,
      monotonic,
      length: idType === "nanoid" ? nanoidLength : customLength,
      alphabetPreset,
      customAlphabet: idType === "nanoid" ? nanoidAlphabet : customAlphabet,
      prefix: idType === "custom" ? prefix : "",
      suffix: idType === "custom" ? suffix : "",
    });
    setOutcome(result);
  }, [
    alphabetPreset,
    countInput,
    customAlphabet,
    customLength,
    idType,
    monotonic,
    nanoidAlphabet,
    nanoidLength,
    prefix,
    suffix,
    uuidCase,
    uuidHyphens,
    uuidWrapper,
  ]);

  const handleClear = useCallback(() => {
    setCountInput(String(ID_GENERATOR_LIMITS.DEFAULT_BATCH_COUNT));
    setOutputFormat("plain");
    setUuidCase("lower");
    setUuidHyphens(true);
    setUuidWrapper("none");
    setMonotonic(true);
    setNanoidLength(ID_GENERATOR_LIMITS.DEFAULT_NANOID_LENGTH);
    setNanoidAlphabet(NANOID_DEFAULT_ALPHABET);
    setCustomLength(ID_GENERATOR_LIMITS.DEFAULT_CUSTOM_LENGTH);
    setAlphabetPreset("alphanumeric");
    setCustomAlphabet(CUSTOM_ALPHABET_PRESETS.alphanumeric);
    setPrefix("");
    setSuffix("");
    setInspectInput("");
    setOutcome(null);
    setCopiedIndex(null);
    toast.success(t("toastCleared"));
  }, [t]);

  // IME-safe Ctrl/Cmd + Enter shortcut
  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (e.nativeEvent.isComposing) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        handleGenerate();
      }
    },
    [handleGenerate],
  );

  const validIds = useMemo(
    () => (outcome && outcome.ok ? outcome.ids : []),
    [outcome],
  );

  const formattedBatchText = useMemo(
    () => formatBatchOutput(validIds, outputFormat),
    [validIds, outputFormat],
  );

  const exportMeta = useMemo(
    () =>
      validIds.length > 0
        ? buildExportFileMeta(validIds, outcome?.ok ? outcome.type : idType, outputFormat)
        : null,
    [validIds, outcome, idType, outputFormat],
  );

  const handleCopySingle = useCallback(
    async (value: string, index: number) => {
      const ok = await copyTextToClipboard(value);
      if (ok) {
        setCopiedIndex(index);
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => setCopiedIndex(null), 1500);
        toast.success(t("toastCopiedItem"));
      } else {
        toast.error(t("toastCopyFailed"));
      }
    },
    [t],
  );

  const handleCopyAll = useCallback(async () => {
    if (validIds.length === 0) return;
    const ok = await copyTextToClipboard(formattedBatchText);
    if (ok) {
      toast.success(t("toastCopiedAll", { count: validIds.length }));
    } else {
      toast.error(t("toastCopyFailed"));
    }
  }, [formattedBatchText, t, validIds.length]);

  const handleExportFile = useCallback(() => {
    if (!exportMeta) return;
    try {
      if (
        typeof URL === "undefined" ||
        typeof URL.createObjectURL !== "function"
      ) {
        throw new Error("Blob URL unavailable");
      }
      const blob = new Blob([exportMeta.content], {
        type: exportMeta.mimeType,
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = exportMeta.filename;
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
      toast.success(t("toastDownloaded", { filename: exportMeta.filename }));
    } catch {
      toast.error(t("toastDownloadFailed"));
    }
  }, [exportMeta, t]);

  const inspectResult = useMemo(() => inspectId(inspectInput), [inspectInput]);

  const activeAlphabetUniqueCount = useMemo(() => {
    const raw =
      idType === "nanoid"
        ? nanoidAlphabet
        : alphabetPreset === "custom"
          ? customAlphabet
          : CUSTOM_ALPHABET_PRESETS[alphabetPreset];
    return new Set(Array.from(raw)).size;
  }, [alphabetPreset, customAlphabet, idType, nanoidAlphabet]);

  const typeTabs: readonly { id: IdType; label: string }[] = [
    { id: "uuid-v4", label: t("typeUuidV4") },
    { id: "uuid-v7", label: t("typeUuidV7") },
    { id: "ulid", label: t("typeUlid") },
    { id: "nanoid", label: t("typeNanoid") },
    { id: "custom", label: t("typeCustom") },
  ];

  const canInspectGenerated =
    outcome?.ok &&
    (outcome.type === "uuid-v4" ||
      outcome.type === "uuid-v7" ||
      outcome.type === "ulid");

  const useInteractiveList =
    outputFormat === "plain" && validIds.length <= MAX_INTERACTIVE_ROWS;

  return (
    <ToolPageLayout
      title={copy.tool("uuid-generator", "name")}
      description={copy.tool("uuid-generator", "description")}
      className="ug-page"
    >
      <Toaster
        position="bottom-right"
        theme={resolvedTheme}
        richColors
        closeButton
      />

      <div className="ug-shell" onKeyDown={handleKeyDown}>
        {/* Single-row compact toolbar (<= 44px desktop) */}
        <div
          className="ug-toolbar"
          role="toolbar"
          aria-label={t("toolLabel")}
        >
          {/* Left: ID type segmented switch */}
          <div className="ug-toolbar-group">
            <div className="ug-segmented" role="tablist" aria-label={t("toolLabel")}>
              {typeTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={idType === tab.id}
                  className={`ug-segmented-btn${idType === tab.id ? " is-active" : ""}`}
                  onClick={() => {
                    if (tab.id !== idType) {
                      setIdType(tab.id);
                      invalidateOutcome();
                    }
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Middle: Count presets + input + output format */}
          <div className="ug-toolbar-group">
            <label className="ug-inline-field" htmlFor="ug-count-input">
              <span>{t("countLabel")}</span>
              <input
                id="ug-count-input"
                type="text"
                inputMode="numeric"
                className="ug-count-input"
                aria-label={t("countAria")}
                value={countInput}
                onChange={(e) => {
                  setCountInput(e.target.value);
                  invalidateOutcome();
                }}
              />
            </label>

            <div className="ug-toolbar-group" role="group" aria-label={t("countLabel")}>
              {COUNT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`ug-btn ug-btn--preset ug-tabular${countInput.trim() === String(preset) ? " is-active" : ""}`}
                  onClick={() => {
                    setCountInput(String(preset));
                    invalidateOutcome();
                  }}
                >
                  {preset}
                </button>
              ))}
            </div>

            <span className="ug-toolbar-divider" aria-hidden="true" />

            <select
              className="ug-select"
              aria-label={t("formatLabel")}
              value={outputFormat}
              onChange={(e) =>
                setOutputFormat(e.target.value as BatchOutputFormat)
              }
            >
              <option value="plain">{t("formatPlain")}</option>
              <option value="json">{t("formatJson")}</option>
              <option value="csv">{t("formatCsv")}</option>
              <option value="comma-single">{t("formatCommaSingle")}</option>
              <option value="comma-double">{t("formatCommaDouble")}</option>
            </select>
          </div>

          {/* Right: Generate, Clear, Help */}
          <div className="ug-toolbar-group">
            <button
              type="button"
              className="ug-btn ug-btn--primary"
              disabled={!csprngAvailable}
              onClick={handleGenerate}
            >
              <Sparkles size={14} aria-hidden="true" />
              <span>{t("actionGenerate")}</span>
            </button>

            <button
              type="button"
              className="ug-btn"
              onClick={handleClear}
            >
              <Eraser size={14} aria-hidden="true" />
              <span>{t("actionClear")}</span>
            </button>

            <ToolHelpButton toolId="uuid-generator" />
          </div>
        </div>

        {/* CSPRNG capability missing or generation error banner */}
        {!csprngAvailable && (
          <div className="ug-feedback-bar" role="alert">
            <div className="ug-feedback-main">
              <AlertCircle size={15} aria-hidden="true" />
              <span className="ug-feedback-title">{t("statusErrorTitle")}</span>
              <span>{t("csprngUnavailableBanner")}</span>
            </div>
          </div>
        )}

        {csprngAvailable && outcome && !outcome.ok && (
          <div className="ug-feedback-bar" role="alert">
            <div className="ug-feedback-main">
              <AlertCircle size={15} aria-hidden="true" />
              <span className="ug-feedback-title">{t("statusErrorTitle")}</span>
              <span>
                {t(errorCodeToI18nKey(outcome.error.code), {
                  min: outcome.error.min,
                  max: outcome.error.max,
                })}
              </span>
            </div>
          </div>
        )}

        {/* Main dual-pane workspace */}
        <div className="ug-workspace">
          {/* Left column: Parameters + ID Inspector */}
          <div className="ug-left-col">
            <section className="ug-pane" aria-label={t("optionsTitle")}>
              <div className="ug-pane-header">
                <div className="ug-pane-title-group">
                  <h2 className="ug-pane-title">{t("optionsTitle")}</h2>
                </div>
                <span className="ug-badge ug-badge--info">
                  <ShieldCheck size={12} aria-hidden="true" />
                  <span>{t("csprngBadge")}</span>
                </span>
              </div>

              <div className="ug-pane-body">
                {/* UUID v4 & UUID v7 formatting controls */}
                {(idType === "uuid-v4" || idType === "uuid-v7") && (
                  <>
                    <div className="ug-option-row">
                      <span className="ug-field-label">
                        {t("uuidCaseLabel")}
                      </span>
                      <div className="ug-segmented">
                        <button
                          type="button"
                          className={`ug-segmented-btn${uuidCase === "lower" ? " is-active" : ""}`}
                          onClick={() => {
                            setUuidCase("lower");
                            invalidateOutcome();
                          }}
                        >
                          {t("uuidCaseLower")}
                        </button>
                        <button
                          type="button"
                          className={`ug-segmented-btn${uuidCase === "upper" ? " is-active" : ""}`}
                          onClick={() => {
                            setUuidCase("upper");
                            invalidateOutcome();
                          }}
                        >
                          {t("uuidCaseUpper")}
                        </button>
                      </div>
                    </div>

                    <div className="ug-option-row">
                      <span className="ug-field-label">
                        {t("uuidHyphensLabel")}
                      </span>
                      <div className="ug-segmented">
                        <button
                          type="button"
                          className={`ug-segmented-btn${uuidHyphens ? " is-active" : ""}`}
                          onClick={() => {
                            setUuidHyphens(true);
                            invalidateOutcome();
                          }}
                        >
                          {t("uuidHyphensOn")}
                        </button>
                        <button
                          type="button"
                          className={`ug-segmented-btn${!uuidHyphens ? " is-active" : ""}`}
                          onClick={() => {
                            setUuidHyphens(false);
                            invalidateOutcome();
                          }}
                        >
                          {t("uuidHyphensOff")}
                        </button>
                      </div>
                    </div>

                    <div className="ug-option-row">
                      <span className="ug-field-label">
                        {t("uuidWrapperLabel")}
                      </span>
                      <div className="ug-segmented">
                        {(
                          [
                            ["none", t("uuidWrapperNone")],
                            ["urn", t("uuidWrapperUrn")],
                            ["braces", t("uuidWrapperBraces")],
                          ] as const
                        ).map(([val, label]) => (
                          <button
                            key={val}
                            type="button"
                            className={`ug-segmented-btn${uuidWrapper === val ? " is-active" : ""}`}
                            onClick={() => {
                              setUuidWrapper(val);
                              invalidateOutcome();
                            }}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {/* UUID v7 & ULID monotonic option */}
                {(idType === "uuid-v7" || idType === "ulid") && (
                  <div className="ug-option-col">
                    <label className="ug-checkbox-label">
                      <input
                        type="checkbox"
                        checked={monotonic}
                        onChange={(e) => {
                          setMonotonic(e.target.checked);
                          invalidateOutcome();
                        }}
                      />
                      <span>{t("monotonicLabel")}</span>
                    </label>
                    <p className="ug-hint">{t("monotonicHint")}</p>
                    {idType === "ulid" && (
                      <p className="ug-hint">{t("ulidSpecNote")}</p>
                    )}
                  </div>
                )}

                {/* NanoID options */}
                {idType === "nanoid" && (
                  <>
                    <div className="ug-option-col">
                      <div className="ug-label-row">
                        <label
                          className="ug-field-label"
                          htmlFor="ug-nanoid-len"
                        >
                          {t("lengthLabel")}
                        </label>
                        <span className="ug-badge ug-tabular">
                          {nanoidLength}
                        </span>
                      </div>
                      <div className="ug-slider-row">
                        <input
                          id="ug-nanoid-len"
                          type="range"
                          className="ug-slider"
                          min={ID_GENERATOR_LIMITS.MIN_ID_LENGTH}
                          max={ID_GENERATOR_LIMITS.MAX_ID_LENGTH}
                          value={nanoidLength}
                          onChange={(e) => {
                            setNanoidLength(Number(e.target.value));
                            invalidateOutcome();
                          }}
                        />
                        <input
                          type="number"
                          className="ug-count-input"
                          min={ID_GENERATOR_LIMITS.MIN_ID_LENGTH}
                          max={ID_GENERATOR_LIMITS.MAX_ID_LENGTH}
                          value={nanoidLength}
                          onChange={(e) => {
                            const n = Number(e.target.value);
                            if (Number.isFinite(n)) {
                              setNanoidLength(n);
                              invalidateOutcome();
                            }
                          }}
                        />
                      </div>
                    </div>

                    <div className="ug-option-col">
                      <div className="ug-label-row">
                        <label
                          className="ug-field-label"
                          htmlFor="ug-nanoid-alphabet"
                        >
                          {t("alphabetLabel")}
                        </label>
                        <div className="ug-toolbar-group">
                          <span className="ug-badge ug-tabular">
                            {t("alphabetUniqueCount", {
                              count: activeAlphabetUniqueCount,
                            })}
                          </span>
                          <button
                            type="button"
                            className="ug-btn ug-btn--ghost ug-btn--xs"
                            onClick={() => {
                              setNanoidAlphabet(NANOID_DEFAULT_ALPHABET);
                              invalidateOutcome();
                            }}
                          >
                            <RotateCcw size={12} aria-hidden="true" />
                            <span>{t("actionResetAlphabet")}</span>
                          </button>
                        </div>
                      </div>
                      <input
                        id="ug-nanoid-alphabet"
                        type="text"
                        className="ug-input ug-mono"
                        placeholder={t("alphabetPlaceholder")}
                        value={nanoidAlphabet}
                        onChange={(e) => {
                          setNanoidAlphabet(e.target.value);
                          invalidateOutcome();
                        }}
                      />
                    </div>
                  </>
                )}

                {/* Custom Random ID options */}
                {idType === "custom" && (
                  <>
                    <div className="ug-option-col">
                      <div className="ug-label-row">
                        <label
                          className="ug-field-label"
                          htmlFor="ug-custom-len"
                        >
                          {t("lengthLabel")}
                        </label>
                        <span className="ug-badge ug-tabular">
                          {customLength}
                        </span>
                      </div>
                      <div className="ug-slider-row">
                        <input
                          id="ug-custom-len"
                          type="range"
                          className="ug-slider"
                          min={ID_GENERATOR_LIMITS.MIN_ID_LENGTH}
                          max={ID_GENERATOR_LIMITS.MAX_ID_LENGTH}
                          value={customLength}
                          onChange={(e) => {
                            setCustomLength(Number(e.target.value));
                            invalidateOutcome();
                          }}
                        />
                        <input
                          type="number"
                          className="ug-count-input"
                          min={ID_GENERATOR_LIMITS.MIN_ID_LENGTH}
                          max={ID_GENERATOR_LIMITS.MAX_ID_LENGTH}
                          value={customLength}
                          onChange={(e) => {
                            const n = Number(e.target.value);
                            if (Number.isFinite(n)) {
                              setCustomLength(n);
                              invalidateOutcome();
                            }
                          }}
                        />
                      </div>
                    </div>

                    <div className="ug-option-col">
                      <label
                        className="ug-field-label"
                        htmlFor="ug-preset-select"
                      >
                        {t("presetLabel")}
                      </label>
                      <select
                        id="ug-preset-select"
                        className="ug-select"
                        value={alphabetPreset}
                        onChange={(e) => {
                          const next = e.target.value as CustomAlphabetPreset;
                          setAlphabetPreset(next);
                          if (next !== "custom") {
                            setCustomAlphabet(CUSTOM_ALPHABET_PRESETS[next]);
                          }
                          invalidateOutcome();
                        }}
                      >
                        <option value="alphanumeric">
                          {t("presetAlphanumeric")}
                        </option>
                        <option value="hex">{t("presetHex")}</option>
                        <option value="numeric">{t("presetNumeric")}</option>
                        <option value="no-lookalike">
                          {t("presetNoLookalike")}
                        </option>
                        <option value="custom">{t("presetCustom")}</option>
                      </select>
                    </div>

                    <div className="ug-option-col">
                      <div className="ug-label-row">
                        <label
                          className="ug-field-label"
                          htmlFor="ug-custom-alphabet"
                        >
                          {t("alphabetLabel")}
                        </label>
                        <span className="ug-badge ug-tabular">
                          {t("alphabetUniqueCount", {
                            count: activeAlphabetUniqueCount,
                          })}
                        </span>
                      </div>
                      <input
                        id="ug-custom-alphabet"
                        type="text"
                        className="ug-input ug-mono"
                        readOnly={alphabetPreset !== "custom"}
                        placeholder={t("alphabetPlaceholder")}
                        value={
                          alphabetPreset === "custom"
                            ? customAlphabet
                            : CUSTOM_ALPHABET_PRESETS[alphabetPreset]
                        }
                        onChange={(e) => {
                          setCustomAlphabet(e.target.value);
                          invalidateOutcome();
                        }}
                      />
                    </div>

                    <div className="ug-affix-grid">
                      <div className="ug-option-col">
                        <label className="ug-field-label" htmlFor="ug-prefix">
                          {t("prefixLabel")}
                        </label>
                        <input
                          id="ug-prefix"
                          type="text"
                          className="ug-input ug-mono"
                          maxLength={ID_GENERATOR_LIMITS.MAX_AFFIX_LENGTH}
                          placeholder={t("affixPlaceholder")}
                          value={prefix}
                          onChange={(e) => {
                            setPrefix(e.target.value);
                            invalidateOutcome();
                          }}
                        />
                      </div>
                      <div className="ug-option-col">
                        <label className="ug-field-label" htmlFor="ug-suffix">
                          {t("suffixLabel")}
                        </label>
                        <input
                          id="ug-suffix"
                          type="text"
                          className="ug-input ug-mono"
                          maxLength={ID_GENERATOR_LIMITS.MAX_AFFIX_LENGTH}
                          placeholder={t("suffixPlaceholder")}
                          value={suffix}
                          onChange={(e) => {
                            setSuffix(e.target.value);
                            invalidateOutcome();
                          }}
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>
            </section>

            {/* Lightweight UUID / ULID Validator & Inspector */}
            <section className="ug-pane" aria-label={t("inspectorTitle")}>
              <div className="ug-pane-header">
                <div className="ug-pane-title-group">
                  <Search size={14} aria-hidden="true" />
                  <h2 className="ug-pane-title">{t("inspectorTitle")}</h2>
                </div>
                {inspectInput.trim() && (
                  <span
                    className={`ug-badge ${
                      inspectResult.valid
                        ? "ug-badge--valid"
                        : "ug-badge--invalid"
                    }`}
                  >
                    {inspectResult.valid ? (
                      <CheckCircle2 size={12} aria-hidden="true" />
                    ) : (
                      <XCircle size={12} aria-hidden="true" />
                    )}
                    <span>
                      {inspectResult.valid
                        ? t("inspectorValid")
                        : t("inspectorInvalid")}
                    </span>
                  </span>
                )}
              </div>

              <div className="ug-pane-body">
                <div className="ug-inspector-input-row">
                  <input
                    type="text"
                    className="ug-input ug-mono"
                    aria-label={t("inspectorTitle")}
                    placeholder={t("inspectorPlaceholder")}
                    value={inspectInput}
                    onChange={(e) => setInspectInput(e.target.value)}
                  />
                  {inspectInput && (
                    <button
                      type="button"
                      className="ug-btn ug-btn--sm"
                      aria-label={t("actionClear")}
                      onClick={() => setInspectInput("")}
                    >
                      <X size={13} aria-hidden="true" />
                    </button>
                  )}
                </div>

                {!inspectInput.trim() ? (
                  <p className="ug-hint">{t("inspectorEmptyHint")}</p>
                ) : inspectResult.valid ? (
                  <div className="ug-inspector-grid">
                    <span className="ug-inspector-key">
                      {t("inspectorKind")}
                    </span>
                    <span className="ug-inspector-val ug-mono">
                      {inspectResult.kind.toUpperCase()}
                    </span>

                    {inspectResult.version && (
                      <>
                        <span className="ug-inspector-key">
                          {t("inspectorVersion")}
                        </span>
                        <span className="ug-inspector-val">
                          {inspectResult.version}
                        </span>
                      </>
                    )}

                    {inspectResult.variant && (
                      <>
                        <span className="ug-inspector-key">
                          {t("inspectorVariant")}
                        </span>
                        <span className="ug-inspector-val">
                          {inspectResult.variant}
                        </span>
                      </>
                    )}

                    {inspectResult.normalized && (
                      <>
                        <span className="ug-inspector-key">
                          {t("inspectorNormalized")}
                        </span>
                        <span className="ug-inspector-val ug-mono">
                          {inspectResult.normalized}
                        </span>
                      </>
                    )}

                    {inspectResult.timestampIso &&
                      inspectResult.timestampMs !== undefined && (
                        <>
                          <span className="ug-inspector-key">
                            {t("inspectorTimestampUtc")}
                          </span>
                          <span className="ug-inspector-val ug-mono ug-tabular">
                            {inspectResult.timestampIso}
                          </span>

                          <span className="ug-inspector-key">
                            {t("inspectorTimestampLocal")}
                          </span>
                          <span className="ug-inspector-val ug-mono ug-tabular">
                            {new Date(
                              inspectResult.timestampMs,
                            ).toLocaleString()}
                          </span>

                          <span className="ug-inspector-key">
                            {t("inspectorTimestampMs")}
                          </span>
                          <span className="ug-inspector-val ug-mono ug-tabular">
                            {inspectResult.timestampMs}
                          </span>
                        </>
                      )}
                  </div>
                ) : (
                  <p className="ug-hint" style={{ color: "var(--color-danger)" }}>
                    {inspectResult.reasonCode === "ULID_TIMESTAMP_OVERFLOW"
                      ? t("inspectorReasonOverflow")
                      : t("inspectorReasonUnrecognized")}
                  </p>
                )}
              </div>
            </section>
          </div>

          {/* Right column: Read-only results area */}
          <section
            className="ug-pane ug-pane--output"
            aria-label={t("outputTitle")}
          >
            <div className="ug-pane-header">
              <div className="ug-pane-title-group">
                <h2 className="ug-pane-title">{t("outputTitle")}</h2>
                {outcome?.ok && (
                  <>
                    <span className="ug-badge ug-tabular">
                      {outcome.count === 1
                        ? t("outputCountSingle")
                        : t("outputCount", { count: outcome.count })}
                    </span>
                    <span className="ug-badge ug-tabular">
                      {t("outputDuration", { ms: outcome.durationMs })}
                    </span>
                  </>
                )}
              </div>

              <div className="ug-toolbar-group">
                <button
                  type="button"
                  className="ug-btn ug-btn--sm"
                  disabled={validIds.length === 0}
                  onClick={handleCopyAll}
                >
                  <Copy size={13} aria-hidden="true" />
                  <span>{t("actionCopyAll")}</span>
                </button>
                <button
                  type="button"
                  className="ug-btn ug-btn--sm"
                  disabled={!exportMeta}
                  onClick={handleExportFile}
                >
                  <Download size={13} aria-hidden="true" />
                  <span>
                    {t("actionExport", {
                      ext: exportMeta?.extension ?? ".txt",
                    })}
                  </span>
                </button>
              </div>
            </div>

            <div className="ug-output-body">
              {validIds.length === 0 ? (
                <div className="ug-empty-state">
                  <Fingerprint size={28} strokeWidth={1.5} aria-hidden="true" />
                  <p className="ug-empty-title">{t("outputEmptyTitle")}</p>
                  <p className="ug-empty-hint">{t("outputEmptyHint")}</p>
                </div>
              ) : useInteractiveList ? (
                <ol className="ug-id-list">
                  {validIds.map((id, index) => (
                    <li key={`${index}-${id}`} className="ug-id-row">
                      <span className="ug-id-index ug-tabular">
                        {index + 1}
                      </span>
                      <code className="ug-id-value ug-mono">{id}</code>
                      <div className="ug-id-actions">
                        {canInspectGenerated && (
                          <button
                            type="button"
                            className="ug-btn ug-btn--ghost ug-btn--xs"
                            title={t("actionInspect")}
                            onClick={() => setInspectInput(id)}
                          >
                            <Search size={12} aria-hidden="true" />
                          </button>
                        )}
                        <button
                          type="button"
                          className="ug-btn ug-btn--xs"
                          onClick={() => handleCopySingle(id, index)}
                        >
                          {copiedIndex === index ? (
                            <Check size={12} aria-hidden="true" />
                          ) : (
                            <Copy size={12} aria-hidden="true" />
                          )}
                          <span>
                            {copiedIndex === index
                              ? t("actionCopied")
                              : t("actionCopy")}
                          </span>
                        </button>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <>
                  {outputFormat === "plain" &&
                    validIds.length > MAX_INTERACTIVE_ROWS && (
                      <div className="ug-large-notice ug-tabular">
                        {t("outputLargeBatchNotice", {
                          count: validIds.length,
                        })}
                      </div>
                    )}
                  <textarea
                    className="ug-output-textarea"
                    readOnly
                    spellCheck={false}
                    aria-label={t("outputTitle")}
                    value={formattedBatchText}
                  />
                </>
              )}
            </div>

            <div className="ug-output-footer">{t("uniquenessNote")}</div>
          </section>
        </div>
      </div>
    </ToolPageLayout>
  );
}
