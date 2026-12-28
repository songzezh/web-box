/**
 * @file T-29 JSONPath Query tool page (FEAT-T-29).
 *
 * Architecture & compliance:
 * - Pure local browser memory execution via zero-dependency CSP-safe AST engine (`src/utils/jsonPathTool/`).
 * - Zero `eval` / `new Function`, hard prototype-chain blocking, step budget & result cap protection.
 * - Zero network requests, zero logging, zero browser persistence (no localStorage/sessionStorage/IndexedDB).
 * - Reuses T-02 (`src/utils/jsonTool/`) position counting, UTF-16 offset conversion, and lossless format/minify.
 * - Content-First layout: no large visible hero heading, single-row compact toolbar,
 *   first-screen status/error/BOM bar, dual-pane workspace with clickable Normalized Path -> source jump,
 *   and unified `?` help modal (`ToolHelpButton`).
 *
 * T-29 JSONPath 查询工具页面。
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
  Check,
  CheckCircle2,
  ChevronDown,
  Code2,
  Copy,
  Crosshair,
  Download,
  Eraser,
  FileJson,
  Info,
  ListTree,
  Minimize2,
  Play,
  Sparkles,
  Upload,
  WrapText,
  X,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  JSONPATH_TOOL_LIMITS,
  formatQueryMatchesAsJson,
  type JsonOutputFormat,
  type JsonPathMatch,
  type JsonPathQueryResult,
} from "../../utils/jsonPathTool/index.ts";
import {
  formatJson,
  getCodePointSelectionEnd,
  minifyJson,
  positionToUtf16Offset,
  utf16OffsetToPosition,
  type JsonPosition,
} from "../../utils/jsonTool/index.ts";
import {
  jsonPathErrorCodeToI18nKey,
  jsonSyntaxCodeToI18nKey,
  useJsonPathQueryTranslation,
  type JsonPathQueryKey,
} from "./i18n";
import {
  JSONPATH_SAMPLES,
  JSONPATH_SYNTAX_SNIPPETS,
  type JsonPathSample,
} from "./samples";
import { JsonPathTaskController } from "./taskController";
import "./jsonpath-query.css";

const INITIAL_MATCH_RENDER_COUNT = 200;
const MATCH_RENDER_STEP = 300;

type ResultViewMode = "json" | "paths";

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function measureTextStats(text: string): { lines: number; bytes: number } {
  if (text.length === 0) return { lines: 0, bytes: 0 };
  let lines = 1;
  let bytes = 0;
  for (let i = 0; i < text.length; i += 1) {
    const cu = text.charCodeAt(i);
    if (cu === 0x0d) {
      if (i + 1 < text.length && text.charCodeAt(i + 1) === 0x0a) {
        bytes += 2;
        i += 1;
      } else {
        bytes += 1;
      }
      lines += 1;
    } else if (cu === 0x0a) {
      bytes += 1;
      lines += 1;
    } else if (cu >= 0xd800 && cu <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        i += 1;
      } else {
        bytes += 3;
      }
    } else if (cu <= 0x7f) {
      bytes += 1;
    } else if (cu <= 0x7ff) {
      bytes += 2;
    } else {
      bytes += 3;
    }
  }
  return { lines, bytes };
}

function getValueType(
  value: unknown,
): "object" | "array" | "string" | "number" | "boolean" | "null" {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  const t = typeof value;
  if (t === "string") return "string";
  if (t === "number") return "number";
  if (t === "boolean") return "boolean";
  return "object";
}

function formatValuePreview(value: unknown): string {
  try {
    const raw = JSON.stringify(value);
    if (raw === undefined) return "null";
    return raw.length > 160 ? `${raw.slice(0, 157)}…` : raw;
  } catch {
    return String(value);
  }
}

function focusAndScrollToPosition(
  textarea: HTMLTextAreaElement | null,
  source: string,
  position: JsonPosition,
  onCursorUpdate: (offset: number) => void,
): void {
  if (!textarea) return;
  const start = positionToUtf16Offset(source, position);
  const end = getCodePointSelectionEnd(source, start);

  textarea.focus();
  textarea.setSelectionRange(start, end);
  onCursorUpdate(start);

  const computed = window.getComputedStyle(textarea);
  const fontSize = Number.parseFloat(computed.fontSize) || 13;
  const parsedLineHeight = Number.parseFloat(computed.lineHeight);
  const lineHeight = Number.isFinite(parsedLineHeight)
    ? parsedLineHeight
    : fontSize * 1.55;
  const paddingTop = Number.parseFloat(computed.paddingTop) || 0;
  const targetY = paddingTop + (Math.max(1, position.line) - 1) * lineHeight;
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
}

function focusExpressionAtColumn(
  input: HTMLInputElement | null,
  expression: string,
  column: number,
): void {
  if (!input) return;
  const start = positionToUtf16Offset(expression, { line: 1, column });
  const end = getCodePointSelectionEnd(expression, start);
  input.focus();
  input.setSelectionRange(start, end);
}

export default function JsonPathQueryPage() {
  const copy = useCatalogTranslation();
  const { t } = useJsonPathQueryTranslation();
  const { resolvedTheme } = useTheme();

  // Strictly in-memory session state; starts completely empty (samples are user-triggered only).
  const [jsonInput, setJsonInput] = useState("");
  const [expression, setExpression] = useState("");
  const [cursorOffset, setCursorOffset] = useState(0);
  const [jsonWrap, setJsonWrap] = useState(false);
  const [outputWrap, setOutputWrap] = useState(false);

  const [viewMode, setViewMode] = useState<ResultViewMode>("json");
  const [outputFormat, setOutputFormat] = useState<JsonOutputFormat>("indent2");
  const [unwrapSingle, setUnwrapSingle] = useState(false);
  const [shownMatchesCount, setShownMatchesCount] = useState(
    INITIAL_MATCH_RENDER_COUNT,
  );

  const [result, setResult] = useState<JsonPathQueryResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [copiedResult, setCopiedResult] = useState(false);
  const [sampleMenuOpen, setSampleMenuOpen] = useState(false);
  const [snippetMenuOpen, setSnippetMenuOpen] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const [controller] = useState(() => new JsonPathTaskController());
  const exprInputRef = useRef<HTMLInputElement | null>(null);
  const jsonTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sampleDropdownRef = useRef<HTMLDivElement | null>(null);
  const snippetDropdownRef = useRef<HTMLDivElement | null>(null);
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

  // Close dropdowns on outside click or Escape
  useEffect(() => {
    if (!sampleMenuOpen && !snippetMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        sampleMenuOpen &&
        sampleDropdownRef.current &&
        !sampleDropdownRef.current.contains(target)
      ) {
        setSampleMenuOpen(false);
      }
      if (
        snippetMenuOpen &&
        snippetDropdownRef.current &&
        !snippetDropdownRef.current.contains(target)
      ) {
        setSnippetMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSampleMenuOpen(false);
        setSnippetMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [sampleMenuOpen, snippetMenuOpen]);

  const invalidateResults = useCallback(() => {
    controller.invalidate();
    setResult(null);
    setIsProcessing(false);
    setCopiedResult(false);
    setShownMatchesCount(INITIAL_MATCH_RENDER_COUNT);
  }, [controller]);

  const handleJsonChange = useCallback(
    (nextValue: string, nextCursor: number) => {
      setJsonInput(nextValue);
      setCursorOffset(nextCursor);
      invalidateResults();
    },
    [invalidateResults],
  );

  const handleExpressionChange = useCallback(
    (nextValue: string) => {
      setExpression(nextValue);
      invalidateResults();
    },
    [invalidateResults],
  );

  const handleExecuteQuery = useCallback(() => {
    setSampleMenuOpen(false);
    setSnippetMenuOpen(false);
    setCopiedResult(false);
    setShownMatchesCount(INITIAL_MATCH_RENDER_COUNT);

    controller.submit(
      jsonInput,
      expression,
      {},
      {
        onStart: () => setIsProcessing(true),
        onComplete: (_taskId, nextResult) => {
          setIsProcessing(false);
          setResult(nextResult);
        },
      },
    );
  }, [controller, expression, jsonInput]);

  const handleClearAll = useCallback(() => {
    invalidateResults();
    setJsonInput("");
    setExpression("");
    setCursorOffset(0);
    setViewMode("json");
    setOutputFormat("indent2");
    setUnwrapSingle(false);
    setJsonWrap(false);
    setOutputWrap(false);
    setSampleMenuOpen(false);
    setSnippetMenuOpen(false);
    toast.success(t("toastCleared"));
  }, [invalidateResults, t]);

  const handleLoadSample = useCallback(
    (sample: JsonPathSample) => {
      invalidateResults();
      setJsonInput(sample.json);
      setExpression(sample.expression);
      setCursorOffset(0);
      setSampleMenuOpen(false);
      toast.success(t("toastSampleLoaded"));
    },
    [invalidateResults, t],
  );

  const handleInsertSnippet = useCallback(
    (code: string) => {
      setSnippetMenuOpen(false);
      const inputEl = exprInputRef.current;
      let nextExpr: string;
      let nextCaret: number;

      if (inputEl) {
        const start = inputEl.selectionStart ?? expression.length;
        const end = inputEl.selectionEnd ?? expression.length;
        // If inserting a full `$..` snippet into an empty box, or replacing selection
        if (code.startsWith("$") && expression.trim() === "") {
          nextExpr = code;
          nextCaret = code.length;
        } else {
          const toInsert =
            code.startsWith("$") && start > 0 ? code.slice(1) : code;
          nextExpr =
            expression.slice(0, start) + toInsert + expression.slice(end);
          nextCaret = start + toInsert.length;
        }
      } else {
        nextExpr = expression ? `${expression}${code}` : code;
        nextCaret = nextExpr.length;
      }

      handleExpressionChange(nextExpr);
      requestAnimationFrame(() => {
        if (exprInputRef.current) {
          exprInputRef.current.focus();
          exprInputRef.current.setSelectionRange(nextCaret, nextCaret);
        }
      });
    },
    [expression, handleExpressionChange],
  );

  // Format or minify left JSON input using T-02 lossless engine
  const handleTransformJson = useCallback(
    (mode: "format" | "minify") => {
      if (!jsonInput.trim()) return;
      const res =
        mode === "format" ? formatJson(jsonInput, 2) : minifyJson(jsonInput);
      if (!res.ok || res.output === undefined) {
        toast.error(t("toastFormatFailed"));
        if (res.ok === false && res.error.position) {
          focusAndScrollToPosition(
            jsonTextareaRef.current,
            jsonInput,
            res.error.position,
            setCursorOffset,
          );
        }
        return;
      }
      handleJsonChange(res.output, 0);
      toast.success(
        mode === "format" ? t("toastFormattedJson") : t("toastMinifiedJson"),
      );
    },
    [handleJsonChange, jsonInput, t],
  );

  // Pure in-memory local .json file import (input click or drag-and-drop)
  const loadLocalJsonFile = useCallback(
    (file: File) => {
      if (file.size > JSONPATH_TOOL_LIMITS.maxJsonInputBytes) {
        toast.error(
          t("toastImportTooLarge", {
            maxSize: formatByteSize(JSONPATH_TOOL_LIMITS.maxJsonInputBytes),
          }),
        );
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          handleJsonChange(reader.result, 0);
          toast.success(t("toastImportedJson"));
        } else {
          toast.error(t("toastImportFailed"));
        }
      };
      reader.onerror = () => {
        toast.error(t("toastImportFailed"));
      };
      reader.readAsText(file, "utf-8");
    },
    [handleJsonChange, t],
  );

  const handleFileInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (file) loadLocalJsonFile(file);
    },
    [loadLocalJsonFile],
  );

  const handleDragOver = useCallback((event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setIsDraggingFile(true);
  }, []);

  const handleDragLeave = useCallback((event: DragEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsDraggingFile(false);
    }
  }, []);

  const handleDrop = useCallback(
    (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      setIsDraggingFile(false);
      const file = event.dataTransfer.files?.[0];
      if (file) loadLocalJsonFile(file);
    },
    [loadLocalJsonFile],
  );

  // IME-safe keyboard shortcuts
  const handleWorkspaceKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLElement>) => {
      if (event.nativeEvent.isComposing) return;
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        handleExecuteQuery();
        return;
      }
      if (
        event.shiftKey &&
        event.altKey &&
        (event.key === "F" || event.key === "f")
      ) {
        event.preventDefault();
        handleTransformJson("format");
      }
    },
    [handleExecuteQuery, handleTransformJson],
  );

  const handleExpressionKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLInputElement>) => {
      if (event.nativeEvent.isComposing) return;
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        handleExecuteQuery();
      }
    },
    [handleExecuteQuery],
  );

  // Deferred stats for smooth typing on large JSON documents
  const deferredJson = useDeferredValue(jsonInput);
  const jsonStats = useMemo(
    () => measureTextStats(deferredJson),
    [deferredJson],
  );

  const cursorPosition = useMemo(
    () => utf16OffsetToPosition(jsonInput, cursorOffset),
    [jsonInput, cursorOffset],
  );

  const syncCursor = useCallback(
    (event: SyntheticEvent<HTMLTextAreaElement>) => {
      const next = event.currentTarget.selectionStart ?? 0;
      setCursorOffset((prev) => (prev === next ? prev : next));
    },
    [],
  );

  // Formatted JSON output for "JSON Result" view
  const formattedOutputText = useMemo(() => {
    if (!result || !result.ok) return "";
    return formatQueryMatchesAsJson(result.matches, {
      format: outputFormat,
      unwrapSingle,
    });
  }, [outputFormat, result, unwrapSingle]);

  const hasValidResult = Boolean(result && result.ok);

  const copyTextToClipboard = useCallback(
    async (
      text: string,
      successKey: JsonPathQueryKey,
      markResult?: boolean,
    ) => {
      try {
        await navigator.clipboard.writeText(text);
        if (markResult) {
          setCopiedResult(true);
          if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
          copyTimerRef.current = setTimeout(() => setCopiedResult(false), 1800);
        }
        toast.success(t(successKey as never));
      } catch {
        toast.error(t("toastCopyFailed"));
      }
    },
    [t],
  );

  const handleDownloadJson = useCallback(() => {
    if (!result || !result.ok) return;
    try {
      const payload =
        viewMode === "paths"
          ? JSON.stringify(
              result.matches.map((m) => ({
                path: m.path,
                value: m.value,
                ...(m.location ? { location: m.location } : {}),
              })),
              null,
              2,
            )
          : formattedOutputText;
      const filename =
        viewMode === "paths"
          ? "jsonpath-paths-result.json"
          : "jsonpath-result.json";
      const blob = new Blob([payload], {
        type: "application/json;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      const timerId = setTimeout(() => {
        URL.revokeObjectURL(url);
        pendingRevokesRef.current.delete(timerId);
      }, 1000);
      pendingRevokesRef.current.set(timerId, url);
      toast.success(t("toastDownloaded", { filename }));
    } catch {
      toast.error(t("toastDownloadFailed"));
    }
  }, [formattedOutputText, result, t, viewMode]);

  // Clear button is disabled ONLY when in completely clean initial state
  const isCleanInitialState =
    jsonInput.length === 0 &&
    expression.length === 0 &&
    result === null &&
    !isProcessing &&
    viewMode === "json" &&
    outputFormat === "indent2" &&
    !unwrapSingle &&
    !jsonWrap &&
    !outputWrap;

  // Build localized error message without leaking raw user input
  const errorMessage = useMemo(() => {
    if (!result || result.ok) return "";
    const err = result.error;
    if (err.stage === "json-syntax" && err.jsonErrorCode) {
      return t(jsonSyntaxCodeToI18nKey(err.jsonErrorCode) as never);
    }
    const key = jsonPathErrorCodeToI18nKey(err.code);
    return t(key as never, {
      maxSize: formatByteSize(
        err.maxBytes ?? JSONPATH_TOOL_LIMITS.maxJsonInputBytes,
      ),
      maxLength: err.maxLength ?? JSONPATH_TOOL_LIMITS.maxExpressionLength,
      maxSteps: (
        err.maxSteps ?? JSONPATH_TOOL_LIMITS.maxEvalSteps
      ).toLocaleString(),
    });
  }, [result, t]);

  const errorStageLabel = useMemo(() => {
    if (!result || result.ok) return "";
    switch (result.error.stage) {
      case "input":
        return t("stageInput");
      case "json-syntax":
        return t("stageJsonSyntax");
      case "expression-syntax":
        return t("stageExprSyntax");
      case "evaluation":
        return t("stageEvaluation");
    }
  }, [result, t]);

  const visibleMatches: JsonPathMatch[] = useMemo(() => {
    if (!result || !result.ok) return [];
    return result.matches.slice(0, shownMatchesCount);
  }, [result, shownMatchesCount]);

  return (
    <ToolPageLayout
      title={copy.tool("jsonpath-query", "name")}
      description={copy.tool("jsonpath-query", "description")}
      className="jpq-page"
    >
      <Toaster
        position="bottom-right"
        theme={resolvedTheme}
        richColors
        closeButton
      />

      <div className="jpq-shell" onKeyDown={handleWorkspaceKeyDown}>
        {/* Single-row compact toolbar */}
        <div className="jpq-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          <div className="jpq-expr-wrap">
            <span className="jpq-expr-prefix" aria-hidden="true">
              &gt;_
            </span>
            <input
              ref={exprInputRef}
              type="text"
              className="jpq-expr-input"
              value={expression}
              onChange={(e) => handleExpressionChange(e.target.value)}
              onKeyDown={handleExpressionKeyDown}
              placeholder={t("expressionPlaceholder")}
              aria-label={t("expressionLabel")}
              spellCheck={false}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
            />
            {expression.length > 0 && (
              <button
                type="button"
                className="jpq-expr-clear"
                onClick={() => {
                  handleExpressionChange("");
                  exprInputRef.current?.focus();
                }}
                aria-label={t("expressionClearAria")}
                title={t("expressionClearAria")}
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="jpq-toolbar-actions">
            {/* Common syntax snippets dropdown */}
            <div className="jpq-dropdown" ref={snippetDropdownRef}>
              <button
                type="button"
                className="jpq-btn"
                onClick={() => {
                  setSnippetMenuOpen((o) => !o);
                  setSampleMenuOpen(false);
                }}
                aria-haspopup="menu"
                aria-expanded={snippetMenuOpen}
                aria-label={t("syntaxSnippetsAria")}
                title={t("syntaxSnippetsAria")}
              >
                <Code2 size={14} aria-hidden="true" />
                <span>{t("actionSyntaxSnippets")}</span>
                <ChevronDown size={13} aria-hidden="true" />
              </button>
              {snippetMenuOpen && (
                <div className="jpq-dropdown-menu" role="menu">
                  {JSONPATH_SYNTAX_SNIPPETS.map((snippet) => (
                    <button
                      key={snippet.id}
                      type="button"
                      className="jpq-dropdown-item"
                      role="menuitem"
                      onClick={() => handleInsertSnippet(snippet.code)}
                    >
                      <span>{t(snippet.labelKey as never)}</span>
                      <code className="jpq-dropdown-code">{snippet.code}</code>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              className="jpq-btn jpq-btn--primary"
              onClick={handleExecuteQuery}
              disabled={isProcessing}
            >
              <Play size={14} aria-hidden="true" />
              <span>{t("actionQuery")}</span>
            </button>

            <button
              type="button"
              className="jpq-btn"
              onClick={handleClearAll}
              disabled={isCleanInitialState}
            >
              <Eraser size={14} aria-hidden="true" />
              <span>{t("actionClear")}</span>
            </button>

            {/* Load Example dropdown (user-triggered only) */}
            <div className="jpq-dropdown" ref={sampleDropdownRef}>
              <button
                type="button"
                className="jpq-btn jpq-btn--ghost"
                onClick={() => {
                  setSampleMenuOpen((o) => !o);
                  setSnippetMenuOpen(false);
                }}
                aria-haspopup="menu"
                aria-expanded={sampleMenuOpen}
              >
                <Sparkles size={14} aria-hidden="true" />
                <span>{t("actionLoadSample")}</span>
                <ChevronDown size={13} aria-hidden="true" />
              </button>
              {sampleMenuOpen && (
                <div className="jpq-dropdown-menu" role="menu">
                  {JSONPATH_SAMPLES.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      className="jpq-dropdown-item"
                      role="menuitem"
                      onClick={() => handleLoadSample(sample)}
                    >
                      <span>{t(sample.labelKey as never)}</span>
                      <code className="jpq-dropdown-code">
                        {sample.expression}
                      </code>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <ToolHelpButton toolId="jsonpath-query" />
          </div>
        </div>

        {/* First-screen single-line status / error / BOM banner (zero height when idle) */}
        {isProcessing && (
          <div
            className="jpq-status-bar jpq-status-bar--neutral"
            role="status"
            aria-live="polite"
          >
            <div className="jpq-status-main">
              <Info size={15} aria-hidden="true" />
              <span>{t("statusProcessing")}</span>
            </div>
          </div>
        )}

        {!isProcessing && result && result.ok && (
          <div
            className={`jpq-status-bar ${
              result.totalMatched > 0
                ? "jpq-status-bar--success"
                : "jpq-status-bar--neutral"
            }`}
            role="status"
            aria-live="polite"
          >
            <div className="jpq-status-main">
              {result.totalMatched > 0 ? (
                <CheckCircle2 size={15} aria-hidden="true" />
              ) : (
                <Info size={15} aria-hidden="true" />
              )}
              <span>
                {result.totalMatched === 0
                  ? t("statusZeroMatched")
                  : result.truncated
                    ? t("statusMatchedTruncated", {
                        count: result.totalMatched,
                        limit: result.maxMatchResults.toLocaleString(),
                      })
                    : t("statusMatched", {
                        count: result.totalMatched,
                      })}
              </span>
              <span className="jpq-status-meta">
                {t("statusDuration", { ms: result.durationMs })}
              </span>
            </div>
            {result.bomIgnored && (
              <div className="jpq-status-aside">
                <span className="jpq-bom-badge" title={t("bomTooltip")}>
                  <Info size={12} aria-hidden="true" />
                  <span>{t("bomIgnoredBadge")}</span>
                </span>
              </div>
            )}
          </div>
        )}

        {!isProcessing && result && !result.ok && (
          <div className="jpq-status-bar jpq-status-bar--error" role="alert">
            <div className="jpq-status-main">
              <AlertCircle size={15} aria-hidden="true" />
              <span className="jpq-status-stage">{errorStageLabel}:</span>
              <span>{errorMessage}</span>
            </div>
            <div className="jpq-status-aside">
              {result.error.position && (
                <button
                  type="button"
                  className="jpq-pos-btn"
                  onClick={() =>
                    focusAndScrollToPosition(
                      jsonTextareaRef.current,
                      jsonInput,
                      result.error.position!,
                      setCursorOffset,
                    )
                  }
                  aria-label={t("jumpToJsonAria", {
                    line: result.error.position.line,
                    column: result.error.position.column,
                  })}
                  title={t("jumpToPositionTitle")}
                >
                  <Crosshair size={12} aria-hidden="true" />
                  <span>
                    {t("positionLabel", {
                      line: result.error.position.line,
                      column: result.error.position.column,
                    })}
                  </span>
                </button>
              )}
              {result.error.expressionColumn !== undefined && (
                <button
                  type="button"
                  className="jpq-pos-btn"
                  onClick={() =>
                    focusExpressionAtColumn(
                      exprInputRef.current,
                      expression,
                      result.error.expressionColumn!,
                    )
                  }
                  aria-label={t("jumpToExprAria", {
                    column: result.error.expressionColumn,
                  })}
                >
                  <Crosshair size={12} aria-hidden="true" />
                  <span>
                    {t("exprColumnLabel", {
                      column: result.error.expressionColumn,
                    })}
                  </span>
                </button>
              )}
              {result.bomIgnored && (
                <span className="jpq-bom-badge" title={t("bomTooltip")}>
                  <Info size={12} aria-hidden="true" />
                  <span>{t("bomIgnoredBadge")}</span>
                </span>
              )}
            </div>
          </div>
        )}

        {/* Dual-pane workspace */}
        <div className="jpq-workspace">
          {/* Left Pane: JSON Input */}
          <section
            className={`jpq-pane ${isDraggingFile ? "jpq-pane--dragging" : ""}`}
            aria-label={t("jsonPaneTitle")}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {isDraggingFile && (
              <div className="jpq-drop-overlay" aria-hidden="true">
                <Upload size={18} />
                <span>{t("dropOverlayText")}</span>
              </div>
            )}

            <div className="jpq-pane-header">
              <div className="jpq-pane-title-group">
                <span className="jpq-pane-title">{t("jsonPaneTitle")}</span>
                <span className="jpq-pane-stats">
                  {t("cursorPosition", {
                    line: cursorPosition.line,
                    column: cursorPosition.column,
                  })}
                </span>
                <span className="jpq-pane-stats">
                  {t("statsSummary", {
                    lines: jsonStats.lines.toLocaleString(),
                    bytes: formatByteSize(jsonStats.bytes),
                  })}
                </span>
              </div>

              <div className="jpq-pane-actions">
                <button
                  type="button"
                  className="jpq-btn jpq-btn--xs"
                  onClick={() => handleTransformJson("format")}
                  disabled={!jsonInput.trim()}
                >
                  <FileJson size={12} aria-hidden="true" />
                  <span>{t("paneFormat")}</span>
                </button>
                <button
                  type="button"
                  className="jpq-btn jpq-btn--xs"
                  onClick={() => handleTransformJson("minify")}
                  disabled={!jsonInput.trim()}
                >
                  <Minimize2 size={12} aria-hidden="true" />
                  <span>{t("paneMinify")}</span>
                </button>
                <button
                  type="button"
                  className={`jpq-btn jpq-btn--xs jpq-btn--toggle ${
                    jsonWrap ? "is-active" : ""
                  }`}
                  onClick={() => setJsonWrap((w) => !w)}
                  aria-pressed={jsonWrap}
                  title={t("paneWrapTooltip")}
                >
                  <WrapText size={12} aria-hidden="true" />
                  <span>{t("paneWrap")}</span>
                </button>
                <button
                  type="button"
                  className="jpq-btn jpq-btn--xs"
                  onClick={() => fileInputRef.current?.click()}
                  title={t("paneImportTooltip")}
                >
                  <Upload size={12} aria-hidden="true" />
                  <span>{t("paneImport")}</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json,text/plain"
                  onChange={handleFileInputChange}
                  hidden
                />
              </div>
            </div>

            <div className="jpq-editor-wrap">
              <textarea
                ref={jsonTextareaRef}
                className={`jpq-textarea ${
                  jsonWrap ? "jpq-textarea--wrap" : "jpq-textarea--nowrap"
                }`}
                value={jsonInput}
                onChange={(e) =>
                  handleJsonChange(e.target.value, e.target.selectionStart ?? 0)
                }
                onSelect={syncCursor}
                onKeyUp={syncCursor}
                onClick={syncCursor}
                placeholder={t("jsonPlaceholder")}
                aria-label={t("jsonPaneTitle")}
                spellCheck={false}
              />
            </div>
          </section>

          {/* Right Pane: Query Result Output (read-only, never overwrites left input) */}
          <section className="jpq-pane" aria-label={t("resultPaneTitle")}>
            <div className="jpq-pane-header">
              <div className="jpq-pane-title-group">
                <div
                  className="jpq-segmented"
                  role="tablist"
                  aria-label={t("resultPaneTitle")}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === "json"}
                    className={`jpq-segmented-btn ${
                      viewMode === "json" ? "is-active" : ""
                    }`}
                    onClick={() => setViewMode("json")}
                  >
                    <FileJson size={12} aria-hidden="true" />
                    <span>{t("viewJsonResult")}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === "paths"}
                    className={`jpq-segmented-btn ${
                      viewMode === "paths" ? "is-active" : ""
                    }`}
                    onClick={() => setViewMode("paths")}
                  >
                    <ListTree size={12} aria-hidden="true" />
                    <span>{t("viewPathsValues")}</span>
                  </button>
                </div>
              </div>

              <div className="jpq-pane-actions">
                {viewMode === "json" && (
                  <button
                    type="button"
                    className={`jpq-btn jpq-btn--xs jpq-btn--toggle ${
                      outputWrap ? "is-active" : ""
                    }`}
                    onClick={() => setOutputWrap((w) => !w)}
                    aria-pressed={outputWrap}
                    title={t("paneWrapTooltip")}
                  >
                    <WrapText size={12} aria-hidden="true" />
                    <span>{t("paneWrap")}</span>
                  </button>
                )}
                <button
                  type="button"
                  className="jpq-btn jpq-btn--xs"
                  disabled={!hasValidResult}
                  onClick={() => {
                    if (!result || !result.ok) return;
                    const textToCopy =
                      viewMode === "paths"
                        ? JSON.stringify(
                            result.matches.map((m) => ({
                              path: m.path,
                              value: m.value,
                            })),
                            null,
                            2,
                          )
                        : formattedOutputText;
                    void copyTextToClipboard(
                      textToCopy,
                      "toastResultCopied",
                      true,
                    );
                  }}
                >
                  {copiedResult ? (
                    <Check size={12} aria-hidden="true" />
                  ) : (
                    <Copy size={12} aria-hidden="true" />
                  )}
                  <span>
                    {copiedResult ? t("actionCopied") : t("actionCopyResult")}
                  </span>
                </button>
                <button
                  type="button"
                  className="jpq-btn jpq-btn--xs"
                  disabled={!hasValidResult}
                  onClick={handleDownloadJson}
                >
                  <Download size={12} aria-hidden="true" />
                  <span>{t("actionDownloadJson")}</span>
                </button>
              </div>
            </div>

            {/* Sub-bar for JSON Result view formatting & unwrap single toggle */}
            {viewMode === "json" && (
              <div className="jpq-subbar">
                <div
                  className="jpq-segmented"
                  role="group"
                  aria-label={t("viewJsonResult")}
                >
                  {(
                    [
                      ["indent2", "formatIndent2"],
                      ["indent4", "formatIndent4"],
                      ["minify", "formatMinify"],
                    ] as const
                  ).map(([fmt, key]) => (
                    <button
                      key={fmt}
                      type="button"
                      className={`jpq-segmented-btn ${
                        outputFormat === fmt ? "is-active" : ""
                      }`}
                      aria-pressed={outputFormat === fmt}
                      onClick={() => setOutputFormat(fmt)}
                    >
                      {t(key)}
                    </button>
                  ))}
                </div>

                <label
                  className="jpq-check-label"
                  title={t("unwrapSingleTooltip")}
                >
                  <input
                    type="checkbox"
                    checked={unwrapSingle}
                    onChange={(e) => setUnwrapSingle(e.target.checked)}
                  />
                  <span>{t("unwrapSingleLabel")}</span>
                </label>
              </div>
            )}

            <div className="jpq-output-body">
              {!result || !result.ok ? (
                <div className="jpq-empty-box">{t("resultEmptyIdle")}</div>
              ) : viewMode === "json" ? (
                <pre
                  className={`jpq-output-pre ${
                    outputWrap
                      ? "jpq-output-pre--wrap"
                      : "jpq-output-pre--nowrap"
                  }`}
                >
                  {formattedOutputText}
                </pre>
              ) : result.matches.length === 0 ? (
                <div className="jpq-empty-box">{t("resultEmptyZero")}</div>
              ) : (
                <div className="jpq-matches-list">
                  {visibleMatches.map((match, idx) => {
                    const valueType = getValueType(match.value);
                    const typeKey =
                      `type${valueType.charAt(0).toUpperCase()}${valueType.slice(1)}` as JsonPathQueryKey;
                    return (
                      <div
                        key={`${match.path}-${idx}`}
                        className="jpq-match-card"
                      >
                        <div className="jpq-match-header">
                          <div className="jpq-match-path-row">
                            <span className="jpq-match-index">#{idx + 1}</span>
                            <code className="jpq-match-path" title={match.path}>
                              {match.path}
                            </code>
                          </div>

                          <div className="jpq-match-actions">
                            {match.location && (
                              <button
                                type="button"
                                className="jpq-loc-btn"
                                onClick={() =>
                                  focusAndScrollToPosition(
                                    jsonTextareaRef.current,
                                    jsonInput,
                                    match.location!,
                                    setCursorOffset,
                                  )
                                }
                                aria-label={t("jumpToJsonAria", {
                                  line: match.location.line,
                                  column: match.location.column,
                                })}
                                title={t("jumpToPositionTitle")}
                              >
                                <Crosshair size={11} aria-hidden="true" />
                                <span>
                                  {t("cursorPosition", {
                                    line: match.location.line,
                                    column: match.location.column,
                                  })}
                                </span>
                              </button>
                            )}
                            <button
                              type="button"
                              className="jpq-icon-btn"
                              onClick={() =>
                                void copyTextToClipboard(
                                  match.path,
                                  "toastPathCopied",
                                )
                              }
                              aria-label={t("actionCopyPath")}
                              title={t("actionCopyPath")}
                            >
                              <ListTree size={12} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="jpq-icon-btn"
                              onClick={() =>
                                void copyTextToClipboard(
                                  JSON.stringify(match.value, null, 2) ??
                                    "null",
                                  "toastValueCopied",
                                )
                              }
                              aria-label={t("actionCopyValue")}
                              title={t("actionCopyValue")}
                            >
                              <Copy size={12} aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <div className="jpq-match-value-row">
                          <span
                            className={`jpq-type-badge jpq-type-badge--${valueType}`}
                          >
                            {t(typeKey as never)}
                          </span>
                          <code className="jpq-match-preview">
                            {formatValuePreview(match.value)}
                          </code>
                        </div>
                      </div>
                    );
                  })}

                  {result.matches.length > shownMatchesCount && (
                    <button
                      type="button"
                      className="jpq-btn jpq-btn--xs jpq-show-more"
                      onClick={() =>
                        setShownMatchesCount((c) => c + MATCH_RENDER_STEP)
                      }
                    >
                      {t("showMoreMatches", {
                        remaining: (
                          result.matches.length - shownMatchesCount
                        ).toLocaleString(),
                      })}
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </ToolPageLayout>
  );
}
