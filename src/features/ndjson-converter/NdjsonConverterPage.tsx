/**
 * @file T-32 NDJSON Converter tool page (FEAT-T-32).
 *
 * Architecture & compliance:
 * - Pure local browser memory execution via self-built lossless RFC 8259 engine
 *   (`src/utils/ndjsonTool/` reusing `src/utils/jsonTool/`).
 * - Zero network uploads, zero logging, zero browser persistence
 *   (no localStorage / sessionStorage / IndexedDB writes).
 * - Content-First layout: no large visible title, single-row compact toolbar (<= 44px),
 *   scrollbar-gutter: stable, tabular-nums, fixed font-weight 400, light/dark support,
 *   and 0px layout shift.
 * - Explicit manual triggers, immediate invalidation on input/option changes,
 *   Web Worker offloading above 256 KiB with monotonic taskId race protection,
 *   and clickable 1-based global line/column jump-to-source diagnostics.
 */
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useId,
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
  ArrowLeftRight,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Crosshair,
  Download,
  Eraser,
  FileJson,
  Info,
  SlidersHorizontal,
  Sparkles,
  Upload,
  WrapText,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  NDJSON_CANDIDATE_WHITELIST,
  NDJSON_TOOL_LIMITS,
  getCodePointSelectionEnd,
  measureNdjsonTextStats,
  positionToUtf16Offset,
  utf16OffsetToPosition,
  type NdjsonBlankLinePolicy,
  type NdjsonDownloadExt,
  type NdjsonJsonIndent,
  type NdjsonOperation,
  type NdjsonPosition,
  type NdjsonProcessResult,
} from "../../utils/ndjsonTool/index.ts";
import {
  jsonErrorCodeToNdjsonKey,
  useNdjsonConverterTranslation,
} from "./i18n";
import { NDJSON_TOOL_SAMPLES, type NdjsonSampleItem } from "./samples";
import { NdjsonTaskController } from "./taskController";
import "./ndjson-converter.css";

const INITIAL_DIAGNOSTIC_RENDER_COUNT = 200;
const DIAGNOSTIC_RENDER_STEP = 500;
const AUTO_EXPAND_DIAGNOSTICS_THRESHOLD = 5;

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatByteDelta(inputBytes: number, outputBytes: number): string {
  const from = formatByteSize(inputBytes);
  const to = formatByteSize(outputBytes);
  if (inputBytes <= 0) return `${from} → ${to}`;
  const deltaPct = Math.round(((outputBytes - inputBytes) / inputBytes) * 100);
  const sign = deltaPct > 0 ? "+" : "";
  return `${from} → ${to} (${sign}${deltaPct}%)`;
}

type TopLevelTypeI18nKey =
  | "topLevelTypeObject"
  | "topLevelTypeString"
  | "topLevelTypeNumber"
  | "topLevelTypeBoolean"
  | "topLevelTypeNull";

function topLevelTypeI18nKey(
  kind?: "object" | "string" | "number" | "boolean" | "null",
): TopLevelTypeI18nKey {
  switch (kind) {
    case "object":
      return "topLevelTypeObject";
    case "string":
      return "topLevelTypeString";
    case "number":
      return "topLevelTypeNumber";
    case "boolean":
      return "topLevelTypeBoolean";
    default:
      return "topLevelTypeNull";
  }
}

export default function NdjsonConverterPage() {
  const copy = useCatalogTranslation();
  const { t } = useNdjsonConverterTranslation();
  const { resolvedTheme } = useTheme();

  // Strictly in-memory session state; starts completely empty (samples are user-triggered only).
  const [input, setInput] = useState("");
  const [cursorOffset, setCursorOffset] = useState(0);
  const [indent, setIndent] = useState<NdjsonJsonIndent>(
    NDJSON_CANDIDATE_WHITELIST.defaultJsonIndent,
  );
  const [blankLinePolicy, setBlankLinePolicy] = useState<NdjsonBlankLinePolicy>(
    NDJSON_CANDIDATE_WHITELIST.defaultBlankLinePolicy,
  );
  const [trailingNewline, setTrailingNewline] = useState<boolean>(
    NDJSON_CANDIDATE_WHITELIST.defaultTrailingNewline,
  );
  const [downloadExt, setDownloadExt] = useState<NdjsonDownloadExt>(
    NDJSON_CANDIDATE_WHITELIST.defaultDownloadExt,
  );
  const [lastOperation, setLastOperation] = useState<NdjsonOperation>(
    NDJSON_CANDIDATE_WHITELIST.defaultOperation,
  );
  const [result, setResult] = useState<NdjsonProcessResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [inputWrap, setInputWrap] = useState(false);
  const [outputWrap, setOutputWrap] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Popover & diagnostics drawer state
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [sampleMenuOpen, setSampleMenuOpen] = useState(false);
  const [diagnosticsExpanded, setDiagnosticsExpanded] = useState(false);
  const [shownLineErrorCount, setShownLineErrorCount] = useState(
    INITIAL_DIAGNOSTIC_RENDER_COUNT,
  );
  const [shownDupCount, setShownDupCount] = useState(
    INITIAL_DIAGNOSTIC_RENDER_COUNT,
  );
  const [shownSurrogateCount, setShownSurrogateCount] = useState(
    INITIAL_DIAGNOSTIC_RENDER_COUNT,
  );

  const [controller] = useState(() => new NdjsonTaskController());
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const indent2Ref = useRef<HTMLButtonElement | null>(null);
  const indent4Ref = useRef<HTMLButtonElement | null>(null);
  const indentMinifyRef = useRef<HTMLButtonElement | null>(null);
  const optionsAnchorRef = useRef<HTMLDivElement | null>(null);
  const sampleAnchorRef = useRef<HTMLDivElement | null>(null);
  const diagnosticsRef = useRef<HTMLElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const diagnosticsBodyId = useId();

  useEffect(() => {
    return () => {
      controller.dispose();
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, [controller]);

  // Close popovers on outside click or Escape
  useEffect(() => {
    if (!optionsOpen && !sampleMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (
        optionsOpen &&
        optionsAnchorRef.current &&
        target &&
        !optionsAnchorRef.current.contains(target)
      ) {
        setOptionsOpen(false);
      }
      if (
        sampleMenuOpen &&
        sampleAnchorRef.current &&
        target &&
        !sampleAnchorRef.current.contains(target)
      ) {
        setSampleMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOptionsOpen(false);
        setSampleMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [optionsOpen, sampleMenuOpen]);

  // Deferred metrics & cursor calculation so typing in large inputs never stalls
  const deferredInput = useDeferredValue(input);
  const deferredCursorOffset = useDeferredValue(cursorOffset);

  const inputStats = useMemo(
    () => measureNdjsonTextStats(deferredInput),
    [deferredInput],
  );

  const cursorPosition = useMemo<NdjsonPosition>(() => {
    if (deferredInput.length === 0) return { line: 1, column: 1 };
    return utf16OffsetToPosition(deferredInput, deferredCursorOffset);
  }, [deferredInput, deferredCursorOffset]);

  const invalidateResults = useCallback(() => {
    controller.invalidate();
    setIsProcessing(false);
    setResult(null);
    setDiagnosticsExpanded(false);
    setShownLineErrorCount(INITIAL_DIAGNOSTIC_RENDER_COUNT);
    setShownDupCount(INITIAL_DIAGNOSTIC_RENDER_COUNT);
    setShownSurrogateCount(INITIAL_DIAGNOSTIC_RENDER_COUNT);
  }, [controller]);

  const executeOperation = useCallback(
    (operation: NdjsonOperation) => {
      setOptionsOpen(false);
      setSampleMenuOpen(false);
      setLastOperation(operation);
      controller.submit(
        input,
        {
          operation,
          indent,
          blankLinePolicy,
          trailingNewline,
        },
        {
          onStart: () => {
            setIsProcessing(true);
            setResult(null);
            setDiagnosticsExpanded(false);
            setShownLineErrorCount(INITIAL_DIAGNOSTIC_RENDER_COUNT);
            setShownDupCount(INITIAL_DIAGNOSTIC_RENDER_COUNT);
            setShownSurrogateCount(INITIAL_DIAGNOSTIC_RENDER_COUNT);
          },
          onComplete: (_taskId, nextResult) => {
            setIsProcessing(false);
            setResult(nextResult);
            if (!nextResult.ok && nextResult.error.lineErrors) {
              const count = nextResult.error.lineErrors.length;
              setDiagnosticsExpanded(
                count > 0 && count <= AUTO_EXPAND_DIAGNOSTICS_THRESHOLD,
              );
            } else if (nextResult.ok) {
              const totalWarnings =
                nextResult.warnings.totalDuplicateKeys +
                nextResult.warnings.totalUnpairedSurrogates;
              setDiagnosticsExpanded(
                totalWarnings > 0 &&
                  totalWarnings <= AUTO_EXPAND_DIAGNOSTICS_THRESHOLD,
              );
            }
          },
        },
      );
    },
    [blankLinePolicy, controller, indent, input, trailingNewline],
  );

  const handleInputChange = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>) => {
      const next = event.target.value;
      setInput(next);
      setCursorOffset(event.target.selectionStart ?? next.length);
      invalidateResults();
    },
    [invalidateResults],
  );

  const handleCursorSync = useCallback(
    (event: SyntheticEvent<HTMLTextAreaElement>) => {
      setCursorOffset(event.currentTarget.selectionStart ?? 0);
    },
    [],
  );

  const handleInputKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
      if (event.nativeEvent.isComposing) return;
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        executeOperation(lastOperation);
        return;
      }
      if (
        event.shiftKey &&
        event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        (event.key === "f" || event.key === "F")
      ) {
        event.preventDefault();
        executeOperation("normalize-ndjson");
      }
    },
    [executeOperation, lastOperation],
  );

  const handleIndentChange = useCallback(
    (nextIndent: NdjsonJsonIndent) => {
      if (nextIndent === indent) return;
      setIndent(nextIndent);
      invalidateResults();
    },
    [indent, invalidateResults],
  );

  const handleIndentRadioKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      const order: readonly NdjsonJsonIndent[] = [2, 4, "minify"];
      const idx = order.indexOf(indent);
      let nextIdx: number | null = null;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        nextIdx = (idx + 1) % order.length;
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        nextIdx = (idx - 1 + order.length) % order.length;
      }
      if (nextIdx === null) return;
      event.preventDefault();
      const nextValue = order[nextIdx];
      handleIndentChange(nextValue);
      if (nextValue === 2) indent2Ref.current?.focus();
      else if (nextValue === 4) indent4Ref.current?.focus();
      else indentMinifyRef.current?.focus();
    },
    [handleIndentChange, indent],
  );

  const handleBlankLinePolicyChange = useCallback(
    (nextPolicy: NdjsonBlankLinePolicy) => {
      if (nextPolicy === blankLinePolicy) return;
      setBlankLinePolicy(nextPolicy);
      invalidateResults();
    },
    [blankLinePolicy, invalidateResults],
  );

  const handleTrailingNewlineChange = useCallback(
    (checked: boolean) => {
      setTrailingNewline(checked);
      invalidateResults();
    },
    [invalidateResults],
  );

  const handleDownloadExtChange = useCallback((nextExt: NdjsonDownloadExt) => {
    setDownloadExt(nextExt);
  }, []);

  const handleClear = useCallback(() => {
    invalidateResults();
    setInput("");
    setCursorOffset(0);
    setIndent(NDJSON_CANDIDATE_WHITELIST.defaultJsonIndent);
    setBlankLinePolicy(NDJSON_CANDIDATE_WHITELIST.defaultBlankLinePolicy);
    setTrailingNewline(NDJSON_CANDIDATE_WHITELIST.defaultTrailingNewline);
    setDownloadExt(NDJSON_CANDIDATE_WHITELIST.defaultDownloadExt);
    setLastOperation(NDJSON_CANDIDATE_WHITELIST.defaultOperation);
    setOptionsOpen(false);
    setSampleMenuOpen(false);
    inputRef.current?.focus();
  }, [invalidateResults]);

  const handleLoadSample = useCallback(
    (sample: NdjsonSampleItem) => {
      invalidateResults();
      setInput(sample.content);
      setCursorOffset(0);
      setLastOperation(sample.suggestedOperation);
      setSampleMenuOpen(false);
      inputRef.current?.focus();
    },
    [invalidateResults],
  );

  const loadLocalFile = useCallback(
    (file: File) => {
      if (file.size > NDJSON_TOOL_LIMITS.maxInputBytes) {
        toast.error(
          t("toastFileTooLarge", {
            max: formatByteSize(NDJSON_TOOL_LIMITS.maxInputBytes),
          }),
        );
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const text = typeof reader.result === "string" ? reader.result : "";
        invalidateResults();
        setInput(text);
        setCursorOffset(0);
        const lower = file.name.toLowerCase();
        if (lower.endsWith(".ndjson") || lower.endsWith(".jsonl")) {
          setLastOperation("ndjson-to-json");
          toast.success(t("toastFileLoadedNdjson", { filename: file.name }));
        } else if (lower.endsWith(".json")) {
          setLastOperation("json-to-ndjson");
          toast.success(t("toastFileLoadedJson", { filename: file.name }));
        } else {
          toast.success(t("toastFileLoadedGeneric", { filename: file.name }));
        }
      };
      reader.onerror = () => {
        toast.error(t("toastFileReadFailed"));
      };
      reader.readAsText(file, "utf-8");
    },
    [invalidateResults, t],
  );

  const handleFileInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (file) {
        loadLocalFile(file);
      }
    },
    [loadLocalFile],
  );

  const handleDragOver = useCallback((event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((event: DragEvent<HTMLDivElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
      return;
    }
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setIsDragging(false);
      const file = event.dataTransfer.files?.[0];
      if (file) {
        loadLocalFile(file);
      }
    },
    [loadLocalFile],
  );

  const jumpToPosition = useCallback(
    (position: NdjsonPosition) => {
      const textarea = inputRef.current;
      if (!textarea) return;
      const start = positionToUtf16Offset(input, position);
      const end = getCodePointSelectionEnd(input, start);
      textarea.focus();
      textarea.setSelectionRange(start, end);
      setCursorOffset(start);

      // Estimate vertical line scroll to center target line cleanly
      const style = window.getComputedStyle(textarea);
      const parsedLineHeight = Number.parseFloat(style.lineHeight);
      const lineHeight =
        Number.isFinite(parsedLineHeight) && parsedLineHeight > 0
          ? parsedLineHeight
          : 20;
      const targetTop = Math.max(
        0,
        (position.line - 1) * lineHeight - textarea.clientHeight / 3,
      );
      textarea.scrollTop = targetTop;
    },
    [input],
  );

  const hasValidOutput = Boolean(
    result && result.ok && result.output.length > 0,
  );
  const outputText = result && result.ok ? result.output : "";

  const isLargeOutput = useMemo(() => {
    if (!result || !result.ok) return false;
    return (
      result.outputBytes > NDJSON_TOOL_LIMITS.largeOutputBytes ||
      result.recordCount > NDJSON_TOOL_LIMITS.largeOutputLines
    );
  }, [result]);

  const handleCopyOutput = useCallback(async () => {
    if (!hasValidOutput) return;
    try {
      await navigator.clipboard.writeText(outputText);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
      toast.success(t("toastCopied"));
    } catch {
      toast.error(t("toastCopyFailed"));
    }
  }, [hasValidOutput, outputText, t]);

  const handleDownloadOutput = useCallback(() => {
    if (!result || !result.ok || result.output.length === 0) return;
    try {
      const isJsonOutput = result.operation === "ndjson-to-json";
      const ext = isJsonOutput ? "json" : downloadExt;
      const mime = isJsonOutput
        ? "application/json;charset=utf-8"
        : "application/x-ndjson;charset=utf-8";
      const filename = `converted.${ext}`;
      // Pure UTF-8 without BOM
      const blob = new Blob([result.output], { type: mime });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      toast.success(t("toastDownloaded", { filename }));
    } catch {
      toast.error(t("toastDownloadFailed"));
    }
  }, [downloadExt, result, t]);

  const handleApplyToInput = useCallback(() => {
    if (!result || !result.ok || result.output.length === 0) return;
    const nextText = result.output;
    const nextOp: NdjsonOperation =
      result.operation === "ndjson-to-json"
        ? "json-to-ndjson"
        : "ndjson-to-json";
    invalidateResults();
    setInput(nextText);
    setCursorOffset(0);
    setLastOperation(nextOp);
    toast.success(t("toastAppliedToInput"));
    inputRef.current?.focus();
  }, [invalidateResults, result, t]);

  const handleJumpToDiagnostics = useCallback(() => {
    setDiagnosticsExpanded(true);
    requestAnimationFrame(() => {
      diagnosticsRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    });
  }, []);

  const isCleanInitialState =
    input.length === 0 &&
    result === null &&
    !isProcessing &&
    indent === NDJSON_CANDIDATE_WHITELIST.defaultJsonIndent &&
    blankLinePolicy === NDJSON_CANDIDATE_WHITELIST.defaultBlankLinePolicy &&
    trailingNewline === NDJSON_CANDIDATE_WHITELIST.defaultTrailingNewline &&
    downloadExt === NDJSON_CANDIDATE_WHITELIST.defaultDownloadExt;

  const totalWarnings =
    result && result.ok
      ? result.warnings.totalDuplicateKeys +
        result.warnings.totalUnpairedSurrogates
      : 0;

  const lineErrorsList =
    result && !result.ok && result.error.lineErrors
      ? result.error.lineErrors
      : [];
  const totalLineErrors =
    result && !result.ok ? (result.error.totalLineErrors ?? 0) : 0;

  const showDiagnosticsDrawer = lineErrorsList.length > 0 || totalWarnings > 0;

  const primaryErrorMessage = useMemo(() => {
    if (!result || result.ok) return "";
    const err = result.error;
    switch (err.code) {
      case "EMPTY_INPUT":
        return t("errEmptyInput");
      case "NO_RECORDS":
        return t("errNoRecords");
      case "INPUT_TOO_LARGE":
        return t("errInputTooLarge", {
          max: formatByteSize(err.maxBytes ?? NDJSON_TOOL_LIMITS.maxInputBytes),
          actual: formatByteSize(
            err.actualBytes ?? err.minBytes ?? NDJSON_TOOL_LIMITS.maxInputBytes,
          ),
        });
      case "INVALID_RAW_SURROGATE":
        return t("errInvalidRawSurrogate", {
          line: err.position?.line ?? 1,
          column: err.position?.column ?? 1,
        });
      case "TOO_MANY_RECORDS":
        return t("errTooManyRecords", {
          max: (
            err.maxRecords ?? NDJSON_TOOL_LIMITS.maxRecords
          ).toLocaleString(),
        });
      case "MAX_NESTING_DEPTH_EXCEEDED":
        return t("errMaxNestingDepth", {
          max: err.maxDepth ?? NDJSON_TOOL_LIMITS.maxNestingDepth,
        });
      case "TOP_LEVEL_NOT_ARRAY":
        return t("errTopLevelNotArray", {
          type: t(topLevelTypeI18nKey(err.actualTopLevelType)),
        });
      case "JSON_SYNTAX_ERROR":
        return t(jsonErrorCodeToNdjsonKey(err.jsonErrorCode));
      case "NDJSON_LINE_ERRORS":
        return err.lineErrorsTruncated
          ? t("lineErrorsSummaryTruncated", {
              count: err.totalLineErrors ?? 0,
              shown: (err.lineErrors?.length ?? 0).toLocaleString(),
            })
          : t("lineErrorsSummary", {
              count: err.totalLineErrors ?? 0,
            });
      case "RESOURCE_EXHAUSTED":
        return t("errResourceExhausted");
      default:
        return t("errInvalidOptions");
    }
  }, [result, t]);

  return (
    <ToolPageLayout
      title={copy.tool("ndjson-converter", "name")}
      description={copy.tool("ndjson-converter", "description")}
      className="ndj-page"
    >
      <Toaster
        position="bottom-right"
        theme={resolvedTheme}
        toastOptions={{ duration: 2400 }}
      />
      <div className="ndj-shell">
        {/* Single-row compact toolbar (<= 44px on desktop) */}
        <div
          className="ndj-toolbar"
          role="toolbar"
          aria-label={copy.tool("ndjson-converter", "name")}
        >
          <div className="ndj-toolbar-group">
            <button
              type="button"
              className="ndj-btn ndj-btn--primary"
              disabled={isProcessing}
              onClick={() => executeOperation("ndjson-to-json")}
            >
              <ArrowRight size={14} aria-hidden="true" />
              <span>
                {isProcessing && lastOperation === "ndjson-to-json"
                  ? t("actionProcessing")
                  : t("actionNdjsonToJson")}
              </span>
            </button>

            <button
              type="button"
              className="ndj-btn"
              disabled={isProcessing}
              onClick={() => executeOperation("json-to-ndjson")}
            >
              <ArrowLeftRight size={14} aria-hidden="true" />
              <span>
                {isProcessing && lastOperation === "json-to-ndjson"
                  ? t("actionProcessing")
                  : t("actionJsonToNdjson")}
              </span>
            </button>

            <button
              type="button"
              className="ndj-btn"
              disabled={isProcessing}
              onClick={() => executeOperation("normalize-ndjson")}
            >
              <Sparkles size={14} aria-hidden="true" />
              <span>
                {isProcessing && lastOperation === "normalize-ndjson"
                  ? t("actionProcessing")
                  : t("actionNormalize")}
              </span>
            </button>

            <span className="ndj-toolbar-divider" aria-hidden="true" />

            {/* Roving-tabindex indent radiogroup */}
            <div
              className="ndj-segmented"
              role="radiogroup"
              aria-label={t("indentLabel")}
            >
              <button
                ref={indent2Ref}
                type="button"
                role="radio"
                aria-checked={indent === 2}
                tabIndex={indent === 2 ? 0 : -1}
                className={`ndj-segmented-btn${indent === 2 ? " is-active" : ""}`}
                onClick={() => handleIndentChange(2)}
                onKeyDown={handleIndentRadioKeyDown}
              >
                {t("indent2")}
              </button>
              <button
                ref={indent4Ref}
                type="button"
                role="radio"
                aria-checked={indent === 4}
                tabIndex={indent === 4 ? 0 : -1}
                className={`ndj-segmented-btn${indent === 4 ? " is-active" : ""}`}
                onClick={() => handleIndentChange(4)}
                onKeyDown={handleIndentRadioKeyDown}
              >
                {t("indent4")}
              </button>
              <button
                ref={indentMinifyRef}
                type="button"
                role="radio"
                aria-checked={indent === "minify"}
                tabIndex={indent === "minify" ? 0 : -1}
                className={`ndj-segmented-btn${indent === "minify" ? " is-active" : ""}`}
                onClick={() => handleIndentChange("minify")}
                onKeyDown={handleIndentRadioKeyDown}
              >
                {t("indentMinify")}
              </button>
            </div>

            {/* Compact Options popover (blank line policy, trailing LF, download ext) */}
            <div className="ndj-popover-anchor" ref={optionsAnchorRef}>
              <button
                type="button"
                className={`ndj-btn ndj-btn--ghost${optionsOpen ? " ndj-btn--toggle is-active" : ""}`}
                aria-expanded={optionsOpen}
                aria-haspopup="dialog"
                onClick={() => {
                  setSampleMenuOpen(false);
                  setOptionsOpen((prev) => !prev);
                }}
              >
                <SlidersHorizontal size={14} aria-hidden="true" />
                <span>{t("optionsButton")}</span>
              </button>
              {optionsOpen && (
                <div
                  className="ndj-popover"
                  role="dialog"
                  aria-label={t("optionsTitle")}
                >
                  <div className="ndj-popover-title">{t("optionsTitle")}</div>

                  <div className="ndj-popover-field">
                    <span className="ndj-popover-label">
                      {t("blankLineLabel")}
                    </span>
                    <div
                      className="ndj-segmented"
                      role="radiogroup"
                      aria-label={t("blankLineLabel")}
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={blankLinePolicy === "ignore"}
                        className={`ndj-segmented-btn${blankLinePolicy === "ignore" ? " is-active" : ""}`}
                        onClick={() => handleBlankLinePolicyChange("ignore")}
                      >
                        {t("blankLineIgnore")}
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={blankLinePolicy === "error"}
                        className={`ndj-segmented-btn${blankLinePolicy === "error" ? " is-active" : ""}`}
                        onClick={() => handleBlankLinePolicyChange("error")}
                      >
                        {t("blankLineError")}
                      </button>
                    </div>
                  </div>

                  <label className="ndj-popover-checkbox">
                    <input
                      type="checkbox"
                      checked={trailingNewline}
                      onChange={(e) =>
                        handleTrailingNewlineChange(e.target.checked)
                      }
                    />
                    <span>{t("trailingNewlineLabel")}</span>
                  </label>

                  <div className="ndj-popover-field">
                    <span className="ndj-popover-label">
                      {t("downloadExtLabel")}
                    </span>
                    <div
                      className="ndj-segmented"
                      role="radiogroup"
                      aria-label={t("downloadExtLabel")}
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={downloadExt === "ndjson"}
                        className={`ndj-segmented-btn${downloadExt === "ndjson" ? " is-active" : ""}`}
                        onClick={() => handleDownloadExtChange("ndjson")}
                      >
                        .ndjson
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={downloadExt === "jsonl"}
                        className={`ndj-segmented-btn${downloadExt === "jsonl" ? " is-active" : ""}`}
                        onClick={() => handleDownloadExtChange("jsonl")}
                      >
                        .jsonl
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              className="ndj-btn ndj-btn--ghost"
              disabled={isCleanInitialState}
              onClick={handleClear}
            >
              <Eraser size={14} aria-hidden="true" />
              <span>{t("actionClear")}</span>
            </button>
          </div>

          <div className="ndj-toolbar-group">
            {/* User-triggered Sample dropdown */}
            <div className="ndj-popover-anchor" ref={sampleAnchorRef}>
              <button
                type="button"
                className="ndj-btn ndj-btn--ghost"
                aria-expanded={sampleMenuOpen}
                aria-haspopup="menu"
                onClick={() => {
                  setOptionsOpen(false);
                  setSampleMenuOpen((prev) => !prev);
                }}
              >
                <FileJson size={14} aria-hidden="true" />
                <span>{t("sampleButton")}</span>
                <ChevronDown size={13} aria-hidden="true" />
              </button>
              {sampleMenuOpen && (
                <div className="ndj-popover ndj-popover--sm" role="menu">
                  {NDJSON_TOOL_SAMPLES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitem"
                      className="ndj-menu-item"
                      onClick={() => handleLoadSample(item)}
                    >
                      <span>{t(item.labelKey)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Local file import (in-memory only) */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".ndjson,.jsonl,.json,.txt,application/json,application/x-ndjson,text/plain"
              className="sr-only"
              onChange={handleFileInputChange}
            />
            <button
              type="button"
              className="ndj-btn ndj-btn--ghost"
              aria-label={t("importFileAria")}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} aria-hidden="true" />
              <span>{t("importFile")}</span>
            </button>

            <ToolHelpButton toolId="ndjson-converter" />
          </div>
        </div>

        {/* Top compact status / error / BOM banner (zero DOM when idle) */}
        {result && (
          <div
            className={`ndj-feedback-bar ${
              result.ok
                ? result.recordCount === 0
                  ? "ndj-feedback-bar--neutral"
                  : "ndj-feedback-bar--success"
                : "ndj-feedback-bar--error"
            }`}
            role={result.ok ? "status" : "alert"}
            aria-live={result.ok ? "polite" : "assertive"}
          >
            <div className="ndj-feedback-main">
              {result.ok ? (
                result.recordCount === 0 ? (
                  <Info
                    size={15}
                    className="ndj-feedback-icon"
                    aria-hidden="true"
                  />
                ) : (
                  <CheckCircle2
                    size={15}
                    className="ndj-feedback-icon"
                    aria-hidden="true"
                  />
                )
              ) : (
                <AlertCircle
                  size={15}
                  className="ndj-feedback-icon"
                  aria-hidden="true"
                />
              )}

              {result.ok ? (
                <>
                  <span className="ndj-feedback-title">
                    {result.operation === "json-to-ndjson" &&
                    result.recordCount === 0
                      ? t("statusEmptyArray")
                      : result.operation === "ndjson-to-json"
                        ? t("statusSuccessNdjsonToJson")
                        : result.operation === "json-to-ndjson"
                          ? t("statusSuccessJsonToNdjson")
                          : t("statusSuccessNormalize")}
                  </span>
                  <span className="ndj-feedback-meta">
                    {t("statusSummaryRecords", {
                      count: result.recordCount,
                    })}
                    {result.ignoredEmptyLines > 0
                      ? ` · ${t("statusSummaryIgnoredBlanks", {
                          count: result.ignoredEmptyLines,
                        })}`
                      : ""}
                    {" · "}
                    {result.operation === "ndjson-to-json"
                      ? result.indent === 2
                        ? t("statusSnapshotIndent2")
                        : result.indent === 4
                          ? t("statusSnapshotIndent4")
                          : t("statusSnapshotMinify")
                      : result.trailingNewline
                        ? t("statusSnapshotTrailingLf")
                        : t("statusSnapshotNoTrailingLf")}
                    {" · "}
                    {formatByteDelta(result.inputBytes, result.outputBytes)}
                    {" · "}
                    {t("statusSummaryDuration", {
                      ms: result.durationMs.toFixed(1),
                    })}
                  </span>
                </>
              ) : (
                <>
                  <span className="ndj-feedback-title">{t("errorTitle")}</span>
                  <span>{primaryErrorMessage}</span>
                  {result.error.position && (
                    <button
                      type="button"
                      className="ndj-pos-btn ndj-pos-btn--error"
                      title={t("jumpToPositionTitle", {
                        line: result.error.position.line,
                        column: result.error.position.column,
                      })}
                      onClick={() => jumpToPosition(result.error.position!)}
                    >
                      <Crosshair size={12} aria-hidden="true" />
                      <span>
                        {t("diagnosticsLineLabel", {
                          line: result.error.position.line,
                          column: result.error.position.column,
                        })}
                      </span>
                    </button>
                  )}
                </>
              )}
            </div>

            <div className="ndj-feedback-aside">
              {result.hasLeadingBom && (
                <span className="ndj-bom-badge">
                  <Info size={12} aria-hidden="true" />
                  <span>{t("bomIgnoredBadge")}</span>
                </span>
              )}

              {result.ok && totalWarnings > 0 && (
                <button
                  type="button"
                  className="ndj-warning-jump-badge"
                  onClick={handleJumpToDiagnostics}
                >
                  <AlertTriangle size={12} aria-hidden="true" />
                  <span>
                    {result.warningsTruncated
                      ? t("warningsBadgeTruncated", {
                          count: totalWarnings,
                        })
                      : t("warningsBadge", {
                          count: totalWarnings,
                        })}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Dual-pane workspace */}
        <div className="ndj-workspace">
          {/* Left: Raw Input Pane */}
          <div
            className={`ndj-pane${isDragging ? " is-dragging" : ""}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="ndj-pane-header">
              <div className="ndj-pane-heading">
                <span className="ndj-pane-title">{t("inputTitle")}</span>
                <span className="ndj-pane-cursor">
                  {t("cursorLabel", {
                    line: cursorPosition.line,
                    column: cursorPosition.column,
                  })}
                </span>
              </div>
              <div className="ndj-pane-meta-group">
                <span className="ndj-pane-meta">
                  {t("statsLines", {
                    count: inputStats.lines,
                  })}{" "}
                  · {formatByteSize(inputStats.bytes)}
                </span>
                <button
                  type="button"
                  className={`ndj-btn ndj-btn--sm ndj-btn--ghost ndj-btn--toggle${inputWrap ? " is-active" : ""}`}
                  aria-pressed={inputWrap}
                  onClick={() => setInputWrap((prev) => !prev)}
                >
                  <WrapText size={13} aria-hidden="true" />
                  <span>{t("wordWrap")}</span>
                </button>
              </div>
            </div>

            <textarea
              ref={inputRef}
              className={`ndj-editor${inputWrap ? " ndj-editor--wrap" : ""}`}
              value={input}
              onChange={handleInputChange}
              onSelect={handleCursorSync}
              onKeyUp={handleCursorSync}
              onClick={handleCursorSync}
              onKeyDown={handleInputKeyDown}
              placeholder={t("inputPlaceholder")}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              aria-label={t("inputTitle")}
            />

            {isDragging && (
              <div className="ndj-drop-overlay" aria-hidden="true">
                {t("dropHint")}
              </div>
            )}
          </div>

          {/* Right: Read-only Output Pane */}
          <div className="ndj-pane">
            <div className="ndj-pane-header">
              <div className="ndj-pane-heading">
                <span className="ndj-pane-title">{t("outputTitle")}</span>
                {result && result.ok && (
                  <span className="ndj-pane-meta">
                    {t("statsRecords", {
                      count: result.recordCount,
                    })}{" "}
                    · {formatByteSize(result.outputBytes)}
                  </span>
                )}
                {isLargeOutput && (
                  <span className="ndj-pane-badge">
                    {t("largeOutputBadge")}
                  </span>
                )}
              </div>

              <div className="ndj-pane-actions">
                <button
                  type="button"
                  className={`ndj-btn ndj-btn--sm ndj-btn--ghost ndj-btn--toggle${outputWrap ? " is-active" : ""}`}
                  aria-pressed={outputWrap}
                  onClick={() => setOutputWrap((prev) => !prev)}
                >
                  <WrapText size={13} aria-hidden="true" />
                  <span>{t("wordWrap")}</span>
                </button>

                <button
                  type="button"
                  className="ndj-btn ndj-btn--sm ndj-btn--ghost"
                  disabled={!hasValidOutput}
                  onClick={handleApplyToInput}
                >
                  <ArrowLeftRight size={13} aria-hidden="true" />
                  <span>{t("applyToInput")}</span>
                </button>

                <button
                  type="button"
                  className="ndj-btn ndj-btn--sm ndj-btn--ghost"
                  disabled={!hasValidOutput}
                  onClick={handleCopyOutput}
                >
                  {copied ? (
                    <Check size={13} aria-hidden="true" />
                  ) : (
                    <Copy size={13} aria-hidden="true" />
                  )}
                  <span>{copied ? t("copiedOutput") : t("copyOutput")}</span>
                </button>

                <button
                  type="button"
                  className="ndj-btn ndj-btn--sm ndj-btn--ghost"
                  disabled={!hasValidOutput}
                  onClick={handleDownloadOutput}
                >
                  <Download size={13} aria-hidden="true" />
                  <span>{t("downloadOutput")}</span>
                </button>
              </div>
            </div>

            <textarea
              className={`ndj-editor ndj-editor--readonly${outputWrap ? " ndj-editor--wrap" : ""}`}
              value={outputText}
              readOnly
              placeholder={t("outputPlaceholder")}
              spellCheck={false}
              aria-label={t("outputTitle")}
            />
          </div>
        </div>

        {/* Bottom collapsible diagnostics list (line errors or duplicate-key / surrogate warnings) */}
        {showDiagnosticsDrawer && (
          <section
            ref={diagnosticsRef}
            className={`ndj-diagnostics-card ${
              lineErrorsList.length > 0
                ? "ndj-diagnostics-card--error"
                : "ndj-diagnostics-card--warn"
            }`}
            aria-label={
              lineErrorsList.length > 0
                ? t("diagnosticsErrorsTitle", {
                    count: totalLineErrors,
                  })
                : t("diagnosticsWarningsTitle", {
                    count: totalWarnings,
                  })
            }
          >
            <button
              type="button"
              className="ndj-diagnostics-toggle"
              aria-expanded={diagnosticsExpanded}
              aria-controls={diagnosticsBodyId}
              onClick={() => setDiagnosticsExpanded((prev) => !prev)}
            >
              <span className="ndj-diagnostics-header-title">
                {lineErrorsList.length > 0 ? (
                  <AlertCircle size={14} aria-hidden="true" />
                ) : (
                  <AlertTriangle size={14} aria-hidden="true" />
                )}
                <span>
                  {lineErrorsList.length > 0
                    ? t("diagnosticsErrorsTitle", {
                        count: totalLineErrors,
                      })
                    : t("diagnosticsWarningsTitle", {
                        count: totalWarnings,
                      })}
                </span>
                {((result && !result.ok && result.error.lineErrorsTruncated) ||
                  (result && result.ok && result.warningsTruncated)) && (
                  <span className="ndj-diagnostics-pill">
                    {t("diagnosticsTruncatedPill")}
                  </span>
                )}
              </span>

              <span className="ndj-diagnostics-toggle-action">
                <span>
                  {diagnosticsExpanded
                    ? t("diagnosticsCollapse")
                    : t("diagnosticsExpand")}
                </span>
                {diagnosticsExpanded ? (
                  <ChevronUp size={14} aria-hidden="true" />
                ) : (
                  <ChevronDown size={14} aria-hidden="true" />
                )}
              </span>
            </button>

            {diagnosticsExpanded && (
              <div id={diagnosticsBodyId} className="ndj-diagnostics-body">
                {/* Multi-line NDJSON error items */}
                {lineErrorsList.length > 0 && (
                  <div className="ndj-diagnostics-section">
                    <ul className="ndj-diagnostics-list">
                      {lineErrorsList
                        .slice(0, shownLineErrorCount)
                        .map((item, idx) => (
                          <li
                            key={`${item.kind}-${item.line}-${item.column}-${idx}`}
                            className="ndj-diagnostic-item"
                          >
                            <button
                              type="button"
                              className="ndj-pos-btn ndj-pos-btn--error"
                              title={t("jumpToPositionTitle", {
                                line: item.line,
                                column: item.column,
                              })}
                              onClick={() =>
                                jumpToPosition({
                                  line: item.line,
                                  column: item.column,
                                })
                              }
                            >
                              <Crosshair size={12} aria-hidden="true" />
                              <span>
                                {t("diagnosticsLineLabel", {
                                  line: item.line,
                                  column: item.column,
                                })}
                              </span>
                            </button>
                            <span className="ndj-diagnostic-note">
                              {item.kind === "blank-line"
                                ? t("diagnosticsBlankLineError")
                                : item.kind === "nesting-depth"
                                  ? t("diagnosticsDepthLineError", {
                                      max:
                                        item.maxDepth ??
                                        NDJSON_TOOL_LIMITS.maxNestingDepth,
                                    })
                                  : t(
                                      jsonErrorCodeToNdjsonKey(
                                        item.jsonErrorCode,
                                      ),
                                    )}
                            </span>
                          </li>
                        ))}
                    </ul>
                    {shownLineErrorCount < lineErrorsList.length && (
                      <button
                        type="button"
                        className="ndj-btn ndj-btn--sm ndj-diagnostics-more"
                        onClick={() =>
                          setShownLineErrorCount(
                            (prev) => prev + DIAGNOSTIC_RENDER_STEP,
                          )
                        }
                      >
                        {t("diagnosticsShowMore", {
                          remaining: (
                            lineErrorsList.length - shownLineErrorCount
                          ).toLocaleString(),
                        })}
                      </button>
                    )}
                  </div>
                )}

                {/* Duplicate key warnings */}
                {result &&
                  result.ok &&
                  result.warnings.duplicateKeys.length > 0 && (
                    <div className="ndj-diagnostics-section">
                      <div className="ndj-diagnostics-section-title">
                        {t("diagnosticsDuplicateKeysSection", {
                          count: result.warnings.totalDuplicateKeys,
                        })}
                      </div>
                      <ul className="ndj-diagnostics-list">
                        {result.warnings.duplicateKeys
                          .slice(0, shownDupCount)
                          .map((item, idx) => (
                            <li
                              key={`dup-${item.firstPosition.line}-${item.firstPosition.column}-${item.duplicatePosition.line}-${item.duplicatePosition.column}-${idx}`}
                              className="ndj-diagnostic-item"
                            >
                              <span>
                                {t("diagnosticsDuplicateOccurrence", {
                                  occurrence: item.occurrence,
                                })}
                              </span>
                              <span className="ndj-diagnostic-note">
                                {t("diagnosticsDuplicateFirst")}
                              </span>
                              <button
                                type="button"
                                className="ndj-pos-btn ndj-pos-btn--warn"
                                title={t("jumpToPositionTitle", {
                                  line: item.firstPosition.line,
                                  column: item.firstPosition.column,
                                })}
                                onClick={() =>
                                  jumpToPosition(item.firstPosition)
                                }
                              >
                                <Crosshair size={12} aria-hidden="true" />
                                <span>
                                  {t("diagnosticsLineLabel", {
                                    line: item.firstPosition.line,
                                    column: item.firstPosition.column,
                                  })}
                                </span>
                              </button>
                              <span className="ndj-diagnostic-note">
                                {t("diagnosticsDuplicateCurrent")}
                              </span>
                              <button
                                type="button"
                                className="ndj-pos-btn ndj-pos-btn--warn"
                                title={t("jumpToPositionTitle", {
                                  line: item.duplicatePosition.line,
                                  column: item.duplicatePosition.column,
                                })}
                                onClick={() =>
                                  jumpToPosition(item.duplicatePosition)
                                }
                              >
                                <Crosshair size={12} aria-hidden="true" />
                                <span>
                                  {t("diagnosticsLineLabel", {
                                    line: item.duplicatePosition.line,
                                    column: item.duplicatePosition.column,
                                  })}
                                </span>
                              </button>
                            </li>
                          ))}
                      </ul>
                      {shownDupCount < result.warnings.duplicateKeys.length && (
                        <button
                          type="button"
                          className="ndj-btn ndj-btn--sm ndj-diagnostics-more"
                          onClick={() =>
                            setShownDupCount(
                              (prev) => prev + DIAGNOSTIC_RENDER_STEP,
                            )
                          }
                        >
                          {t("diagnosticsShowMore", {
                            remaining: (
                              result.warnings.duplicateKeys.length -
                              shownDupCount
                            ).toLocaleString(),
                          })}
                        </button>
                      )}
                    </div>
                  )}

                {/* Unpaired surrogate escape warnings */}
                {result &&
                  result.ok &&
                  result.warnings.unpairedSurrogates.length > 0 && (
                    <div className="ndj-diagnostics-section">
                      <div className="ndj-diagnostics-section-title">
                        {t("diagnosticsSurrogatesSection", {
                          count: result.warnings.totalUnpairedSurrogates,
                        })}
                      </div>
                      <ul className="ndj-diagnostics-list">
                        {result.warnings.unpairedSurrogates
                          .slice(0, shownSurrogateCount)
                          .map((item, idx) => (
                            <li
                              key={`sur-${item.position.line}-${item.position.column}-${idx}`}
                              className="ndj-diagnostic-item"
                            >
                              <button
                                type="button"
                                className="ndj-pos-btn ndj-pos-btn--warn"
                                title={t("jumpToPositionTitle", {
                                  line: item.position.line,
                                  column: item.position.column,
                                })}
                                onClick={() => jumpToPosition(item.position)}
                              >
                                <Crosshair size={12} aria-hidden="true" />
                                <span>
                                  {t("diagnosticsLineLabel", {
                                    line: item.position.line,
                                    column: item.position.column,
                                  })}
                                </span>
                              </button>
                              <span className="ndj-diagnostic-note">
                                {t("diagnosticsSurrogateNote")}
                              </span>
                            </li>
                          ))}
                      </ul>
                      {shownSurrogateCount <
                        result.warnings.unpairedSurrogates.length && (
                        <button
                          type="button"
                          className="ndj-btn ndj-btn--sm ndj-diagnostics-more"
                          onClick={() =>
                            setShownSurrogateCount(
                              (prev) => prev + DIAGNOSTIC_RENDER_STEP,
                            )
                          }
                        >
                          {t("diagnosticsShowMore", {
                            remaining: (
                              result.warnings.unpairedSurrogates.length -
                              shownSurrogateCount
                            ).toLocaleString(),
                          })}
                        </button>
                      )}
                    </div>
                  )}
              </div>
            )}
          </section>
        )}
      </div>
    </ToolPageLayout>
  );
}
