/**
 * @file T-07 Hash Calculator (Local) page component (FEAT-T-07).
 *
 * Security & architecture compliance:
 * - Pure local in-memory execution via `src/utils/hashTool/` (Web Crypto API primary
 *   with zero-dependency pure TypeScript fallback + Web Worker for local file hashing).
 * - Zero network requests, zero console.log of input/output/keys, zero browser persistence
 *   (no localStorage / sessionStorage / IndexedDB writes).
 * - Content-First layout: no large visual hero heading, single-row compact toolbar,
 *   fixed font-weight controls for 0px shift, tabular-nums, scrollbar-gutter: stable,
 *   and right-aligned ToolHelpButton.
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
  type KeyboardEvent,
} from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FileCode2,
  FileUp,
  Info,
  KeyRound,
  Play,
  ShieldAlert,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  HASH_TOOL_LIMITS,
  computeHmacs,
  computeTextHashes,
  formatAllDigestsText,
  formatDigestValue,
  formatSha256ChecksumFile,
  measureUtf8Bytes,
  verifyExpectedHash,
  type AnyHashAlgorithmId,
  type HashComputeOutcome,
  type InputEncoding,
  type OutputFormat,
} from "../../utils/hashTool/index.ts";
import { errorCodeToI18nKey, useHashToolTranslation } from "./i18n";
import {
  HASH_HEX_SAMPLE,
  HASH_TEXT_SAMPLE,
  HMAC_KEY_SAMPLE,
  HMAC_MESSAGE_SAMPLE,
} from "./sample";
import { HashTaskController } from "./taskController";
import "./hash-calculator.css";

type HashWorkspaceMode = "text" | "file" | "hmac";

interface SelectedFileMeta {
  name: string;
  size: number;
}

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function HashCalculatorPage() {
  const copy = useCatalogTranslation();
  const { t } = useHashToolTranslation();
  const { resolvedTheme } = useTheme();

  // Strictly in-memory state; initial state is clean/empty (no auto-loaded sample).
  const [mode, setMode] = useState<HashWorkspaceMode>("text");
  const [outputFormat, setOutputFormat] = useState<OutputFormat>("hex-lower");
  const [inputEncoding, setInputEncoding] = useState<InputEncoding>("utf-8");
  const [keyEncoding, setKeyEncoding] = useState<InputEncoding>("utf-8");

  const [textInput, setTextInput] = useState("");
  const [hmacMessage, setHmacMessage] = useState("");
  const [hmacKey, setHmacKey] = useState("");
  const [showKey, setShowKey] = useState(false);

  const [selectedFile, setSelectedFile] = useState<SelectedFileMeta | null>(
    null,
  );
  const [fileProgress, setFileProgress] = useState<number>(0);
  const [isDragging, setIsDragging] = useState(false);

  const [verifyInput, setVerifyInput] = useState("");
  const [outcome, setOutcome] = useState<HashComputeOutcome | null>(null);
  const [isComputing, setIsComputing] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [controller] = useState(() => new HashTaskController());
  const fileInputRef = useRef<HTMLInputElement | null>(null);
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

  const invalidateState = useCallback(() => {
    controller.invalidate();
    setOutcome(null);
    setIsComputing(false);
    setFileProgress(0);
    setCopiedId(null);
  }, [controller]);

  const triggerBlobDownload = useCallback(
    (content: string, filename: string) => {
      try {
        if (
          typeof URL === "undefined" ||
          typeof URL.createObjectURL !== "function"
        ) {
          throw new Error("Blob URL unavailable");
        }
        const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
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
    },
    [t],
  );

  // --- Computation triggers ---
  const runTextComputation = useCallback(
    (value: string, encoding: InputEncoding) => {
      setCopiedId(null);
      controller.runAsync(
        (signal) =>
          computeTextHashes(value, {
            inputEncoding: encoding,
            signal,
          }),
        {
          onStart: () => {
            setIsComputing(true);
            setOutcome(null);
          },
          onComplete: (_taskId, result) => {
            setIsComputing(false);
            if (!result.ok && result.error.code === "ABORTED") return;
            setOutcome(result);
          },
        },
      );
    },
    [controller],
  );

  const runHmacComputation = useCallback(
    (
      message: string,
      key: string,
      msgEnc: InputEncoding,
      kEnc: InputEncoding,
    ) => {
      setCopiedId(null);
      controller.runAsync(
        (signal) =>
          computeHmacs(message, key, {
            messageEncoding: msgEnc,
            keyEncoding: kEnc,
            signal,
          }),
        {
          onStart: () => {
            setIsComputing(true);
            setOutcome(null);
          },
          onComplete: (_taskId, result) => {
            setIsComputing(false);
            if (!result.ok && result.error.code === "ABORTED") return;
            setOutcome(result);
          },
        },
      );
    },
    [controller],
  );

  const handleCalculate = useCallback(() => {
    if (mode === "text") {
      runTextComputation(textInput, inputEncoding);
    } else if (mode === "hmac") {
      runHmacComputation(hmacMessage, hmacKey, inputEncoding, keyEncoding);
    }
  }, [
    hmacKey,
    hmacMessage,
    inputEncoding,
    keyEncoding,
    mode,
    runHmacComputation,
    runTextComputation,
    textInput,
  ]);

  // --- Mode & Option Handlers ---
  const handleModeChange = useCallback(
    (nextMode: HashWorkspaceMode) => {
      if (nextMode === mode) return;
      setMode(nextMode);
      invalidateState();
    },
    [invalidateState, mode],
  );

  const handleInputEncodingChange = useCallback(
    (nextEncoding: InputEncoding) => {
      if (nextEncoding === inputEncoding) return;
      setInputEncoding(nextEncoding);
      invalidateState();
    },
    [inputEncoding, invalidateState],
  );

  const handleKeyEncodingChange = useCallback(
    (nextEncoding: InputEncoding) => {
      if (nextEncoding === keyEncoding) return;
      setKeyEncoding(nextEncoding);
      invalidateState();
    },
    [invalidateState, keyEncoding],
  );

  const handleTextChange = useCallback(
    (nextValue: string) => {
      setTextInput(nextValue);
      if (nextValue === "") {
        invalidateState();
        return;
      }
      runTextComputation(nextValue, inputEncoding);
    },
    [inputEncoding, invalidateState, runTextComputation],
  );

  const handleHmacMessageChange = useCallback(
    (nextValue: string) => {
      setHmacMessage(nextValue);
      if (hmacKey !== "") {
        runHmacComputation(nextValue, hmacKey, inputEncoding, keyEncoding);
      } else {
        invalidateState();
      }
    },
    [hmacKey, inputEncoding, invalidateState, keyEncoding, runHmacComputation],
  );

  const handleHmacKeyChange = useCallback(
    (nextKey: string) => {
      setHmacKey(nextKey);
      if (nextKey !== "") {
        runHmacComputation(hmacMessage, nextKey, inputEncoding, keyEncoding);
      } else {
        invalidateState();
      }
    },
    [
      hmacMessage,
      inputEncoding,
      invalidateState,
      keyEncoding,
      runHmacComputation,
    ],
  );

  const handleEditorKeyDown = useCallback(
    (event: KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) => {
      if (event.nativeEvent.isComposing) return;
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        handleCalculate();
      }
    },
    [handleCalculate],
  );

  // --- File Mode Handlers ---
  const handleFileSelected = useCallback(
    (file: File) => {
      setCopiedId(null);
      setSelectedFile({ name: file.name, size: file.size });
      setFileProgress(0);

      if (file.size > HASH_TOOL_LIMITS.maxFileBytes) {
        invalidateState();
        setOutcome({
          ok: false,
          error: {
            code: "FILE_TOO_LARGE",
            maxBytes: HASH_TOOL_LIMITS.maxFileBytes,
            actualBytes: file.size,
          },
        });
        return;
      }

      controller.runFileHash(file, {
        maxFileBytes: HASH_TOOL_LIMITS.maxFileBytes,
        onStart: () => {
          setIsComputing(true);
          setOutcome(null);
          setFileProgress(0);
        },
        onProgress: (_taskId, percent) => {
          setFileProgress(percent);
        },
        onComplete: (_taskId, result) => {
          setIsComputing(false);
          if (!result.ok && result.error.code === "ABORTED") return;
          if (result.ok) {
            setFileProgress(100);
          }
          setOutcome(result);
        },
      });
    },
    [controller, invalidateState],
  );

  const handleFileInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (file) {
        handleFileSelected(file);
      }
    },
    [handleFileSelected],
  );

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setIsDragging(false);
      const file = event.dataTransfer.files?.[0];
      if (file) {
        handleFileSelected(file);
      }
    },
    [handleFileSelected],
  );

  const handleCancelFileHash = useCallback(() => {
    invalidateState();
    toast.info(t("toastCancelled"));
  }, [invalidateState, t]);

  // --- Load Example & Clear ---
  const handleLoadSample = useCallback(() => {
    if (mode === "hmac") {
      setInputEncoding("utf-8");
      setKeyEncoding("utf-8");
      setHmacMessage(HMAC_MESSAGE_SAMPLE);
      setHmacKey(HMAC_KEY_SAMPLE);
      runHmacComputation(
        HMAC_MESSAGE_SAMPLE,
        HMAC_KEY_SAMPLE,
        "utf-8",
        "utf-8",
      );
      toast.info(t("toastSampleLoaded"));
      return;
    }
    const targetMode: HashWorkspaceMode = mode === "file" ? "text" : mode;
    if (targetMode !== mode) setMode("text");
    const sample = inputEncoding === "hex" ? HASH_HEX_SAMPLE : HASH_TEXT_SAMPLE;
    setTextInput(sample);
    runTextComputation(sample, inputEncoding);
    toast.info(t("toastSampleLoaded"));
  }, [inputEncoding, mode, runHmacComputation, runTextComputation, t]);

  const isPristine =
    textInput === "" &&
    hmacMessage === "" &&
    hmacKey === "" &&
    selectedFile === null &&
    verifyInput === "" &&
    outcome === null &&
    !isComputing &&
    outputFormat === "hex-lower" &&
    inputEncoding === "utf-8" &&
    keyEncoding === "utf-8" &&
    !showKey;

  const handleClear = useCallback(() => {
    if (isPristine) return;
    setTextInput("");
    setHmacMessage("");
    setHmacKey("");
    setShowKey(false);
    setSelectedFile(null);
    setVerifyInput("");
    setOutputFormat("hex-lower");
    setInputEncoding("utf-8");
    setKeyEncoding("utf-8");
    invalidateState();
    toast.info(t("toastCleared"));
  }, [invalidateState, isPristine, t]);

  // --- Results, Verification & Copy/Export ---
  const validResults = useMemo(
    () => (outcome && outcome.ok ? outcome.results : []),
    [outcome],
  );
  const hasValidResults = validResults.length > 0;

  const verifyResult = useMemo(
    () => verifyExpectedHash(verifyInput, validResults),
    [validResults, verifyInput],
  );

  const matchedSet = useMemo(
    () => new Set<AnyHashAlgorithmId>(verifyResult.matchedIds),
    [verifyResult.matchedIds],
  );

  const handleCopySingle = useCallback(
    async (id: string, label: string, value: string) => {
      try {
        if (!navigator.clipboard?.writeText) {
          throw new Error("Clipboard API unavailable");
        }
        await navigator.clipboard.writeText(value);
        setCopiedId(id);
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => setCopiedId(null), 1600);
        toast.success(t("toastCopied", { label }));
      } catch {
        toast.error(t("toastCopyFailed"));
      }
    },
    [t],
  );

  const handleCopyAll = useCallback(async () => {
    if (!hasValidResults) return;
    const text = formatAllDigestsText(
      validResults,
      outputFormat,
      mode === "file" ? selectedFile?.name : undefined,
    );
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(text);
      toast.success(t("toastCopiedAll"));
    } catch {
      toast.error(t("toastCopyFailed"));
    }
  }, [hasValidResults, mode, outputFormat, selectedFile, t, validResults]);

  const handleExportSha256 = useCallback(() => {
    if (!hasValidResults) return;
    const content = formatSha256ChecksumFile(
      validResults,
      outputFormat,
      mode === "file" ? selectedFile?.name : undefined,
    );
    if (!content) return;
    const baseName =
      mode === "file" && selectedFile?.name
        ? `${selectedFile.name}.sha256`
        : "checksum.sha256";
    triggerBlobDownload(content, baseName);
  }, [
    hasValidResults,
    mode,
    outputFormat,
    selectedFile,
    triggerBlobDownload,
    validResults,
  ]);

  const handleExportTxt = useCallback(() => {
    if (!hasValidResults) return;
    const content = formatAllDigestsText(
      validResults,
      outputFormat,
      mode === "file" ? selectedFile?.name : undefined,
    );
    const baseName =
      mode === "file" && selectedFile?.name
        ? `${selectedFile.name}.checksums.txt`
        : mode === "hmac"
          ? "hmac-signatures.txt"
          : "hashes.txt";
    triggerBlobDownload(`${content}\n`, baseName);
  }, [
    hasValidResults,
    mode,
    outputFormat,
    selectedFile,
    triggerBlobDownload,
    validResults,
  ]);

  // --- Deferred Input Stats ---
  const deferredText = useDeferredValue(
    mode === "hmac" ? hmacMessage : textInput,
  );
  const inputStats = useMemo(
    () => ({
      chars: deferredText.length,
      bytes: measureUtf8Bytes(deferredText),
    }),
    [deferredText],
  );

  // --- Error / Fallback Banner ---
  const errorMessage = useMemo(() => {
    if (!outcome || outcome.ok) return null;
    const err = outcome.error;
    const key = errorCodeToI18nKey(err.code);
    const maxSize = err.maxBytes ? formatByteSize(err.maxBytes) : undefined;
    return t(key, {
      ...(maxSize ? { maxSize } : {}),
      ...(err.position !== undefined ? { position: err.position } : {}),
    });
  }, [outcome, t]);

  const showFallbackNotice = Boolean(
    outcome && outcome.ok && outcome.usedFallback,
  );

  const hasLegacyResult = validResults.some((item) => item.tier === "legacy");

  return (
    <ToolPageLayout
      title={copy.tool("hash-calculator", "name")}
      description={copy.tool("hash-calculator", "description")}
      className="ht-page"
    >
      <Toaster
        theme={resolvedTheme}
        position="bottom-right"
        richColors
        closeButton
      />

      <div className="ht-shell">
        {/* Single-row compact toolbar */}
        <div className="ht-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          <div className="ht-toolbar-group">
            {/* Mode Switch */}
            <div
              className="ht-segmented"
              role="tablist"
              aria-label={t("toolLabel")}
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "text"}
                className={`ht-segmented-btn${mode === "text" ? " is-active" : ""}`}
                onClick={() => handleModeChange("text")}
                data-testid="ht-mode-text"
              >
                {t("modeText")}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "file"}
                className={`ht-segmented-btn${mode === "file" ? " is-active" : ""}`}
                onClick={() => handleModeChange("file")}
                data-testid="ht-mode-file"
              >
                {t("modeFile")}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "hmac"}
                className={`ht-segmented-btn${mode === "hmac" ? " is-active" : ""}`}
                onClick={() => handleModeChange("hmac")}
                data-testid="ht-mode-hmac"
              >
                {t("modeHmac")}
              </button>
            </div>

            <span className="ht-toolbar-divider" aria-hidden="true" />

            {/* Output Format Switch */}
            <div
              className="ht-segmented"
              role="group"
              aria-label="Output format"
            >
              <button
                type="button"
                className={`ht-segmented-btn${outputFormat === "hex-lower" ? " is-active" : ""}`}
                onClick={() => setOutputFormat("hex-lower")}
                data-testid="ht-format-hex-lower"
              >
                {t("formatHexLower")}
              </button>
              <button
                type="button"
                className={`ht-segmented-btn${outputFormat === "hex-upper" ? " is-active" : ""}`}
                onClick={() => setOutputFormat("hex-upper")}
                data-testid="ht-format-hex-upper"
              >
                {t("formatHexUpper")}
              </button>
              <button
                type="button"
                className={`ht-segmented-btn${outputFormat === "base64" ? " is-active" : ""}`}
                onClick={() => setOutputFormat("base64")}
                data-testid="ht-format-base64"
              >
                {t("formatBase64")}
              </button>
            </div>

            {/* Input Encoding Switch (Text & HMAC modes) */}
            {mode !== "file" ? (
              <div
                className="ht-segmented"
                role="group"
                aria-label="Input encoding"
              >
                <button
                  type="button"
                  className={`ht-segmented-btn${inputEncoding === "utf-8" ? " is-active" : ""}`}
                  onClick={() => handleInputEncodingChange("utf-8")}
                  data-testid="ht-enc-utf8"
                >
                  {t("encodingUtf8")}
                </button>
                <button
                  type="button"
                  className={`ht-segmented-btn${inputEncoding === "hex" ? " is-active" : ""}`}
                  onClick={() => handleInputEncodingChange("hex")}
                  data-testid="ht-enc-hex"
                >
                  {t("encodingHex")}
                </button>
              </div>
            ) : null}

            {/* Explicit Calculate action (allows hashing empty string "" or re-running) */}
            {mode !== "file" ? (
              <button
                type="button"
                className="ht-btn ht-btn--primary"
                onClick={handleCalculate}
                disabled={isComputing}
                data-testid="ht-btn-calculate"
              >
                <Play size={13} aria-hidden="true" />
                {t("actionCalculate")}
              </button>
            ) : null}
          </div>

          <div className="ht-toolbar-group">
            <button
              type="button"
              className="ht-btn"
              onClick={handleLoadSample}
              data-testid="ht-btn-sample"
            >
              <FileCode2 size={14} aria-hidden="true" />
              {t("actionLoadSample")}
            </button>
            <button
              type="button"
              className="ht-btn"
              onClick={handleClear}
              disabled={isPristine}
              data-testid="ht-btn-clear"
            >
              <Eraser size={14} aria-hidden="true" />
              {t("actionClear")}
            </button>
            <ToolHelpButton toolId="hash-calculator" />
          </div>
        </div>

        {/* Dedicated Error / Fallback Feedback Bar (zero height when idle) */}
        {errorMessage ? (
          <div
            className="ht-feedback-bar ht-feedback-bar--error"
            role="alert"
            data-testid="ht-error-banner"
          >
            <div className="ht-feedback-main">
              <AlertCircle size={15} aria-hidden="true" />
              <span className="ht-feedback-title">{t("statusErrorTitle")}</span>
              <span>{errorMessage}</span>
            </div>
          </div>
        ) : showFallbackNotice ? (
          <div
            className="ht-feedback-bar ht-feedback-bar--warn"
            role="status"
            data-testid="ht-fallback-banner"
          >
            <div className="ht-feedback-main">
              <Info size={15} aria-hidden="true" />
              <span>{t("statusFallbackNotice")}</span>
            </div>
          </div>
        ) : null}

        {/* Main 2-column workspace */}
        <div className="ht-workspace">
          {/* LEFT PANE: Input & Config */}
          <section className="ht-pane" aria-label={t("inputTextTitle")}>
            <div className="ht-pane-header">
              <div className="ht-pane-heading">
                <span className="ht-pane-title">
                  {mode === "file"
                    ? t("filePaneTitle")
                    : mode === "hmac"
                      ? t("inputHmacMessageTitle")
                      : inputEncoding === "hex"
                        ? t("inputTextHexTitle")
                        : t("inputTextTitle")}
                </span>
              </div>
              {mode === "file" ? (
                <span className="ht-badge ht-badge--recommended">
                  <ShieldCheck size={12} aria-hidden="true" />
                  {t("filePrivacyBadge")}
                </span>
              ) : null}
            </div>

            {mode === "text" ? (
              <>
                <textarea
                  className="ht-editor"
                  value={textInput}
                  onChange={(e) => handleTextChange(e.target.value)}
                  onKeyDown={handleEditorKeyDown}
                  placeholder={
                    inputEncoding === "hex"
                      ? t("inputHexPlaceholder")
                      : t("inputTextPlaceholder")
                  }
                  spellCheck={false}
                  autoComplete="off"
                  aria-label={t("inputTextTitle")}
                  data-testid="ht-text-input"
                />
                <div className="ht-pane-footer">
                  <span>
                    {inputEncoding === "utf-8"
                      ? t("metricsText", {
                          chars: inputStats.chars,
                          bytes: formatByteSize(inputStats.bytes),
                          maxSize: formatByteSize(
                            HASH_TOOL_LIMITS.maxTextBytes,
                          ),
                        })
                      : t("metricsHex", {
                          bytes: formatByteSize(inputStats.bytes),
                          maxSize: formatByteSize(
                            HASH_TOOL_LIMITS.maxTextBytes,
                          ),
                        })}
                  </span>
                  <span>Ctrl / Cmd + Enter</span>
                </div>
              </>
            ) : null}

            {mode === "hmac" ? (
              <>
                <div className="ht-key-box">
                  <div className="ht-key-header">
                    <label className="ht-key-label" htmlFor="ht-hmac-key">
                      <KeyRound
                        size={12}
                        aria-hidden="true"
                        style={{ display: "inline", marginRight: 5 }}
                      />
                      {t("inputHmacKeyLabel")}
                    </label>
                    <div
                      className="ht-segmented"
                      role="group"
                      aria-label="Key encoding"
                    >
                      <button
                        type="button"
                        className={`ht-segmented-btn${keyEncoding === "utf-8" ? " is-active" : ""}`}
                        onClick={() => handleKeyEncodingChange("utf-8")}
                        data-testid="ht-key-enc-utf8"
                      >
                        {t("encodingUtf8")}
                      </button>
                      <button
                        type="button"
                        className={`ht-segmented-btn${keyEncoding === "hex" ? " is-active" : ""}`}
                        onClick={() => handleKeyEncodingChange("hex")}
                        data-testid="ht-key-enc-hex"
                      >
                        {t("encodingHex")}
                      </button>
                    </div>
                  </div>
                  <div className="ht-key-input-row">
                    <input
                      id="ht-hmac-key"
                      type={showKey ? "text" : "password"}
                      className="ht-input"
                      value={hmacKey}
                      onChange={(e) => handleHmacKeyChange(e.target.value)}
                      onKeyDown={handleEditorKeyDown}
                      placeholder={
                        keyEncoding === "hex"
                          ? t("inputHmacKeyHexPlaceholder")
                          : t("inputHmacKeyPlaceholder")
                      }
                      autoComplete="off"
                      spellCheck={false}
                      data-testid="ht-hmac-key-input"
                    />
                    <button
                      type="button"
                      className="ht-btn ht-btn--icon"
                      onClick={() => setShowKey((prev) => !prev)}
                      aria-label={
                        showKey ? t("actionHideKey") : t("actionShowKey")
                      }
                      title={showKey ? t("actionHideKey") : t("actionShowKey")}
                      data-testid="ht-toggle-key-visibility"
                    >
                      {showKey ? (
                        <EyeOff size={14} aria-hidden="true" />
                      ) : (
                        <Eye size={14} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
                <textarea
                  className="ht-editor"
                  value={hmacMessage}
                  onChange={(e) => handleHmacMessageChange(e.target.value)}
                  onKeyDown={handleEditorKeyDown}
                  placeholder={
                    inputEncoding === "hex"
                      ? t("inputHexPlaceholder")
                      : t("inputHmacMessagePlaceholder")
                  }
                  spellCheck={false}
                  autoComplete="off"
                  aria-label={t("inputHmacMessageTitle")}
                  data-testid="ht-hmac-message-input"
                />
                <div className="ht-pane-footer">
                  <span>
                    {t("metricsText", {
                      chars: inputStats.chars,
                      bytes: formatByteSize(inputStats.bytes),
                      maxSize: formatByteSize(HASH_TOOL_LIMITS.maxTextBytes),
                    })}
                  </span>
                  <span>Ctrl / Cmd + Enter</span>
                </div>
              </>
            ) : null}

            {mode === "file" ? (
              <div className="ht-file-body">
                <input
                  ref={fileInputRef}
                  type="file"
                  className="ht-file-input"
                  onChange={handleFileInputChange}
                  data-testid="ht-file-input"
                />
                <div
                  role="button"
                  tabIndex={0}
                  className={`ht-dropzone${isDragging ? " is-dragging" : ""}`}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  data-testid="ht-dropzone"
                >
                  <FileUp size={26} aria-hidden="true" />
                  <span className="ht-dropzone-title">
                    {t("dropzoneTitle")}
                  </span>
                  <span className="ht-dropzone-hint">
                    {t("dropzoneHint", {
                      maxSize: formatByteSize(HASH_TOOL_LIMITS.maxFileBytes),
                    })}
                  </span>
                </div>

                {selectedFile ? (
                  <>
                    <div className="ht-meta-grid">
                      <div className="ht-meta-card">
                        <span className="ht-meta-label">
                          {t("fileMetaName")}
                        </span>
                        <span
                          className="ht-meta-value"
                          title={selectedFile.name}
                        >
                          {selectedFile.name}
                        </span>
                      </div>
                      <div className="ht-meta-card">
                        <span className="ht-meta-label">
                          {t("fileMetaSize")}
                        </span>
                        <span className="ht-meta-value">
                          {formatByteSize(selectedFile.size)}
                        </span>
                      </div>
                    </div>

                    {isComputing ? (
                      <div className="ht-progress-box" role="status">
                        <div className="ht-progress-row">
                          <span>
                            {t("fileProgressLabel", { percent: fileProgress })}
                          </span>
                        </div>
                        <div className="ht-progress-track">
                          <div
                            className="ht-progress-fill"
                            style={{ width: `${fileProgress}%` }}
                          />
                        </div>
                      </div>
                    ) : null}

                    <div className="ht-file-actions">
                      <button
                        type="button"
                        className="ht-btn"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <FileUp size={13} aria-hidden="true" />
                        {t("actionReplaceFile")}
                      </button>
                      {isComputing ? (
                        <button
                          type="button"
                          className="ht-btn ht-btn--danger"
                          onClick={handleCancelFileHash}
                          data-testid="ht-btn-cancel-file"
                        >
                          <X size={13} aria-hidden="true" />
                          {t("actionCancel")}
                        </button>
                      ) : null}
                    </div>
                  </>
                ) : null}
              </div>
            ) : null}
          </section>

          {/* RIGHT PANE: All-Algorithm Digest Board & Verify */}
          <section className="ht-pane" aria-label={t("outputPaneTitle")}>
            <div className="ht-pane-header">
              <div className="ht-pane-heading">
                <span className="ht-pane-title">{t("outputPaneTitle")}</span>
                {outcome && outcome.ok ? (
                  <span className="ht-alg-bits">
                    {t("metricsResult", {
                      bytes: formatByteSize(outcome.inputBytes),
                      ms: outcome.durationMs,
                    })}
                  </span>
                ) : null}
              </div>
              <div className="ht-pane-actions">
                <button
                  type="button"
                  className="ht-btn ht-btn--sm"
                  onClick={handleCopyAll}
                  disabled={!hasValidResults}
                  data-testid="ht-btn-copy-all"
                >
                  <Copy size={12} aria-hidden="true" />
                  {t("actionCopyAll")}
                </button>
                <button
                  type="button"
                  className="ht-btn ht-btn--sm"
                  onClick={handleExportSha256}
                  disabled={!hasValidResults}
                  data-testid="ht-btn-export-sha256"
                >
                  <Download size={12} aria-hidden="true" />
                  {t("actionExportSha256")}
                </button>
                <button
                  type="button"
                  className="ht-btn ht-btn--sm"
                  onClick={handleExportTxt}
                  disabled={!hasValidResults}
                  data-testid="ht-btn-export-txt"
                >
                  <Download size={12} aria-hidden="true" />
                  {t("actionExportTxt")}
                </button>
              </div>
            </div>

            {/* Constant-Time Verify Bar */}
            <div className="ht-verify-bar">
              <div className="ht-verify-input-wrap">
                <input
                  type="text"
                  className="ht-input"
                  value={verifyInput}
                  onChange={(e) => setVerifyInput(e.target.value)}
                  placeholder={t("verifyPlaceholder")}
                  aria-label={t("verifyLabel")}
                  autoComplete="off"
                  spellCheck={false}
                  data-testid="ht-verify-input"
                />
                {verifyInput ? (
                  <button
                    type="button"
                    className="ht-btn ht-btn--ghost ht-btn--icon"
                    onClick={() => setVerifyInput("")}
                    aria-label={t("actionClearVerify")}
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              {verifyResult.status === "match" ? (
                <span
                  className="ht-verify-status ht-verify-status--match"
                  role="status"
                  data-testid="ht-verify-match"
                >
                  <CheckCircle2 size={13} aria-hidden="true" />
                  {t("verifyMatch", {
                    algorithms: verifyResult.matchedIds.join(", "),
                  })}
                </span>
              ) : verifyResult.status === "mismatch" ? (
                <span
                  className="ht-verify-status ht-verify-status--mismatch"
                  role="status"
                  data-testid="ht-verify-mismatch"
                >
                  <XCircle size={13} aria-hidden="true" />
                  {t("verifyMismatch")}
                </span>
              ) : null}
            </div>

            {/* Digest Rows */}
            <div className="ht-results-body" data-testid="ht-results-list">
              {isComputing && !hasValidResults ? (
                <div className="ht-empty-results" role="status">
                  <span>{t("statusComputing")}</span>
                </div>
              ) : !hasValidResults ? (
                <div className="ht-empty-results">
                  <ShieldCheck size={24} aria-hidden="true" />
                  <span>
                    {mode === "hmac"
                      ? t("emptyHmacHint")
                      : t("emptyResultsHint")}
                  </span>
                </div>
              ) : (
                <>
                  {validResults.map((item) => {
                    const value = formatDigestValue(item, outputFormat);
                    const isMatched = matchedSet.has(item.id);
                    const isPrimarySha256 =
                      item.id === "SHA-256" || item.id === "HMAC-SHA256";
                    const isCopied = copiedId === item.id;

                    return (
                      <div
                        key={item.id}
                        className={`ht-digest-row${
                          isMatched
                            ? " ht-digest-row--matched"
                            : isPrimarySha256
                              ? " ht-digest-row--recommended"
                              : ""
                        }`}
                        data-testid={`ht-row-${item.id}`}
                      >
                        <div className="ht-digest-top">
                          <div className="ht-digest-meta">
                            <span className="ht-alg-name">{item.label}</span>
                            <span className="ht-alg-bits">{item.bits}-bit</span>

                            {isPrimarySha256 ? (
                              <span className="ht-badge ht-badge--recommended">
                                <ShieldCheck size={11} aria-hidden="true" />
                                {t("tierRecommended")}
                              </span>
                            ) : null}

                            {item.tier === "legacy" ? (
                              <span
                                className="ht-badge ht-badge--legacy"
                                title={t("legacyWarningTooltip")}
                              >
                                <AlertTriangle size={11} aria-hidden="true" />
                                {t("tierLegacy")}
                              </span>
                            ) : null}

                            {item.tier === "checksum" ? (
                              <span
                                className="ht-badge ht-badge--checksum"
                                title={t("crcWarningTooltip")}
                              >
                                {t("tierChecksum")}
                              </span>
                            ) : null}

                            <span className="ht-badge ht-badge--backend">
                              {item.backend === "web-crypto"
                                ? t("backendWebCrypto")
                                : t("backendPureTs")}
                            </span>

                            {isMatched ? (
                              <span className="ht-badge ht-badge--matched">
                                <CheckCircle2 size={11} aria-hidden="true" />
                                {t("badgeMatched")}
                              </span>
                            ) : null}
                          </div>

                          <button
                            type="button"
                            className="ht-btn ht-btn--sm"
                            onClick={() =>
                              handleCopySingle(item.id, item.label, value)
                            }
                            data-testid={`ht-copy-${item.id}`}
                          >
                            {isCopied ? (
                              <Check size={12} aria-hidden="true" />
                            ) : (
                              <Copy size={12} aria-hidden="true" />
                            )}
                            {isCopied ? t("actionCopied") : t("actionCopy")}
                          </button>
                        </div>

                        <div
                          className="ht-digest-value"
                          data-testid={`ht-value-${item.id}`}
                        >
                          {value}
                        </div>
                      </div>
                    );
                  })}

                  {hasLegacyResult ? (
                    <div className="ht-legacy-footer-note" role="note">
                      <ShieldAlert
                        size={15}
                        aria-hidden="true"
                        style={{ flexShrink: 0, marginTop: 1 }}
                      />
                      <span>{t("legacyWarningText")}</span>
                    </div>
                  ) : null}
                </>
              )}
            </div>
          </section>
        </div>
      </div>
    </ToolPageLayout>
  );
}
