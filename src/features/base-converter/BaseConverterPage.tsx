/**
 * @file T-33 Base / Radix Converter tool page (FEAT-T-33).
 *
 * Architecture & compliance:
 * - Pure local browser execution via native BigInt engine (`src/utils/baseConverter/`).
 * - Zero JS Number / parseInt() in value conversion; lossless arbitrary-precision integers.
 * - Zero uploads, zero console.log of input/output, zero localStorage / sessionStorage /
 *   IndexedDB writes; all state is strictly in-memory for the current page session.
 * - Content-First layout: no visible large h1, single-row compact toolbar (<= 44px),
 *   tabular-nums alignment, break-all overflow safety, and fixed-slot status/error bar.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Eraser,
  FileCode2,
  Info,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  BASE_CONVERTER_LIMITS,
  COMMON_RADICES,
  convertAllCommonBases,
  isValidRadix,
  type CommonRadix,
  type FormattedBaseEntry,
  type LetterCase,
} from "../../utils/baseConverter/index.ts";
import { errorCodeToI18nKey, useBaseConverterTranslation } from "./i18n";
import { BASE_CONVERTER_SAMPLE } from "./sample";
import "./base-converter.css";

type ActiveEditor = "main" | CommonRadix | "custom";

function parseRadixField(raw: string): number {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return Number.NaN;
  return Number(trimmed);
}

export default function BaseConverterPage() {
  const copy = useCatalogTranslation();
  const { t } = useBaseConverterTranslation();
  const { resolvedTheme } = useTheme();

  // Strictly in-memory session state; starts clean/empty (sample is only user-triggered).
  const [rawInput, setRawInput] = useState("");
  const [fromRadix, setFromRadix] = useState<number>(10);
  const [sourceCustomRadixText, setSourceCustomRadixText] = useState("10");
  const [customToRadixText, setCustomToRadixText] = useState("36");
  const [activeEditor, setActiveEditor] = useState<ActiveEditor>("main");

  // Output formatting options (pure in-memory)
  const [letterCase, setLetterCase] = useState<LetterCase>("upper");
  const [showPrefix, setShowPrefix] = useState(false);
  const [grouping, setGrouping] = useState(false);

  // Copy feedback key (e.g. "16:clean", "custom:grouped")
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const parsedCustomToRadix = useMemo(
    () => parseRadixField(customToRadixText),
    [customToRadixText],
  );
  const isCustomToRadixValid = isValidRadix(parsedCustomToRadix);

  const isSourceCommon = (COMMON_RADICES as readonly number[]).includes(
    fromRadix,
  );
  const isSourceRadixValid = isValidRadix(fromRadix);

  // Compute live lossless BigInt conversion across all bases.
  const conversion = useMemo(() => {
    if (rawInput.trim().length === 0) {
      // Empty / whitespace-only input: clear all outputs cleanly without pseudo-success.
      // Still validate radix fields if user typed an invalid custom radix.
      if (!isSourceRadixValid) {
        return {
          status: "error" as const,
          error: { code: "INVALID_RADIX" as const, radix: fromRadix },
        };
      }
      if (!isCustomToRadixValid) {
        return {
          status: "error" as const,
          error: {
            code: "INVALID_RADIX" as const,
            radix: parsedCustomToRadix,
          },
        };
      }
      return { status: "empty" as const };
    }

    const result = convertAllCommonBases(rawInput, fromRadix, {
      letterCase,
      showPrefix,
      grouping,
      customToRadix: isCustomToRadixValid ? parsedCustomToRadix : undefined,
    });

    if (!result.ok) {
      return { status: "error" as const, error: result.error };
    }

    if (!isCustomToRadixValid) {
      return {
        status: "error" as const,
        error: {
          code: "INVALID_RADIX" as const,
          radix: parsedCustomToRadix,
        },
      };
    }

    return { status: "valid" as const, data: result };
  }, [
    fromRadix,
    grouping,
    isCustomToRadixValid,
    isSourceRadixValid,
    letterCase,
    parsedCustomToRadix,
    rawInput,
    showPrefix,
  ]);

  // --- Handlers ---
  const handleSelectQuickSourceRadix = useCallback((radix: CommonRadix) => {
    setFromRadix(radix);
    setSourceCustomRadixText(String(radix));
    setActiveEditor("main");
  }, []);

  const handleSourceCustomRadixChange = useCallback((nextText: string) => {
    setSourceCustomRadixText(nextText);
    const parsed = parseRadixField(nextText);
    setFromRadix(parsed);
    setActiveEditor("main");
  }, []);

  const handleMainInputChange = useCallback((nextValue: string) => {
    setRawInput(nextValue);
    setActiveEditor("main");
  }, []);

  const handleCardInputChange = useCallback(
    (editor: CommonRadix | "custom", radix: number, nextValue: string) => {
      setActiveEditor(editor);
      setFromRadix(radix);
      setSourceCustomRadixText(String(radix));
      setRawInput(nextValue);
    },
    [],
  );

  const handleCustomToRadixChange = useCallback(
    (nextText: string) => {
      setCustomToRadixText(nextText);
      if (activeEditor === "custom") {
        const parsed = parseRadixField(nextText);
        setFromRadix(parsed);
        setSourceCustomRadixText(nextText);
      }
    },
    [activeEditor],
  );

  const handleLoadSample = useCallback(() => {
    setFromRadix(BASE_CONVERTER_SAMPLE.radix);
    setSourceCustomRadixText(String(BASE_CONVERTER_SAMPLE.radix));
    setCustomToRadixText(String(BASE_CONVERTER_SAMPLE.customToRadix));
    setRawInput(BASE_CONVERTER_SAMPLE.value);
    setActiveEditor("main");
    toast.info(t("toastSampleLoaded"));
  }, [t]);

  const isPristine =
    rawInput === "" &&
    fromRadix === 10 &&
    sourceCustomRadixText === "10" &&
    customToRadixText === "36" &&
    letterCase === "upper" &&
    !showPrefix &&
    !grouping &&
    activeEditor === "main";

  const handleClear = useCallback(() => {
    if (isPristine) return;
    setRawInput("");
    setFromRadix(10);
    setSourceCustomRadixText("10");
    setCustomToRadixText("36");
    setLetterCase("upper");
    setShowPrefix(false);
    setGrouping(false);
    setActiveEditor("main");
    setCopiedKey(null);
    toast.info(t("toastCleared"));
  }, [isPristine, t]);

  const handleCopyValue = useCallback(
    async (value: string, key: string, mode: "clean" | "grouped") => {
      if (!value) return;
      try {
        if (!navigator.clipboard?.writeText) {
          throw new Error("Clipboard API unavailable");
        }
        await navigator.clipboard.writeText(value);
        setCopiedKey(key);
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => setCopiedKey(null), 1600);
        if (mode === "grouped") {
          toast.success(t("toastCopiedGrouped"));
        } else if (grouping) {
          toast.success(t("toastCopiedClean"));
        } else {
          toast.success(t("toastCopied"));
        }
      } catch {
        toast.error(t("toastCopyFailed"));
      }
    },
    [grouping, t],
  );

  const commonCardMeta: {
    radix: CommonRadix;
    short: string;
    name: string;
  }[] = useMemo(
    () => [
      { radix: 2, short: t("baseBinShort"), name: t("baseBinName") },
      { radix: 8, short: t("baseOctShort"), name: t("baseOctName") },
      { radix: 10, short: t("baseDecShort"), name: t("baseDecName") },
      { radix: 16, short: t("baseHexShort"), name: t("baseHexName") },
    ],
    [t],
  );

  const validData = conversion.status === "valid" ? conversion.data : null;
  const activeError = conversion.status === "error" ? conversion.error : null;

  const getCardDisplayText = (
    editor: CommonRadix | "custom",
    entry: FormattedBaseEntry | undefined,
  ): string => {
    if (activeEditor === editor) {
      return rawInput;
    }
    return entry ? entry.displayValue : "";
  };

  const mainInputDisplay =
    activeEditor === "main"
      ? rawInput
      : validData && isSourceCommon
        ? validData.common[fromRadix as CommonRadix].plainValue
        : activeEditor === "custom"
          ? rawInput
          : rawInput;

  return (
    <ToolPageLayout
      title={copy.tool("base-converter", "name")}
      description={copy.tool("base-converter", "description")}
      className="bc-page"
    >
      <Toaster position="bottom-right" theme={resolvedTheme} richColors />

      <div className="bc-shell">
        {/* Top single-row compact toolbar (<= 44px) */}
        <div className="bc-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          <div className="bc-toolbar-group">
            <div className="bc-segmented" role="group" aria-label="Letter case">
              <button
                type="button"
                className={`bc-segmented-btn${letterCase === "upper" ? " is-active" : ""}`}
                onClick={() => setLetterCase("upper")}
                title={t("caseUpperTitle")}
                aria-pressed={letterCase === "upper"}
              >
                {t("caseUpper")}
              </button>
              <button
                type="button"
                className={`bc-segmented-btn${letterCase === "lower" ? " is-active" : ""}`}
                onClick={() => setLetterCase("lower")}
                title={t("caseLowerTitle")}
                aria-pressed={letterCase === "lower"}
              >
                {t("caseLower")}
              </button>
            </div>

            <span className="bc-toolbar-divider" aria-hidden="true" />

            <label className="bc-check" title={t("optionPrefixHint")}>
              <input
                type="checkbox"
                checked={showPrefix}
                onChange={(e) => setShowPrefix(e.target.checked)}
              />
              <span>{t("optionPrefix")}</span>
            </label>

            <label className="bc-check" title={t("optionGroupingHint")}>
              <input
                type="checkbox"
                checked={grouping}
                onChange={(e) => setGrouping(e.target.checked)}
              />
              <span>{t("optionGrouping")}</span>
            </label>
          </div>

          <div className="bc-toolbar-group">
            <button
              type="button"
              className="bc-btn bc-btn--ghost"
              onClick={handleLoadSample}
            >
              <FileCode2 size={14} aria-hidden="true" />
              <span>{t("actionLoadSample")}</span>
            </button>

            <button
              type="button"
              className="bc-btn bc-btn--ghost"
              onClick={handleClear}
              disabled={isPristine}
            >
              <Eraser size={14} aria-hidden="true" />
              <span>{t("actionClear")}</span>
            </button>

            <ToolHelpButton toolId="base-converter" />
          </div>
        </div>

        {/* Source Input & Radix Selector */}
        <section
          className={`bc-source-panel${activeError ? " is-error" : ""}`}
          aria-label={t("sourceTitle")}
        >
          <div className="bc-source-header">
            <div className="bc-source-controls">
              <span className="bc-section-label">{t("sourceRadixLabel")}</span>

              <div
                className="bc-segmented"
                role="group"
                aria-label={t("sourceRadixLabel")}
              >
                {commonCardMeta.map(({ radix, short }) => (
                  <button
                    key={radix}
                    type="button"
                    className={`bc-segmented-btn${fromRadix === radix ? " is-active" : ""}`}
                    onClick={() => handleSelectQuickSourceRadix(radix)}
                    aria-pressed={fromRadix === radix}
                  >
                    {short} ({radix})
                  </button>
                ))}
              </div>

              <label
                className={`bc-radix-input-wrap${!isSourceCommon && isSourceRadixValid ? " is-active" : ""}${!isSourceRadixValid ? " is-error" : ""}`}
              >
                <span>{t("baseCustomShort")}</span>
                <input
                  type="number"
                  min={BASE_CONVERTER_LIMITS.minRadix}
                  max={BASE_CONVERTER_LIMITS.maxRadix}
                  step={1}
                  className="bc-radix-number"
                  value={sourceCustomRadixText}
                  onChange={(e) =>
                    handleSourceCustomRadixChange(e.target.value)
                  }
                  placeholder={t("customRadixPlaceholder")}
                  aria-label={t("customRadixAria")}
                />
              </label>
            </div>

            <div className="bc-meta-group">
              {validData && (
                <span className="bc-pill bc-pill--accent">
                  {t("bitWidthBadge", {
                    bits: validData.bitLength,
                    bytes: validData.byteLength,
                  })}
                </span>
              )}
              <span
                className={`bc-pill${rawInput.length > BASE_CONVERTER_LIMITS.maxInputLength ? " bc-pill--error" : ""}`}
              >
                {t("inputLengthBadge", {
                  current: rawInput.length.toLocaleString(),
                  max: BASE_CONVERTER_LIMITS.maxInputLength.toLocaleString(),
                })}
              </span>
            </div>
          </div>

          <textarea
            className={`bc-main-textarea${activeError ? " is-error" : ""}`}
            rows={2}
            value={mainInputDisplay}
            onChange={(e) => handleMainInputChange(e.target.value)}
            placeholder={t("inputPlaceholder", {
              radix: isSourceRadixValid ? fromRadix : 10,
            })}
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            aria-label={t("sourceTitle")}
            aria-invalid={Boolean(activeError)}
          />
        </section>

        {/* Dedicated zero-jitter feedback & error bar */}
        <div
          className={`bc-feedback-bar${
            activeError
              ? " bc-feedback-bar--error"
              : validData
                ? " bc-feedback-bar--valid"
                : ""
          }`}
          role={activeError ? "alert" : "status"}
          aria-live="polite"
        >
          <div className="bc-feedback-main">
            {activeError ? (
              <>
                <AlertCircle
                  size={15}
                  className="bc-feedback-icon"
                  aria-hidden="true"
                />
                <strong>{t("statusErrorTitle")}:</strong>
                <span>
                  {t(errorCodeToI18nKey(activeError.code), {
                    radix: activeError.radix ?? fromRadix,
                    max: (
                      activeError.maxLength ??
                      BASE_CONVERTER_LIMITS.maxInputLength
                    ).toLocaleString(),
                  })}
                </span>
              </>
            ) : validData ? (
              <>
                <CheckCircle2
                  size={15}
                  className="bc-feedback-icon"
                  aria-hidden="true"
                />
                <span>{t("statusValid", { radix: validData.fromRadix })}</span>
              </>
            ) : (
              <>
                <Info
                  size={15}
                  className="bc-feedback-icon"
                  aria-hidden="true"
                />
                <span>{t("statusIdle")}</span>
              </>
            )}
          </div>

          <div className="bc-feedback-aside">
            {activeError?.position !== undefined && (
              <span className="bc-pill bc-pill--error">
                {t("positionBadge", { position: activeError.position })}
              </span>
            )}
            {validData && grouping && (
              <span className="bc-pill">{t("statusValidGroupingNote")}</span>
            )}
          </div>
        </div>

        {/* Simultaneous Common Bases Board (2 / 8 / 10 / 16) + Custom Target Base (2..36) */}
        <div className="bc-board">
          {commonCardMeta.map(({ radix, short, name }) => {
            const entry = validData?.common[radix];
            const isEditingThis = activeEditor === radix;
            const isThisError = isEditingThis && Boolean(activeError);
            const displayText = getCardDisplayText(radix, entry);
            const cleanCopyKey = `${radix}:clean`;
            const groupedCopyKey = `${radix}:grouped`;

            return (
              <section
                key={radix}
                className={`bc-card${isEditingThis ? " is-source" : ""}${isThisError ? " is-error" : ""}`}
                aria-label={`${name} (${radix})`}
              >
                <div className="bc-card-header">
                  <div className="bc-card-title-group">
                    <span className="bc-base-badge">
                      {short} · {radix}
                    </span>
                    <span className="bc-card-name">{name}</span>
                    {isEditingThis && (
                      <span className="bc-pill bc-pill--accent">
                        {t("sourceActiveBadge")}
                      </span>
                    )}
                  </div>

                  <div className="bc-card-actions">
                    {entry && (
                      <span className="bc-card-digit-count">
                        {radix === 2 && validData
                          ? t("bitWidthBadge", {
                              bits: validData.bitLength,
                              bytes: validData.byteLength,
                            })
                          : t("digitCount", { count: entry.digitCount })}
                      </span>
                    )}

                    <button
                      type="button"
                      className="bc-btn bc-btn--xs"
                      disabled={!entry}
                      title={t("actionCopyCleanTitle")}
                      onClick={() =>
                        entry &&
                        void handleCopyValue(
                          entry.cleanValue,
                          cleanCopyKey,
                          "clean",
                        )
                      }
                    >
                      {copiedKey === cleanCopyKey ? (
                        <Check size={13} aria-hidden="true" />
                      ) : (
                        <Copy size={13} aria-hidden="true" />
                      )}
                      <span>{t("actionCopy")}</span>
                    </button>

                    {grouping && (
                      <button
                        type="button"
                        className="bc-btn bc-btn--xs bc-btn--ghost"
                        disabled={!entry}
                        title={t("actionCopyGroupedTitle")}
                        onClick={() =>
                          entry &&
                          void handleCopyValue(
                            entry.displayValue,
                            groupedCopyKey,
                            "grouped",
                          )
                        }
                      >
                        {copiedKey === groupedCopyKey ? (
                          <Check size={13} aria-hidden="true" />
                        ) : (
                          <Copy size={13} aria-hidden="true" />
                        )}
                        <span>{t("actionCopyGrouped")}</span>
                      </button>
                    )}
                  </div>
                </div>

                <textarea
                  className={`bc-card-textarea${!displayText ? " bc-card-textarea--empty" : ""}`}
                  rows={radix === 2 && displayText.length > 80 ? 3 : 1}
                  value={displayText}
                  onChange={(e) =>
                    handleCardInputChange(radix, radix, e.target.value)
                  }
                  placeholder={t("cardPlaceholder", { radix })}
                  spellCheck={false}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  aria-label={`${name} (${radix})`}
                />
              </section>
            );
          })}

          {/* Custom Target Radix Card (2..36) */}
          {(() => {
            const entry = validData?.custom;
            const isEditingCustom = activeEditor === "custom";
            const isCustomError =
              !isCustomToRadixValid ||
              (isEditingCustom && Boolean(activeError));
            const displayText = getCardDisplayText("custom", entry);
            const cleanCopyKey = "custom:clean";
            const groupedCopyKey = "custom:grouped";
            const effectiveRadix = isCustomToRadixValid
              ? parsedCustomToRadix
              : 36;

            return (
              <section
                className={`bc-card${isEditingCustom ? " is-source" : ""}${isCustomError ? " is-error" : ""}`}
                aria-label={t("baseCustomName")}
              >
                <div className="bc-card-header">
                  <div className="bc-card-title-group">
                    <span className="bc-base-badge">
                      {t("baseCustomShort")} ·{" "}
                      {isCustomToRadixValid ? parsedCustomToRadix : "?"}
                    </span>
                    <span className="bc-card-name">{t("baseCustomName")}</span>

                    <label className="bc-custom-radix-inline">
                      <input
                        type="number"
                        min={BASE_CONVERTER_LIMITS.minRadix}
                        max={BASE_CONVERTER_LIMITS.maxRadix}
                        step={1}
                        value={customToRadixText}
                        onChange={(e) =>
                          handleCustomToRadixChange(e.target.value)
                        }
                        aria-label={t("customTargetRadixAria")}
                      />
                    </label>

                    {isEditingCustom && (
                      <span className="bc-pill bc-pill--accent">
                        {t("sourceActiveBadge")}
                      </span>
                    )}
                  </div>

                  <div className="bc-card-actions">
                    {entry && (
                      <span className="bc-card-digit-count">
                        {t("digitCount", { count: entry.digitCount })}
                      </span>
                    )}

                    <button
                      type="button"
                      className="bc-btn bc-btn--xs"
                      disabled={!entry}
                      title={t("actionCopyCleanTitle")}
                      onClick={() =>
                        entry &&
                        void handleCopyValue(
                          entry.cleanValue,
                          cleanCopyKey,
                          "clean",
                        )
                      }
                    >
                      {copiedKey === cleanCopyKey ? (
                        <Check size={13} aria-hidden="true" />
                      ) : (
                        <Copy size={13} aria-hidden="true" />
                      )}
                      <span>{t("actionCopy")}</span>
                    </button>

                    {grouping && (
                      <button
                        type="button"
                        className="bc-btn bc-btn--xs bc-btn--ghost"
                        disabled={!entry}
                        title={t("actionCopyGroupedTitle")}
                        onClick={() =>
                          entry &&
                          void handleCopyValue(
                            entry.displayValue,
                            groupedCopyKey,
                            "grouped",
                          )
                        }
                      >
                        {copiedKey === groupedCopyKey ? (
                          <Check size={13} aria-hidden="true" />
                        ) : (
                          <Copy size={13} aria-hidden="true" />
                        )}
                        <span>{t("actionCopyGrouped")}</span>
                      </button>
                    )}
                  </div>
                </div>

                <textarea
                  className={`bc-card-textarea${!displayText ? " bc-card-textarea--empty" : ""}`}
                  rows={1}
                  value={displayText}
                  onChange={(e) =>
                    handleCardInputChange(
                      "custom",
                      effectiveRadix,
                      e.target.value,
                    )
                  }
                  placeholder={t("cardPlaceholder", { radix: effectiveRadix })}
                  spellCheck={false}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  aria-label={t("baseCustomName")}
                />
              </section>
            );
          })()}
        </div>
      </div>
    </ToolPageLayout>
  );
}
