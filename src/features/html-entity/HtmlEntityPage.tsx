/**
 * @file T-35 HTML Entity Encode / Decode tool page (FEAT-T-35).
 *
 * Architecture & security compliance:
 * - Pure local browser memory execution via `src/utils/htmlEntity/`.
 * - ZERO DOM API parsing/decoding (no innerHTML, DOMParser, dangerouslySetInnerHTML,
 *   eval, or new Function). Output is strictly rendered as plain text in <pre>.
 * - ZERO uploads, ZERO third-party requests, ZERO console logging of input/output,
 *   ZERO localStorage / sessionStorage / IndexedDB writes.
 * - Content-First layout: no large visible page heading, single-row compact toolbar
 *   (<= 44px desktop), roving-tabindex radiogroup, scrollbar-gutter: stable,
 *   tabular-nums, light/dark mode, and Sticky Footer safe.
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
  Check,
  CheckCircle2,
  ChevronDown,
  Code2,
  Copy,
  Crosshair,
  Download,
  Eraser,
  FileCode2,
  RotateCcw,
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
  DEFAULT_HTML_ENTITY_OPTIONS,
  HTML_ENTITY_CANDIDATE_WHITELIST,
  HTML_ENTITY_LIMITS,
  computeHtmlEntityMetrics,
  decodeHtmlEntities,
  encodeHtmlEntities,
  getCodePointSelectionEnd,
  positionToUtf16Offset,
  utf16OffsetToPosition,
  type HtmlEntityAposStyle,
  type HtmlEntityDirection,
  type HtmlEntityErrorCode,
  type HtmlEntityFormat,
  type HtmlEntityHexCase,
  type HtmlEntityNamedFallback,
  type HtmlEntityOutcome,
  type HtmlEntityPosition,
  type HtmlEntityScope,
  type HtmlEntityUnknownNamedMode,
} from "../../utils/htmlEntity/index.ts";
import { htmlEntityErrorCodeToKey, useHtmlEntityTranslation } from "./i18n";
import { HTML_ENTITY_SAMPLES, type HtmlEntitySampleItem } from "./samples";
import { HtmlEntityTaskController } from "./taskController";
import "./html-entity.css";

const FORMAT_OPTIONS: readonly HtmlEntityFormat[] = ["named", "decimal", "hex"];

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function HtmlEntityPage() {
  const copy = useCatalogTranslation();
  const { t } = useHtmlEntityTranslation();
  const { resolvedTheme } = useTheme();

  // Strictly in-memory workbench state; starts clean/empty (examples are user-triggered only).
  const [input, setInput] = useState("");
  const [format, setFormat] = useState<HtmlEntityFormat>(
    DEFAULT_HTML_ENTITY_OPTIONS.format,
  );
  const [scope, setScope] = useState<HtmlEntityScope>(
    DEFAULT_HTML_ENTITY_OPTIONS.scope,
  );
  const [namedFallback, setNamedFallback] = useState<HtmlEntityNamedFallback>(
    DEFAULT_HTML_ENTITY_OPTIONS.namedFallback,
  );
  const [aposStyle, setAposStyle] = useState<HtmlEntityAposStyle>(
    DEFAULT_HTML_ENTITY_OPTIONS.aposStyle,
  );
  const [hexCase, setHexCase] = useState<HtmlEntityHexCase>(
    DEFAULT_HTML_ENTITY_OPTIONS.hexCase,
  );
  const [skipExistingEntities, setSkipExistingEntities] = useState<boolean>(
    DEFAULT_HTML_ENTITY_OPTIONS.skipExistingEntities,
  );
  const [preserveNewlines, setPreserveNewlines] = useState<boolean>(
    DEFAULT_HTML_ENTITY_OPTIONS.preserveNewlines,
  );
  const [unknownNamedEntity, setUnknownNamedEntity] =
    useState<HtmlEntityUnknownNamedMode>(
      DEFAULT_HTML_ENTITY_OPTIONS.unknownNamedEntity,
    );
  const [lastDirection, setLastDirection] = useState<HtmlEntityDirection>(
    HTML_ENTITY_CANDIDATE_WHITELIST.defaultDirection,
  );

  // Pure in-memory view toggles (default word-wrap off on output pane; never mutates text)
  const [inputWrap, setInputWrap] = useState(true);
  const [outputWrap, setOutputWrap] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [samplesOpen, setSamplesOpen] = useState(false);
  const [warningsExpanded, setWarningsExpanded] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  // Task & feedback state
  const [outcome, setOutcome] = useState<HtmlEntityOutcome | null>(null);
  const [fileError, setFileError] = useState<{
    code: HtmlEntityErrorCode | "FILE_READ_FAILED";
    maxBytes?: number;
  } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [cursorPos, setCursorPos] = useState<HtmlEntityPosition>({
    line: 1,
    column: 1,
  });

  const [controller] = useState(() => new HtmlEntityTaskController());
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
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
    setCopied(false);
    setWarningsExpanded(false);
  }, [controller]);

  // --- Input & Option Handlers (immediately clear stale output & status) ---
  const handleInputChange = useCallback(
    (nextValue: string) => {
      setInput(nextValue);
      invalidateResult();
    },
    [invalidateResult],
  );

  const handleFormatChange = useCallback(
    (nextFormat: HtmlEntityFormat) => {
      if (nextFormat === format) return;
      setFormat(nextFormat);
      invalidateResult();
    },
    [format, invalidateResult],
  );

  const handleFormatKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
      let nextIndex: number | null = null;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        nextIndex = (currentIndex + 1) % FORMAT_OPTIONS.length;
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        nextIndex =
          (currentIndex - 1 + FORMAT_OPTIONS.length) % FORMAT_OPTIONS.length;
      } else if (e.key === "Home") {
        nextIndex = 0;
      } else if (e.key === "End") {
        nextIndex = FORMAT_OPTIONS.length - 1;
      }
      if (nextIndex !== null) {
        e.preventDefault();
        handleFormatChange(FORMAT_OPTIONS[nextIndex]);
        formatBtnRefs.current[nextIndex]?.focus();
      }
    },
    [handleFormatChange],
  );

  const handleScopeChange = useCallback(
    (nextScope: HtmlEntityScope) => {
      if (nextScope === scope) return;
      setScope(nextScope);
      invalidateResult();
    },
    [invalidateResult, scope],
  );

  const updateCursorFromElement = useCallback(
    (el: HTMLTextAreaElement, textValue?: string) => {
      const text = textValue ?? el.value;
      const offset = el.selectionStart ?? 0;
      setCursorPos(utf16OffsetToPosition(text, offset));
    },
    [],
  );

  const handleInputSelect = useCallback(
    (e: SyntheticEvent<HTMLTextAreaElement>) => {
      updateCursorFromElement(e.currentTarget);
    },
    [updateCursorFromElement],
  );

  // --- Explicit Manual Operations ---
  const runOperation = useCallback(
    (direction: HtmlEntityDirection) => {
      setLastDirection(direction);
      setCopied(false);
      setFileError(null);
      setWarningsExpanded(false);
      setAdvancedOpen(false);
      setSamplesOpen(false);

      const snapshot = input;
      const encodeOpts = {
        scope,
        format,
        namedFallback,
        aposStyle,
        hexCase,
        skipExistingEntities,
        preserveNewlines,
      };
      const decodeOpts = {
        unknownNamedEntity,
      };

      const runner =
        direction === "encode"
          ? () => encodeHtmlEntities(snapshot, encodeOpts)
          : () => decodeHtmlEntities(snapshot, decodeOpts);

      controller.submitSync(runner, {
        onStart: () => {
          setIsProcessing(true);
          setOutcome(null);
        },
        onComplete: (_taskId, data) => {
          setIsProcessing(false);
          setOutcome(data);
        },
      });
    },
    [
      aposStyle,
      controller,
      format,
      hexCase,
      input,
      namedFallback,
      preserveNewlines,
      scope,
      skipExistingEntities,
      unknownNamedEntity,
    ],
  );

  const handleEncode = useCallback(
    () => runOperation("encode"),
    [runOperation],
  );
  const handleDecode = useCallback(
    () => runOperation("decode"),
    [runOperation],
  );

  // IME-safe keyboard shortcuts: Ctrl/Cmd + Enter (active op), Ctrl/Cmd + Shift + Enter (Decode)
  const handleEditorKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
      if (e.nativeEvent.isComposing || e.keyCode === 229) {
        return;
      }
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

  // Jump to 1-based { line, column } in left input textarea
  const jumpToPosition = useCallback(
    (pos: HtmlEntityPosition) => {
      const el = inputRef.current;
      if (!el) return;
      const startOffset = positionToUtf16Offset(input, pos);
      const endOffset = getCodePointSelectionEnd(input, startOffset);
      el.focus();
      el.setSelectionRange(startOffset, endOffset);
      setCursorPos(pos);

      // Scroll approximately to target line without jarring jumps
      const totalLines = Math.max(1, input.split(/\r\n|\r|\n/).length);
      const ratio = Math.max(0, (pos.line - 1) / totalLines);
      const targetScroll = Math.max(
        0,
        ratio * el.scrollHeight - el.clientHeight * 0.4,
      );
      el.scrollTop = targetScroll;
    },
    [input],
  );

  // --- Swap / Backfill / Clear ---
  const hasValidOutput = outcome !== null && outcome.ok;
  const hasNonEmptyOutput =
    outcome !== null && outcome.ok && outcome.output.length > 0;

  const handleUseOutputAsInput = useCallback(() => {
    if (!outcome || !outcome.ok || outcome.output.length === 0) return;
    const nextInput = outcome.output;
    setInput(nextInput);
    setCursorPos({ line: 1, column: 1 });
    invalidateResult();
    inputRef.current?.focus();
  }, [invalidateResult, outcome]);

  const isCompletelyCleanDefault =
    input.length === 0 &&
    outcome === null &&
    fileError === null &&
    !isProcessing &&
    format === DEFAULT_HTML_ENTITY_OPTIONS.format &&
    scope === DEFAULT_HTML_ENTITY_OPTIONS.scope &&
    namedFallback === DEFAULT_HTML_ENTITY_OPTIONS.namedFallback &&
    aposStyle === DEFAULT_HTML_ENTITY_OPTIONS.aposStyle &&
    hexCase === DEFAULT_HTML_ENTITY_OPTIONS.hexCase &&
    skipExistingEntities === DEFAULT_HTML_ENTITY_OPTIONS.skipExistingEntities &&
    preserveNewlines === DEFAULT_HTML_ENTITY_OPTIONS.preserveNewlines &&
    unknownNamedEntity === DEFAULT_HTML_ENTITY_OPTIONS.unknownNamedEntity &&
    lastDirection === HTML_ENTITY_CANDIDATE_WHITELIST.defaultDirection;

  const handleClear = useCallback(() => {
    invalidateResult();
    setInput("");
    setFormat(DEFAULT_HTML_ENTITY_OPTIONS.format);
    setScope(DEFAULT_HTML_ENTITY_OPTIONS.scope);
    setNamedFallback(DEFAULT_HTML_ENTITY_OPTIONS.namedFallback);
    setAposStyle(DEFAULT_HTML_ENTITY_OPTIONS.aposStyle);
    setHexCase(DEFAULT_HTML_ENTITY_OPTIONS.hexCase);
    setSkipExistingEntities(DEFAULT_HTML_ENTITY_OPTIONS.skipExistingEntities);
    setPreserveNewlines(DEFAULT_HTML_ENTITY_OPTIONS.preserveNewlines);
    setUnknownNamedEntity(DEFAULT_HTML_ENTITY_OPTIONS.unknownNamedEntity);
    setLastDirection(HTML_ENTITY_CANDIDATE_WHITELIST.defaultDirection);
    setCursorPos({ line: 1, column: 1 });
    setAdvancedOpen(false);
    setSamplesOpen(false);
  }, [invalidateResult]);

  // --- Sample Loading (User-triggered only) ---
  const handleLoadSample = useCallback(
    (sample: HtmlEntitySampleItem) => {
      invalidateResult();
      setInput(sample.content);
      setLastDirection(sample.direction);
      setCursorPos({ line: 1, column: 1 });
      setSamplesOpen(false);
      toast.success(t("toast.sampleLoaded"));
    },
    [invalidateResult, t],
  );

  // --- Local .txt / .html File Import (Pure In-Memory FileReader) ---
  const readLocalFile = useCallback(
    (file: File) => {
      invalidateResult();
      if (file.size > HTML_ENTITY_LIMITS.maxInputBytes) {
        setFileError({
          code: "INPUT_TOO_LARGE",
          maxBytes: HTML_ENTITY_LIMITS.maxInputBytes,
        });
        return;
      }
      if (typeof FileReader === "undefined") {
        setFileError({ code: "CAPABILITY_UNAVAILABLE" });
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== "string") {
          setFileError({ code: "FILE_READ_FAILED" });
          return;
        }
        setInput(reader.result);
        setCursorPos({ line: 1, column: 1 });
        toast.success(t("toast.fileLoaded"));
      };
      reader.onerror = () => {
        setFileError({ code: "FILE_READ_FAILED" });
      };
      reader.readAsText(file, "utf-8");
    },
    [invalidateResult, t],
  );

  const handleFileInputChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (file) readLocalFile(file);
    },
    [readLocalFile],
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
      const file = e.dataTransfer.files?.[0];
      if (file) readLocalFile(file);
    },
    [readLocalFile],
  );

  // --- Copy & Download (Verbatim, no BOM added) ---
  const handleCopyOutput = useCallback(async () => {
    if (!outcome || !outcome.ok || outcome.output.length === 0) return;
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

  const handleDownloadOutput = useCallback(() => {
    if (!outcome || !outcome.ok || outcome.output.length === 0) return;
    try {
      const blob = new Blob([outcome.output], {
        type: "text/plain;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download =
        outcome.direction === "encode"
          ? "html-entities-encoded.txt"
          : "html-entities-decoded.txt";
      link.click();
      const timerId = setTimeout(() => {
        URL.revokeObjectURL(url);
        pendingRevokesRef.current.delete(timerId);
      }, 1000);
      pendingRevokesRef.current.set(timerId, url);
      toast.success(t("toast.downloaded"));
    } catch {
      toast.error(t("toast.downloadFailed"));
    }
  }, [outcome, t]);

  // Deferred input metrics to prevent frame drops on large inputs
  const deferredInput = useDeferredValue(input);
  const inputMetrics = useMemo(
    () => computeHtmlEntityMetrics(deferredInput),
    [deferredInput],
  );

  const activeError = useMemo(() => {
    if (fileError) {
      return {
        code: fileError.code,
        maxBytes: fileError.maxBytes,
        position: undefined as HtmlEntityPosition | undefined,
      };
    }
    if (outcome && !outcome.ok) {
      return {
        code: outcome.error.code,
        maxBytes: outcome.error.maxBytes,
        position: outcome.error.position,
      };
    }
    return null;
  }, [fileError, outcome]);

  const warningSummary = useMemo(() => {
    if (!outcome || !outcome.ok) {
      return {
        bomIgnored: false,
        controlChars: false,
        unknownPositions: [] as HtmlEntityPosition[],
      };
    }
    let bomIgnored = false;
    let controlChars = false;
    const unknownPositions: HtmlEntityPosition[] = [];
    for (const w of outcome.warnings) {
      if (w.code === "BOM_IGNORED") bomIgnored = true;
      else if (w.code === "CONTROL_CHARS_PRESENT") controlChars = true;
      else if (w.code === "UNKNOWN_NAMED_ENTITY_PRESERVED" && w.position) {
        unknownPositions.push(w.position);
      }
    }
    return { bomIgnored, controlChars, unknownPositions };
  }, [outcome]);

  const hasNonDefaultAdvanced =
    aposStyle !== DEFAULT_HTML_ENTITY_OPTIONS.aposStyle ||
    namedFallback !== DEFAULT_HTML_ENTITY_OPTIONS.namedFallback ||
    hexCase !== DEFAULT_HTML_ENTITY_OPTIONS.hexCase ||
    skipExistingEntities !== DEFAULT_HTML_ENTITY_OPTIONS.skipExistingEntities ||
    preserveNewlines !== DEFAULT_HTML_ENTITY_OPTIONS.preserveNewlines ||
    unknownNamedEntity !== DEFAULT_HTML_ENTITY_OPTIONS.unknownNamedEntity;

  return (
    <ToolPageLayout
      title={copy.tool("html-entity", "name")}
      description={copy.tool("html-entity", "description")}
      className="he-page"
    >
      <Toaster
        position="bottom-right"
        theme={resolvedTheme === "dark" ? "dark" : "light"}
        richColors
      />

      <div className="he-shell">
        {/* Single-row compact toolbar (<= 44px desktop) */}
        <div
          className="he-toolbar"
          role="toolbar"
          aria-label={copy.tool("html-entity", "name")}
        >
          <div className="he-toolbar-group">
            <button
              type="button"
              className="he-btn he-btn--primary"
              onClick={handleEncode}
              disabled={isProcessing}
            >
              <Code2 size={14} aria-hidden="true" />
              <span>{t("toolbar.encode")}</span>
            </button>

            <button
              type="button"
              className="he-btn"
              onClick={handleDecode}
              disabled={isProcessing}
            >
              <FileCode2 size={14} aria-hidden="true" />
              <span>{t("toolbar.decode")}</span>
            </button>

            <button
              type="button"
              className="he-btn"
              onClick={handleUseOutputAsInput}
              disabled={!hasNonEmptyOutput || isProcessing}
              title={t("toolbar.swapTitle")}
            >
              <ArrowRightLeft size={14} aria-hidden="true" />
              <span>{t("toolbar.swap")}</span>
            </button>

            <button
              type="button"
              className="he-btn he-btn--ghost"
              onClick={handleClear}
              disabled={isCompletelyCleanDefault}
            >
              <Eraser size={14} aria-hidden="true" />
              <span>{t("toolbar.clear")}</span>
            </button>

            <span className="he-toolbar-divider" aria-hidden="true" />

            {/* Entity Format Radiogroup (Roving tabIndex + Arrow Keys) */}
            <div
              className="he-segmented"
              role="radiogroup"
              aria-label={t("toolbar.formatGroup")}
            >
              {FORMAT_OPTIONS.map((opt, idx) => {
                const isSelected = format === opt;
                const labelKey =
                  opt === "named"
                    ? "toolbar.formatNamed"
                    : opt === "decimal"
                      ? "toolbar.formatDecimal"
                      : "toolbar.formatHex";
                return (
                  <button
                    key={opt}
                    ref={(el) => {
                      formatBtnRefs.current[idx] = el;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    tabIndex={isSelected ? 0 : -1}
                    className={`he-segmented-btn${isSelected ? " is-active" : ""}`}
                    onClick={() => handleFormatChange(opt)}
                    onKeyDown={(e) => handleFormatKeyDown(e, idx)}
                  >
                    {t(labelKey)}
                  </button>
                );
              })}
            </div>

            {/* Encoding Scope Select */}
            <select
              className="he-select"
              aria-label={t("toolbar.scopeAria")}
              value={scope}
              onChange={(e) =>
                handleScopeChange(e.target.value as HtmlEntityScope)
              }
            >
              <option value="special">{t("toolbar.scopeSpecial")}</option>
              <option value="non-ascii">{t("toolbar.scopeNonAscii")}</option>
              <option value="all">{t("toolbar.scopeAll")}</option>
            </select>

            {/* Advanced Options Popover */}
            <div className="he-popover-anchor" ref={advancedWrapRef}>
              <button
                type="button"
                className={`he-btn he-btn--toggle${advancedOpen || hasNonDefaultAdvanced ? " is-active" : ""}`}
                aria-expanded={advancedOpen}
                aria-haspopup="dialog"
                onClick={() => {
                  setAdvancedOpen((prev) => !prev);
                  setSamplesOpen(false);
                }}
              >
                <SlidersHorizontal size={14} aria-hidden="true" />
                <span>{t("toolbar.advanced")}</span>
              </button>

              {advancedOpen && (
                <div
                  className="he-popover he-popover--left"
                  role="dialog"
                  aria-label={t("toolbar.advancedTitle")}
                >
                  <div className="he-popover-title">
                    {t("toolbar.advancedTitle")}
                  </div>

                  <label className="he-popover-field">
                    <span className="he-popover-label">
                      {t("advanced.aposStyle")}
                    </span>
                    <select
                      className="he-select he-select--full"
                      value={aposStyle}
                      onChange={(e) => {
                        setAposStyle(e.target.value as HtmlEntityAposStyle);
                        invalidateResult();
                      }}
                    >
                      <option value="numeric">
                        {t("advanced.aposNumeric")}
                      </option>
                      <option value="named">{t("advanced.aposNamed")}</option>
                    </select>
                  </label>

                  <label className="he-popover-field">
                    <span className="he-popover-label">
                      {t("advanced.namedFallback")}
                    </span>
                    <select
                      className="he-select he-select--full"
                      value={namedFallback}
                      onChange={(e) => {
                        setNamedFallback(
                          e.target.value as HtmlEntityNamedFallback,
                        );
                        invalidateResult();
                      }}
                    >
                      <option value="decimal">
                        {t("advanced.fallbackDecimal")}
                      </option>
                      <option value="hex">{t("advanced.fallbackHex")}</option>
                    </select>
                  </label>

                  <label className="he-popover-field">
                    <span className="he-popover-label">
                      {t("advanced.hexCase")}
                    </span>
                    <select
                      className="he-select he-select--full"
                      value={hexCase}
                      onChange={(e) => {
                        setHexCase(e.target.value as HtmlEntityHexCase);
                        invalidateResult();
                      }}
                    >
                      <option value="upper">{t("advanced.hexUpper")}</option>
                      <option value="lower">{t("advanced.hexLower")}</option>
                    </select>
                  </label>

                  <label className="he-popover-field">
                    <span className="he-popover-label">
                      {t("advanced.unknownNamed")}
                    </span>
                    <select
                      className="he-select he-select--full"
                      value={unknownNamedEntity}
                      onChange={(e) => {
                        setUnknownNamedEntity(
                          e.target.value as HtmlEntityUnknownNamedMode,
                        );
                        invalidateResult();
                      }}
                    >
                      <option value="preserve">
                        {t("advanced.unknownPreserve")}
                      </option>
                      <option value="strict">
                        {t("advanced.unknownStrict")}
                      </option>
                    </select>
                  </label>

                  <label className="he-popover-check">
                    <input
                      type="checkbox"
                      checked={skipExistingEntities}
                      onChange={(e) => {
                        setSkipExistingEntities(e.target.checked);
                        invalidateResult();
                      }}
                    />
                    <span>{t("advanced.skipExisting")}</span>
                  </label>

                  <label className="he-popover-check">
                    <input
                      type="checkbox"
                      checked={preserveNewlines}
                      onChange={(e) => {
                        setPreserveNewlines(e.target.checked);
                        invalidateResult();
                      }}
                    />
                    <span>{t("advanced.preserveNewlines")}</span>
                  </label>

                  <div className="he-popover-hint">
                    {t("advanced.whitelistHint")}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Auxiliary Group: Examples + Unified ? Help Button */}
          <div className="he-toolbar-group">
            <div className="he-popover-anchor" ref={samplesWrapRef}>
              <button
                type="button"
                className={`he-btn he-btn--ghost${samplesOpen ? " is-active" : ""}`}
                aria-expanded={samplesOpen}
                aria-haspopup="menu"
                onClick={() => {
                  setSamplesOpen((prev) => !prev);
                  setAdvancedOpen(false);
                }}
              >
                <span>{t("toolbar.samples")}</span>
                <ChevronDown size={13} aria-hidden="true" />
              </button>

              {samplesOpen && (
                <div className="he-menu" role="menu">
                  {HTML_ENTITY_SAMPLES.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      role="menuitem"
                      className="he-menu-item"
                      onClick={() => handleLoadSample(sample)}
                    >
                      <span>{t(sample.labelKey)}</span>
                      <span className="he-menu-desc">{t(sample.descKey)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <ToolHelpButton toolId="html-entity" />
          </div>
        </div>

        {/* Status / Error / Warning Banner (zero height when idle) */}
        {isProcessing && (
          <div className="he-banner he-banner--info" role="status">
            <div className="he-banner-row">
              <span>{t("status.processing")}</span>
            </div>
          </div>
        )}

        {!isProcessing && activeError && (
          <div className="he-banner he-banner--error" role="alert">
            <div className="he-banner-row">
              <div className="he-banner-main">
                <AlertCircle size={15} aria-hidden="true" />
                <span>
                  {t(htmlEntityErrorCodeToKey(activeError.code), {
                    max: formatByteSize(
                      activeError.maxBytes ?? HTML_ENTITY_LIMITS.maxInputBytes,
                    ),
                    line: activeError.position?.line ?? 1,
                    column: activeError.position?.column ?? 1,
                  })}
                </span>
              </div>
              {activeError.position && (
                <button
                  type="button"
                  className="he-jump-btn"
                  onClick={() => jumpToPosition(activeError.position!)}
                >
                  <Crosshair size={12} aria-hidden="true" />
                  <span>
                    {t("status.jump", {
                      line: activeError.position.line,
                      column: activeError.position.column,
                    })}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

        {!isProcessing && !activeError && outcome && outcome.ok && (
          <div className="he-banner he-banner--success" role="status">
            <div className="he-banner-row">
              <div className="he-banner-main">
                <CheckCircle2 size={15} aria-hidden="true" />
                <span>
                  {outcome.direction === "encode"
                    ? t("status.encoded")
                    : t("status.decoded")}
                </span>
                <span className="he-banner-metric">
                  {t("status.converted", {
                    count: outcome.stats.convertedCount,
                  })}
                </span>
                {outcome.stats.skippedExistingCount > 0 && (
                  <span className="he-banner-metric">
                    {t("status.skipped", {
                      count: outcome.stats.skippedExistingCount,
                    })}
                  </span>
                )}
                <span className="he-banner-metric">
                  {formatByteSize(outcome.stats.inputBytes)} →{" "}
                  {formatByteSize(outcome.stats.outputBytes)}
                </span>
                <span className="he-banner-metric">
                  {t("status.duration", {
                    ms: outcome.stats.durationMs.toFixed(1),
                  })}
                </span>
              </div>

              <div className="he-banner-main">
                {warningSummary.bomIgnored && (
                  <span className="he-warning-chip">
                    <AlertTriangle size={12} aria-hidden="true" />
                    <span>{t("warning.bom")}</span>
                  </span>
                )}

                {warningSummary.controlChars && (
                  <span className="he-warning-chip">
                    <AlertTriangle size={12} aria-hidden="true" />
                    <span>{t("warning.controlChars")}</span>
                  </span>
                )}

                {outcome.stats.unknownNamedCount > 0 && (
                  <button
                    type="button"
                    className="he-warning-chip he-warning-chip--btn"
                    aria-expanded={warningsExpanded}
                    onClick={() => setWarningsExpanded((prev) => !prev)}
                  >
                    <AlertTriangle size={12} aria-hidden="true" />
                    <span>
                      {t("warning.unknownCount", {
                        count: outcome.stats.unknownNamedCount,
                      })}
                    </span>
                    <span>· {t("warning.toggleDetails")}</span>
                  </button>
                )}
              </div>
            </div>

            {warningsExpanded && warningSummary.unknownPositions.length > 0 && (
              <div className="he-warning-list">
                {warningSummary.unknownPositions.map((pos, index) => (
                  <div
                    key={`${pos.line}:${pos.column}:${index}`}
                    className="he-warning-item"
                  >
                    <span>
                      {t("warning.itemUnknown", {
                        line: pos.line,
                        column: pos.column,
                      })}
                    </span>
                    <button
                      type="button"
                      className="he-jump-btn"
                      onClick={() => jumpToPosition(pos)}
                    >
                      <Crosshair size={12} aria-hidden="true" />
                      <span>
                        Ln {pos.line}, Col {pos.column}
                      </span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Dual-pane workspace */}
        <div className="he-workspace">
          {/* Left Pane: Input */}
          <div
            className={`he-pane${isDragOver ? " is-drag-over" : ""}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="he-pane-header">
              <div className="he-pane-title-group">
                <span className="he-pane-title">{t("pane.input")}</span>
                <span className="he-pane-meta">
                  {t("pane.cursor", {
                    line: cursorPos.line,
                    column: cursorPos.column,
                  })}
                </span>
              </div>

              <div className="he-pane-actions">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.html,.htm,text/plain,text/html"
                  className="he-hidden-input"
                  onChange={handleFileInputChange}
                />
                <button
                  type="button"
                  className="he-btn he-btn--sm he-btn--ghost"
                  title={t("pane.importTitle")}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={13} aria-hidden="true" />
                  <span>{t("pane.import")}</span>
                </button>
                <button
                  type="button"
                  className={`he-btn he-btn--sm he-btn--ghost he-btn--toggle${inputWrap ? " is-active" : ""}`}
                  aria-pressed={inputWrap}
                  title={t("pane.wrapTitle")}
                  onClick={() => setInputWrap((prev) => !prev)}
                >
                  <WrapText size={13} aria-hidden="true" />
                  <span>{t("pane.wrap")}</span>
                </button>
              </div>
            </div>

            <div className="he-editor-body">
              <textarea
                ref={inputRef}
                className={`he-textarea ${inputWrap ? "he-textarea--wrap" : "he-textarea--nowrap"}`}
                value={input}
                onChange={(e) => {
                  handleInputChange(e.target.value);
                  updateCursorFromElement(e.currentTarget, e.target.value);
                }}
                onSelect={handleInputSelect}
                onClick={handleInputSelect}
                onKeyUp={handleInputSelect}
                onKeyDown={handleEditorKeyDown}
                placeholder={t("pane.inputPlaceholder")}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                aria-label={t("pane.input")}
              />
              {isDragOver && (
                <div className="he-drop-overlay" aria-hidden="true">
                  {t("pane.dropHint")}
                </div>
              )}
            </div>

            <div className="he-pane-footer">
              <div className="he-stats-group">
                <span>
                  {t("stats.codePoints", { count: inputMetrics.codePoints })}
                </span>
                <span>{t("stats.chars", { count: inputMetrics.chars })}</span>
                <span>
                  {t("stats.bytes", {
                    size: formatByteSize(inputMetrics.bytes),
                  })}
                </span>
                <span>{t("stats.lines", { count: inputMetrics.lines })}</span>
              </div>
            </div>
          </div>

          {/* Right Pane: Read-Only Plain-Text Output (NEVER dangerouslySetInnerHTML) */}
          <div className="he-pane">
            <div className="he-pane-header">
              <div className="he-pane-title-group">
                <span className="he-pane-title">{t("pane.output")}</span>
                {hasValidOutput && outcome.ok && (
                  <span className="he-pane-meta">
                    {formatByteSize(outcome.stats.outputBytes)} ·{" "}
                    {t("status.converted", {
                      count: outcome.stats.convertedCount,
                    })}
                  </span>
                )}
              </div>

              <div className="he-pane-actions">
                <button
                  type="button"
                  className={`he-btn he-btn--sm he-btn--ghost he-btn--toggle${outputWrap ? " is-active" : ""}`}
                  aria-pressed={outputWrap}
                  title={t("pane.wrapTitle")}
                  onClick={() => setOutputWrap((prev) => !prev)}
                >
                  <WrapText size={13} aria-hidden="true" />
                  <span>{t("pane.wrap")}</span>
                </button>

                <button
                  type="button"
                  className="he-btn he-btn--sm he-btn--ghost"
                  onClick={handleUseOutputAsInput}
                  disabled={!hasNonEmptyOutput}
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  <span>{t("pane.backfill")}</span>
                </button>

                <button
                  type="button"
                  className="he-btn he-btn--sm"
                  onClick={handleCopyOutput}
                  disabled={!hasNonEmptyOutput}
                >
                  {copied ? (
                    <Check size={13} aria-hidden="true" />
                  ) : (
                    <Copy size={13} aria-hidden="true" />
                  )}
                  <span>{copied ? t("pane.copied") : t("pane.copy")}</span>
                </button>

                <button
                  type="button"
                  className="he-btn he-btn--sm he-btn--ghost"
                  onClick={handleDownloadOutput}
                  disabled={!hasNonEmptyOutput}
                >
                  <Download size={13} aria-hidden="true" />
                  <span>{t("pane.download")}</span>
                </button>
              </div>
            </div>

            <div className="he-editor-body">
              <pre
                className={`he-output-pre ${outputWrap ? "he-output-pre--wrap" : "he-output-pre--nowrap"}`}
                aria-label={t("pane.output")}
                tabIndex={0}
              >
                {hasValidOutput && outcome.ok ? (
                  outcome.output
                ) : (
                  <span className="he-output-empty">
                    {t("pane.outputPlaceholder")}
                  </span>
                )}
              </pre>
            </div>

            <div className="he-pane-footer">
              <div className="he-stats-group">
                {hasValidOutput && outcome.ok ? (
                  <>
                    <span>
                      {t("stats.codePoints", {
                        count: outcome.stats.outputCodePoints,
                      })}
                    </span>
                    <span>
                      {t("stats.bytes", {
                        size: formatByteSize(outcome.stats.outputBytes),
                      })}
                    </span>
                  </>
                ) : (
                  <span>—</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </ToolPageLayout>
  );
}
