/**
 * @file T-27 XML Formatter / Minifier / Validator tool page (FEAT-T-27).
 *
 * Architecture & compliance:
 * - Pure local browser execution via self-hosted safe XML 1.0 engine (`src/utils/xmlTool/`).
 * - Hard blocks XXE (external entities, external DTD, parameter entities, custom internal
 *   entities / Billion Laughs, external XInclude href) with zero network requests.
 * - Zero logging, zero browser persistence (in-memory only).
 * - Content-First layout: no large visible title, single-row compact toolbar (<= 44px),
 *   scrollbar-gutter: stable, tabular-nums, light/dark theme support, Sticky Footer safe.
 * - Manual execution, immediate invalidation on input/indent change, monotonic taskId
 *   anti-race controller with Worker offloading, IME-safe shortcuts, and accessible controls.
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
  Copy,
  Crosshair,
  Download,
  Eraser,
  FileCode2,
  Info,
  Minimize2,
  ShieldAlert,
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
  XML_CANDIDATE_WHITELIST,
  XML_TOOL_LIMITS,
  getCodePointSelectionEnd,
  positionToUtf16Offset,
  utf16OffsetToPosition,
  type XmlIndent,
  type XmlOperation,
  type XmlPosition,
  type XmlProcessResult,
} from "../../utils/xmlTool/index.ts";
import { useXmlFormatterTranslation, xmlErrorCodeToI18nKey } from "./i18n";
import { XML_TOOL_SAMPLE } from "./sample";
import { XmlTaskController } from "./taskController";
import "./xml-formatter.css";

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

function formatCompressionDelta(
  inputBytes: number,
  outputBytes: number,
): string {
  if (inputBytes <= 0) return "0%";
  const diff = outputBytes - inputBytes;
  const pct = (diff / inputBytes) * 100;
  const sign = diff > 0 ? "+" : "";
  return `${sign}${pct.toFixed(1)}%`;
}

export default function XmlFormatterPage() {
  const copy = useCatalogTranslation();
  const { t } = useXmlFormatterTranslation();
  const { resolvedTheme } = useTheme();

  // Strictly in-memory session state; starts empty (sample is only user-triggered).
  const [input, setInput] = useState("");
  const [cursorOffset, setCursorOffset] = useState(0);
  const [indent, setIndent] = useState<XmlIndent>(
    XML_CANDIDATE_WHITELIST.defaultIndent,
  );
  const [result, setResult] = useState<XmlProcessResult | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  // Pure in-memory view toggles (never persisted)
  const [inputWrap, setInputWrap] = useState(false);
  const [outputWrap, setOutputWrap] = useState(false);

  const [controller] = useState(() => new XmlTaskController());
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const indent2Ref = useRef<HTMLButtonElement | null>(null);
  const indent4Ref = useRef<HTMLButtonElement | null>(null);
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
    (position: XmlPosition) => {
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

  const handleIndentChange = useCallback(
    (nextIndent: XmlIndent) => {
      if (nextIndent === indent) return;
      setIndent(nextIndent);
      invalidateCurrentState();
    },
    [indent, invalidateCurrentState],
  );

  const handleIndentKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (
        event.key !== "ArrowLeft" &&
        event.key !== "ArrowRight" &&
        event.key !== "ArrowUp" &&
        event.key !== "ArrowDown"
      ) {
        return;
      }
      event.preventDefault();
      const nextIndent: XmlIndent = indent === 2 ? 4 : 2;
      handleIndentChange(nextIndent);
      const nextRef = nextIndent === 2 ? indent2Ref : indent4Ref;
      nextRef.current?.focus();
    },
    [indent, handleIndentChange],
  );

  const handleRunOperation = useCallback(
    (operation: XmlOperation) => {
      setCopied(false);
      setFileError(null);
      controller.submit(
        input,
        { operation, indent },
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
    [controller, input, indent],
  );

  const handleInputKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
      // Never trigger shortcuts during IME composition.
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

  const loadLocalXmlFile = useCallback(
    (file: File | undefined) => {
      if (!file) return;
      invalidateCurrentState();

      if (file.size > XML_TOOL_LIMITS.maxInputBytes) {
        setFileError(
          t("errFileTooLarge", {
            maxSize: formatByteSize(XML_TOOL_LIMITS.maxInputBytes),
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
      loadLocalXmlFile(file);
    },
    [loadLocalXmlFile],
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
      loadLocalXmlFile(file);
    },
    [loadLocalXmlFile],
  );

  const handleLoadSample = useCallback(() => {
    setInput(XML_TOOL_SAMPLE);
    updateCursorOffset(0);
    invalidateCurrentState();
    toast.info(t("toastSampleLoaded"));
  }, [invalidateCurrentState, t, updateCursorOffset]);

  const isPristine =
    input === "" &&
    result === null &&
    fileError === null &&
    !isProcessing &&
    indent === XML_CANDIDATE_WHITELIST.defaultIndent;

  const handleClear = useCallback(() => {
    if (isPristine) return;
    setInput("");
    updateCursorOffset(0);
    setIndent(XML_CANDIDATE_WHITELIST.defaultIndent);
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
      result.operation === "minify" ? "minified.xml" : "formatted.xml";
    try {
      if (
        typeof URL === "undefined" ||
        typeof URL.createObjectURL !== "function"
      ) {
        throw new Error("Blob URL unavailable");
      }
      const blob = new Blob([outputText], {
        type: "application/xml;charset=utf-8",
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

  const showFeedbackBar = isProcessing || result !== null || fileError !== null;

  const outputBadgeLabel = useMemo(() => {
    if (!result || !result.ok) return null;
    if (result.operation === "format") {
      return t("outputModeFormatted", { indent });
    }
    if (result.operation === "minify") {
      return t("outputModeMinified");
    }
    return t("outputModeValidated");
  }, [result, indent, t]);

  const errorBannerTitle = useMemo(() => {
    if (fileError) return t("statusFileError");
    if (!result || result.ok) return "";
    switch (result.error.category) {
      case "security":
        return t("statusErrorSecurity");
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
    const key = xmlErrorCodeToI18nKey(result.error.code);
    if (result.error.code === "INPUT_TOO_LARGE") {
      return t(key, {
        maxSize: formatByteSize(
          result.error.maxBytes ?? XML_TOOL_LIMITS.maxInputBytes,
        ),
      });
    }
    if (result.error.code === "MAX_DEPTH_EXCEEDED") {
      return t(key, {
        maxDepth: result.error.maxDepth ?? XML_TOOL_LIMITS.maxDepth,
      });
    }
    if (result.error.code === "MAX_NODES_EXCEEDED") {
      return t(key, {
        maxNodes: result.error.maxNodes ?? XML_TOOL_LIMITS.maxNodes,
      });
    }
    if (result.error.code === "MAX_ATTRIBUTES_EXCEEDED") {
      return t(key, {
        maxAttributes:
          result.error.maxAttributes ?? XML_TOOL_LIMITS.maxAttributesPerElement,
      });
    }
    return t(key);
  }, [fileError, result, t]);

  const isErrorState = fileError !== null || (result !== null && !result.ok);
  const isSecurityError =
    result !== null && !result.ok && result.error.category === "security";
  const isWarningLevelError =
    result !== null &&
    !result.ok &&
    (result.error.category === "empty" ||
      result.error.category === "capability");

  return (
    <ToolPageLayout
      title={copy.tool("xml-formatter", "name")}
      description={copy.tool("xml-formatter", "description")}
      className="xf-page"
    >
      <Toaster
        theme={resolvedTheme}
        position="bottom-right"
        richColors
        closeButton
      />

      <div className="xf-shell">
        {/* Compact single-row toolbar (<= 44px on desktop) */}
        <div className="xf-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          <div className="xf-toolbar-group">
            <button
              type="button"
              className="xf-btn xf-btn--primary"
              onClick={() => handleRunOperation("format")}
              data-testid="xf-btn-format"
            >
              <Sparkles size={14} aria-hidden="true" />
              {t("actionFormat")}
            </button>
            <button
              type="button"
              className="xf-btn"
              onClick={() => handleRunOperation("minify")}
              data-testid="xf-btn-minify"
            >
              <Minimize2 size={14} aria-hidden="true" />
              {t("actionMinify")}
            </button>
            <button
              type="button"
              className="xf-btn"
              onClick={() => handleRunOperation("validate")}
              data-testid="xf-btn-validate"
            >
              <CheckCircle2 size={14} aria-hidden="true" />
              {t("actionValidate")}
            </button>

            <span className="xf-toolbar-divider" aria-hidden="true" />

            <div
              className="xf-indent-group"
              title={t("indentCandidateTooltip")}
            >
              <span className="xf-indent-label" id="xf-indent-label">
                {t("indentLabel")}
              </span>
              <div
                className="xf-segmented"
                role="radiogroup"
                aria-labelledby="xf-indent-label"
              >
                <button
                  ref={indent2Ref}
                  type="button"
                  role="radio"
                  aria-checked={indent === 2}
                  tabIndex={indent === 2 ? 0 : -1}
                  className={`xf-segmented-btn${indent === 2 ? " is-active" : ""}`}
                  onClick={() => handleIndentChange(2)}
                  onKeyDown={handleIndentKeyDown}
                  data-testid="xf-indent-2"
                >
                  {t("indent2")}
                </button>
                <button
                  ref={indent4Ref}
                  type="button"
                  role="radio"
                  aria-checked={indent === 4}
                  tabIndex={indent === 4 ? 0 : -1}
                  className={`xf-segmented-btn${indent === 4 ? " is-active" : ""}`}
                  onClick={() => handleIndentChange(4)}
                  onKeyDown={handleIndentKeyDown}
                  data-testid="xf-indent-4"
                >
                  {t("indent4")}
                </button>
              </div>
            </div>
          </div>

          <div className="xf-toolbar-group">
            <button
              type="button"
              className="xf-btn xf-btn--ghost"
              onClick={handleLoadSample}
              data-testid="xf-btn-sample"
            >
              <FileCode2 size={14} aria-hidden="true" />
              {t("actionLoadSample")}
            </button>
            <button
              type="button"
              className="xf-btn xf-btn--ghost"
              onClick={handleClear}
              disabled={isPristine}
              data-testid="xf-btn-clear"
            >
              <Eraser size={14} aria-hidden="true" />
              {t("actionClear")}
            </button>
            <ToolHelpButton toolId="xml-formatter" />
          </div>
        </div>

        {/* Compact top status/error banner (zero height when idle) */}
        {showFeedbackBar && (
          <div
            className={`xf-feedback-bar${
              isProcessing
                ? ""
                : isErrorState
                  ? isWarningLevelError
                    ? " xf-feedback-bar--warn"
                    : " xf-feedback-bar--error"
                  : " xf-feedback-bar--success"
            }`}
            role={isErrorState ? "alert" : "status"}
            aria-live={isErrorState ? undefined : "polite"}
            data-testid={isErrorState ? "xf-error" : "xf-feedback-bar"}
          >
            <div className="xf-feedback-main">
              {isProcessing ? (
                <>
                  <Info
                    size={15}
                    className="xf-feedback-icon"
                    aria-hidden="true"
                  />
                  <span className="xf-feedback-message">
                    {t("statusProcessing")}
                  </span>
                </>
              ) : isErrorState ? (
                <>
                  {isSecurityError ? (
                    <ShieldAlert
                      size={15}
                      className="xf-feedback-icon"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertCircle
                      size={15}
                      className="xf-feedback-icon"
                      aria-hidden="true"
                    />
                  )}
                  <span className="xf-feedback-title">{errorBannerTitle}</span>
                  {result && !result.ok && result.error.position && (
                    <button
                      type="button"
                      className="xf-pos-btn"
                      onClick={() =>
                        handleJumpToPosition(result.error.position!)
                      }
                      title={t("jumpToPositionTitle")}
                      aria-label={t("jumpToPositionAria", {
                        line: result.error.position.line,
                        column: result.error.position.column,
                      })}
                      data-testid="xf-error-position"
                    >
                      <Crosshair size={12} aria-hidden="true" />
                      {t("positionLabel", {
                        line: result.error.position.line,
                        column: result.error.position.column,
                      })}
                    </button>
                  )}
                  <span className="xf-feedback-message">{errorMessage}</span>
                </>
              ) : result && result.ok ? (
                <>
                  <CheckCircle2
                    size={15}
                    className="xf-feedback-icon"
                    aria-hidden="true"
                  />
                  <span className="xf-feedback-title" data-testid="xf-status">
                    {result.operation === "validate"
                      ? t("statusValidValidate", {
                          elements: result.stats.elementCount,
                          depth: result.stats.maxDepth,
                        })
                      : result.operation === "format"
                        ? t("statusValidFormat", { indent })
                        : t("statusValidMinify")}
                  </span>
                </>
              ) : null}
            </div>

            {result &&
              (result.bomIgnored ||
                (result.ok &&
                  (result.stats.mixedContentCount > 0 ||
                    result.stats.xmlSpacePreserveCount > 0))) && (
                <div className="xf-feedback-aside">
                  {result.bomIgnored && (
                    <span
                      className="xf-notice-pill"
                      title={t("bomIgnoredNotice")}
                      data-testid="xf-bom-notice"
                    >
                      <Info size={12} aria-hidden="true" />
                      {t("bomIgnoredShort")}
                    </span>
                  )}
                  {result.ok && result.stats.mixedContentCount > 0 && (
                    <span
                      className="xf-notice-pill xf-notice-pill--warn"
                      data-testid="xf-mixed-notice"
                    >
                      {t("mixedContentBadge", {
                        count: result.stats.mixedContentCount,
                      })}
                    </span>
                  )}
                  {result.ok && result.stats.xmlSpacePreserveCount > 0 && (
                    <span className="xf-notice-pill">
                      {t("xmlSpaceBadge", {
                        count: result.stats.xmlSpacePreserveCount,
                      })}
                    </span>
                  )}
                </div>
              )}
          </div>
        )}

        {/* Dual-pane workspace (side-by-side desktop, stacked mobile) */}
        <div className="xf-workspace">
          {/* Left pane: Raw XML Input */}
          <div
            className={`xf-pane${isDragOver ? " xf-pane--dragover" : ""}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="xf-pane-header">
              <div className="xf-pane-heading">
                <label className="xf-pane-title" htmlFor="xf-input-editor">
                  {t("inputTitle")}
                </label>
                <span
                  className="xf-pane-cursor"
                  data-testid="xf-cursor-position"
                >
                  {t("cursorPosition", {
                    line: cursorPosition.line,
                    column: cursorPosition.column,
                  })}
                </span>
              </div>

              <div className="xf-pane-actions">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xml,application/xml,text/xml"
                  className="xf-file-input"
                  onChange={handleFileInputChange}
                  aria-hidden="true"
                  tabIndex={-1}
                />
                <button
                  type="button"
                  className="xf-btn xf-btn--sm"
                  onClick={() => fileInputRef.current?.click()}
                  data-testid="xf-btn-import"
                >
                  <Upload size={13} aria-hidden="true" />
                  {t("actionImportFile")}
                </button>
                <button
                  type="button"
                  className={`xf-btn xf-btn--sm xf-btn--toggle${inputWrap ? " is-active" : ""}`}
                  aria-pressed={inputWrap}
                  title={t("actionInputWrapTooltip")}
                  onClick={() => setInputWrap((prev) => !prev)}
                  data-testid="xf-btn-input-wrap"
                >
                  <WrapText size={13} aria-hidden="true" />
                  {t("actionInputWrap")}
                </button>
              </div>
            </div>

            <textarea
              ref={inputRef}
              id="xf-input-editor"
              className={`xf-editor${inputWrap ? " xf-editor--wrap" : ""}`}
              value={input}
              onChange={(e) =>
                handleInputChange(
                  e.target.value,
                  e.currentTarget.selectionStart ?? e.target.value.length,
                )
              }
              onClick={syncCursorFromEvent}
              onKeyDown={handleInputKeyDown}
              onKeyUp={syncCursorFromEvent}
              onSelect={syncCursorFromEvent}
              placeholder={
                isDragOver ? t("inputDropHint") : t("inputPlaceholder")
              }
              spellCheck={false}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              data-testid="xf-input"
            />

            <div className="xf-pane-footer" data-testid="xf-input-metrics">
              <span>
                {t("inputMetrics", {
                  bytes: formatByteSize(inputStats.bytes),
                  chars: inputStats.chars,
                  lines: inputStats.lines,
                })}
              </span>
            </div>
          </div>

          {/* Right pane: Read-only Result Output */}
          <div className="xf-pane">
            <div className="xf-pane-header">
              <div className="xf-pane-heading">
                <label className="xf-pane-title" htmlFor="xf-output-viewer">
                  {t("outputTitle")}
                </label>
                {outputBadgeLabel && (
                  <span className="xf-pane-badge">{outputBadgeLabel}</span>
                )}
              </div>

              <div className="xf-pane-actions">
                <button
                  type="button"
                  className={`xf-btn xf-btn--sm xf-btn--toggle${outputWrap ? " is-active" : ""}`}
                  aria-pressed={outputWrap}
                  title={t("actionWordWrapTooltip")}
                  onClick={() => setOutputWrap((prev) => !prev)}
                  data-testid="xf-btn-wrap"
                >
                  <WrapText size={13} aria-hidden="true" />
                  {t("actionWordWrap")}
                </button>
                <button
                  type="button"
                  className="xf-btn xf-btn--sm"
                  title={t("actionBackfillTooltip")}
                  onClick={handleBackfillOutput}
                  disabled={!hasCopyableOutput}
                  data-testid="xf-btn-backfill"
                >
                  <ArrowLeftRight size={13} aria-hidden="true" />
                  {t("actionBackfill")}
                </button>
                <button
                  type="button"
                  className="xf-btn xf-btn--sm"
                  onClick={() => void handleCopyResult()}
                  disabled={!hasCopyableOutput}
                  data-testid="xf-btn-copy"
                >
                  {copied ? (
                    <Check size={13} aria-hidden="true" />
                  ) : (
                    <Copy size={13} aria-hidden="true" />
                  )}
                  {t("actionCopyResult")}
                </button>
                <button
                  type="button"
                  className="xf-btn xf-btn--sm"
                  onClick={handleDownloadResult}
                  disabled={!hasCopyableOutput}
                  data-testid="xf-btn-download"
                >
                  <Download size={13} aria-hidden="true" />
                  {t("actionDownloadXml")}
                </button>
              </div>
            </div>

            <textarea
              id="xf-output-viewer"
              className={`xf-editor xf-editor--readonly${outputWrap ? " xf-editor--wrap" : ""}`}
              value={outputText}
              readOnly
              placeholder={
                result && result.ok && result.operation === "validate"
                  ? t("outputPlaceholderValidated")
                  : t("outputPlaceholderEmpty")
              }
              spellCheck={false}
              data-testid="xf-output"
            />

            <div className="xf-pane-footer" data-testid="xf-output-metrics">
              {hasCopyableOutput && result && result.ok ? (
                <span>
                  {result.operation === "minify" &&
                  typeof result.outputBytes === "number"
                    ? t("outputMinifyRatio", {
                        from: formatByteSize(result.inputBytes),
                        to: formatByteSize(result.outputBytes),
                        delta: formatCompressionDelta(
                          result.inputBytes,
                          result.outputBytes,
                        ),
                      })
                    : t("outputMetrics", {
                        lines: outputStats.lines,
                        bytes: formatByteSize(
                          result.outputBytes ?? outputStats.bytes,
                        ),
                      })}
                </span>
              ) : (
                <span>&nbsp;</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </ToolPageLayout>
  );
}
