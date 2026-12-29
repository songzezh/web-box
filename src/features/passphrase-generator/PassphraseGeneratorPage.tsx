/**
 * @file T-41 Passphrase Generator page component (FEAT-T-41).
 *
 * Security & architecture compliance:
 * - Pure local in-memory execution via `src/utils/passphraseGenerator/` (Web Crypto CSPRNG only).
 * - Self-hosted EFF wordlists lazy-loaded on demand via local dynamic import() chunks.
 * - Zero external network requests, zero console logging, zero browser storage persistence.
 * - Content-First layout: no large visual hero heading, single-row compact toolbar (<= 44px),
 *   roving-tabIndex radiogroup, fixed font-weight 400 controls for 0px shift,
 *   tabular-nums alignment, scrollbar-gutter: stable, and right-aligned ToolHelpButton.
 */

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Copy,
  Dices,
  Download,
  Eraser,
  Eye,
  EyeOff,
  Loader2,
  Palette,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import { copyTextToClipboard } from "../../utils/browser/clipboard";
import {
  DEFAULT_PASSPHRASE_CONFIG,
  EFF_WORDLIST_METADATA,
  PASSPHRASE_LIMITS,
  WORKBENCH_MODES,
  buildExportFileMeta,
  checkCsprngCapability,
  evaluatePassphraseStrength,
  formatBatchOutput,
  generatePassphrases,
  lookupDicewareRoll,
  parseCustomWordlist,
  type AppendPosition,
  type BatchOutputFormat,
  type CaseStyle,
  type DiceLookupOutcome,
  type EffWordlistId,
  type GeneratePassphrasesOutcome,
  type PassphraseItem,
  type SeparatorMode,
  type StrengthLevel,
  type WorkbenchMode,
  type WordlistId,
} from "../../utils/passphraseGenerator/index.ts";
import {
  crackUnitToI18nKey,
  errorCodeToI18nKey,
  strengthLevelToI18nKey,
  usePassphraseGeneratorTranslation,
} from "./i18n";
import "./passphrase-generator.css";

const COUNT_PRESETS = [1, 5, 10, 20] as const;
const WORD_COUNT_PRESETS = [4, 5, 6, 8] as const;
const INTERACTIVE_LIST_THRESHOLD = 30;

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
      return "pp-badge--error";
    case "weak":
      return "pp-badge--warning";
    case "fair":
      return "pp-badge--info";
    case "strong":
    case "very-strong":
      return "pp-badge--success";
  }
}

function renderPassphraseTokens(
  item: PassphraseItem,
  highlightTokens: boolean,
  masked: boolean,
) {
  if (masked) {
    const segCount = Math.max(item.baseWords.length, 3);
    return (
      <span className="pp-token-masked">
        {Array.from({ length: segCount }, () => "••••").join("-")}
      </span>
    );
  }
  if (!highlightTokens) {
    return item.phrase;
  }
  return item.tokens.map((tok, idx) => {
    if (tok.kind === "separator") {
      return (
        <span key={idx} className="pp-token-sep">
          {tok.text}
        </span>
      );
    }
    if (tok.kind === "extra-digit") {
      return (
        <span key={idx} className="pp-token-digit">
          {tok.text}
        </span>
      );
    }
    if (tok.kind === "extra-symbol") {
      return (
        <span key={idx} className="pp-token-symbol">
          {tok.text}
        </span>
      );
    }
    return <span key={idx}>{tok.text}</span>;
  });
}

export default function PassphraseGeneratorPage() {
  const copy = useCatalogTranslation();
  const { t } = usePassphraseGeneratorTranslation();
  const { resolvedTheme } = useTheme();

  // Fail-closed capability probe for Web Crypto CSPRNG
  const csprngAvailable = useMemo(() => checkCsprngCapability().available, []);

  // Workbench mode
  const [workbenchMode, setWorkbenchMode] = useState<WorkbenchMode>("generate");

  // Shared & generate parameters (purely in-memory, clean defaults)
  const [wordlistId, setWordlistId] = useState<WordlistId>(
    DEFAULT_PASSPHRASE_CONFIG.wordlistId,
  );
  const [wordCount, setWordCount] = useState<number>(
    DEFAULT_PASSPHRASE_CONFIG.wordCount as number,
  );
  const [countInput, setCountInput] = useState<string>(
    String(PASSPHRASE_LIMITS.DEFAULT_BATCH_COUNT),
  );
  const [outputFormat, setOutputFormat] = useState<BatchOutputFormat>("plain");

  const [caseStyle, setCaseStyle] = useState<CaseStyle>(
    DEFAULT_PASSPHRASE_CONFIG.caseStyle,
  );
  const [separatorMode, setSeparatorMode] = useState<SeparatorMode>(
    DEFAULT_PASSPHRASE_CONFIG.separatorMode,
  );
  const [customSeparator, setCustomSeparator] = useState<string>(
    DEFAULT_PASSPHRASE_CONFIG.customSeparator,
  );

  // Compliance & security toggles
  const [noDuplicateWords, setNoDuplicateWords] = useState<boolean>(
    DEFAULT_PASSPHRASE_CONFIG.noDuplicateWords,
  );
  const [appendNumber, setAppendNumber] = useState<boolean>(
    DEFAULT_PASSPHRASE_CONFIG.appendNumber,
  );
  const [extraDigits, setExtraDigits] = useState<number>(
    DEFAULT_PASSPHRASE_CONFIG.extraDigits as number,
  );
  const [numberPosition, setNumberPosition] = useState<AppendPosition>(
    DEFAULT_PASSPHRASE_CONFIG.numberPosition,
  );
  const [appendSymbol, setAppendSymbol] = useState<boolean>(
    DEFAULT_PASSPHRASE_CONFIG.appendSymbol,
  );
  const [extraSymbols, setExtraSymbols] = useState<number>(
    DEFAULT_PASSPHRASE_CONFIG.extraSymbols as number,
  );
  const [symbolPosition, setSymbolPosition] = useState<AppendPosition>(
    DEFAULT_PASSPHRASE_CONFIG.symbolPosition,
  );
  const [showDiceCodes, setShowDiceCodes] = useState<boolean>(false);

  // Custom wordlist (in memory only)
  const [customWordlistText, setCustomWordlistText] = useState<string>("");
  const [customIgnoreCase, setCustomIgnoreCase] = useState<boolean>(true);
  const deferredCustomText = useDeferredValue(customWordlistText);

  // Physical dice lookup input (in memory only)
  const [diceInput, setDiceInput] = useState<string>("");

  // View toggles
  const [maskPassphrases, setMaskPassphrases] = useState<boolean>(false);
  const [highlightTokens, setHighlightTokens] = useState<boolean>(true);

  // Async task state & race-condition guard
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [genOutcome, setGenOutcome] =
    useState<GeneratePassphrasesOutcome | null>(null);
  const [diceOutcome, setDiceOutcome] = useState<DiceLookupOutcome | null>(
    null,
  );
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const taskIdRef = useRef<number>(0);
  const abortRef = useRef<AbortController | null>(null);
  const modeBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRevokesRef = useRef<Map<ReturnType<typeof setTimeout>, string>>(
    new Map(),
  );

  // Cleanup timers, object URLs, and inflight tasks on unmount
  useEffect(() => {
    const revokes = pendingRevokesRef.current;
    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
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

  // Invalidate stale results and cancel inflight tasks immediately on config changes
  const invalidateResults = useCallback(() => {
    taskIdRef.current++;
    abortRef.current?.abort();
    abortRef.current = null;
    setIsLoading(false);
    setGenOutcome(null);
    setDiceOutcome(null);
    setCopiedIndex(null);
  }, []);

  // Effective EFF wordlist id for dice-lookup mode (always an EFF built-in wordlist)
  const activeEffWordlistId: EffWordlistId =
    wordlistId === "custom" ? "eff-large" : wordlistId;
  const activeEffMeta = EFF_WORDLIST_METADATA[activeEffWordlistId];

  // Deferred custom wordlist stats for responsive typing
  const customParsePreview = useMemo(() => {
    if (wordlistId !== "custom") return null;
    if (deferredCustomText.trim().length === 0) return null;
    return parseCustomWordlist(deferredCustomText, {
      ignoreCase: customIgnoreCase,
    });
  }, [wordlistId, deferredCustomText, customIgnoreCase]);

  const detectedDiceGroupCount = useMemo(() => {
    const trimmed = diceInput.trim();
    if (!trimmed) return 0;
    return trimmed.split(/[\s,\-_]+/).filter((g) => g.length > 0).length;
  }, [diceInput]);

  // Live theoretical strength estimation
  const liveWordlistSize = useMemo(() => {
    if (workbenchMode === "dice-lookup") {
      return activeEffMeta.wordCount;
    }
    if (wordlistId === "custom") {
      return customParsePreview && customParsePreview.ok
        ? customParsePreview.uniqueCount
        : 0;
    }
    return EFF_WORDLIST_METADATA[wordlistId].wordCount;
  }, [activeEffMeta.wordCount, customParsePreview, wordlistId, workbenchMode]);

  const liveStrength = useMemo(() => {
    if (workbenchMode === "dice-lookup") {
      return evaluatePassphraseStrength({
        wordCount: detectedDiceGroupCount,
        wordlistSize: activeEffMeta.wordCount,
        noDuplicateWords: false,
        caseStyle:
          caseStyle === "random-word-upper" ? "lowercase" : caseStyle,
        separatorMode:
          separatorMode === "random-digit" || separatorMode === "random-symbol"
            ? "hyphen"
            : separatorMode,
        appendNumber: false,
        extraDigits: 0,
        numberPosition: "end",
        appendSymbol: false,
        extraSymbols: 0,
        symbolPosition: "end",
      });
    }
    return evaluatePassphraseStrength({
      wordCount,
      wordlistSize: liveWordlistSize,
      noDuplicateWords,
      caseStyle,
      separatorMode,
      appendNumber,
      extraDigits,
      numberPosition,
      appendSymbol,
      extraSymbols,
      symbolPosition,
    });
  }, [
    activeEffMeta.wordCount,
    appendNumber,
    appendSymbol,
    caseStyle,
    detectedDiceGroupCount,
    extraDigits,
    extraSymbols,
    liveWordlistSize,
    noDuplicateWords,
    numberPosition,
    separatorMode,
    symbolPosition,
    wordCount,
    workbenchMode,
  ]);

  const handleGenerate = useCallback(async () => {
    const currentTaskId = ++taskIdRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setCopiedIndex(null);
    setGenOutcome(null);
    setIsLoading(true);

    const result = await generatePassphrases(
      {
        wordlistId,
        wordCount,
        count: countInput,
        noDuplicateWords,
        caseStyle,
        separatorMode,
        customSeparator,
        appendNumber,
        extraDigits,
        numberPosition,
        appendSymbol,
        extraSymbols,
        symbolPosition,
        customWordlistText,
        customIgnoreCase,
      },
      { signal: controller.signal },
    );

    if (controller.signal.aborted || taskIdRef.current !== currentTaskId) {
      return;
    }
    setIsLoading(false);
    setGenOutcome(result);
  }, [
    appendNumber,
    appendSymbol,
    caseStyle,
    countInput,
    customIgnoreCase,
    customSeparator,
    customWordlistText,
    extraDigits,
    extraSymbols,
    noDuplicateWords,
    numberPosition,
    separatorMode,
    symbolPosition,
    wordCount,
    wordlistId,
  ]);

  const handleDiceLookup = useCallback(async () => {
    const currentTaskId = ++taskIdRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setCopiedIndex(null);
    setDiceOutcome(null);
    setIsLoading(true);

    const effectiveCase =
      caseStyle === "random-word-upper" ? "lowercase" : caseStyle;
    const effectiveSep =
      separatorMode === "random-digit" || separatorMode === "random-symbol"
        ? "hyphen"
        : separatorMode;

    const result = await lookupDicewareRoll(
      activeEffWordlistId,
      diceInput,
      {
        caseStyle: effectiveCase,
        separatorMode: effectiveSep,
        customSeparator,
      },
      { signal: controller.signal },
    );

    if (controller.signal.aborted || taskIdRef.current !== currentTaskId) {
      return;
    }
    setIsLoading(false);
    setDiceOutcome(result);
  }, [
    activeEffWordlistId,
    caseStyle,
    customSeparator,
    diceInput,
    separatorMode,
  ]);

  const handlePrimaryAction = useCallback(() => {
    if (workbenchMode === "generate") {
      if (!csprngAvailable) return;
      void handleGenerate();
    } else {
      void handleDiceLookup();
    }
  }, [csprngAvailable, handleDiceLookup, handleGenerate, workbenchMode]);

  // Clear button is disabled ONLY in the completely clean initial default state
  const isCleanInitialState = useMemo(() => {
    if (isLoading) return false;
    if (genOutcome !== null || diceOutcome !== null) return false;
    if (workbenchMode !== "generate") return false;
    if (wordlistId !== DEFAULT_PASSPHRASE_CONFIG.wordlistId) return false;
    if (wordCount !== DEFAULT_PASSPHRASE_CONFIG.wordCount) return false;
    if (countInput !== String(PASSPHRASE_LIMITS.DEFAULT_BATCH_COUNT))
      return false;
    if (outputFormat !== "plain") return false;
    if (caseStyle !== DEFAULT_PASSPHRASE_CONFIG.caseStyle) return false;
    if (separatorMode !== DEFAULT_PASSPHRASE_CONFIG.separatorMode) return false;
    if (customSeparator !== DEFAULT_PASSPHRASE_CONFIG.customSeparator)
      return false;
    if (noDuplicateWords !== DEFAULT_PASSPHRASE_CONFIG.noDuplicateWords)
      return false;
    if (appendNumber !== DEFAULT_PASSPHRASE_CONFIG.appendNumber) return false;
    if (extraDigits !== DEFAULT_PASSPHRASE_CONFIG.extraDigits) return false;
    if (numberPosition !== DEFAULT_PASSPHRASE_CONFIG.numberPosition)
      return false;
    if (appendSymbol !== DEFAULT_PASSPHRASE_CONFIG.appendSymbol) return false;
    if (extraSymbols !== DEFAULT_PASSPHRASE_CONFIG.extraSymbols) return false;
    if (symbolPosition !== DEFAULT_PASSPHRASE_CONFIG.symbolPosition)
      return false;
    if (showDiceCodes) return false;
    if (customWordlistText.length > 0) return false;
    if (!customIgnoreCase) return false;
    if (diceInput.length > 0) return false;
    if (maskPassphrases) return false;
    return true;
  }, [
    appendNumber,
    appendSymbol,
    caseStyle,
    countInput,
    customIgnoreCase,
    customSeparator,
    customWordlistText,
    diceInput,
    diceOutcome,
    extraDigits,
    extraSymbols,
    genOutcome,
    isLoading,
    maskPassphrases,
    noDuplicateWords,
    numberPosition,
    outputFormat,
    separatorMode,
    showDiceCodes,
    symbolPosition,
    wordCount,
    wordlistId,
    workbenchMode,
  ]);

  const handleClear = useCallback(() => {
    taskIdRef.current++;
    abortRef.current?.abort();
    abortRef.current = null;
    setIsLoading(false);
    setWorkbenchMode("generate");
    setWordlistId(DEFAULT_PASSPHRASE_CONFIG.wordlistId);
    setWordCount(DEFAULT_PASSPHRASE_CONFIG.wordCount as number);
    setCountInput(String(PASSPHRASE_LIMITS.DEFAULT_BATCH_COUNT));
    setOutputFormat("plain");
    setCaseStyle(DEFAULT_PASSPHRASE_CONFIG.caseStyle);
    setSeparatorMode(DEFAULT_PASSPHRASE_CONFIG.separatorMode);
    setCustomSeparator(DEFAULT_PASSPHRASE_CONFIG.customSeparator);
    setNoDuplicateWords(DEFAULT_PASSPHRASE_CONFIG.noDuplicateWords);
    setAppendNumber(DEFAULT_PASSPHRASE_CONFIG.appendNumber);
    setExtraDigits(DEFAULT_PASSPHRASE_CONFIG.extraDigits as number);
    setNumberPosition(DEFAULT_PASSPHRASE_CONFIG.numberPosition);
    setAppendSymbol(DEFAULT_PASSPHRASE_CONFIG.appendSymbol);
    setExtraSymbols(DEFAULT_PASSPHRASE_CONFIG.extraSymbols as number);
    setSymbolPosition(DEFAULT_PASSPHRASE_CONFIG.symbolPosition);
    setShowDiceCodes(false);
    setCustomWordlistText("");
    setCustomIgnoreCase(true);
    setDiceInput("");
    setMaskPassphrases(false);
    setGenOutcome(null);
    setDiceOutcome(null);
    setCopiedIndex(null);
    toast.success(t("toastCleared"));
  }, [t]);

  // IME-safe Ctrl/Cmd + Enter shortcut
  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (e.nativeEvent.isComposing) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        handlePrimaryAction();
      }
    },
    [handlePrimaryAction],
  );

  // Roving tabIndex keyboard cycling for workbench mode radiogroup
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
        (currentIndex + delta + WORKBENCH_MODES.length) %
        WORKBENCH_MODES.length;
      const nextMode = WORKBENCH_MODES[nextIndex];
      setWorkbenchMode(nextMode);
      if (nextMode === "dice-lookup" && wordlistId === "custom") {
        setWordlistId("eff-large");
      }
      invalidateResults();
      modeBtnRefs.current[nextIndex]?.focus();
    },
    [invalidateResults, wordlistId],
  );

  // Pure in-memory local .txt wordlist import
  const handleImportFileChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;
      if (file.size > PASSPHRASE_LIMITS.MAX_CUSTOM_WORDLIST_BYTES) {
        invalidateResults();
        setGenOutcome({
          ok: false,
          error: {
            code: "CUSTOM_WORDLIST_TOO_LARGE",
            maxBytes: PASSPHRASE_LIMITS.MAX_CUSTOM_WORDLIST_BYTES,
          },
        });
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const text = typeof reader.result === "string" ? reader.result : "";
        setCustomWordlistText(text);
        invalidateResults();
        toast.success(t("toastImportedTxt"));
      };
      reader.onerror = () => {
        toast.error(t("toastImportFailed"));
      };
      reader.readAsText(file, "utf-8");
    },
    [invalidateResults, t],
  );

  // Active valid items & phrases
  const validItems: readonly PassphraseItem[] = useMemo(() => {
    if (workbenchMode === "generate") {
      return genOutcome && genOutcome.ok ? genOutcome.items : [];
    }
    return diceOutcome && diceOutcome.ok ? [diceOutcome.item] : [];
  }, [diceOutcome, genOutcome, workbenchMode]);

  const validPhrases = useMemo(
    () => validItems.map((item) => item.phrase),
    [validItems],
  );

  const avgCharLength = useMemo(() => {
    if (validPhrases.length === 0) return 0;
    const sum = validPhrases.reduce((acc, p) => acc + p.length, 0);
    return Math.round(sum / validPhrases.length);
  }, [validPhrases]);

  const activeFormat: BatchOutputFormat =
    workbenchMode === "dice-lookup" ? "plain" : outputFormat;

  const formattedBatchText = useMemo(
    () => formatBatchOutput(validPhrases, activeFormat),
    [activeFormat, validPhrases],
  );

  const maskedBatchText = useMemo(() => {
    if (validItems.length === 0) return "";
    const maskedItems = validItems.map((item) =>
      Array.from(
        { length: Math.max(item.baseWords.length, 3) },
        () => "••••",
      ).join("-"),
    );
    return formatBatchOutput(maskedItems, activeFormat);
  }, [activeFormat, validItems]);

  const exportMeta = useMemo(
    () =>
      validPhrases.length > 0
        ? buildExportFileMeta(validPhrases, activeFormat)
        : null,
    [activeFormat, validPhrases],
  );

  const handleCopySingle = useCallback(
    async (phrase: string, index: number) => {
      const ok = await copyTextToClipboard(phrase);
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
    if (validPhrases.length === 0) return;
    const ok = await copyTextToClipboard(formattedBatchText);
    if (ok) {
      toast.success(
        validPhrases.length === 1
          ? t("toastCopiedItem")
          : t("toastCopiedAll", { count: validPhrases.length }),
      );
    } else {
      toast.error(t("toastCopyFailed"));
    }
  }, [formattedBatchText, t, validPhrases.length]);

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

  const activeError =
    workbenchMode === "generate"
      ? genOutcome && !genOutcome.ok
        ? genOutcome.error
        : null
      : diceOutcome && !diceOutcome.ok
        ? diceOutcome.error
        : null;

  const activeStrength =
    workbenchMode === "generate"
      ? genOutcome && genOutcome.ok
        ? genOutcome.strength
        : liveStrength
      : diceOutcome && diceOutcome.ok
        ? diceOutcome.strength
        : liveStrength;

  const filledSegments = strengthSegmentCount(activeStrength.level);
  const segClass = strengthSegmentClass(activeStrength.level);

  const showCustomLowSizeWarning =
    workbenchMode === "generate" &&
    wordlistId === "custom" &&
    customParsePreview?.ok &&
    customParsePreview.lowEntropyWarning;

  const modeTabs: readonly { id: WorkbenchMode; label: string }[] = [
    { id: "generate", label: t("modeGenerate") },
    { id: "dice-lookup", label: t("modeDiceLookup") },
  ];

  const separatorOptions: readonly {
    id: SeparatorMode;
    label: string;
    generateOnly?: boolean;
  }[] = [
    { id: "hyphen", label: t("sepHyphen") },
    { id: "space", label: t("sepSpace") },
    { id: "underscore", label: t("sepUnderscore") },
    { id: "dot", label: t("sepDot") },
    { id: "slash", label: t("sepSlash") },
    { id: "none", label: t("sepNone") },
    { id: "random-digit", label: t("sepRandomDigit"), generateOnly: true },
    { id: "random-symbol", label: t("sepRandomSymbol"), generateOnly: true },
    { id: "custom", label: t("sepCustom") },
  ];

  const caseOptions: readonly {
    id: CaseStyle;
    label: string;
    generateOnly?: boolean;
  }[] = [
    { id: "lowercase", label: t("caseLower") },
    { id: "title", label: t("caseTitle") },
    { id: "upper", label: t("caseUpper") },
    { id: "camel", label: t("caseCamel") },
    {
      id: "random-word-upper",
      label: t("caseRandomUpper"),
      generateOnly: true,
    },
  ];

  const diceExample =
    activeEffMeta.diceCount === 5
      ? "34152 61245 15324 42613"
      : "3415 6124 1532 4261";

  const showInteractiveRows =
    activeFormat === "plain" &&
    validItems.length > 0 &&
    validItems.length <= INTERACTIVE_LIST_THRESHOLD;

  return (
    <ToolPageLayout
      title={copy.tool("passphrase-generator", "name")}
      description={copy.tool("passphrase-generator", "description")}
      className="pp-page"
    >
      <Toaster
        position="bottom-right"
        theme={resolvedTheme}
        richColors
        closeButton
      />

      <div className="pp-shell" onKeyDown={handleKeyDown}>
        {/* Single-row compact toolbar (<= 44px desktop) */}
        <div
          className="pp-toolbar"
          role="toolbar"
          aria-label={t("toolLabel")}
        >
          {/* Left: Mode radiogroup with roving tabIndex */}
          <div className="pp-toolbar-group">
            <div
              className="pp-segmented"
              role="radiogroup"
              aria-label={t("toolLabel")}
            >
              {modeTabs.map((tab, idx) => {
                const isSelected = workbenchMode === tab.id;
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
                    className={`pp-segmented-btn${isSelected ? " is-active" : ""}`}
                    onKeyDown={(e) => handleModeKeyDown(e, idx)}
                    onClick={() => {
                      if (tab.id !== workbenchMode) {
                        setWorkbenchMode(tab.id);
                        if (
                          tab.id === "dice-lookup" &&
                          wordlistId === "custom"
                        ) {
                          setWordlistId("eff-large");
                        }
                        invalidateResults();
                      }
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Middle: Wordlist select + Batch count + Format */}
          <div className="pp-toolbar-group">
            <select
              className="pp-select"
              aria-label={t("wordlistLabel")}
              value={
                workbenchMode === "dice-lookup"
                  ? activeEffWordlistId
                  : wordlistId
              }
              onChange={(e) => {
                setWordlistId(e.target.value as WordlistId);
                invalidateResults();
              }}
            >
              <option value="eff-large">{t("wordlistEffLarge")}</option>
              <option value="eff-short-1">{t("wordlistEffShort1")}</option>
              <option value="eff-short-2">{t("wordlistEffShort2")}</option>
              {workbenchMode === "generate" && (
                <option value="custom">{t("wordlistCustom")}</option>
              )}
            </select>

            {workbenchMode === "generate" && (
              <>
                <span className="pp-toolbar-divider" aria-hidden="true" />
                <label className="pp-inline-field" htmlFor="pp-count-input">
                  <span>{t("countLabel")}</span>
                  <input
                    id="pp-count-input"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    className="pp-count-input"
                    aria-label={t("countAria")}
                    value={countInput}
                    onChange={(e) => {
                      setCountInput(e.target.value);
                      invalidateResults();
                    }}
                  />
                </label>

                <div
                  className="pp-toolbar-group"
                  role="group"
                  aria-label={t("countLabel")}
                >
                  {COUNT_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={`pp-btn pp-btn--preset pp-tabular${countInput.trim() === String(preset) ? " is-active" : ""}`}
                      onClick={() => {
                        setCountInput(String(preset));
                        invalidateResults();
                      }}
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                <span className="pp-toolbar-divider" aria-hidden="true" />

                <select
                  className="pp-select"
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
              </>
            )}
          </div>

          {/* Right: Generate/Lookup, Privacy Mask, Clear, Help */}
          <div className="pp-toolbar-group">
            <button
              type="button"
              className="pp-btn pp-btn--primary"
              disabled={
                (workbenchMode === "generate" && !csprngAvailable) || isLoading
              }
              onClick={handlePrimaryAction}
            >
              {isLoading ? (
                <Loader2 size={14} aria-hidden="true" />
              ) : workbenchMode === "generate" ? (
                <Sparkles size={14} aria-hidden="true" />
              ) : (
                <Dices size={14} aria-hidden="true" />
              )}
              <span>
                {workbenchMode === "generate"
                  ? t("actionGenerate")
                  : t("actionLookup")}
              </span>
            </button>

            <button
              type="button"
              className={`pp-btn${maskPassphrases ? " pp-btn--active" : ""}`}
              aria-pressed={maskPassphrases}
              aria-label={t("actionMaskAria")}
              onClick={() => setMaskPassphrases((prev) => !prev)}
            >
              {maskPassphrases ? (
                <EyeOff size={14} aria-hidden="true" />
              ) : (
                <Eye size={14} aria-hidden="true" />
              )}
              <span>
                {maskPassphrases ? t("actionMaskOn") : t("actionMaskOff")}
              </span>
            </button>

            <button
              type="button"
              className="pp-btn"
              disabled={isCleanInitialState}
              onClick={handleClear}
            >
              <Eraser size={14} aria-hidden="true" />
              <span>{t("actionClear")}</span>
            </button>

            <ToolHelpButton toolId="passphrase-generator" />
          </div>
        </div>

        {/* Status / Warning / Error Banners (zero height when idle) */}
        {workbenchMode === "generate" && !csprngAvailable && (
          <div className="pp-banner pp-banner--error" role="alert">
            <AlertCircle size={15} aria-hidden="true" />
            <span className="pp-banner-title">{t("statusErrorTitle")}</span>
            <span>{t("csprngUnavailableBanner")}</span>
          </div>
        )}

        {isLoading && (
          <div className="pp-banner pp-banner--status" role="status">
            <Loader2 size={15} aria-hidden="true" />
            <span>{t("loadingWordlistStatus")}</span>
          </div>
        )}

        {activeError && (
          <div className="pp-banner pp-banner--error" role="alert">
            <AlertCircle size={15} aria-hidden="true" />
            <span className="pp-banner-title">{t("statusErrorTitle")}</span>
            <span>
              {t(errorCodeToI18nKey(activeError.code), {
                min: activeError.min,
                max: activeError.max,
                available: activeError.available,
                groupIndex: activeError.groupIndex,
                expectedDigits: activeError.expectedDigits,
              })}
            </span>
          </div>
        )}

        {!activeError && showCustomLowSizeWarning && (
          <div className="pp-banner pp-banner--warning" role="status">
            <AlertTriangle size={15} aria-hidden="true" />
            <span>{t("customLowSizeWarn")}</span>
          </div>
        )}

        {/* Dual-pane workspace */}
        <div className="pp-workspace">
          {/* Left pane: Rules & Transparent Entropy Breakdown */}
          <section
            className="pp-pane"
            aria-label={
              workbenchMode === "generate"
                ? t("optionsTitle")
                : t("diceOptionsTitle")
            }
          >
            <div className="pp-pane-header">
              <div className="pp-pane-title-group">
                <h2 className="pp-pane-title">
                  {workbenchMode === "generate"
                    ? t("optionsTitle")
                    : t("diceOptionsTitle")}
                </h2>
              </div>
              <span className="pp-badge pp-badge--info">
                <ShieldCheck size={12} aria-hidden="true" />
                <span>
                  {workbenchMode === "generate"
                    ? t("csprngBadge")
                    : t("offlineDiceBadge")}
                </span>
              </span>
            </div>

            <div className="pp-pane-body">
              {workbenchMode === "generate" ? (
                <>
                  {/* Word count control */}
                  <div className="pp-section">
                    <div className="pp-label-row">
                      <label
                        className="pp-field-label"
                        htmlFor="pp-word-count"
                      >
                        {t("wordCountLabel")}
                      </label>
                      <div className="pp-preset-row">
                        {WORD_COUNT_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            className={`pp-btn pp-btn--xs pp-tabular${wordCount === preset ? " pp-btn--active" : ""}`}
                            onClick={() => {
                              setWordCount(preset);
                              invalidateResults();
                            }}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="pp-slider-row">
                      <input
                        id="pp-word-count"
                        type="range"
                        className="pp-slider"
                        min={PASSPHRASE_LIMITS.MIN_WORD_COUNT}
                        max={PASSPHRASE_LIMITS.MAX_WORD_COUNT}
                        value={wordCount}
                        onChange={(e) => {
                          setWordCount(Number(e.target.value));
                          invalidateResults();
                        }}
                      />
                      <input
                        type="number"
                        className="pp-count-input"
                        aria-label={t("wordCountAria")}
                        min={PASSPHRASE_LIMITS.MIN_WORD_COUNT}
                        max={PASSPHRASE_LIMITS.MAX_WORD_COUNT}
                        value={wordCount}
                        onChange={(e) => {
                          const next = Number(e.target.value);
                          if (Number.isFinite(next)) {
                            setWordCount(next);
                            invalidateResults();
                          }
                        }}
                      />
                    </div>
                  </div>

                  {/* Custom wordlist panel (expanded only when wordlistId === "custom") */}
                  {wordlistId === "custom" && (
                    <div className="pp-section">
                      <div className="pp-label-row">
                        <label
                          className="pp-field-label"
                          htmlFor="pp-custom-wordlist"
                        >
                          {t("customWordlistLabel")}
                        </label>
                        <button
                          type="button"
                          className="pp-btn pp-btn--xs"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <Upload size={12} aria-hidden="true" />
                          <span>{t("actionImportTxt")}</span>
                        </button>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".txt,text/plain"
                          hidden
                          onChange={handleImportFileChange}
                        />
                      </div>

                      <textarea
                        id="pp-custom-wordlist"
                        className="pp-textarea"
                        autoComplete="off"
                        spellCheck={false}
                        placeholder={t("customWordlistPlaceholder")}
                        value={customWordlistText}
                        onChange={(e) => {
                          setCustomWordlistText(e.target.value);
                          invalidateResults();
                        }}
                      />

                      <div className="pp-label-row">
                        <label className="pp-checkbox-label">
                          <input
                            type="checkbox"
                            checked={customIgnoreCase}
                            onChange={(e) => {
                              setCustomIgnoreCase(e.target.checked);
                              invalidateResults();
                            }}
                          />
                          <span>{t("customIgnoreCaseLabel")}</span>
                        </label>
                      </div>

                      <p className="pp-helper-text pp-tabular">
                        {customParsePreview && customParsePreview.ok
                          ? t("customStatsLine", {
                              raw: customParsePreview.rawEntryCount,
                              unique: customParsePreview.uniqueCount,
                              bits: (
                                Math.round(
                                  Math.log2(customParsePreview.uniqueCount) *
                                    100,
                                ) / 100
                              ).toFixed(2),
                            })
                          : t("customStatsEmpty")}
                      </p>
                      {customParsePreview?.ok && customParsePreview.hadBom && (
                        <p className="pp-helper-text">{t("customBomNote")}</p>
                      )}
                    </div>
                  )}
                </>
              ) : (
                /* Physical Dice Lookup input section */
                <div className="pp-section">
                  <div className="pp-label-row">
                    <label className="pp-field-label" htmlFor="pp-dice-input">
                      {t("dicePromptTitle", {
                        diceCount: activeEffMeta.diceCount,
                      })}
                    </label>
                    <span className="pp-badge pp-tabular">
                      {t("diceDetectedGroups", {
                        count: detectedDiceGroupCount,
                        max: PASSPHRASE_LIMITS.MAX_DICE_ROLL_GROUPS,
                      })}
                    </span>
                  </div>

                  <textarea
                    id="pp-dice-input"
                    className="pp-textarea"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={t("diceInputPlaceholder", {
                      example: diceExample,
                    })}
                    value={diceInput}
                    onChange={(e) => {
                      setDiceInput(e.target.value);
                      invalidateResults();
                    }}
                  />

                  <p className="pp-helper-text">
                    {t("dicePromptHint", {
                      diceCount: activeEffMeta.diceCount,
                      example: diceExample,
                    })}
                  </p>
                  <p className="pp-helper-text">{t("dicePrivacyNote")}</p>
                </div>
              )}

              {/* Separator selector (shared between modes) */}
              <div className="pp-section">
                <span className="pp-field-label">{t("separatorLabel")}</span>
                <div className="pp-chip-grid">
                  {separatorOptions
                    .filter(
                      (opt) =>
                        workbenchMode === "generate" || !opt.generateOnly,
                    )
                    .map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={`pp-btn pp-btn--xs${separatorMode === opt.id ? " pp-btn--active" : ""}`}
                        onClick={() => {
                          setSeparatorMode(opt.id);
                          invalidateResults();
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                </div>
                {separatorMode === "custom" && (
                  <input
                    type="text"
                    className="pp-input pp-mono"
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={PASSPHRASE_LIMITS.MAX_SEPARATOR_LENGTH}
                    placeholder={t("customSeparatorPlaceholder")}
                    value={customSeparator}
                    onChange={(e) => {
                      setCustomSeparator(e.target.value);
                      invalidateResults();
                    }}
                  />
                )}
              </div>

              {/* Case style selector */}
              <div className="pp-section">
                <span className="pp-field-label">{t("caseStyleLabel")}</span>
                <div className="pp-chip-grid">
                  {caseOptions
                    .filter(
                      (opt) =>
                        workbenchMode === "generate" || !opt.generateOnly,
                    )
                    .map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={`pp-btn pp-btn--xs${caseStyle === opt.id ? " pp-btn--active" : ""}`}
                        onClick={() => {
                          setCaseStyle(opt.id);
                          invalidateResults();
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                </div>
              </div>

              {/* Compliance & security switches (generate mode) */}
              {workbenchMode === "generate" && (
                <div className="pp-section">
                  <span className="pp-field-label">{t("rulesTitle")}</span>
                  <div className="pp-switch-list">
                    <label className="pp-checkbox-label">
                      <input
                        type="checkbox"
                        checked={noDuplicateWords}
                        onChange={(e) => {
                          setNoDuplicateWords(e.target.checked);
                          invalidateResults();
                        }}
                      />
                      <span>{t("noDuplicateWordsLabel")}</span>
                    </label>

                    <div className="pp-toggle-row">
                      <label className="pp-checkbox-label">
                        <input
                          type="checkbox"
                          checked={appendNumber}
                          onChange={(e) => {
                            setAppendNumber(e.target.checked);
                            invalidateResults();
                          }}
                        />
                        <span>{t("appendNumberLabel")}</span>
                      </label>
                      {appendNumber && (
                        <div className="pp-subcontrols">
                          <select
                            className="pp-select pp-tabular"
                            aria-label={t("extraCountLabel")}
                            value={extraDigits}
                            onChange={(e) => {
                              setExtraDigits(Number(e.target.value));
                              invalidateResults();
                            }}
                          >
                            {[1, 2, 3, 4].map((n) => (
                              <option key={n} value={n}>
                                {n}
                              </option>
                            ))}
                          </select>
                          <select
                            className="pp-select"
                            aria-label={t("appendNumberLabel")}
                            value={numberPosition}
                            onChange={(e) => {
                              setNumberPosition(
                                e.target.value as AppendPosition,
                              );
                              invalidateResults();
                            }}
                          >
                            <option value="random-word">
                              {t("posRandomWord")}
                            </option>
                            <option value="end">{t("posEnd")}</option>
                          </select>
                        </div>
                      )}
                    </div>

                    <div className="pp-toggle-row">
                      <label className="pp-checkbox-label">
                        <input
                          type="checkbox"
                          checked={appendSymbol}
                          onChange={(e) => {
                            setAppendSymbol(e.target.checked);
                            invalidateResults();
                          }}
                        />
                        <span>{t("appendSymbolLabel")}</span>
                      </label>
                      {appendSymbol && (
                        <div className="pp-subcontrols">
                          <select
                            className="pp-select pp-tabular"
                            aria-label={t("extraSymbolCountLabel")}
                            value={extraSymbols}
                            onChange={(e) => {
                              setExtraSymbols(Number(e.target.value));
                              invalidateResults();
                            }}
                          >
                            {[1, 2, 3, 4].map((n) => (
                              <option key={n} value={n}>
                                {n}
                              </option>
                            ))}
                          </select>
                          <select
                            className="pp-select"
                            aria-label={t("appendSymbolLabel")}
                            value={symbolPosition}
                            onChange={(e) => {
                              setSymbolPosition(
                                e.target.value as AppendPosition,
                              );
                              invalidateResults();
                            }}
                          >
                            <option value="random-word">
                              {t("posRandomWord")}
                            </option>
                            <option value="end">{t("posEnd")}</option>
                          </select>
                        </div>
                      )}
                    </div>

                    {wordlistId !== "custom" && (
                      <label className="pp-checkbox-label">
                        <input
                          type="checkbox"
                          checked={showDiceCodes}
                          onChange={(e) => setShowDiceCodes(e.target.checked)}
                        />
                        <span>{t("showDiceCodesLabel")}</span>
                      </label>
                    )}
                  </div>
                </div>
              )}

              {/* Itemised Theoretical Entropy & Strength Card */}
              <div className="pp-strength-card">
                <div className="pp-label-row">
                  <span className="pp-field-label">{t("strengthTitle")}</span>
                  <div className="pp-toolbar-group">
                    <span className="pp-badge pp-mono pp-tabular">
                      {t("strengthBits", {
                        bits: activeStrength.entropyBits.toFixed(1),
                      })}
                    </span>
                    <span
                      className={`pp-badge ${strengthBadgeClass(activeStrength.level)}`}
                    >
                      {t(strengthLevelToI18nKey(activeStrength.level))}
                    </span>
                  </div>
                </div>

                <div className="pp-strength-bars" aria-hidden="true">
                  {[1, 2, 3, 4, 5].map((seg) => (
                    <div
                      key={seg}
                      className={`pp-strength-seg${seg <= filledSegments ? ` ${segClass}` : ""}`}
                    />
                  ))}
                </div>

                <div className="pp-strength-meta pp-tabular">
                  <span>
                    {t("strengthBreakdown", {
                      words: activeStrength.breakdown.wordsBits.toFixed(1),
                      extra: activeStrength.breakdown.extraBits.toFixed(1),
                    })}
                  </span>
                </div>

                <div className="pp-crack-grid">
                  <div className="pp-crack-cell">
                    <span className="pp-crack-label">
                      {t("strengthSlowHash")}
                    </span>
                    <span className="pp-crack-value">
                      {t(crackUnitToI18nKey(activeStrength.slowHashCrackTime), {
                        value: activeStrength.slowHashCrackTime.value,
                      })}
                    </span>
                  </div>
                  <div className="pp-crack-cell">
                    <span className="pp-crack-label">
                      {t("strengthFastGpu")}
                    </span>
                    <span className="pp-crack-value">
                      {t(crackUnitToI18nKey(activeStrength.fastGpuCrackTime), {
                        value: activeStrength.fastGpuCrackTime.value,
                      })}
                    </span>
                  </div>
                </div>

                <p className="pp-helper-text">
                  {t("strengthDeterministicNote")} {t("strengthLocalNote")}
                </p>

                {activeStrength.lowEntropyWarning &&
                  activeStrength.entropyBits > 0 && (
                    <div className="pp-strength-warning" role="status">
                      <AlertTriangle size={14} aria-hidden="true" />
                      <span>{t("strengthLowWarning")}</span>
                    </div>
                  )}
              </div>
            </div>
          </section>

          {/* Right pane: Read-only Passphrase Output & Export */}
          <section
            className="pp-pane pp-pane--output"
            aria-label={
              workbenchMode === "generate"
                ? t("outputTitle")
                : t("outputTitleDice")
            }
          >
            <div className="pp-pane-header">
              <div className="pp-pane-title-group">
                <h2 className="pp-pane-title">
                  {workbenchMode === "generate"
                    ? t("outputTitle")
                    : t("outputTitleDice")}
                </h2>
                {validItems.length > 0 && (
                  <>
                    <span className="pp-badge pp-tabular">
                      {validItems.length === 1
                        ? t("outputCountSingle")
                        : t("outputCount", { count: validItems.length })}
                    </span>
                    <span className="pp-badge pp-tabular">
                      {t("outputAvgLen", { len: avgCharLength })}
                    </span>
                  </>
                )}
              </div>

              <div className="pp-toolbar-group">
                {showInteractiveRows && (
                  <button
                    type="button"
                    className={`pp-btn pp-btn--sm${highlightTokens ? " pp-btn--active" : ""}`}
                    aria-pressed={highlightTokens}
                    aria-label={t("actionHighlightAria")}
                    onClick={() => setHighlightTokens((prev) => !prev)}
                  >
                    <Palette size={13} aria-hidden="true" />
                    <span>{t("actionHighlight")}</span>
                  </button>
                )}

                <button
                  type="button"
                  className="pp-btn pp-btn--sm"
                  disabled={validPhrases.length === 0}
                  onClick={() => void handleCopyAll()}
                >
                  <Copy size={13} aria-hidden="true" />
                  <span>{t("actionCopyAll")}</span>
                </button>

                <button
                  type="button"
                  className="pp-btn pp-btn--sm"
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

            <div className="pp-output-body">
              {maskPassphrases && validItems.length > 0 && (
                <div className="pp-masked-banner" role="status">
                  {t("outputMaskedNotice")}
                </div>
              )}

              {validItems.length === 0 ? (
                <div className="pp-empty-state">
                  <Dices size={28} aria-hidden="true" />
                  <p className="pp-empty-title">
                    {workbenchMode === "generate"
                      ? t("outputEmptyTitle")
                      : t("outputDiceEmptyTitle")}
                  </p>
                  <p className="pp-empty-hint">
                    {workbenchMode === "generate"
                      ? t("outputEmptyHint")
                      : t("outputDiceEmptyHint")}
                  </p>
                </div>
              ) : showInteractiveRows ? (
                <ol className="pp-list">
                  {validItems.map((item, idx) => (
                    <li key={idx} className="pp-row">
                      <div className="pp-row-main">
                        <span className="pp-row-index pp-mono pp-tabular">
                          {idx + 1}
                        </span>
                        <span className="pp-row-value pp-mono">
                          {renderPassphraseTokens(
                            item,
                            highlightTokens,
                            maskPassphrases,
                          )}
                        </span>
                        <button
                          type="button"
                          className="pp-btn pp-btn--xs"
                          onClick={() => void handleCopySingle(item.phrase, idx)}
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
                      </div>

                      {(showDiceCodes || workbenchMode === "dice-lookup") &&
                        item.diceRolls &&
                        item.diceRolls.length > 0 &&
                        !maskPassphrases && (
                          <div className="pp-row-dice pp-mono pp-tabular">
                            {item.diceRolls
                              .map((roll, rIdx) => `${roll} (${item.baseWords[rIdx]})`)
                              .join(" · ")}
                          </div>
                        )}
                    </li>
                  ))}
                </ol>
              ) : (
                <textarea
                  className="pp-output-textarea"
                  readOnly
                  spellCheck={false}
                  aria-label={t("outputTitle")}
                  value={maskPassphrases ? maskedBatchText : formattedBatchText}
                />
              )}
            </div>

            <div className="pp-output-footer">{t("outputFooterPrivacy")}</div>
          </section>
        </div>
      </div>
    </ToolPageLayout>
  );
}
