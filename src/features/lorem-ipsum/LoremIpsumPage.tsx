/**
 * @file T-53 Lorem Ipsum Generator page component (FEAT-T-53).
 *
 * Security & architecture compliance:
 * - Pure local in-memory execution via `src/utils/loremIpsum/` with self-hosted static corpora.
 * - Zero network requests, zero console logging, zero browser storage persistence,
 *   zero dynamic evaluation or raw HTML injection (HTML `<p>` mode renders plain text source).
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
  Check,
  Copy,
  Download,
  Eraser,
  RefreshCw,
  ShieldCheck,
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
  LOREM_LANGUAGES,
  LOREM_LENGTH_PRESETS,
  LOREM_LIMITS,
  LOREM_OUTPUT_FORMATS,
  LOREM_UNITS,
  buildLoremExportMeta,
  createFreshSeedToken,
  generateLoremIpsum,
  getDefaultCountForUnit,
  getMaxCountForUnit,
  type LoremLanguage,
  type LoremLengthPreset,
  type LoremOutputFormat,
  type LoremUnit,
} from "../../utils/loremIpsum/index.ts";
import { errorCodeToI18nKey, useLoremIpsumTranslation } from "./i18n";
import "./lorem-ipsum.css";

const UNIT_PRESET_COUNTS: Record<LoremUnit, readonly number[]> = {
  paragraphs: [1, 3, 5, 10],
  sentences: [3, 5, 10, 20],
  words: [10, 50, 100, 250],
};

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

function handleRovingRadioKeyDown<T extends string>(
  e: KeyboardEvent<HTMLButtonElement>,
  options: readonly T[],
  current: T,
  onSelect: (next: T) => void,
) {
  const idx = options.indexOf(current);
  if (idx < 0) return;
  if (e.key === "ArrowRight" || e.key === "ArrowDown") {
    e.preventDefault();
    onSelect(options[(idx + 1) % options.length]);
  } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
    e.preventDefault();
    onSelect(options[(idx - 1 + options.length) % options.length]);
  } else if (e.key === "Home") {
    e.preventDefault();
    onSelect(options[0]);
  } else if (e.key === "End") {
    e.preventDefault();
    onSelect(options[options.length - 1]);
  }
}

export default function LoremIpsumPage() {
  const { resolvedTheme } = useTheme();
  const copy = useCatalogTranslation();
  const { t } = useLoremIpsumTranslation();

  const [unit, setUnit] = useState<LoremUnit>("paragraphs");
  const [countInput, setCountInput] = useState<string>(
    String(LOREM_LIMITS.DEFAULT_PARAGRAPHS),
  );
  const [language, setLanguage] = useState<LoremLanguage>("latin");
  const [outputFormat, setOutputFormat] = useState<LoremOutputFormat>("plain");
  const [startWithLorem, setStartWithLorem] = useState<boolean>(true);
  const [sentenceLength, setSentenceLength] =
    useState<LoremLengthPreset>("medium");
  const [paragraphLength, setParagraphLength] =
    useState<LoremLengthPreset>("medium");
  const [seed, setSeed] = useState<string>("");
  const [isCleared, setIsCleared] = useState<boolean>(false);
  const [wrapLines, setWrapLines] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);

  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  const maxCountForUnit = getMaxCountForUnit(unit);

  const parsedCount = useMemo(() => {
    const trimmed = countInput.trim();
    if (!trimmed) return Number.NaN;
    if (!/^-?\d+$/.test(trimmed)) return Number.NaN;
    return Number(trimmed);
  }, [countInput]);

  const outcome = useMemo(() => {
    if (isCleared) return null;
    return generateLoremIpsum({
      unit,
      count: parsedCount,
      language,
      outputFormat,
      startWithLorem,
      sentenceLength,
      paragraphLength,
      seed,
    });
  }, [
    isCleared,
    unit,
    parsedCount,
    language,
    outputFormat,
    startWithLorem,
    sentenceLength,
    paragraphLength,
    seed,
  ]);

  const handleSelectUnit = useCallback((nextUnit: LoremUnit) => {
    setUnit(nextUnit);
    setCountInput(String(getDefaultCountForUnit(nextUnit)));
    setIsCleared(false);
  }, []);

  const handleCountChange = useCallback((nextValue: string) => {
    setCountInput(nextValue);
    setIsCleared(false);
  }, []);

  const handleSelectLanguage = useCallback((nextLang: LoremLanguage) => {
    setLanguage(nextLang);
    setIsCleared(false);
  }, []);

  const handleSelectFormat = useCallback((nextFormat: LoremOutputFormat) => {
    setOutputFormat(nextFormat);
    setIsCleared(false);
  }, []);

  const handleShuffle = useCallback(() => {
    setSeed(createFreshSeedToken());
    setIsCleared(false);
  }, []);

  const handleClear = useCallback(() => {
    setIsCleared(true);
    setCopied(false);
    toast.info(t("toastCleared"));
  }, [t]);

  // IME-safe Ctrl/Cmd + Enter shortcut to shuffle/regenerate
  useEffect(() => {
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.isComposing || e.keyCode === 229) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        handleShuffle();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleShuffle]);

  const generatedText = outcome?.ok ? outcome.result.text : "";
  const generatedStats = outcome?.ok ? outcome.result.stats : null;
  const errorInfo = outcome && !outcome.ok ? outcome.error : null;

  const handleCopy = useCallback(async () => {
    if (!generatedText) return;
    try {
      await copyTextToClipboard(generatedText);
      setCopied(true);
      toast.success(t("toastCopied"));
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 1800);
    } catch {
      toast.error(t("toastCopyFailed"));
    }
  }, [generatedText, t]);

  const handleExport = useCallback(() => {
    if (!generatedText) return;
    let objectUrl: string | null = null;
    try {
      const meta = buildLoremExportMeta(outputFormat);
      const blob = new Blob([generatedText], { type: meta.mimeType });
      objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = meta.filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      toast.success(t("toastExported", { filename: meta.filename }));
    } catch {
      toast.error(t("toastExportFailed"));
    } finally {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    }
  }, [generatedText, outputFormat, t]);

  const unitLabels: Record<LoremUnit, string> = {
    paragraphs: t("unitParagraphs"),
    sentences: t("unitSentences"),
    words: t("unitWords"),
  };

  const languageLabels: Record<LoremLanguage, string> = {
    latin: t("langLatin"),
    "zh-CN": t("langZh"),
    "en-US": t("langEn"),
  };

  const formatLabels: Record<LoremOutputFormat, string> = {
    plain: t("formatPlain"),
    html: t("formatHtml"),
    markdown: t("formatMarkdown"),
  };

  const lengthLabels: Record<LoremLengthPreset, string> = {
    short: t("lengthShort"),
    medium: t("lengthMedium"),
    long: t("lengthLong"),
  };

  const errorMessage = errorInfo
    ? t(errorCodeToI18nKey(errorInfo.code), {
        min: errorInfo.min ?? LOREM_LIMITS.MIN_COUNT,
        max: errorInfo.max ?? maxCountForUnit,
        limit: errorInfo.limit ?? LOREM_LIMITS.MAX_SEED_LENGTH,
      })
    : null;

  return (
    <ToolPageLayout
      title={copy.tool("lorem-ipsum", "name")}
      description={copy.tool("lorem-ipsum", "description")}
      className="li-page"
    >
      <Toaster position="bottom-right" theme={resolvedTheme} richColors />

      <div className="li-shell">
        {/* Primary single-row compact toolbar (<= 44px) */}
        <div className="li-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          <div className="li-toolbar-group">
            <div
              className="li-segmented"
              role="radiogroup"
              aria-label={t("unitGroupAria")}
            >
              {LOREM_UNITS.map((u) => (
                <button
                  key={u}
                  type="button"
                  role="radio"
                  aria-checked={unit === u}
                  tabIndex={unit === u ? 0 : -1}
                  className="li-seg-btn"
                  onClick={() => handleSelectUnit(u)}
                  onKeyDown={(e) =>
                    handleRovingRadioKeyDown(
                      e,
                      LOREM_UNITS,
                      unit,
                      handleSelectUnit,
                    )
                  }
                >
                  {unitLabels[u]}
                </button>
              ))}
            </div>

            <div className="li-field-inline">
              <label className="li-label" htmlFor="li-count-input">
                {t("countLabel")}
              </label>
              <input
                id="li-count-input"
                type="number"
                inputMode="numeric"
                min={LOREM_LIMITS.MIN_COUNT}
                max={maxCountForUnit}
                step={1}
                value={countInput}
                onChange={(e) => handleCountChange(e.target.value)}
                className="li-number-input"
                aria-label={t("countAria", {
                  min: LOREM_LIMITS.MIN_COUNT,
                  max: maxCountForUnit,
                })}
                aria-invalid={errorInfo?.field === "count" ? "true" : undefined}
              />
              {UNIT_PRESET_COUNTS[unit].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`li-chip${parsedCount === preset && !isCleared ? " is-active" : ""}`}
                  aria-label={t("presetCountAria", { count: preset })}
                  onClick={() => handleCountChange(String(preset))}
                >
                  {preset}
                </button>
              ))}
            </div>

            <span className="li-divider" aria-hidden="true" />

            <div
              className="li-segmented"
              role="radiogroup"
              aria-label={t("languageGroupAria")}
            >
              {LOREM_LANGUAGES.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  role="radio"
                  aria-checked={language === lang}
                  tabIndex={language === lang ? 0 : -1}
                  className="li-seg-btn"
                  onClick={() => handleSelectLanguage(lang)}
                  onKeyDown={(e) =>
                    handleRovingRadioKeyDown(
                      e,
                      LOREM_LANGUAGES,
                      language,
                      handleSelectLanguage,
                    )
                  }
                >
                  {languageLabels[lang]}
                </button>
              ))}
            </div>

            <span className="li-divider" aria-hidden="true" />

            <div
              className="li-segmented"
              role="radiogroup"
              aria-label={t("formatGroupAria")}
            >
              {LOREM_OUTPUT_FORMATS.map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  role="radio"
                  aria-checked={outputFormat === fmt}
                  tabIndex={outputFormat === fmt ? 0 : -1}
                  className="li-seg-btn"
                  onClick={() => handleSelectFormat(fmt)}
                  onKeyDown={(e) =>
                    handleRovingRadioKeyDown(
                      e,
                      LOREM_OUTPUT_FORMATS,
                      outputFormat,
                      handleSelectFormat,
                    )
                  }
                >
                  {formatLabels[fmt]}
                </button>
              ))}
            </div>
          </div>

          <div className="li-toolbar-group">
            <button
              type="button"
              className="li-btn li-btn-primary"
              onClick={handleShuffle}
              title={t("actionRegenerateTitle")}
            >
              <RefreshCw size={14} aria-hidden="true" />
              <span>{t("actionRegenerate")}</span>
            </button>
            <button
              type="button"
              className="li-btn"
              onClick={handleCopy}
              disabled={!generatedText}
            >
              {copied ? (
                <Check size={14} aria-hidden="true" />
              ) : (
                <Copy size={14} aria-hidden="true" />
              )}
              <span>{copied ? t("actionCopied") : t("actionCopy")}</span>
            </button>
            <button
              type="button"
              className="li-btn"
              onClick={handleExport}
              disabled={!generatedText}
            >
              <Download size={14} aria-hidden="true" />
              <span>{t("actionExport")}</span>
            </button>
            <button
              type="button"
              className="li-btn"
              onClick={handleClear}
              disabled={isCleared}
              aria-label={t("actionClear")}
              title={t("actionClear")}
            >
              <Eraser size={14} aria-hidden="true" />
            </button>
            <span className="li-divider" aria-hidden="true" />
            <ToolHelpButton toolId="lorem-ipsum" />
          </div>
        </div>

        {/* Secondary lightweight options bar */}
        <div className="li-subbar">
          <div className="li-subbar-group">
            <label className="li-checkbox">
              <input
                type="checkbox"
                checked={startWithLorem}
                onChange={(e) => {
                  setStartWithLorem(e.target.checked);
                  setIsCleared(false);
                }}
              />
              <span>
                {language === "latin"
                  ? t("startWithLoremLabel")
                  : t("startWithClassicLabel")}
              </span>
            </label>

            {unit !== "words" && (
              <div className="li-field-inline">
                <span className="li-label">{t("sentenceLengthLabel")}</span>
                <div
                  className="li-segmented"
                  role="radiogroup"
                  aria-label={t("sentenceLengthLabel")}
                >
                  {LOREM_LENGTH_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      role="radio"
                      aria-checked={sentenceLength === preset}
                      tabIndex={sentenceLength === preset ? 0 : -1}
                      className="li-seg-btn"
                      onClick={() => {
                        setSentenceLength(preset);
                        setIsCleared(false);
                      }}
                      onKeyDown={(e) =>
                        handleRovingRadioKeyDown(
                          e,
                          LOREM_LENGTH_PRESETS,
                          sentenceLength,
                          (next) => {
                            setSentenceLength(next);
                            setIsCleared(false);
                          },
                        )
                      }
                    >
                      {lengthLabels[preset]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {unit === "paragraphs" && (
              <div className="li-field-inline">
                <span className="li-label">{t("paragraphLengthLabel")}</span>
                <div
                  className="li-segmented"
                  role="radiogroup"
                  aria-label={t("paragraphLengthLabel")}
                >
                  {LOREM_LENGTH_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      role="radio"
                      aria-checked={paragraphLength === preset}
                      tabIndex={paragraphLength === preset ? 0 : -1}
                      className="li-seg-btn"
                      onClick={() => {
                        setParagraphLength(preset);
                        setIsCleared(false);
                      }}
                      onKeyDown={(e) =>
                        handleRovingRadioKeyDown(
                          e,
                          LOREM_LENGTH_PRESETS,
                          paragraphLength,
                          (next) => {
                            setParagraphLength(next);
                            setIsCleared(false);
                          },
                        )
                      }
                    >
                      {lengthLabels[preset]}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="li-subbar-group">
            <div className="li-field-inline">
              <label className="li-label" htmlFor="li-seed-input">
                {t("seedLabel")}
              </label>
              <div className="li-seed-wrap">
                <input
                  id="li-seed-input"
                  type="text"
                  value={seed}
                  onChange={(e) => {
                    setSeed(e.target.value);
                    setIsCleared(false);
                  }}
                  placeholder={t("seedPlaceholder")}
                  aria-label={t("seedAria")}
                  maxLength={LOREM_LIMITS.MAX_SEED_LENGTH + 8}
                  className="li-seed-input"
                />
                {seed && (
                  <button
                    type="button"
                    className="li-seed-clear"
                    onClick={() => {
                      setSeed("");
                      setIsCleared(false);
                    }}
                    title={t("seedClearTitle")}
                    aria-label={t("seedClearTitle")}
                  >
                    <X size={12} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Validation error banner */}
        {errorMessage && (
          <div className="li-error-banner" role="alert">
            <AlertCircle size={15} aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Main output card */}
        <section className="li-output-card" aria-label={t("outputTitle")}>
          <div className="li-output-header">
            <div className="li-output-meta">
              <span className="li-output-title">{t("outputTitle")}</span>
              {generatedStats && (
                <>
                  <span className="li-stat-badge">
                    {t("statParagraphs", { count: generatedStats.paragraphs })}
                  </span>
                  {generatedStats.sentences > 0 && (
                    <span className="li-stat-badge">
                      {t("statSentences", { count: generatedStats.sentences })}
                    </span>
                  )}
                  <span className="li-stat-badge">
                    {t("statWords", { count: generatedStats.words })}
                  </span>
                  <span className="li-stat-badge">
                    {t("statChars", { count: generatedStats.characters })}
                  </span>
                  <span className="li-stat-badge">
                    {formatByteSize(generatedStats.bytes)}
                  </span>
                </>
              )}
            </div>

            <div className="li-output-actions">
              <button
                type="button"
                className="li-btn"
                onClick={() => setWrapLines((prev) => !prev)}
                aria-pressed={wrapLines}
              >
                <WrapText size={13} aria-hidden="true" />
                <span>
                  {wrapLines ? t("actionWrapOn") : t("actionWrapOff")}
                </span>
              </button>
            </div>
          </div>

          {isCleared ? (
            <div className="li-empty-state">
              <div className="li-empty-title">{t("emptyStateTitle")}</div>
              <div className="li-empty-hint">{t("emptyStateHint")}</div>
            </div>
          ) : errorMessage ? (
            <div className="li-empty-state">
              <div className="li-empty-title">{errorMessage}</div>
            </div>
          ) : (
            <textarea
              readOnly
              value={generatedText}
              aria-label={t("outputTitle")}
              spellCheck={false}
              className={`li-output-area${outputFormat !== "plain" ? " is-code" : ""}${wrapLines ? "" : " is-nowrap"}`}
            />
          )}
        </section>

        <div className="li-footer-note">
          <ShieldCheck size={13} aria-hidden="true" />
          <span>{t("localNotice")}</span>
        </div>
      </div>
    </ToolPageLayout>
  );
}
