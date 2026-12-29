/**
 * @file Unified T-31 + T-55 HTML / CSS / JS Formatter & Minifier tool page
 * (`code-formatter`, `/tools/code-formatter`).
 *
 * Architecture & compliance:
 * - Pure local browser memory execution via self-hosted engines (`src/utils/codeFormatter/`
 *   and `src/utils/htmlTool/`).
 * - NEVER parses via DOMParser or innerHTML, NEVER executes code via eval / new Function,
 *   NEVER mounts live HTML/JS preview, zero logging, zero browser persistence, zero network I/O.
 * - Pure React Token <span> syntax highlighting (zero dangerouslySetInnerHTML) with
 *   automatic plain-text degradation above 256 KiB or 10,000 lines.
 * - Content-First layout: no large visible title, single-row compact toolbar (<= 44px),
 *   scrollbar-gutter: stable, tabular-nums, light/dark theme support, Sticky Footer safe.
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
  CODE_CANDIDATE_WHITELIST,
  CODE_TOOL_LIMITS,
  HTML_CANDIDATE_WHITELIST,
  getCodePointSelectionEnd,
  positionToUtf16Offset,
  shouldDegradeHighlight,
  tokenizeCodeForHighlight,
  utf16OffsetToPosition,
  type CodeCommentMinifyMode,
  type CodeHighlightKind,
  type CodeIndent,
  type CodeLanguage,
  type CodeOperation,
  type CodePosition,
  type CodeProcessResult,
  type CodeWarning,
} from "../../utils/codeFormatter/index.ts";
import type {
  HtmlAttributeQuoteMode,
  HtmlAttributeWrapMode,
  HtmlOptionalClosingMode,
  HtmlVoidSlashMode,
} from "../../utils/htmlTool/index.ts";
import { codeErrorCodeToI18nKey, useHtmlFormatterTranslation } from "./i18n";
import { getSamplesForLanguage, type CodeSampleItem } from "./samples";
import { CodeTaskController } from "./taskController";
import "./html-formatter.css";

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
  const from = formatByteSize(inputBytes);
  const to = formatByteSize(outputBytes);
  if (inputBytes <= 0) return `${from} → ${to}`;
  const deltaPct = Math.round(((outputBytes - inputBytes) / inputBytes) * 100);
  const sign = deltaPct > 0 ? "+" : "";
  return `${from} → ${to} (${sign}${deltaPct}%)`;
}

function highlightClassForKind(kind: CodeHighlightKind): string | undefined {
  switch (kind) {
    case "tag":
      return "hf-tok-tag";
    case "attr-name":
      return "hf-tok-attr-name";
    case "attr-value":
      return "hf-tok-attr-value";
    case "comment":
      return "hf-tok-comment";
    case "doctype":
      return "hf-tok-doctype";
    case "entity":
      return "hf-tok-entity";
    case "punctuation":
      return "hf-tok-punctuation";
    case "keyword":
      return "hf-tok-keyword";
    case "string":
      return "hf-tok-string";
    case "number":
      return "hf-tok-number";
    case "property":
      return "hf-tok-property";
    case "selector":
      return "hf-tok-selector";
    case "operator":
      return "hf-tok-operator";
    case "regex":
      return "hf-tok-regex";
    default:
      return undefined;
  }
}

function detectLanguageFromFilename(filename: string): CodeLanguage | null {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".html") || lower.endsWith(".htm")) return "html";
  if (lower.endsWith(".css")) return "css";
  if (
    lower.endsWith(".js") ||
    lower.endsWith(".mjs") ||
    lower.endsWith(".cjs")
  ) {
    return "js";
  }
  return null;
}

function languageExtension(language: CodeLanguage): string {
  if (language === "css") return "css";
  if (language === "js") return "js";
  return "html";
}

function languageMimeType(language: CodeLanguage): string {
  if (language === "css") return "text/css;charset=utf-8";
  if (language === "js") return "text/javascript;charset=utf-8";
  return "text/html;charset=utf-8";
}

export default function HtmlFormatterPage() {
  const { t } = useHtmlFormatterTranslation();
  const copy = useCatalogTranslation();
  const { resolvedTheme } = useTheme();

  // Primary workbench state (pure memory, zero persistence, starts clean)
  const [language, setLanguage] = useState<CodeLanguage>(
    CODE_CANDIDATE_WHITELIST.defaultLanguage,
  );
  const [input, setInput] = useState("");
  const [indent, setIndent] = useState<CodeIndent>(
    CODE_CANDIDATE_WHITELIST.defaultIndent,
  );
  const [minifyComments, setMinifyComments] = useState<CodeCommentMinifyMode>(
    CODE_CANDIDATE_WHITELIST.defaultMinifyComments,
  );
  // HTML-specific options
  const [voidSlash, setVoidSlash] = useState<HtmlVoidSlashMode>(
    HTML_CANDIDATE_WHITELIST.defaultVoidSlash,
  );
  const [attributeWrap, setAttributeWrap] = useState<HtmlAttributeWrapMode>(
    HTML_CANDIDATE_WHITELIST.defaultAttributeWrap,
  );
  const [attributeQuotes, setAttributeQuotes] =
    useState<HtmlAttributeQuoteMode>(
      HTML_CANDIDATE_WHITELIST.defaultAttributeQuote,
    );
  const [optionalClosingTags, setOptionalClosingTags] =
    useState<HtmlOptionalClosingMode>(
      HTML_CANDIDATE_WHITELIST.defaultOptionalClosing,
    );
  // JS-specific options
  const [jsPreserveAsiNewlines, setJsPreserveAsiNewlines] = useState<boolean>(
    CODE_CANDIDATE_WHITELIST.defaultJsPreserveAsiNewlines,
  );

  // View-only toggles (never mutate output or copy/download bytes)
  const [inputWrap, setInputWrap] = useState(false);
  const [outputWrap, setOutputWrap] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [samplesOpen, setSamplesOpen] = useState(false);
  const [warningsExpanded, setWarningsExpanded] = useState(false);

  // Execution & feedback state
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<CodeProcessResult | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [cursorPos, setCursorPos] = useState<CodePosition>({
    line: 1,
    column: 1,
  });

  const controllerRef = useRef<CodeTaskController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const langBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const indentBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const advancedWrapRef = useRef<HTMLDivElement | null>(null);
  const samplesWrapRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (controllerRef.current === null) {
    controllerRef.current = new CodeTaskController();
  }

  useEffect(() => {
    const controller = controllerRef.current;
    return () => {
      controller?.dispose();
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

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

  const langDisplay =
    language === "css"
      ? t("langCss")
      : language === "js"
        ? t("langJs")
        : t("langHtml");

  const deferredInput = useDeferredValue(input);
  const inputStats = useMemo(
    () => measureTextStats(deferredInput),
    [deferredInput],
  );

  const outputText = result && result.ok && result.output ? result.output : "";
  const outputStats = useMemo(() => measureTextStats(outputText), [outputText]);

  const highlightDegraded = useMemo(
    () => (outputText.length > 0 ? shouldDegradeHighlight(outputText) : false),
    [outputText],
  );

  const highlightedTokens = useMemo(() => {
    if (!outputText || highlightDegraded) return null;
    const outLang = result && result.ok ? result.language : language;
    return tokenizeCodeForHighlight(outLang, outputText);
  }, [outputText, highlightDegraded, result, language]);

  const currentSamples = useMemo(
    () => getSamplesForLanguage(language),
    [language],
  );

  const invalidateState = useCallback(() => {
    controllerRef.current?.invalidate();
    setIsProcessing(false);
    setResult(null);
    setFileError(null);
    setCopied(false);
    setWarningsExpanded(false);
  }, []);

  const runOperation = useCallback(
    (operation: CodeOperation, sourceOverride?: string) => {
      const textToRun = sourceOverride !== undefined ? sourceOverride : input;
      setFileError(null);
      setCopied(false);
      setWarningsExpanded(false);
      controllerRef.current?.submit(
        textToRun,
        {
          language,
          operation,
          indent,
          minifyComments,
          voidSlash,
          attributeWrap,
          attributeQuotes,
          optionalClosingTags,
          jsPreserveAsiNewlines,
        },
        {
          onStart: () => {
            setIsProcessing(true);
            setResult(null);
          },
          onComplete: (_taskId, res) => {
            setIsProcessing(false);
            setResult(res);
          },
        },
      );
    },
    [
      input,
      language,
      indent,
      minifyComments,
      voidSlash,
      attributeWrap,
      attributeQuotes,
      optionalClosingTags,
      jsPreserveAsiNewlines,
    ],
  );

  const handleLanguageSelect = useCallback(
    (next: CodeLanguage) => {
      if (next === language) return;
      setLanguage(next);
      setAdvancedOpen(false);
      setSamplesOpen(false);
      invalidateState();
    },
    [language, invalidateState],
  );

  const handleLanguageKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
      const langs = CODE_CANDIDATE_WHITELIST.languages;
      let nextIdx = -1;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        nextIdx = (currentIndex + 1) % langs.length;
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        nextIdx = (currentIndex - 1 + langs.length) % langs.length;
      }
      if (nextIdx !== -1) {
        e.preventDefault();
        handleLanguageSelect(langs[nextIdx]);
        langBtnRefs.current[nextIdx]?.focus();
      }
    },
    [handleLanguageSelect],
  );

  const handleInputChange = useCallback(
    (e: ChangeEvent<HTMLTextAreaElement>) => {
      const next = e.target.value;
      setInput(next);
      invalidateState();
      setCursorPos(utf16OffsetToPosition(next, e.target.selectionStart ?? 0));
    },
    [invalidateState],
  );

  const handleCursorSync = useCallback(
    (e: SyntheticEvent<HTMLTextAreaElement>) => {
      const target = e.currentTarget;
      setCursorPos(
        utf16OffsetToPosition(target.value, target.selectionStart ?? 0),
      );
    },
    [],
  );

  const handleIndentSelect = useCallback(
    (next: CodeIndent) => {
      if (next === indent) return;
      setIndent(next);
      invalidateState();
    },
    [indent, invalidateState],
  );

  const handleIndentKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
      const options = CODE_CANDIDATE_WHITELIST.indentOptions;
      let nextIdx = -1;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        nextIdx = (currentIndex + 1) % options.length;
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        nextIdx = (currentIndex - 1 + options.length) % options.length;
      }
      if (nextIdx !== -1) {
        e.preventDefault();
        handleIndentSelect(options[nextIdx]);
        indentBtnRefs.current[nextIdx]?.focus();
      }
    },
    [handleIndentSelect],
  );

  const handleLoadSample = useCallback(
    (sample: CodeSampleItem) => {
      setInput(sample.content);
      setSamplesOpen(false);
      invalidateState();
      setCursorPos({ line: 1, column: 1 });
      toast.success(t("toastSampleLoaded", { lang: langDisplay }));
    },
    [invalidateState, langDisplay, t],
  );

  const isDefaultConfig =
    indent === CODE_CANDIDATE_WHITELIST.defaultIndent &&
    minifyComments === CODE_CANDIDATE_WHITELIST.defaultMinifyComments &&
    voidSlash === HTML_CANDIDATE_WHITELIST.defaultVoidSlash &&
    attributeWrap === HTML_CANDIDATE_WHITELIST.defaultAttributeWrap &&
    attributeQuotes === HTML_CANDIDATE_WHITELIST.defaultAttributeQuote &&
    optionalClosingTags === HTML_CANDIDATE_WHITELIST.defaultOptionalClosing &&
    jsPreserveAsiNewlines ===
      CODE_CANDIDATE_WHITELIST.defaultJsPreserveAsiNewlines;

  const isInitialClean =
    input.length === 0 &&
    result === null &&
    fileError === null &&
    !isProcessing &&
    isDefaultConfig;

  const handleClear = useCallback(() => {
    controllerRef.current?.invalidate();
    setInput("");
    setIndent(CODE_CANDIDATE_WHITELIST.defaultIndent);
    setMinifyComments(CODE_CANDIDATE_WHITELIST.defaultMinifyComments);
    setVoidSlash(HTML_CANDIDATE_WHITELIST.defaultVoidSlash);
    setAttributeWrap(HTML_CANDIDATE_WHITELIST.defaultAttributeWrap);
    setAttributeQuotes(HTML_CANDIDATE_WHITELIST.defaultAttributeQuote);
    setOptionalClosingTags(HTML_CANDIDATE_WHITELIST.defaultOptionalClosing);
    setJsPreserveAsiNewlines(
      CODE_CANDIDATE_WHITELIST.defaultJsPreserveAsiNewlines,
    );
    setIsProcessing(false);
    setResult(null);
    setFileError(null);
    setCopied(false);
    setWarningsExpanded(false);
    setAdvancedOpen(false);
    setSamplesOpen(false);
    setCursorPos({ line: 1, column: 1 });
    toast.success(t("toastCleared"));
  }, [t]);

  const jumpToPosition = useCallback(
    (pos: CodePosition) => {
      const textarea = inputRef.current;
      if (!textarea) return;
      const start = positionToUtf16Offset(input, pos);
      const end = getCodePointSelectionEnd(input, start);
      textarea.focus();
      textarea.setSelectionRange(start, end);
      setCursorPos(pos);
      const totalLines = Math.max(1, inputStats.lines);
      const ratio = Math.max(0, Math.min(1, (pos.line - 1) / totalLines));
      textarea.scrollTop = Math.max(
        0,
        ratio * textarea.scrollHeight - textarea.clientHeight / 2,
      );
    },
    [input, inputStats.lines],
  );

  const loadLocalFile = useCallback(
    (file: File) => {
      if (file.size > CODE_TOOL_LIMITS.maxInputBytes) {
        invalidateState();
        setFileError(
          t("errFileTooLarge", {
            maxSize: formatByteSize(CODE_TOOL_LIMITS.maxInputBytes),
          }),
        );
        return;
      }
      const detected = detectLanguageFromFilename(file.name);
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setInput(reader.result);
          invalidateState();
          setCursorPos({ line: 1, column: 1 });
          if (detected && detected !== language) {
            setLanguage(detected);
            const nextLangLabel =
              detected === "css"
                ? t("langCss")
                : detected === "js"
                  ? t("langJs")
                  : t("langHtml");
            toast.success(
              t("toastFileLoadedSwitched", { lang: nextLangLabel }),
            );
          } else {
            toast.success(t("toastFileLoaded"));
          }
        } else {
          invalidateState();
          setFileError(t("errFileReadFailed"));
        }
      };
      reader.onerror = () => {
        invalidateState();
        setFileError(t("errFileReadFailed"));
      };
      reader.readAsText(file, "utf-8");
    },
    [invalidateState, language, t],
  );

  const handleFileChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        loadLocalFile(file);
      }
      e.target.value = "";
    },
    [loadLocalFile],
  );

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragOver(false);
      const file = e.dataTransfer.files?.[0];
      if (file) {
        loadLocalFile(file);
      }
    },
    [loadLocalFile],
  );

  const handleCopy = useCallback(async () => {
    if (!outputText) return;
    try {
      await navigator.clipboard.writeText(outputText);
      setCopied(true);
      toast.success(t("toastCopied", { lang: langDisplay }));
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error(t("toastCopyFailed"));
    }
  }, [langDisplay, outputText, t]);

  const handleDownload = useCallback(() => {
    if (!outputText || !result || !result.ok) return;
    const ext = languageExtension(result.language);
    const filename =
      result.operation === "minify" ? `minified.${ext}` : `formatted.${ext}`;
    let url: string | null = null;
    try {
      const blob = new Blob([outputText], {
        type: languageMimeType(result.language),
      });
      url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      toast.success(t("toastDownloaded", { filename }));
    } catch {
      toast.error(t("toastDownloadFailed"));
    } finally {
      if (url) URL.revokeObjectURL(url);
    }
  }, [outputText, result, t]);

  const handleBackfill = useCallback(() => {
    if (!outputText) return;
    setInput(outputText);
    invalidateState();
    setCursorPos({ line: 1, column: 1 });
    toast.success(t("toastBackfilled"));
  }, [outputText, invalidateState, t]);

  // IME-safe keyboard shortcuts: Shift+Alt+F (Format), Ctrl/Cmd+Enter (Validate)
  const handleEditorKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
      if (e.shiftKey && e.altKey && !e.ctrlKey && !e.metaKey) {
        if (e.key.toLowerCase() === "f") {
          e.preventDefault();
          runOperation("format");
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        runOperation("validate");
      }
    },
    [runOperation],
  );

  // Error message builder (never exposes raw code input)
  const errorBanner = useMemo(() => {
    if (fileError) {
      return {
        title: t("statusFileError"),
        message: fileError,
        position: undefined as CodePosition | undefined,
      };
    }
    if (!result || result.ok) return null;
    const err = result.error;
    let title: string = t("statusErrorSyntax", { lang: langDisplay });
    if (err.category === "limit") title = t("statusErrorLimit");
    else if (err.category === "empty") title = t("statusErrorEmpty");
    else if (err.category === "capability") title = t("statusErrorCapability");
    else if (err.category === "runtime") title = t("statusErrorRuntime");

    const key = codeErrorCodeToI18nKey(err.code);
    const message = t(key, {
      actualSize:
        err.actualBytes !== undefined ? formatByteSize(err.actualBytes) : "",
      maxSize: err.maxBytes !== undefined ? formatByteSize(err.maxBytes) : "",
      maxDepth: err.maxDepth ?? CODE_TOOL_LIMITS.maxDepth,
      maxNodes: err.maxNodes ?? CODE_TOOL_LIMITS.maxNodes,
      maxTokens: err.maxTokens ?? CODE_TOOL_LIMITS.maxTokens,
      delimiter: err.delimiter ?? "",
    });

    return {
      title,
      message,
      position: err.position,
    };
  }, [fileError, langDisplay, result, t]);

  const kindLabel = useMemo(() => {
    if (!result || !result.ok) return "";
    if (result.language === "html") {
      return result.stats.documentKind === "document"
        ? t("kindDocument")
        : t("kindFragment");
    }
    return result.language === "css" ? t("kindCss") : t("kindJs");
  }, [result, t]);

  const unitsLabel = useMemo(() => {
    if (!result || !result.ok) return "";
    const count = result.stats.unitCount;
    if (result.language === "html") {
      return t(count === 1 ? "statsElements" : "statsElementsPlural", {
        count,
      });
    }
    if (result.language === "css") {
      return t(count === 1 ? "statsRules" : "statsRulesPlural", { count });
    }
    return t(count === 1 ? "statsStatements" : "statsStatementsPlural", {
      count,
    });
  }, [result, t]);

  const nonDefaultAdvancedCount = useMemo(() => {
    let count = 0;
    if (minifyComments !== CODE_CANDIDATE_WHITELIST.defaultMinifyComments) {
      count += 1;
    }
    if (language === "html") {
      if (voidSlash !== HTML_CANDIDATE_WHITELIST.defaultVoidSlash) count += 1;
      if (attributeWrap !== HTML_CANDIDATE_WHITELIST.defaultAttributeWrap)
        count += 1;
      if (attributeQuotes !== HTML_CANDIDATE_WHITELIST.defaultAttributeQuote)
        count += 1;
      if (
        optionalClosingTags !== HTML_CANDIDATE_WHITELIST.defaultOptionalClosing
      ) {
        count += 1;
      }
    } else if (language === "js") {
      if (
        jsPreserveAsiNewlines !==
        CODE_CANDIDATE_WHITELIST.defaultJsPreserveAsiNewlines
      ) {
        count += 1;
      }
    }
    return count;
  }, [
    language,
    minifyComments,
    voidSlash,
    attributeWrap,
    attributeQuotes,
    optionalClosingTags,
    jsPreserveAsiNewlines,
  ]);

  const renderWarningText = useCallback(
    (w: CodeWarning) => {
      if (w.code === "OPTIONAL_CLOSING_TAG_OMITTED") {
        return t("warningOptionalClosing", { tag: w.tagName ?? "" });
      }
      if (w.code === "JS_CONSERVATIVE_MINIFY") {
        return t("warningJsConservativeMinify");
      }
      if (w.code === "JS_ASI_NEWLINE_PRESERVED") {
        return t("warningJsAsiNewlinePreserved", { count: w.count ?? 0 });
      }
      return t("warningCssCalcSpacesPreserved", { count: w.count ?? 0 });
    },
    [t],
  );

  const advDialogTitle =
    language === "css"
      ? t("advTitleCss")
      : language === "js"
        ? t("advTitleJs")
        : t("advTitleHtml");

  return (
    <ToolPageLayout
      title={copy.tool("code-formatter", "name")}
      description={copy.tool("code-formatter", "description")}
      className="hf-page"
    >
      <Toaster
        position="bottom-right"
        theme={resolvedTheme === "dark" ? "dark" : "light"}
      />

      <div className="hf-shell">
        {/* Top single-row compact toolbar (<= 44px on desktop) */}
        <div
          className="hf-toolbar"
          role="toolbar"
          aria-label={t("toolLabel")}
        >
          <div className="hf-toolbar-group">
            {/* Language radiogroup: HTML | CSS | JS */}
            <div
              className="hf-segmented"
              role="radiogroup"
              aria-label={t("languageLabel")}
            >
              {CODE_CANDIDATE_WHITELIST.languages.map((langOpt, idx) => {
                const active = language === langOpt;
                const label =
                  langOpt === "css"
                    ? t("langCss")
                    : langOpt === "js"
                      ? t("langJs")
                      : t("langHtml");
                return (
                  <button
                    key={langOpt}
                    ref={(el) => {
                      langBtnRefs.current[idx] = el;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    tabIndex={active ? 0 : -1}
                    className={`hf-segmented-btn${active ? " is-active" : ""}`}
                    onClick={() => handleLanguageSelect(langOpt)}
                    onKeyDown={(e) => handleLanguageKeyDown(e, idx)}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <span className="hf-toolbar-divider" aria-hidden="true" />

            <button
              type="button"
              className="hf-btn hf-btn--primary"
              onClick={() => runOperation("format")}
              disabled={isProcessing}
              title="Shift + Alt + F"
            >
              <Sparkles size={14} aria-hidden="true" />
              <span>{t("actionFormat")}</span>
            </button>
            <button
              type="button"
              className="hf-btn"
              onClick={() => runOperation("minify")}
              disabled={isProcessing}
            >
              <Minimize2 size={14} aria-hidden="true" />
              <span>{t("actionMinify")}</span>
            </button>
            <button
              type="button"
              className="hf-btn"
              onClick={() => runOperation("validate")}
              disabled={isProcessing}
              title="Ctrl / Cmd + Enter"
            >
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>{t("actionValidate")}</span>
            </button>
            <button
              type="button"
              className="hf-btn hf-btn--ghost"
              onClick={handleClear}
              disabled={isInitialClean}
            >
              <Eraser size={14} aria-hidden="true" />
              <span>{t("actionClear")}</span>
            </button>

            <span className="hf-toolbar-divider" aria-hidden="true" />

            {/* Indent radiogroup with roving tabindex */}
            <div
              className="hf-segmented"
              role="radiogroup"
              aria-label={t("indentLabel")}
              title={t("indentTooltip")}
            >
              {CODE_CANDIDATE_WHITELIST.indentOptions.map((opt, idx) => {
                const active = indent === opt;
                const label =
                  opt === "2spaces"
                    ? t("indent2")
                    : opt === "4spaces"
                      ? t("indent4")
                      : t("indentTab");
                return (
                  <button
                    key={opt}
                    ref={(el) => {
                      indentBtnRefs.current[idx] = el;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    tabIndex={active ? 0 : -1}
                    className={`hf-segmented-btn${active ? " is-active" : ""}`}
                    onClick={() => handleIndentSelect(opt)}
                    onKeyDown={(e) => handleIndentKeyDown(e, idx)}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Per-language Advanced Options Popover */}
            <div className="hf-popover-anchor" ref={advancedWrapRef}>
              <button
                type="button"
                className={`hf-btn hf-btn--toggle${
                  advancedOpen || nonDefaultAdvancedCount > 0
                    ? " is-active"
                    : ""
                }`}
                aria-expanded={advancedOpen}
                aria-haspopup="dialog"
                onClick={() => {
                  setAdvancedOpen((v) => !v);
                  setSamplesOpen(false);
                }}
              >
                <SlidersHorizontal size={14} aria-hidden="true" />
                <span>
                  {t("actionAdvanced")}
                  {nonDefaultAdvancedCount > 0
                    ? ` (${nonDefaultAdvancedCount})`
                    : ""}
                </span>
              </button>

              {advancedOpen && (
                <div
                  className="hf-popover hf-popover--left"
                  role="dialog"
                  aria-label={advDialogTitle}
                >
                  <div className="hf-popover-title">{advDialogTitle}</div>

                  {language === "html" && (
                    <>
                      <label className="hf-popover-field">
                        <span className="hf-popover-label">
                          {t("advVoidSlashLabel")}
                        </span>
                        <select
                          className="hf-select"
                          value={voidSlash}
                          onChange={(e) => {
                            setVoidSlash(e.target.value as HtmlVoidSlashMode);
                            invalidateState();
                          }}
                        >
                          <option value="preserve">
                            {t("advVoidPreserve")}
                          </option>
                          <option value="html5">{t("advVoidHtml5")}</option>
                          <option value="xhtml">{t("advVoidXhtml")}</option>
                        </select>
                        <span className="hf-popover-hint">
                          {t("advVoidHint")}
                        </span>
                      </label>

                      <label className="hf-popover-field">
                        <span className="hf-popover-label">
                          {t("advAttrWrapLabel")}
                        </span>
                        <select
                          className="hf-select"
                          value={attributeWrap}
                          onChange={(e) => {
                            setAttributeWrap(
                              e.target.value as HtmlAttributeWrapMode,
                            );
                            invalidateState();
                          }}
                        >
                          <option value="single-line">
                            {t("advAttrSingle")}
                          </option>
                          <option value="multi-line">
                            {t("advAttrMulti")}
                          </option>
                        </select>
                      </label>

                      <label className="hf-popover-field">
                        <span className="hf-popover-label">
                          {t("advAttrQuoteLabel")}
                        </span>
                        <select
                          className="hf-select"
                          value={attributeQuotes}
                          onChange={(e) => {
                            setAttributeQuotes(
                              e.target.value as HtmlAttributeQuoteMode,
                            );
                            invalidateState();
                          }}
                        >
                          <option value="preserve">
                            {t("advAttrQuotePreserve")}
                          </option>
                          <option value="double">
                            {t("advAttrQuoteDouble")}
                          </option>
                        </select>
                      </label>
                    </>
                  )}

                  <label className="hf-popover-field">
                    <span className="hf-popover-label">
                      {t("advMinifyCommentsLabel")}
                    </span>
                    <select
                      className="hf-select"
                      value={minifyComments}
                      onChange={(e) => {
                        setMinifyComments(
                          e.target.value as CodeCommentMinifyMode,
                        );
                        invalidateState();
                      }}
                    >
                      <option value="remove">
                        {language === "html"
                          ? t("advMinifyCommentsRemove")
                          : t("advMinifyCommentsCodeRemove")}
                      </option>
                      <option value="keep">
                        {t("advMinifyCommentsKeep")}
                      </option>
                    </select>
                  </label>

                  {language === "html" && (
                    <>
                      <label className="hf-popover-field">
                        <span className="hf-popover-label">
                          {t("advOptionalClosingLabel")}
                        </span>
                        <select
                          className="hf-select"
                          value={optionalClosingTags}
                          onChange={(e) => {
                            setOptionalClosingTags(
                              e.target.value as HtmlOptionalClosingMode,
                            );
                            invalidateState();
                          }}
                        >
                          <option value="warn">{t("advOptionalWarn")}</option>
                          <option value="error">{t("advOptionalError")}</option>
                        </select>
                      </label>
                      <div className="hf-popover-hint">
                        {t("advInlineScriptHint")}
                      </div>
                    </>
                  )}

                  {language === "css" && (
                    <div className="hf-popover-hint">{t("advCssSafeHint")}</div>
                  )}

                  {language === "js" && (
                    <>
                      <label className="hf-popover-field">
                        <span className="hf-popover-label">
                          {t("advJsAsiLabel")}
                        </span>
                        <select
                          className="hf-select"
                          value={jsPreserveAsiNewlines ? "preserve" : "compact"}
                          onChange={(e) => {
                            setJsPreserveAsiNewlines(
                              e.target.value === "preserve",
                            );
                            invalidateState();
                          }}
                        >
                          <option value="preserve">
                            {t("advJsAsiPreserve")}
                          </option>
                          <option value="compact">
                            {t("advJsAsiCompact")}
                          </option>
                        </select>
                      </label>
                      <div className="hf-popover-hint">
                        {t("advJsSafeHint")}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="hf-toolbar-group">
            {/* Per-language Samples dropdown (never auto-loaded) */}
            <div className="hf-popover-anchor" ref={samplesWrapRef}>
              <button
                type="button"
                className="hf-btn"
                aria-expanded={samplesOpen}
                aria-haspopup="menu"
                onClick={() => {
                  setSamplesOpen((v) => !v);
                  setAdvancedOpen(false);
                }}
              >
                <FileCode2 size={14} aria-hidden="true" />
                <span>{t("actionLoadSample")}</span>
                <ChevronDown size={13} aria-hidden="true" />
              </button>
              {samplesOpen && (
                <div className="hf-menu" role="menu">
                  {currentSamples.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      role="menuitem"
                      className="hf-menu-item"
                      onClick={() => handleLoadSample(sample)}
                    >
                      {t(sample.labelKey)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <ToolHelpButton toolId="code-formatter" />
          </div>
        </div>

        {/* Compact above-the-fold status / error banner (zero height when idle) */}
        {isProcessing && (
          <div className="hf-feedback-bar" role="status" aria-live="polite">
            <div className="hf-feedback-row">
              <div className="hf-feedback-main">
                <Info
                  size={15}
                  className="hf-feedback-icon"
                  aria-hidden="true"
                />
                <span className="hf-feedback-message">
                  {t("statusProcessing", { lang: langDisplay })}
                </span>
              </div>
            </div>
          </div>
        )}

        {!isProcessing && errorBanner && (
          <div
            className="hf-feedback-bar hf-feedback-bar--error"
            role="alert"
            aria-live="assertive"
          >
            <div className="hf-feedback-row">
              <div className="hf-feedback-main">
                <AlertCircle
                  size={15}
                  className="hf-feedback-icon"
                  aria-hidden="true"
                />
                <span className="hf-feedback-title">{errorBanner.title}</span>
                <span className="hf-feedback-message">
                  {errorBanner.message}
                </span>
              </div>
              {errorBanner.position && (
                <div className="hf-feedback-aside">
                  <button
                    type="button"
                    className="hf-pos-btn"
                    title={t("jumpToPositionTitle", {
                      line: errorBanner.position.line,
                      column: errorBanner.position.column,
                    })}
                    aria-label={t("jumpToPositionAria", {
                      line: errorBanner.position.line,
                      column: errorBanner.position.column,
                    })}
                    onClick={() => jumpToPosition(errorBanner.position!)}
                  >
                    <Crosshair size={12} aria-hidden="true" />
                    <span>
                      {t("positionLabel", {
                        line: errorBanner.position.line,
                        column: errorBanner.position.column,
                      })}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {!isProcessing && result && result.ok && (
          <div
            className="hf-feedback-bar hf-feedback-bar--success"
            role="status"
            aria-live="polite"
          >
            <div className="hf-feedback-row">
              <div className="hf-feedback-main">
                <CheckCircle2
                  size={15}
                  className="hf-feedback-icon"
                  aria-hidden="true"
                />
                <span className="hf-feedback-title">
                  {result.operation === "format"
                    ? t("statusValidFormat", {
                        kind: kindLabel,
                        units: unitsLabel,
                        ms: result.stats.durationMs,
                      })
                    : result.operation === "minify"
                      ? t("statusValidMinify", {
                          kind: kindLabel,
                          units: unitsLabel,
                          ms: result.stats.durationMs,
                        })
                      : t("statusValidValidate", {
                          kind: kindLabel,
                          units: unitsLabel,
                          depth: result.stats.maxDepth,
                          ms: result.stats.durationMs,
                        })}
                </span>
                {result.outputBytes !== undefined && (
                  <span className="hf-pane-meta">
                    {formatByteDelta(result.inputBytes, result.outputBytes)}
                  </span>
                )}
              </div>

              <div className="hf-feedback-aside">
                {result.bomIgnored && (
                  <span
                    className="hf-notice-pill"
                    title={t("bomIgnoredNotice")}
                  >
                    <Info size={12} aria-hidden="true" />
                    <span>{t("bomIgnoredShort")}</span>
                  </span>
                )}
                {result.warnings.length > 0 && (
                  <button
                    type="button"
                    className="hf-warn-pill"
                    aria-expanded={warningsExpanded}
                    onClick={() => setWarningsExpanded((v) => !v)}
                  >
                    <AlertTriangle size={12} aria-hidden="true" />
                    <span>
                      {t(
                        result.warnings.length === 1
                          ? "warningsBadge"
                          : "warningsBadgePlural",
                        { count: result.warnings.length },
                      )}
                    </span>
                    <span>
                      ·{" "}
                      {warningsExpanded
                        ? t("warningsToggleHide")
                        : t("warningsToggleShow")}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {warningsExpanded && result.warnings.length > 0 && (
              <div className="hf-warnings-list">
                {result.warnings.map((w, idx) => (
                  <div
                    key={`${w.code}-${w.tagName ?? ""}-${w.position?.line ?? 0}-${idx}`}
                    className="hf-warning-item"
                  >
                    {w.position && (
                      <button
                        type="button"
                        className="hf-pos-btn"
                        title={t("jumpToPositionTitle", {
                          line: w.position.line,
                          column: w.position.column,
                        })}
                        aria-label={t("jumpToPositionAria", {
                          line: w.position.line,
                          column: w.position.column,
                        })}
                        onClick={() => jumpToPosition(w.position!)}
                      >
                        <Crosshair size={11} aria-hidden="true" />
                        <span>
                          {t("positionLabel", {
                            line: w.position.line,
                            column: w.position.column,
                          })}
                        </span>
                      </button>
                    )}
                    <span>{renderWarningText(w)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Dual-pane workspace (Zero Layout Shift) */}
        <div className="hf-workspace">
          {/* Left pane: Raw Code Input */}
          <div
            className={`hf-pane${isDragOver ? " hf-pane--dragover" : ""}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="hf-pane-header">
              <div className="hf-pane-heading">
                <span className="hf-pane-title">
                  {t("inputTitle", { lang: langDisplay })}
                </span>
                <span className="hf-pane-cursor">
                  {t("cursorPosition", {
                    line: cursorPos.line,
                    column: cursorPos.column,
                  })}
                </span>
              </div>
              <div className="hf-pane-actions">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".html,.htm,.css,.js,.mjs,.cjs,.txt,text/html,text/css,text/javascript,text/plain"
                  className="hf-file-input"
                  onChange={handleFileChange}
                />
                <button
                  type="button"
                  className="hf-btn hf-btn--sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={13} aria-hidden="true" />
                  <span>{t("actionImportFile")}</span>
                </button>
                <button
                  type="button"
                  className={`hf-btn hf-btn--sm hf-btn--toggle${
                    inputWrap ? " is-active" : ""
                  }`}
                  aria-pressed={inputWrap}
                  title={inputWrap ? t("actionWrapOn") : t("actionWrapOff")}
                  onClick={() => setInputWrap((v) => !v)}
                >
                  <WrapText size={13} aria-hidden="true" />
                  <span>{t("actionWrapShort")}</span>
                </button>
              </div>
            </div>

            <textarea
              ref={inputRef}
              className={`hf-editor${inputWrap ? " hf-editor--wrap" : ""}`}
              value={input}
              onChange={handleInputChange}
              onKeyDown={handleEditorKeyDown}
              onSelect={handleCursorSync}
              onKeyUp={handleCursorSync}
              onClick={handleCursorSync}
              placeholder={t("inputPlaceholder")}
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              aria-label={t("inputTitle", { lang: langDisplay })}
            />

            <div className="hf-pane-footer">
              <span>
                {t("statsBytes", { size: formatByteSize(inputStats.bytes) })} ·{" "}
                {t("statsChars", { count: inputStats.chars })} ·{" "}
                {t("statsLines", { count: inputStats.lines })}
              </span>
              <span>
                {formatByteSize(CODE_TOOL_LIMITS.maxInputBytes)} max
              </span>
            </div>
          </div>

          {/* Right pane: Read-only Output */}
          <div className="hf-pane">
            <div className="hf-pane-header">
              <div className="hf-pane-heading">
                <span className="hf-pane-title">
                  {t("outputTitle", { lang: langDisplay })}
                </span>
                {result && result.ok && (
                  <span className="hf-pane-badge">
                    {result.operation === "format"
                      ? t("outputModeFormatted", { kind: kindLabel })
                      : result.operation === "minify"
                        ? t("outputModeMinified", { kind: kindLabel })
                        : t("outputModeValidated", { kind: kindLabel })}
                  </span>
                )}
                {highlightDegraded && outputText.length > 0 && (
                  <span className="hf-pane-badge">
                    {t("highlightDegradedBadge")}
                  </span>
                )}
              </div>

              <div className="hf-pane-actions">
                <button
                  type="button"
                  className={`hf-btn hf-btn--sm hf-btn--toggle${
                    outputWrap ? " is-active" : ""
                  }`}
                  aria-pressed={outputWrap}
                  title={outputWrap ? t("actionWrapOn") : t("actionWrapOff")}
                  onClick={() => setOutputWrap((v) => !v)}
                >
                  <WrapText size={13} aria-hidden="true" />
                  <span>{t("actionWrapShort")}</span>
                </button>
                <button
                  type="button"
                  className="hf-btn hf-btn--sm"
                  disabled={!outputText}
                  onClick={handleBackfill}
                >
                  <ArrowLeftRight size={13} aria-hidden="true" />
                  <span>{t("actionBackfill")}</span>
                </button>
                <button
                  type="button"
                  className="hf-btn hf-btn--sm"
                  disabled={!outputText}
                  onClick={handleCopy}
                >
                  {copied ? (
                    <Check size={13} aria-hidden="true" />
                  ) : (
                    <Copy size={13} aria-hidden="true" />
                  )}
                  <span>{copied ? t("actionCopied") : t("actionCopy")}</span>
                </button>
                <button
                  type="button"
                  className="hf-btn hf-btn--sm"
                  disabled={!outputText}
                  onClick={handleDownload}
                >
                  <Download size={13} aria-hidden="true" />
                  <span>
                    {t("actionDownload", {
                      ext: languageExtension(
                        result && result.ok ? result.language : language,
                      ),
                    })}
                  </span>
                </button>
              </div>
            </div>

            <pre
              className={`hf-output-viewer${
                outputWrap ? " hf-output-viewer--wrap" : ""
              }`}
              aria-label={t("outputTitle", { lang: langDisplay })}
              aria-readonly="true"
              tabIndex={0}
            >
              {outputText.length > 0 ? (
                highlightedTokens ? (
                  <code>
                    {highlightedTokens.map((seg, idx) => {
                      const cls = highlightClassForKind(seg.kind);
                      return cls ? (
                        <span key={idx} className={cls}>
                          {seg.text}
                        </span>
                      ) : (
                        <span key={idx}>{seg.text}</span>
                      );
                    })}
                  </code>
                ) : (
                  <code>{outputText}</code>
                )
              ) : (
                <span className="hf-output-placeholder">
                  {errorBanner
                    ? t("outputErrorPlaceholder")
                    : result && result.ok && result.operation === "validate"
                      ? t("outputValidatedPlaceholder", { lang: langDisplay })
                      : t("outputEmptyPlaceholder")}
                </span>
              )}
            </pre>

            <div className="hf-pane-footer">
              <span>
                {outputText.length > 0
                  ? `${t("statsBytes", { size: formatByteSize(outputStats.bytes) })} · ${t("statsLines", { count: outputStats.lines })}`
                  : "LF · UTF-8 (no BOM)"}
              </span>
              <span>
                {result && result.ok && result.outputBytes !== undefined
                  ? formatByteDelta(result.inputBytes, result.outputBytes)
                  : "Read-only"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </ToolPageLayout>
  );
}
