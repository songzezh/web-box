/**
 * @file T-26 YAML/JSON Converter tool page (FEAT-T-26).
 *
 * Architecture & compliance:
 * - Pure local browser execution via `src/utils/yamlJson/` (self-hosted `yaml` + T-02 RFC 8259 engine).
 * - Zero network uploads, zero diagnostic logging of input/output, and strictly
 *   in-memory session state with zero browser storage persistence.
 * - Content-First layout: no large visible hero title, single-row constant-height
 *   compact toolbar, fixed font-weight anti-jitter controls, `scrollbar-gutter: stable`,
 *   independent read-only output pane (never overwrites original input).
 * - Explicit manual triggers (`YAML → JSON`, `JSON → YAML`, IME-safe `Ctrl/Cmd + Enter`),
 *   immediate invalidation on input/option changes, monotonic `taskId` race protection,
 *   clickable 1-based Unicode code-point position jumps, and collapsible warnings drawer.
 *
 * T-26 YAML/JSON 互转工作台页面。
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
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Crosshair,
  Download,
  Eraser,
  FileCode2,
  Info,
  Upload,
  WrapText,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  getCodePointSelectionEnd,
  positionToUtf16Offset,
  utf16OffsetToPosition,
} from "../../utils/jsonTool/index.ts";
import {
  DEFAULT_JSON_TO_YAML_OPTIONS,
  DEFAULT_YAML_TO_JSON_OPTIONS,
  YAML_JSON_LIMITS,
  convertJsonToYaml,
  convertYamlToJson,
  measureLinesAndUtf8Bytes,
  type JsonIndentOption,
  type NonStringKeyPolicy,
  type YamlIndentOption,
  type YamlJsonDirection,
  type YamlJsonErrorCode,
  type YamlJsonOutcome,
  type YamlJsonPosition,
  type YamlLineWidthOption,
  type YamlQuoteStrategy,
} from "../../utils/yamlJson/index.ts";
import {
  errorCodeToI18nKey,
  jsonErrorCodeToI18nKey,
  useYamlJsonTranslation,
} from "./i18n";
import {
  JSON_STANDARD_SAMPLE,
  YAML_COMPLEX_SAMPLE,
  YAML_STANDARD_SAMPLE,
} from "./sample";
import { YamlJsonTaskController } from "./taskController";
import "./yaml-json.css";

const INITIAL_WARNING_RENDER_COUNT = 200;
const WARNING_RENDER_STEP = 500;
const AUTO_EXPAND_WARNINGS_THRESHOLD = 5;

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function YamlJsonConverterPage() {
  const copy = useCatalogTranslation();
  const { t } = useYamlJsonTranslation();
  const { resolvedTheme } = useTheme();

  // Strictly in-memory session state; starts clean/empty (sample is only user-triggered).
  const [direction, setDirection] = useState<YamlJsonDirection>("yaml-to-json");
  const [input, setInput] = useState("");
  const [cursorOffset, setCursorOffset] = useState(0);

  // YAML -> JSON options
  const [jsonIndent, setJsonIndent] = useState<JsonIndentOption>(
    DEFAULT_YAML_TO_JSON_OPTIONS.jsonIndent,
  );
  const [multiDocument, setMultiDocument] = useState<boolean>(
    DEFAULT_YAML_TO_JSON_OPTIONS.multiDocument,
  );
  const [nonStringKeys, setNonStringKeys] = useState<NonStringKeyPolicy>(
    DEFAULT_YAML_TO_JSON_OPTIONS.nonStringKeys,
  );

  // JSON -> YAML options
  const [yamlIndent, setYamlIndent] = useState<YamlIndentOption>(
    DEFAULT_JSON_TO_YAML_OPTIONS.yamlIndent,
  );
  const [quoteStrategy, setQuoteStrategy] = useState<YamlQuoteStrategy>(
    DEFAULT_JSON_TO_YAML_OPTIONS.quoteStrategy,
  );
  const [lineWidth, setLineWidth] = useState<YamlLineWidthOption>(
    DEFAULT_JSON_TO_YAML_OPTIONS.lineWidth,
  );
  const [documentStartMarker, setDocumentStartMarker] = useState<boolean>(
    DEFAULT_JSON_TO_YAML_OPTIONS.documentStartMarker,
  );

  // Pure in-memory view state
  const [inputWrap, setInputWrap] = useState(false);
  const [outputWrap, setOutputWrap] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [sampleMenuOpen, setSampleMenuOpen] = useState(false);

  // Task & outcome state
  const [outcome, setOutcome] = useState<YamlJsonOutcome | null>(null);
  const [fileError, setFileError] = useState<{
    code: YamlJsonErrorCode | "FILE_READ_FAILED";
    maxBytes?: number;
  } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [warningsExpanded, setWarningsExpanded] = useState(false);
  const [shownWarningCount, setShownWarningCount] = useState(
    INITIAL_WARNING_RENDER_COUNT,
  );

  const [controller] = useState(() => new YamlJsonTaskController());
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sampleMenuRef = useRef<HTMLDivElement | null>(null);
  const warningsRef = useRef<HTMLElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRevokesRef = useRef<Map<ReturnType<typeof setTimeout>, string>>(
    new Map(),
  );
  const warningsBodyId = useId();

  useEffect(() => {
    const revokes = pendingRevokesRef.current;
    return () => {
      controller.dispose();
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      for (const [timerId, url] of revokes.entries()) {
        clearTimeout(timerId);
        URL.revokeObjectURL(url);
      }
      revokes.clear();
    };
  }, [controller]);

  // Close sample dropdown on outside click or Escape
  useEffect(() => {
    if (!sampleMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        sampleMenuRef.current &&
        !sampleMenuRef.current.contains(e.target as Node)
      ) {
        setSampleMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSampleMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [sampleMenuOpen]);

  const invalidateCurrentState = useCallback(() => {
    controller.invalidate();
    setOutcome(null);
    setFileError(null);
    setIsProcessing(false);
    setCopied(false);
    setWarningsExpanded(false);
    setShownWarningCount(INITIAL_WARNING_RENDER_COUNT);
  }, [controller]);

  const updateCursorOffset = useCallback((nextOffset: number) => {
    setCursorOffset((prev) => (prev === nextOffset ? prev : nextOffset));
  }, []);

  const syncCursorFromEvent = useCallback(
    (event: SyntheticEvent<HTMLTextAreaElement>) => {
      updateCursorOffset(event.currentTarget.selectionStart ?? 0);
    },
    [updateCursorOffset],
  );

  const handleInputChange = useCallback(
    (nextValue: string, nextSelectionStart: number) => {
      setInput(nextValue);
      updateCursorOffset(nextSelectionStart);
      invalidateCurrentState();
    },
    [invalidateCurrentState, updateCursorOffset],
  );

  // Jump to 1-based Unicode code-point line/column in input textarea
  const handleJumpToPosition = useCallback(
    (position: YamlJsonPosition) => {
      const textarea = inputRef.current;
      if (!textarea) return;

      const start = positionToUtf16Offset(input, position);
      const end = getCodePointSelectionEnd(input, start);

      textarea.focus();
      textarea.setSelectionRange(start, end);
      updateCursorOffset(start);

      const computed = window.getComputedStyle(textarea);
      const fontSize = Number.parseFloat(computed.fontSize) || 13;
      const parsedLineHeight = Number.parseFloat(computed.lineHeight);
      const lineHeight = Number.isFinite(parsedLineHeight)
        ? parsedLineHeight
        : fontSize * 1.55;
      const paddingTop = Number.parseFloat(computed.paddingTop) || 0;
      const targetY =
        paddingTop + (Math.max(1, position.line) - 1) * lineHeight;
      const centeredTop = Math.max(
        0,
        targetY - textarea.clientHeight / 2 + lineHeight / 2,
      );

      if (typeof textarea.scrollTo === "function") {
        const prefersReducedMotion =
          typeof window.matchMedia === "function" &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        textarea.scrollTo({
          top: centeredTop,
          behavior: prefersReducedMotion ? "auto" : "smooth",
        });
      } else {
        textarea.scrollTop = centeredTop;
      }
    },
    [input, updateCursorOffset],
  );

  // Execute conversion explicitly for a given direction
  const runConversion = useCallback(
    (targetDirection: YamlJsonDirection) => {
      setDirection(targetDirection);
      setCopied(false);
      setFileError(null);
      setWarningsExpanded(false);
      setShownWarningCount(INITIAL_WARNING_RENDER_COUNT);

      const snapshot = input;
      const runner =
        targetDirection === "yaml-to-json"
          ? () =>
              convertYamlToJson(snapshot, {
                jsonIndent,
                multiDocument,
                nonStringKeys,
              })
          : () =>
              convertJsonToYaml(snapshot, {
                yamlIndent,
                quoteStrategy,
                lineWidth,
                documentStartMarker,
              });

      controller.submit(runner, {
        onStart: () => {
          setIsProcessing(true);
          setOutcome(null);
        },
        onComplete: (_taskId, nextOutcome) => {
          setIsProcessing(false);
          setOutcome(nextOutcome);
          if (nextOutcome.ok) {
            const count = nextOutcome.warnings.total;
            setWarningsExpanded(
              count > 0 && count <= AUTO_EXPAND_WARNINGS_THRESHOLD,
            );
          } else {
            setWarningsExpanded(false);
          }
        },
      });
    },
    [
      controller,
      documentStartMarker,
      input,
      jsonIndent,
      lineWidth,
      multiDocument,
      nonStringKeys,
      quoteStrategy,
      yamlIndent,
    ],
  );

  // Option change handlers (all invalidate stale output immediately)
  const handleJsonIndentChange = useCallback(
    (raw: string) => {
      const next: JsonIndentOption =
        raw === "minify" ? "minify" : raw === "4" ? 4 : 2;
      setJsonIndent(next);
      invalidateCurrentState();
    },
    [invalidateCurrentState],
  );

  const handleMultiDocToggle = useCallback(() => {
    setMultiDocument((prev) => !prev);
    invalidateCurrentState();
  }, [invalidateCurrentState]);

  const handleNonStringKeyChange = useCallback(
    (raw: string) => {
      const next: NonStringKeyPolicy =
        raw === "stringify" ? "stringify" : "reject";
      setNonStringKeys(next);
      invalidateCurrentState();
    },
    [invalidateCurrentState],
  );

  const handleYamlIndentChange = useCallback(
    (raw: string) => {
      const next: YamlIndentOption = raw === "4" ? 4 : 2;
      setYamlIndent(next);
      invalidateCurrentState();
    },
    [invalidateCurrentState],
  );

  const handleQuoteStrategyChange = useCallback(
    (raw: string) => {
      const next: YamlQuoteStrategy = raw === "double" ? "double" : "minimal";
      setQuoteStrategy(next);
      invalidateCurrentState();
    },
    [invalidateCurrentState],
  );

  const handleLineWidthChange = useCallback(
    (raw: string) => {
      const next: YamlLineWidthOption = raw === "80" ? 80 : 0;
      setLineWidth(next);
      invalidateCurrentState();
    },
    [invalidateCurrentState],
  );

  const handleDocStartToggle = useCallback(() => {
    setDocumentStartMarker((prev) => !prev);
    invalidateCurrentState();
  }, [invalidateCurrentState]);

  // IME-safe Ctrl/Cmd + Enter shortcut
  const handleEditorKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
      if (e.nativeEvent.isComposing || e.keyCode === 229) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        runConversion(direction);
      }
    },
    [direction, runConversion],
  );

  // Local file reading (pure in-memory FileReader)
  const readLocalFile = useCallback(
    (file: File) => {
      invalidateCurrentState();
      if (file.size > YAML_JSON_LIMITS.maxInputBytes) {
        setFileError({
          code: "INPUT_TOO_LARGE",
          maxBytes: YAML_JSON_LIMITS.maxInputBytes,
        });
        return;
      }
      const lowerName = file.name.toLowerCase();
      const detectedDirection: YamlJsonDirection = lowerName.endsWith(".json")
        ? "json-to-yaml"
        : "yaml-to-json";

      const reader = new FileReader();
      reader.onload = () => {
        const text = typeof reader.result === "string" ? reader.result : "";
        setDirection(detectedDirection);
        setInput(text);
        updateCursorOffset(0);
        toast.info(
          detectedDirection === "json-to-yaml"
            ? t("toastFileLoadedJson")
            : t("toastFileLoadedYaml"),
        );
      };
      reader.onerror = () => {
        setFileError({ code: "FILE_READ_FAILED" });
      };
      reader.readAsText(file, "utf-8");
    },
    [invalidateCurrentState, t, updateCursorOffset],
  );

  const handleFileInputChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (file) {
        readLocalFile(file);
      }
    },
    [readLocalFile],
  );

  const handleDragOver = useCallback((e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsDragging(false);
    }
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLElement>) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) {
        readLocalFile(file);
      }
    },
    [readLocalFile],
  );

  // Sample loaders (user-triggered only)
  const handleLoadSample = useCallback(
    (kind: "standard" | "complex" | "json") => {
      setSampleMenuOpen(false);
      invalidateCurrentState();
      if (kind === "json") {
        setDirection("json-to-yaml");
        setInput(JSON_STANDARD_SAMPLE);
      } else {
        setDirection("yaml-to-json");
        setInput(
          kind === "complex" ? YAML_COMPLEX_SAMPLE : YAML_STANDARD_SAMPLE,
        );
      }
      updateCursorOffset(0);
      toast.info(t("toastSampleLoaded"));
    },
    [invalidateCurrentState, t, updateCursorOffset],
  );

  // Clear everything and restore all defaults (always available even in error states)
  const handleClear = useCallback(() => {
    invalidateCurrentState();
    setInput("");
    updateCursorOffset(0);
    setDirection("yaml-to-json");
    setJsonIndent(DEFAULT_YAML_TO_JSON_OPTIONS.jsonIndent);
    setMultiDocument(DEFAULT_YAML_TO_JSON_OPTIONS.multiDocument);
    setNonStringKeys(DEFAULT_YAML_TO_JSON_OPTIONS.nonStringKeys);
    setYamlIndent(DEFAULT_JSON_TO_YAML_OPTIONS.yamlIndent);
    setQuoteStrategy(DEFAULT_JSON_TO_YAML_OPTIONS.quoteStrategy);
    setLineWidth(DEFAULT_JSON_TO_YAML_OPTIONS.lineWidth);
    setDocumentStartMarker(DEFAULT_JSON_TO_YAML_OPTIONS.documentStartMarker);
    toast.info(t("toastCleared"));
  }, [invalidateCurrentState, t, updateCursorOffset]);

  // Copy output
  const outputText = outcome?.ok ? outcome.output : "";
  const hasOutput = Boolean(outcome?.ok);

  const handleCopy = useCallback(async () => {
    if (!hasOutput) return;
    try {
      await navigator.clipboard.writeText(outputText);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
      toast.success(t("toastCopied"));
    } catch {
      toast.error(t("toastCopyFailed"));
    }
  }, [hasOutput, outputText, t]);

  // Download .json or .yaml (dynamic extension, no BOM, revokes Blob URL)
  const handleDownload = useCallback(() => {
    if (!outcome?.ok) return;
    const isJsonOutput = outcome.direction === "yaml-to-json";
    const filename = isJsonOutput ? "converted.json" : "converted.yaml";
    const mimeType = isJsonOutput
      ? "application/json;charset=utf-8"
      : "application/yaml;charset=utf-8";
    try {
      const blob = new Blob([outcome.output], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      const timerId = setTimeout(() => {
        URL.revokeObjectURL(url);
        pendingRevokesRef.current.delete(timerId);
      }, 1500);
      pendingRevokesRef.current.set(timerId, url);
      toast.success(t("toastDownloaded", { filename }));
    } catch {
      toast.error(t("toastDownloadFailed"));
    }
  }, [outcome, t]);

  // Back-fill output into left input and toggle direction for round-trip editing
  const handleBackfill = useCallback(() => {
    if (!outcome?.ok) return;
    const nextDirection: YamlJsonDirection =
      outcome.direction === "yaml-to-json" ? "json-to-yaml" : "yaml-to-json";
    const nextInput = outcome.output;
    invalidateCurrentState();
    setDirection(nextDirection);
    setInput(nextInput);
    updateCursorOffset(0);
    toast.info(t("toastBackfilled"));
  }, [invalidateCurrentState, outcome, t, updateCursorOffset]);

  // Jump to bottom warnings drawer from top warning badge
  const handleJumpToWarnings = useCallback(() => {
    setWarningsExpanded(true);
    const target = warningsRef.current;
    if (!target || typeof target.scrollIntoView !== "function") return;
    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scrollTarget = () => {
      target.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "nearest",
      });
    };
    if (typeof window.requestAnimationFrame === "function") {
      window.requestAnimationFrame(scrollTarget);
    } else {
      scrollTarget();
    }
  }, []);

  // Deferred metrics & cursor position to avoid typing jank on large inputs
  const deferredInput = useDeferredValue(input);
  const deferredCursorOffset = useDeferredValue(cursorOffset);
  const inputStats = useMemo(
    () => measureLinesAndUtf8Bytes(deferredInput),
    [deferredInput],
  );
  const cursorPos = useMemo(
    () => utf16OffsetToPosition(deferredInput, deferredCursorOffset),
    [deferredInput, deferredCursorOffset],
  );

  const isCleanInitialState =
    input.length === 0 &&
    outcome === null &&
    fileError === null &&
    !isProcessing &&
    direction === "yaml-to-json" &&
    jsonIndent === DEFAULT_YAML_TO_JSON_OPTIONS.jsonIndent &&
    multiDocument === DEFAULT_YAML_TO_JSON_OPTIONS.multiDocument &&
    nonStringKeys === DEFAULT_YAML_TO_JSON_OPTIONS.nonStringKeys &&
    yamlIndent === DEFAULT_JSON_TO_YAML_OPTIONS.yamlIndent &&
    quoteStrategy === DEFAULT_JSON_TO_YAML_OPTIONS.quoteStrategy &&
    lineWidth === DEFAULT_JSON_TO_YAML_OPTIONS.lineWidth &&
    documentStartMarker === DEFAULT_JSON_TO_YAML_OPTIONS.documentStartMarker;

  // Resolve error display message (strictly sanitized)
  const activeError = useMemo(
    () =>
      fileError
        ? {
            code: fileError.code,
            maxBytes: fileError.maxBytes,
            position: undefined as YamlJsonPosition | undefined,
            firstPosition: undefined as YamlJsonPosition | undefined,
            jsonErrorCode: undefined,
            limit: undefined as number | undefined,
            documentCount: undefined as number | undefined,
          }
        : outcome && !outcome.ok
          ? outcome.error
          : null,
    [fileError, outcome],
  );

  const errorMessage = useMemo(() => {
    if (!activeError) return "";
    if (activeError.code === "JSON_SYNTAX_ERROR" && activeError.jsonErrorCode) {
      const detailKey = jsonErrorCodeToI18nKey(activeError.jsonErrorCode);
      if (detailKey) {
        return t(detailKey);
      }
    }
    return t(errorCodeToI18nKey(activeError.code), {
      maxSize: formatByteSize(
        activeError.maxBytes ?? YAML_JSON_LIMITS.maxInputBytes,
      ),
      limit: activeError.limit,
      count: activeError.documentCount,
    });
  }, [activeError, t]);

  const showFeedbackBar =
    isProcessing || activeError !== null || outcome !== null;
  const warningsSummary = outcome?.ok ? outcome.warnings : null;
  const totalWarnings = warningsSummary?.total ?? 0;

  const outputModeLabel = useMemo(() => {
    if (!outcome?.ok) return "";
    if (outcome.direction === "yaml-to-json") {
      const indentText =
        jsonIndent === "minify"
          ? t("indentMinify")
          : jsonIndent === 4
            ? t("indent4")
            : t("indent2");
      return t("outputModeJson", { indent: indentText });
    }
    return t("outputModeYaml", { indent: yamlIndent });
  }, [jsonIndent, outcome, t, yamlIndent]);

  return (
    <ToolPageLayout
      title={copy.tool("yaml-json", "name")}
      description={copy.tool("yaml-json", "description")}
      className="yj-page"
    >
      <Toaster
        position="bottom-right"
        theme={resolvedTheme}
        toastOptions={{ duration: 2400 }}
      />

      <div className="yj-shell" aria-label={t("toolLabel")}>
        {/* Single-row compact toolbar (constant height across directions) */}
        <div className="yj-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          {/* Left: Explicit conversion triggers & Clear */}
          <div className="yj-toolbar-group">
            <button
              type="button"
              className={`yj-btn ${direction === "yaml-to-json" ? "yj-btn--primary" : ""}`}
              onClick={() => runConversion("yaml-to-json")}
            >
              {t("actionYamlToJson")}
            </button>
            <button
              type="button"
              className={`yj-btn ${direction === "json-to-yaml" ? "yj-btn--primary" : ""}`}
              onClick={() => runConversion("json-to-yaml")}
            >
              {t("actionJsonToYaml")}
            </button>
            <button
              type="button"
              className="yj-btn yj-btn--ghost"
              onClick={handleClear}
              disabled={isCleanInitialState}
            >
              <Eraser size={14} aria-hidden="true" />
              {t("actionClear")}
            </button>

            <span className="yj-toolbar-divider" aria-hidden="true" />

            {/* Middle: Direction-specific lightweight options (same 32px row height) */}
            {direction === "yaml-to-json" ? (
              <>
                <select
                  className="yj-select"
                  aria-label={t("jsonIndentLabel")}
                  value={String(jsonIndent)}
                  onChange={(e) => handleJsonIndentChange(e.target.value)}
                >
                  <option value="2">{t("indent2")}</option>
                  <option value="4">{t("indent4")}</option>
                  <option value="minify">{t("indentMinify")}</option>
                </select>
                <button
                  type="button"
                  className={`yj-btn yj-btn--toggle ${multiDocument ? "is-active" : ""}`}
                  aria-pressed={multiDocument}
                  title={t("multiDocTooltip")}
                  onClick={handleMultiDocToggle}
                >
                  {t("multiDocLabel")}
                </button>
                <select
                  className="yj-select"
                  aria-label={t("nonStringKeyLabel")}
                  value={nonStringKeys}
                  onChange={(e) => handleNonStringKeyChange(e.target.value)}
                >
                  <option value="reject">{t("nonStringKeyReject")}</option>
                  <option value="stringify">
                    {t("nonStringKeyStringify")}
                  </option>
                </select>
              </>
            ) : (
              <>
                <select
                  className="yj-select"
                  aria-label={t("yamlIndentLabel")}
                  value={String(yamlIndent)}
                  onChange={(e) => handleYamlIndentChange(e.target.value)}
                >
                  <option value="2">{t("indent2")}</option>
                  <option value="4">{t("indent4")}</option>
                </select>
                <select
                  className="yj-select"
                  aria-label={t("quoteLabel")}
                  value={quoteStrategy}
                  onChange={(e) => handleQuoteStrategyChange(e.target.value)}
                >
                  <option value="minimal">{t("quoteMinimal")}</option>
                  <option value="double">{t("quoteDouble")}</option>
                </select>
                <select
                  className="yj-select"
                  aria-label={t("lineWidthLabel")}
                  value={String(lineWidth)}
                  onChange={(e) => handleLineWidthChange(e.target.value)}
                >
                  <option value="0">{t("lineWidthNone")}</option>
                  <option value="80">{t("lineWidth80")}</option>
                </select>
                <button
                  type="button"
                  className={`yj-btn yj-btn--toggle ${documentStartMarker ? "is-active" : ""}`}
                  aria-pressed={documentStartMarker}
                  title={t("docStartTooltip")}
                  onClick={handleDocStartToggle}
                >
                  {t("docStartLabel")}
                </button>
              </>
            )}
          </div>

          {/* Right: Load Sample, Import File, Help Button */}
          <div className="yj-toolbar-group">
            <div className="yj-dropdown" ref={sampleMenuRef}>
              <button
                type="button"
                className="yj-btn"
                aria-haspopup="menu"
                aria-expanded={sampleMenuOpen}
                onClick={() => setSampleMenuOpen((prev) => !prev)}
              >
                <FileCode2 size={14} aria-hidden="true" />
                {t("actionLoadSample")}
                <ChevronDown size={13} aria-hidden="true" />
              </button>
              {sampleMenuOpen && (
                <div className="yj-dropdown-menu" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    className="yj-dropdown-item"
                    onClick={() => handleLoadSample("standard")}
                  >
                    {t("sampleStandard")} (YAML)
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="yj-dropdown-item"
                    onClick={() => handleLoadSample("complex")}
                  >
                    {t("sampleComplex")} (YAML)
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="yj-dropdown-item"
                    onClick={() => handleLoadSample("json")}
                  >
                    {t("sampleJson")}
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              className="yj-btn"
              title={t("actionImportTooltip")}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} aria-hidden="true" />
              {t("actionImportFile")}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".yaml,.yml,.json,text/yaml,application/x-yaml,application/json"
              className="sr-only"
              onChange={handleFileInputChange}
            />

            <ToolHelpButton toolId="yaml-json" />
          </div>
        </div>

        {/* Main status / error / BOM compact bar (zero DOM height when idle) */}
        {showFeedbackBar && (
          <div
            className={`yj-feedback-bar ${
              activeError
                ? "yj-feedback-bar--error"
                : outcome?.ok
                  ? "yj-feedback-bar--success"
                  : ""
            }`}
            role={activeError ? "alert" : "status"}
            aria-live={activeError ? "assertive" : "polite"}
          >
            <div className="yj-feedback-main">
              {isProcessing ? (
                <>
                  <Info
                    size={15}
                    className="yj-feedback-icon"
                    aria-hidden="true"
                  />
                  <span className="yj-feedback-message">
                    {t("statusProcessing")}
                  </span>
                </>
              ) : activeError ? (
                <>
                  <AlertCircle
                    size={15}
                    className="yj-feedback-icon"
                    aria-hidden="true"
                  />
                  <span className="yj-feedback-title">
                    {t("statusErrorTitle")}
                  </span>
                  {activeError.position && (
                    <button
                      type="button"
                      className="yj-pos-btn yj-pos-btn--error"
                      title={t("jumpToPositionTitle")}
                      aria-label={t("jumpToPositionAria", {
                        line: activeError.position.line,
                        column: activeError.position.column,
                      })}
                      onClick={() =>
                        activeError.position &&
                        handleJumpToPosition(activeError.position)
                      }
                    >
                      <Crosshair size={12} aria-hidden="true" />
                      {t("positionLabel", {
                        line: activeError.position.line,
                        column: activeError.position.column,
                      })}
                    </button>
                  )}
                  <span className="yj-feedback-message">{errorMessage}</span>
                </>
              ) : outcome?.ok ? (
                <>
                  <CheckCircle2
                    size={15}
                    className="yj-feedback-icon"
                    aria-hidden="true"
                  />
                  <span className="yj-feedback-title">
                    {outcome.direction === "yaml-to-json"
                      ? outcome.metrics.documentCount > 1
                        ? t("statusSuccessYamlToJsonMulti", {
                            docs: outcome.metrics.documentCount,
                          })
                        : t("statusSuccessYamlToJson", {
                            docs: outcome.metrics.documentCount,
                          })
                      : t("statusSuccessJsonToYaml")}
                  </span>
                </>
              ) : null}
            </div>

            <div className="yj-feedback-aside">
              {outcome?.bomIgnored && (
                <span className="yj-bom-badge">
                  <Info size={12} aria-hidden="true" />
                  {t("bomIgnoredShort")}
                </span>
              )}
              {totalWarnings > 0 && warningsSummary && (
                <button
                  type="button"
                  className="yj-warning-jump-badge"
                  aria-label={t("warningBadgeAria", { count: totalWarnings })}
                  onClick={handleJumpToWarnings}
                >
                  <AlertTriangle size={12} aria-hidden="true" />
                  {warningsSummary.truncated
                    ? t("warningBadgeTruncated", { count: totalWarnings })
                    : t("warningBadge", { count: totalWarnings })}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Dual-pane workspace */}
        <div className="yj-workspace">
          {/* Left: Raw input editor */}
          <section
            className={`yj-pane ${isDragging ? "yj-pane--dragging" : ""}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="yj-pane-header">
              <div className="yj-pane-heading">
                <span className="yj-pane-title">
                  {direction === "yaml-to-json"
                    ? t("inputTitleYaml")
                    : t("inputTitleJson")}
                </span>
                <button
                  type="button"
                  className={`yj-btn yj-btn--sm yj-btn--toggle ${inputWrap ? "is-active" : ""}`}
                  aria-pressed={inputWrap}
                  title={t("actionWordWrapTooltip")}
                  onClick={() => setInputWrap((prev) => !prev)}
                >
                  <WrapText size={13} aria-hidden="true" />
                  {t("actionWordWrap")}
                </button>
              </div>
              <div className="yj-pane-meta-group">
                <span className="yj-pane-cursor">
                  {t("cursorPosition", {
                    line: cursorPos.line,
                    column: cursorPos.column,
                  })}
                </span>
                <span className="yj-pane-meta">
                  {t("paneMetrics", {
                    lines: inputStats.lines,
                    bytes: formatByteSize(inputStats.bytes),
                  })}
                </span>
              </div>
            </div>

            <textarea
              ref={inputRef}
              className={`yj-editor ${inputWrap ? "yj-editor--wrap" : ""}`}
              value={input}
              onChange={(e) =>
                handleInputChange(e.target.value, e.target.selectionStart ?? 0)
              }
              onSelect={syncCursorFromEvent}
              onKeyUp={syncCursorFromEvent}
              onClick={syncCursorFromEvent}
              onKeyDown={handleEditorKeyDown}
              placeholder={
                direction === "yaml-to-json"
                  ? t("inputPlaceholderYaml")
                  : t("inputPlaceholderJson")
              }
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              aria-label={
                direction === "yaml-to-json"
                  ? t("inputTitleYaml")
                  : t("inputTitleJson")
              }
            />

            {isDragging && (
              <div className="yj-drop-overlay" aria-hidden="true">
                {t("dropHint")}
              </div>
            )}
          </section>

          {/* Right: Read-only output pane */}
          <section className="yj-pane">
            <div className="yj-pane-header">
              <div className="yj-pane-heading">
                <span className="yj-pane-title">{t("outputTitle")}</span>
                {outputModeLabel && (
                  <span className="yj-pane-badge">{outputModeLabel}</span>
                )}
                {outcome?.ok && (
                  <span className="yj-pane-meta">
                    {t("paneMetrics", {
                      lines: outcome.metrics.outputLines,
                      bytes: formatByteSize(outcome.metrics.outputBytes),
                    })}
                  </span>
                )}
              </div>

              <div className="yj-pane-actions">
                <button
                  type="button"
                  className="yj-btn yj-btn--sm"
                  disabled={!hasOutput}
                  onClick={handleCopy}
                >
                  {copied ? (
                    <Check size={13} aria-hidden="true" />
                  ) : (
                    <Copy size={13} aria-hidden="true" />
                  )}
                  {copied ? t("actionCopied") : t("actionCopy")}
                </button>
                <button
                  type="button"
                  className="yj-btn yj-btn--sm"
                  disabled={!hasOutput}
                  onClick={handleDownload}
                >
                  <Download size={13} aria-hidden="true" />
                  {outcome?.ok && outcome.direction === "json-to-yaml"
                    ? t("actionDownloadYaml")
                    : t("actionDownloadJson")}
                </button>
                <button
                  type="button"
                  className="yj-btn yj-btn--sm"
                  disabled={!hasOutput}
                  title={t("actionBackfillTooltip")}
                  onClick={handleBackfill}
                >
                  <ArrowLeftRight size={13} aria-hidden="true" />
                  {t("actionBackfill")}
                </button>
                <button
                  type="button"
                  className={`yj-btn yj-btn--sm yj-btn--toggle ${outputWrap ? "is-active" : ""}`}
                  aria-pressed={outputWrap}
                  title={t("actionWordWrapTooltip")}
                  onClick={() => setOutputWrap((prev) => !prev)}
                >
                  <WrapText size={13} aria-hidden="true" />
                  {t("actionWordWrap")}
                </button>
              </div>
            </div>

            <textarea
              className={`yj-editor yj-editor--readonly ${outputWrap ? "yj-editor--wrap" : ""}`}
              value={outputText}
              readOnly
              placeholder={t("outputPlaceholderEmpty")}
              spellCheck={false}
              aria-label={t("outputTitle")}
            />
          </section>
        </div>

        {/* Bottom collapsible detailed warnings drawer */}
        {warningsSummary && totalWarnings > 0 && (
          <section
            ref={warningsRef}
            className="yj-warnings-card"
            aria-label={t("warningsTitle", { count: totalWarnings })}
          >
            <button
              type="button"
              className="yj-warnings-toggle"
              aria-expanded={warningsExpanded}
              aria-controls={warningsBodyId}
              onClick={() => setWarningsExpanded((prev) => !prev)}
            >
              <span className="yj-warnings-header-title">
                <AlertTriangle size={15} aria-hidden="true" />
                <span>{t("warningsTitle", { count: totalWarnings })}</span>
                {warningsSummary.truncated && (
                  <span className="yj-warnings-truncated-pill">
                    {t("warningsTruncatedBadge", {
                      limit: YAML_JSON_LIMITS.maxDisplayedWarnings,
                    })}
                  </span>
                )}
              </span>
              <span className="yj-warnings-toggle-action">
                {warningsExpanded ? t("warningsCollapse") : t("warningsExpand")}
                {warningsExpanded ? (
                  <ChevronUp size={14} aria-hidden="true" />
                ) : (
                  <ChevronDown size={14} aria-hidden="true" />
                )}
              </span>
            </button>

            {warningsExpanded && (
              <div id={warningsBodyId} className="yj-warnings-body">
                {warningsSummary.truncated && (
                  <p className="yj-warnings-truncated">
                    {t("warningsTruncatedNotice", {
                      limit: YAML_JSON_LIMITS.maxDisplayedWarnings,
                      total: totalWarnings,
                    })}
                  </p>
                )}

                <ul className="yj-warnings-list">
                  {warningsSummary.items
                    .slice(0, shownWarningCount)
                    .map((warning, idx) => {
                      if (warning.kind === "comments-removed") {
                        return (
                          <li
                            key={`comment-${idx}`}
                            className="yj-warning-item"
                          >
                            <span>
                              {t("warningCommentsRemoved", {
                                count: warning.count,
                              })}
                            </span>
                          </li>
                        );
                      }
                      if (warning.kind === "multi-document-merged") {
                        return (
                          <li key={`mdoc-${idx}`} className="yj-warning-item">
                            <span>
                              {t("warningMultiDocMerged", {
                                count: warning.count,
                              })}
                            </span>
                          </li>
                        );
                      }
                      if (warning.kind === "duplicate-key") {
                        return (
                          <li key={`dup-${idx}`} className="yj-warning-item">
                            <span>
                              {t("warningDuplicateOccurrence", {
                                occurrence: warning.occurrence,
                              })}
                            </span>
                            <span className="yj-warning-label">
                              {t("warningDuplicateFirst")}
                            </span>
                            <button
                              type="button"
                              className="yj-pos-btn yj-pos-btn--warn"
                              title={t("jumpToPositionTitle")}
                              aria-label={t("jumpToPositionAria", {
                                line: warning.firstPosition.line,
                                column: warning.firstPosition.column,
                              })}
                              onClick={() =>
                                handleJumpToPosition(warning.firstPosition)
                              }
                            >
                              <Crosshair size={11} aria-hidden="true" />
                              {t("positionLabel", {
                                line: warning.firstPosition.line,
                                column: warning.firstPosition.column,
                              })}
                            </button>
                            <span className="yj-warning-label">
                              {t("warningDuplicateCurrent")}
                            </span>
                            <button
                              type="button"
                              className="yj-pos-btn yj-pos-btn--warn"
                              title={t("jumpToPositionTitle")}
                              aria-label={t("jumpToPositionAria", {
                                line: warning.duplicatePosition.line,
                                column: warning.duplicatePosition.column,
                              })}
                              onClick={() =>
                                handleJumpToPosition(warning.duplicatePosition)
                              }
                            >
                              <Crosshair size={11} aria-hidden="true" />
                              {t("positionLabel", {
                                line: warning.duplicatePosition.line,
                                column: warning.duplicatePosition.column,
                              })}
                            </button>
                          </li>
                        );
                      }

                      const labelKey =
                        warning.kind === "non-string-key-stringified"
                          ? "warningNonStringKey"
                          : warning.kind === "non-finite-number-converted"
                            ? "warningNonFiniteNumber"
                            : "warningUnpairedSurrogate";

                      return (
                        <li key={`pos-${idx}`} className="yj-warning-item">
                          <span>{t(labelKey)}</span>
                          <button
                            type="button"
                            className="yj-pos-btn yj-pos-btn--warn"
                            title={t("jumpToPositionTitle")}
                            aria-label={t("jumpToPositionAria", {
                              line: warning.position.line,
                              column: warning.position.column,
                            })}
                            onClick={() =>
                              handleJumpToPosition(warning.position)
                            }
                          >
                            <Crosshair size={11} aria-hidden="true" />
                            {t("positionLabel", {
                              line: warning.position.line,
                              column: warning.position.column,
                            })}
                          </button>
                        </li>
                      );
                    })}
                </ul>

                {warningsSummary.items.length > shownWarningCount && (
                  <button
                    type="button"
                    className="yj-btn yj-btn--sm yj-warnings-more"
                    onClick={() =>
                      setShownWarningCount((prev) => prev + WARNING_RENDER_STEP)
                    }
                  >
                    {t("warningsShowMore", {
                      shown: shownWarningCount,
                      available: warningsSummary.items.length,
                    })}
                  </button>
                )}
              </div>
            )}
          </section>
        )}
      </div>
    </ToolPageLayout>
  );
}
