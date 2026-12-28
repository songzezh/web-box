/**
 * @file T-38 Base32 / Base58 Encode & Decode tool page (FEAT-T-38).
 *
 * Security & architecture guarantees:
 * - Pure local browser in-memory execution via `src/utils/base32Base58/`.
 * - Secret-grade privacy: ZERO uploads, ZERO third-party requests, ZERO console logging,
 *   ZERO browser persistent storage writes, ZERO sensitive input in errors.
 * - Content-First layout: no large page heading, single-row compact toolbar (<= 44px desktop),
 *   roving-tabindex radiogroups, scrollbar-gutter: stable, tabular-nums, light/dark mode,
 *   and Sticky Footer safe.
 */
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type SyntheticEvent,
} from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRightLeft,
  Binary,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Crosshair,
  Download,
  Eraser,
  FileCode2,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
  WrapText,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  BASE32_BASE58_LIMITS,
  DEFAULT_BASE32_BASE58_OPTIONS,
  computeBase32Base58InputMetrics,
  getCodePointSelectionEnd,
  positionToUtf16Offset,
  utf16OffsetToPosition,
  type Base32Base58Algorithm,
  type Base32Base58ErrorCode,
  type Base32Base58Options,
  type Base32Base58Outcome,
  type Base32Base58Position,
  type Base32GroupSeparator,
  type Base32GroupSize,
  type Base32Variant,
  type Base58Variant,
  type CodecDirection,
  type DataFormat,
  type HexOutputCase,
  type OutputCase,
} from "../../utils/base32Base58/index.ts";
import { base32Base58ErrorCodeToKey, useBase32Base58Translation } from "./i18n";
import { BASE32_BASE58_SAMPLES, type Base32Base58SampleItem } from "./samples";
import { Base32Base58TaskController } from "./taskController";
import "./base32-base58.css";

const ALGORITHM_OPTIONS: readonly Base32Base58Algorithm[] = [
  "base32",
  "base58",
];
const FORMAT_OPTIONS: readonly DataFormat[] = ["utf8", "hex"];

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function Base32Base58Page() {
  const copy = useCatalogTranslation();
  const { t, isZh } = useBase32Base58Translation();
  const { resolvedTheme } = useTheme();

  // Strictly in-memory workbench state; starts clean/empty (examples are user-triggered only).
  const [input, setInput] = useState("");
  const [algorithm, setAlgorithm] = useState<Base32Base58Algorithm>(
    DEFAULT_BASE32_BASE58_OPTIONS.algorithm,
  );
  const [dataFormat, setDataFormat] = useState<DataFormat>(
    DEFAULT_BASE32_BASE58_OPTIONS.dataFormat,
  );
  const [hexCase, setHexCase] = useState<HexOutputCase>(
    DEFAULT_BASE32_BASE58_OPTIONS.hexCase,
  );
  const [hexSpaced, setHexSpaced] = useState<boolean>(
    DEFAULT_BASE32_BASE58_OPTIONS.hexSpaced,
  );

  // Base32 options
  const [base32Variant, setBase32Variant] = useState<Base32Variant>(
    DEFAULT_BASE32_BASE58_OPTIONS.base32.variant,
  );
  const [base32Padding, setBase32Padding] = useState<boolean>(
    DEFAULT_BASE32_BASE58_OPTIONS.base32.padding,
  );
  const [base32OutputCase, setBase32OutputCase] = useState<OutputCase>(
    DEFAULT_BASE32_BASE58_OPTIONS.base32.outputCase,
  );
  const [base32GroupSize, setBase32GroupSize] = useState<Base32GroupSize>(
    DEFAULT_BASE32_BASE58_OPTIONS.base32.groupSize,
  );
  const [base32GroupSeparator, setBase32GroupSeparator] =
    useState<Base32GroupSeparator>(
      DEFAULT_BASE32_BASE58_OPTIONS.base32.groupSeparator,
    );
  const [base32IgnoreWhitespace, setBase32IgnoreWhitespace] = useState<boolean>(
    DEFAULT_BASE32_BASE58_OPTIONS.base32.ignoreWhitespace,
  );
  const [base32IgnoreCase, setBase32IgnoreCase] = useState<boolean>(
    DEFAULT_BASE32_BASE58_OPTIONS.base32.ignoreCase,
  );
  const [base32StrictPadding, setBase32StrictPadding] = useState<boolean>(
    DEFAULT_BASE32_BASE58_OPTIONS.base32.strictPadding,
  );
  const [base32StrictTrailingBits, setBase32StrictTrailingBits] =
    useState<boolean>(DEFAULT_BASE32_BASE58_OPTIONS.base32.strictTrailingBits);

  // Base58 options
  const [base58Variant, setBase58Variant] = useState<Base58Variant>(
    DEFAULT_BASE32_BASE58_OPTIONS.base58.variant,
  );
  const [base58IgnoreWhitespace, setBase58IgnoreWhitespace] = useState<boolean>(
    DEFAULT_BASE32_BASE58_OPTIONS.base58.ignoreWhitespace,
  );

  const [lastDirection, setLastDirection] = useState<CodecDirection>("encode");

  // Pure view toggles (never mutate text or copy/download output)
  const [inputWrap, setInputWrap] = useState(true);
  const [outputWrap, setOutputWrap] = useState(true);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [samplesOpen, setSamplesOpen] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  // Task & feedback state
  const [outcome, setOutcome] = useState<Base32Base58Outcome | null>(null);
  const [fileError, setFileError] = useState<{
    code: Base32Base58ErrorCode | "FILE_READ_FAILED";
    maxBytes?: number;
  } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [cursorPos, setCursorPos] = useState<Base32Base58Position>({
    line: 1,
    column: 1,
  });

  const [controller] = useState(() => new Base32Base58TaskController());
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const algoBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const formatBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const advancedWrapRef = useRef<HTMLDivElement | null>(null);
  const samplesWrapRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRevokesRef = useRef<Map<ReturnType<typeof setTimeout>, string>>(
    new Map(),
  );

  useEffect(() => {
    const revokes = pendingRevokesRef.current;
    return () => {
      controller.dispose();
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      for (const [timerId, url] of revokes.entries()) {
        clearTimeout(timerId);
        URL.revokeObjectURL(url);
      }
      revokes.clear();
    };
  }, [controller]);

  // Close popovers on outside click or Escape
  useEffect(() => {
    if (!advancedOpen && !samplesOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        advancedOpen &&
        advancedWrapRef.current &&
        !advancedWrapRef.current.contains(target)
      ) {
        setAdvancedOpen(false);
      }
      if (
        samplesOpen &&
        samplesWrapRef.current &&
        !samplesWrapRef.current.contains(target)
      ) {
        setSamplesOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAdvancedOpen(false);
        setSamplesOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [advancedOpen, samplesOpen]);

  const invalidateResult = useCallback(() => {
    controller.invalidate();
    setOutcome(null);
    setFileError(null);
    setIsProcessing(false);
  }, [controller]);

  const currentOptions = useMemo<Base32Base58Options>(
    () => ({
      algorithm,
      dataFormat,
      hexCase,
      hexSpaced,
      base32: {
        variant: base32Variant,
        padding: base32Padding,
        outputCase: base32OutputCase,
        groupSize: base32GroupSize,
        groupSeparator: base32GroupSeparator,
        ignoreWhitespace: base32IgnoreWhitespace,
        ignoreCase: base32IgnoreCase,
        strictPadding: base32StrictPadding,
        strictTrailingBits: base32StrictTrailingBits,
      },
      base58: {
        variant: base58Variant,
        ignoreWhitespace: base58IgnoreWhitespace,
      },
    }),
    [
      algorithm,
      dataFormat,
      hexCase,
      hexSpaced,
      base32Variant,
      base32Padding,
      base32OutputCase,
      base32GroupSize,
      base32GroupSeparator,
      base32IgnoreWhitespace,
      base32IgnoreCase,
      base32StrictPadding,
      base32StrictTrailingBits,
      base58Variant,
      base58IgnoreWhitespace,
    ],
  );

  const runOperation = useCallback(
    (
      direction: CodecDirection,
      overrideOptions?: Base32Base58Options,
      overrideSource?: string,
    ) => {
      setFileError(null);
      setLastDirection(direction);
      const sourceToRun = overrideSource ?? input;
      const optsToRun = overrideOptions ?? currentOptions;

      controller.submit(sourceToRun, direction, optsToRun, {
        onStart: () => {
          setIsProcessing(true);
          setOutcome(null);
        },
        onComplete: (_taskId, result) => {
          setIsProcessing(false);
          setOutcome(result);
        },
      });
    },
    [controller, currentOptions, input],
  );

  const handleViewAsHex = useCallback(() => {
    setDataFormat("hex");
    const nextOptions: Base32Base58Options = {
      ...currentOptions,
      dataFormat: "hex",
    };
    runOperation("decode", nextOptions);
  }, [currentOptions, runOperation]);

  const handleAlgorithmChange = useCallback(
    (nextAlgo: Base32Base58Algorithm) => {
      if (nextAlgo === algorithm) return;
      setAlgorithm(nextAlgo);
      invalidateResult();
    },
    [algorithm, invalidateResult],
  );

  const handleAlgoRadioKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLButtonElement>, idx: number) => {
      let nextIdx = -1;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        nextIdx = (idx + 1) % ALGORITHM_OPTIONS.length;
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        nextIdx =
          (idx - 1 + ALGORITHM_OPTIONS.length) % ALGORITHM_OPTIONS.length;
      } else if (e.key === "Home") {
        nextIdx = 0;
      } else if (e.key === "End") {
        nextIdx = ALGORITHM_OPTIONS.length - 1;
      }
      if (nextIdx >= 0) {
        e.preventDefault();
        handleAlgorithmChange(ALGORITHM_OPTIONS[nextIdx]);
        algoBtnRefs.current[nextIdx]?.focus();
      }
    },
    [handleAlgorithmChange],
  );

  const handleDataFormatChange = useCallback(
    (nextFmt: DataFormat) => {
      if (nextFmt === dataFormat) return;
      setDataFormat(nextFmt);
      invalidateResult();
    },
    [dataFormat, invalidateResult],
  );

  const handleFormatRadioKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLButtonElement>, idx: number) => {
      let nextIdx = -1;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        nextIdx = (idx + 1) % FORMAT_OPTIONS.length;
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        nextIdx = (idx - 1 + FORMAT_OPTIONS.length) % FORMAT_OPTIONS.length;
      } else if (e.key === "Home") {
        nextIdx = 0;
      } else if (e.key === "End") {
        nextIdx = FORMAT_OPTIONS.length - 1;
      }
      if (nextIdx >= 0) {
        e.preventDefault();
        handleDataFormatChange(FORMAT_OPTIONS[nextIdx]);
        formatBtnRefs.current[nextIdx]?.focus();
      }
    },
    [handleDataFormatChange],
  );

  const handleBase32VariantChange = useCallback(
    (nextVariant: Base32Variant) => {
      setBase32Variant(nextVariant);
      // Crockford omits '=' padding by specification; RFC 4648 / Base32hex default to padded.
      setBase32Padding(nextVariant !== "crockford");
      invalidateResult();
    },
    [invalidateResult],
  );

  const handleInputChange = useCallback(
    (e: ChangeEvent<HTMLTextAreaElement>) => {
      setInput(e.target.value);
      invalidateResult();
    },
    [invalidateResult],
  );

  const syncCursor = useCallback((el: HTMLTextAreaElement | null) => {
    if (!el) return;
    const pos = utf16OffsetToPosition(el.value, el.selectionStart ?? 0);
    setCursorPos((prev) =>
      prev.line === pos.line && prev.column === pos.column ? prev : pos,
    );
  }, []);

  const handleTextareaSelect = useCallback(
    (e: SyntheticEvent<HTMLTextAreaElement>) => {
      syncCursor(e.currentTarget);
    },
    [syncCursor],
  );

  const handleTextareaKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
      if (e.nativeEvent.isComposing) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        if (e.shiftKey) {
          runOperation("decode");
        } else {
          runOperation(lastDirection);
        }
      }
    },
    [lastDirection, runOperation],
  );

  const jumpToPosition = useCallback(
    (pos: Base32Base58Position) => {
      const el = inputRef.current;
      if (!el) return;
      const start = positionToUtf16Offset(input, pos);
      const end = getCodePointSelectionEnd(input, start);
      el.focus();
      el.setSelectionRange(start, end);
      setCursorPos(pos);

      const lineHeight = 20.8;
      const targetTop = Math.max(
        0,
        (pos.line - 1) * lineHeight - el.clientHeight / 2 + lineHeight,
      );
      el.scrollTop = targetTop;
    },
    [input],
  );

  const hasValidOutput = Boolean(outcome?.ok);
  const outputText = outcome?.ok ? outcome.output : "";

  const handleSwapOrBackfill = useCallback(() => {
    if (!outcome?.ok) return;
    setInput(outcome.output);
    invalidateResult();
    setCursorPos({ line: 1, column: 1 });
    inputRef.current?.focus();
  }, [invalidateResult, outcome]);

  const isCleanInitialState =
    input === "" &&
    outcome === null &&
    fileError === null &&
    !isProcessing &&
    algorithm === DEFAULT_BASE32_BASE58_OPTIONS.algorithm &&
    dataFormat === DEFAULT_BASE32_BASE58_OPTIONS.dataFormat &&
    hexCase === DEFAULT_BASE32_BASE58_OPTIONS.hexCase &&
    hexSpaced === DEFAULT_BASE32_BASE58_OPTIONS.hexSpaced &&
    base32Variant === DEFAULT_BASE32_BASE58_OPTIONS.base32.variant &&
    base32Padding === DEFAULT_BASE32_BASE58_OPTIONS.base32.padding &&
    base32OutputCase === DEFAULT_BASE32_BASE58_OPTIONS.base32.outputCase &&
    base32GroupSize === DEFAULT_BASE32_BASE58_OPTIONS.base32.groupSize &&
    base32GroupSeparator ===
      DEFAULT_BASE32_BASE58_OPTIONS.base32.groupSeparator &&
    base32IgnoreWhitespace ===
      DEFAULT_BASE32_BASE58_OPTIONS.base32.ignoreWhitespace &&
    base32IgnoreCase === DEFAULT_BASE32_BASE58_OPTIONS.base32.ignoreCase &&
    base32StrictPadding ===
      DEFAULT_BASE32_BASE58_OPTIONS.base32.strictPadding &&
    base32StrictTrailingBits ===
      DEFAULT_BASE32_BASE58_OPTIONS.base32.strictTrailingBits &&
    base58Variant === DEFAULT_BASE32_BASE58_OPTIONS.base58.variant &&
    base58IgnoreWhitespace ===
      DEFAULT_BASE32_BASE58_OPTIONS.base58.ignoreWhitespace &&
    lastDirection === "encode";

  const handleClear = useCallback(() => {
    invalidateResult();
    setInput("");
    setAlgorithm(DEFAULT_BASE32_BASE58_OPTIONS.algorithm);
    setDataFormat(DEFAULT_BASE32_BASE58_OPTIONS.dataFormat);
    setHexCase(DEFAULT_BASE32_BASE58_OPTIONS.hexCase);
    setHexSpaced(DEFAULT_BASE32_BASE58_OPTIONS.hexSpaced);
    setBase32Variant(DEFAULT_BASE32_BASE58_OPTIONS.base32.variant);
    setBase32Padding(DEFAULT_BASE32_BASE58_OPTIONS.base32.padding);
    setBase32OutputCase(DEFAULT_BASE32_BASE58_OPTIONS.base32.outputCase);
    setBase32GroupSize(DEFAULT_BASE32_BASE58_OPTIONS.base32.groupSize);
    setBase32GroupSeparator(
      DEFAULT_BASE32_BASE58_OPTIONS.base32.groupSeparator,
    );
    setBase32IgnoreWhitespace(
      DEFAULT_BASE32_BASE58_OPTIONS.base32.ignoreWhitespace,
    );
    setBase32IgnoreCase(DEFAULT_BASE32_BASE58_OPTIONS.base32.ignoreCase);
    setBase32StrictPadding(DEFAULT_BASE32_BASE58_OPTIONS.base32.strictPadding);
    setBase32StrictTrailingBits(
      DEFAULT_BASE32_BASE58_OPTIONS.base32.strictTrailingBits,
    );
    setBase58Variant(DEFAULT_BASE32_BASE58_OPTIONS.base58.variant);
    setBase58IgnoreWhitespace(
      DEFAULT_BASE32_BASE58_OPTIONS.base58.ignoreWhitespace,
    );
    setLastDirection("encode");
    setCursorPos({ line: 1, column: 1 });
    setAdvancedOpen(false);
    setSamplesOpen(false);
  }, [invalidateResult]);

  const handleCopy = useCallback(async () => {
    if (!outcome?.ok) return;
    try {
      await navigator.clipboard.writeText(outcome.output);
      setCopied(true);
      toast.success(t("toast.copied"));
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error(t("toast.copyFailed"));
    }
  }, [outcome, t]);

  const handleDownload = useCallback(() => {
    if (!outcome?.ok) return;
    try {
      // Export raw UTF-8 text without BOM
      const blob = new Blob([outcome.output], {
        type: "text/plain;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${outcome.algorithm}-${outcome.variant}-${outcome.direction}.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      const timerId = setTimeout(() => {
        URL.revokeObjectURL(url);
        pendingRevokesRef.current.delete(timerId);
      }, 1500);
      pendingRevokesRef.current.set(timerId, url);
      toast.success(t("toast.downloaded"));
    } catch {
      toast.error(t("toast.downloadFailed"));
    }
  }, [outcome, t]);

  const loadLocalFile = useCallback(
    (file: File | null | undefined) => {
      if (!file) return;
      const maxBytes =
        algorithm === "base32"
          ? BASE32_BASE58_LIMITS.maxBase32InputBytes
          : BASE32_BASE58_LIMITS.maxBase58InputBytes;
      if (file.size > maxBytes) {
        invalidateResult();
        setFileError({ code: "INPUT_TOO_LARGE", maxBytes });
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const text = typeof reader.result === "string" ? reader.result : "";
        invalidateResult();
        setInput(text);
        setCursorPos({ line: 1, column: 1 });
        toast.success(t("toast.fileLoaded"));
      };
      reader.onerror = () => {
        invalidateResult();
        setFileError({ code: "FILE_READ_FAILED" });
      };
      reader.readAsText(file, "utf-8");
    },
    [algorithm, invalidateResult, t],
  );

  const handleFileChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      loadLocalFile(e.target.files?.[0]);
      e.target.value = "";
    },
    [loadLocalFile],
  );

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsDragOver(false);
    }
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragOver(false);
      loadLocalFile(e.dataTransfer.files?.[0]);
    },
    [loadLocalFile],
  );

  const handleLoadSample = useCallback(
    (sample: Base32Base58SampleItem) => {
      invalidateResult();
      setAlgorithm(sample.algorithm);
      setDataFormat(sample.dataFormat);
      if (sample.algorithm === "base32") {
        const v = sample.variant as Base32Variant;
        setBase32Variant(v);
        setBase32Padding(sample.padding ?? v !== "crockford");
      } else {
        setBase58Variant(sample.variant as Base58Variant);
      }
      setInput(sample.content);
      setCursorPos({ line: 1, column: 1 });
      setSamplesOpen(false);
      toast.success(t("toast.sampleLoaded"));
    },
    [invalidateResult, t],
  );

  // Deferred metrics for large inputs
  const deferredInput = useDeferredValue(input);
  const inputMetrics = useMemo(
    () => computeBase32Base58InputMetrics(deferredInput, dataFormat),
    [deferredInput, dataFormat],
  );

  const activeError = useMemo(() => {
    if (fileError) {
      return {
        code: fileError.code,
        maxBytes: fileError.maxBytes,
        position: undefined as Base32Base58Position | undefined,
        byteLength: undefined as number | undefined,
        missingCapabilities: undefined as string[] | undefined,
      };
    }
    if (outcome && !outcome.ok) {
      return outcome.error;
    }
    return null;
  }, [fileError, outcome]);

  const errorMessage = useMemo(() => {
    if (!activeError) return "";
    const key = base32Base58ErrorCodeToKey(activeError.code);
    return t(key, {
      line: activeError.position?.line ?? 1,
      col: activeError.position?.column ?? 1,
      max: activeError.maxBytes ? formatByteSize(activeError.maxBytes) : "",
      bytes: activeError.byteLength ?? 0,
      caps: activeError.missingCapabilities?.join(", ") ?? "",
    });
  }, [activeError, t]);

  const variantLabel = useMemo(() => {
    if (!outcome) return "";
    if (outcome.algorithm === "base32") {
      return t(`variant.base32.${outcome.variant as Base32Variant}`);
    }
    return t(`variant.base58.${outcome.variant as Base58Variant}`);
  }, [outcome, t]);

  const isCrockford = base32Variant === "crockford";

  return (
    <ToolPageLayout
      title={copy.tool("base32-base58", "name")}
      description={copy.tool("base32-base58", "description")}
      className="b3258-page"
    >
      <Toaster
        position="bottom-right"
        theme={resolvedTheme === "dark" ? "dark" : "light"}
      />

      <div className="b3258-shell">
        {/* Single-row compact toolbar (<= 44px on desktop) */}
        <div
          className="b3258-toolbar"
          role="toolbar"
          aria-label={t("algo.label")}
        >
          <div className="b3258-toolbar-group">
            {/* Algorithm segmented radiogroup */}
            <div
              className="b3258-segmented"
              role="radiogroup"
              aria-label={t("algo.label")}
            >
              {ALGORITHM_OPTIONS.map((algo, idx) => {
                const active = algorithm === algo;
                return (
                  <button
                    key={algo}
                    ref={(el) => {
                      algoBtnRefs.current[idx] = el;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    tabIndex={active ? 0 : -1}
                    className={`b3258-segmented-btn${active ? " is-active" : ""}`}
                    onClick={() => handleAlgorithmChange(algo)}
                    onKeyDown={(e) => handleAlgoRadioKeyDown(e, idx)}
                  >
                    {t(`algo.${algo}`)}
                  </button>
                );
              })}
            </div>

            {/* Variant select */}
            {algorithm === "base32" ? (
              <select
                className="b3258-select"
                aria-label={t("variant.label")}
                value={base32Variant}
                onChange={(e) =>
                  handleBase32VariantChange(e.target.value as Base32Variant)
                }
              >
                <option value="rfc4648">{t("variant.base32.rfc4648")}</option>
                <option value="base32hex">
                  {t("variant.base32.base32hex")}
                </option>
                <option value="crockford">
                  {t("variant.base32.crockford")}
                </option>
              </select>
            ) : (
              <select
                className="b3258-select"
                aria-label={t("variant.label")}
                value={base58Variant}
                onChange={(e) => {
                  setBase58Variant(e.target.value as Base58Variant);
                  invalidateResult();
                }}
              >
                <option value="bitcoin">{t("variant.base58.bitcoin")}</option>
                <option value="base58check">
                  {t("variant.base58.base58check")}
                </option>
                <option value="ripple">{t("variant.base58.ripple")}</option>
                <option value="flickr">{t("variant.base58.flickr")}</option>
              </select>
            )}

            <span className="b3258-toolbar-divider" aria-hidden="true" />

            {/* Primary actions */}
            <button
              type="button"
              className="b3258-btn b3258-btn--primary"
              onClick={() => runOperation("encode")}
            >
              {t("actions.encode")}
            </button>
            <button
              type="button"
              className="b3258-btn"
              onClick={() => runOperation("decode")}
            >
              {t("actions.decode")}
            </button>
            <button
              type="button"
              className="b3258-btn"
              disabled={!hasValidOutput}
              title={t("actions.swapTitle")}
              onClick={handleSwapOrBackfill}
            >
              <ArrowRightLeft size={14} />
              <span>{t("actions.swap")}</span>
            </button>
            <button
              type="button"
              className="b3258-btn b3258-btn--ghost"
              disabled={isCleanInitialState}
              onClick={handleClear}
            >
              <Eraser size={14} />
              <span>{t("actions.clear")}</span>
            </button>

            <span className="b3258-toolbar-divider" aria-hidden="true" />

            {/* Raw data format segmented radiogroup (UTF-8 / Hex) */}
            <div
              className="b3258-segmented"
              role="radiogroup"
              aria-label={t("format.label")}
            >
              {FORMAT_OPTIONS.map((fmt, idx) => {
                const active = dataFormat === fmt;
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
                    className={`b3258-segmented-btn${active ? " is-active" : ""}`}
                    onClick={() => handleDataFormatChange(fmt)}
                    onKeyDown={(e) => handleFormatRadioKeyDown(e, idx)}
                  >
                    {t(`format.${fmt}`)}
                  </button>
                );
              })}
            </div>

            {/* Advanced Options Popover */}
            <div className="b3258-popover-anchor" ref={advancedWrapRef}>
              <button
                type="button"
                className={`b3258-btn b3258-btn--toggle${advancedOpen ? " is-active" : ""}`}
                aria-expanded={advancedOpen}
                aria-haspopup="dialog"
                onClick={() => {
                  setAdvancedOpen((prev) => !prev);
                  setSamplesOpen(false);
                }}
              >
                <SlidersHorizontal size={14} />
                <span>{t("actions.options")}</span>
              </button>

              {advancedOpen && (
                <div
                  className="b3258-popover b3258-popover--left"
                  role="dialog"
                  aria-label={t("options.title")}
                >
                  <div className="b3258-popover-title">
                    {t("options.title")}
                  </div>

                  {algorithm === "base32" ? (
                    <>
                      <label
                        className={`b3258-popover-check${isCrockford ? " is-disabled" : ""}`}
                      >
                        <input
                          type="checkbox"
                          checked={!isCrockford && base32Padding}
                          disabled={isCrockford}
                          onChange={(e) => {
                            setBase32Padding(e.target.checked);
                            invalidateResult();
                          }}
                        />
                        <span>{t("options.base32Padding")}</span>
                      </label>
                      {isCrockford && (
                        <div className="b3258-popover-hint">
                          {t("options.base32PaddingCrockfordHint")}
                        </div>
                      )}

                      <div className="b3258-popover-field">
                        <label
                          className="b3258-popover-label"
                          htmlFor="b3258-b32-case"
                        >
                          {t("options.base32OutputCase")}
                        </label>
                        <select
                          id="b3258-b32-case"
                          className="b3258-select b3258-select--full"
                          value={base32OutputCase}
                          onChange={(e) => {
                            setBase32OutputCase(e.target.value as OutputCase);
                            invalidateResult();
                          }}
                        >
                          <option value="upper">
                            {t("options.caseUpper")}
                          </option>
                          <option value="lower">
                            {t("options.caseLower")}
                          </option>
                        </select>
                      </div>

                      <div className="b3258-popover-field">
                        <label
                          className="b3258-popover-label"
                          htmlFor="b3258-b32-group"
                        >
                          {t("options.base32GroupSize")}
                        </label>
                        <select
                          id="b3258-b32-group"
                          className="b3258-select b3258-select--full"
                          value={String(base32GroupSize)}
                          onChange={(e) => {
                            setBase32GroupSize(
                              Number(e.target.value) as Base32GroupSize,
                            );
                            invalidateResult();
                          }}
                        >
                          <option value="0">{t("options.groupNone")}</option>
                          <option value="4">{t("options.group4")}</option>
                          <option value="8">{t("options.group8")}</option>
                        </select>
                      </div>

                      {base32GroupSize > 0 && (
                        <div className="b3258-popover-field">
                          <label
                            className="b3258-popover-label"
                            htmlFor="b3258-b32-sep"
                          >
                            {t("options.groupSep")}
                          </label>
                          <select
                            id="b3258-b32-sep"
                            className="b3258-select b3258-select--full"
                            value={base32GroupSeparator}
                            onChange={(e) => {
                              setBase32GroupSeparator(
                                e.target.value as Base32GroupSeparator,
                              );
                              invalidateResult();
                            }}
                          >
                            <option value="space">
                              {t("options.sepSpace")}
                            </option>
                            <option value="hyphen">
                              {t("options.sepHyphen")}
                            </option>
                          </select>
                        </div>
                      )}

                      <div className="b3258-popover-divider" />

                      <label className="b3258-popover-check">
                        <input
                          type="checkbox"
                          checked={base32IgnoreWhitespace}
                          onChange={(e) => {
                            setBase32IgnoreWhitespace(e.target.checked);
                            invalidateResult();
                          }}
                        />
                        <span>{t("options.ignoreWhitespace")}</span>
                      </label>

                      <label
                        className={`b3258-popover-check${isCrockford ? " is-disabled" : ""}`}
                      >
                        <input
                          type="checkbox"
                          checked={isCrockford ? true : base32IgnoreCase}
                          disabled={isCrockford}
                          onChange={(e) => {
                            setBase32IgnoreCase(e.target.checked);
                            invalidateResult();
                          }}
                        />
                        <span>{t("options.base32IgnoreCase")}</span>
                      </label>

                      <label
                        className={`b3258-popover-check${isCrockford ? " is-disabled" : ""}`}
                      >
                        <input
                          type="checkbox"
                          checked={!isCrockford && base32StrictPadding}
                          disabled={isCrockford}
                          onChange={(e) => {
                            setBase32StrictPadding(e.target.checked);
                            invalidateResult();
                          }}
                        />
                        <span>{t("options.base32StrictPadding")}</span>
                      </label>

                      <label className="b3258-popover-check">
                        <input
                          type="checkbox"
                          checked={base32StrictTrailingBits}
                          onChange={(e) => {
                            setBase32StrictTrailingBits(e.target.checked);
                            invalidateResult();
                          }}
                        />
                        <span>{t("options.base32StrictTrailingBits")}</span>
                      </label>
                    </>
                  ) : (
                    <label className="b3258-popover-check">
                      <input
                        type="checkbox"
                        checked={base58IgnoreWhitespace}
                        onChange={(e) => {
                          setBase58IgnoreWhitespace(e.target.checked);
                          invalidateResult();
                        }}
                      />
                      <span>{t("options.ignoreWhitespace")}</span>
                    </label>
                  )}

                  <div className="b3258-popover-divider" />

                  <div className="b3258-popover-field">
                    <label
                      className="b3258-popover-label"
                      htmlFor="b3258-hex-case"
                    >
                      {t("options.hexCase")}
                    </label>
                    <select
                      id="b3258-hex-case"
                      className="b3258-select b3258-select--full"
                      value={hexCase}
                      onChange={(e) => {
                        setHexCase(e.target.value as HexOutputCase);
                        invalidateResult();
                      }}
                    >
                      <option value="lower">{t("options.hexLower")}</option>
                      <option value="upper">{t("options.hexUpper")}</option>
                    </select>
                  </div>

                  <label className="b3258-popover-check">
                    <input
                      type="checkbox"
                      checked={hexSpaced}
                      onChange={(e) => {
                        setHexSpaced(e.target.checked);
                        invalidateResult();
                      }}
                    />
                    <span>{t("options.hexSpaced")}</span>
                  </label>

                  <div className="b3258-popover-hint">
                    {t("options.privacyHint")}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right auxiliary group: Examples dropdown + unified ? Help button */}
          <div className="b3258-toolbar-group">
            <div className="b3258-popover-anchor" ref={samplesWrapRef}>
              <button
                type="button"
                className={`b3258-btn b3258-btn--ghost${samplesOpen ? " is-active" : ""}`}
                aria-expanded={samplesOpen}
                aria-haspopup="menu"
                onClick={() => {
                  setSamplesOpen((prev) => !prev);
                  setAdvancedOpen(false);
                }}
              >
                <FileCode2 size={14} />
                <span>{t("actions.samples")}</span>
                <ChevronDown size={12} />
              </button>

              {samplesOpen && (
                <div className="b3258-menu" role="menu">
                  {BASE32_BASE58_SAMPLES.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      role="menuitem"
                      className="b3258-menu-item"
                      onClick={() => handleLoadSample(sample)}
                    >
                      <span>{isZh ? sample.labelZh : sample.labelEn}</span>
                      <span className="b3258-menu-desc">
                        {isZh ? sample.descZh : sample.descEn}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <ToolHelpButton toolId="base32-base58" />
          </div>
        </div>

        {/* Status / Error / Non-UTF-8 Binary Banner (zero height when idle) */}
        {isProcessing && (
          <div className="b3258-banner b3258-banner--info" role="status">
            <div className="b3258-banner-row">
              <div className="b3258-banner-main">
                <Binary size={15} />
                <span>{t("status.processing")}</span>
              </div>
            </div>
          </div>
        )}

        {!isProcessing && activeError && (
          <div
            className={`b3258-banner ${
              activeError.code === "NON_UTF8_BINARY"
                ? "b3258-banner--warning"
                : "b3258-banner--error"
            }`}
            role="alert"
          >
            <div className="b3258-banner-row">
              <div className="b3258-banner-main">
                {activeError.code === "NON_UTF8_BINARY" ? (
                  <AlertTriangle size={15} />
                ) : (
                  <AlertCircle size={15} />
                )}
                <span>{errorMessage}</span>
              </div>

              {activeError.code === "NON_UTF8_BINARY" && (
                <button
                  type="button"
                  className="b3258-action-chip"
                  onClick={handleViewAsHex}
                >
                  <Binary size={13} />
                  <span>{t("actions.viewAsHex")}</span>
                </button>
              )}

              {activeError.position && (
                <button
                  type="button"
                  className="b3258-jump-btn"
                  onClick={() => jumpToPosition(activeError.position!)}
                >
                  <Crosshair size={12} />
                  <span>
                    {t("actions.jumpToError", {
                      line: activeError.position.line,
                      col: activeError.position.column,
                    })}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

        {!isProcessing && outcome?.ok && (
          <div className="b3258-banner b3258-banner--success" role="status">
            <div className="b3258-banner-row">
              <div className="b3258-banner-main">
                <CheckCircle2 size={15} />
                <span>
                  {outcome.direction === "encode"
                    ? t("status.encoded")
                    : t("status.decoded")}{" "}
                  · {variantLabel}
                </span>
                <span className="b3258-banner-metric">
                  {outcome.stats.byteLength} B → {outcome.stats.outputLength}{" "}
                  chars · {outcome.stats.elapsedMs} ms
                </span>

                {outcome.stats.checksumVerified && (
                  <span className="b3258-badge b3258-badge--success">
                    <ShieldCheck size={12} />
                    <span>
                      {outcome.direction === "encode"
                        ? t("status.checksumAppended")
                        : t("status.checksumVerified")}
                    </span>
                  </span>
                )}

                {typeof outcome.stats.leadingZeroBytes === "number" &&
                  outcome.stats.leadingZeroBytes > 0 && (
                    <span className="b3258-badge b3258-badge--success">
                      {t("status.leadingZeros", {
                        count: outcome.stats.leadingZeroBytes,
                      })}
                    </span>
                  )}

                {outcome.warnings.includes("BOM_IGNORED") && (
                  <span className="b3258-badge b3258-badge--warning">
                    <AlertTriangle size={12} />
                    <span>{t("status.bomIgnored")}</span>
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Dual-pane workspace (Zero Layout Shift) */}
        <div className="b3258-workspace">
          {/* Left Pane: Input */}
          <div
            className={`b3258-pane${isDragOver ? " is-drag-over" : ""}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="b3258-pane-header">
              <div className="b3258-pane-title-group">
                <span className="b3258-pane-title">
                  {dataFormat === "hex"
                    ? t("pane.inputEncodeHex")
                    : t("pane.inputEncodeUtf8")}
                </span>
                <span className="b3258-pane-meta">
                  {t("metrics.cursor", {
                    line: cursorPos.line,
                    col: cursorPos.column,
                  })}
                </span>
              </div>

              <div className="b3258-pane-actions">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,text/plain"
                  className="b3258-hidden-input"
                  onChange={handleFileChange}
                />
                <button
                  type="button"
                  className="b3258-btn b3258-btn--sm b3258-btn--ghost"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={13} />
                  <span>{t("actions.importFile")}</span>
                </button>
                <button
                  type="button"
                  className={`b3258-btn b3258-btn--sm b3258-btn--toggle${inputWrap ? " is-active" : ""}`}
                  aria-pressed={inputWrap}
                  onClick={() => setInputWrap((prev) => !prev)}
                >
                  <WrapText size={13} />
                  <span>{t("actions.wrap")}</span>
                </button>
              </div>
            </div>

            <div className="b3258-editor-body">
              <textarea
                ref={inputRef}
                className={`b3258-textarea ${
                  inputWrap ? "b3258-textarea--wrap" : "b3258-textarea--nowrap"
                }`}
                value={input}
                onChange={handleInputChange}
                onSelect={handleTextareaSelect}
                onKeyUp={handleTextareaSelect}
                onClick={handleTextareaSelect}
                onKeyDown={handleTextareaKeyDown}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder={
                  dataFormat === "hex"
                    ? t("pane.inputPlaceholderHex")
                    : t("pane.inputPlaceholderUtf8")
                }
                aria-label={
                  dataFormat === "hex"
                    ? t("pane.inputEncodeHex")
                    : t("pane.inputEncodeUtf8")
                }
              />
              {isDragOver && (
                <div className="b3258-drop-overlay">{t("pane.dropHint")}</div>
              )}
            </div>

            <div className="b3258-pane-footer">
              <div className="b3258-stats-group">
                <span>{t("metrics.chars", { count: inputMetrics.chars })}</span>
                {dataFormat === "hex" ? (
                  <span>
                    {inputMetrics.hexBytes !== null
                      ? t("metrics.hexBytes", { count: inputMetrics.hexBytes })
                      : t("metrics.hexInvalid")}
                  </span>
                ) : (
                  <span>
                    {t("metrics.bytes", { count: inputMetrics.utf8Bytes })}
                  </span>
                )}
                <span>{t("metrics.lines", { count: inputMetrics.lines })}</span>
              </div>
              <span>
                {algorithm === "base32"
                  ? `≤ ${formatByteSize(BASE32_BASE58_LIMITS.maxBase32InputBytes)}`
                  : `≤ ${formatByteSize(BASE32_BASE58_LIMITS.maxBase58InputBytes)}`}
              </span>
            </div>
          </div>

          {/* Right Pane: Read-only Output */}
          <div className="b3258-pane">
            <div className="b3258-pane-header">
              <div className="b3258-pane-title-group">
                <span className="b3258-pane-title">{t("pane.output")}</span>
                {outcome?.ok && (
                  <span className="b3258-pane-meta">
                    {t("metrics.chars", { count: outcome.stats.outputLength })}{" "}
                    · {t("metrics.bytes", { count: outcome.stats.byteLength })}
                  </span>
                )}
              </div>

              <div className="b3258-pane-actions">
                <button
                  type="button"
                  className={`b3258-btn b3258-btn--sm b3258-btn--toggle${outputWrap ? " is-active" : ""}`}
                  aria-pressed={outputWrap}
                  onClick={() => setOutputWrap((prev) => !prev)}
                >
                  <WrapText size={13} />
                  <span>{t("actions.wrap")}</span>
                </button>
                <button
                  type="button"
                  className="b3258-btn b3258-btn--sm"
                  disabled={!hasValidOutput}
                  onClick={handleSwapOrBackfill}
                >
                  <RotateCcw size={13} />
                  <span>{t("actions.backfill")}</span>
                </button>
                <button
                  type="button"
                  className="b3258-btn b3258-btn--sm"
                  disabled={!hasValidOutput}
                  onClick={handleCopy}
                >
                  {copied ? <Check size={13} /> : <Copy size={13} />}
                  <span>
                    {copied ? t("actions.copied") : t("actions.copy")}
                  </span>
                </button>
                <button
                  type="button"
                  className="b3258-btn b3258-btn--sm"
                  disabled={!hasValidOutput}
                  onClick={handleDownload}
                >
                  <Download size={13} />
                  <span>{t("actions.download")}</span>
                </button>
              </div>
            </div>

            <div className="b3258-editor-body">
              <pre
                className={`b3258-output-pre ${
                  outputWrap
                    ? "b3258-output-pre--wrap"
                    : "b3258-output-pre--nowrap"
                }`}
                aria-live="polite"
              >
                {hasValidOutput ? (
                  outputText
                ) : (
                  <span className="b3258-output-empty">
                    {t("pane.outputPlaceholder")}
                  </span>
                )}
              </pre>
            </div>

            <div className="b3258-pane-footer">
              <div className="b3258-stats-group">
                <span>
                  {outcome?.ok
                    ? `${outcome.algorithm.toUpperCase()} / ${outcome.variant}`
                    : `${algorithm.toUpperCase()} / ${
                        algorithm === "base32" ? base32Variant : base58Variant
                      }`}
                </span>
                <span>{dataFormat.toUpperCase()}</span>
              </div>
              <span>{t("options.privacyHint")}</span>
            </div>
          </div>
        </div>
      </div>
    </ToolPageLayout>
  );
}
