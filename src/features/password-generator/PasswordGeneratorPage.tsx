/**
 * @file T-09 Password Generator page component (FEAT-T-09).
 *
 * Security & architecture compliance:
 * - Pure local in-memory execution via `src/utils/passwordGenerator/` (Web Crypto CSPRNG only).
 * - Zero network requests, zero console logging, zero browser persistence
 *   (no browser storage writes).
 * - Content-First layout: no large visual hero heading, single-row compact toolbar (<= 44px),
 *   roving-tabIndex radiogroup, fixed font-weight 400 controls for 0px shift,
 *   tabular-nums alignment, scrollbar-gutter: stable, and right-aligned ToolHelpButton.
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
  Check,
  Copy,
  Download,
  Eraser,
  Eye,
  EyeOff,
  KeyRound,
  Palette,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import { copyTextToClipboard } from "../../utils/browser/clipboard";
import {
  DEFAULT_PASSPHRASE_CONFIG,
  DEFAULT_PIN_CONFIG,
  DEFAULT_RANDOM_CONFIG,
  DEFAULT_SYMBOL_CHARS,
  PASSPHRASE_WORDLIST,
  PASSWORD_GENERATOR_LIMITS,
  PASSWORD_MODES,
  buildExportFileMeta,
  checkCsprngCapability,
  evaluatePasswordStrength,
  formatBatchOutput,
  generatePasswords,
  resolveRandomCharPools,
  type BatchOutputFormat,
  type GeneratePasswordsOutcome,
  type PassphraseSeparator,
  type PasswordMode,
  type StrengthLevel,
} from "../../utils/passwordGenerator/index.ts";
import {
  errorCodeToI18nKey,
  strengthLevelToI18nKey,
  usePasswordGeneratorTranslation,
} from "./i18n";
import "./password-generator.css";

const COUNT_PRESETS = [1, 5, 10, 20] as const;
const RANDOM_LENGTH_PRESETS = [12, 16, 24, 32] as const;
const PASSPHRASE_WORD_PRESETS = [4, 6, 8] as const;
const PIN_LENGTH_PRESETS = [4, 6, 8] as const;

function strengthSegmentCount(level: StrengthLevel): number {
  switch (level) {
    case "very-weak":
      return 1;
    case "weak":
      return 2;
    case "fair":
      return 3;
    case "strong":
      return 4;
    case "very-strong":
      return 5;
  }
}

function strengthSegmentClass(level: StrengthLevel): string {
  switch (level) {
    case "very-weak":
      return "is-error";
    case "weak":
      return "is-warning";
    case "fair":
      return "is-info";
    case "strong":
    case "very-strong":
      return "is-success";
  }
}

function strengthBadgeClass(level: StrengthLevel): string {
  switch (level) {
    case "very-weak":
      return "pg-badge--error";
    case "weak":
      return "pg-badge--warning";
    case "fair":
      return "pg-badge--info";
    case "strong":
    case "very-strong":
      return "pg-badge--success";
  }
}

function renderTintedPassword(password: string) {
  return Array.from(password).map((ch, idx) => {
    if (ch >= "0" && ch <= "9") {
      return (
        <span key={idx} className="pg-char-digit">
          {ch}
        </span>
      );
    }
    if ((ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z")) {
      return <span key={idx}>{ch}</span>;
    }
    return (
      <span key={idx} className="pg-char-symbol">
        {ch}
      </span>
    );
  });
}

export default function PasswordGeneratorPage() {
  const copy = useCatalogTranslation();
  const { t } = usePasswordGeneratorTranslation();
  const { resolvedTheme } = useTheme();

  // Fail-closed capability probe for Web Crypto CSPRNG
  const csprngAvailable = useMemo(() => checkCsprngCapability().available, []);

  // Strictly in-memory state; clean initial state with zero auto-filled fake examples
  const [mode, setMode] = useState<PasswordMode>("random");
  const [countInput, setCountInput] = useState<string>(
    String(PASSWORD_GENERATOR_LIMITS.DEFAULT_BATCH_COUNT),
  );
  const [outputFormat, setOutputFormat] = useState<BatchOutputFormat>("plain");

  // Random password options
  const [randomLength, setRandomLength] = useState<number>(
    DEFAULT_RANDOM_CONFIG.length as number,
  );
  const [uppercase, setUppercase] = useState<boolean>(
    DEFAULT_RANDOM_CONFIG.uppercase,
  );
  const [lowercase, setLowercase] = useState<boolean>(
    DEFAULT_RANDOM_CONFIG.lowercase,
  );
  const [digits, setDigits] = useState<boolean>(DEFAULT_RANDOM_CONFIG.digits);
  const [symbols, setSymbols] = useState<boolean>(
    DEFAULT_RANDOM_CONFIG.symbols,
  );
  const [customSymbols, setCustomSymbols] = useState<string>(
    DEFAULT_RANDOM_CONFIG.customSymbols,
  );
  const [excludeAmbiguous, setExcludeAmbiguous] = useState<boolean>(
    DEFAULT_RANDOM_CONFIG.excludeAmbiguous,
  );
  const [excludeChars, setExcludeChars] = useState<string>(
    DEFAULT_RANDOM_CONFIG.excludeChars,
  );
  const [requireEachSelectedSet, setRequireEachSelectedSet] = useState<boolean>(
    DEFAULT_RANDOM_CONFIG.requireEachSelectedSet,
  );
  const [noDuplicateChars, setNoDuplicateChars] = useState<boolean>(
    DEFAULT_RANDOM_CONFIG.noDuplicateChars,
  );

  // Passphrase options
  const [wordCount, setWordCount] = useState<number>(
    DEFAULT_PASSPHRASE_CONFIG.wordCount as number,
  );
  const [separator, setSeparator] = useState<PassphraseSeparator>(
    DEFAULT_PASSPHRASE_CONFIG.separator,
  );
  const [capitalize, setCapitalize] = useState<boolean>(
    DEFAULT_PASSPHRASE_CONFIG.capitalize,
  );
  const [includeNumber, setIncludeNumber] = useState<boolean>(
    DEFAULT_PASSPHRASE_CONFIG.includeNumber,
  );

  // PIN options
  const [pinLength, setPinLength] = useState<number>(
    DEFAULT_PIN_CONFIG.length as number,
  );
  const [noDuplicateDigits, setNoDuplicateDigits] = useState<boolean>(
    DEFAULT_PIN_CONFIG.noDuplicateDigits,
  );

  // View toggles
  const [maskPasswords, setMaskPasswords] = useState<boolean>(false);
  const [highlightChars, setHighlightChars] = useState<boolean>(true);

  // Generation outcome & UI feedback
  const [outcome, setOutcome] = useState<GeneratePasswordsOutcome | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const modeBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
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

  // Invalidate displayed passwords immediately whenever any generation config changes
  const invalidateOutcome = useCallback(() => {
    setOutcome(null);
    setCopiedIndex(null);
  }, []);

  const handleGenerate = useCallback(() => {
    setCopiedIndex(null);
    const result = generatePasswords({
      mode,
      count: countInput,
      random: {
        length: randomLength,
        uppercase,
        lowercase,
        digits,
        symbols,
        customSymbols,
        excludeAmbiguous,
        excludeChars,
        requireEachSelectedSet,
        noDuplicateChars,
      },
      passphrase: {
        wordCount,
        separator,
        capitalize,
        includeNumber,
      },
      pin: {
        length: pinLength,
        noDuplicateDigits,
      },
    });
    setOutcome(result);
  }, [
    capitalize,
    countInput,
    customSymbols,
    digits,
    excludeAmbiguous,
    excludeChars,
    includeNumber,
    lowercase,
    mode,
    noDuplicateChars,
    noDuplicateDigits,
    pinLength,
    randomLength,
    requireEachSelectedSet,
    separator,
    symbols,
    uppercase,
    wordCount,
  ]);

  // Clear button is disabled ONLY in the completely clean initial default state
  const isCleanInitialState = useMemo(() => {
    if (outcome !== null) return false;
    if (mode !== "random") return false;
    if (countInput !== String(PASSWORD_GENERATOR_LIMITS.DEFAULT_BATCH_COUNT))
      return false;
    if (outputFormat !== "plain") return false;
    if (randomLength !== DEFAULT_RANDOM_CONFIG.length) return false;
    if (uppercase !== DEFAULT_RANDOM_CONFIG.uppercase) return false;
    if (lowercase !== DEFAULT_RANDOM_CONFIG.lowercase) return false;
    if (digits !== DEFAULT_RANDOM_CONFIG.digits) return false;
    if (symbols !== DEFAULT_RANDOM_CONFIG.symbols) return false;
    if (customSymbols !== DEFAULT_RANDOM_CONFIG.customSymbols) return false;
    if (excludeAmbiguous !== DEFAULT_RANDOM_CONFIG.excludeAmbiguous)
      return false;
    if (excludeChars !== DEFAULT_RANDOM_CONFIG.excludeChars) return false;
    if (requireEachSelectedSet !== DEFAULT_RANDOM_CONFIG.requireEachSelectedSet)
      return false;
    if (noDuplicateChars !== DEFAULT_RANDOM_CONFIG.noDuplicateChars)
      return false;
    if (wordCount !== DEFAULT_PASSPHRASE_CONFIG.wordCount) return false;
    if (separator !== DEFAULT_PASSPHRASE_CONFIG.separator) return false;
    if (capitalize !== DEFAULT_PASSPHRASE_CONFIG.capitalize) return false;
    if (includeNumber !== DEFAULT_PASSPHRASE_CONFIG.includeNumber) return false;
    if (pinLength !== DEFAULT_PIN_CONFIG.length) return false;
    if (noDuplicateDigits !== DEFAULT_PIN_CONFIG.noDuplicateDigits)
      return false;
    if (maskPasswords) return false;
    return true;
  }, [
    capitalize,
    countInput,
    customSymbols,
    digits,
    excludeAmbiguous,
    excludeChars,
    includeNumber,
    lowercase,
    maskPasswords,
    mode,
    noDuplicateChars,
    noDuplicateDigits,
    outcome,
    outputFormat,
    pinLength,
    randomLength,
    requireEachSelectedSet,
    separator,
    symbols,
    uppercase,
    wordCount,
  ]);

  const handleClear = useCallback(() => {
    setMode("random");
    setCountInput(String(PASSWORD_GENERATOR_LIMITS.DEFAULT_BATCH_COUNT));
    setOutputFormat("plain");
    setRandomLength(DEFAULT_RANDOM_CONFIG.length as number);
    setUppercase(DEFAULT_RANDOM_CONFIG.uppercase);
    setLowercase(DEFAULT_RANDOM_CONFIG.lowercase);
    setDigits(DEFAULT_RANDOM_CONFIG.digits);
    setSymbols(DEFAULT_RANDOM_CONFIG.symbols);
    setCustomSymbols(DEFAULT_RANDOM_CONFIG.customSymbols);
    setExcludeAmbiguous(DEFAULT_RANDOM_CONFIG.excludeAmbiguous);
    setExcludeChars(DEFAULT_RANDOM_CONFIG.excludeChars);
    setRequireEachSelectedSet(DEFAULT_RANDOM_CONFIG.requireEachSelectedSet);
    setNoDuplicateChars(DEFAULT_RANDOM_CONFIG.noDuplicateChars);
    setWordCount(DEFAULT_PASSPHRASE_CONFIG.wordCount as number);
    setSeparator(DEFAULT_PASSPHRASE_CONFIG.separator);
    setCapitalize(DEFAULT_PASSPHRASE_CONFIG.capitalize);
    setIncludeNumber(DEFAULT_PASSPHRASE_CONFIG.includeNumber);
    setPinLength(DEFAULT_PIN_CONFIG.length as number);
    setNoDuplicateDigits(DEFAULT_PIN_CONFIG.noDuplicateDigits);
    setMaskPasswords(false);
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
        if (csprngAvailable) {
          handleGenerate();
        }
      }
    },
    [csprngAvailable, handleGenerate],
  );

  // Roving tabIndex keyboard cycling for mode radiogroup
  const handleModeKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
      if (
        e.key !== "ArrowRight" &&
        e.key !== "ArrowDown" &&
        e.key !== "ArrowLeft" &&
        e.key !== "ArrowUp"
      ) {
        return;
      }
      e.preventDefault();
      const delta = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
      const nextIndex =
        (currentIndex + delta + PASSWORD_MODES.length) % PASSWORD_MODES.length;
      const nextMode = PASSWORD_MODES[nextIndex];
      setMode(nextMode);
      invalidateOutcome();
      modeBtnRefs.current[nextIndex]?.focus();
    },
    [invalidateOutcome],
  );

  // Real-time pool size & local theoretical strength estimation
  const livePoolSize = useMemo(() => {
    if (mode === "passphrase") return PASSPHRASE_WORDLIST.length;
    if (mode === "pin") return 10;
    const resolved = resolveRandomCharPools({
      length: randomLength,
      uppercase,
      lowercase,
      digits,
      symbols,
      customSymbols,
      excludeAmbiguous,
      excludeChars,
      requireEachSelectedSet,
      noDuplicateChars,
    });
    return resolved.ok ? resolved.pools.mergedPool.length : 0;
  }, [
    customSymbols,
    digits,
    excludeAmbiguous,
    excludeChars,
    lowercase,
    mode,
    noDuplicateChars,
    randomLength,
    requireEachSelectedSet,
    symbols,
    uppercase,
  ]);

  const liveStrength = useMemo(() => {
    if (mode === "random") {
      return evaluatePasswordStrength({
        mode: "random",
        length: randomLength,
        poolSize: livePoolSize,
        noDuplicateChars,
      });
    }
    if (mode === "passphrase") {
      return evaluatePasswordStrength({
        mode: "passphrase",
        wordCount,
        wordlistSize: PASSPHRASE_WORDLIST.length,
        includeNumber,
      });
    }
    return evaluatePasswordStrength({
      mode: "pin",
      length: pinLength,
      noDuplicateDigits,
    });
  }, [
    includeNumber,
    livePoolSize,
    mode,
    noDuplicateChars,
    noDuplicateDigits,
    pinLength,
    randomLength,
    wordCount,
  ]);

  const validPasswords = useMemo(
    () => (outcome && outcome.ok ? outcome.passwords : []),
    [outcome],
  );

  const formattedBatchText = useMemo(
    () => formatBatchOutput(validPasswords, outputFormat),
    [validPasswords, outputFormat],
  );

  const maskedBatchText = useMemo(() => {
    if (validPasswords.length === 0) return "";
    const maskedItems = validPasswords.map((p) =>
      "•".repeat(Math.min(Math.max(p.length, 8), 24)),
    );
    return formatBatchOutput(maskedItems, outputFormat);
  }, [validPasswords, outputFormat]);

  const exportMeta = useMemo(
    () =>
      validPasswords.length > 0
        ? buildExportFileMeta(
            validPasswords,
            outcome?.ok ? outcome.mode : mode,
            outputFormat,
          )
        : null,
    [mode, outcome, outputFormat, validPasswords],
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
    if (validPasswords.length === 0) return;
    const ok = await copyTextToClipboard(formattedBatchText);
    if (ok) {
      toast.success(t("toastCopiedAll", { count: validPasswords.length }));
    } else {
      toast.error(t("toastCopyFailed"));
    }
  }, [formattedBatchText, t, validPasswords.length]);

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

  const modeTabs: readonly { id: PasswordMode; label: string }[] = [
    { id: "random", label: t("modeRandom") },
    { id: "passphrase", label: t("modePassphrase") },
    { id: "pin", label: t("modePin") },
  ];

  const activeStrength = outcome && outcome.ok ? outcome.strength : liveStrength;
  const filledSegments = strengthSegmentCount(activeStrength.level);
  const segClass = strengthSegmentClass(activeStrength.level);

  const activeModeLabel =
    modeTabs.find((m) => m.id === (outcome?.ok ? outcome.mode : mode))?.label ??
    t("modeRandom");

  return (
    <ToolPageLayout
      title={copy.tool("password-generator", "name")}
      description={copy.tool("password-generator", "description")}
      className="pg-page"
    >
      <Toaster
        position="bottom-right"
        theme={resolvedTheme}
        richColors
        closeButton
      />

      <div className="pg-shell" onKeyDown={handleKeyDown}>
        {/* Single-row compact toolbar (<= 44px desktop) */}
        <div
          className="pg-toolbar"
          role="toolbar"
          aria-label={t("toolLabel")}
        >
          {/* Left: Mode radiogroup with roving tabIndex */}
          <div className="pg-toolbar-group">
            <div
              className="pg-segmented"
              role="radiogroup"
              aria-label={t("toolLabel")}
            >
              {modeTabs.map((tab, idx) => {
                const isSelected = mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      modeBtnRefs.current[idx] = el;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    tabIndex={isSelected ? 0 : -1}
                    className={`pg-segmented-btn${isSelected ? " is-active" : ""}`}
                    onKeyDown={(e) => handleModeKeyDown(e, idx)}
                    onClick={() => {
                      if (tab.id !== mode) {
                        setMode(tab.id);
                        invalidateOutcome();
                      }
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Middle: Batch count presets + input + output format */}
          <div className="pg-toolbar-group">
            <label className="pg-inline-field" htmlFor="pg-count-input">
              <span>{t("countLabel")}</span>
              <input
                id="pg-count-input"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                className="pg-count-input"
                aria-label={t("countAria")}
                value={countInput}
                onChange={(e) => {
                  setCountInput(e.target.value);
                  invalidateOutcome();
                }}
              />
            </label>

            <div
              className="pg-toolbar-group"
              role="group"
              aria-label={t("countLabel")}
            >
              {COUNT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`pg-btn pg-btn--preset pg-tabular${countInput.trim() === String(preset) ? " is-active" : ""}`}
                  onClick={() => {
                    setCountInput(String(preset));
                    invalidateOutcome();
                  }}
                >
                  {preset}
                </button>
              ))}
            </div>

            <span className="pg-toolbar-divider" aria-hidden="true" />

            <select
              className="pg-select"
              aria-label={t("formatLabel")}
              value={outputFormat}
              onChange={(e) =>
                setOutputFormat(e.target.value as BatchOutputFormat)
              }
            >
              <option value="plain">{t("formatPlain")}</option>
              <option value="json">{t("formatJson")}</option>
              <option value="csv">{t("formatCsv")}</option>
            </select>
          </div>

          {/* Right: Generate, Privacy Mask, Clear, Help */}
          <div className="pg-toolbar-group">
            <button
              type="button"
              className="pg-btn pg-btn--primary"
              disabled={!csprngAvailable}
              onClick={handleGenerate}
            >
              <Sparkles size={14} aria-hidden="true" />
              <span>{t("actionGenerate")}</span>
            </button>

            <button
              type="button"
              className={`pg-btn${maskPasswords ? " pg-btn--active" : ""}`}
              aria-pressed={maskPasswords}
              aria-label={t("actionMaskAria")}
              onClick={() => setMaskPasswords((prev) => !prev)}
            >
              {maskPasswords ? (
                <EyeOff size={14} aria-hidden="true" />
              ) : (
                <Eye size={14} aria-hidden="true" />
              )}
              <span>{maskPasswords ? t("actionMaskOn") : t("actionMaskOff")}</span>
            </button>

            <button
              type="button"
              className="pg-btn"
              disabled={isCleanInitialState}
              onClick={handleClear}
            >
              <Eraser size={14} aria-hidden="true" />
              <span>{t("actionClear")}</span>
            </button>

            <ToolHelpButton toolId="password-generator" />
          </div>
        </div>

        {/* Status / Error Banner (zero height when idle) */}
        {!csprngAvailable && (
          <div className="pg-alert-banner" role="alert">
            <AlertCircle size={15} aria-hidden="true" />
            <span className="pg-alert-title">{t("statusErrorTitle")}</span>
            <span>{t("csprngUnavailableBanner")}</span>
          </div>
        )}

        {csprngAvailable && outcome && !outcome.ok && (
          <div className="pg-alert-banner" role="alert">
            <AlertCircle size={15} aria-hidden="true" />
            <span className="pg-alert-title">{t("statusErrorTitle")}</span>
            <span>
              {t(errorCodeToI18nKey(outcome.error.code), {
                min: outcome.error.min,
                max: outcome.error.max,
                required: outcome.error.required,
                available: outcome.error.available,
              })}
            </span>
          </div>
        )}

        {/* Main dual-pane workspace */}
        <div className="pg-workspace">
          {/* Left pane: Parameters + Local Theoretical Strength */}
          <section className="pg-pane" aria-label={t("optionsTitle")}>
            <div className="pg-pane-header">
              <div className="pg-pane-title-group">
                <h2 className="pg-pane-title">{t("optionsTitle")}</h2>
              </div>
              <span className="pg-badge pg-badge--info">
                <ShieldCheck size={12} aria-hidden="true" />
                <span>{t("csprngBadge")}</span>
              </span>
            </div>

            <div className="pg-pane-body">
              {/* Random Password Mode Options */}
              {mode === "random" && (
                <>
                  <div className="pg-section">
                    <div className="pg-label-row">
                      <label
                        className="pg-field-label"
                        htmlFor="pg-random-length"
                      >
                        {t("lengthLabel")}
                      </label>
                      <div className="pg-preset-row">
                        {RANDOM_LENGTH_PRESETS.map((len) => (
                          <button
                            key={len}
                            type="button"
                            className={`pg-btn pg-btn--xs pg-tabular${randomLength === len ? " pg-btn--active" : ""}`}
                            onClick={() => {
                              setRandomLength(len);
                              invalidateOutcome();
                            }}
                          >
                            {len}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="pg-slider-row">
                      <input
                        id="pg-random-length"
                        type="range"
                        className="pg-slider"
                        min={PASSWORD_GENERATOR_LIMITS.MIN_PASSWORD_LENGTH}
                        max={PASSWORD_GENERATOR_LIMITS.MAX_PASSWORD_LENGTH}
                        value={randomLength}
                        onChange={(e) => {
                          setRandomLength(Number(e.target.value));
                          invalidateOutcome();
                        }}
                      />
                      <input
                        type="number"
                        className="pg-count-input"
                        aria-label={t("lengthLabel")}
                        min={PASSWORD_GENERATOR_LIMITS.MIN_PASSWORD_LENGTH}
                        max={PASSWORD_GENERATOR_LIMITS.MAX_PASSWORD_LENGTH}
                        value={randomLength}
                        onChange={(e) => {
                          const n = Number(e.target.value);
                          if (Number.isFinite(n)) {
                            setRandomLength(n);
                            invalidateOutcome();
                          }
                        }}
                      />
                    </div>
                  </div>

                  <div className="pg-section">
                    <div className="pg-label-row">
                      <span className="pg-field-label">{t("charsetTitle")}</span>
                      <span className="pg-badge pg-tabular">
                        {t("poolSizeBadge", { count: livePoolSize })}
                      </span>
                    </div>

                    <div className="pg-charset-grid">
                      <label
                        className={`pg-charset-card${uppercase ? " is-checked" : ""}`}
                      >
                        <span className="pg-charset-left">
                          <input
                            type="checkbox"
                            checked={uppercase}
                            onChange={(e) => {
                              setUppercase(e.target.checked);
                              invalidateOutcome();
                            }}
                          />
                          <span>{t("charsetUppercase")}</span>
                        </span>
                        <span className="pg-charset-sample">A-Z</span>
                      </label>

                      <label
                        className={`pg-charset-card${lowercase ? " is-checked" : ""}`}
                      >
                        <span className="pg-charset-left">
                          <input
                            type="checkbox"
                            checked={lowercase}
                            onChange={(e) => {
                              setLowercase(e.target.checked);
                              invalidateOutcome();
                            }}
                          />
                          <span>{t("charsetLowercase")}</span>
                        </span>
                        <span className="pg-charset-sample">a-z</span>
                      </label>

                      <label
                        className={`pg-charset-card${digits ? " is-checked" : ""}`}
                      >
                        <span className="pg-charset-left">
                          <input
                            type="checkbox"
                            checked={digits}
                            onChange={(e) => {
                              setDigits(e.target.checked);
                              invalidateOutcome();
                            }}
                          />
                          <span>{t("charsetDigits")}</span>
                        </span>
                        <span className="pg-charset-sample">0-9</span>
                      </label>

                      <label
                        className={`pg-charset-card${symbols ? " is-checked" : ""}`}
                      >
                        <span className="pg-charset-left">
                          <input
                            type="checkbox"
                            checked={symbols}
                            onChange={(e) => {
                              setSymbols(e.target.checked);
                              invalidateOutcome();
                            }}
                          />
                          <span>{t("charsetSymbols")}</span>
                        </span>
                        <span className="pg-charset-sample">!@#$</span>
                      </label>
                    </div>
                  </div>

                  <div className="pg-section">
                    <div className="pg-label-row">
                      <label
                        className="pg-field-label"
                        htmlFor="pg-custom-symbols"
                      >
                        {t("customSymbolsLabel")}
                      </label>
                      <button
                        type="button"
                        className="pg-btn pg-btn--ghost pg-btn--xs"
                        disabled={
                          !symbols || customSymbols === DEFAULT_SYMBOL_CHARS
                        }
                        onClick={() => {
                          setCustomSymbols(DEFAULT_SYMBOL_CHARS);
                          invalidateOutcome();
                        }}
                      >
                        <RotateCcw size={11} aria-hidden="true" />
                        <span>{t("actionResetSymbols")}</span>
                      </button>
                    </div>
                    <input
                      id="pg-custom-symbols"
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      disabled={!symbols}
                      className="pg-input pg-mono"
                      placeholder={t("customSymbolsPlaceholder")}
                      value={customSymbols}
                      onChange={(e) => {
                        setCustomSymbols(e.target.value);
                        invalidateOutcome();
                      }}
                    />
                  </div>

                  <div className="pg-section">
                    <label
                      className="pg-field-label"
                      htmlFor="pg-exclude-chars"
                    >
                      {t("excludeCharsLabel")}
                    </label>
                    <input
                      id="pg-exclude-chars"
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      className="pg-input pg-mono"
                      placeholder={t("excludeCharsPlaceholder")}
                      value={excludeChars}
                      onChange={(e) => {
                        setExcludeChars(e.target.value);
                        invalidateOutcome();
                      }}
                    />
                  </div>

                  <div className="pg-section">
                    <span className="pg-field-label">
                      {t("constraintsTitle")}
                    </span>
                    <div className="pg-switch-list">
                      <label className="pg-checkbox-label">
                        <input
                          type="checkbox"
                          checked={requireEachSelectedSet}
                          onChange={(e) => {
                            setRequireEachSelectedSet(e.target.checked);
                            invalidateOutcome();
                          }}
                        />
                        <span>{t("requireEachSetLabel")}</span>
                      </label>

                      <label className="pg-checkbox-label">
                        <input
                          type="checkbox"
                          checked={excludeAmbiguous}
                          onChange={(e) => {
                            setExcludeAmbiguous(e.target.checked);
                            invalidateOutcome();
                          }}
                        />
                        <span>{t("excludeAmbiguousLabel")}</span>
                      </label>

                      <label className="pg-checkbox-label">
                        <input
                          type="checkbox"
                          checked={noDuplicateChars}
                          onChange={(e) => {
                            setNoDuplicateChars(e.target.checked);
                            invalidateOutcome();
                          }}
                        />
                        <span>{t("noDuplicateCharsLabel")}</span>
                      </label>
                    </div>
                  </div>
                </>
              )}

              {/* Passphrase Mode Options */}
              {mode === "passphrase" && (
                <>
                  <div className="pg-section">
                    <div className="pg-label-row">
                      <label
                        className="pg-field-label"
                        htmlFor="pg-word-count"
                      >
                        {t("wordCountLabel")}
                      </label>
                      <div className="pg-preset-row">
                        {PASSPHRASE_WORD_PRESETS.map((w) => (
                          <button
                            key={w}
                            type="button"
                            className={`pg-btn pg-btn--xs pg-tabular${wordCount === w ? " pg-btn--active" : ""}`}
                            onClick={() => {
                              setWordCount(w);
                              invalidateOutcome();
                            }}
                          >
                            {w}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="pg-slider-row">
                      <input
                        id="pg-word-count"
                        type="range"
                        className="pg-slider"
                        min={PASSWORD_GENERATOR_LIMITS.MIN_PASSPHRASE_WORDS}
                        max={PASSWORD_GENERATOR_LIMITS.MAX_PASSPHRASE_WORDS}
                        value={wordCount}
                        onChange={(e) => {
                          setWordCount(Number(e.target.value));
                          invalidateOutcome();
                        }}
                      />
                      <input
                        type="number"
                        className="pg-count-input"
                        aria-label={t("wordCountLabel")}
                        min={PASSWORD_GENERATOR_LIMITS.MIN_PASSPHRASE_WORDS}
                        max={PASSWORD_GENERATOR_LIMITS.MAX_PASSPHRASE_WORDS}
                        value={wordCount}
                        onChange={(e) => {
                          const n = Number(e.target.value);
                          if (Number.isFinite(n)) {
                            setWordCount(n);
                            invalidateOutcome();
                          }
                        }}
                      />
                    </div>
                  </div>

                  <div className="pg-section">
                    <div className="pg-label-row">
                      <label
                        className="pg-field-label"
                        htmlFor="pg-separator-select"
                      >
                        {t("separatorLabel")}
                      </label>
                      <span className="pg-badge pg-tabular">
                        {t("wordlistSizeBadge", {
                          count: PASSPHRASE_WORDLIST.length,
                        })}
                      </span>
                    </div>
                    <select
                      id="pg-separator-select"
                      className="pg-select"
                      value={separator}
                      onChange={(e) => {
                        setSeparator(e.target.value as PassphraseSeparator);
                        invalidateOutcome();
                      }}
                    >
                      <option value="-">{t("sepHyphen")}</option>
                      <option value="_">{t("sepUnderscore")}</option>
                      <option value=".">{t("sepDot")}</option>
                      <option value=" ">{t("sepSpace")}</option>
                      <option value="">{t("sepNone")}</option>
                    </select>
                  </div>

                  <div className="pg-section">
                    <div className="pg-switch-list">
                      <label className="pg-checkbox-label">
                        <input
                          type="checkbox"
                          checked={capitalize}
                          onChange={(e) => {
                            setCapitalize(e.target.checked);
                            invalidateOutcome();
                          }}
                        />
                        <span>{t("capitalizeLabel")}</span>
                      </label>

                      <label className="pg-checkbox-label">
                        <input
                          type="checkbox"
                          checked={includeNumber}
                          onChange={(e) => {
                            setIncludeNumber(e.target.checked);
                            invalidateOutcome();
                          }}
                        />
                        <span>{t("includeNumberLabel")}</span>
                      </label>
                    </div>
                  </div>
                </>
              )}

              {/* PIN Mode Options */}
              {mode === "pin" && (
                <>
                  <div className="pg-section">
                    <div className="pg-label-row">
                      <label
                        className="pg-field-label"
                        htmlFor="pg-pin-length"
                      >
                        {t("pinLengthLabel")}
                      </label>
                      <div className="pg-preset-row">
                        {PIN_LENGTH_PRESETS.map((len) => (
                          <button
                            key={len}
                            type="button"
                            className={`pg-btn pg-btn--xs pg-tabular${pinLength === len ? " pg-btn--active" : ""}`}
                            onClick={() => {
                              setPinLength(len);
                              invalidateOutcome();
                            }}
                          >
                            {len}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="pg-slider-row">
                      <input
                        id="pg-pin-length"
                        type="range"
                        className="pg-slider"
                        min={PASSWORD_GENERATOR_LIMITS.MIN_PIN_LENGTH}
                        max={
                          noDuplicateDigits
                            ? PASSWORD_GENERATOR_LIMITS.MAX_UNIQUE_PIN_LENGTH
                            : PASSWORD_GENERATOR_LIMITS.MAX_PIN_LENGTH
                        }
                        value={pinLength}
                        onChange={(e) => {
                          setPinLength(Number(e.target.value));
                          invalidateOutcome();
                        }}
                      />
                      <input
                        type="number"
                        className="pg-count-input"
                        aria-label={t("pinLengthLabel")}
                        min={PASSWORD_GENERATOR_LIMITS.MIN_PIN_LENGTH}
                        max={PASSWORD_GENERATOR_LIMITS.MAX_PIN_LENGTH}
                        value={pinLength}
                        onChange={(e) => {
                          const n = Number(e.target.value);
                          if (Number.isFinite(n)) {
                            setPinLength(n);
                            invalidateOutcome();
                          }
                        }}
                      />
                    </div>
                  </div>

                  <div className="pg-section">
                    <label className="pg-checkbox-label">
                      <input
                        type="checkbox"
                        checked={noDuplicateDigits}
                        onChange={(e) => {
                          setNoDuplicateDigits(e.target.checked);
                          invalidateOutcome();
                        }}
                      />
                      <span>{t("noDuplicateDigitsLabel")}</span>
                    </label>
                  </div>
                </>
              )}

              {/* Local Theoretical Strength & Entropy Indicator */}
              <div className="pg-strength-card">
                <div className="pg-label-row">
                  <span className="pg-field-label">{t("strengthTitle")}</span>
                  <div className="pg-toolbar-group">
                    <span
                      className={`pg-badge ${strengthBadgeClass(activeStrength.level)}`}
                    >
                      {t(strengthLevelToI18nKey(activeStrength.level))}
                    </span>
                    <span className="pg-badge pg-tabular">
                      {t("strengthBits", {
                        bits: activeStrength.entropyBits.toFixed(1),
                      })}
                    </span>
                  </div>
                </div>

                <div className="pg-strength-bars" aria-hidden="true">
                  {[0, 1, 2, 3, 4].map((idx) => (
                    <span
                      key={idx}
                      className={`pg-strength-seg${idx < filledSegments ? ` ${segClass}` : ""}`}
                    />
                  ))}
                </div>

                <div className="pg-strength-meta pg-tabular">
                  <span>
                    {mode === "passphrase"
                      ? t("wordlistSizeBadge", {
                          count: activeStrength.poolSize,
                        })
                      : t("poolSizeBadge", { count: activeStrength.poolSize })}
                  </span>
                  <span>
                    {t("strengthSpace", {
                      exp: activeStrength.combinationsLog10.toFixed(1),
                    })}
                  </span>
                </div>

                {activeStrength.lowEntropyWarning && (
                  <div className="pg-strength-warning" role="status">
                    <AlertTriangle size={14} aria-hidden="true" />
                    <span>{t("strengthLowWarning")}</span>
                  </div>
                )}

                <p className="pg-strength-note">{t("strengthLocalNote")}</p>
              </div>
            </div>
          </section>

          {/* Right pane: Read-only Password Output Area */}
          <section
            className="pg-pane pg-pane--output"
            aria-label={t("outputTitle")}
          >
            <div className="pg-pane-header">
              <div className="pg-pane-title-group">
                <h2 className="pg-pane-title">{t("outputTitle")}</h2>
                <span className="pg-badge">{activeModeLabel}</span>
                {validPasswords.length > 0 && (
                  <>
                    <span className="pg-badge pg-tabular">
                      {validPasswords.length === 1
                        ? t("outputCountSingle")
                        : t("outputCount", { count: validPasswords.length })}
                    </span>
                    <span
                      className={`pg-badge pg-tabular ${strengthBadgeClass(activeStrength.level)}`}
                    >
                      {t("strengthBits", {
                        bits: activeStrength.entropyBits.toFixed(1),
                      })}
                    </span>
                  </>
                )}
              </div>

              <div className="pg-toolbar-group">
                {outputFormat === "plain" && (
                  <button
                    type="button"
                    className={`pg-btn pg-btn--sm${highlightChars ? " pg-btn--active" : ""}`}
                    aria-pressed={highlightChars}
                    aria-label={t("actionHighlightAria")}
                    onClick={() => setHighlightChars((prev) => !prev)}
                  >
                    <Palette size={13} aria-hidden="true" />
                    <span>{t("actionHighlight")}</span>
                  </button>
                )}

                <button
                  type="button"
                  className="pg-btn pg-btn--sm"
                  disabled={validPasswords.length === 0}
                  onClick={handleCopyAll}
                >
                  <Copy size={13} aria-hidden="true" />
                  <span>{t("actionCopyAll")}</span>
                </button>

                <button
                  type="button"
                  className="pg-btn pg-btn--sm"
                  disabled={!exportMeta}
                  onClick={handleExportFile}
                >
                  <Download size={13} aria-hidden="true" />
                  <span>
                    {t("actionExport", {
                      ext: exportMeta ? exportMeta.extension : ".txt",
                    })}
                  </span>
                </button>
              </div>
            </div>

            {maskPasswords && validPasswords.length > 0 && (
              <div className="pg-masked-banner">{t("outputMaskedNotice")}</div>
            )}

            <div className="pg-output-body">
              {validPasswords.length === 0 ? (
                <div className="pg-empty-state">
                  <KeyRound size={24} aria-hidden="true" />
                  <p className="pg-empty-title">{t("outputEmptyTitle")}</p>
                  <p className="pg-empty-hint">{t("outputEmptyHint")}</p>
                </div>
              ) : outputFormat === "plain" ? (
                <ol className="pg-list">
                  {validPasswords.map((pwd, idx) => (
                    <li key={idx} className="pg-row">
                      <span className="pg-row-index pg-tabular">{idx + 1}</span>
                      <span className="pg-row-value pg-mono">
                        {maskPasswords ? (
                          <span className="pg-char-masked">
                            {"•".repeat(Math.min(Math.max(pwd.length, 8), 24))}
                          </span>
                        ) : highlightChars ? (
                          renderTintedPassword(pwd)
                        ) : (
                          pwd
                        )}
                      </span>
                      <button
                        type="button"
                        className="pg-btn pg-btn--ghost pg-btn--xs"
                        onClick={() => handleCopySingle(pwd, idx)}
                      >
                        {copiedIndex === idx ? (
                          <Check size={12} aria-hidden="true" />
                        ) : (
                          <Copy size={12} aria-hidden="true" />
                        )}
                        <span>
                          {copiedIndex === idx
                            ? t("actionCopied")
                            : t("actionCopy")}
                        </span>
                      </button>
                    </li>
                  ))}
                </ol>
              ) : (
                <textarea
                  readOnly
                  className="pg-output-textarea"
                  aria-label={t("outputTitle")}
                  value={maskPasswords ? maskedBatchText : formattedBatchText}
                />
              )}
            </div>

            <div className="pg-output-footer">{t("outputFooterPrivacy")}</div>
          </section>
        </div>
      </div>
    </ToolPageLayout>
  );
}
