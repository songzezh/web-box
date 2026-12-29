/**
 * @file T-44 Random String Generator page component (FEAT-T-44).
 *
 * Security & architecture compliance:
 * - Pure local in-memory execution via `src/utils/randomString/` (Web Crypto CSPRNG only).
 * - Strictly zero non-cryptographic fallback, zero external network requests,
 *   zero console logging, zero browser storage persistence.
 * - Content-First layout: no large visual hero heading, single-row compact toolbar
 *   (<= 44px desktop), roving-tabIndex radiogroup, fixed font-weight 400 controls
 *   for 0px shift, tabular-nums alignment, scrollbar-gutter: stable, and ToolHelpButton.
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
  Loader2,
  Palette,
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
  BATCH_OUTPUT_FORMATS,
  BYTE_ENCODINGS,
  BYTE_LENGTH_PRESETS,
  CHARSET_PRESET_IDS,
  DEFAULT_RANDOM_STRING_REQUEST,
  RANDOM_STRING_LIMITS,
  RANDOM_STRING_MODES,
  buildExportFileMeta,
  checkCsprngCapability,
  evaluateRandomStringEntropy,
  formatBatchOutput,
  generateRandomStringsAsync,
  parsePattern,
  resolveCharsetAlphabet,
  type BatchOutputFormat,
  type ByteEncoding,
  type CharsetPresetId,
  type EntropyLevel,
  type GenerateRandomStringsOutcome,
  type RandomStringMode,
  type RandomStringRequest,
} from "../../utils/randomString/index.ts";
import {
  charsetPresetToI18nKey,
  entropyLevelToI18nKey,
  errorCodeToI18nKey,
  useRandomStringTranslation,
} from "./i18n";
import "./random-string.css";

const COUNT_PRESETS = [1, 5, 10, 50] as const;
const LENGTH_PRESETS = [8, 16, 32, 64, 128] as const;
const INTERACTIVE_ROW_LIMIT = 50;

const PATTERN_PRESETS = [
  { id: "invite", key: "patternPresetInvite" as const, pattern: "AAAA-####" },
  {
    id: "apikey",
    key: "patternPresetApiKey" as const,
    pattern: "sk_live_********************************",
  },
  { id: "order", key: "patternPresetOrder" as const, pattern: "ORD-####-XXXX" },
] as const;

const PATTERN_INSERT_BUTTONS = [
  { token: "#", key: "tokenDigit" as const },
  { token: "a", key: "tokenLower" as const },
  { token: "A", key: "tokenUpper" as const },
  { token: "x", key: "tokenHexLower" as const },
  { token: "X", key: "tokenHexUpper" as const },
  { token: "*", key: "tokenBase62" as const },
  { token: "?", key: "tokenBase64Url" as const },
  { token: "\\", key: "tokenEscape" as const },
] as const;

function entropySegmentCount(level: EntropyLevel): number {
  switch (level) {
    case "low":
      return 1;
    case "moderate":
      return 2;
    case "secure":
      return 3;
    case "high":
      return 4;
  }
}

function entropySegmentClass(level: EntropyLevel): string {
  switch (level) {
    case "low":
      return "is-warning";
    case "moderate":
      return "is-info";
    case "secure":
    case "high":
      return "is-success";
  }
}

function entropyBadgeClass(level: EntropyLevel): string {
  switch (level) {
    case "low":
      return "rs-badge--warning";
    case "moderate":
      return "rs-badge--info";
    case "secure":
    case "high":
      return "rs-badge--success";
  }
}

function renderTintedString(
  value: string,
  highlight: boolean,
  masked: boolean,
) {
  if (masked) {
    const maskLen = Math.min(Math.max(Array.from(value).length, 8), 32);
    return <span className="rs-char-masked">{"•".repeat(maskLen)}</span>;
  }
  if (!highlight) {
    return value;
  }
  const chars = Array.from(value);
  return chars.map((ch, idx) => {
    const code = ch.codePointAt(0) ?? 0;
    let cls = "rs-char-symbol";
    if (code >= 48 && code <= 57) {
      cls = "rs-char-digit";
    } else if (code >= 65 && code <= 90) {
      cls = "rs-char-upper";
    } else if (code >= 97 && code <= 122) {
      cls = "rs-char-lower";
    }
    return (
      <span key={idx} className={cls}>
        {ch}
      </span>
    );
  });
}

function isDefaultConfig(
  req: RandomStringRequest,
  format: BatchOutputFormat,
): boolean {
  const def = DEFAULT_RANDOM_STRING_REQUEST;
  return (
    format === "plain" &&
    req.mode === def.mode &&
    req.count === def.count &&
    req.uniqueBatch === def.uniqueBatch &&
    req.charset.preset === def.charset.preset &&
    req.charset.customAlphabet === def.charset.customAlphabet &&
    req.charset.excludeChars === def.charset.excludeChars &&
    req.charset.length === def.charset.length &&
    req.charset.noDuplicateChars === def.charset.noDuplicateChars &&
    req.charset.prefix === def.charset.prefix &&
    req.charset.suffix === def.charset.suffix &&
    req.charset.groupSize === def.charset.groupSize &&
    req.charset.groupSeparator === def.charset.groupSeparator &&
    req.pattern.pattern === def.pattern.pattern &&
    req.bytes.byteLength === def.bytes.byteLength &&
    req.bytes.encoding === def.bytes.encoding &&
    req.bytes.prefix === def.bytes.prefix
  );
}

export default function RandomStringGeneratorPage() {
  const { t } = useRandomStringTranslation();
  const tDyn = t as unknown as (
    key: string,
    opts?: Record<string, unknown>,
  ) => string;
  const copy = useCatalogTranslation();
  const { resolvedTheme } = useTheme();

  const [request, setRequest] = useState<RandomStringRequest>(
    DEFAULT_RANDOM_STRING_REQUEST,
  );
  const [outputFormat, setOutputFormat] = useState<BatchOutputFormat>("plain");
  const [masked, setMasked] = useState(false);
  const [highlightChars, setHighlightChars] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [outcome, setOutcome] = useState<GenerateRandomStringsOutcome | null>(
    null,
  );
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const taskIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const modeRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const patternInputRef = useRef<HTMLInputElement | null>(null);

  const csprngCap = useMemo(() => checkCsprngCapability(), []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const invalidateStale = useCallback(() => {
    taskIdRef.current += 1;
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsGenerating(false);
    setOutcome(null);
    setCopiedIndex(null);
  }, []);

  const updateRequest = useCallback(
    (updater: (prev: RandomStringRequest) => RandomStringRequest) => {
      invalidateStale();
      setRequest(updater);
    },
    [invalidateStale],
  );

  // Live local alphabet & pattern & entropy analysis (pure in-memory)
  const resolvedAlphabet = useMemo(
    () =>
      resolveCharsetAlphabet(
        request.charset.preset,
        request.charset.customAlphabet,
        request.charset.excludeChars,
      ),
    [
      request.charset.preset,
      request.charset.customAlphabet,
      request.charset.excludeChars,
    ],
  );

  const parsedPattern = useMemo(
    () => parsePattern(request.pattern.pattern),
    [request.pattern.pattern],
  );

  const liveEntropy = useMemo(
    () => evaluateRandomStringEntropy(request),
    [request],
  );

  const handleGenerate = useCallback(async () => {
    const nextTaskId = taskIdRef.current + 1;
    taskIdRef.current = nextTaskId;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsGenerating(true);
    setCopiedIndex(null);

    const res = await generateRandomStringsAsync(request, {
      signal: controller.signal,
    });

    if (taskIdRef.current !== nextTaskId) {
      return;
    }
    abortRef.current = null;
    setIsGenerating(false);
    if (!res.ok && res.error.code === "ABORTED") {
      return;
    }
    setOutcome(res);
  }, [request]);

  // IME-safe Ctrl/Cmd + Enter shortcut
  useEffect(() => {
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.isComposing) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        void handleGenerate();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleGenerate]);

  const handleModeKeyDown = (
    e: KeyboardEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    const len = RANDOM_STRING_MODES.length;
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      nextIdx = (idx + 1) % len;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      nextIdx = (idx - 1 + len) % len;
    } else if (e.key === "Home") {
      nextIdx = 0;
    } else if (e.key === "End") {
      nextIdx = len - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      const nextMode = RANDOM_STRING_MODES[nextIdx];
      updateRequest((prev) => ({ ...prev, mode: nextMode }));
      modeRefs.current[nextIdx]?.focus();
    }
  };

  const handleClear = useCallback(() => {
    invalidateStale();
    setRequest(DEFAULT_RANDOM_STRING_REQUEST);
    setOutputFormat("plain");
    setMasked(false);
  }, [invalidateStale]);

  const insertPatternToken = useCallback(
    (token: string) => {
      const input = patternInputRef.current;
      updateRequest((prev) => {
        const current = prev.pattern.pattern;
        if (!input) {
          return {
            ...prev,
            pattern: { pattern: current + token },
          };
        }
        const start = input.selectionStart ?? current.length;
        const end = input.selectionEnd ?? current.length;
        const nextVal = current.slice(0, start) + token + current.slice(end);
        requestAnimationFrame(() => {
          input.focus();
          const pos = start + token.length;
          input.setSelectionRange(pos, pos);
        });
        return {
          ...prev,
          pattern: { pattern: nextVal },
        };
      });
    },
    [updateRequest],
  );

  const validValues = useMemo(
    () => (outcome && outcome.ok ? outcome.values : []),
    [outcome],
  );

  // Preview truncation guard for huge batches (> 200 items or > 256 KiB)
  const previewState = useMemo(() => {
    if (validValues.length === 0) {
      return {
        items: [] as string[],
        truncated: false,
        formattedPreview: "",
      };
    }

    const previewItems: string[] = [];
    let approxBytes = 0;
    let truncated = false;

    for (let i = 0; i < validValues.length; i++) {
      if (i >= RANDOM_STRING_LIMITS.PREVIEW_MAX_ITEMS) {
        truncated = true;
        break;
      }
      const item = validValues[i];
      approxBytes += item.length + 4;
      if (
        previewItems.length > 0 &&
        approxBytes > RANDOM_STRING_LIMITS.PREVIEW_MAX_BYTES
      ) {
        truncated = true;
        break;
      }
      previewItems.push(item);
    }

    const displayItems = masked
      ? previewItems.map((v) =>
          "•".repeat(Math.min(Math.max(Array.from(v).length, 8), 32)),
        )
      : previewItems;

    return {
      items: previewItems,
      truncated,
      formattedPreview: formatBatchOutput(displayItems, outputFormat),
    };
  }, [validValues, masked, outputFormat]);

  const handleCopySingle = useCallback(
    async (value: string, index: number) => {
      const ok = await copyTextToClipboard(value);
      if (ok) {
        setCopiedIndex(index);
        toast.success(t("toastCopiedItem"));
        window.setTimeout(() => {
          setCopiedIndex((curr) => (curr === index ? null : curr));
        }, 1200);
      } else {
        toast.error(t("toastCopyFailed"));
      }
    },
    [t],
  );

  const handleCopyAll = useCallback(async () => {
    if (validValues.length === 0) return;
    const text = formatBatchOutput(validValues, outputFormat);
    const ok = await copyTextToClipboard(text);
    if (ok) {
      toast.success(t("toastCopiedAll", { count: validValues.length }));
    } else {
      toast.error(t("toastCopyFailed"));
    }
  }, [validValues, outputFormat, t]);

  const handleExport = useCallback(() => {
    if (validValues.length === 0) return;
    const meta = buildExportFileMeta(validValues, outputFormat);
    const blob = new Blob([meta.content], { type: meta.mimeType });
    const url = URL.createObjectURL(blob);
    try {
      const a = document.createElement("a");
      a.href = url;
      a.download = meta.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      toast.success(
        t("toastExported", {
          filename: meta.filename,
          count: validValues.length,
        }),
      );
    } finally {
      URL.revokeObjectURL(url);
    }
  }, [validValues, outputFormat, t]);

  const exportExt =
    outputFormat === "json"
      ? ".json"
      : outputFormat === "csv"
        ? ".csv"
        : ".txt";

  const activeError =
    !csprngCap.available
      ? { code: "CRYPTO_UNAVAILABLE" as const }
      : outcome && !outcome.ok
        ? outcome.error
        : null;

  const activeWarnings = outcome && outcome.ok ? outcome.warnings : [];

  const isCleanIdle =
    outcome === null &&
    !isGenerating &&
    activeError === null &&
    !masked &&
    isDefaultConfig(request, outputFormat);

  const showInteractiveRows =
    outputFormat === "plain" &&
    validValues.length > 0 &&
    validValues.length <= INTERACTIVE_ROW_LIMIT;

  const modeLabel = (mode: RandomStringMode) => {
    if (mode === "charset") return t("modeCharset");
    if (mode === "pattern") return t("modePattern");
    return t("modeBytes");
  };

  return (
    <ToolPageLayout
      title={copy.tool("random-string", "name")}
      description={copy.tool("random-string", "description")}
      className="rs-page"
    >
      <Toaster
        position="bottom-right"
        theme={resolvedTheme === "dark" ? "dark" : "light"}
      />

      <div className="rs-shell">
        {/* Top single-row compact toolbar (<= 44px desktop) */}
        <div className="rs-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          {/* Left: Mode segmented radiogroup */}
          <div className="rs-toolbar-group">
            <div
              className="rs-segmented"
              role="radiogroup"
              aria-label={t("modeGroupAria")}
            >
              {RANDOM_STRING_MODES.map((mode, idx) => {
                const active = request.mode === mode;
                return (
                  <button
                    key={mode}
                    ref={(el) => {
                      modeRefs.current[idx] = el;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    tabIndex={active ? 0 : -1}
                    className={`rs-segmented-btn${active ? " is-active" : ""}`}
                    onClick={() =>
                      updateRequest((prev) => ({ ...prev, mode }))
                    }
                    onKeyDown={(e) => handleModeKeyDown(e, idx)}
                  >
                    {modeLabel(mode)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Center: Batch count & output format */}
          <div className="rs-toolbar-group">
            <span className="rs-toolbar-label">{t("countLabel")}</span>
            {COUNT_PRESETS.map((n) => (
              <button
                key={n}
                type="button"
                className={`rs-btn rs-btn--preset rs-tabular${request.count === n ? " is-active" : ""}`}
                onClick={() =>
                  updateRequest((prev) => ({ ...prev, count: n }))
                }
              >
                {n}
              </button>
            ))}
            <input
              type="number"
              className="rs-input rs-input--sm rs-input--num"
              aria-label={t("countAria")}
              min={RANDOM_STRING_LIMITS.MIN_BATCH_COUNT}
              max={RANDOM_STRING_LIMITS.MAX_BATCH_COUNT}
              value={request.count}
              onChange={(e) => {
                const parsed = Number.parseInt(e.target.value, 10);
                updateRequest((prev) => ({
                  ...prev,
                  count: Number.isNaN(parsed) ? 0 : parsed,
                }));
              }}
            />

            <span className="rs-toolbar-divider" aria-hidden="true" />

            <span className="rs-toolbar-label">{t("formatLabel")}</span>
            <select
              className="rs-select rs-input--sm"
              aria-label={t("formatAria")}
              value={outputFormat}
              onChange={(e) =>
                setOutputFormat(e.target.value as BatchOutputFormat)
              }
            >
              {BATCH_OUTPUT_FORMATS.map((fmt) => (
                <option key={fmt} value={fmt}>
                  {fmt === "plain"
                    ? t("formatPlain")
                    : fmt === "json"
                      ? t("formatJson")
                      : fmt === "csv"
                        ? t("formatCsv")
                        : t("formatQuotedComma")}
                </option>
              ))}
            </select>
          </div>

          {/* Right: Generate, Mask, Clear, Help */}
          <div className="rs-toolbar-group">
            <button
              type="button"
              className="rs-btn rs-btn--primary"
              disabled={!csprngCap.available || isGenerating}
              onClick={() => void handleGenerate()}
            >
              {isGenerating ? (
                <Loader2 size={14} className="animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles size={14} aria-hidden="true" />
              )}
              {t("actionGenerate")}
            </button>

            <button
              type="button"
              className={`rs-btn${masked ? " rs-btn--active" : ""}`}
              aria-pressed={masked}
              aria-label={t("actionMaskAria")}
              onClick={() => setMasked((prev) => !prev)}
            >
              {masked ? (
                <EyeOff size={14} aria-hidden="true" />
              ) : (
                <Eye size={14} aria-hidden="true" />
              )}
              {masked ? t("actionMaskOn") : t("actionMaskOff")}
            </button>

            <button
              type="button"
              className="rs-btn"
              disabled={isCleanIdle}
              onClick={handleClear}
            >
              <Eraser size={14} aria-hidden="true" />
              {t("actionClear")}
            </button>

            <ToolHelpButton toolId="random-string" />
          </div>
        </div>

        {/* Status / Error banners (zero idle height) */}
        {activeError && (
          <div className="rs-banner rs-banner--error" role="alert">
            <AlertCircle
              size={15}
              className="rs-banner-icon"
              aria-hidden="true"
            />
            <span>
              {tDyn(errorCodeToI18nKey(activeError.code), activeError.meta)}
            </span>
          </div>
        )}

        {!activeError &&
          activeWarnings.map((warn) => (
            <div
              key={warn.code}
              className="rs-banner rs-banner--warning"
              role="status"
            >
              <AlertTriangle
                size={15}
                className="rs-banner-icon"
                aria-hidden="true"
              />
              <span>
                {tDyn(
                  warn.code === "CUSTOM_ALPHABET_DEDUPLICATED"
                    ? "warnCustomDeduplicated"
                    : "warnLowEntropy",
                  warn.meta,
                )}
              </span>
            </div>
          ))}

        {/* Two-column workspace */}
        <div className="rs-workspace">
          {/* Left Pane: Configuration & Entropy */}
          <section className="rs-panel" aria-label={t("optionsTitle")}>
            <div className="rs-panel-header">
              <span className="rs-panel-title">
                <ShieldCheck size={14} aria-hidden="true" />
                {t("optionsTitle")}
              </span>
              <span className="rs-badge">{t("csprngBadge")}</span>
            </div>

            {request.mode === "charset" && (
              <>
                <div className="rs-field">
                  <div className="rs-field-head">
                    <label
                      className="rs-field-label"
                      htmlFor="rs-charset-preset"
                    >
                      {t("charsetPresetLabel")}
                    </label>
                    <span className="rs-badge rs-tabular">
                      {t("charsetPoolBadge", {
                        size: resolvedAlphabet.chars.length,
                      })}
                    </span>
                  </div>
                  <select
                    id="rs-charset-preset"
                    className="rs-select rs-input--full"
                    value={request.charset.preset}
                    onChange={(e) =>
                      updateRequest((prev) => ({
                        ...prev,
                        charset: {
                          ...prev.charset,
                          preset: e.target.value as CharsetPresetId,
                        },
                      }))
                    }
                  >
                    {CHARSET_PRESET_IDS.map((preset) => (
                      <option key={preset} value={preset}>
                        {t(charsetPresetToI18nKey(preset))}
                      </option>
                    ))}
                  </select>
                </div>

                {request.charset.preset === "custom" && (
                  <div className="rs-field">
                    <label
                      className="rs-field-label"
                      htmlFor="rs-custom-alphabet"
                    >
                      {t("customAlphabetLabel")}
                    </label>
                    <input
                      id="rs-custom-alphabet"
                      type="text"
                      className="rs-input rs-input--full rs-mono"
                      autoComplete="off"
                      spellCheck={false}
                      placeholder={t("customAlphabetPlaceholder")}
                      value={request.charset.customAlphabet}
                      onChange={(e) =>
                        updateRequest((prev) => ({
                          ...prev,
                          charset: {
                            ...prev.charset,
                            customAlphabet: e.target.value,
                          },
                        }))
                      }
                    />
                    {resolvedAlphabet.removedDuplicateCount > 0 && (
                      <span className="rs-inline-hint rs-inline-hint--warning">
                        {t("dedupeInlineNotice", {
                          count: resolvedAlphabet.removedDuplicateCount,
                        })}
                      </span>
                    )}
                  </div>
                )}

                <div className="rs-field">
                  <div className="rs-field-head">
                    <label className="rs-field-label" htmlFor="rs-length-num">
                      {t("lengthLabel")}
                    </label>
                    <div className="rs-chip-row">
                      {LENGTH_PRESETS.map((len) => (
                        <button
                          key={len}
                          type="button"
                          className={`rs-btn rs-btn--xs rs-tabular${request.charset.length === len ? " rs-btn--active" : ""}`}
                          onClick={() =>
                            updateRequest((prev) => ({
                              ...prev,
                              charset: { ...prev.charset, length: len },
                            }))
                          }
                        >
                          {len}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="rs-field-row">
                    <input
                      type="range"
                      className="rs-range"
                      aria-label={t("lengthAria")}
                      min={RANDOM_STRING_LIMITS.MIN_STRING_LENGTH}
                      max={256}
                      value={Math.min(Math.max(request.charset.length, 1), 256)}
                      onChange={(e) => {
                        const val = Number.parseInt(e.target.value, 10);
                        updateRequest((prev) => ({
                          ...prev,
                          charset: { ...prev.charset, length: val },
                        }));
                      }}
                    />
                    <input
                      id="rs-length-num"
                      type="number"
                      className="rs-input rs-input--num"
                      aria-label={t("lengthAria")}
                      min={RANDOM_STRING_LIMITS.MIN_STRING_LENGTH}
                      max={RANDOM_STRING_LIMITS.MAX_STRING_LENGTH}
                      value={request.charset.length}
                      onChange={(e) => {
                        const parsed = Number.parseInt(e.target.value, 10);
                        updateRequest((prev) => ({
                          ...prev,
                          charset: {
                            ...prev.charset,
                            length: Number.isNaN(parsed) ? 0 : parsed,
                          },
                        }));
                      }}
                    />
                  </div>
                </div>

                <div className="rs-field">
                  <label
                    className="rs-field-label"
                    htmlFor="rs-exclude-chars"
                  >
                    {t("excludeCharsLabel")}
                  </label>
                  <input
                    id="rs-exclude-chars"
                    type="text"
                    className="rs-input rs-input--full rs-mono"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={t("excludeCharsPlaceholder")}
                    value={request.charset.excludeChars}
                    onChange={(e) =>
                      updateRequest((prev) => ({
                        ...prev,
                        charset: {
                          ...prev.charset,
                          excludeChars: e.target.value,
                        },
                      }))
                    }
                  />
                </div>

                <div className="rs-field">
                  <span className="rs-field-label">{t("rulesTitle")}</span>
                  <label className="rs-toggle">
                    <input
                      type="checkbox"
                      checked={request.charset.noDuplicateChars}
                      onChange={(e) =>
                        updateRequest((prev) => ({
                          ...prev,
                          charset: {
                            ...prev.charset,
                            noDuplicateChars: e.target.checked,
                          },
                        }))
                      }
                    />
                    <span>{t("noDuplicateCharsLabel")}</span>
                  </label>
                  <label className="rs-toggle">
                    <input
                      type="checkbox"
                      checked={request.uniqueBatch}
                      onChange={(e) =>
                        updateRequest((prev) => ({
                          ...prev,
                          uniqueBatch: e.target.checked,
                        }))
                      }
                    />
                    <span>{t("uniqueBatchLabel")}</span>
                  </label>
                </div>

                <div className="rs-field-grid-2">
                  <div className="rs-field">
                    <label className="rs-field-label" htmlFor="rs-prefix">
                      {t("prefixLabel")}
                    </label>
                    <input
                      id="rs-prefix"
                      type="text"
                      className="rs-input rs-input--full rs-mono"
                      autoComplete="off"
                      spellCheck={false}
                      placeholder={t("prefixPlaceholder")}
                      value={request.charset.prefix}
                      onChange={(e) =>
                        updateRequest((prev) => ({
                          ...prev,
                          charset: { ...prev.charset, prefix: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="rs-field">
                    <label className="rs-field-label" htmlFor="rs-suffix">
                      {t("suffixLabel")}
                    </label>
                    <input
                      id="rs-suffix"
                      type="text"
                      className="rs-input rs-input--full rs-mono"
                      autoComplete="off"
                      spellCheck={false}
                      placeholder={t("suffixPlaceholder")}
                      value={request.charset.suffix}
                      onChange={(e) =>
                        updateRequest((prev) => ({
                          ...prev,
                          charset: { ...prev.charset, suffix: e.target.value },
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="rs-field-grid-2">
                  <div className="rs-field">
                    <label className="rs-field-label" htmlFor="rs-group-size">
                      {t("groupSizeLabel")}
                    </label>
                    <input
                      id="rs-group-size"
                      type="number"
                      className="rs-input rs-input--full rs-mono rs-tabular"
                      aria-label={t("groupSizeAria")}
                      min={RANDOM_STRING_LIMITS.MIN_GROUP_SIZE}
                      max={RANDOM_STRING_LIMITS.MAX_GROUP_SIZE}
                      value={request.charset.groupSize}
                      onChange={(e) => {
                        const parsed = Number.parseInt(e.target.value, 10);
                        updateRequest((prev) => ({
                          ...prev,
                          charset: {
                            ...prev.charset,
                            groupSize: Number.isNaN(parsed) ? 0 : parsed,
                          },
                        }));
                      }}
                    />
                  </div>
                  <div className="rs-field">
                    <label className="rs-field-label" htmlFor="rs-group-sep">
                      {t("groupSeparatorLabel")}
                    </label>
                    <input
                      id="rs-group-sep"
                      type="text"
                      className="rs-input rs-input--full rs-mono"
                      autoComplete="off"
                      spellCheck={false}
                      value={request.charset.groupSeparator}
                      onChange={(e) =>
                        updateRequest((prev) => ({
                          ...prev,
                          charset: {
                            ...prev.charset,
                            groupSeparator: e.target.value,
                          },
                        }))
                      }
                    />
                  </div>
                </div>
              </>
            )}

            {request.mode === "pattern" && (
              <>
                <div className="rs-field">
                  <label className="rs-field-label" htmlFor="rs-pattern-input">
                    {t("patternLabel")}
                  </label>
                  <input
                    ref={patternInputRef}
                    id="rs-pattern-input"
                    type="text"
                    className="rs-input rs-input--full rs-mono"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={t("patternPlaceholder")}
                    value={request.pattern.pattern}
                    onChange={(e) =>
                      updateRequest((prev) => ({
                        ...prev,
                        pattern: { pattern: e.target.value },
                      }))
                    }
                  />
                  <span className="rs-inline-hint rs-tabular">
                    {parsedPattern.ok
                      ? t("patternSummary", {
                          slots: parsedPattern.parsed.randomSlotCount,
                          literals: parsedPattern.parsed.literalCount,
                        })
                      : t("patternInvalidSummary")}
                  </span>
                </div>

                <div className="rs-field">
                  <span className="rs-field-label">
                    {t("patternTokensLabel")}
                  </span>
                  <div className="rs-chip-row">
                    {PATTERN_INSERT_BUTTONS.map((btn) => (
                      <button
                        key={btn.token}
                        type="button"
                        className="rs-btn rs-btn--xs rs-mono"
                        onClick={() => insertPatternToken(btn.token)}
                      >
                        {t(btn.key)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rs-field">
                  <span className="rs-field-label">
                    {t("patternPresetsLabel")}
                  </span>
                  <div className="rs-chip-row">
                    {PATTERN_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        className={`rs-btn rs-btn--sm${request.pattern.pattern === preset.pattern ? " rs-btn--active" : ""}`}
                        onClick={() =>
                          updateRequest((prev) => ({
                            ...prev,
                            pattern: { pattern: preset.pattern },
                          }))
                        }
                      >
                        {t(preset.key)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rs-field">
                  <label className="rs-toggle">
                    <input
                      type="checkbox"
                      checked={request.uniqueBatch}
                      onChange={(e) =>
                        updateRequest((prev) => ({
                          ...prev,
                          uniqueBatch: e.target.checked,
                        }))
                      }
                    />
                    <span>{t("uniqueBatchLabel")}</span>
                  </label>
                </div>
              </>
            )}

            {request.mode === "bytes" && (
              <>
                <div className="rs-field">
                  <div className="rs-field-head">
                    <label className="rs-field-label" htmlFor="rs-byte-length">
                      {t("byteLengthLabel")}
                    </label>
                    <span className="rs-badge rs-tabular">
                      {t("byteBitHint", {
                        bytes: Math.max(request.bytes.byteLength, 0),
                        bits: Math.max(request.bytes.byteLength, 0) * 8,
                      })}
                    </span>
                  </div>
                  <div className="rs-chip-row">
                    {BYTE_LENGTH_PRESETS.map((bytes) => (
                      <button
                        key={bytes}
                        type="button"
                        className={`rs-btn rs-btn--sm rs-tabular${request.bytes.byteLength === bytes ? " rs-btn--active" : ""}`}
                        onClick={() =>
                          updateRequest((prev) => ({
                            ...prev,
                            bytes: { ...prev.bytes, byteLength: bytes },
                          }))
                        }
                      >
                        {bytes} B ({bytes * 8}-bit)
                      </button>
                    ))}
                  </div>
                  <div className="rs-field-row">
                    <input
                      type="range"
                      className="rs-range"
                      aria-label={t("byteLengthAria")}
                      min={RANDOM_STRING_LIMITS.MIN_BYTE_LENGTH}
                      max={128}
                      value={Math.min(
                        Math.max(request.bytes.byteLength, 1),
                        128,
                      )}
                      onChange={(e) => {
                        const val = Number.parseInt(e.target.value, 10);
                        updateRequest((prev) => ({
                          ...prev,
                          bytes: { ...prev.bytes, byteLength: val },
                        }));
                      }}
                    />
                    <input
                      id="rs-byte-length"
                      type="number"
                      className="rs-input rs-input--num"
                      aria-label={t("byteLengthAria")}
                      min={RANDOM_STRING_LIMITS.MIN_BYTE_LENGTH}
                      max={RANDOM_STRING_LIMITS.MAX_BYTE_LENGTH}
                      value={request.bytes.byteLength}
                      onChange={(e) => {
                        const parsed = Number.parseInt(e.target.value, 10);
                        updateRequest((prev) => ({
                          ...prev,
                          bytes: {
                            ...prev.bytes,
                            byteLength: Number.isNaN(parsed) ? 0 : parsed,
                          },
                        }));
                      }}
                    />
                  </div>
                </div>

                <div className="rs-field">
                  <span className="rs-field-label">
                    {t("byteEncodingLabel")}
                  </span>
                  <div className="rs-chip-row">
                    {BYTE_ENCODINGS.map((enc) => (
                      <button
                        key={enc}
                        type="button"
                        className={`rs-btn rs-btn--sm${request.bytes.encoding === enc ? " rs-btn--active" : ""}`}
                        onClick={() =>
                          updateRequest((prev) => ({
                            ...prev,
                            bytes: {
                              ...prev.bytes,
                              encoding: enc as ByteEncoding,
                            },
                          }))
                        }
                      >
                        {enc === "hex"
                          ? t("byteEncodingHexLower")
                          : enc === "HEX"
                            ? t("byteEncodingHexUpper")
                            : enc === "base64"
                              ? t("byteEncodingBase64")
                              : t("byteEncodingBase64Url")}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rs-field">
                  <label className="rs-field-label" htmlFor="rs-bytes-prefix">
                    {t("bytePrefixLabel")}
                  </label>
                  <input
                    id="rs-bytes-prefix"
                    type="text"
                    className="rs-input rs-input--full rs-mono"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={t("bytePrefixPlaceholder")}
                    value={request.bytes.prefix}
                    onChange={(e) =>
                      updateRequest((prev) => ({
                        ...prev,
                        bytes: { ...prev.bytes, prefix: e.target.value },
                      }))
                    }
                  />
                </div>

                <div className="rs-field">
                  <label className="rs-toggle">
                    <input
                      type="checkbox"
                      checked={request.uniqueBatch}
                      onChange={(e) =>
                        updateRequest((prev) => ({
                          ...prev,
                          uniqueBatch: e.target.checked,
                        }))
                      }
                    />
                    <span>{t("uniqueBatchLabel")}</span>
                  </label>
                </div>
              </>
            )}

            {/* Fixed-structure Local Theoretical Entropy Card */}
            <div className="rs-entropy-card" aria-live="polite">
              <div className="rs-entropy-top">
                <span className="rs-field-label">{t("entropyTitle")}</span>
                <span className="rs-entropy-bits rs-mono rs-tabular">
                  {liveEntropy.valid
                    ? t("entropyBitsValue", {
                        bits: liveEntropy.entropyBits.toFixed(1),
                      })
                    : t("entropyInvalidValue")}
                </span>
              </div>

              <div className="rs-entropy-bar" aria-hidden="true">
                {[1, 2, 3, 4].map((seg) => {
                  const filled =
                    liveEntropy.valid &&
                    seg <= entropySegmentCount(liveEntropy.level);
                  return (
                    <span
                      key={seg}
                      className={`rs-entropy-seg${filled ? ` ${entropySegmentClass(liveEntropy.level)}` : ""}`}
                    />
                  );
                })}
              </div>

              <div>
                <span
                  className={`rs-badge ${liveEntropy.valid ? entropyBadgeClass(liveEntropy.level) : ""}`}
                >
                  {liveEntropy.valid
                    ? t(entropyLevelToI18nKey(liveEntropy.level))
                    : t("entropyInvalidValue")}
                </span>
              </div>

              <span className="rs-inline-hint">{t("entropyNote")}</span>
            </div>
          </section>

          {/* Right Pane: Read-Only Results & Export */}
          <section
            className="rs-panel rs-results-panel"
            aria-label={t("resultsTitle")}
          >
            <div className="rs-panel-header">
              <div className="rs-toolbar-group">
                <span className="rs-panel-title">{t("resultsTitle")}</span>
                <span className="rs-badge">{modeLabel(request.mode)}</span>
                {outcome && outcome.ok && (
                  <>
                    <span className="rs-badge rs-tabular">
                      {t("resultsMetaCount", { count: outcome.values.length })}
                    </span>
                    <span className="rs-badge rs-tabular">
                      {t("resultsMetaLength", {
                        length: outcome.itemCodePointLength,
                      })}
                    </span>
                  </>
                )}
              </div>

              <div className="rs-results-actions">
                <button
                  type="button"
                  className={`rs-btn rs-btn--sm${highlightChars ? " rs-btn--active" : ""}`}
                  aria-pressed={highlightChars}
                  aria-label={t("actionHighlightAria")}
                  disabled={!showInteractiveRows}
                  onClick={() => setHighlightChars((prev) => !prev)}
                >
                  <Palette size={13} aria-hidden="true" />
                  {t("actionHighlight")}
                </button>

                <button
                  type="button"
                  className="rs-btn rs-btn--sm"
                  disabled={validValues.length === 0}
                  onClick={() => void handleCopyAll()}
                >
                  <Copy size={13} aria-hidden="true" />
                  {t("actionCopyAll")}
                </button>

                <button
                  type="button"
                  className="rs-btn rs-btn--sm"
                  disabled={validValues.length === 0}
                  onClick={handleExport}
                >
                  <Download size={13} aria-hidden="true" />
                  {t("actionExport", { ext: exportExt })}
                </button>
              </div>
            </div>

            {previewState.truncated && (
              <div className="rs-banner rs-banner--info" role="status">
                <AlertTriangle
                  size={14}
                  className="rs-banner-icon"
                  aria-hidden="true"
                />
                <span>
                  {t("previewTruncatedBanner", {
                    shown: previewState.items.length,
                    total: validValues.length,
                  })}
                </span>
              </div>
            )}

            <div className="rs-results-body">
              {validValues.length === 0 ? (
                <div className="rs-empty-state">
                  <Sparkles size={20} aria-hidden="true" />
                  <span className="rs-empty-title">
                    {t("resultsEmptyTitle")}
                  </span>
                  <span className="rs-empty-desc">{t("resultsEmptyHint")}</span>
                </div>
              ) : showInteractiveRows ? (
                <div className="rs-item-list">
                  {validValues.map((item, idx) => (
                    <div key={idx} className="rs-item-row">
                      <span className="rs-item-index rs-mono rs-tabular">
                        {idx + 1}
                      </span>
                      <span className="rs-item-value">
                        {renderTintedString(item, highlightChars, masked)}
                      </span>
                      <button
                        type="button"
                        className="rs-btn rs-btn--xs"
                        onClick={() => void handleCopySingle(item, idx)}
                      >
                        {copiedIndex === idx ? (
                          <>
                            <Check size={12} aria-hidden="true" />
                            {t("actionCopied")}
                          </>
                        ) : (
                          <>
                            <Copy size={12} aria-hidden="true" />
                            {t("actionCopy")}
                          </>
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <pre className="rs-pre">{previewState.formattedPreview}</pre>
              )}
            </div>
          </section>
        </div>
      </div>
    </ToolPageLayout>
  );
}
