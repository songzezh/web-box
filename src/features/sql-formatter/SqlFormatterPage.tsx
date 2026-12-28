/**
 * @file T-30 SQL Formatter / Minifier / Validator tool page (FEAT-T-30).
 *
 * Architecture & compliance:
 * - Pure local browser memory execution via self-hosted multi-dialect SQL engine
 *   (`src/utils/sqlTool/`). Never connects to any database, never executes SQL.
 * - Zero logging, zero browser persistence (in-memory only), zero third-party
 *   requests, zero dynamic code evaluation, and pure React element rendering.
 * - Content-First layout: no large visible title, single-row compact toolbar (<= 44px),
 *   scrollbar-gutter: stable, tabular-nums, light/dark theme support, Sticky Footer safe.
 * - Manual execution, immediate invalidation on input/option change, monotonic taskId
 *   anti-race controller with Web Worker offloading, IME-safe shortcuts, roving-tabindex
 *   WAI-ARIA radiogroups, and pure React Token syntax highlighting with large-text fallback.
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
  ArrowLeftRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Crosshair,
  Download,
  Eraser,
  FileCode2,
  Info,
  Minimize2,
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
  SQL_CANDIDATE_WHITELIST,
  SQL_TOOL_LIMITS,
  getCodePointSelectionEnd,
  positionToUtf16Offset,
  shouldDegradeHighlight,
  tokenizeSqlForHighlight,
  utf16OffsetToPosition,
  type HighlightKind,
  type SqlCommaPosition,
  type SqlDialect,
  type SqlIndent,
  type SqlKeywordCase,
  type SqlLinesBetweenQueries,
  type SqlOperation,
  type SqlPosition,
  type SqlProcessResult,
} from "../../utils/sqlTool/index.ts";
import { sqlErrorCodeToI18nKey, useSqlFormatterTranslation } from "./i18n";
import { SQL_TOOL_SAMPLES, type SqlSampleItem } from "./samples";
import { SqlTaskController } from "./taskController";
import "./sql-formatter.css";

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function measureTextStats(text: string): {
  lines: number;
  chars: number;
  bytes: number;
} {
  if (text.length === 0) return { lines: 0, chars: 0, bytes: 0 };
  let lines = 1;
  let chars = 0;
  let bytes = 0;
  for (let i = 0; i < text.length; i += 1) {
    const cu = text.charCodeAt(i);
    if (cu === 0x0d) {
      if (i + 1 < text.length && text.charCodeAt(i + 1) === 0x0a) {
        bytes += 2;
        chars += 1;
        i += 1;
      } else {
        bytes += 1;
        chars += 1;
      }
      lines += 1;
    } else if (cu === 0x0a) {
      bytes += 1;
      chars += 1;
      lines += 1;
    } else if (cu >= 0xd800 && cu <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        chars += 1;
        i += 1;
      } else {
        bytes += 3;
        chars += 1;
      }
    } else if (cu <= 0x7f) {
      bytes += 1;
      chars += 1;
    } else if (cu <= 0x7ff) {
      bytes += 2;
      chars += 1;
    } else {
      bytes += 3;
      chars += 1;
    }
  }
  return { lines, chars, bytes };
}

function formatByteDelta(inputBytes: number, outputBytes: number): string {
  if (inputBytes <= 0) return "0%";
  const diff = outputBytes - inputBytes;
  const pct = (diff / inputBytes) * 100;
  const sign = diff > 0 ? "+" : "";
  return `${sign}${pct.toFixed(1)}%`;
}

function highlightClassForKind(kind: HighlightKind): string | undefined {
  switch (kind) {
    case "keyword":
      return "sf-tok-keyword";
    case "string":
      return "sf-tok-string";
    case "number":
      return "sf-tok-number";
    case "comment":
      return "sf-tok-comment";
    case "identifier":
      return "sf-tok-identifier";
    case "placeholder":
      return "sf-tok-placeholder";
    case "operator":
      return "sf-tok-operator";
    default:
      return undefined;
  }
}

const DIALECT_I18N_KEY: Record<
  SqlDialect,
  | "dialectAnsi"
  | "dialectMysql"
  | "dialectPostgresql"
  | "dialectSqlite"
  | "dialectSqlserver"
  | "dialectOracle"
> = {
  ansi: "dialectAnsi",
  mysql: "dialectMysql",
  postgresql: "dialectPostgresql",
  sqlite: "dialectSqlite",
  sqlserver: "dialectSqlserver",
  oracle: "dialectOracle",
};

export default function SqlFormatterPage() {
  const copy = useCatalogTranslation();
  const { t } = useSqlFormatterTranslation();
  const { resolvedTheme } = useTheme();

  // Pure in-memory session state; starts empty (examples are strictly user-triggered).
  const [input, setInput] = useState("");
  const [cursorOffset, setCursorOffset] = useState(0);
  const [dialect, setDialect] = useState<SqlDialect>(
    SQL_CANDIDATE_WHITELIST.defaultDialect,
  );
  const [indent, setIndent] = useState<SqlIndent>(
    SQL_CANDIDATE_WHITELIST.defaultIndent,
  );
  const [keywordCase, setKeywordCase] = useState<SqlKeywordCase>(
    SQL_CANDIDATE_WHITELIST.defaultKeywordCase,
  );
  const [commaPosition, setCommaPosition] = useState<SqlCommaPosition>(
    SQL_CANDIDATE_WHITELIST.defaultCommaPosition,
  );
  const [linesBetweenQueries, setLinesBetweenQueries] =
    useState<SqlLinesBetweenQueries>(
      SQL_CANDIDATE_WHITELIST.defaultLinesBetweenQueries,
    );
  const [stripCommentsOnMinify, setStripCommentsOnMinify] = useState<boolean>(
    SQL_CANDIDATE_WHITELIST.defaultStripCommentsOnMinify,
  );

  const [result, setResult] = useState<SqlProcessResult | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  // Pure view toggles (never persisted)
  const [inputWrap, setInputWrap] = useState(false);
  const [outputWrap, setOutputWrap] = useState(false);
  const [advOpen, setAdvOpen] = useState(false);
  const [sampleMenuOpen, setSampleMenuOpen] = useState(false);

  const [controller] = useState(() => new SqlTaskController());
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const advAnchorRef = useRef<HTMLDivElement | null>(null);
  const sampleAnchorRef = useRef<HTMLDivElement | null>(null);
  const indentRefs = useRef<Record<SqlIndent, HTMLButtonElement | null>>({
    "2spaces": null,
    "4spaces": null,
    tab: null,
  });
  const caseRefs = useRef<Record<SqlKeywordCase, HTMLButtonElement | null>>({
    uppercase: null,
    lowercase: null,
    preserve: null,
  });
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRevokesRef = useRef<Map<ReturnType<typeof setTimeout>, string>>(
    new Map(),
  );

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

  // Close popovers on outside click or Escape
  useEffect(() => {
    if (!advOpen && !sampleMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (
        advOpen &&
        advAnchorRef.current &&
        target &&
        !advAnchorRef.current.contains(target)
      ) {
        setAdvOpen(false);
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
        setAdvOpen(false);
        setSampleMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [advOpen, sampleMenuOpen]);

  const invalidateCurrentState = useCallback(() => {
    controller.invalidate();
    setResult(null);
    setFileError(null);
    setIsProcessing(false);
    setCopied(false);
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

  const handleJumpToPosition = useCallback(
    (position: SqlPosition) => {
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

  const handleDialectChange = useCallback(
    (event: ChangeEvent<HTMLSelectElement>) => {
      const next = event.target.value as SqlDialect;
      if (next === dialect) return;
      setDialect(next);
      invalidateCurrentState();
    },
    [dialect, invalidateCurrentState],
  );

  const handleIndentChange = useCallback(
    (nextIndent: SqlIndent) => {
      if (nextIndent === indent) return;
      setIndent(nextIndent);
      invalidateCurrentState();
    },
    [indent, invalidateCurrentState],
  );

  const handleIndentKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      const opts = SQL_CANDIDATE_WHITELIST.indentOptions;
      const idx = opts.indexOf(indent);
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        event.preventDefault();
        const next = opts[(idx + 1) % opts.length];
        handleIndentChange(next);
        indentRefs.current[next]?.focus();
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        event.preventDefault();
        const next = opts[(idx - 1 + opts.length) % opts.length];
        handleIndentChange(next);
        indentRefs.current[next]?.focus();
      }
    },
    [indent, handleIndentChange],
  );

  const handleKeywordCaseChange = useCallback(
    (nextCase: SqlKeywordCase) => {
      if (nextCase === keywordCase) return;
      setKeywordCase(nextCase);
      invalidateCurrentState();
    },
    [keywordCase, invalidateCurrentState],
  );

  const handleKeywordCaseKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      const opts = SQL_CANDIDATE_WHITELIST.keywordCaseOptions;
      const idx = opts.indexOf(keywordCase);
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        event.preventDefault();
        const next = opts[(idx + 1) % opts.length];
        handleKeywordCaseChange(next);
        caseRefs.current[next]?.focus();
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        event.preventDefault();
        const next = opts[(idx - 1 + opts.length) % opts.length];
        handleKeywordCaseChange(next);
        caseRefs.current[next]?.focus();
      }
    },
    [keywordCase, handleKeywordCaseChange],
  );

  const handleRunOperation = useCallback(
    (operation: SqlOperation) => {
      setCopied(false);
      setFileError(null);
      setAdvOpen(false);
      setSampleMenuOpen(false);
      controller.submit(
        input,
        {
          operation,
          dialect,
          indent,
          keywordCase,
          commaPosition,
          linesBetweenQueries,
          stripCommentsOnMinify,
        },
        {
          onStart: () => {
            setIsProcessing(true);
            setResult(null);
          },
          onComplete: (_taskId, nextResult) => {
            setIsProcessing(false);
            setResult(nextResult);
          },
        },
      );
    },
    [
      commaPosition,
      controller,
      dialect,
      indent,
      input,
      keywordCase,
      linesBetweenQueries,
      stripCommentsOnMinify,
    ],
  );

  const handleInputKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
      // Never trigger shortcuts during IME composition
      if (event.nativeEvent.isComposing || event.keyCode === 229) {
        return;
      }
      const isFormatShortcut =
        event.shiftKey &&
        event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        (event.key === "F" || event.key === "f" || event.code === "KeyF");
      if (isFormatShortcut) {
        event.preventDefault();
        handleRunOperation("format");
        return;
      }
      const isValidateShortcut =
        (event.ctrlKey || event.metaKey) &&
        !event.altKey &&
        !event.shiftKey &&
        event.key === "Enter";
      if (isValidateShortcut) {
        event.preventDefault();
        handleRunOperation("validate");
      }
    },
    [handleRunOperation],
  );

  const loadLocalSqlFile = useCallback(
    (file: File | undefined) => {
      if (!file) return;
      invalidateCurrentState();

      if (file.size > SQL_TOOL_LIMITS.maxInputBytes) {
        setFileError(
          t("errFileTooLarge", {
            maxSize: formatByteSize(SQL_TOOL_LIMITS.maxInputBytes),
          }),
        );
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setInput(reader.result);
          updateCursorOffset(0);
          setFileError(null);
          toast.info(t("toastFileLoaded"));
        } else {
          setFileError(t("errFileReadFailed"));
        }
      };
      reader.onerror = () => {
        setFileError(t("errFileReadFailed"));
      };
      reader.readAsText(file, "utf-8");
    },
    [invalidateCurrentState, t, updateCursorOffset],
  );

  const handleFileInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      loadLocalSqlFile(file);
    },
    [loadLocalSqlFile],
  );

  const handleDragOver = useCallback((event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((event: DragEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsDragOver(false);
    }
  }, []);

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setIsDragOver(false);
      const file = event.dataTransfer.files?.[0];
      loadLocalSqlFile(file);
    },
    [loadLocalSqlFile],
  );

  const handleLoadSample = useCallback(
    (sample: SqlSampleItem) => {
      setInput(sample.sql);
      setDialect(sample.dialect);
      updateCursorOffset(0);
      setSampleMenuOpen(false);
      invalidateCurrentState();
      toast.info(t("toastSampleLoaded"));
    },
    [invalidateCurrentState, t, updateCursorOffset],
  );

  const isDefaultConfig =
    dialect === SQL_CANDIDATE_WHITELIST.defaultDialect &&
    indent === SQL_CANDIDATE_WHITELIST.defaultIndent &&
    keywordCase === SQL_CANDIDATE_WHITELIST.defaultKeywordCase &&
    commaPosition === SQL_CANDIDATE_WHITELIST.defaultCommaPosition &&
    linesBetweenQueries ===
      SQL_CANDIDATE_WHITELIST.defaultLinesBetweenQueries &&
    stripCommentsOnMinify ===
      SQL_CANDIDATE_WHITELIST.defaultStripCommentsOnMinify;

  const isPristine =
    input === "" &&
    result === null &&
    fileError === null &&
    !isProcessing &&
    isDefaultConfig;

  const handleClear = useCallback(() => {
    if (isPristine) return;
    setInput("");
    updateCursorOffset(0);
    setDialect(SQL_CANDIDATE_WHITELIST.defaultDialect);
    setIndent(SQL_CANDIDATE_WHITELIST.defaultIndent);
    setKeywordCase(SQL_CANDIDATE_WHITELIST.defaultKeywordCase);
    setCommaPosition(SQL_CANDIDATE_WHITELIST.defaultCommaPosition);
    setLinesBetweenQueries(SQL_CANDIDATE_WHITELIST.defaultLinesBetweenQueries);
    setStripCommentsOnMinify(
      SQL_CANDIDATE_WHITELIST.defaultStripCommentsOnMinify,
    );
    setAdvOpen(false);
    setSampleMenuOpen(false);
    invalidateCurrentState();
    toast.info(t("toastCleared"));
  }, [invalidateCurrentState, isPristine, t, updateCursorOffset]);

  const outputText =
    result && result.ok && typeof result.output === "string"
      ? result.output
      : "";
  const hasCopyableOutput =
    result !== null && result.ok && typeof result.output === "string";

  const handleBackfillOutput = useCallback(() => {
    if (!hasCopyableOutput) return;
    setInput(outputText);
    updateCursorOffset(0);
    invalidateCurrentState();
    toast.info(t("toastBackfilled"));
  }, [
    hasCopyableOutput,
    invalidateCurrentState,
    outputText,
    t,
    updateCursorOffset,
  ]);

  const handleCopyResult = useCallback(async () => {
    if (!hasCopyableOutput) return;
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(outputText);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
      toast.success(t("toastCopied"));
    } catch {
      toast.error(t("toastCopyFailed"));
    }
  }, [hasCopyableOutput, outputText, t]);

  const handleDownloadResult = useCallback(() => {
    if (!hasCopyableOutput || !result || !result.ok) return;
    const filename =
      result.operation === "minify" ? "minified.sql" : "formatted.sql";
    try {
      if (
        typeof URL === "undefined" ||
        typeof URL.createObjectURL !== "function"
      ) {
        throw new Error("Blob URL unavailable");
      }
      const blob = new Blob([outputText], {
        type: "application/sql;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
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
      toast.success(t("toastDownloaded", { filename }));
    } catch {
      toast.error(t("toastDownloadFailed"));
    }
  }, [hasCopyableOutput, outputText, result, t]);

  const deferredInput = useDeferredValue(input);
  const deferredCursorOffset = useDeferredValue(cursorOffset);
  const inputStats = useMemo(
    () => measureTextStats(deferredInput),
    [deferredInput],
  );
  const cursorPosition = useMemo(
    () => utf16OffsetToPosition(deferredInput, deferredCursorOffset),
    [deferredInput, deferredCursorOffset],
  );
  const outputStats = useMemo(() => measureTextStats(outputText), [outputText]);

  const isHighlightDegraded = useMemo(() => {
    if (!hasCopyableOutput) return false;
    return shouldDegradeHighlight(
      outputText,
      result?.ok
        ? (result.outputBytes ?? outputStats.bytes)
        : outputStats.bytes,
    );
  }, [hasCopyableOutput, outputStats.bytes, outputText, result]);

  const highlightSegments = useMemo(() => {
    if (!hasCopyableOutput || isHighlightDegraded || !result || !result.ok) {
      return null;
    }
    return tokenizeSqlForHighlight(outputText, result.dialect);
  }, [hasCopyableOutput, isHighlightDegraded, outputText, result]);

  const showFeedbackBar = isProcessing || result !== null || fileError !== null;
  const isErrorState = fileError !== null || (result !== null && !result.ok);
  const isWarningLevelError =
    result !== null &&
    !result.ok &&
    (result.error.category === "empty" ||
      result.error.category === "capability");

  const activeDialectLabel = t(
    DIALECT_I18N_KEY[result ? result.dialect : dialect],
  );

  const outputBadgeLabel = useMemo(() => {
    if (!result || !result.ok) return null;
    if (result.operation === "format") {
      return t("outputModeFormatted", { dialect: activeDialectLabel });
    }
    if (result.operation === "minify") {
      return t("outputModeMinified", { dialect: activeDialectLabel });
    }
    return t("outputModeValidated", { dialect: activeDialectLabel });
  }, [activeDialectLabel, result, t]);

  const errorBannerTitle = useMemo(() => {
    if (fileError) return t("statusFileError");
    if (!result || result.ok) return "";
    switch (result.error.category) {
      case "limit":
        return t("statusErrorLimit");
      case "empty":
        return t("statusErrorEmpty");
      case "capability":
        return t("statusErrorCapability");
      case "runtime":
        return t("statusErrorRuntime");
      default:
        return t("statusErrorSyntax");
    }
  }, [fileError, result, t]);

  const errorMessage = useMemo(() => {
    if (fileError) return fileError;
    if (!result || result.ok) return "";
    if (result.error.code === "INPUT_TOO_LARGE") {
      return t("errInputTooLarge", {
        maxSize: formatByteSize(
          result.error.maxBytes ?? SQL_TOOL_LIMITS.maxInputBytes,
        ),
      });
    }
    if (result.error.code === "MAX_DEPTH_EXCEEDED") {
      return t("errMaxDepthExceeded", {
        maxDepth: result.error.maxDepth ?? SQL_TOOL_LIMITS.maxParenDepth,
      });
    }
    if (result.error.code === "MAX_TOKENS_EXCEEDED") {
      return t("errMaxTokensExceeded", {
        maxTokens: result.error.maxTokens ?? SQL_TOOL_LIMITS.maxTokens,
      });
    }
    return t(sqlErrorCodeToI18nKey(result.error.code));
  }, [fileError, result, t]);

  const hasAdvancedOverride =
    commaPosition !== SQL_CANDIDATE_WHITELIST.defaultCommaPosition ||
    linesBetweenQueries !==
      SQL_CANDIDATE_WHITELIST.defaultLinesBetweenQueries ||
    stripCommentsOnMinify !==
      SQL_CANDIDATE_WHITELIST.defaultStripCommentsOnMinify;

  return (
    <ToolPageLayout
      title={copy.tool("sql-formatter", "name")}
      description={copy.tool("sql-formatter", "description")}
      className="sf-page"
    >
      <Toaster
        theme={resolvedTheme}
        position="bottom-right"
        richColors
        closeButton
      />

      <div className="sf-shell">
        {/* Compact single-row toolbar (<= 44px on desktop) */}
        <div className="sf-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          <div className="sf-toolbar-group">
            <button
              type="button"
              className="sf-btn sf-btn--primary"
              onClick={() => handleRunOperation("format")}
              data-testid="sf-btn-format"
            >
              <Sparkles size={14} aria-hidden="true" />
              {t("actionFormat")}
            </button>
            <button
              type="button"
              className="sf-btn"
              onClick={() => handleRunOperation("minify")}
              data-testid="sf-btn-minify"
            >
              <Minimize2 size={14} aria-hidden="true" />
              {t("actionMinify")}
            </button>
            <button
              type="button"
              className="sf-btn"
              onClick={() => handleRunOperation("validate")}
              data-testid="sf-btn-validate"
            >
              <CheckCircle2 size={14} aria-hidden="true" />
              {t("actionValidate")}
            </button>

            <span className="sf-toolbar-divider" aria-hidden="true" />

            <select
              className="sf-select"
              value={dialect}
              onChange={handleDialectChange}
              aria-label={t("dialectLabel")}
              data-testid="sf-select-dialect"
            >
              {SQL_CANDIDATE_WHITELIST.dialects.map((d) => (
                <option key={d} value={d}>
                  {t(DIALECT_I18N_KEY[d])}
                </option>
              ))}
            </select>

            <div
              className="sf-segmented"
              role="radiogroup"
              aria-label={t("indentLabel")}
              title={t("indentTooltip")}
            >
              {(
                [
                  ["2spaces", "indent2"],
                  ["4spaces", "indent4"],
                  ["tab", "indentTab"],
                ] as const
              ).map(([opt, labelKey]) => (
                <button
                  key={opt}
                  ref={(el) => {
                    indentRefs.current[opt] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={indent === opt}
                  tabIndex={indent === opt ? 0 : -1}
                  className={`sf-segmented-btn${indent === opt ? " is-active" : ""}`}
                  onClick={() => handleIndentChange(opt)}
                  onKeyDown={handleIndentKeyDown}
                  data-testid={`sf-indent-${opt}`}
                >
                  {t(labelKey)}
                </button>
              ))}
            </div>

            <div
              className="sf-segmented"
              role="radiogroup"
              aria-label={t("caseLabel")}
              title={t("caseTooltip")}
            >
              {(
                [
                  ["uppercase", "caseUpper"],
                  ["lowercase", "caseLower"],
                  ["preserve", "casePreserve"],
                ] as const
              ).map(([opt, labelKey]) => (
                <button
                  key={opt}
                  ref={(el) => {
                    caseRefs.current[opt] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={keywordCase === opt}
                  tabIndex={keywordCase === opt ? 0 : -1}
                  className={`sf-segmented-btn${keywordCase === opt ? " is-active" : ""}`}
                  onClick={() => handleKeywordCaseChange(opt)}
                  onKeyDown={handleKeywordCaseKeyDown}
                  data-testid={`sf-case-${opt}`}
                >
                  {t(labelKey)}
                </button>
              ))}
            </div>

            <div className="sf-popover-anchor" ref={advAnchorRef}>
              <button
                type="button"
                className={`sf-btn sf-btn--toggle${advOpen || hasAdvancedOverride ? " is-active" : ""}`}
                aria-expanded={advOpen}
                aria-haspopup="dialog"
                onClick={() => {
                  setSampleMenuOpen(false);
                  setAdvOpen((prev) => !prev);
                }}
                data-testid="sf-btn-advanced"
              >
                <SlidersHorizontal size={13} aria-hidden="true" />
                {t("actionAdvanced")}
              </button>

              {advOpen && (
                <div
                  className="sf-popover sf-popover--left"
                  role="dialog"
                  aria-label={t("advTitle")}
                  data-testid="sf-popover-advanced"
                >
                  <div className="sf-popover-title">{t("advTitle")}</div>

                  <div className="sf-popover-field">
                    <span className="sf-popover-label">
                      {t("advCommaLabel")}
                    </span>
                    <div className="sf-segmented">
                      {(
                        [
                          ["after", "advCommaAfter"],
                          ["before", "advCommaBefore"],
                        ] as const
                      ).map(([pos, labelKey]) => (
                        <button
                          key={pos}
                          type="button"
                          className={`sf-segmented-btn${commaPosition === pos ? " is-active" : ""}`}
                          onClick={() => {
                            if (commaPosition !== pos) {
                              setCommaPosition(pos);
                              invalidateCurrentState();
                            }
                          }}
                        >
                          {t(labelKey)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="sf-popover-field">
                    <span className="sf-popover-label">
                      {t("advBlankLinesLabel")}
                    </span>
                    <div className="sf-segmented">
                      {(
                        [
                          [0, "advBlankLines0"],
                          [1, "advBlankLines1"],
                          [2, "advBlankLines2"],
                        ] as const
                      ).map(([lines, labelKey]) => (
                        <button
                          key={lines}
                          type="button"
                          className={`sf-segmented-btn${linesBetweenQueries === lines ? " is-active" : ""}`}
                          onClick={() => {
                            if (linesBetweenQueries !== lines) {
                              setLinesBetweenQueries(lines);
                              invalidateCurrentState();
                            }
                          }}
                        >
                          {t(labelKey)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="sf-popover-field">
                    <label className="sf-popover-check">
                      <input
                        type="checkbox"
                        checked={stripCommentsOnMinify}
                        onChange={(e) => {
                          setStripCommentsOnMinify(e.target.checked);
                          invalidateCurrentState();
                        }}
                      />
                      <span>{t("advMinifyCommentsLabel")}</span>
                    </label>
                    <span className="sf-popover-hint">
                      {t("advMinifyCommentsHint")}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="sf-toolbar-group">
            <div className="sf-popover-anchor" ref={sampleAnchorRef}>
              <button
                type="button"
                className="sf-btn sf-btn--ghost"
                aria-expanded={sampleMenuOpen}
                aria-haspopup="menu"
                onClick={() => {
                  setAdvOpen(false);
                  setSampleMenuOpen((prev) => !prev);
                }}
                data-testid="sf-btn-sample"
              >
                <FileCode2 size={14} aria-hidden="true" />
                {t("actionLoadSample")}
                <ChevronDown size={12} aria-hidden="true" />
              </button>

              {sampleMenuOpen && (
                <div
                  className="sf-menu"
                  role="menu"
                  aria-label={t("actionLoadSample")}
                >
                  {SQL_TOOL_SAMPLES.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      role="menuitem"
                      className="sf-menu-item"
                      onClick={() => handleLoadSample(sample)}
                      data-testid={`sf-sample-${sample.id}`}
                    >
                      <span>{t(sample.labelKey)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              className="sf-btn sf-btn--ghost"
              onClick={handleClear}
              disabled={isPristine}
              data-testid="sf-btn-clear"
            >
              <Eraser size={14} aria-hidden="true" />
              {t("actionClear")}
            </button>
            <ToolHelpButton toolId="sql-formatter" />
          </div>
        </div>

        {/* Compact top status/error banner (zero height when idle) */}
        {showFeedbackBar && (
          <div
            className={`sf-feedback-bar${
              isProcessing
                ? ""
                : isErrorState
                  ? isWarningLevelError
                    ? " sf-feedback-bar--warn"
                    : " sf-feedback-bar--error"
                  : " sf-feedback-bar--success"
            }`}
            role={isErrorState ? "alert" : "status"}
            aria-live={isErrorState ? undefined : "polite"}
            data-testid={isErrorState ? "sf-error" : "sf-feedback-bar"}
          >
            <div className="sf-feedback-main">
              {isProcessing ? (
                <>
                  <Info
                    size={15}
                    className="sf-feedback-icon"
                    aria-hidden="true"
                  />
                  <span className="sf-feedback-message">
                    {t("statusProcessing")}
                  </span>
                </>
              ) : isErrorState ? (
                <>
                  <AlertCircle
                    size={15}
                    className="sf-feedback-icon"
                    aria-hidden="true"
                  />
                  <span className="sf-feedback-title">{errorBannerTitle}</span>
                  {result && !result.ok && result.error.position && (
                    <button
                      type="button"
                      className="sf-pos-btn"
                      onClick={() =>
                        handleJumpToPosition(result.error.position!)
                      }
                      title={t("jumpToPositionTitle", {
                        line: result.error.position.line,
                        column: result.error.position.column,
                      })}
                      aria-label={t("jumpToPositionAria", {
                        line: result.error.position.line,
                        column: result.error.position.column,
                      })}
                      data-testid="sf-error-position"
                    >
                      <Crosshair size={12} aria-hidden="true" />
                      {t("positionLabel", {
                        line: result.error.position.line,
                        column: result.error.position.column,
                      })}
                    </button>
                  )}
                  <span className="sf-feedback-message">{errorMessage}</span>
                </>
              ) : result && result.ok ? (
                <>
                  <CheckCircle2
                    size={15}
                    className="sf-feedback-icon"
                    aria-hidden="true"
                  />
                  <span className="sf-feedback-title" data-testid="sf-status">
                    {result.operation === "validate"
                      ? t("statusValidValidate", {
                          dialect: activeDialectLabel,
                          stmts: t(
                            result.stats.statementCount === 1
                              ? "statsStatements"
                              : "statsStatementsPlural",
                            { count: result.stats.statementCount },
                          ),
                          depth: result.stats.maxParenDepth,
                          ms: result.stats.durationMs,
                        })
                      : result.operation === "format"
                        ? t("statusValidFormat", {
                            dialect: activeDialectLabel,
                            stmts: t(
                              result.stats.statementCount === 1
                                ? "statsStatements"
                                : "statsStatementsPlural",
                              { count: result.stats.statementCount },
                            ),
                            ms: result.stats.durationMs,
                          })
                        : t("statusValidMinify", {
                            dialect: activeDialectLabel,
                            stmts: t(
                              result.stats.statementCount === 1
                                ? "statsStatements"
                                : "statsStatementsPlural",
                              { count: result.stats.statementCount },
                            ),
                            ms: result.stats.durationMs,
                          })}
                  </span>
                </>
              ) : null}
            </div>

            {result &&
              (result.bomIgnored ||
                (result.ok && typeof result.outputBytes === "number")) && (
                <div className="sf-feedback-aside">
                  {result.ok && typeof result.outputBytes === "number" && (
                    <span className="sf-notice-pill">
                      {formatByteSize(result.inputBytes)} →{" "}
                      {formatByteSize(result.outputBytes)} (
                      {formatByteDelta(result.inputBytes, result.outputBytes)})
                    </span>
                  )}
                  {result.bomIgnored && (
                    <span
                      className="sf-notice-pill"
                      title={t("bomIgnoredNotice")}
                      data-testid="sf-bom-notice"
                    >
                      <Info size={12} aria-hidden="true" />
                      {t("bomIgnoredShort")}
                    </span>
                  )}
                </div>
              )}
          </div>
        )}

        {/* Dual-pane workspace (zero layout shift) */}
        <div className="sf-workspace">
          {/* Left Pane: Raw SQL Input */}
          <div
            className={`sf-pane${isDragOver ? " sf-pane--dragover" : ""}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="sf-pane-header">
              <div className="sf-pane-heading">
                <span className="sf-pane-title">{t("inputTitle")}</span>
                <span
                  className="sf-pane-cursor"
                  data-testid="sf-cursor-position"
                >
                  {t("cursorPosition", {
                    line: cursorPosition.line,
                    column: cursorPosition.column,
                  })}
                </span>
              </div>
              <div className="sf-pane-actions">
                <button
                  type="button"
                  className="sf-btn sf-btn--sm sf-btn--ghost"
                  onClick={() => fileInputRef.current?.click()}
                  data-testid="sf-btn-import"
                >
                  <Upload size={12} aria-hidden="true" />
                  {t("actionImportFile")}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".sql,.txt,text/plain,application/sql"
                  className="sf-file-input"
                  onChange={handleFileInputChange}
                  aria-label={t("actionImportFile")}
                />
                <button
                  type="button"
                  className={`sf-btn sf-btn--sm sf-btn--toggle${inputWrap ? " is-active" : ""}`}
                  aria-pressed={inputWrap}
                  title={inputWrap ? t("actionWrapOn") : t("actionWrapOff")}
                  onClick={() => setInputWrap((prev) => !prev)}
                >
                  <WrapText size={12} aria-hidden="true" />
                  {t("actionWrapShort")}
                </button>
              </div>
            </div>

            <textarea
              ref={inputRef}
              className={`sf-editor${inputWrap ? " sf-editor--wrap" : ""}`}
              value={input}
              onChange={(e) =>
                handleInputChange(e.target.value, e.target.selectionStart ?? 0)
              }
              onSelect={syncCursorFromEvent}
              onKeyUp={syncCursorFromEvent}
              onClick={syncCursorFromEvent}
              onKeyDown={handleInputKeyDown}
              placeholder={t("inputPlaceholder")}
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              aria-label={t("inputTitle")}
              data-testid="sf-input"
            />

            <div className="sf-pane-footer">
              <span>
                {t("statsLines", { count: inputStats.lines })} ·{" "}
                {t("statsChars", { count: inputStats.chars })}
              </span>
              <span>
                {t("statsBytes", { size: formatByteSize(inputStats.bytes) })}
              </span>
            </div>
          </div>

          {/* Right Pane: Read-only Result Output */}
          <div className="sf-pane">
            <div className="sf-pane-header">
              <div className="sf-pane-heading">
                <span className="sf-pane-title">{t("outputTitle")}</span>
                {outputBadgeLabel && (
                  <span className="sf-pane-badge">{outputBadgeLabel}</span>
                )}
                {isHighlightDegraded && (
                  <span className="sf-pane-badge">
                    {t("highlightDegradedBadge")}
                  </span>
                )}
              </div>
              <div className="sf-pane-actions">
                <button
                  type="button"
                  className={`sf-btn sf-btn--sm sf-btn--toggle${outputWrap ? " is-active" : ""}`}
                  aria-pressed={outputWrap}
                  title={outputWrap ? t("actionWrapOn") : t("actionWrapOff")}
                  onClick={() => setOutputWrap((prev) => !prev)}
                  data-testid="sf-btn-output-wrap"
                >
                  <WrapText size={12} aria-hidden="true" />
                  {t("actionWrapShort")}
                </button>
                <button
                  type="button"
                  className="sf-btn sf-btn--sm sf-btn--ghost"
                  onClick={handleBackfillOutput}
                  disabled={!hasCopyableOutput}
                  data-testid="sf-btn-backfill"
                >
                  <ArrowLeftRight size={12} aria-hidden="true" />
                  {t("actionBackfill")}
                </button>
                <button
                  type="button"
                  className="sf-btn sf-btn--sm"
                  onClick={handleCopyResult}
                  disabled={!hasCopyableOutput}
                  data-testid="sf-btn-copy"
                >
                  {copied ? (
                    <Check size={12} aria-hidden="true" />
                  ) : (
                    <Copy size={12} aria-hidden="true" />
                  )}
                  {copied ? t("actionCopied") : t("actionCopy")}
                </button>
                <button
                  type="button"
                  className="sf-btn sf-btn--sm"
                  onClick={handleDownloadResult}
                  disabled={!hasCopyableOutput}
                  data-testid="sf-btn-download"
                >
                  <Download size={12} aria-hidden="true" />
                  {t("actionDownload")}
                </button>
              </div>
            </div>

            <pre
              className={`sf-output-viewer${outputWrap ? " sf-output-viewer--wrap" : ""}`}
              aria-label={t("outputTitle")}
              aria-readonly="true"
              tabIndex={0}
              data-testid="sf-output"
            >
              {hasCopyableOutput ? (
                highlightSegments ? (
                  <code>
                    {highlightSegments.map((seg, idx) => {
                      const cls = highlightClassForKind(seg.kind);
                      return cls ? (
                        <span key={idx} className={cls}>
                          {seg.text}
                        </span>
                      ) : (
                        seg.text
                      );
                    })}
                  </code>
                ) : (
                  <code>{outputText}</code>
                )
              ) : (
                <span className="sf-output-placeholder">
                  {isErrorState
                    ? t("outputErrorPlaceholder")
                    : result && result.ok && result.operation === "validate"
                      ? t("outputValidatedPlaceholder")
                      : t("outputEmptyPlaceholder")}
                </span>
              )}
            </pre>

            <div className="sf-pane-footer">
              <span>
                {hasCopyableOutput
                  ? `${t("statsLines", { count: outputStats.lines })} · ${t("statsChars", { count: outputStats.chars })}`
                  : "—"}
              </span>
              <span>
                {hasCopyableOutput
                  ? t("statsBytes", { size: formatByteSize(outputStats.bytes) })
                  : "—"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </ToolPageLayout>
  );
}
